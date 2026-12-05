-- 2026-12-02 : les vendeurs (membres) peuvent annuler une transaction (avoir), marquer un virement reçu
-- ou une commande livrée, sans pouvoir modifier le reste d'une transaction (montant, lignes, facture…).
-- La modification directe des transactions reste réservée aux administrateurs (règle docs_modif).
create or replace function public.maj_transaction(tx text, patch jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  autorises constant text[] := array['avoirs', 'annuleePar', 'virementRecu', 'livree', 'remboursementSumUp'];
begin
  if not public.est_membre() then raise exception 'réservé aux membres'; end if;
  if jsonb_typeof(patch) <> 'object' or exists (select 1 from jsonb_object_keys(patch) k where k <> all (autorises)) then
    raise exception 'champ non autorisé';
  end if;
  update public.docs set data = data || patch, updated_at = now()
  where collection = 'transactions' and id = tx;
  if not found then raise exception 'transaction inconnue'; end if;
end $$;
revoke all on function public.maj_transaction(text, jsonb) from public;
grant execute on function public.maj_transaction(text, jsonb) to authenticated;
