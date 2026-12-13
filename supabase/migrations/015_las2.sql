-- =====================================================================
-- HARENA – migrering 015: lås gladiatorns utveckling (fas 3.5)
-- Från och med nu ändras de här fälten bara av servern:
--   xp, lvl, pts, base, static, stats, school, pop, race  – grad, poäng, egenskaper, statistik
--   hp, tid, form, sick, laddT, formT                     – KP, tid och form
--   pets, petOn, mix, cd, travel, nu                      – följeslagare, mixturer, väntetider
-- Webbläsaren skickar serverns senaste värden för fälten när den sparar.
-- En ny gladiator kontrolleras: grad 1, högst 150 egenskapspoäng, en spelbar ras.
-- Kör efter 014. Kan köras flera gånger. Backa: kör 015_las2_down.sql.
-- =====================================================================
begin;

create or replace function public.harena_start(p jsonb) returns jsonb
language plpgsql stable set search_path = public as $$
declare k text; v jsonb; tot numeric := 0; nowms bigint := (extract(epoch from now()) * 1000)::bigint;
  d jsonb := jsonb_build_object('gold',120,'bank',0,'inv','[]'::jsonb,'eq','{}'::jsonb,'mats','{}'::jsonb,'job',null,'proj',null,'adv',null,
    'evDone','[]'::jsonb,'tgClaimed','[]'::jsonb,'chal','{}'::jsonb,'ctrainT',0,
    'xp',0,'lvl',1,'pts',0,'static','{}'::jsonb,'stats','{}'::jsonb,'school',1,'pop',0,'sick',0,'form',100,
    'laddT',nowms,'formT',nowms,'pets','[]'::jsonb,'petOn',null,'mix','[]'::jsonb,'cd','{}'::jsonb,'travel','{}'::jsonb,'nu',1);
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

insert into public.protected_fields (key, note) values
  ('xp', 'fas 3.5'), ('lvl', 'fas 3.5'), ('pts', 'fas 3.5'), ('base', 'fas 3.5'), ('static', 'fas 3.5'), ('stats', 'fas 3.5'),
  ('school', 'fas 3.5'), ('pop', 'fas 3.5'), ('race', 'fas 3.5'), ('hp', 'fas 3.5'), ('tid', 'fas 3.5'), ('form', 'fas 3.5'),
  ('sick', 'fas 3.5'), ('laddT', 'fas 3.5'), ('formT', 'fas 3.5'), ('pets', 'fas 3.5'), ('petOn', 'fas 3.5'), ('mix', 'fas 3.5'),
  ('cd', 'fas 3.5'), ('travel', 'fas 3.5'), ('nu', 'fas 3.5')
on conflict (key) do nothing;

insert into public.schema_version (version, name) values (15, 'gladiatorns utveckling låst')
on conflict do nothing;
commit;
