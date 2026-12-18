// The shape of the generated tables in gen/data.h. Field order matters: scripts/native/export.mjs fills them by position.
#pragma once
#include <cstdint>
#ifdef LIVE // the browser: species, sizes and rules arrive while it runs (web.cpp)
constexpr int MOST_KINDS = 64;
#else
constexpr int MOST_KINDS = 64;
#endif
struct Range { float lo, hi; };
struct Tone { float h, s, l; };
struct Food { Range radius, life; float value, drift, wobble, alpha; bool round; };
struct Move { Range speed, burst, accel, turnMax, turnGain, nerves; };
struct Life { Range span, drain, clutch, cooldown, hatch, cap, floor, group; };
enum Paint : uint8_t { PAINT_natural, PAINT_neon, PAINT_ink, PAINT_deep };
/** Colors in hue, saturation, lightness. upto: which inherited 0..1 gets this one. */
struct Palette { float upto; int16_t base[3], accent[3], fin[3], glow[3]; bool marked; };
struct Mark { int16_t t, s, r, e; bool band; };
/** Marks at given places, then least..most rolled ones within ranges. All in 1/4096. */
struct Pattern { const Mark *fixed; uint8_t fixedN; int16_t least, most, t[2], s[2], r[2], e[2]; };
/** A body along a spine, as swum by chain.cpp; made from a design by parts.cpp. Angles in 1/65536 turn, other whole numbers in 1/4096. half, nose, head: in `broad`. */
struct Chain {
  uint8_t n; float maxBeat; int32_t amp, wave, bend, stiff, yaw, flex; const int16_t *reach, *half; int32_t nose; uint8_t heads; int16_t head[3][2];
  float broad; // what widths are measured in, for a width gene of 1, in lengths: half of the widest place
};
/** How an animal is drawn: its colors and marks, and its body (struct Design in parts.h). */
struct Build { float hueDrift; Pattern pattern; const Palette *palettes[12]; const uint8_t *design;
  int16_t eye[3]; // ahead, out to the side and radius, in lengths. Whether they show: eyes() in kit.cpp
};
/** One habit (src/engine/habits.js, whose lists these follow). who: a bit for each kind of animal, food or plant it is about. */
enum See : uint8_t { SEE_nothing, SEE_kin, SEE_animal, SEE_hunter, SEE_prey, SEE_food, SEE_plant, SEE_middle, SEE_side, SEE_current };
enum Deed : uint8_t { ACT_toward, ACT_away, ACT_circle, ACT_along, ACT_still };
struct Habit { uint8_t see, act; int8_t time; /* 1 by day, -1 at night, 0 always */ bool calm; float within, least, keep, strength, speed, from, to, every, lasts, fright; uint64_t who; };
struct Species {
  const char *id, *name; /* in the letters of FONT */ uint8_t layer, body; /* which of src/content/bodies it is */ int8_t awake; /* 1 by day, -1 at night, 0 always */ bool glows; float depth, preySize; Range len; float width; Move move; Life life;
  float likes[8], eats[MOST_KINDS]; const uint8_t *plan; const Range *params; int paramCount; const Build *build; const Habit *habits; int habitN;
};
/** A letter of src/native/font.js: five rows, the left dot highest. */
struct Glyph { uint8_t w, row[5]; };
struct Look { uint8_t foods[8][3]; uint8_t egg[3]; float eggAlpha; Paint paint; float fins; };
/** need: the growth below which it withers away; negative for most. */
struct Plant { uint8_t kind; float x, y, tipX, tipY; bool surface; float need; };
/** Between which kinds of animals, or of animals and plants, something goes on (relations.cpp), and how many seconds apart. A bit for each kind. */
struct Relation { uint64_t from, to, plants; float every; };
struct Count { int8_t species; float n; };
struct Area { const char *id; uint8_t look; float current, stream, shadow; uint8_t ripple[3]; const Count *fauna, *eggs, *rare; /* who comes by once in a while, and how likely it is that one (guests.js) */ const Plant *plants; int plantCount; const float *paint; /* its floor, in numbers (floors.h) */ };
