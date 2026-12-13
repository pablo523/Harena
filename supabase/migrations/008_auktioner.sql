-- =====================================================================
-- HARENA – migrering 008: auktioner på servern (fas 4.3)
-- Föremål och silver flyttas i databasen i en transaktion:
--   auction_create   : föremålet (eller materialet) tas ur förrådet och läggs ut.
--   auction_bid      : budet dras från budgivaren direkt; förra budgivaren får tillbaka sitt.
--   auction_buyout   : köp till utköpspris.
--   auction_withdraw : säljaren drar tillbaka en vara som inte har fått bud.
--   auction_settle   : avslutar auktioner vars tid har gått ut. En auktion avslutas
--                      först när det sista budet har legat still i tre minuter.
-- Säljaren får silvret direkt i databasen (inte via notis som tidigare).
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- =====================================================================
begin;

alter table public.auctions add column if not exists kind text not null default 'item' check (kind in ('item', 'mat'));
alter table public.auctions add column if not exists qty int not null default 1 check (qty between 1 and 100000);
alter table public.auctions add column if not exists start_price int;
alter table public.auctions add column if not exists buyout int;
alter table public.auctions add column if not exists bid int;
alter table public.auctions add column if not exists bidder uuid references auth.users(id) on delete set null;
alter table public.auctions add column if not exists bidder_name text;
alter table public.auctions add column if not exists bids int not null default 0;
alter table public.auctions add column if not exists last_bid_at timestamptz;
alter table public.auctions add column if not exists ends_at timestamptz;
alter table public.auctions add column if not exists status text not null default 'open' check (status in ('open', 'sold', 'unsold', 'withdrawn'));
alter table public.auctions add column if not exists done_at timestamptz;
alter table public.auctions add column if not exists winner uuid references auth.users(id) on delete set null;
alter table public.auctions add column if not exists winner_name text;
-- Gamla auktioner: priset blir både startpris och utköpspris, och de pågår en vecka.
update public.auctions set start_price = price, buyout = price, ends_at = created_at + interval '7 days'
 where start_price is null;
alter table public.auctions alter column start_price set not null;
alter table public.auctions alter column ends_at set not null;
create index if not exists auctions_status on public.auctions (status, ends_at);

-- Spelare skriver inte längre direkt i tabellen; allt går via funktionerna nedan.
drop policy if exists "lägg ut egen vara" on public.auctions;
drop policy if exists "dra tillbaka egen vara" on public.auctions;
revoke insert, update, delete on public.auctions from anon, authenticated;

-- Ger en gladiator ett föremål eller material och höjer versionen.
create or replace function public.harena_give(p_uid uuid, p_kind text, p_item jsonb, p_qty int, p_actor text) returns void
language plpgsql security definer set search_path = public as $$
declare g public.gladiators; d jsonb; nu int;
begin
  select * into g from public.gladiators where user_id = p_uid for update;
  if not found then return; end if;
  perform set_config('harena.actor', p_actor, true);
  d := g.data;
  if p_kind = 'mat' then
    d := jsonb_set(d, '{mats}', coalesce(d -> 'mats', '{}'::jsonb) ||
         jsonb_build_object(p_item ->> 'id', coalesce((d -> 'mats' ->> (p_item ->> 'id'))::int, 0) + p_qty));
  else
    nu := coalesce((d ->> 'nu')::int, 1);
    d := jsonb_set(d, '{inv}', coalesce(d -> 'inv', '[]'::jsonb) ||
         jsonb_build_array(jsonb_build_object('u', nu, 'id', p_item ->> 'id', 'ench', '[]'::jsonb)));
    d := jsonb_set(d, '{nu}', to_jsonb(nu + 1));
  end if;
  update public.gladiators set data = d, ver = ver + 1, updated_at = now() where user_id = p_uid;
end $$;
revoke all on function public.harena_give(uuid, text, jsonb, int, text) from public, anon, authenticated;

create or replace function public.harena_notice(p_uid uuid, p_text text) returns void
language sql security definer set search_path = public as $$
  insert into public.notices (user_id, kind, text) values (p_uid, 'info', left(p_text, 500));
$$;
revoke all on function public.harena_notice(uuid, text) from public, anon, authenticated;

-- Svar till klienten: gladiatorns läge efter handlingen.
create or replace function public.harena_me() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ok', true, 'ver', g.ver, 'data', g.data) from public.gladiators g where g.user_id = auth.uid()
$$;
revoke all on function public.harena_me() from public, anon, authenticated;

create or replace function public.auction_create(p_u int, p_mat text, p_qty int, p_start int, p_buyout int, p_hours int, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g public.gladiators; d jsonb; it jsonb; have int; uid uuid := auth.uid(); nm text;
begin
  if uid is null then raise exception 'Inte inloggad'; end if;
  if p_start is null or p_start < 1 or p_start > 10000000 then return jsonb_build_object('ok', false, 'error', 'Ogiltigt startpris.'); end if;
  if p_buyout is not null and (p_buyout < p_start or p_buyout > 10000000) then return jsonb_build_object('ok', false, 'error', 'Utköpspriset måste vara minst startpriset.'); end if;
  if p_hours not in (1, 3, 6, 12, 24, 48, 72, 168) then return jsonb_build_object('ok', false, 'error', 'Ogiltig tid.'); end if;
  select * into g from public.gladiators where user_id = uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Du har ingen gladiator.'); end if;
  if public.harena_dead(g.data) then return jsonb_build_object('ok', false, 'error', 'Din gladiator är död.'); end if;
  if (select count(*) from public.auctions where seller = uid and status = 'open') >= 20 then
    return jsonb_build_object('ok', false, 'error', 'Du kan ha högst 20 auktioner samtidigt.'); end if;
  d := g.data;
  nm := left(coalesce(nullif(trim(p_name), ''), 'Vara'), 60);
  perform set_config('harena.actor', 'auction_create', true);
  if p_mat is not null then
    have := coalesce((d -> 'mats' ->> p_mat)::int, 0);
    if p_qty is null or p_qty < 1 or p_qty > have then return jsonb_build_object('ok', false, 'error', 'Du har inte så mycket av materialet.'); end if;
    d := jsonb_set(d, '{mats}', (d -> 'mats') || jsonb_build_object(p_mat, have - p_qty));
    insert into public.auctions (seller, seller_name, item, price, kind, qty, start_price, buyout, ends_at)
    values (uid, g.name, jsonb_build_object('id', p_mat, 'n', nm), p_start, 'mat', p_qty, p_start, p_buyout, now() + make_interval(hours => p_hours));
  else
    select i into it from jsonb_array_elements(coalesce(d -> 'inv', '[]'::jsonb)) i where (i ->> 'u')::int = p_u;
    if it is null then return jsonb_build_object('ok', false, 'error', 'Föremålet finns inte.'); end if;
    if exists (select 1 from jsonb_each(coalesce(d -> 'eq', '{}'::jsonb)) e where e.value = to_jsonb(p_u)) then
      return jsonb_build_object('ok', false, 'error', 'Du bär föremålet. Ta av det först.'); end if;
    if jsonb_array_length(coalesce(it -> 'ench', '[]'::jsonb)) > 0 then
      return jsonb_build_object('ok', false, 'error', 'Besvärjda föremål är bundna och kan inte auktioneras.'); end if;
    d := jsonb_set(d, '{inv}', (select coalesce(jsonb_agg(i), '[]'::jsonb) from jsonb_array_elements(d -> 'inv') i where (i ->> 'u')::int <> p_u));
    insert into public.auctions (seller, seller_name, item, price, kind, qty, start_price, buyout, ends_at)
    values (uid, g.name, jsonb_build_object('id', it ->> 'id', 'n', nm), p_start, 'item', 1, p_start, p_buyout, now() + make_interval(hours => p_hours));
  end if;
  update public.gladiators set data = d, ver = ver + 1, updated_at = now() where user_id = uid;
  return public.harena_me();
end $$;

-- Minsta nästa bud: startpriset, annars nuvarande bud + 5 % (minst 1).
create or replace function public.auction_min_bid(a public.auctions) returns int
language sql immutable as $$
  select case when a.bid is null then a.start_price else a.bid + greatest(1, ceil(a.bid * 0.05)::int) end
$$;

-- Säljaren får betalt och köparen varan. Används av bud, utköp och avslut.
create or replace function public.harena_auction_finish(a public.auctions, p_buyer uuid, p_buyer_name text, p_price int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('harena.ref', 'auktion:' || a.id, true);
  perform public.harena_give(p_buyer, a.kind, a.item, a.qty, 'auction_finish');
  perform public.harena_add_gold(a.seller, p_price, 'auction_finish');
  update public.auctions set status = 'sold', done_at = now(), winner = p_buyer, winner_name = p_buyer_name, bid = p_price where id = a.id;
  perform public.harena_notice(a.seller, p_buyer_name || ' köpte ' || (a.item ->> 'n') || ' för ' || p_price || ' silvermynt.');
  perform public.harena_notice(p_buyer, 'Du vann auktionen på ' || (a.item ->> 'n') || ' för ' || p_price || ' silvermynt.');
end $$;
revoke all on function public.harena_auction_finish(public.auctions, uuid, text, int) from public, anon, authenticated;

create or replace function public.auction_bid(p_aid bigint, p_amount int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.auctions; g public.gladiators; uid uuid := auth.uid(); minb int;
begin
  if uid is null then raise exception 'Inte inloggad'; end if;
  select * into a from public.auctions where id = p_aid for update;
  if not found or a.status <> 'open' then return jsonb_build_object('ok', false, 'error', 'Auktionen är avslutad.'); end if;
  if now() >= a.ends_at and (a.last_bid_at is null or now() >= a.last_bid_at + interval '3 minutes') then
    return jsonb_build_object('ok', false, 'error', 'Auktionen är avslutad.'); end if;
  if a.seller = uid then return jsonb_build_object('ok', false, 'error', 'Du kan inte bjuda på din egen vara.'); end if;
  if a.bidder = uid then return jsonb_build_object('ok', false, 'error', 'Du har redan högsta budet.'); end if;
  minb := public.auction_min_bid(a);
  if p_amount is null or p_amount < minb then return jsonb_build_object('ok', false, 'error', 'Budet måste vara minst ' || minb || ' sm.'); end if;
  if a.buyout is not null and p_amount >= a.buyout then return public.auction_buyout(p_aid); end if;
  select * into g from public.gladiators where user_id = uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Du har ingen gladiator.'); end if;
  if coalesce((g.data ->> 'gold')::int, 0) < p_amount then return jsonb_build_object('ok', false, 'error', 'Du har inte råd.'); end if;
  perform set_config('harena.ref', 'auktion:' || a.id, true);
  perform public.harena_add_gold(uid, -p_amount, 'auction_bid');
  if a.bidder is not null then
    perform public.harena_add_gold(a.bidder, a.bid, 'auction_outbid');
    perform public.harena_notice(a.bidder, 'Du har blivit överbjuden på ' || (a.item ->> 'n') || '. Ditt bud på ' || a.bid || ' sm är tillbaka.');
  end if;
  update public.auctions set bid = p_amount, bidder = uid, bidder_name = g.name, bids = bids + 1, last_bid_at = now() where id = p_aid;
  return public.harena_me();
end $$;

create or replace function public.auction_buyout(p_aid bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.auctions; g public.gladiators; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Inte inloggad'; end if;
  select * into a from public.auctions where id = p_aid for update;
  if not found or a.status <> 'open' then return jsonb_build_object('ok', false, 'error', 'Varan är redan såld.'); end if;
  if a.buyout is null then return jsonb_build_object('ok', false, 'error', 'Varan har inget utköpspris.'); end if;
  if a.seller = uid then return jsonb_build_object('ok', false, 'error', 'Du kan inte köpa din egen vara.'); end if;
  select * into g from public.gladiators where user_id = uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Du har ingen gladiator.'); end if;
  if coalesce((g.data ->> 'gold')::int, 0) + (case when a.bidder = uid then a.bid else 0 end) < a.buyout then
    return jsonb_build_object('ok', false, 'error', 'Du har inte råd.'); end if;
  perform set_config('harena.ref', 'auktion:' || a.id, true);
  if a.bidder is not null then
    perform public.harena_add_gold(a.bidder, a.bid, 'auction_outbid');
    if a.bidder <> uid then perform public.harena_notice(a.bidder, (a.item ->> 'n') || ' köptes ut av någon annan. Ditt bud på ' || a.bid || ' sm är tillbaka.'); end if;
  end if;
  perform public.harena_add_gold(uid, -a.buyout, 'auction_buyout');
  perform public.harena_auction_finish(a, uid, g.name, a.buyout);
  return public.harena_me();
end $$;

-- Den gamla köpfunktionen gör nu ett utköp.
create or replace function public.buy_auction(aid bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  r := public.auction_buyout(aid);
  if not coalesce((r ->> 'ok')::boolean, false) then raise exception '%', r ->> 'error'; end if;
  return r;
end $$;

create or replace function public.auction_withdraw(p_aid bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.auctions; uid uuid := auth.uid();
begin
  select * into a from public.auctions where id = p_aid for update;
  if not found or a.status <> 'open' or a.seller <> uid then return jsonb_build_object('ok', false, 'error', 'Auktionen kan inte dras tillbaka.'); end if;
  if a.bidder is not null then return jsonb_build_object('ok', false, 'error', 'Det finns redan bud. Auktionen kan inte dras tillbaka.'); end if;
  perform set_config('harena.ref', 'auktion:' || a.id, true);
  perform public.harena_give(uid, a.kind, a.item, a.qty, 'auction_withdraw');
  update public.auctions set status = 'withdrawn', done_at = now() where id = p_aid;
  return public.harena_me();
end $$;

-- Avslutar auktioner vars tid har gått ut. Vem som helst får anropa den; resultatet blir detsamma.
create or replace function public.auction_settle() returns int
language plpgsql security definer set search_path = public as $$
declare a public.auctions; n int := 0;
begin
  for a in select * from public.auctions
            where status = 'open' and ends_at <= now() and (last_bid_at is null or last_bid_at <= now() - interval '3 minutes')
            order by id for update skip locked loop
    if a.bidder is not null then
      perform public.harena_auction_finish(a, a.bidder, a.bidder_name, a.bid);
    else
      perform set_config('harena.ref', 'auktion:' || a.id, true);
      perform public.harena_give(a.seller, a.kind, a.item, a.qty, 'auction_unsold');
      update public.auctions set status = 'unsold', done_at = now() where id = a.id;
      perform public.harena_notice(a.seller, 'Ingen bjöd på ' || (a.item ->> 'n') || '. Varan är tillbaka hos dig.');
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.auction_create(int, text, int, int, int, int, text), public.auction_bid(bigint, int),
  public.auction_buyout(bigint), public.auction_withdraw(bigint), public.auction_settle() from public, anon;
grant execute on function public.auction_create(int, text, int, int, int, int, text), public.auction_bid(bigint, int),
  public.auction_buyout(bigint), public.auction_withdraw(bigint), public.auction_settle() to authenticated;

insert into public.schema_version (version, name) values (8, 'auktioner på servern')
on conflict do nothing;
commit;
