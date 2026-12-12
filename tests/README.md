# Tester för Harena

Alla kommandon körs från repots rot.

## Databasen (SQL)

Kräver en lokal PostgreSQL 16 som lyssnar på port 5433 med socket i `/tmp` och användaren `postgres`.

```
sh tests/sql/run.sh
```

Skriptet bygger det gamla schemat, lägger in en gladiator, kör säkerhetskopian och migrering 000 (två gånger), kör testerna i `tests/sql/fas1_test.sql`, testar tio samtidiga sparningar och återställer till slut det gamla schemat med datan. `tests/sql/supabase_mock.sql` efterliknar de delar av Supabase som migreringen använder (rollerna `anon`, `authenticated`, `service_role`, `auth.uid()`, `auth.role()`).

## Webbläsaren (fas 1)

Kräver Playwright för Python.

```
python3 tests/browser/fas1_test.py
```

Testerna kör spelet mot en attrapp av Supabase (`tests/browser/mock-supabase.js`) som sparar sina tabeller i webbläsarens lagring, så att två flikar delar samma data. De täcker sparning med version, sanering av rapporter, skyddade fält, versionskonflikter, två flikar, utmaning av riktig spelare, klaner och lagspel.

## Balans

```
node tests/balance/run.js tests/balance/vapen_och_stilar.js
node tests/balance/run.js tests/balance/egenskaper.js
node tests/balance/run.js tests/balance/mot_datorn.js
node tests/balance/run.js tests/balance/skola_och_bestar.js
```

Simulerar tusentals strider med motorn i Node och skriver vinstprocent. Används för att se att balansen inte ändras av misstag.
