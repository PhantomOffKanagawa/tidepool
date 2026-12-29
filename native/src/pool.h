// The pool on the device: a small version of src/engine. Nothing here knows about the hardware, so it also runs on a PC (host.cpp).
#pragma once
#include <cmath>
#include "canvas.h"
#include "tables.h"
#include "chain.h"
#include "parts.h"
#include "plants.h"

constexpr float PI_F = 3.14159265f, TAU_F = 6.2831853f;
/** The shorter side of the pool in units, and its area as a share of a pool of 1400 x 800. Set with the size (canvas.h). */
extern float SIDE, SCALE;
/** How far past the edge animals may swim, in pool units. */
extern float ROAM;
// Fractional drawing time never advances the simulation.
extern float AHEAD;
extern bool EXACT;
#ifdef LIVE
/** The page has room for the largest pool from the start, because its pool changes size while it lives. */
constexpr int MOST_PLANTS = 2000;
#endif
constexpr int MAX_RIPPLES = 8;
/** As many of something as the pool has room for: the room is taken when the pool starts (World::room) and stays as it is. */
template <class T> struct Many {
  T *first = nullptr; int n = 0;
  T *begin() { return first; } T *end() { return first + n; } const T *begin() const { return first; } const T *end() const { return first + n; }
  operator T *() { return first; } operator const T *() const { return first; }
};

/** What the air does to the pool: GROWTH is how tall plants get, AIRQ 0 fresh .. 1 stale, WARMTH -1 cold .. 0 (COMFORT) .. 1 hot. */
extern float AIRQ, WARMTH;
/** Fine dust, 0..1. NIGHT: 0 by day .. 1 at night, -1 when there is no day and night. */
extern float DUST, NIGHT;
/** Slow life. YEAR: 0 midwinter, .25 spring, .5 midsummer, .75 autumn, -1 without seasons. AGE: how far the pool has grown in since it was started, 0..1. GUESTS: about how many minutes until the next rare guest, 0 never, below 0 as the rule says. */
extern float YEAR, AGE, GUESTS;
/** Every how many seconds an animal is named, 0 never, below 0 as the rule says. */
extern float NAMES;
/** For how many seconds a name shows, 0 as the rule says. */
extern float NAME_FOR;
/** Pool seconds in a real one: how long a name stays goes by the clock. */
extern float PACE;
/** How many times longer than ten minutes a life takes. Growing up, breeding and eggs go that much slower; swimming and eating don't. Can change at any time. */
extern float LIFE_SCALE;
/** Chosen on the panel, 1 = as designed: how much plankton and algae there is, and how often eggs are laid. FLOOR_LIGHT: brightness of the floor, 0..1, below 0 as it was built. */
extern float FOOD, BREED, FLOOR_LIGHT;
/** -1 midwinter .. 1 midsummer, and -1 autumn .. 1 spring; 0 without seasons. The page has the same in src/native/pool.js. */
inline float summer() { return YEAR < 0 ? 0 : -cosf(YEAR * 6.2831853f); }
inline float spring() { return YEAR < 0 ? 0 : sinf(YEAR * 6.2831853f); }
/** How full the pool is, 1 = as designed. */
extern float CROWD;
/** What plants made of heat feel: the readings now. */
extern struct Air { float temp, hum, co2, pm; } airNow;
extern float GROWTH;
/** Readings in °C, % and ppm; the pool eases toward them. NAN: not known, as if the air were good. */
void setAir(float temp, float hum, float co2, float pm);
void airStep(float dt);
#ifdef LIVE
/** The page says at which temperature nothing changes (`comfort` in native/pool.config.mjs), and from how many ppm of CO2 the air is no longer fresh and is stale (the rule "air"). A panel has them built in. */
extern float COMFORT, AIR_GOOD, AIR_BAD;
/** The readings as they are, without easing toward them. */
void airSettle();
#endif

// core/math.js
float rnd();
void seedRandom(uint32_t s);
/** How much of its full length an animal has at this share of its life. */
float sizeAt(float f);
inline float rnd(float a, float b) { return a + rnd() * (b - a); }
inline float one(Range r) { return r.lo == r.hi ? r.lo : rnd(r.lo, r.hi); }
inline float gauss() { return (rnd() + rnd() + rnd() - 1.5f) * 2.f; }
inline float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
inline float len2(float x, float y) { return sqrtf(x * x + y * y); }
inline float angDiff(float a, float b) { float d = b - a; while (d > PI_F) d -= TAU_F; while (d < -PI_F) d += TAU_F; return d; }
float noise1(float x);

/** The pool as a loop (WRAP): what swims out past ROAM on one side comes in on the other. `wide` and `high` are once around, x and y the same in whole numbers; x is 0 when it is no loop.
 * Every distance between two things goes through wayX and wayY, which give the shorter way round. Only this engine knows it, src/engine does not. */
extern bool WRAP; extern struct Loop { int x, y, halfX, halfY; float wide, high; } LOOP;
/** Call after WRAP, ROAM or the size of the pool has changed. */
void loopNow();
inline float wayX(float d) { if (LOOP.x) { if (d > LOOP.wide * .5f) d -= LOOP.wide; else if (d < LOOP.wide * -.5f) d += LOOP.wide; } return d; }
inline float wayY(float d) { if (LOOP.x) { if (d > LOOP.high * .5f) d -= LOOP.high; else if (d < LOOP.high * -.5f) d += LOOP.high; } return d; }
inline int wayX(int d) { return !LOOP.x ? d : d > LOOP.halfX ? d - LOOP.x : d < -LOOP.halfX ? d + LOOP.x : d; }
inline int wayY(int d) { return !LOOP.x ? d : d > LOOP.halfY ? d - LOOP.y : d < -LOOP.halfY ? d + LOOP.y : d; }

enum Mode : uint8_t { CRUISE, FEED, HUNT, AMBUSH, REST };
enum Layer : uint8_t { FLOOR, WATER, SURFACE };
/** What a child inherits. */
struct Genome { uint8_t species; float len, speed, pal, wid, tail, pect, hue; uint16_t marks; };

struct Creature {
  bool used, alive, leaving; /* its turn is over (turns.js) */ bool guest; /* a rare one (guests.js) */ bool loose; /* not in the loop (WRAP): still on its way in, or on its way out for good */ uint16_t id; uint8_t species; Genome g; Mode mode;
  float x, y, vx, vy, h, ch, sh; // ch, sh: cos and sin of the heading
  float omega, turn, desired, targetSpeed, speed, thrust, effort, phase;
  float burst, accel, turnMax, turnGain, nerves;
  float life, age, size, energy, cool, deadT, fear, stamina, seed, len;
  int16_t qx, qy, ql; // place and length in whole units, to skip far neighbors quickly
  int prey; uint16_t preyId;
  struct { float course, ambush, restUntil, moveOn; /* until when it stays in view or, with travel, out of it (banks.js) */ bool travel; int home, graze; uint16_t food; /* the food bit it is on its way to, counted from 1; 0: none (forage.js) */ bool resting, grazing, strike; } mem;
  float here; // seconds it has been visiting
  float safe, sick, immune; // until when no hunter can catch it; seconds of illness left; until when it cannot fall ill again
  float pale, skinPale; // 0..1 from stale air and age, and what its colors were mixed for
  float params[MAX_PARAMS]; Skin skin; Pose pose;
  const Species &sp() const { return SPECIES[species]; }
  float width() const { return len * sp().width; }
  float stage() const { return age / life; } // < .12 baby, < .3 young, < .8 adult, then elder
  void eat(float v) { energy = fminf(1.1f, energy + v); }
};
struct FoodBit { bool used; uint8_t type; float x, y, vx, vy, age, life, r; };
struct Egg { bool used; Genome g; float x, y, t, hatch, seed; };
struct Ripple { float x, y, r, a; };
/** Where a creature wants to go; behaviors add to it. Same names as in the .js files. */
struct Steer {
  Creature &c; float x = 0, y = 0, urge = 1, hold = 1;
  void push(float px, float py) { x += px; y += py; }
  float toward(float tx, float ty, float k) { float dx = wayX(tx - c.x), dy = wayY(ty - c.y), d = len2(dx, dy) + .01f; x += dx / d * k; y += dy / d * k; return d; }
};

/** How much this kind wants to rest at this time of day, 0..1. */
inline float drowsy(const Species &s) { return NIGHT < 0 || !s.awake ? 0 : s.awake > 0 ? NIGHT : 1 - NIGHT; }
/** Everything a pool has many of. A larger pool has room for more: 48 animals, 72 bits of food, 24 eggs and 48 plants in one as large as a
 *  32x32 panel shows at its usual view, up to eight times that (plants: four times) from about four times its sides. */
struct Lists { Many<Creature> creatures; Many<FoodBit> foods; Many<Egg> eggs; Many<Sprig> sprigs, previous; Many<uint32_t> plant_tick;
#ifndef LIVE
  /** For a pool of another size than the tables were made for: the area with its plants put where they stand in this one (World::open). */
  Many<Plant> moved; Area own;
#endif
};
struct World : Lists {
  Ripple ripples[MAX_RIPPLES];
  const Area *area; float time, feedCall, lived, living; /* how much older everything gets in this step: 0 in most steps when lives are long, as tiny bits would get lost; and what has gathered for the next time */ bool closed; int tick, nextRipple; uint16_t nextId, named; /* which animal is outlined with its name below, 0: none (names.js) */ float namedFor, namesWait; /* real seconds, the second since the last one was named */ uint8_t namedAs; // its species
  struct { float nutrients, light, plankton, algae, newcomers, bloomWait, bloomLeft, bloomX, bloomY, bloomAdd, turns, empty; int last; float sickness, relations[N_RELATIONS]; } sys; // memory of the rules
  struct { int births, deaths, eaten; } stats; int settling; /* 1: getting fuller, -1: emptier (setCrowd) */ uint8_t hatched[8]; // the species of the last births: number n is at n % 8
  /** One has hatched. In lives of six hours and more that is rare enough to show its name. */
  void born(const Creature *c);

  /** Takes the room for a pool of the size that is set (SCALE). The animals that were there are gone. */
  void room(Room &r, bool zoomable = false);
  void rescale(float sx, float sy);
  /** Becomes the same pool as another one of the same size, animal by animal. */
  void like(const World &o);
  /** Makes area i of the tables its own without filling it: for a pool that is read from a note (load). */
  void open(int i);
  /** Area i with a new, full pool. */
  void setArea(int i);
  void start();
  /** Another fullness (CROWD) without starting over: one by one animals swim in or away until it fits; a pool that began with eggs gets eggs. */
  void setCrowd(float k);
  /** How far past the edge they may swim; the number of animals follows. */
  void setRoam(float r);
  /** Whether the pool is a loop. */
  void setWrap(bool on);
  /** Puts it elsewhere as it is, with all its joints. */
  static void shift(Creature &c, float dx, float dy);
  void settle();
  /** Into at most this many bytes; returns how many, 0 when it does not fit. In saves.cpp, as are the next three. */
  int save(uint8_t *to, int room, float scale = 1) const;
  /** Which area a saved pool belongs to, or -1. */
  static int areaOf(const uint8_t *from, int size);
  /** Goes on with a saved pool of this area. False, and nothing changes, when it is not one. */
  bool load(const uint8_t *from, int size, float scale = 1);
  /** This much time went by without us: eggs go on ripening, animals wait. */
  void ripen(float seconds);
  /** Seconds until the next egg hatches, -1: there is none. */
  float nextEgg() const;
  void populate();
  void startFromEggs();
  void step(float dt);
  void feed(float x, float y);
  void flow(float x, float y, float &fx, float &fy) const;

  Creature *add(const Genome &g, float x, float y, float h, float ageFrac);
  Genome makeGenome(int species) const;
  Genome mutate(const Genome &g) const;
  void spawnGroup(int species, int count, bool edge, float age0, float age1);
  void addFood(int type, float x, float y, bool still = false);
  void layEgg(const Genome &g, float x, float y, float hatch = -1);
  void ripple(float x, float y, float r = 2, float a = 1);
  void kill(Creature &c);
  void devour(Creature &hunter, Creature &prey);

  Creature *preyOf(const Creature &c) { if (c.prey < 0) return nullptr; Creature &p = creatures[c.prey]; return p.used && p.alive && p.id == c.preyId ? &p : nullptr; }
  /** A rare one swims in: this species, or with -1 one of the area's. False when there is one already or none to choose from. */
  bool callGuest(int species = -1);
  /** The species of the rare guest that is here, or -1. */
  int guestHere() const { for (const Creature &c : creatures) if (c.used && c.alive && c.guest) return c.species; return -1; }
  /** Outlines an animal that is in view and shows its name; a rare kind as often as a common one. False when there is none. */
  bool nameOne();
  int capOf(const Species &s) const;
  /** How many of a kind belong in a pool of this size; less than one: it takes turns. */
  /** Has swum out of view. */
  static bool gone(const Creature &c) { const float o = c.len; return c.x < -o || c.y < -o || c.x > WIDE + o || c.y > HIGH + o; }
  static float fill() { return fminf(fmaxf(3, CROWD), CROWD * roomy()) * clampf(sqrtf(SCALE), .12f, 2); }
  /** More animals where they can swim out of view, so that about as many are in it. */
  static float roomy() { return 1 + .8f * clampf(ROAM / SIDE - .15f, 0, 1.35f); }
  float expected(int species) const { for (const Count *f = area->fauna; f->species >= 0; f++) if (f->species == species) return f->n * fill(); return 0; }
  struct Visitors { int kinds, slots; float sum; }; Visitors visitors() const;
  void counts(int *out, bool withEggs) const;
  int total() const;
  int foodCount(int type = -1) const;
  /** Plants that need more humid air than there is have withered away until it comes back. */
  bool isUp(int i) const { return i < sprigs.n && sprigs[i].grow >= .05f; }
  const Plant *plant(int i) const { return i >= 0 && i < area->plantCount && isUp(i) ? &area->plants[i] : nullptr; }
  int plantsUp() const { int n = 0; for (int i = 0; i < area->plantCount && i < sprigs.n; i++) n += isUp(i); return n; }
  /** One of those that are up. */
  int anyPlant() const { int k = (int)(rnd() * plantsUp()); for (int i = 0; i < area->plantCount && i < sprigs.n; i++) if (isUp(i) && !k--) return i; return 0; }
  static bool plantIs(const Plant &p, float mask) { return PLANT_MASKS[(int)mask] >> p.kind & 1; }
};
inline float insideX() { return rnd(WIDE * .15f, WIDE * .85f); }
inline float insideY() { return rnd(HIGH * .15f, HIGH * .85f); }
void runBehavior(int id, Creature &c, Steer &s, const float *params, World &w, float dt);
void runHabit(const Habit &h, Creature &c, Steer &s, World &w);
void runSystems(World &w, float dt);
void runRelations(World &w, float dt);
void onDeath(World &w, Creature &c);
void onEaten(World &w, Creature &c);

/** Only the animals of one layer, or with dark: the shadows of all that cast one. */
void animals(const World &w, uint8_t *rgb, int layer, bool dark, bool glowing = false);
/** Takes what the floor, its light and the plants need for a picture of COLS x ROWS LEDs (render.cpp, plants.cpp). After sized(). */
void floorSized(Room &r);
void plantsSized(Room &r);
/** Draws the pool into COLS*ROWS*BPP bytes (canvas.h): red, green and blue for each LED. */
void render(const World &w, uint8_t *rgb);
/** Set this when an area got another floor at the same place in memory: it is painted again. */
extern bool floorStale;
