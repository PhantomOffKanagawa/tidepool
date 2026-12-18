// Animals whose body is data: a list of parts and the drivers that move them, made by src/native/parts.js from src/content/species/*.body.json.
// Nothing here knows a particular animal. The order of the fields is the order of the bytes.
#pragma once
#include <cstdint>
#include "chain.h"
struct Creature;
constexpr int LOOSE_JOINTS = 32;
/** Places in 1/64 unit from the animal's own place, which is at x, y.  */
struct Pose { union { struct { int16_t p[LOOSE_JOINTS][2], v[LOOSE_JOINTS][2], s[24]; }; Spine sk; }; int32_t x, y; float f[16]; }; // sk: bodies on a spine have no loose joints
/** How the water treats a body: drag along and across it per second, and how much the current carries it. */
struct Glide { float along, side, carry; };

constexpr int MAX_DRIVERS = 7;
/** Lengths in 1/4096 body length, angles in 1/65536 turn, beats in 1/4096 per second; drags, push and spin in 1/256. */
struct Design {
  uint8_t magic, version, driverN, partN, main, pushBy, spare, flags; // flags 1: walks, with a body that turns by itself; 2: darts off backwards when scared
  int16_t beat, beatSpeed, beatEffort, along, side, carry, sideways, spin, pushBase, pushGain, varyWide, varyLong, varyLimbs, front, rear, width, half[11];
};
/** v: the settings of its kind, struct W_... in gen/data.h. */
struct Driver { uint8_t kind, spare; int16_t v[MAX_DRIVERS]; };
/** v: struct V_... flags 1: on both sides; 2: left out when the animal is small. joint, step: the first ones it uses in Pose. drive: 255 is none. */
struct Part { uint8_t kind, role, flags, count, joints, joint, step, end, drive[3], open; int16_t v[26]; };
static_assert(sizeof(Design) == 62 && sizeof(Driver) == 16 && sizeof(Part) == 64, "as written by src/native/parts.js");

const Design *design(int species);

/** The same list as struct Chain, for a design whose main part is a spine; null for others. */
const Chain *designSpine(const Design &d, int species);
/** Call when the bytes of a design may have changed. */
void forgetDesigns();

/** Are the joints and drivers of two designs in the same places, so that a pose of one fits the other? */
bool partsSame(const Design &a, const Design &b);
/** Calls fn(points, how many) for every line of joints: the spine, each chain, each leg. */
void partsBonesOf(const Creature &c, void (*fn)(void *, const float (*)[2], int), void *to);
template <class F> void partsBones(const Creature &c, F fn) { partsBonesOf(c, [](void *f, const float (*p)[2], int n) { (*(F *)f)(p, n); }, &fn); }

void partsCreate(Creature &c, const Design &d);
float partsBeat(Creature &c, const Design &d, float time, float dt);
Glide partsGlide(const Design &d);
void partsFollow(Creature &c, const Design &d, float time, float fx, float fy, float dt);
void partsDraw(uint8_t *rgb, const Creature &c, int look, float time, float dx, float dy, int opacity, bool dark, bool ring = false); // dark: its shadow; ring as well: a white line around it
