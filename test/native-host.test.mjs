// The C++ engine itself, as the panel runs it, compiled for this computer (native/src/host.cpp): every area lives for 10 minutes, full and from eggs,
// and saving, fullness, the panel's choices and the pool as a loop do what they say. Each check prints what it measured and ends with 1 when it is not so.
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';

const SOURCES = ['behaviors', 'systems', 'world', 'chain', 'parts', 'plants', 'relations', 'kit', 'canvas', 'render', 'saves', 'pool_api', 'host'];
let dir, host, none = false;
before(() => {
  try { execFileSync('g++', ['--version'], { stdio: 'pipe' }); } catch { none = true; return; }
  if (!existsSync(join(root, 'native/gen/data.h'))) throw new Error('native/gen/data.h is missing: run `npm run native` once. It holds the content as tables for the C++ engine and is not kept in git.');
  dir = mkdtempSync(join(tmpdir(), 'pool-host-')); host = join(dir, 'host'); // its own program: `npm run native` may be writing native/gen/host just now
  execFileSync('g++', ['-O2', '-std=c++17', '-I' + join(root, 'native/src'), '-o', host, ...SOURCES.map(f => join(root, 'native/src', f + '.cpp'))], { stdio: 'pipe' });
});
after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });
const check = (...words) => new Promise(done => execFile(host, [...words], { encoding: 'utf8', maxBuffer: 1 << 24 }, (e, out, err) => done({ code: e ? e.code ?? 1 : 0, out: out + err })));
for (const [name, ...words] of [
  ['every area lives for 10 minutes, full and from eggs', 'survey', '10'],
  ['a saved pool comes back the same, and a damaged one is refused', 'saves'],
  ['fuller and emptier is followed without starting over', 'crowd'],
  ['what can be chosen on the panel does what it says', 'tuning'],
  ['as a loop nobody gets lost and the picture does not jump', 'wrap'],
]) it(name, { concurrency: true }, async t => { if (none) return t.skip('no g++'); const r = await check(...words); assert.equal(r.code, 0, r.out); });
