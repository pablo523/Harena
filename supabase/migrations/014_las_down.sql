-- Backar migrering 014: fälten går att spara från webbläsaren igen.
begin;
delete from public.protected_fields where note = 'fas 4.4';
grant execute on function public.tg_finish(bigint, text, jsonb) to authenticated;
grant execute on function public.send_defense(bigint, text, text, boolean) to authenticated;
delete from public.schema_version where version = 14;
commit;
