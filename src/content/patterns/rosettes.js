import { num } from '../../core/schema.js';
import { TAU } from '../../core/math.js';
export default {
  id: 'rosettes', name: 'Rosettes', fields: [num('amount', 'Rosettes', 1, 14, 1, 6), num('size', 'Size', .05, .4, .01, .16, { help: 'Compared with the body.' }), num('dots', 'Dots in each', 3, 8, 1, 5, { help: 'How many dots make one ring.' }), num('gap', 'Openness', .4, 1.4, .05, .85, { help: 'How far apart the dots of a ring stand.' })],
  marks: (p, R) => Array.from({ length: p.amount }, (_, i) => {
    const t = .14 + (i + .5) / p.amount * .72, s = (i % 2 ? 1 : -1) * (.1 + R() * .5), a = R() * TAU, d = p.size * p.gap;
    return Array.from({ length: p.dots }, (_, k) => { const b = a + k / p.dots * TAU; return { t: t + Math.cos(b) * d * .45, s: s + Math.sin(b) * d * 2, r: p.size * .36 * (.8 + R() * .5), e: 1.1, fixed: true }; });
  }).flat()
};
