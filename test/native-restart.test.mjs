// A panel that was off, in the C++ engine compiled for this computer (`host restart` in native/src/host.cpp, saves.cpp): in every area, and in
// lives of ten minutes, a week and a month, animals come back with their age and what they inherited, and eggs went on ripening by the clock.
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';

const SOURCES = ['behaviors', 'systems', 'world', 'chain', 'parts', 'plants', 'relations', 'kit', 'canvas', 'render', 'saves', 'pool_api', 'host'];
let dir, host, none = false;
before(() => {
  try { execFileSync('g++', ['--version'], { stdio: 'pipe' }); } catch { none = true; return; }
  if (!existsSync(join(root, 'native/gen/data.h'))) throw new Error('native/gen/data.h is missing: run `npm run native` once. It holds the content as tables for the C++ engine and is not kept in git.');
  dir = mkdtempSync(join(tmpdir(), 'pool-restart-')); host = join(dir, 'host'); // its own program: `npm run native` may be writing native/gen/host just now
  execFileSync('g++', ['-O2', '-std=c++17', '-I' + join(root, 'native/src'), '-o', host, ...SOURCES.map(f => join(root, 'native/src', f + '.cpp'))], { stdio: 'pipe' });
});
after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

it('after a restart animals have their age and looks, and eggs have ripened by the clock, in lives of any length', t => {
  if (none) return t.skip('no g++');
  const r = spawnSync(host, ['restart'], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /restart: \d{2,} animals and \d{2,} eggs came back as they were/);
});
