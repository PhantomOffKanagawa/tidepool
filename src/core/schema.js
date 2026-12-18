// Fields describe every tunable value once. The same list gives defaults, clamps bad input,
// and rolls random values.
//
// A field: { key, label, type, def, group?, help?, ... }
//   num:    min, max, step. A value may be [lo, hi]: each individual rolls its own.
//   color:  def is [h, s, l]
//   select: options [[value, label], ...] or a function returning that (for registries filled later)
//   toggle: def true | false        text: def string
//   ref:    the id of other content, kept as text. to: the registries it may come from; tags: the registry whose "#tag" it may be;
//           words: other words it may be, such as "any"; bodies: "body:ray" too
//
// Around fields, shapes say what a whole definition may contain (see "whole definitions" below): problems() reports what is wrong with a
// value, and jsonSchema() writes the same rules for editors. src/engine/kinds.js has the shape of every kind of content.
import { clamp, rand, rnd, pick } from './math.js';
import { isHsl, hexToHsl, HEX } from './color.js';

export const num = (key, label, min, max, step, def, extra) => ({ type: 'num', key, label, min, max, step, def, ...extra });
export const color = (key, label, def, extra) => ({ type: 'color', key, label, def, ...extra });
export const select = (key, label, options, def, extra) => ({ type: 'select', key, label, options, def, ...extra });
export const toggle = (key, label, def, extra) => ({ type: 'toggle', key, label, def, ...extra });
export const text = (key, label, def, extra) => ({ type: 'text', key, label, def, ...extra });
export const ref = (key, label, to, def, extra) => ({ type: 'ref', key, label, to, def, ...extra });
/** Put the same extras (usually a group) on several fields. */
export const group = (name, ...fields) => fields.map(f => ({ group: name, ...f }));

export const optionsOf = f => typeof f.options === 'function' ? f.options() : f.options;
const copy = v => Array.isArray(v) ? v.slice() : v;

export function cleanValue(f, v) {
  if (f.type === 'num') {
    const ok = x => typeof x === 'number' && Number.isFinite(x);
    if (!f.single && Array.isArray(v) && v.length === 2 && v.every(ok)) { const a = clamp(Math.min(...v), f.min, f.max), b = clamp(Math.max(...v), f.min, f.max); return a === b ? a : [a, b]; }
    return ok(v) ? clamp(v, f.min, f.max) : copy(f.def);
  }
  if (f.type === 'color') return isHsl(v) ? [((v[0] % 360) + 360) % 360, clamp(v[1], 0, 100), clamp(v[2], 0, 100)] : typeof v === 'string' && HEX.test(v) ? hexToHsl(v) : copy(f.def);
  if (f.type === 'select') { const o = optionsOf(f); return o.some(([x]) => x === v) ? v : f.def; }
  if (f.type === 'toggle') return typeof v === 'boolean' ? v : f.def;
  return typeof v === 'string' ? v.slice(0, f.max || 60) : f.def;
}
/** A complete, safe set of values: missing or invalid ones become the default. Unknown keys are dropped. */
export function clean(fields, values) {
  const out = {};
  for (const f of fields) out[f.key] = cleanValue(f, values ? values[f.key] : undefined);
  return out;
}
/** Resolve [lo, hi] ranges to one value each, for a new individual. Pass a seeded `random` to get the same roll again. */
export function roll(fields, values, random = rnd) {
  const out = {};
  for (const f of fields) { const v = values[f.key]; out[f.key] = f.type === 'num' && Array.isArray(v) ? snap(f, v[0] + (v[1] - v[0]) * random()) : copy(v); }
  return out;
}
/** Random values within the limits, for the tests. `calm` 0..1 keeps numbers nearer the current ones. */
export function randomValues(fields, current = {}, calm = 0) {
  const out = {};
  for (const f of fields) {
    if (f.type === 'num') {
      const r = snap(f, rand(f.min, f.max)), c = current[f.key];
      out[f.key] = typeof c === 'number' ? snap(f, c + (r - c) * (1 - calm)) : r;
    } else if (f.type === 'color') out[f.key] = [Math.floor(rand(360)), Math.round(rand(50, 100)), Math.round(rand(35, 75))];
    else if (f.type === 'select') out[f.key] = pick(optionsOf(f))[0];
    else if (f.type === 'toggle') out[f.key] = rnd() < .5;
    else out[f.key] = current[f.key] ?? f.def;
  }
  return out;
}
const snap = (f, v) => f.step >= 1 ? clamp(Math.round(v / f.step) * f.step, f.min, f.max) : v;

/* ---- whole definitions ----
 * A shape is a field, or one of these around fields. Every shape inside an object has a key; `need: true` makes it required.
 *   object: fields [shape...]; pick { on, of: { value: [shape...] } } adds the shapes that go with the value of one key (a floor layer's
 *           settings go with its type); orTrue: `true` stands for "all as usual"
 *   list:   of shape; least, most
 *   map:    of shape, for every value; keys: a ref or text shape for the names; must: [names that have to be there]
 *   any:    not looked at
 * A num may also say single (never [least, most]) and whole (no fractions); a text may say max and like (a RegExp) with what (in words).
 * ctx: { ids(registry) -> [id], tags(registry) -> [tag] }, to look up refs. */
export const object = (key, label, fields, extra) => ({ type: 'object', key, label, fields, ...extra });
export const list = (key, label, of, extra) => ({ type: 'list', key, label, of, ...extra });
export const map = (key, label, keys, of, extra) => ({ type: 'map', key, label, keys, of, ...extra });

const show = v => { const s = JSON.stringify(v); return s === undefined ? String(v) : s.length > 70 ? s.slice(0, 67) + '...' : s; };
const some = l => l.length > 14 ? `${l.slice(0, 14).join(', ')} and ${l.length - 14} more` : l.join(', ');
/** How many letters have to change to turn one word into the other. */
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
  return row[b.length];
}
/** The word of the list that was probably meant, for typos. */
export function meant(word, words) { let best = null, least = Math.max(2, Math.floor(String(word).length / 3)) + 1; for (const w of words) { const d = apart(String(word).toLowerCase(), w.toLowerCase()); if (d < least) { least = d; best = w; } } return best; }
const refWords = (f, ctx) => [...f.to.flatMap(k => ctx.ids(k)), ...(f.words || [])], refTags = (f, ctx) => f.tags ? ctx.tags(f.tags) : [];
function refFits(f, v, ctx) { return typeof v === 'string' && (refWords(f, ctx).includes(v) || (v[0] === '#' && refTags(f, ctx).includes(v.slice(1))) || (!!f.bodies && v.startsWith('body:') && ctx.ids('bodies').includes(v.slice(5)))); }
/** What a shape allows, in words. */
export function allowed(f, ctx) {
  const range = `${f.min} to ${f.max}`;
  if (f.type === 'num') return f.single ? `a ${f.whole ? 'whole ' : ''}number from ${range}` : `a ${f.whole ? 'whole ' : ''}number from ${range}, or [least, most] within that`;
  if (f.type === 'color') return '[hue from 0 up to 360, saturation 0 to 100, lightness 0 to 100]';
  if (f.type === 'select') return `one of ${optionsOf(f).map(o => o[0]).join(', ')}`;
  if (f.type === 'toggle') return 'true or false';
  if (f.type === 'text') return f.what || `text of at most ${f.max || 60} letters`;
  if (f.type === 'ref') return [`the id of one of the ${f.to.join(' or ')} (${some(refWords(f, ctx))})`, ...(f.tags ? [`"#" and a tag of the ${f.tags} (${some(refTags(f, ctx).map(t => '#' + t))})`] : []), ...(f.bodies ? [`"body:" and a kind of body (${some(ctx.ids('bodies'))})`] : [])].join(', or ');
  if (f.type === 'list') return f.least && f.least === f.most ? `a list of exactly ${f.most}` : `a list${f.most ? ` of at most ${f.most}` : ''}${f.least ? ` with at least ${f.least}` : ''}`;
  if (f.type === 'object') return `${f.orTrue ? 'true, or ' : ''}{ ... } with ${some(f.fields.map(x => x.key))}`;
  return f.type === 'map' ? '{ name: value, ... }' : 'anything';
}
const fieldsFor = (f, v) => { const more = f.pick && v && Object.hasOwn(f.pick.of, v[f.pick.on]) ? f.pick.of[v[f.pick.on]] : null; return more ? [...f.fields, ...more] : f.fields; };
/** Everything that is wrong with a value: [{ at, wrong, allowed, help }]. at: where, such as "move.speed". Nothing is changed or filled in. */
export function problems(f, v, at, ctx, out = []) {
  const about = [f.label, f.help].filter(Boolean).join(': '), bad = (wrong, can = allowed(f, ctx), where = at) => { out.push({ at: where, wrong, allowed: can, ...(about && where === at && { help: about }) }); return out; };
  const number = x => typeof x === 'number' && Number.isFinite(x), fits = x => number(x) && x >= f.min - 1e-9 && x <= f.max + 1e-9 && (!f.whole || Number.isInteger(x));
  if (f.type === 'num') {
    if (Array.isArray(v) && !f.single) { if (v.length !== 2 || !v.every(number)) return bad(`is ${show(v)}, not two numbers`); if (!v.every(fits)) return bad(`is ${show(v)}, outside its limits`); if (v[0] >= v[1]) return bad(`is ${show(v)}: the smaller number comes first, and one number is enough when both are the same`); return out; }
    if (!number(v)) return bad(`is ${show(v)}, not a number`); if (!fits(v)) return bad(v < f.min || v > f.max ? `is ${v}, outside its limits` : `is ${v}, not a whole number`); return out;
  }
  if (f.type === 'color') return isHsl(v) && v[0] >= 0 && v[0] < 360 && v[1] >= 0 && v[1] <= 100 && v[2] >= 0 && v[2] <= 100 ? out : bad(`is ${show(v)}, not a color`);
  if (f.type === 'select') { if (optionsOf(f).some(o => o[0] === v)) return out; const m = typeof v === 'string' && meant(v, optionsOf(f).map(o => String(o[0]))); return bad(`is ${show(v)}, which is not one of the choices${m ? ` (did you mean "${m}"?)` : ''}`); }
  if (f.type === 'toggle') return typeof v === 'boolean' ? out : bad(`is ${show(v)}, not true or false`);
  if (f.type === 'text') { if (typeof v !== 'string') return bad(`is ${show(v)}, not text`); if (v.length > (f.max || 60)) return bad(`is ${v.length} letters long`); if (f.like && !f.like.test(v)) return bad(`is ${show(v)}`); return out; }
  if (f.type === 'ref') { if (refFits(f, v, ctx)) return out; const m = typeof v === 'string' && meant(v, [...refWords(f, ctx), ...refTags(f, ctx).map(t => '#' + t)]); return bad(typeof v === 'string' ? `is "${v}", and there is no such thing${m ? ` (did you mean "${m}"?)` : ''}` : `is ${show(v)}, not an id`); }
  if (f.type === 'list') {
    if (!Array.isArray(v)) return bad(`is ${show(v)}, not a list`); if (f.most && v.length > f.most) bad(`has ${v.length} entries`); if (f.least && v.length < f.least) bad(`has ${v.length} entries`);
    v.forEach((x, i) => problems(f.of, x, `${at}[${i}]`, ctx, out)); return out;
  }
  const isObject = v && typeof v === 'object' && !Array.isArray(v);
  if (f.type === 'map') {
    if (!isObject) return bad(`is ${show(v)}, not { name: value, ... }`);
    for (const k of f.must || []) if (!Object.hasOwn(v, k)) bad(`has no "${k}", which it needs`, `"${k}" and any others`);
    for (const [k, x] of Object.entries(v)) {
      const odd = f.keys ? problems(f.keys, k, '', ctx) : [];
      if (odd.length) out.push({ at: `${at}.${k}`, wrong: f.keys.type === 'ref' ? odd[0].wrong.replace(/^is "[^"]*", and /, 'is not known: ') : 'is not a name that can stand here', allowed: odd[0].allowed, ...(about && { help: about }) }); else problems(f.of, x, `${at}.${k}`, ctx, out);
    }
    return out;
  }
  if (f.type === 'object') {
    if (f.orTrue && v === true) return out; if (!isObject) return bad(`is ${show(v)}, not { ... }`);
    const fields = fieldsFor(f, v), known = fields.map(x => x.key), later = f.pick ? Object.values(f.pick.of).flat().map(x => x.key) : [], dot = at ? at + '.' : '';
    for (const k of Object.keys(v)) if (!known.includes(k)) {
      if (later.includes(k) && !Object.hasOwn(f.pick.of, v[f.pick.on])) continue; // its own mistake is reported for the key that picks
      const m = meant(k, [...known.filter(x => !Object.hasOwn(v, x)), ...known]); bad(`is not a setting that exists here${m ? ` (did you mean "${m}"?)` : ''}${later.includes(k) ? `: it belongs to another ${f.pick.on}` : ''}`, some(known), dot + k);
    }
    for (const x of fields) { if (v[x.key] !== undefined) problems(x, v[x.key], dot + x.key, ctx, out); else if (x.need) out.push({ at: dot + x.key, wrong: 'is missing', allowed: allowed(x, ctx), ...((x.help || x.label) && { help: [x.label, x.help].filter(Boolean).join(': ') }) }); }
    return out;
  }
  return out;
}
/** One problem as a sentence. */
export const sentence = p => `${p.at} ${p.wrong}. Allowed: ${p.allowed}.${p.help ? ` (${p.help})` : ''}`;

/** What is wrong with a list of fields as it is written in a behavior, rule, layer, pattern or kind of body or plant: [{ at, wrong, allowed }]. */
export function fieldProblems(fields, reserved = []) {
  const out = [], seen = new Set(reserved), TYPES = { num: ['min', 'max', 'step', 'single', 'whole'], color: [], select: ['options'], toggle: [], text: ['max'], ref: ['to', 'tags', 'words', 'bodies'] }, ALWAYS = ['type', 'key', 'label', 'def', 'group', 'help'];
  if (!Array.isArray(fields)) return [{ at: 'fields', wrong: `is ${show(fields)}, not a list`, allowed: 'a list of fields' }];
  fields.forEach((f, i) => {
    const at = `fields[${i}]${f && typeof f.key === 'string' ? ` (${f.key})` : ''}`, bad = (wrong, can) => out.push({ at, wrong, allowed: can });
    if (!f || typeof f !== 'object' || !Object.hasOwn(TYPES, f.type)) { bad(`has the type ${show(f && f.type)}`, `one of ${Object.keys(TYPES).join(', ')}`); return; }
    for (const k of Object.keys(f)) if (!ALWAYS.includes(k) && !TYPES[f.type].includes(k)) { const m = meant(k, [...ALWAYS, ...TYPES[f.type]]); bad(`has "${k}", which a ${f.type} field does not have${m ? ` (did you mean "${m}"?)` : ''}`, [...ALWAYS, ...TYPES[f.type]].join(', ')); }
    if (typeof f.key !== 'string' || !/^[a-zA-Z]\w*$/.test(f.key)) bad(`has the key ${show(f.key)}`, 'a name of letters and digits; it becomes a member of a C++ struct'); else if (seen.has(f.key)) bad('uses a key that is taken already', 'another key'); seen.add(f.key);
    if (typeof f.label !== 'string' || !f.label) bad('has no label', 'a few words that say what it is');
    if (f.help !== undefined && (typeof f.help !== 'string' || !f.help)) bad('has an empty help', 'a sentence, or no help at all');
    if (f.type === 'num' && !(f.min < f.max && f.step > 0)) bad(`has min ${show(f.min)}, max ${show(f.max)}, step ${show(f.step)}`, 'min below max, and a step above 0');
    if (f.type === 'select' && !(optionsOf(f)?.length > 0 && optionsOf(f).every(o => Array.isArray(o) && o.length === 2))) bad('has no options', '[[value, label], ...]');
    if (f.type === 'ref' && !Array.isArray(f.to)) bad('does not say what it refers to', 'to: ["plants"], for example');
    if (f.type !== 'ref' && JSON.stringify(cleanValue(f, f.def)) !== JSON.stringify(f.def)) bad(`has the usual value ${show(f.def)}, which its own limits do not allow`, f.type === 'num' && f.min < f.max ? `${f.min} to ${f.max}` : 'a value of its type');
  });
  return out;
}

/** The same rules as JSON Schema (draft 2020-12), for editors and language models. */
export function jsonSchema(f, ctx) {
  const about = [f.label, f.help].filter(Boolean).join(': '), d = o => about ? { description: about, ...o } : o, number = { type: f.whole ? 'integer' : 'number', minimum: f.min, maximum: f.max };
  if (f.type === 'num') return d(f.single ? number : { anyOf: [number, { type: 'array', items: number, minItems: 2, maxItems: 2 }] });
  if (f.type === 'color') return d({ type: 'array', prefixItems: [{ type: 'number', minimum: 0, exclusiveMaximum: 360 }, { type: 'number', minimum: 0, maximum: 100 }, { type: 'number', minimum: 0, maximum: 100 }], minItems: 3, maxItems: 3 });
  if (f.type === 'select') return d({ enum: optionsOf(f).map(o => o[0]) });
  if (f.type === 'toggle') return d({ type: 'boolean' });
  if (f.type === 'text') return d({ type: 'string', maxLength: f.max || 60, ...(f.like && { pattern: f.like.source }) });
  if (f.type === 'ref') { const words = { enum: refWords(f, ctx) }; return d(f.tags || f.bodies ? { anyOf: [words, ...(f.tags ? [{ enum: refTags(f, ctx).map(t => '#' + t) }] : []), ...(f.bodies ? [{ enum: ctx.ids('bodies').map(b => 'body:' + b) }] : [])] } : words); }
  if (f.type === 'list') return d({ type: 'array', items: jsonSchema(f.of, ctx), ...(f.least && { minItems: f.least }), ...(f.most && { maxItems: f.most }) });
  if (f.type === 'map') return d({ type: 'object', ...(f.keys && { propertyNames: jsonSchema({ ...f.keys, label: '', help: '' }, ctx) }), additionalProperties: jsonSchema(f.of, ctx), ...(f.must && { required: f.must }) });
  if (f.type === 'object') {
    const props = l => Object.fromEntries(l.map(x => [x.key, jsonSchema(x, ctx)])), need = l => { const n = l.filter(x => x.need).map(x => x.key); return n.length ? { required: n } : {}; }, cases = f.pick ? Object.entries(f.pick.of) : [];
    const later = Object.fromEntries(cases.flatMap(([, l]) => l.map(x => [x.key, true])));
    const o = { type: 'object', properties: { ...later, ...props(f.fields) }, ...need(f.fields), additionalProperties: false, ...(cases.length && { allOf: cases.map(([value, l]) => ({ if: { properties: { [f.pick.on]: { const: value } }, required: [f.pick.on] }, then: { properties: props(l), ...need(l) } })) }) };
    return d(f.orTrue ? { anyOf: [{ const: true }, o] } : o);
  }
  return d({});
}
