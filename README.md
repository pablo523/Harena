# Harena – lägg spelet online

Det här är hela spelet Harena som en riktig hemsida. Den består av två delar:

- **GitHub Pages** visar själva sidan (gratis).
- **Supabase** sköter inloggning och databas (gratis).

Det tar ungefär 20 minuter första gången. Du behöver ingen programmering, bara följa stegen.

---

## Steg 1: Skapa databasen i Supabase

1. Gå till **supabase.com** och klicka **Start your project**. Logga in med ditt GitHub-konto.
2. Klicka **New project**.
   - **Name:** `harena`
   - **Database password:** hitta på ett starkt lösenord och spara det någonstans.
   - **Region:** välj **Stockholm** (eller den närmaste i Europa).
   - Klicka **Create new project** och vänta någon minut.
3. Välj **SQL Editor** i vänstermenyn och klicka **New query**.
4. Öppna filen `supabase.sql` från zip-filen, kopiera **allt** innehåll och klistra in det.
5. Klicka **Run**. Det ska stå *Success. No rows returned*.

## Steg 2: Ställ in inloggningen

1. Välj **Authentication** och sedan **Sign In / Providers** (ibland under **Providers → Email**).
2. Medan ni testar är det enklast att stänga av **Confirm email**. Då kan man spela direkt efter registreringen. Slå på det igen när spelet ska ut på riktigt.

## Steg 3: Hämta dina två nycklar

1. Klicka på kugghjulet **Project Settings** och sedan **API** (eller **Data API**).
2. Kopiera **Project URL**, till exempel `https://abcdefgh.supabase.co`.
3. Kopiera nyckeln **anon public**. Den är lång och börjar med `eyJ...`.
   - Använd **aldrig** nyckeln som heter `service_role`. Den ska vara hemlig.
4. Öppna filen `config.js` i en texteditor (Anteckningar på Windows, TextEdit på Mac) och klistra in värdena mellan fnuttarna:

```js
window.HARENA_CONFIG={
  url:'https://abcdefgh.supabase.co',
  key:'eyJhbGciOi...'
};
```

Spara filen. Anon-nyckeln är gjord för att synas publikt. Databasens säkerhetsregler i `supabase.sql` bestämmer vad varje spelare får läsa och ändra.

## Steg 4: Lägg upp sidan på GitHub

1. Gå till **github.com**, klicka **+** uppe till höger och sedan **New repository**.
   - **Repository name:** `harena`
   - Välj **Public**.
   - Klicka **Create repository**.
2. Klicka på länken **uploading an existing file**.
3. Dra in **alla filer** från zip-filen: `index.html`, `config.js`, `net.js`, `data.js`, `engine.js`, `art.js`, `portrait.js`, `game.js`, `supabase.sql` och `README.md`.
4. Klicka **Commit changes**.
5. Gå till **Settings → Pages**.
   - Under **Branch**: välj **main** och **/ (root)** och klicka **Save**.
6. Vänta en minut och ladda om sidan. Överst står länken, till exempel `https://dittnamn.github.io/harena/`.

## Steg 5: Berätta för Supabase var sidan ligger

1. I Supabase: **Authentication → URL Configuration**.
2. Klistra in din GitHub-länk under **Site URL**, till exempel `https://dittnamn.github.io/harena/`.
3. Lägg till samma länk under **Redirect URLs** och klicka **Save**.

## Klart!

Öppna din länk, klicka **Bli medlem** och skapa en gladiator. Skicka länken till dina vänner så kan ni möta varandra.

---

## Det här fungerar online

- Riktiga konton med e-post och lösenord.
- Din gladiator sparas på servern, så du kan spela från mobil och dator.
- **Utmaningar** och **Sök gladiator**: utmana andra spelares gladiatorer. De får stridsrapporten som meddelande.
- **Ärans sal**: topplista över alla spelare, med vem som är online.
- **Auktioner**: lägg ut saker från Min arsenal och köp av andra spelare. Köpet sker säkert på servern.
- **Klaner**: grunda egna klaner och se medlemmarna.
- **Stadsbyggnader**: alla spelare bygger på samma stad.
- **Forum**, **brev** mellan spelare och **omröstning** på startsidan.
- Räknaren för hur många som är online.

## Bra att veta

- **Testfas:** striderna räknas ut i spelarens webbläsare. En kunnig spelare kan fuska genom att ändra sin egen gladiator. För ett test bland vänner spelar det ingen roll. Inför en öppen lansering bör striderna flyttas till servern.
- **Datorstyrda motståndare:** dagliga bataljer och turneringar körs fortfarande mot datorstyrda motståndare. Att samla riktiga spelare vid en viss tid kräver ett schemalagt jobb på servern, vilket är nästa steg.
- **Ändringar i spelet:** när du får nya filer från Claude laddar du upp dem till GitHub på samma sätt. Ersätt de gamla filerna men behåll din egen `config.js`.

## Bli admin och skriv nyheter

Kör detta i Supabase **SQL Editor**, med ditt eget profilnamn:

```sql
update public.profiles set is_admin = true where username = 'Arbnor';

insert into public.news (title, body, author)
values ('Välkommen till Harena', 'Portarna är öppna. Skapa din gladiator och möt dina vänner på sanden!', 'Arbnor');
```

Nyheterna visas på startsidan för alla som är inloggade.

## Egen domän (valfritt)

Har du köpt till exempel `harena.se` kan du lägga in den under **Settings → Pages → Custom domain** på GitHub. Gör sedan det DNS-steg som GitHub visar, hos den som du köpte domänen av. Glöm inte att byta länken i Supabase (steg 5).
