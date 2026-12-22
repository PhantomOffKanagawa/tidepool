// The pool of the page: the C++ engine (native/src), the one that also runs on LED panels, here as WebAssembly. Everything that lives, how it
// moves and how it is drawn comes from the engine. This file hands it the content of src/ as numbers, says what the room and the time are
// like, and mirrors what is in the water for the page. Where plants stand is worked out in placement.js, as for a panel.
import { registries as R } from '../engine/registries.js';
import { clean, roll } from '../core/schema.js';
import { FINEST, rand, TAU } from '../core/math.js';
import { COMFORT, demoRoom, nightOf, yearOf } from '../engine/climate.js';
import { floorNumbers } from './floor.js';
import { program, schema } from './engine.gen.js';
import files from './bodies.gen.js';
import { check, encode, halfWidth } from './parts.js';
import { check as checkPlant, encode as plantNumbers, floraOf } from './flora.js';
import { fillOf, movePlant, place, residentsOf, roomyOf, scaleOf, standing, tipOf } from './placement.js';
import { buildOf, drawable, lookRow, relationRows, speciesRows, tableNumbers } from './tables.js';

/** Seconds the page moves the pool on in one step. The shared PoolClock schedules fixed 30 Hz ticks and moves the animals smoothly in between. */
export const STEP = 1 / 60;
const MODES = ['cruise', 'feed', 'hunt', 'ambush', 'rest'], MOST = 64, MOST_PLANTS = 2000, NEVER = -9 /* a plant that no air is too dry for */;
/** The kinds of food the compiled engine knows, in its order. One that is new in src/content is there after `npm run engine`. */
const FOODS = () => schema.foods.map(id => R.foods.get(id));
let module = null;
/** Compiles the program once; every pool is an instance of its own. */
export async function loadEngine() { module = module || await WebAssembly.compile(Uint8Array.from(atob(program), c => c.charCodeAt(0))); return module; }
/** What every animal looks like: its body file, ready for the engine, by the id of the animal. An animal without one is left out of the pool, and
 *  `npm run qa -- content` and the build say so. A test that makes up an animal gives it a body here. */
export const bodies = new Map(files.map(raw => { const b = check(raw); return [b.id, { ...b, design: [...encode(b)], width: halfWidth(b) * 2 }]; }));
const kept = new WeakMap(), flora = new WeakMap();
/** Worked out once for each definition. */
const bodyKept = sp => { let k = kept.get(sp); if (!k) kept.set(sp, k = { body: bodies.get(sp.id), builds: {} }); return k; }, buildKept = (sp, palette) => { const k = bodyKept(sp); return k.builds[palette] ||= buildOf(sp, [{ palette }], k.body); };
const floraKept = def => { let l = flora.get(def); if (!l) flora.set(def, l = plantNumbers(checkPlant(floraOf(def, R.plantTypes.get(def.type))))); return l; };

export class EnginePool {
  /** Needs loadEngine() to be done. */
  constructor(seed = 1 + Math.floor(Math.random() * 4e9)) {
    this.w = 1000; this.h = 700; this.roam = 40; this.crowd = 1; this.area = null; this.time = 0; this.lifeScale = 1; /* how many times longer than ten minutes a life takes */ this.feedCall = 0; this.closed = false; this.variant = 0; // variant: another arrangement of the same area's plants
    // air: where the readings are heading (airTarget) and where the engine has them now; airQ 0 fresh .. 1 stale, growth: how tall plants get, warmth -1 cold .. 1 hot, dust 0..1: what they do, as the engine says
    this.airTarget = { co2: 600, temp: COMFORT, hum: 50, pm: 5 }; this.air = { ...this.airTarget }; this.airQ = 0; this.growth = .78; this.warmth = 0; this.dust = 0; this.demo = false;
    this.season = 'none'; this.year = -1; this.age = 1; // slow life: the season chosen, the time of year (0 midwinter .. .5 midsummer, -1 none) and how far it has grown in
    this.sky = 'day'; this.night = -1; // day, clock, night or cycle; night: 0 by day .. 1 at night, -1 when there is no day and night
    this.named = 0; this.namedAs = null; this.namedFor = 0; this.pace = 1; // the number of the animal that is named now, its species and for how many seconds; pool seconds in a real one
    this.guests = {};            // species that live in every area: { id: how many to start with }; only checks and tests put any in
    this.rules = {};             // per rule of the pool: { on, ...fields }, changed by a setting of the page or a check
    this.creatures = []; this.foods = []; this.eggs = []; this.ripples = []; this.plants = []; /* every plant of the area, where it stands (placement.js) */ this.resetStats();
    this.e = new WebAssembly.Instance(module, { wasi_snapshot_preview1: { random_get: () => 0 } }).exports; this.e._initialize?.(); this.e.start(seed); this.unit = 2; this.owed = 0; this.ids = []; this.before = new Map(); this.known = new Map(); this.paint = ''; this.late = 0; this.seen = -1; this.left = []; this.standing = []; this.settleAir();
  }
  /** Writes numbers to where the engine reads them. */
  give(list) { const at = this.e.space(list.length); new Float64Array(this.e.memory.buffer, at, list.length).set(list); return list.length; }

  /* ---- what the engine knows ---- */
  /** The species the engine can draw, as many as it has room for: those with a body file and a pattern it knows. */
  kinds() { return R.species.all().filter(sp => bodies.has(sp.id) && drawable(sp)).slice(0, MOST); }
  /** Species, plants, colors, foods and rules, whenever one of them changed. */
  sync() {
    const a = this.area, key = [R.species.version, R.foods.version, R.behaviors.version, R.plants.version, R.looks.version, a.look, a.palette, JSON.stringify(this.rules)].join('|'); if (key === this.key) return false; this.key = key; this.write(a); return true;
  }
  write(a) {
    const list = this.kinds(), by = Object.fromEntries(list.map(sp => [sp.id, bodyKept(sp).body])), paint = a.look + '/' + a.palette, plants = this.plantKinds = R.plants.all().slice(0, 64);
    const rows = speciesRows(list, Object.fromEntries(list.map(sp => [sp.id, buildKept(sp, a.palette)])), by, plants, FOODS()), made = new Map(), old = this.ids;
    for (const r of rows) { const { palettes, ...shape } = r.build, now = JSON.stringify([shape, r.len, r.move, r.build.design, palettes.length]); made.set(r.id, now); r.was = old.indexOf(r.id); r.changed = r.was >= 0 && this.known.get(r.id) !== now; }
    this.e.tables(this.give(tableNumbers({ schema, rows, look: lookRow(a.look, FOODS()), newPaint: paint !== this.paint, plants, flora: plants.map(floraKept), relations: relationRows(list, plants, this.rules), rule: id => this.rule(R.systems.get(id)) }))); this.known = made; this.paint = paint; this.ids = rows.map(r => r.id); this.about = Object.fromEntries(list.map(s => [s.id, s]));
    this.left = Object.keys(this.residents()).filter(id => !this.ids.includes(id)); return true;
  }
  sendArea() {
    const a = this.area, w = a.water, list = o => { const l = Object.entries(o).filter(([id, n]) => this.ids.includes(id) && n > 0); return [l.length, ...l.flatMap(([id, n]) => [this.ids.indexOf(id), n])]; }, live = this.lives(), eggs = Object.keys(a.eggs).length ? a.eggs : Object.fromEntries(Object.keys(live).map(id => [id, 2]));
    const start = { ...eggs }; for (const id of Object.keys(this.guests)) start[id] = Math.max(start[id] || 0, 2); this.e.setArea(this.give([w.current, w.stream, w.shadow, ...lookRow(a.look, FOODS()).ripple, ...list(live), ...list(start), ...list(a.rare)]));
  }
  lives() { const o = this.residents(); for (const id in this.guests) if (o[id]) o[id] = this.expected(id) / this.fill; return o; }
  /** Where the plants stand. The engine grows, bends and draws them; those that wait for humid air are sent too. */
  sendPlants(fresh) {
    const l = standing(this.plants.filter(p => this.plantKinds.includes(p.def)), this.w, this.h, MOST_PLANTS), again = l.length !== this.standing.length || l.some((p, i) => p !== this.standing[i]);
    if (!again && !fresh && l.every(p => p.sentX === p.x && p.sentY === p.y)) return; this.standing = l;
    this.e.setPlants(this.give([l.length, ...l.flatMap(p => { const t = tipOf(p, this.growth); p.sentX = p.x; p.sentY = p.y; return [this.plantKinds.indexOf(p.def), p.x, p.y, t[0], t[1], +(p.type.layer === 'surface'), p.need ?? NEVER]; })]), +again);
  }
  /** The floor in numbers, as a panel gets it when it is built (scripts/native/bake.js): the engine paints it for its LEDs. */
  sendFloor() { const n = floorNumbers(this.area, 1, schema.layers.map(l => l.id)), key = n.join(); if (key !== this.floorSent) { this.floorSent = key; this.e.setFloor(this.give(n)); } }
  /** What the room and the time are like now: the readings (or those of the room that is played), day and night, the time of year. The engine eases toward the readings and works out what they do. */
  sendAir() {
    const T = this.airTarget, r = this.rule(R.systems.get('air')); if (this.demo) Object.assign(T, demoRoom(this.time)); this.night = nightOf(this.sky, this.time); this.year = yearOf(this.season, this.time);
    this.e.airRule(r.good, r.bad, COMFORT); this.e.air(T.temp, T.hum, T.co2, T.pm); this.e.night(this.night); this.e.slow(this.year, this.age);
  }
  /** Take the readings as they are, without easing toward them. */
  settleAir() { this.sendAir(); this.e.settleAir(); this.seen = -1; this.mirror(); }
  /** Everything the engine needs to know now. */
  tell() { if (!this.area) return; const fresh = this.sync(); this.sendFloor(); this.e.crowd(this.crowd); this.sendAir(); this.sendArea(); this.sendPlants(fresh); }

  /* ---- time ---- */
  step(elapsed, speed = 1) {
    const ticks = this.e.ticksDue(elapsed, speed), ahead = this.e.ahead();
    const dt = ticks / 30 + ahead - this.owed;
    this.owed = ahead;
    this.time += dt; this.sendAir(); if ((this.late -= dt) <= 0) { this.late = .5; this.tell(); }
    this.e.pace(this.pace);
    for (let i = 0; i < ticks; i++) { this.e.step(); this.seen = -1; }
    this.mirror();
    return ticks;
  }
  /** The engine's animals, food, eggs and ripples as the objects that the page knows. */
  mirror() {
    if (this.seen === this.owed) return; this.seen = this.owed; this.named = this.e.named(); this.namedFor = this.e.namedFor(); this.namedAs = this.named ? this.about[this.ids[this.e.namedAs()]] : null; const at = this.e.look() / 4, f = new Float32Array(this.e.memory.buffer); let i = at + 1; const S = this.stats;
    this.closed = !!f[i++]; this._light = f[i++]; this._nutrients = f[i++]; this.feedCall = f[i++]; S.births = f[i++]; S.deaths = f[i++]; S.eaten = f[i++];
    const A = this.air; A.temp = f[i++]; A.hum = f[i++]; A.co2 = f[i++]; A.pm = f[i++]; this.airQ = f[i++]; this.warmth = f[i++]; this.growth = f[i++]; this.dust = f[i++]; // the air as the engine has it now, and what it does
    const next = new Map(); this.creatures = [];
    for (let n = f[i++]; n > 0; n--, i += 15) { const id = f[i], c = this.before.get(id) || { id, mem: {}, pale: 0 }; c.sp = this.about[this.ids[f[i + 1]]]; c.x = f[i + 2]; c.y = f[i + 3]; c.h = f[i + 4]; c.len = f[i + 5]; c.width = f[i + 6]; c.energy = f[i + 7]; c.part = f[i + 8]; c.alive = !!f[i + 9]; c.mode = MODES[f[i + 10]]; c.speed = f[i + 11]; c.desired = f[i + 12]; c.hunts = f[i + 13]; c.pale = f[i + 14]; next.set(id, c); this.creatures.push(c); } this.before = next;
    const list = (old, size, fill) => { const n = f[i++]; old.length = Math.min(old.length, n); for (let k = 0; k < n; k++, i += size) fill(old[k] || (old[k] = {}), i); return old; };
    this.foods = list(this.foods, 6, (o, i) => { o.type = R.foods.get(schema.foods[f[i]]); o.x = f[i + 1]; o.y = f[i + 2]; o.r = f[i + 3]; o.age = f[i + 4]; o.life = f[i + 5]; });
    this.eggs = list(this.eggs, 6, (o, i) => { o.sp = this.about[this.ids[f[i]]]; o.x = f[i + 1]; o.y = f[i + 2]; o.t = f[i + 3]; o.hatch = f[i + 4]; o.seed = f[i + 5]; });
    this.ripples = list(this.ripples, 4, (o, i) => { o.x = f[i]; o.y = f[i + 1]; o.r = f[i + 2]; o.a = f[i + 3]; });
  }
  /** Every animal's lines of joints: [{ id, lines: [[x, y, x, y ...]] }]. */
  bones() { const f = new Float32Array(this.e.memory.buffer), out = []; let i = this.e.bones() / 4; for (let n = f[i++]; n > 0; n--) { const id = f[i++], lines = []; for (let k = f[i++]; k > 0; k--) { const m = f[i++] * 2; lines.push(f.slice(i, i + m)); i += m; } out.push({ id, lines }); } return out; }
  /** Every plant the engine has, in its order: { def, x, y, grow }, grow 0 for one that waits for more humid air. */
  flora() { const f = new Float32Array(this.e.memory.buffer), at = this.e.flora() / 4; return this.standing.slice(0, f[at]).map((p, k) => ({ def: p.def, x: f[at + 1 + k * 3], y: f[at + 2 + k * 3], grow: f[at + 3 + k * 3] })); }
  /** Checks only: how full the animal with this number is. */
  setEnergy(id, v) { this.e.energy(id, v); this.seen = -1; }
  /** The picture of the pool, filled by the code that fills the LEDs of a panel: { data: red, green, blue and 255 for each LED, row by row, cols, rows }.
   *  As few LEDs as a panel has or as many as a screen has pixels: how large one is in pool units is set with detail(). The data is the engine's own
   *  memory, in the form a canvas takes: use it before anything else is asked of the engine. vivid, floor: as in native/pool.config.mjs. smooth:
   *  animals and plants are also drawn between two steps of the pool, which a panel never shows. glide: how much of the way from the last picture to
   *  this one every LED goes, 0..1; 1: all of it. */
  leds({ vivid = true, floor = 1, smooth = false, glide = 1 } = {}) { const e = this.e; this.sendFloor(); e.vivid(+!!vivid); e.floorLight(floor); const at = e.pixels(smooth ? this.owed : -1, glide), cols = e.cols(), rows = e.rows(); return { data: new Uint8ClampedArray(e.memory.buffer, at, cols * rows * 4), cols, rows }; } // the call first: the engine's memory may grow in it

  /* ---- what the page asks for ---- */
  /** A pool of another size keeps its animals; its plants move along, or are planted again when it is a very different pool. */
  resize(w, h) {
    const sx = w / this.w, sy = h / this.h, other = Math.abs(sx - 1) > .2 || Math.abs(sy - 1) > .2; this.w = w; this.h = h; this.creatures = []; this.foods = []; this.eggs = [];
    if (this.area && other) this.growPlants(); else if (sx !== 1 || sy !== 1) for (const p of this.plants) movePlant(p, p.x * (sx - 1), p.y * (sy - 1));
    this.e.resize(w, h, this.roam, this.unit); this.e.wrap(+!!this.wrap); this.seen = -1; this.mirror(); if (this.area && this.ids.length) this.tell();
  }
  /** unit: how many pool units one LED of the picture is, which is the smallest detail it shows. FINEST is the least: with finer LEDs a large
   *  animal would become too big for the engine's whole numbers. Takes effect with the next resize(). */
  detail(unit) { this.unit = Math.max(FINEST, unit); }
  planted() { return place(this.area, this.w, this.h, this); }
  setArea(area) { this.area = area; this.growPlants(); }
  /** Always the same arrangement for an area and a size. */
  growPlants() { this.plants = this.planted(); this.sendPlants(this.sync()); }
  populate() { this.tell(); this.e.populate(); this.seen = -1; this.mirror(); }
  /** A newly plugged-in pool: a few eggs and bare sprouts in a closed system that grows on its own. */
  startFromEggs() { this.resetStats(); this.tell(); this.e.fromEggs(); this.seen = -1; this.mirror(); }
  feed(x, y) { this.e.feed(x, y); this.seen = -1; }
  /** A fright at one place: the animals within reach (in pool units) flee from it. */
  scare(x, y, reach = 70) { this.e.scare(x, y, reach); this.seen = -1; }
  spawnGroup(id, { from = 'inside', count } = {}) { this.tell(); const s = this.ids.indexOf(id); if (s >= 0) this.e.spawn(s, count ?? -1, +(from === 'edge')); const had = new Set(this.before.keys()); this.seen = -1; this.mirror(); return this.creatures.filter(c => !had.has(c.id)); }
  /** The species of the rare guest that is here. */
  guestHere() { const s = this.e.guest(); return s < 0 ? undefined : { sp: this.about[this.ids[s]] }; }
  nameOne() { const ok = !!this.e.nameOne(); this.seen = -1; this.mirror(); return ok; }
  callGuest(id) { this.tell(); const ok = !!this.e.callGuest(id ? this.ids.indexOf(id) : -1); this.seen = -1; this.mirror(); return ok; }
  setLifeScale(k) { this.lifeScale = k; this.e.lifeScale(k); }
  refreshSpecies() { this.tell(); }

  /* ---- how many live here ---- */
  resetStats() { this.stats = { births: 0, deaths: 0, eaten: 0 }; }
  /** A place well inside the pool. */
  inside() { return [rand(this.w * .15, this.w * .85), rand(this.h * .15, this.h * .85)]; }
  counts(withEggs = false) { const o = {}; for (const c of this.creatures) if (c.alive) o[c.sp.id] = (o[c.sp.id] || 0) + 1; if (withEggs) for (const e of this.eggs) o[e.sp.id] = (o[e.sp.id] || 0) + 1; return o; }
  /** As the engine counts (World::fill, roomy and expected in native/src/pool.h). */
  get scale() { return scaleOf(this.w, this.h); }
  get roomy() { return roomyOf(this.w, this.h, this.roam); }
  get fill() { return fillOf(this.w, this.h, this.roam, this.crowd); }
  /** How many of a kind belong in a pool of this size; less than one: it comes by in turns. 0: it doesn't live here. The user's guests are always there. */
  expected(id) { const guests = this.guests[id]; return guests > 0 ? Math.max(1, guests * this.fill) : (this.area?.fauna[id] ?? 0) * this.fill; }
  /** Kinds that take turns as [id, how many are expected], the sum of that, and how many are here at a time. */
  visitors() { const kinds = Object.keys(this.residents()).map(id => [id, this.expected(id)]).filter(([, e]) => e < 1), sum = kinds.reduce((s, [, e]) => s + e, 0); return { kinds, sum, slots: kinds.length ? Math.max(1, Math.round(sum)) : 0 }; }
  /** Who lives here: the area's animals plus the user's guests. */
  residents() { return residentsOf(this.area, this.guests); }

  /* ---- the rules of the pool (src/content/systems, relations) ---- */
  /** A rule's settings: its field defaults with this pool's changes on top. */
  rule(s) {
    const r = this.rules[s.id], key = r || s; if (!this.ruled) this.ruled = new WeakMap();
    let v = this.ruled.get(key); if (!v) { v = { ...r, ...roll(s.fields, clean(s.fields, r)) }; this.ruled.set(key, v); } return v;
  }
  /** Change a rule's settings: setRule('breeding', { on: false }) or { rate: 2 }. */
  setRule(id, changes) { this.rules[id] = { ...this.rules[id], ...changes }; }

  /* ---- seasons ---- */
  /** -1 midwinter .. 1 midsummer, and -1 autumn .. 1 spring. 0 without seasons. */
  get summer() { return this.year < 0 ? 0 : -Math.cos(this.year * TAU); }
  get spring() { return this.year < 0 ? 0 : Math.sin(this.year * TAU); }
}
