-- =====================================================================
-- HARENA – migrering 009: stadsbyggnader och träning på servern
-- apply_action sparar en handling (som apply_fight, men utan strid) och kan
-- samtidigt lägga ett bidrag till en stadsbyggnad. Andelen räknas av servern
-- utifrån byggnadens krav.
-- contribute stängs för spelare: tidigare kunde klienten själv ange hur stort
-- bidraget var, utan att betala.
-- Kör i Supabase: SQL Editor → New query → klistra in → Run. Kan köras flera gånger.
-- Lägg sedan in funktionen fight på nytt.
-- =====================================================================
begin;

create or replace function public.apply_action(
  p_uid uuid, p_request_id uuid, p_kind text,
  p_expected_ver int, p_data jsonb, p_response jsonb, p_build text, p_share numeric
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  g public.gladiators;
  prev public.actions;
  inserted int;
  w jsonb; b jsonb; pr numeric;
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

  -- Bidrag till en stadsbyggnad, räknat av servern (högst 25 % per bidrag).
  if p_build is not null then
    if p_build !~ '^[a-z]{2,12}$' or p_share is null or p_share <= 0 then raise exception 'ogiltigt bidrag'; end if;
    select data into w from public.world where id = 1 for update;
    b := coalesce(w -> 'build' -> p_build, '{"lv":1,"p":0}'::jsonb);
    pr := coalesce((b ->> 'p')::numeric, 0) + least(p_share, 0.25);
    if pr >= 1 then b := jsonb_build_object('lv', coalesce((b ->> 'lv')::int, 1) + 1, 'p', 0);
    else b := jsonb_set(b, '{p}', to_jsonb(pr)); end if;
    w := jsonb_set(coalesce(w, '{}'::jsonb), '{build}', coalesce(w -> 'build', '{}'::jsonb) || jsonb_build_object(p_build, b));
    update public.world set data = w, updated_at = now() where id = 1;
  end if;

  update public.actions set response = p_response where request_id = p_request_id;

  return jsonb_build_object('ok', true, 'ver', g.ver + 1, 'response', p_response, 'world', w);
end $$;

revoke all on function public.apply_action(uuid, uuid, text, int, jsonb, jsonb, text, numeric) from public, anon, authenticated;
grant execute on function public.apply_action(uuid, uuid, text, int, jsonb, jsonb, text, numeric) to service_role;

revoke execute on function public.contribute(text, numeric) from authenticated;

insert into public.schema_version (version, name) values (9, 'stadsbyggnader och träning på servern')
on conflict do nothing;
commit;
