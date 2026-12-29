// The pool as others use it: a board with LEDs, the page (web.cpp), the program for checks (host.cpp). It includes nothing of the engine
// itself, and a board needs no other header of it but the lists of choices.h and the letters of types.h. Everything goes through one Pool:
//
//   start       needs(), begin(), why()
//   settings    area(), set(): how full, speed, how long a life takes, how far past the edge, the loop, food, breeding, floor, guests, names
//   readings    sense(): temperature, humidity, CO2 and fine dust of the room, night, time of year, how far it has grown in
//   actions     feed(), scare(), next(), guest(), visit(), name(), eggs(), fill()
//   time        step()
//   state       picture(), cols(), rows(), animals(), animal(), nextEgg(), guestNow(), hatched(), save(), load(), ripen()
//
// The engine keeps its settings in variables of its own (NIGHT, ROAM, LIFE_SCALE and the like in pool.h). Nothing outside native/src reads or
// writes them: test/boards.test.mjs looks. A program has one size and one set of memory for drawing, so it has one Pool; the checks make a
// second one beside() it to compare two sets of animals. world() hands out the pool itself, for the two that look inside it: the checks of
// host.cpp, and the page, which lists every animal and plant and holds the tables that the engine reads there.
#pragma once
#include <cmath>
#include <cstddef>
#include <cstdint>
// One clock for the panel and WebAssembly. Accumulate fractions of a tick
// rather than passing variable frame times into movement and animal behavior.
// Keep sub-tick time for interpolation. Drop excess whole ticks on stalls so
// one expensive picture cannot cause an unbounded catch-up loop.
struct PoolClock {
  static constexpr float STEP = 1.f / 30;
  float fraction = 0;
  int advance(float elapsed, float pace) {
    if (!(elapsed > 0 && pace > 0)) return 0;
    fraction += fminf(elapsed, .1f) * (30 * pace);
    const int ticks = (int)fraction;
    fraction -= ticks;
    const int budget = (int)ceilf(pace);
    return ticks < budget ? ticks : budget;
  }
  float ahead() const { return fraction * STEP; }
};

struct World;
struct Glyph;

/** How large the picture is and how much of the pool an LED shows. cols, rows: LEDs across and down, 8 to most(). unit: pool units for one
 *  LED; a koi is about 60 units long, and a 32x32 panel at its usual view has LEDs of 5.6 units. The pool is then unit * cols wide and
 *  unit * rows high, unless wide and high say otherwise (the page, where the last LED of a row may be cut). */
struct PoolSize { int cols, rows; float unit; float wide = 0, high = 0; bool zoomable = false; };

/** What can be chosen. All of it may change at any time: set() takes it over, and the pool follows without starting again. */
struct PoolSettings {
  float crowd = 1;     // how full, 1: as the area is designed
  float pace = 1;      // pool seconds in a real one. The caller decides how often step() is called; this only tells a name how long to stay
  float life = 1;      // how many times longer than ten minutes a life takes
  float roam = 0;      // how far past the edge animals swim, in pool units (side() is the shorter side)
  bool wrap = false;   // the pool is a loop: out on one side, in on the other
  float food = 1;      // how much plankton and algae there is, 1: as designed
  float breeding = 1;  // how often eggs are laid, 1: as designed
  float floor = -1;    // brightness of the floor and its light, 0..1; below 0: as the area is made
  float guests = -1;   // about every how many minutes a rare guest comes; 0 never, below 0 as the rule says
  float names = -1;    // every how many seconds an animal is named; 0 never, below 0 as the rule says
  float nameFor = 0;   // for how many seconds a name shows; 0 as the rule says
};

/** What is known about the room and the sky. The pool eases toward the air by itself. */
struct PoolReadings {
  float temp = NAN, hum = NAN, co2 = NAN, dust = NAN; // °C, %, ppm, µg/m³ of fine dust; NAN: not known, as if the air were good
  float night = -1;  // 0 by day .. 1 at night; below 0: there is no day and night
  float year = -1;   // 0 midwinter, .25 spring, .5 midsummer, .75 autumn; below 0: no seasons
  float grown = 1;   // how far the pool has grown in since it was started, 0..1; a young pool has a quarter of its plants
};

/** The air as the pool has it now, eased toward the readings, and what it does: stale 0 fresh .. 1, warmth -1 cold .. 1 hot, growth: how tall
 *  plants get, haze 0..1 from fine dust. */
struct PoolAir { float temp, hum, co2, dust, stale, warmth, growth, haze; };
/** One animal, for whoever wants to know where they are. */
struct PoolAnimal { int id, kind; float x, y, heading, length; bool alive; };

#ifndef LIVE
/** What native/pool.config.mjs says: the size the tables were made for, and what the settings are until somebody chooses.
 *  margin: how far animals swim past the edge, as a share of the shorter side. */
struct PoolUsual { PoolSize size; float crowd, life, margin, floor; };
#endif

class Pool {
 public:
  /* ---- start ---- */
  /** How many bytes a pool of this size takes, all in all. */
  static size_t needs(const PoolSize &size);
  /** Takes the memory, once, and sets the size. block: memory of the caller's with `bytes` in it, which the pool then lives in; without one
   *  it asks the system, for at most `bytes` if that is not 0. False when the size is not one this build draws, or the memory is not enough;
   *  why() then says so in a sentence, and nothing was taken. A device begins once. In the page the size changes while it runs: there
   *  begin() may be called again, and the animals stay. */
  bool begin(const PoolSize &size, void *block = nullptr, size_t bytes = 0);
  /** A second pool in the same water, for checks: its own animals, the size and the picture of `first`. */
  bool beside(const Pool &first);
  const char *why() const { return why_; }
  /** Other dice from here on: the same number gives the same pool again. A board gives a number that differs at every start. */
  static void seed(uint32_t number);
  /** The bytes that begin() took. */
  size_t holds() const { return held_; }
  /** The largest side in LEDs that this build draws. */
  static int most();
  int cols() const; int rows() const;
  /** The pool in units: its sides, and the shorter one. */
  float wide() const; float high() const; float side() const;

  /* ---- settings and readings in ---- */
  void set(const PoolSettings &s);
  const PoolSettings &settings() const { return set_; }
  void sense(const PoolReadings &r);
#ifndef LIVE
  static PoolUsual usual();
  /** The size for a panel of these LEDs that shows as much of the pool across its shorter side as the tables were made for. */
  static PoolSize fit(int cols, int rows);
  // Zoom changes the water in view, never the number of LEDs or animal slots.
  bool zoom(int percent);
  static int areas(); static const char *areaId(int i);
  /** Which area that is, or -1. */
  static int areaOf(const char *id);
  /** Opens area i with a new, full pool. */
  void area(int i);
  int area() const { return area_; }
  /** The next area of the list, with a new pool. Returns which. */
  int next();
  /** Which area a saved pool belongs to, or -1. */
  static int savedArea(const uint8_t *from, int size);
  /** Opens area i and goes on with a pool that save() wrote. False, and nothing changes, when the bytes are not a pool of that area. */
  bool load(int area, const uint8_t *from, int size);
#endif
  static int kinds(); static const char *kind(int i);
  /** The letters that names are written in: from the space to Z (types.h). */
  static const Glyph *font();

  /* ---- actions ---- */
  /** Food at a place in units, or somewhere in view. */
  void feed(float x, float y); void feed();
  /** A fright from the middle: everybody flees outwards. */
  void scare();
  /** A fright at one place, in pool units: only the animals within reach of it flee, away from it. */
  void scare(float x, float y, float reach);
  /** A rare guest swims in: this kind, or with -1 one of the area's. False when one is here already or none can come. */
  bool guest(int kind = -1);
  /** A group of this kind swims in from the edge. */
  void visit(int kind);
  /** Outlines an animal that is in view and shows its name. False when none is. */
  bool name();
  /** The area again from eggs, or filled anew. */
  void eggs(); void fill();

  /* ---- time ---- */
  /** dt seconds of the pool's time. A thirtieth of a second is what everything is tuned for; a caller that falls behind does at most two
   *  steps for one picture and drops the rest. */
  void step(float dt);

  /* ---- state out ---- */
  /** How many bytes picture() gives for one LED: red, green and blue, and in the page a fourth that is always 255. */
  static int channels();
  /** The pool as it is now, row by row from the top left: cols() * rows() * channels() bytes. They are the caller's to write over, as a board
   *  does that lays words on the picture; the next call draws them anew. ahead: seconds since the last step, to draw
   *  between two steps; below 0 exactly the last step. */
  uint8_t *picture(float ahead = -1);
  /** How many animals there are; and animal number i of them, false when there are fewer. */
  // One pass over the same animals as animals(), in kind() order.
  void census(uint16_t *counts, int capacity) const;
  int animals() const; bool animal(int i, PoolAnimal &to) const;
  PoolAir air() const;
  /** Seconds until the next egg hatches, -1: there is none. */
  float nextEgg() const;
  /** The kind of the rare guest that is here, or -1. */
  int guestNow() const;
  /** The kind of an animal that has hatched since this was last asked, one for each call, or -1. */
  int hatched();
  /** The pool in at most `room` bytes, to go on with later; returns how many, 0 when it does not fit. saveRoom() is always enough. */
  int saveRoom() const;
  int save(uint8_t *to, int room) const;
  /** Goes on with a saved pool of the area that is open. False, and nothing changes, when it is not one. */
  bool load(const uint8_t *from, int size);
  /** This much time went by without the pool: eggs go on ripening, animals wait. */
  void ripen(float seconds);

  /** The inside, for the engine's own checks (host.cpp) and the lists the page shows (web.cpp). A board has no use for it. */
  World &world() { return *w_; } const World &world() const { return *w_; }
#ifdef LIVE
  /** Only the page: stronger colors, as a panel's tables have them built in; from how many ppm of CO2 the air is no longer fresh and is
   *  stale, and the temperature at which nothing changes; and the air as the readings say, without easing toward them. */
  void vivid(bool on); void airRule(float good, float bad, float comfort); void airSettle();
  /** The numbers of the area's floor are other ones at the same place in memory: it is painted again. */
  void floorChanged();
#endif
 private:
  void refit();
#ifndef LIVE
  uint8_t *drawing_ = nullptr;
  float baseUnit_ = 0;
#endif
  int zoom_ = 100;
  World *w_ = nullptr; uint8_t *rgb_ = nullptr; const Pool *first_ = nullptr; size_t held_ = 0; PoolSettings set_; int area_ = -1, told_ = 0; bool fresh_ = false, stale_ = false; char why_[120] = "";
};
