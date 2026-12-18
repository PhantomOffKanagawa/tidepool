// Low round growths seen from above: plate coral, brain coral, sponges. Rings or a maze of grooves on a lumpy disc.
import { num, color, select, group } from '../../core/schema.js';
import { TAU, rand } from '../../core/math.js';
export default {
  id: 'plate', name: 'Plate coral or sponge', layer: 'floor',
  fields: [
    ...group('Shape', num('size', 'Size', 6, 120, 1, [18, 38], { help: 'In pool units. A koi is about 60 long.' }), select('face', 'Surface', [['rings', 'Rings'], ['maze', 'Maze of grooves'], ['holes', 'Openings']], 'rings')),
    ...group('Colors', color('color', 'Color', [275, 35, 58]), color('rim', 'Rim', [290, 55, 84]), num('vary', 'Color variety', 0, 60, 1, 12, { help: 'How much the colors differ from one to the next. 0: all alike.' }), num('glow', 'Glow', 0, 1, .05, 0, { help: 'A soft shine around it, best in dark areas. 0: none.' }))],
  create(p) { p.hue = rand(-p.look.vary, p.look.vary); p.pale = 0; p.marks = Array.from({ length: 26 }, () => [rand(TAU), Math.sqrt(rand(1)) * .74, rand(.5, 1), rand(TAU)]); },
  translate() {}, tip: p => { const a = rand(TAU), r = p.look.size * p.grow; return [p.x + Math.cos(a) * r, p.y + Math.sin(a) * r]; }
};
