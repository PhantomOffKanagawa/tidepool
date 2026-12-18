import { num } from '../../core/schema.js';
// Mark: t along the body (0 head .. 1 tail), s across (-1 .. 1), r radius in body widths, e stretch along the body.
export default {
  id: 'patches', name: 'Patches', fields: [num('amount', 'Patches', 0, 12, 1, 4), num('size', 'Size', .1, 1.6, .05, .8, { help: 'Compared with the body.' })],
  marks: (p, R) => Array.from({ length: p.amount }, () => ({ t: .05 + R() * .7, s: R() * 1.8 - .9, r: p.size * (.55 + R() * .85), e: 1.1 + R() * .8 }))
};
