// Builds Tidepool's public site, all of it self-contained (nothing is loaded from the network when a page is opened):
//
//   site/index.html      the welcome page on its own, with links into site/dist/ (for looking at it locally)
//   site/dist/           the site for GitHub Pages, with relative links, so it works under any base path such as /tidepool/:
//     index.html           the pool: the repository's page (scripts/build.mjs), plus what an installable app needs and a quiet link to welcome/
//     welcome/             the welcome page and overview
//     install/             how to put Tidepool on a panel, with Wi-Fi over USB (Improv)
//     qa/                  the quality checks, read-only: notes stay in the visitor's browser
//     manifest.webmanifest, sw.js, icons/, NOTICES.txt
//
//   node site/build.mjs [--root <dir>] [--downloads <address>]
//     --root       another copy of the repository to build from (for example a snapshot while the engine is being changed); normally this one
//     --downloads  where the firmware files are published: a board's file is <address><file>, such as tidepool-cosmic-unicorn.uf2.
//                  By default the latest GitHub release of PhantomOffKanagawa/tidepool; empty: no download links.
//                  Without it the install page says that the download will be there.
// Building the pool and the checks runs the repository's own page build of the root (it brings src/content/index.js up to date there).
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { SAFE, head, icons, manifest, tail, worker, png } from './pwa.mjs';
import { BRAND, WORD, ICONS, MARKS, brandCss, lockup, markPixels, markSvg } from './brand.mjs';
import { boards } from './src/install/boards.mjs';
import { check, forBundle, place, t, th } from './text.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const { values: o } = parseArgs({ options: { root: { type: 'string', default: join(here, '..') }, downloads: { type: 'string', default: 'https://github.com/PhantomOffKanagawa/tidepool/releases/latest/download/' }, out: { type: 'string', default: join(here, 'dist') }, address: { type: 'string', default: 'https://phantomoffkanagawa.github.io/tidepool/' } } });
const root = resolve(o.root), dist = resolve(o.out), src = join(here, 'src');

/* ---- the words: site/text.md, checked against the code before anything is built ---- */
const words = await check();
for (const w of words.warnings) console.warn('site/text.md: ' + w);
if (words.errors.length) { console.error('site/text.md is not ready to build:\n  ' + words.errors.join('\n  ') + '\n(node site/text.mjs check says the same)'); process.exit(1); }

/** Content files without what only people read, as in scripts/build.mjs. */
const lean = v => Array.isArray(v) ? v.map(lean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'note' && k !== 'help').map(([k, x]) => [k, lean(x)])) : v;
const contentData = { name: 'content-data', setup(b) { b.onLoad({ filter: /[\\/]src[\\/]content[\\/].*\.json$/ }, a => ({ contents: `export default JSON.parse(${JSON.stringify(JSON.stringify(lean(JSON.parse(readFileSync(a.path, 'utf8')))))});`, loader: 'js' })); } };
/** `@repo/...` is a file of the chosen root. */
const repoRoot = { name: 'repo-root', setup(b) { b.onResolve({ filter: /^@repo\// }, a => ({ path: join(root, a.path.slice(6)) })); } };
async function bundle(entry) {
  // The texts its scripts use go in as __TEXT__ (src/text.js); which ones, a first pass over the same files says.
  const opts = { entryPoints: [entry], bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false, minify: true, legalComments: 'none', logLevel: 'warning', metafile: true, plugins: [repoRoot, contentData] };
  const first = await build({ ...opts, minify: false });
  const r = await build({ ...opts, define: { __TEXT__: JSON.stringify(forBundle(words.doc, words.used, Object.keys(first.metafile.inputs))) } });
  return { js: r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), inputs: Object.keys(r.metafile.inputs) };
}
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** A page from its template: {{root}} is the way to the site's root, {{head}} and {{tail}} what an installable app needs. */
const page = (template, css, js, { up, pwa, more = {} }) => {
  let html = place(readFileSync(template, 'utf8'), { root: up }); for (const [k, v] of Object.entries(more)) html = html.replaceAll(`{{${k}}}`, () => v);
  return html.replaceAll('{{brand}}', () => lockup()).replaceAll('{{root}}', up).replace('{{head}}', pwa ? head(up) : '').replace('{{tail}}', pwa ? tail(up) : '').replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => js);
};
/** Puts the app's tags into a page that was made elsewhere. */
const withApp = (html, up, extra = '') => { const h = html.indexOf('</head>'), b = html.lastIndexOf('</body>'); return html.slice(0, h) + head(up) + html.slice(h, b) + extra + tail(up) + html.slice(b); };

/* ---- the welcome page ---- */
const css = readFileSync(join(src, 'styles.css'), 'utf8') + brandCss, welcome = await bundle(join(src, 'main.js'));
writeFileSync(join(here, 'index.html'), page(join(src, 'index.html'), css, welcome.js, { up: 'dist/', pwa: false, more: { mark: markSvg(BRAND) } }));

/* ---- the install page ---- */
const usb = `<div class="usb"><div class="usb-row"><improv-wifi-serial-launch-button><button slot="activate" class="btn">${th('usb.connect')}</button><p slot="unsupported">${th('usb.unsupported')}</p></improv-wifi-serial-launch-button><button type="button" class="btn ghost log-open" hidden>${th('log.show')}</button></div>
  <section class="log" hidden aria-label="${esc(t('log.label'))}"><div class="log-bar"><span class="log-state" role="status">${th('log.idle')}</span><span class="log-tools"><button type="button" data-do="pause">${th('log.pause')}</button><button type="button" data-do="clear">${th('log.clear')}</button><button type="button" data-do="copy">${th('log.copy')}</button><button type="button" data-do="save">${th('log.save')}</button><button type="button" data-do="close">${th('log.close')}</button></span></div><pre class="log-lines" tabindex="0"></pre></section>
  <p class="note">${th('usb.note')}</p><output aria-live="polite"></output></div>`;
const settingsBox = `<div class="usb settings"><div class="usb-row"><button type="button" class="btn settings-open">${th('set.open')}</button><button type="button" class="btn ghost settings-again" hidden>${th('set.again')}</button></div><p class="settings-state note" role="status">${th('set.first')}</p><div class="settings-list"></div></div>`;
const download = b => o.downloads ? `<a class="download" href="${esc(o.downloads + b.file)}" download>${th('install.download', { file: b.file })}</a>` : `<span class="download missing" aria-disabled="true">${esc(b.file)}</span> ${th('install.download.missing')}`;
const guide = b => `<section class="board" id="${b.id}"><h2>${esc(b.name)}</h2><p class="about">${esc(b.about)}</p>
  ${b.steps.map((s, i) => `<div class="step" data-n="${String(i + 1).padStart(2, '0')}"><div><h3>${esc(s.title)}</h3>${s.html.replace('{{download}}', () => download(b)).replace('{{wifi}}', () => usb).replace('{{settings}}', () => settingsBox)}${s.figure || ''}</div></div>`).join('\n')}
  <div class="step" data-n="··"><div><h3>${th('keys.title')}</h3><dl class="keys">${b.keys.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${b.erase}</div></div></section>`;
const install = await bundle(join(src, 'install', 'install.js')), installCss = css + readFileSync(join(src, 'install', 'install.css'), 'utf8');
const installPage = up => page(join(src, 'install', 'index.html'), installCss, install.js, { up, pwa: true, more: {
  boards: boards.map((b, i) => `<a role="listitem" href="#${b.id}"${i ? '' : ' aria-current="true"'}><b>${esc(b.name)}</b><small>${esc(b.about)}</small></a>`).join('') + `<p class="more">${th('install.more')}</p>`,
  guides: boards.map(guide).join('\n') } });

/* ---- notices for the code of others in the install page ---- */
const packages = [...new Set(install.inputs.map(p => /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(p)?.[1]).filter(Boolean))].sort();
const notices = ['Tidepool: notices for code by others in this site.', 'The install page bundles these packages; each is under the license that follows its name.', '',
  ...packages.map(n => { const d = join(here, 'node_modules', n), pkg = JSON.parse(readFileSync(join(d, 'package.json'), 'utf8')), lic = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license'].map(f => join(d, f)).find(existsSync);
    return `==== ${n} ${pkg.version} (${pkg.license}) ====\n\n${lic ? readFileSync(lic, 'utf8').trim() : 'License: ' + pkg.license}\n`; })].join('\n');

/* ---- the pool and the checks, from the repository's own build ---- */
const { renderPage } = await import(pathToFileURL(join(root, 'scripts', 'build.mjs')).href);
const about = `<script>(()=>{const h=document.getElementById('hud');if(!h)return;const p=document.createElement('p');p.style.cssText='padding:10px 16px 14px;border-top:1px solid var(--line);font-size:12px';p.innerHTML=${JSON.stringify(`<a href="welcome/" style="color:var(--soft)">${th('app.about')}</a>`).replace(/</g, '\\u003c')};h.append(p)})()</script>`;
// The CO2 slider's tooltip in the repository's page (src/index.html) is reworded here until it is changed there; once it is, this does nothing.
const pool = withApp((await renderPage('')).replace('content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,viewport-fit=cover"').replace('</head>', () => SAFE + '</head>').replace('title="Stale air makes fish pale and slow"', () => `title="${esc(t('app.co2'))}"`), '', about);
let qa = await renderPage('qa'); const qh = qa.indexOf('</head>'); qa = withApp(qa.slice(0, qh) + '<script>window.QA_STATIC=1</script>' + qa.slice(qh), '../');

/* ---- the brand sheet: every candidate mark at the sizes it is used, on dark and on light (brand/, not in the app's cache) ---- */
function brandSheet() {
  const out = {}, sizes = [16, 32, 64, 512];
  const pngs = id => { for (const z of sizes) out[`brand/${id}-${z}.png`] = png(z, z, markPixels(id, z, { inner: z <= 16 ? 1.06 : z <= 32 ? 1 : .9 })); out[`brand/${id}-maskable.png`] = png(512, 512, markPixels(id, 512, { full: true, inner: .7 })); };
  const iconRow = (id, bg) => `<div class="icons ${bg}">${sizes.map(z => `<figure><img src="${id}-${z}.png" width="${z}" height="${z}" alt=""><figcaption>${z === 512 ? th('brand.half', { n: z }) : z}</figcaption></figure>`).join('')}<figure><img class="mask" src="${id}-maskable.png" width="96" height="96" alt=""><figcaption>${th('brand.masked')}</figcaption></figure></div>`;
  const tab = id => `<div class="tabbar"><span class="tab"><img src="${id}-16.png" width="16" height="16" alt="">${th('name')}</span><span class="tab dim"><img src="${id}-16.png" width="16" height="16" alt="">${th('brand.tab')}</span></div>`;
  const words = (id, bg) => `<div class="lock ${bg}"><span class="big">${lockup(id)}</span><span class="hero-size">${lockup(id)}</span><span class="head-size">${lockup(id)}</span></div>`;
  const options = Object.entries(ICONS).map(([id, m]) => { pngs(id); return `<section${id === BRAND ? ' class="chosen"' : ''}><h2>${esc(m.name)}${id === BRAND ? ` <small>${th('brand.inuse')}</small>` : ''}</h2><p>${esc(m.about)}</p>${iconRow(id, 'dark')}${tab(id)}<p class="code">${th('brand.code.icon', { id })}</p></section>`; }).join('');
  const earlier = Object.entries(MARKS).map(([id, m]) => { pngs(id); return `<section${id === BRAND ? ' class="chosen"' : ''}><h2>${esc(m.name)}${id === BRAND ? ` <small>${th('brand.inuse')}</small>` : ''}</h2><p>${esc(m.about)}</p>${words(id, 'dark')}${iconRow(id, 'dark')}<p class="code">${th('brand.code.mark', { id })}</p></section>`; }).join('');
  out['brand/index.html'] = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${th('brand.title')}</title><link rel="icon" href="../icons/icon.svg">
<style>${css.match(/:root\{[^}]*\}/)[0]}body{margin:0;background:var(--ground);color:var(--text);font:15px/1.5 var(--sans);padding:24px clamp(16px,4vw,48px)}${brandCss}
h1{font-size:22px}h3{font-size:16px;margin:36px 0 0;color:var(--soft)}section{border-top:1px solid var(--line);padding:18px 0}section.chosen h2 small{font:600 11px var(--mono);color:var(--accent);margin-left:8px;letter-spacing:.1em;text-transform:uppercase}
h2{font-size:18px;margin:0 0 4px}p{margin:0 0 12px;color:var(--soft);max-width:66ch}.code{font:12px var(--mono);color:var(--faint)}
.icons{display:flex;flex-wrap:wrap;align-items:flex-end;gap:18px;padding:14px;border-radius:10px;margin-bottom:8px}.icons img{display:block;max-width:100%;height:auto}.icons img[width="512"]{width:min(256px,50vw)}
.mask{border-radius:50%}figure{margin:0}figcaption{font:11px var(--mono);color:var(--faint);margin-top:4px}
.dark{background:#040c0e;border:1px solid var(--line)}.light{background:#f4f1ea;--text:#132024}
.tabbar{display:flex;gap:2px;padding:6px 8px 0;background:#dfe3e8;border-radius:10px 10px 0 0;margin-bottom:8px;max-width:520px}.tab{display:flex;align-items:center;gap:8px;padding:7px 14px;font:13px var(--sans);color:#1f2328;background:#fff;border-radius:8px 8px 0 0;min-width:150px}.tab.dim{background:none;color:#555}
.lock{padding:22px;border-radius:10px;margin-bottom:8px;display:flex;flex-wrap:wrap;align-items:flex-end;gap:28px}.big{font-size:44px}.hero-size{font-size:20px}.head-size{font-size:16px}</style></head><body><h1>${th('brand.title')}</h1>
<section class="chosen"><h2>${th('brand.logo.title')} <small>${th('brand.inuse')}</small></h2><p>${th('brand.logo.about')}</p>${words(WORD, 'dark')}${words(WORD, 'light')}${iconRow(BRAND, 'dark')}${tab(BRAND)}</section>
<section><h2>${th('brand.plain.title')}</h2>${words(null, 'dark')}</section>
<h3>${th('brand.icons.title')}</h3><p>${th('brand.icons.about')}</p>${options}
<h3>${th('brand.marks.title')}</h3>${earlier}</body></html>`;
  return out;
}

/* ---- write the site ---- */
/** What a chat or a social site shows for a link to a page: its title, its description and the site's picture (src/social.png, 1200 x 630).
 *  They want whole addresses, so the site's own address is an option (--address). */
const shared = (html, path) => {
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? esc(t('name')), about = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '', at = o.address.replace(/\/?$/, '/');
  const tags = [['og:type', 'website'], ['og:site_name', esc(t('name'))], ['og:title', title], ['og:description', about], ['og:url', at + path], ['og:image', at + 'social.png'], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', esc(t('social.alt'))]].filter(([, v]) => v).map(([k, v]) => `<meta property="${k}" content="${v}">`).join('');
  return html.replace('</head>', () => `${tags}<meta name="twitter:card" content="summary_large_image"></head>`);
};
rmSync(dist, { recursive: true, force: true });
const studio = await build({ entryPoints: [join(root,'dashboard/card.js')], bundle: true, format: 'iife', minify: true, write: false, plugins: [repoRoot] });
const demo = readFileSync(join(root,'dashboard/preview.html'),'utf8').replace('../native/build/tidepool-studio.js','./tidepool-studio.js');
const files = { 'studio/index.html': demo, 'studio/tidepool-studio.js': studio.outputFiles[0].contents, 'index.html': shared(pool, ''), 'welcome/index.html': shared(page(join(src, 'index.html'), css, welcome.js, { up: '../', pwa: true, more: { mark: markSvg(BRAND) } }), 'welcome/'), 'install/index.html': shared(installPage('../'), 'install/'), 'qa/index.html': shared(qa, 'qa/'), 'social.png': readFileSync(join(src, 'social.png')),
  'manifest.webmanifest': manifest(), 'NOTICES.txt': notices, ...icons(), ...brandSheet(),
  // GitHub Pages: no Jekyll, and a page for addresses that are not there, which finds the site's root by itself (it may be served at /<name>/).
  '.nojekyll': '', '404.html': `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${th('lost.title')}</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:8px;background:#040c0e;color:#e8eaed;font:16px/1.5 sans-serif;text-align:center}a{color:#7fe0ec}</style></head><body><p>${th('lost.text')}</p><p><a id="home" href="/">${th('lost.home')}</a> · <a id="welcome" href="/welcome/">${th('lost.about')}</a></p><script>const b=location.hostname.endsWith('github.io')?'/'+location.pathname.split('/')[1]+'/':'/';document.getElementById('home').href=b;document.getElementById('welcome').href=b+'welcome/'</script></body></html>` };
const hash = createHash('sha256'); for (const [k, v] of Object.entries(files).sort()) hash.update(k).update(v);
const version = hash.digest('hex').slice(0, 12), cached = ['./', 'welcome/', 'install/', 'studio/index.html', 'studio/tidepool-studio.js', 'qa/', 'manifest.webmanifest', ...Object.keys(files).filter(f => f.startsWith('icons/'))];
files['sw.js'] = worker(version, cached);
for (const [name, data] of Object.entries(files)) { const at = join(dist, name); mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, data); }
const kb = n => (n / 1024).toFixed(0) + ' KB';
console.log(`from ${root}, version ${version}\n` + Object.entries(files).filter(([n]) => n.endsWith('.html')).map(([n, v]) => `  ${n.padEnd(20)} ${kb(v.length)}`).join('\n') + `\n  site/index.html      ${kb(readFileSync(join(here, 'index.html')).length)}\n  bundled into install/: ${packages.join(', ')}`);
