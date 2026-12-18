// Where the plants of an area stand, and who lives in it: worked out here once, for the panel when it is built (scripts/native/bake.js) and
// for the engine in the page (pool.js). The engine itself grows, bends and draws the plants. An area always gets the same arrangement, placed
// relative to the pool's size: each clump is rolled from a fixed seed made from the area's id, so a reload or a resize does not shuffle it.
import { clamp, rand, randInt, pickWeighted, seeded, seedOf } from '../core/math.js';
import { roll } from '../core/schema.js';
import { registries as R } from '../engine/registries.js';

/** Pool area relative to a 1400×800 pool; counts scale with it. */
export const scaleOf = (w, h) => w * h / 1120000;
/** More animals where they can swim out of view, so that about as many are in it. roam: how far past the edge, in units. */
export const roomyOf = (w, h, roam) => 1 + .8 * clamp(roam / Math.min(w, h) - .15, 0, 1.35);
/** Numbers of animals relative to a 1400×800 pool. They grow with its side and not with its area: a small pool is a little fuller than a large one. */
export const fillOf = (w, h, roam, crowd) => Math.min(Math.max(3, crowd), crowd * roomyOf(w, h, roam)) * clamp(Math.sqrt(scaleOf(w, h)), .12, 2);
/** Who lives in an area: its animals plus guests ({ id: how many }) that are in every area. */
export const residentsOf = (area, guests = {}) => Object.fromEntries(Object.entries({ ...area.fauna, ...guests }).filter(([id, n]) => n > 0 && R.species.has(id)));

/** Plants matching "kelp", "#shelter" or "any". */
const like = (plants, sel) => sel === 'any' || sel === '*' ? plants : plants.filter(p => p.def.id === sel || (sel[0] === '#' && p.def.tags.includes(sel.slice(1))));
/**
 * Every plant of an area in a pool of w × h units, in the order they are planted: [{ def, type, look, x, y, seed, nr, need }].
 * need: how humid the air must be for it to come up; without it, it is always there. The first clumps grow in normal air and the last of them
 * wither when it is dry; the extra ones only come up when it is humid.
 * variant: another arrangement of the same area. guestPlants: plants that may grow in every area, { id: weight }.
 */
export function place(area, w, h, { variant = 0, guestPlants = {} } = {}) {
  const a = area, out = []; let nr = 0; const still = (what, fn) => seeded(seedOf(`${a.seed || a.id}|${variant}|${what}`), fn);
  const plant = (id, x, y) => { const def = R.plants.get(id), type = R.plantTypes.get(def.type), p = { def, type, look: roll(type.fields, def.params), x, y, grow: 1, seed: rand(100), nr: ++nr }; type.create(p); out.push(p); return p; };
  const clump = (id, x, y) => { const def = R.plants.get(id), n = randInt(...def.clump), s = def.spread, made = []; for (let i = 0; i < n; i++) made.push(plant(id, x + rand(-s, s), y + rand(-s, s))); return made; };
  const weights = Object.fromEntries(Object.entries({ ...a.flora.plants, ...guestPlants }).filter(([id, k]) => k > 0 && R.plants.has(id)));
  const n = Math.max(2, Math.round(w * h / 150000 * a.flora.density));
  if (a.flora.density > 0 && Object.keys(weights).length) for (let i = 0, all = Math.round(n * 1.6); i < all; i++) still('clump' + i, () => {
    const edge = rand(1) < a.flora.edge, x = edge ? (rand(1) < .5 ? rand(w * .18) : rand(w * .82, w)) : rand(w);
    const need = i < n ? i / n * .75 - .35 : .85 + .45 * (i - n) / (all - n);
    for (const p of clump(pickWeighted(weights), x, rand(h))) p.need = need;
  });
  // surface plants (lily pads): { id: how many in a 1400×800 pool }
  for (const [id, k] of Object.entries(a.surface)) if (k > 0 && R.plants.has(id)) for (let i = 0, m = Math.max(1, Math.round(k * scaleOf(w, h))); i < m; i++) still(id + i, () => plant(id, rand(w), rand(h)));
  // who lives with one kind of plant, such as clownfish, always finds it
  for (const id of Object.keys(a.fauna)) {
    const home = R.species.find(id)?.behaviors.home?.plant; if (!home || home === 'any' || like(out, home).some(p => !(p.need > .2))) continue;
    const kind = Object.keys(weights).find(k => k === home || (home[0] === '#' && R.plants.get(k).tags.includes(home.slice(1)))); if (kind) still('home' + id, () => clump(kind, rand(w * .25, w * .75), rand(h * .25, h * .75)));
  }
  a.flora.placed.forEach((q, i) => { if (R.plants.has(q.plant)) still('placed' + i, () => plant(q.plant, q.x * w, q.y * h)); });
  return out;
}
/** Where an animal can nibble at a plant that is `grow` tall (1: its full height). One of several places, by chance. */
export function tipOf(p, grow) { p.grow = grow; return p.type.tip(p); }
/** Puts a plant elsewhere as it is. */
export function movePlant(p, dx, dy) { p.x += dx; p.y += dy; p.type.translate(p, dx, dy); }

/** The plants the engine gets, in its order. A plant's number decides what is its own (its turn, whether it has a flower), so the page and the
 *  panel have to count alike: as they were planted, without those that stand outside, and those that wait for humid air last. */
export function standing(plants, w, h, most = Infinity) {
  const l = plants.filter(p => p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h).sort((a, b) => a.nr - b.nr), late = p => p.need > .8;
  return [...l.filter(p => !late(p)), ...l.filter(late)].slice(0, most);
}
