-- 2026-12-08 : un vendeur ne voit et ne modifie que les événements où il est inscrit (liste « vendeurs »
-- ou vendeur principal), et les ventes (transactions) de ces événements. Les administrateurs voient tout.
-- Le nom comparé est celui de la liste des accès (membres.nom), écrit comme dans l'app (sans accents ni casse).

create or replace function public.norm_nom(t text) returns text
language sql immutable as $$
  select trim(regexp_replace(lower(translate(coalesce(t, ''),
    'àáâãäåçèéêëìíîïñòóôõöùúûüýÿÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝ',
    'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY')), '[^a-z0-9]+', ' ', 'g'))
$$;

-- nom de la personne connectée, tel qu'il figure dans la liste des accès
create or replace function public.mon_nom() returns text
language sql stable security definer set search_path = public as $$
  select public.norm_nom(nom) from public.membres where email = public.mon_email()
$$;

-- la personne connectée est-elle inscrite sur cet événement (contenu du document « ventes ») ?
create or replace function public.inscrit_sur(d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.mon_nom(), '') <> '' and (
    public.norm_nom(d->>'vendeurPrincipal') = public.mon_nom()
    or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(d->'vendeurs') = 'array' then d->'vendeurs' else '[]'::jsonb end) v
               where public.norm_nom(v) = public.mon_nom()))
$$;

-- … et sur l'événement de cet identifiant ?
create or replace function public.inscrit_a(vente text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.docs where collection = 'ventes' and id = vente and public.inscrit_sur(data))
$$;

-- une transaction est visible par les administrateurs et par les vendeurs de son événement
create or replace function public.voit_transaction(tx text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.est_admin() or exists (select 1 from public.docs where collection = 'transactions' and id = tx and public.inscrit_a(data->>'venteId'))
$$;

drop policy if exists docs_lecture on public.docs;
create policy docs_lecture on public.docs for select to anon, authenticated
  using (case when collection = 'famille' then public.est_admin() or public.acces_prive()
              when public.collection_privee(collection) then public.acces_prive()
              when public.est_admin() then true
              when collection = 'ventes' then public.est_membre() and public.inscrit_sur(data)
              when collection = 'transactions' then public.est_membre() and public.inscrit_a(data->>'venteId')
         else collection in ('reglages', 'crm', 'clients') and public.est_membre() end);

drop policy if exists docs_ajout on public.docs;
create policy docs_ajout on public.docs for insert to anon, authenticated
  with check (case when public.collection_privee(collection) then public.acces_prive()
              when public.est_admin() then true
              when collection = 'ventes' then public.est_membre() and public.inscrit_sur(data)
              when collection = 'transactions' then public.est_membre() and public.inscrit_a(data->>'venteId')
              else collection in ('clients', 'crm') and public.est_membre() end);

drop policy if exists docs_modif on public.docs;
create policy docs_modif on public.docs for update to anon, authenticated
  using (case when public.collection_privee(collection) then public.acces_prive()
         when public.est_admin() then true
         when collection = 'ventes' then public.est_membre() and public.inscrit_sur(data)
         else collection in ('clients', 'crm') and public.est_membre() end)
  with check (case when public.collection_privee(collection) then public.acces_prive()
              when public.est_admin() then true
              when collection = 'ventes' then public.est_membre() and public.inscrit_sur(data)
              else collection in ('clients', 'crm') and public.est_membre() end);

drop policy if exists docs_suppr on public.docs;
create policy docs_suppr on public.docs for delete to anon, authenticated
  using (case when public.collection_privee(collection) then public.acces_prive()
    else public.est_admin()
    -- un événement sans aucune vente peut être supprimé par l'un de ses vendeurs ; commencé, par un administrateur
    or (collection = 'ventes' and public.est_membre() and public.inscrit_sur(data) and not exists (
      select 1 from public.docs t where t.collection = 'transactions' and t.data->>'venteId' = docs.id)) end);

-- les fonctions qui modifient une transaction vérifient aussi l'inscription
create or replace function public.maj_transaction(tx text, patch jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  autorises constant text[] := array['avoirs', 'annuleePar', 'virementRecu', 'livree', 'remboursementSumUp'];
begin
  if not public.est_membre() then raise exception 'réservé aux membres'; end if;
  if not public.voit_transaction(tx) then raise exception 'événement réservé à ses vendeurs'; end if;
  if jsonb_typeof(patch) <> 'object' or exists (select 1 from jsonb_object_keys(patch) k where k <> all (autorises)) then
    raise exception 'champ non autorisé';
  end if;
  update public.docs set data = data || patch, updated_at = now()
  where collection = 'transactions' and id = tx;
  if not found then raise exception 'transaction inconnue'; end if;
end $$;
revoke all on function public.maj_transaction(text, jsonb) from public;
grant execute on function public.maj_transaction(text, jsonb) to authenticated;

create or replace function public.regler_paiement(tx text, action text, code text default null, mode text default null) returns void
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  if not public.est_membre() then raise exception 'réservé aux membres'; end if;
  if not public.voit_transaction(tx) then raise exception 'événement réservé à ses vendeurs'; end if;
  select data->>'statut' into st from public.docs where collection = 'transactions' and id = tx for update;
  if not found then raise exception 'transaction inconnue'; end if;
  if st is distinct from 'attente' then
    if action = 'payee' and st = 'payee' then return; end if; -- retour SumUp reçu deux fois
    raise exception 'paiement déjà réglé';
  end if;
  if action = 'payee' then
    update public.docs set data = data || jsonb_build_object('statut', 'payee', 'sumup',
        jsonb_build_object('code', left(code, 64), 'date', now(), 'manuel', code is null)), updated_at = now()
      where collection = 'transactions' and id = tx;
  elsif action = 'mode' and mode in ('Espèces', 'Chèque', 'Caisse centrale') then
    update public.docs set data = (data - 'statut') || jsonb_build_object('paiement', mode), updated_at = now()
      where collection = 'transactions' and id = tx;
  elsif action = 'annuler' then
    if exists (select 1 from public.docs where collection = 'transactions' and id = tx and data ? 'facture') then
      update public.docs set data = data || jsonb_build_object('statut', 'abandonnee', 'lignes_abandonnees', data->'lignes', 'lignes', '[]'::jsonb, 'total', 0, 'abandon_date', now()), updated_at = now()
        where collection = 'transactions' and id = tx;
    else
      delete from public.docs where collection in ('transactions', 'clients') and id = tx;
    end if;
  else
    raise exception 'action inconnue';
  end if;
end $$;
revoke all on function public.regler_paiement(text, text, text, text) from public;
grant execute on function public.regler_paiement(text, text, text, text) to authenticated;
