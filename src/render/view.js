// Sizes: how the world, the window and the picture relate, and how many LEDs the engine fills on this machine.
import { clamp, FINEST } from '../core/math.js';
import { context, noGpu } from './canvas.js';

/** Pool units across the shorter side of a window or panel of this many CSS pixels, when nothing else is chosen. */
export const usualView = least => least / clamp(least / 560, .18, 1);
/** How many LEDs the engine fills for the Smooth view when nothing else is chosen: about what an ordinary machine draws sixty times a second. */
export const BUDGET = 1.1e6;
export class View {
  /** room: how large the place for the picture is, in CSS pixels; the whole window when left out. */
  constructor(canvas, room) { this.room = room; this.canvas = canvas; this.ctx = context(canvas); this.quality = 1; this.panel = {}; }
  /** The pool has the size of the panel, whether it is shown as LEDs or smooth. Both are the engine's picture: as LEDs each one is a dot of the
   *  panel (unit: its size in pool units), smooth they are as fine as the pixels of the canvas, or as fine as the budget allows (px.sharp: so many
   *  million LEDs at most, Infinity for one to every pixel, 0 for BUDGET, which a slow machine lowers through `quality`). PX: pool units per
   *  canvas pixel, for lines drawn over the picture. */
  layout(px, world) {
    const [wide, high] = this.room ? this.room() : [innerWidth, innerHeight], vw = this.vw = Math.max(1, wide), vh = this.vh = Math.max(1, high), small = vw * vh < 360 * 360;
    let d = Math.min(devicePixelRatio || 1, small ? 2 : 1.5); d = Math.max(.5, Math.min(d, Math.sqrt((noGpu ? 1.1e6 : 2.6e6) / (vw * vh))));
    const W = Math.round(vw * d), H = Math.round(vh * d), least = Math.min(vw, vh), p = this.panel;
    p.cols = px.cols; p.rows = px.fit ? clamp(Math.round(px.cols * vh / vw), 8, 512) : px.rows;
    let s = Math.min(W / p.cols, H / p.rows) * px.fill; if (s >= 2) s = Math.floor(s);
    if (px.fit && !px.led && px.fill === 1 && s >= 1) { // filling the window: LEDs up to and past every edge, so no dark band is left, of the whole size that comes nearest to so many across
      if (s >= 2 && Math.abs(Math.ceil(W / (s + 1)) - px.cols) < Math.abs(Math.ceil(W / s) - px.cols)) s++; p.cols = clamp(Math.ceil(W / s), 8, 512); p.rows = clamp(Math.ceil(H / s), 8, 512);
    }
    if (px.fit && px.led) { // LEDs of a chosen size, as many as there is room for: 8 to 512 a side
      const w = W * px.fill, h = H * px.fill; s = Math.max(1, Math.ceil(Math.max(w, h) / 512), Math.min(Math.round(px.led * d), Math.floor(Math.min(w, h) / 8))); const most = px.fill === 1 ? Math.ceil : Math.floor; p.cols = clamp(most(w / s), 8, 512); p.rows = clamp(most(h / s), 8, 512); // filling the window: one more than fits, so that the LEDs at the edges are cut off and no dark band is left
    }
    // how much of the pool fits across the shorter side: as chosen, or as much as keeps animals a good size on this screen
    // An LED is never finer than the finest the engine draws: with more LEDs than that, more of the pool shows instead.
    const across = this.across = Math.max((px.view || usualView(least)) / (px.zoom || 1), FINEST * Math.min(p.cols, p.rows)), w = p.cols * (p.unit = across / Math.min(p.cols, p.rows)), h = p.rows * p.unit;
    // smooth and as large as the window: over all of it, without the dark rim that is too narrow for another row of LEDs
    this.pixels = px.on; this.full = !px.on && px.fit && px.fill === 1; this.dpr = d;
    this.canvas.width = W; this.canvas.height = H; p.s = s; p.x = Math.round((W - p.cols * s) / 2); p.y = Math.round((H - p.rows * s) / 2);
    this.k = this.full ? Math.max(W / w, H / h) : s / p.unit; this.ox = (w - W / this.k) / 2; this.oy = (h - H / this.k) / 2;
    if (!this.full) { this.ox = -p.x / this.k; this.oy = -p.y / this.k; }
    this.fixed = px.on || px.sharp > 0; const most = px.sharp > 0 ? px.sharp * 1e6 : BUDGET * this.quality * this.quality;
    this.unit = px.on ? p.unit : Math.max(FINEST, 1 / this.k, Math.sqrt(w * h / most));
    // Smooth with fewer LEDs than pixels: the canvas gets one pixel for each LED, and the browser spreads it over the window, which costs
    // nothing here. So the engine's picture always goes onto the canvas as it is.
    const each = this.unit * this.k; if (!px.on && each > 1 + 1e-6) { this.canvas.width = Math.max(1, Math.round(W / each)); this.canvas.height = Math.max(1, Math.round(H / each)); this.k = 1 / this.unit; this.dpr = d / each; }
    this.PX = px.on ? p.unit : 1 / this.k; world.detail?.(this.unit); world.roam = (px.margin ?? .15) * Math.min(w, h); world.wrap = !!px.wrap; world.resize(w, h);
  }
  toWorld(x, y) { return [x * this.dpr / this.k + this.ox, y * this.dpr / this.k + this.oy]; }
}
/** Watches frame times; when the machine can't keep up, the Smooth view gets fewer LEDs, which the browser spreads over the same canvas. A number
 *  of LEDs that was chosen (View.fixed) is left alone. */
export class Governor {
  /** late: a frame that takes longer than this many ms is a slow one. */
  constructor(view, relayout) { this.view = view; this.relayout = relayout; this.ms = 16; this.slow = 0; this.late = noGpu ? 42 : 26; }
  frame(ms, dt) {
    this.ms += (ms - this.ms) * .05;
    if (this.ms <= this.late || this.view.fixed) { this.slow = 0; return; }
    if ((this.slow += dt) < 2) return; this.slow = 0;
    if (this.view.quality > .5) { this.view.quality = Math.max(.5, this.view.quality * .85); this.relayout(); }
  }
}
