// The site's words: site/text.md is in its one regular form, every key the code asks for is there with its placeholders, and the built
// pages show no word that does not come from it (numbers, units, file names, addresses and the names of areas and animals, which come
// from the repository's content, excepted). The words that scripts write while a page runs are checked in a browser by the same rule
// (foreign() in site/text.mjs); this file checks the pages as built. Run after `node site/build.mjs`: node --test site/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FILE, check, corpus, foreign, load, parse, render, write } from '../text.mjs';
import { prose } from './prose.mjs';

const site = fileURLToPath(new URL('..', import.meta.url)), repo = join(site, '..');

test('text.md reads and writes back unchanged', () => {
  const src = readFileSync(FILE, 'utf8');
  assert.equal(write(parse(src)), src);
});

test('every text the code asks for is there, with its placeholders, and none is left over', async () => {
  const { errors } = await check();
  assert.deepEqual(errors, []);
});

test('a lost placeholder, a missing key, an unknown key and a broken layout are each named', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tidepool-text-')), src = readFileSync(FILE, 'utf8'), at = join(dir, 'text.md');
  const errs = async s => { writeFileSync(at, s); return (await check(at)).errors.join('\n'); };
  assert.match(await errs(src.replace('Another sea, now showing {area}', 'Another sea')), /hero\.another\.now: \{area\} is missing/);
  assert.match(await errs(src.replace('Another sea, now showing {area}', 'Another sea, now showing {place}')), /hero\.another\.now: \{place\} is not filled in/);
  assert.match(await errs(src.replace(/### usb\.done\n\n[^\n]*\n\n/, '')), /usb\.done: used in .* but missing/);
  assert.match(await errs(src + '### no.such.key\n\nWords.\n'), /no\.such\.key .*not used anywhere/);
  assert.match(await errs(src.replace('### usb.done\n\n', '### usb.done\n')), /not in its regular form/);
  assert.match(await errs(src.replace('### usb.done', '### Usb Done')), /not a key/);
});

test('Markdown in a text: bold, italic, links, code and escapes', () => {
  const r = render('**Bold** and *it*, [a link]({root}x/) and `code`, \\*not\\* and \\{kept\\}.\n\nTwo');
  assert.equal(r.html, '<b>Bold</b> and <i>it</i>, <a href="{root}x/">a link</a> and <code>code</code>, *not* and &#123;kept&#125;. Two');
  assert.equal(r.plain, 'Bold and it, a link and code, *not* and {kept}.\n\nTwo');
  assert.equal(r.paras, '<p><b>Bold</b> and <i>it</i>, <a href="{root}x/">a link</a> and <code>code</code>, *not* and &#123;kept&#125;.</p><p>Two</p>');
});

/** Text nodes and the attributes people see or hear, from a page as built (scripts, styles and drawings' shapes left out). */
function seen(html) {
  const dec = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&thinsp;/g, ' ').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  const out = [];
  for (const m of body.matchAll(/<(\/?[!a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g)) {
    if (m[3]) { out.push(dec(m[3])); continue; }
    if (/^[/!]/.test(m[1])) continue;
    const attrs = Object.fromEntries([...(m[2] || '').matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(a => [a[1], a[2] ?? '']));
    for (const k of ['alt', 'title', 'aria-label', 'placeholder']) if (attrs[k]) out.push(dec(attrs[k]));
    if (m[1] === 'meta' && /description|apple-mobile-web-app-title/.test(attrs.name ?? '')) out.push(dec(attrs.content));
  }
  return out;
}
/** The names of areas and animals, from the repository's content. */
const names = () => ['areas', 'species'].flatMap(d => readdirSync(join(repo, 'src', 'content', d)).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(repo, 'src', 'content', d, f), 'utf8')).name).filter(Boolean));

test('the built pages show only words from text.md', { skip: !existsSync(join(site, 'dist', 'welcome', 'index.html')) && 'build the site first: node site/build.mjs' }, () => {
  const texts = corpus(load()), known = names(), bad = {};
  for (const page of ['welcome/index.html', 'install/index.html', 'brand/index.html', '404.html', 'manifest.webmanifest']) {
    const raw = readFileSync(join(site, 'dist', page), 'utf8');
    const found = page.endsWith('.webmanifest') ? (({ name, short_name, description }) => [name, short_name, description])(JSON.parse(raw)) : seen(raw);
    const f = foreign(found, texts, known); if (f.length) bad[page] = f;
  }
  // The pool page and the checks are the repository's own pages; of them only what this site adds is checked.
  const pool = readFileSync(join(site, 'dist', 'index.html'), 'utf8'), about = /p\.innerHTML=("(?:[^"\\]|\\.)*")/.exec(pool)?.[1];
  assert.ok(about, 'the link to the welcome page in the pool page'); const f = foreign(seen(JSON.parse(about)), texts, known); if (f.length) bad['index.html (added)'] = f;
  assert.deepEqual(bad, {});
});

// What the scanner finds that is not for visitors: the build's own messages, class names, the letters the logo is drawn from, and the
// words the settings code uses between its parts (never shown: settings.js shows its texts from text.md in their place).
const NOT_WORDS = [/^build\.mjs:\d+: "(site\/text\.md is not ready|\\n\(node site|Old names|\\n  site\/index)/, /^src\/install\/boards\.mjs:\d+: "(hi small|led hi)"$/, /^brand\.mjs:\d+: "Tidepool"$/,
  /^src\/install\/serial\.js:\d+: "not connected"$/, /^src\/install\/settings\.js:\d+: "no answer"$/];
test('no words for people are written into the scripts', async () => {
  assert.deepEqual((await prose()).filter(l => !NOT_WORDS.some(r => r.test(l))), []);
});
