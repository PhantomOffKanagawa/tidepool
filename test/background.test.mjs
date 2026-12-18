// The background stays put: the same plants after a reload, a switch to pixels, a resize or a change of readings. The floor: test/native-floor.test.mjs.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { R, seed } from './helpers/content.mjs';
import { place, standing } from '../src/native/placement.js';
import { rnd } from '../src/core/math.js';
const places = (area, W = 1000, H = 600, o) => place(area, W, H, o).map(p => [p.def.id, p.x / W, p.y / H, p.need ?? null, p.nr]);

describe('the background stays put', () => {
  for (const id of R.areas.ids()) it(id, () => {
    const area = R.areas.get(id); seed(1); const a = places(area); seed(2); const b = places(area); assert.deepEqual(b, a, 'the plants changed');
    if (a.length > 3) assert.notDeepEqual(places(area, 1000, 600, { variant: 1 }), a, 'another arrangement is the same one');
    assert.ok(a.every(p => Number.isFinite(p[1] + p[2])) && standing(place(area, 1000, 600), 1000, 600).every(p => p.x >= 0 && p.y >= 0 && p.x <= 1000 && p.y <= 600));
  });
  it('leaves the rest of the pool to chance', () => { seed(7); const next = rnd(); seed(7); place(R.areas.get('pond'), 1000, 600); assert.equal(rnd(), next); });
  it('gives an animal that lives in one kind of plant that plant', () => {
    const reef = R.areas.get('reef'), home = R.species.get('clownfish').behaviors.home.plant, is = p => p.def.id === home || p.def.tags.includes(home.slice(1)); assert.ok(home && home !== 'any');
    for (const variant of [0, 1, 2, 3, 4, 5]) { // an area where that plant is so rare that chance alone would hardly ever plant it
      const bare = R.areas.prepare({ ...reef, id: 'bare', flora: { ...reef.flora, density: 1, plants: { staghorn: 1000, anemone: .001 } } }), l = place(bare, 1000, 600, { variant }); assert.ok(l.length > 5); assert.ok(l.some(p => is(p) && !(p.need > .2)), `arrangement ${variant}: no ${home} for the clownfish`);
      assert.ok(!place({ ...bare, fauna: { minnow: 5 } }, 1000, 600, { variant }).some(is), 'and none without clownfish');
    }
  });
  it('plants the guests of every area too', () => { const a = R.areas.get('pond'), other = R.plants.ids().find(id => !(id in a.flora.plants) && !(id in a.surface)); assert.ok(!place(a, 1000, 600).some(p => p.def.id === other)); assert.ok(place(a, 1000, 600, { guestPlants: { [other]: 50 } }).some(p => p.def.id === other)); });
});
