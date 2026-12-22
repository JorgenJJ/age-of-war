# Spilldesign

Reglene slik de er implementert nå, tallene bak dem, og hva som bør forbedres.
Tallene her er en øyeblikksbeskrivelse – kildefilene er fasiten.

## Kjernen

To leirer står i hver sin ende av en slagmark. Ingen av sidene kjøper krigere
direkte. I stedet **bygger man opp en leir av bygninger**, og med faste
mellomrom sender hver bygning ut én kriger – helt av seg selv, på begge sider
samtidig. Krigerne marsjerer mot motstanderen og slåss med det de møter. Den som
ødelegger motstanderens leir, vinner.

Begge sider starter dessuten med **forsvarsverk**: et kraftig tårn på leiren, og
et stykke ute på banen en mur med et vakttårn bak. Muren må rives før noen
kommer videre. De gjør at et tidlig overtak ikke avgjør kampen alene.

Spilleren bestemmer altså _hva_ som bygges og _hvor_ det står; krigerne styrer
seg selv. En bygning er en varig investering: den leverer en kriger i hver
eneste bølge resten av kampen.

Skjermen er delt i to: **slagmarken øverst** og **byggingen nederst**. Det
gjelder både når telefonen holdes stående og liggende. Retningen følger
telefonen, eller kan låses til stående eller liggende fra hovedmenyen.

## Bølger

| Regel                     | Verdi       | Kilde              |
| ------------------------- | ----------- | ------------------ |
| Tid til første bølge      | 12 sekunder | `firstWaveDelay`   |
| Tid mellom bølgene        | 36 sekunder | `waveInterval`     |
| Avstand mellom kolonnene  | 32 enheter  | `formationSpacing` |
| Banelengde mellom leirene | ca. 1400    | `worldWidth` m.fl. |
| Mur foran egen leir       | 320 enheter | `outpost.distance` |
| Mellom de to murene       | ca. 760     |                    |

Alle tallene i tabellen ligger i `src/config/balance.ts`.

Når bølgen går, forlater alle krigerne leiren på én gang – i samme oppstilling
som bygningene står i. En bølge **marsjerer samlet**, i tempoet til den tregeste
krigeren som fortsatt lever. Dermed holder oppstillingen helt fram til kampen
begynner.

**Opptrapping.** Fra og med bølge 12 (ca. 7 minutter ut i kampen) får krigerne i
hver ny bølge 5 prosentpoeng mer liv og skade, likt for begge sider
(`escalation`): bølge 12 er 5 % sterkere enn en tidlig bølge, bølge 20 er 45 %
sterkere. Dusørene øker ikke. Tårn og murer blir _ikke_ sterkere, så
forsvarsverkene betyr mest tidlig og stadig mindre utover. Bølgetelleren viser
tillegget («+15 %») når det gjelder.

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

| Bygning          | Pris | Sender ut    | Utstyr      | Pris | Gir                         |
| ---------------- | ---: | ------------ | ----------- | ---: | --------------------------- |
| Jegerhytte       |  100 | Spydjeger    | Beinklubbe  |   60 | Klubbejeger: +50 % skade    |
| Kasteplass       |  130 | Steinkaster  | Steinsekk   |   70 | Sekkekaster: kaster i farta |
| Øglerede         |  190 | Øglerytter   | Fallskinn   |   70 | Rytteren overlever øgla     |
| Mammutinnhegning |  420 | Mammutrytter | Trerustning |  110 | Pansret mammut: +25 % liv   |

Alt står i `stone-age/buildings.ts`. En bygning kan forbedres på to måter, og de
virker sammen:

**Utstyr** er et engangskjøp per bygning som endrer _hva slags_ kriger den
sender ut (se «Krigere»). Det gjelder fra neste bølge; krigere som alt er ute,
endres ikke. Utstyret synes på krigerne, og bygningen i leiren får et lite
merke.

**Nivå.** En bygning kan oppgraderes fra nivå 1 til nivå 3 (`buildingMaxLevel`).
Hvert nivå over det første gir krigerne derfra +50 % liv og skade
(`levelBonus`), og tilsvarende høyere dusør når de faller. Å gå fra nivå _n_ til
_n_ + 1 koster _n_ × bygningens pris. Oppgraderte krigere tegnes litt større og
med en gyllen ring på bakken.

| Nivå | Samlet pris (× bygningens pris) | Liv og skade |
| ---: | ------------------------------: | -----------: |
|    1 |                               1 |        100 % |
|    2 |                               2 |        150 % |
|    3 |                               4 |        200 % |

**Ny epoke nullstiller.** Når en side går til neste epoke, går alle bygningene
dens tilbake til nivå 1 og mister utstyret. Bygningene blir stående og sender ut
sine vanlige krigere.

**Riving** gir tilbake halvparten av alt som er brukt på bygningen – også
utstyr og nivåer (`buildingSellRefund`) – og krever to trykk.

## Økonomi

| Regel                                 | Verdi                    | Kilde                   |
| ------------------------------------- | ------------------------ | ----------------------- |
| Startgull                             | 250                      | `config/balance.ts`     |
| Passiv inntekt                        | 5 gull/sekund            | `config/balance.ts`     |
| Dusør for å felle en fiende           | ca. 5–7 % av bygningen   | `bounty.gold` per enhet |
| … når et av de faste tårnene gjør det | halv dusør               | `bountyShare` per tårn  |
| Erfaring for å felle en fiende        | 4 × dusøren              | `bounty.xp` per enhet   |
| Erfaring når du mister en enhet       | 25 % av fiendens gevinst | `xpShareOnLoss`         |

Krigerne er gratis – det er bygningene som koster. Dusørene er derfor små: en
kriger kommer tilbake i neste bølge uansett, så et felt mål er en bonus og ikke
selve økonomien. Den som vinner slagene, får likevel et forsprang som vokser.

**Erfaring** er en terskel, ikke en valuta: den brukes ikke opp. Når en side har
nok (`evolveXp`, 4000 i steinalderen), kan den gå til neste epoke. Foreløpig
finnes bare én epoke, så knappen viser «Siste epoke».

## Krigere

| Enhet        | Liv | Fart | Skade | Slag hvert | Rekkevidde | Rolle                                 |
| ------------ | --: | ---: | ----: | ---------: | ---------: | ------------------------------------- |
| Spydjeger    |  80 |   66 |    15 |      0,9 s |   12 (nær) | Billig og mange                       |
| Steinkaster  |  45 |   60 |    18 |      1,3 s | 125 (kast) | Skader på avstand, tåler lite         |
| Øglerytter   |  50 |   70 |    15 |      1,3 s |  95 (kast) | Flyr: nærkamp når den ikke            |
| Mammutrytter | 520 |   46 |    26 |      1,8 s |   16 (nær) | Feiende slag: treffer alle i nærheten |

Og variantene utstyret gir (bare det som er annerledes):

| Variant                  | Fra          | Forskjell                                                        |
| ------------------------ | ------------ | ---------------------------------------------------------------- |
| Klubbejeger              | Spydjeger    | Skade 23                                                         |
| Sekkekaster              | Steinkaster  | Kaster hvert 0,9 s, kaster mens den går, rykker fram bak fronten |
| Øglerytter med fallskinn | Øglerytter   | Når øgla dør, lander rytteren og slåss videre til fots           |
| Pansret mammut           | Mammutrytter | Liv 650                                                          |

**Rytter til fots** (fra fallskinnet) er en halv steinkaster: 22 liv og 9 skade,
ellers lik. Han seiler ned under skinnet og kan ikke gjøre noe før han har
landet.

Hvem slår hvem (på åpen mark – se «Balanse» for hva forsvarsverkene gjør med
dette):

- **Spydjegere** er mange og billige, og løper ned steinkastere.
- **Mammutrytteren** feier (`cleave`) ned alt som står tett rundt målet, og er
  svaret på en flokk spydjegere. Men den er treg, og sinker hele bølgen sin.
- **Steinkastere bak en frontlinje** feller en mammut før den rekker fram.
- **Øgleryttere** kan ikke treffes av spydjegere, klubbejegere eller mammuter –
  de går rett under og videre. Bare steinkastere, andre øgleryttere og tårn kan
  skade dem. En ren nærkamphær taper derfor mot øgler, mens noen få steinkastere
  plukker dem ned: øgla tåler lite og må nærmere enn kasterne for å kaste.

### Slik oppfører krigere seg

1. Finn nærmeste fiende _som krigeren kan nå_: en enhet, eller fiendens
   fremste byggverk – muren så lenge den står, deretter leiren. Nærkjempere ser
   bort fra flygere.
2. Er den innen rekkevidde: stå stille og angrip så ofte nedkjølingen tillater.
3. Ellers: gå framover i bølgens tempo, men aldri nærmere målet enn rekkevidden.

**Sekkekastere** bryter regel 2 og 3: de kaster mens de går, og med egne
bakkeenheter foran seg rykker de helt fram til 16 enheter bak den nærmeste. De
slipper dermed andre til bak seg og er framme når fronten flytter seg. Alene
stopper de på full rekkevidde, som vanlige kastere.

Krigere på samme lag stenger ikke for hverandre. En hel hær kan derfor slåss
samtidig: nærkjemperne samler seg ved fiendens front, og steinkasterne stopper
bak dem. Det gjør slagene avgjørende – den sterkeste hæren vinner med mange
overlevende, som går videre og slår seg sammen med neste bølge.

Et angrep er en kort animasjon: skaden kommer `windup` sekunder ut i slaget, og
krigeren står fast til slaget er ferdig. Prosjektiler følger målet sitt og
treffer alltid så lenge målet lever; dør målet underveis, lander prosjektilet
der målet sist var. Sprutskade og sveipeslag treffer bare i sitt eget lag –
et slag på bakken skader ikke en flyger rett over.

Alle krigere handler **samtidig**: i hvert steg bestemmer alle seg først, så
flytter alle seg, så lander alle slag. To like hærer gjør derfor nøyaktig like
mye skade på hverandre, uansett side.

## Forsvar

### Det begge sider starter med

| Byggverk               |  Liv | Tårn        | Skade | Skudd hvert | Rekkevidde | Dusør |
| ---------------------- | ---: | ----------- | ----: | ----------: | ---------: | ----: |
| Leiren                 | 1500 | Høvdingtårn |    45 |       1,0 s |        250 |  50 % |
| Utposten (mur og tårn) | 1300 | Vakttårn    |    22 |       0,8 s |        200 |  50 % |

Tallene står i `stone-age/turrets.ts` og `stone-age/index.ts`; plasseringen i
`balance.ts`.

- **Muren stenger banen.** Ingen fiende kommer forbi en mur som står – heller
  ikke flygere. Alle som når fram, angriper muren. Egne krigere går fritt
  gjennom sin egen mur.
- **Vakttårnet faller med muren**, og en utpost som er revet, bygges ikke opp
  igjen. Den blir liggende som ruin.
- **Tårnene skyter på fienden nærmest byggverket sitt**, også flygere.
  Rekkevidden regnes fra byggverkets front. Høvdingtårnet når ikke ut til muren,
  så de to dekker hver sin del av banen.
- **Halv dusør.** En fiende som felles av høvdingtårnet eller vakttårnet, gir
  bare halvparten av gullet. Erfaringen er full. Den som forsvarer seg bak
  tårnene, overlever altså – men tjener mindre enn den som vinner slagene selv.
- **Ingenting repareres.** Verken mur eller leir får tilbake liv.

Hva tårnene betyr, målt med én bølge som angriper uten motstand:

| Angriper (nivå 1)               | Mot utposten                   | Mot leiren                   |
| ------------------------------- | ------------------------------ | ---------------------------- |
| 4 klubbejegere                  | alle faller, muren mister 37 % | alle faller, leiren 9 %      |
| 4 klubbejegere + 4 steinkastere | muren faller, 3 av 8 overlever | alle faller, leiren 38 %     |
| 8 klubbejegere + 4 steinkastere | muren faller, 9 av 12 står     | leiren faller, 5 av 12 står  |
| samme hær på nivå 3             | muren faller uten tap          | leiren faller, 11 av 12 står |

En liten, tidlig hær kommer altså ingen vei alene, mens en full leir på høyt
nivå går rett gjennom. Det er meningen: forsvarsverkene kjøper tid til den som
ligger bak, de vinner ikke kampen.

### Det man kan kjøpe

Leiren har i tillegg plass til tårnvåpen. Én plass er åpen fra start; de neste
koster 250 og 600 gull. Tårnvåpen kan selges for halv pris (trykk to ganger på
plassen).

| Tårnvåpen  | Pris | Skade | Skudd hvert | Rekkevidde | Særtrekk               |
| ---------- | ---: | ----: | ----------: | ---------: | ---------------------- |
| Spydkaster |  120 |    10 |       1,3 s |        220 | Rask, ett mål          |
| Steinvippe |  320 |    22 |       2,8 s |        260 | Flateskade (radius 30) |

Kjøpte tårnvåpen står på leiren, skyter på fienden nærmest den og gir **full**
dusør. De blir ikke sterkere utover i kampen.

## Kamera og oversikt

Mens man bygger, følger kameraet kampen av seg selv (midt mellom frontene).
Drar man i slagmarken eller trykker på oversiktsstripa, tar man over selv;
sikteknappen øverst slår følgingen på igjen. Oversiktsstripa under slagmarken
viser begge leirer, alle krigere og hvilket utsnitt man ser.

## Datamotstanderen

Motstanderen følger samme regler og bruker samme kommandoer som spilleren.
Vanskelighetsgraden justerer bare disse tallene (`ai/profiles.ts`):

| Grad      | Inntekt | Tenker hvert | Tålmodighet | Ordner formasjonen |
| --------- | ------: | -----------: | ----------: | ------------------ |
| Lett      |    65 % |      2–3,5 s |        45 s | nei (tilfeldig)    |
| Middels   |   100 % |        1–2 s |        25 s | ja                 |
| Vanskelig |   140 % |    0,5–1,2 s |        20 s | ja                 |

Hver gang den «tenker», følger den en plan med ett punkt – velg noe å kjøpe (ny
bygning, utstyr, oppgradering, tårnvåpen eller tårnplass; vektet tilfeldig
blant det den rekker å spare til innen _tålmodigheten_), spar, kjøp, velg på
nytt. Så lenge leiren har ledige plasser, foretrekker den nye bygninger framfor
å forbedre de gamle. Med «ordner formasjonen» setter den nærkjempere i de
fremste kolonnene og avstandsenheter i de bakerste.

## Balanse – status

Balansen er et utkast, justert med `npm run balance` (KI mot KI), faste leire
mot hverandre med like mye gull, og noen skriptede «menneskestrategier». Det som
er målt (20 kamper per par, tidsgrense 30 minutter):

| Par                     | Resultat | Snittlengde | Lengste | Vant etter å ha mistet muren først |
| ----------------------- | -------- | ----------: | ------: | ---------------------------------: |
| Middels mot Lett        | 20–0     |     6,9 min |   9 min |                                  0 |
| Vanskelig mot Lett      | 20–0     |     5,0 min |   6 min |                                  0 |
| Vanskelig mot Middels   | 20–0     |     6,4 min |   8 min |                                  0 |
| Lett mot Lett           | 12–8     |    12,1 min |  17 min |                                  7 |
| Middels mot Middels     | 11–9     |    10,7 min |  15 min |                                  3 |
| Vanskelig mot Vanskelig | 11–9     |    10,1 min |  17 min |                                  6 |

- Vanskelighetsgradene er tydelig rangert, og alle kamper avgjøres.
- To helt like leire mot hverandre ender nøyaktig uavgjort – ingen side har en
  innebygd fordel.

**Demper forsvarsverkene et tidlig overtak?** Ja. To _Middels_-motstandere der
den ene starter med 250 gull ekstra (like mye som startgullet):

| Bane                    | Den med forsprang vinner | Snittlengde |
| ----------------------- | ------------------------ | ----------: |
| Med tårn og murer       | 13 av 20                 |     9,0 min |
| Åpen bane, samme regler | 20 av 20                 |     2,2 min |

Mellom jevne motstandere vinner den som først mister muren sin, likevel 15–35 %
av kampene. Å rive den første muren er altså et klart overtak, ikke en
avgjørelse.

**Banelengde, marsjfart og bølgerytme henger sammen.** Da banen ble forlenget
uten andre endringer, låste de fleste jevne kamper seg: de som vant et slag på
midten, rakk ikke fram til fiendens mur før neste bølge kom ut og slo dem.
Derfor ble krigerne 50 % raskere og tiden mellom bølgene økt fra 24 til 36
sekunder. Opptrappingen i sene bølger fjernet de siste kampene som ble stående.

Det som er målt på **åpen bane før forsvarsverkene kom**, og ikke målt på nytt:

- **Utstyr mot nivåer** (to leire med like mye gull, den ene med utstyr, den
  andre med nivåer): trerustning (+25 % liv for 110) og beinklubbe (60) er
  omtrent jevngode med å bruke samme gull på nivåer. Steinsekken (70) er omtrent
  like god som nivå 2 på en kasteplass. Tre øglereder med fallskinn står likt
  mot fire uten.
- **Steinsekken gir også raskere kast.** Å kunne gå mens man kaster ga alene
  ingen målbar forskjell i dueller, så sekken fikk i tillegg kortere tid mellom
  kastene (1,3 → 0,9 s).

Kjente svakheter:

- **Bare mammuter slår alt.** Et skript som bare bygger mammutinnhegninger,
  vinner 8 av 8 kamper mot alle tre vanskelighetsgrader. Før forsvarsverkene
  tapte det samme skriptet de fleste (2 av 8 mot _Middels_ og _Vanskelig_):
  mammuter er dyre, og leiren falt før de ble mange nok. Nå beskytter tårnene
  den som sparer til dyre bygninger, og i faste dueller slår mammutleire like
  dyre blandede leire på alle størrelser (det gjorde de også på åpen bane). Mammuten bør bli dyrere eller
  svakere, eller få en tydeligere motvekt.
- **Øgleryttere er blitt svake.** Muren stopper dem, og tårnene skyter dem ned
  (50 liv mot 22 skade per spyd). Et skript med bare øglereder taper nå 7–8 av 8
  kamper mot alle vanskelighetsgrader, og seks reder på nivå 2 med fire jegerhytter taper mot
  seks mammuter – på åpen bane vinner de klart.
- **Bredde slår høyde.** Å fylle en ledig plass gir mye mer enn å forbedre en
  bygning. Mot _Vanskelig_ taper alle skript som fullfører nivåer og utstyr før
  de bygger videre, 0–8 (unntatt mammuter), mens de samme skriptene bygd i
  bredden vinner 2–4 av 8. Utstyr og nivåer er derfor mest noe
  man kjøper når leiren er full – og med tak på nivå 3 tar det slutt: i en lang
  kamp blir gull til overs.
- **_Middels_ er lett å slå for en målrettet spiller.** Skript som bare bygger
  jegerhytter, bare kasteplasser eller blander dem, slår _Middels_ 8 av 8
  ganger. Mot _Vanskelig_ vinner de samme 2–4 av 8.
- **Datamotstanderen svarer ikke på det spilleren bygger.** Den velger tilfeldig
  og ser ikke på motstanderens leir – heller ikke om den trenger kastere mot
  øgler eller mammuter.
- **Kampene er blitt lengre**, 5–12 minutter i snitt og opptil 17–22 for jevne
  motstandere. Det er en følge av forsvarsverkene, men kan være for langt på
  telefon. Kortere kamper fås med svakere mur (`outpost.hp`) eller tidligere
  opptrapping (`escalation`).
- **Opptrappingen er en skjult regel.** Den vises bare som et tall i
  bølgetelleren. Den trengs for at jevne kamper skal ta slutt, men bør
  forklares bedre – eller erstattes av neste epoke når den finnes.
- **Erfaringsterskelen for neste epoke** (4000) er ikke vurdert på nytt etter at
  kampene ble lengre.
- **Krigere kan stå oppå hverandre.** Siden egne krigere ikke stenger for
  hverandre, blir en stor hær en tett klynge. Tegningen sprer dem litt, men
  store slag er uoversiktlige.
- Balansen er ikke prøvespilt av mennesker i særlig grad.

## Ideer videre

Ikke implementert – en huskeliste, i omtrent den rekkefølgen de gir mest:

1. **Neste epoke**, slik at erfaring og epokeskifte får en funksjon – med nye
   bygninger å erstatte de gamle med, og utstyr å kjøpe på nytt.
2. **Smartere motstander** som ser på spillerens leir og bygger mot den.
3. **Lyd** (koblet på hendelsene simuleringen allerede sender).
4. **Flere bygningstyper**: støttebygninger som gir inntekt, helbreder eller
   styrker en hel rad.
5. **Lagring** av pågående kamp og beste tider.
6. **Tydeligere tilbakemelding**: tall for liv og skade i byggefeltet, opplæring
   i første kamp.
