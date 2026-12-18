// What the air readings do in the C++ engine: humidity grows plants, temperature colors the water and sets the pace, stale air clouds it.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { R, pool, run, picture, mean } from './helpers/engine.mjs';
import { COMFORT, warmthAt } from '../src/engine/climate.js';
import device from '../native/pool.config.mjs';

/** The picture of an area without animals and plants, as the engine fills LEDs with it: the mean red, green and blue, and how far the brightness of
 *  the LEDs spreads around its mean. A haze over the floor leaves less of the floor, so it spreads less. */
const seen = (area, readings) => {
  const p = pool({ ...area, id: 'bare', fauna: {}, rare: {}, surface: {}, flora: { density: 0 } }, { w: 320, h: 200, air: readings }); run(p, .2); const leds = picture(p), rgb = mean(leds), all = rgb[0] + rgb[1] + rgb[2]; let spread = 0;
  for (let i = 0; i < leds.data.length; i += 4) spread += Math.abs(leds.data[i] + leds.data[i + 1] + leds.data[i + 2] - all); return { rgb, spread: spread / (leds.data.length / 4) / all };
};
const blue = c => c.rgb[2] / (c.rgb[0] + c.rgb[1] + c.rgb[2]), bright = c => c.rgb[0] + c.rgb[1] + c.rgb[2];
const air = (area, readings) => { const p = pool(area, { air: readings }); p.populate(); return p; };
const up = p => p.flora().filter(q => q.grow > 0), spots = p => new Set(up(p).map(q => `${q.def.id} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`)), tall = p => up(p).reduce((s, q) => s + q.grow, 0) / up(p).length;

describe('air readings', () => {
  for (const id of R.areas.ids()) it(`${id}: humid air grows taller and more plants, without moving any`, () => {
    const [dry, normal, humid] = [15, 50, 90].map(hum => air(id, { hum })), a = spots(dry), b = spots(normal), c = spots(humid);
    assert.ok(a.size <= b.size && b.size < c.size, `${a.size}, ${b.size}, ${c.size} plants`); assert.ok(tall(dry) < tall(normal) && tall(normal) < tall(humid), `${tall(dry)}, ${tall(normal)}, ${tall(humid)} tall`);
    for (const s of a) assert.ok(b.has(s), s); for (const s of b) assert.ok(c.has(s), s);
  });
  it('plants come up when the air turns humid, and wither again', () => {
    const p = air('pond', { hum: 50 }), n = up(p).length; p.airTarget.hum = 90; run(p, 90); const most = up(p).length; assert.ok(most > n && tall(p) > 1.1, `${n} to ${most}, height ${tall(p)}`);
    p.airTarget.hum = 50; run(p, 120); assert.equal(up(p).length, n); assert.ok(tall(p) < .9, `height ${tall(p)}`);
  });
  it('temperature colors the water and the light, in every area', () => {
    for (const area of R.areas.all()) { const cold = seen(area, { temp: COMFORT - 12 }), mild = seen(area, { temp: COMFORT }), hot = seen(area, { temp: COMFORT + 12 });
      assert.ok(blue(cold) > blue(mild) + .02 && blue(hot) < blue(mild) - .02, `${area.id}: blue is ${blue(cold)}, ${blue(mild)}, ${blue(hot)} of the light`); assert.ok(cold.spread < mild.spread && hot.spread < mild.spread, `${area.id}: a haze flattens the picture, ${cold.spread}, ${mild.spread}, ${hot.spread}`); }
  });
  it('nothing changes at the temperature the panel calls comfortable', () => { assert.equal(COMFORT, device.comfort); assert.equal(warmthAt(device.comfort), 0); const p = pool({}); run(p, 1); assert.ok(Math.abs(p.air.temp - device.comfort) < 1e-4, `${p.air.temp}`); assert.equal(p.warmth, 0); });
  it('readings are followed slowly, not at once', () => { const p = pool({}); p.airTarget.temp = COMFORT + 12; run(p, .5); assert.ok(p.warmth > 0 && p.warmth < .5, `after half a second ${p.warmth}`); run(p, 20); assert.ok(p.warmth > .99, `after 20 seconds ${p.warmth}`); });
  it('stale air clouds the water and dims the light in it', () => { const area = R.areas.get('pond'), stale = seen(area, { co2: 2500 }), fresh = seen(area, {}); assert.ok(stale.spread < fresh.spread * .9, `${stale.spread} and ${fresh.spread}`); assert.ok(bright(stale) < bright(fresh) * .97, `${bright(stale)} and ${bright(fresh)}`); assert.ok(stale.rgb[2] < fresh.rgb[2] * .9, 'murky water is less blue'); });
  it('animals are slower in cold water', () => { const pace = temp => { const p = air('pond', { temp }); let v = 0, n = 0; run(p, 20, () => { for (const c of p.creatures) if (c.alive) { v += Math.abs(c.speed) / [c.sp.move.speed].flat()[0]; n++; } }); return v / n; }; const cold = pace(COMFORT - 12), mild = pace(COMFORT); assert.ok(cold < mild * .85, `${cold} and ${mild}`); });
});
