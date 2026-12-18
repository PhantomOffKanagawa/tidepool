import { num } from '../../core/schema.js';
export default {
  id: 'countershade', name: 'Countershaded edge', fields: [num('size', 'Width', .03, .5, .01, .14, { help: 'Compared with the body.' }), num('from', 'Starts', 0, .9, .01, .02, { help: 'Along the body, from nose to tail.' }), num('to', 'Ends', .1, 1, .01, .95, { help: 'Along the body, from nose to tail.' })],
  marks: p => Array.from({ length: 72 }, (_, i) => { const u = (i >> 1) / 35; return { t: p.from + (p.to - p.from) * u, s: i % 2 ? 1 : -1, r: p.size * (1 - .5 * u), e: 2.2, fixed: true }; })
};
