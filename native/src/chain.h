// Bodies on a spine, simulated joint by joint; and the colors of every animal. parts.cpp decides what is drawn around the spine.
#pragma once
#include <cstdint>
#include "types.h"
struct Creature; struct Design;
constexpr int MAX_JOINTS = 16;
/** A spine in whole numbers: places in 1/4096 unit, angles in 1/65536 turn. */
struct Spine { int32_t p[MAX_JOINTS][2], q[MAX_JOINTS][2]; int16_t a[MAX_JOINTS]; int32_t amp, yaw, flex, bank; };
/** This animal's own colors, after the rules of the area's look. */
struct Skin { uint8_t base[3], light[3], fin[3], limb[3], accent[3], ridge[3], shade[3]; bool marked; };
void makeSkin(Creature &c, int look);
/** Calls fn for every mark of this animal. Rolled ones come from its inherited number instead of memory. */
template <class F> void eachMark(const Pattern &p, uint16_t seed, F fn) {
  for (int i = 0; i < p.fixedN; i++) fn(p.fixed[i]);
  if (!p.most) return; uint32_t s = seed * 2654435761u + 1;
  const auto roll = [&](const int16_t *r) { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (int16_t)(r[0] + ((r[1] - r[0]) * (int)(s >> 20) >> 12)); };
  const int16_t amount[2] = {p.least, (int16_t)(p.most + 1)}; for (int n = roll(amount); n > 0; n--) { Mark m{}; m.t = roll(p.t); m.s = roll(p.s); m.r = roll(p.r); m.e = roll(p.e); fn(m); }
}
void chainCreate(Creature &c);
/** Call after the head has moved. fx, fy: the current in units per second. */
void chainStep(Creature &c, float fx, float fy, float dt);
/* ---- for bodies made of parts (parts.cpp) ---- */
/** A spine in LEDs, smoothed: j are its joints with half the body's width there, w the full width. */
struct SpineFigure {
  struct At { int x, y, a, w; };
  const Chain &k; const Creature &c; At j[MAX_JOINTS]; int len, w;
  SpineFigure(const Chain &k, const Creature &c, float dx, float dy);
  At at(int t) const; // 0 head .. 4096 tail
};
/** Into `outline`. more: wider by this much all round. fine: an extra point in every curve. */
void spineOutline(const SpineFigure &f, int more, bool fine);
void spineContour(const SpineFigure &f, int half, bool fine);
/** These go into `part`, as lines if `line` is their thickness. Lengths in body lengths, t and shares in 1/4096, angles in radians unless whole. */
void spineTail(const SpineFigure &f, float length, int spread, int notch, int line);
void spineFins(const SpineFigure &f, int t, float size, float wide, float spread, int line);
void spineBlades(const SpineFigure &f, int t, float size, float wide, float sweep, int line);
void spineRidge(const SpineFigure &f, int from, int to, int wide, int line);
void spineMark(const SpineFigure &f, const Mark &m);
