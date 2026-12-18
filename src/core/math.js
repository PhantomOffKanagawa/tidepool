// Small maths and randomness helpers. Everything random goes through rnd() so tests can seed it.
export const TAU = Math.PI * 2;
let source = Math.random;
export const rnd = () => source();
export const setRandom = fn => { source = fn || Math.random; };
export const rand = (a, b) => b === undefined ? rnd() * a : a + rnd() * (b - a);
export const randInt = (a, b) => a + Math.floor(rnd() * (b - a + 1));
export const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 0.5;
export const pick = a => a[Math.floor(rnd() * a.length)];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d || 0; };
/** Pick a key from { key: weight }. */
export function pickWeighted(weights) {
  const e = Object.entries(weights).filter(([, w]) => w > 0);
  let r = rnd() * e.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of e) if ((r -= w) <= 0) return k;
  return e.length ? e[e.length - 1][0] : null;
}
/** Seeded generator: same seed, same sequence. */
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Run fn with its own fixed sequence for rnd() and friends, then carry on with the one in use before. */
export function seeded(seed, fn) { const was = source; source = mulberry(seed); try { return fn(); } finally { source = was; } }
/** A seed made from text: the same text always gives the same number. */
export const seedOf = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };
/** Call fn(i) n times, each with its own sequence, so one item rolling more or fewer numbers never moves the others. */
export function scatter(n, fn) { const base = Math.floor(rnd() * 4294967296); for (let i = 0; i < n; i++) seeded(base + i, () => fn(i)); }
const table = (() => { const r = mulberry(1234); return new Float32Array(1024).map(r); })();
/** Smooth 1-D noise in 0..1. */
export const noise1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return table[i & 1023] * (1 - u) + table[(i + 1) & 1023] * u; };
export const clone = o => JSON.parse(JSON.stringify(o));
/** A value that may be a [lo, hi] range: roll it, or return it as it is. */
export const one = v => Array.isArray(v) ? rand(v[0], v[1]) : v;
/** The finest LEDs the engine draws, in pool units each: with finer ones a large animal would become too big for its whole numbers. */
export const FINEST = .25;
