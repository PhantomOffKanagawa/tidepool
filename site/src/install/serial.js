// One connection to the panel over USB (Web Serial), shared by the log and the settings: it reads lines and hands each to whoever
// listens. Only one thing may hold the port at a time; the Wi-Fi widget (Improv) opens the port itself, so the link lets go of it first
// (release) and takes it again afterwards (resume). Improv's binary packets and anything that is not text are left out of the lines.

const ESC = /\x1b\[[0-9;]*m/g;

export class Link {
  /** serial: navigator.serial, or a stand-in in the tests. */
  constructor(serial = globalThis.navigator?.serial) {
    this.serial = serial; this.port = null; this.open = false; this.reader = null; this.done = null; this.held = false;
    this.lines = new Set(); this.states = new Set(); this.rest = ''; this.users = new Set();
  }
  /** The log and the settings each use the link: it opens for the first and closes after the last. */
  async use(who) { await this.connect(); this.users.add(who); }
  async leave(who) { this.users.delete(who); if (!this.users.size) await this.disconnect(); }
  get supported() { return !!this.serial; }
  /** fn(line) for every line the panel writes; returns a function that stops it. */
  onLine(fn) { this.lines.add(fn); return () => this.lines.delete(fn); }
  /** fn(state) when the link opens or closes: 'open', 'closed', or 'lost' (the cable went). */
  onState(fn) { this.states.add(fn); return () => this.states.delete(fn); }
  tell(s) { for (const f of this.states) f(s); }

  /** Opens the port, asking the visitor for it the first time (that needs a click). Does nothing when it is open already. */
  async connect() {
    if (this.open) return;
    if (!this.port) this.port = await this.serial.requestPort();
    try { await this.port.open({ baudRate: 115200 }); } // ESPHome's logger; on the Pico's own USB the rate does not matter
    catch (e) { if (!this.port.readable) throw e; } // left open by the Wi-Fi widget when its window was closed while it was still connecting: use it
    for (let t = 0; this.port.readable.locked && t < 120; t++) await new Promise(r => setTimeout(r, 100)); // its reader lets go within 10 s
    this.open = true; this.rest = ''; this.tell('open');
    this.done = this.read();
  }
  async read() {
    const dec = new TextDecoder();
    try {
      while (this.port?.readable) {
        this.reader = this.port.readable.getReader();
        try { for (;;) { const { value, done } = await this.reader.read(); if (done) return; this.take(dec.decode(value, { stream: true })); } }
        finally { this.reader.releaseLock(); this.reader = null; }
      }
    } catch (e) { if (this.open) { this.open = false; this.users.clear(); try { await this.port.close(); } catch {} this.tell('lost'); } }
  }
  /** Text as it comes: split into lines, without color codes and without Improv's packets. */
  take(text) {
    const parts = (this.rest + text).split('\n'); this.rest = parts.pop();
    if (this.rest.length > 4096) this.rest = '';
    for (let line of parts) {
      line = line.replace(/\r$/, '');
      const i = line.indexOf('IMPROV'); if (i >= 0) line = line.slice(0, i); // an Improv packet ends in a newline: what is before it is a line
      if (/[\x00-\x08\x0e-\x1a\x1c-\x1f]/.test(line)) continue; // binary
      if (!line.replace(ESC, '').trim()) continue;
      for (const f of this.lines) f(line);
    }
  }
  /** Writes a line to the panel. */
  async write(line) {
    if (!this.open) throw new Error('not connected');
    const w = this.port.writable.getWriter(); try { await w.write(new TextEncoder().encode(line + '\n')); } finally { w.releaseLock(); }
  }
  /** Closes the port. */
  async disconnect() {
    if (!this.open) return; this.open = false;
    try { await this.reader?.cancel(); } catch {}
    await this.done; try { await this.port.close(); } catch {}
    this.tell('closed');
  }
  /** Lets go of the port for something else (Improv); resume() takes it again if it was open. */
  async release() { this.held = this.open; await this.disconnect(); }
  async resume() { if (this.held) { this.held = false; try { await this.connect(); } catch { this.tell('closed'); } } }
}

/** ESPHome's color codes as classes: a line as HTML-safe pieces [{ text, cls }]. */
export function colors(line) {
  const out = []; let cls = '', at = 0; const names = { 31: 'red', 32: 'green', 33: 'yellow', 34: 'blue', 35: 'magenta', 36: 'cyan', 37: 'white' };
  for (const m of line.matchAll(/\x1b\[([0-9;]*)m/g)) {
    if (m.index > at) out.push({ text: line.slice(at, m.index), cls }); at = m.index + m[0].length;
    const codes = m[1].split(';').map(Number); if (codes.includes(0) || m[1] === '') cls = ''; for (const c of codes) if (names[c]) cls = names[c];
  }
  if (at < line.length) out.push({ text: line.slice(at), cls });
  return out;
}
