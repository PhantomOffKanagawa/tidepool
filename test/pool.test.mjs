// The rules of the pool in the C++ engine: eggs, air, hunting, newcomers, taking turns, relations.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { R, pool, put, run, now } from './helpers/engine.mjs';
import { appetite } from '../src/engine/species.js';
import { place } from '../src/native/placement.js';

/** Everything that would differ if anything had happened differently. */
const digest = p => [p.foods.length, p.eggs.length, ...p.creatures.flatMap(c => [c.id, c.x, c.y, c.energy])].map(v => Math.round(v * 1000)).join();
describe('pool', () => {
  it('started from eggs hatches and breeds', () => { const p = pool('pond', { w: 800, h: 500 }); p.startFromEggs(); const eggs = p.eggs.length; assert.ok(eggs > 2 && !p.creatures.length); p.setRule('metabolism', { aging: 3 }); run(p, 150); assert.ok(p.stats.births > eggs, `births ${p.stats.births} of ${eggs} eggs`); });
  it('stops breeding and turns pale in stale air', () => {
    const fresh = pool(), stale = pool('pond', { air: { co2: 2500 } }), laid = p => { p.populate(); let n = 0, had = 0; run(p, 150, () => { n += Math.max(0, p.eggs.length - had); had = p.eggs.length; }); return n; };
    assert.ok(laid(fresh) > 0, 'eggs in fresh air'); assert.equal(laid(stale), 0); const c = stale.creatures.find(c => c.alive), f = fresh.creatures.find(c => c.alive && c.part < .7); assert.ok(c.pale > .8, `pale ${c.pale}`); assert.ok(f.pale < .1, `pale in fresh air ${f.pale}`);
  });
  it('has hunters that catch their prey', t => {
    const middle = v => [v].flat().reduce((a, b) => a + b) / [v].flat().length, slow = []; let hunters = 0;
    for (const h of R.species.all().filter(s => s.behaviors.hunt)) {
      const prey = R.species.all().filter(q => appetite(h, q) && middle(q.shape.len) < middle(h.shape.len) * h.preySize).sort((a, b) => appetite(h, b) - appetite(h, a) || middle(b.life.cap) - middle(a.life.cap))[0]; if (!prey) continue;
      hunters++; const p = pool({}, { w: 600, h: 450 }); for (let i = 0; i < 2; i++) p.setEnergy(put(p, h.id, 200 + i * 200, 225, { age: .55 }).id, .4); for (let i = 0; i < 20; i++) put(p, prey.id, 60 + i % 5 * 120, 60 + Math.floor(i / 5) * 110, { h: i, age: .25 });
      for (let i = 0; i < 12 && !p.stats.eaten; i++) run(p, 5);
      if (!p.stats.eaten) slow.push(`${h.id} caught no ${prey.id}`);
    }
    assert.ok(hunters && slow.length <= hunters / 2, slow.join(', ')); if (slow.length) t.diagnostic(`in a minute, ${slow.join(', ')}`);
  });
  it('a small pool has fewer animals, and the rare kinds take turns', () => {
    const p = pool('lagoon', { w: 220, h: 220 }); p.setRule('turns', { stay: 15 }); p.populate(); const rare = p.visitors().kinds.map(([id]) => id), seen = new Set(); assert.ok(rare.includes('manta') && rare.includes('reefshark')); assert.ok(p.creatures.length < 14, `${p.creatures.length} animals`);
    let most = 0; for (let i = 0; i < 100; i++) { run(p, 5); const here = p.creatures.filter(c => c.alive && rare.includes(c.sp.id)); for (const c of here) seen.add(c.sp.id); most = Math.max(most, here.filter(c => c.x > 0 && c.y > 0 && c.x < p.w && c.y < p.h).length); }
    assert.ok(seen.size >= 4, [...seen].join()); assert.ok(most <= p.visitors().slots + 3, `${most} at once`);
    assert.ok(pool('lagoon', { w: 1400, h: 800 }).visitors().kinds.length === 0, 'a large one has everybody at once');
  });
  it('clownfish always find an anemone and stay with it', () => {
    for (const [a, width, times] of [['lagoon', 220, 4], ['reef', 220, 12], ['lagoon', 1400, 1]]) {
      let near = 0, n = 0;
      for (let random = 1; random <= times; random++) {
        const p = pool(a, { w: width, h: width === 220 ? 220 : 800, random }); p.populate(); const homes = p.flora().filter(q => q.grow > 0 && q.def.tags.includes('anemone')); assert.ok(homes.length, a + width); if (!p.counts().clownfish) p.spawnGroup('clownfish', { count: 2 });
        run(p, 20); for (let i = 0; i < 60; i++) { run(p, 1); for (const c of p.creatures) if (c.alive && c.sp.id === 'clownfish') { n++; near += homes.some(q => Math.hypot(q.x - c.x, q.y - c.y) < 75); } }
      }
      assert.ok(near > n * .68, `${a} ${width}: ${near} of ${n}`);
    }
  });
  it('gets newcomers when everybody has gone, unless it is closed', () => {
    const open = pool(); open.populate(); open.e.empty(); open.seen = -1; open.mirror(); assert.equal(open.creatures.length, 0); run(open, 60); for (const id of Object.keys(open.area.fauna)) assert.ok(open.counts()[id], `no ${id} came: ${JSON.stringify(open.counts())}`);
    const closed = pool(), from = Object.keys(closed.area.eggs); closed.setRule('newcomers', { drift: 0 }); closed.startFromEggs(); assert.ok(closed.closed && from.length && from.length < Object.keys(closed.area.fauna).length); run(closed, 120);
    assert.ok(closed.creatures.length > 2); for (const id of Object.keys(closed.counts())) assert.ok(from.includes(id), `${id} swam into a closed pool`);
  });
  it('turns the dead into food and removes them', () => {
    const p = pool({}), c = put(p, 'koi', 500, 300, { age: .995 }), n = p.foods.length; let dead = 0, most = 0; run(p, 30, () => { const o = now(p, c); dead += !!o && !o.alive; most = Math.max(most, p.foods.length); });
    assert.equal(p.stats.deaths, 1); assert.ok(dead > 0, 'it lies there for a while'); assert.ok(most > n, 'it becomes food'); assert.equal(p.creatures.length, 0);
  });
  it('keeps settings of the rules within their limits', () => {
    const p = pool(); p.populate(); for (const s of R.systems.all()) p.setRule(s.id, { ...Object.fromEntries(s.fields.map(f => [f.key, 'x'])), __proto__: null }); run(p, 2);
    p.setRule('air', { good: 1e99, bad: NaN }); run(p, 1); assert.ok(Number.isFinite(p.airQ)); assert.ok(p.creatures.length > 4);
  });
  it('moves the plants along with a window that changes a little, and plants a very different one as a new pool of that size', () => {
    const p = pool('reef'), at = () => p.plants.map(q => [q.def.id, +(q.x / p.w).toFixed(6), +(q.y / p.h).toFixed(6)]), first = at(); assert.ok(first.length > 10);
    p.resize(1100, 640); assert.deepEqual(at(), first, 'they did not come along'); run(p, .2); const sent = p.flora(); assert.ok(sent.length > 10 && sent.every(q => q.x >= 0 && q.x <= 1100 && q.y >= 0 && q.y <= 640), 'the engine has them elsewhere');
    p.resize(2400, 1300); assert.ok(p.plants.length > first.length * 2, 'a much larger pool has more plants'); assert.deepEqual(at(), place(p.area, 2400, 1300).map(q => [q.def.id, +(q.x / 2400).toFixed(6), +(q.y / 1300).toFixed(6)]));
  });
  it('survives resizing, restarting and every area in turn', () => {
    const p = pool(); p.populate(); for (const id of R.areas.ids()) { p.setArea(R.areas.get(id)); p.resize(500 + p.w % 700, 300 + p.h % 500); run(p, 1); } const n = p.creatures.length; assert.ok(n > 8, `${n} animals came along`);
    p.resize(300, 900); run(p, .1); assert.ok(p.creatures.filter(c => c.x > -100 && c.y > -100 && c.x < 400 && c.y < 1000).length > n * .8, 'they are in the water of the new size');
    p.setLifeScale(6); run(p, 1); p.setLifeScale(1); p.startFromEggs(); run(p, 1); p.resize(60, 40); p.populate(); run(p, 3); p.resize(5000, 300); run(p, 1);
  });
  for (const r of R.relations.all()) it(`relation ${r.id} changes what happens between a pair that matches`, () => {
    const meet = on => {
      const p = pool({ flora: { density: 0, placed: R.plants.all().slice(0, 60).map((q, i) => ({ plant: q.id, x: .3 + i % 8 * .05, y: .3 + Math.floor(i / 8) * .08 })) } }, { w: 1000, h: 600, air: { hum: 80 } });
      for (const o of R.relations.all()) p.setRule(o.id, { on: o.id !== r.id || on }); for (const rule of ['breeding', 'newcomers', 'sickness', 'plankton', 'bloom']) p.setRule(rule, { on: false }); p.populate();
      R.species.all().forEach((s, i) => { for (const age of [.05, .5]) put(p, s.id, 300 + i % 8 * 50, 180 + Math.floor(i / 8) * 48, { h: i, age }); }); const out = []; run(p, 12, () => out.push(digest(p))); return out;
    };
    const a = meet(true), b = meet(true), c = meet(false); assert.deepEqual(a, b, 'the same pool twice'); assert.notDeepEqual(a, c, `${r.id} never did anything`);
  });
});
