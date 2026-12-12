-- =====================================================================
-- HARENA – migrering 006: egen taktik i turneringar
-- En anmäld spelare kan välja taktik för turneringen fram till starten.
-- Utan vald taktik används standardtaktiken.
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- =====================================================================
begin;
alter table public.tournament_signups add column if not exists tac jsonb;

create or replace function public.tour_tactic(p_tid bigint, p_tac jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.tournaments;
begin
  select * into t from public.tournaments where id = p_tid;
  if not found or t.status <> 'open' or now() >= t.starts_at then
    return jsonb_build_object('ok', false, 'error', 'Turneringen har redan startat.'); end if;
  if coalesce(p_tac ->> 'p', '') not in ('nor', 'off', 'def', 'ber')
     or coalesce(p_tac ->> 's', '') not in ('nor', 'tun', 'lat')
     or coalesce((p_tac ->> 'give')::int, -1) not between 0 and 70 then
    return jsonb_build_object('ok', false, 'error', 'Ogiltig taktik.'); end if;
  update public.tournament_signups
     set tac = jsonb_build_object('p', p_tac ->> 'p', 's', p_tac ->> 's', 'give', (p_tac ->> 'give')::int)
   where tournament_id = p_tid and user_id = auth.uid();
  if not found then return jsonb_build_object('ok', false, 'error', 'Du är inte anmäld.'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.tour_tactic(bigint, jsonb) from public, anon;
grant execute on function public.tour_tactic(bigint, jsonb) to authenticated;

create or replace function public.tour_context(p_tid bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    't', (select to_jsonb(t) from public.tournaments t where t.id = p_tid),
    'signups', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'fee', s.fee, 'tac', s.tac, 'data', g.data, 'ver', g.ver) order by s.created_at)
                from public.tournament_signups s join public.gladiators g on g.user_id = s.user_id
                where s.tournament_id = p_tid), '[]'::jsonb),
    'world', (select w.data from public.world w where w.id = 1))
  where coalesce(auth.role(), '') = 'service_role'
$$;

insert into public.schema_version (version, name) values (6, 'egen taktik i turneringar')
on conflict do nothing;
commit;
