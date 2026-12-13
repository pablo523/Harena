-- =====================================================================
-- HARENA – migrering 012: fler strider på servern
-- Slumpduell, utmaningar, äventyr, dagliga bataljer och lagspel körs nu av
-- Edge Function "fight".
--  * När du utmanar en riktig spelare skickar servern försvararens notis.
--  * Lagspel: servern läser lagspelet och sparar resultatet med apply_team.
-- Inget tas bort här: de gamla vägarna stängs först i en senare migrering,
-- när allt fungerar live. Kör i Supabase: SQL Editor → New query → klistra in → Run.
-- Kan köras flera gånger.
-- =====================================================================
begin;
grant usage on schema public to service_role;
grant insert on public.notices to service_role;
grant usage on all sequences in schema public to service_role;
grant select on public.team_games to service_role;

-- Sparar ett lagspels resultat. Bara servern (service_role) får anropa den.
create or replace function public.apply_team(p_gid bigint, p_report text, p_result jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g public.team_games;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Bara servern får spara lagspel.';
  end if;
  select * into g from public.team_games where id = p_gid for update;
  if g.id is null then raise exception 'Lagspelet finns inte längre'; end if;
  if g.status <> 'open' then return to_jsonb(g); end if;
  update public.team_games set status = 'done', report = left(p_report, 200000), result = p_result, done_at = now(), ver = ver + 1
  where id = p_gid returning * into g;
  return to_jsonb(g);
end $$;
revoke all on function public.apply_team(bigint, text, jsonb) from public, anon, authenticated;
grant execute on function public.apply_team(bigint, text, jsonb) to service_role;

insert into public.schema_version (version, name) values (12, 'fler strider på servern')
on conflict do nothing;
commit;
