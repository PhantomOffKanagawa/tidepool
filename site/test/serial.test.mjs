// The log and the settings over USB (src/install/serial.js, settings.js) against a simulated panel on a fake Web Serial port: the panel
// speaks the protocol of native/USB.md, writes log lines with color codes between the lines of its replies, and sends Improv packets.
// The fake port refuses what a real one refuses (opening twice, closing while a stream is locked), so a wrong hand-over shows here.
// Proven only against this simulation: nothing here talked to a real panel. Run: node --test site/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const load = async f => { const { outputFiles: [js] } = await build({ entryPoints: [fileURLToPath(new URL(f, import.meta.url))], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' }); return import('data:text/javascript;base64,' + Buffer.from(js.text).toString('base64')); };
const { Link, colors } = await load('../src/install/serial.js');
const { Panel } = await load('../src/install/settings.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const enc = new TextEncoder();

const THINGS = [
  { id: 'area', kind: 'select', name: 'Area', value: 'Pond', options: ['Pond', 'Reef', 'Deep sea', 'Kelp forest', 'Neon'], group: '' },
  { id: 'speed', kind: 'number', name: 'Speed', value: 100, min: 10, max: 200, step: 10, unit: '%', group: '' },
  { id: 'names', kind: 'switch', name: 'Names', value: true, group: 'config' },
  { id: 'feed', kind: 'button', name: 'Feed', group: '' },
  { id: 'wi-fi_signal', kind: 'sensor', name: 'Wi-Fi signal', value: null, unit: 'dBm', group: 'diagnostic' },
];

/** A fake port with a simulated panel behind it. drop: how many requests it ignores first. */
function fakePort({ drop = 0 } = {}) {
  let out = null, isOpen = false, buffer = '', things = structuredClone(THINGS); const got = [];
  const say = s => { if (!isOpen) return; try { out?.enqueue(enc.encode(s)); } catch {} };
  const log = s => say(`\x1b[0;32m[I][tidepool:042]: ${s}\x1b[0m\r\n`);
  const reply = (seq, o) => say(`TP1 ${JSON.stringify({ seq, ...o })}\r\n`);
  const thing = (seq, t, i) => { const { options, ...rest } = t; reply(seq, { i, of: things.length, ...rest, ...(options ? { options: options.length } : {}) }); if (options) { reply(seq, { id: t.id, from: 0, options: options.slice(0, 3) }); log('between the parts of a reply'); reply(seq, { id: t.id, from: 3, options: options.slice(3) }); } };
  function line(l) {
    got.push(l); if (!l.startsWith('TP1 ')) return;
    if (drop > 0) { drop--; return; }
    const m = /^TP1 (\d+) (\S+)(?: (.*))?$/.exec(l); if (!m) return reply(null, { ok: false, error: 'bad line' });
    const seq = +m[1], [cmd, arg = ''] = [m[2], m[3]], [id, ...rest] = arg.split(' '), value = rest.join(' '), t = things.find(x => x.id === id);
    if (cmd === 'hello') return reply(seq, { ok: true, tp: 1, name: 'tidepool', version: '2.0.0', board: 'cosmic_unicorn', count: things.length });
    if (cmd === 'list') { things.forEach((x, i) => { thing(seq, x, i); if (i === 1) say([...'IMPROV'].map(c => c.charCodeAt(0)).concat([1, 1, 1, 2, 0, 10]).map(c => String.fromCharCode(c)).join('')); }); return reply(seq, { ok: true, count: things.length }); }
    if (!t) return reply(seq, { ok: false, error: cmd === 'get' || cmd === 'set' || cmd === 'press' ? 'unknown id' : 'unknown command' });
    if (cmd === 'get') { thing(seq, t, things.indexOf(t)); return reply(seq, { ok: true, count: 1 }); }
    if (cmd === 'press') return t.kind === 'button' ? reply(seq, { ok: true, id }) : reply(seq, { ok: false, error: 'read only' });
    if (cmd === 'set') {
      if (t.kind === 'number') { const v = Number(value); if (!(v >= t.min && v <= t.max)) return reply(seq, { ok: false, error: 'bad value' }); t.value = v; }
      else if (t.kind === 'select') { if (!t.options.includes(value)) return reply(seq, { ok: false, error: 'bad value' }); t.value = value; }
      else if (t.kind === 'switch') { if (value !== 'on' && value !== 'off') return reply(seq, { ok: false, error: 'bad value' }); t.value = value === 'on'; }
      else return reply(seq, { ok: false, error: 'read only' });
      return reply(seq, { ok: true, id, value: t.value });
    }
    reply(seq, { ok: false, error: 'unknown command' });
  }
  const port = {
    opened: 0, readable: null, writable: null, got, log, things: () => things,
    async open() { if (isOpen) throw Object.assign(new Error('The port is already open.'), { name: 'InvalidStateError' }); isOpen = true; port.opened++;
      port.readable = new ReadableStream({ start(c) { out = c; } });
      port.writable = new WritableStream({ write(chunk) { buffer += new TextDecoder().decode(chunk); const parts = buffer.split('\n'); buffer = parts.pop(); for (const p of parts) line(p.replace(/\r$/, '')); } });
      setTimeout(() => log('the pool, as it runs'), 5); },
    async close() { if (!isOpen) throw Object.assign(new Error('The port is already closed.'), { name: 'InvalidStateError' }); if (port.readable?.locked || port.writable?.locked) throw Object.assign(new Error('A stream is locked.'), { name: 'InvalidStateError' }); isOpen = false; try { out.close(); } catch {} port.readable = port.writable = null; },
    get isOpen() { return isOpen; },
    pull() { out.error(new Error('The device has been lost.')); },
  };
  return port;
}
const serialWith = port => ({ requestPort: async () => port });

test('lines: color codes kept for the log, Improv packets and binary left out', async () => {
  const port = fakePort(), link = new Link(serialWith(port)), seen = [];
  link.onLine(l => seen.push(l)); await link.connect(); await sleep(30);
  port.log('hello'); await sleep(10);
  assert.ok(seen.some(l => l.includes('hello')), 'a log line');
  assert.deepEqual(colors(seen.find(l => l.includes('hello'))).map(p => p.cls), ['green']);
  link.take('IMPROV\x01\x01\x01\x02\x00\x0a'); link.take('half a li'); link.take('ne\r\n');
  assert.ok(!seen.some(l => l.includes('IMPROV')), 'no Improv'); assert.ok(seen.includes('half a line'), 'a line in two pieces');
  await link.disconnect(); assert.equal(port.isOpen, false);
});

test('settings: hello, list with options in parts and log lines between, set, a refused value, press, read only', async () => {
  const port = fakePort(), link = new Link(serialWith(port)), panel = new Panel(link, { wait: 300 });
  await link.connect();
  assert.equal((await panel.hello()).name, 'tidepool');
  const things = await panel.list();
  assert.deepEqual(things.map(t => t.id), THINGS.map(t => t.id));
  assert.deepEqual(things[0].choices, THINGS[0].options, 'the options, from two parts');
  assert.equal((await panel.set('speed', 150)).value, 150);
  await assert.rejects(panel.set('speed', 900), /bad value/); assert.equal(port.things()[1].value, 150, 'nothing changed');
  assert.equal((await panel.set('area', 'Deep sea')).value, 'Deep sea');
  assert.equal((await panel.set('names', 'off')).value, false);
  assert.equal((await panel.get('area')).choices.length, 5);
  assert.equal((await panel.press('feed')).id, 'feed');
  await assert.rejects(panel.press('speed'), /read only/);
  await assert.rejects(panel.set('nothing', 1), /unknown id/);
  assert.ok(port.got.every(l => l === '' || /^TP1 \d+ /.test(l)), 'every line it sent is a protocol line or a newline');
  await link.disconnect();
});

test('settings: a request that gets no answer is sent again, a press is not', async () => {
  const port = fakePort({ drop: 1 }), link = new Link(serialWith(port)), panel = new Panel(link, { wait: 80 });
  await link.connect();
  assert.equal((await panel.hello()).tp, 1);
  const p2 = fakePort({ drop: 1 }), l2 = new Link(serialWith(p2)), pan2 = new Panel(l2, { wait: 80 }); await l2.connect();
  await assert.rejects(pan2.press('feed'), /no answer/);
  await link.disconnect(); await l2.disconnect();
});

test('the port is handed over cleanly in every order', async () => {
  const port = fakePort(), link = new Link(serialWith(port));
  await link.use('log'); await link.use('settings'); await link.use('log');
  assert.equal(port.opened, 1, 'opened once for both');
  await link.leave('log'); assert.equal(port.isOpen, true, 'still open for the settings');
  await link.leave('settings'); assert.equal(port.isOpen, false, 'closed after the last');
  // the Wi-Fi widget: the link lets go, the widget opens and closes the port itself, the link takes it again
  await link.use('settings'); await link.release(); assert.equal(port.isOpen, false);
  await port.open({ baudRate: 115200 }); await port.close();
  await link.resume(); assert.equal(port.isOpen, true, 'back');
  await link.release(); await link.release(); await link.resume(); assert.equal(port.isOpen, false, 'a second release forgets it was open');
  // closed while nothing used it: the widget opens straight away
  await port.open({}); await port.close();
  await link.use('log'); await link.leave('log'); await link.leave('log'); await link.disconnect();
  assert.equal(port.isOpen, false);
});

test('a cable pulled out: the link says lost and forgets its users', async () => {
  const port = fakePort(), link = new Link(serialWith(port)), states = [];
  link.onState(s => states.push(s)); await link.use('log'); await sleep(10); port.pull(); await sleep(20);
  assert.deepEqual(states, ['open', 'lost']); assert.equal(link.users.size, 0); assert.equal(port.isOpen, false);
  await link.use('log'); assert.equal(port.isOpen, true, 'opens again'); await link.disconnect();
});
