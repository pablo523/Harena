-- =====================================================================
-- HARENA – migrering 003: snabbare serverstrider och bestar
-- fight_context läser gladiatorn, en tidigare handling med samma request_id
-- och stadens byggnader i ett enda anrop (en ögonblicksbild). Det sparar tre
-- anrop per strid. Bara servern (service_role) får anropa den.
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- =====================================================================
begin;

create or replace function public.fight_context(p_uid uuid, p_request_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'glad',   (select jsonb_build_object('data', g.data, 'ver', g.ver) from public.gladiators g where g.user_id = p_uid),
    'action', (select jsonb_build_object('user_id', a.user_id, 'response', a.response) from public.actions a where a.request_id = p_request_id),
    'world',  (select w.data from public.world w where w.id = 1)
  )
  where coalesce(auth.role(), '') = 'service_role'
$$;

revoke all on function public.fight_context(uuid, uuid) from public, anon, authenticated;
grant execute on function public.fight_context(uuid, uuid) to service_role;

insert into public.schema_version (version, name) values (3, 'fight_context: en läsning per serverstrid')
on conflict do nothing;
commit;
