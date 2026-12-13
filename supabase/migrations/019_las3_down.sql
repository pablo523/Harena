-- Backar migrering 019: bedrifter och historik går att spara från webbläsaren igen.
begin;
delete from public.protected_fields where note = 'bedrifter och historik';
delete from public.schema_version where version = 19;
commit;
