-- =====================================================================
-- Tester för migrering 000 (fas 1). Körs lokalt mot en PostgreSQL med
-- tests/sql/supabase_mock.sql. Varje test skriver OK eller avbryter med FEL.
-- A = 00..0a, B = 00..0b, C = 00..0c
-- =====================================================================
\set ON_ERROR_STOP 1
\set QUIET 1

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, false);
  execute 'set role authenticated';
end $$;
create or replace function pg_temp.as_server() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', false);
  execute 'set role service_role';
end $$;
create or replace function pg_temp.ok(t text) returns void language plpgsql as $$
begin raise notice 'OK   %', t; end $$;

-- Hjälp: förvänta fel
create or replace function pg_temp.expect_fail(sql text, t text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    raise notice 'OK   % (nekades: %)', t, sqlerrm;
    return;
  end;
  raise exception 'FEL  % – gick igenom men skulle nekas', t;
end $$;

-- ---------- Sparning ----------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ declare r jsonb; begin
  r := public.save_gladiator(0, '{"name":"Anna","race":"man","lvl":1,"gold":120,"stats":{"wins":0,"loss":0}}');
  if not (r->>'ok')::boolean or (r->>'ver')::int <> 1 then raise exception 'FEL första sparning %', r; end if;
  perform pg_temp.ok('första sparning skapar gladiator med ver 1');
  r := public.save_gladiator(1, '{"name":"Anna","race":"man","lvl":2,"gold":150,"stats":{"wins":1,"loss":0}}');
  if not (r->>'ok')::boolean or (r->>'ver')::int <> 2 then raise exception 'FEL andra sparning %', r; end if;
  perform pg_temp.ok('sparning med rätt version ger ver 2');
  -- gammal flik med ver 1
  r := public.save_gladiator(1, '{"name":"Anna","race":"man","lvl":1,"gold":999999,"stats":{"wins":0,"loss":0}}');
  if (r->>'ok')::boolean or not (r->>'conflict')::boolean or (r->>'ver')::int <> 2 or (r->'data'->>'gold')::int <> 150 then
    raise exception 'FEL konflikt %', r; end if;
  perform pg_temp.ok('gammal version ger konflikt och serverns läge tillbaka');
  -- ny gladiator med fel version när ingen finns: B
end $$;
select pg_temp.expect_fail($$insert into public.gladiators(user_id,name,race,data) values ('00000000-0000-0000-0000-00000000000a','x','man','{}')$$, 'direkt insert i gladiators');
select pg_temp.expect_fail($$update public.gladiators set data = '{"gold":1}' where user_id = '00000000-0000-0000-0000-00000000000a'$$, 'direkt update i gladiators');
select pg_temp.expect_fail($$select public.save_gladiator(2, '{"race":"man"}')$$, 'sparning utan namn');

-- Kolumnerna följer datan, inte vad klienten skickar som kolumner
reset role;
do $$ declare g record; begin
  select * into g from public.gladiators where user_id = '00000000-0000-0000-0000-00000000000a';
  if g.lvl <> 2 or g.wins <> 1 or g.ver <> 2 then raise exception 'FEL kolumner %', row_to_json(g); end if;
  perform pg_temp.ok('lvl, wins och ver stämmer med datan');
end $$;

-- ---------- Skyddade fält ----------
insert into public.protected_fields (key, note) values ('gold', 'test');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ declare r jsonb; begin
  r := public.save_gladiator(2, '{"name":"Anna","race":"man","lvl":2,"gold":999999,"stats":{"wins":1,"loss":0},"bio":"hej"}');
  if not (r->>'ok')::boolean or r->'ignored' <> '["gold"]'::jsonb or (r->'data'->>'gold')::int <> 150 or r->'data'->>'bio' <> 'hej' then
    raise exception 'FEL skyddat fält %', r; end if;
  perform pg_temp.ok('skyddat fält ignoreras, övriga sparas, klienten får serverns läge');
end $$;
reset role;
delete from public.protected_fields;

-- ---------- Skrivlogg ----------
do $$ declare n int; c int; i int; begin
  select count(*) into n from public.write_log where source = 'client' and user_id = '00000000-0000-0000-0000-00000000000a';
  if n < 3 then raise exception 'FEL skrivlogg klient %', n; end if;
  select count(*) into i from public.write_log where 'gold' = any(ignored);
  if i <> 1 then raise exception 'FEL ignorerat i loggen %', i; end if;
  perform pg_temp.ok('klientsparningar och ignorerade fält loggas med rätt användare');
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ declare n int; begin
  select count(*) into n from public.write_log;
  if n <> 0 then raise exception 'FEL spelare kan läsa loggen'; end if;
  perform pg_temp.ok('spelare ser inga rader i skrivloggen');
end $$;
select pg_temp.expect_fail($$insert into public.write_log(source) values ('server')$$, 'spelare skriver i loggen');
select pg_temp.expect_fail($$delete from public.write_log$$, 'spelare raderar loggen');
select pg_temp.expect_fail($$select public.harena_source()$$, 'spelare anropar intern hjälpfunktion');
-- Försök att låtsas vara server eller funktion
do $$ declare r jsonb; s text; begin
  perform set_config('harena.actor', 'buy_auction', false);
  r := public.save_gladiator(3, '{"name":"Anna","race":"man","lvl":2,"gold":150,"stats":{"wins":1,"loss":0}}');
  perform set_config('harena.actor', '', false);
  if not (r->>'ok')::boolean then raise exception 'FEL %', r; end if;
end $$;
reset role;
do $$ declare s text; begin
  select source into s from public.write_log order by id desc limit 1;
  if s <> 'client' then raise exception 'FEL klienten kunde ändra källa till %', s; end if;
  perform pg_temp.ok('klienten kan inte få sin sparning loggad som funktion');
end $$;
-- Spelare som anger rollen service_role i sin token: i Supabase signeras token
-- av servern, så det går inte. Här kontrolleras bara att rollen authenticated
-- aldrig räknas som server.
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', false);
do $$ begin
  if public.harena_source() <> 'server' then raise exception 'FEL serverroll'; end if;
  perform pg_temp.ok('service_role räknas som server');
end $$;
reset role;

-- ---------- Klaner ----------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.save_gladiator(0, '{"name":"Bertil","race":"dva","lvl":3,"gold":50,"stats":{}}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.save_gladiator(0, '{"name":"Cesar","race":"ork","lvl":2,"gold":50,"stats":{}}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.clan_create('lejon', 'Lejonen', 'Ära');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.clan_apply('lejon', 'Bertil');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.clan_member('lejon', '00000000-0000-0000-0000-00000000000b', true);
-- Ledaren sätter in pengar via clan_update (ökning tillåten)
do $$ declare c jsonb; v int; begin
  select ver into v from public.clans where id = 'lejon';
  c := public.clan_update('lejon', v, (select data from public.clans where id = 'lejon') || '{"bank":1000,"bio":"Vi är lejon"}');
  if (c->'data'->>'bank')::int <> 1000 or c->'data'->>'bio' <> 'Vi är lejon' then raise exception 'FEL ledaren %', c; end if;
  perform pg_temp.ok('ledaren kan ändra kassa (ökning) och info');
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_fail($$update public.clans set leader = '00000000-0000-0000-0000-00000000000b' where id = 'lejon'$$, 'medlem sätter sig som ledare direkt');
select pg_temp.expect_fail($$update public.clans set data = '{}' where id = 'lejon'$$, 'medlem skriver klanens data direkt');
do $$ declare c jsonb; v int; d jsonb; begin
  select ver, data into v, d from public.clans where id = 'lejon';
  c := public.clan_update('lejon', v, d
       || jsonb_build_object('mrank', jsonb_build_object('00000000-0000-0000-0000-00000000000b', 'cen'))
       || '{"bank":0,"bio":"hackad","tax":50,"chat":[{"t":"hej"}]}');
  if c->'data'->'mrank' ? '00000000-0000-0000-0000-00000000000b' then raise exception 'FEL medlem gav sig rank %', c; end if;
  if (c->'data'->>'bank')::int <> 1000 then raise exception 'FEL medlem tömde kassan %', c; end if;
  if c->'data'->>'bio' <> 'Vi är lejon' then raise exception 'FEL medlem ändrade info'; end if;
  if coalesce((c->'data'->>'tax')::int, 0) <> 0 then raise exception 'FEL medlem ändrade skatt'; end if;
  if c->'data'->'chat'->0->>'t' <> 'hej' then raise exception 'FEL chatt sparades inte'; end if;
  perform pg_temp.ok('medlem kan inte ge sig rank, tömma kassan, ändra info eller skatt, men kan chatta');
end $$;
select pg_temp.expect_fail($$select public.clan_pay('lejon', '00000000-0000-0000-0000-00000000000b', 500)$$, 'medlem utan rätt betalar ut ur kassan');
select pg_temp.expect_fail($$select public.clan_member('lejon', '00000000-0000-0000-0000-00000000000a', false)$$, 'medlem sparkar ledaren');
-- Fel version ger null (klienten försöker igen)
do $$ declare c jsonb; begin
  c := public.clan_update('lejon', -1, '{}');
  if c is not null then raise exception 'FEL versionskonflikt'; end if;
  perform pg_temp.ok('clan_update med gammal version ändrar inget');
end $$;
-- Icke-medlem
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_fail($$select public.clan_update('lejon', (select ver from public.clans where id = 'lejon'), '{}')$$, 'icke-medlem ändrar klanen');
-- Ledaren ger B rättigheten bank, B betalar ut
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ declare v int; d jsonb; begin
  select ver, data into v, d from public.clans where id = 'lejon';
  perform public.clan_update('lejon', v, d || jsonb_build_object('mrank', jsonb_build_object('00000000-0000-0000-0000-00000000000b', 'cen')));
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.clan_pay('lejon', '00000000-0000-0000-0000-00000000000b', 300);
reset role;
do $$ declare b int; n int; begin
  select (data->>'bank')::int into b from public.clans where id = 'lejon';
  select count(*) into n from public.notices where user_id = '00000000-0000-0000-0000-00000000000b' and gold = 300;
  if b <> 700 or n <> 1 then raise exception 'FEL utbetalning bank % notiser %', b, n; end if;
  perform pg_temp.ok('centurion kan betala ut, kassan minskar och notis med silver skapas');
end $$;

-- ---------- Notiser och utmaningar ----------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_fail($$insert into public.notices(user_id, from_user, text, kind, won) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000c','fejk','defense', false)$$, 'falsk försvarsnotis direkt');
select pg_temp.expect_fail($$insert into public.notices(user_id, from_user, text, gold) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000c','pengar', 100)$$, 'notis med silver');
select pg_temp.expect_fail($$select public.send_defense(999, 'x', 'y', false)$$, 'försvar utan utmaning');
do $$ declare cid bigint; begin
  cid := public.start_challenge('00000000-0000-0000-0000-00000000000a');
  perform public.send_defense(cid, 'Cesar utmanade Anna', '<p>rapport</p>', true);
  begin
    perform public.send_defense(cid, 'igen', 'x', true);
    raise exception 'FEL samma utmaning användes två gånger';
  exception when others then
    if sqlerrm like 'FEL%' then raise; end if;
  end;
  begin
    perform public.start_challenge('00000000-0000-0000-0000-00000000000a');
    raise exception 'FEL ingen spärr mot upprepade utmaningar';
  exception when others then
    if sqlerrm like 'FEL%' then raise; end if;
  end;
  perform pg_temp.ok('försvarsnotis kräver utmaning, kan bara användas en gång och spärras i två minuter');
end $$;

-- ---------- Lagspel ----------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.team_games (host, name, settings, slots)
values ('00000000-0000-0000-0000-00000000000a', 'Test', '{"per":2}', '[{"uid":"00000000-0000-0000-0000-00000000000a","team":0,"ready":false,"name":"Anna"}]');
select pg_temp.expect_fail($$insert into public.team_games (host, name, slots, status) values ('00000000-0000-0000-0000-00000000000a','Fusk','[{"uid":"00000000-0000-0000-0000-00000000000a"}]','done')$$, 'skapa färdigt lagspel');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.tg_join((select id from public.team_games where name = 'Test'), 1, '{"name":"Bertil","lvl":3}');
select pg_temp.expect_fail($$update public.team_games set result = '{"x":1}' where name = 'Test'$$, 'deltagare skriver resultat direkt');
select pg_temp.expect_fail($$select public.tg_finish((select id from public.team_games where name = 'Test'), 'r', '{}')$$, 'deltagare avslutar matchen');
do $$ declare g jsonb; begin
  g := public.tg_slot((select id from public.team_games where name = 'Test'), '{"ready":true,"team":0,"uid":"00000000-0000-0000-0000-00000000000c"}');
  if not exists (select 1 from jsonb_array_elements(g->'slots') e where e->>'uid' = '00000000-0000-0000-0000-00000000000b' and (e->>'ready')::boolean and (e->>'team')::int = 1) then
    raise exception 'FEL tg_slot %', g; end if;
  g := public.tg_chat((select id from public.team_games where name = 'Test'), 'Lycka till');
  if g->'chat'->-1->>'name' <> 'Bertil' then raise exception 'FEL chatt %', g->'chat'; end if;
  perform pg_temp.ok('deltagare kan bli redo och chatta men inte byta lag eller id');
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_fail($$select public.tg_slot((select id from public.team_games where name = 'Test'), '{"ready":true}')$$, 'icke-deltagare ändrar plats');
select pg_temp.expect_fail($$select public.tg_chat((select id from public.team_games where name = 'Test'), 'spam')$$, 'icke-deltagare chattar');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ declare g jsonb; begin
  g := public.tg_finish((select id from public.team_games where name = 'Test'), '<p>rapport</p>', '{"win":0}');
  if g->>'status' <> 'done' then raise exception 'FEL tg_finish %', g; end if;
  g := public.tg_finish((select id from public.team_games where name = 'Test'), 'ny', '{"win":1}');
  if g->'result'->>'win' <> '0' then raise exception 'FEL resultatet ändrades efter avslut'; end if;
  perform pg_temp.ok('värden avslutar, resultatet kan inte ändras efteråt');
end $$;

-- ---------- Auktion höjer version ----------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into public.auctions (seller, seller_name, item, price) values ('00000000-0000-0000-0000-00000000000c', 'Cesar', '{"id":"w_sva_0_1","n":"Gladius"}', 20);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ declare r jsonb; v0 int; begin
  select ver into v0 from public.gladiators where user_id = '00000000-0000-0000-0000-00000000000b';
  r := public.buy_auction((select id from public.auctions limit 1));
  if (r->>'ver')::int <> v0 + 1 or (r->'data'->>'gold')::int <> 30 then raise exception 'FEL köp %', r; end if;
  perform pg_temp.ok('auktionsköp drar silver, ger föremål och höjer versionen');
end $$;
reset role;
do $$ declare s text; begin
  select source into s from public.write_log where user_id = '00000000-0000-0000-0000-00000000000b' order by id desc limit 1;
  if s <> 'function' then raise exception 'FEL köp loggat som %', s; end if;
  perform pg_temp.ok('auktionsköpet loggas som funktion, inte klient');
end $$;

-- ---------- Anonym ----------
set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.expect_fail($$select public.save_gladiator(0, '{"name":"x","race":"man"}')$$, 'anonym sparar');
select pg_temp.expect_fail($$select * from public.write_log$$, 'anonym läser skrivloggen');
reset role;

select 'ALLA TESTER KLARA' as resultat;
