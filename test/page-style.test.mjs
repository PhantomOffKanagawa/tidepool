// The pool page's stylesheet styles its controls. A static check, no browser: every class that src/index.html uses has a rule in
// src/styles.css, so do the kinds of control it is built of and the ids the panel cannot do without. It fails when another page's
// stylesheet has replaced src/styles.css (which happened once: every build after it shipped bare, unstyled controls).
// `STYLES=<file> node --test test/page-style.test.mjs` checks another stylesheet against the page, to prove that the check fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const html = readFileSync(at('src/index.html'), 'utf8');
const css = readFileSync(process.env.STYLES || at('src/styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const selectors = [...css.matchAll(/([^{}]+)\{/g)].map(m => m[1]).join(' ');
const has = re => re.test(selectors);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Controls the page cannot do without: the panel, the button that brings it back, the area chooser, pause.
const IDS = ['hud', 'bShow', 'sTheme', 'bPause'];
// The kinds of element the panel is built of.
const TAGS = ['header', 'details', 'summary', 'select', 'button', 'input', 'output', 'dialog'];

test('every class the pool page uses has a rule in its stylesheet', () => {
  const classes = new Set([...html.matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)));
  assert.ok(classes.size > 5, 'the page uses classes');
  const missing = [...classes].filter(c => !has(new RegExp(`\\.${esc(c)}(?![\\w-])`)));
  assert.deepEqual(missing, [], `src/styles.css has no rule for these classes of src/index.html: ${missing.join(', ')}`);
});

test('the panel, its controls and the kinds of control it is made of are styled', () => {
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
  for (const id of IDS) assert.ok(ids.has(id), `src/index.html has #${id}`);
  const missing = [...IDS.filter(id => !has(new RegExp(`#${esc(id)}(?![\\w-])`))).map(id => `#${id}`),
    ...TAGS.filter(t => !has(new RegExp(`(^|[\\s,>+~(])${t}(?![\\w-])`)))];
  assert.deepEqual(missing, [], `src/styles.css has no rule for: ${missing.join(', ')}`);
});
