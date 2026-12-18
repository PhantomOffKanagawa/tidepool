// All content registries in one place. src/content/index.js fills them; see docs/ARCHITECTURE.md for each definition's format.
import { cleanParts } from '../native/flora.js';
import { Registry } from '../core/registry.js';
import { clean, num, color, select, text } from '../core/schema.js';
import { clamp } from '../core/math.js';
import { prepareSpecies, cleanName, cleanTags } from './species.js';

/** What a food is. Sizes and lifetimes are normally [least, most]. */
export const FOOD_FIELDS = [
  num('radius', 'Size', .2, 30, .1, [1, 2], { help: 'In pool units.' }), num('life', 'Seconds until it is gone', 1, 900, 1, [40, 60]), num('value', 'Energy for the eater', 0, 1, .005, .05, { single: true, help: '1 fills an animal completely.' }),
  num('drift', 'Carried by the current', 0, 3, .01, 1, { single: true, help: '0: it stays where it is.' }), num('wobble', 'Jitter', 0, 60, 1, 0, { single: true, help: 'How much it trembles by itself, like something alive.' }),
  color('color', 'Color', [100, 60, 80]), num('alpha', 'How solid', 0, 1, .05, undefined, { single: true, help: '0 is invisible, 1 solid. Without it: 0.8.' }), select('shape', 'Shape', [['dot', 'A dot'], ['round', 'A soft round one']], 'dot')];
/** How an area's look colors what is not an animal. */
export const LOOK_FIELDS = [
  num('finScale', 'Size of fins', .2, 3, .05, 1, { single: true, need: true }), color('ripple', 'Rings on the water', [168, 100, 93], { need: true }),
  text('foodColors', 'Food colors', '', { max: 24, help: 'The name of a color that foods list under "colors", such as neon. Without it, or for a food that has none of that name, food has its own color.' })];
/** The water of an area. */
export const WATER_FIELDS = [
  num('tint', 'Tint', 0, 1, .05, .6, { single: true, help: 'How much the water colors what is under it.' }), num('caustics', 'Light on the floor', 0, 4, .05, 1, { single: true, help: 'The moving net of light. 0: none.' }),
  num('shadow', 'Shadows', 0, 1, .01, .33, { single: true, help: 'How dark the shadows of animals are.' }), num('current', 'Current', 0, 10, .1, 1, { single: true, help: 'Strength of the eddies that carry food and bend plants.' }),
  num('stream', 'Stream', -3, 3, .1, 0, { single: true, help: 'A steady pull to the right, as in a river; below 0 to the left. 0: none.' })];
/** How the plants of an area stand. */
export const FLORA_FIELDS = [num('density', 'How many plants', 0, 10, .1, 1, { single: true, help: '1 is a normal floor, 2 twice as many clumps.' }), num('edge', 'Keep to the sides', 0, 1, .05, .7, { single: true, help: '0: anywhere. 1: all along the edges, the middle stays free.' })];
/** The most of each thing an area can hold. Counts are for a pool of 1400×800. */
export const MOST = { fauna: 500, eggs: 100, rare: 10, surface: 200, share: 1000, placed: 60, layers: 40, seed: 40, clump: 60, spread: 500 };
const usual = fields => Object.fromEntries(fields.filter(f => f.def !== undefined).map(f => [f.key, f.def]));

const need = (name, ...fns) => d => { for (const f of fns) if (typeof d[f] !== 'function') throw new Error(`${name} "${d.id}" needs a ${f}() function`); return { fields: [], ...d }; };

export const registries = {
  patterns: new Registry('pattern', need('pattern', 'marks')),
  foods: new Registry('food', d => ({ name: d.id, ...usual(FOOD_FIELDS), colors: {}, ...d })),
  bodies: new Registry('body', d => ({ ...d, name: cleanName(d) })),
  behaviors: new Registry('behavior', d => ({ fields: [], ...d })),
  species: new Registry('species', prepareSpecies),
  plantTypes: new Registry('plant type', need('plant type', 'create', 'translate', 'tip')),
  plants: new Registry('plant', preparePlant),
  layers: new Registry('floor layer', need('floor layer')),
  // food(type): the color of one kind of food in this look
  looks: new Registry('look', d => ({ fields: [], ...d, food: type => (d.foodColors && type.colors[d.foodColors]) || type.color })),
  areas: new Registry('area', prepareArea),
  relations: new Registry('relation', d => ({ every: .5, radius: 60, fields: [], ...d })),
  systems: new Registry('system', d => ({ order: 50, fields: [], ...d }))
};

// Designs come from imported files too, so plain-data definitions are cleaned, not trusted.
const within = (v, lo, hi, def) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : def;
/** { id: number } with odd ids and values left out. */
const amounts = (o, max) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, n]) => /^[a-z]/i.test(id) && within(n, 0, max) !== undefined).map(([id, n]) => [id, clamp(n, 0, max)]));

/** A plant: { id, name, type, params, clump: [lo, hi], spread, tags }. Params may be [lo, hi]: each plant rolls its own. */
export function preparePlant(d) {
  const type = registries.plantTypes.get(d.type);
  const clump = (Array.isArray(d.clump) && d.clump.length === 2 ? d.clump : [3, 7]).map((v, i) => Math.round(within(v, 1, MOST.clump, [3, 7][i]))).sort((a, b) => a - b);
  return { ...d, name: cleanName(d), tags: cleanTags(d), clump, spread: within(d.spread, 0, MOST.spread, 26), params: clean(type.fields, d.params), ...(type.parts && { parts: cleanParts(d.parts ?? [{ kind: 'stem' }], d.id) }) };
}

/** An area: look, water, floor layers, plants and the animals that live there. All plain data. */
export function prepareArea(d) {
  const look = registries.looks.get(d.look || 'natural'), w = d.water || {}, flora = d.flora || {}, eggs = amounts(d.eggs, MOST.eggs);
  for (const id in eggs) eggs[id] = Math.round(eggs[id]);
  return {
    ...d, name: cleanName(d), look: look.id, palette: typeof d.palette === 'string' && d.palette ? d.palette : look.id,
    water: clean(WATER_FIELDS, w),
    floor: (Array.isArray(d.floor) ? d.floor : []).filter(l => l && typeof l === 'object').slice(0, MOST.layers).map(l => ({ type: l.type, ...clean(registries.layers.get(l.type).fields, l) })),
    flora: {
      ...clean(FLORA_FIELDS, flora), plants: amounts(flora.plants, MOST.share),
      // single plants at chosen places: { plant, x, y }, x and y from 0 to 1 across the pool
      placed: (Array.isArray(flora.placed) ? flora.placed : []).filter(q => q && /^[a-z]/i.test(q.plant)).slice(0, MOST.placed).map(q => ({ plant: q.plant, x: within(q.x, 0, 1, .5), y: within(q.y, 0, 1, .5) }))
    },
    ...(typeof d.seed === 'string' && d.seed && { seed: d.seed.slice(0, MOST.seed) }), // another arrangement of the same things; normally the id
    surface: amounts(d.surface, MOST.surface),
    fauna: amounts(d.fauna, MOST.fauna), eggs, rare: amounts(d.rare, MOST.rare)
  };
}
