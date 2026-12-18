// Any plant that floats on the water, put together from parts.
import { madeFields, reachOf, reachTip } from './_made.js';
import { floatCreate } from './_float.js';
export default { id: 'afloat', name: 'Made of parts, floating', layer: 'surface', parts: true, fields: madeFields('none'), create(p) { floatCreate(p); p.size = p.reach = reachOf(p.def.parts); p.look.size = p.size; }, translate() {}, tip: reachTip };
