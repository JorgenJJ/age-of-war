# Arkitektur

Dette dokumentet forklarer hvordan koden henger sammen, og hvorfor den er bygget
slik. Konkrete oppskrifter («hvordan legger jeg til en enhet?») står i
[CONTENT-GUIDE.md](CONTENT-GUIDE.md).

## Mål som styrer designet

1. **Lett å utvide og bytte ut.** Nye epoker, enheter og mekanikker skal kunne
   legges til uten å endre eksisterende kode.
2. **Lett å kjøre.** Spillet skal gå jevnt på vanlige telefoner og laste raskt.
3. **Lett å forstå.** Få konsepter, tydelige grenser, ingen «magi».

Svarene på disse er henholdsvis: _innhold som data bak registre_, _en ren
simulering med billig tegning oppå_, og _fire lag med enveis avhengigheter_.

## Lagene

```mermaid
flowchart TD
    game["game/ – App og GameSession (limet)"]
    ui["ui/ – HUD og menyer (DOM)"]
    input["input/ – kamerastyring"]
    render["render/ – Renderer, tegne-API, effekter"]
    ai["ai/ – datamotstander"]
    sim["sim/ – verden, systemer, kommandoer, hendelser"]
    content["content/ – epoker, bygninger, enheter, utstyr, tårn (data) + tegninger"]
    core["core/ – spilløkke, hendelsesbuss, register, RNG"]

    game --> ui & input & render & ai & sim & content
    ui --> sim
    ui --> render
    input --> render
    render --> sim
    ai --> sim
    sim --> content
    sim --> core
    render --> core
```

Pilene viser hvem som kjenner til hvem. Det viktige er hva som **mangler**:

- `sim/`, `ai/` og `core/` importerer aldri noe fra `render/`, `ui/`, `input/`,
  `game/` eller `pwa/`, og bruker aldri `window`/`document`. Dette håndheves av
  ESLint (`eslint.config.js`), så et brudd stopper `npm run check`.
- Tegningene i `content/eras/*/art/` importeres bare via `content/art.ts`, aldri
  av simuleringen.

Konsekvensen er at hele spillet kan kjøres i Node uten nettleser. Det er det
testene (`tests/`) og balanserapporten (`scripts/balance.ts`) gjør.

## En bildeoppdatering, steg for steg

```mermaid
sequenceDiagram
    participant Loop as GameLoop
    participant App
    participant Sim as Simulation
    participant R as Renderer
    participant Hud

    Loop->>App: update(1/60 s) – null eller flere ganger
    App->>Sim: step(dt)
    Note over Sim: KI → økonomi → bølger → enheter →<br/>tårn → prosjektiler → opprydding
    Sim-->>R: hendelser (skade, dødsfall …) → effekter
    Loop->>App: render(tid siden forrige bilde)
    App->>R: render(world)
    App->>Hud: update()
```

`GameLoop` (`core/GameLoop.ts`) bruker **fast tidssteg**: simuleringen går alltid
fram i like store steg på 1/60 sekund, uansett skjermens oppdateringsfrekvens.
Det gir samme spill på alle enheter og gjør simuleringen deterministisk.
Hastighetsknappen (1×/2×) endrer bare `timeScale`; simuleringen merker ingenting.

## Simuleringen (`src/sim`)

### Verden er ren data

`World` (`sim/world.ts`) er hele tilstanden til en kamp: to `Side`-objekter
(gull, erfaring, epoke, leir med byggeplasser), den felles bølgeklokka, lister
med enheter og prosjektiler, samt regler (`config`), innhold
(`content`), en tilfeldighets­generator og en hendelsesbuss. Det finnes ingen klasser med skjult tilstand –
alt kan inspiseres, testes og (senere) lagres.

Slagmarken er **endimensjonal**. Alt har en `x`-posisjon langs én bane;
spilleren angriper mot høyre (`directionOf('player') === 1`), fienden mot
venstre. Høyde finnes for prosjektiler (bare for at de skal se riktige ut) og
som _to lag_: bakken og lufta. En flygende enhet (`UnitDef.flying`) har en
`altitude`, og nærkamp når ikke opp dit – se «Enhetene handler samtidig» under.

**Byggverk** er det som står fast på banen (`Structure = Base | Outpost`). Hver
side har en leir (`Base`) og – når `config.fortifications` er på og epoken
definerer det – en **utpost** (`Outpost`): en mur et stykke ute på banen med et
tårn bak. `frontStructure(world, team)` i `sim/queries.ts` sier hvilket byggverk
fienden må gjennom nå: utposten så lenge muren står, deretter leiren. Fordi
`findTargetFor()` bruker den, kommer ingen – heller ikke flygere – forbi en mur
som står. En falt utpost blir liggende som ruin (`hp === 0`) og bygges ikke opp.

**Våpen på plass.** `emplacements(world, side)` lister alt en side kan skyte med
akkurat nå: tårnvåpnene som er kjøpt til leiren, leirens innebygde tårn
(`Base.tower`) og utpostens tårn (`Outpost.tower`, bare mens muren står).
`turretSystem` går gjennom den lista og bryr seg ikke om hvor våpenet står. Et
nytt sted å sette våpen er dermed én linje til i `emplacements()`.

To ting ser ut som en andre dimensjon, men er det ikke:

- **Leiren er et rutenett** (`Side.buildings`, indeks = rad × kolonner +
  kolonne). Kolonnen betyr noe for spillet – den avgjør hvor langt fram i bølgen
  krigeren starter. Raden gjør det ikke.
- **Dybderader** (`Unit.row`, fra raden bygningen står i) brukes bare av
  tegningen, for å spre en hær utover bakken. Krigere i alle rader slåss sammen.

### Systemer endrer verden

Et `System` (`sim/System.ts`) er én bit spillogikk med én metode:
`update(world, dt)`. `Simulation` er ikke noe mer enn en ordnet liste av dem:

| Rekkefølge | System             | Ansvar                                      |
| ---------- | ------------------ | ------------------------------------------- |
| 0          | _kontrollere_      | Datamotstander(e) gir kommandoer            |
| 1          | `economySystem`    | Passiv inntekt                              |
| 2          | `waveSystem`       | Bølgeklokka; sender ut én enhet per bygning |
| 3          | `unitSystem`       | Marsj i bølgens tempo, angrep               |
| 4          | `turretSystem`     | Alle våpen på plass finner mål og skyter    |
| 5          | `projectileSystem` | Flytter prosjektiler og avgjør treff        |
| 6          | `cleanupSystem`    | Dødsanimasjoner og fjerning av falne        |

En ny mekanikk (gift, vær, helbredelse …) er et nytt system i lista. Ingen
eksisterende systemer trenger å endres.

### Kommandoer er eneste vei inn

Alt en hærfører kan gjøre, er en funksjon i `sim/commands.ts`:
`buildBuilding`, `upgradeBuilding`, `equipBuilding`, `sellBuilding`,
`buyTurret`, `sellTurret`, `buyTurretSlot`, `evolve`. Legg merke til hva som _mangler_: det
finnes ingen kommando for å lage eller styre en enhet. Enheter oppstår bare i
`waveSystem`. Hver
kommando validerer seg selv og returnerer enten `{ ok: true }` eller
`{ ok: false, reason }`.

HUD-en og KI-en bruker **nøyaktig de samme funksjonene**. Dermed følger de
garantert samme regler, og et framtidig opptak/flerspiller-lag trenger bare å
ta vare på kommandoene.

### Hendelser er eneste vei ut

Simuleringen kunngjør hva som skjer på `world.events` (`sim/events.ts`):
`waveLaunched`, `buildingBuilt`, `unitSpawned`, `damaged`, `unitDied`,
`projectileLanded`, `outpostDestroyed`, `gameOver` osv. Den
vet ikke hvem som lytter. I dag lytter effektlaget (`render/Effects.ts`: støv,
steinsprut, «+15»-tall). Lyd, vibrasjon, statistikk og prestasjoner kan kobles
på samme måte uten å røre `sim/`.

### Skade går gjennom ett punkt

All skade går via `damageTarget` i `sim/combat.ts`. Der – og bare der –
håndteres dusør, erfaring, statistikk, hendelser, murer som faller og
seiersbetingelsen. Funksjonen tar også imot hvor stor del av gulldusøren
angriperen får (`bountyShare`): et tårnvåpen med `TurretDef.bountyShare` gir den
videre via prosjektilet, slik at fall for de innebygde tårnene lønner seg
dårligere enn fall for krigerne. Erfaringen kuttes aldri.

Styrken til en enhet settes når den lages (`spawnUnit`): bygningens nivå ganger
bølgens **opptrapping** (`waveMultiplier`, `GameConfig.escalation`). Sent i en
kamp blir hver bølge litt sterkere på begge sider, mens tårn og murer står
stille – det er det som gjør at forsvarsverkene betyr mest tidlig, og at en
jevn kamp likevel tar slutt.

### Enhetene handler samtidig

`unitSystem` går i tre faser hvert steg: først _bestemmer_ alle enheter seg ut
fra samme øyeblikksbilde (ingen flytter seg eller tar skade imens), så utføres
alle forflytninger, og til slutt lander alle slag – også fra enheter som faller
i samme steg. Rekkefølgen i lista gir dermed ingen fordel: to speilvendte hærer
ender nøyaktig likt (det finnes en test for det).

Hvem som kan treffe hvem, avgjøres ett sted: `canReach()` i `sim/queries.ts`.
Nærkamp når bare bakkeenheter og byggverk; avstandsangrep og tårn når alt.
`findTargetFor()` hopper over mål enheten ikke kan nå, så en spydjeger går rett
under en øglerytter og videre mot neste mål. Sveipeslag (`cleave`) og
sprutskade følger samme regel.

En enhet går fram til _nøyaktig_ rekkevidden sin. Sammenligningen «er jeg innen
rekkevidde?» har derfor en liten toleranse (`REACH_TOLERANCE`): uten den kunne
avrunding la en enhet bli stående en hårsbredd utenfor og aldri angripe.

### Determinisme

Simuleringen bruker aldri `Math.random()` eller klokka, bare `world.rng`
(`core/rng.ts`) med et frø. Samme frø og samme kommandoer gir nøyaktig samme
kamp. Testene er avhengige av dette, og det holder døra åpen for repriser og
flerspiller. (Rent kosmetiske partikler i `render/` bruker `Math.random()`;
de påvirker aldri spillet.)

## Innhold (`src/content`)

Alt spillet _inneholder_, er data av typene i `content/types.ts`:
`BuildingDef` (med valgfritt `EquipmentDef`), `UnitDef`, `TurretDef`,
`ProjectileDef`, `EraDef`.
En epoke tilbyr _bygninger_; hver bygning peker på enheten den sender ut. En
epoke er en mappe:

```
content/eras/stone-age/
  index.ts       EraDef + ContentPack (det som «plugges inn»)
  buildings.ts   bygningene: pris, enheten de sender ut, og utstyret
  units.ts       tallene for enhetene (også de utstyrte variantene)
  turrets.ts     tårn og prosjektiler
  art/           tegningene (se neste avsnitt)
```

`content/index.ts` slår pakkene sammen til en `ContentDb` – et sett registre
(`core/Registry.ts`) med oppslag på id. Ved oppstart **valideres alle
kryssreferanser**: en skrivefeil i en id gir en tydelig feilmelding med én gang,
ikke et krasj midt i en kamp.

Simuleringen hardkoder aldri en bestemt enhet eller epoke. HUD-en bygger
knappene sine fra gjeldende epoke, og KI-en velger blant det epoken tilbyr. Nytt
innhold dukker derfor opp overalt av seg selv.

**Utstyr er et enhetsbytte.** En bygning kan ha ett `equipment`: et engangskjøp
som får den til å sende ut en _annen_ `UnitDef` (`equipment.unit`) fra neste
bølge. Den utstyrte varianten er en helt vanlig enhet med egne tall og egen
tegning – slik synes utstyret på figuren uten at tegnemotoren vet hva utstyr er,
og alt nytt en enhet kan (se egenskapene under) kan også være utstyr.
`producedUnit()` i `sim/queries.ts` svarer på hva en bygning sender ut akkurat nå.

**Egenskaper** er valgfrie felt i `UnitDef` som simuleringen forstår:

| Felt                   | Betydning                                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| `flying: { altitude }` | Svever. Kan bare treffes av avstandsangrep (enheter og tårn); nærkampenheter går rett under.    |
| `skirmish: { follow }` | Angriper mens den går, og rykker fram til `follow` bak nærmeste egne bakkeenhet foran seg.      |
| `leaves: '<enhet-id>'` | Når enheten dør, oppstår denne enheten på samme sted (og faller ned hvis den døde var i lufta). |

## Tegning (`src/render`)

### All grafikk er kode

Det finnes ingen bildefiler. Hver tegning er en liten funksjon som tegner med
Canvas 2D. Det gir liten nedlasting, skarp grafikk i alle oppløsninger, og
animasjon som styres direkte av spilltilstanden.

`render/art.ts` definerer kontrakten mellom tegnemotoren og tegningene:

| Type            | Tegner              | Får vite                                    |
| --------------- | ------------------- | ------------------------------------------- |
| `UnitArt`       | en enhet            | tilstand, gangfase, angrepsframdrift, høyde |
| `BuildingArt`   | en bygning i leiren | nivå, utstyrt eller ikke, tid, lagfarger    |
| `TurretArt`     | et tårnvåpen        | tid siden skudd, ladeframdrift              |
| `BaseArt`       | en leir             | helse, hvor tårnplattformene og tårnet står |
| `OutpostArt`    | en utpost           | helse, murens bredde, hvor tårnet står      |
| `ProjectileArt` | et prosjektil       | retning og tid                              |
| `BackgroundArt` | landskapet          | kameraposisjon og synsfelt (for parallakse) |

`Renderer` vet aldri _hva_ den tegner. Den slår opp tegningen med innholdets id
i `ArtLibrary`, stiller inn posisjon/skala/speiling, og sender inn en _pose_.
Alt tegnes som om det tilhørte spilleren (vendt mot høyre); fiendens grafikk
speiles av `Renderer`. Mangler en tegning, brukes en rosa plassholder og en
advarsel logges – nytt innhold kan altså prøvespilles før grafikken er laget.

HUD-ikonene (`render/icons.ts`) lages av de samme tegnefunksjonene, så en ny
enhet får knappebilde gratis.

**Dybde.** Bakken er en stripe under horisontlinja, og ting står i _rader_ på
den (`rowDepth` i `render/layout.ts`): leiren bakerst, så rad 0, 1 og 2 nærmere
betrakteren. `Renderer` tegner fjerne rader først. Fordi egne krigere kan stå på
nøyaktig samme punkt i simuleringen, får hver enhet i tillegg en liten, fast
forskyvning når den tegnes (`standingSpot`) – ren pynt som gjør at en hær ser ut
som en flokk og ikke en stabel.

Utposten tegnes i **to deler** nettopp på grunn av dybden: tårnet
(`OutpostArt.tower`) står bakerst sammen med leirene, mens muren
(`OutpostArt.wall`) tegnes som flere korte stykker – ett per rad, litt
forskjøvet så den går på skrå over banen – som sorteres inn blant krigerne.
Dermed går en kriger riktig foran ett murstykke og bak det neste.

### Ytelse

- **Sprite-cache.** `UnitSpriteCache` tegner hver animasjonsrute av en enhet én
  gang til et lite, usynlig canvas og kopierer deretter bare bildet. Animasjon
  er delt i 12 ruter per gangsyklus og 10 per angrep (6 × 6 for enheter som
  angriper mens de går). Tegnefunksjonene trenger
  ikke vite om cachen. Sett `renderer.useSpriteCache = false` for å tegne direkte
  (nyttig mens man jobber med grafikk).
- **Begrenset oppløsning.** Canvaset tegnes i maks 2× tetthet
  (`MAX_PIXEL_RATIO`), selv på 3×-skjermer.
- **Synsfeltkutt.** Bare det som er på skjermen tegnes; bakgrunnen hopper over
  alt utenfor.
- **Tak på effekter.** Maks 160 partikler samtidig.
- **HUD uten unødig DOM-arbeid.** HUD-en oppdateres hvert bilde, men skriver
  bare til DOM når en verdi faktisk har endret seg (`setText`/`setClass`).
- **Ingen kjøretidsavhengigheter.** Hele spillet er rundt 30 kB JavaScript (gzip).

### Skjermtilpasning

Slagmarken er alltid den øvre delen av skjermen og byggingen den nedre – både
stående og liggende. CSS-en (`styles/main.css`) er skrevet for stående telefon
først; en egen blokk («Wide screens») legger de samme elementene om til én rad
for liggende format.

Stilene følger størrelsen på **app-elementet** (`#app`), ikke på vinduet:
bruddpunktene er _container queries_ og relative mål er `cqw`. Det er det som
gjør at spilleren kan velge retning selv i hovedmenyen (Auto / Stående /
Liggende). `ui/OrientationController.ts` prøver da i tur og orden:

1. **Låse skjermen** (`screen.orientation.lock`) – virker i praksis bare på
   Android, og helst når spillet er installert.
2. **Rotere appen** en kvart omdreining med CSS, på berøringsskjermer der
   låsing ikke virker (iPhone, eller telefon med rotasjonslås). Pekerhendelser
   kommer fortsatt i skjermkoordinater, så alt som måler vannrett bevegelse
   (kameradrag, oversiktsstripa) spør `input/screenSpace.ts` om hvilken vei
   «vannrett» går.
3. **Ramme inn appen** i valgt fasong midt i vinduet, på PC.

Har vinduet allerede riktig retning, gjøres ingenting.

Canvaset kan dermed være alt fra en bred stripe til nesten kvadratisk.
`render/layout.ts` bestemmer zoomen: sikt mot en visning som er `VIEW_HEIGHT`
verdensenheter høy, men vis alltid minst `minViewWidth()` av banen – et tall som
vokser med bredden på canvaset. En stående telefon ser derfor et kortere stykke
av banen med større figurer, en liggende ser mer. Ekstra høyde blir til himmel.

Fordi en stående skjerm bare viser omtrent en tredel av banen, hjelper to ting
spilleren å følge med (begge i `game/App.ts` og `ui/hud/Minimap.ts`): kameraet
følger kampen av seg selv til spilleren tar over, og en oversiktsstripe viser
hele banen.

## Brukergrensesnitt (`src/ui`)

HUD-en er vanlig DOM lagt rundt canvaset – tilgjengelig, lett å style med CSS,
og uavhengig av tegnemotoren. Den består av små deler (`ui/hud/`), som hver
implementerer `HudPart`: bygg DOM én gang, oppdater i `update(world)`.

| Del             | Fil                | Viser                                                   |
| --------------- | ------------------ | ------------------------------------------------------- |
| Topplinje       | `TopBar.ts`        | Gull, begge leirers helse, kamerafølging, fart, pause   |
| Oversiktsstripe | `Minimap.ts`       | Hele banen; trykk for å flytte utsnittet                |
| Bølgeteller     | `WaveIndicator.ts` | Nedtelling til neste bølge og antall krigere per bølge  |
| Leir            | `CampPanel.ts`     | Rutenettet av byggeplasser + handlinger for valgt plass |
| Forsvar         | `DefencePanel.ts`  | Tårnvåpen og tårnplasser                                |
| Kommandoer      | `CommandPanel.ts`  | Erfaring og epokeskifte                                 |

`CampPanel` er der spilleren gjør nesten alt. Rutenettet speiler leiren på
slagmarken (fremste kolonne til høyre), og plassen som er valgt der, markeres
også på slagmarken (`renderer.highlightedPlot`).

All tekst i grensesnittet ligger i `ui/strings.ts`. Navn og beskrivelser på
innhold ligger sammen med innholdet.

## Datamotstanderen (`src/ai`)

KI-en er et helt vanlig `System` som bruker kommandoene i `sim/commands.ts`.
Den kan ikke jukse utover inntektsfaktoren i vanskelighetsprofilen
(`ai/profiles.ts`). Logikken er bevisst enkel: velg noe å kjøpe (ny bygning,
utstyr, oppgradering, tårnvåpen eller tårnplass – vektet tilfeldig blant det den
rekker å spare til), spar til det, kjøp, velg på nytt. Bygninger plasseres med formasjonen i tankene (nærkamp foran,
avstand bak) når profilen sier det. Den leser alle valg fra gjeldende epoke og
trenger ingen endringer når nytt innhold kommer til.

## Appskallet (`src/game`)

- `GameSession` setter sammen én kamp: simulering + kontrollere. En menneskelig
  side har rett og slett ingen kontroller. Nye spillmoduser er nye måter å sette
  sammen en økt på.
- `App` eier siden, spilløkka og gjeldende kamp, og bytter mellom meny, spill,
  pause og resultat. Det er det eneste stedet der simulering, tegning, input og
  UI møtes. Bak hovedmenyen går en demokamp mellom to datamotstandere.

## Testing

- `tests/` dekker spillogikken: kommandoer (bygg, utstyr, oppgrader, riv …),
  bølger og formasjon, bevegelse, kamp (også flygere, kastere i bevegelse og at
  speilvendte hærer er nøyaktig jevngode), tårn, forsvarsverk (mur, innebygde
  tårn, redusert dusør, opptrapping), epoke­skifte, seier, KI og
  innholdsvalidering. Testene bruker det ekte innholdet og
  kjører en hel kamp på millisekunder.
- `createTestSim()` gir en **åpen bane** uten tårn og murer, slik at tester om
  krigere ikke forstyrres av forsvarsverk. `createFortifiedSim()` gir banen slik
  den er i en ekte kamp.
- `tests/helpers.ts` har en liten test-epoke, slik at epokeskifte er testet selv
  om spillet foreløpig bare har én ekte epoke.
- `npm run balance` er et verktøy, ikke en test: det viser hvordan en endring i
  tall påvirker kamplengde og vinnersjanser – og hvor mye et tidlig forsprang
  avgjør, med og uten forsvarsverk.
- Tegning og UI testes foreløpig ved å se på dem. I utviklingsmodus er den
  kjørende appen tilgjengelig i konsollen som `__app`, f.eks.
  `__app.session.world.sides.player.gold = 9999`.

## Valg som er tatt – og hva de koster

| Valg                                        | Gevinst                                          | Pris                                                         |
| ------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------ |
| Ren TypeScript + Canvas 2D, ingen motor     | Liten, rask, ingenting å lære utenom plattformen | Må lage selv det en motor ville gitt (f.eks. lyd, partikler) |
| Prosedyrisk grafikk                         | Ingen filer, skalerbar, animasjon fra tilstand   | Grafikk krever kode; detaljnivået er begrenset               |
| DOM-HUD                                     | Enkel, tilgjengelig, CSS                         | To «verdener» (DOM og canvas) å holde i tankene              |
| Fast tidssteg uten interpolering            | Deterministisk og enkelt                         | På 120 Hz-skjermer beveger ting seg i 60 Hz-steg             |
| Data som TypeScript-objekter (ikke JSON)    | Typesjekk og autofullføring                      | Innhold kan ikke byttes uten nytt bygg                       |
| Prosjektiler som alltid treffer levende mål | Forutsigbar kamp, enkel balanse                  | Mindre «fysikk» – ingen bomskudd på mål i bevegelse          |
| Egne enheter stenger ikke for hverandre     | Hele hæren slåss; slag blir avgjørende, ingen kø | Enheter kan stå oppå hverandre; store slag er uoversiktlige  |
| Én bane, rader bare som pynt                | Enkel og billig simulering                       | Ingen flankering eller posisjonsspill utover kolonnene       |
| Muren stopper alt, også flygere             | Én regel (`frontStructure`), ingen omgåelse      | Flygere kan ikke brukes til å gå rundt forsvaret             |
| Opptrapping i sene bølger                   | Forsvarsverk falmer; jevne kamper tar slutt      | En skjult regel som må forklares (vises i bølgetelleren)     |

## Naturlige neste steg

Arkitekturen har klare fester for disse; ingen av dem krever omskriving:

- **Flere epoker** – nye mapper under `content/eras/` (epokeskifte er ferdig og testet).
- **Lyd** – en lytter på `world.events`, slik `Effects` er det.
- **Lagring** – `World` er ren data og kan serialiseres.
- **Flere spillmoduser** – nye varianter av `GameSession`.
- **Bildebasert grafikk** – en `UnitArt.draw` kan like gjerne kopiere fra et sprite-ark.
- **Flere språk** – bytt ut `ui/strings.ts` og tekstene i innholdet.
