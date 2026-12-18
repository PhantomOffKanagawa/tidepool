// Habits: behavior as plain data. A species lists up to MOST_HABITS of them; each says what it notices, what it does about that, and when.
// They add to the behaviors in src/content/behaviors. The engine follows them: habit() in native/src/behaviors.cpp.
import { clean, num, select, text, toggle } from '../core/schema.js';
import { appetite, matches } from './species.js';

export const MOST_HABITS = 6;
/** In the order of enum See and enum Deed in native/src/types.h. who: what its word names. */
export const SEES = [
  ['nothing', 'Nothing in particular'], ['kin', 'Its own kind'], ['animal', 'Certain animals'], ['hunter', 'Whoever eats it'], ['prey', 'Whoever it eats'],
  ['food', 'Food'], ['plant', 'Certain plants'], ['middle', 'The middle of the pool'], ['side', 'The nearest side'], ['current', 'The current']];
export const ACTS = [['toward', 'Swims to it'], ['away', 'Swims away from it'], ['circle', 'Circles it'], ['along', 'Goes the same way'], ['still', 'Stays where it is']];
export const HABIT_FIELDS = [
  select('see', 'Notices', SEES, 'kin', { help: 'What this is about. Nothing: it does it by itself, from time to time.' }), text('who', 'Which: an id, #tag or any', 'any', { help: 'Only for certain animals, food and plants. Examples: koi, #shelter, pellet.' }),
  num('within', 'Notices it within', 5, 600, 5, 120, { help: 'How near it has to be, in pool units. A koi is about 60 long.' }), num('least', 'Needs this many of them', 1, 20, 1, 1, { help: 'It does nothing until this many are near.' }),
  select('act', 'Does', ACTS, 'toward', { help: 'What it does about that.' }), num('keep', 'Keeps this distance', 0, 300, 1, 30, { help: 'Swimming to it stops here; circling goes round at this distance.' }),
  num('strength', 'How strongly', 0, 6, .1, 1, { help: 'Compared with its other behaviors: the strongest pull wins.' }), num('speed', 'Speed (× cruising)', .1, 4, .05, 1, { help: 'How fast it swims meanwhile.' }),
  num('from', 'When its energy is above', 0, 1.1, .05, 0, { help: '0 is starved, 1 is full.' }), num('to', 'and below', 0, 1.1, .05, 1.1, { help: '0 is starved, 1 is full.' }),
  select('time', 'Time of day', [['always', 'Always'], ['day', 'By day'], ['night', 'At night']], 'always', { help: 'Matters when the pool has day and night.' }),
  num('every', 'Comes back every (seconds)', 0, 300, 1, 0, { help: '0: all the time.' }), num('lasts', 'and lasts', 1, 300, 1, 10, { help: 'Seconds it goes on each time.' }),
  num('fright', 'Is frightened by it', 0, 2, .1, 0, { help: 'Adds fear: it darts and pales.' }), toggle('calm', 'Not while it is scared or being fed', true, { help: 'Other things come first then.' })];
export const cleanHabits = l => (Array.isArray(l) ? l : []).filter(h => h && typeof h === 'object').slice(0, MOST_HABITS).map(h => clean(HABIT_FIELDS, h));

/** Which kinds one habit is about, as a list of true and false. */
export function notices(h, sp, { species, plants, foods }) {
  const any = h.who === 'any' || h.who === '*';
  if (h.see === 'kin') return species.map(o => o.id === sp.id); if (h.see === 'animal') return species.map(o => o.id !== sp.id && (any || matches(h.who, o)));
  if (h.see === 'hunter') return species.map(o => appetite(o, sp) > 0); if (h.see === 'prey') return species.map(o => appetite(sp, o) > 0);
  if (h.see === 'food') return foods.map(f => any ? sp.diet[f.id] > 0 : f.id === h.who); if (h.see === 'plant') return plants.map(p => any || p.id === h.who || (h.who[0] === '#' && p.tags.includes(h.who.slice(1))));
  return [];
}
