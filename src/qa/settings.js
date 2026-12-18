// What can be chosen for a pool that is checked: the screen it is shown on, the light, the air and the start. One list for the page, its address, its
// notes and the command line (scripts/qa.mjs). A run is a plain object that holds only what differs from the usual, so equal runs look equal.
import { humidityFor } from '../app/panelFields.js';
import { clamp } from '../core/math.js';
import device from '../../native/pool.config.mjs';

const { width: W, height: H, view: V, margin, crowd } = device, screen = (name, cols, rows, view, more) => ({ name, cols, rows, view, margin, crowd, wrap: false, glide: false, ...more });
/** Arrangements. cols, rows: LEDs. view: pool units across the shorter side. margin: how far animals may leave, as a share of that side. */
export const SCREENS = {
  panel: screen('LED panel', W, H, V),
  loop: screen('Wrapped panel', W, H, V, { margin: .15, wrap: true }),
  wide: screen('Two panels, wide', W * 2, H, V),
  tall: screen('Two panels, tall', W, H * 2, V),
  row: screen('Three panels, wide', W * 3, H, V),
  large: screen('Four panels, more pool', W * 2, H * 2, V * 2, { margin: .5, crowd: 1 }),
  fine: screen('Four panels, finer', W * 2, H * 2, V),
  window: screen('Window (16:9)', 160, 90, 720, { margin: .15, crowd: 1 }),
  phone: screen('Phone (9:16)', 90, 160, 560, { margin: .15, crowd: 1 })
};
const num = (group, key, name, min, max, step, usual, show = String) => ({ group, key, name, min, max, step, usual, show }), pick = (group, key, name, options) => ({ group, key, name, options, usual: options[0][0] }), yes = (group, key, name) => ({ group, key, name, yes: true, usual: false }), percent = v => Math.round(v * 100) + ' %';
/** Every setting besides area, animal, number and screen. Those of the group "Screen" are as usual for the arrangement when they are left out. */
export const SETTINGS = [
  num('Screen', 'cols', 'LEDs across', 8, 192, 1), num('Screen', 'rows', 'LEDs down', 8, 192, 1), num('Screen', 'view', 'Zoom', 80, 1600, 10, 0, v => v + ' units'), num('Screen', 'margin', 'Past edge', 0, 1.5, .05, 0, percent), num('Screen', 'crowd', 'Fullness', .2, 3, .1, 0, percent), yes('Screen', 'wrap', 'Wrap around the edges'), yes('Screen', 'glide', 'Smooth motion'), // glide: LEDs glide from one picture to the next, which a panel does not do; the pool itself stays the same
  pick('Light', 'sky', 'Time of day', [['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night'], ['cycle', 'A day in 4 minutes']]), pick('Light', 'season', 'Time of year', [['none', 'No seasons'], ['spring', 'Spring'], ['summer', 'Summer'], ['autumn', 'Autumn'], ['winter', 'Winter'], ['cycle', 'A year in 4 minutes']]),
  num('Air', 'co2', 'CO₂', 400, 3000, 50, 600, v => v + ' ppm'), num('Air', 'temp', 'Temperature', 8, 36, .5, device.comfort ?? 22, v => v + ' °C'), num('Air', 'hum', 'Humidity', 10, 90, 1, humidityFor(device.growth), v => v + ' %'), num('Air', 'pm', 'Fine dust', 0, 100, 5, 5, v => v + ' µg/m³'),
  yes('Start', 'eggs', 'Start from eggs')
];
/** A reading of the air is one number, or keyframes: "500@0,2200@90,500@180" is value@second. It goes straight from one to the next, and starts over after the last. */
export const keyed = s => s?.group === 'Air', MOST_KEYS = 12;
export function keyframes(v) { return typeof v === 'string' && v.includes('@') ? v.split(',').map(k => k.split('@').map(x => x.trim() ? +x : NaN)).map(([y, t]) => [t, y]) : null; }
export const written = keys => keys.map(([t, y]) => `${y}@${t}`).join(',');
/** Sorted, within the limits, from second 0 on. null when nothing sensible is left. */
function tidyKeys(v, s) {
  const l = (keyframes(v) || []).filter(([t, y]) => Number.isFinite(t) && Number.isFinite(y) && t >= 0).map(([t, y]) => [Math.round(Math.min(3600, t)), +clamp(Math.round(y / s.step) * s.step, s.min, s.max).toFixed(2)]).sort((a, b) => a[0] - b[0]).filter(([t], i, all) => !i || t !== all[i - 1][0]).slice(0, MOST_KEYS);
  if (!l.length) return null; l[0][0] = 0; return l.length === 1 ? l[0][1] : written(l);
}
/** The value of a reading at this second, whether it changes or not. */
export function valueAt(v, t) {
  const l = keyframes(v); if (!l) return v; const at = t % l.at(-1)[0], i = l.findIndex(([x]) => x > at), [t0, a] = l[i - 1], [t1, b] = l[i]; return a + (b - a) * (at - t0) / (t1 - t0);
}
const BY = Object.fromEntries(SETTINGS.map(s => [s.key, s]));
const usual = (run, s) => s.group === 'Screen' ? SCREENS[run.screen][s.key] : s.usual;
/** The value of a setting in this run. */
export const value = (run, key) => run[key] ?? usual(run, BY[key]);
/** Any object, also from an address or a note, as a run: known settings only, within their limits, always in the same order. */
export function tidy(raw = {}) {
  const whole = (v, lo, hi, d) => v !== '' && v != null && Number.isFinite(+v) ? clamp(Math.round(+v), lo, hi) : d, word = v => /^[a-z0-9_-]{1,40}$/i.test(v || '') ? String(v) : '';
  const run = { area: word(raw.area) || 'pond', seed: whole(raw.seed, 1, 9999, 1), screen: Object.hasOwn(SCREENS, raw.screen ?? '') ? raw.screen : 'panel' }, animal = word(raw.animal); if (animal) { run.animal = animal; run.count = whole(raw.count, 1, 12, 3); }
  for (const s of SETTINGS) {
    let v = raw[s.key]; if (v === undefined || v === null || v === '') continue;
    if (s.yes) v = v === true || v === 'true'; else if (s.options) { if (!s.options.some(([k]) => k === v)) continue; } else if (keyed(s) && keyframes(v)) { v = tidyKeys(v, s); if (v === null) continue; } else { if (!Number.isFinite(+v)) continue; if (+v === usual(run, s)) continue; /* the usual value need not lie on a step */ v = +clamp(Math.round(+v / s.step) * s.step, s.min, s.max).toFixed(2); }
    if (v !== usual(run, s)) run[s.key] = v;
  }
  return run;
}
/** The run with other settings. Another arrangement takes its own size along. */
export function change(run, changes) { const r = { ...run }; if (changes.screen && changes.screen !== run.screen) for (const s of SETTINGS) if (s.group === 'Screen') delete r[s.key]; return tidy({ ...r, ...changes }); }
/** What the pool is shown on, with all its numbers. */
export const screenOf = run => ({ ...SCREENS[run.screen || 'panel'], ...Object.fromEntries(SETTINGS.filter(s => s.group === 'Screen' && run[s.key] !== undefined).map(s => [s.key, run[s.key]])) });
/** A value in words; for keyframes from where to where. */
export const shown = (s, v) => { const l = keyframes(v)?.map(k => k[1]); return l ? `${Math.min(...l)} to ${s.show(Math.max(...l))}` : s.show(v); };
/** What is unusual, in words: ['Night', 'CO₂ 2000 ppm']. */
export const summary = run => SETTINGS.filter(s => run[s.key] !== undefined && s.key !== 'cols' && s.key !== 'rows').map(s => s.options ? s.options.find(([k]) => k === run[s.key])[1] : s.yes ? (run[s.key] ? s.name : `No: ${s.name}`) : `${s.name} ${shown(s, run[s.key])}`);
export const describe = run => { const s = screenOf(run); return [s.name, `${s.cols} × ${s.rows} LEDs`, ...summary(run)].join(', '); };
/** The part of an address that stands for a run. */
export const query = (run, more = {}) => new URLSearchParams(Object.entries({ ...run, ...more }).filter(([, v]) => v !== undefined && v !== '' && v !== false || v === false && SCREENS[run.screen]?.wrap)).toString();

/** Pools worth comparing with the chosen one: what each of them changes. */
export const VARIANTS = [
  ...Object.entries(SCREENS).map(([k, s]) => ({ group: 'Screens', name: s.name, set: { screen: k } })),
  ...[['Dusk', { sky: 'dusk' }], ['Night', { sky: 'night' }], ['A day in 4 minutes', { sky: 'cycle' }], ['Spring', { season: 'spring' }], ['Summer', { season: 'summer' }], ['Autumn', { season: 'autumn' }], ['Winter', { season: 'winter' }], ['A year in 4 minutes', { season: 'cycle' }], ['Winter night', { sky: 'night', season: 'winter' }]].map(([name, set]) => ({ group: 'Light', name, set })),
  ...[
    ['Clean, 450 ppm', { co2: 450 }], ['Stale, 2000 ppm', { co2: 2000 }], ['Cold, 14 °C', { temp: 14 }], ['Hot, 30 °C', { temp: 30 }], ['Dry, 15 %', { hum: 15 }], ['Humid, 80 %', { hum: 80 }], ['No dust', { pm: 0 }], ['Dusty, 80 µg/m³', { pm: 80 }], ['Stale, hot and dry', { co2: 2000, temp: 30, hum: 15 }]
  ].map(([name, set]) => ({ group: 'Steady air', name, set })),
  ...[
    ['Clean to stale and back', { co2: '450@0,2200@90,450@180' }], ['Stale, then a window opens', { co2: '2200@0,2200@60,500@75,500@120,2200@180' }], ['Cold to hot and back', { temp: '14@0,30@90,14@180' }], ['Sudden frost', { temp: '22@0,22@60,10@70,10@120,22@180' }],
    ['Dry to humid and back', { hum: '15@0,80@90,15@180' }], ['Clean to dusty and back', { pm: '0@0,80@90,0@180' }], ['A day in a room', { co2: '500@0,2000@100,500@120,900@240', temp: '18@0,24@110,21@125,18@240', hum: '35@0,60@100,40@125,35@240' }]
  ].map(([name, set]) => ({ group: 'Changing air', name, set })),
  { group: 'Start', name: 'From eggs', set: { eggs: true } }
];
/** Is this variant what is chosen? */
export const isOn = (run, v) => Object.entries(v.set).every(([k, x]) => k === 'screen' ? run.screen === x : value(run, k) === x);
/** The same without it. */
export const without = v => Object.fromEntries(Object.keys(v.set).map(k => [k, k === 'screen' ? 'panel' : BY[k].usual]));
