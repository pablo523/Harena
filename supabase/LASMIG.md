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

## Senare migreringar

Läggs som `migrations/001_...sql`, `002_...sql` och så vidare, var och en med en `_down.sql`. Tabellen `schema_version` visar vilka som har körts.
