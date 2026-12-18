// Animals travel: nothing that just cruises may end up swimming in circles. In the C++ engine, each kind alone in a large empty pool.
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { R, pool, put, TICK } from './helpers/engine.mjs';
import { angDiff } from '../src/core/math.js';
for (const sp of R.species.all().filter(s => s.behaviors.wander)) it(`${sp.id} does not swim in circles`, () => {
  const p = pool({}, { w: 1400, h: 800 }), list = [0, 1, 2].map(i => put(p, sp.id, 350 + i * 350, 400, { age: .5 })).map(c => ({ id: c.id, h: c.h, net: 0 }));
  for (let i = 0; i < 40 * 30; i++) { for (const o of list) p.setEnergy(o.id, 1.05); p.step(TICK); for (const o of list) { const c = p.creatures.find(c => c.id === o.id); assert.ok(c, 'it is gone'); o.net += angDiff(o.h, c.h); o.h = c.h; } }
  const turns = list.map(o => Math.abs(o.net) / 6.283); assert.ok(turns.sort((a, b) => a - b)[1] < 2.5, `full turns in 40 s: ${turns.map(t => t.toFixed(1))}`);
});
