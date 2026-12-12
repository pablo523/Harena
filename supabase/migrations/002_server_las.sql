-- =====================================================================
-- HARENA – migrering 002: servern får läsa gladiatorer
-- Edge Function "fight" läser gladiatorn med serverns roll (service_role).
-- I det här projektet får nya tabeller inte läsrätt för service_role
-- automatiskt, så den ges här. Spelarnas rättigheter ändras inte.
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- =====================================================================
begin;
grant usage on schema public to service_role;
grant select on public.gladiators to service_role;
grant select on public.actions, public.fights to service_role;
insert into public.schema_version (version, name) values (2, 'servern får läsa gladiatorer')
on conflict do nothing;
commit;
