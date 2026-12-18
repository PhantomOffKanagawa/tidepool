// Signed updates: the check that runs on the panel (verify.h), compiled for this computer, against what the build writes (scripts/native/esphome.mjs).
// A panel may only install a file that the owner's key signed: a changed byte, a shortened file, another key and no signature are all refused.
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { constants, createHash, generateKeyPairSync, privateEncrypt, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { root } from '../scripts/build.mjs';
import { keyHeader, manifest, sumOf, newKey, programOf, publicHalf, sign, signedProgram } from '../scripts/native/esphome.mjs';
import { releaseNames, releaseProblems } from '../scripts/native/release.mjs';

const part = join(root, 'native/esphome/components/tidepool'), script = join(root, 'scripts/native/esphome.mjs'), pem = bits => generateKeyPairSync('rsa', { modulusLength: bits }).privateKey.export({ type: 'pkcs8', format: 'pem' });
const mine = pem(3072), other = pem(3072), gz = gzipSync(randomBytes(30000)), signed = sign(gz, mine);
let dir, program, none = false, count = 0;
before(() => {
  dir = mkdtempSync(join(tmpdir(), 'pool-sign-')); try { execFileSync('g++', ['--version'], { stdio: 'pipe' }); } catch { none = true; return; }
  writeFileSync(join(dir, 'update_key.h'), keyHeader(mine, true)); program = join(dir, 'sign'); execFileSync('g++', ['-O1', '-std=c++17', '-Wall', '-Werror', '-Wno-misleading-indentation', '-I' + part, '-I' + dir, '-o', program, join(root, 'test/panel-sign.cpp')], { stdio: 'pipe' });
});
after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });
const put = bytes => { const f = join(dir, 'f' + count++); writeFileSync(f, bytes); return f; }, ask = (...words) => spawnSync(program, words, { encoding: 'utf8' });
/** How long the panel finds the program in this file, by the key of this private key; 0: refused. */
const panel = (file, key = mine) => { const r = ask('file', put(publicHalf(key).modulus), put(file)); assert.ok(r.status === 0 || r.status === 1, r.stdout + r.stderr); assert.equal(r.status === 0, Number(r.stdout) > 0); return Number(r.stdout); };
const changed = (file, at, by = 1) => { const b = Buffer.from(file); b[at] ^= by; return b; };

it('the sum of a file is its SHA-256, whatever its length', t => {
  if (none) return t.skip('no g++');
  for (const n of [0, 1, 3, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000, 70001]) { const b = randomBytes(n); assert.equal(ask('sum', put(b)).stdout.trim(), createHash('sha256').update(b).digest('hex'), n + ' bytes'); }
});
it('a file signed with the key is taken, and what is installed is the program without the signature', t => {
  if (none) return t.skip('no g++');
  assert.equal(panel(signed), gz.length); assert.equal(signed.length, gz.length + 384 + 4); assert.deepEqual(gunzipSync(signed.subarray(0, gz.length)), gunzipSync(gz));
  for (const bits of [2048, 4096]) { const k = pem(bits), f = sign(gz, k); assert.equal(panel(f, k), gz.length, bits + ' bits'); assert.equal(panel(f), 0); }
  for (let i = 0; i < 6; i++) { const small = gzipSync(randomBytes(1 + i * 37)); assert.equal(panel(sign(small, mine)), small.length); }
});
it('one changed byte anywhere is refused: in the program, in the signature, in its length', t => {
  if (none) return t.skip('no g++');
  for (const at of [0, 9, 5000, gz.length - 1, gz.length, gz.length + 1, gz.length + 200, gz.length + 383, signed.length - 4, signed.length - 3, signed.length - 1]) for (const by of [1, 0x80]) assert.equal(panel(changed(signed, at, by)), 0, 'byte ' + at);
});
it('a shortened or lengthened file is refused', t => {
  if (none) return t.skip('no g++');
  for (const n of [1, 2, 4, 5, 100, 388, 389, signed.length - 388, signed.length - 1, signed.length]) assert.equal(panel(signed.subarray(0, signed.length - n)), 0, n + ' bytes shorter');
  assert.equal(panel(Buffer.concat([signed, Buffer.from([0])])), 0); assert.equal(panel(Buffer.concat([Buffer.from([0]), signed])), 0); assert.equal(panel(signed.subarray(1)), 0);
});
it('a file signed with another key is refused, and so is the signature of another file', t => {
  if (none) return t.skip('no g++');
  assert.equal(panel(sign(gz, other)), 0); assert.equal(panel(signed, other), 0); assert.equal(panel(sign(gz, other), other), gz.length);
  const second = gzipSync(randomBytes(30000)), theirs = sign(second, mine); assert.equal(panel(Buffer.concat([gz, theirs.subarray(second.length)])), 0);
});
it('a file without a signature is refused, and one with an empty or made-up signature too', t => {
  if (none) return t.skip('no g++');
  const length = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
  assert.equal(panel(gz), 0); assert.equal(panel(Buffer.concat([gz, length(0)])), 0); assert.equal(panel(Buffer.concat([gz, length(384)])), 0);
  for (const fill of [0, 1, 0xff]) assert.equal(panel(Buffer.concat([gz, Buffer.alloc(384, fill), length(384)])), 0, 'filled with ' + fill);
  assert.equal(panel(Buffer.concat([gz, publicHalf(mine).modulus, length(384)])), 0); assert.equal(panel(Buffer.concat([gz, randomBytes(384), length(384)])), 0);
});
it('a signature is the whole padded number and nothing else: no other padding, no other kind of sum, no number beyond the key', t => {
  if (none) return t.skip('no g++');
  const { modulus } = publicHalf(mine), sum = createHash('sha256').update(gz).digest(), kind = Buffer.from('3031300d060960864801650304020105000420', 'hex'), length = Buffer.alloc(4); length.writeUInt32LE(384);
  const raw = padded => privateEncrypt({ key: mine, padding: constants.RSA_NO_PADDING }, padded), file = padded => Buffer.concat([gz, raw(padded), length]), right = Buffer.concat([Buffer.from([0, 1]), Buffer.alloc(384 - 54, 0xff), Buffer.from([0]), kind, sum]);
  assert.equal(right.length, 384); assert.deepEqual(file(right), signed); assert.equal(panel(file(right)), gz.length);
  for (const at of [1, 2, 100, 384 - 53, 384 - 52, 384 - 51, 384 - 33]) assert.equal(panel(file(changed(right, at))), 0, 'padding changed at ' + at);
  assert.equal(panel(file(Buffer.concat([Buffer.from([0, 1]), Buffer.alloc(8, 0xff), Buffer.from([0]), kind, sum, Buffer.alloc(384 - 62)]))), 0, 'the sum is not at the end');
  assert.equal(panel(file(Buffer.concat([Buffer.alloc(384 - 32), sum]))), 0, 'only the sum'); assert.equal(panel(file(Buffer.concat([Buffer.from([0, 2]), randomBytes(384 - 54).map(b => b | 1), Buffer.from([0]), kind, sum]))), 0, 'the padding of a secret message');
  const N = BigInt('0x' + modulus.toString('hex')); let beyond = null; // the same signature with the key added to it is the same number to the key, and must still not count
  for (let i = 0; i < 4000 && !beyond; i++) { const g = gzipSync(randomBytes(40)), f = sign(g, mine), more = BigInt('0x' + f.subarray(g.length, g.length + 384).toString('hex')) + N; if (more >> 3072n === 0n) beyond = [g, f, Buffer.from(more.toString(16).padStart(768, '0'), 'hex')]; }
  assert.ok(beyond, 'no signature small enough was found'); assert.equal(panel(beyond[1]), beyond[0].length); assert.equal(panel(Buffer.concat([beyond[0], beyond[2], length])), 0);
});
it('the key that the build compiles in is the public half, by name, and a build without a key holds none', t => {
  const { modulus, name } = publicHalf(mine); assert.equal(modulus.length, 384); assert.match(name, /^[0-9a-f]{8}$/); assert.notEqual(name, publicHalf(other).name);
  const head = keyHeader(mine, true); assert.match(head, /#define UPDATE_KEY_BYTES 384\n/); assert.match(head, /#define SIGNED_ONLY 1\n/); assert.match(keyHeader(mine, false), /#define SIGNED_ONLY 0\n/); assert.ok(head.includes(`{${[...modulus].join(',')}}`));
  assert.doesNotMatch(head, /PRIVATE|BEGIN/); assert.match(keyHeader('', false), /#define UPDATE_KEY_BYTES 0\n#define UPDATE_KEY_NAME ""\n/);
  assert.throws(() => publicHalf(generateKeyPairSync('rsa', { modulusLength: 1024 }).privateKey.export({ type: 'pkcs8', format: 'pem' })), /2048 to 4096/); assert.throws(() => publicHalf(generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey.export({ type: 'pkcs8', format: 'pem' })), /RSA/);
  if (none) return t.skip('no g++');
  assert.equal(ask('key').stdout.trim(), `384 ${name} 1`); assert.equal(ask('held', put(signed)).stdout.trim(), String(gz.length)); assert.equal(ask('held', put(sign(gz, other))).status, 1);
});
it('the panel installs only what is right for its build, never a file with its signature still on it, and says why it refused', t => {
  if (none) return t.skip('no g++');
  const name = publicHalf(mine).name, plain = gz.length, files = { plain: gz, signed, 'signed by another': sign(gz, other), changed: changed(signed, 5000), short: signed.subarray(0, signed.length - 7) };
  const no = 'refused: no signature', wrong = 'refused: not signed with key ' + name, bare = 'refused: a signed file where none is checked', took = n => 'installed ' + n;
  for (const [build, head, expect] of [
    ['no key', keyHeader('', false), { local: { plain: took(plain), signed: bare, 'signed by another': bare }, fetched: { plain: took(plain), signed: bare } }],
    ['a key', keyHeader(mine, false), { local: { plain: took(plain), signed: bare, 'signed by another': bare }, fetched: { plain: no, signed: took(plain), 'signed by another': wrong, changed: wrong, short: no } }],
    ['a gift', keyHeader(mine, true), { local: { plain: no, signed: took(plain), 'signed by another': wrong, changed: wrong, short: no }, fetched: { plain: no, signed: took(plain), 'signed by another': wrong, changed: wrong, short: no } }],
  ]) {
    const at = join(dir, 'device' + count++), device = join(at, 'device'); mkdirSync(at); writeFileSync(join(at, 'update_key.h'), head);
    execFileSync('g++', ['-O1', '-std=c++17', '-Wall', '-Werror', '-Wno-misleading-indentation', '-I' + part, '-I' + at, '-I' + join(root, 'test/panel-sign-device'), '-o', device, join(root, 'test/panel-sign-device.cpp')], { stdio: 'pipe' });
    for (const [way, cases] of Object.entries(expect)) for (const [file, want] of Object.entries(cases)) { const r = spawnSync(device, [way, put(files[file])], { encoding: 'utf8' }); assert.equal(r.stdout.trim(), want, `a build with ${build}, ${way}, ${file}: ${r.stderr}`); assert.equal(r.status, want.startsWith('installed') ? 0 : 1); }
  }
});
it('the build signs what it publishes, checks it, and the manifest describes the signed file', () => {
  assert.deepEqual(signedProgram(signed, mine), signed.subarray(0, gz.length)); assert.equal(signedProgram(signed, other), null); assert.equal(signedProgram(gz, mine), null); assert.equal(signedProgram(changed(signed, 40), mine), null); assert.equal(signedProgram(signed.subarray(0, 300), mine), null);
  assert.deepEqual(programOf(signed), gz); assert.deepEqual(programOf(gz), gz); assert.deepEqual(programOf(sign(gz, pem(2048))), gz); assert.deepEqual(gunzipSync(programOf(signed)), gunzipSync(gz));
  assert.deepEqual(sign(gz, mine), signed); assert.equal(signed.readUInt32LE(signed.length - 4), 384); assert.equal(manifest('3.1.0', 'pool.bin.gz', signed).builds[0].ota.md5, createHash('md5').update(signed).digest('hex'));
  const code = readFileSync(script, 'utf8'); assert.match(code, /gz = pem \? sign\(plain, pem\) : plain;/); assert.match(code, /writeFileSync\(join\(to, name \+ '\.bin\.gz'\), gz\)/); assert.match(code, /manifest\(called, name \+ '\.bin\.gz', gz\)/);
});
it('a key is made once and never replaced, and a gift is not built without one', () => {
  const file = join(dir, 'made/update-key.pem'), run = (...words) => spawnSync(process.execPath, [script, ...words], { encoding: 'utf8' });
  const first = run('--new-key', '--key', file); assert.equal(first.status, 0, first.stderr); assert.match(first.stdout, /safe place/); assert.match(first.stdout, /can ever be updated again/); const made = readFileSync(file, 'utf8');
  assert.match(made, /BEGIN PRIVATE KEY/); assert.equal(statSync(file).mode & 0o077, 0); assert.equal(publicHalf(made).modulus.length, 384); assert.doesNotMatch(first.stdout, /BEGIN/);
  const again = run('--new-key', '--key', file); assert.equal(again.status, 1); assert.match(again.stderr, /not replaced/); assert.equal(readFileSync(file, 'utf8'), made); assert.throws(() => newKey(file), /not replaced/);
  const gift = run('--gift', '--key', join(dir, 'no-such-key.pem')); assert.equal(gift.status, 1); assert.match(gift.stderr, /A gift is not built without the key/);
});
it('the firmware checks every update and says why one was refused; the key is never in git', () => {
  const yaml = readFileSync(join(root, 'native/esphome/tidepool.yaml'), 'utf8'), ota = yaml.split('\n').filter(l => /^  - \{ platform: (esphome|http_request), (id: fetcher, )?on_begin/.test(l)); assert.equal(ota.length, 2);
  for (const l of ota) assert.match(l, /on_error: \{ lambda: '(id\(pool\)\.updating\(false\); tidepool::update_failed\(\);|id\(pool\)\.install_failed\(\);)' \}/);
  assert.match(readFileSync(join(root, 'native/esphome/components/tidepool/newer.cpp'), 'utf8'), /void Tidepool::install_failed\(\) \{\n  updating\(false\); update_failed\(\); if \(!away\(\)\) return;/);
  assert.match(ota[0], /platform: esphome, .*update_is_local\(state == ota::OTA_STARTED \|\| state == ota::OTA_IN_PROGRESS\)/); assert.doesNotMatch(ota[1], /update_is_local/); assert.match(yaml, /tidepool::update_guard\(\)/);
  assert.match(readFileSync(join(part, '__init__.py'), 'utf8'), /tidepool::guard_updates\(\)/); const cpp = readFileSync(join(part, 'verify.cpp'), 'utf8'); assert.match(cpp, /void guard_updates\(\) \{ Update\.installSignature\(&sum, &check\);/);
  assert.match(cpp, /static bool unchecked\(\) \{ return !UPDATE_KEY_BYTES \|\| \(!SIGNED_ONLY && local\); \}/); assert.match(cpp, /uint32_t length\(\) override \{ asked = true; judged = false; return unchecked\(\) \? 0 : UPDATE_KEY_BYTES; \}/);
  assert.match(cpp, /if \(sum\.looks_signed\(\)\) \{ said = "refused: a signed file where none is checked";[^\n]*return false; \}/, 'a signed file that is not checked would be installed with its signature');
  assert.match(readFileSync(join(root, '.gitignore'), 'utf8'), /^private\/$/m); assert.equal(existsSync(join(part, 'update_key.h')), false, 'update_key.h is written into native/gen only');
});
it('the update that was built is signed with the key of this computer, when there is one', t => {
  const key = join(root, 'private/update-key.pem'), built = join(root, 'native/build'), m = join(built, 'tidepool-cosmic-unicorn.json'); if (!existsSync(key) || !existsSync(m)) return t.skip('no key or nothing built: npm run esphome');
  const file = readFileSync(join(built, JSON.parse(readFileSync(m, 'utf8')).builds[0].ota.path)), inside = signedProgram(file, readFileSync(key, 'utf8')); assert.ok(inside, 'native/build holds an update that is not signed with private/update-key.pem: npm run esphome'); assert.ok(gunzipSync(inside).length > 100000);
});

it('a release is four files that belong together, signed with the key of the panels that are out, and anything else is named', () => {
  const to = mkdtempSync(join(tmpdir(), 'pool-release-')), names = releaseNames(), program = Buffer.concat([randomBytes(5000), Buffer.from('tidepool 3.1.0\0')]), packed = sign(gzipSync(program), mine), uf2 = Buffer.alloc(1024); uf2.writeUInt32LE(0x0A324655, 0);
  const put = (update = packed, version = '3.1.0', usb = uf2) => { writeFileSync(join(to, names.usb), usb); writeFileSync(join(to, names.update), update); writeFileSync(join(to, names.sum), sumOf(update) + '\n'); writeFileSync(join(to, names.manifest), JSON.stringify(manifest(version, names.update, update))); };
  try {
    assert.deepEqual(names, { usb: 'tidepool-cosmic-unicorn.uf2', update: 'tidepool-cosmic-unicorn.bin.gz', sum: 'tidepool-cosmic-unicorn.bin.gz.md5', manifest: 'tidepool-cosmic-unicorn.json' });
    put(); assert.deepEqual(releaseProblems(to, mine, '3.1.0'), []);
    assert.match(releaseProblems(to, mine, '3.1.1').join('\n'), /announces version 3\.1\.0, and package\.json says 3\.1\.1/); assert.match(releaseProblems(to, mine, '3.1.1').join('\n'), /does not say that it is version 3\.1\.1/);
    assert.match(releaseProblems(to, other, '3.1.0').join('\n'), /is not signed with the key/); put(gzipSync(program)); assert.match(releaseProblems(to, mine, '3.1.0').join('\n'), /is not signed with the key/);
    put(); writeFileSync(join(to, names.update), sign(gzipSync(Buffer.concat([program, Buffer.from('x')])), mine)); assert.match(releaseProblems(to, mine, '3.1.0').join('\n'), /another checksum/);
    put(); writeFileSync(join(to, names.sum), sumOf(Buffer.from('other')) + '\n'); assert.match(releaseProblems(to, mine, '3.1.0').join('\n'), /\.md5 is not the checksum/);
    put(packed, '3.1.0', Buffer.from('not a uf2')); assert.match(releaseProblems(to, mine, '3.1.0').join('\n'), /is no UF2 file/);
    put(); rmSync(join(to, names.usb)); assert.deepEqual(releaseProblems(to, mine, '3.1.0'), ['tidepool-cosmic-unicorn.uf2 is missing']);
    put(); writeFileSync(join(to, names.manifest), JSON.stringify(manifest('3.1.0', 'other.bin.gz', packed))); assert.match(releaseProblems(to, mine, '3.1.0').join('\n'), /names other\.bin\.gz as the update/);
  } finally { rmSync(to, { recursive: true, force: true }); }
});
