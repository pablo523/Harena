-- =====================================================================
-- HARENA – ÅTERSTÄLLNING AV MIGRERING 000
--
-- Används bara om fas 1 måste backas. Gör så här i Supabase SQL Editor:
--   1. Kör den här filen (tar bort allt som 000_init.sql skapade, utom profiler).
--   2. Kör supabase/legacy/supabase.sql och supabase/legacy/supabase-klaner.sql.
--   3. Kör supabase/restore_fore_fas1.sql (lägger tillbaka datan från säkerhetskopian).
--   4. Återställ koden till grenen backup-fore-fas1 på GitHub.
-- =====================================================================

begin;
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = any (array[
        'contribute','buy_auction','claim_notice','bump_thread',
        'clan_can','clan_create','clan_apply','clan_member','clan_reject','clan_pay','clan_update',
        'tg_join','tg_leave','tg_slot','tg_chat','tg_finish',
        'save_gladiator','start_challenge','send_defense',
        'harena_source','harena_keep','harena_changed_keys','harena_guard_gladiator','harena_log_gladiator',
        'is_admin'])
  loop
    execute 'drop function if exists ' || r.sig || ' cascade';
  end loop;
end $$;

drop table if exists public.write_log, public.protected_fields, public.challenges, public.team_games,
  public.auctions, public.clans, public.world, public.votes, public.news, public.posts, public.threads,
  public.letters, public.notices, public.gladiators, public.schema_version cascade;
drop function if exists public.harena_source() cascade;
commit;
