// A ring of soft tentacles that wave with the current and fold away from whatever swims through.
import { num, color, group } from '../../core/schema.js';
import { TAU, rand } from '../../core/math.js';
export default {
  id: 'anemone', name: 'Anemone', layer: 'floor',
  fields: [
    ...group('Tentacles', num('size', 'Length', 6, 80, 1, [20, 32]), num('arms', 'How many', 6, 48, 1, [18, 26]), num('thick', 'Thickness', 1, 12, .1, 4, { help: 'In pool units. Very thin things vanish between the LEDs of a small panel.' }), num('wave', 'Waving', 0, 2, .05, 1, { help: 'How far it moves in the water. Keep it low: plants should look calm.' })),
    ...group('Colors', color('color', 'Tentacles', [20, 45, 62]), color('tip', 'Tips', [320, 75, 78]), color('disc', 'Middle', [345, 45, 38]), num('vary', 'Color variety', 0, 60, 1, 10, { help: 'How much the colors differ from one to the next. 0: all alike.' }), num('glow', 'Glow', 0, 1, .05, 0, { help: 'A soft shine around it, best in dark areas. 0: none.' }))],
  create(p) {
    const n = Math.round(p.look.arms); p.hue = rand(-p.look.vary, p.look.vary); p.bx = p.by = p.px = p.py = 0; p.tips = new Float32Array(n * 2);
    p.arms = Array.from({ length: n }, (_, i) => { const out = i % 3 !== 0; return { a: i / n * TAU + rand(-.15, .15), l: (out ? 1 : .6) * rand(.85, 1.1), s: rand(TAU), out }; });
  },
  translate() {}, tip: p => { const a = rand(TAU), r = p.look.size * .8 * p.grow; return [p.x + Math.cos(a) * r, p.y + Math.sin(a) * r]; }
};
