// The LEDs of the page are the panel's: the engine in the page (WebAssembly) fills them with the code that fills them on the device, and the page
// puts them on its canvas as they are. Compared here with the same engine compiled for this computer as a panel (native/src/host.cpp).
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';
import { installCanvas, canvas } from './helpers/canvas.mjs';
import '../src/content/index.js';
import device from '../native/pool.config.mjs';
import { EnginePool, loadEngine } from '../src/native/pool.js';
import { LedPanel } from '../src/render/ledPanel.js';
import { makePool } from '../src/qa/run.js';

const SOURCES = ['behaviors', 'systems', 'world', 'chain', 'parts', 'plants', 'relations', 'kit', 'canvas', 'render', 'saves', 'pool_api', 'host'], unit = device.view / Math.min(device.width, device.height);
let dir, host, none = false;
before(async () => {
  installCanvas(); await loadEngine();
  try { execFileSync('g++', ['--version'], { stdio: 'pipe' }); } catch { none = true; return; }
  if (!existsSync(join(root, 'native/gen/data.h'))) throw new Error('native/gen/data.h is missing: run `npm run native` once.');
  dir = mkdtempSync(join(tmpdir(), 'pool-leds-')); host = join(dir, 'host');
  execFileSync('g++', ['-O2', '-std=c++17', '-I' + join(root, 'native/src'), '-o', host, ...SOURCES.map(f => join(root, 'native/src', f + '.cpp'))], { stdio: 'pipe' });
});
after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });
/** A pool of the panel's size in the page's engine. */
const panelPool = area => { const pool = makePool({ area, seed: 3 }); pool.detail(unit); pool.resize(pool.w, pool.h); pool.populate(); return pool; };

// The area as it opens, with three animals put where we say: floor, light, plants, shadows and animals are all in the picture. The two programs
// live differently from the first step on (the page's has room for more animals, food and plants), so a pool that has run cannot be compared.
// On this computer every byte is the same. The limits leave room for a sine that another compiler rounds the other way.
for (const [area, ...animals] of [['pond', 'koi', 'minnow', 'pike'], ['reef', 'manta', 'clownfish', 'turtle'], ['deepsea', 'anglerfish', 'giantsquid', 'lanternfish'], ['neon', 'koi', 'minnow', 'eel']]) {
  it(`${area}: the page's engine fills ${device.width}x${device.height} LEDs as the panel's does`, t => {
    if (none) return t.skip('no g++'); if (!device.areas.includes(area)) return t.skip('not on the panel');
    const pool = panelPool(area), put = animals.map((id, i) => [id, 40 + i * 50, 50 + i * 40, i * 2.1]), out = join(dir, area + '.rgb'); pool.e.empty(); pool.e.seed(77); // the dice of `host still`
    for (const [id, x, y, h] of put) assert.ok(pool.e.put(pool.ids.indexOf(id), x, y, h, .5) > 0, id);
    // the host takes the brightness of the floor rounded to 1/256 from its tables; a panel and the page cut it off, which is one step less
    const l = pool.leds({ vivid: device.vivid !== false, floor: Math.round(device.floor * 256) / 256 + 1e-4 }), page = Uint8Array.from(l.data).filter((v, i) => i % 4 < 3); // the page's engine adds a fourth byte for a canvas
    execFileSync(host, ['still', area, out, ...put.flat().map(String)]); const panel = readFileSync(out);
    assert.deepEqual([l.cols, l.rows, page.length], [device.width, device.height, panel.length]);
    let off = 0, worst = 0, lit = 0; for (let i = 0; i < page.length; i++) { const d = Math.abs(page[i] - panel[i]); off += d > 0; worst = Math.max(worst, d); lit += page[i] > 40; }
    t.diagnostic(`${off} of ${page.length} bytes differ, by ${worst} at most`); assert.ok(worst <= 2 && off <= page.length * .03, `${off} bytes differ, by up to ${worst}`); assert.ok(lit > 50, 'the picture is not dark');
  });
}

it('the page shows the LEDs of the engine as they are, one pixel each, as dots and smooth', () => {
  const pool = panelPool('reef'); for (let i = 0; i < 90; i++) pool.step(1 / 30); const want = Uint8Array.from(pool.leds({ vivid: true, floor: .6 }).data), W = device.width, H = device.height;
  const watch = (c, name, fn) => Object.create(c, { [name]: { value: fn } }); // the stand-in for a canvas keeps no pixels: look at what it is given
  for (const on of [true, false]) {
    const cv = canvas(on ? W * 12 : W, on ? H * 12 : H), view = { panel: { cols: W, rows: H, s: 12, x: 0, y: 0, unit }, quality: 1, full: true, unit, k: 1 / unit, ox: 0, oy: 0, canvas: cv, ctx: cv.getContext('2d') }, led = new LedPanel(view); led.layout({ on, shape: 'plain', gap: 0 });
    let put = null, drawn = null; const take = (image, x, y) => { put = { image, x, y }; }, draw = (from, ...at) => { drawn = { from, at, alpha: view.ctx.globalAlpha, filter: view.ctx.filter, mode: view.ctx.globalCompositeOperation }; };
    led.nowCtx = watch(led.nowCtx, 'putImageData', take); view.ctx = watch(view.ctx, 'putImageData', take); view.ctx = watch(view.ctx, 'drawImage', draw);
    led.show(pool.leds({ vivid: true, floor: .6 }), pool.time); led.present();
    assert.deepEqual([put.x + 0, put.y + 0, put.image.width, put.image.height], [0, 0, W, H]); assert.deepEqual(Uint8Array.from(put.image.data), want, 'every LED as the engine made it');
    // as dots the small picture is scaled up with nothing blended in and no color changed; smooth it is on the canvas already, a pixel for each LED
    if (on) assert.deepEqual(drawn, { from: led.now, at: [0, 0, W * 12, H * 12], alpha: 1, filter: 'none', mode: 'source-over' }); else assert.equal(drawn, null);
  }
});
it('with smooth motion every LED goes part of the way to its new color, and arrives', () => {
  const pool = panelPool('reef'), copy = o => Uint8Array.from(pool.leds({ vivid: true, floor: .6, ...o }).data), run = n => { for (let i = 0; i < n; i++) pool.step(1 / 30); };
  run(30); const from = copy({ glide: .5 }); run(45); const half = copy({ glide: .5 }), to = copy({ glide: 1 }); let moved = 0;
  for (let i = 0; i < to.length; i++) { const d = to[i] - from[i]; if (Math.abs(d) < 8) continue; moved++; assert.ok(Math.abs(half[i] - (from[i] + d / 2)) <= 1, `byte ${i}: ${from[i]}, ${half[i]}, ${to[i]}`); }
  assert.ok(moved > 100, `${moved} bytes changed`); copy({ glide: .5 }); let last; for (let i = 0; i < 40; i++) last = copy({ glide: .5 }); assert.deepEqual(last, to, 'it arrives');
});
it('a picture is the same again, and smooth motion or other colors do not change the pool', () => {
  const a = panelPool('pond'), b = panelPool('pond'), run = (p, look) => { for (let i = 0; i < 120; i++) { p.step(1 / 30); if (look) p.leds({ smooth: i % 2 === 0, vivid: i % 3 === 0, glide: i % 5 ? 1 : .3 }); } return Uint8Array.from(p.leds({ vivid: true, floor: .6 }).data); };
  assert.deepEqual(run(a, false), run(b, true));
});
it('gets as many LEDs as the panel has, whatever their size', () => {
  const pool = new EnginePool(5); for (const [cols, rows, view] of [[78, 78, 180], [96, 54, 700], [33, 47, 123]]) { const u = view / Math.min(cols, rows); pool.detail(u); pool.resize(cols * u, rows * u); assert.deepEqual([pool.e.cols(), pool.e.rows()], [cols, rows], `${cols}x${rows}`); }
});
