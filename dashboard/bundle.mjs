import { build } from 'esbuild';

// Both the Marketplace release and the interactive Pages demo use these exact bytes.
export async function studioBundle(root) {
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['dashboard/card.js'], alias: { '@repo': '.' },
    bundle: true, minify: true, format: 'iife', write: false,
  });
  return result.outputFiles[0].contents;
}
