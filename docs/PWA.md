# PWA, publisering og installasjon

Spillet er en _Progressive Web App_: en vanlig nettside som kan installeres på
hjemskjermen, starter i fullskjerm og virker uten nett.

## Hva som gjør det til en PWA

| Del            | Hvor                                           | Oppgave                                                           |
| -------------- | ---------------------------------------------- | ----------------------------------------------------------------- |
| Web-manifest   | genereres av `vite.config.ts`                  | Navn, ikoner, farger og fullskjerm (stående og liggende)          |
| Service worker | genereres av `vite-plugin-pwa` (Workbox)       | Lagrer alle filer lokalt ved første besøk, og serverer dem derfra |
| Registrering   | `src/pwa/pwa.ts`                               | Starter service workeren og håndterer «Installer»-knappen         |
| Ikoner         | `public/*.png`, laget fra `public/favicon.svg` | Hjemskjerm-ikon, maskerbart ikon, Apple-ikon                      |

Hele spillet er rundt 110 kB og ligger i sin helhet i hurtiglageret etter første
besøk. Det finnes ingen nettverkskall under spilling.

### Oppdateringer

Service workeren er satt opp med `registerType: 'autoUpdate'`. Når en ny versjon
er publisert, lastes den ned i bakgrunnen neste gang spillet åpnes med nett, og
tas i bruk ved neste oppstart. Brukeren trenger ikke gjøre noe. Versjonsnummeret
nederst i hovedmenyen kommer fra `package.json`, så øk `version` der når du vil
kunne se at en oppdatering har kommet fram.

## Publisering til GitHub Pages

Workflowen `.github/workflows/deploy.yml` bygger og publiserer ved hver push til
`main`. Den kjører også typesjekk, lint og tester, og publiserer ikke hvis noe
feiler.

Engangsoppsett:

1. Gå til **Settings → Pages** i GitHub-repoet.
2. Velg **Source: GitHub Actions**.
3. Push til `main` (eller kjør workflowen manuelt under **Actions**).

Spillet havner på `https://<brukernavn>.github.io/<reponavn>/`.

Merk: GitHub Pages for _private_ repoer krever en betalt GitHub-plan. Er repoet
privat og du bruker gratisplanen, må repoet enten gjøres offentlig eller spillet
legges et annet sted (se under).

### Andre verter

Bygget i `dist/` er helt statisk og bruker bare relative adresser
(`base: './'` i `vite.config.ts`). Det kan derfor legges i roten eller i en
undermappe hos hvilken som helst statisk vert (Netlify, Cloudflare Pages, egen
server) uten endringer. Eneste krav er **HTTPS** – uten det får ikke nettlesere
lov til å installere service workeren.

## Installere på telefonen

**Android (Chrome, Edge, Samsung Internet)**

1. Åpne adressen.
2. Trykk **Installer som app** i spillets hovedmeny – eller velg «Installer app» /
   «Legg til på startskjermen» i nettleserens meny.

**iPhone og iPad (Safari)**

1. Åpne adressen i Safari.
2. Trykk Del-knappen og velg **Legg til på Hjem-skjerm**.

iOS har ingen installasjonsdialog som nettsider kan åpne selv, så spillet viser
i stedet en kort forklaring i menyen.

Spillet kan spilles både stående og liggende, og følger telefonens retning:
slagmarken ligger øverst og byggingen nederst i begge.

**Velge retning selv.** I hovedmenyen kan retningen settes til _Auto_,
_Stående_ eller _Liggende_ (valget huskes). Hva som da skjer, avhenger av
enheten:

- **Android, installert app:** skjermen låses til valgt retning.
- **iPhone/iPad, og Android i nettleseren:** nettsider får ikke låse skjermen
  der. Spillet tegnes i stedet rotert, så du snur telefonen selv. Har telefonen
  automatisk rotasjon på, og du snur den til valgt retning, tegnes spillet
  vanlig igjen.
- **PC/Mac:** spillet vises i valgt fasong midt i vinduet.

Manifestet sier `orientation: 'any'`, så den installerte appen starter i den
retningen telefonen holdes.

**PC/Mac (Chrome, Edge):** installer-ikonet i adressefeltet, eller knappen i menyen.

## Teste lokalt

Service workeren er bare aktiv i produksjonsbygg, så bruk forhåndsvisningen:

```bash
npm run build
npm run preview            # http://localhost:4173
```

- Chrome DevTools → **Application** viser manifestet, service workeren og lageret.
- Huk av **Offline** under _Network_ og last siden på nytt for å teste uten nett.
- Test i en undermappe, slik GitHub Pages serverer: `npx vite preview --base /age-of-war/`.
- For å teste på en ekte telefon før publisering: `npm run preview -- --host` og åpne
  PC-ens IP-adresse fra telefonen. Spillet virker da, men _installasjon_ krever
  HTTPS og fungerer først fra den publiserte adressen.

## Endre ikon, navn og farger

- **Ikon:** rediger `public/favicon.svg` og kjør `npm run icons`. Det lager alle
  PNG-størrelsene på nytt (oppsett i `pwa-assets.config.ts`).
- **Navn og beskrivelse:** `src/config/app.ts`. Brukes av menyen, `index.html`
  og manifestet.
- **Farger på oppstartsskjerm og statuslinje:** `themeColor`/`backgroundColor`
  i `src/config/app.ts` (hold dem like `--color-bg` i `src/styles/main.css`).

## Feilsøking

| Problem                                | Vanlig årsak                                                                  |
| -------------------------------------- | ----------------------------------------------------------------------------- |
| Ingen «Installer»-knapp                | Allerede installert, ikke HTTPS, eller nettleseren støtter det ikke (iOS)     |
| Gammel versjon vises                   | Lukk appen helt og åpne den igjen med nett; oppdateringen tas ved neste start |
| Blank side i undermappe                | Sjekk at `base` fortsatt er `'./'` i `vite.config.ts`                         |
| Publiseringen feiler i steget «deploy» | Pages er ikke slått på med «GitHub Actions» som kilde                         |
