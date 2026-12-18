// Plants made of parts (src/native/flora.js), grown, bent and drawn by the device. A plant only remembers what struct Sprig holds;
// its joints, leaves and forks are worked out each time from its own fixed dice, so they cost no memory.
#pragma once
#include <cstdint>
#include "tables.h"
struct World;
struct Sprig { float x, y, vx, vy, rot, vr, grow, bx, by, px, py, air; }; // b: bent by the current, p: pushed by swimmers, air: how far heat has changed it, 0..1
/** Every plant as tall as it wants to be, or at most `most`. */
void plantsStart(World &w, float most);
/** speed: of growing. */
void plantsStep(World &w, float dt, float speed);
/** A grazer ate this much of the height of plant i. */
void plantsBite(World &w, int i, float much);
/** Where one can nibble at plant i. */
void plantsTip(const World &w, int i, float &x, float &y);
/** The plants on the floor or those at the surface, over what is there already. */
void plantsDraw(const World &w, uint8_t *rgb, bool surface);
