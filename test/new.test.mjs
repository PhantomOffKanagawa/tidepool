// What `npm run new` writes passes the same checks as the content that is already there. Runs in a copy, never in src/.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { KINDS } from '../scripts/gen-content.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'pool-new-'));
for (const f of ['src', 'scripts', 'test', 'package.json', 'native/pool.config.mjs']) cpSync(join(root, f), join(dir, f), { recursive: true });
after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
const node = (...args) => new Promise(done => { const p = spawn(process.execPath, args, { cwd: dir, env }); let out = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; }); p.on('close', code => done({ code, out })); });
const { create } = await import(pathToFileURL(join(dir, 'scripts/new.mjs'))), make = (...args) => create(args);

const readme = [...readFileSync(join(root, 'README.md'), 'utf8').matchAll(/`(src\/content\/(\w+)\/(\w+)\.json)`:\r?\n\r?\n```json\r?\n([\s\S]*?)```/g)], read = f => JSON.parse(readFileSync(join(dir, f), 'utf8'));
describe('npm run new', () => {
  it('writes every kind, new and copied, and all of it works, like the examples in the README', async () => {
    const { registries: R } = await import('../src/engine/registries.js'), { isCode } = await import('../scripts/content.mjs'); await import('../src/content/index.js'); const copies = {};
    for (const kind of KINDS.filter(k => k !== 'species')) { const from = R[kind].ids()[0]; make(kind, 'fresh' + kind.toLowerCase()); if (from) { copies[kind] = from; make(kind, 'copied' + kind.toLowerCase(), '--from', from); } }
    // an animal is two files, so `species` is `animal` under another name and always a copy
    copies.species = R.species.ids()[0]; for (const id of ['freshspecies', 'copiedspecies']) { const r = await node('scripts/new.mjs', 'species', id, '--from', copies.species); assert.equal(r.code, 0, r.out); assert.equal(read(`src/content/species/${id}.body.json`).id, id); }
    for (const [kind, from] of Object.entries(copies)) { const f = `src/content/${kind}/copied${kind.toLowerCase()}`; if (isCode(kind)) assert.ok(!new RegExp(`\\bid: '${from}'`).test(readFileSync(join(dir, f + '.js'), 'utf8').split('\n').find(l => /\bid:/.test(l)) || '')); else assert.equal(read(f + '.json').id, 'copied' + kind.toLowerCase()); }
    assert.equal(readme.length, 3); const said = /`npm run new -- (animal (\w+) --from \w+ --area \w+)`/.exec(readFileSync(join(root, 'README.md'), 'utf8')); assert.ok(readme.some(m => m[2] === 'species' && m[3] === said?.[2]), 'the README makes its animal with npm run new');
    const told = await node('scripts/new.mjs', ...said[1].split(' ')); assert.equal(told.code, 0, told.out); for (const [, file, , , code] of readme) if (file.includes(`/${said[2]}.json`) || !existsSync(join(dir, file))) writeFileSync(join(dir, file), code);
    const animal = await node('scripts/new.mjs', 'animal', 'freshmoon', '--from', 'nautilus', '--area', 'reef', '--count', '3'); assert.equal(animal.code, 0, animal.out); assert.match(animal.out, /3 of them live in reef/);
    assert.equal(read('src/content/species/freshmoon.body.json').id, 'freshmoon'); assert.equal(read('src/content/species/freshmoon.json').body, read('src/content/species/nautilus.json').body); assert.equal(read('src/content/areas/reef.json').fauna.freshmoon, 3); assert.doesNotMatch(readFileSync(join(dir, 'native/pool.config.mjs'), 'utf8'), /freshmoon/, 'no list of animals to keep');
    const gen = await node('scripts/gen-content.mjs'); assert.equal(gen.code, 0, gen.out); assert.ok(existsSync(join(dir, 'docs/schema/species.schema.json')));
    let ran = 0; for (const r of await Promise.all(['content', 'draw', 'species'].map(f => node('--test', '--test-reporter=tap', `--test-name-pattern=fresh|copied|${readme.map(m => m[3]).join('|')}`, `test/${f}.test.mjs`)))) {
      const n = +/^# pass (\d+)/m.exec(r.out)?.[1]; assert.equal(r.code, 0, r.out.split('\n').filter(l => /^\s*(not ok|error:)|Error/.test(l)).join('\n') || r.out.slice(0, 2000)); ran += n;
    }
    assert.ok(ran >= KINDS.length * 2, `only ${ran} checks ran`); // each file is checked, most are drawn too
    const check = await node('scripts/qa.mjs', 'content'); assert.equal(check.code, 0, check.out); assert.match(check.out, /^0 mistakes/m);
  });
  it('explains what is wrong and never overwrites', async () => {
    for (const [words, message] of [[[], /Usage/], [['animal', 'x'], /Kinds: /], [['species', 'Big Fish'], /can't be an id/], [['area', 'deep-sea'], /"deepsea"/], [['area', 'pond'], /already has "pond"/], [['area', 'thing', '--from', 'nobody'], /has no "nobody"/], [['area', 'thing', '--from'], /needs the id/], [['species', 'thing'], /An animal is two files.*npm run new -- animal thing --from <animal> --area <area>/]]) assert.throws(() => make(...words), message);
    const r = await node('scripts/new.mjs', 'species', 'koi'); assert.equal(r.code, 1); assert.doesNotMatch(r.out, /\n\s+at /, 'a stack trace is not friendly');
    for (const [words, message] of [[['animal', 'koi', '--from', 'pike'], /There is an animal "koi" already/], [['animal', 'newt'], /--from </], [['animal', 'newt', '--from', 'koi', '--area', 'nowhere'], /There is no area "nowhere"/], [['animal', 'Big Newt', '--from', 'koi'], /small letters and digits/]]) { const a = await node('scripts/new.mjs', ...words); assert.equal(a.code, 1); assert.match(a.out, message); assert.doesNotMatch(a.out, /\n\s+at /); }
    for (const f of ['koi.json', 'koi.body.json']) assert.equal(readFileSync(join(dir, 'src/content/species', f), 'utf8'), readFileSync(join(root, 'src/content/species', f), 'utf8')); assert.ok(!existsSync(join(dir, 'src/content/species/newt.json')));
  });
  it('says that an animal has no body file, in the check and in the build, and gives it one', async () => {
    const at = f => join(dir, 'src/content/species', f), life = JSON.stringify({ ...read('src/content/species/koi.json'), id: 'bare', name: 'Bare' }), says = /src\/content\/species\/bare\.json: has no body file.* Missing: src\/content\/species\/bare\.body\.json\. .*npm run new -- animal bare --from <animal> --area <area>/;
    writeFileSync(at('bare.json'), life); symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'), 'junction');
    const check = await node('scripts/qa.mjs', 'content'); assert.equal(check.code, 1, check.out); assert.match(check.out, says); assert.match(check.out, /^1 mistakes/m);
    const build = await node('scripts/build.mjs'); assert.equal(build.code, 1, build.out); assert.match(build.out, says); assert.doesNotMatch(build.out, /\n\s+at /); assert.ok(!existsSync(join(dir, 'index.html')));
    const body = await node('scripts/new.mjs', 'animal', 'bare', '--from', 'koi'); assert.equal(body.code, 0, body.out); assert.match(body.out, /Wrote src\/content\/species\/bare\.body\.json/); assert.equal(readFileSync(at('bare.json'), 'utf8'), life, 'its first file stays as it was'); assert.equal(read('src/content/species/bare.body.json').id, 'bare');
    const again = await node('scripts/qa.mjs', 'content'); assert.match(again.out, /^0 mistakes/m, again.out); const built = await node('scripts/build.mjs'); assert.equal(built.code, 0, built.out);
  });
  it('takes one or many', () => { for (const [i, word] of ['body', 'bodies', 'plantType', 'planttypes', 'food'].entries()) assert.match(make(word, `word${i}`), /Wrote/); });
});
