// The engine on other boards than the panel of today: the same C++ at 64x64 LEDs and at a size that is not square, for every area, with what
// it takes in memory and time held against what the boards in question have. And the split between the pool and the board: the pool's side
// of the firmware compiles and runs on this computer with a board that is none (native/boards/host), and nothing outside the engine reaches
// for the engine's globals: they go through Pool (native/src/pool_api.h). The same program tries the panel's own network with a Wi-Fi that is only a number:
// the password a panel makes and keeps, what the LEDs show, and what the volume keys do (native/esphome/components/tidepool/hotspot.h).
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';

/** What a pool may take, and which board each number stands for (docs/audit/1-engine.md, the table of boards).
 *  panel: the Pico W of the Cosmic Unicorn has 264 KB; with Wi-Fi and an encrypted connection the pool gets 96 KB (native/boards/cosmic_unicorn).
 *  large: a Pico 2 W has 520 KB and an ESP32-S3 512 KB, of which the firmware around the pool takes about 170 KB at its fullest: 200 KB for
 *  the pool leaves 140 KB and more free on either. times: both have a chip that does sums with fractions itself and are at least 2.5 times as
 *  quick at this code as the Pico W, so a picture of 64x64 that takes at most 2.5 times as long as one of 32x32 is no slower there than the
 *  panel is today. */
const BUDGET = { panel: 96 * 1024, large: 200 * 1024, times: 2.5 };
const ENGINE = ['behaviors', 'systems', 'world', 'chain', 'parts', 'plants', 'relations', 'kit', 'canvas', 'render', 'saves', 'pool_api'], part = join(root, 'native/esphome/components/tidepool'), boards = join(root, 'native/boards');
let dir, host, panel, none = false;
before(() => {
  try { execFileSync('g++', ['--version'], { stdio: 'pipe' }); } catch { none = true; return; }
  if (!existsSync(join(root, 'native/gen/data.h'))) throw new Error('native/gen/data.h is missing: run `npm run native` once. It holds the content as tables for the C++ engine and is not kept in git.');
  dir = mkdtempSync(join(tmpdir(), 'pool-boards-')); host = join(dir, 'host'); panel = join(dir, 'panel');
  const flags = ['-O2', '-std=c++17', '-I' + join(root, 'native/src')], engine = ENGINE.map(f => join(root, 'native/src', f + '.cpp'));
  execFileSync('g++', [...flags, '-o', host, ...engine, join(root, 'native/src/host.cpp')], { stdio: 'pipe' });
  execFileSync('g++', [...flags, '-o', join(dir, 'zoom'), ...engine, join(root, 'test/zoom.cpp')]);
  // The pool's side of the firmware with the board of a computer: a header of Pimoroni, Arduino or ESPHome is nowhere to be found here, so needing one fails.
  execFileSync('g++', [...flags, '-I' + part, '-I' + join(boards, 'host'), '-o', panel, ...engine, join(part, 'pool_panel.cpp'), join(part, 'store.cpp'), join(boards, 'host/board.cpp'), join(boards, 'host/main.cpp')], { stdio: 'pipe' });
});
after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });
const run = (program, ...words) => new Promise(done => execFile(program, words, { encoding: 'utf8', maxBuffer: 1 << 24 }, (e, out, err) => done({ code: e ? e.code ?? 1 : 0, out, all: out + err })));
const board = async (size, minutes = 3) => {
  const r = await run(host, '--size', size, 'board', String(minutes)); assert.equal(r.code, 0, r.all);
  const [, needs, took, grew, picture, quickest, fewest] = /needs (\d+) bytes, took (\d+) bytes.*grew by (\d+) bytes.*a picture ([\d.]+) us, the quickest picture of the slowest area ([\d.]+) us, fewest animals (\d+)/.exec(r.out).map(Number);
  return { needs, took, grew, picture, quickest, fewest, text: r.out.trim() };
};
// One after the other: they are timed against each other.
it('64x64 LEDs, 64x32 and a pool of twice the view live in every area, within the memory and time of the boards they are for', async t => {
  if (none) return t.skip('no g++');
  const small = await board('32x32'), large = await board('64x64'), wide = await board('64x32'), far = await board('64x64@360');
  for (const b of [small, large, wide, far]) { t.diagnostic(b.text); assert.equal(b.took, b.needs, 'takes what it said it needs'); assert.equal(b.grew, 0, 'memory is taken once'); assert.ok(b.fewest >= 3, 'every area keeps animals'); }
  assert.ok(small.needs <= BUDGET.panel, `32x32 takes ${small.needs} bytes, and the Pico W has ${BUDGET.panel} for it`);
  for (const [name, b] of [['64x64', large], ['64x32', wide], ['64x64 with twice the view', far]]) assert.ok(b.needs <= BUDGET.large, `${name} takes ${b.needs} bytes, and a Pico 2 W or ESP32-S3 has ${BUDGET.large} for it`);
  assert.ok(large.needs > BUDGET.panel, 'the Pico W could not hold 64x64: if this fails, the budgets are out of date');
  // The quickest of many pictures, so that a computer that is busy with other tests does not decide.
  // On a shared machine that runs the tests for GitHub (CI is set there) the times are only written down: its compiler and its neighbors decide them, not this code.
  for (const [name, b] of [['64x64', large], ['64x64 with twice the view', far]]) { const times = b.quickest / small.quickest; t.diagnostic(`${name}: a picture takes ${times.toFixed(2)} times as long as at 32x32, ${(b.needs / 1024).toFixed(0)} KB`); if (!process.env.CI) assert.ok(times <= BUDGET.times, `a picture of ${name} takes ${times.toFixed(2)} times as long as one of 32x32, more than ${BUDGET.times}`); }
});
it('a size that this build does not draw is refused in a sentence, and nothing is taken', { concurrency: true }, async t => {
  if (none) return t.skip('no g++');
  for (const [size, why] of [['128x64', /more LEDs than this build draws/], ['4x4', /at least 8 LEDs/]]) { const r = await run(host, '--size', size, 'board', '1'); assert.equal(r.code, 1, r.all); assert.match(r.all, why); }
});
it('the pool\'s side of the firmware runs with a board that is only a computer, keeps its files and goes on after a restart', { concurrency: true }, async t => {
  if (none) return t.skip('no g++');
  const store = join(dir, 'store.bin'), first = await run(panel, '32x32', '30', '0', store); assert.equal(first.code, 0, first.all); t.diagnostic(first.out.trim().split('\n')[0]);
  assert.match(first.out, /^32x32 LEDs, 1024 of them lit, (\d+) animals, area pond after the key, food 107, .* a first start\nkept: settings \d\d+ bytes, \/pool-pond \d\d\d+ bytes/);
  const again = await run(panel, '32x32', '30', '0', store); assert.match(again.out, /food 114, .* went on/, again.all);
  for (const size of ['64x64', '64x32']) { const r = await run(panel, size, '20'); assert.equal(r.code, 0, r.all); const [, cols, rows, lit, animals] = /^(\d+)x(\d+) LEDs, (\d+) of them lit, (\d+) animals/.exec(r.out).map(Number); assert.equal(`${cols}x${rows}`, size); assert.ok(lit > cols * rows * .9 && animals >= 3, r.out); }
});

/** The panel's own network on the board of a computer (main.cpp, `hotspot`). net: 0 no Wi-Fi and its own network closed, 1 its own network open on a panel that knows no Wi-Fi, 2 open on one that lost
 *  its Wi-Fi, 3 on Wi-Fi. Gives what the keys asked of the Wi-Fi (1 open, 2 allow again, 3 close), and for every `say` the screen (0 pool, 1 password, 2 code, 3 to 5 a notice), the LEDs, and which
 *  keys the panel told ESPHome of since the last time (1 lights, 2 brighter, 4 darker). */
const hotspot = async (store, dice, given, net, words) => {
  const r = await run(panel, 'hotspot', store || '-', String(dice), given || '-', String(net), ...words.split(' ')); assert.equal(r.code, 0, r.all);
  const says = [...r.out.matchAll(/^screen (\d) sign (\d) corner (\d) net (\d) allowed (\d) lit (\d+) white (\d+) brightness ([\d.]+) erased (\d) told (\d+) password (\S+) hotspot (.*)$/gm)].map(m => ({ screen: +m[1], sign: +m[2], corner: +m[3], net: +m[4], allowed: +m[5], lit: +m[6], white: +m[7], brightness: +m[8], erased: +m[9], told: +m[10], password: m[11], hotspot: m[12] }));
  return { asked: [...r.out.matchAll(/^asked (\d)$/gm)].map(m => +m[1]), says, last: says.at(-1) };
};
const OWN = /^[ACDEJPTUXY3469]{12}$/;
it('every panel makes a password of its own and keeps it, erasing everything makes another, and one that the build was given wins', { concurrency: true }, async t => {
  if (none) return t.skip('no g++');
  const store = join(dir, 'secret.bin'), first = (await hotspot(store, 1, '', 1, 'run 500 say')).last.password; assert.match(first, OWN);
  assert.equal((await hotspot(store, 2, '', 1, 'run 500 say')).last.password, first, 'kept over a restart, whatever the dice say then'); assert.notEqual((await hotspot('', 2, '', 1, 'run 500 say')).last.password, first, 'another panel has another');
  assert.equal((await hotspot(store, 3, 'GIFT-2026', 1, 'run 500 say')).last.password, 'GIFT-2026', 'the one of the build wins'); assert.equal((await hotspot(store, 3, '', 1, 'run 500 say')).last.password, first);
  const erased = await hotspot(store, 4, '', 1, 'keys 96 run 13000 say'); assert.equal(erased.last.erased, 1); const second = (await hotspot(store, 5, '', 1, 'run 500 say')).last.password;
  assert.match(second, OWN); assert.notEqual(second, first, 'a new one after everything was erased'); assert.equal((await hotspot(store, 6, '', 1, 'run 500 say')).last.password, second);
});
it('the LEDs show the name and the password until the panel is on Wi-Fi, the code after volume down, and a panel that lost its Wi-Fi keeps its pool with a small sign', { concurrency: true }, async t => {
  if (none) return t.skip('no g++');
  const r = await hotspot('', 1, '', 1, 'run 1000 say keys 256 run 300 keys 0 run 300 say keys 128 run 300 keys 0 run 300 say run 121000 say run 600000 say net 3 run 100 say net 2 run 100 say keys 256 run 300 keys 0 run 300 say run 119000 say run 2000 say'), [text, code, again, late, rest, joined, pool, asked, still, gone] = r.says; assert.deepEqual(r.asked, [1, 1, 1]);
  assert.ok(text.screen === 1 && text.lit > 150 && text.lit < 300 && text.white > 90 && text.white < text.lit && text.sign === 0, JSON.stringify(text)); assert.ok(code.screen === 2 && code.lit === code.white + 2 && code.lit > 450 && code.lit < 700, JSON.stringify(code));
  assert.deepEqual([again.screen, again.lit, late.screen, late.lit, late.brightness], [1, text.lit, 1, text.lit, .5], 'it stands still, and stays after two minutes'); assert.deepEqual([rest.screen, rest.lit, rest.brightness], [1, text.lit, .25], 'after ten minutes it is still there, at a quarter');
  assert.deepEqual([joined.screen, joined.sign], [0, 0], 'on Wi-Fi the pool'); assert.deepEqual([pool.screen, pool.sign, pool.corner, pool.lit, pool.allowed], [0, 1, 5, 1024, 1], JSON.stringify(pool)); assert.deepEqual([asked.screen, still.screen, gone.screen, gone.sign], [2, 2, 0, 1], 'a panel that lost its Wi-Fi shows the code for two minutes when a key asks');
  const picture = join(dir, 'glow.ppm'); await hotspot('', 1, '', 1, 'run 1000 ppm ' + picture); const ppm = readFileSync(picture), leds = ppm.subarray(ppm.length - 32 * 32 * 3), led = (x, y) => [...leds.subarray((y * 32 + x) * 3, (y * 32 + x) * 3 + 3)];
  for (const [y, name] of [[29, 'brighter'], [31, 'darker']]) { const [r, g, b] = led(31, y); assert.ok(r > 0 && g > 0 && g < r && b === 0, `an amber LED glows at the right edge beside the key for ${name}: ${[r, g, b]}`); } assert.deepEqual([led(31, 30), led(31, 28), led(0, 31)], [[0, 0, 0], [0, 0, 0], [0, 0, 0]], 'and nowhere else');
  const later = join(dir, 'aside.ppm'); await hotspot('', 1, '', 1, 'run 301000 ppm ' + later); const moved = readFileSync(later), aside = moved.subarray(moved.length - 32 * 32 * 3), column = (of, x) => { let n = 0; for (let y = 0; y < 28; y++) n += of[(y * 32 + x) * 3 + 2] > 0; return n; };
  assert.deepEqual(Array.from({ length: 30 }, (_, x) => column(aside, x + 1)), Array.from({ length: 30 }, (_, x) => column(leds, x)), 'after five minutes the password stands one LED further right'); assert.ok(column(leds, 1) > 0 && column(aside, 1) === 0);
  const said = async net => /^words (.*)$/m.exec((await run(panel, 'hotspot', '-', '1', '-', String(net), 'run', '500', 'words')).out)[1]; assert.equal(await said(2), 'NO WI-FI - VOLUME UP SHOWS THE PASSWORD OF TIDEPOOL', 'what passes over the pool of a panel that lost its Wi-Fi never says the password'); assert.ok(!(await said(2)).includes(text.password.slice(0, 6)));
  const lost = (await hotspot('', 1, '', 2, 'run 1000 say')).last; assert.deepEqual([lost.screen, lost.sign, lost.corner], [0, 1, 5], 'a panel that lost its Wi-Fi keeps its pool');
  const card = (await hotspot('', 1, 'not-for-these-leds', 1, 'run 1000 say keys 256 run 300 keys 0 run 300 say')).says; assert.deepEqual(card.map(s => s.screen), [1, 2]); const long = (await hotspot('', 1, 'a-password-of-thirty-letters-xx', 1, 'run 500 keys 256 run 300 keys 0 run 300 say')).last; assert.equal(long.screen, 1, 'too long for a code of 29 dots: the words');
  const dark = (await hotspot('', 1, '', 1, 'light 0 run 1000 say keys 128 run 300 keys 0 run 300 say')).says; assert.deepEqual([dark[0].lit, dark[1].screen, dark[1].lit, dark[1].brightness], [0, 1, text.lit, .5], 'a dark panel shows it for a key');
  assert.deepEqual([text.brightness, code.brightness], [.5, .5], 'at half, whatever the panel is set to'); const keys = (await hotspot('', 1, '', 1, 'light 1 run 1000 say keys 32 run 100 keys 0 run 100 say keys 64 run 100 keys 0 run 100 keys 64 run 100 keys 0 run 100 say keys 256 run 300 keys 0 run 300 keys 32 run 100 keys 0 run 100 keys 32 run 100 keys 0 run 100 say net 3 run 100 say')).says;
  assert.deepEqual(keys.map(s => [s.screen, s.brightness, s.told]), [[1, .5, 0], [1, .6, 0], [1, .4, 0], [2, .5, 0], [0, 1, 0]], 'the brightness keys change the password and the code and not the pool, and the code is never brighter than half');
});
it('both volume keys held turn the panel\'s own network off, also after a restart, and a volume key turns it on again', { concurrency: true }, async t => {
  if (none) return t.skip('no g++');
  const store = join(dir, 'off.bin'), off = await hotspot(store, 1, '', 1, 'run 500 keys 384 run 1500 say run 1000 say keys 0 run 4000 say'); assert.deepEqual(off.asked, [3]);
  assert.deepEqual(off.says.map(s => [s.screen, s.net, s.allowed, s.corner]), [[1, 1, 1, 0], [3, 0, 0, 0], [0, 0, 0, 0]]); assert.equal(off.last.hotspot, 'off by the keys'); assert.equal(off.last.lit, 1024);
  const later = await hotspot(store, 2, '', 1, 'run 5000 say'); assert.deepEqual([later.asked, later.last.screen, later.last.net, later.last.allowed, later.last.corner], [[], 0, 0, 0, 0], 'after a power cut: a pool and nothing else');
  const on = await hotspot(store, 2, '', 1, 'run 500 keys 256 run 200 keys 0 run 300 say'); assert.deepEqual([on.asked, on.last.screen, on.last.net, on.last.allowed], [[1], 2, 1, 1]); assert.equal(on.last.hotspot, 'open');
  const kept = await hotspot(store, 2, '', 1, 'run 500 say'); assert.deepEqual([kept.last.screen, kept.last.allowed], [1, 1]);
  const wifi = await hotspot('', 1, '', 3, 'run 500 say keys 384 run 2500 say keys 0 run 4000 say keys 128 run 200 keys 0 run 200 say'); assert.deepEqual(wifi.asked, [3, 2]); // on Wi-Fi the connection stays
  assert.deepEqual(wifi.says.map(s => [s.screen, s.net, s.allowed]), [[0, 3, 1], [4, 3, 0], [0, 3, 0], [5, 3, 1]]); assert.equal(wifi.says[0].hotspot, 'opens when Wi-Fi is lost');
});
it('a brush over the volume keys does nothing, and they and the keys that erase everything keep apart', { concurrency: true }, async t => {
  if (none) return t.skip('no g++');
  const brush = await hotspot('', 1, '', 1, 'run 500 keys 384 run 1500 keys 0 run 500 say keys 128 run 200 keys 0 run 200 say net 3 run 100 keys 32 run 100 keys 0 run 100 say'); assert.deepEqual([brush.asked, brush.says[0].screen, brush.says[0].allowed], [[1], 1, 1]);
  assert.deepEqual(brush.says.map(s => s.told), [0, 0, 2], 'the volume keys change no brightness');
  const dim = await hotspot('', 1, '', 0, 'run 500 keys 96 run 3000 say keys 0 run 500 say'); assert.deepEqual([dim.asked, dim.last.erased, dim.last.allowed, dim.last.screen], [[], 0, 1, 0], 'the brightness keys do nothing to the network');
  const four = await hotspot('', 1, '', 1, 'run 500 keys 480 run 5000 keys 0 run 500 say'); assert.deepEqual([four.asked, four.last.erased, four.last.allowed], [[], 0, 1], 'all four: the countdown, and the network stays');
  const long = await hotspot('', 1, '', 1, 'run 500 keys 384 run 14000 say'); assert.deepEqual([long.asked, long.last.erased], [[3], 0], 'the volume keys erase nothing, however long'); const end = await hotspot('', 1, '', 1, 'run 500 keys 480 run 13000 say'); assert.deepEqual([end.asked, end.last.erased], [[], 1]);
});
it('a board with too little memory for its LEDs starts without a pool and says why', { concurrency: true }, async t => {
  if (none) return t.skip('no g++');
  const r = await run(panel, '64x64', '5', String(BUDGET.panel)); assert.equal(r.code, 0, r.all); assert.match(r.out, /^no pool: No pool: 64x64 LEDs of [\d.]+ units need \d+ KB, and the pool may take 96 KB/);
});

const bare = f => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
it('nothing outside the engine reaches for its globals: size, settings, readings and the picture go through Pool', () => {
  const GLOBALS = /\b(COLS|ROWS|UNIT|WIDE|HIGH|SIDE|SCALE|ROAM|WRAP|CROWD|LIFE_SCALE|FOOD|BREED|FLOOR_LIGHT|GUESTS|NAMES|NAME_FOR|PACE|NIGHT|YEAR|AGE|GROWTH|AIRQ|WARMTH|DUST|VIVID|EXACT|AHEAD|COMFORT|AIR_GOOD|AIR_BAD|MARGIN|setAir|airSettle|seedRandom|loopNow|floorStale|sized|render)\b/g, TABLES = /\b(AREAS|SPECIES|N_AREAS|N_SPECIES|FONT)\b/g;
  const outside = [...readdirSync(part).filter(f => /\.(h|cpp)$/.test(f)).map(f => join(part, f)), ...readdirSync(boards, { recursive: true }).filter(f => /\.(h|hpp|cpp)$/.test(f) && !/\.pio\.h$/.test(f)).map(f => join(boards, f)), join(root, 'native/src/host.cpp'), join(root, 'native/src/web.cpp')];
  assert.ok(outside.length >= 12, 'found the files');
  for (const f of outside) {
    const text = bare(f).replace(/\bpool\.airSettle\b/g, ''), page = f.endsWith('web.cpp'); // the page holds the tables itself: they are its own
    assert.deepEqual([...new Set(text.match(GLOBALS) ?? [])], [], f); if (!page) assert.deepEqual([...new Set(text.match(TABLES) ?? [])], [], f);
  }
});
it('the pool\'s side of the firmware includes no header of a board or of ESPHome, and a board none of the pool', () => {
  const includes = f => [...bare(f).matchAll(/#include\s+[<"]([^>"]+)[>"]/g)].map(m => m[1]);
  const POOL = ['pool_snapshot.h', 'pool_panel.h', 'pool_panel.cpp', 'store.cpp', 'panel.h', 'hotspot.h', 'board.h'], allowed = /^(c[a-z]+|string|atomic|initializer_list|pool_snapshot\.h|pool_panel\.h|panel\.h|hotspot\.h|board\.h|pool_api\.h|choices\.h|types\.h)$/;
  for (const f of POOL) for (const i of includes(join(part, f))) assert.match(i, allowed, `${f} includes ${i}`);
  for (const b of readdirSync(boards, { withFileTypes: true }).filter(e => e.isDirectory())) for (const f of readdirSync(join(boards, b.name)).filter(f => /\.(cpp|h)$/.test(f) && !/\.pio\.h$/.test(f) && f !== 'main.cpp'))
    for (const i of includes(join(boards, b.name, f))) assert.doesNotMatch(i, /^(pool|pool_api|pool_panel|panel|canvas|types|kit|esphome\/.*)\.?h?$/, `${b.name}/${f} includes ${i}`);
  assert.deepEqual(includes(join(part, 'tidepool.cpp')).filter(i => /cosmic|pimoroni|pico\//.test(i)), [], 'the part of ESPHome knows no board');
});

it('tap feeding targets the requested cell and ignores malformed positions', async t => {
  if (none) return t.skip('no g++');
  const picture = async point => {
    const r = await run(panel, 'hotspot', '-', '42', '-', '3', 'run', '600', ...(point ? ['tap', point] : []), 'run', '180', 'checksum');
    assert.equal(r.code, 0, r.all);
    assert.match(r.out, /frame [0-9]+/);
    return r.out.match(/frame [0-9]+/)[0];
  };
  const before = await picture();
  for (const bad of ['32,0', '1,32', '-1,3', '2,', '5,6,7']) assert.equal(await picture(bad), before);
  const a = await picture('0,0'), b = await picture('31,31');
  assert.notEqual(a, before);
  assert.notEqual(b, before);
  assert.notEqual(a,b);
});

it('Studio counts, visitors, rotation order and optional habitat fade', async t=>{
  if(none)return t.skip('no C++ compiler');
  const simulate=async fade=>{
    const result=await run(panel,'hotspot','-','9','-','3','run','1000','census',
      'rotation','reef,unknown,pond','fade',fade,'advance','run','150','census',
      'run','1100','guest','run','600','census','advance','run','1000','census',
      'advance','run','1000','census');
    assert.equal(result.code,0,result.all);
    return [...result.out.matchAll(/^census (\w+) (\d+) ([\d,]+) ([\w,]+) (\d+)/gm)]
      .map(([,area,total,counts,visits,light])=>({area,total:+total,counts:counts.split(',').map(Number),visits,light:+light}));
  };
  const normal=await simulate('off'),fade=await simulate('on');
  assert.deepEqual(normal.map(row=>row.area),['neon','reef','reef','pond','reef']);
  assert.ok(normal[0].total>0);
  assert.equal(normal[0].counts.reduce((a,b)=>a+b,0),normal[0].total);
  assert.notEqual(normal[2].visits,'none');
  assert.ok(normal[3].visits.includes(normal[2].visits));
  assert.ok(fade[1].light<normal[1].light/2);
  // The host advances its clock for each millis() read, including fade
  // checks. Fractional poses can differ by a few LED levels after the fade.
  assert.ok(Math.abs(fade[2].light-normal[2].light) < normal[2].light * .001);
});

it('resizes every habitat within each panel budget and restores saves across zoom levels', t => {
  if (none) return t.skip('no g++');
  for (const side of ['32', '64']) execFileSync(join(dir, 'zoom'), [side]);
});
