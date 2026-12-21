/**
 * App-level metadata. This is the single place where the game's name lives —
 * it is read by the UI, the HTML template and the PWA manifest
 * (see `vite.config.ts`), so renaming the game is a one-line change.
 *
 * This module must stay free of browser APIs because the Vite config imports it
 * from Node.
 */
export const APP = {
  /** Full display name (working title). */
  name: 'Slekters Gang',
  /** Short name shown under the home-screen icon (keep it <= 12 characters). */
  shortName: 'Slekters Gang',
  /** One-line description used in the manifest and the HTML meta tag. */
  description: 'Led stammen din gjennom epokene i et lett strategispill for mobil og nettleser.',
  /** Browser / splash-screen colours. Keep in sync with `--color-bg` in main.css. */
  themeColor: '#2b1d14',
  backgroundColor: '#2b1d14',
  /** UI language, used for the `lang` attribute. */
  lang: 'nb',
} as const;
