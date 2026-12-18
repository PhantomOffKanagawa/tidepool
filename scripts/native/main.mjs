// npm run native: what the C++ engine needs from the content in src/content -> native/gen/data.h, with a picture of every
// area as the panel shows it (native/gen/preview.png). The firmware itself is `npm run esphome`; the engine's own checks are test/native-host.test.mjs.
//   -- --check    only list behaviors, rules and floor layers that have a file in src/content but no function in C++, or the other way round
import { join } from 'node:path';
import { root } from '../build.mjs';
import { report, run } from './export.mjs';
import { buildHost, preview } from './preview.mjs';
const args = process.argv.slice(2);
try {
  if (args.includes('--check')) report();
  else { await run(); report(); buildHost(); await preview(join(root, 'native/gen/preview.png')); console.log('picture: native/gen/preview.png'); }
} catch (e) { console.error(e.message); process.exit(1); }
