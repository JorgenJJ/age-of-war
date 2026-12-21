import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

/**
 * Generates every PWA icon (favicon, 64/192/512 px, maskable, apple-touch) from
 * the single source drawing in `public/favicon.svg`.
 *
 * Run `npm run icons` after editing the SVG. The generated PNGs are committed,
 * so a normal build does not need this step.
 */
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#2b1d14' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#2b1d14' } },
  },
  images: ['public/favicon.svg'],
});
