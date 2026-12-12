/* =====================================================================
   HARENA – DINA EGNA BILDER
   =====================================================================
   Skriv false (utan citattecken) för att stänga av en bild helt.

   ENKLAST: Ladda upp dina bilder till mappen "bilder" i GitHub-repot
   (Add file → Upload files) med EXAKT de filnamn som står nedan.
   Spelet hittar dem automatiskt. Finns ingen bild används spelets
   egen ritade bild, så inget går sönder.

   Alla filnamn: små bokstäver, inga å/ä/ö, inga mellanslag, .png

   SIDAN
     bakgrund.png       ytan runt hela sidan (stor bild)
     pergament.png      pergamentet i sidokolumner/sidhuvud (mönster)
     banner.png         stora bilden överst på startsidan (9:2)
     hjalte.png         bilden under "Välkommen" (2:1)
     maskot.png         korpen Krax (genomskinlig)
     logga.png          loggan i spelet (genomskinlig, bred)
     slumpduell.png     bilden på slumpduell-sidan (kvadratisk)
     spela.png          knappen Spela Gladiator på startsidan (bred, 2:1)
     marknad.png        överst på marknaden med köpmännen (bred, 3:1)
     lagspel.png        lagspelssidan (3:2)
     utmaningar.png     utmaningssidan (3:2)
     turneringar.png    turneringssidan (3:2)
     bataljer.png       sidan för dagliga bataljer (3:2)

   PORTRÄTT (stående 5:6)
     man.png  alv.png  dva.png  gob.png  ork.png  tro.png  odl.png  odo.png
     Kvinnor: man_kvinna.png, alv_kvinna.png, dva_kvinna.png osv.
     (man=människa, dva=dvärg, gob=goblin, tro=troll, odl=ödleman, odo=odöd)

   KÖPMÄN (kvadratiska)
     kopman-torv.png  Torvald Städhammare     kopman-eler.png  Elerin Lövsång
     kopman-grus.png  Grusk Benbrytare        kopman-ssar.png  Ssarik Glödtunga
     kopman-mast.png  Mästersmeden Kvirr      kopman-livi.png  Adelsdamen Livia
     kopman-mort.png  Gravgrävaren Morte
     kopman-ylva.png  Ylva Vägfarare

   BESTAR OCH SKOLANS MOTSTÅNDARE (kvadratiska)
     halvsvulten-ratta.png        Halvsvulten råtta
     ilsken-gas.png               Ilsken gås
     vilsen-bonde.png             Vilsen bonde
     hungrig-varg.png             Hungrig varg
     ung-tiger.png                Ung tiger
     bradmogen-goblin.png         Brådmogen goblin
     desertor.png                 Desertör
     vildhund.png                 Vildhund
     goblin.png                   Goblin
     gammal-arenaveteran.png      Gammal arenaveteran
     enhorningsfol.png            Enhörningsföl
     vildsvin.png                 Vildsvin
     skogstroll.png               Skogstroll
     sandvirvel.png               Sandvirvel
     drakorm.png                  Drakorm
     grottbjorn.png               Grottbjörn
     tiger.png                    Tiger
     erfaren-goblin.png           Erfaren goblin
     harpya.png                   Harpya
     rasande-svartalv.png         Rasande svartalv
     drakyngling.png              Drakyngling
     ond-ande.png                 Ond ande
     skogsra.png                  Skogsrå
     drakprast.png                Drakpräst
     stridselefant.png            Stridselefant
     sabeltandad-tiger.png        Sabeltandad tiger
     liten-trehorning.png         Liten trehörning
     goblinsk-jagare.png          Goblinsk jägare
     smadjavul.png                Smådjävul
     lindorm.png                  Lindorm
     cyklop.png                   Cyklop
     rod-drake.png                Röd drake
     totemtroll.png               Totemtroll
     silverbjorn.png              Silverbjörn
     kattare.png                  Kättare
     bla-drake.png                Blå drake
     trehovdad-hydra.png          Trehövdad hydra
     monstruos-noshorning.png     Monstruös noshörning
     jatteskalbagge.png           Jätteskalbagge
     havsjatte.png                Havsjätte
     gul-drake.png                Gul drake
     helvetesspindel.png          Helvetesspindel
     ent.png                      Ent
     drakfanatiker.png            Drakfanatiker
     gron-drake.png               Grön drake
     svart-drake.png              Svart drake
     banshee.png                  Banshee
     nattvandrare.png             Nattvandrare
     draug.png                    Draug
     dodsmal.png                  Dödsmal

   Vill du använda ett annat filnamn kan du skriva det nedan,
   t.ex. banner: 'bilder/min-banner.jpg'
   ===================================================================== */

window.HARENA_BILDER = {
  auto: true,      // sätt till false om spelet INTE ska leta efter bilder automatiskt

  slumpduell: 'bilder/slumpduell.jpg', spela: 'bilder/spela.jpg', bakgrund: 'bilder/bakgrund.jpg', pergament: false, banner: 'bilder/banner.jpg', hjalte: 'bilder/hjalte.jpg', maskot: 'bilder/maskot-liten.png', logga: 'bilder/logga-emblem.png',
  portratt: { man:'bilder/sm/man.jpg', man_kvinna:'bilder/sm/man_kvinna.jpg' },
  // Fler bilder per ras: ork2.png, ork3.png ... (kvinna: ork_kvinna2.png). Skriv här hur många bilder rasen har.
  varianter: { ork:2, tro:3 },
  bestar: {},      // t.ex. { 'Ung tiger': 'bilder/tiger.jpg' }
  kopman:{ torv:'bilder/sm/kopman-torv.jpg', eler:'bilder/sm/kopman-eler.jpg' },      // t.ex. { torv: 'bilder/torvald.jpg' }
  sidor: { 'bilder/marknad.png': 'bilder/marknad.jpg', 'bilder/lagspel.png': 'bilder/sm/lagspel.jpg', 'bilder/bataljer.png': 'bilder/sm/bataljer.jpg', 'bilder/turneringar.png': 'bilder/sm/turneringar.jpg', 'bilder/utmaningar.png': 'bilder/sm/utmaningar.jpg' },   // lättare versioner av sidbilder
};
