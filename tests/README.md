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

## Stridsmotorn och spelreglerna (fas 2)

```
node --test tests/engine/
python3 tests/browser/fas2_regler_test.py
```

`tests/engine/motor.test.mjs` testar att samma seed ger samma strid, att motorn fungerar utan seed, att striderna blir exakt som före fas 2 (jämfört med `tests/engine/fixtures/`), att händelserna går ihop med KP i slutet, grova balansgränser, att `rules.js` räknar som den gamla koden och att `fix()` klarar gamla sparfiler.

`fas2_regler_test.py` kör spelets belöningslogik i webbläsaren med koden före och efter fas 2, med samma slump och klocka, och jämför gladiatorn och rapporten efter varje strid.

Om `data.js`, `engine.js` eller `rules.js` ändras måste `core.mjs` byggas om: `node tools/bygg-karna.mjs`. Testerna säger till om den är inaktuell.

## Strider på servern (fas 3)

```
python3 tests/browser/fas3_test.py
PG_MODULE=<mapp med npm-paketet pg> DENO=<sökväg till deno> node tests/server/fight_test.mjs
```

`fas3_test.py` kör spelet mot attrappen, där Edge Function "fight" körs med samma kod (`server/strid.js`). Den testar avstängt och påslaget läge, att webbläsaren visar exakt det servern sparat, att ett förlorat svar skickas igen utan att striden räknas två gånger, felmeddelanden och flera flikar.

`fight_test.mjs` kör den genererade filen `supabase/functions/fight/index.ts` i Deno mot en riktig PostgreSQL med migrering 000 och 001 (via `tests/server/mock-supabase-http.mjs`). Den testar inloggning, att spelare inte kan anropa `apply_fight`, idempotens med `request_id` (även 20 samtidiga anrop), versionskonflikter, spärrar (KP, tid, sjukstuga, död, examen), taktik och att samma seed lokalt ger exakt samma strid som servern.

## Turneringar

```
python3 tests/browser/turnering_test.py
PG_MODULE=<mapp med pg> DENO=<deno> node tests/server/tour_test.mjs
```

Testar att bara admin kan skapa och ställa in, anmälan med avgift (grad, ras, platser, silver, sista anmälan), avanmälan, att turneringen spelas på servern när starttiden har passerat (även med 8 samtidiga starter), prispotten, priset, meriten Legend, bottar, lag, dödsmatch, inställning med återbetalning och att samma seed ger samma turnering.

## Handlingar i staden (fas 4)

```
python3 tests/browser/fas4_test.py
PG_MODULE=<mapp med pg> DENO=<deno> node tests/server/act_test.mjs
```

Köp, material, försäljning, bank, kneg, värdshus, läkare och sjukstuga, i webbläsaren och på servern. Servertestet kontrollerar också köpmännens regler, dubbla anrop, att loggen (`ledger`) stämmer med silvret och att spelare varken kan läsa eller skriva loggen.

## Balans

```
node tests/balance/run.js tests/balance/vapen_och_stilar.js
node tests/balance/run.js tests/balance/egenskaper.js
node tests/balance/run.js tests/balance/mot_datorn.js
node tests/balance/run.js tests/balance/skola_och_bestar.js
```

Simulerar tusentals strider med motorn i Node och skriver vinstprocent. Används för att se att balansen inte ändras av misstag.
