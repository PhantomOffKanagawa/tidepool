// Any plant on the floor, put together from parts.
import { madeFields, reachOf, reachTip } from './_made.js';
export default { id: 'made', name: 'Made of parts', layer: 'floor', parts: true, fields: madeFields('dries'), create(p) { p.reach = reachOf(p.def.parts); }, translate() {}, tip: reachTip };
