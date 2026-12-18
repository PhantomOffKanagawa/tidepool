// Draws a pool for the checks with the page's own drawing (src/render): the picture of the panel's own code, as LEDs or smooth. On top of it
// what helps to judge: trails, names, and the animal one follows.
import device from '../../native/pool.config.mjs';
import { offscreen } from '../render/canvas.js';
import { LedPanel } from '../render/ledPanel.js';
import { skeletons } from '../render/scene.js';
import { View } from '../render/view.js';

/** The page's settings for a picture (src/app/hash.js) that fit one of the screens in run.js. */
const pixels = (s, leds) => ({ on: leds, fit: !leds, led: 0, cols: s.cols, rows: s.rows, view: s.view, margin: s.margin, wrap: s.wrap, fill: 1, shape: 'round', gap: .14, sharp: 0, vivid: device.vivid !== false, floor: device.floor });
const KEEP = 20 * 10; // places in a trail: 20 seconds, ten a second

export class Stage {
  /** place: where there is room; frame: the element around the picture, which gets the size of the pool. */
  constructor(place, frame, canvas, marks) {
    this.place = place; this.frame = frame; this.size = [1, 1]; this.sharp = 1; /* the picture is drawn this many times larger than the frame, so that it stays sharp when zoomed */ this.view = new View(canvas, () => this.size.map(v => v * this.sharp)); this.marks = marks; this.led = new LedPanel(this.view); this.leds = true; this.trails = false; this.bones = false; this.names = false; this.ways = new Map(); this.steps = 0; this.zoom = 1; this.cx = this.cy = .5; // the picture is a sheet in its room: how much larger than fitting it is, and which place of it, as shares, is in the middle of the room
  }
  show(pool, screen, alone) { this.pool = pool; this.screen = alone ? { ...screen, margin: Math.min(.1, screen.margin) } : screen; this.ways.clear(); this.steps = 0; this.layout(); this.remember(); }
  /** As large as fits, in whole pixels for every LED. */
  measure() {
    const s = this.screen, w = this.place.clientWidth - 32, h = this.place.clientHeight - 32, d = globalThis.devicePixelRatio || 1; let k = Math.min(w / s.cols, h / s.rows); if (k * d >= 2 && (this.leds || s.cols <= 64)) k = Math.floor(k * d) / d; // small ones keep their size when they are drawn smooth
    this.size = [Math.max(16, s.cols * k), Math.max(16, s.rows * k)]; this.put();
  }
  /** Gives the frame its size and its place in the room. */
  put() { const st = this.frame.style, [w, h] = this.size, z = this.zoom; st.width = w * z + 'px'; st.height = h * z + 'px'; st.transform = `translate(${-this.cx * w * z}px,${-this.cy * h * z}px)`; }
  layout() {
    if (!this.pool || !this.place.clientWidth) return; this.measure(); const d = globalThis.devicePixelRatio || 1, px = this.px = pixels(this.screen, this.leds); this.view.layout(px, this.pool); this.led.layout(px);
    // The marks are as sharp as the screen at any zoom, up to a size that still draws fast.
    const z = Math.max(1, this.zoom); this.dots = Math.min(2, d, 3000 / (Math.max(...this.size) * z)) * z; this.marks.width = Math.round(this.size[0] * this.dots); this.marks.height = Math.round(this.size[1] * this.dots);
  }
  /** Draws the picture anew for the zoom that is chosen. Costs a moment, so not while it is still changing. */
  sharpen() { const want = Math.min(6, Math.max(1, Math.round(this.zoom * 2) / 2)); if (want !== this.sharp || Math.abs(this.marks.width / this.size[0] / Math.max(1, this.zoom) - Math.min(2, globalThis.devicePixelRatio || 1)) > .01) { this.sharp = want; this.layout(); } }
  /** Call after every step: keeps where everybody was. */
  remember() {
    if (this.steps++ % 3) return; const here = new Set();
    for (const c of this.pool.creatures) { here.add(c.id); let way = this.ways.get(c.id); if (!way) this.ways.set(c.id, way = []); way.push([c.x, c.y]); if (way.length > KEEP) way.shift(); }
    for (const id of this.ways.keys()) if (!here.has(id)) this.ways.delete(id);
  }
  /** How much of the pool the frame holds, in pool units, and CSS pixels for one of them as it shows now. */
  whole() { const v = this.view, wide = v.canvas.width / v.k, high = v.canvas.height / v.k; return { wide, high, k: this.size[0] * this.zoom / wide }; }
  /** The place in the pool of a place in the frame, in CSS pixels. */
  toPool(x, y) { const v = this.view, k = this.whole().k; return [x / k + v.ox, y / k + v.oy]; }
  /** Makes the sheet larger or smaller by this much. What is at this place of the frame, in CSS pixels, stays where it is; without a place, the middle of the room does. */
  zoomAt(by, x, y) {
    const [w, h] = this.size, before = this.zoom, z = this.zoom = Math.max(.25, Math.min(12, before * by)); if (Math.abs(z - 1) < .04) this.zoom = 1;
    if (x !== undefined) { const u = x / (w * before), v = y / (h * before); this.cx = u - (u - this.cx) * before / this.zoom; this.cy = v - (v - this.cy) * before / this.zoom; } this.settle();
  }
  /** Moves the sheet by so many CSS pixels. */
  move(dx, dy) { this.cx -= dx / (this.size[0] * this.zoom); this.cy -= dy / (this.size[1] * this.zoom); this.settle(); }
  /** Brings this place of the pool to the middle of the room. */
  center(x, y) { const v = this.view, a = this.whole(); this.cx = (x - v.ox) / a.wide; this.cy = (y - v.oy) / a.high; this.settle(); }
  /** Some of the sheet always stays in the room. */
  settle() { this.cx = Math.max(0, Math.min(1, this.cx)); this.cy = Math.max(0, Math.min(1, this.cy)); this.put(); }
  /** The number of the animal at this place of the picture, in CSS pixels, or -1. */
  at(x, y) { const [X, Y] = this.toPool(x, y); let best = -1, near = Infinity; for (const c of this.pool.creatures) { const d = Math.hypot(c.x - X, c.y - Y) - c.len / 2; if (d < near && d < 14) { near = d; best = c.id; } } return best; }
  draw(follow) {
    // glide: by the clock, as the pool may stand still or run fast here
    const v = this.view, led = this.led, glide = !!this.screen.glide, now = performance.now() / 1000, over = led.show(this.pool.leds({ vivid: this.px.vivid, floor: this.px.floor, smooth: glide, glide: glide ? led.glide(now, false) : 1 }), now);
    if (this.bones) skeletons(over.ctx, this.pool, over.k, over.x, over.y, v.PX); led.present(); this.mark(follow);
  }
  /** A close look for a picture sheet: `across` pool units from (x, y) on, on `size` pixels each way of g. The engine fills LEDs as fine as those
   *  pixels for it, or as fine as it draws, and afterwards the LEDs it had. */
  close(g, x, y, across, size) {
    const p = this.pool, was = p.unit; p.detail(Math.max(across / size, Math.sqrt(p.w * p.h / 4e6))); p.resize(p.w, p.h); const l = p.leds({ vivid: this.px.vivid, floor: this.px.floor }), [cv, c] = offscreen(l.cols, l.rows), image = c.createImageData(l.cols, l.rows), u = p.unit;
    image.data.set(l.data); c.putImageData(image, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(cv, x / u, y / u, across / u, across / u, 0, 0, size, size); p.detail(was); p.resize(p.w, p.h);
  }
  mark(follow) {
    const v = this.view, c = this.marks.getContext('2d'), pool = this.pool, d = this.dots / Math.max(1, this.zoom), k = this.marks.width / (v.canvas.width / v.k), X = x => (x - v.ox) * k, Y = y => (y - v.oy) * k; // d: pixels of the marks for one of the screen
    c.clearRect(0, 0, this.marks.width, this.marks.height); c.save(); c.lineJoin = c.lineCap = 'round';
    const trail = (way, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); let before = null; for (const [x, y] of way) { if (!before || Math.hypot(x - before[0], y - before[1]) > pool.w / 2) c.moveTo(X(x), Y(y)); else c.lineTo(X(x), Y(y)); before = [x, y]; } c.stroke(); };
    if (this.trails) for (const [id, way] of this.ways) if (id !== follow) trail(way, 'rgba(255,255,255,.16)', d);
    const one = pool.creatures.find(a => a.id === follow); c.font = `${Math.round(13 * d)}px system-ui,sans-serif`; c.textAlign = 'center';
    if (this.names) for (const a of pool.creatures) if (a.alive) { c.fillStyle = '#000'; c.fillText(a.sp.name, X(a.x) + 1, Y(a.y - a.len * .5) + 1); c.fillStyle = '#fff'; c.fillText(a.sp.name, X(a.x), Y(a.y - a.len * .5)); }
    if (one) { trail(this.ways.get(follow) || [], 'rgba(69,181,196,.95)', 1.7 * d); c.strokeStyle = '#45b5c4'; c.lineWidth = 1.4 * d; c.beginPath(); c.arc(X(one.x), Y(one.y), (one.len * .6 + 5) * k, 0, Math.PI * 2); c.stroke(); const prey = pool.creatures.find(a => a.id === one.hunts); if (prey) { c.setLineDash([4 * d, 4 * d]); c.strokeStyle = '#e5645a'; c.beginPath(); c.moveTo(X(one.x), Y(one.y)); c.lineTo(X(prey.x), Y(prey.y)); c.stroke(); } }
    c.restore();
  }
}
