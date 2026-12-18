// Every word of the site lives in site/text.md. This file reads it, checks it against the code that uses it, and renders it.
//
//   node site/text.mjs check     says what is wrong with site/text.md, by key; exit code 1 when anything is
//   node site/text.mjs keys      lists every key with where it is used
//
// The format is described at the top of site/text.md. In short: `## Page / Block` headings, then for each text `### key`, optional
// note lines that start with `> `, one empty line, and the text in plain Markdown (**bold**, *italic*, [link](address), `code`),
// with {placeholders} that the code fills in. Paragraphs are separated by one empty line.
//
// Where the code asks for a text:
//   in an HTML template   {{t:key}} inline, {{tp:key}} as paragraphs (<p> each), {{ta:key}} plain, for an attribute
//   in a script           t('key', { name: value }) plain text, th('key', {...}) HTML (from ./src/text.js in the browser, from here in the build),
//                         tp('key', {...}) HTML paragraphs (in the build only)
// The keys and the {placeholders} each use passes are read from the code itself, so the check knows what every text must contain.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const FILE = join(here, 'text.md');
const KEY = /^[a-z0-9][a-z0-9_.-]*$/, HOLE = /\{([a-z][a-z0-9_]*)\}/g;
/** Placeholders any text may use without the code passing them. */
const ALWAYS = new Set(['root']);

/* ---- the file ---- */

/** text.md as { head, sections: [{ title, entries: [{ key, notes: [..], body }] }] }. Throws with the line number on a malformed file. */
export function parse(src) {
  const lines = src.replace(/\r\n/g, '\n').split('\n'), doc = { head: [], sections: [] }; let sec = null, ent = null, i = 0;
  const fail = m => { throw new Error(`site/text.md line ${i + 1}: ${m}`); };
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith('## ')) { sec = { title: l.slice(3).trim(), entries: [] }; doc.sections.push(sec); ent = null; continue; }
    if (l.startsWith('### ')) {
      if (!sec) fail('a text before the first "## " heading');
      const key = l.slice(4).trim(); if (!KEY.test(key)) fail(`"${key}" is not a key: small letters, digits, dots, - and _`);
      ent = { key, notes: [], body: [], line: i + 1 }; sec.entries.push(ent); continue;
    }
    if (!sec) { doc.head.push(l); continue; }
    if (!ent) { if (l.trim()) fail(`text under "## ${sec.title}" before its first "### key"`); continue; }
    if (!ent.body.length && l.startsWith('> ')) { ent.notes.push(l.slice(2)); continue; }
    if (!ent.body.length && l === '>') { ent.notes.push(''); continue; }
    ent.body.push(l);
  }
  for (const s of doc.sections) for (const e of s.entries) { while (e.body.length && !e.body[0].trim()) e.body.shift(); while (e.body.length && !e.body.at(-1).trim()) e.body.pop(); e.body = e.body.join('\n'); }
  while (doc.head.length && !doc.head.at(-1).trim()) doc.head.pop();
  return doc;
}
/** The file again, in its one regular form: reading and writing a file in that form changes nothing. */
export function write(doc) {
  const out = [...doc.head, ''];
  for (const s of doc.sections) {
    out.push(`## ${s.title}`, '');
    for (const e of s.entries) { out.push(`### ${e.key}`, ...e.notes.map(n => n ? `> ${n}` : '>'), '', e.body, ''); }
  }
  return out.join('\n');
}
export const load = (file = FILE) => parse(readFileSync(file, 'utf8'));
/** key -> entry */
export function entries(doc) { const m = new Map(); for (const s of doc.sections) for (const e of s.entries) { e.section = s.title; m.set(e.key, e); } return m; }

/* ---- rendering ---- */
const escHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** One paragraph of plain Markdown as HTML; placeholders stay as they are. */
function inline(md) {
  const parts = []; let s = escHtml(md).replace(/\\([*`\[\]\\{}])/g, (_, c) => { parts.push(c === '{' ? '&#123;' : c === '}' ? '&#125;' : c); return `\u0000${parts.length - 1}\u0000`; });
  s = s.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${u}">${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => parts[n]);
}
function plainOf(md) {
  const kept = []; // escaped marks, set aside while the others are taken out
  return md.replace(/\\([*`\[\]\\{}])/g, (_, c) => { kept.push(c); return `\u0000${kept.length - 1}\u0000`; }).replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/\u0000(\d+)\u0000/g, (_, n) => kept[n]);
}
const paras = body => body.split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
/** An entry rendered: plain text, inline HTML, and HTML paragraphs; placeholders still in braces. */
export function render(body) { const ps = paras(body); return { plain: ps.map(plainOf).join('\n\n'), html: ps.map(inline).join(' '), paras: ps.map(p => `<p>${inline(p)}</p>`).join('') }; }
/** Fills {name} placeholders; in HTML the values are escaped unless they are given as { html: '...' }. */
export function fill(s, vars = {}, html = false) {
  return s.replace(HOLE, (m, k) => { if (!(k in vars)) return m; const v = vars[k]; return v && typeof v === 'object' && 'html' in v ? (html ? v.html : v.html.replace(/<[^>]*>/g, '')) : html ? escHtml(v) : String(v); });
}

/* ---- the code that uses the texts ---- */
const SOURCES = ['build.mjs', 'pwa.mjs', 'brand.mjs', 'src'];
const files = () => SOURCES.flatMap(function walk(p) { const a = join(here, p); return statSync(a).isDirectory() ? readdirSync(a).flatMap(f => walk(join(p, f))) : /\.(m?js|html)$/.test(p) ? [p] : []; });
let acorn, walker;
/** Every use of a text: { key, file, line, holes: Set of placeholders the code passes, how: 't' | 'th' | 'tp' | 'ta' }. */
export async function uses() {
  acorn ??= await import('acorn'); walker ??= await import('acorn-walk');
  const out = [];
  const markers = (s, file, line, base = new Set()) => { for (const m of s.matchAll(/\{\{(t|tp|ta):([a-z0-9_.-]+)\}\}/g)) out.push({ key: m[2], file, line, holes: new Set(base), how: m[1], fixed: true }); };
  for (const f of files()) {
    const src = readFileSync(join(here, f), 'utf8');
    if (f.endsWith('.html')) { src.split('\n').forEach((l, i) => markers(l, f, i + 1)); continue; }
    if (f === 'text.mjs') continue;
    const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    walker.full(ast, n => {
      if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && ['t', 'th', 'tp'].includes(n.callee.name) && n.arguments[0]?.type === 'Literal' && typeof n.arguments[0].value === 'string') {
        const o = n.arguments[1], holes = new Set();
        if (o?.type === 'ObjectExpression') for (const p of o.properties) if (p.key) holes.add(p.key.name ?? p.key.value);
        out.push({ key: n.arguments[0].value, file: f, line: n.loc.start.line, holes, how: n.callee.name });
      }
      if (n.type === 'Literal' && typeof n.value === 'string') markers(n.value, f, n.loc.start.line);
      if (n.type === 'TemplateLiteral') for (const q of n.quasis) markers(q.value.cooked ?? '', f, q.loc.start.line);
    });
  }
  return out;
}

/** What is wrong: { errors: [..], warnings: [..] }, each a sentence that names the key. */
export async function check(file = FILE) {
  const errors = [], warnings = [], src = readFileSync(file, 'utf8'); let doc;
  try { doc = parse(src); } catch (e) { return { errors: [e.message], warnings }; }
  if (write(doc) !== src) {
    const a = src.split('\n'), b = write(doc).split('\n'), i = a.findIndex((l, k) => l !== b[k]);
    errors.push(`site/text.md is not in its regular form from line ${i + 1}: expected ${JSON.stringify(b[i] ?? '(end of file)')}, found ${JSON.stringify(a[i] ?? '(end of file)')} (one empty line between the parts; notes right under the key)`);
  }
  const all = entries(doc), seen = new Map(), used = await uses();
  for (const s of doc.sections) for (const e of s.entries) { if (seen.has(e.key)) errors.push(`${e.key}: twice, at lines ${seen.get(e.key)} and ${e.line}`); seen.set(e.key, e.line); }
  const byKey = new Map(); for (const u of used) { if (!byKey.has(u.key)) byKey.set(u.key, []); byKey.get(u.key).push(u); }
  for (const [key, us] of byKey) {
    const e = all.get(key), where = us.map(u => `${u.file}:${u.line}`).join(', ');
    if (!e) { errors.push(`${key}: used in ${where} but missing from site/text.md`); continue; }
    if (!e.body.trim()) errors.push(`${key}: empty`);
    const has = new Set([...e.body.matchAll(HOLE)].map(m => m[1])), passed = new Set(us.flatMap(u => [...u.holes]));
    for (const u of us) for (const h of u.holes) if (!has.has(h)) errors.push(`${key}: {${h}} is missing from the text; ${u.file}:${u.line} fills it in`);
    for (const h of has) if (!passed.has(h) && !ALWAYS.has(h)) errors.push(`${key}: {${h}} is not filled in by the code (${where}); the code passes ${passed.size ? [...passed].map(x => `{${x}}`).join(' ') : 'nothing'}`);
    if (us.some(u => u.how === 't' || u.how === 'ta') && paras(e.body).length > 1) errors.push(`${key}: has paragraphs, but is shown as one line (${where})`);
    const fits = /fits\s+(\d+)/i.exec(e.notes.join(' '))?.[1], len = render(e.body).plain.replace(HOLE, 'xxxxxx').length;
    if (fits && len > +fits * 1.25) warnings.push(`${key}: ${len} characters, its note says it fits ${fits}`);
  }
  for (const [key, e] of all) if (!byKey.has(key)) errors.push(`${key} (line ${e.line}): not used anywhere; remove it, or the code lost it`);
  return { errors, warnings, doc, used };
}

/** The texts a set of source files use, rendered, for a bundle: { key: [plain, html, paras] }. */
export function forBundle(doc, used, inputs) {
  const all = entries(doc), want = new Set(used.filter(u => !u.fixed && inputs.some(p => p.endsWith(u.file))).map(u => u.key)), out = {};
  for (const k of want) { const r = render(all.get(k).body); out[k] = [r.plain, r.html]; }
  return out;
}

/* ---- checking a page: is every word on it from site/text.md? ---- */
/** What a page may show: every text's plain form as a pattern (placeholders match anything) and as plain words for fragments. */
export function corpus(doc) {
  const out = [];
  for (const [, e] of entries(doc)) for (const p of render(e.body).plain.split('\n\n')) out.push(p);
  return out;
}
const norm = s => s.replace(/\s+/g, ' ').trim();
/** Strips what may stand on a page without being a text: numbers, units, punctuation, file names, addresses and the given names. */
export function bare(s, names = []) {
  let r = ' ' + norm(s) + ' ';
  for (const n of [...names].sort((a, b) => b.length - a.length)) r = r.split(n).join(' ');
  return r.replace(/https?:\/\/\S+/g, ' ').replace(/[\w.-]+\.(uf2|txt|json|png|svg|mjs|js|html|bin\.gz)\b/g, ' ').replace(/\b(\d[\d.,]*\s*)(ppm|µg\/m³|°C|°F|mm|W|h|px|dBm|%)?/g, ' ')
    .replace(/(^|\s)(ppm|µg\/m³|°C|°F|mm|dBm|[A-D])(?=\s|$)/g, ' ').replace(/[^\p{L}]+/gu, ' ').trim();
}
/** The texts of a page that come from nowhere: each is a text node or an attribute's value. */
export function foreign(found, texts, names = []) {
  const pats = texts.map(p => { const parts = p.split(/\{[a-z][a-z0-9_]*\}/); return { p, re: parts.length > 1 ? new RegExp('^' + parts.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s\\S]+?') + '$') : null }; });
  return found.map(norm).filter(Boolean).filter(f => {
    if (!bare(f, names)) return false;
    return !pats.some(({ p, re }) => p.replace(/\s+/g, ' ').includes(f) || re?.test(f) || (re && p.split(/\{[a-z][a-z0-9_]*\}/).some(x => x.trim() && norm(x).includes(f))));
  });
}

/* ---- for the build, in node ---- */
let cache = null;
const texts = () => { if (!cache) { cache = new Map(); for (const [k, e] of entries(load())) cache.set(k, render(e.body)); } return cache; };
const get = k => { const r = texts().get(k); if (!r) throw new Error(`site/text.md has no text "${k}"`); return r; };
/** Plain text, placeholders filled. */
export const t = (k, vars) => fill(get(k).plain, vars);
/** Inline HTML, placeholders filled (escaped). */
export const th = (k, vars) => fill(get(k).html, vars, true);
/** HTML paragraphs, placeholders filled (escaped). */
export const tp = (k, vars) => fill(get(k).paras, vars, true);
/** A template's {{t:key}}, {{tp:key}} and {{ta:key}} in place, with {root} and the other placeholders given. */
export const place = (html, vars = {}) => html.replace(/\{\{(t|tp|ta):([a-z0-9_.-]+)\}\}/g, (_, how, k) => { const r = get(k); return how === 'ta' ? fill(r.plain, vars).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]) : fill(how === 'tp' ? r.paras : r.html, vars, true); });

/* ---- the command ---- */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2];
  if (cmd === 'check') {
    const { errors, warnings, doc } = await check();
    for (const w of warnings) console.warn('warning: ' + w);
    for (const e of errors) console.error(e);
    if (errors.length) process.exit(1);
    console.log(`site/text.md: ${[...entries(doc)].length} texts, all used, all placeholders in place${warnings.length ? `, ${warnings.length} warnings` : ''}.`);
  } else if (cmd === 'keys') {
    for (const u of await uses()) console.log(`${u.key}\t${relative(here, join(here, u.file))}:${u.line}`);
  } else { console.log('node site/text.mjs check | keys'); process.exit(cmd ? 1 : 0); }
}
