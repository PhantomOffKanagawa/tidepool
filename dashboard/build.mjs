import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
await build({
  absWorkingDir: fileURLToPath(new URL('../', import.meta.url)),
  entryPoints: ['dashboard/card.js'], alias: { '@repo': '.' },
  bundle: true, minify: true, format: 'iife', outfile: 'native/build/tidepool-studio.js',
});
