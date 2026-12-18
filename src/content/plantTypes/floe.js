// Drifting ice: pale slabs with a blue underwater rim, snow and cracks. Warm water (over 24 °C) melts them smaller.
import { num, color, group } from '../../core/schema.js';
import { TAU, rand } from '../../core/math.js';
import { floatCreate } from './_float.js';
export default {
  id: 'floe', name: 'Ice floe', layer: 'surface',
  fields: [...group('Floe', num('size', 'Size', 10, 180, 1, [35, 90], { help: 'In pool units. A koi is about 60 long.' }), num('corners', 'Corners', 5, 14, 1, [8, 12], { help: 'Few look broken, many look round.' }), num('cracks', 'Cracks', 0, 6, 1, [0, 2])), ...group('Colors', color('color', 'Ice', [200, 45, 90]), color('rim', 'Under water', [192, 70, 62]), color('snow', 'Snow', [205, 60, 98]))],
  create(p) {
    floatCreate(p); p.melt = 1; const n = Math.round(p.look.corners), R = p.look.size, off = rand(TAU);
    p.pts = Array.from({ length: n }, (_, i) => { const a = off + (i + rand(-.25, .25)) / n * TAU, r = R * rand(.7, 1.06); return [Math.cos(a) * r, Math.sin(a) * r]; });
    p.lines = Array.from({ length: Math.round(p.look.cracks) }, () => { const i = Math.floor(rand(n)), [x, y] = p.pts[i], [X, Y] = p.pts[(i + Math.floor(n / 2)) % n], j = rand(.3, .7); return [x * .95, y * .95, x + (X - x) * j + rand(-.15, .15) * R, y + (Y - y) * j + rand(-.15, .15) * R, X * .95, Y * .95]; });
  },
  translate() {}, tip: p => { const a = rand(TAU), r = p.look.size * p.melt; return [p.x + Math.cos(a) * r, p.y + Math.sin(a) * r]; }
};
