#!/bin/sh
# Kör SQL-testerna mot en lokal PostgreSQL (port 5433, socket i /tmp).
# 1) gamla schemat + en gladiator  2) säkerhetskopia  3) migrering 000  4) tester
# 5) samtidighet  6) återställning tillbaka till gamla schemat med datan
set -e
P="psql -h /tmp -p 5433 -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists harena_test" -c "create database harena_test" >/dev/null 2>&1
D="$P -d harena_test"
$D -f tests/sql/supabase_mock.sql >/dev/null
$D -f supabase/legacy/supabase.sql >/dev/null 2>&1
$D -f supabase/legacy/supabase-klaner.sql >/dev/null 2>&1
$D -f tests/sql/legacy_seed.sql >/dev/null
$D -f supabase/backup_fore_fas1.sql >/dev/null 2>&1
$D -f supabase/migrations/000_init.sql >/dev/null 2>&1
echo "OK   migrering 000 kördes utan fel"
$D -f supabase/migrations/000_init.sql >/dev/null 2>&1
echo "OK   migrering 000 kan köras två gånger"
$D -f tests/sql/fas1_test.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  //' | grep -E '^(OK|FEL|psql|ERROR| ALLA)' || true
sh tests/sql/concurrency.sh
$D -f supabase/migrations/000_init_down.sql >/dev/null 2>&1
$D -f supabase/legacy/supabase.sql >/dev/null 2>&1
$D -f supabase/legacy/supabase-klaner.sql >/dev/null 2>&1
$D -f supabase/restore_fore_fas1.sql >/dev/null 2>&1
N=$($D -tA -c "select count(*) from gladiators where name = 'Gammal' and data->>'gold' = '5'")
if [ "$N" = "1" ]; then echo "OK   återställning ger tillbaka gamla schemat och datan"; else echo "FEL  återställning"; exit 1; fi
