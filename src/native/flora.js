// Plants as data: a short list of parts, which the engine (native/src/plants.cpp) grows, bends and draws by itself.
// floraOf() turns any plant of src/content into such a list. A number is [least, most]: every single plant rolls its own.
import { clean } from '../core/schema.js';

const n = (key, name, min, max, value, scale = 1) => ({ key, name, min, max, value, scale }), c = (key, name, value) => ({ key, name, color: true, value });
/** A setting with a sentence about what it does, for the schema of plant files and the messages of the checker. */
const tip = (field, help) => ({ ...field, help });
/** Lengths in pool units, angles in radians. scale: how many steps one whole has in the numbers for the engine. */
export const PARTS = {
  stem: { name: 'Stem', fields: [tip(n('joints', 'Joints', 3, 28, 12), 'More make it longer; each bends by itself.'), tip(n('seg', 'Joint length', 2, 40, 12, 16), 'In pool units. Times the joints, it is the whole length.'), tip(n('width', 'Width', .5, 16, 4, 64), 'In pool units. Very thin things vanish between the LEDs of a small panel.'), tip(n('curl', 'Curl', -.3, .3, 0, 4096), '0: straight. High: it winds into a spiral.'), c('color', 'Color', [100, 45, 20])] },
  leaves: { name: 'Leaves', needs: 'stem', fields: [n('long', 'Length', 1, 60, 10, 16), tip(n('width', 'Width', .5, 20, 3, 64), 'In pool units. Very thin things vanish between the LEDs of a small panel.'), tip(n('turn', 'Angle from the stem', 0, 1.6, .7, 4096), '0: along the stem. Larger: they stand off.'), tip(n('pairs', 'In pairs', 0, 1, 1), 'A leaf on both sides at each joint, or in turns.'), c('color', 'Color', [100, 45, 24])] },
  buds: { name: 'Glowing buds', needs: 'stem', fields: [n('count', 'How many', 0, 16, 3), tip(n('size', 'Size', .5, 12, 1.6, 64), 'In pool units. A koi is about 60 long.'), c('color', 'Color', [40, 100, 58])] },
  blades: { name: 'Patch of blades', fields: [tip(n('size', 'Patch size', 5, 160, 60, 16), 'How wide the whole tuft is, in pool units.'), tip(n('count', 'Blades', 4, 160, 70), 'More look denser, and take longer to draw.'), n('long', 'Length', 2, 80, 22, 16), tip(n('width', 'Width', .5, 12, 2.6, 64), 'In pool units. Very thin things vanish between the LEDs of a small panel.'), tip(n('wave', 'Waving', 0, 2, 1, 256), 'How far it moves in the water. Keep it low: plants should look calm.'), c('color', 'Color', [95, 45, 32]), c('tip', 'Tips', [75, 55, 58]), tip(n('glow', 'Glow', 0, 1, 0, 256), 'A soft shine around it, best in dark areas. 0: none.')] },
  arms: { name: 'Ring of arms', fields: [n('size', 'Length', 3, 100, 26, 16), n('count', 'How many', 4, 48, 22), tip(n('width', 'Width', .5, 14, 4, 64), 'In pool units. Very thin things vanish between the LEDs of a small panel.'), tip(n('wave', 'Waving', 0, 2, 1, 256), 'How far it moves in the water. Keep it low: plants should look calm.'), c('color', 'Arms', [20, 45, 62]), c('tip', 'Tips', [320, 75, 78]), c('middle', 'Middle', [345, 45, 38]), tip(n('glow', 'Glow', 0, 1, 0, 256), 'A soft shine around it, best in dark areas. 0: none.')] },
  branches: { name: 'Branches', fields: [tip(n('size', 'Size', 5, 160, 36, 16), 'In pool units. A koi is about 60 long.'), tip(n('spread', 'Spread (6.3 = all round)', .5, 6.3, 6.3, 4096), 'Small: a fan to one side. 6.3: a full circle.'), n('count', 'Main branches', 2, 14, 7), tip(n('forks', 'Times they fork', 1, 4, 3), 'Each time the branches double: 4 is a fine net.'), tip(n('width', 'Width', .5, 20, 6, 64), 'In pool units. Very thin things vanish between the LEDs of a small panel.'), tip(n('sway', 'Sway', 0, .3, .02, 4096), 'How far it moves in the water. Keep it low: plants should look calm.'), c('color', 'Color', [350, 62, 62]), c('tip', 'Tips', [20, 85, 86]), tip(n('glow', 'Glow', 0, 1, 0, 256), 'A soft shine around it, best in dark areas. 0: none.')] },
  disc: { name: 'Disc', fields: [tip(n('size', 'Size', 4, 180, 28, 16), 'In pool units. A koi is about 60 long.'), tip(n('corners', 'Corners (0 = round)', 0, 14, 0), 'Few look broken. 0: a smooth circle.'), tip(n('rough', 'Roughness', 0, .5, .1, 4096), 'How uneven the edge is.'), tip(n('notch', 'Notch', 0, 1, 0, 4096), 'The cut that a lily pad has. 0: none.'), tip(n('rings', 'Rings', 0, 3, 0), 'Lines like those in wood. 0: none.'), c('color', 'Color', [275, 35, 58]), c('rim', 'Rim', [290, 55, 84]), tip(n('glow', 'Glow', 0, 1, 0, 256), 'A soft shine around it, best in dark areas. 0: none.')] },
  flower: { name: 'Flower', fields: [tip(n('chance', 'Chance', 0, 1, .35, 256), '0: never. 1: every one has a flower.'), tip(n('size', 'Size', 2, 60, 16, 16), 'In pool units. A koi is about 60 long.'), n('petals', 'Petals', 4, 20, 10), c('color', 'Color', [330, 70, 82])] },
  scatter: { name: 'Scattered leaves', fields: [tip(n('size', 'Raft size', 5, 160, 45, 16), 'How wide the whole raft is, in pool units.'), tip(n('count', 'Leaves', 4, 120, 60), 'What floats together here: how many, or which kind.'), n('long', 'Leaf length', 2, 120, 14, 16), n('width', 'Leaf width', .5, 40, 4, 64), tip(n('together', 'All one way', 0, 1, 0, 256), 'Leaves lie side by side instead of at random.'), c('color', 'Color', [42, 60, 40])] }
};
export const KINDS = Object.keys(PARTS), MOST_PARTS = 5;
/** What air does to it: dry air browns it, heat bleaches it, warm water melts it, or nothing. */
export const AIR = ['none', 'dries', 'bleaches', 'melts'];

const span = v => Array.isArray(v) ? [Math.min(...v), Math.max(...v)] : [v, v], times = (v, k) => span(v).map(x => x * k), lighter = ([h, s, l], d) => [h, s, Math.max(0, Math.min(100, l + d))];
/** A plant of src/content as parts. type: its plant type. */
export function floraOf(def, type) {
  const L = clean(type.fields, def.params); if (type.parts) return { id: def.id, floats: type.layer === 'surface', air: L.air, vary: L.vary, parts: def.parts };
  const out = (air, vary, ...parts) => ({ id: def.id, floats: type.layer === 'surface', air, vary, parts });
  switch (type.id) {
    case 'weed': case 'kelp': case 'grass': {
      const kelp = type.id === 'kelp', parts = [{ kind: 'stem', joints: L.height, seg: L.seg, width: times(L.stem, kelp ? .7 : 1), curl: L.curl, color: L.color }];
      if (type.id !== 'grass' && span(L.leaf)[1] >= 1) parts.push({ kind: 'leaves', long: times(L.leaf, kelp ? 1.3 : 1), width: times(L.leaf, kelp ? .3 : .26), turn: kelp ? .35 : .7, pairs: kelp ? 0 : 1, color: lighter(L.color, 4) });
      if (span(L.buds)[1] > 0) parts.push({ kind: 'buds', count: L.buds, size: 1.6, color: L.bud });
      return out('dries', L.vary, ...parts);
    }
    case 'meadow': return out('dries', L.vary, { kind: 'blades', size: L.size, count: L.blades, long: L.long, width: L.thick, wave: L.wave, color: L.color, tip: L.tip, glow: L.glow });
    case 'anemone': return out('none', L.vary, { kind: 'arms', size: L.size, count: L.arms, width: L.thick, wave: L.wave, color: L.color, tip: L.tip, middle: L.disc, glow: L.glow });
    case 'coral': return out('bleaches', L.vary, { kind: 'branches', size: L.size, spread: L.spread, count: L.arms, forks: L.forks, width: L.thick, sway: L.sway, color: L.color, tip: L.tip, glow: L.glow });
    case 'plate': return out('bleaches', L.vary, { kind: 'disc', size: L.size, rough: .12, rings: L.face === 'rings' ? 2 : 0, color: L.color, rim: L.rim, glow: L.glow });
    case 'pad': return out('none', L.vary, { kind: 'disc', size: L.size, notch: L.notch, color: L.color, rim: lighter(L.color, -8) }, { kind: 'flower', chance: L.flower, size: times(L.size, .42), petals: L.petals, color: L.bloom });
    case 'floe': return out('melts', 0, { kind: 'disc', size: L.size, corners: L.corners, rough: .17, rings: 1, color: L.color, rim: L.rim });
    case 'raft': { const long = L.kind === 'fronds'; return out('dries', L.vary, { kind: 'scatter', size: L.size, count: L.bits, long: long ? times(L.size, 1.25) : L.leaf, width: long ? times(L.leaf, .19) : times(L.leaf, L.kind === 'dots' ? 1 : .34), together: long ? 1 : 0, color: L.color }); }
  }
  return null;
}

/** The same plant as a list of its parts, which can then be changed one by one. */
export function takenApart(def, type) {
  const f = check(floraOf(def, type)), { params, parts, ...rest } = def; return { ...rest, type: f.floats ? 'afloat' : 'made', params: { vary: f.vary, air: f.air }, parts: cleanParts(f.parts, def.id) };
}
/** Parts as they are kept in a definition: one number where least and most are the same. Throws when they don't make a plant. */
export const cleanParts = (parts, id) => check({ id, parts }).parts.map(p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) && v.length === 2 ? v[0] === v[1] ? +v[0].toFixed(4) : v.map(x => +x.toFixed(4)) : v])));
/** The settings of one part as fields for a form. */
export const partFields = kind => PARTS[kind].fields.map(f => ({ ...(f.color ? { type: 'color', key: f.key, label: f.name, def: f.value } : { type: 'num', key: f.key, label: f.name, min: f.min, max: f.max, step: f.scale === 1 ? 1 : +((f.max - f.min) / 200).toPrecision(1), def: [f.value, f.value] }), ...(f.help && { help: f.help }) }));
/** Checks a list of parts and fills in what is missing. */
export function check(raw) {
  const bad = t => { throw new Error(`${raw?.id || 'plant'}: ${t}`); }; if (!raw || !Array.isArray(raw.parts) || !raw.parts.length) bad('it needs at least one part'); if (raw.parts.length > MOST_PARTS) bad(`at most ${MOST_PARTS} parts`);
  if (!AIR.includes(raw.air ?? 'none')) bad(`air is one of ${AIR.join(', ')}`); let stem = false;
  const parts = raw.parts.map(p => {
    const k = PARTS[p.kind]; if (!k) bad(`there is no part "${p.kind}"`); if (p.kind === 'stem') stem = true; if (k.needs && !stem) bad(`${p.kind} need a stem before them`);
    for (const key in p) if (key !== 'kind' && !k.fields.some(f => f.key === key)) bad(`${p.kind} has no "${key}"`);
    return { kind: p.kind, ...Object.fromEntries(k.fields.map(f => {
      const v = p[f.key] ?? f.value; if (f.color) { if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)) bad(`${p.kind}.${f.key} is a color: [hue, saturation, lightness]`); return [f.key, v]; }
      const r = span(v); if (!r.every(Number.isFinite)) bad(`${p.kind}.${f.key} is a number or [least, most]`); return [f.key, r.map(x => Math.min(f.max, Math.max(f.min, x)))];
    })) };
  });
  return { id: raw.id, floats: !!raw.floats, air: raw.air ?? 'none', vary: Math.min(60, Math.max(0, span(raw.vary ?? 0)[1])), parts };
}
/** For the engine, as 16-bit numbers: floats, air, vary, parts; then per part its kind, how many numbers follow, and those: two for a number, three for a color. */
export function encode(f) {
  const out = [+f.floats, AIR.indexOf(f.air), Math.round(f.vary), f.parts.length];
  for (const p of f.parts) { const v = PARTS[p.kind].fields.flatMap(d => d.color ? p[d.key].map(Math.round) : p[d.key].map(x => Math.round(x * d.scale))); out.push(KINDS.indexOf(p.kind), v.length, ...v); }
  return out;
}
