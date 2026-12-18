// The same pool on a PC, for pictures and checks, through the same Pool as a board uses (pool_api.h); the checks also look inside it.
// host [--size <cols>x<rows>[@<view>]] frames <area> <start> <every> <count> <out.rgb> | survey <minutes> | board <minutes> | time | restart | ...
// host still <area> <out.rgb> [<species> <x> <y> <heading>]...: the area as it opens with only these animals in it, for comparing with the page's engine
// --size: another panel than the tables were made for, with as much of the pool across its shorter side, or with <view> units across it.
#include "pool_api.h"
#include "pool.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
#ifdef __GLIBC__
#include <malloc.h>
/** Bytes that are taken from the system's memory just now, whoever took them. */
static size_t taken() { const struct mallinfo2 m = mallinfo2(); return m.uordblks + m.hblkhd; }
#else
static size_t taken() { return 0; }
#endif
static Pool p, twin;
static int area(const char *id) { const int i = Pool::areaOf(id); if (i < 0) { fprintf(stderr, "no area %s\n", id); exit(1); } return i; }
static double us(std::chrono::steady_clock::time_point from) { return std::chrono::duration<double, std::micro>(std::chrono::steady_clock::now() - from).count(); }
int main(int n, char **a) {
  if (n < 2) { fprintf(stderr, "host [--size 64x64] frames <area> <start> <every> <count> <out> | survey <minutes> | board <minutes> | time\n"); return 1; }
  PoolSize size = Pool::usual().size;
  if (!strcmp(a[1], "--size") && n > 3) { int cols = 0, rows = 0; float view = 0; if (sscanf(a[2], "%dx%d@%f", &cols, &rows, &view) < 2) { fprintf(stderr, "--size looks like 64x64 or 64x32@360\n"); return 1; } size = Pool::fit(cols, rows); if (view > 0) size.unit = view / (cols < rows ? cols : rows); a += 2; n -= 2; }
  const size_t before = taken(); if (!p.begin(size)) { fprintf(stderr, "%s\n", p.why()); return 1; } const size_t held = taken() - before;
  World &w = p.world(); const float wide = p.wide(), high = p.high(), side = p.side(); const int areas = Pool::areas(), kinds = Pool::kinds(), bytes = p.cols() * p.rows() * Pool::channels();
  std::vector<uint8_t> rgb(bytes); const auto draw = [&](Pool &of, std::vector<uint8_t> &to) { memcpy(to.data(), of.picture(), bytes); }; FILE *f;
  const float DT = 1 / 30.f; p.seed(12345);
  if (!strcmp(a[1], "frames") && n == 7) {
    p.area(area(a[2])); float at = atof(a[3]), every = atof(a[4]); int count = atoi(a[5]); f = fopen(a[6], "wb");
    for (int i = 0; i < count;) { p.step(DT); if (w.time >= at + i * every) { fwrite(p.picture(), 1, bytes, f); i++; } } fclose(f);
  } else if (!strcmp(a[1], "still") && n >= 4 && n % 4 == 0) { // test/native-leds.test.mjs asks the page's engine for the same picture
    p.area(area(a[2])); for (Creature &c : w.creatures) c.used = false; for (Egg &e : w.eggs) e.used = false; for (FoodBit &b : w.foods) b.used = false; p.seed(77);
    for (int i = 4; i < n; i += 4) { int s = 0; while (s < kinds && strcmp(Pool::kind(s), a[i])) s++; if (s == kinds) { fprintf(stderr, "no animal %s\n", a[i]); return 1; } w.add(w.makeGenome(s), atof(a[i + 1]), atof(a[i + 2]), atof(a[i + 3]), .5f); }
    f = fopen(a[3], "wb"); fwrite(p.picture(), 1, bytes, f); fclose(f);
  } else if (!strcmp(a[1], "survey") && n == 3) {
    const int steps = atof(a[2]) * 60 * 30; bool bad = false;
    for (int eggs = 0; eggs < 2; eggs++) for (int i = 0; i < areas; i++) {
      p.area(i); if (eggs) p.eggs(); int most = 0, least = 99; double sum = 0, speed = 0, sn = 0, see = 0; auto t0 = std::chrono::steady_clock::now();
      for (int k = 0; k < steps; k++) { if (k % 9000 == 8999) p.feed(wide / 2, high / 2); p.step(DT); if (k % 30 == 0) { p.picture(); int t = w.total(); most = t > most ? t : most; if (t < least) least = t; sum += t; for (Creature &c : w.creatures) if (c.used && c.alive) { speed += c.speed / c.g.speed; sn++; see += c.x > 0 && c.y > 0 && c.x < wide && c.y < high; } } }
      std::vector<int> c(MOST_SPECIES); w.counts(c.data(), false); const double each = us(t0) / steps;
      printf("%-9s %s animals %4.1f (%d-%d) on screen %2.0f%% speed %.2f born %d died %d eaten %d  %.0f us/step |", Pool::areaId(i), eggs ? "eggs" : "full", sum / (steps / 30), least, most, 100 * see / sn, speed / sn, w.stats.births, w.stats.deaths, w.stats.eaten, each); for (int s = 0; s < kinds; s++) if (c[s]) printf(" %s %d", Pool::kind(s), c[s]); puts("");
      if (sum / (steps / 30) < (eggs ? 2 : 5) /* few eggs, and no newcomers at first */ || most >= w.creatures.n) bad = true;
    }
    return bad;
  } else if (!strcmp(a[1], "long") && n == 6) { // how a pool does in which lives take long: area, full or eggs, times ten minutes, days
    PoolSettings s = p.settings(); s.life = atof(a[4]); p.set(s); p.area(area(a[2])); const bool eggs = !strcmp(a[3], "eggs"); if (eggs) p.eggs(); const int steps = atof(a[5]) * 86400 * 30; double sum = 0; int empty = 0, count = 0; float first = -1;
    for (int k = 0; k < steps; k++) { p.step(DT); if (first < 0 && w.stats.births) first = k / 108000.f; if (k % 900) continue; const int t = w.total(); sum += t; empty += !t; count++; if (k % (steps / 12) == 0) printf("%d ", t); }
    printf("| %s animals %.1f empty %.0f%% born %d died %d eaten %d%s", a[2], sum / count, 100.f * empty / count, w.stats.births, w.stats.deaths, w.stats.eaten, eggs ? "" : "\n"); if (eggs) printf(" first hatched after %.1f h\n", first);
  } else if (!strcmp(a[1], "tuning")) { // what can be chosen on the panel does what it says, and every area lives at either end
    const auto look = [&](float PoolSettings::*v, float to, int area, float &seen, int &births) { const PoolSettings was = p.settings(); PoolSettings s = was; p.seed(99); p.area(area); s.*v = to; p.set(s); int in = 0, all = 0; for (int k = 0; k < 18000; k++) { p.step(DT); if (k > 900 && k % 30 == 0) for (const Creature &c : w.creatures) if (c.used && c.alive) { all++; in += c.x > 0 && c.y > 0 && c.x < wide && c.y < high; } } seen = all ? 100.f * in / all : 0; births = w.stats.births; const int left = w.total(); p.set(was); return left; };
    int sums[4] = {}; for (int i = 0; i < areas; i++) { float in, out, x; int few, many, slow, fast; const int a0 = look(&PoolSettings::roam, 0, i, in, few), a1 = look(&PoolSettings::roam, side * 1.5f, i, out, few), f0 = look(&PoolSettings::food, .2f, i, x, few), f1 = look(&PoolSettings::food, 2.5f, i, x, many), b0 = look(&PoolSettings::breeding, .2f, i, x, slow), b1 = look(&PoolSettings::breeding, 2.5f, i, x, fast);
      printf("%-9s in view %2.0f%% (edge) %2.0f%% (far); born with little food %d, much %d, slow %d, fast %d; left %d %d %d %d %d %d\n", Pool::areaId(i), in, out, few, many, slow, fast, a0, a1, f0, f1, b0, b1); const int n[4] = {few, many, slow, fast}; for (int k = 0; k < 4; k++) sums[k] += n[k]; if (in <= out || !a0 || !a1 || !f0 || !f1 || !b0 || !b1) { puts("a setting does not do what it says"); return 1; } }
    if (sums[1] < sums[0] * 1.3f || sums[3] < sums[2] * 1.3f) { printf("food or breeding does too little: %d %d %d %d\n", sums[0], sums[1], sums[2], sums[3]); return 1; }
  } else if (!strcmp(a[1], "wrap")) { // the pool as a loop: nobody gets lost, and the picture does not jump when somebody goes around
    twin.beside(p); World &v = twin.world(); std::vector<uint8_t> next(rgb.size()); PoolSettings s = p.settings(); s.roam = 0; s.wrap = true; p.set(s);
    for (int i = 0; i < areas; i++) {
      p.area(i); int rounds = 0, worst = 0, n = 0; double sum = 0; const int MOST = w.creatures.n; for (int k = 0; k < 9000; k++) {
        static std::vector<float> x(MOST), y(MOST); static std::vector<int> id(MOST); for (int c = 0; c < MOST; c++) { const Creature &q = w.creatures[c]; x[c] = q.x; y[c] = q.y; id[c] = q.used ? q.id : 0; }
        p.step(DT); for (int c = 0; c < MOST; c++) { const Creature &q = w.creatures[c]; if (!q.used || q.id != id[c]) continue; if (!q.loose && (q.x < -1 || q.y < -1 || q.x > wide + 1 || q.y > high + 1)) { printf("%s: %s is outside the loop\n", Pool::areaId(i), q.sp().id); return 1; }
          const float dx = q.x - x[c] > wide / 2 ? -wide : q.x - x[c] < -wide / 2 ? wide : 0, dy = q.y - y[c] > high / 2 ? -high : q.y - y[c] < -high / 2 ? high : 0; if (!dx && !dy) continue;
          rounds++; draw(p, rgb); v.like(w); World::shift(v.creatures[c], dx, dy); draw(twin, next); // as it would have been one hair before the seam
          int off = 0; for (size_t p = 0; p < rgb.size(); p++) off += abs(rgb[p] - next[p]); sum += off; n++; worst = off > worst ? off : worst; }
      }
      printf("%-9s %d times around, the picture changes by %.0f of %d by that, at worst %d\n", Pool::areaId(i), rounds, n ? sum / n : 0, (int)rgb.size() * 255, worst); if (rounds < 10 || sum / n > 600 || w.total() < 3) { puts("the loop has a seam"); return 1; }
    }
  } else if (!strcmp(a[1], "crowd")) { // fuller and emptier without starting over
    for (int i = 0; i < areas; i++) { PoolSettings s = p.settings(); s.crowd = 1; p.set(s); p.area(i); for (int k = 0; k < 1800; k++) p.step(DT); const int ids = w.nextId, was = w.total(); s.crowd = 2; p.set(s); for (int k = 0; k < 2700; k++) p.step(DT); const int more = w.total(); s.crowd = .5f; p.set(s); for (int k = 0; k < 5400; k++) p.step(DT); int old = 0; for (const Creature &c : w.creatures) old += c.used && c.id < ids;
      printf("%-9s %d, twice as full %d, half as full %d\n", Pool::areaId(i), was, more, w.total()); if (more <= was || w.total() >= more * .6f || w.settling) { puts("does not follow how full it should be"); return 1; } }
  } else if (!strcmp(a[1], "saves")) { // every area saved, read again and saved again gives the same bytes; damaged notes are refused or give a sound pool
    twin.beside(p); World &v = twin.world(); static uint8_t one[4096], two[4096], bad[4096]; int most = 0, read = 0; const auto look = [](const World &p) { for (const Creature &c : p.creatures) if (c.used && !std::isfinite(c.x + c.y + c.h + c.len + c.energy + c.age / c.life)) return false; return true; };
    for (int i = 0; i < areas; i++) for (int eggs = 0; eggs < 2; eggs++) {
      p.area(i); if (eggs) p.eggs(); for (int k = 0; k < 2700; k++) p.step(DT); const int size = p.save(one, sizeof one); most = size > most ? size : most; v.open(i);
      if (!size || !v.load(one, size) || v.total() < w.total() - 4 || v.save(one, sizeof one) != size || !v.load(one, size) /* the first time somebody may be put back inside */ || v.save(two, sizeof two) != size) { printf("%s: not the same again\n", Pool::areaId(i)); return 1; }
      for (int b = 0; b < size; b++) if (abs(one[b] - two[b]) > 1 && one[b] != 255 && two[b] != 255) { printf("%s: byte %d is %d and then %d\n", Pool::areaId(i), b, one[b], two[b]); return 1; }
      v.open((i + 1) % areas); if (v.load(one, size)) { puts("took another area's pool"); return 1; } v.open(i); for (int cut = 0; cut < size; cut += 7) if (v.load(one, cut)) { puts("took half a pool"); return 1; }
      const float wait = w.nextEgg(); if (wait > 0) { w.ripen(wait * .5f); if (fabsf(w.nextEgg() - wait * .5f) > .1f) { puts("eggs ripen wrongly"); return 1; } }
      for (int t = 0; t < 40; t++) { memcpy(bad, one, size); for (int k = 0; k < 1 + t; k++) bad[(int)(rnd() * size)] = (uint8_t)(rnd() * 256); if (!v.load(bad, size)) continue; read++; for (int k = 0; k < 60; k++) twin.step(DT); twin.picture(); if (!look(v)) { puts("a damaged pool broke"); return 1; } }
    }
    printf("saves: at most %d bytes, %d damaged ones read\n", most, read);
  } else if (!strcmp(a[1], "restart")) { // the panel was off: animals come back with their age and looks, eggs went on ripening by the clock and by no more, also when a life takes a week or a month
    twin.beside(p); World &v = twin.world(); static uint8_t note[4096]; const PoolSettings usual = p.settings(); const float roam = usual.roam; const auto laid = [](const World &p) { int n = 0; for (const Egg &e : p.eggs) n += e.used; return n; };
    const auto same = [](const Genome &g, const Genome &o) { return g.species == o.species && g.marks == o.marks && fabsf(g.len - o.len) <= .04f && fabsf(g.speed - o.speed) <= .04f && fabsf(g.pal - o.pal) <= .0002f && fabsf(g.wid - o.wid) <= .0002f && fabsf(g.tail - o.tail) <= .0002f && fabsf(g.pect - o.pect) <= .0002f && fabsf(g.hue - o.hue) <= .01f; };
    int animals = 0, eggs = 0;
    for (const float life : {1.f, 1008.f, 4320.f}) for (int i = 0; i < areas; i++) {
      PoolSettings s = usual; s.life = life; p.set(s); const char *id = Pool::areaId(i); v.open(i);
      // a full pool: everybody who stays is there again, in the same order, as old and as large as before and with what it inherited; one that was further out than animals may swim comes back at that edge
      p.area(i); for (int k = 0; k < 900; k++) p.step(DT); int size = w.save(note, sizeof note); if (!size || !v.load(note, size)) { printf("%s: not saved or not read\n", id); return 1; }
      const Creature *o = v.creatures;
      for (const Creature &c : w.creatures) if (c.used && c.alive && !c.guest && !c.leaving) {
        if (!o->used || !same(c.g, o->g) || fabsf(c.stage() - o->stage()) > .0001f || fabsf(c.len - o->len) > .05f || fabsf(c.energy - o->energy) > .001f || fabsf(clampf(c.x, -roam, wide + roam) - o->x) > .2f || fabsf(clampf(c.y, -roam, high + roam) - o->y) > .2f) { printf("%s, a life of %g: an animal came back as another (%s %g long at %g of its life, then %s %g long at %g)\n", id, life, c.sp().id, c.len, c.stage(), o->used ? o->sp().id : "nobody", o->len, o->used ? o->stage() : 0); return 1; }
        o++; animals++;
      }
      if (o == v.creatures || v.total() != (int)(o - v.creatures)) { printf("%s: %d animals came back, %d were saved\n", id, v.total(), (int)(o - v.creatures)); return 1; }
      // a pool of eggs: they come back with what they hand on, and ripen by the clock while the panel is off
      p.area(i); p.eggs(); for (int k = 0; k < 300; k++) p.step(DT); const float wait = w.nextEgg(); const int before = laid(w); int alive = 0; for (const Creature &c : w.creatures) alive += c.used && c.alive && !c.guest && !c.leaving; size = w.save(note, sizeof note);
      if (wait <= 0 || !before || !size || !v.load(note, size) || !v.closed || laid(v) != before || v.total() != alive) { printf("%s, a life of %g: the eggs did not come back (%d of %d, the next in %g s)\n", id, life, laid(v), before, wait); return 1; }
      const Egg *q = v.eggs; for (const Egg &e : w.eggs) if (e.used) { if (!same(e.g, q->g) || fabsf(e.t / e.hatch - q->t / q->hatch) > .0001f) { printf("%s, a life of %g: an egg came back as another\n", id, life); return 1; } q++; }
      if (fabsf(v.nextEgg() - wait) > wait * .002f + .1f) { printf("%s, a life of %g: the next egg needed %g s and after the restart %g s\n", id, life, wait, v.nextEgg()); return 1; }
      // In long lives everything gets older only now and then (lived in pool.h): a ripe egg hatches within this many steps. An egg that drifts in meanwhile (newcomers)
      // is new and cannot hatch that soon, so there may be more eggs afterwards than were saved, and never more births.
      const int soon = (int)(.03f * life / DT) + 2;
      if (wait * .5f > soon * DT + 2) { v.ripen(wait * .5f); const int born = v.stats.births; for (int k = 0; k < soon; k++) v.step(DT); if (v.stats.births != born || laid(v) < before) { printf("%s, a life of %g: off for %g s of the %g s the next egg needs, and it hatched\n", id, life, wait * .5f, wait); return 1; } v.load(note, size); }
      v.ripen(v.nextEgg() + 1); int born = v.stats.births; for (int k = 0; k < soon; k++) v.step(DT); if (v.stats.births <= born || laid(v) < before - (v.stats.births - born)) { printf("%s, a life of %g: off for the %g s the next egg needs, and %d hatched, %d eggs are gone\n", id, life, wait, v.stats.births - born, before - laid(v)); return 1; }
      // off for a year: every egg is ripe and none is lost
      v.load(note, size); v.ripen(86400.f * 365); born = v.stats.births; for (const Egg &e : v.eggs) if (e.used && !(e.t <= e.hatch)) { printf("%s: an egg is riper than ripe\n", id); return 1; }
      for (int k = 0; k < soon; k++) v.step(DT); if (v.stats.births - born != before) { printf("%s, a life of %g: after a year off %d of %d eggs hatched\n", id, life, v.stats.births - born, before); return 1; }
      eggs += before;
    }
    p.set(usual); printf("restart: %d animals and %d eggs came back as they were\n", animals, eggs);
  } else if (!strcmp(a[1], "board") && n == 3) { // what a board of this size has to do: every area for so many minutes with a picture for every step, what it costs, and that no memory is taken after the start
    const int steps = atof(a[2]) * 60 * 30; double step = 0, picture = 0, worst = 0; int fewest = 99; const size_t start = taken(); uint32_t sum = 0;
    for (int i = 0; i < areas; i++) { p.area(i); int animals = 0; double least = 1e9; for (int k = 0; k < steps; k++) { auto t0 = std::chrono::steady_clock::now(); p.step(DT); const double s = us(t0); t0 = std::chrono::steady_clock::now(); const uint8_t *px = p.picture(); const double d = us(t0); step += s; picture += d; if (d < least) least = d; sum += px[k % bytes]; if (k % 30 == 0) animals += w.total(); }
      animals /= steps / 30 ? steps / 30 : 1; if (animals < fewest) fewest = animals; if (least > worst) worst = least; }
    const long grew = (long)taken() - (long)start; const double all = (double)steps * areas;
    printf("board %dx%d, LEDs of %g units, pool %gx%g: needs %u bytes, took %u bytes (%u from the system), grew by %ld bytes while it ran, a step %.1f us, a picture %.1f us, the quickest picture of the slowest area %.1f us, fewest animals %d, sum %u\n", p.cols(), p.rows(), (double)size.unit, (double)wide, (double)high, (unsigned)Pool::needs(size), (unsigned)p.holds(), (unsigned)held, grew, step / all, picture / all, worst, fewest, (unsigned)sum);
    if (Pool::needs(size) != p.holds()) { puts("the pool took another amount of memory than it said it needs"); return 1; } if (grew > 0) { puts("memory was taken after the start"); return 1; } if (fewest < 3) { puts("an area is nearly empty"); return 1; }
  } else if (!strcmp(a[1], "time") && n == 2) { // how long a step and a picture take, for every area
    double steps = 0, pictures = 0;
    for (int i = 0; i < areas; i++) { p.seed(12345); p.area(i); for (int k = 0; k < 600; k++) p.step(DT); double st = 0, re = 0; uint32_t sum = 0;
      for (int k = 0; k < 6000; k++) { auto t0 = std::chrono::steady_clock::now(); p.step(DT); st += us(t0); t0 = std::chrono::steady_clock::now(); const uint8_t *px = p.picture(); re += us(t0); sum += px[k % bytes]; }
      printf("%-9s step %.1f us, picture %.1f us (%u)\n", Pool::areaId(i), st / 6000, re / 6000, (unsigned)sum); steps += st / 6000; pictures += re / 6000; }
    printf("all areas: step %.1f us, picture %.1f us\n", steps / areas, pictures / areas);
  } else { fprintf(stderr, "host [--size 64x64] frames <area> <start> <every> <count> <out> | survey <minutes> | board <minutes> | time\n"); return 1; }
}
