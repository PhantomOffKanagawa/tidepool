// A pool in a few KB, to go on with later: who lives in it and how old they are, its eggs and its plants. What an animal happens to do is not kept.
// Everything is written as whole numbers and checked while reading: a damaged or older note gives another pool, never a crash. Kinds go by name, so that a newer program with other animals can read it.
#include "pool.h"
#include <cmath>
#include <cstring>
#include <initializer_list>
namespace {
constexpr uint16_t MARK = 0x5053; constexpr uint8_t VERSION = 1;
uint16_t nameOf(const char *s) { uint32_t h = 2166136261u; while (*s) h = (h ^ (uint8_t)*s++) * 16777619u; return (uint16_t)(h ^ h >> 16); }
struct Pen { uint8_t *p, *end; bool full = false;
  void byte(int v) { if (p < end) *p++ = (uint8_t)v; else full = true; } void two(int v) { byte(v & 255); byte(v >> 8 & 255); }
  void real(float v, float k) { two((int)roundf(clampf(v * k, -32767, 32767))); } void part(float v) { two((int)roundf(clampf(v, 0, 1) * 65535)); } };
struct Eye { const uint8_t *p, *end; bool over = false;
  int byte() { if (p < end) return *p++; over = true; return 0; } int two() { const int a = byte(); return a | byte() << 8; }
  float real(float k) { return (int16_t)two() / k; } float part() { return two() / 65535.f; } };
void write(Pen &o, const Genome &g) { o.two(nameOf(SPECIES[g.species].id)); o.real(g.len, 16); o.real(g.speed, 16); for (float v : {g.pal, g.wid, g.tail, g.pect}) o.real(v, 4096); o.real(g.hue, 64); o.two(g.marks); }
/** False: there is no such animal any more. */
bool read(Eye &i, Genome &g) {
  const int id = i.two(); int s = 0; while (s < N_SPECIES && nameOf(SPECIES[s].id) != id) s++;
  g.len = i.real(16); g.speed = i.real(16); for (float *v : {&g.pal, &g.wid, &g.tail, &g.pect}) *v = i.real(4096); g.hue = i.real(64); g.marks = (uint16_t)i.two(); if (i.over || s == N_SPECIES) return false;
  const Species &sp = SPECIES[s]; g.species = (uint8_t)s; g.len = clampf(g.len, sp.len.lo * .5f, sp.len.hi * 2); g.speed = clampf(g.speed, sp.move.speed.lo * .5f, sp.move.speed.hi * 2); g.pal = clampf(g.pal, 0, .9999f); for (float *v : {&g.wid, &g.tail, &g.pect}) *v = clampf(*v, .3f, 3); return true;
}
}
// Persist coordinates at 100% so existing saves and inactive habitats
// load at the same relative positions regardless of the current zoom.
int World::save(uint8_t *to, int room, float scale) const {
  Pen o{to, to + room}; int animals = 0, laid = 0; const int plants = area->plantCount < sprigs.n ? area->plantCount : sprigs.n; const auto stays = [](const Creature &c) { return c.used && c.alive && !c.guest && !c.leaving; };
  for (const Creature &c : creatures) animals += stays(c); for (const Egg &e : eggs) laid += e.used; if (animals > 255 || laid > 255 || plants > 255) return 0;
  o.two(MARK); o.byte(VERSION); o.byte(closed); o.two(nameOf(area->id)); o.real(sys.nutrients, 1024); o.byte(animals); o.byte(laid); o.byte(plants);
  for (const Creature &c : creatures) if (stays(c)) { write(o, c.g); o.real(c.x, 4 * scale); o.real(c.y, 4 * scale); o.real(angDiff(0, c.h), 4096); o.part(c.stage()); o.two((int)clampf(c.life, 1, 65535)); o.real(c.cool, 8); o.real(c.energy, 4096); o.part(c.size); o.real(c.seed, 128); }
  for (const Egg &e : eggs) if (e.used) { write(o, e.g); o.real(e.x, 4 * scale); o.real(e.y, 4 * scale); o.part(e.t / e.hatch); o.real(e.hatch, 32); o.real(e.seed, 4096); }
  for (int i = 0; i < plants; i++) o.byte((int)roundf(clampf(sprigs[i].grow, 0, 1.25f) * 200)); return o.full ? 0 : (int)(o.p - to);
}
int World::areaOf(const uint8_t *from, int size) { if (size > 11 && (from[0] | from[1] << 8) == MARK) for (int i = 0; i < N_AREAS; i++) if (nameOf(AREAS[i].id) == (from[4] | from[5] << 8)) return i; return -1; }
bool World::load(const uint8_t *from, int size, float scale) {
  Eye i{from, from + size}; if (i.two() != MARK || i.byte() != VERSION) return false; const bool shut = i.byte(); if (i.two() != nameOf(area->id)) return false;
  const float rich = i.real(1024); const int animals = i.byte(), laid = i.byte(), plants = i.byte(); if (i.over || size != 11 + animals * 36 + laid * 28 + plants) return false;
  start(); closed = shut; sys.nutrients = clampf(rich, 0, 2); plantsStart(*this, 9);
  for (int n = 0; n < animals; n++) {
    Genome g; const bool known = read(i, g); const float x = i.real(4) / scale, y = i.real(4) / scale, h = i.real(4096), f = clampf(i.part(), 0, .999f), life = (float)i.two(), cool = i.real(8), energy = i.real(4096), big = i.part(), seed = i.real(128); if (!known) continue;
    if (Creature *c = add(g, clampf(x, -ROAM, WIDE + ROAM), clampf(y, -ROAM, HIGH + ROAM), clampf(h, -PI_F, PI_F), f)) { const Range &L = c->sp().life.span; c->life = clampf(life, L.lo * .5f, L.hi * 2); c->age = f * c->life; c->cool = cool; c->energy = clampf(energy, .05f, 1.15f); c->size = clampf(big, .3f, 1); c->len = g.len * c->size; c->seed = clampf(seed, 0, 200); }
  }
  for (int n = 0; n < laid; n++) { Genome g; const bool known = read(i, g); const float x = i.real(4) / scale, y = i.real(4) / scale, t = i.part(), hatch = i.real(32), seed = i.real(4096); if (!known) continue; for (Egg &e : eggs) if (!e.used) { const float all = clampf(hatch, 1, 1000); e = {true, g, clampf(x, 0, WIDE), clampf(y, 0, HIGH), t * all, all, seed}; break; } }
  if (plants == area->plantCount) for (int n = 0; n < plants; n++) sprigs[n].grow = fminf(1.25f, i.byte() / 200.f); // otherwise the area has changed
  return true;
}
void World::ripen(float seconds) { if (seconds > 0) for (Egg &e : eggs) if (e.used) e.t = fminf(e.hatch, e.t + seconds / LIFE_SCALE * RULE_eggs.speed); }
float World::nextEgg() const { float least = -1; for (const Egg &e : eggs) if (e.used) { const float left = fmaxf(0, e.hatch - e.t) * LIFE_SCALE / RULE_eggs.speed; if (least < 0 || left < least) least = left; } return least; }
