// Back to front, like src/render/scene.js: floor, floor animals, shadows, plants, food, eggs, swimmers, ripples, surface plants.
// Pixels are whole numbers throughout, because the Pico W has no floating-point hardware.
#include "canvas.h"
#include "pool.h"
#include <cstring>
#include "hot.h"
#include "floors.h"
bool floorStale = false;
void floorSized(Room &r) { floors::room(r); if (r.real()) floorStale = true; }
static inline uint8_t clip(int v) { return v > 255 ? 255 : v < 0 ? 0 : v; }
/** A soft dot of `d` LEDs across: a square, which is all that so few LEDs can show. From two LEDs across it is a disc that covers as much. */
static void dot(uint8_t *rgb, float x, float y, float d, const uint8_t *col, float alpha) {
  const unsigned C = COLS, R = ROWS; // kept here, as in paint() in canvas.cpp
  if (d >= 2) { const float r = d * .564f;
    for (int j = (int)floorf(y - r - .5f); j <= y + r + .5f; j++) for (int i = (int)floorf(x - r - .5f); i <= x + r + .5f; i++) {
      if ((unsigned)i >= C || (unsigned)j >= R) continue; const float in = r + .5f - len2(i + .5f - x, j + .5f - y); if (in <= 0) continue; const int a = (int)(fminf(1, in) * alpha * 256);
      uint8_t *o = rgb + (j * C + i) * BPP; for (int k = 0; k < 3; k++) o[k] = clip(o[k] + ((col[k] - o[k]) * a >> 8));
    }
    return;
  }
  const float l = x - d / 2, t = y - d / 2;
  for (int j = (int)floorf(t); j < t + d; j++) for (int i = (int)floorf(l); i < l + d; i++) {
    if ((unsigned)i >= C || (unsigned)j >= R) continue; const float w = fminf(i + 1, l + d) - fmaxf(i, l), h = fminf(j + 1, t + d) - fmaxf(j, t); const int a = (int)(w * h * alpha * 256);
    uint8_t *o = rgb + (j * C + i) * BPP; for (int k = 0; k < 3; k++) o[k] = clip(o[k] + ((col[k] - o[k]) * a >> 8));
  }
}
/** The animal, and once more wherever it reaches across the seam of the loop (WRAP): its front is already in on one side while its tail is still going out on the other. */
template <class F> static void placesOf(const Creature &c, F draw) {
  draw(0, 0); if (!LOOP.x || c.loose) return; const float tail = c.len * 1.5f, near = fmaxf(c.len * .4f, c.width() * .8f), tx = c.x - c.ch * tail, ty = c.y - c.sh * tail;
  const float l = fminf(c.x, tx) - near, r = fmaxf(c.x, tx) + near, t = fminf(c.y, ty) - near, b = fmaxf(c.y, ty) + near; const bool x[3] = {r - LOOP.wide > 0, true, l + LOOP.wide < WIDE}, y[3] = {b - LOOP.high > 0, true, t + LOOP.high < HIGH};
  for (int i = 0; i < 3; i++) if (x[i]) for (int j = 0; j < 3; j++) if (y[j] && (i != 1 || j != 1)) draw((i - 1) * LOOP.wide / UNIT, (j - 1) * LOOP.high / UNIT);
}
/** glowing: only those, or only the others. By day there is no difference. */
void animals(const World &w, uint8_t *rgb, int z, bool dark, bool glowing) {
  const Area &a = *w.area;
#ifdef LIVE
  const float ahead = AHEAD; // seconds since the last step: the browser draws more often than it thinks
#else
  constexpr float ahead = 0;
#endif
  for (const Creature &c : w.creatures) {
    const Species &sp = c.sp(); if (!c.used || (dark ? sp.layer == FLOOR : sp.layer != z) || (!dark && (sp.glows && NIGHT > .1f) != glowing)) continue;
    const float o = (c.alive ? 1 : clampf(1 - (c.deadT - 3) / 5, 0, 1)) * (dark ? a.shadow * .9f : 1), off = dark ? (6 + c.len * .1f * sp.depth) / UNIT : 0;
    const float ax = ahead * c.vx / UNIT, ay = ahead * c.vy / UNIT;
    placesOf(c, [&](float x, float y) { partsDraw(rgb, c, a.look, w.time + ahead, off + ax + x, off * 1.3f + ay + y, (int)(o * 256), dark); });
  }
}
/** Fine dust in the air: silt that drifts past above everything. Each speck's place follows from the time, so none are kept. */
static void silt(const World &w, uint8_t *rgb) {
  const int n = (int)(DUST * fminf(600, WIDE * HIGH / 1000)); static const uint8_t COLOR[2][3] = {{196, 168, 120}, {150, 124, 88}}; const float pull = 7 + 9 * w.area->current * (.25f + w.area->stream);
  for (int i = 0; i < n; i++) {
    const auto luck = [i](uint32_t k) { uint32_t h = (i * 2654435761u) ^ (k * 2246822519u); h ^= h >> 15; h *= 3266489917u; h ^= h >> 13; return (h & 0xffff) / 65536.f; };
    const float far = .5f + luck(3); const auto wrap = [](float v, float most) { v = fmodf(v, most); return v < 0 ? v + most : v; };
    const float x = wrap(luck(1) * WIDE + w.time * pull * far, WIDE + 20) - 10, y = wrap(luck(2) * HIGH + w.time * 3 * (luck(4) - .3f), HIGH + 20) - 10 + 7 * sinf(w.time * .5f * far + i);
    dot(rgb, x / UNIT, y / UNIT, fmaxf(1, (2.4f + 3.6f * luck(5)) / UNIT), COLOR[i & 1], .4f + .45f * luck(6));
  }
}
/** Plankton that lights up at night, most where something swims by. */
static void sparkle(const World &w, uint8_t *rgb) {
  static const uint8_t BLUE[3] = {90, 235, 255}; if (NIGHT <= .1f) return; int i = 0;
  for (const FoodBit &b : w.foods) if (i++, b.used && b.type == FOOD_plankton) {
    float stir = 0; for (const Creature &c : w.creatures) if (c.used && c.alive) { const float dx = wayX(c.x - b.x), dy = wayY(c.y - b.y), near = 1 - (dx * dx + dy * dy) / 3600; if (near > 0) stir = fmaxf(stir, near * clampf(c.speed / 40, .2f, 1)); }
    const float shine = .18f + .12f * sinf(w.time * 1.3f + i * 2.1f) + .7f * stir; dot(rgb, b.x / UNIT, b.y / UNIT, fmaxf(1, 3.2f / UNIT), BLUE, fminf(1, shine * NIGHT));
  }
}
static void box(uint8_t *rgb, int x, int y, int w, int h, int gray, int alpha) {
  for (int j = y < 0 ? 0 : y; j < y + h && j < ROWS; j++) for (int i = x < 0 ? 0 : x; i < x + w && i < COLS; i++) { uint8_t *o = rgb + (j * COLS + i) * BPP; for (int k = 0; k < 3; k++) o[k] = (uint8_t)(o[k] + ((gray - o[k]) * alpha >> 8)); }
}
/** A name on a dark strip along the bottom; one that is too wide slides to its end and back. A dot of a letter is one LED, and more of them where LEDs
 *  are fine, so that the letters stay about a twenty-fifth of the picture high at least. */
static void label(uint8_t *rgb, const char *name, float t, float lasts, float show) {
  const auto glyph = [](char c) -> const Glyph & { return FONT[c >= 32 && c < 91 ? c - 32 : 0]; }; const int LEAST = COLS < ROWS ? COLS : ROWS, SIZE = LEAST < 256 ? 1 : LEAST / 128; int wide = -1; for (const char *s = name; *s; s++) wide += glyph(*s).w + 1; wide *= SIZE;
  const int over = wide - (COLS - 2); const float slide = fmaxf(.5f, fminf(over / (5.f * SIZE), fmaxf(1, lasts - 2.4f))), at = fmodf(t, 2 * (slide + 1.2f)), far = clampf(fminf((at - 1.2f) / slide, (2 * slide + 2.4f - at) / slide), 0, 1);
  int x = over <= 0 ? (COLS - wide) / 2 : 1 - (int)(over * far + .5f); const int y = ROWS - 6 * SIZE; box(rgb, 0, ROWS - 7 * SIZE, COLS, 7 * SIZE, 4, (int)(show * 184));
  for (const char *s = name; *s; s++) { const Glyph &g = glyph(*s); for (int j = 0; j < 5; j++) for (int i = 0; i < g.w; i++) if (g.row[j] >> (g.w - 1 - i) & 1) box(rgb, x + i * SIZE, y + j * SIZE, SIZE, SIZE, 255, (int)(show * 256)); x += (g.w + 1) * SIZE; }
}
/** Above everything and in its own light: the animal that is named now (names.js). */
static void naming(const World &w, uint8_t *rgb) {
  if (!w.named) return; const float lasts = NAME_FOR > 0 ? NAME_FOR : RULE_names.lasts, show = clampf(fminf(w.namedFor * 2, (lasts - w.namedFor) * 2), 0, 1);
#ifdef LIVE
  const float ahead = AHEAD;
#else
  constexpr float ahead = 0;
#endif
  for (const Creature &c : w.creatures) if (c.used && c.alive && c.id == w.named) placesOf(c, [&](float x, float y) { partsDraw(rgb, c, w.area->look, w.time + ahead, ahead * c.vx / UNIT + x, ahead * c.vy / UNIT + y, (int)(show * 235), true, true); });
  label(rgb, SPECIES[w.namedAs].name, w.namedFor, lasts, show);
}
/** How bright the light on everything is, in 1/256, from the air, the night and the time of year. Returns the least of the three. */
static int lightNow(const World &w, int *light) {
  const float cold = fmaxf(0, -WARMTH), hot = fmaxf(0, WARMTH); static const float COLD[3] = {150, 192, 255}, HOT[3] = {255, 212, 138}, STALE[3] = {206, 204, 168}, SMOKE[3] = {226, 200, 160}, MOON[3] = {92, 112, 184}, SNOW[3] = {196, 218, 255}, SUN[3] = {255, 246, 218}, BLOOM[3] = {240, 255, 232}, LEAF[3] = {255, 222, 178}; int least = 256; const float su = summer(), sp = spring();
  const Paint paint = LOOKS[w.area->look].paint; const float night = fmaxf(0, NIGHT) * (paint == PAINT_neon || paint == PAINT_deep ? .35f : 1); // where everything glows anyway, night changes little
  for (int k = 0; k < 3; k++) { const auto mix = [k](const float *to, float by) { return 1 + (to[k] / 255 - 1) * by; }; light[k] = (int)(256 * mix(COLD, cold) * mix(HOT, hot) * mix(STALE, AIRQ) * mix(SMOKE, DUST) * mix(MOON, night) * mix(su < 0 ? SNOW : SUN, fabsf(su)) * mix(sp < 0 ? LEAF : BLOOM, fabsf(sp))); if (light[k] < least) least = light[k]; } return least;
}
/** Where the light on the floor is in its loop, which plays forwards and back: 0 .. LOOP_FRAMES - 1. */
static float loopAt(float time) { const int last = LOOP_FRAMES - 1; float at = fmodf(time, LOOP_SECONDS * 2) / LOOP_SECONDS * last; if (at > last) at = 2 * last - at; return at; }
/** The floor is painted here too (floors.h). */
void render(const World &w, uint8_t *rgb) {
  const Area &a = *w.area; const Look &look = LOOKS[a.look];
  const int last = LOOP_FRAMES - 1; const float at = loopAt(w.time);
  // cold water is bluer, warm water greener, stale water murky: a haze over the painted floor and its light
  const float cold = fmaxf(0, -WARMTH), hot = fmaxf(0, WARMTH), veil = fminf(.8f, .45f * (cold + hot) + .5f * AIRQ); int keep = 256, add[3] = {};
  if (veil > .01f) { keep = (int)(256 * (1 - veil)); const float s = cold * .45f, g = hot * .45f, m = AIRQ * .5f, n = veil / (s + g + m) * 256 * .6f; add[0] = (int)((8 * s + 96 * g + 70 * m) * n); add[1] = (int)((34 * s + 84 * g + 70 * m) * n); add[2] = (int)((110 * s + 22 * g + 50 * m) * n); }
  drawFloor(a.paint, 10 + at * LOOP_SECONDS / last, rgb, keep, add);
  animals(w, rgb, FLOOR, false); if (a.shadow > 0) animals(w, rgb, 0, true); plantsDraw(w, rgb, false);
  for (const FoodBit &b : w.foods) if (b.used) { const Food &d = FOODS[b.type]; const float r = fmaxf(b.r, UNIT * .6f) * clampf(fminf(b.age * 2, (b.life - b.age) / 3), 0, 1) / UNIT; dot(rgb, b.x / UNIT, b.y / UNIT, d.round ? r * 1.77f : r, look.foods[b.type], d.alpha); }
  for (const Egg &e : w.eggs) if (e.used) dot(rgb, e.x / UNIT, e.y / UNIT, fmaxf(.97f, 3.4f / UNIT), look.egg, look.eggAlpha);
  animals(w, rgb, WATER, false); animals(w, rgb, SURFACE, false);
  const float ring = fmaxf(1, 2 / UNIT); // a ripple is brightest on its ring and gone this many LEDs from it: one LED, or two units where LEDs are finer than that
  const int C = COLS; for (const Ripple &r : w.ripples) if (r.a > .02f) { const float cx = r.x / UNIT, cy = r.y / UNIT, far = r.r / UNIT + ring; const int x0 = clampi((int)floorf(cx - far), 0, COLS), x1 = clampi((int)ceilf(cx + far), 0, COLS), y0 = clampi((int)floorf(cy - far), 0, ROWS), y1 = clampi((int)ceilf(cy + far), 0, ROWS);
    for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) { const float d = 1 - fabsf(len2(x + .5f - cx, y + .5f - cy) - r.r / UNIT) / ring; if (d > 0) { const int k = (int)(d * r.a * .45f * 256); uint8_t *o = rgb + (y * C + x) * BPP; for (int i = 0; i < 3; i++) o[i] = clip(o[i] + ((a.ripple[i] - o[i]) * k >> 8)); } }
  }
  plantsDraw(w, rgb, true);
  silt(w, rgb); int light[3]; const int least = lightNow(w, light);
  if (least < 253) for (int i = 0, n = COLS * ROWS * BPP; i < n; i += BPP) for (int k = 0; k < 3; k++) rgb[i + k] = (uint8_t)(rgb[i + k] * light[k] >> 8);
  sparkle(w, rgb); if (NIGHT > .1f) for (int z = 0; z < 3; z++) animals(w, rgb, z, false, true); // these make their own light
  naming(w, rgb);
}
