-- =====================================================================
-- HARENA – rensa testdata inför lansering
-- Tar bort ALLT spelinnehåll: gladiatorer, klaner, auktioner, turneringar,
-- vad, lagspel, strider, notiser, brev, forum, kassabok och skrivlogg.
-- Behåller: konton (auth.users och profiles, men meriter och avstängningar
-- nollställs), adminrättigheter, nyheter och alla migreringar.
-- Det går INTE att ångra. Ta en säkerhetskopia först (se LANSERING.md).
-- Kör i Supabase: SQL Editor → New query → klistra in → Run.
-- =====================================================================
begin;
truncate table
  public.tournament_bets, public.tournament_signups, public.tournaments,
  public.auctions, public.team_games, public.challenges,
  public.notices, public.letters, public.posts, public.threads, public.votes,
  public.actions, public.fights, public.ledger, public.write_log,
  public.clans, public.gladiators
restart identity cascade;
update public.profiles set merits = '{}'::jsonb, banned = false, banned_reason = null;
update public.world set data = '{}'::jsonb;
commit;

-- Vill du också ta bort testkontona: gå till Authentication → Users i Supabase
-- och radera dem där. Ditt eget adminkonto ska du behålla.
