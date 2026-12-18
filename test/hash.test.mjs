// The page address holds the settings: whatever is written can be read back.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { R } from './helpers/content.mjs';
import { readHash, writeHash, LIFE, SHARP } from '../src/app/hash.js';

globalThis.location = { pathname: '/index.html', search: '', hash: '' };
let address = ''; globalThis.history = { replaceState: (a, b, url) => { address = url; } };
const write = (s, demo = false) => { writeHash({ settings: s, pool: { airTarget: s.air, sky: s.sky, demo } }); return address.startsWith('#') ? address : ''; };
const there = (text, demo) => { const s = readHash(text), out = write(s, demo); return [readHash(out), s, out]; };

describe('address', () => {
  it('is empty for the normal settings', () => assert.equal(write(readHash('')), ''));
  it('opens on LEDs of 15 pixels, and Smooth or a size in the address says otherwise', () => { const p = readHash('').pixels; assert.equal(p.on, true); assert.equal(p.fit, true); assert.equal(p.led, 15); assert.equal(readHash('#smooth').pixels.on, false); assert.equal(readHash('#pixel-w96').pixels.led, 0); assert.equal(readHash('#pixel-32x32').pixels.led, 0); for (const t of ['#smooth-w96', '#pixel-w96', '#pixel-w96-led-20']) { const [back, s] = there(t); assert.deepEqual(back, s, t); } });
  for (const id of R.areas.ids()) it(`finds area ${id}`, () => { const [back, , out] = there('#' + id); assert.equal(back.area, id, `${out} opens ${back.area}`); for (const k of ['bones', 'readings', 'eggs', 'demo']) assert.equal(back[k], false, `the area's name also means "${k}"`); assert.equal(back.pixels.on, true); assert.equal(back.pixels.led, 15); });
  for (const text of ['#pixel-78x78', '#neon-pixel-64x32-square-gap-20-fill-80-flat', '#pixel-w120-plain', '#pixel-w96-led-12', '#names-1min-namefor-30', '#8x512', '#zoom-150', '#view-220-margin-95-crowd-120-floor-60', '#pixel-32x32-smooth', '#pixel-32x32-still', '#reef-pixel-w96-flat-still-wrap', '#still', '#fps', '#reef-fps-sharp-2', '#sharp-max', '#wrap', '#pixel-w96-wrap-margin-0', '#reef-pm-40-sky-cycle', '#sky-clock', '#ink-zoom-40', '#bones-readings-eggs', '#designer-reef', '#co2-1400-temp-28-hum-30', '#hum-0-temp-0', '#temp-22.5', '#temp-m5', '#temp--5', '#nohud-perf', '#neon-nohud', ...LIFE.map(l => `#life-${l[0]}`)]) it(text, () => { const [back, s] = there(text); assert.deepEqual(back, s); });
  it('moves smoothly in both views unless the address says still', () => { for (const t of ['', '#pixel-32x32', '#smooth', '#pixel-32x32-glide']) assert.equal(readHash(t).pixels.glide, true, t); const [back, , out] = there('#pixel-32x32-still'); assert.equal(back.pixels.glide, false); assert.match(out, /(^|[#-])still($|-)/); assert.doesNotMatch(write(readHash('#pixel-32x32-glide')), /glide|still/); });
  it('holds how sharp the smooth view is, for every choice, and nothing else', () => {
    assert.equal(readHash('').pixels.sharp, 0); assert.deepEqual(SHARP.map(s => s[0]).slice(0, 1), [0]); assert.equal(SHARP.at(-1)[0], Infinity);
    for (const [v] of SHARP) { const s = readHash(''); s.pixels.sharp = v; const out = write(s); assert.equal(readHash(out).pixels.sharp, v, out); if (v) assert.match(out, /(^|[#-])sharp-/); else assert.equal(out, ''); }
    for (const t of ['#sharp', '#sharp-3', '#sharp-m1', '#sharp-x', '#sharp-99']) assert.equal(readHash(t).pixels.sharp, 0, t); assert.equal(readHash('#sharp-max').pixels.sharp, Infinity); assert.equal(readHash('#pixel-32x32-sharp-4').pixels.sharp, 4);
  });
  it('shows the frame counter when asked', () => { assert.equal(readHash('').fps, false); const [back, , out] = there('#reef-fps'); assert.equal(back.fps, true); assert.match(out, /(^|[#-])fps($|-)/); });
  it('still opens an old address with a wooden frame, and forgets the frame', () => { for (const f of ['none', 'white', 'oak', 'black']) { const old = readHash(`#neon-pixel-64x32-frame-${f}-flat`); assert.deepEqual(old, readHash('#neon-pixel-64x32-flat'), f); assert.equal('frame' in old.pixels, false); assert.doesNotMatch(write(old), /frame/); } });
  it('keeps the room cycle without its passing readings', () => { const [back, , out] = there('#demo-co2-900', true); assert.equal(back.demo, true); assert.doesNotMatch(out, /co2/); });
  it('keeps air readings within limits', () => assert.deepEqual(readHash('#co2-99999-temp-m80-hum-400-pm-9999').air, { co2: 5000, temp: -10, hum: 100, pm: 500 }));
  it('reads nonsense as normal settings, within limits', () => {
    const normal = readHash('');
    for (const t of ['#', '#----', '#nope', '#co2', '#co2-x', '#frame', '#frame-nope', '#life-', '#%00']) assert.deepEqual(readHash(t), normal, t);
    const p = readHash('#pixel-99999x1-zoom-9999-fill-0-gap-500').pixels; assert.equal(p.cols, 512); assert.equal(p.rows, 8); assert.ok(p.view >= 100 && p.view <= 1600); assert.equal(p.fill, .2); assert.equal(p.gap, .7);
  });
});
