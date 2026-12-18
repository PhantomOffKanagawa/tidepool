// The room around the panel on the welcome page. By default a made-up day, sped up: the air slowly goes stale with people in the room, a
// window opens and it clears, it warms and cools, the air gets dusty for a while. Each reading is a small graph of the last half minute, with
// the levels that matter in the engine drawn in as hairlines and the moments when something happened. Under each graph is a slider as wide as
// the row: drag sideways or tap on it and the reading follows at once (an up or down swipe still scrolls the page) and stays there, held, until
// the button in its top line lets it drift again. The sliders are eased, so that the part where the pool changes is wide. Arrow keys work too.
// The pool's engine eases toward the readings within a couple of seconds (world.cpp: airStep). What each reading does there (native/src:
// AIR_GOOD 800 and AIR_BAD 2000 ppm, breeding stops past half of that, DUST from 8 to 70 µg/m³, COMFORT) is in `says`.
import { device } from './pools.js';
import { t, th } from './text.js';
const MARK = { window: t('air.mark.window'), dust: t('air.mark.dust') }; // written on a graph where it happened
const COMFORT = device.comfort ?? 22;
export const READINGS = [
  { k: 'co2', name: t('air.co2.name'), unit: 'ppm', min: 400, max: 2500, bend: 1.6, fix: 0, step: 25, lines: [800, 1400], says: t('air.co2.says') },
  { k: 'temp', name: t('air.temp.name'), get unit() { return FAHRENHEIT ? '°F' : '°C'; }, min: 10, max: 32, fix: 1, step: .5, lines: [COMFORT], get says() { return t('air.temp.says', { comfort: FAHRENHEIT ? Math.round(COMFORT * 9 / 5 + 32) + ' °F' : COMFORT + ' °C' }); } },
  { k: 'hum', name: t('air.hum.name'), card: false, unit: '%', min: 20, max: 80, fix: 0, step: 1, lines: [], says: t('air.hum.says') },
  { k: 'pm', name: t('air.pm.name'), unit: 'µg/m³', min: 0, max: 40, bend: 1.4, fix: 0, step: 1, lines: [8], says: t('air.pm.says') },
  { k: 'hour', name: t('air.hour.name'), unit: '', min: 0, max: 24, fix: 'clock', step: .25, lines: [7, 20], wraps: true, says: t('air.hour.says') },
  { k: 'year', name: t('air.year.name'), card: false, unit: '', min: 0, max: 1, fix: 'season', step: 1 / 48, lines: [.25, .5, .75], wraps: true, says: t('air.year.says') }
];
const SEASONS = [t('air.season.winter'), t('air.season.spring'), t('air.season.summer'), t('air.season.autumn')];
/** The numbers under a slider: its ends and the levels that matter. The time of day marks dawn and dusk; the year, its middle. */
const ends = r => r.k === 'hour' ? `<span class="end">${clockText(0, true)}</span><span class="at" style="--t:${along(r, 7).toFixed(4)}">${th('air.dawn')}</span><span class="at" style="--t:${along(r, 20).toFixed(4)}">${th('air.dusk')}</span><span class="end">${H12 ? clockText(0, true) : '24h'}</span>`
  : `<span class="end">${levelText(r, r.min)}</span>${r.lines.map(v => `<span class="at" style="--t:${along(r, v).toFixed(4)}">${levelText(r, v)}</span>`).join('')}<span class="end">${levelText(r, r.max)}</span>`;
/** Leaves out any number under a slider that would touch another: the levels first, then the ends. */
export function fitEnds(root = document) {
  for (const e of root.querySelectorAll('.card .ends')) {
    const all = [...e.children]; all.forEach(x => { x.style.visibility = ''; }); const kept = [];
    for (const x of [...all.filter(x => x.classList.contains('at')), ...all.filter(x => !x.classList.contains('at'))]) { const b = x.getBoundingClientRect(); if (kept.some(k => b.left < k.right + 4 && k.left < b.right + 4)) x.style.visibility = 'hidden'; else kept.push(b); }
  }
}
/** A reading as text: a clock time, a season, or a number. */
// Units as the visitor's browser has them: Fahrenheit where its region uses it. The engine
// still gets °C; only what is shown changes.
const LOC = (() => { try { return new Intl.Locale(navigator.language || 'en').maximize(); } catch { return null; } })();
const FAHRENHEIT = ['US', 'LR', 'MM', 'BS', 'BZ', 'KY', 'PW', 'FM', 'MH'].includes(LOC?.region);
const H12 = false; // a browser's language says nothing of the clock its owner set (en-US gives 12 hours on a phone set to 24), so the clock is 24 hours
const clockText = (v, short = false) => { const m = Math.round((((v % 24) + 24) % 24) * 4) * 15 % 1440, h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
  if (!H12) return short ? `${h}h` : `${String(h).padStart(2, '0')}:${mm}`; const hh = h % 12 || 12, ap = h < 12 ? 'am' : 'pm'; return short ? `${hh}${ap}` : `${hh}:${mm} ${ap}`; };
const tempOf = v => FAHRENHEIT ? v * 9 / 5 + 32 : v;
const textOf = (r, v) => r.fix === 'clock' ? clockText(v) : r.fix === 'season' ? SEASONS[Math.round(v * 4) % 4] : r.k === 'temp' ? tempOf(v).toFixed(FAHRENHEIT ? 0 : r.fix) : v.toFixed(r.fix);
/** A level under a slider, in the units shown. */
const levelText = (r, v) => r.k === 'temp' ? String(FAHRENHEIT ? Math.round(tempOf(v)) : v) : String(v);
const P = 100, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t); // seconds for the whole made-up day
const BACK = 3000; // how long a held reading takes to ease back into the made-up day once it is let go (ms)
/** The made-up room at t seconds: the readings and what is going on. */
export function room(time) {
  const s = ((time % P) + P) % P, u = s / P, w0 = .72 * P, w1 = .86 * P;
  const window = s < w0 ? 0 : s < w1 ? Math.min(1, (s - w0) / 3) : Math.exp(-(s - w1) / 5) * (1 - u) / (1 - w1 / P); // how open the window is, and its after-effect
  const co2 = s < w0 ? 470 + 1480 * Math.pow(u / .72, 1.4) : 470 + 1480 * Math.exp(-(s - w0) / 3.5);
  const temp = 20.5 + 2.6 * Math.sin(time / P * TAU * .6) - 3.4 * window, hum = 48 + 12 * Math.sin(time / P * TAU * .8 + 1) - 7 * window;
  const d = s - .3 * P, pm = 4 + (d > 0 ? 30 * Math.min(1, d / 2) * Math.exp(-Math.max(0, d - 2) / 8) : 0);
  const event = s >= w0 && s < w1 ? 'window' : d > 0 && d < 12 ? 'dust' : '';
  const mood = event === 'window' ? t('air.mood.window') : event === 'dust' ? t('air.mood.dust') : co2 > 1300 ? t('air.mood.co2') : s >= w1 || s < 8 ? t('air.mood.quiet') : t('air.mood.people');
  const hour = (7 + u * 24) % 24, year = (time / (P * 4)) % 1; // the made-up day starts at seven in the morning; a year is four of its days
  return { co2, temp, hum, pm, hour, year, mood, event };
}

/** What the readings are doing to the pool now, in one short sentence, the strongest effect first (from the engine: native/README.md, world.cpp). */
function doing(a) {
  const out = [], h = a.hour ?? 12, warm = (a.temp ?? COMFORT) - COMFORT;
  if (h < 7 || h >= 20) out.push(t('air.now.night'));
  if (a.co2 >= 1400) out.push(t('air.now.stale.eggs')); else if (a.co2 >= 800) out.push(t('air.now.stale'));
  if (a.pm > 8) out.push(t('air.now.dust'));
  if (warm > 1.5) out.push(t('air.now.warm')); else if (warm < -1.5) out.push(t('air.now.cool'));
  return out.length ? out[0] : t('air.now.fine');
}

/** Where on a slider (0..1) a value is, and back: eased by `bend`, so that more of the slider goes to the low end where the pool changes. */
const along = (r, v) => Math.pow(clamp((v - r.min) / (r.max - r.min), 0, 1), 1 / (r.bend ?? 1)), valueAt = (r, u) => r.min + Math.pow(clamp(u, 0, 1), r.bend ?? 1) * (r.max - r.min);

/** Puts the readings under the panel, one card each. apply(air) gets the readings for the pool; returns step(t) for each frame of the pool. */
export function roomPanel(box, apply) {
  const list = box.querySelector('.cards'), mood = box.querySelector('.mood'), live = box.querySelector('.live-line');
  const N = 90, EVERY = 1 / 3, hist = {}, marks = [], mine = {}, air = {}; let last = -1, lastEvent = '', shown = 0, clock = 0;
  for (const r of READINGS) {
    hist[r.k] = []; if (r.card === false) continue; // drifts with the made-up room, without a card
    const e = r.el = document.createElement('div'); e.className = 'card';
    const ticks = r.lines.map(v => `<i class="tick" style="--t:${along(r, v).toFixed(4)}"></i>`).join('');
    e.innerHTML = `<div class="top"><span class="nm">${r.long ?? r.name}</span><span class="v"><b></b>${r.unit ? ` <small>${r.unit}</small>` : ''}</span></div>`
      + `<canvas class="g" aria-hidden="true"></canvas>`
      + `<div class="tr" role="slider" tabindex="0" aria-label="${r.long ?? r.name}" aria-valuemin="${r.min}" aria-valuemax="${r.max}" aria-describedby="says-${r.k}"><i class="line"></i><i class="fill"></i>${ticks}<i class="knob"></i></div>`
      + `<button class="hold" type="button" aria-label="${t('air.hold', { reading: (r.long ?? r.name).replace(/<[^>]*>/g, '') }).replace(/"/g, '&quot;')}" hidden><svg class="play" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2.5l5.5 3.5L4 9.5z"/></svg></button>`
      + `<div class="ends" aria-hidden="true">${ends(r)}</div>`
      + `<span class="says" id="says-${r.k}">${r.says}</span>`;
    const tr = r.track = e.querySelector('.tr'); let start = null, sliding = false;
    const at = x => { const b = tr.getBoundingClientRect(); return valueAt(r, (x - b.left - 11) / (b.width - 22)); };
    // pan-y: an up or down swipe is the page's and ends here with pointercancel; a sideways one is the slider's
    tr.onpointerdown = ev => { start = ev; sliding = false; };
    tr.onpointermove = ev => {
      if (!start || ev.pointerId !== start.pointerId) return; const dx = ev.clientX - start.clientX, dy = ev.clientY - start.clientY;
      if (!sliding && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) { sliding = true; tr.setPointerCapture?.(ev.pointerId); }
      if (sliding) set(r, at(ev.clientX));
    };
    tr.onpointerup = ev => {
      if (!start) return; const tap = !sliding && Math.hypot(ev.clientX - start.clientX, ev.clientY - start.clientY) < 8;
      if (tap) set(r, at(ev.clientX));
      start = null; sliding = false;
    };
    tr.onpointercancel = () => { start = null; sliding = false; };
    // Held: a play button beside the slider lets the reading drift again.
    const hold = r.hold = e.querySelector('.hold');
    hold.onclick = () => { const m = mine[r.k]; if (!m || m.back) return; hold.classList.add('going'); m.back = performance.now(); m.from = air[r.k]; setTimeout(() => { hold.hidden = true; hold.classList.remove('going'); }, 400); };
    tr.onkeydown = ev => {
      const v = mine[r.k] && !mine[r.k].back ? mine[r.k].v : air[r.k], big = r.step * 10;
      const to = { ArrowUp: v + r.step, ArrowRight: v + r.step, ArrowDown: v - r.step, ArrowLeft: v - r.step, PageUp: v + big, PageDown: v - big, Home: r.min, End: r.max }[ev.key];
      if (to !== undefined) { ev.preventDefault(); set(r, to); }
    };
    list.append(e);
  }
  /** The reading is the visitor's: it stays at v until they let it drift again. */
  function set(r, v) {
    const was = mine[r.k]; v = clamp(Math.round(v / r.step) * r.step, r.min, r.max);
    if (!was || was.back) marks.push({ k: r.k, at: clock, label: '' });
    mine[r.k] = { v }; air[r.k] = v; r.hold.hidden = false; r.hold.classList.remove('going'); apply({ ...air }); paint();
  }
  let d = room(0);
  /** One step of the room: t seconds of the made-up day. */
  const step = t => {
    clock = t; d = room(t); const now = performance.now();
    if (last < 0) for (let i = N - 1; i > 0; i--) { const was = room(t - i * EVERY); for (const r of READINGS) hist[r.k].push(was[r.k]); if (was.event && was.event !== lastEvent) marks.push({ k: was.event === 'window' ? 'co2' : 'pm', at: t - i * EVERY, label: was.event }); lastEvent = was.event; } // the last half minute, as the room was
    for (const r of READINGS) {
      const m = mine[r.k];
      if (!m) { air[r.k] = d[r.k]; continue; }
      if (!m.back) { air[r.k] = m.v; continue; }
      const b = clamp((now - m.back) / BACK, 0, 1); let to = d[r.k]; if (r.wraps) { const span = r.max - r.min; to = m.from + ((((to - m.from) % span) + span * 1.5) % span - span / 2); } // the short way round
      air[r.k] = m.from + (to - m.from) * ease(b); if (r.wraps) air[r.k] = ((air[r.k] - r.min) % (r.max - r.min) + (r.max - r.min)) % (r.max - r.min) + r.min; if (b >= 1) delete mine[r.k];
    }
    if (d.event && d.event !== lastEvent) marks.push({ k: d.event === 'window' ? 'co2' : 'pm', at: t, label: d.event }); lastEvent = d.event;
    apply({ ...air });
    if (last < 0 || t - last >= EVERY) { last = t; for (const r of READINGS) { const h = hist[r.k]; h.push(air[r.k]); if (h.length > N) h.shift(); } while (marks.length && marks[0].at < t - N * EVERY) marks.shift(); }
    if (now - shown >= 50) paint();
  };
  function paint() {
    shown = performance.now(); mood.textContent = t('air.mood', { what: d.mood });
    if (live) { const t = doing(air); if (live.textContent !== t) live.textContent = t; }
    for (const r of READINGS) {
      if (r.card === false) continue;
      const v = air[r.k] ?? d[r.k], m = mine[r.k], text = textOf(r, v), held = !!m && !m.back;
      r.el.querySelector('b').textContent = text; r.el.classList.toggle('held', held);
      r.track.style.setProperty('--u', along(r, v).toFixed(4)); r.track.setAttribute('aria-valuenow', text); r.track.setAttribute('aria-valuetext', r.unit ? `${text} ${r.unit}` : text);
      spark(r.el.querySelector('.g'), hist[r.k], v, r, marks.filter(x => x.k === r.k), clock, held);
    }
  }
  /** The last half minute of a reading, on the slider's own scale: a thin line ending at the value now, the levels that matter as faint
   *  hairlines (their numbers are under the slider), the moments as ticks. */
  function spark(cv, h, now, r, ms, t, held) {
    const px = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, ht = cv.clientHeight; if (!w) return;
    if (cv.width !== Math.round(w * px) || cv.height !== Math.round(ht * px)) { cv.width = Math.round(w * px); cv.height = Math.round(ht * px); }
    const G = 6, end = w - G, c = cv.getContext('2d'), y = v => ht - 3 - along(r, v) * (ht - 8), x = i => end - (h.length - i) * end / N; // G: room on the right for the dot
    c.setTransform(px, 0, 0, px, 0, 0); c.clearRect(0, 0, w, ht); c.lineWidth = 1; c.font = '9px ui-monospace,Menlo,Consolas,monospace'; c.textAlign = 'right'; c.textBaseline = 'bottom';
    for (const v of r.lines) { const ly = Math.round(y(v)) + .5; c.strokeStyle = 'rgba(191,227,232,.18)'; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(0, ly); c.lineTo(w, ly); c.stroke(); c.setLineDash([]); } // labelled under the slider
    c.textAlign = 'left'; c.textBaseline = 'top';
    for (const m of ms) { const mx = Math.round(end - (t - m.at) / EVERY * end / N) + .5; if (mx < 0) continue; c.strokeStyle = 'rgba(69,181,196,.4)'; c.beginPath(); c.moveTo(mx, m.label ? 0 : ht - 8); c.lineTo(mx, ht); c.stroke(); if (m.label && mx < end - 40) { c.fillStyle = 'rgba(69,181,196,.75)'; c.fillText(MARK[m.label] ?? m.label, mx + 3, 0); } }
    c.strokeStyle = held ? 'rgba(127,224,236,1)' : 'rgba(232,234,237,.75)'; c.lineWidth = 1.25; c.beginPath(); h.forEach((v, i) => i && !(r.wraps && Math.abs(v - h[i - 1]) > (r.max - r.min) / 2) ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v))); if (!(r.wraps && h.length && Math.abs(now - h[h.length - 1]) > (r.max - r.min) / 2)) c.lineTo(end, y(now)); c.stroke();
    c.beginPath(); c.arc(end, y(now), 2.5, 0, 7); c.fillStyle = held ? '#7fe0ec' : '#e8eaed'; c.fill();
  }
  return step;
}
