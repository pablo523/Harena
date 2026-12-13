-- =====================================================================
-- HARENA – migrering 019: lås bedrifter och historik
--  * ach (bedrifter) och hist (historik) ändras bara av servern.
--  * När någon utmanar dig sparar databasen försvaret direkt i din gladiator
--    (vinst/förlust och historik) och skickar notisen (defense_notice).
--  * notices.applied visar att servern redan har sparat försvaret.
-- Kör efter 018. Kan köras flera gånger. Lägg sedan in funktionen "fight" på nytt.
-- Backa: kör 019_las3_down.sql.
-- =====================================================================
begin;

alter table public.notices add column if not exists applied boolean not null default false;

create or replace function public.harena_start(p jsonb) returns jsonb
language plpgsql stable set search_path = public as $$
declare k text; v jsonb; tot numeric := 0; nowms bigint := (extract(epoch from now()) * 1000)::bigint;
  d jsonb := jsonb_build_object('gold',120,'bank',0,'inv','[]'::jsonb,'eq','{}'::jsonb,'mats','{}'::jsonb,'job',null,'proj',null,'adv',null,
    'evDone','[]'::jsonb,'tgClaimed','[]'::jsonb,'chal','{}'::jsonb,'ctrainT',0,
    'xp',0,'lvl',1,'pts',0,'static','{}'::jsonb,'stats','{}'::jsonb,'school',1,'pop',0,'sick',0,'form',100,
    'laddT',nowms,'formT',nowms,'pets','[]'::jsonb,'petOn',null,'mix','[]'::jsonb,'cd','{}'::jsonb,'travel','{}'::jsonb,'nu',1,'legTok','{}'::jsonb,'ach','[]'::jsonb,'hist','[]'::jsonb);
begin
  if exists (select 1 from public.protected_fields where key = 'base') then
    if jsonb_typeof(p -> 'base') <> 'object' then raise exception 'Ogiltiga egenskaper'; end if;
    for k, v in select * from jsonb_each(p -> 'base') loop
      if jsonb_typeof(v) <> 'number' or (v::text)::numeric < 0 or (v::text)::numeric <> floor((v::text)::numeric) then raise exception 'Ogiltiga egenskaper'; end if;
      tot := tot + (v::text)::numeric;
    end loop;
    if tot > 150 then raise exception 'För många egenskapspoäng'; end if;
  end if;
  if exists (select 1 from public.protected_fields where key = 'race')
     and coalesce(p ->> 'race', '') not in ('man', 'alv', 'dva', 'gob', 'ork', 'tro') then
    raise exception 'Ogiltig ras';
  end if;
  for k in select key from public.protected_fields loop
    if d ? k then p := jsonb_set(p, array[k], d -> k); end if;
  end loop;
  if exists (select 1 from public.protected_fields where key = 'laddT') then p := jsonb_set(p, '{born}', to_jsonb(nowms)); end if;
  return p;
end $$;

create or replace function public.defense_notice(p_uid uuid, p_from uuid, p_text text, p_report text, p_won boolean) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; k text := case when p_won then 'wins' else 'loss' end; nowms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Bara servern.'; end if;
  perform set_config('harena.actor', 'defense_notice', true);
  insert into public.notices (user_id, from_user, kind, text, report, won, applied)
  values (p_uid, p_from, 'defense', left(p_text, 500), left(p_report, 200000), p_won, true);
  select data into d from public.gladiators where user_id = p_uid for update;
  if d is null or public.harena_dead(d) then return; end if;
  d := jsonb_set(d, '{stats}', coalesce(d -> 'stats', '{}'::jsonb) || jsonb_build_object(k, coalesce((d -> 'stats' ->> k)::int, 0) + 1));
  d := jsonb_set(d, '{hist}', public.harena_first(jsonb_build_array(jsonb_build_object('t', nowms, 'n', 'Försvar: ' || left(p_text, 500), 'w', p_won, 'rep', left(p_report, 200000), 'c', 'utm')) || coalesce(d -> 'hist', '[]'::jsonb), 50));
  update public.gladiators set data = d,
    wins = coalesce((d -> 'stats' ->> 'wins')::int, 0), losses = coalesce((d -> 'stats' ->> 'loss')::int, 0),
    ver = ver + 1, updated_at = now()
  where user_id = p_uid;
end $$;
revoke all on function public.defense_notice(uuid, uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.defense_notice(uuid, uuid, text, text, boolean) to service_role;

insert into public.protected_fields (key, note) values ('ach', 'bedrifter och historik'), ('hist', 'bedrifter och historik')
on conflict (key) do nothing;
insert into public.schema_version (version, name) values (19, 'bedrifter och historik låsta') on conflict do nothing;
commit;
