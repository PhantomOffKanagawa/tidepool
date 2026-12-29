// Pool (pool_api.h): the one way into the engine, and the one place that sets its size and takes its memory.
#include "pool_api.h"
#include "canvas.h"
#include "pool.h"
#ifndef LIVE
#include <cstdio>
#endif
#include <cstdlib>
#include <cstring>

float AHEAD; bool EXACT;
#ifdef LIVE
bool VIVID;
#endif
/** Whether some Pool of this program has taken the memory for drawing: there is one set of it. */
static bool begun = false;
static void measure(const PoolSize &s) {
  COLS = s.cols; ROWS = s.rows; UNIT = s.unit; WIDE = s.wide > 0 ? s.wide : s.unit * s.cols; HIGH = s.high > 0 ? s.high : s.unit * s.rows; SIDE = fminf(WIDE, HIGH); SCALE = WIDE * HIGH / 1120000;
}
/** Everything as large as the picture, in the order in which it is laid into the block. */
static void drawing(Room &r, uint8_t *&rgb) { sized(r); floorSized(r); plantsSized(r); r.take(rgb, (size_t)COLS * ROWS * BPP); }
static const char *wrong(const PoolSize &s) {
#ifdef LIVE
  return s.cols > 0 && s.rows > 0 && s.unit > 0 ? nullptr : "a picture has LEDs";
#endif
  if (s.cols < 8 || s.rows < 8) return "a pool needs at least 8 LEDs each way"; if (s.cols > MOST_SIDE || s.rows > MOST_SIDE) return "more LEDs than this build draws";
  if (!(s.unit >= .25f && s.unit <= 100)) return "an LED shows between a quarter of a pool unit and a hundred"; return nullptr;
}
size_t Pool::needs(const PoolSize &size) {
  if (wrong(size)) return 0; const int cols = COLS, rows = ROWS; const float unit = UNIT, wide = WIDE, high = HIGH, side = SIDE, scale = SCALE; // so that asking changes nothing
  measure(size); Room r; World none{}, *w = nullptr; uint8_t *rgb = nullptr; r.take(w, 1); none.room(r, size.zoomable);
#ifndef LIVE
  // The floor grid and outline scratch space change at discrete thresholds.
  // Measure every selectable view rather than assuming the extremes cost most.
  if (size.zoomable) {
    size_t peak = 0;
    for (int percent = 50; percent <= 150; percent += 5) {
      PoolSize view{size.cols, size.rows, size.unit * 100 / percent};
      measure(view);
      Room scratch; drawing(scratch, rgb);
      if (scratch.used > peak) peak = scratch.used;
    }
    r.used += peak;
  } else
#endif
  drawing(r, rgb);
  COLS = cols; ROWS = rows; UNIT = unit; WIDE = wide; HIGH = high; SIDE = side; SCALE = scale; return r.used;
}
bool Pool::begin(const PoolSize &size, void *block, size_t most) {
#ifdef LIVE
  if (const char *no = wrong(size)) { strncpy(why_, no, sizeof why_ - 1); return false; } // without the size: a page has nowhere to print, and printing would bring a file system along
  measure(size); loopNow(); if (!w_) { Room r; r.loose = true; r.take(w_, 1); w_->room(r); held_ = r.used; } begun = true; fresh_ = stale_ = true; return true;
#else
  if (const char *no = wrong(size)) { snprintf(why_, sizeof why_, "%dx%d LEDs of %g units: %s", size.cols, size.rows, (double)size.unit, no); return false; }
  if (begun || w_) { snprintf(why_, sizeof why_, "the pool has begun: a device takes its memory once"); return false; }
  const size_t bytes = needs(size); if ((most || block) && bytes > most) { snprintf(why_, sizeof why_, "%dx%d LEDs of %g units need %u KB, and the pool may take %u KB", size.cols, size.rows, (double)size.unit, (unsigned)((bytes + 1023) / 1024), (unsigned)(most / 1024)); return false; }
  Room r; r.block = block ? (uint8_t *)block : (uint8_t *)malloc(bytes); if (!r.block) { snprintf(why_, sizeof why_, "%dx%d LEDs of %g units need %u KB, and they are not there", size.cols, size.rows, (double)size.unit, (unsigned)((bytes + 1023) / 1024)); return false; }
  measure(size); r.take(w_, 1); w_->room(r, size.zoomable);
  if (size.zoomable) { drawing_ = r.block + r.used; baseUnit_ = size.unit; }
  drawing(r, rgb_); held_ = bytes; begun = true; fresh_ = true;
  set_.crowd = USUAL_CROWD; set_.life = USUAL_LIFE; set_.roam = SIDE * MARGIN; ROAM = set_.roam; loopNow(); return true;
#endif
}
bool Pool::beside(const Pool &first) {
  if (w_ || !first.w_) return false; Room count; World none{}; count.take(w_, 1); none.room(count); w_ = nullptr;
  Room r; r.block = (uint8_t *)malloc(count.used); if (!r.block) return false; r.take(w_, 1); w_->room(r); held_ = r.used; first_ = &first; set_ = first.set_; return true;
}
/** In the page the drawing gets its memory when a picture is first asked for at a size: many pools there are never drawn. */
void Pool::refit() {
#ifdef LIVE
  if (!stale_) return; stale_ = false; Room r; r.loose = true; drawing(r, rgb_);
#endif
}
void Pool::seed(uint32_t number) { seedRandom(number); }
int Pool::most() { return MOST_SIDE; }
int Pool::cols() const { return COLS; } int Pool::rows() const { return ROWS; }
float Pool::wide() const { return WIDE; } float Pool::high() const { return HIGH; } float Pool::side() const { return SIDE; }

/* ---- settings and readings ---- */
void Pool::set(const PoolSettings &s) {
  set_ = s; LIFE_SCALE = s.life; PACE = s.pace; FOOD = s.food; BREED = s.breeding; FLOOR_LIGHT = s.floor; GUESTS = s.guests; NAMES = s.names; NAME_FOR = s.nameFor;
  // Between begin() and the first pool or step the size is only being set up, and how far animals roam is taken as it is; the page says it
  // together with every new size. Later the pool follows it bit by bit: animals swim in or away (setRoam in world.cpp).
  w_->setCrowd(s.crowd); w_->setWrap(s.wrap); if (fresh_) { ROAM = s.roam; loopNow(); } else w_->setRoam(s.roam);
}
void Pool::sense(const PoolReadings &r) { setAir(r.temp, r.hum, r.co2, r.dust); NIGHT = r.night; YEAR = r.year; AGE = r.grown; }
#ifndef LIVE
PoolUsual Pool::usual() { return {{USUAL_COLS, USUAL_ROWS, USUAL_UNIT}, USUAL_CROWD, USUAL_LIFE, MARGIN, USUAL_FLOOR}; }
PoolSize Pool::fit(int cols, int rows) { const int least = cols < rows ? cols : rows, usual = USUAL_COLS < USUAL_ROWS ? USUAL_COLS : USUAL_ROWS; return {cols, rows, least == usual ? USUAL_UNIT : USUAL_UNIT * usual / least}; }
bool Pool::zoom(int percent) {
  if (!drawing_ || percent < 50 || percent > 150 || percent % 5) return false;
  if (percent == zoom_) return true;
  PoolSize view{COLS, ROWS, baseUnit_ * 100 / percent};
  const float ratio = float(zoom_) / percent;
  zoom_ = percent;
  measure(view);
  Room scratch; scratch.block = drawing_;
  drawing(scratch, rgb_);
  if (area_ >= 0) {
    w_->rescale(ratio, ratio);
    w_->open(area_);
    for (int i = 0; i < w_->area->plantCount; ++i) {
      const auto &plant = w_->area->plants[i];
      auto &s = w_->sprigs[i];
      const float dx = plant.x * (1 - 1 / ratio), dy = plant.y * (1 - 1 / ratio);
      s.x += dx; s.y += dy;
      w_->previous[i].x += dx; w_->previous[i].y += dy;
    }
  }
  ROAM = set_.roam *= ratio;
  loopNow();
  return true;
}
int Pool::areas() { return N_AREAS; }
const char *Pool::areaId(int i) { return i >= 0 && i < N_AREAS ? AREAS[i].id : ""; }
int Pool::areaOf(const char *id) { for (int i = 0; i < N_AREAS; i++) if (!strcmp(AREAS[i].id, id)) return i; return -1; }
void Pool::area(int i) { if (i < 0 || i >= N_AREAS) return; fresh_ = false; area_ = i; w_->setArea(i); }
int Pool::next() { area((area_ + 1) % N_AREAS); return area_; }
int Pool::savedArea(const uint8_t *from, int size) { return World::areaOf(from, size); }
bool Pool::load(int area, const uint8_t *from, int size) {
  if (area < 0 || area >= N_AREAS || World::areaOf(from, size) != area) return false; fresh_ = false; const int was = area_; w_->open(area);
  if (w_->load(from, size, zoom_ * .01f)) { area_ = area; return true; } if (was >= 0) w_->open(was); return false;
}
#endif
int Pool::kinds() { return N_SPECIES; }
const char *Pool::kind(int i) { return i >= 0 && i < N_SPECIES ? SPECIES[i].id : ""; }
const Glyph *Pool::font() { return FONT; }

/* ---- actions ---- */
void Pool::feed(float x, float y) { w_->feed(x, y); }
void Pool::feed() { const float x = insideX(); w_->feed(x, insideY()); }
void Pool::scare() {
  World &w = *w_; w.ripple(WIDE / 2, HIGH / 2, 4, .8f); for (Creature &c : w.creatures) if (c.used && c.alive) { c.fear = 1.3f; c.mem.course = c.h = atan2f(c.y - HIGH / 2, c.x - WIDE / 2); }
}
void Pool::scare(float x, float y, float reach) {
  World &w = *w_; w.ripple(x, y, 4, .8f);
  for (Creature &c : w.creatures) if (c.used && c.alive) { const float dx = c.x - x, dy = c.y - y; if (dx * dx + dy * dy > reach * reach) continue; c.fear = 1.3f; c.mem.course = c.h = atan2f(dy, dx); }
}
bool Pool::guest(int kind) { return w_->callGuest(kind); }
void Pool::visit(int kind) { if (kind >= 0 && kind < N_SPECIES) w_->spawnGroup(kind, -1, true, .3f, .55f); }
bool Pool::name() { return w_->nameOne(); }
void Pool::eggs() { fresh_ = false; w_->startFromEggs(); }
void Pool::fill() { fresh_ = false; w_->populate(); }

/* ---- time ---- */
void Pool::step(float dt) { fresh_ = false; w_->step(dt); }

/* ---- state ---- */
int Pool::channels() { return BPP; }
uint8_t *Pool::picture(float ahead) {
  uint8_t *rgb = first_ ? first_->rgb_ : (refit(), rgb_);
  EXACT = ahead < 0; AHEAD = EXACT ? 0 : ahead; render(*w_, rgb); EXACT = false;
  return rgb;
}
void Pool::census(uint16_t *counts, int capacity) const {
  for (int i = 0; i < capacity; ++i) counts[i] = 0;
  for (const Creature &c : w_->creatures) if (c.used && c.species >= 0 && c.species < capacity) ++counts[c.species];
}
int Pool::animals() const { return w_->total(); }
bool Pool::animal(int i, PoolAnimal &to) const {
  for (const Creature &c : w_->creatures) if (c.used && !i--) { to = {c.id, c.species, c.x, c.y, c.h, c.len, c.alive}; return true; } return false;
}
PoolAir Pool::air() const { return {airNow.temp, airNow.hum, airNow.co2, airNow.pm, AIRQ, WARMTH, GROWTH, DUST}; }
float Pool::nextEgg() const { return w_->nextEgg(); }
int Pool::guestNow() const { return w_->guestHere(); }
int Pool::hatched() {
  const int born = w_->stats.births; if (told_ > born) told_ = 0; /* the pool began again */ if (told_ == born) return -1; if (born - told_ > 8) told_ = born - 8; return w_->hatched[told_++ & 7];
}
int Pool::saveRoom() const { const auto most = [](int n) { return n < 255 ? n : 255; }; return 11 + most(w_->creatures.n) * 36 + most(w_->eggs.n) * 28 + most(w_->sprigs.n); } // as save() in saves.cpp writes it
int Pool::save(uint8_t *to, int room) const { return w_->save(to, room, zoom_ * .01f); }
bool Pool::load(const uint8_t *from, int size) { return w_->area && w_->load(from, size, zoom_ * .01f); }
void Pool::ripen(float seconds) { w_->ripen(seconds); }
#ifdef LIVE
void Pool::vivid(bool on) { if (VIVID == on) return; VIVID = on; floorStale = true; for (Creature &c : w_->creatures) if (c.used) makeSkin(c, 0); }
void Pool::airRule(float good, float bad, float comfort) { AIR_GOOD = good; AIR_BAD = bad; COMFORT = comfort; }
void Pool::airSettle() { ::airSettle(); }
void Pool::floorChanged() { floorStale = true; }
#endif
