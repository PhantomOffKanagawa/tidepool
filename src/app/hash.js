// The page address holds the settings: #neon-pixel-78x78-eggs-co2-1400. Tokens are joined with hyphens.
//   area id (pond, ink, neon, reef...), bones, nohud, readings, eggs, demo, fps (the frame counter), perf (for scripts/shot.mjs)
//   pixel, 78x78 (any WxH) or w120 (fit the window), led-12 (that, with LEDs of 12 pixels), view-220 (pool units across the shorter side), margin-150 (% of that side that animals swim past the edge), wrap (out on one side, in on the other), crowd-120, floor-60,
//   fill-80, square | plain, gap-20, flat, still (no smooth motion: every picture is exactly one step of the pool, as on a panel without it),
//   sharp-2 | sharp-0.5 | sharp-max (smooth: at most so many million LEDs from the engine, or one for every pixel; without it about one million)
//   co2-1200, temp-22.5 (below zero: temp-m5), hum-40, pm-35 (PM2.5), sky-clock | night | cycle (day and night), season-now | spring | summer | autumn | winter | cycle, guests-never | 10min | 1h | 3h | 1d | 3d | 1w (how often rare ones come), names-never | 30s | 1min | 5min | 15min | 1h (how often one is named), namefor-20 (for how many seconds), life-10m | 1h | 7d
import { COMFORT } from '../engine/climate.js';
import { registries } from '../engine/registries.js';
import { clamp } from '../core/math.js';
import { GUEST_TIMES, NAME_TIMES } from './panelFields.js';
import { usualView } from '../render/view.js';
/** Day and night. */
export const SKIES = [['day', 'Always day'], ['clock', 'As it is here now'], ['night', 'Always night'], ['cycle', 'A day in 4 minutes']];
/** The time of year: light, how tall plants get, breeding, and rare guests. */
export const SEASONS = [['none', 'No seasons'], ['now', 'As it is here now'], ['spring', 'Always spring'], ['summer', 'Always summer'], ['autumn', 'Always autumn'], ['winter', 'Always winter'], ['cycle', 'A year in 4 minutes']];
export const LIFE = [['10m', '10 min', 1], ['1h', '1 hour', 6], ['6h', '6 hours', 36], ['7d', 'a week', 7 * 86400 / 600], ['30d', 'a month', 30 * 86400 / 600]];

/** How fine the Smooth view may be, in millions of LEDs that the engine fills: 0 leaves it to the page, Infinity is one for every pixel. */
export const SHARP = [[0, 'Automatic'], [.5, 'Half a million'], [1, '1 million'], [2, '2 million'], [4, '4 million'], [Infinity, 'Every pixel']];
/** 0: as fits the window. Older addresses have a zoom instead. */
const view = (units, zoom) => units > 0 ? clamp(Math.round(units), 100, 1600) : zoom > 0 && zoom !== 1 ? clamp(Math.round(usualView(Math.min(globalThis.innerWidth || 800, globalThis.innerHeight || 800)) / zoom / 10) * 10, 100, 1600) : 0;
/** The page opens on LEDs of this many pixels, as many as fit the window; an address that names a size or a number of LEDs across says otherwise. */
const LED = 15;
export function readHash(text = location.hash) {
  const t = text.replace(/^#/, '').toLowerCase().replace(/temp--/, 'temp-m').split('-'), has = k => t.includes(k), after = k => { const i = t.indexOf(k); return i < 0 ? undefined : t[i + 1]; };
  const n = (k, d) => { const v = after(k); return /^m?\d+(\.\d+)?$/.test(v || '') ? +v.replace('m', '-') : d; };
  const size = t.map(x => /^(\d+)x(\d+)$/.exec(x)).find(Boolean), fit = t.map(x => /^w(\d+)$/.exec(x)).find(Boolean), on = !has('smooth');
  return {
    area: registries.areas.ids().find(id => has(id.toLowerCase())) || 'pond',
    pixels: {
      on, fit: !size, led: has('led') ? clamp(n('led', 0), 3, 60) : size || fit ? 0 : LED, view: view(n('view', 0), n('zoom', 100) / 100), margin: clamp(n('margin', 15) / 100, 0, 1.5), crowd: clamp(n('crowd', 100) / 100, .2, 3), floor: clamp(n('floor', 100) / 100, .1, 1),
      cols: size ? clamp(+size[1], 8, 512) : fit ? clamp(+fit[1], 8, 512) : 96, rows: size ? clamp(+size[2], 8, 512) : 78, fill: clamp(n('fill', 100) / 100, .2, 1),
      wrap: has('wrap'), shape: has('square') ? 'square' : has('plain') ? 'plain' : 'round', gap: clamp(n('gap', 14) / 100, 0, .7), vivid: !has('flat'), glide: !has('still'), sharp: after('sharp') === 'max' ? Infinity : SHARP.some(([v]) => v === n('sharp', 0)) ? n('sharp', 0) : 0
    },
    air: { co2: clamp(n('co2', 600), 300, 5000), temp: clamp(n('temp', COMFORT), -10, 45), hum: clamp(n('hum', 50), 0, 100), pm: clamp(n('pm', 5), 0, 500) }, sky: SKIES.some(([k]) => k === after('sky')) ? after('sky') : 'day', season: SEASONS.some(([k]) => k === after('season')) ? after('season') : 'none', guests: GUEST_TIMES.some(([k]) => k === after('guests')) ? after('guests') : '', names: NAME_TIMES.some(([k]) => k === after('names')) ? after('names') : '', nameFor: has('namefor') ? clamp(n('namefor', 15), 3, 60) : 0, demo: has('demo'), life: Math.max(0, LIFE.findIndex(l => l[0] === after('life'))),
    bones: has('bones'), readings: has('readings'), eggs: has('eggs'), hud: has('nohud') ? false : null, fps: has('fps'), perf: has('perf')
  };
}
export function writeHash(app) {
  const s = app.settings, p = s.pixels, a = app.pool.airTarget, t = [], opt = (k, v, d) => { if (v !== d) t.push(k, v); };
  if (s.area !== 'pond') t.push(s.area);
  const usual = p.on && p.fit && p.led === LED; if (!usual) t.push(p.on ? 'pixel' : 'smooth', p.fit ? 'w' + p.cols : p.cols + 'x' + p.rows);
  if (p.shape !== 'round') t.push(p.shape); if (p.fit && !usual) opt('led', p.led, 0); opt('gap', Math.round(p.gap * 100), 14); opt('fill', Math.round(p.fill * 100), 100); if (!p.vivid) t.push('flat'); if (!p.glide) t.push('still'); if (p.sharp) t.push('sharp', p.sharp === Infinity ? 'max' : p.sharp);
  if (p.wrap) t.push('wrap'); opt('view', p.view, 0); for (const [k, d] of [['margin', 15], ['crowd', 100], ['floor', 100]]) opt(k, Math.round(p[k] * 100), d);
  for (const k of ['eggs', 'bones', 'readings', 'fps']) if (s[k]) t.push(k); if (s.life) t.push('life', LIFE[s.life][0]);
  if (app.pool.demo) t.push('demo'); else { opt('co2', Math.round(a.co2), 600); const temp = a.temp === COMFORT ? COMFORT : Math.round(a.temp * 2) / 2; opt('temp', temp < 0 ? 'm' + -temp : temp, COMFORT); opt('hum', Math.round(a.hum), 50); opt('pm', Math.round(a.pm), 5); }
  opt('sky', app.pool.sky || 'day', 'day'); opt('season', app.pool.season || 'none', 'none'); opt('guests', s.guests || '', ''); opt('names', s.names || '', ''); opt('namefor', s.nameFor || 0, 0);
  if (s.hud === false) t.push('nohud'); if (s.perf) t.push('perf');
  try { history.replaceState(null, '', t.length ? '#' + t.join('-') : location.pathname + location.search); } catch {}
}
