// The Wi-Fi widget of the install page talks Improv over serial with the official SDK (@improv-wifi/serial-sdk). Without a panel, this
// drives the SDK's ImprovSerial against a simulated panel that answers as ESPHome's improv_serial does (the bytes as in the Python tool
// that set up the real panel): state, device info, scan, joining a network, and a wrong password. Run: node --test site/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
// the SDK ships ES modules without saying so: bundle it as the page does
const entry = createRequire(import.meta.url).resolve('@improv-wifi/serial-sdk/dist/serial.js');
const { outputFiles: [js] } = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
const { ImprovSerial } = await import('data:text/javascript;base64,' + Buffer.from(js.text).toString('base64'));

const HEAD = [...'IMPROV'].map(c => c.charCodeAt(0));
/** A packet as the panel sends it: header, version 1, type, length, data, checksum (sum of all bytes mod 256), newline. */
const packet = (type, data) => { const p = [...HEAD, 1, type, data.length, ...data]; return [...p, p.reduce((a, b) => a + b, 0) & 255, 10]; };
const strings = list => list.flatMap(s => { const b = [...new TextEncoder().encode(s)]; return [b.length, ...b]; });
const result = (cmd, list) => { const d = strings(list); return packet(4, [cmd, d.length, ...d]); };

/** A simulated panel on a serial port: it parses what the page writes and answers. password: the one that joins. */
function panel({ networks = [['Home', '-52', 'YES'], ['Cafe', '-80', 'NO']], password = 'right one', boot = 0 } = {}) {
  let state = 2, out, buffer = []; const seen = [], sent = [];
  const send = bytes => out.enqueue(Uint8Array.from(bytes));
  const readable = new ReadableStream({ start(c) { out = c; } });
  const writable = new WritableStream({ write(chunk) {
    buffer.push(...chunk);
    for (;;) {
      const i = buffer.findIndex((_, k) => HEAD.every((h, n) => buffer[k + n] === h)); if (i < 0 || buffer.length < i + 10) return;
      const n = buffer[i + 8]; if (buffer.length < i + 10 + n) return;
      const p = buffer.slice(i, i + 10 + n), sum = p.slice(0, -1).reduce((a, b) => a + b, 0) & 255; buffer = buffer.slice(i + 10 + n);
      assert.equal(p[6], 1, 'version 1'); assert.equal(p.at(-1), sum, 'the checksum the panel checks');
      const type = p[7], data = p.slice(9, 9 + n); assert.equal(type, 3, 'the page only sends RPC commands'); const [cmd, len] = data, args = data.slice(2, 2 + len); seen.push(cmd);
      if (boot > 0) { boot--; continue; } // still starting: misses a request
      setTimeout(() => {
        if (cmd === 2) send(packet(1, [state]));
        else if (cmd === 3) send(result(3, ['Tidepool', '0.9.0', 'RP2040', 'Tidepool']));
        else if (cmd === 4) { for (const w of networks) send(result(4, w)); send(result(4, [])); }
        else if (cmd === 1) {
          const ssid = new TextDecoder().decode(Uint8Array.from(args.slice(1, 1 + args[0]))), pw = new TextDecoder().decode(Uint8Array.from(args.slice(2 + args[0], 2 + args[0] + args[1 + args[0]]))); sent.push(ssid);
          state = 3; send(packet(1, [3]));
          setTimeout(() => { if (pw === password) { state = 4; send(packet(1, [4])); send(result(1, ['http://tidepool.local'])); } else { state = 2; send(packet(1, [2])); send(packet(2, [3])); } }, 20);
        } else send(packet(2, [2])); // a command it does not know
      }, 5);
    }
  } });
  return { port: { readable, writable }, seen, sent };
}
const quiet = { log() {}, debug() {}, error() {}, warn() {} };

test('finds the panel, reads its name and version', async () => {
  const p = panel(), improv = new ImprovSerial(p.port, quiet), info = await improv.initialize(3000);
  assert.equal(improv.state, 2); assert.deepEqual({ ...info, osName: undefined, osVersion: undefined }, { name: 'Tidepool', firmware: 'Tidepool', version: '0.9.0', chipFamily: 'RP2040', osName: undefined, osVersion: undefined });
});
test('asks again while the panel is still starting', async () => {
  const p = panel({ boot: 1 }), improv = new ImprovSerial(p.port, quiet); await improv.initialize(4000); assert.equal(improv.state, 2); assert.ok(p.seen.filter(c => c === 2).length >= 2);
});
test('lists the networks in range', async () => {
  const p = panel(), improv = new ImprovSerial(p.port, quiet); await improv.initialize(3000);
  const list = await improv.scan(); assert.deepEqual(list.map(n => [n.name, n.secured]).sort(), [['Cafe', false], ['Home', true]]);
});
test('joins with the right password', async () => {
  const p = panel(), improv = new ImprovSerial(p.port, quiet); await improv.initialize(3000);
  await improv.provision('Home', 'right one', 5000); assert.equal(improv.state, 4); assert.equal(improv.nextUrl, 'http://tidepool.local'); assert.deepEqual(p.sent, ['Home']);
});
test('says so when the password is wrong', async () => {
  const p = panel(), improv = new ImprovSerial(p.port, quiet); await improv.initialize(3000);
  await assert.rejects(improv.provision('Home', 'wrong', 5000)); assert.equal(improv.error, 3); assert.equal(improv.state, 2);
});
test('names and passwords that are not plain ASCII arrive as UTF-8', async () => {
  const p = panel({ password: 'pässwört ü' }), improv = new ImprovSerial(p.port, quiet); await improv.initialize(3000);
  await improv.provision('Café Wi-Fi', 'pässwört ü', 5000); assert.equal(improv.state, 4); assert.deepEqual(p.sent, ['Café Wi-Fi']);
});
