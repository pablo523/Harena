-- =====================================================================
-- HARENA – MIGRERING 000: rent schema (fas 1, säkerhet)
--
-- Kör supabase/backup_fore_fas1.sql FÖRST.
-- Kör sedan hela den här filen i Supabase: SQL Editor -> New query -> Run.
--
-- VARNING: filen tömmer alla spelets tabeller (gladiatorer, klaner, lagspel,
-- auktioner, brev, forum, notiser). Konton (auth.users) och profiler med
-- admin-flaggan behålls.
--
-- Vad som är nytt jämfört med de gamla filerna (supabase/legacy/):
--   * gladiators sparas bara via save_gladiator() med versionskontroll (ver).
--   * write_log loggar vilka fält som ändras och av vem. Spelare kan inte påverka den.
--   * protected_fields: lista över fält som klienten inte får ändra (tom i fas 1).
--   * clans kan bara ändras via funktioner som kontrollerar behörighet i databasen.
--   * team_games kan bara ändras via funktioner. Bara värden avslutar matchen.
--   * Försvarsnotiser kräver en registrerad utmaning (start_challenge/send_defense).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Ta bort gammalt (utom profiler och kontot)
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = any (array[
        'contribute','buy_auction','claim_notice','bump_thread',
        'clan_can','clan_create','clan_apply','clan_member','clan_reject','clan_pay','clan_update',
        'tg_join','tg_leave','tg_slot','tg_chat','tg_finish',
        'save_gladiator','start_challenge','send_defense',
        'harena_source','harena_keep','harena_changed_keys','harena_guard_gladiator','harena_log_gladiator',
        'is_admin'])
  loop
    execute 'drop function if exists ' || r.sig || ' cascade';
  end loop;
end $$;

drop table if exists public.write_log, public.protected_fields, public.challenges, public.team_games,
  public.auctions, public.clans, public.world, public.votes, public.news, public.posts, public.threads,
  public.letters, public.notices, public.gladiators, public.schema_version cascade;

-- ---------------------------------------------------------------------
-- 1. Schemaversion
-- ---------------------------------------------------------------------
create table public.schema_version (
  version int primary key,
  name text not null,
  applied_at timestamptz not null default now()
);
alter table public.schema_version enable row level security;
create policy "schemaversion syns" on public.schema_version for select using (true);

-- ---------------------------------------------------------------------
-- 2. Profiler (behålls) och admin
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 3 and 20),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiler syns för alla" on public.profiles;
create policy "profiler syns för alla" on public.profiles for select using (true);
drop policy if exists "skapa egen profil" on public.profiles;
create policy "skapa egen profil" on public.profiles for insert with check (auth.uid() = id and is_admin = false);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'username', 'spelare_' || substr(new.id::text, 1, 6)))
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Konton som saknar profil får en (t.ex. om profiler raderats tidigare).
insert into public.profiles (id, username)
select u.id,
       case when char_length(coalesce(u.raw_user_meta_data->>'username', '')) between 3 and 20
            then u.raw_user_meta_data->>'username'
            else 'spelare_' || substr(u.id::text, 1, 6) end
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict do nothing;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- ---------------------------------------------------------------------
-- 3. Hjälpfunktioner
-- ---------------------------------------------------------------------
-- Vem gör ändringen? Avgörs helt i databasen:
--   server   = Edge Function med serverns nyckel (JWT-rollen service_role)
--   client   = klientens sparning via save_gladiator()
--   function = en annan databasfunktion (klaner, auktioner m.m.)
--   direct   = ingen av ovan (t.ex. SQL Editor)
-- Flaggan harena.actor sätts bara inifrån databasfunktioner (set_config med
-- is_local = true gäller bara den egna transaktionen). PostgREST exponerar
-- inte set_config, så klienten kan inte sätta den.
create function public.harena_source() returns text
language sql stable set search_path = public as $$
  select case
    when coalesce(auth.role(), '') = 'service_role' then 'server'
    when coalesce(current_setting('harena.actor', true), '') = 'save_gladiator' then 'client'
    when coalesce(current_setting('harena.actor', true), '') <> '' then 'function'
    else 'direct'
  end
$$;

-- Behåll nyckeln k från src i d (eller ta bort den om src saknar den).
create function public.harena_keep(d jsonb, src jsonb, k text) returns jsonb
language sql immutable as $$
  select case when src ? k then jsonb_set(d, array[k], src -> k) else d - k end
$$;

-- Vilka toppnycklar skiljer sig mellan två objekt?
create function public.harena_changed_keys(a jsonb, b jsonb) returns text[]
language sql immutable as $$
  select coalesce(array_agg(k order by k), '{}')
  from (select jsonb_object_keys(coalesce(a, '{}'::jsonb)) as k
        union
        select jsonb_object_keys(coalesce(b, '{}'::jsonb))) s
  where (a -> k) is distinct from (b -> k)
$$;

-- ---------------------------------------------------------------------
-- 4. Gladiatorer, skyddade fält och skrivlogg
-- ---------------------------------------------------------------------
create table public.gladiators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  race text not null,
  lvl int not null default 1,
  wins int not null default 0,
  losses int not null default 0,
  pop int not null default 0,
  clan text,
  dead boolean not null default false,
  data jsonb not null,
  ver int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.gladiators enable row level security;
create policy "gladiatorer syns för alla" on public.gladiators for select using (true);
create policy "radera egen gladiator" on public.gladiators for delete using (auth.uid() = user_id);
-- Ingen insert- eller update-regel: all sparning går via save_gladiator().
create index gladiators_lvl on public.gladiators (lvl desc, wins desc);
create index gladiators_updated on public.gladiators (updated_at desc);
create index gladiators_clan on public.gladiators (clan);

-- Fält i gladiators.data som klienten inte får ändra. Tom i fas 1.
-- Ett fält läggs till först när alla villkor i planen är uppfyllda.
create table public.protected_fields (
  key text primary key,
  since timestamptz not null default now(),
  note text
);
alter table public.protected_fields enable row level security;
create policy "skyddade fält syns" on public.protected_fields for select using (true);

create table public.write_log (
  id bigint generated always as identity primary key,
  user_id uuid,
  at timestamptz not null default now(),
  source text not null check (source in ('client', 'function', 'server', 'direct')),
  actor text,
  changed text[] not null default '{}',
  ignored text[] not null default '{}',
  old_ver int,
  new_ver int
);
alter table public.write_log enable row level security;
create policy "admin läser skrivloggen" on public.write_log for select using (public.is_admin());
create index write_log_user on public.write_log (user_id, at desc);
create index write_log_at on public.write_log (at desc);

-- Skydd om något ändå skulle skriva direkt i tabellen med en spelares token:
-- skyddade fält återställs till sitt gamla värde.
create function public.harena_guard_gladiator() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text; ign text[] := '{}';
begin
  if public.harena_source() = 'direct' and auth.uid() is not null then
    for k in select key from public.protected_fields loop
      if (new.data -> k) is distinct from (old.data -> k) then
        ign := ign || k;
        new.data := public.harena_keep(new.data, old.data, k);
      end if;
    end loop;
    if cardinality(ign) > 0 then
      perform set_config('harena.ignored', array_to_string(ign, ','), true);
    end if;
  end if;
  return new;
end $$;
create trigger gladiators_guard before update on public.gladiators
  for each row execute function public.harena_guard_gladiator();

-- Skrivloggen. Identitet och tid kommer från databasen, inte från klienten.
create function public.harena_log_gladiator() returns trigger
language plpgsql security definer set search_path = public as $$
declare ch text[]; ig text[];
begin
  if tg_op = 'INSERT' then
    ch := public.harena_changed_keys('{}'::jsonb, new.data);
  else
    ch := public.harena_changed_keys(old.data, new.data);
    if new.clan is distinct from old.clan then ch := array_append(ch, '#clan'); end if;
  end if;
  ig := coalesce(string_to_array(nullif(current_setting('harena.ignored', true), ''), ','), '{}');
  if cardinality(ch) > 0 or cardinality(ig) > 0 then
    insert into public.write_log (user_id, source, actor, changed, ignored, old_ver, new_ver)
    values (coalesce(auth.uid(), new.user_id), public.harena_source(),
            nullif(current_setting('harena.actor', true), ''), ch, ig,
            case when tg_op = 'UPDATE' then old.ver end, new.ver);
  end if;
  return null;
end $$;
create trigger gladiators_log after insert or update on public.gladiators
  for each row execute function public.harena_log_gladiator();

-- All sparning från klienten. Svarar alltid med serverns läge vid konflikt
-- eller när fält ignorerades.
create function public.save_gladiator(expected_ver int, payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  g public.gladiators;
  merged jsonb;
  ign text[] := '{}';
  k text;
  nm text;
  rc text;
begin
  if uid is null then raise exception 'Inte inloggad'; end if;
  if payload is null or jsonb_typeof(payload) <> 'object' then raise exception 'Ogiltig data'; end if;
  if octet_length(payload::text) > 3000000 then raise exception 'Sparningen är för stor'; end if;
  nm := left(coalesce(payload ->> 'name', ''), 40);
  rc := coalesce(payload ->> 'race', '');
  if nm = '' or rc = '' then raise exception 'Namn eller ras saknas'; end if;

  perform set_config('harena.actor', 'save_gladiator', true);
  perform set_config('harena.ignored', '', true);

  select * into g from public.gladiators where user_id = uid for update;

  if not found then
    if coalesce(expected_ver, 0) <> 0 then
      return jsonb_build_object('ok', false, 'conflict', true, 'ver', 0, 'data', null);
    end if;
    insert into public.gladiators (user_id, name, race, lvl, wins, losses, pop, dead, data, ver, updated_at)
    values (uid, nm, rc,
            greatest(1, coalesce((payload ->> 'lvl')::int, 1)),
            coalesce((payload -> 'stats' ->> 'wins')::int, 0),
            coalesce((payload -> 'stats' ->> 'loss')::int, 0),
            coalesce((payload ->> 'pop')::int, 0),
            coalesce((payload ->> 'dead')::boolean, false),
            payload, 1, now());
    return jsonb_build_object('ok', true, 'ver', 1, 'ignored', '[]'::jsonb, 'data', null);
  end if;

  if g.ver <> expected_ver then
    return jsonb_build_object('ok', false, 'conflict', true, 'ver', g.ver, 'data', g.data);
  end if;

  merged := payload;
  for k in select key from public.protected_fields loop
    if (payload -> k) is distinct from (g.data -> k) then
      ign := ign || k;
      merged := public.harena_keep(merged, g.data, k);
    end if;
  end loop;
  perform set_config('harena.ignored', array_to_string(ign, ','), true);

  update public.gladiators set
    name = left(coalesce(merged ->> 'name', g.name), 40),
    race = coalesce(merged ->> 'race', g.race),
    lvl = greatest(1, coalesce((merged ->> 'lvl')::int, g.lvl)),
    wins = coalesce((merged -> 'stats' ->> 'wins')::int, 0),
    losses = coalesce((merged -> 'stats' ->> 'loss')::int, 0),
    pop = coalesce((merged ->> 'pop')::int, 0),
    dead = coalesce((merged ->> 'dead')::boolean, false),
    data = merged,
    ver = g.ver + 1,
    updated_at = now()
  where user_id = uid;

  return jsonb_build_object('ok', true, 'ver', g.ver + 1, 'ignored', to_jsonb(ign),
                            'data', case when cardinality(ign) > 0 then merged else null end);
end $$;

-- ---------------------------------------------------------------------
-- 5. Notiser och utmaningar
-- ---------------------------------------------------------------------
create table public.notices (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  from_user uuid references auth.users(id) on delete set null,
  text text not null check (char_length(text) <= 500),
  report text check (report is null or char_length(report) <= 200000),
  kind text not null default 'info' check (kind in ('info', 'defense', 'sale')),
  won boolean,
  gold int not null default 0 check (gold between 0 and 10000000),
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.notices enable row level security;
create policy "läs egna notiser" on public.notices for select using (auth.uid() = user_id);
-- Spelare får bara skicka vanliga notiser utan silver. Försvar går via send_defense().
create policy "skicka notis" on public.notices for insert
  with check (auth.uid() = from_user and gold = 0 and kind = 'info' and won is null);
create policy "radera egna notiser" on public.notices for delete using (auth.uid() = user_id);
create index notices_user on public.notices (user_id, seen, created_at);

create function public.claim_notice(nid bigint) returns public.notices
language plpgsql security definer set search_path = public as $$
declare n public.notices;
begin
  update public.notices set seen = true
  where id = nid and user_id = auth.uid() and seen = false
  returning * into n;
  return n;
end $$;

create table public.challenges (
  id bigint generated always as identity primary key,
  attacker uuid not null references auth.users(id) on delete cascade,
  defender uuid not null references auth.users(id) on delete cascade,
  used boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.challenges enable row level security;
create policy "egna utmaningar syns" on public.challenges for select using (auth.uid() in (attacker, defender));
create index challenges_pair on public.challenges (attacker, defender, created_at desc);

-- Registrera en utmaning innan striden. Högst en per motståndare och två minuter.
create function public.start_challenge(defender uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cid bigint;
begin
  if uid is null then raise exception 'Inte inloggad'; end if;
  if defender = uid then raise exception 'Du kan inte utmana dig själv'; end if;
  if not exists (select 1 from public.gladiators where user_id = uid and not dead) then
    raise exception 'Du har ingen levande gladiator'; end if;
  if not exists (select 1 from public.gladiators where user_id = defender and not dead) then
    raise exception 'Motståndaren finns inte'; end if;
  if exists (select 1 from public.challenges where attacker = uid and challenges.defender = start_challenge.defender
             and created_at > now() - interval '2 minutes') then
    raise exception 'Du har nyss utmanat den gladiatorn. Vänta en stund.'; end if;
  insert into public.challenges (attacker, defender) values (uid, defender) returning id into cid;
  return cid;
end $$;

-- Skicka försvarsrapporten. Kräver en oanvänd utmaning från de senaste 15 minuterna.
create function public.send_defense(cid bigint, txt text, rep text, defender_won boolean) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c public.challenges;
begin
  if uid is null then raise exception 'Inte inloggad'; end if;
  select * into c from public.challenges where id = cid for update;
  if not found or c.attacker <> uid or c.used or c.created_at < now() - interval '15 minutes' then
    raise exception 'Ingen giltig utmaning'; end if;
  update public.challenges set used = true where id = cid;
  insert into public.notices (user_id, from_user, text, report, kind, won)
  values (c.defender, uid, left(coalesce(txt, ''), 500), left(rep, 200000), 'defense', defender_won);
end $$;

-- ---------------------------------------------------------------------
-- 6. Brev, forum, nyheter, omröstning (som tidigare)
-- ---------------------------------------------------------------------
create table public.letters (
  id bigint generated always as identity primary key,
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 80),
  body text not null check (char_length(body) between 1 and 3000),
  read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.letters enable row level security;
create policy "läs egna brev" on public.letters for select using (auth.uid() in (from_user, to_user));
create policy "skicka brev" on public.letters for insert with check (auth.uid() = from_user and read = false);
create policy "markera läst" on public.letters for update using (auth.uid() = to_user) with check (auth.uid() = to_user);
create policy "radera brev" on public.letters for delete using (auth.uid() = to_user);

create table public.threads (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  replies int not null default 0,
  last_at timestamptz not null default now(),
  last_by text,
  created_at timestamptz not null default now()
);
create table public.posts (
  id bigint generated always as identity primary key,
  thread_id bigint not null references public.threads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default now()
);
alter table public.threads enable row level security;
alter table public.posts enable row level security;
create policy "trådar syns" on public.threads for select using (true);
create policy "skapa tråd" on public.threads for insert with check (auth.uid() = user_id and replies = 0);
create policy "inlägg syns" on public.posts for select using (true);
create policy "skriv inlägg" on public.posts for insert with check (auth.uid() = user_id);
create policy "admin raderar inlägg" on public.posts for delete using (public.is_admin());
create policy "admin raderar tråd" on public.threads for delete using (public.is_admin());

create function public.bump_thread() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.threads set replies = replies + 1, last_at = now(),
    last_by = (select username from public.profiles where id = new.user_id)
  where id = new.thread_id;
  return new;
end $$;
create trigger on_post after insert on public.posts for each row execute function public.bump_thread();

create table public.news (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  author text not null,
  created_at timestamptz not null default now()
);
alter table public.news enable row level security;
create policy "nyheter syns" on public.news for select using (true);
create policy "admin skriver nyheter" on public.news for insert with check (public.is_admin());

create table public.votes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  choice int not null check (choice between 0 and 9)
);
alter table public.votes enable row level security;
create policy "röster syns" on public.votes for select using (true);
create policy "rösta en gång" on public.votes for insert with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 7. Staden (som tidigare)
-- ---------------------------------------------------------------------
create table public.world (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.world (id, data) values (1, '{}'::jsonb);
alter table public.world enable row level security;
create policy "staden syns" on public.world for select using (true);

create function public.contribute(building text, share numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w jsonb; b jsonb; p numeric;
begin
  if auth.uid() is null then raise exception 'inte inloggad'; end if;
  if share <= 0 or share > 0.25 then raise exception 'ogiltigt bidrag'; end if;
  if building !~ '^[a-z]{2,12}$' then raise exception 'okänd byggnad'; end if;
  select data into w from public.world where id = 1 for update;
  b := coalesce(w -> 'build' -> building, '{"lv":1,"p":0}'::jsonb);
  p := coalesce((b ->> 'p')::numeric, 0) + share;
  if p >= 1 then
    b := jsonb_build_object('lv', coalesce((b ->> 'lv')::int, 1) + 1, 'p', 0);
  else
    b := jsonb_set(b, '{p}', to_jsonb(p));
  end if;
  w := jsonb_set(coalesce(w, '{}'::jsonb), '{build}', coalesce(w -> 'build', '{}'::jsonb) || jsonb_build_object(building, b));
  update public.world set data = w, updated_at = now() where id = 1;
  return w;
end $$;

-- ---------------------------------------------------------------------
-- 8. Auktioner (utläggning som tidigare; säkras i fas 4)
-- ---------------------------------------------------------------------
create table public.auctions (
  id bigint generated always as identity primary key,
  seller uuid not null references auth.users(id) on delete cascade,
  seller_name text not null,
  item jsonb not null,
  price int not null check (price between 1 and 10000000),
  created_at timestamptz not null default now()
);
alter table public.auctions enable row level security;
create policy "auktioner syns" on public.auctions for select using (true);
create policy "lägg ut egen vara" on public.auctions for insert with check (auth.uid() = seller);
create policy "dra tillbaka egen vara" on public.auctions for delete using (auth.uid() = seller);

-- Köp: mynt och föremål flyttas i en transaktion. Höjer köparens version.
create function public.buy_auction(aid bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.auctions; g public.gladiators; buyer jsonb; nu int;
begin
  if auth.uid() is null then raise exception 'inte inloggad'; end if;
  select * into a from public.auctions where id = aid for update;
  if not found then raise exception 'varan är redan såld'; end if;
  if a.seller = auth.uid() then raise exception 'du kan inte köpa din egen vara'; end if;
  select * into g from public.gladiators where user_id = auth.uid() for update;
  if not found then raise exception 'du har ingen gladiator'; end if;
  buyer := g.data;
  if coalesce((buyer ->> 'gold')::int, 0) < a.price then raise exception 'du har inte råd'; end if;
  nu := coalesce((buyer ->> 'nu')::int, 1);
  buyer := jsonb_set(buyer, '{gold}', to_jsonb((buyer ->> 'gold')::int - a.price));
  buyer := jsonb_set(buyer, '{inv}', coalesce(buyer -> 'inv', '[]'::jsonb) || jsonb_build_array(jsonb_set(a.item, '{u}', to_jsonb(nu))));
  buyer := jsonb_set(buyer, '{nu}', to_jsonb(nu + 1));
  perform set_config('harena.actor', 'buy_auction', true);
  update public.gladiators set data = buyer, ver = g.ver + 1, updated_at = now() where user_id = auth.uid();
  insert into public.notices (user_id, from_user, kind, gold, text) values (a.seller, auth.uid(), 'sale', a.price,
    left(coalesce((select username from public.profiles where id = auth.uid()), 'Någon') || ' köpte ' || coalesce(a.item ->> 'n', 'en vara') || ' för ' || a.price || ' silvermynt.', 500));
  delete from public.auctions where id = aid;
  return jsonb_build_object('data', buyer, 'ver', g.ver + 1);
end $$;

-- ---------------------------------------------------------------------
-- 9. Klaner – all behörighet kontrolleras här med auth.uid()
-- ---------------------------------------------------------------------
create table public.clans (
  id text primary key check (id ~ '^[a-z0-9-]{3,24}$'),
  name text unique not null check (char_length(name) between 3 and 30),
  motto text check (char_length(motto) <= 80),
  leader uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb,
  ver int not null default 0
);
alter table public.clans enable row level security;
create policy "klaner syns" on public.clans for select using (true);
-- Ingen insert-, update- eller delete-regel: allt går via funktionerna nedan.

-- Behörighet via klanens ranker. Ledaren (enligt databasen) får alltid allt.
create function public.clan_can(c public.clans, p text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() = c.leader or (
    exists (select 1 from public.gladiators g where g.user_id = auth.uid() and g.clan = c.id) and (
      case when c.data -> 'ranks' is null or jsonb_typeof(c.data -> 'ranks') <> 'array' or jsonb_array_length(c.data -> 'ranks') = 0 then
        (coalesce(c.data -> 'mrank' ->> auth.uid()::text, 'leg') = 'cen' and p in ('acc', 'news', 'kick', 'bank', 'take', 'rank'))
        or (coalesce(c.data -> 'mrank' ->> auth.uid()::text, 'leg') = 'vet' and p in ('acc', 'news', 'take'))
        or (coalesce(c.data -> 'mrank' ->> auth.uid()::text, 'leg') = 'leg' and p = 'take')
      else exists (select 1 from jsonb_array_elements(c.data -> 'ranks') r
        where r ->> 'id' = coalesce(c.data -> 'mrank' ->> auth.uid()::text, 'leg')
          and coalesce((r -> 'perm' ->> p)::int, 0) = 1)
      end))
$$;

create function public.clan_create(cid text, cname text, cmotto text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  if not exists (select 1 from public.gladiators where user_id = auth.uid() and not dead) then
    raise exception 'Du har ingen gladiator'; end if;
  if exists (select 1 from public.gladiators where user_id = auth.uid() and clan is not null) then
    raise exception 'Du är redan med i en klan'; end if;
  insert into public.clans (id, name, motto, leader, data)
  values (cid, cname, cmotto, auth.uid(), jsonb_build_object('allowApps', true, 'bank', 0, 'tax', 0));
  perform set_config('harena.actor', 'clan_create', true);
  update public.gladiators set clan = cid where user_id = auth.uid();
end $$;

create function public.clan_apply(cid text, gname text) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  select data into d from public.clans where id = cid for update;
  if d is null then raise exception 'Klanen finns inte'; end if;
  if coalesce((d ->> 'allowApps')::boolean, true) = false then raise exception 'Klanen tar inte emot ansökningar'; end if;
  if exists (select 1 from jsonb_array_elements(coalesce(d -> 'apps', '[]')) e where e ->> 'uid' = auth.uid()::text) then return; end if;
  update public.clans set data = jsonb_set(d, '{apps}', coalesce(d -> 'apps', '[]') || jsonb_build_array(
      jsonb_build_object('uid', auth.uid(), 'name', left(gname, 30), 'at', extract(epoch from now()) * 1000))),
    ver = ver + 1 where id = cid;
end $$;

-- Gå med / ta bort medlem / lämna.
create function public.clan_member(cid text, uid uuid, joining boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c public.clans; nxt uuid;
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  select * into c from public.clans where id = cid for update;
  if c.id is null then raise exception 'Klanen finns inte'; end if;
  perform set_config('harena.actor', 'clan_member', true);
  if joining then
    if not ((public.clan_can(c, 'acc') and exists (select 1 from jsonb_array_elements(coalesce(c.data -> 'apps', '[]')) e where e ->> 'uid' = uid::text))
         or (auth.uid() = uid and exists (select 1 from jsonb_array_elements(coalesce(c.data -> 'invites', '[]')) e where e ->> 'uid' = uid::text))) then
      raise exception 'Ingen ansökan eller inbjudan'; end if;
    if exists (select 1 from public.gladiators where user_id = uid and clan is not null) then
      raise exception 'Gladiatorn är redan med i en klan'; end if;
    update public.gladiators set clan = cid where user_id = uid;
    update public.clans set data = c.data
      || jsonb_build_object('apps', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(c.data -> 'apps', '[]')) e where e ->> 'uid' <> uid::text), '[]'::jsonb))
      || jsonb_build_object('invites', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(c.data -> 'invites', '[]')) e where e ->> 'uid' <> uid::text), '[]'::jsonb)),
      ver = ver + 1 where id = cid;
  else
    if not (auth.uid() = uid or (public.clan_can(c, 'kick') and uid <> c.leader)) then raise exception 'Inte tillåtet'; end if;
    update public.gladiators set clan = null where user_id = uid and clan = cid;
    if c.data -> 'mrank' ? uid::text then
      update public.clans set data = jsonb_set(data, '{mrank}', (data -> 'mrank') - uid::text) where id = cid;
    end if;
    if uid = c.leader then
      select user_id into nxt from public.gladiators where clan = cid order by lvl desc limit 1;
      if nxt is null then delete from public.clans where id = cid;
      else update public.clans set leader = nxt, ver = ver + 1 where id = cid; end if;
    else
      update public.clans set ver = ver + 1 where id = cid;
    end if;
  end if;
end $$;

create function public.clan_reject(cid text, uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.clans;
begin
  select * into c from public.clans where id = cid for update;
  if c.id is null then raise exception 'Klanen finns inte'; end if;
  if not public.clan_can(c, 'acc') then raise exception 'Du får inte hantera ansökningar'; end if;
  update public.clans set data = jsonb_set(c.data, '{apps}', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(c.data -> 'apps', '[]')) e where e ->> 'uid' <> uid::text), '[]'::jsonb)),
    ver = ver + 1 where id = cid;
end $$;

-- Uttag ur kassan: bara den som har rätten "bank".
create function public.clan_pay(cid text, uid uuid, amount int) returns void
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
  insert into public.notices (user_id, from_user, text, kind, gold)
  values (uid, auth.uid(), 'Du fick ' || amount || ' silvermynt från klankassan.', 'info', amount);
end $$;

-- Ändra klanens data (nyheter, chatt, logg, byggnader, vidunder, förråd, ranker ...).
-- Databasen bestämmer vilka delar den som anropar får ändra:
--   apps            aldrig här (ansökningar går via clan_apply/clan_member/clan_reject)
--   ranks, mrank    kräver rätten "rank"
--   invites, allowApps  kräver rätten "acc"
--   tax             kräver rätten "bank"
--   news            kräver rätten "news"
--   bio             bara ledaren
--   bank            kan bara öka här; uttag går via clan_pay
--   store           föremål kan bara tas ut med rätten "take"
-- Returnerar null om versionen inte stämmer (klienten läser om och försöker igen).
create function public.clan_update(cid text, expected_ver int, newdata jsonb) returns jsonb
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

  if not public.clan_can(c, 'take')
     and jsonb_array_length(case when jsonb_typeof(d -> 'store') = 'array' then d -> 'store' else '[]'::jsonb end)
       < jsonb_array_length(case when jsonb_typeof(c.data -> 'store') = 'array' then c.data -> 'store' else '[]'::jsonb end) then
    d := public.harena_keep(d, c.data, 'store');
  end if;

  update public.clans set data = d, ver = c.ver + 1 where id = cid returning * into c;
  return to_jsonb(c);
end $$;

-- ---------------------------------------------------------------------
-- 10. Lagspel – bara via funktioner
-- ---------------------------------------------------------------------
create table public.team_games (
  id bigint generated always as identity primary key,
  host uuid references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  settings jsonb not null default '{}'::jsonb,
  slots jsonb not null default '[]'::jsonb,
  chat jsonb not null default '[]'::jsonb,
  status text not null default 'open' check (status in ('open', 'done')),
  report text check (report is null or char_length(report) <= 200000),
  result jsonb,
  ver int not null default 0,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
alter table public.team_games enable row level security;
create policy "lagspel syns" on public.team_games for select using (true);
create policy "skapa lagspel" on public.team_games for insert with check (
  auth.uid() = host and status = 'open' and result is null and report is null and done_at is null
  and jsonb_typeof(slots) = 'array' and jsonb_array_length(slots) = 1
  and slots -> 0 ->> 'uid' = auth.uid()::text);
create index team_games_status on public.team_games (status, created_at desc);

create function public.tg_join(gid bigint, team int, entry jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare g public.team_games; per int; n int; lv int;
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  select * into g from public.team_games where id = gid for update;
  if g.id is null or g.status <> 'open' then raise exception 'Lagspelet finns inte längre'; end if;
  if exists (select 1 from jsonb_array_elements(g.slots) e where e ->> 'uid' = auth.uid()::text) then raise exception 'Du är redan med'; end if;
  per := coalesce((g.settings ->> 'per')::int, 2);
  if team < 0 or team > 1 then raise exception 'Fel lag'; end if;
  if team = 1 and coalesce((g.settings ->> 'beast')::boolean, false) then raise exception 'Lag 2 är odjur'; end if;
  select count(*) into n from jsonb_array_elements(g.slots) e where (e ->> 'team')::int = team;
  if n >= per then raise exception 'Laget är fullt'; end if;
  lv := coalesce((entry ->> 'lvl')::int, 1);
  if lv < coalesce((g.settings ->> 'lo')::int, 1) or lv > coalesce((g.settings ->> 'hi')::int, 99) then raise exception 'Din grad passar inte'; end if;
  update public.team_games set slots = slots || jsonb_build_array(entry || jsonb_build_object('uid', auth.uid(), 'team', team, 'ready', false)), ver = ver + 1 where id = gid;
end $$;

create function public.tg_leave(gid bigint) returns void
language plpgsql security definer set search_path = public as $$
declare g public.team_games; rest jsonb;
begin
  select * into g from public.team_games where id = gid for update;
  if g.id is null or g.status <> 'open' then return; end if;
  rest := coalesce((select jsonb_agg(e) from jsonb_array_elements(g.slots) e where e ->> 'uid' <> auth.uid()::text), '[]'::jsonb);
  if g.host = auth.uid() then delete from public.team_games where id = gid;
  else update public.team_games set slots = rest, ver = ver + 1 where id = gid; end if;
end $$;

-- Ändra den egna platsen (redo, taktik, ge upp vid, gladiatorns aktuella värden).
-- Fälten uid och team kan inte ändras.
create function public.tg_slot(gid bigint, patch jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g public.team_games; s jsonb; i int; found_i int := -1;
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  if patch is null or jsonb_typeof(patch) <> 'object' then raise exception 'Ogiltig data'; end if;
  select * into g from public.team_games where id = gid for update;
  if g.id is null or g.status <> 'open' then raise exception 'Lagspelet finns inte längre'; end if;
  for i in 0 .. jsonb_array_length(g.slots) - 1 loop
    if g.slots -> i ->> 'uid' = auth.uid()::text then found_i := i; end if;
  end loop;
  if found_i < 0 then raise exception 'Du är inte med i lagspelet'; end if;
  s := (g.slots -> found_i) || (patch - 'uid' - 'team');
  update public.team_games set slots = jsonb_set(g.slots, array[found_i::text], s), ver = ver + 1
  where id = gid returning * into g;
  return to_jsonb(g);
end $$;

create function public.tg_chat(gid bigint, txt text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g public.team_games; nm text;
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  if coalesce(trim(txt), '') = '' then raise exception 'Tomt meddelande'; end if;
  select * into g from public.team_games where id = gid for update;
  if g.id is null then raise exception 'Lagspelet finns inte längre'; end if;
  if not (g.host = auth.uid() or exists (select 1 from jsonb_array_elements(g.slots) e where e ->> 'uid' = auth.uid()::text)) then
    raise exception 'Du är inte med i lagspelet'; end if;
  select name into nm from public.gladiators where user_id = auth.uid();
  update public.team_games set chat = (
      select coalesce(jsonb_agg(x order by o), '[]'::jsonb) from (
        select x, o from jsonb_array_elements(g.chat || jsonb_build_array(jsonb_build_object(
          'at', floor(extract(epoch from now()) * 1000), 'name', coalesce(nm, 'Okänd'), 't', left(trim(txt), 200))))
          with ordinality as t(x, o)
        order by o desc limit 60) t2),
    ver = ver + 1
  where id = gid returning * into g;
  return to_jsonb(g);
end $$;

-- Avsluta lagspelet. Bara värden. (Resultatet räknas fortfarande av värdens
-- klient; det flyttas till servern i fas 3.)
create function public.tg_finish(gid bigint, rep text, res jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g public.team_games;
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  select * into g from public.team_games where id = gid for update;
  if g.id is null then raise exception 'Lagspelet finns inte längre'; end if;
  if g.host <> auth.uid() then raise exception 'Bara värden kan starta lagspelet'; end if;
  if g.status <> 'open' then return to_jsonb(g); end if;
  update public.team_games set status = 'done', report = left(rep, 200000), result = res, done_at = now(), ver = ver + 1
  where id = gid returning * into g;
  return to_jsonb(g);
end $$;

-- ---------------------------------------------------------------------
-- 11. Behörigheter
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Skrivrätt bara där RLS-regler finns för spelare.
grant insert, delete on public.notices to authenticated;
grant insert, update, delete on public.letters to authenticated;
grant insert, delete on public.threads to authenticated;
grant insert, delete on public.posts to authenticated;
grant insert on public.news to authenticated;
grant insert on public.votes to authenticated;
grant insert, delete on public.auctions to authenticated;
grant insert on public.team_games to authenticated;
grant delete on public.gladiators to authenticated;

revoke insert, update on public.gladiators from anon, authenticated;
revoke insert, update, delete on public.clans, public.world, public.write_log, public.protected_fields,
  public.challenges, public.schema_version from anon, authenticated;
revoke update, delete on public.team_games from anon, authenticated;
revoke update on public.notices from anon, authenticated;
revoke select on public.write_log from anon;

-- Nya tabeller får bara läsrätt automatiskt.
alter default privileges in schema public revoke insert, update, delete on tables from authenticated;
alter default privileges in schema public grant select on tables to anon, authenticated;

-- Funktioner som spelare får anropa (inloggade, inte anonyma).
do $$
declare f text;
begin
  foreach f in array array[
    'save_gladiator(int, jsonb)', 'claim_notice(bigint)', 'start_challenge(uuid)',
    'send_defense(bigint, text, text, boolean)', 'contribute(text, numeric)', 'buy_auction(bigint)',
    'clan_create(text, text, text)', 'clan_apply(text, text)', 'clan_member(text, uuid, boolean)',
    'clan_reject(text, uuid)', 'clan_pay(text, uuid, int)', 'clan_update(text, int, jsonb)',
    'tg_join(bigint, int, jsonb)', 'tg_leave(bigint)', 'tg_slot(bigint, jsonb)', 'tg_chat(bigint, text)',
    'tg_finish(bigint, text, jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- Interna hjälpfunktioner: ingen spelare ska anropa dem direkt.
  foreach f in array array[
    'harena_source()', 'harena_keep(jsonb, jsonb, text)', 'harena_changed_keys(jsonb, jsonb)',
    'harena_guard_gladiator()', 'harena_log_gladiator()', 'clan_can(public.clans, text)',
    'bump_thread()', 'handle_new_user()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;
-- is_admin() används i RLS-regler och måste kunna köras av alla.
grant execute on function public.is_admin() to anon, authenticated;

insert into public.schema_version (version, name) values (0, 'init: rent schema, fas 1 säkerhet');

commit;
