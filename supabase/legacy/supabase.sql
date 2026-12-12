-- =====================================================================
-- HARENA – databas för Supabase
-- Kör hela filen en gång i Supabase: SQL Editor -> New query -> Run
-- =====================================================================

-- ---------- profiler (ett per konto) ----------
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

-- skapa profil automatiskt när någon registrerar sig
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'username', 'spelare_' || substr(new.id::text,1,6)));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- gladiatorer ----------
create table if not exists public.gladiators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  race text not null,
  lvl int not null default 1,
  wins int not null default 0,
  losses int not null default 0,
  pop int not null default 0,
  clan text,
  dead boolean not null default false,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.gladiators enable row level security;
drop policy if exists "gladiatorer syns för alla" on public.gladiators;
create policy "gladiatorer syns för alla" on public.gladiators for select using (true);
drop policy if exists "skapa egen gladiator" on public.gladiators;
create policy "skapa egen gladiator" on public.gladiators for insert with check (auth.uid() = user_id);
drop policy if exists "ändra egen gladiator" on public.gladiators;
create policy "ändra egen gladiator" on public.gladiators for update using (auth.uid() = user_id);
drop policy if exists "radera egen gladiator" on public.gladiators;
create policy "radera egen gladiator" on public.gladiators for delete using (auth.uid() = user_id);
create index if not exists gladiators_lvl on public.gladiators (lvl desc, wins desc);

-- ---------- meddelanden till spelaren (t.ex. "du blev utmanad") ----------
create table if not exists public.notices (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  from_user uuid references auth.users(id) on delete set null,
  text text not null check (char_length(text) <= 500),
  report text,
  kind text not null default 'info' check (kind in ('info','defense','sale')),
  won boolean,
  gold int not null default 0 check (gold between 0 and 10000000),
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.notices enable row level security;
drop policy if exists "läs egna notiser" on public.notices;
create policy "läs egna notiser" on public.notices for select using (auth.uid() = user_id);
drop policy if exists "skicka notis" on public.notices;
create policy "skicka notis" on public.notices for insert with check (auth.uid() = from_user and gold = 0 and kind in ('info','defense'));
drop policy if exists "markera egna notiser" on public.notices;
create policy "markera egna notiser" on public.notices for update using (auth.uid() = user_id);
drop policy if exists "radera egna notiser" on public.notices;
create policy "radera egna notiser" on public.notices for delete using (auth.uid() = user_id);

-- ---------- brev mellan spelare ----------
create table if not exists public.letters (
  id bigint generated always as identity primary key,
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 80),
  body text not null check (char_length(body) between 1 and 3000),
  read boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.letters enable row level security;
drop policy if exists "läs egna brev" on public.letters;
create policy "läs egna brev" on public.letters for select using (auth.uid() in (from_user, to_user));
drop policy if exists "skicka brev" on public.letters;
create policy "skicka brev" on public.letters for insert with check (auth.uid() = from_user);
drop policy if exists "markera läst" on public.letters;
create policy "markera läst" on public.letters for update using (auth.uid() = to_user);
drop policy if exists "radera brev" on public.letters;
create policy "radera brev" on public.letters for delete using (auth.uid() = to_user);

-- ---------- forum ----------
create table if not exists public.threads (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  replies int not null default 0,
  last_at timestamptz not null default now(),
  last_by text,
  created_at timestamptz not null default now()
);
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  thread_id bigint not null references public.threads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default now()
);
alter table public.threads enable row level security;
alter table public.posts enable row level security;
drop policy if exists "trådar syns" on public.threads;
create policy "trådar syns" on public.threads for select using (true);
drop policy if exists "skapa tråd" on public.threads;
create policy "skapa tråd" on public.threads for insert with check (auth.uid() = user_id);
drop policy if exists "inlägg syns" on public.posts;
create policy "inlägg syns" on public.posts for select using (true);
drop policy if exists "skriv inlägg" on public.posts;
create policy "skriv inlägg" on public.posts for insert with check (auth.uid() = user_id);
drop policy if exists "admin raderar inlägg" on public.posts;
create policy "admin raderar inlägg" on public.posts for delete using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
drop policy if exists "admin raderar tråd" on public.threads;
create policy "admin raderar tråd" on public.threads for delete using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

create or replace function public.bump_thread() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.threads set replies = replies + 1, last_at = now(),
    last_by = (select username from public.profiles where id = new.user_id)
  where id = new.thread_id;
  return new;
end $$;
drop trigger if exists on_post on public.posts;
create trigger on_post after insert on public.posts for each row execute function public.bump_thread();

-- ---------- nyheter (bara admin skriver) ----------
create table if not exists public.news (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  author text not null,
  created_at timestamptz not null default now()
);
alter table public.news enable row level security;
drop policy if exists "nyheter syns" on public.news;
create policy "nyheter syns" on public.news for select using (true);
drop policy if exists "admin skriver nyheter" on public.news;
create policy "admin skriver nyheter" on public.news for insert with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

-- ---------- omröstning ----------
create table if not exists public.votes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  choice int not null check (choice between 0 and 9)
);
alter table public.votes enable row level security;
drop policy if exists "röster syns" on public.votes;
create policy "röster syns" on public.votes for select using (true);
drop policy if exists "rösta en gång" on public.votes;
create policy "rösta en gång" on public.votes for insert with check (auth.uid() = user_id);

-- ---------- staden (byggnader m.m.) ----------
create table if not exists public.world (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.world (id, data) values (1, '{}'::jsonb) on conflict (id) do nothing;
alter table public.world enable row level security;
drop policy if exists "staden syns" on public.world;
create policy "staden syns" on public.world for select using (true);

-- bidrag till en stadsbyggnad (andel 0–1 läggs på byggnadens framsteg)
create or replace function public.contribute(building text, share numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w jsonb; b jsonb; p numeric;
begin
  if auth.uid() is null then raise exception 'inte inloggad'; end if;
  if share <= 0 or share > 0.25 then raise exception 'ogiltigt bidrag'; end if;
  select data into w from public.world where id = 1 for update;
  b := coalesce(w->'build'->building, '{"lv":1,"p":0}'::jsonb);
  p := coalesce((b->>'p')::numeric, 0) + share;
  if p >= 1 then
    b := jsonb_build_object('lv', coalesce((b->>'lv')::int,1) + 1, 'p', 0);
  else
    b := jsonb_set(b, '{p}', to_jsonb(p));
  end if;
  w := jsonb_set(coalesce(w,'{}'::jsonb), '{build}', coalesce(w->'build','{}'::jsonb) || jsonb_build_object(building, b));
  update public.world set data = w, updated_at = now() where id = 1;
  return w;
end $$;

-- ---------- klaner ----------
create table if not exists public.clans (
  id text primary key check (id ~ '^[a-z0-9-]{3,24}$'),
  name text unique not null check (char_length(name) between 3 and 30),
  motto text check (char_length(motto) <= 80),
  leader uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.clans enable row level security;
drop policy if exists "klaner syns" on public.clans;
create policy "klaner syns" on public.clans for select using (true);
drop policy if exists "grunda klan" on public.clans;
create policy "grunda klan" on public.clans for insert with check (auth.uid() = leader);
drop policy if exists "ledare ändrar klan" on public.clans;
create policy "ledare ändrar klan" on public.clans for update using (auth.uid() = leader);

-- ---------- auktioner mellan spelare ----------
create table if not exists public.auctions (
  id bigint generated always as identity primary key,
  seller uuid not null references auth.users(id) on delete cascade,
  seller_name text not null,
  item jsonb not null,
  price int not null check (price between 1 and 10000000),
  created_at timestamptz not null default now()
);
alter table public.auctions enable row level security;
drop policy if exists "auktioner syns" on public.auctions;
create policy "auktioner syns" on public.auctions for select using (true);
drop policy if exists "lägg ut egen vara" on public.auctions;
create policy "lägg ut egen vara" on public.auctions for insert with check (auth.uid() = seller);
drop policy if exists "dra tillbaka egen vara" on public.auctions;
create policy "dra tillbaka egen vara" on public.auctions for delete using (auth.uid() = seller);

-- köp en vara: flyttar mynt och föremål i en och samma transaktion
create or replace function public.buy_auction(aid bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.auctions; buyer jsonb; nu int;
begin
  if auth.uid() is null then raise exception 'inte inloggad'; end if;
  select * into a from public.auctions where id = aid for update;
  if not found then raise exception 'varan är redan såld'; end if;
  if a.seller = auth.uid() then raise exception 'du kan inte köpa din egen vara'; end if;
  select data into buyer from public.gladiators where user_id = auth.uid() for update;
  if buyer is null then raise exception 'du har ingen gladiator'; end if;
  if coalesce((buyer->>'gold')::int,0) < a.price then raise exception 'du har inte råd'; end if;
  nu := coalesce((buyer->>'nu')::int, 1);
  buyer := jsonb_set(buyer, '{gold}', to_jsonb((buyer->>'gold')::int - a.price));
  buyer := jsonb_set(buyer, '{inv}', coalesce(buyer->'inv','[]'::jsonb) || jsonb_build_array(jsonb_set(a.item, '{u}', to_jsonb(nu))));
  buyer := jsonb_set(buyer, '{nu}', to_jsonb(nu + 1));
  update public.gladiators set data = buyer, updated_at = now() where user_id = auth.uid();
  insert into public.notices (user_id, from_user, kind, gold, text) values (a.seller, auth.uid(), 'sale', a.price,
    (select username from public.profiles where id = auth.uid()) || ' köpte ' || (a.item->>'n') || ' för ' || a.price || ' silvermynt.');
  delete from public.auctions where id = aid;
  return buyer;
end $$;

grant execute on function public.contribute(text, numeric) to authenticated;
grant execute on function public.buy_auction(bigint) to authenticated;

-- hämta och markera ett meddelande som läst (guld från försäljningar betalas bara ut en gång)
create or replace function public.claim_notice(nid bigint) returns public.notices
language plpgsql security definer set search_path = public as $$
declare n public.notices;
begin
  update public.notices set seen = true where id = nid and user_id = auth.uid() and seen = false returning * into n;
  return n;
end $$;
grant execute on function public.claim_notice(bigint) to authenticated;
drop policy if exists "markera egna notiser" on public.notices;

-- ---------- behörigheter för webbsidan ----------
-- Nya Supabase-projekt ger inte längre automatiskt läsrätt till tabeller.
-- Säkerhetsreglerna (row level security) ovan styr fortfarande vem som får se och ändra vad.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select on tables to anon, authenticated;
alter default privileges in schema public grant insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
