/* =====================================================================
   HARENA – DINA EGNA BILDER
   =====================================================================
   Så här byter du en bild:
   1. Ladda upp bilden till mappen "bilder" i ditt GitHub-repo
      (Add file → Upload files).
   2. Skriv filnamnet mellan citattecknen här nedan, t.ex.
         banner: 'bilder/banner.jpg',
   3. Spara (Commit changes). Efter någon minut syns bilden i spelet.

   Lämnar du '' (tomt) används spelets egna ritade bild.
   Stora och små bokstäver i filnamnet måste stämma exakt.
   ===================================================================== */

window.HARENA_BILDER = {

  // ---- Hela sidan ---------------------------------------------------
  bakgrund:  '',   // Bakgrunden runt hela sidan (den grå ytan). Mönster eller stor bild.
  pergament: '',   // Pergamentet i sidokolumner och sidhuvud. Gärna en bild som går att upprepa.

  // ---- Startsidan (portalen) ----------------------------------------
  banner:    '',   // Stora bilden högst upp på startsidan. Bäst: 900 × 200 px.
  hjalte:    '',   // Bilden under "Välkommen". Bäst: 560 × 260 px.
  maskot:    '',   // Korpen Krax till höger. Bäst: 200 × 220 px, genomskinlig PNG.

  // ---- Spelet --------------------------------------------------------
  logga:     '',   // Loggan "HARENA GLADIATOR" uppe till vänster. Bäst: 400 × 60 px, genomskinlig PNG.

  // Porträtt för varje ras (används i Min gladiator och när man skapar gladiator).
  // Bäst: 500 × 600 px (stående). Lägg till "_kvinna" för kvinnliga, t.ex. man_kvinna.
  portratt: {
    man: '', man_kvinna: '',
    alv: '', alv_kvinna: '',
    dva: '', dva_kvinna: '',   // dvärg
    gob: '', gob_kvinna: '',   // goblin
    ork: '', ork_kvinna: '',
    tro: '', tro_kvinna: '',   // troll
    odl: '', odl_kvinna: '',   // ödleman
    odo: '', odo_kvinna: '',   // odöd
  },

  // Bestar: skriv bestens namn exakt som i spelet. Bäst: 400 × 400 px.
  bestar: {
    // 'Ung tiger': 'bilder/ung-tiger.jpg',
    // 'Röd drake': 'bilder/rod-drake.jpg',
  },

  // Köpmän. Bäst: 400 × 400 px.
  kopman: {
    torv: '',  // Torvald Städhammare
    eler: '',  // Elerin Lövsång
    grus: '',  // Grusk Benbrytare
    ssar: '',  // Ssarik Glödtunga
    mast: '',  // Mästersmeden Kvirr
    livi: '',  // Adelsdamen Livia
    mort: '',  // Gravgrävaren Morte
    djur: '',  // Djurtämjaren Brokk
    ylva: '',  // Ylva Vägfarare
  },
};
