// Watches a pool while it runs and writes down what happens: who hunts whom, who dies of what, and what looks wrong. Everything has its time, so
// that a person can look at that moment (src/qa/main.js) and an LLM can read it (scripts/qa.mjs).
import { registries as R } from '../engine/registries.js';

/** From where on something is worth a look. Shares are from 0 to 1. Change them here only, with the reason in the commit. */
export const LIMITS = {
  turns: 2, turnsIn: 20,        // an animal circles when it turns around this many times within this many seconds
  circling: .25,                // share of the time that a kind spends circling
  jump: 6,                      // moves this many times farther in one step than its speed allows, and more than 4 units
  twist: 2.2,                   // radians that a head turns in a tenth of a second
  pile: .12,                    // share of time that a large animal lies on top of another large one
  large: 40,                    // units long: an animal that counts as large
  corners: .4,                  // share of the time in view spent in the corners, which are a quarter of the pool
  still: 45,                    // seconds without moving a tenth of its own length, for an animal of open water
  hunger: .5,                   // share of deaths that are by hunger, from 4 deaths on
  inView: .25                   // share of animals in view, on average
};

const TAU = Math.PI * 2, turn = (from, to) => { let d = (to - from) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
/** How an event is told, and whether it looks like a mistake. */
export const KINDS = {
  hatched: 'hatched', arrived: 'arrived', left: 'left', chase: 'starts a hunt', caught: 'catches', hunger: 'starved', age: 'died of old age', illness: 'died of illness or stings',
  circling: 'swims in circles', jump: 'jumps', twist: 'turns on the spot at once', pile: 'lies on another one', still: 'does not move'
};
const WRONG = new Set(['circling', 'jump', 'twist', 'pile', 'still']);

export class Watch {
  constructor(pool) {
    this.pool = pool; this.events = []; this.animals = new Map(); this.kinds = {}; this.hunts = {}; this.series = []; this.ticks = 0; this.eaten = pool.stats.eaten; this.births = pool.stats.births;
    this.look(true);
  }
  get time() { return this.ticks / 30; }
  kind(id) { return this.kinds[id] ||= { seen: 0, circling: 0, timed: 0, round: 0, deaths: {}, hatched: 0, piled: 0, looked: 0, corner: 0, inView: 0, energy: 0 }; }
  note(kind, a, more = {}) { this.events.push({ t: Math.round(this.time * 10) / 10, kind, id: a.id, animal: a.sp, x: Math.round(a.x), y: Math.round(a.y), wrong: WRONG.has(kind), ...more }); }

  /** Call after every step of TICK seconds. */
  look(first = false) {
    const pool = this.pool, here = new Set(), five = this.ticks % 6 === 0, second = this.ticks % 30 === 0;
    for (const c of pool.creatures) {
      here.add(c.id); let a = this.animals.get(c.id);
      if (!a) { a = this.meet(c); if (!first) { const hatched = pool.stats.births > this.births && c.part < .05; if (hatched) { this.births++; this.kind(a.sp).hatched++; } this.note(hatched ? 'hatched' : 'arrived', a); } }
      if (a.alive && !c.alive) this.died(a, c);
      if (a.alive) { this.moved(a, c); this.hunting(a, c); if (five) this.turned(a); }
    }
    this.gone(here); this.births = Math.max(this.births, pool.stats.births);
    if (second) this.everySecond();
    this.ticks++;
  }
  meet(c) {
    const a = { id: c.id, sp: c.sp.id, floor: c.sp.layer === 'floor', x: c.x, y: c.y, h: c.h, len: c.len, speed: c.speed, alive: c.alive, energy: c.energy, hunts: -1, turned: 0, past: [], circles: false, everCircled: false, at: [c.x, c.y], since: this.time, quiet: {} };
    this.animals.set(c.id, a); this.kind(a.sp).seen++; return a;
  }
  died(a, c) { const why = c.energy <= .001 ? 'hunger' : c.part >= 1 ? 'age' : 'illness', d = this.kind(a.sp).deaths; a.alive = false; d[why] = (d[why] || 0) + 1; this.note(why, a); }
  /** Says the same of one animal at most every 20 seconds. */
  wrong(kind, a, more) { if (a.quiet[kind] > this.time) return; a.quiet[kind] = this.time + 20; this.note(kind, a, more); }

  moved(a, c) {
    const p = this.pool, round = (d, size) => p.wrap && Math.abs(d) > size / 2 ? d - Math.sign(d) * size : d;
    const dx = round(c.x - a.x, p.w + 2 * p.roam), dy = round(c.y - a.y, p.h + 2 * p.roam), way = Math.hypot(dx, dy), able = Math.max(a.speed, c.speed, 20) / 30;
    if (way > 4 && way > able * LIMITS.jump) this.wrong('jump', a, { far: Math.round(way) });
    const d = turn(a.h, c.h); a.turned += d; a.lately = (a.lately || 0) * .67 + d; if (Math.abs(a.lately) > LIMITS.twist) this.wrong('twist', a);
    a.x = c.x; a.y = c.y; a.h = c.h; a.len = c.len; a.speed = c.speed; a.energy = c.energy; a.width = c.width;
    if (Math.hypot(a.x - a.at[0], a.y - a.at[1]) > a.len * .1) { a.at = [a.x, a.y]; a.since = this.time; }
    else if (!a.floor && c.mode !== 'rest' && c.mode !== 'ambush' && this.time - a.since > LIMITS.still) this.wrong('still', a);
  }
  hunting(a, c) {
    const id = c.hunts ?? -1; if (id === a.hunts) return; const prey = this.animals.get(id); if (id >= 0 && !prey) return; /* met a moment later */ a.hunts = id; if (!prey) return;
    const h = this.hunts[`${a.sp} > ${prey.sp}`] ||= { chases: 0, catches: 0 }; if (a.lastPrey !== id) { h.chases++; this.note('chase', a, { other: prey.sp, otherId: id }); } a.lastPrey = id;
  }
  /** Five times a second: has it gone around twice within the last 20 seconds? */
  turned(a) {
    a.past.push(a.turned); if (a.past.length > LIMITS.turnsIn * 5 + 1) a.past.shift(); if (a.past.length <= LIMITS.turnsIn * 5) return;
    const around = Math.abs(a.turned - a.past[0]) / TAU, k = this.kind(a.sp); k.timed++; if (around >= LIMITS.turns) k.round++;
    if (around >= LIMITS.turns && !a.circles) { a.circles = true; if (!a.everCircled) { a.everCircled = true; k.circling++; } this.note('circling', a); } else if (around < LIMITS.turns / 2) a.circles = false;
  }
  /** Those that are not in the pool any more: eaten, or left. */
  gone(here) {
    for (const [id, a] of this.animals) {
      if (here.has(id) || a.gone) continue; a.gone = true; if (!a.alive) continue; a.alive = false;
      if (this.eaten < this.pool.stats.eaten) {
        this.eaten++; const hunter = [...this.animals.values()].find(h => h.alive && h.lastPrey === id) || null, d = this.kind(a.sp).deaths; d.eaten = (d.eaten || 0) + 1;
        if (hunter) { (this.hunts[`${hunter.sp} > ${a.sp}`] ||= { chases: 1, catches: 0 }).catches++; this.note('caught', hunter, { other: a.sp, otherId: id, x: Math.round(a.x), y: Math.round(a.y) }); }
      } else this.note('left', a);
    }
    this.eaten = this.pool.stats.eaten;
  }
  everySecond() {
    const p = this.pool, alive = [...this.animals.values()].filter(a => a.alive), counts = {}; let inView = 0;
    for (const a of alive) {
      const k = this.kind(a.sp), seen = a.x > 0 && a.y > 0 && a.x < p.w && a.y < p.h; counts[a.sp] = (counts[a.sp] || 0) + 1; k.looked++; k.energy += a.energy;
      if (seen) { inView++; k.inView++; if ((a.x < p.w / 4 || a.x > p.w * .75) && (a.y < p.h / 4 || a.y > p.h * .75)) k.corner++; }
      if (a.len < LIMITS.large) continue;
      const on = alive.find(b => b !== a && b.len >= LIMITS.large && Math.hypot(a.x - b.x, a.y - b.y) < (a.len + b.len) * .13);
      if (on) { k.piled++; a.piled = (a.piled || 0) + 1; if (a.piled === 5) this.wrong('pile', a, { other: on.sp, otherId: on.id }); } else a.piled = 0;
    }
    this.series.push({ t: Math.round(this.time), total: alive.length, inView, food: p.foods.length, eggs: p.eggs.length, counts });
  }

  /** What to look at, worst first: [{ level: 'bad' | 'look', what, animal, text, at }], at: seconds at which it can be seen. */
  findings() {
    const out = [], s = this.series, share = (a, b) => b ? a / b : 0, percent = x => Math.round(x * 100) + ' %', name = id => R.species.find(id)?.name || id;
    const add = (level, what, animal, text) => { // up to eight moments, at least five seconds apart, and the animal of each
      const at = [], ids = []; for (const e of this.events) if (e.kind === what && (!animal || e.animal === animal) && at.length < 8 && (!at.length || e.t >= at.at(-1) + 5)) { at.push(e.t); ids.push(e.id); } out.push({ level, what, animal, text, at, ids });
    };
    const late = s.slice(Math.floor(s.length * .8)), mean = s.reduce((n, x) => n + x.total, 0) / (s.length || 1), long = this.time >= 120, crowd = Object.keys(this.pool.area.fauna).length > 1;
    if (crowd && long && late.length && late.every(x => x.total < 3)) add('bad', 'empty', '', 'Fewer than 3 animals are left.');
    const seen = share(s.reduce((n, x) => n + x.inView, 0), s.reduce((n, x) => n + x.total, 0)); if (crowd && mean && seen < LIMITS.inView) add('look', 'out of view', '', `Only ${percent(seen)} of the animals are in view on average.`);
    for (const [id, k] of Object.entries(this.kinds)) {
      const n = name(id), expected = this.pool.expected(id), end = Math.max(0, ...late.map(x => x.counts[id] || 0)), deaths = Object.values(k.deaths).reduce((a, b) => a + b, 0), count = what => this.events.filter(e => e.kind === what && e.animal === id).length;
      for (const [what, text] of [['jump', 'jumps from one place to another'], ['twist', 'turns around in no time']]) { const c = count(what); if (c) add('bad', what, id, `${n} ${text}, ${c} times.`); }
      const round = share(k.round, k.timed); if (round > LIMITS.circling) add('look', 'circling', id, `${n} swims in circles ${percent(round)} of the time (${k.circling} of ${k.seen} animals).`);
      if (share(k.piled, k.looked) > LIMITS.pile) add('look', 'pile', id, `${n} lies on top of another large animal ${percent(share(k.piled, k.looked))} of the time.`);
      if (k.inView > 120 && share(k.corner, k.inView) > LIMITS.corners) add('look', 'corners', id, `${n} spends ${percent(share(k.corner, k.inView))} of its time in view in the corners; even would be 25 %.`);
      if (count('still')) add('look', 'still', id, `${n} stays on one spot for more than ${LIMITS.still} s.`);
      if (deaths >= 4 && share(k.deaths.hunger || 0, deaths) > LIMITS.hunger) add('look', 'hunger', id, `${k.deaths.hunger} of ${deaths} dead ${n} starved.`);
      if (long && crowd && expected >= 1 && late.length && !end) add('look', 'died out', id, `${n}: none are left, and ${Math.round(expected)} belong here.`);
      if (long && crowd && end > expected * 2.5 + 3) add('look', 'too many', id, `${n}: ${end}, and about ${Math.round(expected)} belong here.`);
    }
    return out.sort((a, b) => (a.level === 'bad' ? 0 : 1) - (b.level === 'bad' ? 0 : 1));
  }
  /** Everything in numbers. */
  report() {
    const animals = Object.fromEntries(Object.entries(this.kinds).map(([id, k]) => [id, { seen: k.seen, hatched: k.hatched, deaths: k.deaths, circling: k.timed ? Math.round(100 * k.round / k.timed) : 0, inView: k.looked ? Math.round(100 * k.inView / k.looked) : 0, energy: k.looked ? Math.round(100 * k.energy / k.looked) : 0, now: this.series.at(-1)?.counts[id] || 0 }]));
    return { seconds: Math.round(this.time), animals, hunts: this.hunts, findings: this.findings() };
  }
}
