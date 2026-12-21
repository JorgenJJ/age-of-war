import './styles/main.css';
import { App } from './game/App';
import { initPwa } from './pwa/pwa';

/**
 * Entry point. Everything interesting starts in `App` (src/game/App.ts);
 * docs/ARCHITECTURE.md explains how the pieces fit together.
 */
const root = document.getElementById('app');
if (!root) throw new Error('Missing #app element.');

initPwa();
new App(root).start();
