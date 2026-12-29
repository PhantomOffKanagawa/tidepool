// The pool and what lives in it: animals are points with a heading; their bodies follow in parts.cpp and chain.cpp.
#include "pool.h"
#include <initializer_list>
#include <cstring>

static uint32_t state = 2463534242u; static float table[256];
float rnd() { state ^= state << 13; state ^= state >> 17; state ^= state << 5; return (state >> 8) * (1.f / 16777216.f); }
void seedRandom(uint32_t s) { state = s ? s : 1; for (float &t : table) t = rnd(); }
float noise1(float x) { int i = (int)floorf(x); float f = x - i, u = f * f * (3 - 2 * f); return table[i & 255] * (1 - u) + table[(i + 1) & 255] * u; }

void World::flow(float x, float y, float &fx, float &fy) const {
  const float t = time, F = 9 * area->current;
  fx = (sinf(y * .0042f + t * .11f) + sinf((x + y) * .0021f - t * .07f) * .6f + .25f + area->stream) * F;
  fy = (cosf(x * .0037f - t * .09f) + cosf((x - y) * .0024f + t * .05f) * .6f) * F;
}

/** Between what the inherited sizes lie. */
static void sizes(int s, Range *r) {
  const Design &d = *design(s); const int16_t v[3] = {d.varyWide, d.varyLong, d.varyLimbs}; for (int i = 0; i < 3; i++) r[i] = {1 - v[i] / 4096.f, 1 + v[i] / 4096.f};
}
Genome World::makeGenome(int s) const {
  const Species &sp = SPECIES[s]; Genome g{(uint8_t)s, one(sp.len), one(sp.move.speed), rnd()};
  Range r[3]; sizes(s, r); g.wid = one(r[0]); g.tail = one(r[1]); g.pect = one(r[2]); g.hue = gauss() * sp.build->hueDrift; g.marks = (uint16_t)(rnd() * 65535); return g;
}
Genome World::mutate(const Genome &g) const {
  const Species &sp = SPECIES[g.species]; Genome o = g;
  o.len = clampf(g.len * (1 + gauss() * .05f), sp.len.lo * .75f, sp.len.hi * 1.25f); o.speed = clampf(g.speed * (1 + gauss() * .04f), sp.move.speed.lo * .75f, sp.move.speed.hi * 1.25f);
  const float hue = sp.build->hueDrift; Range r[3]; sizes(g.species, r); const auto drift = [](float v, Range r, float by) { return clampf(v * (1 + gauss() * by), r.lo * .75f, r.hi * 1.25f); };
  o.wid = drift(g.wid, r[0], .04f); o.tail = drift(g.tail, r[1], .05f); o.pect = drift(g.pect, r[2], .05f); o.hue = clampf(g.hue + gauss() * hue, -3 * hue, 3 * hue); if (rnd() < .2f) o.marks = (uint16_t)(rnd() * 65535);
  return o;
}
Creature *World::add(const Genome &g, float x, float y, float h, float f) {
  for (Creature &c : creatures) if (!c.used) {
    c = Creature{}; const Species &sp = SPECIES[g.species]; const Range &L = sp.life.span;
    c.used = c.alive = true; c.id = nextId++; if (!nextId) nextId = 1; /* 0 is nobody */ c.species = g.species; c.g = g; c.x = x; c.y = y; c.h = c.desired = h; c.ch = cosf(h); c.sh = sinf(h);
    c.burst = one(sp.move.burst); c.accel = one(sp.move.accel); c.turnMax = one(sp.move.turnMax); c.turnGain = one(sp.move.turnGain); c.nerves = one(sp.move.nerves);
    c.life = (L.lo == L.hi ? L.lo * rnd(.85f, 1.15f) : one(L)); c.age = f * c.life; c.size = f < .12f ? .35f + f / .12f * .2f : f < .3f ? .55f + (f - .12f) / .18f * .3f : fminf(1, .85f + (f - .3f) / .2f * .15f); c.len = g.len * c.size;
    c.energy = rnd(.55f, .8f); c.cool = one(sp.life.cooldown) * rnd(.4f, 1); c.stamina = 1; c.seed = rnd(0, 200); c.phase = rnd(); c.prey = c.mem.home = c.mem.graze = -1; c.mem.course = NAN; c.mem.restUntil = -1;
    for (int i = 0; i < sp.paramCount; i++) c.params[i] = one(sp.params[i]);
    c.pale = AIRQ; makeSkin(c, area->look); partsCreate(c, *design(c.species));
    return &c;
  }
  return nullptr;
}
void World::spawnGroup(int s, int count, bool edge, float a0, float a1) {
  const Species &sp = SPECIES[s]; const int n = count > 0 ? count : (int)roundf(one(sp.life.group)); Genome g = makeGenome(s); float x = insideX(), y = insideY(), h = rnd(0, TAU_F);
  if (edge) { const float o = 60, at = rnd(); switch ((int)(rnd() * 4)) { case 0: x = -o; y = at * HIGH; h = 0; break; case 1: x = WIDE + o; y = at * HIGH; h = PI_F; break; case 2: x = at * WIDE; y = -o; h = PI_F / 2; break; default: x = at * WIDE; y = HIGH + o; h = -PI_F / 2; } }
  const float r = 14 * sqrtf(n) + sp.len.hi * .3f; for (int i = 0; i < n; i++) { const Genome own = i ? mutate(g) : g; const float ax = x + rnd(-r, r), ay = y + rnd(-r, r), ah = h + rnd(-.4f, .4f); if (Creature *c = add(own, ax, ay, ah, rnd(a0, a1))) c->loose = edge; }
}
void World::addFood(int type, float x, float y, bool still) {
  for (FoodBit &f : foods) if (!f.used) { const Food &d = FOODS[type]; f = {true, (uint8_t)type, x, y, still ? 0 : rnd(-8, 8), still ? 0 : rnd(-8, 8), 0, one(d.life), one(d.radius)}; return; }
}
void World::layEgg(const Genome &g, float x, float y, float hatch) { for (Egg &e : eggs) if (!e.used) { e = {true, g, x, y, 0, hatch > 0 ? hatch : one(SPECIES[g.species].life.hatch), rnd(0, TAU_F)}; return; } }
void World::ripple(float x, float y, float r, float a) { ripples[nextRipple] = {x, y, r, a}; nextRipple = (nextRipple + 1) % MAX_RIPPLES; }
void World::feed(float x, float y) { for (int i = 0; i < 8; i++) addFood(FOOD_pellet, x + rnd(-22, 22), y + rnd(-22, 22)); ripple(x, y); feedCall = 6; }
void World::kill(Creature &c) { if (!c.alive) return; c.alive = false; stats.deaths++; onDeath(*this, c); }
void World::devour(Creature &h, Creature &prey) { if (!prey.alive) return; if (prey.safe > time) { h.prey = -1; return; } // sheltered by a relation, such as an anemone
  if (LIFE_SCALE > 1 && rnd() * LIFE_SCALE > 1) { prey.safe = time + 12; prey.fear = 1.3f; h.prey = -1; h.energy = fminf(1.15f, h.energy + .22f + prey.len / 180); ripple(prey.x, prey.y, 4, .7f); return; } // long lives: most get away, or they would be eaten sooner than others are born
  prey.alive = prey.used = false; h.prey = -1; stats.eaten++; h.energy = fminf(1.15f, h.energy + .22f + prey.len / 180); ripple(prey.x, prey.y, 4, .7f); onEaten(*this, prey); }

int World::capOf(const Species &s) const {
  const float most = fmaxf(fmaxf(1, fminf(s.life.floor.hi, s.life.cap.hi)), roundf(s.life.cap.hi * clampf(SCALE, .3f, 1.5f) * fmaxf(1, CROWD * roomy()))), e = expected((int)(&s - SPECIES)); return (int)(e > 0 ? fminf(most, ceilf(e * 2)) : most);
}
World::Visitors World::visitors() const {
  Visitors v{0, 0, 0}; for (const Count *f = area->fauna; f->species >= 0; f++) { const float e = f->n * fill(); if (e < 1) { v.kinds++; v.sum += e; } } if (v.kinds) v.slots = (int)fmaxf(1, roundf(v.sum)); return v;
}
void World::counts(int *o, bool withEggs) const { memset(o, 0, sizeof(int) * MOST_SPECIES); for (const Creature &c : creatures) if (c.used && c.alive) o[c.species]++; if (withEggs) for (const Egg &e : eggs) if (e.used) o[e.g.species]++; }
int World::total() const { int n = 0; for (const Creature &c : creatures) n += c.used; return n; }
int World::foodCount(int t) const { int n = 0; for (const FoodBit &f : foods) n += f.used && (t < 0 || f.type == t); return n; }

/** How much plankton a new pool has: 16 bits in one as small as a panel's, more from about 500 units a side. */
#define FIRST_FOOD (int)(80 * clampf(SCALE, .2f, 2))
void World::rescale(float sx, float sy) {
  for (Creature &c : creatures) if (c.used) World::shift(c, c.x * (sx - 1), c.y * (sy - 1));
  for (FoodBit &f : foods) { f.x *= sx; f.y *= sy; } for (Egg &e : eggs) { e.x *= sx; e.y *= sy; }
  for (Ripple &r : ripples) { r.x *= sx; r.y *= sy; }
}
void World::room(Room &r, bool zoomable) {
#ifdef LIVE
  const float k = 8; const int plants = MOST_PLANTS;
#else
  const float k = SCALE < .07f ? 1 : SCALE > .56f ? 8 : SCALE / .07f; const int plants = (int)(48 * (k < 4 ? k : 4));
#endif
  const auto take = [&r](auto &l, int n) { r.take(l.first, n); if (r.real()) l.n = n; };
  take(creatures, (int)(48 * k)); take(foods, (int)(72 * k)); take(eggs, (int)(24 * k)); take(sprigs, plants);
  take(previous, plants); take(plant_tick, plants);
#ifndef LIVE
  if (zoomable || fabsf(WIDE - USUAL_WIDE) > .01f || fabsf(HIGH - USUAL_HIGH) > .01f) take(moved, plants); // open() says what for
#endif
}
void World::like(const World &o) {
  const Lists l = *this; memcpy((void *)this, (const void *)&o, sizeof *this); (Lists &)*this = l;
  memcpy((void *)creatures.first, (const void *)o.creatures.first, sizeof(Creature) * creatures.n); memcpy((void *)foods.first, (const void *)o.foods.first, sizeof(FoodBit) * foods.n);
  memcpy((void *)eggs.first, (const void *)o.eggs.first, sizeof(Egg) * eggs.n); memcpy((void *)sprigs.first, (const void *)o.sprigs.first, sizeof(Sprig) * sprigs.n);
  memcpy(previous.first, o.previous.first, sizeof(Sprig) * sprigs.n);
  memcpy(plant_tick.first, o.plant_tick.first, sizeof(uint32_t) * sprigs.n);
}
void World::start() { World &w = *this;
  const Area *a = w.area; const uint16_t id = w.nextId; const float wait = w.namesWait; const Lists l = w; memset((void *)&w, 0, sizeof w); (Lists &)w = l; w.area = a; w.nextId = id ? id : 1; w.namesWait = wait;
  memset((void *)creatures.first, 0, sizeof(Creature) * creatures.n); memset((void *)foods.first, 0, sizeof(FoodBit) * foods.n); memset((void *)eggs.first, 0, sizeof(Egg) * eggs.n); memset((void *)sprigs.first, 0, sizeof(Sprig) * sprigs.n);
  w.sys.nutrients = w.sys.light = 1; w.sys.newcomers = 4; w.sys.bloomWait = RULE_bloom.every * .6f;
}
#ifndef LIVE
/** The tables hold every plant where it stands in a pool of the size they were made for (native/pool.config.mjs). In a pool of another size
 *  the plants stand as far along each side as they did there, and there are as many: for the arrangement and the number that the area is
 *  designed with, make the tables for that size (npm run native). */
void World::open(int i) {
  if (!moved.n) { area = &AREAS[i]; return; } own = AREAS[i]; const float kx = WIDE / USUAL_WIDE, ky = HIGH / USUAL_HIGH; own.plantCount = own.plantCount < moved.n ? own.plantCount : moved.n;
  for (int k = 0; k < own.plantCount; k++) { const Plant &t = AREAS[i].plants[k]; Plant &p = moved[k]; p = t; p.x = t.x * kx; p.y = t.y * ky; p.tipX = p.x + t.tipX - t.x; p.tipY = p.y + t.tipY - t.y; }
  own.plants = moved.first; area = &own;
}
void World::setArea(int i) { open(i); populate(); }
#endif
void World::populate() {
  start(); plantsStart(*this, 9); const Visitors v = visitors(); float luck[MOST_KINDS]; int n = 0; // which of those that take turns are first
  for (const Count *f = area->fauna; f->species >= 0 && n < MOST_KINDS; f++, n++) { const float e = f->n * fill(); luck[n] = e < 1 ? powf(rnd(), 1 / e) : -1; }
  for (int s = v.slots; s > 0; s--) { int best = 0; for (int i = 1; i < n; i++) if (luck[i] > luck[best]) best = i; if (n && luck[best] >= 0) luck[best] = -2; }
  int at = 0; for (const Count *f = area->fauna; f->species >= 0; f++, at++) for (int left = f->n * fill() < 1 ? at < n && luck[at] == -2 : (int)roundf(f->n * fill()); left > 0;) { int n = (int)fminf(left, roundf(one(SPECIES[f->species].life.group))); if (n < 1) n = 1; spawnGroup(f->species, n, false, .15f, .7f); left -= n; }
  for (int i = 0; i < FIRST_FOOD; i++) addFood(FOOD_plankton, rnd(0, WIDE), rnd(0, HIGH));
}
void World::startFromEggs() {
  start(); plantsStart(*this, .12f); closed = true; int n = 0, i = 0; for (const Count *e = area->eggs; e->species >= 0; e++) n += (int)e->n;
  for (const Count *e = area->eggs; e->species >= 0; e++) for (int k = 0; k < (int)e->n; k++, i++) layEgg(makeGenome(e->species), WIDE * (.2f + .6f * i / fmaxf(1, n - 1)) + rnd(-20, 20), HIGH / 2 + rnd(-60, 60), (rnd(6, 14) + i * 3) * fminf(2, LIFE_SCALE));
  for (int j = 0; j < FIRST_FOOD * 3 / 4; j++) addFood(FOOD_plankton, rnd(0, WIDE), rnd(0, HIGH));
}

float AIRQ, WARMTH, DUST, NIGHT = -1, YEAR = -1, AGE = 1, GUESTS = -1, NAMES = -1, NAME_FOR = 0, PACE = 1, FOOD = 1, BREED = 1, FLOOR_LIGHT = -1;
void World::born(const Creature *c) {
  if (!c) return; hatched[stats.births++ & 7] = c->species;
  if (LIFE_SCALE >= 36 && !named && (NAMES < 0 ? RULE_names.every : NAMES) > 0) { named = c->id; namedAs = c->species; namedFor = namesWait = 0; }
}
void World::setCrowd(float k) { if (fabsf(k - CROWD) < .005f) return; settling = k > CROWD ? 1 : -1; CROWD = k; }
bool WRAP = false; Loop LOOP{};
void loopNow() { LOOP.wide = WIDE + 2 * ROAM; LOOP.high = HIGH + 2 * ROAM; LOOP.x = WRAP ? (int)LOOP.wide : 0; LOOP.y = (int)LOOP.high; LOOP.halfX = LOOP.x / 2; LOOP.halfY = LOOP.y / 2; }
/** Whoever is outside the loop when it changes swims in first: moved to the other side it would turn up there out of nowhere. */
static void strays(Many<Creature> &l) { for (Creature &c : l) if (c.used && (c.x < -ROAM || c.y < -ROAM || c.x > WIDE + ROAM || c.y > HIGH + ROAM)) c.loose = true; }
/** Once around, for one that has swum past the bounds. And out of the loop or into it, but only where no part of the animal is on the seam: it would be cut in two. */
static void around(Creature &c) {
  if (c.loose != c.leaving) { const float m = fminf(c.len * 1.2f, SIDE * .35f) - ROAM; if (c.x > m && c.y > m && c.x < WIDE - m && c.y < HIGH - m) c.loose = c.leaving; } if (c.loose) return;
  const float dx = c.x < -ROAM ? LOOP.wide : c.x > WIDE + ROAM ? -LOOP.wide : 0, dy = c.y < -ROAM ? LOOP.high : c.y > HIGH + ROAM ? -LOOP.high : 0; if (dx || dy) World::shift(c, dx, dy);
}
void World::setRoam(float r) { if (fabsf(r - ROAM) < .5f) return; settling = r > ROAM ? 1 : -1; ROAM = r; loopNow(); strays(creatures); }
void World::setWrap(bool on) { if (on == WRAP) return; WRAP = on; loopNow(); strays(creatures); }
void World::shift(Creature &c, float dx, float dy) {
  c.x += dx; c.y += dy; if (designSpine(*design(c.species), c.species)) for (int i = 0; i < MAX_JOINTS; i++) { for (auto *q : {c.pose.sk.p, c.pose.sk.q}) { q[i][0] += (int)(dx * 4096); q[i][1] += (int)(dy * 4096); } } else { c.pose.x += (int)(dx * 64); c.pose.y += (int)(dy * 64); }
}
void World::settle() { // now and then
  for (Creature &c : creatures) if (c.used && c.leaving && !c.guest && gone(c)) c.used = false;
  if (!settling || !area) return; int counts[MOST_SPECIES] = {}; for (const Creature &c : creatures) if (c.used && c.alive && !c.guest && !c.leaving) counts[c.species]++; for (const Egg &e : eggs) if (e.used) counts[e.g.species]++;
  for (const Count *f = area->fauna; f->species >= 0; f++) {
    const float e = f->n * fill(); if (e < 1 && !closed) continue; /* turns.js */ const int s = f->species, want = e < 1 ? 1 : (int)roundf(e), off = want - counts[s];
    if (settling < 0 && off < 0) { Creature *pick = nullptr; for (Creature &c : creatures) if (c.used && c.alive && !c.guest && !c.leaving && c.species == s && (!pick || c.stage() > pick->stage())) pick = &c; if (pick) { pick->leaving = true; return; } }
    if (settling > 0 && off > 0 && e >= 1) { if (closed) layEgg(makeGenome(s), insideX(), insideY()); else spawnGroup(s, (int)fminf(off, fmaxf(1, roundf(one(SPECIES[s].life.group)))), true, .2f, .4f); return; }
  }
  settling = 0;
}
bool World::nameOne() {
  const Creature *pick = nullptr; float kinds = 0; for (int s = 0; s < N_SPECIES; s++) { const Creature *one = nullptr; float n = 0;
    for (const Creature &c : creatures) if (c.used && c.alive && c.species == s) { const float m = fminf(c.len * .4f, SIDE * .2f); if (c.x > m && c.y > m && c.x < WIDE - m && c.y < HIGH * .75f /* not behind its name */ && rnd() * ++n < 1) one = &c; }
    if (one && rnd() * ++kinds < 1) pick = one; }
  if (!pick) return false; named = pick->id; namedAs = pick->species; namedFor = .5f; namesWait = 0; return true; // there at once, also in a pool that stands still
}
bool World::callGuest(int s) {
  if (guestHere() >= 0) return false; float sum = 0; if (s < 0) for (const Count *f = area->rare; f->species >= 0; f++) { sum += f->n; if (rnd() * sum < f->n) s = f->species; }
  if (s < 0 || s >= N_SPECIES) return false; const uint16_t from = nextId; spawnGroup(s, 1, true, .4f, .5f); bool came = false;
  for (Creature &c : creatures) if (c.used && c.id == from) { c.guest = came = true; c.here = 0; c.safe = 1e9f; c.life = fmaxf(c.life, RULE_guests.stay * 4); c.age = c.life * .45f; } return came; // nobody hunts it and it does not grow old here
}
float SIDE, SCALE, ROAM;
#ifdef LIVE
float CROWD = 1, LIFE_SCALE = 1;
#else
float CROWD = USUAL_CROWD, LIFE_SCALE = USUAL_LIFE;
#endif
// The air: the one place that says what the readings do. Fresh below AIR_GOOD ppm of CO2 and stale above AIR_BAD, as the rule "air" (src/content/systems/air.js).
#ifdef LIVE
float COMFORT = 22, AIR_GOOD = 800, AIR_BAD = 2000, GROWTH = .5f; constexpr float USUAL_HUM = 50;
Air airNow{22, USUAL_HUM, 600, 5};
#else
float GROWTH = USUAL_GROWTH; constexpr float USUAL_HUM = 15 + 45 * USUAL_GROWTH, AIR_GOOD = 800, AIR_BAD = 2000; // the humidity that lets plants get that tall
Air airNow{COMFORT, USUAL_HUM, 600, 5};
#endif
static Air airTo = airNow;
void setAir(float temp, float hum, float co2, float pm) { airTo = {std::isfinite(temp) ? clampf(temp, -10, 50) : COMFORT, std::isfinite(hum) ? clampf(hum, 0, 100) : USUAL_HUM, std::isfinite(co2) ? clampf(co2, 300, 10000) : 600, std::isfinite(pm) ? clampf(pm, 0, 500) : 5}; }
/** Humidity lets plants get .78 tall at 50 %, 1 at 60 %, 1.5 from 83 %. Fine dust: up to 8 µg/m³ is clean, from 70 it is as bad as it gets. Cold is 12 °C below comfortable, hot 12 °C above. */
void airStep(float dt) {
  const float k = fminf(1, dt * .6f); airNow.temp += (airTo.temp - airNow.temp) * k; airNow.hum += (airTo.hum - airNow.hum) * k; airNow.co2 += (airTo.co2 - airNow.co2) * k; airNow.pm += (airTo.pm - airNow.pm) * k; DUST = clampf((airNow.pm - 8) / 62, 0, 1);
  AIRQ = clampf((airNow.co2 - AIR_GOOD) / fmaxf(1, AIR_BAD - AIR_GOOD), 0, 1); GROWTH = clampf((airNow.hum - 15) / 45, .15f, 1.5f); WARMTH = clampf((airNow.temp - COMFORT) / 12, -1, 1);
}
#ifdef LIVE
void airSettle() { airNow = airTo; airStep(0); }
#endif
static void think(World &w, Creature &c, float dt) {
  Steer s{c}; c.mode = CRUISE; const float *p = c.params; for (const uint8_t *b = c.sp().plan; *b != 255; b++) { runBehavior(*b, c, s, p, w, dt); p += PARAM_COUNT[*b]; }
  for (int i = 0; i < c.sp().habitN; i++) runHabit(c.sp().habits[i], c, s, w);
  if (c.mode != HUNT) c.stamina = fminf(1, c.stamina + dt * .12f);
  // Fear makes it fast. On its way to food only once the hunter is close: bolting at a bit it can no longer turn to it, and goes around bit and hunter.
  if (c.fear > (c.mode == FEED ? .6f : .05f)) s.urge = fmaxf(s.urge, 1 + c.fear * c.nerves);
  c.fear *= 1 - fminf(1, dt * 1.05f); if (s.x != 0 || s.y != 0) c.desired = atan2f(s.y, s.x);
  const float tired = c.fear > .1f ? 0 : drowsy(c.sp()); if (tired > .6f && c.mode == HUNT && c.energy > .2f) { c.mode = CRUISE; c.prey = -1; }
  c.targetSpeed = c.g.speed * s.urge * s.hold * (1 - .7f * tired) * (1 - .65f * AIRQ) * (1 + (WARMTH < 0 ? .35f : .12f) * WARMTH) * (1 + .1f * summer()) * (c.stage() > .8f ? .8f : 1) * (.75f + .5f * noise1(c.seed * 3 + w.time * .3f)) * (.6f + .4f * c.size);
}
static void move(World &w, Creature &c, float dt) {
  const Design &d = *design(c.species);
  float fwd = c.vx * c.ch + c.vy * c.sh, side = -c.vx * c.sh + c.vy * c.ch; c.speed = fwd;
  if (c.alive) {
    const float lim = c.turnMax * (1 - .4f * AIRQ) * (.35f + .65f * clampf(fabsf(fwd) / c.g.speed, 0, 1.6f));
    c.omega += (clampf(angDiff(c.h, c.desired) * c.turnGain, -lim, lim) - c.omega) * fminf(1, dt * 7); c.turn = c.omega / c.turnMax;
    c.thrust = clampf((c.targetSpeed - fwd) * c.accel, -c.g.speed * 2, c.g.speed * c.burst * 5); c.effort = clampf(c.thrust / (c.g.speed * 3), 0, 1.5f);
  } else { c.omega *= 1 - dt * 1.6f; c.thrust = c.effort = 0; c.deadT += dt; }
  c.h = angDiff(0, c.h + c.omega * dt); c.ch = cosf(c.h); c.sh = sinf(c.h);
  // as glide() in src/content/bodies/_parts.js
  const float push = c.thrust * partsBeat(c, d, w.time, dt); const Glide g = partsGlide(d); float x, y; w.flow(c.x, c.y, x, y); const float fx = x * g.carry, fy = y * g.carry, rx = c.vx - fx, ry = c.vy - fy;
  fwd = (rx * c.ch + ry * c.sh) * (1 - dt * g.along) + push * dt; side = (ry * c.ch - rx * c.sh) * fmaxf(0, 1 - dt * g.side); c.vx = fx + fwd * c.ch - side * c.sh; c.vy = fy + fwd * c.sh + side * c.ch; c.x += c.vx * dt; c.y += c.vy * dt;
  if (!std::isfinite(c.x + c.y + c.h)) c.used = false; else partsFollow(c, d, w.time, x, y, dt);
}
void World::step(float dt) { // each animal decides ten times a second (at 30 steps), hunters and the hunted every time
  time += dt; tick++; living += dt / LIFE_SCALE; lived = 0; if (living >= .03f) { lived = living; living = 0; } // kept in life time: a scale that changes then ages nobody at once
  if (constexpr float LONG = 43200; time > LONG) { time -= LONG; for (Creature &c : creatures) if (c.used) { c.safe -= LONG; c.immune -= LONG; if (c.mem.moveOn > 0) c.mem.moveOn = fmaxf(.1f, c.mem.moveOn - LONG); if (c.mem.restUntil >= 0) c.mem.restUntil = fmaxf(0, c.mem.restUntil - LONG); } } // from 12 days on a float would no longer get any larger
 if (feedCall > 0) feedCall -= dt;
  airStep(dt);
  for (int i = tick % 10; i < creatures.n; i += 10) { // slowly, and new colors only when it shows
    Creature &c = creatures[i]; if (!c.used || !c.alive) continue; c.pale += (fminf(1, AIRQ * 1.05f) + (c.stage() >= .8f ? .25f : 0) - c.pale) * fminf(1, dt * 2.5f); if (fabsf(c.pale - c.skinPale) > .03f) makeSkin(c, area->look);
  }
  for (Creature &c : creatures) if (c.used) { c.qx = (int16_t)c.x; c.qy = (int16_t)c.y; c.ql = (int16_t)c.len; }
  for (int i = 0; i < creatures.n; i++) { Creature &c = creatures[i]; if (!c.used || !c.alive) continue; const bool busy = c.prey >= 0; if (busy || (i + tick) % 3 == 0) think(*this, c, busy ? dt : dt * 3); }
  for (Creature &c : creatures) if (c.used) { move(*this, c, dt); if (LOOP.x && c.used) around(c); }
  if (tick % 45 == 0) settle();
  runSystems(*this, dt);
}
