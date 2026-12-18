#include "canvas.h"
#include <cmath>
#include <cstdlib>
#include <cstring>


struct Tables {
  int16_t sine[257]; uint8_t ones[256];
  Tables() { for (int i = 0; i < 257; i++) sine[i] = (int16_t)lroundf(sinf(i * 6.2831853f / 256) * ONE); for (int i = 0; i < 256; i++) ones[i] = (uint8_t)__builtin_popcount(i); }
};
static const Tables T;
Mask body, part, inner; Pt outline[sizeof outline / sizeof *outline]; int outlineN;
int COLS, ROWS, PER_JOINT, PER_SPINE; float UNIT = 1, WIDE, HIGH, PER_UNIT;
static Cross (*cross)[12]; static uint8_t *count; // what Mask::fill() keeps for every row
static uint16_t *far; // for rim(): how far every LED is from the shape; only where an outline is wider than one LED
#ifdef LIVE
int *touched;
#endif
void sized(Room &r) {
  PER_UNIT = LED / UNIT; PER_JOINT = (int)(65536.f * LED / UNIT / 64); PER_SPINE = (int)(65536.f * LED / UNIT / 4096 * 16);
  const size_t rows = (size_t)ROWS * 4; Mask *const all[] = {&body, &part, &inner};
  for (Mask *m : all) { r.take(m->bits.all, rows * COLS); m->x0 = COLS; m->y0 = ROWS; m->x1 = m->y1 = -1; }
  r.take(cross, rows); r.take(count, rows); if (rimWide() > 1) r.take(far, (size_t)COLS * ROWS); else if (!r.loose && r.real()) far = nullptr;
#ifdef LIVE
  r.take(touched, ROWS * 2); if (r.real()) for (int y = 0; y < ROWS; y++) { touched[y * 2] = COLS; touched[y * 2 + 1] = -1; }
#endif
}
int isin(int a) { a &= TURN - 1; const int i = a >> 8; return T.sine[i] + ((T.sine[i + 1] - T.sine[i]) * (a & 255) >> 8); }
int iatan2(int y, int x) { // within a quarter of a degree
  const int ax = abs(x), ay = abs(y); int hi = ax > ay ? ax : ay, lo = ax > ay ? ay : ax; if (!hi) return 0;
  while (hi >= 1 << 16) { hi >>= 2; lo >>= 2; }
  const int z = (lo << 14) / hi; int a = (z >> 1) + (int)((int64_t)(z * 2847 >> 14) * (ONE - z) >> 14); // z/8 + .0434 z (1 - z) turns
  if (ay > ax) a = TURN / 4 - a;
  if (x < 0) a = TURN / 2 - a;
  return y < 0 ? -a : a;
}


static Pt mid(Pt a, Pt b) { return {(a.x + b.x) / 2, (a.y + b.y) / 2}; }
int smoothPath(Pt *out, const Pt *p, int n, bool fine) {
  int m = 0; Pt a = mid(p[n - 1], p[0]);
  for (int i = 0; i < n; i++) { const Pt b = mid(p[i], p[i + 1 < n ? i + 1 : 0]); if (fine) out[m++] = mid(mid(a, p[i]), mid(p[i], b)); out[m++] = b; a = b; }
  return m;
}

void Mask::clear() {
  if (x1 >= x0) for (int y = y0 * 4; y < (y1 + 1) * 4; y++) memset(bits[y] + x0, 0, x1 - x0 + 1); x0 = COLS; y0 = ROWS; x1 = y1 = -1;
}
void Mask::fill(const Pt *p, int n) {
  Cross (*const cross)[12] = ::cross; uint8_t *const count = ::count, *const all = bits.all; const int C = COLS, R = ROWS * 4; // kept here, as in paint()
  int top = R, bottom = -1; // cross: where the edges cross each row; lowest bit: downwards
  for (int i = 0; i < n; i++) {
    Pt a = p[i], b = p[i + 1 < n ? i + 1 : 0]; const int down = a.y < b.y; if (!down) { const Pt t = a; a = b; b = t; }
    int r0 = (a.y + 31) >> 6, r1 = (b.y + 31) >> 6; if (r0 < 0) r0 = 0; if (r1 > R) r1 = R; if (r0 >= r1) continue; // rows lie at (r + 1/2) / 4 LED
    const int slope = (int)((Wide)(b.x - a.x) * 256 / (b.y - a.y)); Wide x = (Wide)a.x * 256 + (Wide) (r0 * 64 + 32 - a.y) * slope; if (r0 < top) top = r0; if (r1 > bottom) bottom = r1;
    for (int r = r0; r < r1; r++, x += (Wide)slope * 64) if (count[r] < 12) { int v = clampi((int)(x >> 8) + 16, 0, C * LED) >> 5; v = v << 1 | down; Cross *c = cross[r]; int k = count[r]++; for (; k && c[k - 1] > v; k--) c[k] = c[k - 1]; c[k] = (Cross)v; }
  }
  for (int r = top; r < bottom; r++) {
    const Cross *c = cross[r]; int wind = 0, from = 0; uint8_t *row = all + r * C; const int k = count[r]; count[r] = 0;
    for (int i = 0; i < k; i++) {
      const int was = wind, x = c[i] >> 1; wind += c[i] & 1 ? 1 : -1; if (!was) { from = x; continue; } if (wind || x <= from) continue;
      const int l = from >> 3, e = (x - 1) >> 3; const uint8_t lm = 255 >> (from & 7), em = (uint8_t)(255 << (7 - ((x - 1) & 7)));
      if (l == e) row[l] |= lm & em; else { row[l] |= lm; for (int q = l + 1; q < e; q++) row[q] = 255; row[e] |= em; }
      if (l < x0) x0 = l; if (e > x1) x1 = e; if (r >> 2 < y0) y0 = r >> 2; if (r >> 2 > y1) y1 = r >> 2;
    }
  }
}
void Mask::cut(const Mask &m) {
  for (int y = m.y0 * 4; y < (m.y1 + 1) * 4; y++) { uint8_t *o = bits[y]; const uint8_t *t = m.bits[y]; for (int x = m.x0; x <= m.x1; x++) o[x] &= ~t[x]; }
}
void Mask::stroke(const Pt *p, int n, int half, bool closed) {
  for (int i = 0; i < (closed ? n : n - 1); i++) {
    const Pt a = p[i], b = p[i + 1 < n ? i + 1 : 0]; const int dx = b.x - a.x, dy = b.y - a.y, ax = abs(dx), ay = abs(dy), len = ax > ay ? ax + (ay * 3 >> 3) : ay + (ax * 3 >> 3); if (len < 8) continue;
    const int ux = dx * half / len, uy = dy * half / len, ex = ux * 3 >> 3, ey = uy * 3 >> 3; // a little longer at both ends, which rounds the corners
    const Pt q[6] = {{a.x - uy, a.y + ux}, {a.x - ex * 2, a.y - ey * 2}, {a.x + uy, a.y - ux}, {b.x + uy, b.y - ux}, {b.x + ex * 2, b.y + ey * 2}, {b.x - uy, b.y + ux}}; fill(q, 6);
  }
}
void Mask::ellipse(int x, int y, int along, int across, int angle) {
  static const int16_t C[8] = {17000, 12021, 0, -12021, -17000, -12021, 0, 12021}; const int co = icos(angle), si = isin(angle); Pt q[8]; // eight corners with the area of the ellipse
  for (int i = 0; i < 8; i++) { const int u = along * C[i] >> 14, v = across * C[(i + 6) & 7] >> 14; q[i] = {x + ((u * co - v * si) >> 14), y + ((u * si + v * co) >> 14)}; }
  fill(q, 8);
}
void paint(uint8_t *rgb, const Mask &m, const uint8_t *color, int alpha, const Mask *in, const Gradient *g) {
  int x0 = m.x0, x1 = m.x1, y0 = m.y0, y1 = m.y1; if (in) { if (in->x0 > x0) x0 = in->x0; if (in->x1 < x1) x1 = in->x1; if (in->y0 > y0) y0 = in->y0; if (in->y1 < y1) y1 = in->y1; }
  int gx = 0, gy = 0, row = 0; uint8_t mixed[3]; const int C = COLS; // kept here: a byte that is written could be COLS for all the compiler knows, and it would read it again for every LED
  if (g) { const int dx = g->to.x - g->from.x, dy = g->to.y - g->from.y, far = (int)(((Wide)dx * dx + (Wide)dy * dy) >> 8), d = far ? far : 1; gx = dx * 256 / d; gy = dy * 256 / d; row = (x0 * LED + 128 - g->from.x) * gx + (y0 * LED + 128 - g->from.y) * gy; }
  for (int y = y0; y <= y1; y++, row += gy * LED) {
    uint8_t *o = rgb + (y * C + x0) * BPP; const uint8_t *a = m.bits[y * 4] + x0, *b = in ? in->bits[y * 4] + x0 : nullptr; int at = row;
    for (int x = x0; x <= x1; x++, o += BPP, a++, at += gx * LED) {
      int n = b ? T.ones[a[0] & b[0]] + T.ones[a[C] & b[C]] + T.ones[a[2 * C] & b[2 * C]] + T.ones[a[3 * C] & b[3 * C]] : T.ones[a[0]] + T.ones[a[C]] + T.ones[a[2 * C]] + T.ones[a[3 * C]]; if (b) b++;
      if (!n) continue; const uint8_t *c = color;
      if (g) { const int t = clampi(at >> 8, 0, 256), low = t < 179, k = low ? t * 366 >> 8 : (t - 179) * 852 >> 8; const uint8_t *p = low ? g->a : g->b, *q = low ? g->b : g->c; for (int i = 0; i < 3; i++) mixed[i] = (uint8_t)(p[i] + ((q[i] - p[i]) * k >> 8)); c = mixed; }
      n = n * alpha >> 5; for (int i = 0; i < 3; i++) o[i] = (uint8_t)(o[i] + ((c[i] - o[i]) * n >> 8));
    }
  }
}
void rim(uint8_t *rgb, const Mask &m, const uint8_t *c, int alpha, int wide) {
  const auto in = [&](int x, int y) { if (x < m.x0 || x > m.x1 || y < m.y0 || y > m.y1) return false; const uint8_t *b = m.bits[y * 4] + x; return T.ones[b[0]] + T.ones[b[COLS]] + T.ones[b[2 * COLS]] + T.ones[b[3 * COLS]] >= 8; }; // a quarter of the LED
  const auto put = [&](int x, int y) { uint8_t *o = rgb + (y * COLS + x) * BPP; for (int k = 0; k < 3; k++) o[k] = (uint8_t)(o[k] + ((c[k] - o[k]) * alpha >> 8)); };
  if (m.x1 < m.x0) return; const int x0 = m.x0 > wide ? m.x0 - wide : 0, x1 = m.x1 + wide < COLS ? m.x1 + wide : COLS - 1, y0 = m.y0 > wide ? m.y0 - wide : 0, y1 = m.y1 + wide < ROWS ? m.y1 + wide : ROWS - 1;
  if (wide <= 1) { for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) if (!in(x, y) && (in(x - 1, y) || in(x + 1, y) || in(x, y - 1) || in(x, y + 1))) put(x, y); return; }
  // Wider than one LED, which only fine LEDs ask for: every LED no more than `wide` steps, along the rows and columns, from the shape. First how far
  // it is to the shape along each row, then the columns are searched with what is left of the steps.
  const int w = x1 - x0 + 1; if (!far) return;
  for (int y = y0; y <= y1; y++) { uint16_t *f = far + (y - y0) * w; int d = 60000; for (int x = x0; x <= x1; x++) { d = in(x, y) ? 0 : d < 60000 ? d + 1 : d; f[x - x0] = (uint16_t)d; } d = 60000; for (int x = x1; x >= x0; x--) { d = f[x - x0] ? (d < 60000 ? d + 1 : d) : 0; if (d < f[x - x0]) f[x - x0] = (uint16_t)d; } }
  for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { if (!far[(y - y0) * w + x - x0]) continue; bool near = false; for (int dy = -wide; dy <= wide && !near; dy++) { const int j = y + dy; if (j >= y0 && j <= y1) near = far[(j - y0) * w + x - x0] + (dy < 0 ? -dy : dy) <= wide; } if (near) put(x, y); }
}
void paint4(uint8_t *rgba, const Mask &m, const uint8_t *c, int alpha) {
#ifdef LIVE
  for (int y = m.y0; y <= m.y1; y++) { int *t = touched + y * 2; if (m.x0 < t[0]) t[0] = m.x0; if (m.x1 > t[1]) t[1] = m.x1; }
#endif
  const int C = COLS, x0 = m.x0, x1 = m.x1; for (int y = m.y0; y <= m.y1; y++) { uint8_t *o = rgba + (y * C + x0) * 4; const uint8_t *a = m.bits[y * 4] + x0;
    for (int x = x0; x <= x1; x++, o += 4, a++) { int n = T.ones[a[0]] + T.ones[a[C]] + T.ones[a[2 * C]] + T.ones[a[3 * C]]; if (!n) continue; n = n * alpha >> 5; for (int i = 0; i < 3; i++) o[i] = (uint8_t)(o[i] + ((c[i] - o[i]) * n >> 8)); o[3] = (uint8_t)(o[3] + ((255 - o[3]) * n >> 8)); } }
}
