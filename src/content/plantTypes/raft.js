// Floating algae: a loose raft of leaves, round duckweed or long kelp fronds at the surface.
import { num, color, select, group } from '../../core/schema.js';
import { rand } from '../../core/math.js';
import { floatCreate } from './_float.js';
export default {
  id: 'raft', name: 'Floating algae', layer: 'surface',
  fields: [
    ...group('Raft', num('size', 'Size', 8, 140, 1, [30, 55], { help: 'In pool units. A koi is about 60 long.' }), num('bits', 'Leaves', 4, 120, 1, [50, 70], { help: 'What floats together here: how many, or which kind.' }), num('leaf', 'Leaf size', 2, 50, 1, 14), select('kind', 'Leaves', [['leaves', 'Narrow leaves'], ['dots', 'Round duckweed'], ['fronds', 'Long fronds']], 'leaves', { help: 'What floats together here: how many, or which kind.' })),
    ...group('Colors', color('color', 'Leaves', [42, 60, 40], { help: 'What floats together here: how many, or which kind.' }), color('top', 'Bubbles', [48, 75, 66]), num('vary', 'Color variety', 0, 60, 1, 8, { help: 'How much the colors differ from one to the next. 0: all alike.' }))],
  create(p) { floatCreate(p); p.hue = rand(-p.look.vary, p.look.vary); },
  translate() {}, tip: p => [p.x + rand(-.7, .7) * p.look.size, p.y + rand(-.7, .7) * p.look.size]
};
