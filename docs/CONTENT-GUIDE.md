# Innholdsguide

Oppskrifter for de vanligste endringene. Les gjerne
[ARCHITECTURE.md](ARCHITECTURE.md) først for helheten.

Felles for alle oppskriftene:

- Avstander er i _verdensenheter_, tid i sekunder, fart i enheter per sekund.
  Til sammenlikning er en kriger ca. 36 enheter høy, og det er ca. 760 enheter
  mellom leirene.
- Kjør `npm run check` etterpå. Innholdet valideres ved oppstart, så en feil id
  gir en tydelig feilmelding.
- Har du endret tall, kjør `npm run balance` for å se virkningen.

## Endre tall (balanse)

| Hva                                      | Hvor                                    |
| ---------------------------------------- | --------------------------------------- |
| Pris på en bygning, hva den sender ut    | `src/content/eras/<epoke>/buildings.ts` |
| Utstyr: pris og hvilken enhet det gir    | `src/content/eras/<epoke>/buildings.ts` |
| Liv, skade, fart osv. for en enhet       | `src/content/eras/<epoke>/units.ts`     |
| Tårn og prosjektiler                     | `src/content/eras/<epoke>/turrets.ts`   |
| Leirens liv, erfaring for neste epoke    | `src/content/eras/<epoke>/index.ts`     |
| Murens liv, hvilke tårn som følger med   | `src/content/eras/<epoke>/index.ts`     |
| Startgull, inntekt, bølger, leir, nivåer | `src/config/balance.ts`                 |
| Banelengde, utpostens plass, opptrapping | `src/config/balance.ts`                 |
| Datamotstanderens styrke                 | `src/ai/profiles.ts`                    |

Alle feltene er forklart der typene er definert (`src/content/types.ts` og
`src/config/balance.ts`).

## Ny enhet (og bygningen som sender den ut)

Enheter kommer bare inn i spillet gjennom en bygning, så en ny enhet er to små
definisjoner.

**1. Beskriv enheten** i epokens `units.ts`, og legg den i lista nederst:

```ts
export const wolfRunner: UnitDef = {
  id: 'wolf-runner',
  name: 'Ulveløper',
  description: 'Rask, men tåler lite.',
  maxHp: 55,
  speed: 80, // en bølge går i tempoet til sin tregeste enhet
  radius: 12, // halve bredden (treffområde og hvor nær fiender kommer)
  height: 30, // der prosjektiler treffer og helsebaren henger
  attack: { kind: 'melee', damage: 10, range: 12, cooldown: 0.7, windup: 0.25 },
  bounty: { gold: 6, xp: 24 },
};

export const stoneAgeUnits: readonly UnitDef[] = [
  spearHunter,
  rockThrower,
  mammothRider,
  wolfRunner,
];
```

For en avstandsenhet brukes `kind: 'ranged'` og `projectile: '<prosjektil-id>'`.
En nærkampenhet kan få `cleave: <avstand>` for et feiende slag som treffer alle
fiender så nær målet.

**… og bygningen** i `buildings.ts`, også den i lista nederst:

```ts
export const wolfDen: BuildingDef = {
  id: 'wolf-den',
  name: 'Ulvehi',
  description: 'Sender ut en ulveløper i hver bølge.',
  cost: 160,
  unit: wolfRunner.id,
  // count: 2,  // valgfritt: flere enheter per bølge
};

export const stoneAgeBuildings: readonly BuildingDef[] = [
  huntersHut,
  throwersCamp,
  mammothPen,
  wolfDen,
];
```

Nå finnes begge deler allerede i spillet: bygningen får knapp i byggefeltet,
KI-en kan velge den, og både bygning og enhet tegnes som rosa plassholdere til
de har fått grafikk.

**2. Tegn den** i `art/units.ts`:

```ts
export const wolfRunnerArt: UnitArt = {
  strideLength: 30, // avstand per hele gangsyklus – tilpass til beinbevegelsen
  draw(ctx, pose) {
    // Origo er på bakken mellom føttene. +x er framover, opp er negativ y.
    // pose.walk    – gangfase i radianer
    // pose.attack  – 0..1 gjennom angrepet, pose.attackHitAt er trefføyeblikket
    // pose.death   – 0..1 gjennom dødsanimasjonen
    // pose.palette – lagfarger (bruk dem, så ser man forskjell på lagene)
  },
};
```

Hjelpere som sparer arbeid:

- `drawCaveman(ctx, pose, kit)` i `art/caveman.ts` tegner en hel animert figur.
  Du oppgir bare hvor hendene er og hva de holder (se `spearKit` og `throwerKit`).
- `withDeathAnimation` og `strikeCurve` (samme fil) gir lik død og like slag for alle.
- `limb`, `circle`, `ellipse`, `polygon`, `groundShadow` i `src/render/draw.ts`.

**3. Koble tegningen til enheten** i `art/index.ts`:

```ts
units: {
  // …
  [wolfRunner.id]: wolfRunnerArt,
},
```

Stikker tegningen langt utenfor kroppen (langt våpen, vinger), sett
`bounds` på `UnitArt`-objektet, ellers kan sprite-cachen klippe den.

**4. Tegn bygningen** i `art/buildings.ts` og registrer den under `buildings`
i `art/index.ts`:

```ts
export const wolfDenArt: BuildingArt = (ctx, pose) => {
  // Origo er på bakken midt på byggeplassen; inngangen vender mot +x.
  // Hold deg innenfor ca. 44 × 50 enheter.
  // pose.level   – nivået (nivåmerket tegnes av Renderer, ikke her)
  // pose.palette – lagfarger, f.eks. til en vimpel
};
```

Byggeknappen og ruta i byggefeltet viser _enheten_ bygningen sender ut, så
spilleren ser formasjonen sin. Bygningstegningen brukes i leiren på slagmarken.

## Nytt tårn

1. Legg til en `TurretDef` i `turrets.ts` og i lista `stoneAgeTurrets`.
2. Trenger det et nytt prosjektil, legg en `ProjectileDef` i
   `stoneAgeProjectiles`. `arc` styrer bue­høyden, `splashRadius` gir flateskade.
3. Tegn en `TurretArt` (og eventuelt `ProjectileArt`) i `art/turrets.ts`.
   Origo er midt på plattformen tårnet står på. `pose.sinceShot` og
   `pose.reload` driver rekyl- og ladeanimasjon.
4. Registrer dem under `turrets` og `projectiles` i `art/index.ts`.

Lista `stoneAgeTurrets` er det spilleren kan **kjøpe**. Tårn som følger med
banen (se under) står bare i `stoneAgeTurretDefs`, som er alt epoken definerer.

## Forsvarsverkene: tårnet på leiren og utposten

Begge sider starter med et tårn på leiren og en utpost – mur med tårn – ute på
banen. Hva de er, bestemmer epoken i `index.ts`:

```ts
export const stoneAge: EraDef = {
  // …
  baseTower: chiefsTower.id, // tårnet på leiren
  outpost: { hp: 1300, tower: outpostTower.id }, // murens liv og tårnet bak den
};
```

- Tårnene er vanlige `TurretDef`-er med `cost: 0`. Feltet **`bountyShare`** (0–1)
  sier hvor stor del av gulldusøren siden får når _dette_ våpenet feller en
  fiende; uten feltet gis full dusør. Erfaringen kuttes aldri.
- Utelater en epoke `baseTower` eller `outpost`, får den ikke det forsvarsverket.
- **Hvor** ting står, er felles for alle epoker og ligger i `balance.ts`:
  `outpost.distance` (hvor langt foran leiren muren står), `outpost.tower` og
  `baseTowerMount` (hvor våpnene sitter), og `worldWidth` (banens lengde).
- `fortifications: false` gir en åpen bane uten noe av dette – nyttig i tester
  og forsøk: `new Simulation({ content, config: { fortifications: false } })`.

Tegningene:

- Tårnvåpnene tegnes som andre tårn (`TurretArt` under `turrets` i
  `art/index.ts`), med origo der våpenet står.
- Leiren (`BaseArt`) får `pose.tower` – stedet tårnet står – og bør tegne noe
  under det.
- Utposten er en `OutpostArt` under `outposts: { [era.id]: … }` med to
  funksjoner: `tower(ctx, pose)` tegner tårnet (plattformen skal være ved
  `pose.towerX`, `pose.towerHeight` over bakken), og `wall(ctx, pose)` tegner
  _ett_ murstykke – den kalles én gang per stykke med `pose.index` og
  `pose.count`. Begge får `pose.health` (1 = hel, 0 = ruin) og bør vise skadene;
  ved 0 tegnes ruinen. Se `art/outpost.ts`.

## Nytt utstyr til en bygning

Utstyr er et engangskjøp som får bygningen til å sende ut en _annen enhet_ fra
neste bølge. Derfor er oppskriften nesten den samme som for en ny enhet:

1. **Lag den utstyrte varianten** i `units.ts`. Bygg på originalen og endre bare
   det utstyret gjør – og gi den ny `id` og nytt navn:

   ```ts
   export const clubHunter: UnitDef = {
     ...spearHunter,
     id: 'club-hunter',
     name: 'Klubbejeger',
     description: 'Jeger med beinklubbe. Slår hardere.',
     attack: { ...spearHunter.attack, damage: 23 },
     bounty: { gold: 6, xp: 24 }, // sterkere enheter bør gi mer når de faller
   };
   ```

   Husk å legge den i lista nederst i fila.

2. **Pek på den fra bygningen:**

   ```ts
   equipment: {
     name: 'Beinklubbe',
     effect: '+50 % skade', // kort – står på knappen
     description: 'Jegerne bytter spydet mot en tung beinklubbe.',
     cost: 60,
     unit: clubHunter.id,
   },
   ```

3. **Tegn varianten** og registrer den under `units` i `art/index.ts`. Utstyret
   skal synes på figuren. Del tegnekoden med originalen: for mennesker holder
   det oftest med et nytt `CavemanKit` (se `clubKit` og `sackKit` i
   `art/units.ts`); `drawBack` tegner noe bak kroppen, f.eks. en sekk.

Bygningen i leiren får av seg selv et lite merke med bildet av den nye enheten,
knappen i byggefeltet lages automatisk, og KI-en kjøper utstyret når den synes
det lønner seg. En bygning kan ha ett utstyr. Utstyr og nivåer virker sammen.

Sjekk prisen med en duell mellom to leire med like mye gull – f.eks. utstyrte
bygninger mot oppgraderte. Som tommelfingerregel bør utstyr gi omtrent det
samme som et nivå koster.

## Enheter som kan noe mer

Tre valgfrie felt i `UnitDef` gir en enhet en egenskap. De kan brukes på en
vanlig enhet eller på en utstyrt variant.

```ts
flying: { altitude: 56 },  // svever så høyt over bakken
skirmish: { follow: 16 },  // angriper mens den går, og holder seg så tett bak fronten
leaves: groundedRider.id,  // denne enheten oppstår der enheten dør
```

- **`flying`**: bare avstandsangrep (enheter og tårn) kan treffe den;
  nærkampenheter går under. Sett `cycleSeconds` på tegningen (`UnitArt`), så
  slår vingene også når enheten står stille i lufta, og tegn rundt origo –
  `Renderer` løfter figuren og legger skyggen på bakken. Flygere bør ha et
  avstandsangrep selv, ellers kan de ikke gjøre noe.
- **`skirmish`**: enheten står ikke stille mens den angriper. Med egne
  bakkeenheter foran seg rykker den fram til `follow` bak den nærmeste av dem;
  alene stopper den på full rekkevidde som alle andre.
- **`leaves`**: erstatteren arver sted, rad, bølge og nivå. Var den døde i
  lufta, faller erstatteren ned og kan ikke gjøre noe før den har landet
  (`pose.altitude` er over 0 imens, så tegningen kan vise fallet).

## Ny epoke

1. Kopier `src/content/eras/stone-age/` til en ny mappe, f.eks. `bronze-age/`.
2. Gi alt nye id-er og tall. I `index.ts`: ny `EraDef` (`id`, `name`, `baseHp`,
   `buildings`, `evolveXp` …) og en `ContentPack`.
3. Lag tegningene i `art/`. En epoke trenger i tillegg til bygninger, enheter
   og tårn:
   - `bases: { [era.id]: … }` – leiren. Den må tegne en plattform ved hver høyde
     i `pose.platformHeights`, så tårnene har noe å stå på.
   - `outposts: { [era.id]: … }` – utposten, hvis epoken har en (se
     «Forsvarsverkene»).
   - `backgrounds: { [era.id]: … }` – landskapet (vises for spillerens epoke).
4. Plugg inn pakken to steder:
   - `src/content/index.ts` → `CONTENT_PACKS` (rekkefølgen er epoke­rekkefølgen)
   - `src/content/art.ts` → `ART_PACKS`
5. Sett `evolveXp` i _forrige_ epoke til det det skal koste å gå videre.

Det er alt. Epokeskifte (`evolve` i `sim/commands.ts`) finnes og er testet:
knappen «Neste epoke» blir aktiv når spilleren har nok erfaring, leiren beholder
helseprosenten, eksisterende bygninger, enheter og kjøpte tårn blir stående (gamle
bygninger fortsetter å sende ut sine enheter til spilleren river dem), og KI-en
utvikler seg selv når den kan. Tårnet på leiren byttes til den nye epokens. En
utpost som står, får den nye epokens tårn og mur (med samme helseprosent); en
som har falt, bygges ikke opp igjen. Alle bygninger går tilbake til nivå 1 og mister
utstyret sitt – oppgraderinger må kjøpes på nytt i hver epoke.

## Ny spillmekanikk (system)

```ts
// src/sim/systems/regeneration.ts
export const regenerationSystem: System = {
  name: 'regeneration',
  update(world, dt) {
    for (const unit of world.units) {
      if (unit.state !== 'dying') unit.hp = Math.min(unit.maxHp, unit.hp + 1 * dt);
    }
  },
};
```

Legg det inn i `defaultSystems()` i `src/sim/Simulation.ts` på riktig sted i
rekkefølgen. Trenger mekanikken ny tilstand, legg feltet til i `World`, `Side`
eller `Unit` i `src/sim/world.ts`. Trenger den nye data per enhet, legg et
(valgfritt) felt til i `UnitDef`.

Skal noe utenfor simuleringen reagere (grafikk, lyd), legg en hendelse til i
`src/sim/events.ts` og send den med `world.events.emit(...)`.

## Ny handling for spilleren (kommando)

Legg en funksjon i `src/sim/commands.ts` etter samme mønster som de andre:
valider, returner `fail('<grunn>')` eller utfør og returner `OK`. Nye grunner
legges i `CommandFailure`, med en forklarende tekst i `FAILURE_MESSAGES`
(`src/ui/strings.ts`). Kall den fra HUD-en via `context.issue(() => …)`, og –
hvis KI-en skal bruke den – fra `src/ai/AiController.ts`.

## Endre leiren, bølgene eller nivåene

Alt dette er tall i `src/config/balance.ts`:

- `camp.rows` / `camp.columns` – størrelsen på leiren. Byggefeltet, tegningen av
  leiren og KI-en følger med av seg selv. (Flere rader enn tre trenger mer plass
  på bakken: se `GROUND_DEPTH` og `rowDepth` i `src/render/layout.ts`.)
- `waveInterval`, `firstWaveDelay`, `formationSpacing` – rytmen og oppstillingen.
- `escalation` – fra hvilken bølge krigerne begynner å bli sterkere, og hvor
  mye per bølge. `perWave: 0` slår det av.
- `worldWidth`, `outpost.distance` – banens lengde og hvor muren står. Endrer du
  lengden, må marsjfart og `waveInterval` følge med: rekker ikke de som vinner et
  slag fram til fiendens byggverk før neste bølge kommer ut, låser kampen seg
  (se «Balanse» i `GAME-DESIGN.md`).
- `buildingMaxLevel`, `upgradeCostFactor`, `levelBonus` – oppgraderingene.

En kamp kan også få egne regler uten å endre standarden:
`new Simulation({ content, config: { waveInterval: 15 } })`.

## Ny HUD-del

Lag en funksjon som returnerer en `HudPart` (`src/ui/hud/types.ts`):
bygg DOM-en én gang, og oppdater den i `update(world)`. Monter den i
`src/ui/hud/Hud.ts`. `update` kjøres hvert bilde, så bruk `setText`/`setClass`
fra `src/ui/dom.ts`, som bare rører DOM når noe faktisk er endret. Stil legges
i `src/styles/main.css`.

## Bytte ut grafikken

- **Én tegning:** bytt funksjonen som er registrert for id-en i epokens `art/index.ts`.
- **Hele uttrykket:** lag et nytt sett `ArtPack`-er og bytt lista i `src/content/art.ts`.
  Spillogikken berøres ikke.
- **Bilder i stedet for kode:** en `UnitArt.draw` kan kalle `ctx.drawImage(...)` fra et
  sprite-ark og velge rute ut fra `pose`. Bildene må da lastes før kampen starter
  (og legges til i `globPatterns` i `vite.config.ts` om de har et nytt filformat).
- **Lagfarger:** `TEAM_PALETTES` i `src/render/art.ts`.
- **Farger og utseende på HUD/menyer:** variablene øverst i `src/styles/main.css`.

Tips mens du tegner: skriv `__app.renderer.useSpriteCache = false` i konsollen,
så tegnes enhetene direkte med full animasjon (også hvilepusten, som cachen
hopper over).

## Ny vanskelighetsgrad

Legg en profil til i `AI_PROFILES` og navnet i typen `AiDifficulty`
(`src/ai/profiles.ts`). Menyen viser den automatisk.

## Nytt språk / endre tekster

- Grensesnitt: `src/ui/strings.ts`.
- Navn og beskrivelser på bygninger, enheter, utstyr, tårn og epoker: `name`/`description`
  i innholdsfilene.
- Vanskelighetsgrader: `name` i `src/ai/profiles.ts`.
- Appnavn og beskrivelse: `src/config/app.ts`.
