// Plants whose definition lists their parts (PARTS in src/native/flora.js) instead of the settings of one kind of plant.
// The engine draws them; here they only have a place and a reach.
import { num, select, group } from '../../core/schema.js';
import { TAU, rand } from '../../core/math.js';
import { AIR } from '../../native/flora.js';

const top = v => Array.isArray(v) ? v[1] : v;
/** How far a list of parts goes from its middle. */
export const reachOf = parts => Math.max(5, ...parts.map(p => p.kind === 'stem' ? top(p.joints) * top(p.seg) * .7 : p.kind === 'leaves' || p.kind === 'buds' ? 0 : top(p.size) || 0));
const WHAT = { none: 'Nothing', dries: 'Dry air browns it', bleaches: 'Heat bleaches it', melts: 'Warmth melts it' };
export const madeFields = air => group('All of it', num('vary', 'Color variety', 0, 60, 1, 8, { help: 'How much the colors differ from one to the next. 0: all alike.' }), select('air', 'What air does to it', AIR.map(k => [k, WHAT[k]]), air, { help: 'Some dry out in dry air, some bleach in warm air, ice melts.' }));
export const reachTip = p => { const a = rand(TAU), r = p.reach * Math.min(1, p.grow) * .8; return [p.x + Math.cos(a) * r, p.y + Math.sin(a) * r]; };
