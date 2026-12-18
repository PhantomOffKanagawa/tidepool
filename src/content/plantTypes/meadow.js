// A patch of sea grass: many short blades that ripple together as the current passes, and part around swimmers.
import { num, color, group } from '../../core/schema.js';
import { TAU, rand } from '../../core/math.js';
export default {
  id: 'meadow', name: 'Sea grass meadow', layer: 'floor',
  fields: [
    ...group('Patch', num('size', 'Patch size', 15, 160, 1, [45, 80], { help: 'How wide the whole tuft is, in pool units.' }), num('blades', 'Blades', 10, 160, 2, [60, 90], { help: 'More look denser, and take longer to draw.' })),
    ...group('Blades', num('long', 'Length', 6, 60, 1, 22), num('thick', 'Width', .8, 8, .1, 2.6, { help: 'In pool units. Very thin things vanish between the LEDs of a small panel.' }), num('wave', 'Waving', 0, 2, .05, 1, { help: 'How far it moves in the water. Keep it low: plants should look calm.' }), color('color', 'Color', [95, 45, 32]), num('vary', 'Color variety', 0, 60, 1, 10, { help: 'How much the colors differ from one to the next. 0: all alike.' }), color('tip', 'Tip color', [75, 55, 58]), num('glow', 'Glowing tips', 0, 1, .05, 0, { help: 'Light at the ends, best in dark areas. 0: none.' }))],
  create(p) {
    const n = Math.round(p.look.blades); p.hue = rand(-p.look.vary, p.look.vary); p.lx = 1; p.ly = 0; p.sx = p.sy = p.sr = 0;
    p.blades = Array.from({ length: n }, (_, i) => { const a = rand(TAU), d = Math.sqrt(rand(1)) * p.look.size; return { x: Math.cos(a) * d, y: Math.sin(a) * d * .8, l: rand(.7, 1.2) * (1 - .35 * d / p.look.size), s: rand(-.5, .5), k: i % 3 }; });
  },
  translate() {}, tip: p => { const b = p.blades[Math.floor(rand(p.blades.length))]; return [p.x + b.x, p.y + b.y]; }
};
