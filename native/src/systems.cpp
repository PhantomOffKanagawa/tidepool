// One function for each file in src/content/systems. See behaviors.cpp for PORTED; r.<field> are the rule's settings.
#include "pool.h"
#define PORTED(id) [[maybe_unused]] static void s_##id(World &w, float dt, const S_##id &r)
#define EACH(o) for (Creature &o : w.creatures) if (o.used && o.alive)
#pragma GCC diagnostic ignored "-Wunused-parameter"

PORTED(daylight) { w.sys.light = 1 + r.dark * sinf(w.time * TAU_F / r.length); }
float sizeAt(float f) { return f < .12f ? .35f + f / .12f * .2f : f < .3f ? .55f + (f - .12f) / .18f * .3f : fminf(1, .85f + (f - .3f) / .2f * .15f); }
PORTED(metabolism) {
  EACH(c) {
    c.cool -= w.lived; c.age += w.lived * r.aging; float want = sizeAt(c.age / c.life); if (c.size < want) c.size = fminf(want, c.size + w.lived * .15f * r.aging * (1 - .85f * AIRQ));
    c.len = c.g.len * c.size; c.energy -= dt * one(c.sp().life.drain) * r.hunger * (1 + .3f * WARMTH) * (1 - .5f * drowsy(c.sp())) * (1 + fmaxf(0, c.speed / c.g.speed - 1) * .6f);
    if (c.energy <= 0) { c.energy = 0; if (LIFE_SCALE <= 1 || rnd() * 300 * (LIFE_SCALE - 1) < dt) w.kill(c); } else if (c.age > c.life) w.kill(c); // in a long life hunger takes long too
  }
}
PORTED(relations) { runRelations(w, dt); }
PORTED(plants) { plantsStep(w, dt, r.growth); }
PORTED(sickness) {
  EACH(c) if (c.sick > 0) { c.sick -= dt; c.energy -= r.cost * dt; c.pale = fminf(.85f, c.pale + dt * .4f); if (c.sick <= 0) c.immune = w.time + 120; }
  if ((w.sys.sickness += dt) < 1) return; w.sys.sickness = 0; const auto catches = [&](Creature &c) { if (c.sick <= 0 && c.immune <= w.time) c.sick = r.lasts; };
  if (const int n = w.total(); n > r.crowd * fmaxf(.3f, SCALE) * fmaxf(1, CROWD * World::roomy()) && rnd() < r.chance) { int k = (int)(rnd() * n); for (Creature &c : w.creatures) if (c.used && !k--) { if (c.alive) catches(c); break; } }
  EACH(c) if (c.sick > 0) EACH(o) if (&o != &c && o.species == c.species && fabsf(wayX(o.x - c.x)) < 45 && fabsf(wayY(o.y - c.y)) < 45 && rnd() < r.spread) catches(o);
}
PORTED(breeding) {
  if (AIRQ >= .5f) return; int counts[MOST_SPECIES], all = 0; bool counted = false; const float most = r.most * fmaxf(.3f, SCALE) * fmaxf(1, CROWD * World::roomy()), need = r.energy * (1 - .15f * fmaxf(0, BREED - 1)); // what holds them back is mostly hunger
  EACH(c) {
    const Life &l = c.sp().life; if (l.clutch.hi <= 0 || c.guest || c.cool > 0 || c.energy <= need || c.stage() < .3f || c.stage() >= .8f) continue;
    if (!counted) { w.counts(counts, true); for (int n : counts) all += n; counted = true; }
    int &n = counts[c.species], cap = w.capOf(c.sp()); if (n >= cap || (all >= most && n > 2)) continue;
    int clutch = (int)roundf(one(l.clutch)) + (n < cap * .5f ? 1 : 0); for (int k = 0; k < clutch && n < cap + 1; k++) { w.layEgg(c.g, c.x + rnd(-6, 6), c.y + rnd(-6, 6)); n++; all++; }
    c.energy -= r.cost / fmaxf(1, BREED); c.cool = one(l.cooldown) * rnd(.8f, 1.2f) / (r.rate * BREED * (1 + .5f * spring()));
  }
}
PORTED(eggs) {
  for (Egg &e : w.eggs) if (e.used) {
    e.t += w.lived * r.speed * (1 - .7f * AIRQ); float x, y; w.flow(e.x, e.y, x, y); e.x += x * w.lived * .05f; e.y += y * w.lived * .05f;
    if (e.t >= e.hatch) { e.used = false; w.born(w.add(w.mutate(e.g), e.x, e.y, rnd(0, TAU_F), 0)); }
  }
}
PORTED(decay) {
  for (Creature &c : w.creatures) if (c.used && !c.alive && c.deadT > r.lasts) { c.used = false; int n = (int)roundf(r.carrion * fminf(1, c.len / 80)); for (int i = 0; i < n; i++) w.addFood(FOOD_carrion, c.x + rnd(-.35f, .35f) * c.len, c.y + rnd(-.35f, .35f) * c.len); }
}
PORTED(nutrients) {
  float want = r.base + r.waste * fminf(2, w.total() / (45 * fmaxf(.2f, SCALE))); w.sys.nutrients = clampf(w.sys.nutrients + (want - w.sys.nutrients) * fminf(1, dt * r.speed / 60), 0, 2);
}
PORTED(newcomers) {
  if ((w.sys.newcomers -= dt) > 0) return; w.sys.newcomers = r.every; int counts[MOST_SPECIES]; w.counts(counts, true);
  if (w.closed) {
    int all = 0; for (int n : counts) all += n; if (!all) { w.startFromEggs(); return; }
    if (rnd() >= r.drift) return; int pick = -1, seen = 0; bool hunter = false; const int total = w.total();
    int visiting = 0; const auto v = w.visitors(); for (const Count *f = w.area->fauna; f->species >= 0; f++) visiting += f->n * World::fill() < 1 && counts[f->species]; const bool full = visiting >= v.slots;
    for (const Count *f = w.area->fauna; f->species >= 0; f++) {
      bool hunts = false; for (const Count *o = w.area->fauna; o->species >= 0; o++) hunts |= SPECIES[f->species].eats[o->species] > 0;
      if (full && f->n * World::fill() < 1) continue; // kinds that take turns wait for a place
      if (!counts[f->species] && total >= (hunts ? 18 : 5) * fmaxf(.3f, SCALE) && rnd() * ++seen < 1) { pick = f->species; hunter = hunts; }
    }
    if (pick >= 0) for (int i = hunter ? 1 : (int)fminf(3, w.capOf(SPECIES[pick])); i > 0; i--) w.layEgg(w.makeGenome(pick), insideX(), insideY());
    return;
  }
  for (const Count *f = w.area->fauna; f->species >= 0; f++) { const Species &s = SPECIES[f->species]; const float e = f->n * World::fill(); if (e >= 1 && counts[f->species] < fminf(fminf(one(s.life.floor), w.capOf(s) * .5f + .5f), e) && rnd() < r.chance) w.spawnGroup(f->species, (int)fmaxf(1, fminf(roundf(one(s.life.group)), ceilf(e * 1.2f) - counts[f->species])), true, .2f, .4f); }
}
PORTED(turns) {
  if ((w.sys.turns -= dt) > 0) return; w.sys.turns = 2; if (w.closed) return; const auto v = w.visitors(); if (!v.kinds) return;
  bool here[MOST_SPECIES] = {}; int staying = 0; Creature *longest = nullptr; const auto turns = [&](int s) { const float e = w.expected(s); return e > 0 && e < 1; };
  for (Creature &c : w.creatures) if (c.used && c.alive && turns(c.species)) {
    here[c.species] = true; c.here += 2; const float o = c.len; if (!c.leaving) { staying++; if (!longest || c.here > longest->here) longest = &c; } else if (c.x < -o || c.y < -o || c.x > WIDE + o || c.y > HIGH + o) c.used = false;
  }
  if (staying >= v.slots) {
    if (staying == v.slots && (longest->here < r.stay || (v.kinds == 1 && v.sum > .9f))) return;
    longest->leaving = true; w.sys.last = longest->species + 1; w.sys.empty = v.sum < 1 ? fminf(2, 1 / v.sum - 1) * r.stay : 0; return;
  }
  if ((w.sys.empty -= 2) > 0) return; w.sys.empty = 0; float sum = 0; int pick = -1;
  for (const Count *f = w.area->fauna; f->species >= 0; f++) { const float e = f->n * World::fill(); if (e >= 1 || here[f->species] || (f->species + 1 == w.sys.last && v.kinds > 1)) continue; sum += e; if (rnd() * sum < e) pick = f->species; }
  if (pick >= 0) w.spawnGroup(pick, 1, true, .3f, .55f);
}
PORTED(plankton) {
  if (!w.plantsUp() || r.rate <= 0) return; const float cap = WIDE * HIGH / 4500 * r.cap * fmaxf(1, FOOD);
  w.sys.plankton = fminf(5, w.sys.plankton + dt * 4.5f * r.rate * FOOD * w.sys.nutrients * w.sys.light * clampf(SCALE, .25f, 3) * (.2f + .8f * GROWTH));
  for (; w.sys.plankton >= 1; w.sys.plankton--) if (w.foodCount(FOOD_plankton) < cap) { float x, y; plantsTip(w, w.anyPlant(), x, y); w.addFood(FOOD_plankton, x + rnd(-6, 6), y + rnd(-6, 6)); }
}
PORTED(algae) {
  const float k = clampf(SCALE, .25f, 3); w.sys.algae = fminf(3, w.sys.algae + dt * .9f * r.rate * FOOD * k * w.sys.nutrients * w.sys.light * (1 + .8f * WARMTH));
  if (w.sys.algae < 1) return; w.sys.algae--; if (w.foodCount(FOOD_algae) >= r.cap * fmaxf(1, FOOD) * k) return;
  const Sprig *p = rnd() < r.near && w.plantsUp() ? &w.sprigs[w.anyPlant()] : nullptr;
  w.addFood(FOOD_algae, clampf(p ? p->x + rnd(-40, 40) : rnd(0, WIDE), 8, WIDE - 8), clampf(p ? p->y + rnd(-40, 40) : rnd(0, HIGH), 8, HIGH - 8), true);
}
PORTED(bloom) {
  auto &b = w.sys; if (b.bloomLeft <= 0) { if ((b.bloomWait -= dt * b.nutrients) <= 0) { b.bloomWait = r.every; b.bloomLeft = r.lasts; b.bloomX = insideX(); b.bloomY = insideY(); } return; }
  b.bloomLeft -= dt; float x, y; w.flow(b.bloomX, b.bloomY, x, y); b.bloomX = clampf(b.bloomX + x * dt, 40, WIDE - 40); b.bloomY = clampf(b.bloomY + y * dt, 40, HIGH - 40);
  for (b.bloomAdd += dt * r.rate * FOOD * clampf(SCALE, .25f, 3); b.bloomAdd >= 1; b.bloomAdd--) if (w.foodCount(FOOD_plankton) < WIDE * HIGH / 3500) w.addFood(FOOD_plankton, b.bloomX + gauss() * r.size * .5f, b.bloomY + gauss() * r.size * .5f);
}
PORTED(foods) {
  for (FoodBit &f : w.foods) if (f.used) {
    const Food &d = FOODS[f.type]; float x, y; w.flow(f.x, f.y, x, y); f.vx += (x * d.drift - f.vx) * dt * 1.5f; f.vy += (y * d.drift - f.vy) * dt * 1.5f;
    if (d.wobble > 0) { f.vx += gauss() * d.wobble * dt; f.vy += gauss() * d.wobble * dt; }
    f.x += f.vx * dt; f.y += f.vy * dt; f.age += dt; if (LOOP.x && ROAM < 30) { if (f.x < -ROAM) f.x += LOOP.wide; else if (f.x > WIDE + ROAM) f.x -= LOOP.wide; if (f.y < -ROAM) f.y += LOOP.high; else if (f.y > HIGH + ROAM) f.y -= LOOP.high; }
    if (f.age > f.life || f.x < -30 || f.y < -30 || f.x > WIDE + 30 || f.y > HIGH + 30) f.used = false;
  }
}
PORTED(ripples) { for (Ripple &q : w.ripples) if (q.a > .02f) { q.r += dt * 70; q.a *= 1 - dt * 1.05f; } }

PORTED(guests) {
  for (Creature &c : w.creatures) if (c.used && c.alive && c.guest) {
    c.energy = fmaxf(c.energy, .6f); if ((c.here += dt) > r.stay) c.leaving = true; const float o = c.len; if (c.leaving && (c.x < -o || c.y < -o || c.x > WIDE + o || c.y > HIGH + o)) c.used = false; return;
  }
  const float every = GUESTS < 0 ? r.every : GUESTS; const bool daily = every >= 1440; if (every > 0 && !w.closed && !(daily && NIGHT >= .5f) && rnd() < dt / (every * 60 * (daily && NIGHT >= 0 ? .55f : 1))) w.callGuest();
}

PORTED(names) {
  const float lasts = NAME_FOR > 0 ? NAME_FOR : r.lasts, every = NAMES < 0 ? r.every : NAMES; dt /= PACE; w.namesWait = every > 0 ? w.namesWait + dt : 0;
  const auto inside = [](const Creature &c) { return c.used && c.alive && c.x > 0 && c.y > 0 && c.x < WIDE && c.y < HIGH; };
  if (w.named) {
    if ((w.namedFor += dt) > lasts) { w.named = 0; return; }
    const Creature *other = nullptr; for (const Creature &c : w.creatures) if (inside(c)) { if (c.id == w.named) return; if (c.species == w.namedAs) other = &c; } if (other) w.named = other->id; // it swam off or died: another of its kind, or only the name until its time is up
  } else if (every > 0 && w.namesWait >= every && w.tick % 10 == 0 && w.nameOne()) w.namedFor = 0; // fades in; with none in view it waits for one
}

void runSystems(World &w, float dt) {
#ifdef LIVE
#define X(name) if (RULE_##name.on) s_##name(w, dt, RULE_##name);
#else
#define X(name) s_##name(w, dt, RULE_##name);
#endif
  EACH_SYSTEM(X)
#undef X
}
// The `on` handlers of decay.js and nutrients.js
void onDeath(World &w, Creature &c) {
  for (int i = 0; i < (int)RULE_decay.plankton; i++) w.addFood(FOOD_plankton, c.x + rnd(-.5f, .5f) * c.len, c.y + rnd(-.5f, .5f) * c.len);
  w.sys.nutrients = fminf(2, w.sys.nutrients + RULE_nutrients.bodies / fmaxf(.2f, SCALE));
}
void onEaten(World &w, Creature &c) { for (int i = 0; i <= (int)RULE_decay.plankton; i++) w.addFood(FOOD_plankton, c.x + rnd(-6, 6), c.y + rnd(-6, 6)); }
