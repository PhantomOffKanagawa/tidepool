import { num } from '../../core/schema.js';
export default {
  id: 'spots', name: 'Spots', fields: [num('amount', 'Spots', 1, 60, 1, 20), num('size', 'Size', .03, .5, .01, .13, { help: 'Compared with the body.' })],
  marks: (p, R) => Array.from({ length: p.amount }, () => ({ t: .1 + R() * .85, s: R() * 1.7 - .85, r: p.size * (.7 + R() * .6), e: 1.3 + R() * .7 }))
};
