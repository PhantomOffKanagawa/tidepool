// Filled shapes with soft edges on the LEDs, in whole numbers. Positions are in 1/256 LED.
// A shape is first collected in a Mask of 8x4 points per LED, so overlapping pieces don't show, then painted in one color.
#pragma once
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include "tables.h"

constexpr int LED = 256, TURN = 65536, ONE = 16384; // one LED; a full turn; 1.0 in sines and cosines
struct Pt { int x, y; };
template <bool> struct WideInt { using type = int; }; template <> struct WideInt<true> { using type = int64_t; };
/** The picture and the pool: LEDs across and down, how many pool units one LED shows, and the pool's sides in units. They are set when the pool
 *  starts (Pool::begin in pool_api.h) and by nothing else; no build has them compiled in. */
extern int COLS, ROWS; extern float UNIT, WIDE, HIGH;
/** Worked out once from UNIT, because a division is slow on a processor without floating-point hardware: how many 1/256 LED a pool unit is, and
 *  what a joint's place in 1/64 unit is multiplied by to give 1/256 LED times 65536 (jointAt in kit.h), and the same for a spine, whose
 *  places are in 1/4096 unit, times 2^20 (SpineFigure in chain.cpp). */
extern float PER_UNIT; extern int PER_JOINT, PER_SPINE;
/** Memory for everything whose size follows the picture or the pool. On a device it is one block, taken when the pool starts and handed out piece
 *  by piece, so that nothing grows afterwards. Without a block it only adds up what would be needed (Pool::needs). In the page, where the size
 *  changes while it runs, every piece is its own and is made anew (loose). A piece starts as zeros. */
struct Room {
  uint8_t *block = nullptr; size_t used = 0; bool loose = false;
  /** False while only adding up: then no piece exists and nothing may be written. */
  bool real() const { return block || loose; }
  template <class T> void take(T *&p, size_t n) {
    const size_t bytes = (sizeof(T) * n + 7) & ~(size_t)7;
    if (loose) { p = (T *)realloc((void *)p, bytes ? bytes : 8); memset((void *)p, 0, bytes); } else if (block) { p = (T *)(block + used); memset((void *)p, 0, bytes); }
    used += bytes;
  }
};
/** Takes what the shapes need for a picture of COLS x ROWS LEDs. Before anything is drawn, and again when the size has changed. */
void sized(Room &r);
#ifdef LIVE
using Wide = int64_t;
/** The largest side, in LEDs, that this build draws. */
constexpr int MOST_SIDE = 16384;
/** Where an edge crosses a row, in eighths of an LED: a picture as large as a screen has more of them than 16 bits count. */
using Cross = int32_t;
/** Bytes of a picture for one LED: red, green, blue, and for the page a fourth that stays 255, which is the form a canvas takes. */
constexpr int BPP = 4;
/** For every row the first and the last LED that paint4() has touched since the row was last set to COLS and -1: a layer as large as a screen is
 *  mostly empty, and only what was touched needs to be laid over the picture and cleared. */
extern int *touched;
#else
/** The largest side, in LEDs, that this build draws: Pool::begin refuses more. It decides how wide the numbers of the drawing are, which a
 *  program cannot change while it runs. Up to 64 products of two lengths fit 32 bits; 64 bits are slow on a Pico W. -DPOOL_MOST_SIDE=256 for more. */
#ifndef POOL_MOST_SIDE
#define POOL_MOST_SIDE 64
#endif
constexpr int MOST_SIDE = POOL_MOST_SIDE; static_assert(MOST_SIDE >= 8 && MOST_SIDE <= 2000, "where an edge crosses a row is kept in 16 bits");
using Wide = WideInt<(MOST_SIDE > 64)>::type;
using Cross = int16_t;
constexpr int BPP = 3;
#endif
int isin(int a);
inline int icos(int a) { return isin(a + TURN / 4); }
int iatan2(int y, int x);
inline int turnDiff(int a, int b) { return (int16_t)(b - a); }
inline int clampi(int v, int a, int b) { return v < a ? a : v > b ? b : v; }

/** A closed curve around every point, from middle to middle. fine: an extra point in every curve. Returns how many points. */
int smoothPath(Pt *out, const Pt *p, int n, bool fine);

struct Mask {
  /** Four rows of eight points for every LED, as many as the picture has: sized() makes them. */
  struct Rows { uint8_t *all; uint8_t *operator[](int y) const { return all + y * COLS; } } bits;
  int x0, y0, x1, y1; // touched LEDs, x1 and y1 included
  void clear();
  void fill(const Pt *p, int n);
  /** Take another shape away. */
  void cut(const Mask &m);
  /** A line through the points, `half` wide on each side. */
  void stroke(const Pt *p, int n, int half, bool closed);
  void ellipse(int x, int y, int along, int across, int angle);
};
/** Shared by everything that draws an animal, because they are big: its body, the part being collected, and one to spare. */
extern Mask body, part, inner;
#ifdef LIVE
extern Pt outline[160];
#else
extern Pt outline[96];
#endif
extern int outlineN;
/** Color along a line: a at 0, b at .7, c at 1. */
struct Gradient { Pt from, to; const uint8_t *a, *b, *c; };
/** alpha 0..256. `inside` keeps the paint within another shape. */
void paint(uint8_t *rgb, const Mask &m, const uint8_t *color, int alpha, const Mask *inside = nullptr, const Gradient *g = nullptr);
/** How wide the white line around a named animal is, in LEDs: 2.5 pool units and at least one LED. */
inline int rimWide() { const float w = 2.5f / UNIT; return (int)((w > 1 ? w : 1) + .5f); }
/** A line around the outside of a shape, `wide` LEDs wide, at least one and at most rimWide(). */
void rim(uint8_t *rgb, const Mask &m, const uint8_t *color, int alpha, int wide);
/** The same onto a layer with four bytes per LED: color times cover, and cover. */
void paint4(uint8_t *rgba, const Mask &m, const uint8_t *color, int alpha);
struct Creature;
/** kit.cpp. a: which way it looks. An eye shows only when it is at least one and a half LEDs across. */
void eyes(uint8_t *rgb, const Creature &c, Pt at, int a, int len, int look, int opacity);
