// The hero: a live pool filling the top of the page edge to edge, as round LEDs. The pool is a field taller than the screen, and as the page
// scrolls the view goes down through it, a little slower than the page, while the animals go on swimming. It fades into the page as the
// reader scrolls on, and its LEDs grow and open up while showing the same water, as on a coarser panel. The LEDs here are smaller than a panel's on screen: a backdrop; the panel's own 32 x 32 is further down.
const DARK = '#020a0b', TRAVEL = .4, ZOOM = 4.6; // ZOOM: how much larger the LEDs are once the hero has scrolled away (5.6 times), their gaps then much wider; the
// part of the pool on screen stays the same, so each larger LED stands for more of the field // TRAVEL: how much taller than the screen the field is, as a part of the screen's height
export class Hero {
  constructor(canvas, live) { this.canvas = canvas; this.live = live; this.ctx = canvas.getContext('2d'); this.cam = 0; this.size(); }
  /** The LED size for this screen, in CSS pixels: about 11 on a phone, up to 17 on a large screen. */
  static led(w, h) { return Math.max(10, Math.min(17, Math.round(Math.min(w, h) / 34))); }
  size() {
    const c = this.canvas, d = this.d = Math.min(3, devicePixelRatio || 1), w = this.w = c.clientWidth, h = this.h = c.clientHeight;
    c.width = Math.round(w * d); c.height = Math.round(h * d);
    const s = this.s = Hero.led(w, h), vc = this.vc = Math.ceil(w / s) + 1, vr = this.vr = Math.ceil(h / s) + 1, L = this.live;
    const rows = vr + Math.ceil(vr * TRAVEL); if (L.cols !== vc || L.rows !== rows) L.size(vc, rows);
    this.masks = new Map(); this.draw();
  }
  /** How far the page has scrolled past the hero, 0..1. The view starts low in the field and rises through it, so that the water passes
   *  up the screen slower than the page: the reader follows it down. Returns whether it moved. */
  scroll(u) {
    u = Math.max(0, Math.min(1, u)); const cam = (1 - u) * (this.live.rows - this.vr), e = .12 * u + .88 * u * u * u, z = 1 + ZOOM * e; // growing from the first pixel of scroll, most of it late
    if (Math.abs(cam - this.cam) < .001 && Math.abs(z - (this.z ?? 1)) < .0005) return false; this.cam = cam; this.z = z; this.gap = e; return true;
  }
  /** Behind the overview, at night: the LEDs at their own size, the view drifting down the field as the page goes on (p 0..1). */
  night(p) { const cam = Math.max(0, Math.min(1, p)) * (this.live.rows - this.vr); if (Math.abs(cam - this.cam) < .001 && (this.z ?? 1) === 1) return false; this.cam = cam; this.z = 1; this.gap = 0; return true; }
  /** One round LED and its gap, drawn large once and scaled to the pitch: the gap grows with g (0..1) to twice its share. */
  maskFor(g) {
    const k = Math.round(g * 40); let m = this.masks.get(k); if (m) return m;
    const N = 256, cv = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = cv.getContext('2d'), r = N * (.4 - .15 * k / 40);
    x.fillStyle = DARK; x.fillRect(0, 0, N, N); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(N / 2, N / 2, r, 0, Math.PI * 2); x.fill();
    m = this.ctx.createPattern(cv, 'repeat'); this.masks.set(k, m); return m;
  }
  /** The part of the field on screen stays the same as the LEDs grow: each larger LED shows the light of the z x z field LEDs under it.
   *  S: a field LED in device pixels; (cx, cy): the field's point at the middle of the screen. */
  view() { const S = this.s * this.d; return { S, cx: this.vc / 2, cy: this.cam + this.h * this.d / S / 2 }; }
  /** The LED of the field under a point of the canvas (CSS pixels from its top left corner), in LEDs. */
  at(x, y) { const { S, cx, cy } = this.view(), d = this.d; return [cx + (x * d - this.canvas.width / 2) / S, cy + (y * d - this.canvas.height / 2) / S]; }
  draw() {
    // One path at every scroll position (no special case at rest, so nothing snaps): the larger LEDs are cells of a lattice fixed in the
    // field, z field LEDs wide, anchored at a whole field LED near the middle. At z = 1 the cells are the field's own LEDs, copied as they are.
    const c = this.ctx, L = this.live, W = this.canvas.width, H = this.canvas.height, { S, cx, cy } = this.view(), z = this.z ?? 1, P = S * z;
    const ax = Math.round(this.vc / 2), ay = Math.round(L.rows / 2), k0 = Math.floor((cx - W / 2 / S - ax) / z) - 1, k1 = Math.ceil((cx + W / 2 / S - ax) / z) + 1;
    const j0 = Math.floor((cy - H / 2 / S - ay) / z) - 1, j1 = Math.ceil((cy + H / 2 / S - ay) / z) + 1, nx = k1 - k0, ny = j1 - j0, t = this.small ??= document.createElement('canvas');
    if (t.width !== nx || t.height !== ny) { t.width = nx; t.height = ny; } const g = t.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, nx, ny); g.drawImage(L.canvas, ax + k0 * z, ay + j0 * z, nx * z, ny * z, 0, 0, nx, ny);
    const X0 = W / 2 + (ax + k0 * z - cx) * S, Y0 = H / 2 + (ay + j0 * z - cy) * S;
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.fillStyle = DARK; c.fillRect(0, 0, W, H); c.drawImage(t, 0, 0, nx, ny, X0, Y0, nx * P, ny * P);
    const m = this.maskFor(this.gap ?? 0); m.setTransform(new DOMMatrix([P / 256, 0, 0, P / 256, X0, Y0])); c.imageSmoothingEnabled = true; c.fillStyle = m; c.fillRect(0, 0, W, H);
  }
}
