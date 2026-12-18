// A board that is no board: a computer with LEDs that are bytes, keys that a test presses, files in memory and a clock that only goes on
// when somebody waits. It shows that the pool's side of the firmware needs nothing but board.h (test/boards.test.mjs compiles and runs it
// with g++, without a header of Pimoroni, Arduino or ESPHome), and it is the shortest example of what a new board has to write.
#include "board.h"
#include "host.h"
#include <cstdio>
#include <cstring>
#include <map>
#include <string>
#include <vector>
static int across = 32, down_ = 32; static std::vector<uint8_t> leds; static void (*first)(), (*again)(); static uint32_t down, clock_us = 1000000; static float bright = 1; static size_t limit;
static std::map<std::string, std::string> files; static std::string kept; static bool drawing; static uint32_t dice = 12345;
/** The store as one file of the computer, when the program was given one: name, size and bytes of each. So a second run finds what the first one kept. */
static void flush() {
  if (kept.empty()) return; FILE *f = fopen(kept.c_str(), "wb"); if (!f) return;
  for (const auto &e : files) { fprintf(f, "%s %u\n", e.first.c_str(), (unsigned) e.second.size()); fwrite(e.second.data(), 1, e.second.size(), f); } fclose(f);
}

namespace host {
void size(int cols, int rows, size_t most) { across = cols; down_ = rows; limit = most; }
void store(const char *path) {
  kept = path; FILE *f = fopen(path, "rb"); if (!f) return; char name[64]; unsigned size;
  while (fscanf(f, "%63s %u", name, &size) == 2 && fgetc(f) == '\n' && size < 65536) { std::string all(size, 0); if (fread(&all[0], 1, size, f) != size) break; files[name] = all; } fclose(f);
}
void begin() { drawing = true; first(); drawing = false; } void turn() { drawing = true; again(); drawing = false; }
void press(uint32_t keys) { down = keys; } void seed(uint32_t first) { dice = first; }
const uint8_t *shown() { return leds.data(); } float brightness() { return bright; }
int file(const char *name) { const auto f = files.find(name); return f == files.end() ? -1 : (int) f->second.size(); }
}

namespace board {
Shape shape() { return {across, down_}; }
void *memory(size_t &bytes) { bytes = limit; return nullptr; }
void run(void (*begin)(), void (*turn)()) { first = begin; again = turn; }
void begin() { leds.assign((size_t) across * down_ * 3, 0); }
void show(const uint8_t *rgb) { memcpy(leds.data(), rgb, leds.size()); }
void dark() { std::fill(leds.begin(), leds.end(), 0); }
void brightness(float v) { bright = v; }
uint32_t keys() { return down; }
/** As on the panel of today, at the bottom of the right edge. */
int beside(uint32_t key) { return key == 32 ? (down_ - 3) * across + across - 1 : key == 64 ? down_ * across - 1 : -1; }
float light() { return -1; }
/** No two alike, and the same row at every start unless host::seed() says another: a test can tell what was made from the dice from what was kept. */
uint32_t random() { const uint32_t now = dice; dice = dice * 1664525u + 1013904223u; return now ^ now >> 15; }
/** Looking at the clock takes a little time, as it does on a chip: a loop that waits for the time to pass gets there. */
uint32_t micros() { return clock_us += 20; } uint32_t millis() { return micros() / 1000; } 
/** There is one core here. While the firmware's side waits, what draws gets its turn, as the second core of a chip goes on meanwhile. */
void wait(uint32_t ms) { clock_us += ms * 1000; if (!drawing && again) host::turn(); }
int read(const char *file, uint8_t *to, int room) { const auto f = files.find(file); if (f == files.end() || (int) f->second.size() > room) return -1; memcpy(to, f->second.data(), f->second.size()); return (int) f->second.size(); }
bool write(const char *file, const uint8_t *from, int size) { files[file].assign((const char *) from, size); flush(); return true; }
bool rename(const char *from, const char *to) { const auto f = files.find(from); if (f == files.end()) return false; files[to] = f->second; files.erase(f); flush(); return true; }
void remove(const char *file) { files.erase(file); flush(); }
void format() { files.clear(); flush(); }
}
