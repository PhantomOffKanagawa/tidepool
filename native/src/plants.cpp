#include "plants.h"
#include "kit.h"
#include "hot.h"
#include <cstdlib>
#include <cstring>
namespace {
enum Kind : uint8_t { STEM, LEAVES, BUDS, BLADES, ARMS, BRANCHES, DISC, FLOWER, SCATTER }; // the order of PARTS in flora.js
enum Air : uint8_t { STEADY, DRIES, BLEACHES, MELTS };
/** 0..1, always the same for the same plant and question. */
float dice(uint32_t plant, uint32_t question) { uint32_t h = plant * 0x9E3779B1u ^ question * 0x85EBCA77u; h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 13; h *= 0x297A2D39u; h ^= h >> 16; return (h >> 8) * (1.f / 16777216); }
float dice(uint32_t plant, uint32_t question, float a, float b) { return a + dice(plant, question) * (b - a); }

/** Reads the numbers of one part, in the order of its fields. */
struct Reader {
  const int16_t *v; uint32_t id, asked;
  float num(float scale = 1) { const float a = v[0], b = v[1]; v += 2; return (a == b ? a : dice(id, ++asked, a, b)) / scale; }
  const int16_t *color() { const int16_t *c = v; v += 3; return c; }
};
struct Tint { float hue, gray, dry; };
void toRgb(uint8_t *out, const int16_t *hsl, const Tint &t, float lighter = 0) { // as the browser's hsl() with its "vivid" filter
  float h = hsl[0] + t.hue - t.dry * 40, s = hsl[1] * (1 - t.dry * .4f) * (1 - .85f * t.gray) * .01f, l = clampf(hsl[2] + lighter + (88 - hsl[2]) * t.gray, 0, 100) * .01f, v[3]; h -= floorf(h / 360) * 360; s = clampf(s, 0, 1);
  const float a = s * fminf(l, 1 - l); for (int i = 0; i < 3; i++) { float k = (i == 0 ? 0 : i == 1 ? 8 : 4) + h / 30; if (k >= 12) k -= 12; v[i] = l - a * clampf(fminf(k - 3, 9 - k), -1, 1); }
  const float m = .213f * v[0] + .715f * v[1] + .072f * v[2]; for (int i = 0; i < 3; i++) out[i] = (uint8_t)(clampf(VIVID ? (clampf(m + (v[i] - m) * 1.45f, 0, 1) - .5f) * 1.12f + .5f : v[i], 0, 1) * 255);
}
int led(float units) { return (int)(units * PER_UNIT); }
int wide(float units) { const int h = led(units) / 2; return h > THIN ? h : THIN; }

struct Artist {
  const World &w; uint8_t *rgba; int i; const Sprig &s; float time; Tint tint; bool ink; Pt at; int shade = 256; /* less: only its shadow */ bool flat = false; /* straight onto the picture instead of a layer */ Pt stem[29]; int joints = 0;
  void put(const uint8_t *c, int alpha) { if (shade < 256) return; if (ink) alpha = alpha * 5 / 8; if (flat) paint(rgba, part, c, alpha); else paint4(rgba, part, c, alpha); part.clear(); }
  /** What floats keeps most of its size in dry air, as src/content/plantTypes/pad.js. */
  float afloat() const { return .6f + .4f * fminf(1.5f, s.grow / .78f); }
  float sway(float speed, float phase) const { return sn(turns(time * speed + phase)); }

  void drawStem(Reader r) {
    const float n = r.num(), seg = r.num(16) * fmaxf(1, s.grow), width = r.num(64), curl = r.num(4096); const int16_t *c = r.color(); const float all = fmaxf(3, roundf(n)), shown = fmaxf(1.5f, (all - 1) * fminf(1, s.grow));
    // joints no closer than an LED: more of them don't show
    const int m = clampi((int)ceilf(shown * seg / fmaxf(seg, UNIT)), 2, 28); const float step = shown / m, rest = dice(i, 1, 0, TAU_F), lazy = dice(i, 2, .5f, 1), phase = dice(i, 3, 0, 100);
    float x = 0, y = 0; stem[0] = at; joints = m + 1;
    for (int k = 1; k <= m; k++) {
      const float t = k * step / all, a = rest + curl * k * step + sway(.45f * lazy, phase - t) * .3f * t, dx = cosf(a) + (s.bx + s.px) * t * 2, dy = sinf(a) + (s.by + s.py) * t * 2, l = seg * step / (len2(dx, dy) + .01f);
      x += dx * l; y += dy * l; stem[k] = {at.x + led(x), at.y + led(y)};
    }
    uint8_t col[3]; const int mid = m / 2 + 1, h = wide(width); toRgb(col, c, tint); part.stroke(stem, mid + 1 < joints ? mid + 1 : joints, h, false); put(col, 243);
    if (mid < m) { toRgb(col, c, tint, c[2] < 10 ? 0 : 8); part.stroke(stem + mid, joints - mid, more(h * 3 / 5, THIN), false); put(col, 243); }
  }
  void drawLeaves(Reader r) {
    const float size = r.num(16), width = r.num(64), turn = r.num(4096); const bool pairs = r.num() >= .5f; const int16_t *c = r.color(); if (ink || size < UNIT * 1.8f) return; // a leaf shorter than that only smears the stem
    for (int k = 1; k < joints; k++) for (int side = pairs ? -1 : k % 2 * 2 - 1; side <= 1; side += 2) {
      const int a = iatan2(stem[k].y - stem[k - 1].y, stem[k].x - stem[k - 1].x) + brads(side * turn + sn(brads(k + i)) * .2f); const int l = led(size * (1 - .35f * k / joints) * (.6f + .4f * s.grow)); line(go(stem[k], a, l * 3 / 20), go(stem[k], a, l * 19 / 20), led(width) / 2); if (!pairs) break;
    }
    uint8_t col[3]; toRgb(col, c, tint); put(col, 243);
  }
  void drawBuds(Reader r) {
    const int n = (int)roundf(r.num()); const float size = r.num(64); uint8_t col[3]; toRgb(col, r.color(), {0, 0, 0}, 10); if (s.grow < .3f) return; const int rr = more(led(size), LED / 2), gap = more(1, (joints - 1) / (n + 1));
    for (int k = 0; k < n; k++) { const int j = joints - 1 - k * gap; if (j < 1) break; const int tw = (int)((.75f + .25f * sway(2, i + k * 1.7f)) * 256); const Pt p = {stem[j].x + (k ? k % 2 ? rr : -rr : 0), stem[j].y}; part.ellipse(p.x, p.y, rr * 2, rr * 2, 0); put(col, tw / 5); part.ellipse(p.x, p.y, rr, rr, 0); put(col, tw * 9 / 10); }
  }
  void drawBlades(Reader r) {
    const float size = r.num(16), count = r.num(), lng = r.num(16) * (.3f + .7f * s.grow), width = r.num(64), wave = r.num(256); const int16_t *c = r.color(), *t = r.color(); const float glow = r.num(256); uint8_t col[3], tip[3];
    toRgb(col, c, tint, -12); const int R = led(size), k = (int)(fminf(1, s.grow) * 70); if (!ink) for (int q = 3; q > 0; q--) { part.ellipse(at.x, at.y, R * q / 3, R * q / 3, 0); put(col, k); } // the ground, darker toward the middle
    // as many blades as still read as blades on these LEDs
    const int n = clampi((int)fminf(count, size * size * 3 / (UNIT * UNIT)), 4, 80); const int lean = iatan2((int)((s.by + s.py) * 4096), (int)((s.bx + s.px) * 4096)); const float bent = clampf(len2(s.bx + s.px, s.by + s.py) * 2, .35f, 1.2f);
    Pt ends[80]; toRgb(tip, t, tint);
    for (int shade = 0; shade < 3; shade++) {
      for (int q = shade; q < n; q += 3) {
        const int a = (int)(dice(i, 100 + q) * TURN); const float d = sqrtf(dice(i, 200 + q)) * size, x = cs(a) * d, y = sn(a) * d * .8f, v = sway(1.1f, i - (x + y) * .035f), l = lng * dice(i, 300 + q, .7f, 1.2f) * (1 - .35f * d / size) * (.45f + .55f * bent + .2f * v * wave);
        const Pt p = {at.x + led(x), at.y + led(y)}; ends[q] = go(p, lean + brads(dice(i, 400 + q, -.5f, .5f) + v * .35f * wave), led(l)); line(p, ends[q], led(width) / 2);
      }
      toRgb(col, c, tint, shade * 7 - 5); put(col, 230);
    }
    if (ink) return; const int rr = more(led(width * .6f), LED * 3 / 8);
    if (glow > 0) { for (int q = 0; q < n; q += 2) part.ellipse(ends[q].x, ends[q].y, rr * 2, rr * 2, 0); put(tip, (int)(glow * 64)); }
    for (int q = 0; q < n; q += 2) part.ellipse(ends[q].x, ends[q].y, rr, rr, 0); put(tip, glow > 0 ? 218 : 150);
  }
  void drawArms(Reader r) {
    const float size = r.num(16) * (.4f + .6f * s.grow), count = r.num(), width = r.num(64), wave = r.num(256); const int16_t *c = r.color(), *t = r.color(), *m = r.color(); const float glow = r.num(256); (void)m; uint8_t col[3], tip[3]; toRgb(tip, t, tint);
    if (!ink && glow > 0) for (int q = 3; q > 0; q--) { const int R = led(size * 1.9f * q / 3); part.ellipse(at.x, at.y, R, R, 0); put(tip, (int)(glow * 30)); }
    const int n = clampi((int)fminf(count, size * 5 / UNIT + 4), 4, 30);
    for (int out = 1; out >= 0; out--) {
      for (int k = 0; k < n; k++) if ((k % 3 != 0) == out) { const float a = k * TAU_F / n + dice(i, 100 + k, -.15f, .15f) + sway(.9f, dice(i, 200 + k) * 6) * .16f * wave, l = size * (out ? 1 : .6f) * dice(i, 300 + k, .85f, 1.1f), lx = (s.bx + s.px) * l * 1.6f, ly = (s.by + s.py) * l * 1.6f; const Pt arm[2] = {at, {at.x + led(cosf(a) * l + lx), at.y + led(sinf(a) * l + ly)}}; part.stroke(arm, 2, wide(width), false); }
      toRgb(col, c, tint, out ? -7 : 5); put(col, 256);
    }
    if (!ink) { const int R = led(size) / 2; part.ellipse(at.x, at.y, R, R, 0); put(tip, 256); } // on LEDs: a bright middle in a soft ring
  }
  void fork(Pt from, float a, float l, int level, int last, bool round, uint32_t &q, Pt (*ends), int &n, int half) {
    const Pt to = {from.x + led(cosf(a) * l), from.y + led(sinf(a) * l)}; line(from, to, half); if (level == last) { if (n < 64) ends[n++] = to; return; }
    for (int k = -1; k <= 1; k += 2) { const float turn = round ? dice(i, ++q, .3f, .55f) : dice(i, ++q, .2f, .38f), b = a + k * turn + dice(i, ++q, -.12f, .12f), m = l * dice(i, ++q, .62f, .82f); fork(to, b, m, level + 1, last, round, q, ends, n, half * 3 / 4); }
  }
  void drawBranches(Reader r) {
    const float size = r.num(16) * (.3f + .7f * s.grow), spread = r.num(4096); const int arms = clampi((int)roundf(r.num()), 2, 14); int forks = clampi((int)roundf(r.num()), 1, 4); const float width = r.num(64) * (.3f + .7f * s.grow), sways = r.num(4096); const int16_t *c = r.color(), *t = r.color(); const float glow = r.num(256);
    float reach = 0; for (int k = 0; k < forks; k++) reach += powf(.72f, k); while (forks > 1 && size / reach * powf(.72f, forks - 1) < UNIT * .7f) forks--; // twigs shorter than an LED don't show
    const bool round = spread > 5.5f; const float rot = dice(i, 1, 0, TAU_F) + sway(.6f, i) * sways; uint32_t q = 100; Pt ends[64]; int n = 0; uint8_t col[3], tip[3];
    for (int k = 0; k < arms; k++) fork(at, rot + (round ? k * TAU_F / arms + dice(i, 20 + k, -.15f, .15f) : ((k + .5f) / arms - .5f) * spread), size / reach * dice(i, 40 + k, .85f, 1.1f), 0, forks - 1, round, q, ends, n, led(width) / 2);
    toRgb(col, c, tint); toRgb(tip, t, tint); put(col, 256); if (ink) return; const int R = more(led(width) / 3, LED * 3 / 8);
    if (glow > 0) { for (int k = 0; k < n; k++) part.ellipse(ends[k].x, ends[k].y, R * 2, R * 2, 0); put(tip, (int)(glow * 56)); }
    for (int k = 0; k < n; k++) part.ellipse(ends[k].x, ends[k].y, R, R, 0); put(tip, 180);
  }
  void drawDisc(Reader r) {
    const float own = r.num(16), corners = r.num(), rough = r.num(4096), notch = r.num(4096); const int rings = (int)roundf(r.num()); const int16_t *c = r.color(), *e = r.color(); const float glow = r.num(256), size = own * (1 - .65f * s.air * (FLORA[w.area->plants[i].kind][1] == MELTS)) * (corners >= 3 ? 1 : w.area->plants[i].surface ? afloat() : .3f + .7f * fminf(1.2f, s.grow));
    uint8_t col[3], rim[3]; toRgb(col, c, tint); toRgb(rim, e, tint); const int n = corners >= 3 ? clampi((int)roundf(corners), 3, 14) : 16, turn = brads(s.rot + dice(i, 1, 0, TAU_F)), gap = brads(notch); const bool cut = notch > .05f;
    if (!ink && glow > 0) for (int q = 3; q > 0; q--) { const int R = led(size * (.6f + .4f * q)); part.ellipse(at.x, at.y, R, R, 0); put(rim, (int)(glow * 36)); }
    Pt p[18]; const auto shape = [&](float k) { int m = 0; if (cut) p[m++] = at; for (int q = 0; q < n; q++) p[m++] = go(at, turn + (cut ? gap + (TURN - 2 * gap) / (n - 1) * q : TURN / n * q), led(size * k * (1 - rough * dice(i, 100 + q) * 2))); return m; };
    if (ink) { const int m = shape(1); part.stroke(p, m, THIN, true); put(col, 256); return; }
    part.fill(p, shape(1)); put(rim, 240); part.fill(p, shape(cut ? .93f : .84f)); put(col, 256); for (int q = 1; q <= rings; q++) { part.fill(p, shape(.84f - .27f * q)); toRgb(col, c, tint, 8.f * q); put(col, 256); }
  }
  void drawFlower(Reader r) {
    if (dice(i, 90) > r.num(256)) return; const float size = r.num(16) * afloat(); const int petals = clampi((int)roundf(r.num()), 4, 10); uint8_t col[3]; toRgb(col, r.color(), {0, 0, 0}); static const uint8_t heart[3] = {243, 200, 67}; const int R = led(size), a = brads(s.rot + dice(i, 1, 0, TAU_F)); const Pt mid = go(at, a, -R / 2);
    for (int k = 0; k < petals; k++) { const int b = a + TURN / petals * k; const Pt p = go(mid, b, R / 2); part.ellipse(p.x, p.y, R / 2, more(R / 5, THIN), b); } put(col, 243); if (!ink) { part.ellipse(mid.x, mid.y, more(R / 5, LED / 3), more(R / 5, LED / 3), 0); put(heart, 256); }
  }
  void drawScatter(Reader r) {
    const float k = .4f + .6f * s.grow, size = r.num(16) * k, count = r.num(), lng = r.num(16) * k, width = r.num(64) * k; const bool one = r.num(256) >= .5f; const int16_t *c = r.color(); uint8_t col[3]; const int n = clampi((int)fminf(count, size * size * 4 / (UNIT * UNIT)), 4, 60), turn = brads(s.rot + sway(.3f, i) * .05f);
    for (int shade = 0; shade < 3; shade++) {
      for (int q = shade; q < n; q += 3) { const int a = (int)(dice(i, 100 + q) * TURN), b = turn + (one ? brads(dice(i, 200 + q, -.35f, .35f)) : (int)(dice(i, 200 + q) * TURN)); const Pt p = go(at, a, led(sqrtf(dice(i, 300 + q)) * size * (one ? .6f : 1))); part.ellipse(p.x, p.y, more(led(lng * dice(i, 400 + q, .6f, 1.1f)) / 2, THIN), more(led(width) / 2, THIN), b); }
      toRgb(col, c, tint, shade * 6 - 6); put(col, 243);
    }
  }
  void draw() {
    const int16_t *v = FLORA[w.area->plants[i].kind]; const int parts = v[3]; v += 4;
    for (int k = 0; k < parts; k++, v += 2 + v[1]) { const Reader r{v + 2, (uint32_t)i, (uint32_t)k * 1000 + 5000}; switch (v[0]) { case STEM: drawStem(r); break; case LEAVES: drawLeaves(r); break; case BUDS: drawBuds(r); break; case BLADES: drawBlades(r); break; case ARMS: drawArms(r); break; case BRANCHES: drawBranches(r); break; case DISC: drawDisc(r); break; case FLOWER: drawFlower(r); break; case SCATTER: drawScatter(r); } }
  }
};
#ifdef LIVE
/** A plant is thought about only every fourth step, and the page draws more often than that. So it shows every plant on its way from where it
 *  was to where it is, a seventh of a second late. */
Sprig before[MOST_PLANTS]; uint32_t moved[MOST_PLANTS];
Sprig between(const World &w, int i) {
  const Sprig &a = before[i]; Sprig s = w.sprigs[i]; const float t = clampf(((float)((uint32_t)w.tick - moved[i]) + AHEAD * 30) / 4, 0, 1); const auto mix = [&](float Sprig::*v) { s.*v = a.*v + (s.*v - a.*v) * t; };
  for (float Sprig::*v : {&Sprig::x, &Sprig::y, &Sprig::rot, &Sprig::grow, &Sprig::bx, &Sprig::by, &Sprig::px, &Sprig::py, &Sprig::air}) mix(v); return s;
}
#endif
/** A shadow: every shape of the plant together, some way off. */
void drawOne(const World &w, int i, uint8_t *rgba, bool dark = false, bool flat = false) {
#ifdef LIVE
  const Sprig s = EXACT ? w.sprigs[i] : between(w, i); const float now = w.time + AHEAD;
#else
  const Sprig &s = w.sprigs[i]; const float now = w.time;
#endif
  if (s.grow < .05f) return; const int16_t *f = FLORA[w.area->plants[i].kind]; const float dry = f[1] == DRIES ? clampf(1 - GROWTH, -.4f, .85f) : 0;
  Artist a{w, rgba, i, s, now, {f[2] * dice(i, 4, -1, 1), f[1] == BLEACHES ? s.air : 0, dry}, LOOKS[w.area->look].paint == PAINT_ink, {led(s.x + (dark ? 22 : 0)), led(s.y + (dark ? 30 : 0))}, dark ? 0 : 256, flat}; part.clear(); a.draw(); if (dark) { static const uint8_t black[3] = {0, 8, 12}; paint4(rgba, part, black, (int)(w.area->shadow * 256)); part.clear(); }
}
} // namespace

/** How tall a plant gets in this air. */
static float wants(const Plant &p) { return GROWTH * (1 + .2f * summer()) * clampf((GROWTH - p.need) / .2f, 0, 1); }
/** In a young pool every plant comes up in its own time; a quarter of them are there from the start. The last one is grown when AGE is 1 (ripe() in src/engine/climate.js). */
static float ripe(int i) { const float from = fmaxf(0, dice(i, 6, -.2f, .6f)); return AGE >= 1 ? 1 : AGE < from ? 0 : clampf(.25f + (AGE - from) / .4f * .75f, 0, 1); }
void plantsStart(World &w, float most) {
  for (int i = 0; i < w.area->plantCount && i < w.sprigs.n; i++) { const Plant &p = w.area->plants[i]; Sprig &s = w.sprigs[i]; s = Sprig{}; s.x = p.x; s.y = p.y; s.vr = dice(i, 5, -.04f, .04f); s.grow = fminf(most, wants(p) * ripe(i));
#ifdef LIVE
    before[i] = s; moved[i] = w.tick;
#endif
  }
}
void plantsStep(World &w, float dt, float speed) { // a quarter of them each step
  dt *= 4; const float k = fminf(1, dt * 1.5f), fade = 1 - fminf(1, dt * 1.6f);
  for (int i = w.tick & 3; i < w.area->plantCount && i < w.sprigs.n; i += 4) {
    Sprig &s = w.sprigs[i]; const Plant &p = w.area->plants[i]; float fx, fy;
#ifdef LIVE
    before[i] = s; moved[i] = w.tick;
#endif
    w.flow(s.x, s.y, fx, fy); s.bx += (fx * .018f - s.bx) * k; s.by += (fy * .018f - s.by) * k; s.px *= fade; s.py *= fade;
    const float want = wants(p) * ripe(i); if (s.grow < .05f && want > .1f) s.grow = .05f; s.grow += (want - s.grow) * fminf(1, dt * speed * (w.closed && s.grow < want ? .006f : .08f) * (s.grow < want ? (1 - .7f * AIRQ) * (1 + .5f * WARMTH) * w.sys.nutrients : 1));
    const int how = FLORA[p.kind][1]; if (how >= BLEACHES) s.air += ((how == MELTS ? clampf((airNow.temp - 24) / 8, 0, 1) : clampf((airNow.temp - 29) / 5, 0, 1)) - s.air) * fminf(1, dt * .1f);
    if (p.surface) { // as src/content/plantTypes/_float.js
      const float m = 30; float tx = (fx - 9 * w.area->current * (.25f + w.area->stream)) * .35f, ty = fy * .35f; if (s.x < m) tx += (m - s.x) * .3f; else if (s.x > WIDE - m) tx -= (s.x - WIDE + m) * .3f; if (s.y < m) ty += (m - s.y) * .3f; else if (s.y > HIGH - m) ty -= (s.y - HIGH + m) * .3f;
      for (int j = 0; j < w.area->plantCount && j < w.sprigs.n; j++) if (j != i && w.area->plants[j].surface) { const float dx = s.x - w.sprigs[j].x, dy = s.y - w.sprigs[j].y, d = len2(dx, dy) + .1f; if (d < 60) { tx += dx / d * (60 - d) * .15f; ty += dy / d * (60 - d) * .15f; } }
      s.vx += (tx - s.vx) * dt * .8f; s.vy += (ty - s.vy) * dt * .8f; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt; continue;
    }
    const int qx = (int)s.x, qy = (int)s.y; // swimmers brush past
    for (const Creature &c : w.creatures) if (c.used && c.alive) { const int r = 34 + c.ql / 3, dx = wayX(qx - c.qx), dy = wayY(qy - c.qy); if (dx > r || dx < -r || dy > r || dy < -r) continue; const float d = len2(dx, dy) + 4; if (d < r) { const float push = (1 - d / r) * .5f; s.px += (dx / d * push - s.px) * .25f; s.py += (dy / d * push - s.py) * .25f; } }
  }
}
void plantsBite(World &w, int i, float much) { if (i < w.sprigs.n) w.sprigs[i].grow = fmaxf(.12f, w.sprigs[i].grow - much); }
void plantsTip(const World &w, int i, float &x, float &y) { const Plant &p = w.area->plants[i]; const Sprig &s = w.sprigs[i]; x = s.x + (p.tipX - p.x) * .9f; y = s.y + (p.tipY - p.y) * .9f; }

/* ---- layers: red, green, blue already multiplied by how much they cover, then that ---- */
static void over(uint8_t *out, const uint8_t *a, const uint8_t *b, int t) { // t 0..256 from a to b
  for (int i = 0, n = COLS * ROWS; i < n; i++, out += BPP, a += 4, b += 4) {
    const int al = a[3] + ((b[3] - a[3]) * t >> 8); if (!al) continue; const int keep = 256 - al - (al >> 7);
    for (int k = 0; k < 3; k++) { const int v = (out[k] * keep >> 8) + a[k] + ((b[k] - a[k]) * t >> 8); out[k] = v > 255 ? 255 : v; }
  }
}
/** Floor plants and the shadows of floating ones, or some of them: from plant `i` on, `count` at most. Returns where it stopped. */
static int floorPlants(const World &w, uint8_t *layer, int i, int count) {
  const int n = w.area->plantCount < w.sprigs.n ? w.area->plantCount : w.sprigs.n;
  if (!i && w.area->shadow > 0) for (int k = 0; k < n; k++) if (w.area->plants[k].surface) drawOne(w, k, layer, true);
  for (; i < n && count > 0; i++) if (!w.area->plants[i].surface) { drawOne(w, i, layer); count--; } return i;
}
static void floating(const World &w, uint8_t *rgb) { for (int i = 0; i < w.area->plantCount && i < w.sprigs.n; i++) if (w.area->plants[i].surface) drawOne(w, i, rgb, false, true); }
/** One layer as large as the picture, and where plants are slow to draw a second one for those that are coming. */
static uint8_t *shown;
#if POOL_SLOW
static uint8_t *coming;
void plantsSized(Room &r) { r.take(shown, (size_t)COLS * ROWS * 4); r.take(coming, (size_t)COLS * ROWS * 4); }
#else
void plantsSized(Room &r) { r.take(shown, (size_t)COLS * ROWS * 4); }
#endif
#ifdef LIVE
/** As host.cpp has them: all of them anew for every picture, on a layer as large as the picture is now. */
void plantsDraw(const World &w, uint8_t *rgb, bool surface) {
  if (surface) { floating(w, rgb); return; }
  uint8_t *const px = shown; floorPlants(w, px, 0, w.sprigs.n);
  for (int y = 0; y < ROWS; y++) { int *t = touched + y * 2; if (t[1] < t[0]) continue; uint8_t *a = px + (y * COLS + t[0]) * 4, *out = rgb + (y * COLS + t[0]) * BPP; // only where a plant is: laid over the picture, and cleared for the next one
    for (int x = t[0]; x <= t[1]; x++, out += BPP, a += 4) { const int al = a[3]; if (!al) continue; const int keep = 256 - al - (al >> 7); for (int k = 0; k < 3; k++) { const int v = (out[k] * keep >> 8) + a[k]; out[k] = v > 255 ? 255 : v; } }
    memset(px + (y * COLS + t[0]) * 4, 0, (t[1] - t[0] + 1) * 4); t[0] = COLS; t[1] = -1; }
}
#elif POOL_SLOW
/** Floor plants are slow, so a new layer of them is drawn bit by bit during HALF frames, and during the next HALF the one that shows turns into it.
 *  Only two layers: Wi-Fi needs the rest of the memory. */
constexpr int HALF = 10;
void plantsDraw(const World &w, uint8_t *rgb, bool surface) {
  if (surface) { floating(w, rgb); return; }
  static const char *of; static float time; static int frame, next; if (!w.area->plantCount) return; const int bytes = COLS * ROWS * 4;
  if (of != w.area->id || w.time < time) { of = w.area->id; frame = next = 0; memset(shown, 0, bytes); floorPlants(w, shown, 0, w.sprigs.n); memset(coming, 0, bytes); } time = w.time;
  if (frame < HALF) next = floorPlants(w, coming, next, frame == HALF - 1 ? w.sprigs.n : (w.area->plantCount + HALF - 1) / HALF);
  else { const int k = 256 / (2 * HALF - frame); uint8_t *__restrict to = shown; const uint8_t *__restrict from = coming; for (int i = 0; i < bytes; i++) to[i] = (uint8_t)(to[i] + ((from[i] - to[i]) * k >> 8)); }
  if (++frame == 2 * HALF) { frame = next = 0; memset(coming, 0, bytes); }
  over(rgb, shown, shown, 0);
}
#else
void plantsDraw(const World &w, uint8_t *rgb, bool surface) { if (surface) { floating(w, rgb); return; } memset(shown, 0, COLS * ROWS * 4); floorPlants(w, shown, 0, w.sprigs.n); over(rgb, shown, shown, 0); }
#endif
