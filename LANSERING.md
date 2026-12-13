# Harena – inför lansering

## 1. Säkerhetskopior

Supabases gratisplan tar inga automatiska säkerhetskopior. Proplanen tar en varje dag och sparar dem i 7 dagar (Database → Backups i Supabase).

Har du gratisplanen kan du ta en kopia själv innan du ändrar något stort:

1. Installera Supabase CLI på din dator.
2. Kör `supabase login` och `supabase link --project-ref tleibqmqmrjvgapdtzfj`.
3. Kör `supabase db dump -f harena_kopia.sql --data-only` (och utan `--data-only` för tabellerna och funktionerna).
4. Spara filerna på ett säkert ställe på din dator, inte i GitHub. De innehåller spelarnas e-postadresser.

Lägg aldrig databaslösenordet eller en säkerhetskopia i repot: det är publikt.

## 2. Rensa testdata

När du har testat klart: kör `supabase/lansering/rensa_inför_lansering.sql`. Den tar bort allt spelinnehåll men behåller kontona, nyheterna och adminrättigheterna. Testkonton raderar du under Authentication → Users.

## 3. Kontrollera

- Alla migreringar 001–020 är körda (tabellen `schema_version` ska ha 20 som högsta).
- Funktionen `fight` är inlagd med den senaste `supabase/functions/fight/index.ts`.
- Logga in som admin: menyn Admin → Spelare och loggar ska visa spelarna.
- Skriv en välkomstnyhet under Admin → Skriv nyhet.

## 4. Bjud in

Dela länken https://pablo523.github.io/Harena/. Håll ett öga på Admin → Ignorerade sparningar de första dagarna: många rader från samma spelare kan betyda fusk.
