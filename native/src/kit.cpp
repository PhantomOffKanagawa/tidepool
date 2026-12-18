#include "kit.h"

int brads(float rad) { return (int)(rad * (TURN / TAU_F)); }
/** The same for an angle that keeps growing. */
int turns(float rad) { const float t = rad * (1 / TAU_F); return (int)((t - floorf(t)) * TURN); }
float sn(int a) { return isin(a) * (1.f / ONE); }
float cs(int a) { return icos(a) * (1.f / ONE); }
float ease(float dt, float soft) { return 1 - expf(-dt / soft); }
int q6(float v) { return (int)(v * 64); }

/** The browser steps twice as often. */
int held(float hold) { return (int)((1 - (1 - hold) * (1 - hold)) * 4096); }
float pulse(float u, float quick) { const float s = u < quick ? sn((int)(u / quick * (TURN / 4))) : cs((int)((u - quick) / (1 - quick) * (TURN / 4))); return s * s; }

void rope(Pose &o, int from, int n, int x, int y, int a, int seg, const Rope &r, int curl, int amp, int phase, int dx, int dy) {
  int px = x, py = y; o.p[from][0] = x; o.p[from][1] = y;
  for (int i = 1; i < n; i++) {
    int16_t *p = o.p[from + i], *v = o.v[from + i]; const int wx = p[0] - dx, wy = p[1] - dy; // where it was, seen from where the animal is now
    int b = iatan2(wy + (v[1] * r.damp >> 8) + r.fy - py, wx + (v[0] * r.damp >> 8) + r.fx - px);
    if (r.hold) { const int t = i * 4096 / (n - 1), want = curl + ((amp * t >> 12) * (isin(phase - i * r.wave) >> 2) >> 12); int rel = turnDiff(a, b); rel += (want - rel) * (r.hold * (4096 - (r.loose * t >> 12)) >> 12) >> 12; a += clampi(rel, -r.bend, r.bend); } else a = b;
    px += icos(a) * seg >> 14; py += isin(a) * seg >> 14; v[0] = (int16_t)clampi(px - wx, -4000, 4000); v[1] = (int16_t)clampi(py - wy, -4000, 4000); p[0] = (int16_t)px; p[1] = (int16_t)py;
  }
}

Pt go(Pt p, int a, int r) { return {p.x + (icos(a) * r >> 14), p.y + (isin(a) * r >> 14)}; }
void line(Pt a, Pt b, int half) { const Pt p[2] = {a, b}; part.stroke(p, 2, more(half, THIN), false); }
void ribbon(const Pose &o, Pt at, int from, int n, int w0, int w1) {
  Pt j[8], p[30]; if (n > 8) n = 8; for (int i = 0; i < n; i++) j[i] = jointAt(o, at, from + i); Pt c[15]; int m = 0; // the corners cut off
  c[m++] = j[0]; for (int i = 1; i < n - 1; i++) { c[m++] = {(j[i - 1].x + 3 * j[i].x) / 4, (j[i - 1].y + 3 * j[i].y) / 4}; c[m++] = {(j[i + 1].x + 3 * j[i].x) / 4, (j[i + 1].y + 3 * j[i].y) / 4}; } c[m++] = j[n - 1];
  for (int i = 0; i < m; i++) { const Pt &u = c[i ? i - 1 : 0], &v = c[i < m - 1 ? i + 1 : i]; const int a = iatan2(v.y - u.y, v.x - u.x), w = w0 + (w1 - w0) * i / (m - 1), sx = isin(a) * w >> 14, sy = icos(a) * w >> 14; p[i] = {c[i].x - sx, c[i].y + sy}; p[m * 2 - 1 - i] = {c[i].x + sx, c[i].y - sy}; }
  part.fill(p, m * 2);
}
void flipper(Pt o, int a, int bend, int len, int wide, int k) { // a curved paddle, k: which side its front edge is on
  const int m = len * 9 / 20, b = a + bend, w = wide / 2 * k, ax = isin(a), ay = -icos(a), bx = (ax + isin(b)) / 2, by = (ay - icos(b)) / 2; const Pt q = go(o, a, m), t = go(q, b, len - m); const auto off = [&](Pt p, int x, int y, int tenths) { return Pt{p.x + (x * w >> 14) * tenths / 10, p.y + (y * w >> 14) * tenths / 10}; };
  const Pt s = off(o, ax, ay, 7), e = off(q, bx, by, -10), p[8] = {s, off({(s.x + 2 * q.x + t.x) / 4, (s.y + 2 * q.y + t.y) / 4}, bx, by, 8), {(q.x + 3 * t.x) / 4 + (bx * w >> 14) * 6 / 10, (q.y + 3 * t.y) / 4 + (by * w >> 14) * 6 / 10}, t, off({(q.x + 2 * t.x) / 3, (q.y + 2 * t.y) / 3}, bx, by, -7), e, off(o, ax, ay, -9), o}; part.fill(p, 7);
}
void pincer(Pt o, int a, int len, float wide, float open, int k) { // a thick palm, a fixed finger and one that opens
  const int co = icos(a), si = isin(a), w = (int)(len * wide / 2), g = (int)(open * 64); const auto at = [&](int f, int l) { f = len * f / 100; l = l * w / 100 * k; return Pt{o.x + ((co * f - si * l) >> 14), o.y + ((si * f + co * l) >> 14)}; }; const int down = len * g / 128 * 100 / more(w, 1) / 2; // the opening finger, in hundredths of w
  const Pt p[9] = {at(-8, 0), at(12, 85), at(45, 100), at(78, 70), at(100, 5 + g / 4), at(52, 5), at(94, -25 - down), at(75, -70 - down / 2), at(15, -80)}; part.fill(p, 9);
}
/** One rule for every picture: an eye smaller than one and a half LEDs across would only smear the head, so it is left out.
 *  That is every eye on 32x32 LEDs at the usual view. */
void eyes(uint8_t *rgb, const Creature &c, Pt at, int a, int len, int look, int opacity) {
  const int16_t *e = c.sp().build->eye; const int r = len * e[2] >> 12; if (r < LED * 3 / 4) return; const int co = icos(a), si = isin(a), f = len * e[0] >> 12; static const uint8_t dark[3] = {11, 15, 18}, white[3] = {255, 255, 255};
  part.clear(); for (int k = -1; k <= 1; k += 2) { const int l = (len * e[1] >> 12) * k; part.ellipse(at.x + (int)(((Wide)co * f - (Wide)si * l) >> 14), at.y + (int)(((Wide)si * f + (Wide)co * l) >> 14), r, r, 0); } paint(rgb, part, look == PAINT_neon || look == PAINT_deep ? white : dark, opacity); part.clear();
}
