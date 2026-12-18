// Puts the engine's picture on the canvas (EnginePool.leds in src/native/pool.js). As LEDs: one pixel for each, scaled up with a dot mask.
// Smooth: the same picture on LEDs as fine as the pixels of the canvas, put there as it is; when the engine fills fewer, the canvas is that
// much smaller and the browser spreads it over the window. Nothing here changes a color: floor, light, vivid colors, night, names and the glide of smooth motion all come with the LEDs.
import { TAU } from '../core/math.js';
import { offscreen } from './canvas.js';
const DARK = '#020a0b';
export class LedPanel {
  constructor(view) { this.view = view; [this.now, this.nowCtx] = offscreen(); this.mask = null; this.at = null; }
  layout(px) { const p = this.view.panel; this.dots = px.on; this.at = null; this.mask = null; this.image = null; this.px = px; if (p.s >= 3 && px.shape !== 'plain' && px.on && px.gap > 0) this.makeMask(p.s, px); }
  /** Is it time for another picture? time: the pool's own clock. 30 a second are plenty for a few dots, and without smooth motion (glide) a pool
   *  has no more pictures than that. */
  due(time, paused, glide) { return paused || (glide && !this.dots) || this.at === null || time < this.at || time - this.at > .03; }
  /** How much of the way to the new picture the LEDs go with smooth motion, for EnginePool.leds(). What crosses an LED brightens and darkens it,
   *  and all at once that glitters, so an LED takes its time: as long as something that swims past needs to cross it, a tenth of a second at
   *  most, which is what the LEDs of a panel get. LEDs so fine that this is less than one picture of the pool jump, as there is nothing to glide. */
  glide(time, paused) { const dt = this.at === null || paused ? 1 : time - this.at, soft = Math.min(.12, this.view.unit * .021); return dt < 0 || dt > .5 || soft < 1 / 30 ? 1 : 1 - Math.exp(-dt / soft); }
  /** The engine's LEDs as something a canvas takes, without copying them: they stay in the engine's memory. */
  picture(leds) {
    const { data, cols, rows } = leds, i = this.image; if (i && i.data.buffer === data.buffer && i.data.byteOffset === data.byteOffset && i.width === cols && i.height === rows) return i;
    if (typeof ImageData === 'function') return this.image = new ImageData(data, cols, rows); const made = this.nowCtx.createImageData(cols, rows); made.data.set(data); return made;
  }
  /** Takes the picture. leds: from EnginePool.leds(). Returns where to draw over it, in the pool's own measure: { ctx, k: pixels per pool unit,
   *  x, y: the corner of the pool in pixels }. As LEDs that is the small picture with a pixel for each LED, which present() then scales up, so
   *  what is drawn there becomes dots as well; smooth it is the canvas itself. */
  show(leds, time) {
    const { cols, rows } = leds, v = this.view, p = v.panel, c = v.ctx, image = this.picture(leds); this.at = time; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (this.dots) { const n = this.now; if (n.width !== cols || n.height !== rows) { n.width = cols; n.height = rows; } this.nowCtx.setTransform(1, 0, 0, 1, 0, 0); this.nowCtx.putImageData(image, 0, 0); return { ctx: this.nowCtx, k: 1 / p.unit, x: 0, y: 0 }; }
    const x = Math.round(-v.ox * v.k), y = Math.round(-v.oy * v.k); // an LED is a pixel of the canvas (View.layout)
    if (!v.full) { c.fillStyle = DARK; c.fillRect(0, 0, v.canvas.width, v.canvas.height); } c.putImageData(image, x, y);
    return { ctx: c, k: v.k, x, y };
  }
  makeMask(s, px) {
    const [m, c] = offscreen(s, s), hole = s * (1 - px.gap); c.fillStyle = DARK; c.fillRect(0, 0, s, s); c.globalCompositeOperation = 'destination-out'; c.beginPath();
    if (px.shape === 'square') c.rect((s - hole) / 2, (s - hole) / 2, hole, hole); else c.arc(s / 2, s / 2, hole / 2, 0, TAU); c.fill(); this.mask = this.view.ctx.createPattern(m, 'repeat');
  }
  /** As LEDs: the small picture becomes dots on the dark ground. Smooth, the picture is on the canvas already. */
  present() {
    if (!this.dots) return; const { ctx: c, canvas, panel: p } = this.view, w = p.cols * p.s, h = p.rows * p.s; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = DARK; c.fillRect(0, 0, canvas.width, canvas.height); c.imageSmoothingEnabled = false; c.drawImage(this.now, p.x, p.y, w, h);
    if (this.mask) { this.mask.setTransform(new DOMMatrix([1, 0, 0, 1, p.x, p.y])); c.fillStyle = this.mask; c.fillRect(p.x, p.y, w, h); }
  }
}
