// npm run esphome: the pool as ESPHome firmware -> native/build/tidepool-cosmic-unicorn.uf2 (USB), tidepool-cosmic-unicorn.bin.gz (updates) and tidepool-cosmic-unicorn.json,
// which announces the update. The three go into a release on GitHub, and a panel looks there unless --updates <address> names another place (the address of that .json),
// and --place <latitude>,<longitude> is roughly where it will hang, for night on a panel without Home Assistant. The version is the one of package.json. --version 1.9.9 calls a build of
// your own older than it is, so that the panel takes what is published as an update: never with --gift.
// Holds no Wi-Fi and no passwords: mustNotHold() looks, and whatever stands in private/leaks.txt (one thing a line, never in git) is looked for as well. Needs uv (https://docs.astral.sh/uv) and git; the first time it fetches about 1.4 GB into native/.tools/esphome,
// and Pimoroni's driver for the panel (MIT license) into native/.tools/pimoroni-pico. Both are fixed versions, so the same sources give the same program.
// Updates are signed with private/update-key.pem (--new-key makes it, once; --key <file> names another place): the program holds the public half and from then on installs
// only what that key signed. Without the file the build still works and says that its updates are unsigned; with --gift it refuses.
// --send <address> puts what was just built on a panel over the local network: plain, and when the panel refuses that because it checks signatures, the signed update as it is (send.py).
import { execFileSync } from 'node:child_process';
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign as signature, verify } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { LIFE } from '../../src/app/hash.js';
import { NAME_TIMES, GUEST_TIMES } from '../../src/app/panelFields.js';
import { root } from '../build.mjs';
import { run, settings } from './export.mjs';

/** The board this is built for (native/boards), and where its releases are: a panel looks there for newer versions unless it is told another address. */
const option = process.argv.indexOf('--board');
export const BOARD = option < 0 ? 'cosmic_unicorn' : process.argv[option + 1], RELEASES = 'https://github.com/PhantomOffKanagawa/tidepool/releases/latest/download/';
const matrix = BOARD === 'matrix_portal_s3';
if (!matrix && BOARD !== 'cosmic_unicorn') throw new Error('Unknown panel board');
const dir = join(root, 'native'), tools = join(dir, '.tools'), home = join(tools, 'esphome'), program = join(home, 'venv/bin/esphome'), stage = join(dir, matrix ? 'gen/esphome-s3' : 'gen/esphome'), part = join(stage, 'components/tidepool'), pimoroni = join(tools, 'pimoroni-pico');
export const ENGINE = ['behaviors', 'systems', 'world', 'chain', 'parts', 'plants', 'relations', 'kit', 'canvas', 'render', 'saves', 'pool_api'].map(f => f + '.cpp'), HEADERS = ['canvas.h', 'chain.h', 'choices.h', 'floors.h', 'hot.h', 'kit.h', 'parts.h', 'plants.h', 'pool.h', 'pool_api.h', 'tables.h', 'types.h'];
/** Flash: the program, then the store where a compressed new version waits until the restart. Never move ROOM once panels are out: a program
 *  that reaches into the store of the running version would overwrite itself while it is installed, and a store that begins elsewhere is an
 *  empty one (the pools and settings in it are gone). SPARE: the pools that are kept (store.cpp), one block of 4 KB for each area, the last
 *  pool, the settings twice while they are written and the password, two blocks for the list of files and a few that a file needs while it is
 *  replaced: 19 blocks with ten areas, and 24 are kept.
 *  ROOM is where both sides are full at the same time: an update is 0.68 of its program, so of the 1948 KB that are left after SPARE the
 *  program gets 1156 and the update 792 (a program of 998 KB can grow by 158 KB; with the 800 KB of before it was 32 KB). */
export const FLASH = 2093056, ROOM = 888 * 1024, SPARE = 96 * 1024;
/** The versions this is built with. After changing one, build, put it on a panel and look. */
const ESPHOME = '2026.12.1', PIMORONI = '536ba404f6f576cd177ffbda295e01af839d9e7a';
/** The version of a build: the one of package.json. */
export const version = () => JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
/** What a panel reads at its Update address (ESPHome's http_request update): the version it would get and where the file is, beside this one. A panel offers the update whenever this version is not its own. */
/** The checksum ESPHome wants beside an update. A panel that looks at GitHub reads no manifest (newer.h): it fetches this file, <update>.md5, when it installs. */
export const sumOf = gz => createHash('md5').update(gz).digest('hex');
export const manifest = (version, file, gz, chipFamily = 'RP2040') => ({ name: 'Tidepool', version, builds: [{ chipFamily, ota: { path: file, md5: sumOf(gz), summary: 'Tidepool ' + version } }] });
/** What must never be in a program that leaves the house: this computer's user and folders, which a compiler likes to write into messages, and every line of private/leaks.txt (a Wi-Fi name, a password, the name of a sensor).
 * Returns what was found, as "line 3 of private/leaks.txt" and never as the thing itself. */
export function mustNotHold(program, listed = existsSync(join(root, 'private/leaks.txt')) ? readFileSync(join(root, 'private/leaks.txt'), 'utf8') : '') {
  const found = [], has = t => t.length > 2 && (program.includes(Buffer.from(t, 'utf8')) || program.includes(Buffer.from(t, 'utf16le')));
  let user = ''; try { user = userInfo().username; } catch {} for (const [what, t] of [["this computer's home folder", homedir()], ['the name of its user', user.length > 3 && user !== 'root' ? '/' + user + '/' : '']]) if (t && has(t)) found.push(what);
  listed.split('\n').forEach((l, i) => { const t = l.trim(); if (t && !t.startsWith('#') && has(t)) found.push(`line ${i + 1} of private/leaks.txt`); }); return found;
}
/** The private key that signs updates. Whoever has it can put any program on every panel that was given away, and without it none of them can ever be updated again. */
export const KEY = join(root, 'private/update-key.pem');
/** Makes that key, once: RSA with 3072 bits. Never replaces a file that is there. */
export function newKey(file = KEY) {
  if (existsSync(file)) throw new Error(`${file} is there already and is not replaced: panels that are out only take updates signed with it.`);
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, generateKeyPairSync('rsa', { modulusLength: 3072, publicExponent: 65537 }).privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 }); return file;
}
/** The public half of a private key as the panel holds it (verify.h): the modulus, highest byte first, and a short name for it that the build, the panel's log and Home Assistant show. */
export function publicHalf(pem) {
  const half = createPublicKey(createPrivateKey(pem)), { kty, n, e } = half.export({ format: 'jwk' }), modulus = Buffer.from(n || '', 'base64url');
  if (kty !== 'RSA' || e !== 'AQAB' || modulus.length < 256 || modulus.length > 512 || modulus.length % 4) throw new Error('The key for updates has to be an RSA key of 2048 to 4096 bits with the exponent 65537: npm run esphome -- --new-key makes one.');
  return { half, modulus, name: createHash('sha256').update(modulus).digest('hex').slice(0, 8) };
}
/** The file a panel is offered: the compressed program, its signature, and the length of the signature in four bytes, which is how Arduino's updater wants it (Updater.cpp). */
export function sign(gz, pem) { const s = signature('sha256', gz, createPrivateKey(pem)), length = Buffer.alloc(4); length.writeUInt32LE(s.length); return Buffer.concat([gz, s, length]); }
/** The compressed program in a file that was published, signed or not, for whoever wants to unpack it. A compressed file ends with the length of what is in it, and no program is as short as a signature is long. */
export function programOf(file) { const n = file.length > 4 ? file.readUInt32LE(file.length - 4) : 0; return n >= 256 && n <= 512 && n % 4 === 0 && file.length > n + 4 ? file.subarray(0, file.length - 4 - n) : file; }
/** The program in a signed file, or null when the file is not signed with this key. The panel's own check is signedProgram() in verify.h. */
export function signedProgram(file, pem) {
  const { half, modulus } = publicHalf(pem), end = file.length - 4 - modulus.length; if (end < 1 || file.readUInt32LE(file.length - 4) !== modulus.length) return null;
  return verify('sha256', file.subarray(0, end), half, file.subarray(end, file.length - 4)) ? file.subarray(0, end) : null;
}
/** update_key.h for verify.cpp: the public key, or none. strict: also what comes over the local network has to be signed (a gift). */
export function keyHeader(pem, strict) {
  const { modulus, name } = pem ? publicHalf(pem) : { modulus: Buffer.alloc(0), name: '' };
  return `// Written by scripts/native/esphome.mjs: the public half of the key that signs updates.\n#pragma once\n#include <cstdint>\n#define UPDATE_KEY_BYTES ${modulus.length}\n#define UPDATE_KEY_NAME "${name}"\n#define SIGNED_ONLY ${strict ? 1 : 0}\nstatic const uint8_t UPDATE_KEY[] = {${[...modulus].join(',') || 0}};\n`;
}
const list = a => a.map(x => `- ${JSON.stringify(x)}`).join('\n') + '\n', find = (d, name) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name), hit = e.isDirectory() ? find(p, name) : e.name === name && p; if (hit) return hit; } };

/** Everything ESPHome needs, in native/gen/esphome. Arduino has a HIGH of its own. */
async function gather(pem, strict, keyFile) {
  const set = await settings(); rmSync(part, { recursive: true, force: true }); mkdirSync(part, { recursive: true }); const tables = join(stage, 'tables'); await run(tables, {});
  const FAST = { 'chain.cpp': 'O2' /* takes memory */, ...Object.fromEntries(['behaviors', 'systems', 'world', 'canvas', 'render', 'tidepool'].map(f => [f + '.cpp', 'O3'])) }; // as in native/CMakeLists.txt; ESPHome itself is built small
  const put = (from, name) => writeFileSync(join(part, name), (FAST[name] ? `#pragma GCC optimize("${FAST[name]}")\n` : '') + readFileSync(from, 'utf8').replace(/\bHIGH\b/g, 'POOL_HIGH').replace('"../gen/data.h"', '"data.h"').replace('"../pico_synth/', '"pico_synth/').replace('#include "pico_synth.hpp"', '#include "pico_synth/pico_synth.hpp"'));
  for (const f of [...ENGINE, ...HEADERS]) put(join(dir, 'src', f), f); put(join(tables, 'data.h'), 'data.h'); for (const f of readdirSync(join(dir, 'esphome/components/tidepool'))) if (/\.(py|h|cpp)$/.test(f)) put(join(dir, 'esphome/components/tidepool', f), f);
  for (const f of readdirSync(join(dir, 'boards', BOARD))) if (/\.(cpp|h)$/.test(f)) put(join(dir, 'boards', BOARD, f), f); // the board: native/boards/README.md
  if (!matrix) for (const f of ['cosmic_unicorn/cosmic_unicorn.cpp', 'cosmic_unicorn/cosmic_unicorn.hpp', 'pico_synth/pico_synth.cpp']) cpSyncText(join(pimoroni, 'libraries', f), put);
  const real = p => { try { return realpathSync(p); } catch { return p; } }; // hide: folders of this computer that the compiler would write into the program's messages
  writeFileSync(join(part, 'places.json'), JSON.stringify({ include: [pimoroni, join(pimoroni, 'libraries'), join(pimoroni, 'libraries/pico_graphics')], hide: [...new Set([homedir(), root, real(root), tools, real(tools)])] }));
  const data = readFileSync(join(tables, 'data.h'), 'utf8'), kinds = [...(/enum SpeciesId \{(.*?)\}/.exec(data)[1]).matchAll(/SP_(\w+)/g)].map(m => m[1]), by = l => ['as designed', ...l.map(([, t]) => t.toLowerCase())];
  for (const [f, l] of [['areas', set.areas], ['guests', by(GUEST_TIMES)], ['names', by(NAME_TIMES)], ['life', LIFE.map(([, t]) => 'about ' + t.replace('1 hour', 'an hour'))], ['kinds', kinds], ['animals', ['choose', ...kinds]]]) writeFileSync(join(stage, f + '.yaml'), list(l));
  if (matrix) {
    // ESP-IDF reads the console directly. Route Improv through the same TP1
    // demultiplexer as Arduino without modifying the installed ESPHome.
    const source = execFileSync(join(home, 'venv/bin/python'), ['-c', 'import esphome.components.improv_serial as m; print(m.__file__)'], {encoding:'utf8'}).trim();
    const dest = join(stage, 'components/improv_serial');
    cpSync(dirname(source), dest, {recursive:true});
    const header = join(dest, 'improv_serial_component.h');
    const original = readFileSync(header,'utf8');
    const patched = original.replace('logger::global_logger->console_read(byte)', 'esphome::tidepool::read_improv(byte)');
    if (patched === original) throw new Error('ESPHome Improv console hook changed');
    writeFileSync(header, '#include <cstdint>\nnamespace esphome::tidepool { bool read_improv(uint8_t &); }\n' + patched);
  }
  let hardware = readFileSync(join(dir, 'boards', BOARD, 'panel.yaml'), 'utf8');
  if (matrix && pem) {
    if (publicHalf(pem).modulus.length !== 384) throw new Error('MatrixPortal requires an RSA-3072 signing key');
    hardware = hardware.replace('    advanced:', `    sdkconfig_options:
      CONFIG_SECURE_SIGNED_APPS_NO_SECURE_BOOT: y
      CONFIG_SECURE_SIGNED_ON_UPDATE_NO_SECURE_BOOT: y
      CONFIG_SECURE_BOOT_BUILD_SIGNED_BINARIES: y
      CONFIG_SECURE_BOOT_SIGNING_KEY: '${JSON.stringify(realpathSync(keyFile))}'
    advanced:`);
  }
  writeFileSync(join(stage, 'panel.yaml'), hardware);
  cpSync(join(dir, 'esphome/tidepool.yaml'), join(stage, 'tidepool.yaml')); writeFileSync(join(part, 'update_key.h'), keyHeader(pem, strict));
}
const cpSyncText = (from, put) => put(from, from.split('/').pop());
/** ESPHome and Pimoroni's driver, in the versions above. */
function fetch() {
  const quiet = { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' }, git = (...a) => execFileSync('git', ['-C', pimoroni, ...a], quiet).trim();
  if (!existsSync(program)) { console.log('Fetching ESPHome'); mkdirSync(home, { recursive: true }); execFileSync('uv', ['venv', '-q', '--python', '3.13', join(home, 'venv')], { stdio: 'inherit' }); execFileSync('uv', ['pip', 'install', '-q', '--python', join(home, 'venv/bin/python'), 'esphome==' + ESPHOME], { stdio: 'inherit' }); }
  const has = execFileSync(program, ['version'], quiet).replace(/^Version:\s*/, '').trim(); if (has !== ESPHOME) throw new Error(`native/.tools/esphome holds ESPHome ${has}, and this is built with ${ESPHOME}. Delete that folder; the next build fetches the right one.`);
  if (matrix) return;
  let at = ''; try { at = git('rev-parse', 'HEAD'); } catch {}
  if (at !== PIMORONI) { console.log("Fetching Pimoroni's driver"); rmSync(pimoroni, { recursive: true, force: true }); mkdirSync(pimoroni, { recursive: true }); git('init', '-q'); git('fetch', '-q', '--depth', '1', 'https://github.com/pimoroni/pimoroni-pico', PIMORONI); git('checkout', '-q', 'FETCH_HEAD'); }
}
/** The program, compressed as small as this computer can: zopfli (`pigz -11`) where pigz is installed, which is 2 percent smaller than zlib
 *  at its best and takes a few seconds. Both give what the panel unpacks in the same way. */
function small(bin) {
  try { const gz = execFileSync('pigz', ['-11', '-n', '-c'], { input: bin, maxBuffer: 1 << 27, stdio: ['pipe', 'pipe', 'ignore'] }); if (gz.length > 18 && gz.length < bin.length) return gz; } catch { /* no pigz here */ }
  return gzipSync(bin, { level: 9 });
}
export function matrixProblems(factory, app, version) {
  const issues = mustNotHold(factory);
  for (const image of [factory, app]) {
    if (image.length < 24 || image[0] !== 0xe9 || image.readUInt16LE(12) !== 9) issues.push('Expected an ESP32-S3 image');
  }
  if (!app.includes(Buffer.from(version + '\0'))) issues.push('Wrong MatrixPortal version');
  if (app.length > 0x3c0000 || !factory.subarray(0x10000, 0x10000 + app.length).equals(app))
    issues.push('Expected the OTA app in the first MatrixPortal slot');
  return issues;
}
export function verifyMatrix(app, key) {
  execFileSync(join(home, 'venv/bin/espsecure'), ['verify-signature', '--version', '2', '--keyfile', key, app], {stdio:'inherit'});
}
function build(more) {
  if (!matrix) for (const f of ['memmap_default.ld', 'firmware.elf']) rmSync(join(home, 'data/build/tidepool/.pioenvs/tidepool', f), { force: true }); // or pool_ram.py would have no effect after a change
  const env = { ...process.env, PLATFORMIO_CORE_DIR: join(home, 'pio'), ESPHOME_DATA_DIR: join(home, matrix ? 'data-s3' : 'data') };
  try { execFileSync(program, ['-s', 'update_room', String(ROOM), '-s', 'board', BOARD, ...Object.entries(more).flatMap(([k, v]) => ['-s', k, v]), 'compile', join(stage, 'tidepool.yaml')], { env, encoding: 'utf8', stdio: matrix ? 'inherit' : ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 27 }); }
  catch (e) { const text = (e.stdout || '') + (e.stderr || ''); throw new Error('ESPHome did not build it:\n' + (text.split('\n').filter(l => /error|overflow|invalid|will not fit|\[source/i.test(l) && !/Compiling/.test(l)).slice(0, 20).join('\n') || text.slice(-2500))); }
  if (matrix) {
    const out = join(env.ESPHOME_DATA_DIR, 'build/tidepool/build');
    return { out, bin: readFileSync(join(out,'firmware.ota.bin')) };
  }
  const out = join(home, 'data/build/tidepool/.pioenvs/tidepool'), bin = readFileSync(join(out, 'firmware.bin')), gz = small(bin); return { out, bin, gz };
}
if (import.meta.filename === process.argv[1]) try {
  const args = process.argv.slice(2), word = name => { const i = args.indexOf(name); return i < 0 ? '' : args[i + 1] || ''; }, gift = args.includes('--gift'), updates = args.includes('--no-updates') ? '' : word('--updates') || RELEASES + 'tidepool-' + BOARD.replace(/_/g, '-') + '.json', place = word('--place'), secret = word('--hotspot-password'), name = 'tidepool-' + BOARD.replace(/_/g, '-'), keyFile = word('--key') || KEY, send = word('--send'), called = word('--version') || version();
  if (args.includes('--new-key')) { console.log(`${newKey(keyFile)} is the key that signs updates from now on. Copy it to a safe place outside this computer today: a panel that is given away only takes updates signed with it, so without it no panel can ever be updated again, and whoever has it can put any program on all of them. It is never in git. The next build puts its public half into the program.`); process.exit(0); }
  const pem = existsSync(keyFile) ? readFileSync(keyFile, 'utf8') : ''; if (gift && !pem) throw new Error(`A gift is not built without the key that signs its updates, because the public half has to be on the panel before it leaves the house. There is no ${keyFile}: npm run esphome -- --new-key makes it (or --key <file> says where it is).`);
  // To try an update at home: a panel that calls itself older than what is published takes the published one. Never for a file that leaves the house.
  if (args.includes('--version') && (gift || !/^\d+\.\d+\.\d+$/.test(called))) throw new Error(gift ? 'A gift has the version of package.json: --version is for trying an update on a panel of your own.' : '--version wants three numbers, such as 1.9.9');
  if (args.includes('--send') && !/^[\w.:-]+$/.test(send)) throw new Error('--send wants the address of a panel, such as 192.168.1.50 or tidepool-08c58f.local');
  if (updates && !/^https?:\/\/[^\s"\\]+$/.test(updates)) throw new Error('--updates wants the address of a manifest.json, such as ' + RELEASES + 'tidepool-cosmic-unicorn.json');
  if (args.includes('--hotspot-password') && !/^[\x21-\x7e]{8,63}$/.test(secret) || /["\\$]/.test(secret)) throw new Error('--hotspot-password wants 8 to 63 letters and digits without spaces, quotes, $ or \\');
  const [latitude, longitude] = place ? place.split(',').map(Number) : [NaN, NaN]; if (place && !(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) throw new Error('--place wants <latitude>,<longitude> in degrees, such as 52.5,13.4');
  if (matrix && send) throw new Error('Use the panel update entity for MatrixPortal OTA');
  fetch(); await gather(pem, gift, keyFile); const kb = n => (n / 1024).toFixed(0);
  const { out, bin, gz: plain } = build({ version: called, updates, ...(secret ? { hotspot_password: secret } : {}), ...(place ? { latitude: latitude.toFixed(1), longitude: longitude.toFixed(1) } : {}) }), to = join(dir, 'build');
  if (matrix) {
    const factory = readFileSync(join(out, 'firmware.factory.bin'));
    const issues = matrixProblems(factory, bin, called);
    if (issues.length) throw new Error(issues.join('\n'));
    if (pem) verifyMatrix(join(out, 'firmware.ota.bin'), keyFile);
    mkdirSync(to, {recursive:true});
    writeFileSync(join(to, name + '.factory.bin'), factory);
    writeFileSync(join(to, name + '.ota.bin'), bin);
    writeFileSync(join(to, name + '.json'), JSON.stringify(manifest(called, name + '.ota.bin', bin, 'ESP32-S3'), null, 2) + '\n');
    console.log(name, called, kb(bin.length), 'KB', pem ? 'signed' : 'unsigned');
    process.exit(0);
  }
  const gz = pem ? sign(plain, pem) : plain;
  if (pem && !signedProgram(gz, pem)) throw new Error('The signature that was just made is not right. Nothing was written to native/build.');
  const leaks = mustNotHold(bin); if (leaks.length) throw new Error(`The program holds what must not leave the house (${leaks.join(', ')}). Nothing was written to native/build.`); if (bin.length > FLASH - ROOM || gz.length > ROOM - SPARE) throw new Error(`Too big to update over Wi-Fi: the program is ${kb(bin.length)} of ${kb(FLASH - ROOM)} KB, an update ${kb(gz.length)} of ${kb(ROOM - SPARE)} KB. Choose fewer areas in native/pool.config.mjs.`);
  mkdirSync(to, { recursive: true }); cpSync(join(out, 'firmware.uf2'), join(to, name + '.uf2')); writeFileSync(join(to, name + '.bin.gz'), gz); writeFileSync(join(to, name + '.bin.gz.md5'), sumOf(gz) + '\n'); writeFileSync(join(to, name + '.json'), JSON.stringify(manifest(called, name + '.bin.gz', gz), null, 1) + '\n');
  const size = execFileSync(join(home, 'pio/packages/toolchain-rp2040-earlephilhower/bin/arm-none-eabi-size'), [join(out, 'firmware.elf')], { encoding: 'utf8' }).split('\n')[1].trim().split(/\s+/).map(Number);
  console.log(`native/build/${name}.uf2, version ${called}: program ${kb(bin.length)} of ${kb(FLASH - ROOM)} KB, an update ${kb(gz.length)} of ${kb(ROOM - SPARE)} KB, memory ${kb(size[1] + size[2])} of 256 KB`);
  console.log(pem ? `Updates are signed with the key ${publicHalf(pem).name}; ${gift ? 'the panel takes nothing else, also not over the local network' : 'the panel takes only signed ones from an update address, and unsigned ones over the local network (esphome upload), because this is not a gift'}.` : `Updates are NOT signed: there is no ${keyFile} (npm run esphome -- --new-key). Such a panel installs whatever its update address offers.`);
  if (gift) console.log(`For a gift: ${updates ? 'it looks for newer versions at ' + updates : 'it looks for newer versions nowhere (--no-updates)'}${place ? '' : '; without Home Assistant it has no night (--place <latitude>,<longitude>)'}${secret ? '; every panel with this program has that one hotspot password: write it on the card' : '; the panel makes the password of its hotspot itself and shows it on its LEDs'}${existsSync(join(root, 'private/leaks.txt')) ? '' : '; write your Wi-Fi name and password into private/leaks.txt and they are looked for in every build'}. Then: "Before giving it away" in native/README.md.`);
  if (send) { // The plain program first, with ESPHome's own tool. A panel that checks signatures refuses it, and only such a panel may be sent the signed file as it is: one that checks nothing would install it with its signature.
    const tell = { stdio: 'inherit' }, plain = () => execFileSync(program, ['upload', '--device', send, '--ota-port', '2040', '--file', join(out, 'firmware.bin')], tell), signed = () => execFileSync(join(home, 'venv/bin/python'), [join(root, 'scripts/native/send.py'), send, join(to, name + '.bin.gz')], tell);
    console.log(`Sending it to ${send}`); try { plain(); } catch { if (!pem) throw new Error(`The panel at ${send} did not take it.`); console.log('The panel did not take the plain program. Sending the signed update'); try { signed(); } catch { throw new Error(`The panel at ${send} did not take the signed update either. A panel only takes what the key in its own program signed: "Updates are" in Home Assistant and its log over USB name that key; this build was signed with ${publicHalf(pem).name}.`); } }
  }
} catch (e) { console.error(e.message); process.exit(1); }
