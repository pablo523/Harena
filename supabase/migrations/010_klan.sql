-- =====================================================================
-- HARENA – migrering 010: klanens silver och förråd på servern (fas 4)
--   clan_donate     : skänk silver till kassan (dras från gladiatorn i databasen)
--   clan_tax        : dagens skatt till kassan, en gång per dag och medlem
--   clan_pay        : utbetalning från kassan går direkt till mottagaren
--   clan_store_put  : lämna ett föremål i förrådet
--   clan_store_take : hämta ett föremål (kräver rätten att ta)
--   clan_create     : kostar 200 silvermynt, dras i databasen
-- Notiser kan inte längre ge silver: klienten kunde skicka en notis till sig själv
-- med silver. Olästa notiser med silver betalas ut direkt av migreringen.
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- =====================================================================
begin;

-- Notiser: silver betalas ut nu och kan inte skickas längre.
do $$ declare n record; begin
  for n in select * from public.notices where gold > 0 and not seen loop
    perform public.harena_add_gold(n.user_id, n.gold, 'migrering 010');
  end loop;
  update public.notices set gold = 0 where gold > 0;
end $$;
drop policy if exists "skicka notis" on public.notices;
create policy "skicka notis" on public.notices for insert
  with check (auth.uid() = from_user and kind = 'info' and gold = 0);

create or replace function public.harena_clan_log(d jsonb, t text) returns jsonb
language sql immutable as $$
  select jsonb_set(d, '{log}', (jsonb_build_array(jsonb_build_object('at', (extract(epoch from now()) * 1000)::bigint, 't', t))
     || coalesce((select jsonb_agg(e) from (select e from jsonb_array_elements(case when jsonb_typeof(d -> 'log') = 'array' then d -> 'log' else '[]'::jsonb end) e limit 199) x), '[]'::jsonb)))
$$;
create or replace function public.harena_clan_give(d jsonb, uid uuid, gname text, f text, n int) returns jsonb
language sql immutable as $$
  select jsonb_set(d, '{contrib}', coalesce(d -> 'contrib', '{}'::jsonb) || jsonb_build_object(uid::text,
    coalesce(d -> 'contrib' -> uid::text, jsonb_build_object('sm', 0, 'r', 0, 'it', 0))
      || jsonb_build_object('name', gname, f, coalesce((d -> 'contrib' -> uid::text ->> f)::int, 0) + n)))
$$;

create or replace function public.clan_donate(cid text, amount int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.clans; g public.gladiators; uid uuid := auth.uid(); d jsonb;
begin
  if amount is null or amount < 1 then return jsonb_build_object('ok', false, 'error', 'Ange ett belopp.'); end if;
  select * into c from public.clans where id = cid for update;
  select * into g from public.gladiators where user_id = uid for update;
  if c.id is null or g.user_id is null or g.clan is distinct from cid then return jsonb_build_object('ok', false, 'error', 'Du är inte med i klanen.'); end if;
  if coalesce((g.data ->> 'gold')::int, 0) < amount then return jsonb_build_object('ok', false, 'error', 'Du har inte så mycket silver.'); end if;
  perform set_config('harena.ref', 'klan:' || cid, true);
  perform public.harena_add_gold(uid, -amount, 'clan_donate');
  d := jsonb_set(c.data, '{bank}', to_jsonb(coalesce((c.data ->> 'bank')::numeric, 0) + amount));
  d := public.harena_clan_give(d, uid, g.name, 'sm', amount);
  d := public.harena_clan_log(d, g.name || ' skänkte ' || amount || ' silvermynt till kassan');
  update public.clans set data = d, ver = ver + 1 where id = cid;
  return public.harena_me();
end $$;

-- Dagens skatt: procent av silvret (högst 500 sm), en gång per dag och medlem.
create or replace function public.clan_tax(cid text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.clans; g public.gladiators; uid uuid := auth.uid(); d jsonb; tax int; n int; day text := to_char(now() at time zone 'Europe/Stockholm', 'YYYY-MM-DD');
begin
  select * into c from public.clans where id = cid for update;
  select * into g from public.gladiators where user_id = uid for update;
  if c.id is null or g.user_id is null or g.clan is distinct from cid then return jsonb_build_object('ok', false, 'error', 'Du är inte med i klanen.'); end if;
  if c.data -> 'taxPaid' ->> uid::text = day then return public.harena_me() || jsonb_build_object('paid', 0); end if;
  tax := coalesce((c.data ->> 'tax')::int, 0);
  n := least(500, floor(coalesce((g.data ->> 'gold')::int, 0) * tax / 100.0)::int);
  d := jsonb_set(c.data, '{taxPaid}', coalesce(c.data -> 'taxPaid', '{}'::jsonb) || jsonb_build_object(uid::text, day));
  if n > 0 then
    perform set_config('harena.ref', 'klan:' || cid, true);
    perform public.harena_add_gold(uid, -n, 'clan_tax');
    d := jsonb_set(d, '{bank}', to_jsonb(coalesce((d ->> 'bank')::numeric, 0) + n));
    d := public.harena_clan_give(d, uid, g.name, 'sm', n);
    d := public.harena_clan_log(d, g.name || ' betalade ' || n || ' silvermynt i skatt');
  end if;
  update public.clans set data = d, ver = ver + 1 where id = cid;
  return public.harena_me() || jsonb_build_object('paid', n);
end $$;

-- Utbetalning från kassan: silvret går direkt till mottagaren.
create or replace function public.clan_pay(cid text, uid uuid, amount int) returns void
language plpgsql security definer set search_path = public as $$
declare c public.clans; b numeric;
begin
  select * into c from public.clans where id = cid for update;
  if c.id is null then raise exception 'Klanen finns inte'; end if;
  if not public.clan_can(c, 'bank') then raise exception 'Du får inte hantera kassan'; end if;
  if amount is null or amount <= 0 then raise exception 'Fel belopp'; end if;
  if not exists (select 1 from public.gladiators where user_id = uid and clan = cid) then raise exception 'Inte medlem'; end if;
  b := coalesce((c.data ->> 'bank')::numeric, 0);
  if b < amount then raise exception 'Kassan räcker inte'; end if;
  update public.clans set data = jsonb_set(c.data, '{bank}', to_jsonb(b - amount)), ver = ver + 1 where id = cid;
  perform set_config('harena.ref', 'klan:' || cid, true);
  perform public.harena_add_gold(uid, amount, 'clan_pay');
  perform public.harena_notice(uid, 'Du fick ' || amount || ' silvermynt från klankassan.');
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

create or replace function public.clan_store_take(cid text, idx int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.clans; g public.gladiators; uid uuid := auth.uid(); st jsonb; it jsonb; gd jsonb; nu int;
begin
  select * into c from public.clans where id = cid for update;
  select * into g from public.gladiators where user_id = uid for update;
  if c.id is null or g.user_id is null or g.clan is distinct from cid then return jsonb_build_object('ok', false, 'error', 'Du är inte med i klanen.'); end if;
  if not public.clan_can(c, 'take') then return jsonb_build_object('ok', false, 'error', 'Du får inte ta från förrådet.'); end if;
  st := case when jsonb_typeof(c.data -> 'store') = 'array' then c.data -> 'store' else '[]'::jsonb end;
  if idx is null or idx < 0 or idx >= jsonb_array_length(st) then return jsonb_build_object('ok', false, 'error', 'Föremålet finns inte längre.'); end if;
  it := st -> idx;
  perform set_config('harena.actor', 'clan_store_take', true);
  perform set_config('harena.ref', 'klan:' || cid, true);
  gd := g.data; nu := coalesce((gd ->> 'nu')::int, 1);
  gd := jsonb_set(gd, '{inv}', coalesce(gd -> 'inv', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('u', nu, 'id', it ->> 'id', 'ench', coalesce(it -> 'ench', '[]'::jsonb))));
  gd := jsonb_set(gd, '{nu}', to_jsonb(nu + 1));
  update public.gladiators set data = gd, ver = ver + 1, updated_at = now() where user_id = uid;
  update public.clans set data = public.harena_clan_log(jsonb_set(c.data, '{store}', st - idx), g.name || ' hämtade ett föremål från förrådet'), ver = ver + 1 where id = cid;
  return public.harena_me();
end $$;

-- Att grunda en klan kostar 200 silvermynt.
create or replace function public.clan_create(cid text, cname text, cmotto text) returns void
language plpgsql security definer set search_path = public as $$
declare g public.gladiators;
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  select * into g from public.gladiators where user_id = auth.uid() and not dead for update;
  if not found then raise exception 'Du har ingen gladiator'; end if;
  if g.clan is not null then raise exception 'Du är redan med i en klan'; end if;
  if coalesce((g.data ->> 'gold')::int, 0) < 200 then raise exception 'Det kostar 200 silvermynt att grunda en klan'; end if;
  insert into public.clans (id, name, motto, leader, data)
  values (cid, cname, cmotto, auth.uid(), jsonb_build_object('allowApps', true, 'bank', 0, 'tax', 0));
  perform public.harena_add_gold(auth.uid(), -200, 'clan_create');
  perform set_config('harena.actor', 'clan_create', true);
  update public.gladiators set clan = cid where user_id = auth.uid();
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

  update public.clans set data = d, ver = c.ver + 1 where id = cid returning * into c;
  return to_jsonb(c);
end $$;

revoke all on function public.harena_clan_log(jsonb, text), public.harena_clan_give(jsonb, uuid, text, text, int) from public, anon, authenticated;
revoke all on function public.clan_donate(text, int), public.clan_tax(text), public.clan_store_put(text, int), public.clan_store_take(text, int) from public, anon;
grant execute on function public.clan_donate(text, int), public.clan_tax(text), public.clan_store_put(text, int), public.clan_store_take(text, int) to authenticated;

insert into public.schema_version (version, name) values (10, 'klanens silver och förråd på servern')
on conflict do nothing;
commit;
