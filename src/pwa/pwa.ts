import { registerSW } from 'virtual:pwa-register';

/**
 * Progressive Web App glue: service worker registration and the "install"
 * prompt. See docs/PWA.md for the full picture.
 */

/** The non-standard event Chromium fires when the app can be installed. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let installEvent: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

/**
 * Registers the service worker that caches the game for offline play.
 * With `registerType: 'autoUpdate'` a new version is fetched in the background
 * and takes over on the next start — no update button needed.
 */
export function initPwa(): void {
  if (import.meta.env.PROD) registerSW({ immediate: true });

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // Keep the event so we can show our own button.
    installEvent = event as BeforeInstallPromptEvent;
    listeners.forEach((listener) => listener());
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    listeners.forEach((listener) => listener());
  });
}

/** Calls `listener` whenever installability changes. */
export function onInstallAvailabilityChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True when the browser has offered an install prompt we can trigger. */
export function canInstall(): boolean {
  return installEvent !== null;
}

/** Shows the browser's install dialog. Resolves to true if the user accepted. */
export async function promptInstall(): Promise<boolean> {
  if (!installEvent) return false;
  const event = installEvent;
  installEvent = null;
  await event.prompt();
  const choice = await event.userChoice;
  listeners.forEach((listener) => listener());
  return choice.outcome === 'accepted';
}

/** True when running as an installed app (home-screen icon) rather than in a browser tab. */
export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iOS has no install prompt; users must use Share → Add to Home Screen. */
export function isIos(): boolean {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}
