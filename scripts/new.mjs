// Writes a starter file for new content: npm run new -- <kind> <id> [--from <existing id>]
// A whole animal, its life and its looks: npm run new -- animal <id> --from <animal> [--area <area>] (scripts/native/animal.mjs).
// --from copies existing content under the new id instead. Kinds are the folders of src/content ("area" or "areas" both work).
// Plain data is written as .json, with what to do next said on the screen, since a .json file holds no comments. Only patterns and kinds
// of plants are .js: they hold functions. An animal is two files, so `species` means the same as `animal` and needs --from.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS, filesOf, format, isCode, readJson, root as home } from './content.mjs';
import { genContent } from './gen-content.mjs';

/** "stingRay" -> "Sting ray" */
const title = id => { const s = id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').toLowerCase(); return s[0].toUpperCase() + s.slice(1); };
const num = (key, label, min, max, step, def, extra) => ({ type: 'num', key, label, min, max, step, def, ...extra }), color = (key, label, def) => ({ type: 'color', key, label, def });

/** Kinds that are code: the text of the file. */
const CODE = {
  patterns: (id, name) => `import { num } from '../../core/schema.js';
// A mark: t along the body (0 head .. 1 tail), s across (-1 .. 1), r radius in body widths, e stretch along the body.
// Or a band all the way round: { band: true, t, r, edge }.
export default {
  id: '${id}', name: '${name}',
  fields: [num('amount', 'Marks', 1, 20, 1, 6), num('size', 'Size', .05, 1, .01, .2)],
  marks: (p, random) => Array.from({ length: p.amount }, (_, i) => ({ t: .15 + .7 * i / p.amount, s: random() * .6 - .3, r: p.size * (.8 + random() * .4), e: 1.4 }))
};
`,
  plantTypes: (id, name) => `import { madeFields, reachOf, reachTip } from './_made.js';
// A kind of plant that is put together from parts (PARTS in src/native/flora.js), which the engine draws. 'bleaches': what air does to it,
// one of none, dries, bleaches and melts. A plant of this type lists its parts: see src/content/plants.
export default { id: '${id}', name: '${name}', layer: 'floor', parts: true, fields: madeFields('bleaches'), create(p) { p.reach = reachOf(p.def.parts); }, translate() {}, tip: reachTip };
`
};
/** Kinds that are plain data: [what is written, what to say about it]. */
const DATA = {
  bodies: (id, name) => [{ id, name }, `A kind of body is a word for a sort of animal. An animal takes it with "body": "${id}", and others then mean all of them with "body:${id}" in a diet or a relation. What an animal looks like is its own body file (src/content/species/<id>.body.json).`],
  behaviors: (id, name) => [{ id, name, help: 'Likes the middle of the pool.', order: 30, fields: [num('pull', 'Strength', 0, 4, .1, .6, { help: 'How hard this pulls compared with its other behaviors.' })] },
    `This is its name and its settings. What it does is a function you add to native/src/behaviors.cpp, where the settings are p.pull and so on:\n  PORTED(${id}) { if (c.fear > .3f) return; s.toward(WIDE / 2, HIGH / 2, p.pull); }\nThen: npm run finish. Without the function the engine leaves the behavior out, and npm run native says so.\nTo use it, add "${id}": true to the behaviors of an animal. Simple things need no code at all: see "habits" in docs/MAKE.md.`],
  plants: (id, name) => [{ id, name, type: 'weed', tags: ['shelter'], clump: [3, 6], spread: 26, params: { height: [8, 14], seg: [9, 14], stem: [3, 5], color: [140, 45, 24], vary: 12, leaf: [8, 13] } },
    `Its type names a file in src/content/plantTypes, which lists what "params" may hold. To see it, add "${id}": 1 to flora.plants of an area.`],
  foods: (id, name) => [{ id, name, radius: [1.6, 2.4], life: [40, 60], value: .1, drift: .6, wobble: 6, color: [48, 70, 60], alpha: .9, shape: 'round', colors: { neon: [48, 100, 65] } },
    'Nothing eats it until the diet of an animal names it, and nothing drops it until a rule in native/src/systems.cpp does. The engine knows it after npm run finish.'],
  layers: (id, name) => [{ id, name, fields: [color('color', 'Color', [45, 35, 60]), num('strength', 'Strength', 0, 1, .05, .3), num('size', 'Size', 2, 60, 1, 14), num('density', 'How many', .1, 4, .1, 1)] },
    `This is its name and its settings. The engine paints it, for LEDs and for the smooth view alike, with a function you add to native/src/floors.h:\n  PORTED(${id}) { const Ink c = ink(p.color); for (int i = 0, n = many(fminf(AREA / 12000 * p.density.lo, 800)); i < n; i++) { const float x = between(0, WIDE), y = between(0, HIGH); soft(rgb, x, y, any(p.size), c, p.strength.lo, 0, p.strength.lo); } }\nA color arrives as p.<key> (h, s, l), any other setting as p.<key>.lo and .hi. Throw only the dice of floors.h (between, any, r1), so the floor stays put. Then: npm run finish.\nTo see it, add { "type": "${id}" } to the floor of an area.`],
  looks: (id, name) => [{ id, name, finScale: 1, ripple: [45, 60, 90], egg: { fill: 'rgba(255,240,210,.8)' } },
    `The colors of food, eggs and rings in areas with this look. How animals are painted is one of the engine's own styles (PAINTS in src/native/tables.js): a look with a new id is painted like natural. To see it, set "look": "${id}" in an area.`],
  areas: (id, name) => [{
    id, name, look: 'natural', water: { tint: .4, caustics: .8, shadow: .3, current: 1 },
    floor: [{ type: 'gradient', inner: [170, 40, 40], mid: [180, 48, 28], outer: [195, 60, 14] }, { type: 'grain' }, { type: 'rocks', size: [10, 34], density: .8 }, { type: 'vignette' }],
    flora: { density: 1, edge: .7, plants: { pondweed: 2, reefgrass: 1 } }, surface: { lilypad: 2 }, fauna: { minnow: 30, koi: 5 }, eggs: { minnow: 3, koi: 2 }
  }, `Open it with #${id} in the address. Floor layers are painted in order (src/content/layers); numbers of animals and floating plants are for a pool of 1400 x 800. For the panel, add "${id}" to areas in native/pool.config.mjs.`],
  relations: (id, name) => [{ id, name, help: 'Small fish calm down next to plants that give shelter.', from: '#small', plant: '#shelter', radius: 40, every: .5, fields: [num('radius', 'This near', 5, 150, 1, 40), num('calm', 'Energy it gains (per second)', 0, .03, .0005, .002)] },
    `This says who it is between and its settings: "from" is an animal, #tag or body:kind; "plant" a plant or #tag, or use "to" for a second animal instead. What happens is a function you add to native/src/relations.cpp, where the settings are r.calm and so on:\n  PORTED(${id}) { a.fear *= .5f; a.energy = fminf(1, a.energy + r.calm * dt); }\nThen: npm run finish. Without the function the engine leaves the relation out, and npm run native says so.`],
  systems: (id, name) => [{ id, name, order: 65, help: 'Drops of rain make rings on the water.', fields: [num('rate', 'Drops per second', 0, 5, .1, .5)] },
    `This is its name and its settings, with limits and usual values. What it does is a function you add to native/src/systems.cpp, where the settings are r.rate and so on:\n  PORTED(${id}) { if (rnd() < r.rate * dt) w.ripple(rnd() * WIDE, rnd() * HIGH, 2, .5f); }\nThen: npm run finish. Without the function the engine leaves the rule out, and npm run native says so.`]
};

/** create(['species', 'shark', '--from', 'pike']) writes the file and returns what to tell the user. Throws when it can't. at: another copy of the project. */
export function create(words, at = home) {
  const args = [...words], f = args.findIndex(a => a === '--from' || a.startsWith('--from=')); let from;
  if (f >= 0) { const eq = args[f].slice(7); from = eq || args[f + 1]; args.splice(f, eq ? 1 : 2); if (!from) throw new Error('--from needs the id to copy.'); }
  const [kindArg, id] = args;
  if (!kindArg || !id || args.length > 2) throw new Error(`Usage: npm run new -- <kind> <id> [--from <existing id>]\nKinds: ${KINDS.join(', ')}, and animal (a species with a body of its own)`);
  const kind = kindOf(kindArg); if (!kind) throw new Error(`There is no kind "${kindArg}". Kinds: ${KINDS.join(', ')}, and animal`);
  if (!/^[a-z][a-zA-Z0-9_-]*$/.test(id)) throw new Error(`"${id}" can't be an id. Start with a small letter and use only letters and digits, like "stingray".`);
  if (kind === 'species') throw new Error(`An animal is two files, how it lives and what it looks like, both copied from the animal it is most like: npm run new -- animal ${id} --from <animal> --area <area>`);
  if (kind === 'areas' && !/^[a-z][a-z0-9]*$/.test(id)) throw new Error(`An area's id is part of the page address, so use only small letters and digits, like "${id.toLowerCase().replace(/[^a-z0-9]/g, '')}".`);
  const ids = new Map(filesOf(kind, at).map(x => [x.id, x])), end = isCode(kind) ? '.js' : '.json', name = `src/content/${kind}/${id}${end}`, file = join(at, name);
  if (ids.has(id) || existsSync(file)) throw new Error(`${kind} already has "${id}" (${name}). Pick another id, or edit that file.`);
  if (from && !ids.has(from)) throw new Error(`${kind} has no "${from}" to copy. It has: ${[...ids.keys()].join(', ')}`);
  let text, more = '';
  if (isCode(kind)) text = from ? copy(readFileSync(ids.get(from).path, 'utf8'), from, id) : CODE[kind](id, title(id));
  else if (from) { const { id: was, name: called, ...rest } = readJson(ids.get(from).path); text = format({ id, name: title(id), ...rest }); }
  else { const [def, say] = DATA[kind](id, title(id)); text = format(def); more = '\n' + say; }
  writeFileSync(file, text, { flag: 'wx' }); genContent(at);
  return `Wrote ${name}. It is picked up by the next build, or right away by npm run dev. What it may contain: docs/schema/${kind}.schema.json; npm run qa -- content checks it.${more}`;
}
function kindOf(word) { const w = word.toLowerCase(), singular = { bodies: 'body', species: 'species' }; return KINDS.find(k => w === k.toLowerCase() || w === (singular[k] || k.slice(0, -1)).toLowerCase()); }
/** The text of a .js file under another id. */
function copy(text, from, id) {
  const string = `'(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*"`;
  return text.replace(new RegExp(`\\bid:(\\s*)(['"\`])${from}\\2(?:(\\s*,\\s*name:\\s*)(?:${string}))?`), (_, gap, q, name) => `id:${gap}'${id}'${name ? `${name}'${title(id)}'` : ''}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const [kind, id, ...rest] = process.argv.slice(2), word = k => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : undefined; };
    if (kind === 'animal' || kind === 'species') { const { createAnimal } = await import('./native/animal.mjs'); console.log(await createAnimal(id, word('from'), home, { area: word('area'), count: word('count') === undefined ? 2 : +word('count') })); }
    else console.log(create(process.argv.slice(2)));
  } catch (e) { console.error(e.message); process.exit(1); }
}
