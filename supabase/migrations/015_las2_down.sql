-- Backar migrering 015: gladiatorns utveckling går att spara från webbläsaren igen.
begin;
delete from public.protected_fields where note = 'fas 3.5';
delete from public.schema_version where version = 15;
commit;
