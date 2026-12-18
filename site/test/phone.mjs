// A phone in a headless Chrome, for the tests: mobile layout and touch, a size that can change while the page runs (as when the address bar
// slides), evaluate and screenshot. Chrome is CHROME_PATH or a usual place; without one, chrome() returns null and the tests skip.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const browserPath = () => [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && existsSync(p));

export async function chrome() {
  const path = browserPath(); if (!path) return null;
  const dir = mkdtempSync(join(tmpdir(), 'tidepool-phone-'));
  const b = spawn(path, ['--headless=new', `--user-data-dir=${dir}`, '--remote-debugging-pipe', '--no-first-run', '--disable-gpu', '--allow-file-access-from-files', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const [, , , to, from] = b.stdio, waiting = new Map(); let id = 0, text = '', session;
  from.setEncoding('utf8');
  from.on('data', d => { const parts = (text + d).split('\0'); text = parts.pop(); for (const p of parts) { const m = JSON.parse(p); const w = waiting.get(m.id); if (w) { waiting.delete(m.id); m.error ? w[1](new Error(`${w[2]}: ${m.error.message}`)) : w[0](m.result); } } });
  to.on('error', () => {}); from.on('error', () => {});
  const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, [ok, no, method]); to.write(JSON.stringify({ id, method, params, sessionId: session }) + '\0'); });
  let tab; for (let i = 0; !tab && i < 100; i++) { tab = (await send('Target.getTargets')).targetInfos.find(t => t.type === 'page'); if (!tab) await new Promise(r => setTimeout(r, 100)); }
  session = (await send('Target.attachToTarget', { targetId: tab.targetId, flatten: true })).sessionId;
  await send('Runtime.enable'); await send('Page.enable');
  const page = {
    /** A phone of w x h CSS pixels, touch and all. */
    async size(w, h, mobile = true) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile }); await send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: 5 }); },
    async open(url, wait = 3) { await send('Page.navigate', { url }); await new Promise(r => setTimeout(r, wait * 1000)); },
    async eval(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    /** A finger dragging up the screen by dy pixels (the page scrolls down), in steps, as a phone sends it. */
    async swipe(x, y, dy, steps = 8) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= steps; i++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - dy * i / steps }] }); await new Promise(r => setTimeout(r, 16)); }
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    },
    /** A touch scroll as the browser makes it from a finger (dy > 0 scrolls down), with its momentum. */
    async scroll(dy, x = 180, y = 400, speed = 1200) { await send('Input.synthesizeScrollGesture', { x, y, yDistance: -dy, gestureSourceType: 'touch', speed, preventFling: false }); },
    /** A mouse wheel turned by dy pixels at (x, y). */
    async wheel(dy, x = 400, y = 400) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy }); },
    /** One finger pressed at (x0, y), moved sideways to x1 in steps, lifted. */
    async drag(x0, y, x1, steps = 8) { const at = x => [{ x, y, id: 1 }]; await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(x0) }); for (let i = 1; i <= steps; i++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(x0 + (x1 - x0) * i / steps) }); await new Promise(r => setTimeout(r, 16)); } await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); },
    async shot() { return Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'); },
    async close() { try { await send('Browser.close'); } catch {} await new Promise(r => setTimeout(r, 300)); b.kill(); try { rmSync(dir, { recursive: true, force: true }); } catch {} },
  };
  return page;
}
