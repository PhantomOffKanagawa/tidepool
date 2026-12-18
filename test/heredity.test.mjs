// What young inherit, in the C++ engine (makeGenome, mutate and layEgg in native/src/world.cpp, breeding and eggs in native/src/systems.cpp):
// a child is its parent a little changed, and no line of descent ever leaves what its species allows.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { R, pool, put, run, genes, heir, now } from './helpers/engine.mjs';
import { range } from '../src/native/tables.js';

/** A pool with nobody in it, in which only the eggs that a test lays hatch. */
function nursery() { const p = pool({ fauna: {}, flora: { density: 0 } }, { w: 900, h: 600 }); for (const id of ['breeding', 'newcomers', 'guests', 'turns']) p.setRule(id, { on: false }); p.tell(); return p; }
/** Sizes drift by a few percent in a generation and stop a quarter outside what the species has. */
const within = (v, [lo, hi]) => v >= lo * .75 - 1e-3 && v <= hi * 1.25 + 1e-3;
/** Width, tail and limbs are shares of the body's own, which differ by 40 % at most from one animal to the next (vary in src/native/parts.js). */
const SHARE = [.6, 1.4];

describe('heredity', () => {
  for (const sp of R.species.all()) it(`${sp.id} stays itself for 200 generations`, () => {
    const p = nursery(), long = range(sp.shape.len), fast = range(sp.move.speed), lengths = new Set(); let c = put(p, sp.id, 450, 300), g = genes(p, c), rolls = 0; const first = g;
    assert.ok(g.len >= long[0] - 1e-3 && g.len <= long[1] + 1e-3 && g.speed >= fast[0] - 1e-3 && g.speed <= fast[1] + 1e-3, `a new one is ${g.len} long and ${g.speed} fast, the species has ${long} and ${fast}`);
    for (let i = 1; i <= 200; i++) {
      const child = heir(p, c); assert.ok(child, `no child in generation ${i}`); const k = genes(p, child), say = what => `${what} after ${i} generations: ${JSON.stringify(k)}`;
      assert.equal(child.sp.id, sp.id); assert.equal(k.species, sp.id); assert.equal(k.pal, first.pal, say('another entry of the palette'));
      assert.ok(within(k.len, long), say(`length outside ${long}`)); assert.ok(within(k.speed, fast), say(`speed outside ${fast}`));
      for (const part of ['wid', 'tail', 'pect']) assert.ok(within(k[part], SHARE), say(part));
      assert.ok(Math.abs(k.hue) <= sp.hueDrift * 3 + 1e-3, say('hue')); assert.ok(Number.isInteger(k.marks) && k.marks >= 0 && k.marks < 65536, say('marks'));
      assert.ok(Math.abs(k.len / g.len - 1) < .35 && Math.abs(k.speed / g.speed - 1) < .3, say(`not like its parent (${g.len} long, ${g.speed} fast)`));
      assert.ok(child.len > k.len * .3 && child.len < k.len * .45, say(`a newborn is small, this one is ${child.len}`));
      lengths.add(k.len); rolls += k.marks !== g.marks; c = child; g = k;
    }
    assert.ok(lengths.size > 100, `children are copies: only ${lengths.size} lengths in 200 generations`); assert.ok(rolls > 12 && rolls < 80, `marks are rolled again in about one child of five, here in ${rolls} of 200`);
    run(p, 1); assert.ok(now(p, c), 'the last one is gone'); p.leds({ vivid: false });
  });
  it('strangers differ, brothers and sisters share their colors', () => {
    const p = nursery(), strangers = Array.from({ length: 30 }, (_, i) => genes(p, put(p, 'koi', 100 + i * 20, 300))); assert.ok(new Set(strangers.map(g => g.pal)).size > 25, 'new koi all have the same entry of the palette');
    const mother = put(p, 'koi', 450, 100), own = genes(p, mother), young = Array.from({ length: 30 }, () => genes(p, heir(p, mother)));
    for (const g of young) assert.equal(g.pal, own.pal); assert.ok(new Set(young.map(g => g.len)).size > 25, 'her young are copies of each other');
    const spread = list => Math.max(...list.map(g => g.hue)) - Math.min(...list.map(g => g.hue)); assert.ok(young.every(g => Math.abs(g.hue - own.hue) <= R.species.get('koi').hueDrift * 5), 'a child has another hue altogether'); assert.ok(spread(young) > 0);
  });
  it('a school that swims in is one family', () => {
    for (const id of ['minnow', 'koi']) { const p = nursery(), school = p.spawnGroup(id, { count: 9 }).map(c => genes(p, c)); assert.equal(school.length, 9); for (const g of school) { assert.equal(g.pal, school[0].pal, id); assert.ok(Math.abs(g.len / school[0].len - 1) < .35, id); } assert.ok(new Set(school.map(g => g.len)).size > 5, `${id}: all the same`); }
  });
  it('eggs laid by a well-fed animal hatch into its kind, with its colors', () => {
    const p = pool({ fauna: {}, flora: { density: 0 } }, { w: 900, h: 600 }); for (const id of ['newcomers', 'guests', 'turns']) p.setRule(id, { on: false }); p.tell();
    const mother = put(p, 'koi', 450, 300, { age: .35 }), own = genes(p, mother); let laid = 0;
    run(p, 300, () => { if (now(p, mother)) p.setEnergy(mother.id, 1.05); laid = Math.max(laid, p.eggs.length); }); const young = p.creatures.filter(c => c.id !== mother.id);
    assert.ok(laid > 0, 'she laid no eggs'); assert.ok(young.length > 0, `none of ${laid} eggs hatched`);
    for (const c of young) { const g = genes(p, c); assert.equal(c.sp.id, 'koi'); assert.equal(g.pal, own.pal, 'a child with other colors'); assert.ok(Math.abs(g.len / own.len - 1) < .5); }
    assert.ok(young.some(c => genes(p, c).len !== own.len), 'the young are exact copies');
  });
});
