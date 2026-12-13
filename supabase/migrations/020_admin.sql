-- =====================================================================
-- HARENA – migrering 020: adminverktyg
--  * Avstängning: profiles.banned. En avstängd spelare kan inte spara, slåss,
--    handla, skriva i forumet eller skicka brev. Admin kan stänga av och släppa.
--  * admin_ban(uid, på/av, skäl) – bara admin, inte sig själv.
--  * fight_context tar med "banned", så att servern nekar avstängda.
-- Admin läser redan skrivloggen och kassaboken (migrering 000 och 007).
-- Kör efter 019. Kan köras flera gånger. Lägg sedan in funktionen "fight" på nytt.
-- =====================================================================
begin;

alter table public.profiles add column if not exists banned boolean not null default false;
alter table public.profiles add column if not exists banned_reason text;

create or replace function public.harena_banned(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select banned from public.profiles where id = p_uid), false)
$$;
grant execute on function public.harena_banned(uuid) to authenticated, service_role;

-- Den avstängda kan inte ändra sin gladiator själv (sparning, auktioner, vad, klan ...).
create or replace function public.harena_ban_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = new.user_id and public.harena_banned(new.user_id) and not public.is_admin() then
    raise exception 'Kontot är avstängt.';
  end if;
  return new;
end $$;
revoke all on function public.harena_ban_guard() from public, anon, authenticated;
drop trigger if exists gladiators_ban on public.gladiators;
create trigger gladiators_ban before insert or update on public.gladiators
  for each row execute function public.harena_ban_guard();

-- Forum och brev.
drop policy if exists "inte avstängd" on public.threads;
create policy "inte avstängd" on public.threads as restrictive for insert to authenticated with check (not public.harena_banned(auth.uid()));
drop policy if exists "inte avstängd" on public.posts;
create policy "inte avstängd" on public.posts as restrictive for insert to authenticated with check (not public.harena_banned(auth.uid()));
drop policy if exists "inte avstängd" on public.letters;
create policy "inte avstängd" on public.letters as restrictive for insert to authenticated with check (not public.harena_banned(auth.uid()));

create or replace function public.admin_ban(p_uid uuid, p_on boolean, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Bara admin.'; end if;
  if p_uid = auth.uid() then raise exception 'Du kan inte stänga av dig själv.'; end if;
  update public.profiles set banned = p_on, banned_reason = case when p_on then left(coalesce(p_reason, ''), 300) else null end where id = p_uid;
  if not found then raise exception 'Spelaren finns inte.'; end if;
  -- En avstängd spelare tas bort ur öppna turneringar (avgiften betalas tillbaka).
  if p_on then
    perform public.harena_add_gold(s.user_id, s.fee, 'admin_ban')
      from public.tournament_signups s join public.tournaments t on t.id = s.tournament_id
      where s.user_id = p_uid and t.status = 'open' and s.fee > 0;
    delete from public.tournament_signups s using public.tournaments t
      where t.id = s.tournament_id and s.user_id = p_uid and t.status = 'open';
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_ban(uuid, boolean, text) from public, anon;
grant execute on function public.admin_ban(uuid, boolean, text) to authenticated;

create or replace function public.fight_context(p_uid uuid, p_request_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'glad',   (select jsonb_build_object('data', g.data, 'ver', g.ver) from public.gladiators g where g.user_id = p_uid),
    'action', (select jsonb_build_object('user_id', a.user_id, 'response', a.response) from public.actions a where a.request_id = p_request_id),
    'world',  (select w.data from public.world w where w.id = 1),
    'clan',   coalesce((select jsonb_build_object('id', c.id, 'lar', coalesce((c.data -> 'build' -> 'lar' ->> 'lv')::int, 1), 'tra', coalesce((c.data -> 'build' -> 'tra' ->> 'lv')::int, 1))
                from public.gladiators g join public.clans c on c.id = g.clan where g.user_id = p_uid), 'null'::jsonb),
    'banned', public.harena_banned(p_uid)
  )
  where coalesce(auth.role(), '') = 'service_role'
$$;
revoke all on function public.fight_context(uuid, uuid) from public, anon, authenticated;
grant execute on function public.fight_context(uuid, uuid) to service_role;

insert into public.schema_version (version, name) values (20, 'adminverktyg') on conflict do nothing;
commit;
