// What a board gives the pool: LEDs, keys, a clock, files, and a second core. This is all of it. One folder in native/boards fills these
// functions in for one board; nothing else in the firmware knows which board it is (native/boards/README.md says how to add one).
#pragma once
#include <cstddef>
#include <cstdint>
namespace board {
/** How many LEDs the board has. Asked before anything else, on the first core. */
struct Shape { int cols, rows; };
Shape shape();
/** Where the pool lives. Either a block of the board's own with `bytes` in it, such as memory beside the chip, or nullptr: then the pool asks
 *  the system once, for at most `bytes`, and 0 is as much as it needs. A pool that does not fit is not started, and the log says so. */
void *memory(size_t &bytes);
/** Starts what draws: begin once, then turn again and again, both on the second core if the board has one, else from where the board likes,
 *  as long as work() of the panel also keeps being called. The firmware must be able to hold it still while it writes files. */
void run(void (*begin)(), void (*turn)());

// From here on everything is called by what run() started.
/** The LEDs are made ready. */
void begin();
/** One picture: red, green and blue for every LED, row by row from the top left. */
void show(const uint8_t *rgb);
/** Every LED off. */
void dark();
/** 0 dark .. 1 as bright as the board should ever be. */
void brightness(float v);
/** The keys that are down, one bit each: 1 feed, 2 next area, 4 fill anew, 8 from eggs, 16 lights on and off, 32 brighter, 64 darker,
 *  128 volume up, 256 volume down. A board with fewer keys leaves bits out; one with none returns 0. Both of 32 and 64 held erases
 *  everything after a countdown. 128 shows the password of the panel's own network and 256 its QR code, and both held turn that network
 *  off (hotspot.h); without them the password still shows by itself, and the network cannot be turned off on the panel. */
uint32_t keys();
/** The LED nearest to one key (its bit, as in keys()), counted row by row from the top left; negative when the board does not say or has no such
 *  key. Asked for 32 and 64: an LED beside each glows while those keys change how bright the password of the panel's own network is. */
int beside(uint32_t key);
/** How light the room is, 0 dark .. 1 as light as the sensor can tell. A board without such a sensor returns a negative number. */
float light();
/** A number that differs at every start, for the pool's dice. */
uint32_t random();

// The clock, from either core.
uint32_t millis(); uint32_t micros();
/** Does nothing for so many milliseconds, and lets the firmware hold this core still meanwhile. */
void wait(uint32_t ms);

// Files, kept while the power is off: a few of less than 4 KB each. Called on the first core only.
/** The whole file into `to`; returns its size, or -1 when there is none or it is larger than `room`. */
int read(const char *file, uint8_t *to, int room);
/** The whole file, in place of what was there. False: it could not be written, and then there is no such file. */
bool write(const char *file, const uint8_t *from, int size);
/** `to` becomes what `from` was, in one step: a power cut leaves the old `to` or the new one. False when there is no `from`. */
bool rename(const char *from, const char *to);
void remove(const char *file);
/** Every file is gone. */
void format();
}
