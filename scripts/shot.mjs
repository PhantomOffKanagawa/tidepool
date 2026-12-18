// Takes a screenshot of the pool in headless Chrome or Edge, and prints the page's console output, errors and frame rate.
//
//   npm run shot -- --area neon --size 1200x800 --pixels 78x78 --out neon.png
//
//   --area <id>       area to show                        --out <file.png>  where to save the picture
//   --pixels <WxH>    show it as a pixel panel            --wait <seconds>  let it run first (default 4)
//   --hash <tokens>   more address settings, e.g.         --eval <code>     print the value of an expression; window.app is the app
//                     "bones-co2-1800-fps"                --sw              draw without the graphics card
//   --size <WxH>      window size (default 1200x800)      --src             build src/ as it is now instead of using index.html
//   --url <address>   another page (default index.html)   --browser <path>  which browser to use (or set CHROME_PATH)
//
// Exits with 1 if the page threw an error. The short form, with code to evaluate in the EXPR environment variable:
//   node scripts/shot.mjs <url> [width] [height] [seconds] [out.png] [sw]
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fail = text => { console.error(text); process.exit(1); };
const size = (text, name) => { const m = /^(\d+)x(\d+)$/i.exec(text); if (!m) fail(`--${name} looks like 1200x800, got "${text}"`); return [+m[1], +m[2]]; };

for (const d of readdirSync(tmpdir())) if (d.startsWith('pool-shot-') && abandoned(join(tmpdir(), d))) remove(join(tmpdir(), d), 1);
const dir = mkdtempSync(join(tmpdir(), 'pool-shot-')); writeFileSync(join(dir, 'pid'), String(process.pid));
let browser, code = 0;
function cleanUp() { // also runs when something went wrong or Ctrl+C was pressed
  if (browser && browser.exitCode === null) { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', browser.pid, '/t', '/f'], { stdio: 'ignore' }); else browser.kill('SIGKILL'); }
  remove(dir, 50);
}
/** A second small process that closes the browser if this one is killed and can't: its input ends when we do. */
function guard() {
  const kill = process.platform === 'win32' ? `require('child_process').spawnSync('taskkill',['/pid','${browser.pid}','/t','/f'],{stdio:'ignore',windowsHide:true})` : `try{process.kill(${browser.pid},'SIGKILL')}catch{}`;
  const g = spawn(process.execPath, ['-e', `process.stdin.resume().on('end',()=>{if(require('fs').existsSync(${JSON.stringify(join(dir, 'pid'))})){${kill};require('fs').rmSync(${JSON.stringify(dir)},{recursive:true,force:true,maxRetries:20,retryDelay:100})}})`], { detached: true, windowsHide: true, stdio: ['pipe', 'ignore', 'ignore'] });
  g.on('error', () => {}); g.unref(); g.stdin.on('error', () => {}); g.stdin.unref();
}
function remove(path, tries) { while (tries--) { try { rmSync(path, { recursive: true, force: true }); return; } catch { if (tries) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100); } } } // Windows holds files for a moment after the browser closes
/** Left by a run that was killed before it could clean up. */
function abandoned(path) {
  try { const pid = +readFileSync(join(path, 'pid'), 'utf8'); if (!pid) return false; try { process.kill(pid, 0); return false; } catch (e) { return e.code === 'ESRCH'; } } catch { try { return Date.now() - statSync(path).mtimeMs > 36e5; } catch { return false; } }
}
process.on('exit', cleanUp); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1));

const o = await options();
try { await shoot(); } catch (e) { console.error(e.message); code = 1; }
process.exit(code);

async function options() {
  const args = process.argv.slice(2);
  if (args[0] && !args[0].startsWith('--')) { const [url, w = 1920, h = 1080, wait = 10, out, gpu] = args; return { url, w: +w, h: +h, wait: +wait, out, sw: gpu === 'sw', eval: process.env.EXPR, lenient: true }; }
  const str = { type: 'string' }, yes = { type: 'boolean' }; let v;
  try { v = parseArgs({ args, options: { area: str, pixels: str, hash: str, size: str, url: str, out: str, wait: str, eval: str, sw: yes, src: yes, browser: str } }).values; } catch (e) { fail(`${e.message}\nThe options are listed at the top of scripts/shot.mjs.`); }
  if (!(+(v.wait ?? 4) >= 0)) fail(`--wait is a number of seconds, got "${v.wait}"`);
  const [w, h] = size(v.size || '1200x800', 'size'), expr = v.eval || process.env.EXPR, tokens = [];
  if (v.area) tokens.push(v.area); if (v.pixels) { size(v.pixels, 'pixels'); tokens.push('pixel', v.pixels); } if (v.hash) tokens.push(v.hash.replace(/^#/, '')); if (expr) tokens.push('perf');
  let url = v.url || pathToFileURL(join(root, 'index.html')).href;
  if (v.src) { const { renderPage } = await import('./build.mjs'), file = join(dir, 'page.html'); try { writeFileSync(file, await renderPage()); } catch (e) { fail(e.message); } url = pathToFileURL(file).href; }
  if (tokens.length) url += (url.includes('#') ? '-' : '#') + tokens.join('-');
  return { url, w, h, wait: +(v.wait ?? 4), out: v.out, sw: v.sw, eval: expr, browser: v.browser };
}

function findBrowser() {
  if (o.browser || process.env.CHROME_PATH) return o.browser || process.env.CHROME_PATH;
  const { ProgramFiles: a = 'C:/Program Files', 'ProgramFiles(x86)': b = 'C:/Program Files (x86)', LOCALAPPDATA: c = '' } = process.env;
  const places = [...[a, b, c].flatMap(d => [join(d, 'Google/Chrome/Application/chrome.exe')]), ...[b, a].map(d => join(d, 'Microsoft/Edge/Application/msedge.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/microsoft-edge'];
  const found = places.find(p => existsSync(p)); if (!found) throw new Error('No Chrome or Edge found. Give its path with --browser or CHROME_PATH.'); return found;
}

async function shoot() {
  const flags = ['--headless=new', `--user-data-dir=${join(dir, 'profile')}`, `--window-size=${o.w},${o.h}`, '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check', ...(o.sw ? ['--disable-gpu'] : []), 'about:blank'];
  browser = spawn(findBrowser(), flags, { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  if (browser.pid) guard();
  const [, , , to, from] = browser.stdio, waiting = new Map(); let id = 0, session, gone = '', text = '';
  const lost = why => { gone = gone || why; for (const [, no] of waiting.values()) no(new Error(gone)); waiting.clear(); };
  browser.on('error', e => lost(`Could not start the browser: ${e.message}`)); browser.on('exit', () => lost('The browser closed by itself.')); to.on('error', () => {}); from.on('error', () => {});
  const send = (method, params = {}) => new Promise((ok, no) => { if (gone) { no(new Error(gone)); return; } waiting.set(++id, [ok, no, method]); to.write(JSON.stringify({ id, method, params, sessionId: session }) + '\0'); });
  const receive = m => {
    if (waiting.has(m.id)) { const [ok, no, method] = waiting.get(m.id); waiting.delete(m.id); if (m.error) no(new Error(`${method}: ${m.error.message}`)); else ok(m.result); }
    if (m.method === 'Runtime.consoleAPICalled') console.log('console:', m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Runtime.exceptionThrown') { if (!o.lenient) code = 1; console.log('EXCEPTION:', JSON.stringify(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); }
  };
  from.setEncoding('utf8'); from.on('data', d => { const parts = (text + d).split('\0'); text = parts.pop(); for (const p of parts) receive(JSON.parse(p)); });
  const late = setTimeout(() => lost('The browser did not start within 60 seconds.'), 60000);
  let tab; while (!tab) { tab = (await send('Target.getTargets')).targetInfos.find(t => t.type === 'page'); if (!tab) await pause(.1); }
  session = (await send('Target.attachToTarget', { targetId: tab.targetId, flatten: true })).sessionId; clearTimeout(late);
  setTimeout(() => lost('The page stopped answering. If the graphics card is busy, try --sw.'), (o.wait + 120) * 1000).unref();
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: o.w, height: o.h, deviceScaleFactor: 1, mobile: false });
  const went = await send('Page.navigate', { url: o.url }); if (went.errorText) throw new Error(`Could not open ${o.url}: ${went.errorText}`);
  await pause(o.wait);
  const fps = await send('Runtime.evaluate', { awaitPromise: true, expression: 'new Promise(r=>{let n=0;const t=performance.now();(function f(){n++;const d=performance.now()-t;if(d<2000)requestAnimationFrame(f);else r(n/d*1000)})()})' });
  console.log('fps', fps.result?.value?.toFixed?.(1));
  if (o.eval) { const r = await send('Runtime.evaluate', { expression: o.eval, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails && !o.lenient) code = 1; console.log('eval', JSON.stringify(r.exceptionDetails ? r.exceptionDetails.exception?.description : r.result?.value ?? r)); }
  if (o.out) { const s = await send('Page.captureScreenshot', { format: 'png' }), file = resolve(o.out); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, Buffer.from(s.data, 'base64')); if (!o.lenient) console.log('saved', file); }
  const closed = new Promise(r => browser.once('exit', r)); session = undefined; send('Browser.close').catch(() => {}); await Promise.race([closed, pause(3)]);
}
function pause(seconds) { return new Promise(r => setTimeout(r, seconds * 1000)); }
