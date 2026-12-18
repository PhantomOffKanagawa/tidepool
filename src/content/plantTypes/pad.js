// Floating leaves: they drift with the current and ease apart when they touch.
import { num, color, group } from '../../core/schema.js';
import { rand, rnd } from '../../core/math.js';
import { floatCreate } from './_float.js';
export default {
  id: 'pad', name: 'Floating pad', layer: 'surface',
  fields: [
    ...group('Pad', num('size', 'Size', 8, 100, 1, [26, 54], { help: 'In pool units. A koi is about 60 long.' }), num('notch', 'Notch', 0, 1, .01, [.18, .32], { help: 'The cut that a lily pad has. 0: none.' }), color('color', 'Color', [106, 48, 34]), num('vary', 'Color variety', 0, 60, 1, 14, { help: 'How much the colors differ from one to the next. 0: all alike.' })),
    ...group('Flower', num('flower', 'Chance of a flower', 0, 1, .05, .35, { help: '0: never. 1: every one has a flower.' }), color('bloom', 'Flower color', [330, 70, 82]), num('petals', 'Petals', 4, 20, 1, [8, 12]))],
  create(p) { floatCreate(p); Object.assign(p, { hue: p.look.color[0] + rand(-p.look.vary, p.look.vary), bloom: rnd() < p.look.flower ? rand(.35, .5) : 0 }); },
  translate() {}, tip: p => [p.x, p.y]
};
