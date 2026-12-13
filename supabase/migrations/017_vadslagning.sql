-- =====================================================================
-- HARENA – migrering 017: vadslagning på turneringar (totalisator)
--  * Spelare satsar silver på en anmäld gladiator, även på sig själva.
--  * Vadet stänger samtidigt som anmälan (11 minuter före start).
--  * Alla insatser i en turnering bildar en pott. Huset tar 5 %. Resten delas
--    mellan dem som satsade på segraren (i lagturneringar: någon i segrarlaget),
--    i proportion till insatsen.
--  * Ingen satsade på segraren, eller turneringen ställs in: insatserna betalas
--    tillbaka utan avgift. Satsade man på någon som lämnade turneringen får man
--    tillbaka den insatsen.
--  * Allt räknas i databasen när turneringen avgörs (trigger på tournaments).
-- Kör efter 016. Kan köras flera gånger. Lägg sedan in funktionen "fight" på nytt.
-- =====================================================================
begin;

create table if not exists public.tournament_bets (
  id bigint generated always as identity primary key,
  tournament_id bigint not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  pick uuid not null,
  amount int not null check (amount between 1 and 10000000),
  payout int,
  created_at timestamptz not null default now()
);
create index if not exists tournament_bets_t on public.tournament_bets (tournament_id);
alter table public.tournament_bets enable row level security;
drop policy if exists "egna vad" on public.tournament_bets;
create policy "egna vad" on public.tournament_bets for select using (auth.uid() = user_id);
revoke insert, update, delete on public.tournament_bets from anon, authenticated;
grant select on public.tournament_bets to authenticated;

-- Lägg ett vad. Silvret dras i samma transaktion.
create or replace function public.bet_place(p_tid bigint, p_pick uuid, p_amount int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.tournaments; g public.gladiators; uid uuid := auth.uid(); gold int;
begin
  if uid is null then raise exception 'Inte inloggad'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 10000000 then return jsonb_build_object('ok', false, 'error', 'Ange en insats.'); end if;
  select * into t from public.tournaments where id = p_tid for update;
  if not found or t.status <> 'open' then return jsonb_build_object('ok', false, 'error', 'Turneringen är inte öppen.'); end if;
  if now() > t.starts_at - interval '11 minutes' then return jsonb_build_object('ok', false, 'error', 'Vadslagningen har stängt.'); end if;
  if not exists (select 1 from public.tournament_signups where tournament_id = p_tid and user_id = p_pick) then
    return jsonb_build_object('ok', false, 'error', 'Gladiatorn är inte anmäld till turneringen.'); end if;
  select * into g from public.gladiators where user_id = uid for update;
  if not found or public.harena_dead(g.data) then return jsonb_build_object('ok', false, 'error', 'Du har ingen levande gladiator.'); end if;
  gold := coalesce((g.data ->> 'gold')::int, 0);
  if gold < p_amount then return jsonb_build_object('ok', false, 'error', 'Du har inte så mycket silver.'); end if;
  perform set_config('harena.ref', 'bet:' || p_tid, true);
  perform public.harena_add_gold(uid, -p_amount, 'bet_place');
  insert into public.tournament_bets (tournament_id, user_id, pick, amount) values (p_tid, uid, p_pick, p_amount);
  return public.harena_me();
end $$;

-- Potten: summan per gladiator, och mina egna vad. Alla ser potten.
create or replace function public.bet_pool(p_tid bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'total', coalesce((select sum(amount) from public.tournament_bets where tournament_id = p_tid), 0),
    'per', coalesce((select jsonb_object_agg(pick, s) from (select pick, sum(amount) s from public.tournament_bets where tournament_id = p_tid group by pick) x), '{}'::jsonb),
    'mine', coalesce((select jsonb_agg(jsonb_build_object('pick', pick, 'amount', amount, 'payout', payout) order by id) from public.tournament_bets where tournament_id = p_tid and user_id = auth.uid()), '[]'::jsonb)
  )
$$;

-- Avräkning när turneringen avgörs eller ställs in.
create or replace function public.harena_bets_settle() returns trigger
language plpgsql security definer set search_path = public as $$
declare b record; pot bigint; fee bigint; wins bigint; win uuid[]; players uuid[]; pay int;
begin
  if old.status <> 'open' or new.status = 'open' then return new; end if;
  perform set_config('harena.ref', 'bet:' || new.id, true);
  if not exists (select 1 from public.tournament_bets where tournament_id = new.id and payout is null) then return new; end if;
  select coalesce(array_agg((x)::uuid), '{}') into win from jsonb_array_elements_text(coalesce(new.result -> 'winUids', '[]'::jsonb)) x;
  select coalesce(array_agg((x ->> 'uid')::uuid), '{}') into players from jsonb_array_elements(coalesce(new.result -> 'players', '[]'::jsonb)) x where x ->> 'uid' is not null;
  -- Vad på någon som inte var med (lämnade turneringen): tillbaka.
  for b in select * from public.tournament_bets where tournament_id = new.id and payout is null and (new.status = 'cancelled' or not (pick = any(players))) loop
    update public.tournament_bets set payout = b.amount where id = b.id;
    perform public.harena_add_gold(b.user_id, b.amount, 'bet_refund');
    insert into public.notices (user_id, kind, text) values (b.user_id, 'info', 'Ditt vad på ' || new.name || ' betalades tillbaka (' || b.amount || ' sm).');
  end loop;
  select coalesce(sum(amount), 0) into pot from public.tournament_bets where tournament_id = new.id and payout is null;
  if pot = 0 then return new; end if;
  select coalesce(sum(amount), 0) into wins from public.tournament_bets where tournament_id = new.id and payout is null and pick = any(win);
  if wins = 0 then
    for b in select * from public.tournament_bets where tournament_id = new.id and payout is null loop
      update public.tournament_bets set payout = b.amount where id = b.id;
      perform public.harena_add_gold(b.user_id, b.amount, 'bet_refund');
      insert into public.notices (user_id, kind, text) values (b.user_id, 'info', 'Ingen satsade på segraren i ' || new.name || '. Ditt vad betalades tillbaka (' || b.amount || ' sm).');
    end loop;
    return new;
  end if;
  fee := floor(pot * 0.05);
  for b in select * from public.tournament_bets where tournament_id = new.id and payout is null loop
    if b.pick = any(win) then
      pay := floor(b.amount::numeric * (pot - fee) / wins);
      update public.tournament_bets set payout = pay where id = b.id;
      perform public.harena_add_gold(b.user_id, pay, 'bet_win');
      insert into public.notices (user_id, kind, text) values (b.user_id, 'info', 'Du vann ' || pay || ' sm på vadslagningen i ' || new.name || '!');
    else
      update public.tournament_bets set payout = 0 where id = b.id;
      insert into public.notices (user_id, kind, text) values (b.user_id, 'info', 'Du förlorade ditt vad (' || b.amount || ' sm) i ' || new.name || '.');
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists tournaments_bets on public.tournaments;
create trigger tournaments_bets after update of status on public.tournaments
  for each row execute function public.harena_bets_settle();

revoke all on function public.bet_place(bigint, uuid, int), public.bet_pool(bigint) from public, anon;
grant execute on function public.bet_place(bigint, uuid, int), public.bet_pool(bigint) to authenticated;
revoke all on function public.harena_bets_settle() from public, anon, authenticated;

insert into public.schema_version (version, name) values (17, 'vadslagning på turneringar') on conflict do nothing;
commit;
