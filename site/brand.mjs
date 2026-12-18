// Tidepool's logo and icon. The logo is the word alone, in plain letters drawn here as paths (so it keeps its shape whatever fonts a
// visitor has), with water in the bowl of its p. The favicon and app icon are that p; BRAND says which of MARKS or ICONS the site uses
// (ICONS are drawings from above: koi and lily pads). Change it to switch: the favicon, the app icons and the manifest follow; WORD
// switches the wordmark the same way.
import { t } from './text.mjs';
export const BRAND = 'bowl';
/** The wordmark: one of MARKS (its word), or null for the plain word. */
export const WORD = 'bowl';

const PALE = '#e8eaed', WATER = '#45b5c4', LIFE = '#ffb050', DEEP = '#0d343a', GROUND = '#040c0e';
const KOI = '#ff7a2e', SCALE = '#f4efe4', FIN = '#c9d6d4', PAD = '#4f9e52', PAD_RIM = '#2f6f38', PETAL = '#f4a6c6', HEART = '#ffd45a';

/* ---- the letters: simple geometric strokes, round ends. Units: the baseline at y 14, x-height 4.4, ascenders 0, descenders 18.4. ---- */
const SW = 2.4, GAP = 4.6, R = 4.8, CY = 9.2, n = v => +v.toFixed(2);
const circle = (cx, cy, r) => `M${n(cx - r)} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const LETTERS = {
  T: { w: 10, d: x => `M${x} 1.2H${x + 10}M${x + 5} 1.2V14` },
  i: { w: 0, d: x => `M${x} 5.6V14`, dot: true },
  d: { w: 9.6, d: x => `${circle(x + R, CY, R)}M${x + 9.6} .6V14` },
  e: { w: 9.6, d: x => { const cx = x + R; return `M${x} ${CY}H${x + 9.6}A${R} ${R} 0 1 0 ${n(cx + R * .707)} ${n(CY + R * .707)}`; } },
  p: { w: 9.6, d: x => `M${x} 4.4V18.4${circle(x + R, CY, R)}` },
  o: { w: 9.6, d: x => circle(x + R, CY, R) },
  l: { w: 0, d: x => `M${x} .6V14` },
};
/** Half a pool inside a bowl of the letters (center cx), below its waterline. */
const pool = cx => { const r = R - SW / 2 - .45, y = CY + .5, dx = Math.sqrt(r * r - (y - CY) ** 2); return `<path d="M${n(cx - dx)} ${y}A${r} ${r} 0 0 0 ${n(cx + dx)} ${y}Z" fill="${WATER}"/>`; };
const cell = (x, y, s, fill = LIFE) => `<rect x="${n(x)}" y="${n(y)}" width="${s}" height="${s}" rx="${n(s * .18)}" fill="${fill}"/>`;

/** The wordmark as SVG: `extra(letter, index, x)` may draw over or instead of a letter ({ svg, skip, noDot }). */
function word(extra = () => ({})) {
  let x = 0, strokes = '', more = '';
  [...'Tidepool'].forEach((ch, k) => {
    const L = LETTERS[ch], e = extra(ch, k, x) || {};
    if (!e.skip) strokes += L.d(x);
    if (L.dot && !e.noDot) more += `<circle cx="${x}" cy="1.6" r="1.5" fill="currentColor"/>`;
    more += e.svg || ''; x += L.w + GAP;
  });
  const w = x - GAP;
  return `<svg class="brand-word" viewBox="-1.4 -.4 ${n(w + 2.8)} 20.2" role="img" aria-label="${t('name')}"><path d="${strokes}" fill="none" stroke="currentColor" stroke-width="${SW}" stroke-linecap="round" stroke-linejoin="round"/>${more}</svg>`;
}

// Each candidate: the wordmark, and the icon as shapes in a 32 x 32 box, drawn in order:
// circle {x, y, r, below?} (below: only the part under that height), ring {x, y, r, w} (r is the outside), rect {x, y, w, h, r}.
export const MARKS = {
  pools: {
    name: t('brand.pools.name'),
    about: t('brand.pools.about'),
    word: () => word((ch, k, x) => ch === 'o' ? { svg: pool(x + R) + (k === 6 ? cell(x + R + .1, CY + 1.3, 1.9) : '') } : {}),
    icon: [{ ring: 1, x: 16, y: 16, r: 13.5, w: 3.2, fill: PALE }, { circle: 1, x: 16, y: 16, r: 9.2, below: 16.5, fill: WATER }, { rect: 1, x: 16, y: 19.2, w: 4.2, h: 4.2, r: .7, fill: LIFE }],
  },
  bowl: {
    name: t('brand.bowl.name'),
    about: t('brand.bowl.about'),
    word: () => word((ch, k, x) => ch === 'p' ? { svg: pool(x + R) } : {}),
    icon: [{ rect: 1, x: 5.6, y: 4.4, w: 4.4, h: 25.6, r: 2.2, fill: PALE }, { ring: 1, x: 17.6, y: 13.4, r: 11, w: 3.8, fill: PALE }, { circle: 1, x: 17.6, y: 13.4, r: 6.6, below: 12.6, fill: WATER }], // a thinner bowl and more water, so that the water still shows at 16 pixels
  },
  led: {
    name: t('brand.led.name'),
    about: t('brand.led.about'),
    word: () => word((ch, k, x) => ch === 'i' ? { noDot: true, svg: cell(x - 1.6, -.2, 3.2) } : {}),
    icon: [{ rect: 1, x: 10, y: 3, w: 12, h: 12, r: 2.4, fill: LIFE }, { rect: 1, x: 12.6, y: 18, w: 6.8, h: 12, r: 3.4, fill: PALE }],
  },
  panel: {
    name: t('brand.panel.name'),
    about: t('brand.panel.about'),
    word: () => word((ch, k, x) => ch === 'o' && k === 6 ? { skip: true, svg: `<rect x="${x}" y="${CY - R}" width="9.6" height="9.6" rx="2.2" fill="none" stroke="currentColor" stroke-width="${SW}"/>${cell(x + 2.2, CY - 2.6, 2.4, WATER)}${cell(x + 5, CY - 2.6, 2.4, DEEP)}${cell(x + 2.2, CY + .2, 2.4, DEEP)}${cell(x + 5, CY + .2, 2.4)}` } : {}),
    icon: [{ rect: 1, x: 3, y: 3, w: 26, h: 26, r: 6.5, fill: PALE }, { rect: 1, x: 6.4, y: 6.4, w: 19.2, h: 19.2, r: 3.6, fill: GROUND },
      { rect: 1, x: 8.6, y: 8.6, w: 6.6, h: 6.6, r: 1.2, fill: WATER }, { rect: 1, x: 16.8, y: 8.6, w: 6.6, h: 6.6, r: 1.2, fill: DEEP }, { rect: 1, x: 8.6, y: 16.8, w: 6.6, h: 6.6, r: 1.2, fill: DEEP }, { rect: 1, x: 16.8, y: 16.8, w: 6.6, h: 6.6, r: 1.2, fill: LIFE }],
  },
};


/* ---- the icons: drawn from above, like everything in the pool. Shapes as for MARKS, and poly {pts: [[x, y], ...]}. ---- */
const P = (x, y) => [n(x), n(y)];
/** A koi seen from above: a smooth outline along a gently curving spine, a tail fan and two side fins, white with orange patches.
 *  cx, cy: middle; s: size (1 fills most of the box); rot: heading in radians (0 points up); bend: how much it curves; spots: [t0, t1]
 *  stretches of the body (0 head .. 1 tail) that are orange. */
function koi(cx, cy, s, rot, bend, spots = [[0, .2], [.4, .62]]) {
  const L = 23 * s, c = Math.cos(rot), si = Math.sin(rot);
  const at = t => { const x = bend * L * .22 * Math.sin(Math.PI * t), y = -L / 2 + L * t; return [cx + x * c - y * si, cy + x * si + y * c]; };
  const nrm = t => { const [x0, y0] = at(t - .005), [x1, y1] = at(t + .005), d = Math.hypot(x1 - x0, y1 - y0); return [-(y1 - y0) / d, (x1 - x0) / d]; };
  const hw = t => s * (4.3 * Math.pow(1 - Math.min(t, .99) * .93, 1.1) * Math.sqrt(Math.min(1, (t + .02) / .2)) + .5) * (t > .86 ? 1 - (t - .86) * 4 : 1);
  const side = (t0, t1, k) => { const pts = []; for (let i = 0; i <= 24; i++) { const t = t0 + (t1 - t0) * i / 24, [x, y] = at(t), [nx, ny] = nrm(t); pts.push(P(x + nx * hw(t) * k, y + ny * hw(t) * k)); } return pts; };
  const piece = (t0, t1, fill) => { const l = side(t0, t1, 1), r = side(t0, t1, -1).reverse(), cap = []; if (t0 === 0) { const [x, y] = at(0), [nx, ny] = nrm(0), h = hw(0), fx = -ny, fy = nx; for (let i = 1; i < 8; i++) { const a = Math.PI * i / 8; cap.push(P(x - nx * Math.cos(a) * h + fx * Math.sin(a) * h * 1.15, y - ny * Math.cos(a) * h + fy * Math.sin(a) * h * 1.15)); } } return { poly: 1, pts: [...cap, ...l, ...r], fill }; };
  const out = [], [bx, by] = at(.84), [ex, ey] = at(1.08), [nx, ny] = nrm(1), w = 3.6 * s, [mx, my] = at(1);
  out.push({ poly: 1, pts: [P(bx, by), P(ex + nx * w, ey + ny * w), P(mx * .6 + ex * .4, my * .6 + ey * .4), P(ex - nx * w, ey - ny * w)], fill: FIN });
  for (const k of [1, -1]) { const [fx, fy] = at(.27), [qx, qy] = nrm(.27), [gx, gy] = at(.42), o = hw(.27); out.push({ poly: 1, pts: [P(fx + qx * k * o * .7, fy + qy * k * o * .7), P(fx + qx * k * (o + 3 * s) + (gx - fx) * .5, fy + qy * k * (o + 3 * s) + (gy - fy) * .5), P(gx + qx * k * o * .7, gy + qy * k * o * .7)], fill: FIN }); }
  out.push(piece(0, .97, SCALE)); for (const [a, b] of spots) out.push(piece(a, b, KOI));
  return out;
}
/** A lily pad: a disc with a notch cut to its middle, from the angle a (radians, 0 up). */
function pad(cx, cy, r, a = .75, cut = GROUND) {
  const w = .13, e = (k, d) => P(cx + Math.sin(a + k) * d, cy - Math.cos(a + k) * d);
  return [{ circle: 1, x: cx, y: cy, r, fill: PAD_RIM }, { circle: 1, x: cx, y: cy, r: n(r - 1.1), fill: PAD }, { poly: 1, pts: [P(cx, cy), e(-w, r + 1), e(w, r + 1)], fill: cut }];
}
/** A koi of LED cells: a picture of 8 x 8 cells (o orange, w white, f fin, . dim). */
function cells(rows) {
  const out = [], C = 3.5, at = 2.3; rows.forEach((row, y) => [...row].forEach((ch, x) => out.push({ rect: 1, x: n(at + x * C), y: n(at + y * C), w: 3, h: 3, r: .55, fill: { o: KOI, w: SCALE, f: FIN, '.': DEEP }[ch] })));
  return out;
}
export const ICONS = {
  koi: { name: t('brand.koi.name'), about: t('brand.koi.about'), icon: koi(16.5, 16.2, 1.1, .35, .8) },
  koiPair: { name: t('brand.koi-pair.name'), about: t('brand.koi-pair.about'), icon: [...koi(9.6, 16, .62, .12, -1.1), ...koi(22.4, 16, .62, Math.PI + .12, -1.1, [[.18, .55]])] },
  koiCells: { name: t('brand.koi-cells.name'), about: t('brand.koi-cells.about'), icon: cells(['...oo...', '..oooo..', '..owwo..', '.fwwoof.', '..woow..', '...ww...', '...ow...', '..f..f..']) },
  pad: { name: t('brand.pad.name'), about: t('brand.pad.about'), icon: pad(16, 16, 13) },
  padFlower: { name: t('brand.pad-flower.name'), about: t('brand.pad-flower.about'), icon: [...pad(15, 17, 12.5, 2.3), ...[0, 1, 2, 3, 4, 5].map(k => ({ circle: 1, x: n(20 + 2.6 * Math.sin(k * Math.PI / 3)), y: n(11.5 - 2.6 * Math.cos(k * Math.PI / 3)), r: 2.1, fill: PETAL })), { circle: 1, x: 20, y: 11.5, r: 1.6, fill: HEART }] },
  padRipple: { name: t('brand.pad-ripple.name'), about: t('brand.pad-ripple.about'), icon: [{ ring: 1, x: 16, y: 16, r: 15, w: 1.3, fill: WATER }, ...pad(16, 16, 10.5, 5.2)] },
};
/** The shapes of an icon, from ICONS or from the earlier MARKS. */
const shapesOf = id => (ICONS[id] ?? MARKS[id]).icon;

/** One shape as SVG. */
function svgShape(s) {
  if (s.poly) return `<path d="M${s.pts.map(p => p.join(' ')).join('L')}Z" fill="${s.fill}"/>`;
  if (s.rect) return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r}" fill="${s.fill}"/>`;
  if (s.ring) return `<circle cx="${s.x}" cy="${s.y}" r="${n(s.r - s.w / 2)}" fill="none" stroke="${s.fill}" stroke-width="${s.w}"/>`;
  if (s.below === undefined) return `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${s.fill}"/>`;
  const dx = Math.sqrt(s.r * s.r - (s.below - s.y) ** 2); // the part of the circle under a level line
  return `<path d="M${n(s.x - dx)} ${s.below}A${s.r} ${s.r} 0 ${s.below < s.y ? 1 : 0} 0 ${n(s.x + dx)} ${s.below}Z" fill="${s.fill}"/>`;
}
/** The icon as an SVG element, on its dark rounded square. */
export const markSvg = (id = BRAND, { tile = true } = {}) =>
  `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true">${tile ? `<rect width="32" height="32" rx="7" fill="${GROUND}"/>` : ''}${shapesOf(id).map(svgShape).join('')}</svg>`;
/** The logo: the word, as WORD says, or another candidate's word (null: plain). */
export const lockup = (id = WORD) => `<span class="brand">${id ? MARKS[id].word() : word()}</span>`;
/** The CSS a logo needs: put it in every page that shows one. */
export const brandCss = `.brand{display:inline-flex;align-items:center;color:var(--text,#e8eaed);line-height:1}.brand-word{height:1.6em;width:auto;display:block;overflow:visible}`;

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Is (X, Y), in the icon's box, inside shape s? */
function inside(s, X, Y) {
  if (s.poly) { let o = false; const p = s.pts; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > Y) !== (p[j][1] > Y) && X < (p[j][0] - p[i][0]) * (Y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) o = !o; return o; }
  if (s.rect) { const dx = Math.max(s.x + s.r - X, 0, X - (s.x + s.w - s.r)), dy = Math.max(s.y + s.r - Y, 0, Y - (s.y + s.h - s.r)); return X >= s.x && X <= s.x + s.w && Y >= s.y && Y <= s.y + s.h && dx * dx + dy * dy <= s.r * s.r; }
  const d = Math.hypot(X - s.x, Y - s.y);
  if (s.ring) return d <= s.r && d >= s.r - s.w;
  return d <= s.r && (s.below === undefined || Y >= s.below);
}
/** The icon as RGBA pixels, size x size. full: the dark ground fills the square (maskable, Apple); otherwise a rounded dark tile.
 *  inner: the share of the square the 32-unit box takes. */
export function markPixels(id, size, { full = false, inner = .9 } = {}) {
  const px = Buffer.alloc(size * size * 4), shapes = shapesOf(id).map(s => ({ ...s, c: rgb(s.fill) })), g = rgb(GROUND), k = 32 / (size * inner), off = (size - size * inner) / 2, corner = size * 7 / 32, S = 4;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, gg = 0, b = 0, a = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const X = x + (sx + .5) / S, Y = y + (sy + .5) / S;
      let c = null; const dx = Math.max(corner - X, 0, X - (size - corner)), dy = Math.max(corner - Y, 0, Y - (size - corner)); if (full || dx * dx + dy * dy <= corner * corner) c = g;
      const mx = (X - off) * k, my = (Y - off) * k; for (const s of shapes) if (inside(s, mx, my)) c = s.c;
      if (c) { r += c[0]; gg += c[1]; b += c[2]; a += 255; }
    }
    const o = (y * size + x) * 4, m = S * S; if (a) { px[o] = r / (a / 255); px[o + 1] = gg / (a / 255); px[o + 2] = b / (a / 255); } px[o + 3] = a / m;
  }
  return px;
}
