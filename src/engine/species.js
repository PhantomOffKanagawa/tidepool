// What a species is made of: the settings every animal has, and who eats whom. The engine rolls each animal from them (native/src).
import { num, color, select, text, group, clean, cleanValue } from '../core/schema.js';
import { isHsl } from '../core/color.js';
import { registries } from './registries.js';
import { cleanHabits } from './habits.js';

/** How big an animal is. Everything else about its looks is in its body file (src/content/species/<id>.body.json). */
export const SIZE_FIELDS = group('Size', num('len', 'Length', 6, 260, 1, 60, { help: 'In pool units. A koi is about 60; a 32 LED panel shows about 250 across.' }),
  num('wid', 'Width its marks are measured in', .02, 1, .01, undefined, { help: 'In body lengths, and only for a body on a spine: the marks of its pattern are sized for a body this wide. Without it: half the width of the outline in its body file.' }));
/** How any creature moves, whatever its body. */
export const MOVE_FIELDS = group('Movement',
  num('speed', 'Cruising speed', 4, 140, 1, 44, { help: 'Pool units a second when nothing is going on.' }),
  num('burst', 'Burst (× speed)', 1, 6, .1, 2.3, { help: 'How much faster than cruising it gets when it hunts, strikes or flees.' }),
  num('accel', 'Acceleration', 1, 10, .1, 5, { help: 'Low: slow to get going, like something heavy. High: at full speed at once.' }),
  num('turnMax', 'Fastest turn', .5, 8, .1, 2.8, { help: 'The tightest curve it can swim. Low: wide, calm arcs.' }),
  num('turnGain', 'Turn eagerness', .5, 8, .1, 2.6, { help: 'How hard it turns toward where it wants to go. High looks nervous, low looks lazy.' }),
  num('nerves', 'Dash when scared', 0, 3, .1, 1.3, { help: 'How far it darts away at a fright. 0: it stays calm.' }));
export const LIFE_FIELDS = group('Life',
  num('span', 'Lifespan (seconds at 10 min mode)', 60, 3000, 10, 600, { help: 'How long it lives. The longer, the fewer come and go.' }),
  num('drain', 'Hunger (energy per second)', .001, .03, .0005, .0055, { help: 'How fast it gets hungry. High: it looks for food nearly always.' }),
  num('clutch', 'Eggs per clutch', 0, 12, 1, 2, { help: '0: it lays none, and newcomers swim in from outside.' }),
  num('cooldown', 'Seconds between clutches', 10, 400, 5, 60, { help: 'How long after laying eggs until it can again.' }),
  num('hatch', 'Hatching time', 4, 120, 1, [18, 30], { help: 'Seconds until its eggs hatch.' }),
  num('cap', 'Most at once', 1, 120, 1, 16, { help: 'No more eggs are laid above this many.' }),
  num('floor', 'Newcomers arrive below', 0, 30, 1, 1, { help: 'When fewer than this are left, others swim in from the edge.' }),
  num('group', 'Group size', 1, 20, 1, 1, { help: 'How many arrive together.' }));
export const LAYERS = [['floor', 'On the floor'], ['water', 'In the water'], ['surface', 'Near the surface']];

/** When it is lively. The rest of the day it is slow, does not hunt and needs less. Only matters when the pool has day and night. */
export const AWAKE = [['always', 'Always'], ['day', 'By day'], ['night', 'At night']];
/** What an animal is besides its body, movement and life. */
export const TRAIT_FIELDS = [
  select('layer', 'Where it lives', LAYERS, 'water', { help: 'Floor animals pass under the others, surface animals over them.' }),
  select('awake', 'When it is lively', AWAKE, 'always', { help: 'The rest of the day it is slow, does not hunt and needs less. Only matters when the pool has day and night.' }),
  num('depth', 'Height above the floor', 0, 1, .05, .7, { single: true, help: 'Sets how far away its shadow falls. 0: it lies on the floor.' }),
  num('preySize', 'Largest prey (× its own length)', .05, 2, .05, .6, { single: true, help: 'It only hunts animals up to this long, compared with itself.' }),
  num('hueDrift', 'Color drift', 0, 60, 1, 5, { single: true, help: 'How many degrees of hue one animal may differ from the next.' })];
/** One way an animal can be colored. Without accent its pattern is not drawn. */
export const PALETTE_FIELDS = [
  color('base', 'Body', [27, 90, 56], { need: true }), color('accent', 'Pattern', [40, 55, 90], { help: 'Leave it out and no pattern is drawn.' }), color('fin', 'Fins', [27, 90, 56], { help: 'Without it: the body color.' }),
  color('glow', 'Glow', [107, 95, 58], { help: 'For looks that glow. Without it: the fin color.' }), num('weight', 'How common', 0, 100, 1, 1, { single: true, help: 'Compared with its other colorings: twice as much, twice as many animals wear it.' })];
/** How much an animal likes one thing in its diet. */
export const LIKING = num('liking', 'How much it likes it', .01, 5, .1, 1, { single: true, help: 'About 1 for everyday food, more for what it prefers.' });
export const NAME = text('name', 'Name', '', { max: 60, need: true, help: 'What it is called in menus and on the panel.' }), MOST_TAGS = 12;
export const cleanName = d => typeof d.name === 'string' && d.name ? d.name.slice(0, NAME.max) : d.id;
export const cleanTags = d => (Array.isArray(d.tags) ? d.tags : []).filter(t => typeof t === 'string').slice(0, MOST_TAGS);
/** All species, built in or not, go through here, so both have every value filled in. Safe on untrusted input. */
export function prepareSpecies(d) {
  const body = registries.bodies.get(d.body);
  const behaviors = {};
  for (const [id, v] of Object.entries(d.behaviors || { wander: true, banks: true, spacing: true })) {
    const b = registries.behaviors.find(id); if (b && v) behaviors[id] = clean(b.fields, v === true ? {} : v);
  }
  const pat = registries.patterns.find(d.pattern && d.pattern.id) || registries.patterns.get('none');
  const palettes = {};
  for (const [k, list] of Object.entries(d.palettes || {})) if (Array.isArray(list) && k !== '__proto__') {
    const ok = list.map(cleanPalette).filter(Boolean); if (ok.length) palettes[k] = ok;
  }
  if (!palettes.natural) palettes.natural = [{ base: [27, 90, 56], accent: [40, 55, 90] }];
  const diet = {}, traits = clean(TRAIT_FIELDS, d);
  for (const [k, v] of Object.entries(d.diet || {})) if (Number.isFinite(v) && v > 0) diet[k] = Math.min(v, LIKING.max);
  return {
    id: d.id, name: cleanName(d), body: body.id,
    tags: cleanTags(d),
    layer: traits.layer, awake: traits.awake, depth: traits.depth,
    shape: clean(SIZE_FIELDS, d.shape), move: clean(MOVE_FIELDS, d.move), life: clean(LIFE_FIELDS, d.life),
    behaviors, habits: cleanHabits(d.habits), diet, preySize: traits.preySize,
    pattern: { id: pat.id, vary: d.pattern ? d.pattern.vary !== false : true, seed: (d.pattern && Number.isFinite(d.pattern.seed) && d.pattern.seed | 0) || 1, ...clean(pat.fields, d.pattern) },
    palettes, hueDrift: traits.hueDrift
  };
}
const HSL = color('color', 'Color', [0, 0, 50]);
function cleanPalette(p) {
  if (!p || !isHsl(p.base)) return null;
  const o = { base: cleanValue(HSL, p.base) };
  for (const k of ['accent', 'fin', 'glow']) if (isHsl(p[k])) o[k] = cleanValue(HSL, p[k]);
  if (Number.isFinite(p.weight)) o.weight = cleanValue(PALETTE_FIELDS[4], p.weight);
  return o;
}

/** Does this diet or selector cover the species? Selectors: "koi", "#tag", "body:ray", "*". */
export const matches = (selector, sp) => selector === '*' || selector === sp.id || (selector[0] === '#' && sp.tags.includes(selector.slice(1))) || selector === 'body:' + sp.body;
let preyCache = new WeakMap(), preyVersion = -1; // hunter species -> prey species -> value
/** How much `hunter` likes to eat `prey` (0 = never). Species never eat their own kind. */
export function appetite(hunter, prey) {
  if (registries.species.version !== preyVersion) { preyCache = new WeakMap(); preyVersion = registries.species.version; }
  let row = preyCache.get(hunter); if (!row) preyCache.set(hunter, row = new Map());
  let v = row.get(prey);
  if (v === undefined) {
    v = 0;
    if (hunter.id !== prey.id) for (const [sel, w] of Object.entries(hunter.diet)) if (matches(sel, prey)) v = Math.max(v, w);
    row.set(prey, v);
  }
  return v;
}
