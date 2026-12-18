// Bodies as data for the LED panel: the files, the checks on them, and the bytes the device reads.
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';
import { DRIVERS, LIMITS, PARTS, check, cpp, encode, halfWidth } from '../src/native/parts.js';
import { R } from './helpers/content.mjs';
import { write } from '../scripts/native/bodies.mjs';
// A body is the file <id>.body.json beside its species; `files` and load() name it <id>.json.
const dir = join(root, 'src/content/species'), load = f => JSON.parse(readFileSync(join(dir, f.replace(/\.json$/, '.body.json')), 'utf8')), files = readdirSync(dir).filter(f => f.endsWith('.body.json')).map(f => f.replace('.body.json', '.json'));

it('every body file is complete and is named after its id, the id of its animal', () => { for (const f of files) { const b = check(load(f)); assert.equal(b.id + '.json', f); assert.ok(R.species.has(b.id), f); assert.deepEqual(check(b), b, 'checking twice changes nothing'); } });
it('the bytes have the sizes that parts.h expects', () => {
  for (const f of files) { const b = load(f), d = encode(b), n = Object.keys(b.drivers).length; assert.equal(d.length, 62 + n * 16 + b.parts.length * 64); assert.deepEqual([d[0], d[2], d[3]], [0x50, n, b.parts.length]); assert.ok(b.parts[d[4]].main); }
  for (const [k, p] of Object.entries(PARTS)) assert.ok(p.fields.length + (p.points ? LIMITS.points * 2 : 0) <= 26, k); for (const [k, d] of Object.entries(DRIVERS)) assert.ok(d.fields.length <= 7, k);
  assert.match(cpp(), /struct V_legs \{ int16_t hipFront, hipBack/);
});
it('joints and steps are handed out without overlap', () => {
  const b = load('crab.json'), d = encode(b), at = 62 + 4 * 16, part = i => [...d.subarray(at + i * 64, at + i * 64 + 12)];
  assert.deepEqual(part(0).slice(3, 7), [4, 0, 0, 0]); assert.deepEqual(part(1).slice(3, 7), [2, 4, 8, 8]); assert.deepEqual(part(3).slice(7), [2, 0, 1, 2, 3]); assert.ok(Math.abs(halfWidth(b) - .54) < 1e-9);
});
it('bad bodies are refused with a reason', () => {
  const bad = (fn, why) => { const b = load('crab.json'); fn(b); assert.throws(() => encode(b), why); };
  bad(b => { b.id = '../x'; }, /needs an id/); bad(b => { b.parts[0].length = 9; }, /length must be/); bad(b => { b.parts[0].length = 'x'; }, /length must be/); bad(b => { b.parts[0].kind = 'constructor'; }, /unknown kind/); bad(b => { b.drivers.idle.kind = 'toString'; }, /unknown kind/);
  bad(b => { b.parts[3].drive = ['nobody']; }, /no driver called/); bad(b => { b.parts[4].main = false; }, /main body/); bad(b => { b.parts[1].count = 8; b.parts[1].joints = 8; }, /joints/); bad(b => { b.parts[4].points.reverse(); }, /front to back/); bad(b => { b.push = { driver: 'idle' }; }, /push needs/);
  for (const odd of [null, 5, [], {}]) assert.throws(() => check(odd));
});
it('parts for a spine need one, and a spine has no loose chains', () => {
  const b = load('koi.json'), bad = (fn, why) => { const c = structuredClone(b); fn(c); assert.throws(() => encode(c), why); }; bad(c => { c.parts.push({ kind: 'chains' }); }, /don't go with a spine/); bad(c => { c.parts.find(p => p.main).points.at(-1)[0] = -.8; }, /end at -1/);
  const crab = load('crab.json'); crab.parts.push({ kind: 'tailfin' }); assert.throws(() => encode(crab), /needs a body on a spine/);
});
it('body files are written the way they are read', () => { for (const f of files) { const b = check(load(f)); assert.deepEqual(JSON.parse(write(b)), b); } });
