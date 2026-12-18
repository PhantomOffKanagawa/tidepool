// npm run dev [-- --port 8123]: rebuilds index.html when anything in src/ changes and reloads the open page.
// If a build fails, the page keeps running and shows the error on top. Only this computer can reach the server.
import { createServer } from 'node:http';
import { watch, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderPage, root } from './build.mjs';
import { keepNotes, notes } from './qa.mjs';
import { tidy } from '../src/qa/settings.js';

const at = process.argv.indexOf('--port'), wanted = at > 0 ? +process.argv[at + 1] : +process.env.PORT || 8123;
const listeners = new Set();
let page = '', error = '', busy = false, again = false, timer;

async function rebuild() {
  if (busy) { again = true; return; }
  busy = true; const t = performance.now();
  try {
    const html = await renderPage(), changed = html !== page || error; page = html; error = '';
    if (changed) { writeFileSync(join(root, 'index.html'), page); console.log(`${new Date().toLocaleTimeString()}  built ${(page.length / 1024).toFixed(0)} KB in ${(performance.now() - t).toFixed(0)} ms`); tell('reload'); }
  } catch (e) { error = e.message; console.error(`\n${error}\n`); tell('problem', error); }
  busy = false; if (again) { again = false; rebuild(); }
}
const tell = (type, data = '') => { for (const r of listeners) send(r, type, data); };
const send = (res, type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);

// Runs in the page. Added only to what this server sends, never to index.html on disk.
function client() {
  const show = text => {
    let b = document.getElementById('dev-error'); if (!text) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('pre'); b.id = 'dev-error'; b.style.cssText = 'position:fixed;inset:auto 0 0 0;z-index:99999;margin:0;padding:14px 18px;max-height:50vh;overflow:auto;background:#2b0b0bf2;color:#ffd9d2;font:13px/1.45 ui-monospace,Consolas,monospace;white-space:pre-wrap;user-select:text'; document.documentElement.append(b); }
    b.textContent = text;
  };
  addEventListener('error', e => show(e.error && e.error.stack || e.message));
  addEventListener('unhandledrejection', e => show(e.reason && e.reason.stack || String(e.reason)));
  let lost = false; const s = new EventSource('/dev-events');
  s.addEventListener('reload', () => location.reload()); // the address, with its # settings, stays the same
  s.addEventListener('problem', e => show(JSON.parse(e.data)));
  s.onerror = () => { lost = true; }; s.onopen = () => { if (lost) location.reload(); }; // the server was restarted
}
const withClient = html => html.replace(/<head>/i, m => `${m}<script>(${client})()</script>`);

/** The page with the quality checks, made when it is asked for, and the notes that a person writes there (npm run qa -- notes). */
async function qa(req, res, path) {
  const own = [`127.0.0.1:${port}`, `localhost:${port}`]; if (!own.includes(req.headers.host)) throw new Error('Only for this computer');
  if (path === '/qa') { const html = withClient(await renderPage('qa')); res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(html); return; }
  const answer = list => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(list)); }; if (req.method === 'GET') { answer(notes()); return; }
  if (!own.some(h => req.headers.origin === 'http://' + h) || req.headers['content-type'] !== 'application/json') throw new Error('Only for the page itself');
  let text = ''; for await (const part of req) if ((text += part).length > 10000) throw new Error('Too long');
  const { run = {}, t, who, text: words, done, base, verdict } = JSON.parse(text), list = notes(); if (done) { const left = list.filter(n => n.number !== done); keepNotes(left); answer(left); return; }
  const said = String(words || '').trim().slice(0, 1000), good = ['good', 'bad', 'A', 'B'].includes(verdict) ? verdict : undefined; if (!said && !good) throw new Error('An empty note');
  list.push({ number: Math.max(0, ...list.map(n => n.number)) + 1, run: tidy(run), ...(base && { base: tidy(base) }), ...(good && { verdict: good }), t: +t || 0, who: tidy({ animal: who }).animal || '', text: said }); keepNotes(list); answer(list);
}

const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/dev-events') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); res.write('retry: 500\n\n');
    listeners.add(res); req.on('close', () => listeners.delete(res)); if (error) send(res, 'problem', error); return;
  }
  if (path === '/qa' || path === '/qa/notes') { qa(req, res, path).catch(e => { res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }); res.end(e.message); }); return; }
  if (path !== '/' && path !== '/index.html') { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(withClient(page || '<!DOCTYPE html><html><head><title>Tidepool</title></head><body></body></html>'));
});
let port = wanted;
server.on('error', e => { if (e.code === 'EADDRINUSE' && port < wanted + 20) server.listen(++port, '127.0.0.1'); else { console.error(e.message); process.exit(1); } });
server.on('listening', () => console.log(`Tidepool: http://127.0.0.1:${port}/   (Ctrl+C stops)\nQuality checks: http://127.0.0.1:${port}/qa`));

await rebuild();
server.listen(port, '127.0.0.1');
watch(join(root, 'src'), { recursive: true }, (_, file) => {
  if (file && /^content[\\/]index\.js$/.test(file)) return; // written by the build itself
  clearTimeout(timer); timer = setTimeout(rebuild, 80);
});
