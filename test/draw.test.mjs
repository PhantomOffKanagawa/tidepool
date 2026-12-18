// Everything that can be drawn draws, in every look and at several sizes, on a canvas that refuses NaN and bad colors.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { installCanvas, canvas } from './helpers/canvas.mjs';
import { R, pool as engine, put, run, seed, picture, differ } from './helpers/engine.mjs';
import { randomValues } from '../src/core/schema.js';
import { movePlant, tipOf } from '../src/native/placement.js';
import { skeletons } from '../src/render/scene.js';
import { LedPanel } from '../src/render/ledPanel.js';
import { View } from '../src/render/view.js';
installCanvas();

const finite = (what, list) => list.forEach(v => assert.ok(Number.isFinite(v), `${what}: ${list}`));
const SCREEN = { on: false, zoom: 1, fill: 1, cols: 64, rows: 48, sharp: 0, shape: 'round', gap: .14 };
/** The pool as the page shows it, smooth or as LEDs, with the skeletons over it: how much the page painted. The picture itself is the engine's. */
function shown(w, on = false) {
  Object.assign(globalThis, { innerWidth: 900, innerHeight: 600, devicePixelRatio: 1 });
  const view = new View(canvas()), led = new LedPanel(view), px = { ...SCREEN, on }, was = [w.unit, w.w, w.h]; view.layout(px, w); led.layout(px);
  const over = led.show(w.leds({ vivid: false }), w.time); skeletons(over.ctx, w, over.k, over.x, over.y, view.PX); led.present();
  for (const g of [view.ctx, over.ctx]) if (g.stack.length) throw new Error('save() without restore()'); w.detail(was[0]); w.resize(was[1], was[2]); return view.ctx.painted + over.ctx.painted;
}
/** Water without moving light: a picture of it changes only where something is. */
const calm = { fauna: {}, water: { caustics: 0 } };

describe('drawing', () => {
  for (const sp of R.species.all()) it(`species ${sp.id}: a baby, an adult, a starving and a dead one in every look`, () => {
    for (const look of R.looks.all()) for (const palette of [look.id, ...Object.keys(sp.palettes)]) {
      const w = engine({ ...calm, look: look.id, palette, flora: { density: 0 } }, { w: 900, h: 600 }); run(w, .2); const bare = picture(w); shown(w);
      const baby = put(w, sp.id, 300, 300, { age: .02 }), adult = put(w, sp.id, 600, 300, { age: .5 }); assert.ok(baby && adult, 'the engine did not take it'); run(w, 1);
      assert.ok(differ(picture(w), bare) > 20, `${look.id}/${palette}: the engine drew nothing for it`); shown(w); shown(w, true);
      w.setEnergy(adult.id, .02); run(w, 1); shown(w); w.setEnergy(adult.id, 0); run(w, 3); assert.ok(differ(picture(w), bare) > 20); shown(w);
    }
  });
  for (const type of R.plantTypes.all()) it(`plant type ${type.id}`, () => {
    const num = k => Object.fromEntries(type.fields.filter(f => f.type === 'num').map(f => [f.key, f[k]])); seed(5);
    for (const params of [{}, num('min'), num('max'), randomValues(type.fields), randomValues(type.fields)]) {
      const def = R.plants.set({ id: 'drawn', type: type.id, params, ...(type.parts && { parts: [{ kind: 'stem' }, { kind: 'leaves' }] }) }), floats = type.layer === 'surface';
      try {
        const none = engine({ ...calm, flora: { density: 0 } }), bare = picture(none), w = engine({ ...calm, flora: floats ? { density: 0 } : { density: 4, edge: 0, plants: { drawn: 1 } }, surface: floats ? { drawn: 8 } : {} }, { air: { hum: 70 } }); run(w, 1);
        assert.ok(w.plants.length > 1 && w.plants.every(p => p.def === def)); assert.ok(differ(picture(w), bare) > 20, 'the engine drew nothing for it'); shown(w); shown(w, true);
        for (const p of w.plants.slice(0, 6)) { for (const grow of [.05, .5, 1]) finite('tip', tipOf(p, grow)); seed(9); const [x, y] = tipOf(p, 1); movePlant(p, 5, 5); finite('position', [p.x, p.y]); seed(9); const [X, Y] = tipOf(p, 1); assert.ok(Math.hypot(X - x - 5, Y - y - 5) < .01, 'a plant that is moved takes the place to nibble along'); }
        for (const p of w.flora()) finite('plant in the engine', [p.x, p.y, p.grow]);
      } catch (e) { e.message += ` with ${JSON.stringify(params)}`; throw e; } finally { R.plants.reset('drawn'); }
    }
  });
  for (const l of R.layers.all()) it(`floor layer ${l.id}`, () => {
    const num = k => Object.fromEntries(l.fields.filter(f => f.type === 'num').map(f => [f.key, f[k]])); seed(5);
    // the engine paints it, alone on a floor: on LEDs as fine as a screen's pixels and on coarse ones, with every setting at its least, its most and anywhere between
    for (const values of [{}, num('min'), num('max'), randomValues(l.fields), ...R.areas.all().flatMap(a => a.floor.filter(x => x.type === l.id))]) for (const [w, h] of [[300, 200], [90, 400]]) {
      const p = engine({ fauna: {}, flora: { density: 0 }, floor: [{ ...values, type: l.id }] }, { w, h });
      for (const unit of [.5, 1, 5.625]) { p.detail(unit); p.resize(w, h); const leds = picture(p); assert.ok(Math.abs(leds.cols - w / unit) <= 1 && Math.abs(leds.rows - h / unit) <= 1, `${leds.cols} x ${leds.rows} LEDs of ${unit} for ${w} x ${h}`); }
    }
  });
  for (const id of R.areas.ids()) it(`area ${id}: the whole scene of the page, smooth and as LEDs`, () => {
    const w = engine(id, { w: 900, h: 600 }); w.populate(); w.feed(300, 300);
    for (const on of [false, true]) for (const temp of [5, 22, 40]) { w.airTarget.temp = temp; w.settleAir(); for (let i = 0; i < 10; i++) w.step(1 / 30); assert.ok(shown(w, on) > 0); picture(w); }
  });
});
