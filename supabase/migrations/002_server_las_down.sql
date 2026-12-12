begin;
revoke select on public.gladiators from service_role;
delete from public.schema_version where version = 2;
commit;
