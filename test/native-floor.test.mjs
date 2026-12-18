// The floor is painted in one place, the C++ engine (native/src/floors.h), for LEDs of every size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { R, pool, picture } from './helpers/engine.mjs';
import { floorNumbers, layerKinds } from '../src/native/floor.js';
import { painted } from '../scripts/native/export.mjs';
import device from '../native/pool.config.mjs';

const kinds = painted();
test('the engine can paint every kind of floor layer', () => assert.deepEqual([...kinds].sort(), layerKinds().map(l => l.id).sort()));
test('a floor is a row of plain numbers, as long as its settings say', () => {
  const size = Object.fromEntries(layerKinds().map(l => [l.id, 3 + l.fields.reduce((n, [, type]) => n + (type === 'color' ? 3 : 2), 0)]));
  for (const area of R.areas.all()) {
    const n = floorNumbers(area, .6, kinds); assert.ok(n.every(Number.isFinite), `${area.id}: ${n}`);
    assert.equal(n.length, 5 + area.floor.reduce((sum, l) => sum + size[l.type], 0), area.id); assert.equal(n[0], area.floor.length);
  }
});

/** The area with nothing in the water and no moving light, so that a picture of it is its floor. */
const bare = area => ({ ...area, id: 'bare', seed: area.seed || area.id, fauna: {}, rare: {}, eggs: {}, surface: {}, flora: { density: 0 }, water: { ...area.water, caustics: 0 } });
// That fine LEDs show the same floor and light as coarse ones is in test/one-picture.test.mjs.
test('the floor stays put: the same picture from another pool of the same area, at every size of LED', () => {
  const floor = (id, random, unit) => { const p = pool(bare(R.areas.get(id)), { w: 300, h: 200, random }); p.detail(unit); p.resize(300, 200); return Buffer.from(picture(p).data).toString('base64'); };
  for (const id of R.areas.ids()) for (const unit of [1, device.view / Math.min(device.width, device.height)]) assert.equal(floor(id, 2, unit), floor(id, 1, unit), `${id} on LEDs of ${unit}`);
  assert.notEqual(floor('pond', 1, 1), floor('reef', 1, 1));
});
