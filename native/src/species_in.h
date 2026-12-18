// Reads a species from the numbers that src/native/tables.js writes (lifeNumbers, buildNumbers), for the engines whose tables change while they
// run: the page (web.cpp). In: num() gives the next number, list<T>(n) memory that lasts as long as the tables.
#pragma once
#include "canvas.h"
#include "pool.h"
template <class In> int wholeIn(In &in, int lo, int hi) { return clampi((int)in.num(), lo, hi); }
template <class In> Range rangeIn(In &in) { const float a = in.num(); return {a, in.num()}; }
template <class In> uint64_t bitsIn(In &in) { uint64_t m = 0; for (int k = 0; k < 64; k += 16) m |= (uint64_t)(uint32_t)in.num() << k; return m; }
template <class In> void readLife(Species &s, int kinds, In &in) {
  s.layer = (uint8_t)wholeIn(in, 0, 2); s.body = (uint8_t)wholeIn(in, 0, 255); s.awake = (int8_t)wholeIn(in, -1, 1); s.glows = in.num() != 0; s.depth = in.num(); s.preySize = in.num(); s.len = rangeIn(in); s.width = in.num();
  for (Range *r : {&s.move.speed, &s.move.burst, &s.move.accel, &s.move.turnMax, &s.move.turnGain, &s.move.nerves, &s.life.span, &s.life.drain, &s.life.clutch, &s.life.cooldown, &s.life.hatch, &s.life.cap, &s.life.floor, &s.life.group}) *r = rangeIn(in);
  for (int i = 0; i < N_FOODS; i++) s.likes[i] = in.num(); for (int i = 0; i < kinds; i++) s.eats[i] = in.num();
  const int plan = wholeIn(in, 0, 40); uint8_t *ids = in.template list<uint8_t>(plan + 1); int want = 0; for (int i = 0; i < plan; i++) { ids[i] = (uint8_t)wholeIn(in, 0, (int)(sizeof PARAM_COUNT / sizeof *PARAM_COUNT) - 1); want += PARAM_COUNT[ids[i]]; } ids[plan] = 255; s.plan = ids;
  const int params = wholeIn(in, 0, MAX_PARAMS); Range *p = in.template list<Range>(params); for (int i = 0; i < params; i++) p[i] = rangeIn(in); s.params = p; s.paramCount = params; if (params != want) ids[0] = 255;
  const int habits = wholeIn(in, 0, 8); Habit *h = in.template list<Habit>(habits); s.habits = h; s.habitN = habits;
  for (int i = 0; i < habits; i++, h++) { h->see = (uint8_t)wholeIn(in, 0, 9); h->act = (uint8_t)wholeIn(in, 0, 4); h->time = (int8_t)wholeIn(in, -1, 1); h->calm = in.num() != 0; for (float *v : {&h->within, &h->least, &h->keep, &h->strength, &h->speed, &h->from, &h->to, &h->every, &h->lasts, &h->fright}) *v = in.num(); h->who = bitsIn(in); }
}
/** Everything but the body itself. */
template <class In> void readBuild(Build &b, In &in) {
  const auto whole = [&] { return (int16_t)in.num(); }; b.hueDrift = in.num();
  const int marks = wholeIn(in, 0, 250); Mark *m = in.template list<Mark>(marks); for (int i = 0; i < marks; i++) { m[i].t = whole(); m[i].s = whole(); m[i].r = whole(); m[i].e = whole(); m[i].band = whole(); }
  Pattern &q = b.pattern; q.fixed = m; q.fixedN = (uint8_t)marks; q.least = whole(); q.most = whole(); for (int16_t *v : {q.t, q.s, q.r, q.e}) { v[0] = whole(); v[1] = whole(); }
  const int looks = wholeIn(in, 1, (int)(sizeof b.palettes / sizeof *b.palettes));
  for (int k = 0; k < looks; k++) { const int colors = wholeIn(in, 1, 500); Palette *c = in.template list<Palette>(colors); for (int i = 0; i < colors; i++) { c[i].upto = in.num(); for (int16_t *v : {c[i].base, c[i].accent, c[i].fin, c[i].glow}) for (int j = 0; j < 3; j++) v[j] = whole(); c[i].marked = whole(); } b.palettes[k] = c; }
  for (int16_t &v : b.eye) v = whole();
}
