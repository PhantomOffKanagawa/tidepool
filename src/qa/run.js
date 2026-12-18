// A pool for quality checks: always the same one for the same choices, and quick to run. Used by scripts/qa.mjs and by the QA page.
import { registries as R } from '../engine/registries.js';
import { mulberry, setRandom } from '../core/math.js';
import { EnginePool } from '../native/pool.js';
import { keyframes, screenOf, tidy, value, valueAt } from './settings.js';

/** One step of the engine, in seconds. */
export const TICK = 1 / 30;

/** The area with nobody but one kind of animal in it; `share` is what the pool makes `count` of them from. */
function alone(area, animal, share) {
  return R.areas.prepare({ ...structuredClone(area), fauna: { [animal]: share }, eggs: {}, rare: {} });
}

/**
 * Starts a pool. The same choices give the same pool, down to every movement.
 * animal: only this kind, `count` of them. Everything else: settings.js.
 */
export function makePool(options = {}) {
  const run = tidy(options), { area, seed, animal, count } = run, s = screenOf(run), definition = R.areas.get(area), unit = s.view / Math.min(s.cols, s.rows);
  setRandom(mulberry(seed));
  const pool = new EnginePool(seed * 7919);
  pool.area = definition; pool.crowd = animal ? 1 : s.crowd; pool.wrap = s.wrap;
  pool.roam = (animal ? Math.min(.1, s.margin) : s.margin) * s.view; // one that is alone stays in view
  const readings = Object.keys(pool.airTarget), breathe = () => { for (const k of readings) pool.airTarget[k] = valueAt(value(run, k), pool.time); };
  breathe(); if (readings.some(k => keyframes(value(run, k)))) { const step = pool.step; pool.step = function (dt) { breathe(); step.call(this, dt); }; }
  pool.sky = value(run, 'sky'); pool.season = value(run, 'season');
  pool.settleAir(); // the air, and the light of that hour and season, from the first moment on
  pool.resize(s.cols * unit, s.rows * unit);
  if (animal) pool.area = alone(definition, animal, count / pool.fill);
  pool.setArea(pool.area);
  if (animal) { // grown up, spread over the pool, and no young ones
    for (const rule of ['breeding', 'guests', 'newcomers', 'sickness']) pool.setRule(rule, { on: false });
    pool.tell(); pool.e.empty(); const kind = pool.ids.indexOf(animal);
    for (let i = 0; i < count; i++) pool.e.put(kind, pool.w * (i + 1) / (count + 1), pool.h / 2, i * 2.4, .4);
    pool.seen = -1; pool.mirror();
  } else if (run.eggs) pool.startFromEggs(); else pool.populate();
  return pool;
}
