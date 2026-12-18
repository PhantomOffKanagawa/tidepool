// The pool page: every element the code asks for is there.
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../scripts/build.mjs';
const read = f => readFileSync(join(root, f), 'utf8');
const asked = code => new Set([...code.matchAll(/\$\('([A-Za-z]\w*)'\)/g)].map(m => m[1])), ids = html => [...html.matchAll(/\bid="(\w+)"/g)].map(m => m[1]);

it('every element the pool page asks for is in it, once', () => {
  const have = ids(read('src/index.html')); assert.equal(new Set(have).size, have.length); for (const f of readdirSync(join(root, 'src/ui'))) for (const id of asked(read('src/ui/' + f))) assert.ok(have.includes(id), `${f}: ${id}`);
});
