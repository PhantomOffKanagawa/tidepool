// The content files as written, before the registries fill in defaults: [{ kind, file, id, def }]. Plain data is read from its .json file,
// code is imported.
import { pathToFileURL } from 'node:url';
import { KINDS, bodyFiles, filesOf, isCode, readJson } from '../../scripts/content.mjs';
export const raw = [];
for (const kind of KINDS) for (const f of filesOf(kind)) raw.push({ kind, file: f.file, id: f.id, def: isCode(kind) ? (await import(pathToFileURL(f.path).href)).default : readJson(f.path) });
export const rawOf = kind => raw.filter(r => r.kind === kind);
/** The body files: [{ file, id, def }]. */
export const bodies = bodyFiles().map(f => ({ file: f.file, id: f.id, def: readJson(f.path) }));
export { KINDS, isCode };
