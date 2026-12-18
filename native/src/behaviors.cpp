// One function for each file in src/content/behaviors: that file names the behavior and lists its settings, this is what it does.
// The PORTED mark with its id is how `npm run native` tells which behaviors exist here. Settings come as p.<field>, generated from the fields in the .js file.
#include "pool.h"
#define PORTED(id) static void b_##id(Creature &c, Steer &s, const P_##id &p, World &w, float dt)
#define EACH(o) for (Creature &o : w.creatures) if (o.used && o.alive)
/** Surely farther apart than r, in whole numbers: the exact test needs floating point, which is slow on a Pico W. */
static inline bool far(const Creature &a, const Creature &b, int r) { const int x = wayX(a.qx - b.qx), y = wayY(a.qy - b.qy); return x > r || x < -r || y > r || y < -r; }
#pragma GCC diagnostic ignored "-Wunused-parameter"

PORTED(wander) {
  float a = std::isnan(c.mem.course) ? c.h : c.mem.course;
  a += (noise1(c.seed + w.time * p.rate) * 2 - 1) * p.rate * 2.5f * dt + angDiff(a, c.h) * fminf(1, dt * .6f);
  a = angDiff(0, a); c.mem.course = a; s.push(cosf(a) * p.pull, sinf(a) * p.pull);
}
PORTED(drift) { float x, y; w.flow(c.x, c.y, x, y); float d = len2(x, y) + 4; s.push(x / d * p.pull, y / d * p.pull); }
/** Itself, and if it is small, those of its kind close by: large ones come and go alone. */
template <class F> static void kin(Creature &c, World &w, F f) { EACH(o) if (&o == &c || (c.len < 40 && o.species == c.species && !far(o, c, 90))) f(o); }
PORTED(banks) {
  const float m = fminf(p.margin + c.len * .6f, SIDE * .3f), R = ROAM, K = 3.5f;
  const bool round = LOOP.x && !c.loose; // in a loop there is no edge to turn back from
  if (c.leaving && !round) { const float x = c.x / WIDE - .5f, y = c.y / HIGH - .5f; if (fabsf(x) * WIDE > fabsf(y) * HIGH) s.x += x < 0 ? -K : K; else s.y += y < 0 ? -K : K; return; }
  if (!round) {
    if (c.x < m - R) s.x += (m - R - c.x) / m * K; else if (c.x > WIDE + R - m) s.x -= (c.x - WIDE - R + m) / m * K;
    if (c.y < m - R) s.y += (m - R - c.y) / m * K; else if (c.y > HIGH + R - m) s.y -= (c.y - HIGH - R + m) / m * K;
  }
  if (p.stays <= 0 || c.leaving || R < fmaxf(c.len * .6f, SIDE * .2f) || c.mem.home >= 0) return;
  auto &me = c.mem; const float t = w.time, half = c.len / 2; const bool out = c.x < -half || c.y < -half || c.x > WIDE + half || c.y > HIGH + half;
  if (!me.travel) {
    if (me.moveOn <= 0) me.moveOn = t + p.stays * rnd(.3f, 1.6f);
    else if (t > me.moveOn) { if (c.energy > .25f) kin(c, w, [&](Creature &o) { if (&o == &c || (o.energy > .25f && rnd() < .75f)) { o.mem.travel = true; o.mem.moveOn = 0; } }); else me.moveOn = 0; }
    return;
  }
  if (!out && c.energy > .12f) { me.moveOn = 0; return; }
  if (me.moveOn <= 0) me.moveOn = t + p.away * rnd(.4f, 1.6f) * fminf(1.5f, R / SIDE);
  if (t > me.moveOn || c.energy <= .12f) { const float x = WIDE * rnd(.15f, .85f), y = HIGH * rnd(.15f, .85f); kin(c, w, [&](Creature &o) { if (&o == &c || o.mem.travel) { o.mem.travel = false; o.mem.moveOn = t + p.stays * rnd(.5f, 1.6f); o.mem.course = atan2f(wayY(y - o.y), wayX(x - o.x)); } }); }
}
PORTED(home) {
  if (!w.plant(c.mem.home)) {
    float best = 1e9f, any = 1e9f; int like = -1, other = -1;
    for (int i = 0; i < w.area->plantCount; i++) { if (!w.isUp(i)) continue; const Plant &q = w.area->plants[i]; float d = len2(wayX(q.x - c.x), wayY(q.y - c.y)); if (World::plantIs(q, p.plant) && d < best) { best = d; like = i; } if (d < any) { any = d; other = i; } }
    c.mem.home = like >= 0 ? like : other;
  }
  const Plant *home = w.plant(c.mem.home); if (!home || w.feedCall > 0 || c.fear > .3f) return;
  float d = len2(wayX(home->x - c.x), wayY(home->y - c.y)); if (d > p.radius) s.toward(home->x, home->y, fminf(3, (d - p.radius) / 50) * p.pull);
}
PORTED(spacing) {
  const int room = (int)(p.room * 256) + 1;
  EACH(o) {
    if (&o == &c || far(o, c, ((c.ql + o.ql + 2) * room >> 8) + 3)) continue;
    float dx = wayX(o.x - c.x), dy = wayY(o.y - c.y), r = (c.len + o.len) * p.room, d2 = dx * dx + dy * dy; if (d2 >= r * r) continue;
    if (c.sp().eats[o.species] > 0 || o.sp().eats[c.species] > 0) continue;
    if ((o.sp().layer == FLOOR) != (c.sp().layer == FLOOR)) continue;
    float d = sqrtf(d2) + .01f, k = (1 - d / r) * p.push; s.push(-dx / d * k, -dy / d * k);
  }
}
PORTED(school) {
  float ax = 0, ay = 0, cx = 0, cy = 0, r2 = p.view * p.view; int n = 0; const int reach = (int)p.view + 3;
  EACH(o) { if (&o == &c || o.species != c.species || far(o, c, reach)) continue; float dx = wayX(o.x - c.x), dy = wayY(o.y - c.y); if (dx * dx + dy * dy < r2) { ax += o.ch; ay += o.sh; cx += dx; cy += dy; n++; } }
  if (n) { float k = p.cohere * 2 / (n * p.view); s.push(ax / n * p.align + cx * k, ay / n * p.align + cy * k); }
}
PORTED(flee) {
  const int reach = (int)(p.radius * 1.1f) + 3;
  EACH(o) {
    if (far(o, c, reach) || o.sp().eats[c.species] <= 0 || c.len > o.len * o.sp().preySize) continue;
    float r = p.radius * (o.mode != HUNT ? .7f : o.mem.strike ? 1.1f : .45f), dx = wayX(o.x - c.x), dy = wayY(o.y - c.y), d2 = dx * dx + dy * dy;
    if (d2 < r * r) { float d = sqrtf(d2) + .01f, k = 1 - d / r; s.push(-dx / d * k * p.push, -dy / d * k * p.push); c.fear = fmaxf(c.fear, k * 1.6f); }
  }
}
PORTED(graze) {
  auto &m = c.mem; m.grazing = c.energy < p.until * (m.grazing ? 1 : .8f);
  if (!m.grazing || c.fear > .2f || w.feedCall > 0) { m.graze = -1; return; }
  if (!w.plant(m.graze)) {
    m.graze = -1; float best = p.sense * p.sense;
    for (int i = 0; i < w.area->plantCount; i++) { const Plant &q = w.area->plants[i]; float dx = wayX(q.x - c.x), dy = wayY(q.y - c.y), d2 = dx * dx + dy * dy; if (!q.surface && w.isUp(i) && World::plantIs(q, p.plant) && d2 < best) { best = d2; m.graze = i; } }
    if (m.graze < 0) return;
  }
  float tx, ty; plantsTip(w, m.graze, tx, ty);
  float d = s.toward(tx, ty, 2.2f); c.mode = FEED;
  if (d < c.len * .6f) { s.hold = .12f; c.energy = fminf(1, c.energy + p.bite * dt); plantsBite(w, m.graze, p.eats * dt); if (w.sprigs[m.graze].grow < .25f) m.graze = -1;  }
}
PORTED(forage) {
  const bool call = w.feedCall > 0; c.mem.food = 0; if ((c.energy >= p.until || c.mem.travel) && !call) return;
  const float *diet = c.sp().likes, r2 = p.sense * p.sense; FoodBit *best = nullptr, *others = nullptr; float bd = 1e12f, od = 1e12f;
  for (FoodBit &f : w.foods) {
    if (!f.used || diet[f.type] <= 0) continue;
    float dx = wayX(f.x - c.x), dy = wayY(f.y - c.y), d2 = dx * dx + dy * dy; if (d2 > r2 && !(call && f.type == FOOD_pellet)) continue;
    const float near = d2; d2 /= diet[f.type]; if (d2 >= bd) continue;
    // One bit feeds one animal: whoever is on its way to it and closer gets it. Without this a whole school races for every bit and swims in loops between them.
    if (!call) { const int at = (int)(&f - w.foods) + 1; bool taken = false; EACH(o) { if (o.mem.food != at || &o == &c) continue; const float ox = wayX(f.x - o.x), oy = wayY(f.y - o.y); if (ox * ox + oy * oy < near) { taken = true; break; } } if (taken) { if (d2 < od) { od = d2; others = &f; } continue; } }
    bd = d2; best = &f;
  }
  // Nothing left for it: it comes along to where others eat, without haste, as more will turn up there.
  if (!best) { if (others && od > c.len * c.len * 9) { s.toward(others->x, others->y, 1.5f + (1 - c.energy) * 4); s.urge = .8f; } return; }
  c.mem.food = (uint16_t)(best - w.foods + 1);
  float d = s.toward(best->x, best->y, 1.5f + (1 - c.energy) * 4); c.mode = FEED; s.urge = d < c.len * 2 ? .8f : 1.25f;
  // A bit beside it that lies inside its turning circle cannot be reached at this speed: it would swim around it for good. It slows down until it can turn that tightly.
  const float beside = fabsf(wayY(best->y - c.y) * c.ch - wayX(best->x - c.x) * c.sh); if (beside > 1) s.urge = fminf(s.urge, fmaxf(.2f, c.turnMax * d * d / (4 * beside * c.g.speed)));
  if (d < c.width() * 1.1f + best->r + 2) { best->used = false; c.mem.food = 0; c.eat(FOODS[best->type].value * diet[best->type]); }
}
PORTED(hunt) {
  if (c.energy >= p.hungry) { c.prey = -1; return; }
  Creature *t = w.preyOf(c);
  if (!t || t->safe > w.time || len2(wayX(t->x - c.x), wayY(t->y - c.y)) > p.sense * 1.4f) {
    t = nullptr; float best = p.sense * p.sense; const int reach = (int)(p.sense * 2.3f) + 3; // liking goes up to 5
    EACH(o) {
      if (far(o, c, reach) || o.safe > w.time) continue;
      float like = c.sp().eats[o.species]; if (like <= 0 || o.len > c.len * c.sp().preySize) continue;
      float dx = wayX(o.x - c.x), dy = wayY(o.y - c.y), d2 = dx * dx + dy * dy;
      if (d2 / like < best && dx * c.ch + dy * c.sh > -sqrtf(d2) * .3f) { best = d2 / like; t = &o; }
    }
    c.prey = t ? t - w.creatures : -1; if (t) c.preyId = t->id;
  }
  if (!t) return;
  float d = len2(wayX(t->x - c.x), wayY(t->y - c.y)), lead = fminf(.6f, d / (c.g.speed * c.burst)); s.toward(t->x + t->vx * lead, t->y + t->vy * lead, 5);
  bool close = d < c.len * p.strike && c.stamina > (c.mem.strike ? .05f : .5f); c.mem.strike = close; c.mode = HUNT;
  s.urge = close ? c.burst : 1.5f; c.stamina = fminf(1, c.stamina + dt * (close ? -.45f : .12f));
  if (d < c.len * .07f + t->len * .35f + c.width() * .4f) w.devour(c, *t);
}
PORTED(ambush) {
  Creature *t = w.preyOf(c); if (c.mode != HUNT || !t) { c.mem.ambush = 0; return; }
  if (len2(wayX(t->x - c.x), wayY(t->y - c.y)) < c.len * p.reach) return;
  float waited = c.mem.ambush = fmodf(c.mem.ambush + dt, p.patience * 1.5f); c.mode = AMBUSH; s.urge = p.creep; if (waited < p.patience) s.hold = 0;
}
PORTED(rest) {
  auto &m = c.mem; if (m.restUntil < 0) m.restUntil = w.time + rnd(0, p.every);
  if (c.mode != CRUISE || c.fear > .1f || c.energy < p.hungry) { if (m.resting) { m.resting = false; m.restUntil = w.time + p.every * rnd(.5f, 1.5f); } return; }
  if (w.time > m.restUntil) { m.resting = !m.resting; m.restUntil = w.time + (m.resting ? p.lasts : p.every) * rnd(.5f, 1.5f); }
  if (m.resting) { s.x = s.y = 0; s.hold = 0; c.mode = REST; }
}

/** One habit, as follow() in src/engine/habits.js. */
void runHabit(const Habit &h, Creature &c, Steer &s, World &w) {
  if (h.calm && (c.fear > .3f || w.feedCall > 0)) return; if (c.energy < h.from || c.energy > h.to) return;
  if (h.time && NIGHT >= 0 && (NIGHT > .5f) != (h.time < 0)) return;
  if (h.every > 0 && fmodf(w.time + c.seed * 17, h.every) >= h.lasts) return;
  float x = c.x, y = c.y, hx = c.ch, hy = c.sh, best = h.within * h.within; const float most = best; int n = 0; const int reach = (int)h.within + 3;
  const auto near = [&](float ox, float oy) { const float dx = wayX(ox - c.x), dy = wayY(oy - c.y), d2 = dx * dx + dy * dy; if (d2 >= most) return false; n++; if (d2 >= best) return false; best = d2; x = c.x + dx; y = c.y + dy; return true; };
  switch (h.see) {
    case SEE_kin: case SEE_animal: case SEE_hunter: case SEE_prey: EACH(o) if (&o != &c && h.who >> o.species & 1 && !far(o, c, reach) && near(o.x, o.y)) { hx = o.ch; hy = o.sh; } break;
    case SEE_food: for (const FoodBit &f : w.foods) if (f.used && h.who >> f.type & 1) near(f.x, f.y); break;
    case SEE_plant: for (int i = 0; i < w.area->plantCount; i++) { const Plant &q = w.area->plants[i]; if (h.who >> q.kind & 1 && w.isUp(i)) near(q.x, q.y); } break;
    case SEE_middle: near(WIDE / 2, HIGH / 2); break;
    case SEE_side: { const float l = c.x, r = WIDE - c.x, t = c.y, b = HIGH - c.y, m = fminf(fminf(l, r), fminf(t, b)); if (m == l) near(0, c.y); else if (m == r) near(WIDE, c.y); else if (m == t) near(c.x, 0); else near(c.x, HIGH); break; }
    case SEE_current: { float fx, fy; w.flow(c.x, c.y, fx, fy); const float d = len2(fx, fy); if (d < 1) return; hx = fx / d; hy = fy / d; x += hx * 200; y += hy * 200; n = 99; break; }
    default: n = 99;
  }
  if (n < (h.see == SEE_middle || h.see == SEE_side ? 1 : h.least)) return;
  const float dx = x - c.x, dy = y - c.y, d = len2(dx, dy) + .01f, k = h.strength, side = fmodf(c.seed, 2) < 1 ? 1 : -1; c.fear = fmaxf(c.fear, h.fright);
  if (h.act == ACT_still) { s.hold = fminf(s.hold, .1f); return; } if (h.speed != 1) s.urge = h.speed;
  if (h.act == ACT_along) { s.push(hx * k, hy * k); return; } if (d < .1f) { const float t = h.act == ACT_circle ? side : 0; s.push((hx - hy * t) * k, (hy + hx * t) * k); return; }
  if (h.act == ACT_toward) { if (d > h.keep) { const float f = fminf(1, (d - h.keep) / 30 + .2f) * k; s.push(dx / d * f, dy / d * f); } }
  else if (h.act == ACT_away) { const float f = h.see == SEE_current ? k : (1 - d / (h.within + .01f)) * k; s.push(-dx / d * f, -dy / d * f); }
  else { const float r = fmaxf(h.keep, 5), pull = clampf((d - r) / r * 2, -1, 1); s.push((dx / d * pull - dy / d * side) * k, (dy / d * pull + dx / d * side) * k); }
}
void runBehavior(int id, Creature &c, Steer &s, const float *params, World &w, float dt) {
  switch (id) {
#define X(name) case B_##name: b_##name(c, s, *reinterpret_cast<const P_##name *>(params), w, dt); break;
    EACH_BEHAVIOR(X)
#undef X
  }
}
