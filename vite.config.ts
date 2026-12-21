import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { APP } from './src/config/app.ts';

/**
 * Build configuration.
 *
 * - `base: './'` keeps every URL relative, so the same build works at a domain
 *   root, in a sub-folder (GitHub Pages) and from `vite preview`.
 * - `vite-plugin-pwa` generates the web manifest and a Workbox service worker
 *   that precaches the whole app, which is what makes it installable and
 *   playable offline. See docs/PWA.md.
 */
export default defineConfig({
  base: './',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
  },
  build: {
    target: 'es2022',
  },
  plugins: [
    {
      // Injects the app name/description into index.html so they only live in src/config/app.ts.
      name: 'app-meta',
      transformIndexHtml: (html) =>
        html
          .replaceAll('%APP_NAME%', APP.name)
          .replaceAll('%APP_SHORT_NAME%', APP.shortName)
          .replaceAll('%APP_DESCRIPTION%', APP.description)
          .replaceAll('%APP_THEME_COLOR%', APP.themeColor)
          .replaceAll('%APP_LANG%', APP.lang),
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: APP.name,
        short_name: APP.shortName,
        description: APP.description,
        lang: APP.lang,
        theme_color: APP.themeColor,
        background_color: APP.backgroundColor,
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        start_url: './',
        scope: './',
        categories: ['games', 'strategy'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
