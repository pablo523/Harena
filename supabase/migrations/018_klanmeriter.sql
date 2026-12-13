-- =====================================================================
-- HARENA – migrering 018: klanmeriter
-- Varje vunnen klanstrid räknas på profilen (profiles.merits.cwin) för alla i
-- laget, och finns kvar när gladiatorn dör. Meriterna på profilen:
--   Klankrigare 10 vinster, Klanhjälte 50, Klanlegend 200.
-- Kör efter 017. Kan köras flera gånger. Lägg sedan in funktionen "fight" på nytt.
-- =====================================================================
begin;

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

insert into public.schema_version (version, name) values (18, 'klanmeriter') on conflict do nothing;
commit;
