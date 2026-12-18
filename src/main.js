import './content/index.js';
import { App } from './app/app.js';
import { loadEngine } from './native/pool.js';
import { $ } from './ui/dom.js';
import { createHud } from './ui/hud.js';
import { createPixelPanel } from './ui/pixelPanel.js';
import { createInput } from './ui/input.js';

async function start() {
  try { await loadEngine(); } catch (e) { console.error(e); document.body.append(Object.assign(document.createElement('p'), { className: 'panel stopped', textContent: 'The pool needs WebAssembly, which this browser does not allow.' })); return; }
  const app = new App($('view'));
  app.start();
  const hud = createHud(app), pixels = createPixelPanel(app); createInput(app, { hud, pixels });
  app.changed();
  if (app.settings.perf) window.app = app; // for scripts/shot.mjs
}
start();
