// The timeline of the checks: a lane for everything that changes (light, season, air), one for how many animals there are, and rows of events.
// The taller it is, the more kinds of events get a row of their own.
import { CYCLE, nightAt } from '../engine/climate.js';
import { el } from '../ui/dom.js';
import { keyframes, SETTINGS, value, valueAt } from './settings.js';
import { KINDS } from './watch.js';

const COLORS = { odd: '#d9a441', caught: '#e5645a', deaths: '#b08a9a', births: '#7fb77e', trips: '#8b98a5', chase: '#c98a6a' }, ACCENT = '#45b5c4';
const ODD = ['circling', 'jump', 'twist', 'pile', 'still'], ODD_NAMES = { circling: 'Circling', jump: 'Jumps', twist: 'Sudden turns', pile: 'On top', still: 'Not moving' };
const ROW = 16, LANE = 34, ANIMALS = 30, REACH = 7; // pixels; REACH: how near the pointer has to be to an event
/** Rows of events, first those that are always there. */
const ROWS = [{ name: 'Odd', kinds: ODD, color: COLORS.odd }, { name: 'Catches', kinds: ['caught'], color: COLORS.caught }, { name: 'Deaths', kinds: ['hunger', 'age', 'illness'], color: COLORS.deaths }, { name: 'Births', kinds: ['hatched'], color: COLORS.births }, { name: 'Hunts', kinds: ['chase'], color: COLORS.chase }, { name: 'Come and go', kinds: ['arrived', 'left'], color: COLORS.trips }];
const SEASONS = ['Winter', 'Spring', 'Summer', 'Autumn'], hourAt = t => (12 + t / CYCLE * 24) % 24, clockOf = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60 / 15) * 15).padStart(2, '0')}`, seasonAt = t => SEASONS[Math.round(t / CYCLE * 4) % 4];

/** The settings of a run that change over time: { name, at(t): 0..1 for the curve, says(t), top, bottom }. */
export function tracksOf(run) {
  const out = [];
  if (value(run, 'sky') === 'cycle') out.push({ name: 'Daylight', at: t => 1 - nightAt(hourAt(t)), says: t => clockOf(hourAt(t)), top: 'day', bottom: 'night' });
  if (value(run, 'season') === 'cycle') out.push({ name: 'Season', at: t => .5 - .5 * Math.cos(t / CYCLE * Math.PI * 2), says: seasonAt, top: 'summer', bottom: 'winter' });
  for (const s of SETTINGS) {
    const v = run[s.key], l = keyframes(v)?.map(k => k[1]); if (!l) continue; const lo = Math.min(...l), hi = Math.max(...l), digits = s.step < 1 ? 1 : 0;
    out.push({ name: s.name, at: t => hi > lo ? (valueAt(v, t) - lo) / (hi - lo) : .5, says: t => s.show(+valueAt(v, t).toFixed(digits)), top: String(hi), bottom: String(lo) });
  }
  return out;
}
/** Which lanes fit into this height, from the top: [{ kind, y, h, ... }]. Every changing setting always has one. */
export function lanesFor(tracks, height, present = new Set()) {
  let rows = ROWS.slice(0, 2), room = height - tracks.length * LANE - ANIMALS - 2 * ROW; for (const r of ROWS.slice(2)) if (room >= ROW) { rows.push(r); room -= ROW; }
  const odd = ODD.filter(k => present.has(k)); if (rows.length === ROWS.length && odd.length > 1 && room >= ROW * (odd.length - 1)) { rows = [...odd.map(k => ({ name: ODD_NAMES[k], kinds: [k], color: COLORS.odd })), ...rows.slice(1)]; room -= ROW * (odd.length - 1); }
  const list = [...rows.map(r => ({ kind: 'events', h: ROW, ...r })), { kind: 'animals', name: 'Animals', h: ANIMALS }, ...tracks.map(t => ({ kind: 'track', h: LANE, ...t }))], weight = l => l.kind === 'events' ? 1 : 2, all = list.reduce((n, l) => n + weight(l), 0); let y = 0;
  for (const l of list) { l.h += Math.max(0, room) * weight(l) / all; l.y = y; y += l.h; } return list;
}
export const leastHeight = tracks => 2 * ROW + ANIMALS + tracks.length * LANE;

export class Timeline {
  /** parts: { grip, labels, line, canvas, now, hint }. now(): { run, watch, time, end }. */
  constructor(parts, { now, name, seek, open }) {
    Object.assign(this, parts); this.state = now; this.name = name; this.seek = seek; this.open = open; this.tall = +localStorage.getItem('qa-timeline') || 0; this.near = null; this.at = null;
    const line = this.line; let down = null;
    line.onpointerdown = e => { if (e.button) return; line.setPointerCapture(e.pointerId); this.point(e); down = this.near || true; if (!this.near) this.seek(this.at); };
    line.onpointermove = e => { this.point(e); if (e.buttons && down === true) this.seek(this.at); };
    line.onpointerup = () => { if (down && down !== true && this.near === down) this.open(down); down = null; }; line.onpointercancel = () => { down = null; };
    line.onpointerleave = () => { this.near = this.at = null; this.hint.hidden = true; this.draw(); };
    const grip = this.grip; let from = null; grip.onpointerdown = e => { grip.setPointerCapture(e.pointerId); from = [e.clientY, this.height]; e.preventDefault(); }; grip.onpointermove = e => { if (from) this.resize(from[1] + from[0] - e.clientY); }; grip.onpointerup = grip.onpointercancel = () => { from = null; }; grip.ondblclick = () => this.resize(0);
    grip.onkeydown = e => { const by = { ArrowUp: 24, ArrowDown: -24 }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); this.taller(by); } };
    new ResizeObserver(() => this.draw()).observe(line);
  }
  get height() { return Math.min(Math.max(this.tall, leastHeight(this.tracks || [])), Math.max(160, innerHeight * .6)); }
  /** 0: as low as it can be. */
  resize(h) { this.tall = h && Math.max(leastHeight(this.tracks), Math.min(innerHeight * .6, h)); try { localStorage.setItem('qa-timeline', Math.round(this.tall)); } catch {} this.line.style.height = this.height + 'px'; this.draw(); }
  taller(by) { this.resize(this.height + by); }
  /** Another pool. */
  show(run) { this.tracks = tracksOf(run); this.near = null; this.line.style.height = this.height + 'px'; this.draw(); }

  /** What is under the pointer: the time, and the event nearest to it in that row. */
  point(e) {
    const r = this.line.getBoundingClientRect(), { watch, end } = this.state(), px = e.clientX - r.left, py = e.clientY - r.top; this.at = Math.max(0, Math.min(1, px / r.width)) * end;
    const lane = this.lanes.find(l => py >= l.y && py < l.y + l.h), way = v => Math.abs(v.t / end * r.width - px), here = lane?.kind === 'events' ? watch.events.filter(v => lane.kinds.includes(v.kind) && way(v) <= REACH).sort((a, b) => way(a) - way(b)) : []; this.near = here[0] || null;
    const h = this.hint, v = this.near; h.hidden = false; h.textContent = v ? `${this.clock(v.t)}  ${this.name(v.animal)} ${KINDS[v.kind]}${v.other ? ': ' + this.name(v.other) : ''}${here.length > 1 ? `  (and ${here.length - 1} more here)` : ''}` : this.clock(this.at) + (lane?.kind === 'track' ? `  ${lane.name} ${lane.says(this.at)}` : '');
    const half = h.offsetWidth / 2; h.style.left = Math.max(half, Math.min(r.width - half, px)) + 'px'; h.style.top = (lane?.y ?? 0) - 6 + 'px'; this.draw();
  }
  clock(s) { return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; }

  draw() {
    const { watch, end } = this.state(), r = this.line.getBoundingClientRect(); if (!watch || !this.tracks || !r.width) return;
    const d = devicePixelRatio || 1, cv = this.canvas, c = cv.getContext('2d'), W = r.width, x = t => t / end * W; cv.width = Math.round(W * d); cv.height = Math.round(r.height * d); c.scale(d, d);
    const lanes = this.lanes = lanesFor(this.tracks, r.height, new Set(watch.events.map(e => e.kind))), most = Math.max(1, ...watch.series.map(s => s.total)); this.label();
    for (const l of lanes) {
      const low = l.y + l.h - 4, high = l.h - 9; if (l.y) { c.fillStyle = '#262b31'; c.fillRect(0, Math.round(l.y), W, 1); }
      if (l.kind === 'animals') { c.fillStyle = '#39424b'; c.beginPath(); c.moveTo(0, low); for (const s of watch.series) c.lineTo(x(s.t), low - high * s.total / most); c.lineTo(x(watch.time), low); c.fill(); }
      else if (l.kind === 'track') {
        c.beginPath(); for (let X = 0; X <= W; X += 1.5) c.lineTo(X, low - high * l.at(X / W * end)); c.strokeStyle = ACCENT; c.lineWidth = 1.5; c.stroke(); c.lineTo(W, l.y + l.h); c.lineTo(0, l.y + l.h); c.fillStyle = 'rgba(69,181,196,.1)'; c.fill();
      } else for (const e of watch.events) if (l.kinds.includes(e.kind) && e !== this.near) { c.fillStyle = l.color; c.globalAlpha = .85; c.fillRect(x(e.t) - 1, l.y + 4, 2, l.h - 7); }
      c.globalAlpha = 1; if (l.kind === 'events' && this.near && l.kinds.includes(this.near.kind)) { c.fillStyle = '#fff'; c.fillRect(x(this.near.t) - 2, l.y + 2, 4, l.h - 3); }
    }
    if (this.at !== null) { c.fillStyle = 'rgba(232,234,237,.35)'; c.fillRect(x(this.at), 0, 1, r.height); }
  }
  /** Names of the lanes, and where each stands at the pointer or, without one, now. */
  label() {
    const lanes = this.lanes, key = lanes.map(l => l.name + Math.round(l.y * 2) + l.top + l.bottom).join(); if (key !== this.labeled) { this.labeled = key; this.labels.replaceChildren(...lanes.map(l => el('div', { class: 'lane', style: `top:${l.y}px;height:${l.h}px` }, el('span', {}, l.name), el('output', {}), l.kind === 'track' && el('small', {}, el('i', {}, l.top), el('i', {}, l.bottom))))); }
    this.say();
  }
  say() {
    if (!this.lanes) return; const { watch, time } = this.state(), t = this.at ?? time;
    this.lanes.forEach((l, i) => { const o = this.labels.children[i]?.querySelector('output'), text = l.kind === 'track' ? l.says(t) : l.kind === 'animals' ? String(watch.series[Math.min(watch.series.length - 1, Math.floor(t))]?.total ?? '') : String(watch.events.filter(e => l.kinds.includes(e.kind)).length || ''); if (o && o.textContent !== text) o.textContent = text; });
  }
}
