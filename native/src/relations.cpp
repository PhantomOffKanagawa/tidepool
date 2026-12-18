// One function for each file in src/content/relations: what neighbors do to each other. See behaviors.cpp for PORTED. a is the
// animal it starts from, b the other one (null when the other is a plant, number i), dt the seconds since the last time.
#include "pool.h"
#define PORTED(id) [[maybe_unused]] static void r_##id(World &w, Creature &a, Creature *b, int i, float dt, const S_##id &r)
#pragma GCC diagnostic ignored "-Wunused-parameter"

/** Hunters cannot catch what is safe, and those after it give up the chase (src/content/relations/_safe.js). */
static void hide(World &w, Creature &c, float seconds) {
  c.safe = w.time + seconds; c.fear *= .6f; for (Creature &o : w.creatures) if (o.used && o.prey == &c - w.creatures && o.preyId == c.id) { o.prey = -1; o.stamina = fminf(o.stamina, .1f); }
}

PORTED(anemonehome) { hide(w, a, 1); a.energy = fminf(1, a.energy + r.food * dt); float &g = w.sprigs[i].grow; g = fmaxf(g, fminf(1, g + r.grow * dt)); }
PORTED(cleaning) {
  a.energy = fminf(1, a.energy + r.meal * dt); b->energy = fminf(1, b->energy + r.care * dt); b->sick = 0; a.safe = w.time + 1; a.fear *= .5f; if (b->prey == &a - w.creatures) b->prey = -1;
}
PORTED(crumbs) { if (a.mode == FEED && rnd() < r.chance * dt) w.addFood(FOOD_plankton, a.x + a.ch * a.len * .4f + rnd(-14, 14), a.y + a.sh * a.len * .4f + rnd(-14, 14)); }
PORTED(nursery) { if (a.stage() < .12f && a.safe <= w.time + .3f) hide(w, a, .8f); }
PORTED(stinging) {
  if (b->safe > w.time || b->sp().layer == FLOOR || b->sp().body == a.sp().body || b->fear > .8f) return; b->energy -= r.harm; b->fear = 1.2f; a.energy = fminf(1, a.energy + r.gain);
}
PORTED(stirring) { if (b->sp().layer != FLOOR && rnd() < r.chance * dt) w.addFood(FOOD_plankton, a.x + rnd(-14, 14), a.y + rnd(-14, 14)); }

typedef void (*Act)(World &, Creature &, Creature *, int, float, const void *);
void runRelations(World &w, float dt) {
#define X(name) { [](World &w, Creature &a, Creature *b, int i, float dt, const void *r) { r_##name(w, a, b, i, dt, *(const S_##name *)r); }, &RULE_##name, RULE_##name.radius, RULE_##name.on },
  static const struct { Act act; const void *rule; const float &radius; const decltype(RULE_nursery.on) &on; } ALL[] = { EACH_RELATION(X) };
#undef X
  for (int k = 0; k < N_RELATIONS; k++) {
    const auto &l = ALL[k]; const Relation &q = RELATIONS[k]; if (!l.on || (w.sys.relations[k] += dt) < q.every) continue; w.sys.relations[k] = 0; const float radius = l.radius;
    for (Creature &a : w.creatures) {
      if (!a.used || !a.alive || !(q.from >> a.species & 1)) continue; const float reach = radius + a.len / 2; const int about = (int)reach + 3;
      if (q.plants) { for (int i = 0; i < w.area->plantCount && i < w.sprigs.n; i++) if ((q.plants >> w.area->plants[i].kind & 1) && w.isUp(i) && len2(wayX(a.x - w.sprigs[i].x), wayY(a.y - w.sprigs[i].y)) < reach) l.act(w, a, nullptr, i, q.every, l.rule); continue; }
      for (Creature &b : w.creatures) {
        if (&a == &b || !b.used || !b.alive || !(q.to >> b.species & 1)) continue; const int x = wayX(a.qx - b.qx), y = wayY(a.qy - b.qy); if (x > about || x < -about || y > about || y < -about) continue;
        if (len2(wayX(a.x - b.x), wayY(a.y - b.y)) < reach) l.act(w, a, &b, -1, q.every, l.rule);
      }
    }
  }
}
