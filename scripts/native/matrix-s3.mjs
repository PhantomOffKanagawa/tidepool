// Build the USB test firmware without changing the Cosmic Unicorn configuration.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../build.mjs';
import { ENGINE, HEADERS } from './esphome.mjs';
import { run } from './export.mjs';

const board = join(root, 'native/boards/matrix_portal_s3');
const engine = join(board, 'engine');
const src = join(root, 'native/src');
await run();
rmSync(engine, { recursive: true, force: true });
mkdirSync(engine);
// ESPHome includes all .h files from the directory in its main translation unit.
// Keep private engine headers local to their C++ sources.
for (const name of [...ENGINE, ...HEADERS, '../gen/data.h']) {
  const text = readFileSync(join(src, name), 'utf8').replace(/#include "(?:\.\.\/gen\/)?(\w+)\.h"/g, '#include "$1.inc"');
  writeFileSync(join(engine, name.split('/').pop().replace(/\.h$/, '.inc')), text);
}
cpSync(join(board,'adapter.h'),join(engine,'adapter.h'));
writeFileSync(join(engine,'adapter.cpp'),readFileSync(join(board,'adapter.cpp'),'utf8').replace('"pool_api.h"','"pool_api.inc"'));
const local = join(root, 'native/.tools/esphome/venv/bin/esphome');
execFileSync(existsSync(local) ? local : 'esphome', ['compile', join(board, 'panel.yaml')], { stdio: 'inherit' });

const out = join(root, 'native/build');
mkdirSync(out, {recursive: true});
const image = join(out, 'tidepool-matrix-portal-s3.factory.bin');
cpSync(join(board, '.esphome/build/tidepool-s3/build/firmware.factory.bin'), image);
console.log('USB test image:', image);
