# Spilldesign

Reglene slik de er implementert nå, tallene bak dem, og hva som bør forbedres.
Tallene her er en øyeblikksbeskrivelse – kildefilene er fasiten.

## Kjernen

To leirer står i hver sin ende av en slagmark. Ingen av sidene kjøper krigere
direkte. I stedet **bygger man opp en leir av bygninger**, og med faste
mellomrom sender hver bygning ut én kriger – helt av seg selv, på begge sider
samtidig. Krigerne marsjerer mot motstanderen og slåss med det de møter. Den som
ødelegger motstanderens leir, vinner.

Spilleren bestemmer altså _hva_ som bygges og _hvor_ det står; krigerne styrer
seg selv. En bygning er en varig investering: den leverer en kriger i hver
eneste bølge resten av kampen.

Skjermen er delt i to: **slagmarken øverst** og **byggingen nederst**. Det
gjelder både når telefonen holdes stående og liggende.

## Bølger

| Regel                     | Verdi       | Kilde              |
| ------------------------- | ----------- | ------------------ |
| Tid til første bølge      | 12 sekunder | `firstWaveDelay`   |
| Tid mellom bølgene        | 24 sekunder | `waveInterval`     |
| Avstand mellom kolonnene  | 32 enheter  | `formationSpacing` |
| Banelengde mellom leirene | ca. 760     | `worldWidth` m.fl. |

Alle tallene i tabellen ligger i `src/config/balance.ts`.

Når bølgen går, forlater alle krigerne leiren på én gang – i samme oppstilling
som bygningene står i. En bølge **marsjerer samlet**, i tempoet til den tregeste
krigeren som fortsatt lever. Dermed holder oppstillingen helt fram til kampen
begynner.

## Leiren er formasjonen

Leiren er et rutenett på 3 rader × 4 kolonner (`camp` i `balance.ts`), altså 12
byggeplasser.

- **Kolonnen** avgjør hvor langt fram krigeren starter. Kolonnen nærmest
  slagmarken (lengst til høyre i byggefeltet, merket «Fremst») går først og tar
  den første støyten. Kolonnen «Bakerst» kommer 96 enheter bak.
- **Raden** avgjør bare hvor på bakken krigeren går (dybde). Det er rent
  visuelt: krigere i alle rader slåss sammen.

Tommelfingerregelen er derfor: nærkjempere foran, steinkastere bak. En
steinkaster i fremste kolonne dør før den får gjort nytte for seg.

## Bygninger

| Bygning          | Pris | Sender ut    | Kilde                    |
| ---------------- | ---: | ------------ | ------------------------ |
| Jegerhytte       |  100 | Spydjeger    | `stone-age/buildings.ts` |
| Kasteplass       |  130 | Steinkaster  | `stone-age/buildings.ts` |
| Mammutinnhegning |  420 | Mammutrytter | `stone-age/buildings.ts` |

**Oppgradering.** En bygning kan oppgraderes fra nivå 1 opp til nivå 9
(`buildingMaxLevel`). Hvert nivå over det første gir krigerne derfra +50 % liv
og skade (`levelBonus`), og tilsvarende høyere dusør når de faller. Å gå fra
nivå _n_ til _n_ + 1 koster _n_ × bygningens pris. Oppgraderte krigere tegnes
litt større og med en gyllen ring på bakken.

| Nivå | Samlet pris (× bygningens pris) | Liv og skade |
| ---: | ------------------------------: | -----------: |
|    1 |                               1 |        100 % |
|    2 |                               2 |        150 % |
|    3 |                               4 |        200 % |
|    4 |                               7 |        250 % |

De første nivåene gir omtrent like mye for pengene som en ny bygning, uten å
bruke en byggeplass. Senere nivåer blir gradvis dyrere, men er det gullet går
til når leiren er full – det finnes derfor alltid noe å bruke gull på.

**Riving** gir tilbake halvparten av alt som er brukt på bygningen
(`buildingSellRefund`), og krever to trykk.

## Økonomi

| Regel                           | Verdi                    | Kilde                   |
| ------------------------------- | ------------------------ | ----------------------- |
| Startgull                       | 250                      | `config/balance.ts`     |
| Passiv inntekt                  | 5 gull/sekund            | `config/balance.ts`     |
| Dusør for å felle en fiende     | ca. 5–7 % av bygningen   | `bounty.gold` per enhet |
| Erfaring for å felle en fiende  | 4 × dusøren              | `bounty.xp` per enhet   |
| Erfaring når du mister en enhet | 25 % av fiendens gevinst | `xpShareOnLoss`         |

Krigerne er gratis – det er bygningene som koster. Dusørene er derfor små: en
kriger kommer tilbake i neste bølge uansett, så et felt mål er en bonus og ikke
selve økonomien. Den som vinner slagene, får likevel et forsprang som vokser.

**Erfaring** er en terskel, ikke en valuta: den brukes ikke opp. Når en side har
nok (`evolveXp`, 4000 i steinalderen), kan den gå til neste epoke. Foreløpig
finnes bare én epoke, så knappen viser «Siste epoke».

## Krigere

| Enhet        | Liv | Fart | Skade | Slag hvert | Rekkevidde | Rolle                                 |
| ------------ | --: | ---: | ----: | ---------: | ---------: | ------------------------------------- |
| Spydjeger    |  80 |   44 |    15 |      0,9 s |   12 (nær) | Billig og mange                       |
| Steinkaster  |  45 |   40 |    18 |      1,3 s | 125 (kast) | Skader på avstand, tåler lite         |
| Mammutrytter | 520 |   30 |    26 |      1,8 s |   16 (nær) | Feiende slag: treffer alle i nærheten |

De tre enhetene er ment å slå hverandre i ring:

- **Spydjegere** er mange og billige, og løper ned steinkastere.
- **Mammutrytteren** feier (`cleave`) ned alt som står tett rundt målet, og er
  svaret på en flokk spydjegere. Men den er treg, og sinker hele bølgen sin.
- **Steinkastere bak en frontlinje** feller en mammut før den rekker fram.

### Slik oppfører krigere seg

1. Finn nærmeste fiende (enhet eller leir).
2. Er den innen rekkevidde: stå stille og angrip så ofte nedkjølingen tillater.
3. Ellers: gå framover i bølgens tempo, men aldri nærmere målet enn rekkevidden.

Krigere på samme lag stenger ikke for hverandre. En hel hær kan derfor slåss
samtidig: nærkjemperne samler seg ved fiendens front, og steinkasterne stopper
bak dem. Det gjør slagene avgjørende – den sterkeste hæren vinner med mange
overlevende, som går videre og slår seg sammen med neste bølge.

Et angrep er en kort animasjon: skaden kommer `windup` sekunder ut i slaget, og
krigeren står fast til slaget er ferdig. Prosjektiler følger målet sitt og
treffer alltid så lenge målet lever; dør målet underveis, lander prosjektilet
der målet sist var.

## Forsvar

Leiren har et vakttårn med plass til tårnvåpen. Én plass er åpen fra start; de
neste koster 250 og 600 gull. Tårnvåpen kan selges for halv pris (trykk to
ganger på plassen).

| Tårnvåpen  | Pris | Skade | Skudd hvert | Rekkevidde | Særtrekk               |
| ---------- | ---: | ----: | ----------: | ---------: | ---------------------- |
| Spydkaster |  120 |    10 |       1,3 s |        220 | Rask, ett mål          |
| Steinvippe |  320 |    22 |       2,8 s |        260 | Flateskade (radius 30) |

Tårnene skyter alltid på fienden nærmest leiren. De virker bare hjemme og blir
ikke sterkere utover i kampen, så de er en forsikring mot tidlige angrep – ikke
en vei til seier.

Leiren har 1500 liv i steinalderen og reparerer seg ikke.

## Spesialevne

**Urokseflokk** (steinalderen): en flokk stormer fra egen leir til fiendens og
gjør 40 skade én gang på hver fiendtlig kriger den løper over. Leirer skades
ikke. 60 sekunders nedkjøling; klar fra start.

Fordi den treffer _alle_ fiender på banen, er skaden moderat: den tar knekken på
sårede og myker opp en bølge, men visker den ikke ut.

## Kamera og oversikt

Mens man bygger, følger kameraet kampen av seg selv (midt mellom frontene).
Drar man i slagmarken eller trykker på oversiktsstripa, tar man over selv;
sikteknappen øverst slår følgingen på igjen. Oversiktsstripa under slagmarken
viser begge leirer, alle krigere og hvilket utsnitt man ser.

## Datamotstanderen

Motstanderen følger samme regler og bruker samme kommandoer som spilleren.
Vanskelighetsgraden justerer bare disse tallene (`ai/profiles.ts`):

| Grad      | Inntekt | Tenker hvert | Tålmodighet | Ordner formasjonen | Bruker evnen ved |
| --------- | ------: | -----------: | ----------: | ------------------ | ---------------: |
| Lett      |    65 % |      2–3,5 s |        45 s | nei (tilfeldig)    |        7 fiender |
| Middels   |   100 % |        1–2 s |        25 s | ja                 |        5 fiender |
| Vanskelig |   140 % |    0,5–1,2 s |        20 s | ja                 |        4 fiender |

Hver gang den «tenker»: bruk evnen hvis det lønner seg, og følg ellers en plan
med ett punkt – velg noe å kjøpe (ny bygning, oppgradering, tårnvåpen eller
tårnplass; vektet tilfeldig blant det den rekker å spare til innen
_tålmodigheten_), spar, kjøp, velg på nytt. Med «ordner formasjonen» setter den
nærkjempere i de fremste kolonnene og steinkastere i de bakerste.

## Balanse – status

Balansen er et første utkast for bølgekonseptet, justert med `npm run balance`
(KI mot KI), like dyre hærer mot hverandre på åpen mark, og noen skriptede
«menneskestrategier». Det som er verifisert (20 kamper per par):

| Par                     | Resultat | Snittlengde |
| ----------------------- | -------- | ----------: |
| Middels mot Lett        | 20–0     |     3,5 min |
| Vanskelig mot Lett      | 20–0     |     2,7 min |
| Vanskelig mot Middels   | 17–2     |     6,8 min |
| Middels mot Middels     | 10–8     |     9,7 min |
| Vanskelig mot Vanskelig | 9–10     |    10,3 min |

- Vanskelighetsgradene er tydelig rangert, og det er ingen fordel av å spille
  fra venstre eller høyre side.
- Nesten alle kamper avgjøres: 1–2 av 20 jevne kamper er uavgjort etter 30
  minutter.
- Omtrent like dyre hærer mot hverandre på åpen mark gir en «stein–saks–papir»:
  spydjegere slår steinkastere, en mammut slår begge deler hver for seg, og
  jegere med kastere bak seg står likt mot mammuten.

Kjente svakheter:

- **_Middels_ er lett å slå for en målrettet spiller.** Et skript som bare
  bygger og oppgraderer én ting så fort gullet tillater, slår _Middels_ nesten
  hver gang på 3–6 minutter. _Vanskelig_ holder stand mot jegere og blandede
  hærer, men ikke mot rene mammuthærer.
- **Datamotstanderen svarer ikke på det spilleren bygger.** Den velger tilfeldig
  og ser ikke på motstanderens leir.
- **Tidlige kamper kan gå fort.** Mot _Lett_ varer en kamp ofte under tre
  minutter.
- **Krigere kan stå oppå hverandre.** Siden egne krigere ikke stenger for
  hverandre, blir en stor hær en tett klynge. Tegningen sprer dem litt, men
  store slag er uoversiktlige.
- Balansen er ikke prøvespilt av mennesker i særlig grad.

## Ideer videre

Ikke implementert – en huskeliste, i omtrent den rekkefølgen de gir mest:

1. **Neste epoke**, slik at erfaring og epokeskifte får en funksjon – med nye
   bygninger å erstatte de gamle med.
2. **Smartere motstander** som ser på spillerens leir og bygger mot den.
3. **Lyd** (koblet på hendelsene simuleringen allerede sender).
4. **Flere bygningstyper**: støttebygninger som gir inntekt, helbreder eller
   styrker en hel rad.
5. **Lagring** av pågående kamp og beste tider.
6. **Tydeligere tilbakemelding**: tall for liv og skade i byggefeltet, opplæring
   i første kamp.
