# Slekters Gang

Et lett strategispill for mobil og nettleser: to stammer, én slagmark. Tren
krigere, bygg forsvar og knus fiendens leir – og led etter hvert stammen din
gjennom epokene.

![Skjermbilde fra en kamp i steinalderen](docs/screenshot.png)

Spillet er et selvstendig spill i «base mot base»-sjangeren, med eget navn,
egne enheter og egen grafikk. _Slekters Gang_ er en arbeidstittel som kan
byttes på ett sted (`src/config/app.ts`).

**Status:** første spillbare versjon. Én epoke (steinalderen) med tre enheter,
to forsvarsverk, én spesialevne og en datamotstander i tre vanskelighetsgrader.
Kodebasen er lagt opp for at flere epoker kan legges til som rent innhold.

- Installerbar **PWA** som virker uten nett
- Ingen bildefiler og ingen kjøretidsavhengigheter – rundt 25 kB JavaScript (gzip)
- All grafikk tegnes av kode (Canvas 2D)

## Kom i gang

Krever Node.js 20.19 eller nyere.

```bash
npm install
npm run dev        # utviklingsserver på http://localhost:5173
```

| Kommando          | Hva den gjør                                                       |
| ----------------- | ------------------------------------------------------------------ |
| `npm run dev`     | Utviklingsserver med umiddelbar oppdatering                        |
| `npm run build`   | Typesjekk + produksjonsbygg til `dist/` (inkl. service worker)     |
| `npm run preview` | Server `dist/` lokalt – brukes for å teste PWA/offline             |
| `npm run check`   | Typesjekk, lint og tester (det samme som CI kjører)                |
| `npm test`        | Enhetstester for spillogikken                                      |
| `npm run balance` | Lar datamotstanderne spille mot hverandre og skriver ut statistikk |
| `npm run icons`   | Lager alle app-ikoner på nytt fra `public/favicon.svg`             |
| `npm run format`  | Formaterer koden med Prettier                                      |

## Spille på telefonen

Spillet publiseres automatisk til GitHub Pages når `main` oppdateres. Det
krever ett engangsvalg i GitHub: **Settings → Pages → Source: GitHub Actions**.
Deretter ligger spillet på `https://<brukernavn>.github.io/age-of-war/`.

- **Android (Chrome):** åpne adressen og trykk «Installer som app» i menyen i spillet.
- **iPhone/iPad (Safari):** åpne adressen, trykk Del-knappen og velg «Legg til på Hjem-skjerm».

Etter installasjon starter spillet i fullskjerm og virker uten nett.
Detaljer, feilsøking og hvordan oppdateringer fungerer står i [docs/PWA.md](docs/PWA.md).

## Styring

| Handling         | Berøring                       | Tastatur / mus                 |
| ---------------- | ------------------------------ | ------------------------------ |
| Se rundt         | Dra i slagmarken               | Dra, rullehjul, piltaster, A/D |
| Hopp til en leir | Trykk på «Deg»/«Fiende» øverst | Klikk samme sted               |
| Tren kriger      | Trykk på krigeren              | `1`–`9`                        |
| Spesialevne      | Trykk på den runde knappen     | Mellomrom                      |
| Pause            | Pauseknappen                   | `P` eller `Esc`                |

## Slik er koden bygget opp

```
src/
  core/      Generelle byggeklosser: spilløkke, hendelsesbuss, register, tilfeldighet
  config/    Appnavn og globale spilleregler (økonomi, banelengde)
  content/   ALT innhold som data: epoker, enheter, tårn, evner – og tegningene deres
  sim/       Spillogikken. Kjører uten nettleser; kjenner ikke til grafikk eller UI
  ai/        Datamotstanderen (bruker de samme kommandoene som spilleren)
  render/    Tegner verdenen på et canvas: kamera, tegne-API, sprite-cache, effekter
  ui/        HUD og menyer (vanlig DOM)
  input/     Kamerastyring
  game/      Limet: appskallet og oppsett av en kamp
  pwa/       Service worker og installasjon
tests/       Enhetstester for spillogikken
scripts/     Utviklerverktøy (balanserapport)
docs/        Dokumentasjon
```

Den viktigste regelen: **`sim/` og `ai/` vet ingenting om skjerm, DOM eller
tegning**, og alt innhold er data. Derfor kan man legge til en enhet uten å røre
spillogikken, bytte ut grafikken uten å røre reglene, og teste alt i Node.

## Dokumentasjon

| Dokument                                       | Innhold                                                         |
| ---------------------------------------------- | --------------------------------------------------------------- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)   | Lagene, dataflyten og begrunnelsen for valgene                  |
| [docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md) | Oppskrifter: ny enhet, nytt tårn, ny evne, ny epoke, ny grafikk |
| [docs/GAME-DESIGN.md](docs/GAME-DESIGN.md)     | Spilleregler, tall, balanse og kjente svakheter                 |
| [docs/PWA.md](docs/PWA.md)                     | Installasjon, offline, publisering og ikoner                    |

Koden er kommentert på engelsk (identifikatorer og kommentarer), mens
dokumentasjonen og all tekst i spillet er på norsk.
