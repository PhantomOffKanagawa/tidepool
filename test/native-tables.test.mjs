// The tables the C++ engine of the panel is compiled with (`npm run native`, scripts/native/export.mjs and bake.js): worked out in plain Node,
// the same every time, and native/gen/data.h is what the content gives now, so that the checks of the engine check this content.
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';

let dir;
/** Writes the tables into a folder of their own, in a program of its own and without any browser to be found. */
const tables = name => { const to = join(dir, name), { CHROME_PATH, ...env } = process.env; execFileSync(process.execPath, ['-e', `import(${JSON.stringify(join(root, 'scripts/native/export.mjs'))}).then(m => m.run(${JSON.stringify(to)}))`], { cwd: root, env: { ...env, HOME: dir }, stdio: 'pipe' }); return readFileSync(join(to, 'data.h'), 'utf8'); };
before(() => { dir = mkdtempSync(join(tmpdir(), 'pool-tables-')); });
after(() => rmSync(dir, { recursive: true, force: true }));

it('the tables for the panel need no browser and are the same every time', () => {
  const one = tables('one'), two = tables('two'); assert.ok(one.length > 50000 && /constexpr Area AREAS\[\]/.test(one), 'no tables'); assert.ok(one === two, 'two runs gave different tables: something rolls without a seed');
});
it('native/gen/data.h is what the content gives now', t => {
  const kept = join(root, 'native/gen/data.h'); if (!existsSync(kept)) return t.skip('no native/gen/data.h yet: npm run native');
  assert.ok(readFileSync(kept, 'utf8') === tables('now'), 'native/gen/data.h is older than src/content or native/pool.config.mjs: run `npm run native` (or `npm run finish`)');
});
