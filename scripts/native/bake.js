// Works out where the plants of every area stand and returns everything the device needs to know about areas, species and rules as plain
// data. Plain Node, no browser. export.mjs runs it as a program of its own, because baking sets the random numbers: the settings come in as JSON on standard input, the answer goes out as JSON.
import { readFileSync } from 'node:fs';
import '../../src/content/index.js';
import { registries as R } from '../../src/engine/registries.js';
import { noBody } from '../content.mjs';
import { place, residentsOf, standing, tipOf } from '../../src/native/placement.js';
import { buildOf, fieldsOf, lookRow, plantMask, range, relationRows, selectors, speciesRows } from '../../src/native/tables.js';
import { check as checkPlant, floraOf } from '../../src/native/flora.js';
import { floorNumbers, layerKinds } from '../../src/native/floor.js';
import { clean } from '../../src/core/schema.js';
import { setRandom, mulberry } from '../../src/core/math.js';

/** Pool units per LED: `view` units fit across the shorter side. */
const unitOf = cfg => cfg.view / Math.min(cfg.width, cfg.height);

/** What the simulation needs to know about one area. */
function paintArea(area, cfg, n) {
  const C = cfg.width, N = cfg.height, unit = unitOf(cfg), W = unit * C, H = unit * N;
  setRandom(mulberry(cfg.seed + n));
  const plants = standing(place(area, W, H), W, H, 48 * Math.max(1, Math.min(4, Math.round(W * H / 78400))));
  const tip = p => { const t = tipOf(p, cfg.growth); return [Math.min(W, Math.max(0, t[0])), Math.min(H, Math.max(0, t[1]))]; };
  return { kinds: [...new Set(plants.map(p => p.def.id))], id: area.id, name: area.name, look: area.look + '/' + area.palette, current: area.water.current, stream: area.water.stream, shadow: area.water.shadow, paint: floorNumbers(area, cfg.floor, cfg.painted),
    ripple: lookRow(area.look).ripple, fauna: residentsOf(area), eggs: area.eggs, rare: area.rare, plants: plants.map(p => ({ id: p.def.id, x: p.x, y: p.y, tip: tip(p), surface: p.type.layer === 'surface', need: p.need ?? -9 })) };
}

export function bake(cfg) {
  const unit = unitOf(cfg);
  /* ---- bodies (src/content/species/<id>.body.json), by the id of their animal, which has to exist ---- */
  const designs = {};
  for (const b of cfg.bodies) { R.species.get(b.id); designs[b.id] = b; }

  /* ---- areas ---- */
  const usedSpecies = new Set(), usedPlants = new Set(), looks = new Map();
  const areas = cfg.areas.map((id, n) => {
    const area = R.areas.get(id), a = paintArea(area, cfg, n); for (const s in { ...a.fauna, ...a.rare }) if (R.species.has(s)) usedSpecies.add(s); for (const p of a.kinds) usedPlants.add(p); looks.set(a.look, { look: area.look, palette: area.palette }); return a;
  });

  /* ---- animals ---- */
  const species = [...usedSpecies].map(id => R.species.get(id)), builds = {};
  for (const sp of species) { const b = designs[sp.id]; if (!b) throw new Error(noBody(sp.id)); builds[sp.id] = buildOf(sp, [...looks.values()], b); }

  /* ---- rules and tables ---- */
  const foods = R.foods.all().map(f => ({ id: f.id, radius: range(f.radius), life: range(f.life), value: f.value, drift: f.drift, wobble: f.wobble, alpha: f.alpha ?? .8, round: f.shape === 'round' }));
  const lookList = [...looks].map(([key, { look }]) => { return { key, ...lookRow(look) }; });
  const plantIds = [...usedPlants], plantKinds = plantIds.map(id => R.plants.get(id)), mask = sel => plantMask(sel, plantKinds);
  const lost = d => d.fields.filter(f => !fieldsOf(d).includes(f.key)).map(f => f.key);
  const out = {
    unit, areas, layers: cfg.painted.map(id => layerKinds().find(l => l.id === id)).filter(Boolean), looks: lookList, foods, plantIds, flora: plantIds.map(id => { const d = R.plants.get(id); return checkPlant(floraOf(d, R.plantTypes.get(d.type))); }),
    behaviors: R.behaviors.all().map(b => ({ id: b.id, order: b.order ?? 50, fields: fieldsOf(b), lost: lost(b) })),
    systems: R.systems.all().map(s => { const r = clean(s.fields, cfg.rules[s.id]); return { id: s.id, order: s.order, on: cfg.rules[s.id]?.on !== false, fields: fieldsOf(s).map(k => [k, range(+r[k] || 0)[0]]) }; }),
    relations: relationRows(species, plantKinds, cfg.rules),
    species: speciesRows(species, builds, designs, plantKinds)
  };
  out.masks = selectors(out.species).map(mask);
  return JSON.stringify(out);
}
if (process.argv[1]?.endsWith('bake.js')) try { process.stdout.write(bake(JSON.parse(readFileSync(0, 'utf8')))); } catch (e) { console.error(e.message); process.exit(1); }
