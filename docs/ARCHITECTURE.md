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
    content["content/ – epoker, enheter, tårn, evner (data) + tegninger"]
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
    Note over Sim: KI → økonomi → trening → enheter →<br/>tårn → prosjektiler → evner → opprydding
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
(gull, erfaring, epoke, leir, treningskø), lister med enheter, prosjektiler og
aktive evner, samt regler (`config`), innhold (`content`), en tilfeldighets­
generator og en hendelsesbuss. Det finnes ingen klasser med skjult tilstand –
alt kan inspiseres, testes og (senere) lagres.

Slagmarken er **endimensjonal**. Alt har en `x`-posisjon langs én bane;
spilleren angriper mot høyre (`directionOf('player') === 1`), fienden mot
venstre. Høyde finnes bare for prosjektiler, og bare for at de skal se riktige ut.

### Systemer endrer verden

Et `System` (`sim/System.ts`) er én bit spillogikk med én metode:
`update(world, dt)`. `Simulation` er ikke noe mer enn en ordnet liste av dem:

| Rekkefølge | System             | Ansvar                                           |
| ---------- | ------------------ | ------------------------------------------------ |
| 0          | _kontrollere_      | Datamotstander(e) gir kommandoer                 |
| 1          | `economySystem`    | Passiv inntekt, nedkjøling av spesialevnen       |
| 2          | `trainingSystem`   | Treningskøen; setter ferdige enheter ut på banen |
| 3          | `unitSystem`       | Marsj, formasjon, angrep                         |
| 4          | `turretSystem`     | Tårnene finner mål og skyter                     |
| 5          | `projectileSystem` | Flytter prosjektiler og avgjør treff             |
| 6          | `abilitySystem`    | Kjører aktive spesialevner                       |
| 7          | `cleanupSystem`    | Dødsanimasjoner og fjerning av falne             |

En ny mekanikk (gift, vær, helbredelse …) er et nytt system i lista. Ingen
eksisterende systemer trenger å endres.

### Kommandoer er eneste vei inn

Alt en hærfører kan gjøre, er en funksjon i `sim/commands.ts`: `trainUnit`,
`buyTurret`, `sellTurret`, `buyTurretSlot`, `useAbility`, `evolve`. Hver
kommando validerer seg selv og returnerer enten `{ ok: true }` eller
`{ ok: false, reason }`.

HUD-en og KI-en bruker **nøyaktig de samme funksjonene**. Dermed følger de
garantert samme regler, og et framtidig opptak/flerspiller-lag trenger bare å
ta vare på kommandoene.

### Hendelser er eneste vei ut

Simuleringen kunngjør hva som skjer på `world.events` (`sim/events.ts`):
`unitSpawned`, `damaged`, `unitDied`, `projectileLanded`, `gameOver` osv. Den
vet ikke hvem som lytter. I dag lytter effektlaget (`render/Effects.ts`: støv,
steinsprut, «+15»-tall). Lyd, vibrasjon, statistikk og prestasjoner kan kobles
på samme måte uten å røre `sim/`.

### Skade går gjennom ett punkt

All skade går via `damageTarget` i `sim/combat.ts`. Der – og bare der –
håndteres dusør, erfaring, statistikk, hendelser og seiersbetingelsen.

### Determinisme

Simuleringen bruker aldri `Math.random()` eller klokka, bare `world.rng`
(`core/rng.ts`) med et frø. Samme frø og samme kommandoer gir nøyaktig samme
kamp. Testene er avhengige av dette, og det holder døra åpen for repriser og
flerspiller. (Rent kosmetiske partikler i `render/` bruker `Math.random()`;
de påvirker aldri spillet.)

## Innhold (`src/content`)

Alt spillet _inneholder_, er data av typene i `content/types.ts`: `UnitDef`,
`TurretDef`, `ProjectileDef`, `AbilityDef`, `EraDef`. En epoke er en mappe:

```
content/eras/stone-age/
  index.ts       EraDef + ContentPack (det som «plugges inn»)
  units.ts       tallene for enhetene
  turrets.ts     tårn og prosjektiler
  abilities.ts   spesialevnen
  art/           tegningene (se neste avsnitt)
```

`content/index.ts` slår pakkene sammen til en `ContentDb` – et sett registre
(`core/Registry.ts`) med oppslag på id. Ved oppstart **valideres alle
kryssreferanser**: en skrivefeil i en id gir en tydelig feilmelding med én gang,
ikke et krasj midt i en kamp.

Simuleringen hardkoder aldri en bestemt enhet eller epoke. HUD-en bygger
knappene sine fra gjeldende epoke, og KI-en velger blant det epoken tilbyr. Nytt
innhold dukker derfor opp overalt av seg selv.

Spesialevner er delt i to: `AbilityDef` (data: navn, nedkjøling, parametere) og
en _effekt_ (kode i `sim/abilities/`, registrert med navn). Flere evner kan dele
én effekt med ulike parametere.

## Tegning (`src/render`)

### All grafikk er kode

Det finnes ingen bildefiler. Hver tegning er en liten funksjon som tegner med
Canvas 2D. Det gir liten nedlasting, skarp grafikk i alle oppløsninger, og
animasjon som styres direkte av spilltilstanden.

`render/art.ts` definerer kontrakten mellom tegnemotoren og tegningene:

| Type            | Tegner               | Får vite                                        |
| --------------- | -------------------- | ----------------------------------------------- |
| `UnitArt`       | en enhet             | tilstand, gangfase, angrepsframdrift, lagfarger |
| `TurretArt`     | et tårnvåpen         | tid siden skudd, ladeframdrift                  |
| `BaseArt`       | en leir              | helse, hvor tårnplattformene skal stå           |
| `ProjectileArt` | et prosjektil        | retning og tid                                  |
| `BackgroundArt` | landskapet           | kameraposisjon og synsfelt (for parallakse)     |
| `AbilityArt`    | en evne + knappeikon | evnens tilstand                                 |

`Renderer` vet aldri _hva_ den tegner. Den slår opp tegningen med innholdets id
i `ArtLibrary`, stiller inn posisjon/skala/speiling, og sender inn en _pose_.
Alt tegnes som om det tilhørte spilleren (vendt mot høyre); fiendens grafikk
speiles av `Renderer`. Mangler en tegning, brukes en rosa plassholder og en
advarsel logges – nytt innhold kan altså prøvespilles før grafikken er laget.

HUD-ikonene (`render/icons.ts`) lages av de samme tegnefunksjonene, så en ny
enhet får knappebilde gratis.

### Ytelse

- **Sprite-cache.** `UnitSpriteCache` tegner hver animasjonsrute av en enhet én
  gang til et lite, usynlig canvas og kopierer deretter bare bildet. Animasjon
  er delt i 12 ruter per gangsyklus og 10 per angrep. Tegnefunksjonene trenger
  ikke vite om cachen. Sett `renderer.useSpriteCache = false` for å tegne direkte
  (nyttig mens man jobber med grafikk).
- **Begrenset oppløsning.** Canvaset tegnes i maks 2× tetthet
  (`MAX_PIXEL_RATIO`), selv på 3×-skjermer.
- **Synsfeltkutt.** Bare det som er på skjermen tegnes; bakgrunnen hopper over
  alt utenfor.
- **Tak på effekter.** Maks 160 partikler samtidig.
- **HUD uten unødig DOM-arbeid.** HUD-en oppdateres hvert bilde, men skriver
  bare til DOM når en verdi faktisk har endret seg (`setText`/`setClass`).
- **Ingen kjøretidsavhengigheter.** Hele spillet er rundt 25 kB JavaScript (gzip).

### Skjermtilpasning

Visningen er `VIEW_HEIGHT` verdensenheter høy (`render/layout.ts`), og canvaset
skaleres deretter. Minst `MIN_VIEW_WIDTH` av banen er alltid synlig – på mindre
avlange skjermer zoomes det ut, og ekstra høyde blir til himmel. Spillet ser
derfor likt ut og er like rettferdig på alle skjermer.

## Brukergrensesnitt (`src/ui`)

HUD-en er vanlig DOM lagt rundt canvaset – tilgjengelig, lett å style med CSS,
og uavhengig av tegnemotoren. Den består av små deler (`ui/hud/`), som hver
implementerer `HudPart`: bygg DOM én gang, oppdater i `update(world)`.

All tekst i grensesnittet ligger i `ui/strings.ts`. Navn og beskrivelser på
innhold ligger sammen med innholdet.

## Datamotstanderen (`src/ai`)

KI-en er et helt vanlig `System` som bruker kommandoene i `sim/commands.ts`.
Den kan ikke jukse utover inntektsfaktoren i vanskelighetsprofilen
(`ai/profiles.ts`). Logikken er bevisst enkel: velg noe å kjøpe (vektet
tilfeldig), spar til det, kjøp, velg på nytt – pluss nødreaksjon ved angrep og
bruk av spesialevnen mot store flokker. Den leser alle valg fra gjeldende epoke
og trenger ingen endringer når nytt innhold kommer til.

## Appskallet (`src/game`)

- `GameSession` setter sammen én kamp: simulering + kontrollere. En menneskelig
  side har rett og slett ingen kontroller. Nye spillmoduser er nye måter å sette
  sammen en økt på.
- `App` eier siden, spilløkka og gjeldende kamp, og bytter mellom meny, spill,
  pause og resultat. Det er det eneste stedet der simulering, tegning, input og
  UI møtes. Bak hovedmenyen går en demokamp mellom to datamotstandere.

## Testing

- `tests/` dekker spillogikken: kommandoer, bevegelse, kamp, tårn, evner, epoke­
  skifte, seier, KI og innholdsvalidering. Testene bruker det ekte innholdet og
  kjører en hel kamp på millisekunder.
- `tests/helpers.ts` har en liten test-epoke, slik at epokeskifte er testet selv
  om spillet foreløpig bare har én ekte epoke.
- `npm run balance` er et verktøy, ikke en test: det viser hvordan en endring i
  tall påvirker kamplengde og vinnersjanser.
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

## Naturlige neste steg

Arkitekturen har klare fester for disse; ingen av dem krever omskriving:

- **Flere epoker** – nye mapper under `content/eras/` (epokeskifte er ferdig og testet).
- **Lyd** – en lytter på `world.events`, slik `Effects` er det.
- **Lagring** – `World` er ren data og kan serialiseres.
- **Flere spillmoduser** – nye varianter av `GameSession`.
- **Bildebasert grafikk** – en `UnitArt.draw` kan like gjerne kopiere fra et sprite-ark.
- **Flere språk** – bytt ut `ui/strings.ts` og tekstene i innholdet.
