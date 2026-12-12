-- Backar migrering 001. Strider körs då i webbläsaren igen (sätt SERVERSTRID:{} i config.js först).
-- Rättningen av save_gladiator (harena_dead) ligger kvar, eftersom den rättar ett fel från fas 1.
begin;
drop function if exists public.apply_fight(uuid, uuid, text, bigint, int, jsonb, jsonb, jsonb);
drop table if exists public.fights;
drop table if exists public.actions;
delete from public.schema_version where version = 1;
commit;
