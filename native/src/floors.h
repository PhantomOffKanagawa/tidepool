// The floor of an area and the light that moves over it: the only place where they are painted, for the LEDs of a panel and for the page, whose
// Smooth view is the same picture on LEDs as fine as the pixels of a screen. A file in src/content/layers names a kind of layer and lists its settings; the function marked PORTED with that id here paints it.
// Each layer throws dice of its own, so stones and sandbanks lie in the same places at every size. Painted once, when an area opens; then only the light moves.
// An area's floor is a row of numbers (src/native/floor.js): how many layers, hue and strength of the water's tint, strength of the light, brightness; then for each layer its kind, its seed in two halves, and its settings.
#pragma once
#include <cstdlib>
#include <cstring>
#include "canvas.h"
#include "hot.h"
#include "pool.h"
#define PORTED(id) static void floor_##id(const L_##id &p, uint8_t *rgb)
namespace { // ESPHome includes every header in its own main file too
namespace floors {
constexpr float TAU = 6.2831853f;
// The size arrives when the pool starts, so these are worked out then (room() below): LEDs in 1/256 for a unit, the shorter side, the area, and
// how many bytes a picture has. ground: the floor as it was painted, without its light.
float K, MIN, AREA; int BYTES; uint8_t *ground;
/** Are the LEDs fine enough to show what is only a unit or two large: grain, the veins of leaves, curved edges? The one rule for it, whatever the
 *  picture is shown on: an LED of four pool units or less. A 32x32 panel at its usual view has LEDs of nearly six. */
inline bool fine() { return UNIT <= 4; }
// The dice of src/core/math.js, each layer with its own
uint32_t dice;
uint32_t throwOf(uint32_t a) { uint32_t t = a; t = (t ^ (t >> 15)) * (t | 1); t ^= t + (t ^ (t >> 7)) * (t | 61); return t ^ (t >> 14); }
uint32_t roll() { dice += 0x6D2B79F5u; return throwOf(dice); }
float r1() { return (float)roll() * (1 / 4294967296.f); }
float between(float a, float b) { return a + r1() * (b - a); }
float any(Range r) { return r.lo == r.hi ? r.lo : between(r.lo, r.hi); }
float bell() { const float a = r1(), b = r1(), c = r1(); return (a + b + c - 1.5f) * 2; }
float noise(float x) { const float i = floorf(x), f = x - i, u = f * f * (3 - 2 * f); const auto at = [](int n) { return (float)throwOf(1234u + ((n & 1023) + 1u) * 0x6D2B79F5u) * (1 / 4294967296.f); }; return at((int)i) * (1 - u) + at((int)i + 1) * u; }
int many(float n) { return (int)ceilf(n); }
int rounded(float n, int least) { const int v = (int)floorf(n + .5f); return v < least ? least : v; }
template <class F> void scatter(float n, F each) { const uint32_t base = roll(), was = dice; for (int i = 0; i < n; i++) { dice = base + i; each(i); } dice = was; }

struct Ink { uint8_t c[3]; };
Ink ink(float h, float s, float l) { Ink o; h -= floorf(h / 360) * 360; s = clampf(s, 0, 100) * .01f; l = clampf(l, 0, 100) * .01f; const float a = s * fminf(l, 1 - l); for (int i = 0; i < 3; i++) { float k = (i == 0 ? 0 : i == 1 ? 8 : 4) + h / 30; if (k >= 12) k -= 12; o.c[i] = (uint8_t)(255 * (l - a * clampf(fminf(k - 3, 9 - k), -1, 1)) + .5f); } return o; }
Ink ink(Tone t, float dl = 0) { return ink(t.h, t.s, clampf(t.l + dl, 0, 100)); }
inline void lay(uint8_t *o, Ink c, int a, bool light) { for (int k = 0; k < 3; k++) { const int v = light ? o[k] + ((c.c[k] * a + 128) >> 8) : o[k] + (((c.c[k] - o[k]) * a + 128) >> 8); o[k] = (uint8_t)(v > 255 ? 255 : v); } }
/** A soft round patch: `a` in the middle, `b` at the share `at` of the way out, nothing at `r`. flat: how high it is for its width. */
void soft(uint8_t *rgb, float x, float y, float r, Ink c, float a, float at, float b, bool light = false, float flat = 1, float turn = 0) {
  const float co = cosf(turn), si = sinf(turn), ex = flat == 1 ? r : sqrtf(co * co + flat * flat * si * si) * r, ey = flat == 1 ? r : sqrtf(si * si + flat * flat * co * co) * r; const int fine = r < UNIT * 3 ? 3 : 1;
  const int x0 = clampi((int)floorf((x - ex) / UNIT), 0, COLS), x1 = clampi((int)ceilf((x + ex) / UNIT), 0, COLS), y0 = clampi((int)floorf((y - ey) / UNIT), 0, ROWS), y1 = clampi((int)ceilf((y + ey) / UNIT), 0, ROWS);
  for (int j = y0; j < y1; j++) for (int i = x0; i < x1; i++) { float sum = 0;
    for (int v = 0; v < fine; v++) for (int u = 0; u < fine; u++) { const float dx = (i + (u + .5f) / fine) * UNIT - x, dy = (j + (v + .5f) / fine) * UNIT - y, p = dx * co + dy * si, q = (dy * co - dx * si) / flat, d = (p * p + q * q) / (r * r); if (d >= 1) continue; const float t = sqrtf(d); sum += t < at ? a + (b - a) * t / at : b * (1 - t) / (1 - at); }
    const int n = (int)(sum * 256 / (fine * fine) + .5f); if (n > 0) lay(rgb + (j * COLS + i) * BPP, c, n, light);
  }
}
Pt led(float x, float y) { return {(int)(x * K), (int)(y * K)}; }
void fill(uint8_t *rgb, const Pt *p, int n, Ink c, float a) { part.clear(); part.fill(p, n); paint(rgb, part, c.c, (int)(a * 256 + .5f)); }
void stroke(uint8_t *rgb, float x0, float y0, float x1, float y1, float wide, Ink c, float a) { const Pt p[2] = {led(x0, y0), led(x1, y1)}; part.clear(); part.stroke(p, 2, (int)(wide * K / 2 + .5f), false); paint(rgb, part, c.c, (int)(a * 256 + .5f)); }
/** The collected shape as light, which adds up. */
void shine(uint8_t *rgb, Ink c, float a) {
  for (int y = part.y0; y <= part.y1; y++) for (int x = part.x0; x <= part.x1; x++) { int n = 0; for (int r = 0; r < 4; r++) n += __builtin_popcount(part.bits[y * 4 + r][x]); if (n) lay(rgb + (y * COLS + x) * BPP, c, (int)(n * a * 8), true); }
}
/** A rough outline like a rock's. */
void blob(uint8_t *rgb, float x, float y, float r, uint32_t seed, Ink c, float a) { const uint32_t was = dice; dice = seed; Pt p[11]; for (int i = 0; i < 11; i++) { const float w = i * (TAU / 11), rr = r * (.75f + r1() * .4f); p[i] = led(x + cosf(w) * rr, y + sinf(w) * rr); } dice = was; fill(rgb, p, 11, c, a); }
/** A curve toward (cx, cy) and on to (x, y), without where it starts. */
int bend(Pt *o, float x0, float y0, float cx, float cy, float x, float y, int n) { for (int i = 1; i <= n; i++) { const float t = (float)i / n, u = 1 - t; o[i - 1] = led(u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y); } return n; }

PORTED(gradient) {
  const Ink c[3] = {ink(p.inner), ink(p.mid), ink(p.outer)}; const float x0 = WIDE * p.x.lo, y0 = HIGH * p.y.lo, dx = WIDE / 2 - x0, dy = HIGH / 2 - y0, R = sqrtf(WIDE * WIDE + HIGH * HIGH) * .6f, A = R * R - dx * dx - dy * dy; uint8_t *o = rgb;
  for (int j = 0; j < ROWS; j++) for (int i = 0; i < COLS; i++, o += BPP) { const float qx = (i + .5f) * UNIT - x0, qy = (j + .5f) * UNIT - y0, b = qx * dx + qy * dy; float t = fminf(1, (sqrtf(b * b + A * (qx * qx + qy * qy)) - b) / A) * 2; const Ink &u = c[t < 1 ? 0 : 1], &v = c[t < 1 ? 1 : 2]; if (t >= 1) t -= 1; for (int k = 0; k < 3; k++) o[k] = (uint8_t)(u.c[k] + (v.c[k] - u.c[k]) * t + .5f); }
}
PORTED(blotches) {
  const float lo = p.size.lo == p.size.hi ? p.size.lo * .5f : p.size.lo; const Ink dark = ink(p.dark), light = ink(p.light);
  for (int i = 0, n = many(fminf(AREA / 9000 * p.density.lo, 500)); i < n; i++) { const float x = between(0, WIDE), y = between(0, HIGH), r = between(lo, p.size.hi); const bool d = r1() < .55f; soft(rgb, x, y, r, d ? dark : light, d ? p.darkA.lo : p.lightA.lo, 0, d ? p.darkA.lo : p.lightA.lo); }
}
/** A rectangle with soft edges, in units. */
void box(uint8_t *rgb, float x, float y, float w, float h, Ink c, float a) {
  const float l = x / UNIT, t = y / UNIT, r = l + w / UNIT, b = t + h / UNIT;
  for (int j = t < 0 ? 0 : (int)t; j < b && j < ROWS; j++) for (int i = l < 0 ? 0 : (int)l; i < r && i < COLS; i++) { const float cover = (fminf(i + 1, r) - fmaxf(i, l)) * (fminf(j + 1, b) - fmaxf(j, t)); lay(rgb + (j * COLS + i) * BPP, c, (int)(cover * a * 256 + .5f), false); }
}
/** Specks a little over one unit large and nearly clear. On coarse LEDs nothing of them is left, so only fine ones have them. */
PORTED(grain) {
  if (!fine()) return; const Ink light = ink(p.light), dark = ink(p.dark);
  for (int i = 0, n = many(fminf(AREA / 60 * p.density.lo, 80000)); i < n; i++) { const bool first = r1() < .5f; const float x = between(0, WIDE), y = between(0, HIGH); box(rgb, x, y, 1.1f, 1.1f, first ? light : dark, first ? p.lightA.lo : p.darkA.lo); }
}
PORTED(pebbles) {
  scatter(fminf(AREA / 1600 * p.density.lo, 5000), [&](int) {
    const float x = between(0, WIDE), y = between(0, HIGH), ed = fminf(fminf(x, y), fminf(WIDE - x, HIGH - y)) / MIN; if (r1() < ed * 3.2f * p.edge.lo) return; const float r = any(p.size) * (1.4f - ed), a = between(0, TAU), co = cosf(a), si = sinf(a), h = any(p.hue), s = between(6, 18), l = any(p.light);
    const auto oval = [&](float ox, float oy, float rx, float ry, Ink c, float alpha) { const Pt at = led(x + ox * co - oy * si, y + ox * si + oy * co); part.clear(); part.ellipse(at.x, at.y, (int)(rx * K), (int)(ry * K), (int)(a * (TURN / TAU))); paint(rgb, part, c.c, (int)(alpha * 256)); };
    oval(1.5f, 2, r, r * .72f, {{0, 10, 14}}, .35f); oval(0, 0, r, r * .72f, ink(h, s, l), .55f); oval(-r * .25f, -r * .25f, r * .5f, r * .3f, {{255, 255, 255}}, .07f);
  });
}
PORTED(vignette) {
  const Ink c = ink(p.color); const auto at = [&](float u) { if (u > .5f) u = 1 - u; return u < p.size.lo ? (int)(p.strength.lo * (1 - u / p.size.lo) * 256 + .5f) : 0; };
  for (int j = 0; j < ROWS; j++) for (int i = 0; i < COLS; i++) { uint8_t *o = rgb + (j * COLS + i) * BPP; if (const int a = at((j + .5f) / ROWS)) lay(o, c, a, false); if (const int a = at((i + .5f) / COLS)) lay(o, c, a, false); }
}
PORTED(rocks) {
  for (int i = 0, n = rounded(AREA / 100000 * p.density.lo, 2); i < n; i++) {
    const float x = between(0, WIDE), y = between(0, HIGH), r = any(p.size); const uint32_t seed = i * 37 + 11; blob(rgb, x + r * .2f, y + r * .3f, r, seed, {{0, 12, 20}}, p.shadow.lo);
    blob(rgb, x, y, r, seed, ink(p.color, between(-p.vary.lo, p.vary.lo)), 1); if (p.shine.lo > 0) blob(rgb, x - r * .2f, y - r * .2f, r * .5f, seed + 1, {{255, 255, 255}}, p.shine.lo);
  }
}
PORTED(coral) {
  static const uint16_t COLORS[5][3] = {{350, 60, 68}, {18, 75, 66}, {45, 70, 70}, {280, 35, 66}, {160, 40, 55}};
  for (int i = 0, n = rounded(AREA / 100000 * p.density.lo, 2); i < n; i++) {
    const float x = between(0, WIDE), y = between(0, HIGH), r = any(p.size); const uint16_t *c = COLORS[(int)(r1() * 5)]; const float h = c[0] + p.hue.lo, l = c[2] + p.light.lo; const uint32_t seed = i * 41 + 5;
    blob(rgb, x + r * .2f, y + r * .3f, r, seed, {{10, 60, 80}}, .25f); blob(rgb, x, y, r, seed, ink(h, c[1], l), 1); blob(rgb, x - r * .2f, y - r * .2f, r * .5f, seed + 1, {{255, 255, 255}}, .18f);
    part.clear(); for (int k = 0; k < 9; k++) { const float a = between(0, TAU), d = between(0, r * .7f); const Pt at = led(x + cosf(a) * d, y + sinf(a) * d); part.ellipse(at.x, at.y, (int)(r * .09f * K), (int)(r * .09f * K), 0); } paint(rgb, part, ink(h, c[1], l - 18).c, 154);
  }
}
PORTED(sand) {
  const Ink c = ink(p.color); const float flat = 1 - p.flat.lo * .6f;
  for (int i = 0, n = rounded(AREA / 160000 * p.density.lo, 1); i < n; i++) {
    float x = between(0, WIDE), y = between(0, HIGH), a = p.flat.lo > .5f ? between(-.2f, .2f) : between(0, TAU); const float R = any(p.size);
    for (int k = 0; k < 6; k++) { const float r = R * between(.5f, .9f) * (k % 5 ? 1 : .7f); soft(rgb, x, y, r, c, p.strength.lo, p.edge.lo, p.strength.lo * .85f, false, flat); a += bell() * .35f; x += cosf(a) * R * .55f; y += sinf(a) * R * .55f * flat; }
  }
}
PORTED(sandripples) {
  const float D = sqrtf(WIDE * WIDE + HIGH * HIGH), s0 = between(0, 100), w = p.angle.lo * (TAU / 360), co = cosf(w), si = sinf(w), gap = p.gap.lo; const Ink dark = ink(p.dark), light = ink(p.light); int row = 0;
  for (float y = -D / 2; y < D / 2; y += gap, row++) {
    const auto sway = [&](float x) { return y + ((noise(x * .006f + s0 + row * .05f) - .5f) * 60 + (noise(x * .022f + s0 * 2 + row * .12f) - .5f) * 14) * p.wave.lo; };
    for (float x = -D / 2; x < D / 2; x += 26) {
      const float mx = WIDE / 2 + (x + 13) * co - y * si, my = HIGH / 2 + (x + 13) * si + y * co; if (mx < -50 || my < -50 || mx > WIDE + 50 || my > HIGH + 50) continue;
      const float here = noise(x * .004f + s0 * 3 + y * .0021f) * .6f + noise(y * .006f + s0 * 5 - x * .0016f) * .4f, k = clampf((here - p.patchy.lo * .75f) * 5, 0, 1); if (k <= .02f) continue; const float l = sway(x), r = sway(x + 26), m = sway(x + 13) * .5f + (l + r) * .25f;
      const auto line = [&](float o, float wide, Ink c, float a) { const float q[6][2] = {{x, l - wide}, {x + 13, m - wide}, {x + 26, r - wide}, {x + 26, r + wide}, {x + 13, m + wide}, {x, l + wide}}; Pt t[6]; for (int i = 0; i < 6; i++) t[i] = led(WIDE / 2 + q[i][0] * co - (q[i][1] + o) * si, HIGH / 2 + q[i][0] * si + (q[i][1] + o) * co); fill(rgb, t, 6, c, a); };
      line(gap * .28f, gap * .17f, dark, p.darkA.lo * k); line(0, gap * .13f, light, p.lightA.lo * k);
    }
  }
}
PORTED(lightpools) {
  const Ink c = ink(p.color); for (int i = 0, n = rounded(AREA / 90000 * p.density.lo, 1); i < n; i++) { const float r = any(p.size), a = p.strength.lo * between(.5f, 1), x = between(0, WIDE), y = between(0, HIGH); soft(rgb, x, y, r, c, a, .45f, a * .5f, true, 1 - .7f * p.slant.lo, p.tilt.lo * (TAU / 360)); }
}
PORTED(litter) {
  scatter(fminf(AREA / 4200 * p.density.lo, 3000), [&](int) {
    const float x = between(0, WIDE), y = between(0, HIGH), ed = fminf(fminf(x, y), fminf(WIDE - x, HIGH - y)) / MIN; if (r1() < ed * 2.4f * p.edge.lo) return; const float l = any(p.size), w = l * between(.2f, .34f), bow = between(-.3f, .3f) * l, a = between(0, TAU), co = cosf(a), si = sinf(a), h = any(p.hue), s = any(p.sat), q = any(p.light);
    const int cuts = fine() ? 10 : 4; // points along each edge of a leaf
    const auto leaf = [&](float ox, float oy, Ink c, float alpha) { Pt t[20]; const auto side = [&](Pt *o, float from, float cy) { const float at = ox + from * co, up = oy + from * si; bend(o, at, up, ox - cy * si, oy + cy * co, ox - from * co, oy - from * si, cuts); }; side(t, -l / 2, -w + bow); side(t + cuts, l / 2, w + bow); fill(rgb, t, cuts * 2, c, alpha); };
    leaf(x + 1.5f, y + 2.5f, {{0, 8, 8}}, .3f); leaf(x, y, ink(h, s, q), .9f);
    if (fine()) { Pt rib[9]; const float fx = x - l * .6f * co, fy = y - l * .6f * si; rib[0] = led(fx, fy); bend(rib + 1, fx, fy, x - bow * .5f * si, y + bow * .5f * co, x + l / 2 * co, y + l / 2 * si, 8); part.clear(); part.stroke(rib, 9, (int)(fmaxf(.6f, l * .04f) * K / 2 + .5f), false); paint(rgb, part, ink(h, s, fmaxf(4, q - 12)).c, 154); } // the vein down the middle, too thin for coarse LEDs
  });
}
struct Roots { const L_roots &p; uint8_t *rgb; float dx, dy, k, alpha; Ink c;
  void walk(float x, float y, float a, float left, float w) { // the browser draws each root after its branches; here it is the other way around, which needs no list
    const float full = left; float was = w;
    while (left > 0 && w > 1.2f) { const float l = between(9, 16); a += bell() * .16f; const float nx = x + cosf(a) * l, ny = y + sinf(a) * l; left -= l; const float now = w * (.25f + .75f * fmaxf(0, left / full)); stroke(rgb, x + dx * now, y + dy * now, nx + dx * now, ny + dy * now, now * k, c, alpha); x = nx; y = ny; was = now; if (r1() < .07f && left > 50) { const float b = a + (r1() < .5f ? 1 : -1) * between(.45f, .9f), on = left * between(.5f, .8f); walk(x, y, b, on, was * .7f); } }
  }
  void all() { scatter(rounded((WIDE + HIGH) / 260 * p.density.lo, 2), [&](int) {
    const int side = (int)(r1() * 4); const float u = between(.05f, .95f), x = side == 2 ? -8 : side == 3 ? WIDE + 8 : u * WIDE, y = side == 0 ? -8 : side == 1 ? HIGH + 8 : u * HIGH, a = side == 0 ? TAU / 4 : side == 1 ? -TAU / 4 : side == 2 ? 0 : TAU / 2; const int m = 2 + (int)(r1() * 3);
    for (int i = 0; i < m; i++) { const float at = x + between(-14, 14), up = y + between(-14, 14), b = a + (i - (m - 1) / 2.f) * .5f + between(-.15f, .15f), far = MIN * p.reach.lo * between(.6f, 1.3f); walk(at, up, b, far, any(p.width)); }
  }); }
};
PORTED(roots) { // the same dice again for each coat
  const uint32_t from = dice; const auto pass = [&](float dx, float dy, float k, Ink c, float a) { dice = from; Roots{p, rgb, dx, dy, k, a, c}.all(); };
  if (p.shadow.lo > 0) pass(.35f, .6f, 1.1f, ink(p.color.h, 40, 3), p.shadow.lo * .35f); pass(0, 0, 1, ink(p.color), 1); pass(-.14f, -.18f, .45f, ink(p.light), .75f); pass(-.2f, -.26f, .14f, ink(p.light, 14), .7f);
}
struct Cracks { const L_cracks &p; uint8_t *rgb; float k, alpha; Ink c;
  void walk(float x, float y, float a, float left, float w) {
    const float full = left; while (left > 0) { const float l = between(12, 34); a += bell() * .4f; const float nx = x + cosf(a) * l, ny = y + sinf(a) * l; if (k > 0) { const Pt q[2] = {led(x, y), led(nx, ny)}; part.clear(); part.stroke(q, 2, (int)(p.width.lo * w * k * K / 2), false); shine(rgb, c, alpha); } else stroke(rgb, x, y, nx, ny, fmaxf(.6f, p.width.lo * w * (.15f + left / full)), c, alpha); x = nx; y = ny; left -= l;
      if (w > .35f && left > 40 && r1() < p.branch.lo) { const float b = a + (r1() < .5f ? 1 : -1) * between(.6f, 1.2f), on = left * between(.3f, .6f); walk(x, y, b, on, w * .6f); } }
  }
  void all() { for (int i = 0, n = rounded(AREA / 190000 * p.density.lo, 1); i < n; i++) { const float x = between(0, WIDE), y = between(0, HIGH), a = between(0, TAU); walk(x, y, a, any(p.long_), 1); } }
};
PORTED(cracks) {
  static const float GLOW[3][2] = {{14, .05f}, {7, .08f}, {3.5f, .14f}}; const uint32_t from = dice; const auto pass = [&](float k, Ink c, float a) { dice = from; Cracks{p, rgb, k, a, c}.all(); };
  if (p.glow.lo > 0) for (const auto &g : GLOW) pass(g[0], ink(p.halo), g[1] * p.glow.lo); pass(0, ink(p.color), p.strength.lo);
}
PORTED(shells) {
  static const uint16_t STARS[4][3] = {{14, 82, 56}, {350, 65, 54}, {38, 85, 58}, {285, 40, 56}}, SHELLS[4][3] = {{28, 50, 86}, {10, 55, 80}, {340, 40, 84}, {45, 45, 78}}; const float k = AREA / 130000;
  const auto place = [&](int n, const uint16_t (*tones)[3], bool star) { scatter(n, [&](int) {
    const float size = any(p.size), x = between(0, WIDE), y = between(0, HIGH), a = between(0, TAU); const uint16_t *t = tones[(int)(r1() * 4)]; const auto tone = [&](float dl) { return ink(t[0] + p.hue.lo, t[1], fmaxf(3, t[2] + p.light.lo + dl)); };
    for (int coat = 0; coat < 2; coat++) { const float ox = x + (coat ? 0 : size * .14f), oy = y + (coat ? 0 : size * .2f), r = star ? size : size * .6f; const auto at = [&](float w, float d) { return led(ox + cosf(a + w) * d, oy + sinf(a + w) * d); }; Pt q[44]; int m = 0;
      if (fine() && star) { // arms with curved sides, as shells.js drew them: from the hollow before an arm to its tip and on to the next hollow
        const auto X = [&](float w, float d) { return ox + cosf(a + w) * d; }; const auto Y = [&](float w, float d) { return oy + sinf(a + w) * d; };
        for (int i = 0; i < 5; i++) { const float w = i * (TAU / 5), b = w + TAU / 10, was = w - TAU / 10; if (i) m += bend(q + m, X(was, r * .36f), Y(was, r * .36f), X(w - .22f, r * .8f), Y(w - .22f, r * .8f), X(w, r), Y(w, r), 4); else { q[m++] = at(w - .22f, r * .8f); q[m++] = at(w, r); } m += bend(q + m, X(w, r), Y(w, r), X(w + .22f, r * .8f), Y(w + .22f, r * .8f), X(b, r * .36f), Y(b, r * .36f), 4); }
      } else if (fine()) { const float co = cosf(a), si = sinf(a); q[m++] = at(TAU / 4, r * .7f); for (int i = 0; i <= 8; i++) { const float w = TAU / 2 * (1.08f + i / 8.f * .84f), lx = cosf(w) * r, ly = sinf(w) * r * (i % 2 ? 1.06f : .98f); q[m++] = led(ox + lx * co - ly * si, oy + lx * si + ly * co); } // a scalloped rim
      } else if (star) for (int i = 0; i < 5; i++) { const float w = i * (TAU / 5); q[m++] = at(w - .2f, r * .68f); q[m++] = at(w, r); q[m++] = at(w + .2f, r * .68f); q[m++] = at(w + TAU / 10, r * .36f); } else { q[m++] = at(TAU / 4, r * .7f); for (int i = 0; i <= 8; i++) q[m++] = at(TAU / 2 * (1.08f + i / 8.f * .84f), r); }
      fill(rgb, q, m, coat ? tone(0) : Ink{{0, 20, 30}}, coat ? 1 : .28f); if (!coat) continue; part.clear();
      if (star) { for (int i = 0; i < 5; i++) for (int d = 1; d < 5; d++) { const Pt o = at(i * (TAU / 5), r * d * .18f); part.ellipse(o.x, o.y, (int)(r * .05f * K), (int)(r * .05f * K), 0); } } else for (int i = 1; i < 8; i++) { const Pt l[2] = {at(TAU / 4, r * .6f), at(TAU / 2 * (1.08f + i / 8.f * .84f), r * .92f)}; part.stroke(l, 2, (int)(r * .035f * K), false); }
      paint(rgb, part, tone(star ? 18 : -22).c, 256); }
  }); };
  place(rounded(k * p.stars.lo, 0), STARS, true); place(rounded(k * 1.6f * p.shells.lo, 0), SHELLS, false);
}
PORTED(specks) {
  const Ink first = ink(p.color), other = ink(p.other); float cx = between(0, WIDE), cy = between(0, HIGH);
  for (int i = 0, n = many(fminf(AREA / 4500 * p.density.lo, 2500)); i < n; i++) {
    if (i % 14 == 0) { cx = between(0, WIDE); cy = between(0, HIGH); } const bool near = r1() < p.cluster.lo; const float x = near ? cx + bell() * 45 : between(0, WIDE), y = near ? cy + bell() * 45 : between(0, HIGH), r = any(p.size); const Ink &c = r1() < p.mix.lo ? other : first; const float a = p.strength.lo * between(.35f, 1);
    if (p.halo.lo > 0) soft(rgb, x, y, r * p.halo.lo, c, a * .4f, 0, a * .4f, true); const Pt at = led(x, y); part.clear(); part.ellipse(at.x, at.y, (int)(r * K), (int)(r * K), 0); shine(rgb, c, a);
  }
}
PORTED(streaks) {
  const Ink c = ink(p.color); const float s = between(0, 100); const auto sway = [&](float x) { return (noise(x * .003f + s) - .5f) * 90 * p.wave.lo; };
  for (int i = 0, n = many(fminf(AREA / 12000 * p.density.lo, 600)); i < n; i++) {
    const float l = any(p.long_), w = any(p.width) / 2, x = between(-l, WIDE), y = between(-40, HIGH + 40), a = p.strength.lo * between(.4f, 1);
    const int cuts = fine() ? 48 : 12; // pieces, each of one strength
    for (int k = 0; k < cuts; k++) { const float x0 = x + l * k / cuts, x1 = x + l * (k + 1) / cuts, t = (k + .5f) / cuts; if (x1 < 0 || x0 > WIDE) continue; const float y0 = y + sway(x0), y1 = y + sway(x1); const Pt q[4] = {led(x0, y0 - w), led(x1, y1 - w), led(x1, y1 + w), led(x0, y0 + w)}; fill(rgb, q, 4, c, a * (t < .4f ? t / .4f : (1 - t) / .6f)); }
  }
}

// The moving light: a net of light that repeats, two copies of it sliding over each other. The net exists at 256 points a side and at half of that
// again and again (LEVELS), and each copy is looked at in the one whose points are about as far apart as the LEDs are wide: the one rule for every
// picture, so that coarse LEDs show what fine ones would show on average. A 32x32 panel at its usual view looks at 64 points a side.
// The light itself is no finer than two points of the finest net: where LEDs are finer than that, it is worked out for every few LEDs each way
// (cell()) and changes evenly between them, which is what keeps a picture as fine as a screen quick.
constexpr int FINEST = 256, LEVELS = 6, G = 8; constexpr float WIDTH[2] = {1.7f, 1.15f}, MOVE[2][2] = {{9, 4}, {-6, 7}}, SHARE[2] = {.4f, .28f}; // WIDTH: units between two points of the finest net
uint8_t *nets[LEVELS]; bool woven[LEVELS]; int16_t glint[3]; float strength; int bright; const float *made;
/** For every how many LEDs, each way, the light is worked out. One on a panel. */
inline int cell() { const int s = (int)(3.4f / UNIT + .5f); return s > 1 ? s : 1; }
/** Which net an LED of this many units looks at: the level whose points are nearest to it in width. */
constexpr int levelOf(float unit, float width) { int l = 0; for (float d = width * 1.41421f; l < LEVELS - 1 && unit > d; d *= 2) l++; return l; }
const uint8_t *weave(int level) {
  if (woven[level]) return nets[level]; const int n = FINEST >> level; if (!nets[level]) nets[level] = (uint8_t *)malloc(n * n); /* only in the page: a device took it in room() */ uint8_t *o = nets[level]; woven[level] = true;
  if (level > 2) { const uint8_t *f = weave(level - 1); for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) { const uint8_t *q = f + y * 4 * n + x * 2; o[y * n + x] = (uint8_t)((q[0] + q[1] + q[2 * n] + q[2 * n + 1] + 2) >> 2); } return o; } // a coarse net is the average of the finer one
  constexpr float T = 1.7f; const int cell = TURN / n; for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) { float sum = 0;
    for (int s = 0; s < 4; s++) { const int px = x * cell + (s & 1) * (cell / 2), py = y * cell + (s >> 1) * (cell / 2); int ix = px, iy = py; float cc = 1;
      for (int n = 0; n < 4; n++) { const int tt = (int)(T * (1 - 3.5f / (n + 1)) * (TURN / TAU)), nx = px + (int)((int64_t)(icos(tt - ix) + isin(tt + iy)) * 10430 >> 14), ny = py + (int)((int64_t)(isin(tt - iy) + icos(tt + ix)) * 10430 >> 14); ix = nx; iy = ny; const float u = fabsf((float)isin(ix + tt)), v = fabsf((float)icos(iy + tt)), d = sqrtf(u * u + v * v); if (d > 0) cc += .8f / ONE * u * v / d; }
      float v = fabsf(1.17f - powf(cc / 4, 1.4f)); v *= v; v *= v; v *= v; sum += fminf(1, v); }
    o[y * n + x] = (uint8_t)(sum * (255 / 4.f) + .5f); }
  return o;
}
/** Where the net is looked at, so that a pool much larger than one piece of it does not show the same light again and again: every place looks a
 *  little to the side, by an amount that changes slowly from place to place and never the same way twice, and the two copies take turns in being
 *  the brighter one. Returns for copy l how far aside in units (x, y) and how bright (around 1). A pool as small as a panel's has none of it. */
void aside(int l, float x, float y, float far, float *o) {
  static const float WAVES[2][3][4] = {{{.0041f, .0023f, 1.3f, 30}, {-.0031f, .0052f, 4.1f, 22}, {.0067f, -.0019f, 2.2f, 12}}, {{.0027f, -.0045f, .4f, 28}, {.0055f, .0021f, 3.3f, 20}, {-.0017f, -.0061f, 5.2f, 14}}}; // each: how fast it changes along x and y, where it starts, how far aside in units
  float dx = 0, dy = 0, g = 0; for (const float *w : WAVES[l]) { const float a = x * w[0] + y * w[1] + w[2]; dx += sinf(a) * w[3]; dy += cosf(a * 1.3f + w[2]) * w[3]; g += sinf(a * .7f + w[2] * 2); }
  o[0] = dx * far; o[1] = dy * far; o[2] = 1 + g * .18f * far;
}
/** How many places a row of the light has: one for every cell() LEDs, and one more at the end to change evenly toward. */
inline int places() { return (COLS + cell() - 2) / cell() + 2; }
/** What aside() says at every eighth place of the light, each way, for both copies: how far aside in 1/256 of a point of the copy's net (x, y)
 *  and how bright in 1/65536. Between them the places change evenly. Null in a pool so small that nothing looks aside. */
int *nodes, *nodeRoom, *grid, across;
/** How strongly places look aside: nothing in a pool as small as a panel's, all the way from one about 700 units long. */
inline float asideNow() { return clampf((fmaxf(WIDE, HIGH) - 64 * WIDTH[1] * 4) / 400, 0, 1); }
inline int nodesDown() { const int S = cell(); return ((ROWS + S - 2) / S + 2) / G + 2; }
/** Takes what a floor of this size needs: the floor itself, the two nets of light at the fineness these LEDs look at with the finer ones they
 *  are made from, and the places where the light is worked out. */
void room(Room &r) {
  K = LED / UNIT; MIN = WIDE < HIGH ? WIDE : HIGH; AREA = WIDE * HIGH; BYTES = COLS * ROWS * BPP; r.take(ground, BYTES); r.take(grid, places() * 3);
  if (asideNow() > 0) r.take(nodeRoom, (size_t)(places() / G + 2) * nodesDown() * 6);
  bool had[LEVELS] = {}; // the page weaves a net when it first looks at it and keeps it, whatever the size becomes
  if (!r.loose) for (int l = 0; l < 2; l++) for (int k = levelOf(UNIT * cell(), WIDTH[l]); k >= 0 && !had[k]; k = k > 2 ? k - 1 : -1) { had[k] = true; r.take(nets[k], (size_t)(FINEST >> k) * (FINEST >> k)); if (r.real()) woven[k] = false; }
}
void sway() {
  const float far = asideNow(); if (far <= 0 || !nodeRoom) { nodes = nullptr; return; } nodes = nodeRoom;
  const int S = cell(), down = nodesDown(); across = places() / G + 2;
  for (int j = 0; j < down; j++) for (int i = 0; i < across; i++) for (int l = 0; l < 2; l++) { float o[3]; aside(l, i * G * S * UNIT, j * G * S * UNIT, far, o); const float dot = WIDTH[l] * (1 << levelOf(UNIT * S, WIDTH[l])); int *n = nodes + ((j * across + i) * 2 + l) * 3; n[0] = (int)(o[0] / dot * 256); n[1] = (int)(o[1] / dot * 256); n[2] = (int)(o[2] * SHARE[l] * 65536); }
}
void make(const float *f, uint8_t *rgb) {
  sway(); made = f; memset(rgb, 0, BYTES); const int n = (int)f[0]; const float hue = f[1], tint = f[2]; strength = f[3]; bright = (int)(f[4] * 256 + .5f); f += 5;
  for (int i = 0; i < n; i++) { const int kind = (int)f[0]; dice = (uint32_t)f[1] << 16 | (uint32_t)f[2]; f += 3;
    switch (kind) {
#define X(id) case LAYER_##id: floor_##id(*(const L_##id *)f, rgb); f += sizeof(L_##id) / sizeof(float); break;
      EACH_LAYER(X)
#undef X
    }
  }
  // the water's color over it (the canvas mode "color"), then stronger colors where the panel is set to vivid ones, which the light goes through as well
  const Ink w = ink(hue, 48, 45); const float lum = .3f * w.c[0] + .59f * w.c[1] + .11f * w.c[2], S = VIVID ? 1.45f : 1, C = VIVID ? 1.12f : 1; const auto vivid = [&](const float *c, int k) { const float gray = .213f * c[0] + .715f * c[1] + .072f * c[2]; return (gray + (c[k] - gray) * S) * C; };
  for (int i = 0; i < BYTES; i += BPP) { const uint8_t *o = rgb + i; const float l = .3f * o[0] + .59f * o[1] + .11f * o[2]; float c[3], lo = 255, hi = 0; for (int k = 0; k < 3; k++) { c[k] = w.c[k] + l - lum; lo = fminf(lo, c[k]); hi = fmaxf(hi, c[k]); }
    for (int k = 0; k < 3; k++) { if (lo < 0) c[k] = l + (c[k] - l) * l / (l - lo); if (hi > 255) c[k] = l + (c[k] - l) * (255 - l) / (hi - l); c[k] = o[k] + (c[k] - o[k]) * tint; } for (int k = 0; k < 3; k++) ground[i + k] = (uint8_t)(clampf(vivid(c, k) + 127.5f * (1 - C), 0, 255) + .5f); }
  const float light[3] = {205, 255, 240}; for (int k = 0; k < 3; k++) glint[k] = (int16_t)(vivid(light, k) * fminf(1, strength));
}
/** The floor with its light at a time, keep/256 of it left and `add` laid over it. at: where LED 0 looks in each copy's net, x and y in 1/256 of a
 *  point; step: how far on the next LED looks. */
void POOL_HOT(draw)(uint8_t *rgb, const int *at, const int *step, int keep, const int *add) {
  const int S = cell(), C = COLS, R = ROWS; const uint8_t *g = ground, *net[2]; int n[2]; for (int l = 0; l < 2; l++) { const int level = levelOf(UNIT * S, WIDTH[l]); net[l] = weave(level); n[l] = FINEST >> level; }
  const bool lit = strength > 0; const int kept = keep * (FLOOR_LIGHT < 0 ? bright : (int)(FLOOR_LIGHT * 256)) >> 8, share[2] = {(int)(SHARE[0] * 256), (int)(SHARE[1] * 256)};
  /** The net of copy l at (u, v), between its four nearest points: 0..255. */
  const auto look = [&](int l, int u, int v) { const int m = n[l] - 1, i = (u >> 8) & m, j = (i + 1) & m, f = u & 255, fy = v & 255; const uint8_t *a = net[l] + ((v >> 8) & m) * n[l], *b = net[l] + (((v >> 8) + 1) & m) * n[l]; return ((a[i] * (256 - f) + a[j] * f) * (256 - fy) + (b[i] * (256 - f) + b[j] * f) * fy) >> 16; };
  if (!lit || (S == 1 && !nodes)) { // every LED looks straight at the net: a small pool on coarse LEDs, such as a panel's
    const int m0 = n[0] - 1, m1 = n[1] - 1, s0 = step[0], s1 = step[1], k0 = share[0], k1 = share[1]; // look() written out for both copies, with what a row has in common worked out once for the row
    for (int y = 0; y < R; y++) { int u0 = at[0], u1 = at[2]; const int v0 = at[1] + y * s0, v1 = at[3] + y * s1, f0 = v0 & 255, f1 = v1 & 255;
      const uint8_t *a0 = net[0] + ((v0 >> 8) & m0) * n[0], *b0 = net[0] + (((v0 >> 8) + 1) & m0) * n[0], *a1 = net[1] + ((v1 >> 8) & m1) * n[1], *b1 = net[1] + (((v1 >> 8) + 1) & m1) * n[1];
      for (int x = 0; x < C; x++, g += BPP, rgb += BPP) { int light = 0;
        if (lit) { const int i0 = (u0 >> 8) & m0, j0 = (i0 + 1) & m0, x0 = u0 & 255, i1 = (u1 >> 8) & m1, j1 = (i1 + 1) & m1, x1 = u1 & 255; u0 += s0; u1 += s1;
          light = ((((a0[i0] * (256 - x0) + a0[j0] * x0) * (256 - f0) + (b0[i0] * (256 - x0) + b0[j0] * x0) * f0) >> 16) * k0 + (((a1[i1] * (256 - x1) + a1[j1] * x1) * (256 - f1) + (b1[i1] * (256 - x1) + b1[j1] * x1) * f1) >> 16) * k1) >> 8; }
        for (int k = 0; k < 3; k++) { int v = g[k] + (glint[k] * light >> 8); v = v > 255 ? 255 : v; rgb[k] = (uint8_t)((v * kept + add[k]) >> 8); } if (BPP > 3) rgb[3] = 255; } }
    return;
  }
  // Otherwise the light is worked out row by row for its places, S LEDs apart, in 1/256: `a` and `b` are the rows above and below the LEDs being
  // filled, `line` what lies between them at this row of LEDs. tone: what a brightness of floor and light together becomes, with the haze over it.
  static uint8_t tone[3][512], lift[3][256]; const int cells = places(); int *a = grid, *b = grid + cells, *line = grid + cells * 2;
  for (int k = 0; k < 3; k++) { for (int v = 0; v < 512; v++) tone[k][v] = (uint8_t)(((v > 255 ? 255 : v) * kept + add[k]) >> 8); for (int v = 0; v < 256; v++) lift[k][v] = (uint8_t)clampi(glint[k] * v >> 8, 0, 255); } // lift: what so much light adds
  const auto row = [&](int *o, int r) { const int y = r * S;
    if (!nodes) { int u[2] = {at[0], at[2]}; const int v[2] = {at[1] + y * step[0], at[3] + y * step[1]}; for (int c = 0; c < cells; c++) { int light = 0; for (int l = 0; l < 2; l++) { light += look(l, u[l], v[l]) * share[l]; u[l] += step[l] * S; } o[c] = light; } return; }
    const int *top = nodes + (r / G) * across * 6, *low = top + across * 6, fy = r % G;
    for (int s = 0, c = 0; c < cells; s++) { const int end = c + G < cells ? c + G : cells; int u[2], v[2], gain[2], by[2][3];
      for (int l = 0; l < 2; l++) { const int *t = top + (s * 2 + l) * 3, *w = low + (s * 2 + l) * 3; int here[3], there[3]; for (int k = 0; k < 3; k++) { here[k] = t[k] + (w[k] - t[k]) * fy / G; there[k] = t[6 + k] + (w[6 + k] - t[6 + k]) * fy / G; by[l][k] = (there[k] - here[k]) / G; }
        u[l] = at[l * 2] + c * S * step[l] + here[0]; v[l] = at[l * 2 + 1] + y * step[l] + here[1]; gain[l] = here[2]; }
      for (; c < end; c++) { int light = 0; for (int l = 0; l < 2; l++) { light += look(l, u[l], v[l]) * (gain[l] >> 8); u[l] += step[l] * S + by[l][0]; v[l] += by[l][1]; gain[l] += by[l][2]; } o[c] = light; }
    }
  };
  if (S > 1) row(b, 0);
  for (int y = 0; y < R; y++) { const int fy = y % S; if (S == 1) row(a, y); else if (!fy) { int *t = a; a = b; b = t; row(b, y / S + 1); } if (S > 1) for (int c = 0; c < cells; c++) line[c] = a[c] + (b[c] - a[c]) * fy / S; else line = a;
    for (int c = 0, x = 0; x < C; c++) { const int end = x + S < C ? x + S : C; int v = line[c]; const int d = S > 1 ? (line[c + 1] - v) / S : 0;
      for (; x < end; x++, v += d, g += BPP, rgb += BPP) { const int light = v >> 8; rgb[0] = tone[0][g[0] + lift[0][light]]; rgb[1] = tone[1][g[1] + lift[1][light]]; rgb[2] = tone[2][g[2] + lift[2][light]]; if (BPP > 3) rgb[3] = 255; } }
  }
}
}
#undef PORTED
void drawFloor(const float *floor, float time, uint8_t *rgb, int keep, const int *add) {
  using namespace floors; if (floor != made || floorStale) { floorStale = false; make(floor, rgb); }
  int at[4], step[2]; for (int l = 0; l < 2; l++) { const int level = levelOf(UNIT * cell(), WIDTH[l]); const float dot = WIDTH[l] * (1 << level), whole = dot * (FINEST >> level); step[l] = (int)(UNIT / dot * 256); for (int k = 0; k < 2; k++) { float p = UNIT / 2 - fmodf(time * MOVE[l][k], whole); if (p < 0) p += whole; at[l * 2 + k] = (int)(p / dot * 256) - 128; } }
  draw(rgb, at, step, keep, add);
}
}
