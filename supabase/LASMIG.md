# Databasen för Harena

Alla filer körs i Supabase: **SQL Editor → New query**, klistra in hela filen och tryck **Run**.

## Fas 1 (första gången)

1. `backup_fore_fas1.sql` – kopierar alla tabeller till schemat `backup_fore_fas1`. Inget annat ändras.
2. `migrations/000_init.sql` – bygger om databasen. **Tömmer gladiatorer, klaner, lagspel, auktioner, brev, forum och notiser.** Konton och profiler (med admin-flaggan) behålls.

## Om fas 1 måste backas

1. `migrations/000_init_down.sql`
2. `legacy/supabase.sql` och `legacy/supabase-klaner.sql`
3. `restore_fore_fas1.sql`
4. Återställ koden från grenen `backup-fore-fas1` på GitHub.

## Fas 3: strider på servern

1. `migrations/001_strider.sql` – tabellerna `actions` och `fights` och funktionen `apply_fight`. Rättar också att en död gladiator inte gick att spara. Ingen data töms.
2. Edge Function **fight**: Supabase → **Edge Functions → Deploy a new function → Via Editor**. Döp den till `fight`, ersätt allt i `index.ts` med innehållet i `functions/fight/index.ts` och tryck **Deploy**. Låt "Verify JWT" vara påslaget.
3. `migrations/002_server_las.sql` – ger servern läsrätt till gladiatorerna.
4. `migrations/003_bestar.sql` – `fight_context`, som läser allt servern behöver i ett anrop. Kräver att funktionen `fight` läggs in på nytt.
5. `migrations/004_turneringar.sql` – turneringar som admin skapar (tabellerna `tournaments` och `tournament_signups` och funktionerna för att skapa, anmäla, avanmäla, ställa in och spela). Kräver också att funktionen `fight` läggs in på nytt.
6. `migrations/005_meriter.sql` – meriterna sparas på profilen och finns kvar när gladiatorn dör eller raderas.
7. `migrations/006_turneringstaktik.sql` – egen taktik i turneringar. Kräver att funktionen `fight` läggs in på nytt.
8. `migrations/007_ekonomi.sql` – transaktionsloggen (`ledger`) och handlingar i staden på servern. Kräver att funktionen `fight` läggs in på nytt.
9. `migrations/008_auktioner.sql` – auktioner mellan spelare i databasen (bud, utköp, tillbakadragning, avslut efter sluttid). Ingen funktion behöver läggas in.
10. `migrations/009_byggnader.sql` – stadsbyggnader och träning på servern; stänger `contribute` för spelare. Kräver att funktionen `fight` läggs in på nytt.
11. `migrations/010_klan.sql` – klanens silver och förråd i databasen (skänk, skatt, utbetalning, förråd, grunda klan). Notiser kan inte längre ge silver. Ingen funktion behöver läggas in.
12. `migrations/011_klanbygg.sql` – klanbyggnader och gruvan i databasen. Ingen funktion behöver läggas in.
13. `migrations/012_strider2.sql` – slumpduell, utmaningar, äventyr, dagliga bataljer och lagspel på servern (servern får skicka försvararens notis och spara lagspel med `apply_team`). Kräver att funktionen `fight` läggs in på nytt. Inget gammalt stängs ännu.
14. `migrations/013_klanstrid.sql` – klanstrider, vidunder och klanträning på servern; kassan, vidunder, klanstrider och bidrag kan inte längre ändras från webbläsaren; servern räknar lärosalens bonus själv. Kräver att funktionen `fight` läggs in på nytt.
15. `migrations/014_las.sql` – låser silver, föremål, utrustning, material, verkstad, äventyr och liknande fält: de ändras bara av servern. Nya gladiatorer får startvärden. Stänger `tg_finish` och `send_defense`. Ger admin `admin_set` för fuskpanelen. Kör först när 013 och den nya funktionen fungerar live. Backa med `014_las_down.sql`.
16. `migrations/015_las2.sql` – låser gladiatorns utveckling: grad, erfarenhet, poäng, egenskaper, ras, statistik, KP, tid, form, följeslagare, mixturer och väntetider. En ny gladiator kontrolleras (grad 1, högst 150 poäng, spelbar ras). Kör efter 014. Backa med `015_las2_down.sql`.
17. `migrations/016_kejsar.sql` – Kejsarens förråd: legendens poletter (`legTok`) ändras bara av servern, och legendföremål kan inte auktioneras eller lämnas i klanens förråd. Kräver att funktionen `fight` läggs in på nytt.
18. `migrations/017_vadslagning.sql` – vadslagning på turneringar (totalisator, 5 % till huset). Vaden avräknas i databasen när turneringen avgörs eller ställs in. Kräver att funktionen `fight` läggs in på nytt (segrarens id i resultatet).
19. `migrations/018_klanmeriter.sql` – klanmeriter: vunna klanstrider räknas på profilen för alla i laget (Klankrigare 10, Klanhjälte 50, Klanlegend 200). Kräver att funktionen `fight` läggs in på nytt.
20. `migrations/019_las3.sql` – låser bedrifter och historik. Försvaret vid en utmaning sparas direkt i försvararens gladiator (`defense_notice`). Kräver att funktionen `fight` läggs in på nytt. Backa med `019_las3_down.sql`.
21. `migrations/020_admin.sql` – adminverktyg: avstängning av spelare (`admin_ban`). Kräver att funktionen `fight` läggs in på nytt.
22. Servern används först när flödet slås på i `config.js` (`serverstrid`). Saknar funktionen en strid svarar den "Okänd strid." och spelet kör då striden i webbläsaren som förut.

Backa: sätt `serverstrid:{}` i `config.js`, kör `migrations/001_strider_down.sql` och ta bort funktionen.

`functions/fight/index.ts` är genererad. Ändra i `data.js`, `engine.js`, `rules.js`, `spel.js` eller `server/` och bygg om med `node tools/bygg-server.mjs`.

## Senare migreringar

Läggs som `migrations/001_...sql`, `002_...sql` och så vidare, var och en med en `_down.sql`. Tabellen `schema_version` visar vilka som har körts.
