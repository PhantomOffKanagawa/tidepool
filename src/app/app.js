// Ties the pool, the drawing and the page together. UI code calls these methods and listens with app.on('change', fn).
import { registries } from '../engine/registries.js';
import { View, Governor } from '../render/view.js';
import { noGpu, setNoGpu } from '../render/canvas.js';
import { skeletons } from '../render/scene.js';
import { LedPanel } from '../render/ledPanel.js';
import { pixelReadings, readings } from '../render/overlays.js';
import { EnginePool, STEP } from '../native/pool.js';
import { readHash, writeHash, LIFE } from './hash.js';
import { guestMinutes, humidityFor, nameSeconds } from './panelFields.js';
import device from '../../native/pool.config.mjs';
import { clamp } from '../core/math.js';
import { emitter } from '../core/events.js';

/** The LED panel's settings (native/pool.config.mjs). */
export const panelSettings = () => device;
export class App {
  /** Needs loadEngine() to be done: the pool lives in the C++ engine that also runs on LED panels (src/native/pool.js). */
  constructor(canvas) {
    this.pool = this.world = new EnginePool(); this.view = new View(canvas); this.led = new LedPanel(this.view);
    this.events = emitter(); this.paused = false; this.speed = 1; this.governor = new Governor(this.view, () => this.relayout()); this._raf = 0; this.rate = { fps: 0, ms: 0, cols: 0, rows: 0, n: 0, sum: 0, since: 0 }; // rate: pictures a second, ms of work for one, and the LEDs the engine fills, for the counter
  }
  on(type, fn) { return this.events.on(type, fn); }
  changed() { writeHash(this); this.events.emit('change'); }

  start() {
    const s = this.settings = readHash(), w = this.pool; w.setLifeScale(LIFE[s.life][2]); w.crowd = s.pixels.crowd; w.demo = s.demo; w.sky = s.sky; w.season = s.season; this.setGuests(s.guests, false); this.setNames(s.names, false); this.setNameFor(s.nameFor, false); Object.assign(w.airTarget, s.air); w.settleAir();
    w.area = registries.areas.get(s.area); this.relayout(); w.setArea(w.area);
    if (s.eggs) w.startFromEggs(); else { w.populate(); for (let i = 0; i < 90; i++) w.step(STEP); }
    let last = performance.now(), acc = 0; const pace = matchMedia('(prefers-reduced-motion: reduce)').matches ? .5 : 1;
    this.view.canvas.addEventListener('contextlost', () => { if (!noGpu) setNoGpu(true); }); // the graphics driver gave up: go on without it
    const frame = now => {
      if (noGpu && now - last < 30) { requestAnimationFrame(frame); return; } // 30 pictures a second are enough work for a processor
      const dt = Math.min(.1, (now - last) / 1000), t0 = performance.now(); last = now;
      if (!this.paused) {
        this.pool.pace = pace * this.speed;
        acc += dt * pace * this.speed; const most = Math.ceil(2 * Math.max(1, this.speed)); let n = 0;
        while (acc >= STEP && n++ < most) { this.world.step(STEP); acc -= STEP; }
        if (acc > STEP * 2) acc = 0; // drop time rather than fall ever further behind
      }
      const drew = this.render(), ms = performance.now() - t0, r = this.rate; this.governor.frame(ms, dt); if (drew) { r.n++; r.sum += ms; } if (now - r.since >= 500) { r.fps = r.n * 1000 / (now - r.since); r.ms = r.n ? r.sum / r.n : 0; r.n = r.sum = 0; r.since = now; this.events.emit('rate'); }
      requestAnimationFrame(frame); // the work of this picture, not the wait for it: a 30 Hz screen is not a slow one
    };
    requestAnimationFrame(frame);
  }
  /** One picture: the engine's LEDs, whether they are shown as dots or smooth, and over them only skeletons and readings. Returns whether it drew. */
  render() {
    const v = this.view, p = v.panel, t = this.world.time, led = this.led, px = this.settings.pixels, s = this.settings; if (!led.due(t, this.paused, px.glide)) return false;
    const leds = this.pool.leds({ vivid: px.vivid, floor: px.floor, smooth: px.glide, glide: px.glide ? led.glide(t, this.paused) : 1 }), over = led.show(leds, t); this.rate.cols = leds.cols; this.rate.rows = leds.rows;
    if (s.bones) skeletons(over.ctx, this.pool, over.k, over.x, over.y, v.PX);
    if (s.readings && led.dots) pixelReadings(over.ctx, this.world.air, p.rows - (this.pool.named ? 7 * Math.max(1, Math.floor(Math.min(p.cols, p.rows) / 128)) : 0)); // above the strip that a name is on
    led.present(); if (s.readings && !led.dots) readings(v, this.world.air); return true;
  }
  relayout() { this.view.layout(this.settings.pixels, this.world); this.led.layout(this.settings.pixels); this.refill(); this.events.emit('layout'); }
  /** A pool that became much larger or smaller starts over with as many animals as belong in it: a small panel would be packed. */
  refill() { const w = this.pool, now = w.w * w.h, was = this.filled; if (was && now < was * 1.6 && now > was / 1.6) return; this.filled = now; if (was) this.fill(); }
  fill() { this.filled = this.pool.w * this.pool.h; if (this.settings.eggs) this.pool.startFromEggs(); else this.pool.populate(); }

  /** Another area starts with its own animals: none of the old one's stay. */
  setArea(id) {
    const a = registries.areas.get(id), other = id !== this.pool.area?.id; this.settings.area = id; this.pool.setArea(a); this.relayout();
    if (other) this.fill(); this.changed();
  }
  setPixels(changes) { Object.assign(this.settings.pixels, changes); cancelAnimationFrame(this._raf); this._raf = requestAnimationFrame(() => { this.relayout(); this.render(); this.changed(); }); }
  /** How full the pool is, 1 = as designed. Starts it over, as on the panel. */
  setCrowd(k) { if (k === this.pool.crowd) return; this.settings.pixels.crowd = this.pool.crowd = k; this.pool.tell(); this.changed(); }
  /** Everything as on the LED panel: its size, how much of the pool it shows, how far animals leave, how full and how bright it is, and no gliding between pictures. */
  asPanel() {
    const d = panelSettings(), px = this.settings.pixels, w = this.pool; Object.assign(px, { on: true, fit: false, cols: d.width, rows: d.height, view: d.view, margin: d.margin ?? .15, crowd: d.crowd ?? 1, floor: d.floor, vivid: d.vivid !== false, glide: false });
    w.crowd = px.crowd; this.setAir({ hum: humidityFor(d.growth) }); w.settleAir(); this.relayout(); w.tell(); this.fill(); this.changed();
  }
  set(changes) { Object.assign(this.settings, changes); this.changed(); }
  setLife(i) { this.settings.life = i; this.pool.setLifeScale(LIFE[i][2]); this.changed(); }
  setPaused(p) { this.paused = p; this.events.emit('change'); }
  setDemo(on) { this.pool.demo = on; this.changed(); }
  setSeason(k) { this.settings.season = this.pool.season = k; this.changed(); }
  /** One of GUEST_TIMES; empty: as on the LED panel. */
  setGuests(k, tell = true) { this.settings.guests = k; this.pool.setRule('guests', { every: guestMinutes(k || panelSettings().guests) }); if (tell) this.changed(); }
  /** One of NAME_TIMES; empty: as on the LED panel. */
  setNames(k, tell = true) { this.settings.names = k; this.pool.setRule('names', { every: nameSeconds(k || panelSettings().names) }); if (tell) this.changed(); }
  /** Seconds that a name shows; 0: as on the LED panel. */
  setNameFor(s, tell = true) { this.settings.nameFor = s; this.pool.setRule('names', { lasts: s || panelSettings().nameFor || 15 }); if (tell) this.changed(); }
  setSky(k) { this.settings.sky = this.pool.sky = k; this.changed(); }
  /** Accepts co2 / co2_ppm, temp / temperature, hum / humidity / rh, pm / pm25. */
  setAir(o) {
    if (!o || typeof o !== 'object') return; const T = this.pool.airTarget; let hit = false;
    for (const [key, lo, hi, names] of [['co2', 300, 5000, ['co2', 'CO2', 'co2_ppm']], ['temp', -10, 45, ['temp', 'temperature']], ['hum', 0, 100, ['hum', 'humidity', 'rh']], ['pm', 0, 500, ['pm', 'pm25', 'pm2_5']]]) { const n = names.find(x => o[x] != null && Number.isFinite(+o[x])); if (n) { T[key] = clamp(+o[n], lo, hi); hit = true; } }
    if (hit) { this.pool.demo = false; this.changed(); }
  }
  restart(how) { if (how === 'eggs') this.pool.startFromEggs(); else this.pool.populate(); this.changed(); }
  feed() { for (let i = 0; i < 3; i++) this.world.feed(...this.world.inside()); }
}
