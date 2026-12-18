// Content as files: which kinds are plain data (one .json each) and which are code, how a .json file is written, and where an animal's two
// files are. Used by everything that reads or writes src/content outside the page (gen-content, new, qa, the tests).
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Every folder of src/content. The order matters: later kinds refer to earlier ones. */
export const KINDS = ['patterns', 'foods', 'bodies', 'behaviors', 'species', 'plantTypes', 'plants', 'layers', 'looks', 'areas', 'relations', 'systems'];
/** Kinds that hold functions and so stay JavaScript: how a pattern places its marks and where a plant type can be nibbled. Every other kind
 *  is one .json file for each thing. */
export const CODE = ['patterns', 'plantTypes'];
export const isCode = kind => CODE.includes(kind);
/** An animal's looks are a second file beside its life: species/koi.json and species/koi.body.json. */
export const BODY = '.body.json';
const ending = kind => isCode(kind) ? '.js' : '.json';

/** The files of one kind, sorted: [{ id, file, path }]. Files that start with _ are shared helpers, *.body.json are bodies. */
export function filesOf(kind, at = root) {
  const dir = join(at, 'src/content', kind), end = ending(kind);
  return readdirSync(dir).filter(f => f.endsWith(end) && !f.endsWith(BODY) && !f.startsWith('_')).sort().map(f => ({ id: f.slice(0, -end.length), file: `${kind}/${f}`, path: join(dir, f) }));
}
/** The body files, sorted by animal: [{ id, file, path }]. */
export function bodyFiles(at = root) {
  const dir = join(at, 'src/content/species');
  return readdirSync(dir).filter(f => f.endsWith(BODY)).sort().map(f => ({ id: f.slice(0, -BODY.length), file: `species/${f}`, path: join(dir, f) }));
}
export const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
/** The animals that have no body file: [id]. Every animal needs one, because only that file says what it looks like. */
export function bodyless(at = root) { const have = new Set(bodyFiles(at).map(f => f.id)); return filesOf('species', at).filter(f => !have.has(f.id)).map(f => f.id); }
/** What to say about an animal without a body file: the file, what is missing and how to make it. */
export const noBody = id => `src/content/species/${id}.json: has no body file, so nothing says what it looks like. Missing: src/content/species/${id}.body.json. Make one from the animal it is most like: npm run new -- animal ${id} --from <animal> --area <area>`;

const flat = v => Array.isArray(v) ? `[${v.map(flat).join(', ')}]` : v && typeof v === 'object' ? (Object.keys(v).length ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${flat(x)}`).join(', ')} }` : '{}') : JSON.stringify(v);
const plain = x => !x || typeof x !== 'object' || (Array.isArray(x) && x.every(n => !n || typeof n !== 'object'));
/** Nothing inside it to break a line at: single values and lists of them only. */
const row = v => plain(v) || Object.values(v).every(plain);
/** A value as the text of a content file: one line for each entry at the top, and further in only where a line would get longer than `wide`
 *  letters. A row of plain settings stays on one line however long, so that one thing (a floor layer, a coloring, a field) is one line. */
export function format(v, pad = '', top = true, wide = 150) {
  const one = flat(v); if (!top && (row(v) || pad.length + one.length <= wide)) return one;
  const inner = pad + '  ', items = Array.isArray(v) ? v.map(x => format(x, inner, false, wide)) : Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${format(x, inner, false, wide)}`);
  return `${Array.isArray(v) ? '[' : '{'}\n${items.map(x => inner + x).join(',\n')}\n${pad}${Array.isArray(v) ? ']' : '}'}` + (top ? '\n' : '');
}
