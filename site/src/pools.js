// Live pools for the page: the C++ engine as WebAssembly, set up as the LED panel has it (native/pool.config.mjs): LEDs of the panel's size in
// pool units, the same edge, fullness and floor light. A pool may be a larger field of such LEDs than the panel's 32 x 32: then the panel is
// a window onto the middle of it, and the animals swim in and out of that window. Each pool is stepped only while it is on screen, at most two
// steps a frame.
import '@repo/src/content/index.js';
import { registries as R } from '@repo/src/engine/registries.js';
import { EnginePool, STEP, loadEngine } from '@repo/src/native/pool.js';
import { humidityFor } from '@repo/src/app/panelFields.js';
import { nightAt } from '@repo/src/engine/climate.js';
import device from '@repo/native/pool.config.mjs';
export { loadEngine, device };
/** Every area: id, name, and whether the panel carries it (pool.config.mjs). */
export const areas = () => R.areas.all().map(a => ({ id: a.id, name: a.name, panel: device.areas.includes(a.id) })).sort((a, b) => (b.panel - a.panel) || (a.panel ? device.areas.indexOf(a.id) - device.areas.indexOf(b.id) : a.name.localeCompare(b.name)));

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, PACE = reduce ? .5 : 1;
export const PANEL = device.width, UNIT = device.view / Math.min(device.width, device.height); // LEDs of the panel, and pool units in one

/** One pool in the engine and its latest picture, as a canvas of cols x rows LEDs. */
export class Live {
  constructor(area, seed, cols = PANEL, rows = PANEL) {
    const p = this.pool = new EnginePool(seed);
    p.setLifeScale(1); p.crowd = device.crowd ?? 1; p.setRule('names', { every: 0 }); // no name strip across the picture
    p.airTarget.hum = humidityFor(device.growth); p.settleAir(); p.detail(UNIT); p.roam = (device.margin ?? .15) * device.view;
    this.on = false; this.acc = 0; this.at = -1; this.canvas = document.createElement('canvas'); this.ctx = this.canvas.getContext('2d');
    // The hour and the time of year, when the page sets them (clock(hour, year)): the engine's own night and seasons follow them.
    const send = p.sendAir.bind(p); p.sendAir = () => { send(); if (p.hourSet != null) { p.night = nightAt(p.hourSet); p.e.night(p.night); } if (p.yearSet != null) { p.year = p.yearSet; p.e.slow(p.year, p.age); } }; // kept on the pool, so they go with it when pools are swapped
    this.size(cols, rows, false); this.setArea(area);
  }
  /** The time of day (hours, 0..24) and of the year (0 midwinter .. .5 midsummer); null leaves it to the pool (no night, no seasons). */
  clock(hour, year) { this.pool.hourSet = hour; this.pool.yearSet = year; }
  /** A field of cols x rows LEDs; the panel is the middle 32 x 32 of it. The pool keeps its animals (EnginePool.resize). */
  size(cols, rows, picture = true) {
    this.cols = cols; this.rows = rows; this.ox = (cols - PANEL) >> 1; this.oy = (rows - PANEL) >> 1; this.pool.resize(cols * UNIT, rows * UNIT);
    this.canvas.width = cols; this.canvas.height = rows; this.image = this.ctx.createImageData(cols, rows); if (picture) this.picture();
  }
  /** Another area, with the animals that belong in it. */
  setArea(id, warm = 240) { const p = this.pool; p.area = R.areas.get(id); p.setArea(p.area); p.populate(); if (this.keepGuest) p.callGuest(); for (let i = 0; i < warm; i++) p.step(STEP); this.area = id; this.picture(); }
  /** Trades everything with another Live: this one then shows the other's pool, in the state it was in, and the other keeps this one's. */
  swap(o) { for (const k of new Set([...Object.keys(this), ...Object.keys(o)])) [this[k], o[k]] = [o[k], this[k]]; }
  /** The rare guest that is here: its name as the engine has it, or undefined. */
  guest() { return this.pool.guestHere()?.sp?.name; }
  /** Moves the pool on by dt seconds of the page; returns whether there is a new picture. 30 pictures a second, as on the panel. */
  tick(dt) {
    const p = this.pool; p.pace = PACE; this.acc += Math.min(.1, dt) * PACE; let n = 0;
    while (this.acc >= STEP && n++ < 2) { p.step(STEP); this.acc -= STEP; }
    if (this.acc > STEP * 2) this.acc = 0; // drop time rather than fall behind
    if (this.keepGuest && (this.guestAt = (this.guestAt || 0) + dt) > 1) { this.guestAt = 0; if (!p.guestHere()) p.callGuest(); } // a rare guest is always on its way or here
    if (p.time - this.at < 1 / 30 - 1e-6) return false; this.picture(); return true;
  }
  picture() { const l = this.pool.leds({ vivid: device.vivid !== false, floor: device.floor }); this.image.data.set(l.data); this.ctx.putImageData(this.image, 0, 0); this.at = this.pool.time; }
  /** Food at a place in the field, in LEDs from its top left corner. */
  feed(col, row) { this.pool.feed(col * UNIT, row * UNIT); }
  scare(col, row, reach = 70) { this.pool.scare(col * UNIT, row * UNIT, reach); } // animals within reach (pool units) flee from there
  /** Readings for the room: { co2, temp, hum, pm }; the engine eases toward them. */
  air(o) { const { co2, temp, hum, pm } = o; Object.assign(this.pool.airTarget, { co2, temp, hum, pm }); if (o.hour !== undefined) this.clock(o.hour, o.year ?? this.pool.yearSet); }
}
