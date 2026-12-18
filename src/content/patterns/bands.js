import { num, toggle } from '../../core/schema.js';
export default {
  id: 'bands', name: 'Bands', fields: [num('amount', 'Bands', 1, 12, 1, 3), num('size', 'Width', .05, 1.2, .05, .6, { help: 'Compared with the body.' }), toggle('edge', 'Dark edges', true, { help: 'Draws a dark line along each band.' })],
  marks: p => Array.from({ length: p.amount }, (_, i) => { const t = p.amount > 1 ? .17 + i / (p.amount - 1) * .63 : .4; return { band: true, edge: p.edge, t, r: p.size * (1 - .5 * Math.abs(2 * t - .95)) }; })
};
