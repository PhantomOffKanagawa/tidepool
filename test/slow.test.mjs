// Slow life: the time of year, a pool that grows in over three weeks, and rare guests. The same in the page and in the C++ engine.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';
import { GUEST_TIMES, guestMinutes, NAME_TIMES, nameSeconds } from '../src/app/panelFields.js';
import { LIFE } from '../src/app/hash.js';
import { FONT, letters } from '../src/native/font.js';
import { R } from './helpers/content.mjs';
import { ripe, yearAt } from '../src/engine/climate.js';
import { EnginePool, loadEngine } from '../src/native/pool.js';
import { installCanvas } from './helpers/canvas.mjs';
import { picture, differ, mean } from './helpers/engine.mjs';
installCanvas(); await loadEngine();
const pool = (id, seed = 5) => { const w = new EnginePool(seed); w.resize(700, 700); w.setArea(R.areas.get(id)); w.populate(); return w; }, run = (w, s) => { for (let i = 0; i < s * 60; i++) w.step(1 / 60); };

describe('the time of year', () => {
  it('follows the date, half a year apart in the south', () => {
    for (const [d, y] of [['2026-12-21', 0], ['2027-03-21', .25], ['2027-06-21', .5], ['2027-09-21', .75]]) { const at = yearAt(Date.parse(d)), off = Math.abs(at - y); assert.ok(Math.min(off, 1 - off) < .02, `${d}: ${at}`); }
    assert.ok(Math.abs(yearAt(Date.parse('2026-12-21'), true) - .5) < .02);
  });
  it('is the same on the panel, which gets the day of the year from Home Assistant', () => {
    const [, add, year] = /season\(int day, bool south, int choice\).*?\(day \+ ([\d.]+)f\) \/ ([\d.]+)f/.exec(readFileSync(join(root, 'native/esphome/components/tidepool/pool_panel.h'), 'utf8')), panel = (day, south) => ((day + +add) / +year + (south ? .5 : 0)) % 1;
    for (const south of [false, true]) for (let day = 1; day <= 365; day += 13) { const at = Date.UTC(2027, 0, day, 12), off = Math.abs(panel(day, south) - yearAt(at, south)); assert.ok(Math.min(off, 1 - off) < .005, `day ${day}: ${off}`); }
  });
  it('colors the light a little, and not without seasons', () => {
    // the same pool at the same moment in every season: the light of the season lies over the whole picture, so its mean color says which it is
    const light = season => { const w = pool('pond'); w.season = season; run(w, .1); return mean(picture(w)); };
    const none = light('none'), seen = ['winter', 'spring', 'summer', 'autumn'].map(light).map(c => c.map((v, k) => Math.round(v / none[k] * 256))); assert.equal(new Set(seen.map(String)).size, 4, String(seen)); assert.ok(seen.every(c => c.some(v => v !== 256)), String(seen));
    for (const c of seen) for (const v of c) assert.ok(v > 160, String(c));
  });
  it('makes plants taller in summer than in winter', () => { const tall = season => { const w = pool('pond'); w.season = season; w.setRule('plants', { growth: 10 }); run(w, 240); const l = w.flora().filter(p => p.grow > 0); return l.reduce((s, p) => s + p.grow, 0) / l.length; }, summer = tall('summer'), winter = tall('winter'); assert.ok(summer > winter * 1.3, `${summer} in summer, ${winter} in winter`); });
});
const choices = name => JSON.parse('[' + new RegExp(name + '\\[\\w+\\] = \\{(.*?)\\}').exec(readFileSync(join(root, 'native/src/choices.h'), 'utf8'))[1] + ']');
it('how often guests come is the same list on the panel', () => assert.deepEqual(choices('GUEST_MINUTES'), [-1, ...GUEST_TIMES.map(([k]) => guestMinutes(k))]));
it('how often an animal is named is the same list on the panel', () => assert.deepEqual(choices('NAME_SECONDS'), [-1, ...NAME_TIMES.map(([k]) => nameSeconds(k))]));
describe('a new pool', () => {
  it('starts with some plants, gets more every week and has all after three', () => {
    const up = age => Array.from({ length: 500 }, (_, i) => ripe(age, i / 500)), count = age => up(age).filter(x => x > .05).length; assert.ok(count(0) > 80 && count(0) < 200, String(count(0))); let last = 0;
    for (const day of [0, 4, 8, 12, 16, 21]) { const n = up(day / 21).reduce((a, b) => a + b, 0); assert.ok(n > last, `day ${day}`); last = n; } assert.equal(last, 500);
  });
});
describe('rare guests', () => {
  it('every area has some, and none of them lives there', () => { for (const a of R.areas.all()) { const l = Object.keys(a.rare); assert.ok(l.length, a.id); for (const id of l) { assert.ok(R.species.has(id), id); assert.ok(!(id in a.fauna), `${id} lives in ${a.id}`); } } });
  it('one comes, stays unharmed, leaves again and lays no eggs', () => {
    const w = pool('reef'); assert.equal(w.guestHere(), undefined); assert.ok(w.callGuest('manta')); assert.equal(w.guestHere().sp.id, 'manta'); assert.ok(!w.callGuest(), 'never two at once'); run(w, 60); assert.equal(w.guestHere()?.sp.id, 'manta');
    w.setRule('guests', { stay: 30 }); run(w, 120); assert.equal(w.guestHere(), undefined, 'it has left'); assert.ok(!w.creatures.some(c => c.sp.id === 'manta') && !w.eggs.some(e => e.sp.id === 'manta'));
  });
  it('comes by itself as often as is chosen, or never', () => {
    const w = pool('reef'); w.setRule('guests', { every: 0 }); run(w, 600); assert.equal(w.guestHere(), undefined); w.setRule('guests', { every: 10 }); let came = false; for (let i = 0; i < 60 && !came; i++) { run(w, 60); came = !!w.guestHere(); } assert.ok(came);
  });
});
describe('how long a life takes', () => {
  it('slows down eggs and growing up and nothing else, and can change at any time', () => {
    const w = pool('reef'); w.setLifeScale(36); w.startFromEggs(); const eggs = w.eggs.length, part = () => w.eggs.reduce((s, e) => s + e.t / e.hatch, 0) / w.eggs.length; run(w, 120); assert.equal(w.eggs.length, eggs); assert.ok(!w.creatures.length); const slow = part(); assert.ok(slow > .02 && slow < .4, String(slow));
    w.setLifeScale(1); assert.ok(Math.abs(part() - slow) < .01); run(w, 120); assert.ok(w.creatures.length > 3);
    const old = new Map(w.creatures.map(c => [c.id, c.part])); w.setLifeScale(1008); run(w, 60); let moved = 0; for (const c of w.creatures) if (old.has(c.id)) { assert.ok(c.part - old.get(c.id) < .002); moved += c.speed > 5; } assert.ok(moved > 1);
  });
  it('ages nobody at once when lives go from long to short', () => { const w = pool('pond'); w.setLifeScale(4320); run(w, 100); const old = new Map(w.creatures.map(c => [c.id, c.part])); w.setLifeScale(1); run(w, .2); let n = 0; for (const c of w.creatures) if (old.has(c.id)) { n++; assert.ok(c.part - old.get(c.id) < .01, `${c.part - old.get(c.id)} of a life in a moment`); } assert.ok(n > 3); });
  it('loses nobody to hunger or hunters within a quarter of an hour when it is a month', () => { const w = pool('pond'); w.setLifeScale(4320); const d = w.stats.deaths, e = w.stats.eaten; run(w, 900); assert.ok(w.stats.deaths - d < 3 && w.stats.eaten - e < 2, `${w.stats.deaths} ${w.stats.eaten}`); });
  it('shows the name of one that hatches from six hours on, unless names are off', () => {
    for (const [life, every, shows] of [[36, 300, true], [6, 300, false], [36, 0, false]]) { const w = pool('reef'); w.setRule('names', { every, lasts: 10 }); w.startFromEggs(); w.setLifeScale(1); for (let i = 0; i < 1200 && Math.max(...w.eggs.map(e => e.t / e.hatch)) < .97; i++) run(w, .1); w.setLifeScale(life); let named = false; for (let i = 0; i < 200 && !w.stats.births; i++) run(w, .5); run(w, .1); named = !!w.named && w.creatures.some(c => c.id === w.named && c.part < .05); assert.equal(named, shows, `${life} ${every}`); }
  });
  it('is the same list on the panel', () => assert.deepEqual(choices('LIFE_TIMES'), LIFE.map(l => l[2])));
});
it('algae that nobody eats does not keep plankton from growing', () => { // in the deep sea it did, and the fish stayed away from where there was no food
  const w = pool('deepsea'); let plankton = 0, seen = 0, all = 0; for (let i = 0; i < 300; i++) { run(w, 1); if (i < 60) continue; plankton += w.foods.filter(f => f.type.id === 'plankton').length; for (const c of w.creatures) { all++; seen += c.x > 0 && c.y > 0 && c.x < w.w && c.y < w.h; } } assert.ok(plankton / 240 > 3, `${plankton / 240}`); assert.ok(seen / all > .3, `${seen / all}`);
});
it('another fullness does not start the pool over', () => { const w = pool('reef'); run(w, 20); const ids = new Set(w.creatures.map(c => c.id)), was = w.creatures.length; w.crowd = 2; run(w, 90); const more = w.creatures.length; assert.ok(more > was * 1.2, `${was} ${more}`); assert.ok(w.creatures.some(c => ids.has(c.id))); w.crowd = .5; run(w, 150); assert.ok(w.creatures.length < more * .7, `${more} ${w.creatures.length}`); });
describe('names', () => {
  it('one animal in view is outlined for a while, also while it swims', () => {
    const w = pool('reef'); w.setRule('names', { every: 0, lasts: 8 }); run(w, 5); assert.ok(!w.named); assert.ok(w.nameOne()); const c = w.creatures.find(c => c.id === w.named); assert.ok(c.alive && c.x > 0 && c.x < w.w && c.y > 0 && c.y < w.h); run(w, 2); for (let k = 0; k < 20 && !w.named; k++) { w.nameOne(); run(w, 2); } /* the first one may have swum off */ assert.ok(w.named); run(w, 8); assert.ok(!w.named);
    // the outline and the name are in the engine's picture: the same moment of the pool looks different once an animal is named
    const p = pool('reef'); p.setRule('names', { every: 0, lasts: 8 }); run(p, 5); let bare; for (;;) { bare = picture(p); if (p.nameOne()) break; run(p, 1); } const n = differ(picture(p), bare); assert.ok(n > 60, `the name shows on ${n} LEDs`); assert.equal(differ(picture(p), picture(p), 0), 0);
  });
  it('stays exactly as long as is chosen, whatever the animal does and however fast the pool runs', () => { for (const pace of [.5, 1, 2]) { const w = pool('lagoon'); w.pace = pace; w.setRule('names', { every: 0, lasts: 40 }); for (let k = 0; k < 8; k++) { while (!w.nameOne()) run(w, 1); const as = w.namedAs.id; let n = 0; while (w.named && n < 400) { run(w, .25); n++; if (w.named) assert.equal(w.namedAs.id, as); } const s = n * .25 / pace; assert.ok(Math.abs(s - 39.5) < 1.2, `${s} s`); } } });
  it('can name every animal, also the first one', () => { for (let k = 0; k < 30; k++) { const w = pool('lagoon', k); for (let i = 0; i < 20; i++) if (w.nameOne()) assert.ok(w.creatures.some(c => c.id === w.named)); assert.ok(w.creatures.every(c => c.id > 0)); } });
  it('moves to another of its kind when the animal swims out of view', () => { const w = pool('reef'); w.setRule('names', { every: 0, lasts: 8 }); const inside = c => c.alive && c.x > 0 && c.y > 0 && c.x < w.w && c.y < w.h; for (let k = 0; k < 40; k++) { if (!w.nameOne()) continue; for (let i = 0; i < 8 && w.named; i++) { run(w, 1); if (!w.named) break; const c = w.creatures.find(c => c.id === w.named); assert.ok((c && inside(c)) || !w.creatures.some(c => c.sp.id === w.namedAs.id && inside(c))); } } });
  it('comes by itself exactly as often as is chosen, also when the area changes', () => { const w = pool('reef'); w.setRule('names', { every: 0 }); run(w, 300); assert.ok(!w.named); w.setRule('names', { every: 30, lasts: 8 }); const at = []; let was = 0; for (let i = 0; i < 1200; i++) { run(w, .25); if (i === 500) w.populate(); if (w.named && !was) at.push(i * .25); was = w.named; } assert.ok(at.length >= 9, String(at)); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 29.5 && at[i] - at[i - 1] < 34, String(at)); });
  it('has letters for every name, as wide as they need', () => { for (const s of R.species.all()) for (const ch of letters(s.name)) assert.ok(ch === ' ' || FONT[ch.charCodeAt(0) - 32].slice(1).some(Boolean), s.name); });
});
