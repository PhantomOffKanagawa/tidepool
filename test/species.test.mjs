// Each animal on its own in a small pool with food and plants, for a simulated minute in the C++ engine.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { R, pool, put, run } from './helpers/engine.mjs';

const range = v => Array.isArray(v) ? v : [v, v];
describe('a minute in the life of', () => {
  for (const sp of R.species.all()) it(sp.id, () => {
    const plants = Object.fromEntries(R.plants.all().filter(p => p.type && R.plantTypes.get(p.type).layer !== 'surface').slice(0, 4).map(p => [p.id, 1]));
    const p = pool({ flora: { plants } }, { w: 900, h: 600 }); p.setRule('breeding', { on: false }); p.populate(); // nobody lives here: only plankton comes
    const list = [0, 1, 2].map(i => put(p, sp.id, 300 + i * 150, 250 + i * 50, { h: i * 2, age: .35 })), went = new Map(list.map(c => [c.id, 0])), last = new Map(list.map(c => [c.id, [c.x, c.y]]));
    run(p, 60, () => { for (const c of p.creatures) if (c.alive && went.has(c.id)) { const [x, y] = last.get(c.id); went.set(c.id, went.get(c.id) + Math.hypot(c.x - x, c.y - y)); last.set(c.id, [c.x, c.y]); } });
    const alive = p.creatures.filter(c => c.alive && went.has(c.id)), [slow, fast] = range(sp.move.speed), burst = range(sp.move.burst)[1];
    assert.ok(alive.length, `all died: energy ${p.creatures.map(c => c.energy.toFixed(2))}`);
    for (const c of alive) {
      assert.ok(went.get(c.id) > slow * 60 * .08, `hardly moved: ${went.get(c.id).toFixed()} units in a minute at cruising speed ${slow}`);
      assert.ok(went.get(c.id) < fast * burst * 60 * 1.5, `moved ${went.get(c.id).toFixed()} units in a minute at cruising speed ${fast}`);
    }
  });
});
