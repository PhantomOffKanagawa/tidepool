// An area's floor as a row of numbers for the C++ engine, which paints it by itself (native/src/floors.h): for the LEDs of a panel and of the
// page, and as a finer picture under the page's smooth view.
import { registries as R } from '../engine/registries.js';
import { seedOf } from '../core/math.js';
const range = v => Array.isArray(v) ? v : [v, v];
/** The hue the water is tinted with. What cold, warm or stale air does to it the engine lays over the painted floor (render() in native/src/render.cpp). */
const HUE = 180;
/** The kinds of layers with their settings in the order of the numbers: a color is three, any other setting the least and the most. */
export const layerKinds = () => R.layers.all().map(l => ({ id: l.id, fields: l.fields.map(f => [f.key, f.type]) }));
/** bright: 0..1. kinds: the ids of the layers the engine knows, in its order. Every layer has its own fixed seed, so a floor looks the same each time and changing one layer leaves the others alone. */
export function floorNumbers(area, bright, kinds) {
  const seen = {}, layers = area.floor.map(l => { const nth = seen[l.type] = (seen[l.type] || 0) + 1, seed = seedOf(`${area.seed || area.id}|${l.type}|${nth}`); return { l, seed }; }).filter(x => kinds.includes(x.l.type));
  return [layers.length, HUE, Math.round(area.water.tint / .01) * .01, area.water.caustics, bright, ...layers.flatMap(({ l, seed }) => [kinds.indexOf(l.type), seed >>> 16, seed & 65535, ...R.layers.get(l.type).fields.flatMap(f => f.type === 'color' ? l[f.key] : range(l[f.key]))])];
}
