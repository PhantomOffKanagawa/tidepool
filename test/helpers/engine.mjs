// Pools in the C++ engine for tests: the one the page and the panel run (src/native/pool.js). Every import of this file registers all content
// and compiles the engine once. The same seed gives the same pool.
import { R, seed, json } from './content.mjs';
import { EnginePool, loadEngine } from '../../src/native/pool.js';
import { installCanvas } from './canvas.mjs';
export { R, EnginePool, seed, json };
/** One step of the engine, in seconds. */
export const TICK = 1 / 30;
installCanvas(); await loadEngine();

/** An empty pool with an area (an id or a definition). roam: how far past the edge animals swim, in units. air: readings that are there from the start. */
export function pool(area = 'pond', { w = 1000, h = 600, random = 1, roam, wrap, air } = {}) {
  seed(random); const p = new EnginePool(random * 7919); p.area = typeof area === 'string' ? R.areas.get(area) : R.areas.prepare({ id: 'test', ...area });
  if (roam !== undefined) p.roam = roam; if (wrap) p.wrap = true; if (air) { Object.assign(p.airTarget, air); p.settleAir(); } p.resize(w, h); p.setArea(p.area); p.tell(); return p;
}
/** Runs the pool and calls each(second) once a simulated second. Throws if an animal's numbers go wrong or it leaves the water for good. */
export function run(p, seconds, each) {
  const away = new Map(); // number of the animal -> seconds in a row outside; a trip past the edge is normal, for a jellyfish in a strong current up to 18 s
  for (let i = 1; i <= Math.round(seconds * 30); i++) {
    p.step(TICK);
    for (const c of p.creatures) if (!Number.isFinite(c.x + c.y + c.h + c.len + c.energy + c.speed)) throw new Error(`${c.sp.id}: numbers went wrong after ${(i / 30).toFixed(2)} s (x ${c.x}, y ${c.y}, h ${c.h}, energy ${c.energy}, length ${c.len})`);
    if (i % 30) continue;
    for (const c of p.creatures) { const t = c.alive && outside(p, c) ? (away.get(c.id) || 0) + 1 : 0; away.set(c.id, t); if (t > 25) throw new Error(`${c.sp.id}: outside the water for ${t} s, at ${c.x.toFixed()}, ${c.y.toFixed()} in ${p.w} x ${p.h}`); }
    if (each) each(i / 30);
  }
  return p;
}
function outside(p, c) { const m = p.roam + c.len * 1.5 + 80; return c.x < -m || c.y < -m || c.x > p.w + m || c.y > p.h + m; }
/** Puts one animal there and returns it as the page sees it. age: the share of its life that is over. */
export function put(p, id, x, y, { h = 0, age = .4 } = {}) { p.tell(); const n = p.e.put(p.ids.indexOf(id), x, y, h, age); p.seen = -1; p.mirror(); return p.creatures.find(c => c.id === n); }
/** What an animal hands on to its young, as the engine keeps it (Genome in native/src/pool.h), or undefined when the animal is gone. */
export function genes(p, c) { const at = p.e.genes(c.id); if (!at) return; const [species, len, speed, pal, wid, tail, pect, hue, marks] = new Float32Array(p.e.memory.buffer, at, 9); return { species: p.ids[species], len, speed, pal, wid, tail, pect, hue, marks }; }
/** The animal lays one egg, which hatches at the next step: returns its child as the page sees it. */
export function heir(p, c) { const had = new Set(p.creatures.map(o => o.id)); if (!p.e.layEgg(c.id)) return; p.step(TICK); return p.creatures.find(o => !had.has(o.id)); }
/** The animal with this number as it is now, or undefined when it is gone. */
export const now = (p, c) => p.creatures.find(o => o.id === c.id);
/** The picture the engine draws of a pool, as its own copy: red, green, blue and 255 for every LED. It is the only picture there is: the page
 *  shows it as LEDs and, on LEDs as fine as the pixels of a screen, as the smooth view. Throws when it is not a whole picture. */
export function picture(p, options = { vivid: false }) {
  const { data, cols, rows } = p.leds(options); if (data.length !== cols * rows * 4 || !data.length) throw new Error(`${data.length} bytes for ${cols} x ${rows} LEDs`);
  for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) throw new Error(`LED ${(i - 3) / 4} is not opaque`); return { data: Uint8Array.from(data), cols, rows };
}
/** How many LEDs of two pictures of the same size differ by more than `by` in a color. */
export function differ(a, b, by = 6) { if (a.data.length !== b.data.length) throw new Error('two sizes'); let n = 0; for (let i = 0; i < a.data.length; i += 4) n += Math.abs(a.data[i] - b.data[i]) > by || Math.abs(a.data[i + 1] - b.data[i + 1]) > by || Math.abs(a.data[i + 2] - b.data[i + 2]) > by; return n; }
/** The mean red, green and blue of a picture. */
export function mean({ data }) { const sum = [0, 0, 0]; for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += data[i + k]; return sum.map(v => v / (data.length / 4)); }
