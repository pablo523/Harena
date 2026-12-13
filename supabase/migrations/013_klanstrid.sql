-- =====================================================================
-- HARENA – migrering 013: klanstrider, vidunder och klanträning på servern
--  * clan_context: servern läser klanen och medlemmarnas gladiatorer.
--  * clan_apply: servern skriver resultatet (klanstrid, vidunder) i klanen.
--  * clan_update: kassan (bank), vidunder (mon), klanstrider (battles) och
--    bidragen (contrib) kan inte längre ändras från webbläsaren.
--  * fight_context: tar med lärosalens grad, så att servern räknar klanens
--    erfarenhetsbonus själv.
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- Lägg sedan in funktionen "fight" på nytt.
-- =====================================================================
begin;
grant select on public.clans to service_role;

-- De första n elementen i en jsonb-lista.
create or replace function public.harena_first(a jsonb, n int) returns jsonb
language sql immutable as $$
  select coalesce((select jsonb_agg(e order by o) from jsonb_array_elements(case when jsonb_typeof(a) = 'array' then a else '[]'::jsonb end) with ordinality x(e, o) where o <= n), '[]'::jsonb)
$$;

create or replace function public.fight_context(p_uid uuid, p_request_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'glad',   (select jsonb_build_object('data', g.data, 'ver', g.ver) from public.gladiators g where g.user_id = p_uid),
    'action', (select jsonb_build_object('user_id', a.user_id, 'response', a.response) from public.actions a where a.request_id = p_request_id),
    'world',  (select w.data from public.world w where w.id = 1),
    'clan',   coalesce((select jsonb_build_object('id', c.id, 'lar', coalesce((c.data -> 'build' -> 'lar' ->> 'lv')::int, 1), 'tra', coalesce((c.data -> 'build' -> 'tra' ->> 'lv')::int, 1))
                from public.gladiators g join public.clans c on c.id = g.clan where g.user_id = p_uid), 'null'::jsonb)
  )
  where coalesce(auth.role(), '') = 'service_role'
$$;
revoke all on function public.fight_context(uuid, uuid) from public, anon, authenticated;
grant execute on function public.fight_context(uuid, uuid) to service_role;

create or replace function public.clan_context(p_cid text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'clan', (select jsonb_build_object('id', c.id, 'name', c.name, 'leader', c.leader, 'data', c.data) from public.clans c where c.id = p_cid),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', g.user_id, 'name', g.name, 'race', g.race, 'lvl', g.lvl, 'data', g.data) order by g.lvl desc)
                from public.gladiators g where g.clan = p_cid and not g.dead), '[]'::jsonb)
  )
  where coalesce(auth.role(), '') = 'service_role'
$$;
revoke all on function public.clan_context(text) from public, anon, authenticated;
grant execute on function public.clan_context(text) to service_role;

-- Servern skriver i klanen. p_ops:
--   battle:  {at, opp, team, won, rep, gain}  – klanstrid (läggs först, högst 15)
--   monAdd:  {id, n, lo, hi, lv, hp, max, tries, used, at, by, rw}
--   monHit:  {id, dealt, at}                   – p_uid har attackerat
--   log:     [text, ...]
create or replace function public.clan_apply(p_cid text, p_uid uuid, p_ops jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.clans; d jsonb; m jsonb; i int; killed boolean := false; nowms bigint := (extract(epoch from now()) * 1000)::bigint;
  t text; act jsonb; hp numeric; done boolean := false;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Bara servern får ändra klanen så här.'; end if;
  select * into c from public.clans where id = p_cid for update;
  if c.id is null then raise exception 'Klanen finns inte'; end if;
  d := c.data;
  if p_ops ? 'battle' then
    d := jsonb_set(d, '{battles}', public.harena_first(jsonb_build_array(p_ops -> 'battle') || coalesce(d -> 'battles', '[]'::jsonb), 15));
    d := jsonb_set(d, '{bank}', to_jsonb(coalesce((d ->> 'bank')::numeric, 0) + greatest(0, coalesce((p_ops -> 'battle' ->> 'gain')::numeric, 0))));
    -- Klanmeriten: varje vunnen klanstrid räknas för alla i laget (migrering 018).
    if coalesce((p_ops -> 'battle' ->> 'won')::boolean, false) then
      update public.profiles set merits = jsonb_set(coalesce(merits, '{}'::jsonb), '{cwin}', to_jsonb(coalesce((merits ->> 'cwin')::int, 0) + 1))
      where id in (select (x)::uuid from jsonb_array_elements_text(coalesce(p_ops -> 'battle' -> 'uids', '[]'::jsonb)) x);
    end if;
  end if;
  if p_ops ? 'monAdd' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into act from jsonb_array_elements(coalesce(d -> 'mon', '[]'::jsonb)) x
      where (x ->> 'hp')::numeric > 0 and nowms - (x ->> 'at')::bigint < 3 * 86400000;
    if jsonb_array_length(act) >= 2 then return jsonb_build_object('ok', false, 'error', 'Klanen har redan två aktiva vidunder.'); end if;
    d := jsonb_set(d, '{mon}', jsonb_build_array(p_ops -> 'monAdd') || act);
  end if;
  if p_ops ? 'monHit' then
    for i in 0 .. coalesce(jsonb_array_length(d -> 'mon'), 0) - 1 loop
      m := d -> 'mon' -> i;
      if m ->> 'id' = p_ops -> 'monHit' ->> 'id' then
        done := true;
        if (m ->> 'hp')::numeric <= 0 then return jsonb_build_object('ok', false, 'error', 'Vidundret är redan besegrat.'); end if;
        if coalesce((m ->> 'used')::int, 0) >= coalesce((m ->> 'tries')::int, 0) then return jsonb_build_object('ok', false, 'error', 'Inga försök kvar.'); end if;
        if nowms - coalesce((m -> 'by' ->> p_uid::text)::bigint, 0) < 86400000 then return jsonb_build_object('ok', false, 'error', 'Du har redan attackerat i dag.'); end if;
        hp := greatest(0, (m ->> 'hp')::numeric - greatest(0, (p_ops -> 'monHit' ->> 'dealt')::numeric));
        m := jsonb_set(m, '{hp}', to_jsonb(hp));
        m := jsonb_set(m, '{used}', to_jsonb(coalesce((m ->> 'used')::int, 0) + 1));
        m := jsonb_set(m, '{by}', coalesce(m -> 'by', '{}'::jsonb) || jsonb_build_object(p_uid::text, nowms));
        d := jsonb_set(d, array['mon', i::text], m);
        if hp <= 0 then
          killed := true;
          d := jsonb_set(d, '{bank}', to_jsonb(coalesce((d ->> 'bank')::numeric, 0) + coalesce((m ->> 'rw')::numeric, 0)));
          d := public.harena_clan_log(d, (m ->> 'n') || ' är besegrat! Kassan fick ' || (m ->> 'rw') || ' silvermynt');
        end if;
      end if;
    end loop;
    if not done then return jsonb_build_object('ok', false, 'error', 'Vidundret finns inte längre.'); end if;
  end if;
  for t in select jsonb_array_elements_text(coalesce(p_ops -> 'log', '[]'::jsonb)) loop
    d := public.harena_clan_log(d, left(t, 300));
  end loop;
  update public.clans set data = d, ver = ver + 1 where id = p_cid;
  return jsonb_build_object('ok', true, 'killed', killed);
end $$;
revoke all on function public.clan_apply(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.clan_apply(text, uuid, jsonb) to service_role;

create or replace function public.clan_update(cid text, expected_ver int, newdata jsonb) returns jsonb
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

  -- Förrådet ändras bara av clan_store_put och clan_store_take (migrering 010),
  -- så att föremål inte kan skapas eller kopieras från webbläsaren.
  d := public.harena_keep(d, c.data, 'store');
  -- Skatten som redan är betald i dag ändras bara av clan_tax.
  d := public.harena_keep(d, c.data, 'taxPaid');
  -- Klanbyggnaderna och gruvan ändras bara av clan_work och clan_mine (migrering 011).
  d := public.harena_keep(d, c.data, 'build');
  d := public.harena_keep(d, c.data, 'mineDay');
  -- Kassan, vidunder, klanstrider och bidrag ändras bara av servern och klanfunktionerna (migrering 013).
  d := public.harena_keep(d, c.data, 'bank');
  d := public.harena_keep(d, c.data, 'mon');
  d := public.harena_keep(d, c.data, 'battles');
  d := public.harena_keep(d, c.data, 'contrib');

  update public.clans set data = d, ver = c.ver + 1 where id = cid returning * into c;
  return to_jsonb(c);
end $$;

insert into public.schema_version (version, name) values (13, 'klanstrider och vidunder på servern')
on conflict do nothing;
commit;
