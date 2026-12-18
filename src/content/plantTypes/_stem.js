// Shared base for plants that are one swaying stem: weed, kelp, grass. Files starting with _ are helpers, not content.
import { num, color, group } from '../../core/schema.js';
import { rand } from '../../core/math.js';
import { Strand } from '../../engine/strand.js';

export const stemFields = (d = {}) => [
  ...group('Stem',
    num('height', 'Height (joints)', 4, 28, 1, d.height ?? 12, { help: 'More joints make it longer; each bends by itself.' }), num('seg', 'Joint length', 4, 34, 1, d.seg ?? 13, { help: 'In pool units. Times the joints, it is the whole length.' }),
    num('stem', 'Stem width', .5, 12, .1, d.stem ?? 4), num('curl', 'Curl', -.25, .25, .01, d.curl ?? [-.06, .06], { help: '0: straight. High: it winds into a spiral.' }),
    color('color', 'Color', d.color ?? [100, 45, 20]), num('vary', 'Color variety', 0, 60, 1, 8, { help: 'How much the colors differ from one to the next. 0: all alike.' })),
  ...(d.leaf === undefined ? [] : group('Leaves', num('leaf', 'Leaf length', 0, 40, 1, d.leaf))),
  ...group('Glowing buds', num('buds', 'Buds', 0, 16, 1, d.buds ?? 0, { help: 'Small round ones along the stem. 0: none.' }), color('bud', 'Bud color', d.bud ?? [40, 100, 58]))];

/** What makes a kelp differ from a weed in looks is in floraOf (src/native/flora.js). */
export const stemType = ({ id, name, defaults }) => ({
  id, name, layer: 'floor', fields: stemFields(defaults),
  create(p) {
    const L = p.look; p.strand = new Strand(p.x, p.y, { n: L.height, seg: L.seg, curl: L.curl });
    p.color = [(L.color[0] + rand(-L.vary, L.vary) + 360) % 360, L.color[1], L.color[2]];
  },
  translate(p, dx, dy) { p.strand.translate(dx, dy); },
  tip(p) { const i = 2 * Math.max(0, shown(p) - 1 - Math.floor(rand(3))); return [p.strand.p[i], p.strand.p[i + 1]]; }
});
const shown = p => Math.max(2, Math.round(p.strand.n * Math.min(1, p.grow)));
