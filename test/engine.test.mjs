// The C++ engine inside the page (src/native): that it is up to date, lives for a long time, and follows changes while it runs.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { R } from './helpers/content.mjs';
import { EnginePool, bodies, loadEngine } from '../src/native/pool.js';
import { standing } from '../src/native/placement.js';
import { View } from '../src/render/view.js';
import { schema, stamp as made } from '../src/native/engine.gen.js';
import { installCanvas } from './helpers/canvas.mjs';
import { stamp } from '../scripts/native/wasm.mjs';
import { clone } from '../src/core/math.js';
let nr = 1; const start = (id, w = 1400, h = 800) => { const p = new EnginePool(nr++); p.area = R.areas.get(id); p.resize(w, h); p.setArea(p.area); p.populate(); return p; }, run = (p, s) => { for (let i = 0; i < s * 60; i++) p.step(1 / 60); };
/** The picture the engine draws of the pool: a whole one, opaque, and not dark. Returns its bytes. */
function seen(p) {
  const { data, cols, rows } = p.leds(); assert.equal(data.length, cols * rows * 4); let lit = 0; for (let i = 0; i < data.length; i += 4) { lit += data[i] + data[i + 1] + data[i + 2] > 24; if (data[i + 3] !== 255) assert.fail(`LED ${i / 4} is not opaque`); }
  assert.ok(lit > cols * rows / 50, `${lit} of ${cols * rows} LEDs are lit`); return Uint8Array.from(data);
}
describe('the engine in the page', () => {
  before(() => { installCanvas(); return loadEngine(); });
  it('was compiled from the C++ as it is now', () => assert.equal(made, stamp(), 'native/src or the settings of behaviors changed: npm run engine'));
  it('does everything that src/content names: every behavior, rule and relation has its function in C++', () => { for (const [kind, apart] of [['behaviors', []], ['systems', ['air']], ['relations', []]]) assert.deepEqual(schema[kind].map(x => x.id).sort(), R[kind].ids().filter(id => !apart.includes(id)).sort(), `${kind}: src/content/${kind} and native/src/${kind}.cpp differ`); });
  for (const a of R.areas.ids()) it(`keeps ${a} alive`, () => { const p = start(a); seen(p); run(p, 150); const n = p.creatures.filter(c => c.alive).length; assert.ok(n > 8 && n < 200, n + ' animals'); assert.ok(p.creatures.every(c => Number.isFinite(c.x + c.y + c.h + c.len))); if (p.nameOne()) { assert.ok(p.named); p.step(1 / 60); } seen(p); });
  it('grows a pool from eggs', () => { const p = start('reef'); p.startFromEggs(); assert.ok(p.eggs.length > 2 && !p.creatures.length); run(p, 60); assert.ok(p.creatures.length > 2 && p.stats.births > 2); });
  it('feeds, and the animals eat', () => { const p = start('pond'); const n = p.foods.length; p.feed(500, 400); p.step(1 / 60); p.step(1 / 60); assert.ok(p.foods.length >= n + 6); assert.ok(p.foods.some(f => f.type.id === 'pellet')); run(p, 30); assert.ok(!p.foods.some(f => f.type.id === 'pellet') || p.foods.filter(f => f.type.id === 'pellet').length < 8); });
  for (const roam of [0, 60]) it(`as a loop: out on one side, in on the other, with ${roam} units out of sight`, () => {
    const p = new EnginePool(5); p.area = R.areas.get('reef'); p.wrap = true; p.roam = roam; p.resize(1400, 800); p.setArea(p.area); p.populate(); let around = 0, had = new Map();
    for (let i = 0; i < 90 * 60; i++) {
      p.step(1 / 60); const now = new Map();
      for (const c of p.creatures) if (c.alive) { const q = had.get(c.id); now.set(c.id, [c.x, c.y]); if (!q) continue; for (const [d, most] of [[Math.abs(c.x - q[0]), 1400 + 2 * roam], [Math.abs(c.y - q[1]), 800 + 2 * roam]]) if (d > 40) { assert.ok(Math.abs(d - most) < 40, `${c.sp.id} jumps ${d}`); around++; } }
      had = now;
    }
    assert.ok(around > 5, around + ' times around'); assert.ok(p.creatures.filter(c => c.alive).length > 8); seen(p);
    p.wrap = false; p.resize(1400, 800); run(p, 20); assert.ok(p.creatures.filter(c => c.alive && c.x > -roam - 90 && c.x < 1490 + roam).length > 8);
  });
  it('keeps the animals when the window changes', () => { const p = start('reef'); run(p, 2); const n = p.creatures.length; p.resize(500, 900); run(p, 1); assert.ok(p.creatures.length >= n - 2); assert.ok(p.creatures.filter(c => c.x > -60 && c.x < 560 && c.y > -60 && c.y < 960).length > n * .8); p.resize(5000, 3000); run(p, 2); seen(p); });
  it('works at every size of LED, from finer than the page asks for to a few across the pool', () => { const p = start('lagoon'); for (const PX of [.2, .25, .7, 1, 4, 12, 30]) { p.detail(PX); p.resize(p.w, p.h); run(p, 1); seen(p); } });
  it('changes to another area and look', () => { const p = start('pond'); run(p, 2); for (const a of R.areas.all()) { p.setArea(a); p.tell(); run(p, 1); p.populate(); run(p, 1); assert.ok(p.creatures.length > 4, a.id); seen(p); } });
  it('takes on an edited species, and a new one', () => {
    const p = start('pond'), koi = clone(R.species.get('koi')); run(p, 1); const n = p.counts().koi;
    try { R.species.set({ ...clone(koi), shape: { ...koi.shape, len: [150, 160] } }); p.refreshSpecies('koi'); run(p, .2); assert.equal(p.counts().koi, n); assert.ok(p.creatures.filter(c => c.sp.id === 'koi').some(c => c.len > 80)); R.species.set({ ...clone(koi), id: 'aafish', name: 'A' }); bodies.set('aafish', bodies.get('koi')); p.spawnGroup('aafish', { count: 3 }); run(p, .2); assert.equal(p.counts().aafish, 3); assert.equal(p.counts().koi, n, 'the others keep their species when the numbers shift'); } finally { R.species.reset('koi'); R.species.reset('aafish'); bodies.delete('aafish'); }
    p.refreshSpecies('aafish'); run(p, .2); assert.equal(p.counts().aafish, undefined);
  });
  it('follows changed rules', () => { const p = start('pond'); p.setRule('metabolism', { hunger: 10 }); p.setRule('newcomers', { on: false }); p.setRule('breeding', { on: false }); run(p, 200); assert.ok(p.stats.deaths > 5); assert.equal(p.stats.births, 0); });
  it('knows every species', () => { const p = start('pond'); p.guests = Object.fromEntries(R.species.ids().map(id => [id, 1])); p.key = ''; p.tell(); assert.deepEqual(p.left, []); for (const id of R.species.ids()) assert.ok(p.ids.includes(id), id); });
  it('leaves out an animal without a body file, and the others live on', () => {
    const p = start('pond'), koi = R.species.get('koi'); run(p, 1); const n = p.counts().koi;
    try { R.species.set({ ...clone(koi), id: 'aafish', name: 'A' }); p.guests = { aafish: 2 }; p.sync(); assert.ok(!p.ids.includes('aafish')); assert.ok(p.left.includes('aafish')); run(p, .5); assert.equal(p.counts().koi, n); assert.equal(p.counts().aafish, undefined); } finally { R.species.reset('aafish'); }
  });
  it('shows joints', () => { const p = start('pond'); run(p, 1); const b = p.bones(), koi = p.creatures.find(c => c.sp.id === 'koi'); assert.ok(b.length >= p.creatures.length); assert.ok(b.find(x => x.id === koi.id).lines[0].length >= 6); });
  it('numbers plants as they were planted, those that wait for humid air last', () => { const p = (nr, need, x = 5) => ({ nr, need, x, y: 5 }); assert.deepEqual(standing([p(3), p(1, .9), p(2), p(4, 0, -1)], 10, 10).map(q => q.nr), [2, 3, 1]); });
  it('is the same pool as the panel with the panel\'s settings, whatever the window', () => {
    const size = (vw, vh, px) => { globalThis.devicePixelRatio = 1; globalThis.innerWidth = vw; globalThis.innerHeight = vh; const v = new View({ getContext: () => ({}) }), w = { resize(a, b) { w.w = a; w.h = b; } }; v.layout({ on: true, cols: 32, rows: 32, fill: 1, frame: 'none', view: 220, margin: 1.5, ...px }, w); return [w.w, w.h, w.roam, v.panel.unit]; };
    for (const [a, b] of [[1400, 800], [390, 844]]) assert.deepEqual(size(a, b), [220, 220, 330, 6.875]); assert.deepEqual(size(1400, 800, { cols: 64 }), [440, 220, 330, 6.875]); delete globalThis.devicePixelRatio; delete globalThis.innerWidth; delete globalThis.innerHeight;
  });
  it('fills any window with LEDs of the chosen size, with no dark band at the edges', () => {
    globalThis.devicePixelRatio = 1; for (const [vw, vh] of [[1400, 800], [390, 844], [1080, 1920], [3840, 2160]]) for (const led of [3, 12, 37, 60]) {
      globalThis.innerWidth = vw; globalThis.innerHeight = vh; const v = new View({ getContext: () => ({}) }), w = { resize() {} }; v.layout({ on: true, fit: true, led, cols: 96, rows: 78, fill: 1 }, w); const p = v.panel, what = `${vw}x${vh} ${led}: ${p.cols}x${p.rows} of ${p.s}`;
      assert.ok(p.cols >= 8 && p.rows >= 8 && p.cols <= 512 && p.rows <= 512, what); for (const [n, size] of [[p.cols, v.canvas.width], [p.rows, v.canvas.height]]) assert.ok(n * p.s >= size && (n - 1) * p.s < size, what + ': the LEDs reach the edges and none is wholly outside'); if (led === 12) assert.equal(p.s, Math.round(12 * v.dpr), what);
    } for (const [vw, vh] of [[1400, 800], [1211, 1369], [390, 844], [1157, 700], [3840, 2160]]) for (const cols of [32, 96, 200]) { // so many LEDs across, as fits the window: none of the window is left dark
      globalThis.innerWidth = vw; globalThis.innerHeight = vh; const v = new View({ getContext: () => ({}) }); v.layout({ on: true, fit: true, led: 0, cols, rows: 78, fill: 1 }, { resize() {} }); const p = v.panel, what = `${vw}x${vh} ${cols} across: ${p.cols}x${p.rows} of ${p.s}`;
      for (const [n, size] of [[p.cols, v.canvas.width], [p.rows, v.canvas.height]]) assert.ok(n * p.s >= size && (n - 1) * p.s < size, what); assert.ok(Math.abs(p.cols - cols) <= Math.ceil(cols / 8), what);
    } delete globalThis.devicePixelRatio; delete globalThis.innerWidth; delete globalThis.innerHeight;
  });
  it('rests and wakes with day and night', () => {
    const pace = sky => { const p = start('reef'); p.sky = sky; run(p, 12); let day = [0, 0], night = [0, 0]; for (let i = 0; i < 40; i++) { run(p, .25); for (const c of p.creatures) { const t = c.sp.awake === 'day' ? day : c.sp.awake === 'night' ? night : null; if (t) { t[0] += Math.abs(c.speed); t[1]++; } } } return [day[0] / day[1], night[0] / night[1]]; };
    const [a, b] = pace('day'), [c] = pace('night'); assert.ok(c < a * .7, `by day ${a}, at night ${c}`); assert.ok(b > 5);
    const p = start('reef'); assert.equal(p.night, -1); const clear = seen(p); p.airTarget.pm = 80; p.settleAir(); p.tell(); p.step(1 / 60); const silty = seen(p); let n = 0; for (let i = 0; i < clear.length; i += 4) n += Math.abs(clear[i] - silty[i]) + Math.abs(clear[i + 1] - silty[i + 1]) + Math.abs(clear[i + 2] - silty[i + 2]) > 12; assert.ok(n > 300, `silt shows on ${n} LEDs`);
  });
});
