-- =====================================================================
-- HARENA – migrering 016: Kejsarens förråd
--  * legTok (legendens poletter) ändras bara av servern.
--  * Legendföremål (id som börjar med L_) kan inte auktioneras eller lämnas i klanens förråd.
-- Kör efter 015. Kan köras flera gånger. Lägg sedan in funktionen "fight" på nytt.
-- =====================================================================
begin;

create or replace function public.harena_start(p jsonb) returns jsonb
language plpgsql stable set search_path = public as $$
declare k text; v jsonb; tot numeric := 0; nowms bigint := (extract(epoch from now()) * 1000)::bigint;
  d jsonb := jsonb_build_object('gold',120,'bank',0,'inv','[]'::jsonb,'eq','{}'::jsonb,'mats','{}'::jsonb,'job',null,'proj',null,'adv',null,
    'evDone','[]'::jsonb,'tgClaimed','[]'::jsonb,'chal','{}'::jsonb,'ctrainT',0,
    'xp',0,'lvl',1,'pts',0,'static','{}'::jsonb,'stats','{}'::jsonb,'school',1,'pop',0,'sick',0,'form',100,
    'laddT',nowms,'formT',nowms,'pets','[]'::jsonb,'petOn',null,'mix','[]'::jsonb,'cd','{}'::jsonb,'travel','{}'::jsonb,'nu',1,'legTok','{}'::jsonb);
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

create or replace function public.auction_create(p_u int, p_mat text, p_qty int, p_start int, p_buyout int, p_hours int, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g public.gladiators; d jsonb; it jsonb; have int; uid uuid := auth.uid(); nm text;
begin
  if uid is null then raise exception 'Inte inloggad'; end if;
  if p_start is null or p_start < 1 or p_start > 10000000 then return jsonb_build_object('ok', false, 'error', 'Ogiltigt startpris.'); end if;
  if p_buyout is not null and (p_buyout < p_start or p_buyout > 10000000) then return jsonb_build_object('ok', false, 'error', 'Utköpspriset måste vara minst startpriset.'); end if;
  if p_hours not in (1, 3, 6, 12, 24, 48, 72, 168) then return jsonb_build_object('ok', false, 'error', 'Ogiltig tid.'); end if;
  select * into g from public.gladiators where user_id = uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Du har ingen gladiator.'); end if;
  if public.harena_dead(g.data) then return jsonb_build_object('ok', false, 'error', 'Din gladiator är död.'); end if;
  if (select count(*) from public.auctions where seller = uid and status = 'open') >= 20 then
    return jsonb_build_object('ok', false, 'error', 'Du kan ha högst 20 auktioner samtidigt.'); end if;
  d := g.data;
  nm := left(coalesce(nullif(trim(p_name), ''), 'Vara'), 60);
  perform set_config('harena.actor', 'auction_create', true);
  if p_mat is not null then
    have := coalesce((d -> 'mats' ->> p_mat)::int, 0);
    if p_qty is null or p_qty < 1 or p_qty > have then return jsonb_build_object('ok', false, 'error', 'Du har inte så mycket av materialet.'); end if;
    d := jsonb_set(d, '{mats}', (d -> 'mats') || jsonb_build_object(p_mat, have - p_qty));
    insert into public.auctions (seller, seller_name, item, price, kind, qty, start_price, buyout, ends_at)
    values (uid, g.name, jsonb_build_object('id', p_mat, 'n', nm), p_start, 'mat', p_qty, p_start, p_buyout, now() + make_interval(hours => p_hours));
  else
    select i into it from jsonb_array_elements(coalesce(d -> 'inv', '[]'::jsonb)) i where (i ->> 'u')::int = p_u;
    if it is null then return jsonb_build_object('ok', false, 'error', 'Föremålet finns inte.'); end if;
    if exists (select 1 from jsonb_each(coalesce(d -> 'eq', '{}'::jsonb)) e where e.value = to_jsonb(p_u)) then
      return jsonb_build_object('ok', false, 'error', 'Du bär föremålet. Ta av det först.'); end if;
    if (it ->> 'id') like 'L\_%' then
      return jsonb_build_object('ok', false, 'error', 'Legendföremål är bundna och kan inte auktioneras.'); end if;
    if jsonb_array_length(coalesce(it -> 'ench', '[]'::jsonb)) > 0 then
      return jsonb_build_object('ok', false, 'error', 'Besvärjda föremål är bundna och kan inte auktioneras.'); end if;
    d := jsonb_set(d, '{inv}', (select coalesce(jsonb_agg(i), '[]'::jsonb) from jsonb_array_elements(d -> 'inv') i where (i ->> 'u')::int <> p_u));
    insert into public.auctions (seller, seller_name, item, price, kind, qty, start_price, buyout, ends_at)
    values (uid, g.name, jsonb_build_object('id', it ->> 'id', 'n', nm), p_start, 'item', 1, p_start, p_buyout, now() + make_interval(hours => p_hours));
  end if;
  update public.gladiators set data = d, ver = ver + 1, updated_at = now() where user_id = uid;
  return public.harena_me();
end $$;

create or replace function public.clan_store_put(cid text, p_u int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.clans; g public.gladiators; uid uuid := auth.uid(); d jsonb; gd jsonb; it jsonb; lv int;
begin
  select * into c from public.clans where id = cid for update;
  select * into g from public.gladiators where user_id = uid for update;
  if c.id is null or g.user_id is null or g.clan is distinct from cid then return jsonb_build_object('ok', false, 'error', 'Du är inte med i klanen.'); end if;
  gd := g.data;
  select i into it from jsonb_array_elements(coalesce(gd -> 'inv', '[]'::jsonb)) i where (i ->> 'u')::int = p_u;
  if it is null then return jsonb_build_object('ok', false, 'error', 'Föremålet finns inte.'); end if;
  if (it ->> 'id') like 'L\_%' then return jsonb_build_object('ok', false, 'error', 'Legendföremål är bundna och kan inte lämnas i förrådet.'); end if;
  if exists (select 1 from jsonb_each(coalesce(gd -> 'eq', '{}'::jsonb)) e where e.value = to_jsonb(p_u)) then
    return jsonb_build_object('ok', false, 'error', 'Du bär föremålet. Ta av det först.'); end if;
  -- Förrådets storlek: 10 platser plus 5 per nivå av klanbyggnaden "for" (som cStoreMax i game.js).
  lv := coalesce((c.data -> 'build' -> 'for' ->> 'lv')::int, 1);
  if jsonb_array_length(case when jsonb_typeof(c.data -> 'store') = 'array' then c.data -> 'store' else '[]'::jsonb end) >= 10 + lv * 5 then
    return jsonb_build_object('ok', false, 'error', 'Förrådet är fullt.'); end if;
  perform set_config('harena.actor', 'clan_store_put', true);
  perform set_config('harena.ref', 'klan:' || cid, true);
  gd := jsonb_set(gd, '{inv}', (select coalesce(jsonb_agg(i), '[]'::jsonb) from jsonb_array_elements(gd -> 'inv') i where (i ->> 'u')::int <> p_u));
  update public.gladiators set data = gd, ver = ver + 1, updated_at = now() where user_id = uid;
  d := jsonb_set(c.data, '{store}', coalesce(case when jsonb_typeof(c.data -> 'store') = 'array' then c.data -> 'store' end, '[]'::jsonb)
         || jsonb_build_array(jsonb_build_object('id', it ->> 'id', 'ench', coalesce(it -> 'ench', '[]'::jsonb), 'by', g.name)));
  d := public.harena_clan_give(d, uid, g.name, 'it', 1);
  d := public.harena_clan_log(d, g.name || ' lämnade ett föremål i förrådet');
  update public.clans set data = d, ver = ver + 1 where id = cid;
  return public.harena_me();
end $$;

insert into public.protected_fields (key, note) values ('legTok', 'kejsarens förråd') on conflict (key) do nothing;
insert into public.schema_version (version, name) values (16, 'Kejsarens förråd') on conflict do nothing;
commit;
