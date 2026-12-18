// Habits: behavior as data (src/engine/habits.js), in the C++ engine that the page and the panel use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { R, json, pool } from './helpers/engine.mjs';
import { MOST_HABITS, cleanHabits, notices } from '../src/engine/habits.js';

/** Lets koi with these habits swim, calls look(creatures, pool) every second from `from` on, and returns the mean of what it says. */
function koi(habits, look, { seconds = 30, count = 4, from } = {}) {
  const def = json(R.species.get('koi'));
  try {
    R.species.set({ ...def, behaviors: { banks: true }, diet: { pellet: 1 }, habits }); const p = pool({ water: { current: 1, stream: 2 } }, { w: 900, h: 700, random: 3 }); p.setRule('newcomers', { on: false }); p.populate();
    p.spawnGroup('koi', { count }); let sum = 0, n = 0; for (let i = 0; i < seconds; i++) { for (let k = 0; k < 30; k++) p.step(1 / 30); if (i >= (from ?? seconds / 2)) { const v = look(p.creatures.filter(c => c.alive), p); if (Number.isFinite(v)) { sum += v; n++; } } } return sum / n;
  } finally { R.species.reset('koi'); }
}
const mean = l => l.reduce((a, b) => a + b, 0) / l.length, fromMiddle = (l, w) => mean(l.map(c => Math.hypot(c.x - w.w / 2, c.y - w.h / 2)));
test('to the middle, away from it, and round it', () => {
  const at = act => koi([{ see: 'middle', act, within: 600, keep: 100, strength: 3 }], fromMiddle), a = at('toward'), b = at('away'), c = at('circle');
  assert.ok(a < 190, `toward: ${a}`); assert.ok(b > 260, `away: ${b}`); assert.ok(c > 50 && c < 200, `circle: ${c}`);
});
test('against the current or with it', () => {
  const head = act => koi([{ see: 'current', act, strength: 3 }], l => mean(l.filter(c => c.x > 130 && c.x < 770 && c.y > 120 && c.y < 580).map(c => Math.cos(c.h))), { count: 8, from: 0, seconds: 8 }); // the stream pulls to the right
  const along = head('along'), against = head('away'); assert.ok(along > .5, `with it: ${along}`); assert.ok(against < -.5, `against it: ${against}`);
});
test('only when it is time for it', () => {
  const pace = to => koi([{ see: 'nothing', act: 'still', to }], (l, p) => { const now = l.map(c => [c.x, c.y]), was = p.was; p.was = now; return was?.length === now.length ? mean(now.map(([x, y], i) => Math.hypot(x - was[i][0], y - was[i][1]))) : NaN; });
  const full = pace(0), always = pace(1.1); assert.ok(full > 5, `full animals don't stop: ${full}`); assert.ok(always < full * .5, `those that are to stay do: ${always} and ${full}`);
});
test('which kinds a habit is about', () => {
  const all = { species: R.species.all(), plants: R.plants.all(), foods: R.foods.all() }, sp = R.species.get('clownfish'), ids = (h, list) => { const m = notices({ who: 'any', ...h }, sp, all); return list.filter((_, i) => m[i]).map(x => x.id); };
  assert.deepEqual(ids({ see: 'kin' }, all.species), ['clownfish']); assert.ok(ids({ see: 'hunter' }, all.species).length > 0); assert.deepEqual(ids({ see: 'animal', who: 'tang' }, all.species), ['tang']); assert.ok(ids({ see: 'plant', who: '#anemone' }, all.plants).includes('anemone')); assert.deepEqual(ids({ see: 'food' }, all.foods).sort(), ['pellet', 'plankton']);
});
test('odd habits are made safe', () => { const l = cleanHabits([{ see: 'ghosts', strength: 1e9 }, 5, null, ...Array(9).fill({})]); assert.equal(l.length, MOST_HABITS); assert.equal(l[0].see, 'kin'); assert.equal(l[0].strength, 6); assert.deepEqual(cleanHabits('x'), []); });
test('every habit in the content means something', () => { for (const sp of R.species.all()) for (const h of sp.habits) if (['animal', 'food', 'plant', 'hunter', 'prey'].includes(h.see)) assert.ok(notices(h, sp, { species: R.species.all(), plants: R.plants.all(), foods: R.foods.all() }).some(Boolean), `${sp.id}: ${h.see} ${h.who}`); });
