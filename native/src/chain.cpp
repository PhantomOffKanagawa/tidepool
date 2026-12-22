#include "chain.h"
#include "canvas.h"
#include "pool.h"
constexpr int UNITS = 4096; // per unit of the pool; sized() in canvas.cpp knows it too (PER_SPINE)
static const Chain &chainOf(const Creature &c) { return *designSpine(*design(c.species), c.species); }
static int brads(float rad) { return (int)(rad * (TURN / TAU_F)); }

void chainCreate(Creature &c) {
  const Chain &k = chainOf(c); Spine &s = c.pose.sk; const int L = (int)(c.len * UNITS / (k.n - 1)), a = brads(c.h), x = (int)(c.x * UNITS), y = (int)(c.y * UNITS);
  for (int i = 0; i < k.n; i++) { s.a[i] = (int16_t)a; s.p[i][0] = s.q[i][0] = x - (L >> 4) * i * (icos(a) >> 2) / (ONE >> 6); s.p[i][1] = s.q[i][1] = y - (L >> 4) * i * (isin(a) >> 2) / (ONE >> 6); }
  s.amp = k.amp; s.yaw = s.flex = s.bank = 0;
}
void makeSkin(Creature &c, int look) { // the palette entry is inherited, the hue drifts
  const Build &b = *c.sp().build; const Palette *p = b.palettes[look]; while (p->upto < c.g.pal) p++;
  const auto put = [&](uint8_t *out, const int16_t *hsl, int lighter, bool bright) { // as the browser's hsl() with its "vivid" filter
    float H = hsl[0] + c.g.hue, S = hsl[1], V = hsl[2]; H -= floorf(H / 360) * 360; if (bright) { S = fmaxf(S, S < 12 ? 0 : 95); V = clampf(V, 56, 94); }
    S *= .01f * (1 - .9f * c.pale); V = clampf(V + (90 - V) * c.pale * .75f + lighter, 0, 100) / 100; // faded() in src/core/color.js
    float v[3]; const float a = S * fminf(V, 1 - V);
    for (int i = 0; i < 3; i++) { const float q = fmodf((i == 0 ? 0 : i == 1 ? 8 : 4) + H / 30, 12); v[i] = V - a * fmaxf(-1, fminf(fminf(q - 3, 9 - q), 1)); }
    const float gray = .213f * v[0] + .715f * v[1] + .072f * v[2]; for (int i = 0; i < 3; i++) out[i] = (uint8_t)(clampf(VIVID ? (clampf(gray + (v[i] - gray) * 1.45f, 0, 1) - .5f) * 1.12f + .5f : v[i], 0, 1) * 255);
  };
  Skin &q = c.skin; q.marked = p->marked; c.skinPale = c.pale;
  switch (LOOKS[look].paint) {
    case PAINT_neon: put(q.base, p->base, 0, true); { int16_t b[3] = {p->base[0], p->base[1], (int16_t)clampi(p->base[2], 56, 94)}; put(q.light, b, 12, false); } put(q.fin, p->glow, 0, true); put(q.limb, p->glow, 0, true); put(q.ridge, p->glow, 0, true); put(q.shade, p->glow, 0, true); put(q.accent, p->accent, 0, true); break;
    case PAINT_ink: { const int16_t ink[3] = {p->base[0], 60, 78}; put(q.base, ink, 0, false); break; }
    case PAINT_deep: { // nearly black, with a lit rim and lights: fin and limb are the light, shade is the rim, light the skin when it is too small for a rim
      const auto lit = [&](uint8_t *out, const int16_t *c, int lighter) { const int16_t v[3] = {c[0], (int16_t)(c[1] < 12 ? c[1] : c[1] > 85 ? c[1] : 85), (int16_t)clampi(c[2], 60, 88)}; put(out, v, lighter, false); }; const int16_t dark[3] = {p->base[0], 60, 17}, small[3] = {p->base[0], 60, 46};
      put(q.base, dark, 0, false); put(q.light, small, 0, false); lit(q.fin, p->glow, 0); lit(q.limb, p->glow, 0); lit(q.ridge, p->glow, 12); lit(q.accent, p->accent, 0); lit(q.shade, p->base, 0); break; }
    default: put(q.base, p->base, 0, false); put(q.fin, p->fin, 2, false); put(q.limb, p->fin, -8, false); put(q.accent, p->accent, 0, false); put(q.shade, p->base, -8, false); put(q.ridge, p->base, 10, false);
  }
}

/** One step of a spine, at 30 steps a second. */
void chainStep(Creature &c, float fx, float fy, float dt) {
  const Chain &k = chainOf(c); Spine &s = c.pose.sk; const int n = k.n, L = (int)(c.len * UNITS / (n - 1)), phase = (int)(c.phase * TURN), turn = brads(c.turn * .035f), ease = (int)(dt * 2.5f * 256);
  if (c.alive) { s.amp += ((int)(k.amp * fminf(1.5f, .6f + c.effort * .5f + fabsf(c.turn) * .25f)) - s.amp) * ease >> 8; s.yaw = (isin(phase + 9387) * k.yaw >> 14) * s.amp / k.amp; } // 9387: .9 rad
  else { s.amp -= s.amp >> 4; s.yaw -= s.yaw >> 4; }
  s.bank += ((int)(clampf(c.turn, -1, 1) * 2294) - s.bank) / 10; // the side fins of a shark: .22 rad
  const int mx = (int)(fx * dt * UNITS), my = (int)(fy * dt * UNITS), hx = (int)(c.x * UNITS), hy = (int)(c.y * UNITS);
  for (int i = 1; i < n; i++) { // inertia and water drag: slides along itself easily, resists going sideways
    const int vx = clampi(s.p[i][0] - s.q[i][0], -90000, 90000) >> 2, vy = clampi(s.p[i][1] - s.q[i][1], -90000, 90000) >> 2, tx = icos(s.a[i]), ty = isin(s.a[i]);
    const int along = ((vx * tx + vy * ty) >> 14) * 248 >> 8, across = ((vy * tx - vx * ty) >> 14) * 125 >> 8;
    s.q[i][0] = s.p[i][0] + mx; s.q[i][1] = s.p[i][1] + my;
    s.p[i][0] += (((tx * along - ty * across) >> 14) << 2) + mx; s.p[i][1] += (((ty * along + tx * across) >> 14) << 2) + my;
  }
  s.p[0][0] = hx; s.p[0][1] = hy; int A = brads(c.h) + s.yaw; s.a[0] = (int16_t)A; const int wave = k.wave, seed = (int)(c.seed * 10430);
  for (int i = 1; i < n; i++) { // each segment keeps its length and bends toward its muscle target, within the joint limit
    int bend = turnDiff(A, iatan2(s.p[i - 1][1] - s.p[i][1], s.p[i - 1][0] - s.p[i][0]));
    const int want = c.alive ? ((s.amp * k.reach[i] >> 12) * (isin(phase - i * wave) >> 2) >> 12) - turn : 522 + (isin(seed + i * 10430) * 209 >> 14);
    bend = clampi(bend + ((want - bend) * k.stiff >> 12), -k.bend, k.bend); A += bend; s.a[i] = (int16_t)A;
    s.p[i][0] = s.p[i - 1][0] - ((L >> 3) * (icos(A) >> 3) >> 8); s.p[i][1] = s.p[i - 1][1] - ((L >> 3) * (isin(A) >> 3) >> 8);
  }
  s.flex += (clampi(turnDiff(s.a[n - 3], s.a[n - 1]) * k.flex >> 8, -8344, 8344) - s.flex) / 5; // at most .8 rad
}

/* ---- drawing ---- */
SpineFigure::SpineFigure(const Chain &k, const Creature &c, float dx, float dy) : k(k), c(c), len((int)(c.len * LED / UNIT)), w((int)(c.len * c.g.wid * k.broad * LED / UNIT)) {
  const int per = PER_SPINE; const int ox = (int)(dx * LED), oy = (int)(dy * LED);
  for (int i = 0; i < k.n; i++) j[i] = {(int)((int64_t)c.pose.sk.p[i][0] * per >> 20) + ox, (int)((int64_t)c.pose.sk.p[i][1] * per >> 20) + oy, c.pose.sk.a[i] + (i && i < k.n - 1 ? turnDiff(c.pose.sk.a[i], c.pose.sk.a[i + 1]) / 2 : 0), w * k.half[i] >> 12};
}
SpineFigure::At SpineFigure::at(int t) const {
  const int x = clampi(t, 0, 4096) * (k.n - 1), i = x >> 12 < k.n - 2 ? x >> 12 : k.n - 2, u = x - (i << 12); const At &p = j[i], &q = j[i + 1];
  return {p.x + ((q.x - p.x) * u >> 12), p.y + ((q.y - p.y) * u >> 12), p.a + (turnDiff(p.a, q.a) * u >> 12), p.w + ((q.w - p.w) * u >> 12)};
}
namespace {
using Figure = SpineFigure; using At = SpineFigure::At;
Pt go(int x, int y, int a, int r) { return {x + (icos(a) * r >> 14), y + (isin(a) * r >> 14)}; }
Pt mid(Pt a, Pt b) { return {(a.x + b.x) / 2, (a.y + b.y) / 2}; }
Pt mixed(Pt a, Pt b, int k) { return {a.x + ((b.x - a.x) * k >> 8), a.y + ((b.y - a.y) * k >> 8)}; }
/** The points of a quadratic curve after its start. */
int curve(Pt *o, Pt a, Pt c, Pt b) { for (int i = 1; i < 4; i++) o[i - 1] = mixed(mixed(a, c, i * 64), mixed(c, b, i * 64), i * 64); o[3] = b; return 4; }
/** Paths of a tail or a pair of fins are filled, or drawn as lines in the ink look. */
void add(const Pt *p, int n, int line) { if (line) part.stroke(p, n, line / 2, true); else part.fill(p, n); }
}

/** more: wider by this much all round. fine: an extra point in every curve. */
void spineOutline(const Figure &f, int more, bool fine) {
  // room for the nose, 3 head points on each side, every joint twice, and the end
  Pt p[MAX_JOINTS * 2 + 8]; int n = 0; const At &h = f.j[0]; const int co = icos(h.a), si = isin(h.a), last = f.k.n - 1;
  const auto half = [&](const At &q) { return q.w + more > 0 ? q.w + more : 0; };
  const auto head = [&](int fwd, int side) { side = side > 0 ? (side + more > 0 ? side + more : 0) : side < 0 ? (side - more < 0 ? side - more : 0) : 0; fwd += more; return Pt{h.x + ((co * fwd - si * side) >> 14), h.y + ((si * fwd + co * side) >> 14)}; };
  p[n++] = head(f.w * f.k.nose >> 12, 0); for (int i = 0; i < f.k.heads; i++) p[n++] = head(f.w * f.k.head[i][0] >> 12, f.w * f.k.head[i][1] >> 12);
  // Both sides use the same normal. Write the return path in reverse
  // order so the outline and its winding stay identical.
  for (int i = 0; i <= last; i++) {
    const At &q = f.j[i]; const int w = half(q);
    const int x = isin(q.a) * w >> 14, y = icos(q.a) * w >> 14;
    p[n + i] = {q.x - x, q.y + y};
    p[n + 2 * f.k.n - i] = {q.x + x, q.y - y};
  }
  p[n + f.k.n] = go(f.j[last].x, f.j[last].y, f.j[last].a, -f.w / 10 - more);
  n += 2 * f.k.n + 1;
  for (int i = f.k.heads - 1; i >= 0; i--) p[n++] = head(f.w * f.k.head[i][0] >> 12, -(f.w * f.k.head[i][1] >> 12));
  outlineN = smoothPath(outline, p, n, fine);
}
/** The line along the outline, `half` wide on each side: a wider shape without a narrower one. Much quicker than stroke(). */
void spineContour(const Figure &f, int half, bool fine) {
  spineOutline(f, half, fine); part.fill(outline, outlineN); spineOutline(f, -half, fine); inner.clear(); inner.fill(outline, outlineN); part.cut(inner);
}
void spineTail(const Figure &f, float length, int sp, int notch, int line) {
  const At &e = f.j[f.k.n - 1]; const int a = e.a + TURN / 2, TL = (int)(f.len * length), wt = f.w * 41 >> 8, flex = f.c.pose.sk.flex;
  const auto dir = [&](int da, int r) { return go(e.x, e.y, a + da, r); };
  const Pt s{e.x - (isin(a) * wt >> 14), e.y + (icos(a) * wt >> 14)}, z{e.x * 2 - s.x, e.y * 2 - s.y}, t1 = dir(flex * 5 / 4 + sp, TL), t2 = dir(flex * 5 / 4 - sp, TL), nt = dir(flex * 7 / 5, TL * notch >> 12);
  Pt p[18]; int n = 0; p[n++] = s; n += curve(p + n, s, dir(flex * 7 / 10 + sp * 11 / 20, TL * 11 / 20), t1); n += curve(p + n, t1, mixed(nt, t1, 51), nt); n += curve(p + n, nt, mixed(nt, t2, 51), t2); n += curve(p + n, t2, dir(flex * 7 / 10 - sp * 11 / 20, TL * 11 / 20), z); add(p, n, line);
}
void spineFins(const Figure &f, int t, float size, float wide, float spread, int line) {
  if (size <= 0) return; const At q = f.at(t); const int L = (int)(f.len * size), W = (int)(L * wide / 2); const float brake = clampf(-f.c.thrust / (f.c.g.speed * 2), 0, 1);
  for (int k = -1; k <= 1; k += 2) {
    const int a = q.a + TURN / 2 - k * (brads(spread + brake * .7f - clampf(f.c.turn * k, -1, 1) * .35f) + (isin((int)(f.c.phase * TURN / 2) + k * 10430) * 1252 >> 14));
    const Pt m = go(q.x - (isin(q.a) * q.w >> 14) * k * 4 / 5, q.y + (icos(q.a) * q.w >> 14) * k * 4 / 5, a, L / 2);
    if (!line) part.ellipse(m.x, m.y, L / 2, W, a); else { Pt e[8]; for (int i = 0; i < 8; i++) { const int u = icos(i * TURN / 8) * (L / 2) >> 14, v = isin(i * TURN / 8) * W >> 14; e[i] = {m.x + ((u * icos(a) - v * isin(a)) >> 14), m.y + ((u * isin(a) + v * icos(a)) >> 14)}; } part.stroke(e, 8, line / 2, true); }
  }
}
void spineBlades(const Figure &f, int t, float size, float wide, float sweep, int line) {
  if (size <= 0) return; const At q = f.at(t), r = f.at(t + (int)(size * wide * 4096)); const int L = (int)(f.len * size), fx = icos(q.a) * L >> 14, fy = isin(q.a) * L >> 14, nx = isin(q.a), ny = icos(q.a);
  for (int k = -1; k <= 1; k += 2) {
    const int b = q.a + k * (TURN / 4 + brads(sweep)) + f.c.pose.sk.bank + (f.c.alive ? isin((int)(f.c.phase * TURN / 2)) * 313 >> 14 : 2608) * k;
    const Pt s{q.x - (nx * q.w >> 14) * 3 / 5 * k, q.y + (ny * q.w >> 14) * 3 / 5 * k}, e{r.x - (nx * r.w >> 14) * 3 / 5 * k, r.y + (ny * r.w >> 14) * 3 / 5 * k}, tip = go(s.x, s.y, b, L), m = mid(s, tip), h = mid(e, tip);
    Pt p[10]; int n = 0; p[n++] = s; n += curve(p + n, s, {m.x + fx / 10, m.y + fy / 10}, tip); n += curve(p + n, tip, {h.x + fx / 12, h.y + fy / 12}, e); add(p, n, line);
  }
}
void spineRidge(const Figure &f, int from, int to, int wide, int line) {
  constexpr int M = 6; Pt p[M * 2 + 2]; const Chain &k = f.k;
  for (int i = 0; i <= M; i++) {
    const int t = from + (to - from) * i / M, j = t * (k.n - 1) >> 12 < k.n - 2 ? t * (k.n - 1) >> 12 : k.n - 2; const At q = f.at(t);
    const int off = clampi((turnDiff(f.c.pose.sk.a[j], f.c.pose.sk.a[j + 1]) * f.len >> 14) * 9 / 16, -q.w * 7 / 10, q.w * 7 / 10), hw = (q.w * wide >> 12) * isin((i * 29491 / M + 1638) ) >> 14, si = isin(q.a), co = icos(q.a); // leans out of the bend
    p[i] = {q.x + (si * (off - hw) >> 14), q.y - (co * (off - hw) >> 14)}; p[M * 2 + 1 - i] = {q.x + (si * (off + hw) >> 14), q.y - (co * (off + hw) >> 14)};
  }
  add(p, M * 2 + 2, line);
}
void spineMark(const Figure &f, const Mark &m) { // all in 1/4096: along, across, radius in body widths, stretch
  const At q = f.at(m.t); const int R = f.w * m.r >> 12, co = icos(q.a), si = isin(q.a);
  if (m.band) { const int l = (q.w > R ? q.w : R) * 6 / 5, nx = -si * l >> 14, ny = co * l >> 14, tx = co * R >> 15, ty = si * R >> 15; const Pt p[4] = {{q.x + nx + tx, q.y + ny + ty}, {q.x - nx + tx, q.y - ny + ty}, {q.x - nx - tx, q.y - ny - ty}, {q.x + nx - tx, q.y + ny - ty}}; part.fill(p, 4); }
  else { const int o = q.w * m.s >> 12; part.ellipse(q.x - (si * o >> 14), q.y + (co * o >> 14), R * m.e >> 12, R, q.a); }
}
