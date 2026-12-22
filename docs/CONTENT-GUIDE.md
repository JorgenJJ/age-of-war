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
| Liv, skade, fart osv. for en enhet       | `src/content/eras/<epoke>/units.ts`     |
| Tårn og prosjektiler                     | `src/content/eras/<epoke>/turrets.ts`   |
| Spesialevnen                             | `src/content/eras/<epoke>/abilities.ts` |
| Leirens liv, erfaring for neste epoke    | `src/content/eras/<epoke>/index.ts`     |
| Startgull, inntekt, bølger, leir, nivåer | `src/config/balance.ts`                 |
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

## Ny spesialevne

**Med en eksisterende effekt** (f.eks. en ny «flokk» med andre tall): lag en
`AbilityDef` med `effect: 'stampede'` og egne `params`, pek epokens `ability` på
den, og lag en `AbilityArt` (ikon + tegning i verden) i `art/`.

**Med ny oppførsel:**

1. Lag `src/sim/abilities/<navn>.ts` som implementerer `AbilityEffect`:

   ```ts
   export interface MeteorParams {
     damage: number;
     count: number;
   }
   export interface MeteorState {
     nextIn: number;
     left: number;
   }

   export const meteorEffect: AbilityEffect<MeteorParams, MeteorState> = {
     start: (world, team, params) => ({ nextIn: 0, left: params.count }),
     update(world, active, dt) {
       // Endre verden (bruk damageTarget fra ../combat). Returner true når ferdig.
       return active.state.left <= 0;
     },
   };
   ```

2. Registrer den i `src/sim/abilities/index.ts`:
   `abilityEffects.register('meteor', meteorEffect);`
3. Lag `AbilityDef` med `effect: 'meteor'` og en `AbilityArt` som tegner den.
   Tegningen får evnens `state`, så den kan vise nøyaktig det som skjer.

Bruk `world.rng` hvis effekten trenger tilfeldighet – aldri `Math.random()`.

## Ny epoke

1. Kopier `src/content/eras/stone-age/` til en ny mappe, f.eks. `bronze-age/`.
2. Gi alt nye id-er og tall. I `index.ts`: ny `EraDef` (`id`, `name`, `baseHp`,
   `buildings`, `evolveXp` …) og en `ContentPack`.
3. Lag tegningene i `art/`. En epoke trenger i tillegg til bygninger, enheter
   og tårn:
   - `bases: { [era.id]: … }` – leiren. Den må tegne en plattform ved hver høyde
     i `pose.platformHeights`, så tårnene har noe å stå på.
   - `backgrounds: { [era.id]: … }` – landskapet (vises for spillerens epoke).
4. Plugg inn pakken to steder:
   - `src/content/index.ts` → `CONTENT_PACKS` (rekkefølgen er epoke­rekkefølgen)
   - `src/content/art.ts` → `ART_PACKS`
5. Sett `evolveXp` i _forrige_ epoke til det det skal koste å gå videre.

Det er alt. Epokeskifte (`evolve` i `sim/commands.ts`) finnes og er testet:
knappen «Neste epoke» blir aktiv når spilleren har nok erfaring, leiren beholder
helseprosenten, eksisterende bygninger, enheter og tårn blir stående (gamle
bygninger fortsetter å sende ut sine enheter til spilleren river dem), og KI-en
utvikler seg selv når den kan.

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
- Navn og beskrivelser på enheter, tårn, evner og epoker: `name`/`description`
  i innholdsfilene.
- Vanskelighetsgrader: `name` i `src/ai/profiles.ts`.
- Appnavn og beskrivelse: `src/config/app.ts`.
