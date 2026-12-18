// Definitions come from files written by people and by language models. Good ones pass unchanged, bad ones are cleaned or refused.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { R, pool, seed, json } from './helpers/engine.mjs';
import { bodies } from '../src/native/pool.js';
import { num, color, select, toggle, text, clean, roll, randomValues } from '../src/core/schema.js';
import { appetite, matches } from '../src/engine/species.js';
import { hexToHsl, hslToHex } from '../src/core/color.js';

const BAD = [null, true, 'text', '', NaN, Infinity, -1e300, 1e300, -5, 0, [], [1], [NaN, 2], [9e99, -9e99], ['a', 'b'], {}, { id: 'nope' }, { x: NaN }, [[1, 2, 3]], JSON.parse('{"__proto__":{"polluted":1},"constructor":5,"toString":null}')];
const numbersIn = (v, path = '') => typeof v === 'number' ? [[path, v]] : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => numbersIn(x, `${path}.${k}`)) : [];
/** Puts each bad value in each place of a definition, two levels deep. */
function* spoilt(good) {
  for (const bad of BAD) for (const k of Object.keys(good)) {
    if (k === 'id') continue; yield [`${k} = ${JSON.stringify(bad)}`, { ...json(good), [k]: bad }];
    if (good[k] && typeof good[k] === 'object') for (const j of [...Object.keys(good[k]).slice(0, 12), '__proto__', 'unknown']) { const d = json(good); Object.defineProperty(d[k], j, { value: bad, enumerable: true, configurable: true, writable: true }); yield [`${k}.${j} = ${JSON.stringify(bad)}`, d]; }
  }
}

describe('definitions', () => {
  for (const kind of ['species', 'plants', 'areas']) {
    it(`${kind} survive being saved as text`, () => { for (const d of R[kind].all()) assert.deepEqual(json(R[kind].prepare(json(d))), json(d), d.id); });
    it(`${kind} with bad values are cleaned or refused, and the result works`, () => {
      const good = R[kind].all().reduce((a, b) => JSON.stringify(b).length > JSON.stringify(a).length ? b : a); let cleaned = 0, n = 0;
      for (const [what, d] of spoilt(good)) {
        let r; try { r = R[kind].prepare({ ...d, id: 'spoilt' }); } catch (e) { assert.match(e.message, /unknown "/, `${what}: refused with an unclear message: ${e.message}`); continue; }
        cleaned++; for (const [path, v] of numbersIn(r)) assert.ok(Number.isFinite(v) && Math.abs(v) < 1e5, `${what}: ${path} is ${v}`);
        assert.equal(typeof r.name, 'string', what); assert.ok(r.name.length < 100); assert.equal(r.polluted, undefined, what); assert.equal({}.polluted, undefined);
        assert.deepEqual(json(R[kind].prepare(json(r))), json(r), `${what}: not stable`);
        if (n++ % 9) continue; // use a share of them for real
        seed(n); R[kind].set(r); if (kind === 'species') bodies.set('spoilt', bodies.get(good.id)); // what it looks like is not part of what was spoilt
        try { const w = pool(kind === 'areas' ? 'spoilt' : kind === 'plants' ? { flora: { plants: { spoilt: 1 } } } : {}, { w: 600, h: 400 }); w.populate(); if (kind === 'species') assert.equal(w.spawnGroup('spoilt', { count: 1 }).length, 1, what); if (kind === 'plants') assert.ok(w.flora().length, what); if (kind === 'areas' && n % 2) w.startFromEggs(); for (let i = 0; i < 4; i++) w.step(1 / 30); w.leds(); } catch (e) { e.message = `${what}: ${e.message}`; throw e; } finally { R[kind].reset('spoilt'); bodies.delete('spoilt'); }
      }
      assert.ok(cleaned > 50, `only ${cleaned} were usable`);
    });
  }
  it('registries refuse a missing, odd or second id', () => { for (const id of [undefined, '', 'Koi', '1a', 'a b', '__proto__', 5]) assert.throws(() => R.foods.add({ id }), /needs an id/); assert.throws(() => R.foods.add({ id: R.foods.ids()[0] }), /already/); assert.throws(() => R.species.get('nobody'), /Known: /); });
});

describe('fields', () => {
  const F = [num('a', 'A', 0, 10, 1, 4), num('b', 'B', -1, 1, .1, [0, .5]), color('c', 'C', [10, 20, 30]), select('s', 'S', () => [['x', 'X'], ['y', 'Y']], 'x'), toggle('t', 'T', true), text('w', 'W', 'any')];
  it('fill in, clamp and drop', () => {
    const def = clean(F); assert.deepEqual(def, { a: 4, b: [0, .5], c: [10, 20, 30], s: 'x', t: true, w: 'any' }); def.b[0] = 9; assert.equal(clean(F).b[0], 0, 'defaults are copies');
    for (const bad of BAD) { const r = clean(F, Object.fromEntries(F.map(f => [f.key, bad]))); assert.deepEqual(Object.keys(r), F.map(f => f.key)); assert.deepEqual(clean(F, r), r); for (const [k, v] of numbersIn(r)) assert.ok(Number.isFinite(v), k); }
    assert.deepEqual(clean(F, { a: [12, 3], c: '#ff0000', s: 'z', zz: 1 }), { a: [3, 10], b: [0, .5], c: [0, 100, 50], s: 'x', t: true, w: 'any' });
  });
  it('roll and dice stay within the limits', () => { seed(3); const odd = [num('n', 'N', 5, 25, 10, 5)]; for (let i = 0; i < 300; i++) for (const L of [F, odd]) { const r = randomValues(L); assert.deepEqual(clean(L, r), r); const q = roll(L, clean(L, { a: [0, 10], n: [5, 25] })); assert.deepEqual(clean(L, q), q); } });
  it('colors survive hex', () => { for (const c of [[0, 0, 0], [0, 0, 100], [210, 50, 40], [359, 100, 50]]) { const b = hexToHsl(hslToHex(c)); assert.ok(Math.abs(b[0] - c[0]) <= 2 && Math.abs(b[1] - c[1]) <= 2 && Math.abs(b[2] - c[2]) <= 1, `${c} -> ${b}`); } });
});

describe('diets', () => {
  const add = (id, o) => R.species.set({ id, body: R.bodies.ids()[0], ...o });
  it('match an id, a tag, a body or anything', () => {
    const sp = { id: 'ant', tags: ['small', 'x'], body: 'crab' };
    for (const s of ['ant', '#small', '#x', 'body:crab', '*']) assert.ok(matches(s, sp), s); for (const s of ['an', '#ant', 'small', 'body:fish', '#', 'body:', '']) assert.ok(!matches(s, sp), s);
  });
  it('take the best match, never their own kind, and follow changes', () => {
    try {
      const prey = add('testprey', { tags: ['snack'] }); let h = add('testhunter', { tags: ['snack'], diet: { '#snack': .4, testprey: 2, '*': .1 } });
      assert.equal(appetite(h, prey), 2); assert.equal(appetite(h, h), 0); assert.equal(appetite(prey, h), 0); assert.equal(appetite(h, R.species.all()[0]), .1);
      h = add('testhunter', { diet: { '#snack': .4 } }); assert.equal(appetite(h, prey), .4); assert.equal(appetite(h, add('testprey', { tags: [] })), 0);
    } finally { R.species.reset('testprey'); R.species.reset('testhunter'); }
  });
});
