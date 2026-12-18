// The panel's settings over the USB cable (native/USB.md): the page asks the panel what it has (`list`) and draws a card for each, so
// a new setting appears by itself. Lines to the panel are `TP1 <seq> <command>`; the panel answers with `TP1 {json}` lines that repeat
// seq, the last of each reply with "ok". Log lines and Improv share the port; only `TP1 {` lines are read here.

import { t } from '../text.js';

export const PREFIX = 'TP1 ';

/** The protocol over a Link (serial.js): request(command) resolves with { items, last } or rejects with the panel's error. */
export class Panel {
  constructor(link, { wait = 5000 } = {}) {
    this.link = link; this.wait = wait; this.seq = Math.floor(Math.random() * 1000); this.open = new Map();
    link.onLine(line => this.take(line));
  }
  take(line) {
    if (!line.startsWith(PREFIX + '{')) return; let o; try { o = JSON.parse(line.slice(PREFIX.length)); } catch { return; }
    const r = this.open.get(o.seq); if (!r) return;
    if ('ok' in o) { this.open.delete(o.seq); clearTimeout(r.timer); o.ok ? r.done({ items: r.items, last: o }) : r.fail(Object.assign(new Error(o.error || 'refused'), { reply: o })); }
    else r.items.push(o);
  }
  /** Sends one command and waits for its whole reply. A command that gets no answer is sent once more (not a press). */
  request(command, { again = !command.startsWith('press') } = {}) {
    const seq = this.seq = (this.seq + 1) % 65536, line = `${PREFIX}${seq} ${command}`;
    return new Promise((done, fail) => {
      const r = { items: [], done, fail, tries: 0 };
      const go = async () => { r.items = []; try { await this.link.write('\n' + line); } catch (e) { this.open.delete(seq); fail(e); return; }
        r.timer = setTimeout(() => { if (again && ++r.tries < 2) go(); else { this.open.delete(seq); fail(new Error('no answer')); } }, this.wait); };
      this.open.set(seq, r); go();
    });
  }
  async hello() { return (await this.request('hello')).last; }
  /** Every thing, with a select's options gathered into it. */
  async list() {
    const { items } = await this.request('list'), things = [], byId = new Map();
    for (const o of items) {
      if ('from' in o && Array.isArray(o.options)) { const t = byId.get(o.id); if (t) { t.choices ??= []; t.choices.splice(o.from, o.options.length, ...o.options); } continue; }
      const t = { ...o }; things.push(t); byId.set(t.id, t);
    }
    return things.sort((a, b) => (a.i ?? 0) - (b.i ?? 0));
  }
  async get(id) { const { items } = await this.request(`get ${id}`); const t = items.find(o => !('from' in o)); for (const o of items) if ('from' in o) { t.choices ??= []; t.choices.splice(o.from, o.options.length, ...o.options); } return t; }
  async set(id, value) { return (await this.request(`set ${id} ${value}`)).last; }
  async press(id) { return (await this.request(`press ${id}`)).last; }
}

const GROUPS = [['', t('set.group.main')], ['config', t('set.group.config')], ['diagnostic', t('set.group.diagnostic')]];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const unit = x => x.unit ? ' ' + x.unit : '';
/** A thing's value as the card shows it. */
const shown = x => x.kind === 'number' ? `${x.value}${unit(x)}` : x.kind === 'sensor' ? (x.value === null || x.value === undefined ? '—' : `${x.value}${unit(x)}`) : x.kind === 'switch' || x.kind === 'light' ? (x.value ? t('set.value.on') : t('set.value.off')) : String(x.value ?? '');

/** The settings panel in `box`: a connect button, then a card for each thing the panel lists. */
export function settingsPanel(box, link) {
  const go = box.querySelector('.settings-open'), state = box.querySelector('.settings-state'), list = box.querySelector('.settings-list'), again = box.querySelector('.settings-again');
  if (!link.supported) { go.hidden = true; state.textContent = t('set.unsupported'); return; }
  const panel = new Panel(link); let things = [];
  const say = text => { state.textContent = text; };
  async function load() {
    say(t('set.asking')); list.textContent = '';
    try { const h = await panel.hello(); things = await panel.list(); say(t('set.connected', { name: h.name ?? '', version: h.version ?? '', n: things.length })); draw(); again.hidden = false; }
    catch (e) { say(e.message === 'no answer' ? t('set.noanswer') : t('set.said', { error: e.message })); }
  }
  function draw() {
    list.textContent = '';
    for (const [g, title] of GROUPS) {
      const mine = things.filter(x => (x.group ?? '') === g); if (!mine.length) continue;
      const sec = el('section', 'set-group'); sec.append(el('h4', '', title)); const grid = el('div', 'set-grid'); sec.append(grid); list.append(sec);
      for (const x of mine) grid.append(card(x));
    }
  }
  function card(x) {
    const c = el('div', `set-card ${x.kind}`), top = el('div', 'set-top'), name = el('span', 'set-name', x.name), val = el('span', 'set-value', shown(x)), note = el('span', 'set-note');
    note.setAttribute('role', 'status'); top.append(name, val); c.append(top);
    const tell = (text, kind = '') => { note.textContent = text; note.className = 'set-note ' + kind; };
    const send = async (value, show = value) => {
      tell(t('set.sending')); c.classList.add('busy');
      try { const r = await panel.set(x.id, value); x.value = 'value' in r ? r.value : show; val.textContent = shown(x); tell(t('set.done'), 'ok'); }
      catch (e) { tell(t('set.refused', { error: e.message }), 'no'); try { Object.assign(x, await panel.get(x.id)); val.textContent = shown(x); sync(); } catch {} }
      finally { c.classList.remove('busy'); }
    };
    let sync = () => {};
    if (x.kind === 'select') {
      const s = el('select'); s.setAttribute('aria-label', x.name); for (const o of x.choices ?? []) { const op = el('option', '', o); op.value = o; s.append(op); }
      sync = () => { s.value = x.value; }; sync(); s.addEventListener('change', () => send(s.value)); c.append(s);
    } else if (x.kind === 'number') {
      const r = el('input'); Object.assign(r, { type: 'range', min: x.min, max: x.max, step: x.step || 'any' }); r.setAttribute('aria-label', x.name);
      const ends = el('div', 'set-ends'); ends.append(el('span', '', `${x.min}${unit(x)}`), el('span', '', `${x.max}${unit(x)}`));
      sync = () => { r.value = x.value; }; sync();
      r.addEventListener('input', () => { val.textContent = `${r.value}${unit(x)}`; }); r.addEventListener('change', () => send(r.value, +r.value)); c.append(r, ends);
    } else if (x.kind === 'switch' || x.kind === 'light') {
      const lab = el('label', 'set-switch'), b = el('input'); b.type = 'checkbox'; b.setAttribute('role', 'switch'); lab.append(b, el('span', '', t('set.on')));
      sync = () => { b.checked = !!x.value; }; sync(); b.addEventListener('change', () => send(b.checked ? 'on' : 'off', b.checked)); c.append(lab); // 'on' and 'off' are the protocol's words, not shown
      if (x.kind === 'light') {
        const r = el('input'); Object.assign(r, { type: 'range', min: 1, max: 100, step: 1, value: x.brightness ?? 100 }); r.setAttribute('aria-label', t('set.brightness', { name: x.name }));
        r.addEventListener('change', async () => { await send(r.value, true); x.brightness = +r.value; sync(); }); c.append(r);
      }
    } else if (x.kind === 'text') {
      const f = el('form', 'set-text'), i = el('input'); i.value = x.value ?? ''; if (x.max) i.maxLength = x.max; i.setAttribute('aria-label', x.name);
      const b = el('button', '', t('set.save')); f.append(i, b); f.addEventListener('submit', e => { e.preventDefault(); send(i.value); }); c.append(f);
    } else if (x.kind === 'button') {
      const b = el('button', 'set-press', x.name); c.textContent = ''; c.append(b);
      b.addEventListener('click', async () => {
        if (/restart|reset|erase/.test(x.id) && !confirm(t('set.sure', { name: x.name }))) return;
        tell(t('set.sending')); try { await panel.press(x.id); tell(t('set.pressed'), 'ok'); } catch (e) { tell(t('set.refused', { error: e.message }), 'no'); }
      });
    } else c.classList.add('read');
    c.append(note); return c;
  }
  go.addEventListener('click', async () => {
    if (link.users?.has('settings')) { await link.leave('settings'); list.textContent = ''; again.hidden = true; go.textContent = t('set.open'); say(t('set.idle')); return; }
    try { await link.use('settings'); go.textContent = t('set.close'); await load(); } catch (e) { say(e.name === 'NotFoundError' ? t('port.none') : t('port.fail', { error: e.message })); }
  });
  again.addEventListener('click', load);
  link.onState(s => { if (s !== 'open' && link.users?.has('settings') && !link.held) say(s === 'lost' ? t('set.lost') : t('set.idle')); });
}
