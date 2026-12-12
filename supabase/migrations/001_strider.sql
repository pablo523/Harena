-- =====================================================================
-- HARENA – migrering 001: strider på servern (fas 3.2)
-- Kör i Supabase: SQL Editor → New query → klistra in → Run.
-- Kan köras flera gånger. Backas med 001_strider_down.sql.
--
-- actions  : varje handling från servern, med request_id som unik nyckel.
--            Samma request_id två gånger ger det sparade svaret, ingen ny effekt.
-- fights   : varje strid som servern har kört, med seed, serverns klocka och händelser,
--            så att striden kan köras om och kontrolleras i efterhand.
-- apply_fight: sparar gladiatorn (med versionskontroll), striden och svaret
--            i en enda transaktion. Bara Edge Functions (service_role) får anropa den.
-- =====================================================================
begin;

create table if not exists public.actions (
  request_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now(),
  response jsonb
);
alter table public.actions enable row level security;
-- Inga regler: spelare kan varken läsa eller skriva tabellen.
revoke all on public.actions from anon, authenticated;
create index if not exists actions_user on public.actions (user_id, created_at desc);

create table if not exists public.fights (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null unique references public.actions(request_id) on delete cascade,
  kind text not null,
  seed bigint not null,
  server_ms bigint not null,
  won boolean not null,
  rounds int not null,
  opponent jsonb,
  reward jsonb,
  events jsonb,
  created_at timestamptz not null default now()
);
alter table public.fights enable row level security;
drop policy if exists "egna strider syns" on public.fights;
create policy "egna strider syns" on public.fights for select using (auth.uid() = user_id);
revoke insert, update, delete on public.fights from anon, authenticated;
revoke select on public.fights from anon;
create index if not exists fights_user on public.fights (user_id, created_at desc);

-- Rättning av fas 1: klienten sparar dödsögonblicket (en tidsstämpel) i "dead",
-- inte true/false. save_gladiator kunde därför inte spara en död gladiator.
create or replace function public.harena_dead(d jsonb) returns boolean
language sql immutable as $f$
  select coalesce(d -> 'dead' not in ('false'::jsonb, '0'::jsonb, 'null'::jsonb), false)
$f$;
revoke all on function public.harena_dead(jsonb) from public, anon, authenticated;

-- save_gladiator som i 000_init, men med harena_dead() för kolumnen dead.
create or replace function public.save_gladiator(expected_ver int, payload jsonb) returns jsonb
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
            public.harena_dead(payload),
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
    dead = public.harena_dead(merged),
    data = merged,
    ver = g.ver + 1,
    updated_at = now()
  where user_id = uid;

  return jsonb_build_object('ok', true, 'ver', g.ver + 1, 'ignored', to_jsonb(ign),
                            'data', case when cardinality(ign) > 0 then merged else null end);
end $$;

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

  insert into public.fights (user_id, request_id, kind, seed, server_ms, won, rounds, opponent, reward, events)
  values (p_uid, p_request_id, p_kind, p_seed, (p_fight ->> 'now')::bigint,
          coalesce((p_fight ->> 'won')::boolean, false), coalesce((p_fight ->> 'rounds')::int, 0),
          p_fight -> 'opponent', p_fight -> 'reward', p_fight -> 'events');

  update public.actions set response = p_response where request_id = p_request_id;

  return jsonb_build_object('ok', true, 'ver', g.ver + 1, 'response', p_response);
end $$;

revoke all on function public.apply_fight(uuid, uuid, text, bigint, int, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.apply_fight(uuid, uuid, text, bigint, int, jsonb, jsonb, jsonb) to service_role;
grant select, insert, update, delete on public.actions, public.fights to service_role;

insert into public.schema_version (version, name) values (1, 'strider på servern: actions, fights, apply_fight')
on conflict do nothing;

commit;
