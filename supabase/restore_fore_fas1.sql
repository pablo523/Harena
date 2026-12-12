-- =====================================================================
-- HARENA – LÄGG TILLBAKA DATA FRÅN SÄKERHETSKOPIAN (fas 1)
-- Kör först 000_init_down.sql och sedan de två filerna i supabase/legacy/.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['gladiators','notices','letters','threads','posts','news','votes',
                           'world','clans','auctions','team_games'] loop
    if to_regclass('backup_fore_fas1.' || t) is not null and to_regclass('public.' || t) is not null then
      execute format('delete from public.%I', t);
      execute format('insert into public.%I overriding system value select * from backup_fore_fas1.%I', t, t);
      raise notice 'Återställde %', t;
    end if;
  end loop;
end $$;
