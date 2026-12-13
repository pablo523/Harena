-- =====================================================================
-- HARENA – migrering 007: transaktionslogg och handlingar på servern (fas 4.1–4.2)
-- ledger : varje ändring av silver och föremål i förrådet, med källa
--          (server, klient, funktion), vilken funktion och referens (request_id).
--          Skrivs av en trigger på gladiators, så att ingen skrivväg missas.
--          Summan av delta per spelare = spelarens silver.
-- apply_fight används nu också för handlingar i staden (utan strid).
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- =====================================================================
begin;

create table if not exists public.ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  at timestamptz not null default now(),
  delta int not null,
  gold int not null,
  items_in jsonb not null default '[]'::jsonb,
  items_out jsonb not null default '[]'::jsonb,
  source text,
  actor text,
  ref text
);
create index if not exists ledger_user on public.ledger (user_id, id);
alter table public.ledger enable row level security;
drop policy if exists "admin läser ledger" on public.ledger;
create policy "admin läser ledger" on public.ledger for select using (public.is_admin());
revoke insert, update, delete on public.ledger from anon, authenticated;
grant select on public.ledger to authenticated, service_role;

create or replace function public.harena_ledger() returns trigger
language plpgsql security definer set search_path = public as $$
declare og int; ng int; ins jsonb; outs jsonb; oinv jsonb; ninv jsonb;
begin
  og := case when tg_op = 'INSERT' then 0 else coalesce((old.data ->> 'gold')::int, 0) end;
  ng := coalesce((new.data ->> 'gold')::int, 0);
  oinv := case when tg_op = 'INSERT' then '[]'::jsonb else coalesce(old.data -> 'inv', '[]'::jsonb) end;
  ninv := coalesce(new.data -> 'inv', '[]'::jsonb);
  select coalesce(jsonb_agg(i -> 'id'), '[]'::jsonb) into ins from jsonb_array_elements(ninv) i
   where not exists (select 1 from jsonb_array_elements(oinv) o where o -> 'u' = i -> 'u');
  select coalesce(jsonb_agg(o -> 'id'), '[]'::jsonb) into outs from jsonb_array_elements(oinv) o
   where not exists (select 1 from jsonb_array_elements(ninv) i where i -> 'u' = o -> 'u');
  if og <> ng or ins <> '[]'::jsonb or outs <> '[]'::jsonb then
    insert into public.ledger (user_id, delta, gold, items_in, items_out, source, actor, ref)
    values (new.user_id, ng - og, ng, ins, outs, public.harena_source(),
            nullif(current_setting('harena.actor', true), ''), nullif(current_setting('harena.ref', true), ''));
  end if;
  return new;
end $$;
revoke all on function public.harena_ledger() from public, anon, authenticated;

drop trigger if exists gladiators_ledger on public.gladiators;
create trigger gladiators_ledger after insert or update of data on public.gladiators
  for each row execute function public.harena_ledger();

-- Startrad för gladiatorer som redan finns, så att summan stämmer.
insert into public.ledger (user_id, delta, gold, source, actor)
select g.user_id, coalesce((g.data ->> 'gold')::int, 0), coalesce((g.data ->> 'gold')::int, 0), 'start', 'migrering 007'
from public.gladiators g
where not exists (select 1 from public.ledger l where l.user_id = g.user_id);

-- När en gladiator raderas nollställs summan, så att en ny gladiator börjar från noll.
create or replace function public.harena_ledger_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.ledger (user_id, delta, gold, source, actor)
  values (old.user_id, -coalesce((old.data ->> 'gold')::int, 0), 0, public.harena_source(), 'radera gladiator');
  return old;
end $$;
revoke all on function public.harena_ledger_delete() from public, anon, authenticated;
drop trigger if exists gladiators_ledger_delete on public.gladiators;
create trigger gladiators_ledger_delete after delete on public.gladiators
  for each row execute function public.harena_ledger_delete();

-- apply_fight: som i 001, men utan strid när p_fight är null (handlingar) och med referens i loggen.
create or replace function public.apply_fight(
  p_uid uuid, p_request_id uuid, p_kind text, p_seed bigint,
  p_expected_ver int, p_data jsonb, p_fight jsonb, p_response jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  g public.gladiators;
  prev public.actions;
  inserted int;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Bara servern får spara strider';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Ogiltig data'; end if;

  perform set_config('harena.actor', 'apply_fight', true);
  perform set_config('harena.ref', p_kind || ':' || p_request_id::text, true);

  -- Lås gladiatorn först, så att två anrop för samma spelare väntar på varandra.
  select * into g from public.gladiators where user_id = p_uid for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Ingen gladiator');
  end if;

  -- Har handlingen redan gjorts? Då returneras det sparade svaret.
  insert into public.actions (request_id, user_id, kind)
  values (p_request_id, p_uid, p_kind)
  on conflict (request_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    select * into prev from public.actions where request_id = p_request_id;
    if prev.user_id <> p_uid then raise exception 'request_id tillhör en annan spelare'; end if;
    return jsonb_build_object('ok', true, 'replay', true, 'ver', g.ver, 'data', g.data,
                              'response', prev.response);
  end if;

  -- Har gladiatorn ändrats sedan servern läste den? Då räknar servern om.
  if g.ver <> p_expected_ver then
    delete from public.actions where request_id = p_request_id;
    return jsonb_build_object('ok', false, 'conflict', true, 'ver', g.ver);
  end if;

  update public.gladiators set
    name = left(coalesce(p_data ->> 'name', g.name), 40),
    race = coalesce(p_data ->> 'race', g.race),
    lvl = greatest(1, coalesce((p_data ->> 'lvl')::int, g.lvl)),
    wins = coalesce((p_data -> 'stats' ->> 'wins')::int, 0),
    losses = coalesce((p_data -> 'stats' ->> 'loss')::int, 0),
    pop = coalesce((p_data ->> 'pop')::int, 0),
    dead = public.harena_dead(p_data),
    data = p_data,
    ver = g.ver + 1,
    updated_at = now()
  where user_id = p_uid;

  if p_fight is not null then
  insert into public.fights (user_id, request_id, kind, seed, server_ms, won, rounds, opponent, reward, events)
  values (p_uid, p_request_id, p_kind, p_seed, (p_fight ->> 'now')::bigint,
          coalesce((p_fight ->> 'won')::boolean, false), coalesce((p_fight ->> 'rounds')::int, 0),
          p_fight -> 'opponent', p_fight -> 'reward', p_fight -> 'events');
  end if;

  update public.actions set response = p_response where request_id = p_request_id;

  return jsonb_build_object('ok', true, 'ver', g.ver + 1, 'response', p_response);
end $$;

insert into public.schema_version (version, name) values (7, 'transaktionslogg och handlingar på servern')
on conflict do nothing;
commit;
