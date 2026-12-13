-- =====================================================================
-- HARENA – migrering 011: klanbyggnader och gruvan i databasen (fas 4)
--   clan_work : arbeta med rundor och silver på en klanbyggnad. Tiden och silvret
--               dras från gladiatorn i samma transaktion.
--   clan_mine : gruvans dagliga silver till kassan, en gång per dag.
-- Kraven per nivå är desamma som CBUILD i game.js.
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- =====================================================================
begin;

-- Kraven för nästa nivå: rundor och silver, samt högsta nivå (som CBUILD i game.js).
create or replace function public.harena_cbuild(b text, lv int, out max_lv int, out need_r int, out need_sm int, out name text)
language sql immutable as $$
  select x.m, x.r * lv, x.s * lv, x.n from (values
    ('sov', 8, 1500, 800, 'Sovsal'), ('tra', 6, 1500, 900, 'Träningslokal'), ('lar', 5, 1200, 700, 'Lärosal'),
    ('gru', 4, 1800, 500, 'Gruva'), ('for', 6, 1200, 0, 'Förrådsutrymme')) x(id, m, r, s, n)
  where x.id = b
$$;

create or replace function public.clan_work(cid text, b text, p_r int, p_sm int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.clans; g public.gladiators; uid uuid := auth.uid(); d jsonb; gd jsonb; p jsonb; lv int; pr int; ps int;
  cb record; rr int; ss int; tid int; gold int;
begin
  select * into c from public.clans where id = cid for update;
  select * into g from public.gladiators where user_id = uid for update;
  if c.id is null or g.user_id is null or g.clan is distinct from cid then return jsonb_build_object('ok', false, 'error', 'Du är inte med i klanen.'); end if;
  p := coalesce(c.data -> 'build' -> b, jsonb_build_object('lv', 1, 'r', 0, 'sm', 0));
  lv := coalesce((p ->> 'lv')::int, 1); pr := coalesce((p ->> 'r')::int, 0); ps := coalesce((p ->> 'sm')::int, 0);
  select * into cb from public.harena_cbuild(b, lv);
  if cb.max_lv is null then return jsonb_build_object('ok', false, 'error', 'Okänd byggnad.'); end if;
  if lv >= cb.max_lv then return jsonb_build_object('ok', false, 'error', 'Byggnaden är färdigbyggd.'); end if;
  gd := g.data; tid := coalesce((gd ->> 'tid')::int, 0); gold := coalesce((gd ->> 'gold')::int, 0);
  rr := greatest(0, least(coalesce(p_r, 0), tid, cb.need_r - pr));
  ss := greatest(0, least(coalesce(p_sm, 0), gold, cb.need_sm - ps));
  if rr = 0 and ss = 0 then return jsonb_build_object('ok', false, 'error', 'Ange rundor eller silvermynt.'); end if;
  perform set_config('harena.actor', 'clan_work', true);
  perform set_config('harena.ref', 'klan:' || cid, true);
  gd := jsonb_set(jsonb_set(gd, '{tid}', to_jsonb(tid - rr)), '{gold}', to_jsonb(gold - ss));
  update public.gladiators set data = gd, ver = ver + 1, updated_at = now() where user_id = uid;
  pr := pr + rr; ps := ps + ss;
  d := c.data;
  d := public.harena_clan_give(d, uid, g.name, 'r', rr);
  d := public.harena_clan_give(d, uid, g.name, 'sm', ss);
  d := public.harena_clan_log(d, g.name || ' arbetade ' || rr || ' rundor och gav ' || ss || ' sm till ' || cb.name);
  if pr >= cb.need_r and ps >= cb.need_sm then
    lv := lv + 1; pr := 0; ps := 0;
    d := public.harena_clan_log(d, cb.name || ' byggdes ut till grad ' || lv || '!');
  end if;
  d := jsonb_set(d, '{build}', coalesce(d -> 'build', '{}'::jsonb) || jsonb_build_object(b, jsonb_build_object('lv', lv, 'r', pr, 'sm', ps)));
  update public.clans set data = d, ver = ver + 1 where id = cid;
  return public.harena_me() || jsonb_build_object('lv', lv);
end $$;

-- Gruvan: nivå × 60 silvermynt till kassan, en gång per dag (svensk tid).
create or replace function public.clan_mine(cid text) returns int
language plpgsql security definer set search_path = public as $$
declare c public.clans; day text := to_char(now() at time zone 'Europe/Stockholm', 'YYYY-MM-DD'); lv int; d jsonb;
begin
  select * into c from public.clans where id = cid for update;
  if c.id is null or not exists (select 1 from public.gladiators where user_id = auth.uid() and clan = cid) then return 0; end if;
  if c.data ->> 'mineDay' = day then return 0; end if;
  lv := coalesce((c.data -> 'build' -> 'gru' ->> 'lv')::int, 1);
  d := jsonb_set(jsonb_set(c.data, '{mineDay}', to_jsonb(day)), '{bank}', to_jsonb(coalesce((c.data ->> 'bank')::numeric, 0) + lv * 60));
  d := public.harena_clan_log(d, 'Gruvan gav ' || (lv * 60) || ' silvermynt till kassan');
  update public.clans set data = d, ver = ver + 1 where id = cid;
  return lv * 60;
end $$;

create or replace function public.clan_update(cid text, expected_ver int, newdata jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.clans; d jsonb; uid uuid := auth.uid(); oldbank numeric; newbank numeric;
begin
  if uid is null then raise exception 'Inte inloggad'; end if;
  if newdata is null or jsonb_typeof(newdata) <> 'object' then raise exception 'Ogiltig data'; end if;
  if octet_length(newdata::text) > 1500000 then raise exception 'För mycket data'; end if;
  select * into c from public.clans where id = cid for update;
  if c.id is null then raise exception 'Klanen finns inte'; end if;
  if not (uid = c.leader or exists (select 1 from public.gladiators g where g.user_id = uid and g.clan = cid)) then
    raise exception 'Du är inte medlem i klanen'; end if;
  if c.ver <> expected_ver then return null; end if;

  d := public.harena_keep(newdata, c.data, 'apps');
  if not public.clan_can(c, 'rank') then
    d := public.harena_keep(d, c.data, 'ranks');
    d := public.harena_keep(d, c.data, 'mrank');
  end if;
  if not public.clan_can(c, 'acc') then
    d := public.harena_keep(d, c.data, 'invites');
    d := public.harena_keep(d, c.data, 'allowApps');
  end if;
  if not public.clan_can(c, 'bank') then d := public.harena_keep(d, c.data, 'tax'); end if;
  if not public.clan_can(c, 'news') then d := public.harena_keep(d, c.data, 'news'); end if;
  if uid is distinct from c.leader then d := public.harena_keep(d, c.data, 'bio'); end if;

  oldbank := coalesce((c.data ->> 'bank')::numeric, 0);
  newbank := coalesce((d ->> 'bank')::numeric, oldbank);
  if newbank < oldbank then d := jsonb_set(d, '{bank}', to_jsonb(oldbank)); end if;

  -- Förrådet ändras bara av clan_store_put och clan_store_take (migrering 010),
  -- så att föremål inte kan skapas eller kopieras från webbläsaren.
  d := public.harena_keep(d, c.data, 'store');
  -- Skatten som redan är betald i dag ändras bara av clan_tax.
  d := public.harena_keep(d, c.data, 'taxPaid');
  -- Klanbyggnaderna och gruvan ändras bara av clan_work och clan_mine (migrering 011).
  d := public.harena_keep(d, c.data, 'build');
  d := public.harena_keep(d, c.data, 'mineDay');

  update public.clans set data = d, ver = c.ver + 1 where id = cid returning * into c;
  return to_jsonb(c);
end $$;

revoke all on function public.clan_work(text, text, int, int), public.clan_mine(text) from public, anon;
grant execute on function public.clan_work(text, text, int, int), public.clan_mine(text) to authenticated;

insert into public.schema_version (version, name) values (11, 'klanbyggnader och gruvan i databasen')
on conflict do nothing;
commit;
