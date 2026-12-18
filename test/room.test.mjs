// Room past the edge of the view, in the C++ engine: animals come and go, more of them live there, and large ones do not pile up. LEDs and smooth show the same pool.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pool, run } from './helpers/engine.mjs';
import { View } from '../src/render/view.js';

/** A small panel's pool, five times over: what `look` adds up each second. */
const watch = (area, roam, look) => { for (let random = 1; random <= 5; random++) { const w = pool(area, { w: 240, h: 240, random, roam: roam * 240 }); w.populate(); run(w, 30); run(w, 150, () => look(w)); } };
const seen = (w, c) => c.x > 0 && c.y > 0 && c.x < w.w && c.y < w.h;

describe('room past the edge', () => {
  it('more animals live there, about as many are in view, and it is hardly ever empty', () => {
    const at = {}; for (const roam of [0, .95]) { const t = at[roam] = { all: 0, view: 0, empty: 0, n: 0 }; watch('pond', roam, w => { const l = w.creatures.filter(c => c.alive), v = l.filter(c => seen(w, c)).length; t.all += l.length; t.view += v; t.empty += !v; t.n++; }); }
    assert.ok(at[.95].all > at[0].all * 1.2, JSON.stringify(at)); assert.ok(at[.95].view > at[0].view * .55, JSON.stringify(at)); assert.ok(at[.95].empty < at[.95].n * .02, JSON.stringify(at));
  });
  it('koi leave the view for a while', () => { let out = 0, n = 0; watch('pond', .95, w => { for (const c of w.creatures) if (c.alive && c.sp.id === 'koi') { n++; out += !seen(w, c); } }); assert.ok(out > n * .3 && out < n * .85, `${out} of ${n}`); });
  it('koi do not pile up', () => { let on = 0, n = 0; watch('pond', .95, w => { const koi = w.creatures.filter(c => c.alive && c.sp.id === 'koi'); for (const c of koi) { n++; on += koi.some(o => o !== c && Math.hypot(o.x - c.x, o.y - c.y) < (o.len + c.len) * .2); } }); assert.ok(on < n * .12, `${on} of ${n}`); });
});

describe('LEDs and smooth', () => {
  for (const [name, px] of Object.entries({ window: { fit: true, cols: 96 }, 'LED size': { fit: true, cols: 96, led: 12 }, '32x32': { fit: false, cols: 32, rows: 32 }, 'part of the window': { fit: true, cols: 96, fill: .8 }, zoomed: { fit: true, cols: 96, view: 220 } }))
    it(`show the same pool: ${name}`, () => {
      for (const [w, h] of [[1280, 720], [390, 844], [300, 200]]) {
        Object.assign(globalThis, { innerWidth: w, innerHeight: h, devicePixelRatio: 2 }); const sizes = [];
        // smooth, the engine fills finer LEDs: fewer on a slow machine (quality), or as many as were chosen (sharp). The pool is the same one.
        for (const [on, quality, sharp] of [[true, 1, 0], [false, 1, 0], [false, .7, 0], [false, 1, .5], [false, 1, Infinity]]) { const v = Object.assign(Object.create(View.prototype), { canvas: {}, panel: {}, quality }), world = { resize(...s) { this.s = s; }, detail(u) { this.unit = u; } }; v.layout({ view: 0, fill: 1, rows: 78, ...px, on, sharp }, world); sizes.push([...world.s, world.roam]);
          const leds = world.s[0] * world.s[1] / world.unit ** 2, pixels = v.canvas.width * v.canvas.height; if (on) assert.equal(world.unit, v.panel.unit); else { assert.ok(world.unit >= 1 / v.k - 1e-9, 'never more LEDs than the canvas has pixels'); assert.ok(leds <= Math.max(pixels, 1) * 1.6 + 1); if (sharp === Infinity && !px.view) assert.ok(Math.abs(world.unit * v.k - 1) < 1e-9, 'one LED for every pixel'); assert.equal(v.fixed, sharp > 0); } const [x, y] = v.toWorld(w / 2, h / 2); assert.ok(Math.abs(x - world.s[0] / 2) < 8 && Math.abs(y - world.s[1] / 2) < 8, `the middle is at ${x}, ${y} of ${world.s}`); }
        for (const s of sizes) assert.deepEqual(s, sizes[0]);
      }
    });
});
