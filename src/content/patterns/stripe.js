import { num } from '../../core/schema.js';
export default {
  id: 'stripe', name: 'Spine stripe', fields: [num('size', 'Width', .03, .6, .01, .14, { help: 'Compared with the body.' }), num('from', 'Starts', 0, .9, .01, .08, { help: 'Along the body, from nose to tail.' }), num('to', 'Ends', .1, 1, .01, .95, { help: 'Along the body, from nose to tail.' })],
  marks: p => Array.from({ length: 18 }, (_, i) => ({ t: p.from + (p.to - p.from) * i / 17, s: 0, r: p.size * (1 - .6 * i / 17), e: 2.4, fixed: true }))
};
