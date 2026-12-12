-- =====================================================================
-- HARENA – SÄKERHETSKOPIA FÖRE FAS 1
-- Kör den här filen FÖRST i Supabase: SQL Editor -> New query -> Run.
-- Den kopierar alla spelets tabeller till schemat backup_fore_fas1.
-- Inget i public ändras. Filen kan köras flera gånger (den skriver då över kopian).
-- =====================================================================

create schema if not exists backup_fore_fas1;

do $$
declare t text;
begin
  foreach t in array array['profiles','gladiators','notices','letters','threads','posts','news','votes',
                           'world','clans','auctions','team_games'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop table if exists backup_fore_fas1.%I', t);
      execute format('create table backup_fore_fas1.%I as table public.%I', t, t);
      raise notice 'Kopierade %', t;
    else
      raise notice 'Tabellen % finns inte, hoppar över', t;
    end if;
  end loop;
end $$;

-- Bara databasens ägare ska kunna läsa kopian.
revoke all on schema backup_fore_fas1 from anon, authenticated;

-- Kontroll: vilka tabeller som kopierades.
select table_name as kopierad_tabell from information_schema.tables
where table_schema = 'backup_fore_fas1' order by 1;
