// A stand-in for the browser's canvas that draws nothing but is stricter than the real one: NaN or missing numbers,
// broken colors, negative radii, misspelt properties and an unbalanced save/restore all throw.
const nums = (name, args) => { for (const a of args) if (typeof a !== 'number' || !Number.isFinite(a)) throw new Error(`${name}(${args.join(', ')}): not a number`); };
const radius = (name, ...r) => { for (const x of r) if (x < 0) throw new Error(`${name}: negative radius ${x}`); };
const count = (name, args, n) => { if (args.length < n) throw new Error(`${name} needs ${n} numbers, got ${args.length}`); };
const PATH = { moveTo: 2, lineTo: 2, quadraticCurveTo: 4, bezierCurveTo: 6, arc: 5, arcTo: 5, ellipse: 7, rect: 4, roundRect: 4, closePath: 0 };
function pathMethods(proto) {
  for (const [name, n] of Object.entries(PATH)) proto[name] = function (...a) {
    count(name, a, n); nums(name, a.slice(0, n)); if (name === 'arc' || name === 'arcTo') radius(name, a[name === 'arc' ? 2 : 4]); if (name === 'ellipse') radius(name, a[2], a[3]);
    this.ops++;
  };
}
/** The page draws no ready-made paths: fill(), stroke() and clip() take none. */
const noPath = (name, p) => { if (p !== undefined && typeof p !== 'string') throw new Error(`${name}(${p}): takes no path here`); };

export function checkColor(v, where = 'color') {
  if (v && v.isPaint) return; const ok = typeof v === 'string' && (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) || /^(rgb|hsl)a?\([-+\d.,%/ e]+(deg)?[-+\d.,%/ e]*\)$/.test(v) || /^[a-z]+$/.test(v) && !['undefined', 'null'].includes(v));
  if (!ok) throw new Error(`${where}: "${v}" is not a color`);
}
const paint = () => ({ isPaint: true, setTransform() {}, addColorStop(at, c) { nums('addColorStop', [at]); if (at < 0 || at > 1) throw new Error(`addColorStop at ${at}: must be 0..1`); checkColor(c, 'addColorStop'); } });
const PROPS = {
  fillStyle: ['#000', checkColor], strokeStyle: ['#000', checkColor], shadowColor: ['#000', checkColor],
  globalAlpha: [1, v => { nums('globalAlpha', [v]); if (v < 0 || v > 1) throw new Error(`globalAlpha ${v}: must be 0..1`); }],
  lineWidth: [1, v => { nums('lineWidth', [v]); if (v <= 0) throw new Error(`lineWidth ${v}: must be above 0`); }], miterLimit: [10], lineDashOffset: [0], shadowBlur: [0], shadowOffsetX: [0], shadowOffsetY: [0],
  globalCompositeOperation: ['source-over'], lineCap: ['butt'], lineJoin: ['miter'], font: [''], textAlign: ['start'], textBaseline: ['alphabetic'], filter: ['none'], imageSmoothingEnabled: [true], imageSmoothingQuality: ['low']
};
export class Context {
  constructor(canvas) { this.canvas = canvas; this.ops = 0; this.painted = 0; this._ = Object.fromEntries(Object.entries(PROPS).map(([k, [v]]) => [k, v])); this.stack = []; Object.seal(this); }
  save() { this.stack.push({ ...this._ }); }
  restore() { if (!this.stack.length) throw new Error('restore() without save()'); this._ = this.stack.pop(); }
  beginPath() { this.ops = 0; }
  fill(p) { noPath('fill', p); this.painted++; }
  stroke(p) { noPath('stroke', p); this.painted++; }
  clip(p) { noPath('clip', p); if (!this.stack.length) throw new Error('clip() without save()'); }
  drawImage(img, ...a) { if (!img || !('width' in img)) throw new Error('drawImage needs a canvas'); nums('drawImage', a); this.painted++; }
  setLineDash(a) { nums('setLineDash', a); } getLineDash() { return []; }
  fillText(t, ...a) { nums('fillText', a); this.painted++; } strokeText(t, ...a) { nums('strokeText', a); } measureText(t) { return { width: String(t).length * 6 }; }
  createLinearGradient(...a) { count('createLinearGradient', a, 4); nums('createLinearGradient', a); return paint(); }
  createRadialGradient(...a) { count('createRadialGradient', a, 6); nums('createRadialGradient', a); radius('createRadialGradient', a[2], a[5]); return paint(); }
  createConicGradient(...a) { count('createConicGradient', a, 3); nums('createConicGradient', a); return paint(); }
  createPattern() { return paint(); }
  createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; } getImageData(x, y, w, h) { return this.createImageData(w, h); } putImageData() {}
  getTransform() { return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }; } resetTransform() {}
}
pathMethods(Context.prototype);
for (const [name, n] of Object.entries({ translate: 2, rotate: 1, scale: 2, transform: 6, setTransform: 6, clearRect: 4, fillRect: 4, strokeRect: 4 })) Context.prototype[name] = function (...a) { count(name, a, n); nums(name, a); if (name.endsWith('Rect')) this.painted++; };
for (const [k, [, check]] of Object.entries(PROPS)) Object.defineProperty(Context.prototype, k, { get() { return this._[k]; }, set(v) { if (check) check(v, k); this._[k] = v; } });

export function canvas(width = 300, height = 150) { const cv = { width, height, style: {} }, ctx = new Context(cv); cv.getContext = () => ctx; return cv; }
/** Puts the stand-ins where browser code looks for them. */
export function installCanvas() {
  globalThis.document = { createElement: tag => { if (tag !== 'canvas') throw new Error(`no <${tag}> in tests`); return canvas(); } };
  globalThis.DOMMatrix = class { constructor(m = [1, 0, 0, 1, 0, 0]) { nums('DOMMatrix', m); } translate(...a) { nums('translate', a); return this; } scale(...a) { nums('scale', a); return this; } rotate(...a) { nums('rotate', a); return this; } };
}
