// The same engine in the browser, compiled to WebAssembly by scripts/native/wasm.mjs. Size, species, colors, rules and plants all arrive
// while it runs, as one list of numbers each, written by src/native/tables.js and src/native/pool.js in the same order as they are read here.
// The picture leaves in one way: as LEDs (pixels() below), filled by the very code that fills them on the device, as few as a panel has or as
// many as a screen has pixels. Animals also leave as a list of numbers.
// Size, settings, readings, actions and the picture go through Pool (pool_api.h), as on a board. What only a page has is here: the tables
// themselves, which this file holds and changes while animals live, and the lists of everything in the pool, read from inside it.
#include "pool_api.h"
#include "canvas.h"
#include "pool.h"
#include "species_in.h"
#include <cstdlib>
#include <cstring>
#define OUT(name) extern "C" __attribute__((export_name(#name)))
int N_SPECIES;
uint64_t PLANT_MASKS[64]; Food FOODS[N_FOODS]; Species SPECIES[MOST_SPECIES]; Look LOOKS[1]; const int16_t *FLORA[64]; Relation RELATIONS[N_RELATIONS];
#define X(name) S_##name RULE_##name;
EACH_SYSTEM(X) EACH_RELATION(X)
#undef X
static Pool pool; static PoolSettings chosen; static PoolReadings readings;
/** A pool of some size from the first moment, so that nothing here has to ask whether there is one: the page says its own size before it shows anything. */
static World &first() { pool.begin({100, 100, 2, 1000, 700}); chosen.roam = 40; pool.set(chosen); return pool.world(); }
static World &w = first(); static Area area; static Count fauna[MOST_SPECIES + 1], eggs[MOST_SPECIES + 1], rare[MOST_SPECIES + 1]; static Plant plants[MOST_PLANTS];
static double *in; static int inSize; static const double *at, *end; // the numbers being read
static float num() { return at < end ? (float)*at++ : 0; }
static int whole() { return at < end ? (int)*at++ : 0; }
static int whole(int lo, int hi) { return clampi(whole(), lo, hi); }
static Range range() { const float a = num(); return {a, num()}; }

/* ---- tables ---- */
/** Where the lists of the tables live. Two, because the old ones are still looked at while new ones arrive. */
static char *store[2]; static size_t room[2], used; static int now;
template <class T> static T *list(int n) { used = (used + 7) & ~(size_t)7; T *p = (T *)(store[now] + used); used += sizeof(T) * (n > 0 ? n : 1); return p; }
struct Numbers { float num() { return ::num(); } template <class T> T *list(int n) { return ::list<T>(n); } };
static void readSpecies(Species &s, int kinds) {
  Numbers in; s = Species{}; s.id = s.name = ""; readLife(s, kinds, in); Build &b = *list<Build>(1); b = Build{}; readBuild(b, in);
  const int bytes = whole(0, 4096); uint8_t *d = list<uint8_t>(bytes); for (int i = 0; i < bytes; i++) d[i] = (uint8_t)whole(); b.design = d; s.build = &b;
  const int letters = whole(0, 40); char *name = list<char>(letters + 1); for (int i = 0; i < letters; i++) name[i] = (char)whole(32, 90); name[letters] = 0; s.name = name; // in the letters of FONT, for label() in render.cpp
}
/** Makes room for n numbers and says where to write them. Every function below that reads numbers takes them from there. */
OUT(space) double *space(int n) { if (n > inSize) { free(in); in = (double *)malloc(sizeof(double) * n); inSize = in ? n : 0; } return in; }
/** Everything that is the same for the whole pool. Animals that are there already keep their species; `was` is its place in the tables before, changed: it needs a new body. */
OUT(tables) void tables(int n) {
  at = in; end = in + n; now ^= 1; const size_t need = n * 12 + 65536; if (need > room[now]) { free(store[now]); store[now] = (char *)malloc(need); room[now] = need; } used = 0; forgetDesigns();
  for (Food &f : FOODS) { f.radius = range(); f.life = range(); f.value = num(); f.drift = num(); f.wobble = num(); f.alpha = num(); f.round = whole(); }
#define X(name) for (size_t i = 0; i < sizeof(S_##name) / sizeof(float); i++) ((float *)&RULE_##name)[i] = num();
  EACH_SYSTEM(X) EACH_RELATION(X)
#undef X
  const auto bits = [] { uint64_t m = 0; for (int k = 0; k < 64; k += 16) m |= (uint64_t)(uint32_t)whole() << k; return m; };
  for (Relation &q : RELATIONS) { q.from = bits(); q.to = bits(); q.plants = bits(); q.every = num(); }
  Look &l = LOOKS[0]; l.paint = (Paint)whole(0, 3); l.fins = num(); for (int i = 0; i < N_FOODS; i++) for (uint8_t &v : l.foods[i]) v = (uint8_t)whole(0, 255); for (uint8_t &v : l.egg) v = (uint8_t)whole(0, 255); l.eggAlpha = num(); const bool paint = whole(); // paint: the colors are other ones
  for (uint64_t &m : PLANT_MASKS) m = 0; const int masks = whole(0, 64); for (int i = 0; i < masks; i++) PLANT_MASKS[i] = bits();
  static const int16_t nothing[4] = {}; for (const int16_t *&f : FLORA) f = nothing; const int floras = whole(0, 64); for (int i = 0; i < floras; i++) { const int n = whole(0, 600); int16_t *f = list<int16_t>(n > 4 ? n : 4); for (int k = 0; k < n; k++) f[k] = (int16_t)whole(); FLORA[i] = f; }
  static const uint8_t *before[MOST_SPECIES], *had[MOST_SPECIES]; for (int i = 0; i < N_SPECIES; i++) had[i] = SPECIES[i].build->design;
  static int8_t to[MOST_SPECIES]; static bool changed[MOST_SPECIES]; memset(to, -1, sizeof to); N_SPECIES = whole(0, MOST_SPECIES);
  for (int i = 0; i < N_SPECIES; i++) { const int was = whole(-1, MOST_SPECIES - 1); changed[i] = whole(); if (was >= 0) { to[was] = (int8_t)i; before[i] = had[was]; } readSpecies(SPECIES[i], N_SPECIES); }
  for (Creature &c : w.creatures) if (c.used) {
    if (to[c.species] < 0) { c.used = false; continue; } c.species = c.g.species = (uint8_t)to[c.species]; const Species &s = c.sp(); c.mem.home = c.mem.graze = -1; for (int i = 0; i < s.paramCount; i++) c.params[i] = one(s.params[i]);
    if (changed[c.species]) { c.g = w.makeGenome(c.species); c.len = c.g.len * c.size; if (!partsSame(*(const Design *)before[c.species], *design(c.species))) partsCreate(c, *design(c.species)); }
    if (paint || changed[c.species]) makeSkin(c, 0);
  }
  for (Egg &e : w.eggs) if (e.used) { if (to[e.g.species] < 0) e.used = false; else { e.g.species = (uint8_t)to[e.g.species]; if (changed[e.g.species]) e.g = w.makeGenome(e.g.species); } }
}

/* ---- the pool ---- */
OUT(start) void start(double seed) { Pool::seed((uint32_t)seed); area.id = ""; fauna[0].species = eggs[0].species = rare[0].species = -1; area.fauna = fauna; area.eggs = eggs; area.rare = rare; area.plants = plants; w.area = &area; }
static bool resized = true; // the picture has another size than the one pixels() last drew
/** In units; unit: how many of them one step of the drawing is. */
OUT(resize) void resize(float wide, float high, float roam, float unit) {
  const float sx = wide / pool.wide(), sy = high / pool.high(); pool.begin({(int)ceilf(wide / unit - .001f), (int)ceilf(high / unit - .001f), unit, wide, high}); /* a hair less: 78 LEDs of 2.3077 units must not become 79 by rounding */ chosen.roam = roam; pool.set(chosen); resized = true; if (sx == 1 && sy == 1) return;
  for (Creature &c : w.creatures) if (c.used) World::shift(c, c.x * (sx - 1), c.y * (sy - 1));
  for (FoodBit &f : w.foods) { f.x *= sx; f.y *= sy; } for (Egg &e : w.eggs) { e.x *= sx; e.y *= sy; }
}
OUT(setArea) void setArea(int n) {
  at = in; end = in + n; area.current = num(); area.stream = num(); area.shadow = num(); for (uint8_t &v : area.ripple) v = (uint8_t)whole(0, 255);
  for (Count *l : {fauna, eggs, rare}) { const int k = whole(0, MOST_SPECIES); int m = 0; for (int i = 0; i < k; i++) { const int s = whole(); const float c = num(); if (s >= 0 && s < N_SPECIES && c > 0) l[m++] = {(int8_t)s, c}; } l[m] = {-1, 0}; }
}
/** again: they are other plants than before, which start as tall as the old ones were on average; otherwise they only moved. */
OUT(setPlants) void setPlants(int n, int again) {
  at = in; end = in + n; const int old = area.plantCount; float tall = 0; int up = 0; for (int i = 0; i < old; i++) if (w.isUp(i)) { tall += w.sprigs[i].grow; up++; }
  const int k = whole(0, MOST_PLANTS); for (int i = 0; i < k; i++) { Plant &p = plants[i]; const float x = p.x, y = p.y; p.kind = (uint8_t)whole(0, 63); p.x = num(); p.y = num(); p.tipX = num(); p.tipY = num(); p.surface = whole(); p.need = num(); if (!again) { w.sprigs[i].x += p.x - x; w.sprigs[i].y += p.y - y; } } area.plantCount = k;
  if (again) plantsStart(w, up ? tall / up : 9); if (again) for (Creature &c : w.creatures) c.mem.home = c.mem.graze = -1;
}
OUT(populate) void populate() { pool.fill(); }
/** Other dice from here on, without anything else starting over. */
OUT(seed) void seed(double s) { Pool::seed((uint32_t)s); }
OUT(fromEggs) void fromEggs() { pool.eggs(); }
OUT(empty) void empty() { for (Creature &c : w.creatures) c.used = false; for (Egg &e : w.eggs) e.used = false; for (FoodBit &f : w.foods) f.used = false; }
/** The room's readings in °C, %, ppm and µg/m³. The pool eases toward them and works out what they do (airStep in world.cpp). */
OUT(air) void air(float temp, float hum, float co2, float pm) { readings.temp = temp; readings.hum = hum; readings.co2 = co2; readings.dust = pm; pool.sense(readings); }
/** good, bad: from how many ppm of CO2 the air is no longer fresh, and stale. comfort: the temperature in °C at which nothing changes. */
OUT(airRule) void airRule(float good, float bad, float comfort) { pool.airRule(good, bad, comfort); }
/** The readings as they are, without easing toward them. */
OUT(settleAir) void settleAir() { pool.airSettle(); }
/** 0 by day .. 1 at night, -1 when there is no day and night. A panel gets it from the height of the sun. */
OUT(night) void night(float n) { readings.night = n; pool.sense(readings); }
/** Season and how far it has grown in (pool.h). */
OUT(slow) void slow(float year, float age) { readings.year = year; readings.grown = age; pool.sense(readings); }
OUT(callGuest) int callGuest(int s) { return pool.guest(s); }
OUT(guest) int guest() { return pool.guestNow(); }
OUT(nameOne) int nameOne() { return pool.name(); }
/** The number of the animal that is named now, or 0, and for how many seconds. */
OUT(named) int named() { return w.named; }
OUT(namedFor) float namedFor() { return w.namedFor; }
OUT(namedAs) int namedAs() { return w.namedAs; }
OUT(pace) void pace(float k) { chosen.pace = k; pool.set(chosen); }
OUT(wrap) void wrap(int on) { chosen.wrap = on; pool.set(chosen); }
OUT(crowd) void crowd(float k) { chosen.crowd = k; pool.set(chosen); }
OUT(lifeScale) void lifeScale(float k) { chosen.life = k; pool.set(chosen); }
static PoolClock frameClock;
OUT(ticksDue) int ticksDue(float elapsed, float speed) { return frameClock.advance(elapsed, speed); }
OUT(ahead) float ahead() { return frameClock.ahead(); }
OUT(step) void step() { pool.step(PoolClock::STEP); }
OUT(feed) void feed(float x, float y) { pool.feed(x, y); }
OUT(scare) void scare(float x, float y, float reach) { pool.scare(x, y, reach); }
OUT(spawn) void spawn(int s, int count, int edge) { if (s >= 0 && s < N_SPECIES) w.spawnGroup(s, count, edge, .2f, .6f); }
/** How full an animal is, 0 starved .. 1 full: checks ask for a hungry hunter or one that never tires. */
OUT(energy) void energy(int id, float v) { for (Creature &c : w.creatures) if (c.used && c.id == id) c.energy = v; }
/** Every plant as it stands now: how many, then for each where it is and how tall, 0 when it waits for other air. */
OUT(flora) float *flora() { static float out[1 + MOST_PLANTS * 3]; float *o = out; *o++ = area.plantCount; for (int i = 0; i < area.plantCount; i++) { *o++ = w.sprigs[i].x; *o++ = w.sprigs[i].y; *o++ = w.isUp(i) ? w.sprigs[i].grow : 0; } return out; }
OUT(put) int put(int s, float x, float y, float h, float age) { if (s < 0 || s >= N_SPECIES) return -1; const Creature *c = w.add(w.makeGenome(s), x, y, h, age); return c ? c->id : -1; }
/** For the tests of heredity: what animal `id` hands on to its young (Genome in pool.h) as 9 numbers, or null when it is gone. Changes nothing. */
OUT(genes) float *genes(int id) { static float out[9]; for (const Creature &c : w.creatures) if (c.used && c.id == id) { const Genome &g = c.g; float *o = out; for (float v : {(float)g.species, g.len, g.speed, g.pal, g.wid, g.tail, g.pect, g.hue, (float)g.marks}) *o++ = v; return out; } return nullptr; }
/** For the tests of heredity: animal `id` lays one egg, as breeding does, that is ripe at the next step. 0 when the animal is gone. */
OUT(layEgg) int layEgg(int id) { for (const Creature &c : w.creatures) if (c.used && c.id == id) { w.layEgg(c.g, c.x, c.y, 1e-6f); return 1; } return 0; }

/** What is where, for the page: 16 numbers, the last 8 of them the air as it is now and what it does, then each list as its length and its members; an animal is 15 numbers. */
OUT(look) float *look() {
  static float *facts; if (!facts) facts = (float *)malloc(sizeof(float) * (24 + w.creatures.n * 15 + w.foods.n * 6 + w.eggs.n * 6 + MAX_RIPPLES * 4 + 8)); const PoolAir a = pool.air();
  float *o = facts; for (float v : {w.time, (float)w.closed, w.sys.light, w.sys.nutrients, w.feedCall, (float)w.stats.births, (float)w.stats.deaths, (float)w.stats.eaten, a.temp, a.hum, a.co2, a.dust, a.stale, a.warmth, a.growth, a.haze}) *o++ = v;
  float *n = o++; *n = 0; for (const Creature &c : w.creatures) if (c.used) { ++*n; for (float v : {(float)c.id, (float)c.species, c.x, c.y, c.h, c.len, c.width(), c.energy, c.age / c.life, (float)c.alive, (float)c.mode, c.speed, c.desired, c.alive && c.prey >= 0 && w.preyOf(c) ? (float)c.preyId : -1, c.pale}) *o++ = v; }
  n = o++; *n = 0; for (const FoodBit &f : w.foods) if (f.used) { ++*n; for (float v : {(float)f.type, f.x, f.y, f.r, f.age, f.life}) *o++ = v; }
  n = o++; *n = 0; for (const Egg &e : w.eggs) if (e.used) { ++*n; for (float v : {(float)e.g.species, e.x, e.y, e.t, e.hatch, e.seed}) *o++ = v; }
  n = o++; *n = 0; for (const Ripple &r : w.ripples) if (r.a > .02f) { ++*n; for (float v : {r.x, r.y, r.r, r.a}) *o++ = v; }
  return facts;
}
/** Skeletons: for each animal its number, how many lines, and each line as how many joints, then x and y of each. */
static float bones_[1 << 16];
OUT(bones) float *bones() {
  float *o = bones_, *n = o++; *n = 0; for (const Creature &c : w.creatures) if (c.used && o < bones_ + (1 << 16) - 400) { ++*n; *o++ = c.id; float *lines = o++; *lines = 0; partsBones(c, [&](const float (*p)[2], int k) { ++*lines; *o++ = k; for (int i = 0; i < k; i++) { *o++ = p[i][0]; *o++ = p[i][1]; } }); }
  return bones_;
}
/* ---- the pool on LEDs ---- */
/** The floor of the area as numbers (src/native/floor.js), which floors.h paints as on a panel. */
static float *floorNow; static int floorRoom;
OUT(setFloor) void setFloor(int n) {
  at = in; end = in + n; const int k = n > 5 ? n : 5; if (k > floorRoom) { free(floorNow); floorNow = (float *)malloc(sizeof(float) * k); floorRoom = k; }
  for (int i = 0; i < k; i++) floorNow[i] = num(); area.paint = floorNow; pool.floorChanged();
}
/** Brightness of the floor and its light, 0..1; below 0: as the floor's numbers say. */
OUT(floorLight) void floorLight(float v) { chosen.floor = v; pool.set(chosen); }
/** The stronger colors of a panel (`vivid` in pool.config.mjs). They are mixed into floor, plants and skins, so those are made again. */
OUT(vivid) void vivid(int on) { pool.vivid(on != 0); }
OUT(cols) int cols() { return pool.cols(); }
OUT(rows) int rows() { return pool.rows(); }
/** The picture on COLS x ROWS LEDs: red, green, blue and 255 for each, row by row, which is what a canvas takes as it is. ahead: seconds since the
 *  last step, for a page that draws more often than the pool steps; below 0: exactly the picture of the last step, which is all a panel ever shows.
 *  glide: every LED goes this much of the way from what it showed last to its new color, 0..1 (the page's "Smooth motion"); 1: it jumps, as the
 *  engine's own picture does. What it showed is kept in 1/256 of a step of brightness, so that it arrives. */
OUT(pixels) const uint8_t *pixels(float ahead, float glide) {
  static uint8_t *out; static uint16_t *shown; static bool fresh; static const float bare[5] = {0, 0, 0, 0, 1}; const int n = pool.cols() * pool.rows() * Pool::channels();
  if (resized) { out = (uint8_t *)realloc(out, n); shown = (uint16_t *)realloc(shown, sizeof(uint16_t) * n); resized = false; fresh = true; } if (!area.paint) area.paint = bare; // a floor of nothing, until the page sends one
  const uint8_t *rgb = pool.picture(ahead); if (glide >= 1) { fresh = true; return rgb; }
  if (fresh) { fresh = false; for (int i = 0; i < n; i++) shown[i] = (uint16_t)(rgb[i] << 8); return rgb; }
  const int k = (int)(clampf(glide, 0, 1) * 256); const uint8_t *__restrict p = rgb; uint8_t *__restrict o = out; uint16_t *__restrict was = shown;
  for (int i = 0; i < n; i++) { const int s = was[i] + (((p[i] << 8) - was[i]) * k >> 8); was[i] = (uint16_t)s; o[i] = (uint8_t)((s + 128) >> 8); }
  return out;
}
