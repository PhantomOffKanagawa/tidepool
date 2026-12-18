// Bundles src/ into one self-contained index.html that opens by double-click and can be published as it is.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { genContent, genSchemas } from './gen-content.mjs';
import { bodyless, noBody } from './content.mjs';
export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Content files for the page: without what only people read (`note`, and the `help` of fields and rules), and as one line of text each, which
 *  is a good deal shorter than the same data written out. Node and the tests read the files as they are. */
const lean = v => Array.isArray(v) ? v.map(lean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'note' && k !== 'help').map(([k, x]) => [k, lean(x)])) : v;
export const contentData = { name: 'content-data', setup(b) { b.onLoad({ filter: /[\\/]src[\\/]content[\\/].*\.json$/ }, a => ({ contents: `export default JSON.parse(${JSON.stringify(JSON.stringify(lean(JSON.parse(readFileSync(a.path, 'utf8')))))});`, loader: 'js' })); } };
/** The finished page as text, without writing it. which: '' for the pool, 'qa' for the page with the quality checks (src/qa), which is never part of index.html. */
export async function renderPage(which = '') {
  genContent();
  const r = await build({ entryPoints: [join(root, 'src', which, 'main.js')], bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false, legalComments: 'none', logLevel: 'silent', plugins: [contentData] });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  return readFileSync(join(root, 'src', which, 'index.html'), 'utf8')
    .replace('/*STYLE*/', () => readFileSync(join(root, 'src', which, 'styles.css'), 'utf8'))
    .replace('/*SCRIPT*/', () => js);
}
/** Writes index.html. An animal without a body file would be missing from every pool without a word, so the build stops and says which. */
export async function bundle() { const none = bodyless(root); if (none.length) throw new Error(none.map(noBody).join('\n')); const html = await renderPage(); writeFileSync(join(root, 'index.html'), html); return html.length; }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // docs/schema is kept in step here, so that it is right after every build
  try { console.log(`index.html ${(await bundle() / 1024).toFixed(0)} KB`); await genSchemas(); } catch (e) { console.error(e.message); process.exit(1); }
}
