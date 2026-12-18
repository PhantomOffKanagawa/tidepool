// Settings over the cable (native/USB.md): the lines of the protocol on a computer (usb.h with made-up things, test/usb-host.cpp), the tool
// (scripts/native/usb.py), and that every kind of entity in tidepool.yaml has its counterpart in usb_port.cpp.
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';

const part = join(root, 'native/esphome/components/tidepool');
let dir, program, none = false;
before(() => {
  try { execFileSync('g++', ['--version'], { stdio: 'pipe' }); } catch { none = true; return; }
  dir = mkdtempSync(join(tmpdir(), 'tidepool-usb-')); program = join(dir, 'usb-host'); execFileSync('g++', ['-O1', '-std=c++17', '-Wall', '-Werror', '-I' + part, '-o', program, join(root, 'test/usb-host.cpp')], { stdio: 'pipe' });
});
after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

/** What the panel answers to these bytes, as objects, and what it handed on to Improv. room: a reader that takes so many bytes between two that arrive. */
const talk = (bytes, room) => {
  const on = join(dir, 'on.bin'), r = spawnSync(program, [on, ...(room ? [String(room)] : [])], { input: Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes, 'utf8') }); assert.equal(r.status, 0, String(r.stderr));
  const lines = r.stdout.toString('utf8').split('\r\n').filter(Boolean); for (const l of lines) { assert.ok(l.startsWith('TP1 {'), l); assert.ok(Buffer.byteLength(l) + 2 <= 400, `a line of ${Buffer.byteLength(l)} bytes`); }
  return { says: lines.map(l => JSON.parse(l.slice(4))), on: readFileSync(on), pressed: String(r.stderr) };
};

it('hello, get, set and press answer with the number of the line, and a setting takes only what it may be', t => {
  if (none) return t.skip('no g++');
  const { says, pressed } = talk('TP1 1 hello\nTP1 2 set speed 150\nTP1 3 get speed\nTP1 4 set area Deep sea\nTP1 5 set day_and_night off\nTP1 6 set update_address \nTP1 7 set panel 80\nTP1 8 set panel off\nTP1 9 press feed\nTP1 10 set temperature -3.5\r\nTP1 65535 get temperature\n');
  assert.deepEqual(says[0], { seq: 1, ok: true, tp: 1, name: 'tidepool', version: '2.0.0', board: 'host', count: 12 }); assert.deepEqual(says[1], { seq: 2, ok: true, id: 'speed', value: 150 });
  assert.deepEqual(says[2], { seq: 3, i: 2, of: 12, id: 'speed', kind: 'number', name: 'Speed', value: 150, min: 10, max: 200, step: 10, unit: '%', group: '' }); assert.deepEqual(says[3], { seq: 3, ok: true, count: 1 });
  assert.deepEqual(says.slice(4, 10), [{ seq: 4, ok: true, id: 'area', value: 'Deep sea' }, { seq: 5, ok: true, id: 'day_and_night', value: false }, { seq: 6, ok: true, id: 'update_address', value: '' }, { seq: 7, ok: true, id: 'panel', value: true }, { seq: 8, ok: true, id: 'panel', value: false }, { seq: 9, ok: true, id: 'feed' }]);
  assert.equal(pressed, 'pressed feed 1\n'); assert.deepEqual(says[10], { seq: 10, ok: true, id: 'temperature', value: -3.5 }); assert.equal(says[11].value, -3.5); assert.equal(says[11].unit, '°C'); assert.equal(says[11].step, 0.1); assert.equal(says[11].seq, 65535);
});

it('what is wrong gets an error that says what, and changes nothing', t => {
  if (none) return t.skip('no g++');
  const bad = ['set speed 15x', 'set speed 5', 'set speed 210', 'set speed', 'set speed 1e2', 'set area Mars', 'set area reef', 'set day_and_night yes', 'set update_address ' + 'a'.repeat(121), 'set panel 0', 'set panel 101'];
  const { says } = talk(bad.map((b, i) => `TP1 ${i} ${b}\n`).join('') + 'TP1 20 set animals 3\nTP1 21 set feed 1\nTP1 22 press speed\nTP1 23 get nothing\nTP1 24 fly\nTP1 25\nTP1 x hello\nTP1 -1 hello\nTP1 70000 hello\nTP1 26 set update_address ' + 'b'.repeat(300) + '\nTP1 27 get speed\nTP1 28 get area\n');
  assert.deepEqual(says.slice(0, bad.length), bad.map((_, i) => ({ seq: i, ok: false, error: 'bad value' })));
  assert.deepEqual(says.slice(bad.length, bad.length + 10), [{ seq: 20, ok: false, error: 'read only' }, { seq: 21, ok: false, error: 'read only' }, { seq: 22, ok: false, error: 'read only' }, { seq: 23, ok: false, error: 'unknown id' }, { seq: 24, ok: false, error: 'unknown command' },
    { seq: 25, ok: false, error: 'bad line' }, { seq: null, ok: false, error: 'bad line' }, { seq: null, ok: false, error: 'bad line' }, { seq: null, ok: false, error: 'bad line' }, { seq: 26, ok: false, error: 'too long' }]);
  const rest = says.slice(bad.length + 10); assert.equal(rest[0].value, 100, 'the speed is what it was'); assert.equal(rest[2].value, 'Reef');
});

it('a list names every thing once, in order, with the options of a select in lines that fit, also for a reader that is slow', t => {
  if (none) return t.skip('no g++');
  for (const room of [0, 200, 450]) {
    const { says } = talk('TP1 7 list\n', room), things = says.filter(s => 'kind' in s), last = says.at(-1); assert.deepEqual(last, { seq: 7, ok: true, count: 12 }); assert.ok(says.every(s => s.seq === 7));
    assert.deepEqual(things.map(s => s.i), [...Array(12).keys()]); assert.ok(things.every(s => s.of === 12)); assert.deepEqual(things.map(s => s.kind), ['select', 'select', 'number', 'number', 'switch', 'text', 'light', 'button', 'button', 'sensor', 'sensor', 'text_sensor']);
    assert.equal(things[5].group, 'config'); assert.equal(things[5].max, 120); assert.equal(things[6].brightness, 50); assert.ok(!('value' in things[7])); assert.equal(things[9].value, 17); assert.equal(things[10].value, null, 'a sensor without a reading'); assert.equal(things[11].value, 'winter');
    const options = id => says.filter(s => s.id === id && 'from' in s); assert.deepEqual(options('area').flatMap(s => s.options), ['Pond', 'Reef', 'Deep sea', 'Say "neon"']);
    const many = options('call_an_animal'); assert.ok(many.length > 3, 'forty long options do not fit in one line'); assert.deepEqual(many.flatMap(s => s.options), Array.from({ length: 40 }, (_, i) => `animal number ${i} with a long name`)); let from = 0; for (const m of many) { assert.equal(m.from, from); from += m.options.length; }
    assert.equal(says.indexOf(many[0]), says.indexOf(things[1]) + 1, 'the options follow their select');
  }
});

it('a line that arrives while a list goes out is told that the panel is busy, and the list is whole', t => {
  if (none) return t.skip('no g++');
  const { says } = talk('TP1 1 list\nTP1 2 hello\n\x1e\x1e\x1e', 200), mine = says.filter(s => s.seq === 1); assert.deepEqual(says.filter(s => s.seq === 2), [{ seq: 2, ok: false, error: 'busy' }]); assert.deepEqual(mine.at(-1), { seq: 1, ok: true, count: 12 }); assert.equal(mine.filter(s => 'kind' in s).length, 12);
});

it('the log and Improv go on untouched: only lines that begin with TP1 are taken out of what arrives', t => {
  if (none) return t.skip('no g++');
  const improv = Buffer.concat([Buffer.from('IMPROV'), Buffer.from([1, 3, 12, 1, 10, 4]), Buffer.from('home'), Buffer.from([4]), Buffer.from('TP1 '), Buffer.from([0x99, 0x0a])]); // a packet whose password is "TP1 ", with a line feed at its end
  const pieces = [Buffer.from('some words\n'), Buffer.from('TP1 1 hello\n'), improv, Buffer.from('TP1 2 get speed\r\n'), Buffer.from('xTP1 3 hello\n'), Buffer.from('TP'), Buffer.from('\nTP2 4 hello\nT\nTP1 5 hello\n'), Buffer.from([0, 255, 10]), Buffer.from('half a line TP1 6 hello\n')];
  const { says, on } = talk(Buffer.concat(pieces)); assert.deepEqual(says.filter(s => 'ok' in s).map(s => s.seq), [1, 2, 5]);
  assert.deepEqual(on, Buffer.concat([pieces[0], improv, pieces[4], pieces[5], Buffer.from('\nTP2 4 hello\nT\n'), pieces[7], pieces[8]]), 'every other byte, in order');
  const pause = talk(Buffer.concat([Buffer.from('no line feed'), Buffer.from([0x1e]), Buffer.from('TP1 9 hello\n'), Buffer.from('no line feed TP1 10 hello\n')])); assert.deepEqual(pause.says.map(s => s.seq), [9], 'after a silence a line begins'); assert.equal(String(pause.on), 'no line feedno line feed TP1 10 hello\n');
});

it('portal gives what the panel wrote down about its own network, a note a line, also to a slow reader, and usb.py shows it', t => {
  if (none) return t.skip('no g++');
  for (const room of [0, 260]) {
    const { says } = talk('TP1 7 portal\nTP1 8 hello\n', room); assert.deepEqual(says.slice(0, 4), [{ seq: 7, i: 0, of: 3, at: 10, times: 1, note: 'joined: 1' }, { seq: 7, i: 1, of: 3, at: 11, times: 2, note: 'name A+ connectivitycheck.gstatic.com =here' }, { seq: 7, i: 2, of: 3, at: 12, times: 3, note: 'agent "quoted" \\ Dalvik/2.1.0' }, { seq: 7, ok: true, count: 3 }]);
  }
  if (spawnSync('python3', ['--version']).status !== 0) return; const r = spawnSync('python3', [join(root, 'scripts/native/usb.py'), '--program', `${program} -`, 'portal'], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, '    10 s  joined: 1\n    11 s  name A+ connectivitycheck.gstatic.com =here  (2 times)\n    12 s  agent "quoted" \\ Dalvik/2.1.0  (3 times)\n');
});

it('usb.py lists, reads, sets and presses, and says what the panel refused', t => {
  if (none) return t.skip('no g++'); if (spawnSync('python3', ['--version']).status !== 0) return t.skip('no python3');
  const usb = (...words) => spawnSync('python3', [join(root, 'scripts/native/usb.py'), '--program', `${program} -`, ...words], { encoding: 'utf8' });
  const list = usb('list'); assert.equal(list.status, 0, list.stderr); const rows = list.stdout.trim().split('\n'); assert.equal(rows.length, 12); assert.match(rows[0], /^area +select +Reef +Pond \| Reef \| Deep sea \| Say "neon"$/); assert.match(rows[2], /^speed +number +100 +10 to 200 by 10 %$/); assert.match(rows[5], /^update_address +text +config +https:\/\/example.org\/a.json +up to 120 bytes$/);
  assert.equal(usb('hello').stdout, 'tidepool 2.0.0 on host, 12 things\n'); assert.equal(usb('set', 'speed', '150').stdout, 'speed is now 150\n'); assert.equal(usb('set', 'area', 'Deep', 'sea').stdout, 'area is now Deep sea\n'); assert.equal(usb('press', 'feed').stdout, 'pressed feed\n');
  const no = usb('set', 'speed', '5'); assert.equal(no.status, 1); assert.equal(no.stdout, 'The panel says: bad value\n'); assert.deepEqual(JSON.parse(usb('--json', 'get', 'animals').stdout.split('\n')[0]).value, 17);
});

it('every kind of entity in the yaml is a thing over the cable, and the note says which are not', () => {
  const yaml = readFileSync(join(root, 'native/esphome/tidepool.yaml'), 'utf8'), code = readFileSync(join(part, 'usb_port.cpp'), 'utf8'), note = readFileSync(join(root, 'native/USB.md'), 'utf8');
  const kinds = [...yaml.matchAll(/^(\w+):[^\n]*\n(?:  #[^\n]*\n)*  - (?:\{ )?platform: /gm)].map(m => m[1]).filter(k => !['ota', 'time', 'output'].includes(k)); assert.ok(kinds.length >= 9, kinds.join(' '));
  const plural = { select: 'selects', number: 'numbers', switch: 'switches', text: 'texts', light: 'lights', button: 'buttons', sensor: 'sensors', text_sensor: 'text_sensors' }, left = { update: 'the entity **Update**', event: 'the event **Hatched**' };
  for (const kind of kinds) {
    if (left[kind]) { assert.ok(note.includes(left[kind]), `USB.md does not say that ${kind} is not there`); continue; }
    assert.ok(plural[kind], `tidepool.yaml has entities of the kind ${kind}, which usb_port.cpp does not know: add it there and to native/USB.md`); assert.ok(code.includes(`App.get_${plural[kind]}()`), kind); assert.match(note, new RegExp('^\\| `' + kind + '` \\|', 'm'), `USB.md has no row for ${kind}`);
  }
  assert.doesNotMatch(code, /hotspot_password|pass_|psk|get_password/, 'no password leaves through the cable'); assert.doesNotMatch(yaml, /internal: false/);
});
