// What the C++ engine (native/src) needs to know about species, as plain data taken from the content in src/. Used when the firmware is made
// (scripts/native/bake.js) and by the engine in this page (pool.js). Whole numbers are in 1/4096, angles in 1/65536 turn.
import { clean } from '../core/schema.js';
import { registries as R } from '../engine/registries.js';
import { appetite, matches } from '../engine/species.js';
import { mulberry } from '../core/math.js';
import { hslToHex } from '../core/color.js';
import { letters } from './font.js';
import { ACTS, SEES, notices } from '../engine/habits.js';

export const range = v => Array.isArray(v) ? v : [v, v];
export const PATTERNS = ['none', 'patches', 'spots', 'bands', 'countershade', 'stripe', 'saddles', 'rosettes'];
const q12 = v => Math.round(v * 4096), mean = v => (range(v)[0] + range(v)[1]) / 2;
/** The colors and marks of a species, its eyes, and its body: b is an encoded body file (parts.js). The same numbers every time. */
export function buildOf(sp, looks, b) {
  const s = sp.shape, none = [0, 0], p = sp.pattern, wide = b.parts.some(p => p.kind === 'spine') && s.wid ? mean(s.wid) / (b.width / 2) : 1; // marks are measured in body widths
  // patterns with rolled places keep their ranges (see content/patterns); the others are the same for every animal
  const rolled = { patches: { t: [.05, .75], s: [-.9, .9], r: [.55, 1.4], e: [1.1, 1.9] }, spots: { t: [.1, .95], s: [-.85, .85], r: [.7, 1.3], e: [1.3, 2] } }[p.id];
  let fixed = rolled ? [] : R.patterns.get(p.id).marks(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? mean(v) : v])), mulberry(p.seed)); if (p.id === 'countershade') { const long = b.parts.some(p => p.kind === 'spine'); fixed = fixed.filter((_, i) => i % 8 < (long ? 2 : 6)).map(x => ({ ...x, e: long ? 6 : 3 })); } // fewer, longer ones
  return {
    eye: (b.eye || [0, 0, 0]).map(q12), design: b.design, hueDrift: sp.hueDrift,
    fixed: fixed.map(x => [q12(x.t), q12(x.s || 0), q12(x.r * wide), q12(x.e || 1), !!x.band]), amount: rolled ? range(p.amount).map(Math.round) : none, ranges: rolled ? [rolled.t, rolled.s, rolled.r.map(v => v * mean(p.size) * wide), rolled.e].map(r => r.map(q12)) : [none, none, none, none],
    palettes: looks.map(({ palette }) => { const l = sp.palettes[palette] || sp.palettes.natural, total = l.reduce((a, x) => a + (x.weight ?? 1), 0); let sum = 0; return l.map((x, i) => ({ upto: i === l.length - 1 ? 2 : (sum += x.weight ?? 1) / total, colors: [x.base, x.accent || x.base, x.fin || x.base, x.glow || x.fin || [(x.base[0] + 80) % 360, 95, 58]].map(q => q.map(Math.round)), marked: !!x.accent })); })
  };
}
/** Whether the engine knows how this animal is marked. What it looks like is its body file, which whoever asks has to have (pool.js, bake.js). */
export const drawable = sp => PATTERNS.includes(sp.pattern.id);
/** Settings of a behavior or rule that the engine understands. */
export const fieldsOf = d => d.fields.filter(f => f.type === 'num' || f.type === 'toggle' || f.key === 'plant').map(f => f.key);
/** One row for each species, in the order of struct Species. builds and designs: by species id. plants: all kinds, in the order of their numbers.
 *  foods: the kinds of food in the order of the engine's numbers; an engine that is compiled already knows only its own. */
export function speciesRows(species, builds, designs, plants, foods = R.foods.all()) {
  const value = v => typeof v === 'string' ? { plant: v } : typeof v === 'boolean' ? [+v, +v] : range(v), ranges = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, range(v)]));
  return species.map(sp => {
    return {
      id: sp.id, name: sp.name, layer: sp.layer, awake: { day: 1, night: -1 }[sp.awake] || 0, glows: sp.tags.includes('glow'), body: R.bodies.ids().indexOf(sp.body), depth: sp.depth, preySize: sp.preySize, len: range(sp.shape.len), build: builds[sp.id], width: designs[sp.id].width * (sp.body === 'fish' ? .5 : .8),
      move: ranges(sp.move), life: ranges(sp.life), likes: foods.map(f => sp.diet[f.id] || 0), eats: species.map(o => appetite(sp, o)),
      behaviors: Object.entries(sp.behaviors).map(([id, v]) => ({ id, values: fieldsOf(R.behaviors.get(id)).map(k => value(v[k])) })),
      habits: sp.habits.map(h => ({ numbers: [SEES.findIndex(x => x[0] === h.see), ACTS.findIndex(x => x[0] === h.act), { day: 1, night: -1 }[h.time] || 0, +h.calm, ...['within', 'least', 'keep', 'strength', 'speed', 'from', 'to', 'every', 'lasts', 'fright'].map(k => range(h[k])[0])], who: notices(h, sp, { species, plants, foods }) }))
    };
  });
}
/** Behaviors that look for plants name them by a word such as "#shelter": numbers those words in the rows and returns them. */
export function selectors(rows) { const l = []; for (const s of rows) for (const b of s.behaviors) b.values = b.values.map(v => { if (!v.plant) return v; let i = l.indexOf(v.plant); if (i < 0) i = l.push(v.plant) - 1; return [i, i]; }); return l; }

/** Which kinds of plants a word such as "#shelter" means, in the order of `plants`. */
export const plantMask = (word, plants) => plants.map(p => word === 'any' || word === '*' || word === p.id || (word[0] === '#' && p.tags.includes(word.slice(1))));
/** Every relation with the animals and plants it is between, its settings and whether it is on. rules: by id, as in World.rules. */
export const relationRows = (species, plants, rules) => R.relations.all().map(r => { const own = clean(r.fields, rules[r.id]); return { id: r.id, every: r.every, on: rules[r.id]?.on !== false, from: species.map(s => matches(r.from, s)), to: species.map(s => !!r.to && matches(r.to, s)), plants: r.plant ? plantMask(r.plant, plants) : plants.map(() => false), fields: fieldsOf(r).map(k => [k, range(+own[k] || 0)[0]]) }; });
const rgbOf = c => { const h = hslToHex(c); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
/** By which rules animals are colored, in the order of enum Paint. */
export const PAINTS = ['natural', 'neon', 'ink', 'deep'];
/** How food, eggs, fins and ripples look. foods: as for speciesRows(). */
export function lookRow(id, foods = R.foods.all()) { const l = R.looks.get(id), m = /rgba?\(([^)]+)\)/.exec(l.egg.fill || l.egg.stroke || 'rgba(255,230,160,.8)')[1].split(',').map(Number); return { paint: PAINTS.includes(id) ? id : 'natural', fins: l.finScale, foods: foods.map(f => rgbOf(l.food(f))), egg: m, ripple: rgbOf(l.ripple) }; }

/* ---- the same as a list of numbers, in the order in which native/src/web.cpp reads them ---- */
const adds = out => function put(...l) { for (const v of l) if (Array.isArray(v)) put(...v); else out.push(+v || 0); }, sixteens = mask => [0, 16, 32, 48].map(i => mask.slice(i, i + 16).reduce((m, on, k) => on ? m | 1 << k : m, 0));
/** How a species lives, as readLife() in native/src/species_in.h takes it. */
export const lifeNumbers = (s, schema, out = []) => {
  const put = adds(out), M = s.move, L = s.life;
  put(['floor', 'water', 'surface'].indexOf(s.layer), s.body, s.awake, s.glows, s.depth, s.preySize, s.len, s.width, M.speed, M.burst, M.accel, M.turnMax, M.turnGain, M.nerves, L.span, L.drain, L.clutch, L.cooldown, L.hatch, L.cap, L.floor, L.group, s.likes, s.eats);
  const plan = schema.behaviors.map((x, i) => [i, s.behaviors.find(y => y.id === x.id)]).filter(x => x[1]), values = plan.flatMap(x => x[1].values); put(plan.length, plan.map(x => x[0]), values.length, values, s.habits.length, s.habits.map(h => [h.numbers, sixteens(h.who)])); return out;
};
/** How it is colored, as readBuild() takes it: in every palette that b has. */
export const buildNumbers = (b, out = []) => {
  adds(out)(b.hueDrift, b.fixed.length, b.fixed, b.amount, b.ranges, b.palettes.length, b.palettes.map(l => [l.length, l.map(p => [p.upto, p.colors, p.marked])]), b.eye); return out;
};
/** rows: from speciesRows(), each with was and changed. plants: all kinds, in the order of their numbers. rule: the settings of a system by id. */
export function tableNumbers({ schema, rows, look, newPaint, plants, flora, relations, rule }) {
  const out = [], put = (...l) => { for (const v of l) if (Array.isArray(v)) put(...v); else out.push(+v || 0); }, words = selectors(rows);
  for (const id of schema.foods) { const f = R.foods.get(id); put(range(f.radius), range(f.life), f.value, f.drift, f.wobble, f.alpha ?? .8, f.shape === 'round'); }
  for (const s of schema.systems) { const r = rule(s.id); put(s.fields.length ? s.fields.map(k => range(+r[k] || 0)[0]) : 0, r.on !== false); }
  const bits = mask => put(sixteens(mask)), between = schema.relations.map(({ id }) => relations.find(r => r.id === id));
  for (const r of between) put(r.fields.map(x => x[1]), r.on); for (const r of between) { bits(r.from); bits(r.to); bits(r.plants); put(r.every); }
  put(PAINTS.indexOf(look.paint), look.fins, look.foods, look.egg.slice(0, 3), look.egg[3] ?? 1, newPaint, words.length); for (const w of words) bits(plantMask(w, plants)); put(flora.length, ...flora.map(f => [f.length, f]));
  put(rows.length); for (const s of rows) { put(s.was, s.changed); lifeNumbers(s, schema, out); buildNumbers(s.build, out); put(s.build.design.length, s.build.design); const name = letters(s.name || s.id); put(name.length, [...name].map(c => c.charCodeAt(0))); } return out; // the name as scripts/native/export.mjs gives it to a panel
}

