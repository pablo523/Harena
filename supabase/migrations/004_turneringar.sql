-- =====================================================================
-- HARENA – migrering 004: turneringar som admin skapar
-- tournaments        : turneringar. Bara admin skapar och ställer in.
-- tournament_signups : anmälningar. Avgiften dras från gladiatorn i databasen.
-- Turneringen spelas av Edge Function "fight" (kind tour_run) när starttiden
-- har passerat, och resultatet sparas för alla deltagare i en transaktion.
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- =====================================================================
begin;

create table if not exists public.tournaments (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 2 and 60),
  lo int not null check (lo between 1 and 60),
  hi int not null check (hi between 1 and 99),
  races text[],                       -- null = alla raser
  team_size int not null default 1 check (team_size between 1 and 5),
  max_slots int not null check (max_slots between 2 and 64),
  fee int not null default 0 check (fee between 0 and 100000),
  pot_extra int not null default 0 check (pot_extra between 0 and 10000000),
  prize_item text check (char_length(prize_item) <= 60),
  death boolean not null default false,
  bots boolean not null default false,
  legend boolean not null default false,
  starts_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  result jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  check (lo <= hi)
);
create index if not exists tournaments_starts on public.tournaments (starts_at desc);
alter table public.tournaments enable row level security;
drop policy if exists "turneringar syns" on public.tournaments;
create policy "turneringar syns" on public.tournaments for select using (true);
revoke insert, update, delete on public.tournaments from anon, authenticated;

create table if not exists public.tournament_signups (
  tournament_id bigint not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.gladiators(user_id) on delete cascade,
  name text not null,
  race text not null,
  lvl int not null,
  fee int not null default 0,
  created_at timestamptz not null default now(),
  primary key (tournament_id, user_id)
);
alter table public.tournament_signups enable row level security;
drop policy if exists "anmälningar syns" on public.tournament_signups;
create policy "anmälningar syns" on public.tournament_signups for select using (true);
revoke insert, update, delete on public.tournament_signups from anon, authenticated;

-- Admin skapar en turnering.
create or replace function public.tour_create(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare new_id bigint; st timestamptz;
begin
  if not public.is_admin() then raise exception 'Bara admin kan skapa turneringar'; end if;
  st := (p ->> 'starts_at')::timestamptz;
  if st < now() + interval '12 minutes' then raise exception 'Starttiden måste vara minst 12 minuter fram'; end if;
  insert into public.tournaments (name, lo, hi, races, team_size, max_slots, fee, pot_extra, prize_item,
                                  death, bots, legend, starts_at, created_by)
  values (trim(p ->> 'name'), (p ->> 'lo')::int, (p ->> 'hi')::int,
          case when jsonb_typeof(p -> 'races') = 'array' and jsonb_array_length(p -> 'races') > 0
               then array(select jsonb_array_elements_text(p -> 'races')) end,
          coalesce((p ->> 'team_size')::int, 1), (p ->> 'max_slots')::int,
          coalesce((p ->> 'fee')::int, 0), coalesce((p ->> 'pot_extra')::int, 0),
          nullif(p ->> 'prize_item', ''),
          coalesce((p ->> 'death')::boolean, false), coalesce((p ->> 'bots')::boolean, false),
          coalesce((p ->> 'legend')::boolean, false), st, auth.uid())
  returning id into new_id;
  return new_id;
end $$;

-- Ändrar silvret i gladiatorns data och höjer versionen.
create or replace function public.harena_add_gold(p_uid uuid, p_amount int, p_actor text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g public.gladiators;
begin
  perform set_config('harena.actor', p_actor, true);
  update public.gladiators
     set data = jsonb_set(data, '{gold}', to_jsonb(coalesce((data ->> 'gold')::int, 0) + p_amount)),
         ver = ver + 1, updated_at = now()
   where user_id = p_uid
  returning * into g;
  return jsonb_build_object('ver', g.ver, 'data', g.data);
end $$;
revoke all on function public.harena_add_gold(uuid, int, text) from public, anon, authenticated;

-- Admin ställer in en turnering. Avgifterna betalas tillbaka.
create or replace function public.tour_cancel(p_tid bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare t public.tournaments; s record;
begin
  if not public.is_admin() then raise exception 'Bara admin kan ställa in turneringar'; end if;
  select * into t from public.tournaments where id = p_tid for update;
  if not found or t.status <> 'open' then return false; end if;
  for s in select * from public.tournament_signups where tournament_id = p_tid loop
    if s.fee > 0 then perform public.harena_add_gold(s.user_id, s.fee, 'tour_cancel'); end if;
  end loop;
  update public.tournaments set status = 'cancelled', done_at = now(),
    result = jsonb_build_object('cancelled', 'Inställd av arrangören') where id = p_tid;
  return true;
end $$;

-- Spelaren anmäler sig. Allt kontrolleras här, och avgiften dras i samma transaktion.
create or replace function public.tour_signup(p_tid bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.tournaments; g public.gladiators; n int; uid uuid := auth.uid(); r jsonb;
begin
  if uid is null then raise exception 'Inte inloggad'; end if;
  select * into t from public.tournaments where id = p_tid for update;
  if not found or t.status <> 'open' then return jsonb_build_object('ok', false, 'error', 'Turneringen är inte öppen.'); end if;
  if now() > t.starts_at - interval '11 minutes' then return jsonb_build_object('ok', false, 'error', 'Anmälan har stängt.'); end if;
  select * into g from public.gladiators where user_id = uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Du har ingen gladiator.'); end if;
  if exists (select 1 from public.tournament_signups where tournament_id = p_tid and user_id = uid) then
    return jsonb_build_object('ok', false, 'error', 'Du är redan anmäld.'); end if;
  if public.harena_dead(g.data) then return jsonb_build_object('ok', false, 'error', 'Din gladiator är död.'); end if;
  if g.lvl < t.lo or g.lvl > t.hi then return jsonb_build_object('ok', false, 'error', 'Din grad passar inte turneringen.'); end if;
  if t.races is not null and not (g.race = any (t.races)) then return jsonb_build_object('ok', false, 'error', 'Din ras får inte delta.'); end if;
  select count(*) into n from public.tournament_signups where tournament_id = p_tid;
  if n >= t.max_slots then return jsonb_build_object('ok', false, 'error', 'Turneringen är full.'); end if;
  if coalesce((g.data ->> 'gold')::int, 0) < t.fee then return jsonb_build_object('ok', false, 'error', 'Du har inte råd med avgiften.'); end if;
  insert into public.tournament_signups (tournament_id, user_id, name, race, lvl, fee)
  values (p_tid, uid, g.name, g.race, g.lvl, t.fee);
  r := public.harena_add_gold(uid, -t.fee, 'tour_signup');
  return jsonb_build_object('ok', true) || r;
end $$;

-- Spelaren avanmäler sig före sista anmälan. Dödsmatcher går inte att lämna.
create or replace function public.tour_leave(p_tid bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.tournaments; s public.tournament_signups; uid uuid := auth.uid(); r jsonb;
begin
  select * into t from public.tournaments where id = p_tid for update;
  if not found or t.status <> 'open' then return jsonb_build_object('ok', false, 'error', 'Turneringen är inte öppen.'); end if;
  if t.death then return jsonb_build_object('ok', false, 'error', 'En dödsmatch går inte att lämna.'); end if;
  if now() > t.starts_at - interval '11 minutes' then return jsonb_build_object('ok', false, 'error', 'Anmälan har stängt.'); end if;
  delete from public.tournament_signups where tournament_id = p_tid and user_id = uid returning * into s;
  if not found then return jsonb_build_object('ok', false, 'error', 'Du är inte anmäld.'); end if;
  r := public.harena_add_gold(uid, s.fee, 'tour_leave');
  return jsonb_build_object('ok', true) || r;
end $$;

-- Servern: allt som behövs för att spela turneringen, i en läsning.
create or replace function public.tour_context(p_tid bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    't', (select to_jsonb(t) from public.tournaments t where t.id = p_tid),
    'signups', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'fee', s.fee, 'data', g.data, 'ver', g.ver) order by s.created_at)
                from public.tournament_signups s join public.gladiators g on g.user_id = s.user_id
                where s.tournament_id = p_tid), '[]'::jsonb),
    'world', (select w.data from public.world w where w.id = 1))
  where coalesce(auth.role(), '') = 'service_role'
$$;

-- Servern: sparar turneringens resultat för alla deltagare i en transaktion.
-- p_updates: [{user_id, ver, data}]. Har någon gladiator ändrats sedan servern läste
-- den svarar funktionen conflict, och servern spelar om turneringen med nytt läge.
create or replace function public.apply_tournament(p_tid bigint, p_status text, p_updates jsonb, p_result jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.tournaments; u jsonb; g public.gladiators;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Bara servern får spara turneringar'; end if;
  if p_status not in ('done', 'cancelled') then raise exception 'Ogiltig status'; end if;
  perform set_config('harena.actor', 'apply_tournament', true);
  select * into t from public.tournaments where id = p_tid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Okänd turnering'); end if;
  if t.status <> 'open' then return jsonb_build_object('ok', true, 'already', true, 'status', t.status); end if;
  for u in select * from jsonb_array_elements(coalesce(p_updates, '[]'::jsonb)) loop
    select * into g from public.gladiators where user_id = (u ->> 'user_id')::uuid for update;
    if not found or g.ver <> (u ->> 'ver')::int then
      return jsonb_build_object('ok', false, 'conflict', true);
    end if;
  end loop;
  for u in select * from jsonb_array_elements(coalesce(p_updates, '[]'::jsonb)) loop
    update public.gladiators set
      lvl = greatest(1, coalesce((u -> 'data' ->> 'lvl')::int, lvl)),
      race = coalesce(u -> 'data' ->> 'race', race),
      wins = coalesce((u -> 'data' -> 'stats' ->> 'wins')::int, 0),
      losses = coalesce((u -> 'data' -> 'stats' ->> 'loss')::int, 0),
      pop = coalesce((u -> 'data' ->> 'pop')::int, 0),
      dead = public.harena_dead(u -> 'data'),
      data = u -> 'data', ver = ver + 1, updated_at = now()
    where user_id = (u ->> 'user_id')::uuid;
  end loop;
  update public.tournaments set status = p_status, result = p_result, done_at = now() where id = p_tid;
  return jsonb_build_object('ok', true, 'status', p_status);
end $$;

revoke all on function public.tour_create(jsonb), public.tour_cancel(bigint), public.tour_signup(bigint),
  public.tour_leave(bigint) from public, anon;
grant execute on function public.tour_create(jsonb), public.tour_cancel(bigint), public.tour_signup(bigint),
  public.tour_leave(bigint) to authenticated;
revoke all on function public.tour_context(bigint), public.apply_tournament(bigint, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.tour_context(bigint), public.apply_tournament(bigint, text, jsonb, jsonb) to service_role;
grant select on public.tournaments, public.tournament_signups to anon, authenticated, service_role;

insert into public.schema_version (version, name) values (4, 'turneringar som admin skapar')
on conflict do nothing;
commit;
