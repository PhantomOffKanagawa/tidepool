#include "parts.h"
#include "kit.h"
#include "hot.h"
#include <cstdlib>
#include <new>

// Pose::f: which way it faces, how fast that turns, then two numbers for each driver: left and right, or a squeeze and its speed.
enum { FACE, SPIN, VALUES };
const Design *design(int s) { return (const Design *)SPECIES[s].build->design; }
static const Driver *drivers(const Design &d) { return (const Driver *)(&d + 1); }
static const Part *parts(const Design &d) { return (const Part *)(drivers(d) + d.driverN); }
template <class T> static const T &as(const int16_t *v) { return *(const T *)v; }
static float q8(int v) { return v * (1 / 256.f); }
static float q12(int v) { return v * (1 / 4096.f); }
static float driven(const Creature &c, uint8_t i, int side) { return i == 255 ? 0 : c.pose.f[VALUES + i * 2 + side]; }
/** Squeezes are the same on both sides. */
static float squeezed(const Creature &c, uint8_t i) { return driven(c, i, 0); }
static bool flees(const Creature &c, const Design &d) { return (d.flags & 2) && c.alive && c.fear > .3f; }

struct Vec { float f, l; };

/** What is worked out once for each design: the width at every joint of a spine, or how far in the beat of a wing reaches. */
static struct Made { const Design *of; Chain k; int16_t half[MAX_JOINTS], reach[MAX_JOINTS]; } made[MOST_SPECIES];
void forgetDesigns() { for (Made &m : made) m.of = nullptr; }
/** A smooth line through the points, from front to back, that never swings past them. */
static float through(const int16_t (*p)[2], int n, float x) {
  int i = 0; while (i < n - 2 && x < p[i + 1][0]) i++; const auto slope = [&](int j) { const float w = p[j][0] - p[j + 1][0]; return w > 0 ? (p[j + 1][1] - p[j][1]) / w : 0; };
  const auto tangent = [&](int j) { if (j < 1) return slope(0); if (j > n - 2) return slope(n - 2); const float a = slope(j - 1), b = slope(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const float w = p[i][0] - p[i + 1][0]; if (w <= 0) return p[i + 1][1]; const float u = clampf((p[i][0] - x) / w, 0, 1), v = u * u, q = v * u;
  return fmaxf(0, (2 * q - 3 * v + 1) * p[i][1] + (q - 2 * v + u) * w * tangent(i) + (3 * v - 2 * q) * p[i + 1][1] + (q - v) * w * tangent(i + 1));
}
static const Made &madeOf(const Design &d, int s) {
  Made &m = made[s]; if (m.of == &d) return m; m.of = &d; const Part &p = parts(d)[d.main]; m.k = Chain{};
  if (p.kind == PART_spine) {
    const V_spine &v = as<V_spine>(p.v); Chain &k = m.k; const int most = more(d.width, 1); k.n = (uint8_t)clampi(p.joints, 5, MAX_JOINTS); k.broad = q12(most); k.reach = m.reach; k.half = m.half; k.maxBeat = q12(v.most);
    k.amp = more(v.amp, 1); k.wave = v.wave; k.bend = v.bend; k.yaw = v.yaw; k.flex = v.flex / 16; const float loose = 1 - q12(v.stiff); k.stiff = (int)((1 - loose * loose) * 4096);
    for (int i = 0; i < k.n; i++) { const float t = i / (float)(k.n - 1); m.reach[i] = (int16_t)(4096 * (.08f + .92f * powf(t, 2.2f))); m.half[i] = (int16_t)(through(v.points, p.count, -4096 * t) * 4096 / most); }
    const auto share = [&](int n) { return (int16_t)clampi(n * 4096 / most, -32000, 32000); }; k.nose = share(v.points[0][0]); int from = v.points[0][1] ? 0 : 1;
    for (int i = from; i < p.count && v.points[i][0] > 0 && k.heads < 3; i++, k.heads++) { k.head[k.heads][0] = share(v.points[i][0]); k.head[k.heads][1] = share(v.points[i][1]); }
  } else if (p.kind == PART_wing) { const V_wing &v = as<V_wing>(p.v); for (int i = 0; i < p.count; i++) m.half[i] = (int16_t)(4096 * powf(clampf(v.points[i][1] / (float)more(d.width, 1), 0, 1), q12(v.inner))); }
  return m;
}
const Chain *designSpine(const Design &d, int s) { return parts(d)[d.main].kind == PART_spine ? &madeOf(d, s).k : nullptr; }
static void stance(const Creature &c, const V_legs &v, int i, int n, Vec &hip, Vec &foot) {
  const float L = c.len, k = i < n ? -1 : 1, t = i % n / (float)(n - 1), j = t * 2 - 1, r = L * q12(v.length) * c.g.tail * (c.alive ? .8f : .45f); const int a = (int)(j * v.fan) + v.lean;
  hip = {L * q12(v.hipFront) * (1 - t) + L * q12(v.hipBack) * t, k * L * c.g.wid * (q12(v.hipOut) - q12(v.hipTuck) * fabsf(j))}; foot = {hip.f - sn(a) * r, hip.l + k * cs(a) * r};
}

bool partsSame(const Design &d, const Design &e) {
  if (d.driverN != e.driverN || d.partN != e.partN || d.flags != e.flags || d.main != e.main) return false;
  const Part *p = parts(d), *q = parts(e); for (int i = 0; i < d.partN; i++) if (p[i].kind != q[i].kind || p[i].count != q[i].count || p[i].joints != q[i].joints || p[i].joint != q[i].joint || p[i].step != q[i].step) return false;
  return true;
}
#if !POOL_SLOW
void partsBonesOf(const Creature &c, void (*fn)(void *, const float (*)[2], int), void *to) {
  const Design &d = *design(c.species); float l[MAX_JOINTS][2]; const Pose &o = c.pose;
  if (const Chain *k = designSpine(d, c.species)) { for (int i = 0; i < k->n; i++) { l[i][0] = o.sk.p[i][0] / 4096.f; l[i][1] = o.sk.p[i][1] / 4096.f; } fn(to, l, k->n); return; }
  const float co = cosf(o.f[FACE]), si = sinf(o.f[FACE]);
  for (int i = 0; i < d.partN; i++) {
    const Part &p = parts(d)[i];
    if (p.kind == PART_chains) for (int j = 0; j < p.count; j++) { for (int k = 0; k < p.joints; k++) { const int16_t *q = o.p[p.joint + j * p.joints + k]; l[k][0] = c.x + q[0] / 64.f; l[k][1] = c.y + q[1] / 64.f; } fn(to, l, p.joints); }
    else if (p.kind == PART_legs) for (int j = 0; j < p.count * 2; j++) { Vec h, t; stance(c, as<V_legs>(p.v), j, p.count, h, t); const int16_t *q = o.p[p.joint + j]; l[0][0] = c.x + co * h.f - si * h.l; l[0][1] = c.y + si * h.f + co * h.l; l[1][0] = c.x + q[0] / 64.f; l[1][1] = c.y + q[1] / 64.f; fn(to, l, 2); }
  }
}
#endif

void partsCreate(Creature &c, const Design &d) {
  Pose &o = c.pose; o = Pose{}; o.x = q6(c.x); o.y = q6(c.y); o.f[FACE] = c.h - (d.flags & 1 ? d.sideways * (TAU_F / TURN) : 0); if (designSpine(d, c.species)) { chainCreate(c); return; } const int h = brads(c.h); const float co = cosf(o.f[FACE]), si = sinf(o.f[FACE]);
  for (int i = 0; i < LOOSE_JOINTS; i++) { o.p[i][0] = -icos(h) * (i % 8) >> 8; o.p[i][1] = -isin(h) * (i % 8) >> 8; } // any place behind it will do
  for (int i = 0; i < d.partN; i++) if (parts(d)[i].kind == PART_legs) { const Part &p = parts(d)[i]; for (int j = 0; j < p.count * 2; j++) { Vec a, b; stance(c, as<V_legs>(p.v), j, p.count, a, b); int16_t *q = o.p[p.joint + j], *v = o.v[p.joint + j]; q[0] = v[0] = q6(co * b.f - si * b.l); q[1] = v[1] = q6(si * b.f + co * b.l); o.s[p.step + j] = 4096; } }
}

float partsBeat(Creature &c, const Design &d, float time, float dt) {
  float *f = c.pose.f, push = 1; const float v = clampf(c.speed / c.g.speed, 0, 2), e = c.effort, hz = (q12(d.beat) + q12(d.beatSpeed) * v + q12(d.beatEffort) * e) * (1 - .4f * AIRQ), busy = clampf(.3f + v * .45f + e * .4f, 0, 1.2f); const bool flee = flees(c, d); const Chain *spine = designSpine(d, c.species);
  if (c.alive) c.phase += dt * (spine ? fminf(hz, spine->maxBeat * (1 - .4f * AIRQ)) : hz); c.phase -= floorf(c.phase);
  if (d.flags & 1) { // c.h is the way it goes; the body brings its nearer side round
    const float off = d.sideways * (TAU_F / TURN), most = q8(d.spin), a = angDiff(f[FACE], c.h - off), b = angDiff(f[FACE], c.h + off), want = flee ? angDiff(f[FACE], c.h + PI_F) : fabsf(a) < fabsf(b) ? a : b;
    f[SPIN] += ((c.alive ? clampf(want * 4, -most, most) * (flee ? 3 : clampf(.25f + v, 0, 1.5f)) : 0) - f[SPIN]) * dt * 8; f[FACE] = angDiff(0, f[FACE] + f[SPIN] * dt); if (flee) push = 1 + .9f * sn(turns(time * 16));
  } else { f[FACE] = c.h; f[SPIN] = c.turn; }
  for (int i = 0; i < d.driverN; i++) {
    const Driver &r = drivers(d)[i]; float *g = f + VALUES + i * 2; const bool pushes = d.pushBy == i; float row = 0;
    if (r.kind == DRIVER_pulse) { // springy: follows the muscle a moment later; only closing pushes water out
      const W_pulse &w = as<W_pulse>(r.v); const float soft = w.soft * .001f, want = c.alive ? pulse(c.phase, q12(w.quick)) : .77f, was = g[0];
      for (int j = 0; j < 2; j++) { g[1] += ((want - g[0]) / (soft * soft) - g[1] * 1.5f / soft) * dt / 2; g[0] = clampf(g[0] + g[1] * dt / 2, -.8f, 2.5f); }
      if (pushes) push *= !c.alive ? 0 : c.thrust > 0 ? q8(d.pushBase) + clampf((g[0] - was) / dt / (hz * 2 + .05f) * q8(d.pushGain), -.15f, 5) : .2f; continue;
    }
    for (int k = 0; k < 2; k++) {
      float want = 0; int soft = 100;
      switch (r.kind) {
        case DRIVER_wave: { const W_wave &w = as<W_wave>(r.v); const int a = (int)(c.phase * TURN) * (w.times >> 12) + (w.offset + k * w.split) * 16; soft = w.soft; want = sn(a) * (1 - q12(w.grow) * (1 - busy)); row = sn(a * 2); break; }
        case DRIVER_row: { const W_row &w = as<W_row>(r.v); float u = c.phase + q12(w.offset) + k * q12(w.split); u -= floorf(u); const float power = q12(w.power); const bool down = u < power; const int a = (int)((down ? u / power : (u - power) / (1 - power)) * (TURN / 2));
          soft = w.soft; want = (down ? -cs(a) : cs(a)) * (1 - q12(w.grow) * (1 - busy)) * (1 - c.turn * (k ? 1 : -1) * q12(w.steer)); if (down) row += sn(a) * (PI_F / 4) / power; break; }
        case DRIVER_turn: soft = as<W_turn>(r.v).soft; want = f[SPIN]; break;
        case DRIVER_sway: { const W_sway &w = as<W_sway>(r.v); soft = w.soft; want = sn(turns((time * q12(w.rate) + q12(w.offset) + k * q12(w.split)) * TAU_F + c.seed)); break; }
        case DRIVER_mood: { const W_mood &w = as<W_mood>(r.v); soft = w.soft; want = q12(c.mode == HUNT ? w.hunt : c.mode == FEED ? w.feed : w.rest) + q12(w.sway) * sn(turns(time * .7f + c.seed)); break; }
        case DRIVER_pace: { const W_pace &w = as<W_pace>(r.v); soft = w.soft; want = clampf(q12(w.rest) + q12(w.speed) * v + q12(w.effort) * e, 0, 1); break; }
        default: break;
      }
      g[k] += ((c.alive ? want : 0) - g[k]) * fminf(1, dt * 1000 / soft);
    }
    if (pushes && c.thrust > 0) push *= q8(d.pushBase) + q8(d.pushGain) * row;
  }
  const Part &p = parts(d)[d.main]; if (p.kind == PART_wing) { // every point of the edge eases toward the wave passing under it; being soft, fast beats come out smaller
    const V_wing &w = as<V_wing>(p.v); const int n = p.count; int16_t *z = c.pose.s + p.step, &amp = z[n * 2], &roll = z[n * 2 + 1]; const int16_t *out = madeOf(d, c.species).half;
    amp += (int)(((c.alive ? clampf(.08f + v * .55f + e * .6f, 0, 1.15f) : 0) * 4096 - amp) * dt * 2.5f); roll += (int)((clampf(c.turn, -2, 2) * w.bank - roll) * dt * 4);
    const int soft = (int)(ease(dt, w.lag * .001f) * 4096), lift = (w.lift * amp >> 12) * 5 / 4, at = (int)(c.phase * TURN), front = w.points[0][0], span = more(front - w.points[n - 1][0], 1);
    for (int i = 0; i < n; i++) { const int up = c.alive ? lift * isin(at - (int)((int64_t)w.waves * 16 * (front - w.points[i][0]) / span)) >> 14 : -1024; for (int k = 0; k < 2; k++) { int16_t &q = z[i + k * n]; q += (clampi(out[i] * (up + (k ? roll : -roll)) >> 12, -4096, 4096) - q) * soft >> 12; } }
  }
  return push;
}
Glide partsGlide(const Design &d) { return {q8(d.along), q8(d.side), q8(d.carry)}; }

void partsFollow(Creature &c, const Design &d, float time, float fx, float fy, float dt) {
  if (designSpine(d, c.species)) { const float k = q8(d.carry); chainStep(c, fx * k, fy * k, dt); return; }
  Pose &o = c.pose; const float L = c.len; const int nx = q6(c.x), ny = q6(c.y), dx = nx - o.x, dy = ny - o.y, face = brads(o.f[FACE]), L6 = q6(L); o.x = nx; o.y = ny; const float co = cs(face), si = sn(face);
  for (int i = 0; i < d.partN; i++) {
    const Part &p = parts(d)[i];
    if (p.kind == PART_chains) {
      const V_chains &v = as<V_chains>(p.v); const int n = p.count, wide = (int)(c.g.wid * 4096), seg = (int)(q12(v.length) * L * c.g.tail * 64 / (p.joints - 1)), z = (int)(squeezed(c, p.drive[0]) * 4096), bend = (int)(c.turn * v.steer); const float keep = 1 - q12(v.drag), k = q12(v.current) * dt * dt;
      const Rope r{(int)(keep * keep * 256), held(c.alive ? q12(v.hold) : fminf(.02f, q12(v.hold))), v.loose, v.bend, v.wave, q6(fx * k), q6(fy * k)};
      const int ahead = v.ahead + (v.shift * z >> 12), along = v.ringAlong * (4096 + (v.stretchAlong * z >> 12)) >> 12, across = v.ringAcross * (4096 + (v.stretchAcross * z >> 12)) >> 12, beat = v.swayRate ? turns(time * q12(v.swayRate) * TAU_F + c.seed) : (int)(c.phase * TURN);
      for (int j = 0; j < n; j++) {
        const int u = (j * 2 + 1) * 4096 / n - 4096, a = v.rootAt + (v.rootSpread * u >> 12), f = (ahead + (along * icos(a) >> 14)) * L6 >> 12, l = ((v.out + (across * isin(a) >> 14)) * wide >> 12) * L6 >> 12;
        rope(o, p.joint + j * p.joints, p.joints, (int)(co * f - si * l), (int)(si * f + co * l), face + v.leaveAt + ((v.leaveSpread + (v.open * z >> 12)) * u >> 12), seg, r, (c.alive ? (u < 0 ? -v.curl : v.curl) + bend : 0), c.alive ? v.sway : 0, beat + j * 20861, dx, dy);
      }
    } else if (p.kind == PART_legs) {
      const V_legs &v = as<V_legs>(p.v); const int n = p.count * 2, reach = v.stride * L6 >> 12; const float hurry = fmaxf(1, c.speed / c.g.speed), quick = v.step * .001f, ahead = quick * 1.5f / hurry; const int step = (int)(dt / quick * hurry * 4096);
      const auto gang = [&](int i) { return (i % p.count + (i >= p.count)) % 2; }; int air[2] = {0, 0}; for (int j = 0; j < n; j++) if (o.s[p.step + j] < 4096) air[gang(j)]++; // legs move in two gangs, so half of them always stand
      for (int j = 0; j < n; j++) {
        Vec hip, to; stance(c, v, j, p.count, hip, to); const int rx = q6(co * to.f - si * to.l), ry = q6(si * to.f + co * to.l), g = gang(j); int16_t *q = o.p[p.joint + j], *from = o.v[p.joint + j], &s = o.s[p.step + j]; q[0] -= dx; q[1] -= dy; from[0] -= dx; from[1] -= dy;
        if (!c.alive) { q[0] += (rx - q[0]) / 10; q[1] += (ry - q[1]) / 10; continue; }
        if (s >= 4096) { // standing: the foot stays put until the body has moved too far from it and the other gang stands
          const int ax = abs(q[0] - rx), ay = abs(q[1] - ry), far = ax > ay ? ax + (ay * 3 >> 3) : ay + (ax * 3 >> 3); if (far < reach || (air[!g] && far < reach * 19 / 10)) continue; from[0] = q[0]; from[1] = q[1]; s = 0; air[g]++;
        }
        const int u = s = (int16_t)clampi(s + step, 0, 4096), e = (u * u >> 12) * (12288 - 2 * u) >> 12; q[0] = from[0] + ((rx + q6(c.vx * ahead) - from[0]) * e >> 12); q[1] = from[1] + ((ry + q6(c.vy * ahead) - from[1]) * e >> 12);
      }
    }
  }
}

/* ---- drawing, in 1/256 LED ---- */
namespace {
struct Figure {
  const Creature &c; const Design &d; const Pose &o; Pt at; int L, wide, a, co, si; const SpineFigure *spine; // wide: this animal's width against the design, in 1/4096
  Figure(const Creature &c, const Design &d, float dx, float dy, const SpineFigure *spine) : c(c), d(d), o(c.pose), at{(int)((c.x / UNIT + dx) * LED), (int)((c.y / UNIT + dy) * LED)}, L((int)(c.len * LED / UNIT)), wide((int)(c.g.wid * 4096)), a(brads(o.f[FACE])), co(icos(a)), si(isin(a)), spine(spine) {}
  /** 1/4096 body lengths to 1/256 LED; out() follows the animal's own width. */
  int of(int v) const { return v * L >> 12; }
  int out(int v) const { return (v * wide >> 12) * L >> 12; }
  /** The place so far ahead and to the side, following the bends of a spine. */
  Pt on(int f, int l) const { if (spine) { const auto q = spine->at(f < 0 ? -f * 4096 / more(L, 1) : 0); const int ahead = f > 0 ? f : 0; return {q.x + ((icos(q.a) * ahead - isin(q.a) * l) >> 14), q.y + ((isin(q.a) * ahead + icos(q.a) * l) >> 14)}; } return {at.x + ((co * f - si * l) >> 14), at.y + ((si * f + co * l) >> 14)}; }
  int facing(int f) const { return spine ? spine->at(f < 0 ? -f * 4096 / more(L, 1) : 0).a : a; }
  Pt joint(int i) const { return jointAt(o, at, i); }
  int drive(uint8_t i) const { return (int)(squeezed(c, i) * 4096); }
};
int stretched(int v, int gain, int z) { return v * (4096 + (gain * z >> 12)) >> 12; }
/** The closed line around an outline or oval; k is the side. Returns how many points. */
int around(const Figure &f, const Part &p, int k, Pt *q) {
  const int z = f.drive(p.drive[0]);
  if (p.kind == PART_oval) {
    const V_oval &v = as<V_oval>(p.v); const int x = f.of(v.ahead + (v.shift * z >> 12)), y = k * f.out(v.out), l = f.of(stretched(v.along, v.stretchAlong, z)), w = f.out(stretched(v.across, v.stretchAcross, z)), co = icos(v.angle), si = k * isin(v.angle);
    for (int i = 0; i < 12; i++) { const int u = l * icos(i * TURN / 12) >> 14, s = w * isin(i * TURN / 12) >> 14; q[i] = f.on(x + ((u * co - s * si) >> 14), y + ((u * si + s * co) >> 14)); } return 12;
  }
  if (p.kind == PART_wing) { // foreshortened where the edge is up or down
    const V_wing &v = as<V_wing>(p.v); const int N = p.count; int n = 0; const auto edge = [&](int i, int k) { const int z = f.o.s[p.step + i + (k > 0 ? N : 0)], zz = z * z >> 12, y = v.points[i][1]; q[n++] = f.on(f.of(v.points[i][0] - ((abs(z) * y >> 12) * 7 / 50)), k * (f.out(y) * (4096 - zz * 9 / 32 - (zz * zz >> 12) / 20 + z * 7 / 100) >> 12)); };
    for (int i = 0; i < N; i++) edge(i, 1); for (int i = N - 1; i >= 0; i--) if (v.points[i][1]) edge(i, -1); return n;
  }
  const V_shape &v = as<V_shape>(p.v); const int shift = v.shift * z >> 12; int n = 0; const bool both = !(p.flags & 1);
  for (int i = 0; i < p.count; i++) q[n++] = f.on(f.of(stretched(v.points[i][0], v.stretchAlong, z) + shift), k * f.out(stretched(v.points[i][1], v.stretchAcross, z)));
  if (both) for (int i = p.count - 1; i >= 0; i--) if (v.points[i][1]) q[n++] = f.on(f.of(stretched(v.points[i][0], v.stretchAlong, z) + shift), -f.out(stretched(v.points[i][1], v.stretchAcross, z)));
  return n;
}
void legs(const Figure &f, const Part &p) { // two bones from hip to foot; the knee points forward on the front legs and back on the hind ones
  const V_legs &v = as<V_legs>(p.v); const int n = p.count; const float l = f.c.len * q12(v.length) * f.c.g.tail * .54f, k6 = 1 / 64.f, per = PER_UNIT, co = cs(f.a), si = sn(f.a); const int w = f.of(v.thick) / 2;
  for (int i = 0; i < n * 2; i++) {
    Vec h, t; stance(f.c, v, i, n, h, t); const int16_t *foot = f.o.p[p.joint + i]; const float hx = co * h.f - si * h.l, hy = si * h.f + co * h.l; float dx = foot[0] * k6 - hx, dy = foot[1] * k6 - hy; const float far = len2(dx, dy) + .001f, d = fminf(far, l * 1.99f), b = sqrtf(fmaxf(0, l * l - d * d / 4)) * (i < n ? 1 : -1) * (i % n * 2 < n ? 1 : -1); dx /= far; dy /= far;
    const auto on = [&](float x, float y) { return Pt{f.at.x + (int)(x * per), f.at.y + (int)(y * per)}; }; const Pt knee = on(hx + dx * d / 2 - dy * b, hy + dy * d / 2 + dx * b); line(knee, on(hx + dx * d, hy + dy * d), w * 3 / 5); line(on(hx, hy), knee, w);
  }
}
void chains(const Figure &f, const Part &p) {
  const V_chains &v = as<V_chains>(p.v); const int w = f.of(v.thick) / 2, J = p.joints;
  for (int i = 0; i < p.count; i++) {
    const int from = p.joint + i * J; if (w < THIN / 2) { Pt q[8]; for (int j = 0; j < J; j++) q[j] = f.joint(from + j); part.stroke(q, J, THIN, false); } else ribbon(f.o, f.at, from, J, more(w, THIN), more(f.of(v.tip) / 2, LED / 10));
    if (v.fan) { const Pt u = f.joint(from + J - 2), e = f.joint(from + J - 1); const int a = iatan2(e.y - u.y, e.x - u.x), r = f.of(v.fan); for (int j = -1; j <= 1; j++) { const int b = a + j * 7000; const Pt q = go(e, b, r / 2); part.ellipse(q.x, q.y, r / 2, r * 3 / 10, b); } }
  }
}
/** The arms of hinged limbs, or (ends) what is at the end of them. */
void limbs(const Figure &f, const Part &p, bool ends) {
  const V_limb &v = as<V_limb>(p.v); const int16_t *turn = &v.turn1; const int big = (int)(f.c.g.pect * 4096);
  for (int i = 0; i < 2; i++) {
    const int k = i ? 1 : -1; int a = v.angle, b = v.bend; // turning swings both the same way, everything else mirrored
    for (int j = 0; j < 3; j++) if (p.drive[j] != 255) { const float z = driven(f.c, p.drive[j], i) * (drivers(f.d)[p.drive[j]].kind == DRIVER_turn ? k : 1); a += (int)(turn[j * 2] * z); b += (int)(turn[j * 2 + 1] * z); }
    const Pt s = f.on(f.of(v.ahead), k * f.out(v.out)), e = go(s, f.facing(f.of(v.ahead)) + k * a, f.of(v.arm)); if (!ends) { if (v.arm) line(s, e, f.of(v.armThick) / 2); continue; }
    const int size = (f.of(v.size) * big >> 12) * (4096 + (i ? v.odd : -v.odd * 7 / 20)) >> 12, way = f.facing(f.of(v.ahead)) + k * (a + b);
    if (p.end == END_claw) pincer(e, way, size, q12(v.width), driven(f.c, p.open, i), k); else if (p.end == END_paddle) flipper(e, way, k * v.curve, size, size * v.width >> 12, k);
  }
}
void arcs(const Figure &f, const Part &p) {
  const V_arcs &v = as<V_arcs>(p.v); const int n = p.count, z = f.drive(p.drive[0]), r = f.of(stretched(v.radius, v.stretch, z)), far = f.of(stretched(v.distance, v.stretch, z));
  for (int i = 0; i < n; i++) { const int b = TURN * (i * 2 + 1) / (n * 2); const Pt m = f.on(f.of(v.ahead) + ((icos(b) * far >> 14) * v.squash >> 12), isin(b) * far >> 14); Pt q[5]; for (int j = 0; j < 5; j++) q[j] = go(m, f.facing(f.of(v.ahead)) + b + v.gap + j * (TURN - v.gap * 2) / 4, r); part.stroke(q, 5, more(f.of(v.thick) / 2, THIN), false); }
}
}

/** Light on a wing where the wave lifts it, shade where it dips. */
static void sheen(const Figure &f, const Part &p, const Brush &put) {
  const int N = p.count; const int16_t *z = f.o.s + p.step; Pt edge[LIMIT_POINTS * 2]; const V_wing &v = as<V_wing>(p.v);
  for (int sign = 1; sign >= -1; sign -= 2) {
    for (int k = 0; k < 2; k++) for (int i = 1; i < N - 1;) {
      if (z[i + k * N] * sign < 490) { i++; continue; } int j = i; while (j < N - 2 && z[j + 1 + k * N] * sign >= 490) j++;
      if (j > i) { int n = 0; for (int m = i; m <= j; m++) { const int a = f.of(v.points[m][0]) * 19 / 20, l = f.out(v.points[m][1]) * (k ? 1 : -1) * 9 / 10, in = 4096 - z[m + k * N] * sign / 2; edge[m - i] = f.on(a, l); edge[(j - i) * 2 + 1 - (m - i)] = f.on(a * in >> 12, l * in >> 12); n += 2; } part.fill(edge, n); } i = j + 1;
    }
    put(sign > 0 ? put.s.ridge : put.s.shade, put.neon ? 141 : sign > 0 ? 128 : 179);
  }
}

void partsDraw(uint8_t *rgb, const Creature &c, int look, float time, float dx, float dy, int opacity, bool dark, bool ring) {
  const Design &d = *design(c.species); { bool loose = false; for (int i = 0; i < d.partN; i++) loose |= parts(d)[i].kind == PART_chains; const int reach = (int)(c.len * LED / UNIT * (loose ? 2 : 1.45f)) + LED * 3 / 2, x = (int)((c.x / UNIT + dx) * LED), y = (int)((c.y / UNIT + dy) * LED); if (x < -reach || y < -reach || x > COLS * LED + reach || y > ROWS * LED + reach) return; }
  const Chain *k = designSpine(d, c.species); alignas(SpineFigure) char room[sizeof(SpineFigure)]; const SpineFigure *sf = k ? new (room) SpineFigure(*k, c, dx, dy) : nullptr; const Figure f(c, d, dx, dy, sf); const Part *l = parts(d), &main = l[d.main]; const bool wing = main.kind == PART_wing;
  static const uint8_t black[3] = {0, 10, 12}, deep[3] = {4, 18, 24}; const int w = sf ? sf->w : wing ? f.L * 7 / 25 : f.out(d.width); const uint8_t style = LOOKS[look].paint; const bool neon = style == PAINT_neon, ink = style == PAINT_ink && !dark, glows = style == PAINT_deep && !dark, tiny = w < LED * 6 / 5, detail = !dark && w > LED * 3 / 4; const Brush put{rgb, c.skin, neon, dark, opacity};
  const int thick = ink ? LED * 4 / 5 : 0; const float fins = LOOKS[look].fins; Pt q[32], s[64]; part.clear();
  const auto shape = [&](const Pt *p, int n) { if (ink) part.stroke(p, n, thick / 2, true); else part.fill(p, n); };
  const auto mainOutline = [&](int wider, bool fine) { if (sf) spineOutline(*sf, wider, fine); else outlineN = smoothPath(outline, q, around(f, main, 1, q), true); };
  const auto contour = [&](int half, bool fine) { if (sf) spineContour(*sf, half, fine); else { mainOutline(0, true); part.stroke(outline, outlineN, half, true); } };
#if POOL_SLOW
  // A small fish casts a soft body silhouette. Avoid rebuilding subpixel
  // fins and decorative parts for a second pass on the Pico.
  if (dark && !ring && sf && w < 3 * LED) {
    spineOutline(*sf, 0, false);
    part.fill(outline, outlineN);
    paint(rgb, part, black, opacity);
    return;
  }
#endif
  if (neon && !dark) { const int halo = more(w * 7 / 10, LED * 6 / 5) / 2; if (sf) { mainOutline(halo, false); part.fill(outline, outlineN); } else contour(halo, true); put(c.skin.base, 51); }
  if (glows) { const int halo = more(w * 9 / 10, LED * 5 / 4) / 2; if (sf) { mainOutline(halo, false); part.fill(outline, outlineN); } else contour(halo, true); put(c.skin.fin, 40); }
  mainOutline(0, !sf || !tiny);
  const int from = f.of(d.front), to = f.of(d.rear); const auto place = [&](int t) { // t: 0 front .. 4096 rear
    if (sf) { const auto q = sf->at(t); return Place{q.x, q.y, q.w}; } t = clampi(t, 0, 4096) * 10; const int j = t >> 12 < 9 ? t >> 12 : 9, u = t - (j << 12); const Pt at = f.on(from + (to - from) * (t >> 3) / 5120, 0); return Place{at.x, at.y, f.out(d.half[j] + ((d.half[j + 1] - d.half[j]) * u >> 12))}; };
  int role = -1; bool above = false; const auto flush = [&](int next) { // neighbors with the same color are painted together, so that overlaps don't show
    if (role == next) return; const Skin &k = c.skin; if (ink) { if (role >= 0) put(k.base, above ? 154 : 200); role = next; return; }
    if (glows) { switch (role) { case ROLE_fin: put(k.fin, 102); break; case ROLE_thread: put(k.fin, 77); break; case ROLE_limb: put(k.limb, 192); break; case ROLE_body: put(tiny ? k.light : k.base, 256); break; case ROLE_light: put(k.fin, 128); break; case ROLE_shade: put(k.shade, 90); break; case ROLE_accent: put(k.accent, 192); break; default: break; } role = next; return; }
    switch (role) { case ROLE_fin: put(k.fin, neon ? 218 : 166); break; case ROLE_thread: put(k.fin, neon ? 164 : 124); break; case ROLE_limb: put(k.limb, 256); break; case ROLE_body: put(k.base, 256); break; case ROLE_light: put(k.ridge, neon ? 141 : 128); break; case ROLE_shade: put(k.shade, neon ? 141 : 179); break; case ROLE_accent: put(k.accent, neon ? 230 : 256); break; default: break; } role = next;
  };
  for (int i = 0; i < d.partN; i++) {
    const Part &p = l[i]; if (i > d.main && dark && !ring) break; if ((p.flags & 2) && (tiny || !detail)) continue;
    if (i == d.main) {
      flush(-1); above = true; if (dark) { part.fill(outline, outlineN); continue; }
      body.clear(); body.fill(outline, outlineN); if (ink) { paint(rgb, body, deep, 218 * opacity >> 8); contour(thick / 2, false); put(c.skin.base, 256); continue; }
      if (sf) {
        const auto &h = sf->j[0], &e = sf->j[k->n - 1]; const Gradient g{{h.x, h.y}, {e.x, e.y}, c.skin.light, c.skin.base, c.skin.fin}; paint(rgb, body, glows && tiny ? c.skin.light : c.skin.base, opacity, nullptr, neon ? &g : nullptr);
        if (c.skin.marked && !((neon || glows) && tiny)) { eachMark(c.sp().build->pattern, c.g.marks, [&](const Mark &m) { spineMark(*sf, m); }); put(c.skin.accent, neon ? 192 : glows ? 115 : 256, &body); } continue;
      }
      coat(put, c, w, f.a, tiny, glows, place);
      if (wing && detail) sheen(f, p, put); continue;
    }
    if (p.kind == PART_limb) { flush(ROLE_limb); limbs(f, p, false); if (p.end != END_none) { flush(p.role); limbs(f, p, true); } continue; }
    flush(p.role);
    switch (p.kind) {
      case PART_shape: case PART_oval: for (int k = p.flags & 1 ? -1 : 1; k <= 1; k += 2) shape(s, smoothPath(s, q, around(f, p, k, q), false)); break;
      case PART_line: { const V_line &v = as<V_line>(p.v); for (int k = p.flags & 1 ? -1 : 1; k <= 1; k += 2) line(f.on(f.of(v.ahead), k * f.out(v.out)), f.on(f.of(v.ahead2), k * f.out(v.out2)), f.of(v.thick) / 2); break; }
      case PART_arcs: if (!tiny) arcs(f, p); break;
      case PART_chains: chains(f, p); break;
      case PART_legs: legs(f, p); break;
      case PART_fins: if (sf) { const V_fins &v = as<V_fins>(p.v); spineFins(*sf, v.at, q12(v.length) * c.g.pect, q12(v.width), v.spread * (TAU_F / TURN), thick); } break;
      case PART_blades: if (sf) { const V_blades &v = as<V_blades>(p.v); spineBlades(*sf, v.at, q12(v.length) * c.g.pect * (.8f + .2f * fins), q12(v.width), v.sweep * (TAU_F / TURN), thick); } break;
      case PART_tailfin: if (sf) { const V_tailfin &v = as<V_tailfin>(p.v); spineTail(*sf, q12(v.length) * c.g.tail * fins, v.spread, v.notch, thick); } break;
      case PART_ridge: if (sf) { const V_ridge &v = as<V_ridge>(p.v); spineRidge(*sf, v.from, v.to, v.width, thick); } break;
      default: break;
    }
  }
  if (ring) { static const uint8_t white[3] = {255, 255, 255}; rim(rgb, part, white, opacity, rimWide()); return; }
  if (dark) { paint(rgb, part, black, opacity); return; }
  flush(-1); if (glows) { contour(more(LED / 4, w * 3 / 100), !tiny); put(c.skin.shade, 230); } if (tiny) return;
  if (glows && c.alive) { // lights along both flanks, running from head to tail
    const int n = clampi((int)(c.len / 12), 3, 9), r = more(w * 11 / 200, LED * 7 / 20);
    for (int i = 0; i < n; i++) { const int t = 410 + 3277 * i / (n - 1), k = (int)(r * (.75f + .45f * sn(turns(time * 3 + c.seed - i * .9f)))); const Place p = place(t), q = place(t + 100); const int a = iatan2(p.y - q.y, p.x - q.x), l = p.w * 11 / 20; for (int s = -1; s <= 1; s += 2) part.ellipse(p.x - (isin(a) * l * s >> 14), p.y + (icos(a) * l * s >> 14), k, k, 0); }
    put(c.skin.ridge, 256);
  }
  if (!neon && !ink && !glows) { contour(LED / 4, true); put(black, 72); }
  eyes(rgb, c, f.at, f.facing(0), f.L, style, opacity);
}
