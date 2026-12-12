-- =====================================================================
-- HARENA – migrering 005: meriter som stannar kvar
-- Meriterna sparas på spelarens profil (profiles.merits), inte på gladiatorn,
-- så att de finns kvar när en gladiator dör eller raderas.
--   vet    : högsta veterangrad som har nåtts (15, 30 eller 45)
--   legend : vunna legendturneringar [{t, n}]. Kopieras bara när servern
--            (apply_tournament) sparar gladiatorn, så att de inte kan fuskas fram.
-- Spelare kan inte skriva i profiles själva.
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- =====================================================================
begin;

alter table public.profiles add column if not exists merits jsonb not null default '{}'::jsonb;

drop policy if exists "skapa egen profil" on public.profiles;
create policy "skapa egen profil" on public.profiles for insert
  with check (auth.uid() = id and is_admin = false and merits = '{}'::jsonb);

create or replace function public.harena_merits_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb;
  v int := case when new.lvl >= 45 then 45 when new.lvl >= 30 then 30 when new.lvl >= 15 then 15 else 0 end;
begin
  select coalesce(merits, '{}'::jsonb) into m from public.profiles where id = new.user_id;
  if not found then return new; end if;
  if v > coalesce((m ->> 'vet')::int, 0) then m := jsonb_set(m, '{vet}', to_jsonb(v)); end if;
  if coalesce(auth.role(), '') = 'service_role' and jsonb_typeof(new.data -> 'merits' -> 'legend') = 'array' then
    m := jsonb_set(m, '{legend}', (
      select coalesce(jsonb_agg(e order by (e ->> 't')::bigint), '[]'::jsonb) from (
        select jsonb_array_elements(coalesce(m -> 'legend', '[]'::jsonb)) as e
        union
        select jsonb_array_elements(new.data -> 'merits' -> 'legend')) x));
  end if;
  update public.profiles set merits = m where id = new.user_id and merits is distinct from m;
  return new;
end $$;
revoke all on function public.harena_merits_sync() from public, anon, authenticated;

drop trigger if exists gladiators_merits on public.gladiators;
create trigger gladiators_merits after insert or update of lvl, data on public.gladiators
  for each row execute function public.harena_merits_sync();

-- Fyll i veterangrad för de gladiatorer som redan finns.
update public.profiles p set merits = jsonb_set(p.merits, '{vet}', to_jsonb(
  case when g.lvl >= 45 then 45 when g.lvl >= 30 then 30 else 15 end))
from public.gladiators g
where g.user_id = p.id and g.lvl >= 15
  and coalesce((p.merits ->> 'vet')::int, 0) < case when g.lvl >= 45 then 45 when g.lvl >= 30 then 30 else 15 end;

insert into public.schema_version (version, name) values (5, 'meriter på profilen')
on conflict do nothing;
commit;
