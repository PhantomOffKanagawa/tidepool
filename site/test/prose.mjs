// Helper of text.test.mjs: string literals in the site's own scripts that read like words for people, outside t() and th().
import { parse } from 'acorn';
import { full } from 'acorn-walk';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('..', import.meta.url));
const FILES = ['build.mjs', 'pwa.mjs', 'brand.mjs', ...(function walk(d) { return readdirSync(join(site, d)).flatMap(f => statSync(join(site, d, f)).isDirectory() ? walk(join(d, f)) : /\.m?js$/.test(f) && f !== 'text.js' ? [join(d, f)] : []); })('src')];
/** Reads like words: after markup, CSS and code are taken away, two words in a row, or one capitalised word. */
export const wordy = s => {
  const v = s.replace(/<[^>]*>/g, ' ').replace(/\$\{\}/g, ' ').replace(/[\w-]+\s*:\s*[^;"]+;?/g, ' ').replace(/https?:\S+/g, ' ');
  if (/[{};=]|=>|\(\)|^\s*[.#\[]/.test(v)) return false;
  return /\b[A-Za-z][a-z’']{1,}[,.:;]?\s+[a-z’']{2,}\b/.test(v) || /^\s*[A-Z][a-z]{2,}[.…!?]?\s*$/.test(v);
};
export async function prose() {
  const out = [];
  for (const f of FILES) {
    const src = readFileSync(join(site, f), 'utf8'), ast = parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true }), skip = new Set();
    full(ast, n => {
      if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && ['t', 'th', 'tp'].includes(n.callee.name)) skip.add(n.arguments[0]);
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && /^(querySelector(All)?|matchMedia|addEventListener|removeEventListener|getContext|createElement|setAttribute|getAttribute|toggle|add|remove|contains|setProperty|closest|getElementById)$/.test(n.callee.property.name)) for (const a of n.arguments) skip.add(a);
      if (n.type === 'ImportDeclaration' || n.type === 'ExportNamedDeclaration' && n.source) skip.add(n.source);
    });
    full(ast, n => {
      if (skip.has(n)) return;
      const v = n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateLiteral' ? n.quasis.map(q => q.value.cooked).join('${}') : null;
      if (v !== null && wordy(v)) out.push(`${f}:${n.loc.start.line}: ${JSON.stringify(v).slice(0, 120)}`);
    });
  }
  return out;
}
