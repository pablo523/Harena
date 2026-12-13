-- =====================================================================
-- HARENA – migrering 014: lås silver, föremål och material (fas 4.4)
-- Från och med nu ändras de här fälten i gladiatorn bara av servern
-- (Edge Function "fight" och databasfunktionerna). Ändrar webbläsaren dem
-- vid en vanlig sparning återställs de, och skrivloggen visar det.
--   gold, bank, inv, eq, mats      – silver, föremål, utrustning, material
--   job, proj                      – verkstadens yrke och projekt
--   adv, evDone, tgClaimed, chal, ctrainT – äventyr, bataljer, lagspel,
--                                    utmaningar och klanträning
-- En ny gladiator (när den gamla är död, eller den första) får startvärden:
-- 120 silvermynt och tom arsenal.
-- Gamla vägar stängs: tg_finish och send_defense (servern gör det nu).
-- Admin får admin_set för fuskpanelen.
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- Backa: kör 014_las_down.sql.
-- =====================================================================
begin;

-- Startvärden för skyddade fält i en ny gladiator.
create or replace function public.harena_start(p jsonb) returns jsonb
language plpgsql stable set search_path = public as $$
declare k text; d jsonb := '{"gold":120,"bank":0,"inv":[],"eq":{},"mats":{},"job":null,"proj":null,"adv":null,"evDone":[],"tgClaimed":[],"chal":{},"ctrainT":0}'::jsonb;
begin
  for k in select key from public.protected_fields loop
    if d ? k then p := jsonb_set(p, array[k], d -> k); end if;
  end loop;
  return p;
end $$;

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
    merged := public.harena_start(payload);
    for k in select key from public.protected_fields loop
      if (payload -> k) is distinct from (merged -> k) then ign := ign || k; end if;
    end loop;
    payload := merged;
    insert into public.gladiators (user_id, name, race, lvl, wins, losses, pop, dead, data, ver, updated_at)
    values (uid, nm, rc,
            greatest(1, coalesce((payload ->> 'lvl')::int, 1)),
            coalesce((payload -> 'stats' ->> 'wins')::int, 0),
            coalesce((payload -> 'stats' ->> 'loss')::int, 0),
            coalesce((payload ->> 'pop')::int, 0),
            public.harena_dead(payload),
            payload, 1, now());
    return jsonb_build_object('ok', true, 'ver', 1, 'ignored', to_jsonb(ign),
                              'data', case when cardinality(ign) > 0 then payload else null end);
  end if;

  if g.ver <> expected_ver then
    return jsonb_build_object('ok', false, 'conflict', true, 'ver', g.ver, 'data', g.data);
  end if;

  -- En ny gladiator (den gamla är död): skyddade fält får startvärden (migrering 014).
  if public.harena_dead(g.data) and not public.harena_dead(payload) then
    merged := public.harena_start(payload);
    for k in select key from public.protected_fields loop
      if (payload -> k) is distinct from (merged -> k) then ign := ign || k; end if;
    end loop;
  else
  merged := payload;
  for k in select key from public.protected_fields loop
    if (payload -> k) is distinct from (g.data -> k) then
      ign := ign || k;
      merged := public.harena_keep(merged, g.data, k);
    end if;
  end loop;
  end if;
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

-- Fuskpanelen: bara admin, och bara den egna gladiatorn.
create or replace function public.admin_set(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g public.gladiators; uid uuid := auth.uid();
begin
  if uid is null or not public.is_admin() then raise exception 'Bara admin.'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Ogiltig data'; end if;
  perform set_config('harena.actor', 'admin_set', true);
  update public.gladiators set data = p_data, lvl = greatest(1, coalesce((p_data ->> 'lvl')::int, lvl)), ver = ver + 1, updated_at = now()
  where user_id = uid returning * into g;
  return jsonb_build_object('ok', true, 'ver', g.ver, 'data', g.data);
end $$;
revoke all on function public.admin_set(jsonb) from public, anon;
grant execute on function public.admin_set(jsonb) to authenticated;

insert into public.protected_fields (key, note) values
  ('gold', 'fas 4.4'), ('bank', 'fas 4.4'), ('inv', 'fas 4.4'), ('eq', 'fas 4.4'), ('mats', 'fas 4.4'),
  ('job', 'fas 4.4'), ('proj', 'fas 4.4'), ('adv', 'fas 4.4'), ('evDone', 'fas 4.4'), ('tgClaimed', 'fas 4.4'),
  ('chal', 'fas 4.4'), ('ctrainT', 'fas 4.4')
on conflict (key) do nothing;

revoke execute on function public.tg_finish(bigint, text, jsonb) from authenticated;
revoke execute on function public.send_defense(bigint, text, text, boolean) from authenticated;

insert into public.schema_version (version, name) values (14, 'silver, föremål och material låsta')
on conflict do nothing;
commit;
