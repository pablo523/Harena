# Harena – balansgenomgång

Simulerad med spelets egen stridsmotor (`core.mjs`), 150 strider per grad mellan två datorstyrda gladiatorer på samma grad. Siffrorna gäller **en gladiator som bara slåss PvP mot jämnstarka** och spelar så fort KP och tid tillåter. Gladiatorskolan, bestar, äventyr, publikens gåvor, inlärning, knegande och försäljning är inte med. Det är en grov bild av tempot, inte en exakt prognos.

Jämförelsen med Lanista kan jag inte verifiera: Lanistas egna siffror (erfarenhet per grad, belöningar, laddning) finns inte offentligt, och jag har inte kunnat mäta dem. Siffrorna nedan är bara Harenas.

## Tempo

Regler som styr: en laddning var 3:e minut ger +13 tid och +34 % KP. En strid kostar minst 5 tid. Efter en strid har gladiatorn i snitt tappat omkring 70 % av sina KP, så det är **KP som begränsar**, inte tiden: ungefär en strid var 6:e minut.

| Grad | Rundor per strid | KP som går åt | Minuter per strid | Strider till nästa grad | Timmar för graden | Timmar totalt | Silver per strid |
|---|---|---|---|---|---|---|---|
| 1 | 3.7 | 64% | 5.7 | 3 | 0.3 | 0 | 5 |
| 2 | 3.8 | 64% | 5.6 | 9 | 0.8 | 1 | 6 |
| 3 | 4.0 | 70% | 6.1 | 12 | 1.3 | 2 | 7 |
| 4 | 4.3 | 63% | 5.6 | 14 | 1.3 | 4 | 9 |
| 5 | 4.7 | 65% | 5.7 | 16 | 1.6 | 5 | 10 |
| 6 | 4.9 | 71% | 6.3 | 19 | 2.0 | 7 | 11 |
| 7 | 5.6 | 71% | 6.3 | 22 | 2.3 | 10 | 12 |
| 8 | 5.5 | 69% | 6.1 | 23 | 2.4 | 12 | 13 |
| 9 | 5.2 | 70% | 6.2 | 26 | 2.6 | 15 | 14 |
| 10 | 5.0 | 73% | 6.4 | 29 | 3.1 | 18 | 14 |
| 11 | 5.2 | 74% | 6.5 | 30 | 3.3 | 21 | 15 |
| 12 | 5.1 | 69% | 6.1 | 28 | 2.8 | 24 | 19 |
| 13 | 5.4 | 74% | 6.5 | 32 | 3.5 | 27 | 18 |
| 14 | 5.9 | 71% | 6.2 | 32 | 3.3 | 31 | 21 |
| 15 | 5.6 | 71% | 6.3 | 33 | 3.5 | 34 | 22 |
| 16 | 5.5 | 73% | 6.4 | 37 | 4.0 | 38 | 21 |
| 17 | 5.5 | 71% | 6.3 | 35 | 3.6 | 42 | 25 |
| 18 | 5.8 | 73% | 6.5 | 37 | 4.0 | 46 | 26 |
| 19 | 5.3 | 68% | 6.0 | 35 | 3.5 | 49 | 30 |
| 20 | 5.6 | 67% | 6.0 | 38 | 3.8 | 53 | 29 |
| 21 | 5.4 | 72% | 6.4 | 42 | 4.5 | 58 | 28 |
| 22 | 5.4 | 73% | 6.4 | 45 | 4.8 | 62 | 29 |
| 23 | 5.6 | 72% | 6.3 | 46 | 4.8 | 67 | 30 |
| 24 | 5.9 | 70% | 6.2 | 45 | 4.6 | 72 | 33 |
| 25 | 5.7 | 72% | 6.4 | 47 | 5.0 | 77 | 33 |
| 26 | 5.5 | 73% | 6.5 | 79 | 8.6 | 85 | 29 |
| 27 | 5.6 | 72% | 6.4 | 65 | 6.9 | 92 | 39 |
| 28 | 5.3 | 71% | 6.3 | 75 | 7.9 | 100 | 36 |
| 29 | 5.7 | 71% | 6.3 | 81 | 8.5 | 109 | 36 |
| 30 | 6.3 | 71% | 6.2 | 72 | 7.4 | 116 | 44 |

Sammanfattning:
- **Grad 10** efter ungefär 18 timmars aktivt spelande, **grad 20** efter ungefär 53 timmar och **grad 30** efter ungefär 116 timmar.
- Stegen efter grad 25 blir tydligt längre (erfarenhetskravet hoppar från 6 389 till 9 386).
- Den som spelar en timme om dagen når legendturneringarna (grad 20) efter knappt två månader.

## Ekonomi

- Silver per strid växer från omkring 4 sm (grad 1) till omkring 45 sm (grad 30).
- Bästa enhandssvärdet man kan bära kostar 110 sm på grad 5, 420 sm på grad 10, 700 sm på grad 15 och 1 100 sm på grad 20. Det motsvarar ungefär 12, 26, 39 och 35 strider.
- Rustning, föremål och mixturer kommer ovanpå. Utan knegande och försäljning blir ekonomin tight från grad 10.

## Legendföremål

- Solklingan (legendsvärd, grad 20): 16–30 i skada. Bästa vanliga svärd på grad 20 (Alvsilverklinga): 10–19. Det är ungefär **60 % mer skada**, i nivå med vanliga vapen på grad 40.
- Legenden får dessutom 60 egenskapspoäng per vunnen legendturnering, vilket motsvarar tre grader.

## Frågor att ta ställning till

1. Är drygt 50 timmar till grad 20 rätt tempo, eller vill du ha snabbare (t.ex. +25 % erfarenhet) eller långsammare?
2. Ska KP-laddningen vara snabbare, så att tiden blir det som begränsar? Just nu är tiden nästan aldrig ett hinder.
3. Är silvret för snålt från grad 10? Ett alternativ är +20 % silver per strid.
4. Är legendföremålen för starka? Ett mildare alternativ är skada i nivå med grad 33 i stället för grad 40.

Inget av detta är ändrat. Säg vad du vill, så ändrar jag och kör simuleringen igen.

## Ändrat 14 december 2026

- **Erfarenhet och silver beror inte längre på grad.** En vunnen duell, utmaning, batalj, ett äventyr eller en turneringsmatch ger slumpvis 80–140 EP och 20–40 sm (lagspel och äventyr har kvar sina påslag). En förlust ger 12 EP.
- **Bestar** ger sin fasta belöning, t.ex. ung tiger 30 EP och 3 sm.
- **Gladiatorskolan** ger 141 EP per vinst och inget för en förlust: 12 vunna matcher räcker till examen (grad 4).
- **Publikens gåva** (högst 20 sm), **knegande** (0,7 sm per runda) och **lagspelets belöning** (140 EP och 30 sm vid vinst) är desamma på alla grader.
- **EP-kravet** för varje grad är omräknat så att en grad kostar lika många vinster som förut, och alltså ungefär lika lång tid.
- **Vapnen** är oförändrade: de kräver grad, styrka och färdighet. Lägre färdighet än kravet gör att man missar oftare.

Följder att ta ställning till:
- Silvret per strid är nu i snitt omkring 15 sm (med hälften vunna) på alla grader. Ett vapen på grad 20 (1 100 sm) kostar omkring 70 strider i stället för 35. Priserna på vapen och rustning bör troligen sänkas på de höga nivåerna, eller silvret höjas.
- Bestarnas fasta EP (30–80) är lågt mot en duell (i snitt 110). Bestar blir mest intressanta för silver och byte, om inte deras EP höjs.
- **KP = hälsan** efter rasens bonus (tidigare 8 + 0,37 × hälsa + 1,1 × grad). Taket 5,5 × styrka finns kvar. Striderna blir ungefär dubbelt så långa (omkring 9 rundor på grad 10 i stället för 5).
