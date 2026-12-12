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
    if not ((auth.uid() = c.leader and exists (select 1 from jsonb_array_elements(coalesce(c.data->'apps','[]')) e where e->>'uid' = uid::text))
         or (auth.uid() = uid and exists (select 1 from jsonb_array_elements(coalesce(c.data->'invites','[]')) e where e->>'uid' = uid::text))) then
      raise exception 'Ingen ansökan eller inbjudan'; end if;
    if exists (select 1 from gladiators where user_id = uid and clan is not null) then raise exception 'Gladiatorn är redan med i en klan'; end if;
    update gladiators set clan = cid where user_id = uid;
    update clans set data = c.data
      || jsonb_build_object('apps', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(c.data->'apps','[]')) e where e->>'uid' <> uid::text), '[]'::jsonb))
      || jsonb_build_object('invites', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(c.data->'invites','[]')) e where e->>'uid' <> uid::text), '[]'::jsonb)),
      ver = ver + 1 where id = cid;
  else
    if not (auth.uid() = uid or auth.uid() = c.leader) then raise exception 'Inte tillåtet'; end if;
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
  if auth.uid() <> c.leader then raise exception 'Bara ledaren'; end if;
  update clans set data = jsonb_set(c.data, '{apps}', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(c.data->'apps','[]')) e where e->>'uid' <> uid::text), '[]'::jsonb)), ver = ver + 1 where id = cid;
end $$;

-- Ledaren skickar silver ur kassan till en medlem (kommer som ett meddelande med mynt).
create or replace function public.clan_pay(cid text, uid uuid, amount int)
returns void language plpgsql security definer set search_path = public as $$
declare c clans%rowtype; b int;
begin
  select * into c from clans where id = cid for update;
  if auth.uid() <> c.leader then raise exception 'Bara ledaren'; end if;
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
