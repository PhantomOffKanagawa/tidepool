// npm run release: both sets of firmware files, built and checked, in native/build/release-<version>. It publishes nothing: the last lines say
// what to do with them (docs/UPDATES.md, "A release, step by step").
//   npm run release                              builds for panels that are given away (npm run esphome -- --gift), checks, copies
//   npm run release -- --place 52.5,13.4         words after -- go on to npm run esphome
//   npm run release -- --check                   builds nothing: checks the files that are in native/build
// The version is the one of package.json: raise it first (npm version patch --no-git-tag-version), because a panel takes whatever version the
// manifest names when it is not its own.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { root } from '../build.mjs';
import { BOARD, manifest, matrixProblems, verifyMatrix, FLASH, KEY, RELEASES, ROOM, SPARE, mustNotHold, programOf, publicHalf, signedProgram, version } from './esphome.mjs';

/** The names of each board’s files, as a panel and the install page ask for them. */
export function releaseNames(board = BOARD) {
  const name = 'tidepool-' + board.replace(/_/g, '-');
  if (board === 'matrix_portal_s3')
    return { usb: name + '.factory.bin', update: name + '.ota.bin', manifest: name + '.json' };
  return { usb: name + '.uf2', update: name + '.bin.gz', sum: name + '.bin.gz.md5', manifest: name + '.json' };
}

/** What is wrong with the files of a release in `dir`, as sentences; none: they can go out. `pem` is the key that has to have signed the update,
 *  `wanted` the version they have to be. Everything a panel would stumble over later is looked at here, while nothing is published yet. */
export function releaseProblems(dir, pem, wanted, names = releaseNames()) {
  const wrong = [], at = f => join(dir, f);
  for (const f of Object.values(names)) if (!existsSync(at(f))) wrong.push(`${f} is missing`);
  if (wrong.length) return wrong;
  const usb = readFileSync(at(names.usb)), update = readFileSync(at(names.update)); let manifest;
  try { manifest = JSON.parse(readFileSync(at(names.manifest), 'utf8')); } catch { return [`${names.manifest} is not JSON`]; }
  const build = manifest.builds?.[0], ota = build?.ota;
  if (manifest.version !== wanted) wrong.push(`${names.manifest} announces version ${manifest.version}, and package.json says ${wanted}`);
  if (!/^\d+\.\d+\.\d+$/.test(String(manifest.version))) wrong.push(`${manifest.version} is no version of three numbers`);
  if (build?.chipFamily !== 'RP2040') wrong.push(`${names.manifest} is not for this chip`);
  if (ota?.path !== names.update) wrong.push(`${names.manifest} names ${ota?.path} as the update, not ${names.update}: the panel looks for it beside the manifest`);
  if (readFileSync(at(names.sum), 'utf8').trim() !== createHash('md5').update(update).digest('hex')) wrong.push(`${names.sum} is not the checksum of ${names.update}: a panel that looks at GitHub would refuse the update`);
  if (ota?.md5 !== createHash('md5').update(update).digest('hex')) wrong.push(`${names.manifest} holds another checksum than ${names.update} has: they are not from the same build`);
  if (!pem) wrong.push('there is no key to check the signature with');
  else if (!signedProgram(update, pem)) wrong.push(`${names.update} is not signed with the key ${publicHalf(pem).name}: no panel that is out would take it`);
  if (update.length > ROOM - SPARE) wrong.push(`${names.update} has ${update.length >> 10} KB, and a panel has room for ${(ROOM - SPARE) >> 10}`);
  let program = null; try { program = gunzipSync(programOf(update)); } catch { wrong.push(`${names.update} does not unpack`); }
  if (program) {
    if (program.length > FLASH - ROOM) wrong.push(`the program has ${program.length >> 10} KB, and a panel has room for ${(FLASH - ROOM) >> 10}`);
    if (!program.includes(Buffer.from(wanted + '\0'))) wrong.push(`the program does not say that it is version ${wanted}`);
    const leaks = mustNotHold(program); if (leaks.length) wrong.push(`the program holds what must not leave the house (${leaks.join(', ')})`);
  }
  if (usb.length % 512 || usb.length < 512 || usb.readUInt32LE(0) !== 0x0A324655) wrong.push(`${names.usb} is no UF2 file`);
  return wrong;
}

if (import.meta.filename === process.argv[1]) try {
  const args = process.argv.slice(2), only = args.includes('--check'), more = args.filter(a => a !== '--check'), built = join(root, 'native/build'), names = releaseNames(), matrix = releaseNames('matrix_portal_s3'), files = [...Object.values(names), ...Object.values(matrix)], now = version();
  for (const no of ['--board', '--send', '--hotspot-password', '--no-updates', '--new-key', '--version']) if (more.includes(no)) throw new Error(`A release is not built with ${no}.`);
  if (!existsSync(KEY) && !more.includes('--key')) throw new Error(`A release is signed, and there is no ${KEY} (npm run esphome -- --new-key makes it, once).`);
  if (!only) for (const board of [BOARD, 'matrix_portal_s3']) {
    const r = spawnSync(process.execPath, [join(root, 'scripts/native/esphome.mjs'), '--gift', '--board', board, ...more], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error(`Could not build ${board}. No release was prepared.`);
  }
  const key = more.includes('--key') ? more[more.indexOf('--key') + 1] : KEY, wrong = releaseProblems(built, readFileSync(key, 'utf8'), now);
  const app = readFileSync(join(built, matrix.update));
  wrong.push(...matrixProblems(readFileSync(join(built, matrix.usb)), app, now));
  verifyMatrix(join(built, matrix.update), key);
  const expected = manifest(now, matrix.update, app, 'ESP32-S3');
  if (JSON.stringify(JSON.parse(readFileSync(join(built, matrix.manifest)))) !== JSON.stringify(expected)) wrong.push('Wrong MatrixPortal manifest');
  if (wrong.length) throw new Error(`These files are no release:\n- ${wrong.join('\n- ')}`);
  const to = join(built, 'release-' + now); mkdirSync(to, { recursive: true }); for (const f of files) cpSync(join(built, f), join(to, f));
  const sum = f => createHash('sha256').update(readFileSync(join(to, f))).digest('hex').slice(0, 16);
  console.log(`\nVersion ${now}, in native/build/release-${now}:`); for (const f of files) console.log(`  ${f.padEnd(34)} ${String(readFileSync(join(to, f)).length >> 10).padStart(5)} KB  sha256 ${sum(f)}...`);
  if (only) console.log('Checked as they are: whether they were built with --gift (a panel that takes nothing unsigned) is not in the files. npm run release without --check builds them so.');
  console.log('Local files only. GitHub publishes both boards and the card after release approval.');
  for (const target of [names, matrix]) console.log(`Update manifest: ${RELEASES}${target.manifest}`);
} catch (e) { console.error(e.message); process.exit(1); }
