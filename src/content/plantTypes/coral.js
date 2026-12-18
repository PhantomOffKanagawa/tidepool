// Branching coral. Spread all the way round it is a bush, spread a little it is a fan. Warm water (over 29 °C) bleaches it.
import { num, color, group } from '../../core/schema.js';
import { TAU, rand } from '../../core/math.js';
export default {
  id: 'coral', name: 'Branching coral or fan', layer: 'floor',
  fields: [
    ...group('Branches', num('size', 'Size', 8, 140, 1, [26, 46], { help: 'In pool units. A koi is about 60 long.' }), num('spread', 'Spread (6.3 = all round)', .5, 6.3, .1, 6.3, { help: 'Small: a fan to one side. 6.3: a full circle.' }), num('arms', 'Main branches', 2, 14, 1, [6, 9]), num('forks', 'Times it forks', 1, 4, 1, 3, { help: 'Each time the branches double: 4 is a fine net.' }), num('thick', 'Thickness', 1, 16, .5, 6, { help: 'In pool units. Very thin things vanish between the LEDs of a small panel.' }), num('sway', 'Sway', 0, .3, .01, .02, { help: 'How far it moves in the water. Keep it low: plants should look calm.' })),
    ...group('Colors', color('color', 'Branches', [350, 62, 62]), color('tip', 'Tips', [20, 85, 86]), num('vary', 'Color variety', 0, 60, 1, 10, { help: 'How much the colors differ from one to the next. 0: all alike.' }), num('glow', 'Glow', 0, 1, .05, 0, { help: 'A soft shine around it, best in dark areas. 0: none.' }))],
  create(p) {
    const L = p.look, n = Math.round(L.arms), forks = Math.round(L.forks), all = L.spread > 5.5; p.rot = rand(TAU); p.hue = rand(-L.vary, L.vary); p.pale = 0; p.ends = []; p.segs = Array.from({ length: forks }, () => []);
    const grow = (x, y, a, l, k) => {
      const bx = x + Math.cos(a) * l, by = y + Math.sin(a) * l; p.segs[k].push([x, y, bx, by]);
      if (k === forks - 1) { p.ends.push([bx, by]); return; }
      const turn = all ? rand(.3, .55) : rand(.2, .38); for (const s of [-1, 1]) grow(bx, by, a + s * turn + rand(-.12, .12), l * rand(.62, .82), k + 1);
    };
    let reach = 0; for (let k = 0, l = 1; k < forks; k++, l *= .72) reach += l;
    for (let i = 0; i < n; i++) grow(0, 0, all ? i / n * TAU + rand(-.15, .15) : ((i + .5) / n - .5) * L.spread, L.size / reach * rand(.85, 1.1), 0);
  },
  translate() {}, tip: p => { const [x, y] = p.ends[Math.floor(rand(p.ends.length))], co = Math.cos(p.rot) * p.grow, si = Math.sin(p.rot) * p.grow; return [p.x + x * co - y * si, p.y + x * si + y * co]; }
};
