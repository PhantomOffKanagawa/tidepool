// What the panel's firmware decides without its hardware (native/esphome/components/tidepool/panel.h), compiled for this computer: the settings
// that are kept by name, erasing everything, the pool that stands still, night by the clock, the days and the words on the LEDs; and the panel's own network
// (hotspot.h): the password a panel makes, the QR code, the screens and the volume keys. The checks are in panel-core.cpp.
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';
import { FONT } from '../src/native/font.js';

const part = join(root, 'native/esphome/components/tidepool');
let dir, program, none = false;
before(() => {
  try { execFileSync('g++', ['--version'], { stdio: 'pipe' }); } catch { none = true; return; }
  dir = mkdtempSync(join(tmpdir(), 'pool-panel-')); program = join(dir, 'panel'); execFileSync('g++', ['-O1', '-std=c++17', '-Wall', '-Werror', '-I' + part, '-o', program, join(root, 'test/panel-core.cpp')], { stdio: 'pipe' });
});
after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });
for (const [name, check] of [
  ['settings are kept by name and come back the same; what was never touched follows the usual of a later version', 'settings'],
  ['a file in another order, with settings of another version and lines that make no sense, is read line by line', 'order'],
  ['what a panel kept before there were names is taken over', 'old'],
  ['a damaged file resets nothing that it does not hold, and a text cannot become a setting', 'damaged'],
  ['everything is erased only after the whole countdown, and letting go or a key stops it', 'erase'],
  ['late frames avoid extra work and accelerated playback stays bounded', 'pacing'],
  ['a pool counts as frozen after the limit and not because the clocks of two cores differ', 'freeze'],
  ['the sun by clock and place rises and sets where it should, north and south', 'sun'],
  ['a day is counted once for each date, also across a restart, and by the hours without a clock', 'days'],
  ['the words and the countdown are drawn where they belong', 'letters'],
  ['a password is twelve of fourteen letters that cannot be misread, each as likely as the others', 'password'],
  ['the QR code is the one qrencode makes of the same words, dot for dot, and the LEDs show it with light around it', 'code'],
  ['the name and the password stand still on the LEDs in lines that fit, and one the LEDs cannot say is on the card', 'screens'],
  ['on the panel\'s own network every name leads to the panel, also when a phone asks the way Android does', 'names'],
  ['the panel\'s own network offers the Wi-Fi and the settings, and only from there the panel can be erased in a browser', 'door'],
  ['a volume key shows when it is let go, both held for two seconds turn off once, and a brush or the countdown does nothing', 'volume'],
  ['the password stays on a panel without Wi-Fi until it is on one, a key shows it for two minutes on one that lost its Wi-Fi, and off stays off until a key', 'hotspot'],
]) it(name, t => { if (none) return t.skip('no g++'); const r = spawnSync(program, [check], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout + r.stderr); });

it('the QR code of any password is one that qrencode makes too, with one of the eight masks', t => {
  if (none) return t.skip('no g++'); if (spawnSync('qrencode', ['--version'], { stdio: 'pipe' }).status !== 0) return t.skip('no qrencode on this computer: the two codes kept in panel-core.cpp are held against it');
  const LETTERS = 'ACDEFGHJPRTUVXY349', rows = (program, words) => { const r = spawnSync(program, words, { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.split('\n').filter(Boolean); }; let own = 0;
  for (let i = 0; i < 12; i++) {
    const text = 'WIFI:T:WPA;S:Tidepool;P:' + Array.from({ length: 12 }, (_, k) => LETTERS[(i * 7 + k * (i + 5) + k * k) % 18]).join('') + ';;', theirs = rows('qrencode', ['-v', '3', '-l', 'M', '-8', '-t', 'ASCII', '-m', '0', '-o', '-', text]).map(r => [...r].filter((_, x) => x % 2 === 0).join('').replace(/ /g, '.'));
    assert.equal(theirs.length, 29); const masks = Array.from({ length: 8 }, (_, m) => rows(program, ['matrix', text, String(m)]).join('\n')); assert.equal(new Set(masks).size, 8); assert.ok(masks.includes(theirs.join('\n')), text); own += rows(program, ['matrix', text]).join('\n') === theirs.join('\n');
  }
  t.diagnostic(`the mask chosen is qrencode's own in ${own} of 12: the two count what is hard to read a little differently, and every mask can be read`);
});
it('every setting that the firmware asks for by name exists', () => {
  const names = new Set([...readFileSync(join(part, 'panel.h'), 'utf8').match(/SETTINGS\[\] = \{([^]*?)\n\};/)[1].matchAll(/\{"([a-z0-9-]+)"/g)].map(m => m[1])); assert.ok(names.size > 20);
  const asked = []; for (const f of ['tidepool.h', 'tidepool.cpp', 'pool_panel.h', 'pool_panel.cpp', 'store.cpp', 'sources.cpp', '../../tidepool.yaml']) for (const m of readFileSync(join(part, f), 'utf8').matchAll(/\b(?:keep|kept|kept_text|usually|number|text|set|has|n|s)\((?:id\(\w+\), )?"([a-z0-9-]+)"/g)) asked.push([f, m[1]]);
  assert.ok(asked.length > 40, 'found only ' + asked.length); assert.deepEqual(asked.filter(([, n]) => !names.has(n)), []);
  const lists = readFileSync(join(part, 'pool_panel.cpp'), 'utf8').match(/TUNED\[TUNINGS\] = \{([^}]*)\}/)[1] + readFileSync(join(part, 'sources.cpp'), 'utf8').match(/FROM\[4\] = \{([^}]*)\}/)[1];
  assert.deepEqual([...lists.matchAll(/"([a-z0-9-]+)"/g)].map(m => m[1]).filter(n => !names.has(n)), []);
});

/** How many LEDs two letters of the font differ in, and in how many rows and columns those LEDs are. */
const apart = (a, b) => { const [wa, ...ra] = FONT[a.charCodeAt(0) - 32], [wb, ...rb] = FONT[b.charCodeAt(0) - 32], w = Math.max(wa, wb), rows = new Set(), cols = new Set(); let n = 0;
  for (let y = 0; y < 5; y++) for (let x = 0; x < w; x++) if ((x < wa && ra[y] >> (wa - 1 - x) & 1) !== (x < wb && rb[y] >> (wb - 1 - x) & 1)) { n++; rows.add(y); cols.add(x); } return { n, rows: rows.size, cols: cols.size }; };
it('no two letters of a password look alike on the LEDs: three LEDs apart at least, in more than one row and column, and none that is mixed up in typing', () => {
  const letters = /PASS_LETTERS\[\] = "([^"]+)"/.exec(readFileSync(join(part, 'hotspot.h'), 'utf8'))[1]; assert.ok(letters.length >= 14 && 12 * Math.log2(letters.length) >= 45, `${letters.length} letters are too few for 45 bits in twelve`);
  for (const c of letters) { assert.equal(FONT[c.charCodeAt(0) - 32][0], 3, `${c} is not three LEDs wide`); assert.ok(!'0O1IL5S2Z8B'.includes(c), `${c} is mixed up with another when typing`); }
  for (const pair of ['UV', 'G6', 'HK', 'KX', 'T7', 'Y7', 'D0', 'FP', 'EF', 'AR', 'PR', 'CG']) assert.ok(!(letters.includes(pair[0]) && letters.includes(pair[1])), `${pair[0]} and ${pair[1]} are too alike to be both in it`);
  for (let i = 0; i < letters.length; i++) for (let j = i + 1; j < letters.length; j++) { const d = apart(letters[i], letters[j]); assert.ok(d.n >= 4 || (d.n === 3 && d.rows >= 2 && d.cols >= 2), `${letters[i]} and ${letters[j]} differ in ${d.n} LEDs in ${d.rows} rows and ${d.cols} columns`); }
  assert.deepEqual([apart('U', 'V').n, apart('H', 'K').n, apart('A', 'T').n], [2, 1, 13], 'the measure itself');
});

it('native and browser clocks take identical ticks across stalls, pauses and speed changes', async t => {
  if (none) return t.skip('no g++');
  const { R } = await import('./helpers/content.mjs');
  const { EnginePool, loadEngine } = await import('../src/native/pool.js');
  await loadEngine();
  const pool = new EnginePool(12345);
  pool.area = R.areas.get('reef');
  pool.resize(180, 180);
  pool.setArea(pool.area);
  pool.populate();
  const frames = [1, .5, 1.3, 2, 0, 1].flatMap(speed =>
    Array.from({ length: 100 }, (_, i) => [[1/60, .033, .067, .012, .25, .001, .042][i % 7], speed]));
  const input = frames.map(pair => pair.join(' ')).join('\n');
  const trace = execFileSync(program, ['clock-trace'], {input, encoding:'utf8'}).trim().split('\n');
  assert.equal(trace.length, frames.length);
  let count = 0;
  for (const [i, [elapsed, speed]] of frames.entries()) {
    const [ticks, ahead] = trace[i].split(' ').map(Number);
    if (speed) pool.pace = speed;
    assert.equal(pool.step(elapsed, speed), ticks, 'tick count at frame ' + i);
    assert.equal(pool.owed, Math.fround(ahead), 'fraction at frame ' + i);
    count += ticks;
    assert.ok(Math.abs(pool.time - count / 30 - pool.owed) < 1e-6);
  }
});
