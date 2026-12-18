// For parts.cpp: loose chains, and the shapes that bodies are made from. Angles are in 1/65536 turn unless they are floats (radians).
#pragma once
#include "canvas.h"
#include "pool.h"
int brads(float rad);
/** The same for an angle that keeps growing. */
int turns(float rad);
float sn(int a);
float cs(int a);
float ease(float dt, float soft);
int q6(float v);
/** The browser steps twice as often. */
int held(float hold);
float pulse(float u, float quick);

/** One loose chain. damp, hold and loose in 1/256, 1/4096 and 1/4096; angles per joint. */
struct Rope { int damp, hold, loose, bend, wave, fx, fy; };
void rope(Pose &o, int from, int n, int x, int y, int a, int seg, const Rope &r, int curl, int amp, int phase, int dx, int dy);

/* ---- drawing, in 1/256 LED; everything goes into `part` ---- */
constexpr int THIN = LED * 3 / 10; // half of the thinnest line a look draws
inline int more(int a, int b) { return a > b ? a : b; }
Pt go(Pt p, int a, int r);
/** Joint i of an animal that is at `at`. */
inline Pt jointAt(const Pose &o, Pt at, int i) { const int per = PER_JOINT; return {at.x + (int)((Wide)o.p[i][0] * per >> 16), at.y + (int)((Wide)o.p[i][1] * per >> 16)}; }
void line(Pt a, Pt b, int half);

/** A chain as a shape that narrows from w0 to w1, half-widths. */
void ribbon(const Pose &o, Pt at, int from, int n, int w0, int w1);
void flipper(Pt o, int a, int bend, int len, int wide, int k);
void pincer(Pt o, int a, int len, float wide, float open, int k);
/** Paints what `part` holds and empties it; a shadow keeps everything together. */
struct Brush { uint8_t *rgb; const Skin &s; bool neon, dark; int opacity; void operator()(const uint8_t *color, int alpha, const Mask *in = nullptr) const { if (dark) return; paint(rgb, part, color, alpha * opacity >> 8, in); part.clear(); } };
/** The body itself with its colors and marks; `body` holds its shape. w: the size marks are made from. at(t): the place at t (0 front .. 4096 rear) and half the width there. */
struct Place { int x, y, w; };
template <class F> void coat(const Brush &put, const Creature &c, int w, int a, bool tiny, bool glows, F at) {
  const Place h = at(0), t = at(4096); const Skin &s = c.skin; const Gradient g{{h.x, h.y}, {t.x, t.y}, s.light, s.base, s.fin}; const int si = isin(a), co = icos(a); paint(put.rgb, body, glows && tiny ? s.light : s.base, put.opacity, nullptr, put.neon ? &g : nullptr);
  if (!s.marked || ((put.neon || glows) && tiny)) return;
  eachMark(c.sp().build->pattern, c.g.marks, [&](const Mark &m) {
    const Place q = at(m.t); const int R = w * m.r >> 12, l = more(q.w, R) * 6 / 5, o = q.w * m.s >> 12;
    if (m.band) { const int x = si * l >> 14, y = co * l >> 14; const Pt p[2] = {{q.x - x, q.y + y}, {q.x + x, q.y - y}}; part.stroke(p, 2, R / 2, false); } else part.ellipse(q.x - (si * o >> 14), q.y + (co * o >> 14), R * m.e >> 12, R, a);
  });
  put(s.accent, put.neon ? 192 : glows ? 115 : 256, &body);
}
