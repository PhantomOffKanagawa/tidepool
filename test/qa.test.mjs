// The quality checks (src/qa, scripts/qa.mjs): the same choices give the same pool, what is wrong is noticed, and what is fine is left alone.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { R } from './helpers/content.mjs';
import { installCanvas } from './helpers/canvas.mjs';
import { live, mistakes, address } from '../scripts/qa.mjs';
import { loadEngine } from '../src/native/pool.js';
import { Watch } from '../src/qa/watch.js';
import { makePool } from '../src/qa/run.js';
import { change, isOn, keyframes, query, SCREENS, screenOf, SETTINGS, summary, tidy, valueAt, VARIANTS, without } from '../src/qa/settings.js';
import { lanesFor, leastHeight, tracksOf } from '../src/qa/timeline.js';
import device from '../native/pool.config.mjs';
import { sprites } from '../dashboard/ecology.js';

it('every species has a distinct Studio portrait within the 14 by 10 canvas', () => {
  const shapes = new Set();
  for (const { id } of R.species.all()) {
    assert.ok(sprites[id], id);
    const rows = sprites[id].split('/');
    assert.ok(rows.length <= 10 && rows.every(row => row.length <= 14 && /^[ pase]+$/.test(row)), id);
    const shape = sprites[id].replace(/[pase]/g, '#');
    assert.ok(!shapes.has(shape), id);
    shapes.add(shape);
  }
});

/** A pool made of nothing but a list of animals that the test moves itself. */
function puppets(...creatures) {
  const pool = { creatures: creatures.map((c, i) => ({ id: i + 1, sp: R.species.get(c.kind || 'koi'), x: 90, y: 90, h: 0, len: 60, width: 12, energy: 1, part: .3, alive: true, mode: 'cruise', speed: 30, hunts: -1, ...c })), foods: [], eggs: [], stats: { births: 0, deaths: 0, eaten: 0 }, w: 180, h: 180, roam: 20, area: { fauna: { koi: 2, pike: 1 } }, expected: () => 0 }, watch = new Watch(pool);
  return { pool, watch, one: pool.creatures[0], run(seconds, each) { for (let i = 0; i < seconds * 30; i++) { each?.(pool.creatures[0], i / 30); watch.look(); } return watch.events.map(e => e.kind); } };
}

describe('the watcher', () => {
  const swim = (c, t) => { c.x = 90 + 60 * Math.sin(t / 4); };
  it('has nothing to say about an animal that swims', () => assert.deepEqual(puppets({}).run(60, swim), []));
  it('sees circling, with its share of the time', () => { const p = puppets({}); assert.ok(p.run(60, (c, t) => { c.h = t * 1.2; swim(c, t); }).includes('circling')); assert.ok(p.watch.findings().some(f => f.what === 'circling' && f.at.length)); });
  it('does not call turning to and fro circling', () => assert.deepEqual(puppets({}).run(60, (c, t) => { c.h = Math.sin(t) * 2; swim(c, t); }), []));
  it('sees a jump, but not a way around the edge of a loop', () => {
    const jump = c => { if (c.x < 150) c.x += 1; else c.x = -20; }; const p = puppets({ x: 140 }); assert.ok(p.run(2, jump).includes('jump'));
    const q = puppets({ x: 190 }); q.pool.wrap = true; assert.deepEqual(q.run(2, c => { c.x += 1; if (c.x > 200) c.x -= 220; }), []);
  });
  it('sees a head that turns at once', () => { const p = puppets({}); p.run(1, swim); p.one.h = 3; assert.ok(p.run(1).includes('twist')); });
  it('sees one that does not move, unless it lives on the floor', () => { assert.ok(puppets({}).run(60).includes('still')); assert.deepEqual(puppets({ kind: 'crab' }).run(60), []); });
  it('sees large ones on top of each other', () => assert.ok(puppets({}, { x: 92 }).run(8, c => { c.x += .05; }).includes('pile')));
  it('tells who ate whom, and who only left', () => {
    const p = puppets({ kind: 'pike', hunts: 2 }, { kind: 'minnow', len: 20, x: 60 }, { kind: 'minnow', len: 20, x: 30 }); p.run(1); p.pool.creatures.splice(1, 1); p.pool.stats.eaten = 1; p.one.hunts = -1; p.run(1); p.pool.creatures.pop(); p.run(1);
    assert.deepEqual(p.watch.events.map(e => [e.kind, e.animal, e.other]), [['chase', 'pike', 'minnow'], ['caught', 'pike', 'minnow'], ['left', 'minnow', undefined]]); assert.deepEqual(p.watch.hunts, { 'pike > minnow': { chases: 1, catches: 1 } });
  });
  it('tells hunger from old age', () => { const p = puppets({}, { x: 20 }); p.run(1); p.one.alive = false; p.one.energy = 0; Object.assign(p.pool.creatures[1], { alive: false, part: 1 }); p.run(1); assert.deepEqual(p.watch.events.map(e => e.kind), ['hunger', 'age']); });
});
describe('pools for the checks', () => {
  before(() => { installCanvas(); return loadEngine(); });
  for (const screen of Object.keys(SCREENS)) it(`are the same again on ${screen}`, async () => { const run = { area: 'reef', seed: 3, screen }, a = await live(run, 40), other = makePool({ area: 'pond', seed: 9 }); other.step(1 / 30); const b = await live(run, 40); assert.deepEqual(a.report(), b.report()); assert.deepEqual(a.events, b.events); assert.ok(a.series.at(-1).total > 3); });
  it('can hold one kind alone', async () => { for (const animal of ['koi', 'crab', 'manta']) { const w = await live({ area: 'reef', animal, count: 2 }, 60); assert.deepEqual(w.series.at(-1).counts, { [animal]: 2 }, animal); } });
  // Before one bit of food went to one animal only, and before an animal slowed down for a bit beside it, minnows went around 18 % of the time here; since then 11 %.
  it('keep minnows from swimming in circles around food', async () => { let sum = 0, n = 0; for (const area of ['pond', 'abyss']) for (const seed of [1, 2]) { const w = await live({ area, seed }, 300), k = w.kinds.minnow; assert.ok(k.timed > 5000, `${area} #${seed}: minnows live there`); sum += k.round / k.timed; n++; } assert.ok(sum / n < .15, `minnows circle ${Math.round(100 * sum / n)} % of the time`); });
  it('have an address', () => assert.equal(address(tidy({ area: 'reef', seed: 2 }), 12), '#area=reef&seed=2&screen=panel&t=12'));
});
describe('the settings of a checked pool', () => {
  it('survive an address, for every variant', () => { for (const v of VARIANTS) { const run = change(tidy({ area: 'reef', seed: 4 }), v.set); assert.ok(isOn(run, v), v.name); assert.deepEqual(tidy(Object.fromEntries(new URLSearchParams(query(run)))), run); assert.deepEqual(change(run, without(v)), tidy({ area: 'reef', seed: 4 })); } });
  it('with smooth motion too, which is off as on a panel', () => { assert.equal(screenOf(tidy({})).glide, false); const run = tidy({ area: 'reef', glide: 'true' }); assert.equal(screenOf(run).glide, true); assert.deepEqual(summary(run), ['Smooth motion']); assert.deepEqual(tidy(Object.fromEntries(new URLSearchParams(query(run)))), run); assert.deepEqual(change(run, { glide: false }), tidy({ area: 'reef' })); });
  it('also when a loop is switched off', () => { const run = tidy({ screen: 'loop', wrap: false }); assert.equal(screenOf(run).wrap, false); assert.deepEqual(tidy(Object.fromEntries(new URLSearchParams(query(run)))), run); });
  it('take nothing unknown or out of range', () => assert.deepEqual(tidy({ area: '<b>', seed: -4, screen: 'constructor', cols: 1e9, sky: 'x', temp: 'hot', evil: 1 }), { area: 'pond', seed: 1, screen: 'panel', cols: 192 }));
  it('leave the size of the old arrangement behind', () => { const run = change(tidy({ cols: 20, co2: 2000 }), { screen: 'wide' }); assert.equal(screenOf(run).cols, SCREENS.wide.cols); assert.deepEqual(summary(run), ['CO₂ 2000 ppm']); });
  it('keep keyframes in order and within limits, and go round', () => {
    assert.equal(tidy({ co2: '9999@90,500@20,x@5,500@180' }).co2, '500@0,3000@90,500@180'); assert.equal(tidy({ co2: '2000@50' }).co2, 2000); assert.equal(tidy({ co2: '@,@' }).co2, undefined); assert.equal(tidy({ cols: '8@0,64@9' }).cols, undefined);
    const v = '400@0,2000@80,400@160'; for (const [t, want] of [[0, 400], [40, 1200], [80, 2000], [160, 400], [200, 1200]]) assert.equal(valueAt(v, t), want, String(t)); assert.equal(valueAt(600, 99), 600); assert.equal(keyframes(600), null); assert.deepEqual(summary(tidy({ co2: v })), ['CO₂ 400 to 2000 ppm']);
  });
  it('are named once', () => assert.equal(new Set(SETTINGS.map(s => s.key)).size, SETTINGS.length));
});
describe('light and air in a checked pool', () => {
  before(() => { installCanvas(); return loadEngine(); });
  it('are there from the first moment', () => { const p = makePool({ sky: 'night', season: 'winter', co2: 2000, temp: 34, pm: 80 }); assert.equal(p.night, 1); assert.equal(p.year, 0); assert.equal(p.airQ, 1); assert.equal(p.warmth, 1); assert.equal(p.dust, 1); assert.equal(makePool({ sky: 'dusk' }).night, .5); assert.equal(makePool({}).night, -1); });
  it('follow keyframes, the same way every time', async () => { const run = { co2: '450@0,2200@30,450@60' }, p = makePool(run); for (let i = 0; i < 900; i++) p.step(1 / 30); assert.ok(p.airQ > .9, String(p.airQ)); for (let i = 0; i < 900; i++) p.step(1 / 30); assert.ok(p.airQ < .1, String(p.airQ)); const a = await live(run, 40), b = await live(run, 40); assert.deepEqual(a.events, b.events); });
  it('change how the pool goes, the same way every time', async () => { const a = await live({ temp: 10 }, 30), b = await live({ temp: 10 }, 30), c = await live({}, 30); assert.deepEqual(a.report(), b.report()); assert.notDeepEqual(a.report(), c.report()); });
});
describe('the look through the content', () => {
  it('finds no mistakes in what is there', () => assert.deepEqual(mistakes(R, device).filter(m => m.level === 'bad'), []));
  it('finds a hunter without prey, unknown animals, and a missing home', () => {
    const area = R.areas.prepare({ id: 'bad1', fauna: { pike: 2, clownfish: 2, nobody: 1 } }), own = { ...R, areas: { all: () => [area] } }; own.species = R.species; own.foods = R.foods; own.plants = R.plants; const text = mistakes(own, { areas: ['gone'] }).map(m => m.text).join('\n');
    for (const t of ['no animal "nobody"', 'clownfish misses its home plant', 'no area "gone"', 'bad1 is not on the panel']) assert.ok(text.includes(t), t + '\n' + text);
  });
});
it('every key on the page does one thing', async () => {
  const { readFileSync } = await import('node:fs'), text = readFileSync(new URL('../src/qa/main.js', import.meta.url), 'utf8'), part = text.slice(text.indexOf('const KEYS = {'), text.indexOf('}, ACTS')), keys = [...part.matchAll(/\['[^']*', '([^']+)', '/g)].map(m => m[1]);
  assert.ok(keys.length > 35, String(keys.length)); assert.equal(new Set(keys).size, keys.length, keys.join(' '));
});
describe('the timeline', () => {
  const run = tidy({ season: 'cycle', sky: 'cycle', co2: '450@0,2200@90,450@180', temp: '14@0,30@90,14@180', hum: 40 }), tracks = tracksOf(run);
  it('has a lane for everything that changes, and says its level', () => {
    assert.deepEqual(tracks.map(t => t.name), ['Daylight', 'Season', 'CO₂', 'Temperature']); assert.deepEqual(tracks.map(t => t.says(0)), ['12:00', 'Winter', '450 ppm', '14 °C']); assert.deepEqual(tracks.map(t => t.says(120)), ['00:00', 'Summer', '1617 ppm', '24.7 °C']);
    for (const t of tracks) for (let s = 0; s < 300; s += 7) assert.ok(t.at(s) >= 0 && t.at(s) <= 1, t.name); assert.deepEqual(tracksOf(tidy({ co2: 2000 })), []);
  });
  it('shows more rows the taller it is, and never loses a lane or leaves the box', () => {
    let before = 0; for (const h of [leastHeight(tracks), 250, 330, 420, 600]) { const l = lanesFor(tracks, h, new Set(['circling', 'pile'])); assert.equal(l.filter(x => x.kind === 'track').length, 4); assert.ok(l.length >= before); before = l.length; const last = l.at(-1); assert.ok(Math.abs(last.y + last.h - h) < .01, `${h}: ${last.y + last.h}`); } assert.ok(before > 10);
  });
});
it('the page listens to its address', async () => {
  const { readFileSync } = await import('node:fs'), { Script } = await import('node:vm'), { renderPage } = await import('../scripts/build.mjs'), html = await renderPage('qa'), code = html.match(/<script>([\s\S]*)<\/script>/)[1]; new Script(code);
  for (const word of ['hashchange', 'ResizeObserver', 'keydown']) assert.ok(code.includes(word), word); assert.ok(readFileSync(new URL('../src/qa/main.js', import.meta.url), 'utf8').split('\n').every(l => !/;\s*\/\/ .*;\s*\S/.test(l)));
});
