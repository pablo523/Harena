#!/bin/sh
# Tio samtidiga sparningar med samma version: exakt en ska lyckas.
P="psql -h /tmp -p 5433 -U postgres -d harena_test -tA"
V=$($P -c "select ver from gladiators where user_id='00000000-0000-0000-0000-00000000000c'")
cat > /tmp/harena_par.sql <<SQL
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}',false);
set role authenticated;
select (public.save_gladiator($V, '{"name":"Cesar","race":"ork","gold":1}')->>'ok');
SQL
R=$( (for i in 1 2 3 4 5 6 7 8 9 10; do $P -f /tmp/harena_par.sql 2>/dev/null | tail -1 & done; wait) | grep -c true)
if [ "$R" = "1" ]; then echo "OK   tio samtidiga sparningar: exakt en lyckades"; else echo "FEL  $R sparningar lyckades"; exit 1; fi
