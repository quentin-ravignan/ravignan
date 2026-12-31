-- 2026-12-31 : palmarès du meilleur tour d'ArmaRace, commun à tous les joueurs (page publique, sans connexion).
-- La table n'est ni lisible ni modifiable directement : tout passe par les deux fonctions ci-dessous,
-- qui ne touchent à rien d'autre. Une ligne par prénom (sans tenir compte des majuscules) : son meilleur tour.
-- Pour retirer quelqu'un : Table Editor > palmares_course > supprimer la ligne.
create table if not exists public.palmares_course (
  cle text primary key,
  prenom text not null check (char_length(prenom) between 1 and 14),
  vehicule text not null check (vehicule in ('sanglier', 'chevreuil', 'skate', 'tracteur', 'velo')),
  tour numeric(6,2) not null check (tour between 15 and 600), -- secondes
  maj timestamptz not null default now()
);
alter table public.palmares_course enable row level security;
revoke all on public.palmares_course from public, anon, authenticated;

create or replace function public.palmares_lire() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('p', prenom, 'v', vehicule, 't', tour) order by tour, maj), '[]'::jsonb)
  from (select * from public.palmares_course order by tour, maj limit 200) l
$$;

create or replace function public.palmares_ajouter(nom text, engin text, temps numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  p text := trim(left(trim(regexp_replace(coalesce(nom, ''), '[^[:alnum:] ''’.-]+', '', 'g')), 14));
begin
  if p = '' then raise exception 'prénom manquant'; end if;
  if temps is null or not (temps between 15 and 600) then raise exception 'temps invalide'; end if;
  -- garde-fou contre les envois en rafale
  if (select count(*) from public.palmares_course where maj > now() - interval '1 minute') >= 20 then
    raise exception 'trop d''envois, réessayez dans une minute';
  end if;
  insert into public.palmares_course as c (cle, prenom, vehicule, tour) values (lower(p), p, engin, round(temps, 2))
  on conflict (cle) do update set prenom = excluded.prenom, vehicule = excluded.vehicule, tour = excluded.tour, maj = now()
    where excluded.tour < c.tour;
  -- la table reste petite : on ne garde que les 200 meilleurs
  delete from public.palmares_course where cle in (select cle from public.palmares_course order by tour, maj offset 200);
  return public.palmares_lire();
end $$;

revoke all on function public.palmares_lire() from public;
revoke all on function public.palmares_ajouter(text, text, numeric) from public;
grant execute on function public.palmares_lire() to anon, authenticated;
grant execute on function public.palmares_ajouter(text, text, numeric) to anon, authenticated;
notify pgrst, 'reload schema';
