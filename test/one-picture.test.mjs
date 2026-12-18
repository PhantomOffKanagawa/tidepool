// There is one picture of a pool: the engine's (native/src/render.cpp). The page shows it on LEDs as coarse as a panel's or as fine as the pixels
// of a screen ("LEDs" and "Smooth"), and nothing but the size of an LED may tell the two apart. So the fine picture, averaged down to the coarse
// LEDs, has to be the coarse picture: floor, light, plants, animals, haze, night, names and every setting. This fails when a second way of drawing,
// or a rule that asks which view it is, comes back.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';
import { R, pool, run, picture, mean } from './helpers/engine.mjs';
import device from '../native/pool.config.mjs';

const UNIT = device.view / Math.min(device.width, device.height);
/** The pool on LEDs of `unit` pool units. Nothing in the pool changes: it is the same moment at another size of LED. */
const at = (p, unit, options) => { p.detail(unit); p.resize(p.w, p.h); return picture(p, options); };
/** A fine picture averaged down: every LED of the result is the mean of n x n of the fine ones. */
function down(fine, n) {
  const cols = Math.floor(fine.cols / n), rows = Math.floor(fine.rows / n), data = new Float64Array(cols * rows * 4);
  for (let y = 0; y < rows * n; y++) for (let x = 0; x < cols * n; x++) for (let k = 0; k < 3; k++) data[((y / n | 0) * cols + (x / n | 0)) * 4 + k] += fine.data[(y * fine.cols + x) * 4 + k] / (n * n);
  return { data, cols, rows };
}
/** How far two pictures are apart: the mean difference of a color value (0..255), and the share of LEDs where a color is off by more than 40. */
function apart(a, b) {
  assert.deepEqual([a.cols, a.rows], [b.cols, b.rows]); let sum = 0, off = 0;
  for (let i = 0; i < a.data.length; i += 4) { let worst = 0; for (let k = 0; k < 3; k++) { const d = Math.abs(a.data[i + k] - b.data[i + k]); sum += d; worst = Math.max(worst, d); } off += worst > 40; }
  return { mean: sum / (a.cols * a.rows * 3), off: off / (a.cols * a.rows) };
}
/** The same pool on coarse LEDs and on LEDs n times finer, averaged down. */
const both = (p, unit, n, options) => { const coarse = at(p, unit, options), fine = down(at(p, unit / n, options), n); return { coarse, fine, ...apart(coarse, fine) }; };
const says = ({ mean, off }) => `${mean.toFixed(2)} on average, ${(off * 100).toFixed(1)} % of the LEDs far off`;
// What may differ: an LED of the coarse picture is filled from 32 points of it, the fine ones from 32 points each, and a few things are drawn by
// the size of an LED, by one rule for every size: a stroke, an outline or a halo is never thinner than about an LED (so that a feeler still shows
// on a panel), eyes and specks show from a certain size on, the light is taken from a coarser net, the grain of a floor only shows on fine LEDs.
// Measured over all areas, by day and at night, as [mean, share far off]: the bare floor with its light at most [1.9, 0], a full pool in a window
// (LEDs of 8 units) at most [3.9, 4.8 %], a full pool as the panel shows it at most [11.7, 12.7 %]: there the strokes that are widened to an LED are
// a large part of the picture, most in the dark areas with bright thin plants and in the ink look, which outlines everything.
const FLOOR = [2.6, .01], WINDOW = [4.8, .065], PANEL = [13.5, .15];
const within = (d, [most, off]) => d.mean < most && d.off < off;
/** The area with nothing in the water: a picture of it is its floor and the light on it. */
const bare = area => ({ ...R.areas.get(area), id: 'bare', seed: R.areas.get(area).seed || area, fauna: {}, rare: {}, eggs: {}, surface: {}, flora: { density: 0 } });

describe('one picture for LEDs and smooth', () => {
  for (const area of R.areas.ids()) it(`${area}: fine LEDs averaged down are the coarse ones, by day and at night, with everything in it`, () => {
    // as a panel shows it, and as a window does: a large pool, where the light is not the same piece everywhere
    for (const [w, h, unit, n, limit] of [[device.width * UNIT, device.height * UNIT, UNIT, 8, PANEL], [1280, 800, 8, 8, WINDOW]]) for (const sky of ['day', 'night']) {
      const p = pool(area, { w, h }); p.sky = sky; p.populate(); p.feed(w / 2, h / 2); run(p, 4); const d = both(p, unit, n, { vivid: true, floor: .6 });
      const empty = pool(bare(area), { w, h }); empty.sky = sky; run(empty, 4); const f = both(empty, unit, n, { vivid: true, floor: .6 });
      if (process.env.SAYS) { console.log(area, w, sky, says(d), '| floor', says(f)); continue; }
      assert.ok(within(f, FLOOR), `floor and light, ${w} wide, ${sky}: ${says(f)}`); assert.ok(within(d, limit), `${w} wide, ${sky}: ${says(d)}`); assert.ok(Math.max(...mean(d.coarse)) > 1.5, 'the picture is not black');
    }
  });
  it('every setting of the picture acts on both, and by as much', () => {
    const p = pool('pond', { w: 640, h: 400, air: { temp: 30, co2: 1800 } }); p.populate(); p.season = 'autumn'; run(p, 3); const sum = c => c[0] + c[1] + c[2];
    for (const [name, a, b] of [['floor brightness', { floor: .3 }, { floor: 1 }], ]) {
      const low = both(p, 8, 8, { vivid: false, floor: .6, ...a }), high = both(p, 8, 8, { vivid: false, floor: .6, ...b });
      for (const d of [low, high]) assert.ok(within(d, WINDOW), `${name}: ${says(d)}`);
      const coarse = sum(mean(high.coarse)) / sum(mean(low.coarse)), fine = sum(mean(high.fine)) / sum(mean(low.fine)); assert.ok(coarse > 1.04, `${name} changes the LEDs: ${coarse}`); assert.ok(Math.abs(fine / coarse - 1) < .03, `${name}: ${coarse} on LEDs, ${fine} smooth`);
    }
    const q = pool('reef', { w: 640, h: 400 }); q.populate(); run(q, 3); const flat = both(q, 8, 8, { vivid: false, floor: .6 }), vivid = both(q, 8, 8, { vivid: true, floor: .6 }), coarse = apart(vivid.coarse, flat.coarse).mean, fine = apart(vivid.fine, flat.fine).mean; assert.ok(within(vivid, WINDOW), says(vivid)); assert.ok(coarse > 3, `vivid colors change the LEDs: ${coarse}`); assert.ok(Math.abs(fine / coarse - 1) < .15, `vivid colors: ${coarse} on LEDs, ${fine} smooth`);
    for (const air of [{ temp: 8, co2: 450 }, { temp: 22, co2: 2600 }]) { Object.assign(p.airTarget, air); p.settleAir(); run(p, .2); const d = both(p, 8, 8); assert.ok(within(d, WINDOW), `${JSON.stringify(air)}: ${says(d)}`); }
  });
  it('a name is in both, and readable on fine LEDs', () => {
    const p = pool('reef', { w: 640, h: 400 }); p.populate(); p.setRule('names', { every: 0, lasts: 30 }); run(p, 3); let bare; for (;;) { bare = [at(p, 8), at(p, 1)]; if (p.nameOne()) break; run(p, 1); }
    const named = [at(p, 8), at(p, 1)], changed = (a, b) => { let n = 0; for (let i = 0; i < a.data.length; i += 4) n += Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 30; return n / (a.data.length / 4); };
    const coarse = changed(named[0], bare[0]), fine = changed(named[1], bare[1]); assert.ok(coarse > .005 && fine > .005, `the name changes ${coarse} of the LEDs and ${fine} of the fine ones`); assert.ok(fine > coarse / 6 && fine < coarse * 2, `${coarse} and ${fine}`);
  });
  it('is drawn by one program that never asks which view it is', () => {
    const words = /\b(PIXELS|OUTLINES|FINE|floorBand|floorGlow|drawOutlines|outlines)\b/, found = [];
    for (const dir of ['native/src', 'src/native', 'src/render', 'src/app', 'src/qa']) for (const f of readdirSync(join(root, dir))) { if (f.endsWith('.gen.js')) continue; readFileSync(join(root, dir, f), 'utf8').split('\n').forEach((line, i) => { if (words.test(line)) found.push(`${dir}/${f}:${i + 1}`); }); }
    assert.deepEqual(found, []);
  });
});
