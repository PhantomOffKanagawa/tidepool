import { num } from '../../core/schema.js';
export default {
  id: 'saddles', name: 'Saddles', fields: [num('amount', 'Saddles', 1, 16, 1, 7), num('size', 'Reach down the sides', .1, 1, .01, .45, { help: 'How far they come down from the back.' }), num('thick', 'Thickness', .1, 1.2, .05, .4, { help: 'How long each is along the body.' })],
  marks: (p, R) => Array.from({ length: p.amount }, (_, i) => ({ t: .12 + (i + .5) / p.amount * .8 + (R() - .5) * .02, s: (R() - .5) * .16, r: p.size * (.85 + R() * .3), e: p.thick * (.8 + R() * .4), fixed: true }))
};
