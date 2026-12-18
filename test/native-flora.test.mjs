import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/content/index.js';
import { registries as R } from '../src/engine/registries.js';
import { PARTS, check, encode, floraOf, takenApart } from '../src/native/flora.js';

test('every plant of the browser pool can be made of parts', () => {
  for (const def of R.plants.all()) {
    const raw = floraOf(def, R.plantTypes.get(def.type)); assert.ok(raw, `${def.id}: its type "${def.type}" is not converted`); const f = check(raw), v = encode(f);
    assert.ok(v.every(x => Number.isInteger(x) && x >= -32768 && x <= 32767), `${def.id} does not fit in 16 bits`);
    for (const p of raw.parts) for (const d of PARTS[p.kind].fields) if (!d.color && p[d.key] !== undefined) assert.ok([p[d.key]].flat().every(x => x >= d.min - 1e-6 && x <= d.max + 1e-6), `${def.id}: ${p.kind}.${d.key} ${p[d.key]} is outside its limits`);
  }
});
test('a plant that was taken apart is still the same plant', () => {
  for (const def of R.plants.all()) {
    const type = R.plantTypes.get(def.type); if (type.parts) continue; const apart = R.plants.prepare(takenApart(def, type)), then = R.plantTypes.get(apart.type);
    assert.deepEqual(encode(check(floraOf(apart, then))), encode(check(floraOf(def, type))), def.id); assert.equal(then.layer, type.layer);
  }
});
test('mistakes in a plant are explained', () => {
  assert.throws(() => check({ id: 'x', parts: [{ kind: 'leaves' }] }), /need a stem/);
  assert.throws(() => check({ id: 'x', parts: [{ kind: 'stem', high: 3 }] }), /no "high"/);
  assert.throws(() => check({ id: 'x', parts: [] }), /at least one part/);
});
