// The firmware around the pool, as small as it gets: what ESPHome is on the panel (tidepool.cpp), a computer is here. It starts a panel
// of some size, lets it live for some seconds of its own clock, presses a key, restarts it, and says what it saw; test/boards.test.mjs reads
// that. With a third number other than 0 the pool may only take so many bytes, which a pool that is too large must refuse in words. With a
// file for the store a second run goes on where the first one stopped, as a panel does after a restart.
//   main <cols>x<rows> <seconds> [most bytes] [store]
// And the panel's own network, with a Wi-Fi that is only a number here: how it stands at the start (Net in hotspot.h), then words that are done
// in their order: `net <n>`, `keys <bits>` held from now on, `light <0 to 1>`, `run <milliseconds>`, `say` what the LEDs show, `ppm <file>` writes them as a picture.
//   main hotspot <store or -> <where the dice begin> <the password the build was given, or -> <net> [words]
#include "pool_panel.h"
#include "board.h"
#include "host.h"
#include <cstdio>
#include <cstdlib>
using namespace esphome::tidepool;
struct Computer : Panel {
  int restarts = 0, forgot = 0, errors = 0; std::string last;
  void restart() override { restarts++; } void forget() override { forgot++; } void said(char level, const char *text) override { if (level == 'E') { errors++; last = text; } fprintf(stderr, "%c %s\n", level, text); }
};
static uint32_t sum(int n) { uint32_t s = 0; const uint8_t *p = host::shown(); for (int i = 0; i < n; i++) s = s * 31 + p[i]; return s; }
static int lit(int n) { int k = 0; const uint8_t *p = host::shown(); for (int i = 0; i < n; i += 3) k += p[i] + p[i + 1] + p[i + 2] > 0; return k; }
/** One life of the firmware, from start to restart. */
static void live(Computer &c, float seconds, bool press) {
  c.start(); c.recall(); host::begin(); const uint32_t from = board::millis(); bool pressed = false;
  while (board::millis() - from < seconds * 1000) {
    if (press && !pressed && board::millis() - from > seconds * 500) { host::press(2); c.tune(1, c.tuned(1) + 7); pressed = true; } else host::press(0); // the key for the next area, once, and a little more food
    host::turn(); c.work(ALONE);
  }
}
/** What tidepool.cpp does with ESPHome's Wi-Fi, done to a number: a key opens the panel's own network unless it is on Wi-Fi, and both keys close it. */
static int hotspot(int n, char **word) {
  static Computer c; host::size(32, 32, 0); if (strcmp(word[2], "-")) host::store(word[2]); host::seed((uint32_t) atol(word[3])); c.hotspot("Tidepool", strcmp(word[4], "-") ? word[4] : "");
  int net = atoi(word[5]), keys = 0; const bool known = net == OPEN_LOST || net == JOINED; c.start(); c.recall(); host::begin(); if (!c.hotspot_allowed() && net != JOINED) net = ALONE;
  for (int i = 6; i < n; i++) {
    const std::string what = word[i], with = i + 1 < n ? word[i + 1] : ""; const int cells = c.cols() * c.rows(); const uint8_t *p = host::shown();
    if (what == "net") { net = atoi(with.c_str()); i++; } else if (what == "keys") { keys = atoi(with.c_str()); i++; } else if (what == "light") { c.light(atof(with.c_str())); i++; }
    else if (what == "tap") { c.feed_at(with); i++; }
    else if (what == "rotation") { c.keep("rotation", with); i++; }
    else if (what == "advance") { c.area(c.next_rotation()); }
    else if (what == "guest") { c.guest(); }
    else if (what == "fade") { c.fade(with == "on"); i++; }
    else if (what == "census") {
      const auto counts = c.species_counts();
      unsigned light = 0;
      for (int j = 0; j < cells * 3; ++j) light += p[j];
      printf("census %s %d %s %s %u\n", area_name(c.area_now()), c.animals(), counts.c_str(), c.recent_visitors().c_str(), light);
    }
    else if (what == "checksum") { printf("frame %u\n", sum(cells*3)); }
    else if (what == "run") {
      for (const uint32_t from = board::millis(), ms = (uint32_t) atol(with.c_str()); board::millis() - from < ms && !c.forgot;) {
        host::press(keys); host::turn(); c.work((Net) net); const int ask = c.hotspot_asked(); if (!ask) continue; printf("asked %d\n", ask);
        if (ask == HotspotShow::OPEN && net == ALONE) net = known ? OPEN_LOST : OPEN_NEW; else if (ask == HotspotShow::CLOSE && net != JOINED) net = ALONE;
      }
      i++;
    } else if (what == "say") {
      int lit = 0, white = 0, corner = 0; for (int k = 0; k < cells; k++) { const uint8_t *q = p + k * 3; lit += q[0] + q[1] + q[2] > 0; white += q[0] == 255 && q[1] == 255 && q[2] == 255; }
      for (int y = 1; y < 4; y++) for (int x = c.cols() - 4; x < c.cols() - 1; x++) { const uint8_t *q = p + (y * c.cols() + x) * 3; corner += q[0] == 190 && q[1] == 225 && q[2] == 255; }
      printf("screen %d sign %d corner %d net %d allowed %d lit %d white %d brightness %.2f erased %d told %d password %s hotspot %s\n", c.hotspot_screen(), c.hotspot_sign(), corner, net, c.hotspot_allowed(), lit, white, host::brightness(), c.forgot, c.keys(), c.hotspot_password(), c.hotspot_now());
    } else if (what == "words") { printf("words %s\n", c.hotspot_words());
    } else if (what == "ppm") { FILE *f = fopen(with.c_str(), "wb"); if (!f) return 1; fprintf(f, "P6 %d %d 255\n", c.cols(), c.rows()); fwrite(p, 3, cells, f); fclose(f); i++; }
    else { printf("no such word: %s\n", what.c_str()); return 1; }
  }
  if (!c.forgot) c.stop(); return 0;
}
int main(int argc, char **argv) {
  if (argc > 5 && !strcmp(argv[1], "hotspot")) return hotspot(argc, argv);
  int cols = 32, rows = 32; if (argc > 1) sscanf(argv[1], "%dx%d", &cols, &rows); const float seconds = argc > 2 ? atof(argv[2]) : 20; host::size(cols, rows, argc > 3 ? atol(argv[3]) : 0); if (argc > 4) host::store(argv[4]);
  static Computer first; const int was = host::file("/settings"); live(first, seconds, true); const int n = cols * rows * 3;
  if (first.errors) { printf("no pool: %s\n", first.last.c_str()); return first.cols() ? 1 : 0; }
  printf("%dx%d LEDs, %d of them lit, %d animals, area %s after the key, food %d, picture %u, brightness %.2f, %s\n", first.cols(), first.rows(), lit(n), first.animals(), area_name(first.area_now()), (int) first.tuned(1), (unsigned) sum(n), host::brightness(), was < 0 ? "a first start" : "went on");
  first.stop(); const std::string file = std::string("/pool-") + area_name(first.area_now()); printf("kept: settings %d bytes, %s %d bytes\n", host::file("/settings"), file.c_str(), host::file(file.c_str()));
  return 0;
}
