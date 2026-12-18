// The exploded view: the Cosmic Unicorn, the printed diffuser and the printed frame as a technical drawing, on a 2D canvas with an
// orthographic projection of its own (thin lines stay one pixel at any angle). It begins behind the panel, turns round to the front while
// the parts come together, and ends face on, with a live pool shining through the diffuser cell by cell. Measures in mm, from the
// middle of the board; x right, y up, z toward the front.
// From the maker's drawing: a board 204 mm square with rounded corners and a slot to hang it at the top, 32 x 32 LEDs 6 mm apart (the first
// 9 mm from the left and bottom edges), seven M2 holes 3 mm in, four M2.5 holes for legs, twelve holes for the speaker, a light sensor in the
// middle, the keys' names down both edges. The parts on the back are where a photograph of the back has them; the printed parts are
// schematic, as they do not exist yet.
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), span = (p, a, b) => ease((p - a) / (b - a)), mix = (a, b, t) => a + (b - a) * t;
const LINE = '191,227,232', ACCENT = '69,181,196', GROUND = '#050e10', MONO = 'ui-monospace,Menlo,Consolas,monospace';
const BOARD = 102, PITCH = 6, LEDS = 32, CELLS = LEDS * PITCH / 2, PCB = 1.6, DEEP = -8.6; // the board and what is on its back: 10.2 mm in all
const DIFF = 99, FRAME = 112, LIP = 97, SEAT = 103;
const M2 = [[-99, -99], [0, -99], [99, -99], [-99, 0], [99, 0], [-99, 99], [99, 99]], LEGS = [[-42, -97.4], [42, -97.4], [-98.5, -71], [98.5, -71]];
const SOUND = Array.from({ length: 12 }, (_, i) => [32 + (i % 4) * 6, -60 - Math.floor(i / 4) * 6]);
// The parts on the back, from a photograph of the back (read to about 1 mm). There x runs from the left of the BACK: seen from the front it is
// 204 - x, and here, from the middle and as seen from the front, 102 - x; y is from the bottom, here y - 102.
const bx = x => 102 - x, by = y => y - 102;
const KEYS_AD = [81.1, 69.1, 57.1, 45].map(y => [bx(201.5), by(y)]), KEYS_SOUND = [68.6, 55.7, 39, 20.6, 7.7].map(y => [bx(2.6), by(y)]), RESET = [bx(128.7), by(6.4)]; // A-D; volume + and -, sleep, brightness + and -; reset
const KEY = 2.25, KEY_H = 3.5, PICO = [bx(177.3), by(16.65), 25.7, 11.15], USB = [bx(203.5), by(18.9)], BOOTSEL_AT = [bx(190), by(19.6)];
const SPEAKER = [bx(56), by(37), 16, 5.5], SPEAKER_PLUG = [bx(39), by(21)], BATTERY = [bx(86), by(19), 4, 3, 5], QWST = [[bx(101), by(19.3)], [bx(112), by(19.3)]];
const DRIVERS = [22.4, 53.3, 82.6, 119.6, 148.8, 174.6].flatMap(x => [[bx(x), by(119)], [bx(x), by(59)]]);
const PANEL_FIELD = n => Math.min(96, LEDS + 2 * (n + 1)); // LEDs across: the panel and as many on each side, at most 96
/** Which callouts show when: 1-6 on the back (the keys are there too), 7-9 the board's front and the printed parts. */
export const GROUPS = { back: [1, 2, 3, 4, 5, 6], front: [7, 8, 9] };

export class Blueprint {
  constructor(canvas, live) {
    this.canvas = canvas; this.live = live; this.ctx = canvas.getContext('2d'); this.glow = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }); this.lit = false; this.group = 'back';
    // the order in which the cells light up: from the middle out, a little uneven
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; this.order = new Float32Array(LEDS * LEDS);
    for (let j = 0; j < LEDS; j++) for (let i = 0; i < LEDS; i++) this.order[j * LEDS + i] = .6 * Math.hypot(i - 15.5, j - 15.5) / 22 + .4 * rnd();
    this.reveal = 1; this.size();
  }
  size() {
    const c = this.canvas, d = this.d = Math.min(3, devicePixelRatio || 1); this.w = c.clientWidth; this.h = c.clientHeight;
    // On a phone the canvas reaches the bottom of the sheet: the parts use all of it while they stand apart, and the assembled panel keeps
    // the strip at the bottom free (the area's name and the caption): `keep` px, from the CSS variable --keep of the canvas (0 elsewhere), and while the parts stand apart only the caption, --cap.
    this.keep = +getComputedStyle(c).getPropertyValue('--keep') || 0; this.cap = +getComputedStyle(c).getPropertyValue('--cap') || 0; c.width = Math.round(this.w * d); c.height = Math.round(this.h * d);
    const per = Math.max(6, Math.min(64, Math.round(this.face().pitch * d))); // the picture on the diffuser: as many pixels to an LED as the screen has there
    if (this.glow.width !== per * LEDS) { this.glow.width = this.glow.height = per * LEDS; if (this.live) this.shine(); }
  }
  /** Where the LEDs are when it is assembled and face on, in CSS pixels: their top left corner and the distance from one LED to the next.
   *  As draw(1) places them: the frame (224 mm) fits with 18 px to spare, in the middle. */
  face() { const h = this.h - this.keep, k = this.small() * Math.min((this.w - 36) / (2 * FRAME), (h - 36) / (2 * FRAME)); return { left: this.w / 2 - CELLS * k, top: h / 2 - CELLS * k, pitch: PITCH * k }; }
  /** How much smaller than would fit the assembled panel is drawn: its frame is at most 84 % of the drawing's width, so that some pool shows
   *  on both sides; it is never bigger than fits with 18 px to spare. */
  small() { const fits = Math.min(this.w - 36, this.h - this.keep - 36); return Math.min(fits, (this.w < 560 ? .88 : .84) * this.w) / fits; } // a narrow screen keeps less pool at the sides
  /** How many LEDs of pool it takes to fill the drawing around the panel, rounded so that the panel stays in the middle. */
  field() { const f = this.face(), side = (x, w) => PANEL_FIELD(Math.ceil(Math.max(x, w - x - LEDS * f.pitch) / f.pitch)); return [side(f.left, this.w), side(f.top, this.h)]; }
  /** The whole pool as round LEDs, DOT pixels to an LED, for the water around the panel; remade when the pool has a new picture. */
  dots() {
    const L = this.live, D = 4, w = L.cols * D, h = L.rows * D, o = this.dotsOf ??= { c: document.createElement('canvas'), m: document.createElement('canvas') };
    if (o.c.width !== w || o.c.height !== h) { o.c.width = o.m.width = w; o.c.height = o.m.height = h; const m = o.m.getContext('2d'); m.fillStyle = '#fff'; for (let j = 0; j < L.rows; j++) for (let i = 0; i < L.cols; i++) { m.beginPath(); m.arc(i * D + 2, j * D + 2, 1.5, 0, 7); m.fill(); } o.at = -1; }
    if (o.at !== L.at) { const g = o.c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.imageSmoothingEnabled = false; g.drawImage(L.canvas, 0, 0, w, h); g.globalCompositeOperation = 'destination-in'; g.drawImage(o.m, 0, 0); g.globalCompositeOperation = 'source-over'; o.at = L.at; }
    return o.c;
  }
  /** The pool's picture as the diffuser makes it: every LED a square of light in its cell, softened, with a little light between cells. Cells
   *  that are not lit yet (reveal 0..1) stay dark. */
  /** The face, once it looks straight at us: each LED a square of flat color between thin dark walls, every edge on a whole device pixel,
   *  no blur and no glow. The cells not lit yet (reveal) stay dark. */
  crisp() {
    const c = this.ctx, d = this.d, f = this.face(), L = this.live, px = L.image.data, cols = L.cols, ox = L.ox ?? 0, oy = L.oy ?? 0, reveal = this.reveal ?? 1;
    const X = Array.from({ length: LEDS + 1 }, (_, i) => Math.round((f.left + i * f.pitch) * d)), Y = Array.from({ length: LEDS + 1 }, (_, i) => Math.round((f.top + i * f.pitch) * d));
    const wall = Math.max(1, Math.round(f.pitch * d * .07));
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(X[0], Y[0], X[LEDS] - X[0], Y[LEDS] - Y[0]);
    for (let j = 0; j < LEDS; j++) for (let i = 0; i < LEDS; i++) {
      const on = reveal >= 1 ? 1 : Math.max(0, Math.min(1, (reveal * 1.3 - this.order[j * LEDS + i]) / .3)); if (on <= 0) continue;
      const o = ((oy + j) * cols + ox + i) * 4; c.fillStyle = `rgb(${px[o] * on | 0},${px[o + 1] * on | 0},${px[o + 2] * on | 0})`;
      c.fillRect(X[i] + wall, Y[j] + wall, X[i + 1] - X[i] - wall, Y[j + 1] - Y[j] - wall);
    }
    c.restore();
  }
  shine(reveal = this.reveal) {
    const G = this.glow.width, k = G / LEDS, g = this.glow.getContext('2d'), L = this.live.canvas, { ox = 0, oy = 0 } = this.live; this.reveal = reveal; // the panel is the middle 32 x 32 of a larger pool
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, G, G);
    g.imageSmoothingEnabled = false; g.globalAlpha = .9; g.drawImage(L, ox, oy, LEDS, LEDS, 0, 0, G, G); // every LED a sharp square of light, as the diffuser makes it
    const wall = Math.max(1, Math.round(k * .1)); g.fillStyle = '#000'; // the cell walls, with a little softness at the edges of the squares
    g.globalAlpha = .7; for (let i = 0; i <= LEDS; i++) { g.fillRect(i * k - wall / 2, 0, wall, G); g.fillRect(0, i * k - wall / 2, G, wall); }
    g.globalAlpha = .18; for (let i = 0; i <= LEDS; i++) { g.fillRect(i * k - wall * 1.5, 0, wall * 3, G); g.fillRect(0, i * k - wall * 1.5, G, wall * 3); }
    if (reveal < 1) for (let j = 0; j < LEDS; j++) for (let i = 0; i < LEDS; i++) { const on = Math.max(0, Math.min(1, (reveal * 1.3 - this.order[j * LEDS + i]) / .3)); if (on < 1) { g.globalAlpha = 1 - on; g.fillRect(i * k, j * k, k, k); } }
    g.globalAlpha = 1;
  }
  draw(p) {
    if (this.canvas.clientWidth !== this.w || this.canvas.clientHeight !== this.h) this.size(); // the page around it moved
    const c = this.ctx, W = this.w, d = this.d, tall = this.h > W * 1.15, narrow = W < 560; // on a phone the parts stand apart up and down, where there is room
    const LW = narrow ? 1.35 : 1; // thicker lines where the drawing is small
    const spin = span(p, .12, .4), seat = span(p, .4, .6), close = span(p, .48, .7), turn = span(p, .64, .82), lit = this.lit ? span(p, .76, .94) : 0;
    // The numbers of the list beside the drawing, on the parts, for as long as that list shows them (1-6 until .25, then 7-9)
    const backNotes = 1 - span(p, .19, .25), frontNotes = span(p, .27, .33) * (1 - span(p, .62, .7)), notes = Math.max(backNotes, frontNotes);
    const turn0 = span(p, .64, .82), H = this.h - mix(this.cap, this.keep, turn0); // the height the parts are fitted to: all but the caption while they stand apart
    this.group = p < .25 ? 'back' : 'front';
    if (lit > 0 && Math.abs(lit - this.reveal) > .004) this.shine(lit);
    const far = tall ? 1.35 : 1, dzD = 80 * far * (1 - seat), dzF = 165 * far * (1 - close);
    const yaw = mix(mix(tall ? 2.86 : 2.42, tall ? .24 : .66, spin), 0, turn), pitch = mix(mix(tall ? .62 : .4, tall ? .86 : .48, spin), 0, turn); // face on at the end
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), facing = cy > 0; // facing: the front of the panel is toward us
    const raw = (x, y, z) => { const x1 = x * cy - z * sy, z1 = x * sy + z * cy; return [x1, -(y * cp - z1 * sp)]; };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const fit = (x, y, z) => { const [a, b] = raw(x, y, z); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); };
    for (const s of [-1, 1]) for (const t of [-1, 1]) { fit(s * BOARD, t * BOARD, DEEP); fit(s * BOARD, t * BOARD, 1); fit(s * FRAME, t * FRAME, -8 + dzF); fit(s * FRAME, t * FRAME, 9.5 + dzF); fit(s * DIFF, t * DIFF, 7.5 + dzD); }
    const pad = narrow ? mix(18, Math.max(14, W * .05), notes) : mix(18, Math.min(64, W * .12), notes), // a phone: the parts fill about 90 % of the width or height
      k = mix(1, this.small(), turn) * Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0)), ox = W / 2 - (x0 + x1) / 2 * k, oy = H / 2 - (y0 + y1) / 2 * k;
    const Q = (x, y, z) => { const [a, b] = raw(x, y, z); return [ox + a * k, oy + b * k]; }, P = (x, y, z) => { const [a, b] = Q(x, y, z); return [(Math.round(a * d) + .5) / d, (Math.round(b * d) + .5) / d]; }; // P: on the middle of a device pixel, so that thin lines stay sharp
    const base = () => c.setTransform(d, 0, 0, d, 0, 0);
    /** Draw on the plane at depth z in its own mm (v up, or down with flip). The path keeps its shape when the transform is set back. */
    const plane = (z, flip) => { const O = Q(0, 0, z), X = Q(1, 0, z), Y = Q(0, flip ? -1 : 1, z); c.setTransform(d * (X[0] - O[0]), d * (X[1] - O[1]), d * (Y[0] - O[0]), d * (Y[1] - O[1]), d * O[0], d * O[1]); };
    const ink = (a, w = 1, rgb = LINE) => { c.strokeStyle = `rgba(${rgb},${Math.max(0, Math.min(1, a))})`; c.lineWidth = w * LW; };
    const quad = (h, z, hy = h) => { const q = [P(-h, -hy, z), P(h, -hy, z), P(h, hy, z), P(-h, hy, z)]; c.moveTo(...q[0]); for (let i = 1; i < 4; i++) c.lineTo(...q[i]); c.closePath(); };
    const posts = (h, za, zb) => { for (const s of [-1, 1]) for (const t of [-1, 1]) { c.moveTo(...P(s * h, t * h, za)); c.lineTo(...P(s * h, t * h, zb)); } };
    const rect = (ax, ay, bx, by, z) => { const q = [P(ax, ay, z), P(bx, ay, z), P(bx, by, z), P(ax, by, z)]; c.moveTo(...q[0]); for (let i = 1; i < 4; i++) c.lineTo(...q[i]); c.closePath(); };
    /** A rounded rectangle on the plane at z, added to the path (the plane's transform must be set). */
    const round = (ax, ay, bx, by, r) => { c.moveTo(ax + r, ay); c.arcTo(bx, ay, bx, by, r); c.arcTo(bx, by, ax, by, r); c.arcTo(ax, by, ax, ay, r); c.arcTo(ax, ay, bx, ay, r); c.closePath(); };
    /** A small part: a box from z0 to z1, its face at z0 filled when it is toward us. */
    const box = (ax, ay, bx, by, z0, z1, a, fill = true) => {
      if (fill) { c.beginPath(); rect(ax, ay, bx, by, z0); c.fillStyle = GROUND; c.fill(); }
      c.beginPath(); rect(ax, ay, bx, by, z0); rect(ax, ay, bx, by, z1); for (const [x, y] of [[ax, ay], [bx, ay], [bx, by], [ax, by]]) { c.moveTo(...P(x, y, z0)); c.lineTo(...P(x, y, z1)); } ink(a); c.stroke();
    };
    const holes = z => { plane(z); c.beginPath(); for (const [x, y] of M2) { c.moveTo(x + 1.05, y); c.arc(x, y, 1.05, 0, 7); } for (const [x, y] of LEGS) { c.moveTo(x + 1.3, y); c.arc(x, y, 1.275, 0, 7); } for (const [x, y] of SOUND) { c.moveTo(x + 1, y); c.arc(x, y, 1, 0, 7); } round(-6.7, 96.9, 6.7, 99.9, 1.5); base(); };
    const dim = 1 - .55 * lit; // the drawing steps back when the pool lights up

    base(); c.clearRect(0, 0, W, this.h); c.lineJoin = 'round'; c.setLineDash([]);
    if (this.water) { // the pool around the panel: the same picture as LEDs of the same size, dim, where they are when the panel is face on
      const f = this.face(), L = this.live, e = f.pitch; c.globalAlpha = mix(.15, .66, lit); c.imageSmoothingEnabled = true;
      c.drawImage(this.dots(), f.left - L.ox * e, f.top - L.oy * e, L.cols * e, L.rows * e); c.globalAlpha = 1;
    }
    const back = () => { // the parts on the back, where a photograph of the back has them
      const a = facing ? .42 * dim * (1 - turn) : .85; if (a <= 0.01) return; if (facing) c.setLineDash([4, 3]); const z = -PCB, solid = !facing;
      const [px, py, pw, ph] = PICO; box(px - pw, py - ph, px + pw, py + ph, z - 1, z - .2, a, solid); // the Pico W, lying along the bottom edge in the corner
      box(USB[0] - 2.5, USB[1] - 4, USB[0] + 3, USB[1] + 4, z - 3.8, z - 1, a, solid); // its USB socket, at the side edge of the board
      box(BOOTSEL_AT[0] - 2, BOOTSEL_AT[1] - 1.7, BOOTSEL_AT[0] + 2, BOOTSEL_AT[1] + 1.7, z - 2.2, z - 1, a, solid); // BOOTSEL, beside it
      box(px - 4, py - 3.5, px + 3, py + 3.5, z - 1.8, z - 1, a * .8, solid); box(px + 9, py - 6, px + 21, py + 6, z - 2.8, z - 1, a * .8, solid); // the chip, and the can of its radio
      for (const [x, y] of DRIVERS) box(x - 3, y - 4.5, x + 3, y + 4.5, z - 1.2, z, a * .55, solid); // two rows of LED drivers
      const [sx, sy, sr, sd] = SPEAKER; plane(z); c.beginPath(); c.arc(sx, sy, sr, 0, 7); base(); ink(a); c.stroke(); plane(z - sd); c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.moveTo(sx + 6, sy); c.arc(sx, sy, 6, 0, 7); base(); if (solid) { c.fillStyle = GROUND; c.fill('evenodd'); } ink(a); c.stroke(); // the round speaker
      for (const t of [-1, 1]) { c.beginPath(); c.moveTo(...P(sx + t * sr * cy, sy, z)); c.lineTo(...P(sx + t * sr * cy, sy, z - sd)); ink(a); c.stroke(); }
      box(SPEAKER_PLUG[0] - 3, SPEAKER_PLUG[1] - 2, SPEAKER_PLUG[0] + 3, SPEAKER_PLUG[1] + 2, z - 3, z, a, solid); // and its plug
      const [bX, bY, bw, bh, bd] = BATTERY; box(bX - bw, bY - bh, bX + bw, bY + bh, z - bd, z, a, solid); // battery socket
      for (const [x, y] of QWST) box(x - 3, y - 2.25, x + 3, y + 2.25, z - 3, z, a, solid); // two Qw/ST sockets
      for (const [x, y] of [...KEYS_AD, ...KEYS_SOUND, RESET]) box(x - KEY, y - KEY, x + KEY, y + KEY, z - KEY_H, z, a, solid); // the keys, on the back
      if (!facing && 4 * k >= 9) { // the printed names, readable from behind, where they are large enough to read (9 px); else the numbers say it
        const O = Q(0, 0, z), X = Q(-1, 0, z), Y = Q(0, -1, z); c.setTransform(d * (X[0] - O[0]), d * (X[1] - O[1]), d * (Y[0] - O[0]), d * (Y[1] - O[1]), d * O[0], d * O[1]);
        c.fillStyle = `rgba(${LINE},${.7 * a})`; c.font = `600 4px ${MONO}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        const at = (x, y, t) => c.fillText(t, -x, -y); KEYS_AD.forEach(([x, y], i) => at(x + 6, y, 'ABCD'[i])); at(KEYS_SOUND[0][0] - 7, (KEYS_SOUND[0][1] + KEYS_SOUND[1][1]) / 2, 'VOL'); at(KEYS_SOUND[3][0] - 7, (KEYS_SOUND[3][1] + KEYS_SOUND[4][1]) / 2, 'LUX');
        at(RESET[0], RESET[1] + 5, 'RESET'); at((QWST[0][0] + QWST[1][0]) / 2, QWST[0][1] - 5, 'QW/ST'); at(BATTERY[0], BATTERY[1] - 6, 'BATTERY'); at(SPEAKER_PLUG[0], SPEAKER_PLUG[1] - 5, 'SPEAKER'); at(PICO[0], PICO[1] + PICO[3] + 3.5, 'PICO W');
        base();
      }
      c.setLineDash([]);
    };
    const front = () => { // LEDs, light sensor and keys on the front
      plane(0); c.beginPath(); for (let i = 0; i < LEDS; i++) for (let j = 0; j < LEDS; j++) c.rect(-CELLS + 1.7 + i * PITCH, -CELLS + 1.7 + j * PITCH, 2.6, 2.6); base(); ink(.32 * dim * Math.min(1, cy * 3), .7); c.stroke();
      box(-.6, -1, .6, 1, 1, 0, .7 * dim, false); // light sensor
      plane(0); c.beginPath(); for (const [x, y] of [...KEYS_AD, ...KEYS_SOUND]) { c.moveTo(x - 1.6, y); c.lineTo(x + 1.6, y); } base(); ink(.5 * dim); c.stroke(); // the keys' labels, printed at the edges
    };
    const board = () => {
      if (facing) back(); const near = facing ? 0 : -PCB, farFace = facing ? -PCB : 0;
      plane(farFace); c.beginPath(); round(-BOARD, -BOARD, BOARD, BOARD, 3.5); base(); posts(BOARD - 1, -PCB, 0); ink(.35 * dim); c.stroke();
      plane(near); c.beginPath(); round(-BOARD, -BOARD, BOARD, BOARD, 3.5); base(); c.fillStyle = GROUND; c.fill(); ink(.85 * dim); c.stroke();
      holes(near); ink(.6 * dim); c.stroke();
      if (facing) front(); else back();
    };
    const zd = 7.5 + dzD, zf = 9.5 + dzF, zl = 7.5 + dzF, zb = -9 + dzF;
    const diffuser = () => {
      c.beginPath(); quad(DIFF, .5 + dzD); posts(DIFF, .5 + dzD, zd); ink(.4 * dim); c.stroke();
      plane(.5 + dzD); c.beginPath(); for (let i = 0; i <= LEDS; i++) { const u = -CELLS + i * PITCH; c.moveTo(u, -CELLS); c.lineTo(u, CELLS); c.moveTo(-CELLS, u); c.lineTo(CELLS, u); } base(); ink(.22 * dim, .7); c.stroke();
      c.beginPath(); quad(DIFF, zd); c.fillStyle = `rgba(225,240,245,${.05 + .04 * (1 - lit)})`; c.fill(); ink(.85 * dim); c.stroke();
      if (lit > 0 && facing && turn < 1) { c.beginPath(); quad(CELLS, zd); c.fillStyle = '#000'; c.fill(); plane(zd, true); c.imageSmoothingEnabled = true; c.imageSmoothingEnabled = turn < 1; c.drawImage(this.glow, -CELLS, -CELLS, 2 * CELLS, 2 * CELLS); c.imageSmoothingEnabled = true; base(); }
    };
    const frame = () => {
      c.beginPath(); quad(FRAME, facing ? zb : zf); quad(facing ? SEAT : LIP, facing ? zb : zf); posts(FRAME, zb, zf); posts(SEAT, zb, zl); quad(SEAT, zl); posts(LIP, zl, zf); quad(LIP, zl); ink(.3 * dim); c.stroke();
      c.beginPath(); quad(FRAME, facing ? zf : zb); quad(facing ? LIP : SEAT, facing ? zf : zb); c.fillStyle = GROUND; c.fill('evenodd'); ink(.9 * dim); c.stroke();
    };
    for (const f of facing ? [board, diffuser, frame] : [frame, diffuser, board]) f(); // far parts first
    if (lit > 0 && facing && turn >= 1) this.crisp(); // face on: every lit LED a flat square on whole device pixels
    if (notes <= 0) return;

    if (frontNotes > 0) { // the width of the board
      const a = P(-BOARD, -BOARD - 16, 0), b = P(BOARD, -BOARD - 16, 0); c.beginPath();
      for (const x of [-BOARD, BOARD]) { c.moveTo(...P(x, -BOARD - 4, 0)); c.lineTo(...P(x, -BOARD - 20, 0)); } c.moveTo(...a); c.lineTo(...b);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const [q, s] of [[a, 1], [b, -1]]) { c.moveTo(q[0] + s * 7 * Math.cos(ang - .3), q[1] + s * 7 * Math.sin(ang - .3)); c.lineTo(...q); c.lineTo(q[0] + s * 7 * Math.cos(ang + .3), q[1] + s * 7 * Math.sin(ang + .3)); }
      ink(.7 * frontNotes, 1, ACCENT); c.stroke();
      c.save(); c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.rotate(ang); c.fillStyle = `rgba(${ACCENT},${frontNotes})`; c.font = `11px ${MONO}`; c.textAlign = 'center'; c.fillText('204 mm', 0, 15); c.restore();
    }
    // balloons that point at the parts, numbered as in the list beside the drawing
    const mid = P(0, 0, 0), at = backNotes > 0 ? [[P(PICO[0], PICO[1], -PCB - 1), 1, backNotes], [P(SPEAKER[0], SPEAKER[1], -PCB - SPEAKER[3]), 2, backNotes], [P(BATTERY[0], BATTERY[1], -PCB - 5), 3, backNotes], [P(QWST[1][0], QWST[1][1], -PCB - 3), 4, backNotes], [P(KEYS_AD[1][0], KEYS_AD[1][1], -PCB - KEY_H), 5, backNotes], [P(KEYS_SOUND[2][0], KEYS_SOUND[2][1], -PCB - KEY_H), 6, backNotes]]
      : [[P(BOARD - 3, 30, 0), 7, frontNotes], [P(DIFF, DIFF, zd), 8, frontNotes], [P(-FRAME, FRAME, zf), 9, frontNotes]];
    c.font = `600 ${narrow ? 12 : 11}px ${MONO}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [q, n, a] of at) {
      let dx = q[0] - mid[0], dy = q[1] - mid[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const L = Math.min(48, W * .09), r = narrow ? 12 : 11, bx = Math.max(r + 4, Math.min(W - r - 4, q[0] + dx * L)), by = Math.max(r + 4, Math.min(H - r - 4, q[1] + dy * L)), ex = bx - q[0], ey = by - q[1], el = Math.hypot(ex, ey) || 1;
      c.beginPath(); c.moveTo(...q); c.lineTo(bx - ex / el * r, by - ey / el * r); ink(.8 * a, 1, ACCENT); c.stroke();
      c.beginPath(); c.arc(q[0], q[1], 2, 0, 7); c.fillStyle = `rgba(${ACCENT},${a})`; c.fill();
      c.beginPath(); c.arc(bx, by, r, 0, 7); c.fillStyle = GROUND; c.fill(); c.stroke(); c.fillStyle = `rgba(${LINE},${a})`; c.fillText(String(n), bx, by + .5);
    }
  }
}
