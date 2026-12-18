// The page draws more often than the engine thinks. Between two steps plants have to move on like the animals do, not wait and then jump.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { R } from './helpers/content.mjs';
import { installCanvas } from './helpers/canvas.mjs';
import { loadEngine } from '../src/native/pool.js';
import { makePool } from '../src/qa/run.js';

/** How much of the picture changes in each of `frames` pictures, 60 a second, in a pool without animals and without moving light: the plants. */
function motion(area, frames = 120) {
  const p = makePool({ area, seed: 2 }); p.setArea({ ...p.area, water: { ...p.area.water, caustics: 0 } }); p.tell(); for (let i = 0; i < 300; i++) p.step(1 / 30); p.e.empty(); p.detail(1); p.resize(p.w, p.h); let was = null; const out = [];
  for (let i = 0; i < frames; i++) { p.e.empty(); p.step(1 / 60); const d = Uint8Array.from(p.leds({ smooth: true }).data); if (was) { let sum = 0; for (let k = 0; k < d.length; k++) sum += Math.abs(d[k] - was[k]); out.push(sum); } was = d; }
  return out;
}
describe('plants between two steps', () => {
  before(() => { installCanvas(); return loadEngine(); });
  for (const area of ['pond', 'reef', 'kelp']) it(`move in every picture: ${area}`, () => {
    assert.ok(R.areas.has(area)); const m = motion(area), mean = m.reduce((a, b) => a + b, 0) / m.length, still = m.filter(v => v < mean * .25).length; if (process.env.SHOW) console.log(area, 'mean', Math.round(mean), 'still', still, 'of', m.length, 'most', Math.round(Math.max(...m)));
    assert.ok(m.length > 60 && mean > 0); assert.ok(still < m.length * .05, `${still} of ${m.length} pictures hardly moved`);
  });
});
