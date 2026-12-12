begin;
drop function if exists public.fight_context(uuid, uuid);
delete from public.schema_version where version = 3;
commit;
