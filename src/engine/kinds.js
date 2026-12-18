// What a file of each kind of content may contain: one shape for each (core/schema.js), put together from the same fields that fill in
// defaults when content is registered. `npm run qa -- content` and the tests report what problemsOf() finds; docs/schema holds the same
// rules as JSON Schema. Nothing here runs in the page.
import { num, color, select, toggle, text, ref, object, list, map, problems, fieldProblems, jsonSchema } from '../core/schema.js';
import { ID as ID_RULE } from '../core/registry.js';
import { registries as R, FOOD_FIELDS, LOOK_FIELDS, WATER_FIELDS, FLORA_FIELDS, MOST } from './registries.js';
import { SIZE_FIELDS, MOVE_FIELDS, LIFE_FIELDS, TRAIT_FIELDS, PALETTE_FIELDS, LIKING, NAME, MOST_TAGS, matches } from './species.js';
import { HABIT_FIELDS, MOST_HABITS } from './habits.js';
import { PARTS, DRIVERS, BODY, ROLES, ENDS, LIMITS, check as checkBody } from '../native/parts.js';
import { PARTS as PLANT_PARTS, MOST_PARTS, partFields, check as checkPlant } from '../native/flora.js';

/** Kinds whose files are plain data, and what one of them is called. */
export const DATA = { foods: 'food', bodies: 'kind of body', behaviors: 'behavior', species: 'animal', plants: 'plant', layers: 'floor layer', looks: 'look', areas: 'area', relations: 'relation', systems: 'rule' };
const ID = text('id', 'Id', '', { max: 40, need: true, like: ID_RULE, what: 'a small letter, then letters and digits: the name of the file without .json', help: 'The name everything else uses for it. The same as the name of the file.' });
const NOTE = text('note', 'Note', '', { max: 600, help: 'For people: what this is and why it is the way it is. Nothing reads it.' });
const TAGS = list('tags', 'Tags', text('tag', 'Tag', '', { max: 24, like: /^[a-z][a-z0-9]*$/, what: 'a word of small letters and digits' }), { most: MOST_TAGS, help: 'Words that others use to mean a group, as "#small" in a diet or "#shelter" for a home.' });
const count = (key, label, max, extra) => num(key, label, 0, max, 1, 0, { single: true, ...extra });
/** A list of fields: looked at by fieldProblems(), which knows what a field is. */
const FIELDS = { type: 'any', key: 'fields', label: 'Settings', help: 'One field for each setting, in the order of the members of its C++ struct.' };
const HELP = text('help', 'What it does', '', { max: 400, need: true, help: 'One or two sentences for whoever chooses it.' });
const ctx = { ids: kind => R[kind].ids(), tags: kind => [...new Set(R[kind].all().flatMap(d => d.tags || []))] };
const ANIMAL = { tags: 'species', bodies: true, words: ['*'] }, PLANT = { tags: 'plants', words: ['any', '*'] };

/** A part or driver setting of a body (native/parts.js) as a field: one number, with its unit in words. */
const UNIT = { len: 'In body lengths.', deg: 'In degrees.', sec: 'In seconds.', hz: 'Times a second.' };
const bodyField = f => num(f.key, f.label, f.min, f.max, f.step, f.def, { single: true, help: [f.help, /body lengths|egrees|econds|a second/.test(f.help || '') ? '' : UNIT[f.unit]].filter(Boolean).join(' ') || undefined });
const bodyShape = () => object('', 'The body of an animal', [
  { ...ID, what: 'the id of its animal: the name of the file without .body.json' },
  list('eye', 'Eyes', num('', 'Part of a body length', 0, 1, .001, 0, { single: true }), { least: 3, most: 3, help: '[ahead of the head joint, out to the side, radius], in body lengths. Without it the animal shows no eyes.' }),
  map('drivers', 'Drivers', text('', 'Name', '', { max: 24 }), object('', 'Driver', [select('kind', 'Kind', Object.entries(DRIVERS).map(([k, d]) => [k, d.name]), 'wave', { need: true })], { pick: { on: 'kind', of: Object.fromEntries(Object.entries(DRIVERS).map(([k, d]) => [k, d.fields.map(bodyField)])) } }), { help: `What makes parts move: each has a name that parts listen to. At most ${LIMITS.drivers}. ${Object.entries(DRIVERS).map(([k, d]) => `${k}: ${d.help}`).join(' ')}` }),
  ...Object.entries(BODY).map(([k, s]) => object(k, s.name, [...s.fields.map(bodyField), ...(s.flags || []).map(x => toggle(x, x, false)), ...(s.driver ? [text('driver', 'Its driver', '', { max: 24, need: true, help: 'The name of a wave, squeeze or stroke.' })] : [])], { need: !s.optional })),
  list('parts', 'Parts', object('', 'Part', [
    select('kind', 'Kind', Object.entries(PARTS).map(([k, p]) => [k, p.name]), 'oval', { need: true }), text('name', 'Name', '', { max: 30 }), select('role', 'Color', ROLES.map(r => [r, r]), 'body', { help: 'Which of the animal\'s colors it takes.' }),
    toggle('main', 'The main body', false, { help: 'Exactly one part is: an outline, an oval, a body on a spine or a flapping body.' }), toggle('detail', 'A detail', false, { help: 'Left out where the animal is only a few LEDs long.' })
  ], { pick: { on: 'kind', of: Object.fromEntries(Object.entries(PARTS).map(([k, K]) => [k, [
    ...(K.pair ? [toggle('pair', 'On both sides', false)] : []), ...(K.count ? [num('count', 'How many', K.count[0], K.count[1], 1, K.count[2], { single: true, whole: true })] : []), ...(K.joints ? [num('joints', 'Joints', K.joints[0], K.joints[1], 1, K.joints[2], { single: true, whole: true })] : []),
    ...(K.ends ? [select('end', 'End piece', ENDS.map(e => [e, e]), 'none')] : []), ...(K.opens ? [text('open', 'Driver that opens it', '', { max: 24 })] : []), ...(K.drives ? [{ type: 'any', key: 'drive', label: `Drivers it listens to: a name, or a list of at most ${K.drives}` }] : []),
    ...(K.points ? [list('points', 'Points', list('', 'Point', num('', 'Body lengths', -2, 2, .001, 0, { single: true }), { least: 2, most: 2 }), { least: 3, most: LIMITS.points, need: true, help: '[forward, sideways] in body lengths, from front to back along one side; the other side is mirrored.' })] : []),
    ...K.fields.map(bodyField)]])) } }), { least: 1, most: LIMITS.parts, need: true, help: `Drawn in this order. ${Object.entries(PARTS).filter(([, p]) => p.help).map(([k, p]) => `${k}: ${p.help}`).join(' ')}` })
]);

function shapes() {
  const layers = R.layers.all(), types = R.plantTypes.all(), patterns = R.patterns.all();
  return {
    foods: object('', 'A food', [ID, NAME, NOTE, ...FOOD_FIELDS, map('colors', 'Colors in other looks', text('', 'Name', '', { max: 24 }), color('', 'Color', [0, 0, 50]), { help: 'Its color where a look asks for one by this name (foodColors in src/content/looks).' })]),
    bodies: object('', 'A kind of body', [ID, NAME, NOTE]),
    behaviors: object('', 'A behavior', [ID, NAME, NOTE, HELP, count('order', 'Order', 1000, { need: true, help: 'Lower runs first; later ones can overrule earlier ones.' }), FIELDS]),
    systems: object('', 'A rule of the whole pool', [ID, NAME, NOTE, HELP, count('order', 'Order', 1000, { help: 'Lower runs first. Without it: 50.' }), FIELDS]),
    relations: object('', 'A relation between neighbors', [ID, NAME, NOTE, HELP, ref('from', 'Who', ['species'], '', { ...ANIMAL, need: true, help: 'The animal it starts from: an id, #tag, body:kind or *.' }), ref('to', 'And whom', ['species'], '', { ...ANIMAL, help: 'The other animal. Give this or plant.' }), ref('plant', 'And which plant', ['plants'], '', { ...PLANT, help: 'A plant instead of a second animal: an id or #tag.' }),
      num('radius', 'How near', 1, 600, 1, 60, { single: true, help: 'In pool units, plus half the length of the first animal.' }), num('every', 'How often (seconds)', .05, 60, .05, .5, { single: true }), FIELDS]),
    layers: object('', 'A kind of floor layer', [ID, NAME, NOTE, FIELDS]),
    looks: object('', 'A look', [ID, NAME, NOTE, ...LOOK_FIELDS, object('egg', 'Eggs', ['fill', 'stroke'].map(k => text(k, k === 'fill' ? 'Filled with' : 'Outlined with', '', { max: 40, like: /^rgba?\(\s*[\d.]+\s*(,\s*[\d.]+\s*){2,3}\)$/, what: 'a color as rgba(red, green, blue, how solid), such as rgba(255,230,160,.8)' })), { need: true })]),
    species: object('', 'An animal', [ID, NAME, NOTE, select('body', 'Kind of body', R.bodies.options(), 'fish', { need: true, help: 'What sort of animal it is, for others to name as body:<kind> in a diet or a relation. What it looks like is the parts in <id>.body.json beside this file.' }), TAGS, ...TRAIT_FIELDS,
      object('shape', 'Size', SIZE_FIELDS, { help: 'len is its length in pool units. Everything else about its looks is in <id>.body.json.' }),
      object('move', 'Movement', MOVE_FIELDS), object('life', 'Life', LIFE_FIELDS),
      map('diet', 'Diet', ref('', 'What', ['foods', 'species'], '', ANIMAL), LIKING, { help: 'What it eats and how much it likes each: a food, an animal, #tag, body:kind or *. Who flees from whom follows from this.' }),
      object('behaviors', 'Behaviors', R.behaviors.all().map(b => object(b.id, b.name, b.fields, { orTrue: true, help: b.help })), { help: 'What it does: true for a behavior as it usually is, or { settings }. Without this: wander, banks and spacing.' }),
      list('habits', 'Habits', object('', 'Habit', HABIT_FIELDS), { most: MOST_HABITS, help: 'Behavior as plain data: what it notices, what it does about that, and when.' }),
      object('pattern', 'Pattern', [select('id', 'Markings', R.patterns.options(), 'none', { need: true }), toggle('vary', 'Each animal its own', true), num('seed', 'Arrangement', 1, 1e9, 1, 1, { single: true, whole: true, help: 'Another number places the marks differently.' })], { pick: { on: 'id', of: Object.fromEntries(patterns.map(p => [p.id, p.fields])) } }),
      map('palettes', 'Colorings', text('', 'Name', '', { max: 24 }), list('', 'Colorings', object('', 'Coloring', PALETTE_FIELDS), { least: 1 }), { need: true, must: ['natural'], help: 'By name. An area picks one with "palette" (normally the id of its look); "natural" is used wherever that name is missing. Each animal wears one of the list.' })
    ]),
    plants: object('', 'A plant', [ID, NAME, NOTE, select('type', 'Kind of plant', R.plantTypes.options(), 'weed', { need: true, help: 'Which settings "params" has: src/content/plantTypes.' }), TAGS,
      list('clump', 'How many stand together', num('', 'Plants', 1, MOST.clump, 1, 3, { single: true, whole: true }), { least: 2, most: 2, help: '[least, most] in one clump.' }), num('spread', 'How far apart', 0, MOST.spread, 1, 26, { single: true, help: 'Size of a clump, in pool units.' })
    ], { pick: { on: 'type', of: Object.fromEntries(types.map(t => [t.id, [object('params', 'Settings', t.fields), ...(t.parts ? [list('parts', 'Parts', object('', 'Part', [select('kind', 'Kind', Object.entries(PLANT_PARTS).map(([k, p]) => [k, p.name]), 'stem', { need: true })], { pick: { on: 'kind', of: Object.fromEntries(Object.keys(PLANT_PARTS).map(k => [k, partFields(k)])) } }), { least: 1, most: MOST_PARTS, help: 'Drawn in this order. Leaves and buds need a stem before them.' })] : [])]])) } }),
    areas: object('', 'An area', [{ ...ID, like: /^[a-z][a-z0-9]*$/, what: 'small letters and digits only, because it is a word in the page address: the name of the file without .json' }, NAME, NOTE,
      ref('look', 'Look', ['looks'], 'natural', { help: 'How things are colored. Without it: natural.' }), text('palette', 'Colorings of the animals', '', { max: 24, help: 'The name of the colorings the animals wear here. Without it: the id of the look.' }),
      text('seed', 'Arrangement', '', { max: MOST.seed, help: 'Any word: another one arranges the same floor and plants differently. Without it: the id.' }), object('water', 'Water', WATER_FIELDS),
      list('floor', 'Floor', object('', 'Layer', [select('type', 'Kind', layers.map(l => [l.id, l.name]), 'gradient', { need: true })], { pick: { on: 'type', of: Object.fromEntries(layers.map(l => [l.id, l.fields])) } }), { most: MOST.layers, need: true, help: 'Layers, painted in this order. Each kind is a file in src/content/layers.' }),
      object('flora', 'Plants on the floor', [...FLORA_FIELDS, map('plants', 'Which plants', ref('', 'Plant', ['plants'], ''), count('', 'Share', MOST.share, { step: .1 }), { help: 'Each plant with its share: 2 next to 1 gives twice as many clumps.' }),
        list('placed', 'Single plants at chosen places', object('', 'Placed plant', [ref('plant', 'Plant', ['plants'], '', { need: true }), num('x', 'Across', 0, 1, .01, .5, { single: true, help: '0 is the left edge, 1 the right.' }), num('y', 'Down', 0, 1, .01, .5, { single: true, help: '0 is the top edge, 1 the bottom.' })]), { most: MOST.placed })]),
      map('surface', 'Floating plants', ref('', 'Plant', ['plants'], ''), count('', 'How many', MOST.surface), { help: 'How many of each float in a pool of 1400×800.' }),
      map('fauna', 'Animals', ref('', 'Animal', ['species'], ''), count('', 'How many', MOST.fauna, { step: .1 }), { need: true, help: 'How many of each live in a pool of 1400×800. Smaller pools get fewer.' }),
      map('eggs', 'Eggs to start from', ref('', 'Animal', ['species'], ''), count('', 'How many', MOST.eggs, { whole: true }), { help: 'For a pool that starts from eggs.' }),
      map('rare', 'Rare guests', ref('', 'Animal', ['species'], ''), count('', 'How likely', MOST.rare, { step: .1 }), { help: 'Animals that come by now and then: a higher number is likelier than a lower one.' })]),
    body: bodyShape()
  };
}

const selects = word => R.species.all().some(s => matches(word, s));
/** What a shape cannot say: things that depend on each other. Each returns [{ at, wrong, allowed }]. */
const MORE = {
  species(d) {
    const out = [];
    (Array.isArray(d.habits) ? d.habits : []).forEach((h, i) => {
      const who = h?.who, any = who === undefined || who === 'any' || who === '*', at = `habits[${i}].who`; if (any || typeof who !== 'string') return;
      if (h.see === 'animal' && !selects(who)) out.push({ at, wrong: `is "${who}", which is no animal`, allowed: 'an animal\'s id, #tag, body:kind or any' });
      if (h.see === 'food' && !R.foods.has(who)) out.push({ at, wrong: `is "${who}", which is no food`, allowed: `one of ${R.foods.ids().join(', ')}, or any` });
      if (h.see === 'plant' && !R.plants.all().some(p => p.id === who || (who[0] === '#' && p.tags.includes(who.slice(1))))) out.push({ at, wrong: `is "${who}", which is no plant`, allowed: 'a plant\'s id, #tag or any' });
    });
    return out;
  },
  plants(d) { const type = R.plantTypes.find(d.type); if (!type?.parts || !Array.isArray(d.parts)) return []; try { checkPlant({ id: d.id, parts: d.parts }); return []; } catch (e) { return [{ at: 'parts', wrong: `do not make a plant: ${e.message.replace(/^[^:]*: /, '')}`, allowed: 'see PARTS in src/native/flora.js' }]; } },
  relations(d) { return !d.to === !d.plant ? [{ at: 'to', wrong: d.to ? 'and plant are both there' : 'and plant are both missing', allowed: 'either "to" (a second animal) or "plant"' }] : []; },
  areas(d) {
    const out = [];
    for (const id of Object.keys(d.surface && typeof d.surface === 'object' ? d.surface : {})) { const p = R.plants.find(id), t = p && R.plantTypes.find(p.type); if (t && t.layer !== 'surface') out.push({ at: `surface.${id}`, wrong: 'grows on the floor and cannot float', allowed: 'plants of a floating kind; this one belongs in flora.plants' }); }
    const names = [...new Set(R.species.all().flatMap(s => Object.keys(s.palettes)))];
    if (typeof d.palette === 'string' && !R.looks.has(d.palette) && !names.includes(d.palette)) out.push({ at: 'palette', wrong: `is "${d.palette}", and no animal has colorings of that name`, allowed: `one of ${names.join(', ')}` });
    return out;
  },
  body(d) { try { checkBody(d); return []; } catch (e) { return [{ at: 'parts', wrong: `do not make a body: ${e.message.replace(/^[^:]*: /, '')}`, allowed: 'see PARTS, DRIVERS and BODY in src/native/parts.js' }]; } }
};
/** Everything wrong with one definition as it is written in its file: [{ at, wrong, allowed, help }]. kind: a folder of src/content, or 'body'.
 *  id: what the file is called, when that is known. */
export function problemsOf(kind, def, id) {
  const shape = shapes()[kind]; if (!shape) throw new Error(`"${kind}" is not a kind with plain data`);
  const out = problems(shape, def, '', ctx); if (!def || typeof def !== 'object') return out;
  if (id !== undefined && typeof def.id === 'string' && def.id !== id) out.push({ at: 'id', wrong: `is "${def.id}", but the file is called ${id}`, allowed: 'the name of the file' });
  if (shape.fields.includes(FIELDS) && def.fields !== undefined) out.push(...fieldProblems(def.fields, kind === 'layers' ? ['type'] : kind === 'systems' ? ['on'] : []));
  if (!out.length) out.push(...(MORE[kind]?.(def) || [])); // only on what is well-formed
  return out;
}
/** What is wrong with a definition that is code (a pattern or a kind of plant): its fields, and the functions it needs. */
export function codeProblems(kind, def) {
  const NEEDS = { patterns: ['marks'], plantTypes: ['create', 'translate', 'tip'] }, RESERVED = { patterns: ['id', 'vary', 'seed'], plantTypes: [] }, out = [];
  for (const k of ['id', 'name']) if (typeof def?.[k] !== 'string' || !def[k]) out.push({ at: k, wrong: 'is missing', allowed: 'text' }); if (!def) return out;
  for (const fn of NEEDS[kind]) if (typeof def[fn] !== 'function') out.push({ at: fn, wrong: 'is missing', allowed: `a function ${fn}()` });
  if (kind === 'plantTypes' && !['floor', 'surface'].includes(def.layer)) out.push({ at: 'layer', wrong: `is ${JSON.stringify(def.layer)}`, allowed: 'floor or surface' });
  return [...out, ...fieldProblems(def.fields ?? [], RESERVED[kind])];
}

/** A list of fields as JSON Schema. */
const FIELD_SCHEMA = { type: 'array', description: FIELDS.help, items: { type: 'object', required: ['type', 'key', 'label', 'def'], additionalProperties: false, properties: {
  type: { enum: ['num', 'color', 'select', 'toggle', 'text', 'ref'], description: 'num: a number, or [least, most] so that each one rolls its own. color: [hue, saturation, lightness]. select: one of options. toggle: true or false. text. ref: the id of other content.' },
  key: { type: 'string', pattern: '^[a-zA-Z]\\w*$', description: 'Its name in content files and in the C++ struct.' }, label: { type: 'string', description: 'A few words that say what it is.' }, help: { type: 'string', description: 'What it does, where the label does not say enough.' },
  def: { description: 'The usual value.' }, min: { type: 'number' }, max: { type: 'number' }, step: { type: 'number', exclusiveMinimum: 0 }, single: { type: 'boolean' }, whole: { type: 'boolean' },
  options: { type: 'array', items: { type: 'array', minItems: 2, maxItems: 2 }, description: '[[value, label], ...]' }, group: { type: 'string' }, to: { type: 'array', items: { type: 'string' } }, tags: { type: 'string' }, words: { type: 'array', items: { type: 'string' } }, bodies: { type: 'boolean' } } } };
/** JSON Schema for every kind with plain data: { name: schema }. name is the folder, or species.body for <id>.body.json. */
export function schemas() {
  const all = shapes(), out = {};
  for (const [kind, shape] of Object.entries(all)) {
    const s = jsonSchema(shape, ctx); if (shape.fields.includes(FIELDS)) s.properties.fields = FIELD_SCHEMA;
    out[kind === 'body' ? 'species.body' : kind] = { $schema: 'https://json-schema.org/draft/2020-12/schema', title: shape.label, description: `Generated from src/engine/kinds.js by scripts/gen-content.mjs. For src/content/${kind === 'body' ? 'species/<id>.body.json' : kind + '/<id>.json'}.`, ...s };
  }
  return out;
}
