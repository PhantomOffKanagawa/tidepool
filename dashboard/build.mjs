import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { studioBundle } from './bundle.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = new URL('../native/build/', import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('tidepool-studio.js', out), await studioBundle(root));
