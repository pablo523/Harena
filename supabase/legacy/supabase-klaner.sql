-- =====================================================================
-- HARENA – KLANER (kör hela filen en gång i Supabase → SQL Editor → Run)
-- Säker att köra flera gånger.
-- =====================================================================

alter table public.clans add column if not exists data jsonb not null default '{}'::jsonb;
alter table public.clans add column if not exists ver int not null default 0;

-- Medlemmar (och ledaren) får uppdatera klanens data (nyheter, chatt, kassa osv).
drop policy if exists "ledare ändrar klan" on public.clans;
drop policy if exists "medlemmar ändrar klan" on public.clans;
create policy "medlemmar ändrar klan" on public.clans for update
  using (auth.uid() = leader or exists (select 1 from public.gladiators g where g.user_id = auth.uid() and g.clan = clans.id))
  with check (auth.uid() = leader or exists (select 1 from public.gladiators g where g.user_id = auth.uid() and g.clan = clans.id));

drop policy if exists "ledare tar bort klan" on public.clans;
create policy "ledare tar bort klan" on public.clans for delete using (auth.uid() = leader);

-- Behörighet via klanens ranker (ledaren får alltid allt).
create or replace function public.clan_can(c public.clans, p text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() = c.leader or (
    exists (select 1 from gladiators g where g.user_id = auth.uid() and g.clan = c.id) and (
      case when c.data->'ranks' is null or jsonb_array_length(c.data->'ranks') = 0 then
        (coalesce(c.data->'mrank'->>auth.uid()::text,'leg') = 'cen' and p in ('acc','news','kick','bank','take','rank'))
        or (coalesce(c.data->'mrank'->>auth.uid()::text,'leg') = 'vet' and p in ('acc','news','take'))
        or (coalesce(c.data->'mrank'->>auth.uid()::text,'leg') = 'leg' and p = 'take')
      else exists (select 1 from jsonb_array_elements(c.data->'ranks') r
        where r->>'id' = coalesce(c.data->'mrank'->>auth.uid()::text,'leg') and coalesce((r->'perm'->>p)::int,0) = 1)
      end));
$$;

-- Grunda klan: skapar klanen och gör dig till ledare och medlem.
create or replace function public.clan_create(cid text, cname text, cmotto text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  if exists (select 1 from gladiators where user_id = auth.uid() and clan is not null) then
    raise exception 'Du är redan med i en klan'; end if;
  insert into clans(id, name, motto, leader, data) values (cid, cname, cmotto, auth.uid(),
    jsonb_build_object('allowApps', true, 'bank', 0, 'tax', 0));
  update gladiators set clan = cid where user_id = auth.uid();
end $$;

-- Ansök till en klan.
create or replace function public.clan_apply(cid text, gname text)
returns void language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  select data into d from clans where id = cid for update;
  if d is null then raise exception 'Klanen finns inte'; end if;
  if coalesce((d->>'allowApps')::boolean, true) = false then raise exception 'Klanen tar inte emot ansökningar'; end if;
  if exists (select 1 from jsonb_array_elements(coalesce(d->'apps','[]')) e where e->>'uid' = auth.uid()::text) then return; end if;
  update clans set data = jsonb_set(d, '{apps}', coalesce(d->'apps','[]') || jsonb_build_array(jsonb_build_object('uid', auth.uid(), 'name', left(gname, 30), 'at', extract(epoch from now())*1000))), ver = ver + 1 where id = cid;
end $$;

-- Gå med / ta bort medlem / lämna.
--   joining = true : ledaren antar en ansökan, eller du antar en inbjudan.
--   joining = false: du lämnar själv, eller ledaren sparkar någon.
create or replace function public.clan_member(cid text, uid uuid, joining boolean)
returns void language plpgsql security definer set search_path = public as $$
declare c clans%rowtype; nxt uuid;
begin
  select * into c from clans where id = cid for update;
  if c.id is null then raise exception 'Klanen finns inte'; end if;
  if joining then
    if not ((clan_can(c,'acc') and exists (select 1 from jsonb_array_elements(coalesce(c.data->'apps','[]')) e where e->>'uid' = uid::text))
         or (auth.uid() = uid and exists (select 1 from jsonb_array_elements(coalesce(c.data->'invites','[]')) e where e->>'uid' = uid::text))) then
      raise exception 'Ingen ansökan eller inbjudan'; end if;
    if exists (select 1 from gladiators where user_id = uid and clan is not null) then raise exception 'Gladiatorn är redan med i en klan'; end if;
    update gladiators set clan = cid where user_id = uid;
    update clans set data = c.data
      || jsonb_build_object('apps', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(c.data->'apps','[]')) e where e->>'uid' <> uid::text), '[]'::jsonb))
      || jsonb_build_object('invites', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(c.data->'invites','[]')) e where e->>'uid' <> uid::text), '[]'::jsonb)),
      ver = ver + 1 where id = cid;
  else
    if not (auth.uid() = uid or (clan_can(c,'kick') and uid <> c.leader)) then raise exception 'Inte tillåtet'; end if;
    update gladiators set clan = null where user_id = uid and clan = cid;
    if uid = c.leader then
      select user_id into nxt from gladiators where clan = cid order by lvl desc limit 1;
      if nxt is null then delete from clans where id = cid; else update clans set leader = nxt, ver = ver + 1 where id = cid; end if;
    end if;
  end if;
end $$;

-- Ledaren avböjer en ansökan.
create or replace function public.clan_reject(cid text, uid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c clans%rowtype;
begin
  select * into c from clans where id = cid for update;
  if not clan_can(c,'acc') then raise exception 'Du får inte hantera ansökningar'; end if;
  update clans set data = jsonb_set(c.data, '{apps}', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(c.data->'apps','[]')) e where e->>'uid' <> uid::text), '[]'::jsonb)), ver = ver + 1 where id = cid;
end $$;

-- Ledaren skickar silver ur kassan till en medlem (kommer som ett meddelande med mynt).
create or replace function public.clan_pay(cid text, uid uuid, amount int)
returns void language plpgsql security definer set search_path = public as $$
declare c clans%rowtype; b int;
begin
  select * into c from clans where id = cid for update;
  if not clan_can(c,'bank') then raise exception 'Du får inte hantera kassan'; end if;
  if amount <= 0 then raise exception 'Fel belopp'; end if;
  if not exists (select 1 from gladiators where user_id = uid and clan = cid) then raise exception 'Inte medlem'; end if;
  b := coalesce((c.data->>'bank')::int, 0);
  if b < amount then raise exception 'Kassan räcker inte'; end if;
  update clans set data = jsonb_set(c.data, '{bank}', to_jsonb(b - amount)), ver = ver + 1 where id = cid;
  insert into notices(user_id, from_user, text, kind, gold) values (uid, auth.uid(), 'Du fick ' || amount || ' silvermynt från klankassan.', 'info', amount);
end $$;

grant execute on function public.clan_create(text, text, text) to authenticated;
grant execute on function public.clan_apply(text, text) to authenticated;
grant execute on function public.clan_member(text, uuid, boolean) to authenticated;
grant execute on function public.clan_reject(text, uuid) to authenticated;
grant execute on function public.clan_pay(text, uuid, int) to authenticated;

-- =====================================================================
-- LAGSPEL med riktiga spelare
-- =====================================================================
create table if not exists public.team_games (
  id bigint generated always as identity primary key,
  host uuid references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  settings jsonb not null default '{}'::jsonb,
  slots jsonb not null default '[]'::jsonb,
  chat jsonb not null default '[]'::jsonb,
  status text not null default 'open' check (status in ('open','done')),
  report text,
  result jsonb,
  ver int not null default 0,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
alter table public.team_games enable row level security;
drop policy if exists "lagspel syns" on public.team_games;
create policy "lagspel syns" on public.team_games for select using (true);
drop policy if exists "skapa lagspel" on public.team_games;
create policy "skapa lagspel" on public.team_games for insert with check (auth.uid() = host);
drop policy if exists "deltagare ändrar lagspel" on public.team_games;
create policy "deltagare ändrar lagspel" on public.team_games for update
  using (auth.uid() = host or exists (select 1 from jsonb_array_elements(slots) e where e->>'uid' = auth.uid()::text))
  with check (true);
drop policy if exists "värd raderar lagspel" on public.team_games;
create policy "värd raderar lagspel" on public.team_games for delete using (auth.uid() = host);
grant select, insert, update, delete on public.team_games to authenticated;
grant select on public.team_games to anon;

create or replace function public.tg_join(gid bigint, team int, entry jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare g team_games%rowtype; per int; n int; lv int;
begin
  select * into g from team_games where id = gid for update;
  if g.id is null or g.status <> 'open' then raise exception 'Lagspelet finns inte längre'; end if;
  if exists (select 1 from jsonb_array_elements(g.slots) e where e->>'uid' = auth.uid()::text) then raise exception 'Du är redan med'; end if;
  per := coalesce((g.settings->>'per')::int, 2);
  if team < 0 or team > 1 then raise exception 'Fel lag'; end if;
  if team = 1 and coalesce((g.settings->>'beast')::boolean, false) then raise exception 'Lag 2 är odjur'; end if;
  select count(*) into n from jsonb_array_elements(g.slots) e where (e->>'team')::int = team;
  if n >= per then raise exception 'Laget är fullt'; end if;
  lv := coalesce((entry->>'lvl')::int, 1);
  if lv < coalesce((g.settings->>'lo')::int, 1) or lv > coalesce((g.settings->>'hi')::int, 99) then raise exception 'Din grad passar inte'; end if;
  update team_games set slots = slots || jsonb_build_array(entry || jsonb_build_object('uid', auth.uid(), 'team', team, 'ready', false)), ver = ver + 1 where id = gid;
end $$;

create or replace function public.tg_leave(gid bigint)
returns void language plpgsql security definer set search_path = public as $$
declare g team_games%rowtype; rest jsonb;
begin
  select * into g from team_games where id = gid for update;
  if g.id is null or g.status <> 'open' then return; end if;
  rest := coalesce((select jsonb_agg(e) from jsonb_array_elements(g.slots) e where e->>'uid' <> auth.uid()::text), '[]'::jsonb);
  if g.host = auth.uid() then delete from team_games where id = gid;
  else update team_games set slots = rest, ver = ver + 1 where id = gid; end if;
end $$;

grant execute on function public.tg_join(bigint, int, jsonb) to authenticated;
grant execute on function public.tg_leave(bigint) to authenticated;
