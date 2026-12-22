// What the panel's firmware decides (native/esphome/components/tidepool/panel.h), compiled for this computer by test/panel-core.test.mjs.
// The same for the panel's own network (hotspot.h): its password, its QR code, its screens and its keys. Called with the name of one check; says what is
// wrong and ends with 1 when something is. `matrix <words> [mask]` prints the QR code of the words, for the test to hold against another program's.
#include "panel.h"
#include "../native/src/pool_api.h"
#include "hotspot.h"
#include "portal.h"
#include "newer.h"
#include <vector>
using namespace esphome::tidepool;
struct Glyph { uint8_t w, row[5]; };
static int wrong = 0;
#define SURE(what) do { if (!(what)) { printf("line %d: not so: %s\n", __LINE__, #what); wrong++; } } while (0)
static bool near(float a, float b, float by) { return fabsf(a - b) <= by; }
static Settings from(const std::string &file) { Settings s; s.read(file.data(), file.size()); return s; }

static void settings() {
  Settings a; SURE(a.number("speed") == 100 && a.text("area").empty() && !a.has("speed") && std::isnan(a.number("latitude")));
  SURE(!a.set("speed", 100.f)); SURE(a.write() == "pool-settings 1\n"); // the usual is not a change, and nothing is kept for it
  SURE(a.set("speed", 60.f) && a.set("area", std::string("reef")) && a.set("latitude", -33.9f) && a.set("temperature-from", std::string("sensor.room = warm")) && !a.set("speed", 60.f));
  const Settings b = from(a.write()); SURE(b.number("speed") == 60 && b.text("area") == "reef" && near(b.number("latitude"), -33.9f, .001f) && b.text("temperature-from") == "sensor.room = warm" && b.write() == a.write());
  Settings later; later.usually("food", 80); later.usually("updates", std::string("http://new")); const std::string file = a.write(); later.read(file.data(), file.size()); // a later version with other usuals
  SURE(later.number("food") == 80 && later.text("updates") == "http://new" && later.number("speed") == 60);
  SURE(!a.set("no-such-setting", 1.f) && !a.set("speed", std::string("fast")) && !a.set("area", 3.f) && std::isnan(a.number("area")) && a.text("speed").empty());
  SURE(!a.set("speed", 5000.f) && !a.set("speed", NAN) && a.number("speed") == 60); // not believed
}
static void order() { // another order, other settings around them, lines that make no sense: every line stands for itself
  const std::string file = "pool-settings 7\r\nbrightness=30\r\nfrom-the-future=1,2,3\nspeed=fast\nfood=9999\nnothing here\n=5\narea=kelp\nspeed=150\ncrowd= 80\nwrap=1";
  Settings s; SURE(s.read(file.data(), file.size())); SURE(s.version() == 7 && s.number("brightness") == 30 && s.text("area") == "kelp" && s.number("speed") == 150 && s.number("crowd") == 80 && s.number("wrap") == 1);
  SURE(s.number("food") == 100 && !s.has("food")); const std::string out = s.write(); SURE(out.find("from-the-future=1,2,3\n") != std::string::npos); SURE(out.find("nothing here") == std::string::npos);
  const Settings again = from(out); SURE(again.write() == out && again.number("speed") == 150);
  std::string big = "pool-settings 1\nspeed=70\n"; for (int i = 0; i < 400; i++) big += "unknown-" + std::to_string(i) + "=some value that is not short\n"; const Settings full = from(big); SURE(full.number("speed") == 70 && full.write().size() < 700);
}
static void old() {
  const uint8_t six[] = {95, 110, 80, 120, 1, 0}; Settings a; a.old(36, six, 6); SURE(a.number("life") == 36 && a.number("roam") == 95 && a.number("food") == 110 && a.number("floor") == 80 && a.number("breeding") == 120 && a.number("wrap") == 1 && a.number("smooth") == 0);
  Settings b; b.usually("smooth", 1); b.old(0, six, 4); SURE(b.number("life") == 1 && !b.has("life") && b.number("breeding") == 120 && b.number("wrap") == 0 && b.number("smooth") == 1); // an older file had four
  SURE(from(a.write()).number("life") == 36);
}
static void damaged() {
  Settings s; SURE(!s.read("", 0)); SURE(!s.read("\x05\x5f\x64\x50\x78\x01", 6)); SURE(!s.read("pool-set", 8)); SURE(s.number("speed") == 100);
  Settings t; SURE(t.read("pool-settings 1", 15) && t.write() == "pool-settings 1\n"); SURE(t.read("pool-settings 1\nspeed=40\nar", 27) && t.number("speed") == 40); // cut off in the middle
  Settings a; a.set("area", std::string("reef\nspeed=10\r\nfood=20")); a.set("updates", std::string(500, 'x')); const Settings b = from(a.write()); // a text cannot become lines of its own
  SURE(b.number("speed") == 100 && b.number("food") == 100 && b.text("area") == "reef speed=10  food=20" && b.text("updates").size() == Settings::LONGEST);
}
static void erase() {
  { Erase e; uint32_t t = 1000; SURE(e.step(false, false, true, t) == 0); for (; t < 1000 + Erase::HOLD; t += 30) SURE(e.step(false, true, false, t) == 0); SURE(e.step(false, false, false, t) == 0); // let go too early
    for (uint32_t u = t + 30; u < t + Erase::HOLD; u += 30) SURE(e.step(false, true, false, u) == 0); }
  { Erase e; uint32_t t = 0; int shown = 99, erased = 0; for (; t < 60000; t += 30) { const int left = e.step(false, true, false, t); if (left < 0) { erased++; SURE(t >= Erase::HOLD + Erase::COUNT && t < Erase::HOLD + Erase::COUNT + 100 && shown == 1); } else if (left > 0) { SURE(left <= shown && left <= 10); shown = left; } }
    SURE(erased == 1); }
  { Erase e; uint32_t t = 0; for (; t < Erase::HOLD + 5000; t += 30) e.step(false, true, false, t); SURE(e.step(false, true, false, t) > 0); SURE(e.step(false, false, false, t + 30) == 0); // let go while it counts
    for (uint32_t u = t + 60; u < t + 20000; u += 30) SURE(e.step(false, false, false, u) == 0); }
  { Erase e; SURE(e.step(true, false, false, 500) == 10); SURE(e.step(false, false, false, 5000) == 6); SURE(e.step(false, false, true, 5030) == 0); SURE(e.step(false, false, false, 20000) == 0); } // a key stops it
  { Erase e; e.step(true, false, false, 500); SURE(e.step(true, false, false, 3000) == 0); SURE(e.step(false, false, false, 20000) == 0); } // pressed again
  { Erase e; e.step(true, false, false, 500); SURE(e.step(false, false, false, 10499) == 1); SURE(e.step(false, false, false, 10500) == -1); SURE(e.step(false, false, false, 10530) == 0); SURE(e.step(true, false, false, 11000) == 0); }
}
static void pacing() {
  PoolClock clock;
  SURE(clock.advance(1.f / 60, 1) == 0);
  SURE(clock.advance(1.f / 60, 1) == 1);
  SURE(clock.advance(.067f, 1) == 1 && clock.ahead() < .001f);
  SURE(clock.advance(5, 1) == 1);
  SURE(clock.advance(1.f / 30, 2) == 2);
  SURE(clock.advance(5, 0) == 0);
}
static void freeze() {
  SURE(!frozen(14000, 0, 15000) && frozen(15001, 0, 15000)); SURE(!frozen(1000, 1005, 15000)); // marked a moment after `now` was read
  SURE(!frozen(5, 0xfffffff0u, 15000) && frozen(15010, 0xfffffff0u, 15000)); // the milliseconds began again
}
static void sun() {
  SURE(near(sunHeight(1782009780, 52.5f, 13.4f), -.83f, .5f)); SURE(near(sunHeight(1782070380, 52.5f, 13.4f), -.83f, .5f)); // Berlin on 21 June 2026: up at 02:43 and down at 19:33 world time
  SURE(near(sunHeight(1774008000, 0, 0), 88.1f, .5f)); SURE(near(sunHeight(1797817980, -33.9f, 151.2f), 79.5f, .5f)); // noon at the equator in March, and Sydney's noon in December
  SURE(sunHeight(1797807600, 52.5f, 13.4f) < -50); SURE(sunHeight(1782000000, -80, 0) < 0 && sunHeight(1782043200, 80, 0) > 0); // a winter night, and the poles in June
  SURE(nightOf(40) == 0 && nightOf(-30) == 1 && near(nightOf(-.833f), .5f, .001f) && nightOf(-3) > nightOf(-1));
}
static void days() {
  { Days d; float day = 0; int counted = 0; const uint32_t start = 1782000000; for (uint32_t s = 0; s < 3 * 86400 + 100; s += 60) counted += d.step(start + s, s * 1000, day); SURE(counted == 3 && day == (start + 3 * 86400) / 86400); // 21:20 world time: three midnights
    Days again; SURE(!again.step(start + 3 * 86400 + 200, 0, day)); SURE(again.step(start + 30 * 86400, 1000, day) && !again.step(start + 30 * 86400 + 60, 2000, day)); } // a restart on the same date, then a month without power
  { Days d; float day = 0; int counted = 0; for (uint32_t ms = 0; ms < 86400000u * 2 + 5000; ms += 1000) counted += d.step(0, ms, day); SURE(counted == 2 && day == 0); // no clock: by the hours it runs
    SURE(!d.step(1782000000, 86400000u * 2 + 6000, day) && day > 0); }
}
static void letters() {
  static const Glyph FONT[59] = {{2, {0, 0, 0, 0, 0}}}; std::vector<Glyph> font(FONT, FONT + 59); for (int c = 33; c < 91; c++) font[c - 32] = {3, {7, 5, 7, 5, 5}};
  const int COLS = 32, ROWS = 32; std::vector<uint8_t> rgb(COLS * ROWS * 3, 200); const auto white = [&](int from, int to) { int n = 0; for (int y = from; y < to; y++) for (int x = 0; x < COLS; x++) n += rgb[(y * COLS + x) * 3] == 255; return n; };
  SURE(words(rgb.data(), COLS, ROWS, font.data(), "JOIN POOL", 20)); SURE(white(0, ROWS - 7) == 0 && white(ROWS - 6, ROWS - 1) > 20); SURE(rgb[0] == 200 && rgb[(ROWS - 1) * COLS * 3] < 100); // only the strip changes
  std::fill(rgb.begin(), rgb.end(), 200); SURE(words(rgb.data(), COLS, ROWS, font.data(), "JOIN POOL", 0) && white(0, ROWS) == 0); SURE(!words(rgb.data(), COLS, ROWS, font.data(), "JOIN POOL", 32 + 9 * 4 + 5)); SURE(words(rgb.data(), COLS, ROWS, font.data(), "JOIN POOL", 60)); // comes in, passes, is gone
  std::fill(rgb.begin(), rgb.end(), 200); countdown(rgb.data(), COLS, ROWS, font.data(), 10); SURE(white(0, 8) > 20 && white(9, 26) > 100 && rgb[1] < 30 && rgb[0] > rgb[1]); countdown(rgb.data(), 8, 8, font.data(), 3);
  SURE(hintShift(0) < 0 && hintShift(4999) < 0 && hintShift(5000) == 0 && hintShift(6000) == 14 && hintShift(36000) < 0 && hintShift(65000) == 0);
}
static void password() {
  SURE(PASS_LETTER_COUNT == 14 && PASS_LENGTH == 12); for (const char *bad = "0O1IL5S2Z8BVGHK7MNQW"; *bad; bad++) SURE(!strchr(PASS_LETTERS, *bad)); // none that can be misread, none that is wider than three LEDs
  for (const char *l = PASS_LETTERS; *l; l++) SURE(((*l >= 'A' && *l <= 'Z') || (*l >= '0' && *l <= '9')) && strchr(l + 1, *l) == nullptr);
  uint32_t state = 7; const auto dice = [&state]() { state = state * 1664525u + 1013904223u; return state ^ state >> 13; }; int count[PASS_LETTER_COUNT] = {}; char p[PASS_LENGTH + 1], before[PASS_LENGTH + 1] = "";
  for (int i = 0; i < 3000; i++) { makePassword(p, dice); SURE(strlen(p) == PASS_LENGTH && ownPassword(p) && strcmp(p, before)); strcpy(before, p); for (const char *l = p; *l; l++) count[strchr(PASS_LETTERS, *l) - PASS_LETTERS]++; }
  for (const int c : count) SURE(c > 2350 && c < 2800); // 36000 letters, 2571 of each when the dice are fair
  uint32_t top = 0xfffffffcu; int calls = 0; makePassword(p, [&]() { return calls++ < 4 ? top++ : 0u; }); SURE(!strcmp(p, "AAAAAAAAAAAA") && calls == 16); // the four numbers of the uneven rest at the top are thrown again
  makePassword(p, []() { return 0xffffffffu; }); SURE(ownPassword(p)); // dice that are stuck still end
  SURE(!ownPassword("") && !ownPassword("ACDEJPTUXY3") && !ownPassword("ACDEJPTUXY346") && !ownPassword("ACDEJPTUXY3S") && !ownPassword("acdejptuxy34") && ownPassword("ACDEJPTUXY34"));
}
/** Letters three LEDs wide, as those of a password are, with the two of WI-FI that are not. */
static std::vector<Glyph> threes() { std::vector<Glyph> font(59, Glyph{2, {0, 0, 0, 0, 0}}); for (int c = 33; c < 91; c++) font[c - 32] = {3, {7, 5, 7, 5, 5}}; font['W' - 32] = {5, {17, 17, 21, 21, 10}}; font['I' - 32] = {1, {1, 1, 1, 1, 1}}; return font; }
static void code() {
  // What qrencode 4.1.1 makes of the same words (qrencode -v 3 -l M -8 -t ASCII -m 0), row by row with the left dot lowest. It chose mask 6, and mask 2 for the longer words at level L.
  static const uint32_t M[29] = {0x1fcb117f, 0x104d5541, 0x1744e15d, 0x174e725d, 0x1759a75d, 0x10453041, 0x1fd5557f, 0xd3400, 0x1d20a9f9, 0x112c7f38, 0x666a34c, 0x19ba28a, 0x1152b559, 0x3a5749e, 0x16dfb7ce, 0x1e490e31, 0x1e1bdb4c, 0x139e753f, 0x173b8457, 0x1f3cd52b, 0x15f969e7, 0x191c5b00, 0x15add7f, 0x31b5b41, 0x15fb795d, 0x1535235d, 0x1da29a5d, 0x1764f241, 0x7bad77f};
  static const uint32_t L[29] = {0x1fd05c7f, 0x1055a141, 0x174d9e5d, 0x175e2b5d, 0x174a585d, 0x1046d541, 0x1fd5557f, 0x14c800, 0xaaa3fdf, 0xd5d2a12, 0x2f4c3d0, 0x1979ce94, 0x78ffac6, 0xd9f2f97, 0x491c167, 0x23880aa, 0x1a8a7d4f, 0xb7d1803, 0x1e7c479, 0x11015fa9, 0x7f3e0f1, 0x51d4f00, 0x55dd17f, 0x13199e41, 0xbf2635d, 0x1308495d, 0xfeec35d, 0xb158141, 0x32af57f};
  const auto same = [](const Qr &q, const uint32_t *rows) { int off = 0; for (int y = 0; y < Qr::DOTS; y++) for (int x = 0; x < Qr::DOTS; x++) off += q.dark(x, y) != (rows[y] >> x & 1); return off == 0; };
  char text[Qr::MOST + 2]; SURE(joinText(text, sizeof text, "Tidepool", "ACDEFGHJPRTU") == 38 && !strcmp(text, "WIFI:T:WPA;S:Tidepool;P:ACDEFGHJPRTU;;"));
  Qr q; SURE(q.make(text, 6) && !q.low() && same(q, M)); SURE(q.make(text, 5) && !same(q, M)); SURE(q.make(text) && q.mask() == 6 && same(q, M)); // the mask it likes best is here the one qrencode likes
  SURE(joinText(text, sizeof text, "Tidepool", "a-card-with-25-letters-on") == 51); SURE(q.make(text, 2) && q.low() && same(q, L));
  SURE(joinText(text, sizeof text, "My;Pool", "a:b,c\\d\"e") > 0 && !strcmp(text, "WIFI:T:WPA;S:My\\;Pool;P:a\\:b\\,c\\\\d\\\"e;;")); SURE(joinText(text, 20, "Tidepool", "ACDEJPTUXY34") < 0);
  SURE(q.make(std::string(42, 'x').c_str()) && !q.low()); SURE(q.make(std::string(43, 'x').c_str()) && q.low()); SURE(q.make(std::string(53, 'x').c_str())); SURE(!q.make(std::string(54, 'x').c_str())); // then there is no code, and the LEDs show the words
  // On the LEDs: white all around, one LED a dot, dark dots off.
  const int COLS = 32, ROWS = 32; std::vector<uint8_t> rgb(COLS * ROWS * 3, 90); joinText(text, sizeof text, "Tidepool", "ACDEFGHJPRTU"); q.make(text); SURE(codeScreen(rgb.data(), COLS, ROWS, q));
  int off = 0; for (int y = 0; y < ROWS; y++) for (int x = 0; x < COLS; x++) { const bool dark = x >= 1 && x < 30 && y >= 1 && y < 30 && q.dark(x - 1, y - 1); for (int c = 0; c < 3; c++) off += rgb[(y * COLS + x) * 3 + c] != (dark ? 0 : 255); }
  SURE(off == 0);
  std::vector<uint8_t> small(30 * 30 * 3, 90); SURE(!codeScreen(small.data(), 30, 30, q) && small[0] == 90); std::vector<uint8_t> large(64 * 64 * 3, 90); SURE(codeScreen(large.data(), 64, 64, q) && large[(3 * 64 + 3) * 3] == 0 && large[(4 * 64 + 4) * 3] == 0 && large[0] == 255);
}
static void screens() {
  const std::vector<Glyph> font = threes(); const int COLS = 32, ROWS = 32; std::vector<uint8_t> rgb(COLS * ROWS * 3, 90); char one[32], two[32];
  const auto lit = [&](int from, int to) { int n = 0; for (int y = from; y < to; y++) for (int x = 0; x < COLS; x++) n += rgb[(y * COLS + x) * 3] + rgb[(y * COLS + x) * 3 + 1] + rgb[(y * COLS + x) * 3 + 2] > 0; return n; };
  const auto white = [&](int from, int to) { int n = 0; for (int y = from; y < to; y++) for (int x = 0; x < COLS; x++) n += rgb[(y * COLS + x) * 3] == 255 && rgb[(y * COLS + x) * 3 + 1] == 255; return n; };
  SURE(passLines(font.data(), COLS, "ACDEJPTUXY34", one, two) && !strcmp(one, "ACDEJP") && !strcmp(two, "TUXY34")); SURE(wideOf(font.data(), "TIDEPOOL") == 29 && wideOf(font.data(), one) == 23 && !strchr(one, ' ') && !strchr(two, ' ')); // no gap that could be taken for a space
  { std::vector<uint8_t> moved(rgb.size(), 90); SURE(passwordScreen(rgb.data(), COLS, ROWS, font.data(), "TIDEPOOL", one, two) && passwordScreen(moved.data(), COLS, ROWS, font.data(), "TIDEPOOL", one, two, true)); bool same = true; for (int y = 0; y < ROWS; y++) { same = same && moved[y * COLS * 3] == 0 && moved[(y * COLS + 31) * 3] == 0; for (int x = 1; x < COLS; x++) { same = same && moved[(y * COLS + x) * 3] == rgb[(y * COLS + x - 1) * 3]; } }
    SURE(same); SURE(passwordScreen(moved.data(), COLS, ROWS, font.data(), "TIDEPOOLI", one, two, true) && passwordScreen(rgb.data(), COLS, ROWS, font.data(), "TIDEPOOLI", one, two) && moved == rgb); } // aside: the same screen one LED to the right, the outer columns still dark; not when there is no room
  SURE(passwordScreen(rgb.data(), COLS, ROWS, font.data(), "TIDEPOOL", one, two)); SURE(lit(0, 2) == 0 && lit(2, 7) > 10 && lit(7, 9) == 0 && lit(9, 14) > 30 && lit(14, 18) == 0 && lit(30, 32) == 0); // WI-FI, the name, and nothing between
  SURE(white(0, 18) == 0 && white(18, 23) == 6 * 12 && white(23, 25) == 0 && white(25, 30) == 6 * 12); // the password in white: two lines of six letters, twelve LEDs each in this font
  for (int y = 0; y < ROWS; y++) SURE(rgb[y * COLS * 3] == 0 && rgb[(y * COLS + 31) * 3] == 0); // nothing runs off an edge
  SURE(passLines(font.data(), COLS, "GIFT-2026", one, two) && !strcmp(one, "GIFT-202") && !strcmp(two, "6")); SURE(passLines(font.data(), COLS, "GIFT.26", one, two) && !strcmp(one, "GIFT.26") && !two[0]); // one that the build was given, when the LEDs can say it
  std::fill(rgb.begin(), rgb.end(), 90); SURE(passwordScreen(rgb.data(), COLS, ROWS, font.data(), "TIDEPOOL", one, two) && white(21, 26) == 6 * 12 + 5 && white(0, 21) == 0 && white(26, 32) == 0);
  SURE(!passLines(font.data(), COLS, "small letters", one, two) && !strcmp(one, "ON THE") && !strcmp(two, "CARD")); SURE(!passLines(font.data(), COLS, "ABCDEFGHABCDEFGHABCDEFGH", one, two) && !strcmp(two, "CARD")); SURE(!passLines(font.data(), COLS, "WHAT!", one, two));
  std::vector<uint8_t> small(16 * 16 * 3, 90); SURE(!passwordScreen(small.data(), 16, 16, font.data(), "TIDEPOOL", "ACD EFG", "HJP RTU") && small[0] == 90); SURE(!passwordScreen(rgb.data(), COLS, ROWS, font.data(), "A NAME THAT IS TOO LONG", "ACD EFG", "HJP RTU"));
  static const char *const TWO[] = {"HOTSPOT", "OFF"}; std::fill(rgb.begin(), rgb.end(), 90); notice(rgb.data(), COLS, ROWS, font.data(), TWO, 2); SURE(white(0, 10) == 0 && white(10, 15) == 7 * 12 && white(17, 22) == 3 * 12 && white(22, 32) == 0 && lit(0, 32) == 10 * 12);
  std::fill(rgb.begin(), rgb.end(), 90); openSign(rgb.data(), COLS, ROWS); int changed = 0; for (int i = 0; i < COLS * ROWS; i++) changed += rgb[i * 3] != 90;
  SURE(changed == 5 && rgb[(1 * COLS + 28) * 3] == 190 && rgb[(3 * COLS + 30) * 3 + 2] == 255 && rgb[0] == 90);
}
static void volume() {
  using K = HotspotKeys; const auto held = [](K &k, bool up, bool down, bool busy, uint32_t from, uint32_t ms) { int did = 0, times = 0; for (uint32_t t = from; t < from + ms; t += 30) if (const int d = k.step(up, down, busy, t)) { did = d; times++; } return times > 1 ? 99 : did; };
  { K k; SURE(held(k, true, false, false, 0, 300) == K::NONE); SURE(k.step(false, false, false, 300) == K::TEXT); SURE(k.step(false, false, false, 330) == K::NONE); } // plus, when it is let go, once
  { K k; SURE(held(k, false, true, false, 0, 5000) == K::NONE); SURE(k.step(false, false, false, 5000) == K::CODE); } // minus, however long
  { K k; SURE(held(k, true, true, false, 0, K::HOLD - 30) == K::NONE); SURE(held(k, false, false, false, 3000, 500) == K::NONE); } // a brush over both: nothing, also not when they are let go
  { K k; SURE(held(k, true, true, false, 0, K::HOLD + 90) == K::OFF); SURE(held(k, true, true, false, 3000, 10000) == K::NONE); SURE(held(k, true, false, false, 13000, 300) == K::NONE); SURE(held(k, false, false, false, 13300, 300) == K::NONE); // off once, and letting go one after the other does not turn it on again
    SURE(held(k, true, false, false, 14000, 200) == K::NONE && k.step(false, false, false, 14200) == K::TEXT); } // a new press does
  { K k; SURE(held(k, true, false, false, 0, 500) == K::NONE); SURE(held(k, true, true, false, 500, 1000) == K::NONE); SURE(held(k, false, true, false, 1500, 500) == K::NONE); SURE(held(k, false, false, false, 2000, 300) == K::NONE); } // one, then both for a moment, then the other: nothing
  { K k; SURE(held(k, true, true, false, 0, 1500) == K::NONE); SURE(held(k, true, false, false, 1500, 100) == K::NONE); SURE(held(k, true, true, false, 1600, 1500) == K::NONE); SURE(held(k, true, true, false, 3100, 600) == K::OFF); } // the two seconds are in one piece
  { K k; SURE(held(k, true, true, true, 0, 5000) == K::NONE); SURE(held(k, true, true, false, 5000, 5000) == K::NONE); SURE(held(k, false, false, false, 10000, 100) == K::NONE); SURE(held(k, true, true, false, 10100, 2100) == K::OFF); } // not while everything is being erased, and not afterwards until all are let go
  { K k; SURE(held(k, true, false, true, 0, 300) == K::NONE); SURE(held(k, false, false, false, 300, 100) == K::NONE); }
  SURE(K::HOLD >= 1500 && K::HOLD != Erase::HOLD);
}
static void hotspot() {
  using S = HotspotShow; using K = HotspotKeys; const uint32_t STAY = S::STAY;
  { S s; SURE(s.step(ALONE, K::NONE, true, 0) == S::NOTHING && s.screen == S::POOL && !s.sign(ALONE)); SURE(s.step(OPEN_NEW, K::NONE, true, 1000) == S::NOTHING && s.screen == S::TEXT && !s.byKey && !s.sign(OPEN_NEW)); // a panel that knows no Wi-Fi shows the password by itself
    SURE(s.step(OPEN_NEW, K::NONE, true, 1000 + STAY) == S::NOTHING && s.screen == S::TEXT && !s.sign(OPEN_NEW)); SURE(s.step(OPEN_NEW, K::NONE, true, 1000 + 500 * STAY) == S::NOTHING && s.screen == S::TEXT); // and it stays, for hours: nothing passes over a pool that says the password
    SURE(s.step(OPEN_NEW, K::CODE, true, 70000000) == S::OPEN && s.screen == S::CODE && s.byKey); SURE(s.step(OPEN_NEW, K::NONE, true, 70000000 + 50 * STAY) == S::NOTHING && s.screen == S::CODE); // the code stays as well
    SURE(s.step(JOINED, K::NONE, true, 80000000) == S::NOTHING && s.screen == S::POOL); SURE(s.step(OPEN_NEW, K::NONE, true, 80001000) == S::NOTHING && s.screen == S::CODE && !s.byKey); // until it is on Wi-Fi; and without one again, what was asked for last
    SURE(s.step(OPEN_NEW, K::TEXT, true, 80002000) == S::OPEN && s.screen == S::TEXT); SURE(s.step(ALONE, K::NONE, true, 80003000) == S::NOTHING && s.screen == S::TEXT); SURE(s.step(ALONE, K::NONE, true, 80002000 + STAY) == S::NOTHING && s.screen == S::POOL); // a network that closes by itself: the pool after a while
    SURE(s.step(OPEN_NEW, K::CODE, false, 90000000) == S::OPEN && s.screen == S::TEXT); } // without a code the words
  { char said[80]; lostWords(said, sizeof said, "TIDEPOOL"); SURE(!strcmp(said, "NO WI-FI - VOLUME UP SHOWS THE PASSWORD OF TIDEPOOL")); }
  { S s; s.step(OPEN_LOST, K::NONE, true, 0); SURE(s.step(OPEN_LOST, K::CODE, true, 1000) == S::OPEN && s.screen == S::CODE); SURE(s.step(OPEN_LOST, K::NONE, true, 1000 + STAY - 1) == S::NOTHING && s.screen == S::CODE); SURE(s.step(OPEN_LOST, K::NONE, true, 1000 + STAY) == S::NOTHING && s.screen == S::POOL && s.sign(OPEN_LOST)); // a panel that lost its Wi-Fi: two minutes for a key, then its pool
    SURE(s.step(OPEN_LOST, K::NONE, true, 1000 + 9 * STAY) == S::NOTHING && s.screen == S::POOL); }
  { S s; s.step(OPEN_NEW, K::NONE, true, 5000); SURE(s.light(5000 + S::REST - 1) == .5f && s.light(5000 + S::REST) == S::RESTING); s.step(OPEN_NEW, K::NONE, true, 5000 + 2 * S::REST, 1); SURE(fabsf(s.light(5000 + 2 * S::REST + 1) - .6f) < .001f && s.light(5000 + 3 * S::REST) == S::RESTING); // after ten minutes without a key no brighter than a quarter
    s.step(OPEN_NEW, K::NONE, true, 9000000, -1); s.step(OPEN_NEW, K::NONE, true, 9000001, -1); s.step(OPEN_NEW, K::NONE, true, 9000002, -1); s.step(OPEN_NEW, K::NONE, true, 9000003, -1); SURE(fabsf(s.light(9000003 + S::REST) - .2f) < .001f); // and not brighter than it was set
    SURE(!s.aside(5000) && !s.aside(5000 + S::MOVE - 1) && s.aside(5000 + S::MOVE) && !s.aside(5000 + 2 * S::MOVE)); } // the password moves one LED aside and back
  { S s; s.step(OPEN_NEW, K::NONE, true, 0); SURE(s.step(OPEN_NEW, K::OFF, true, 5000) == S::CLOSE && s.screen == S::OFF && s.byKey); SURE(s.step(ALONE, K::NONE, true, 5000 + S::SIGN - 1) == S::NOTHING && s.screen == S::OFF); // both keys: closed, with a notice for a moment
    SURE(s.step(ALONE, K::NONE, true, 5000 + S::SIGN) == S::NOTHING && s.screen == S::POOL && !s.sign(ALONE)); SURE(s.step(ALONE, K::NONE, true, 900000) == S::NOTHING && s.screen == S::POOL); // then only the pool
    SURE(s.step(ALONE, K::CODE, true, 1000000) == S::OPEN && s.screen == S::CODE); SURE(s.step(OPEN_NEW, K::NONE, true, 1000300) == S::NOTHING && s.screen == S::CODE); } // a key opens it again, and what it asked for stays when the network comes up
  { S s; SURE(s.step(OPEN_LOST, K::NONE, true, 0) == S::NOTHING && s.screen == S::POOL && s.sign(OPEN_LOST)); SURE(s.step(OPEN_LOST, K::TEXT, true, 100) == S::OPEN && s.screen == S::TEXT); SURE(s.step(JOINED, K::NONE, true, 5000) == S::NOTHING && s.screen == S::POOL && !s.sign(JOINED)); } // a lost Wi-Fi covers nothing, and when it is back the password goes
  { S s; s.step(OPEN_NEW, K::NONE, true, 0); SURE(s.words() && s.level == .5f); s.step(OPEN_NEW, K::NONE, true, 100, 1); s.step(OPEN_NEW, K::NONE, true, 200, 1); SURE(fabsf(s.level - .7f) < .001f); // half when it comes, and the brightness keys change it
    s.step(OPEN_NEW, K::CODE, true, 300); SURE(s.screen == S::CODE && s.level == S::CODE_MOST); s.step(OPEN_NEW, K::NONE, true, 400, 1); SURE(s.level == S::CODE_MOST); s.step(OPEN_NEW, K::NONE, true, 500, -1); SURE(fabsf(s.level - .4f) < .001f); // the code never brighter than half, but dimmer
    for (int i = 0; i < 9; i++) { s.step(OPEN_NEW, K::NONE, true, 600 + i, -1); }
    SURE(fabsf(s.level - .1f) < .001f); s.step(OPEN_NEW, K::TEXT, true, 700); for (int i = 0; i < 12; i++) { s.step(OPEN_NEW, K::NONE, true, 800 + i, 1); }
    SURE(s.level == 1);
    s.step(JOINED, K::NONE, true, 800 + STAY); SURE(s.screen == S::POOL); s.step(JOINED, K::NONE, true, 900 + STAY, -1); SURE(s.level == 1); s.step(OPEN_NEW, K::NONE, true, 1000 + STAY); SURE(s.screen == S::TEXT && s.level == .5f); } // not while the pool shows, and half again the next time
  { std::vector<uint8_t> leds(8 * 8 * 3, 0); keyHint(leds.data(), 8, 8, 47, 63, 0); const int low = leds[47 * 3], lower = leds[63 * 3]; keyHint(leds.data(), 8, 8, 47, 63, 800); SURE(leds[47 * 3] == 255 && low > 100 && low < 255 && lower > 0 && lower < leds[63 * 3] && leds[63 * 3] < low); // it glows and fades, never off, the upper one brighter
    const auto count = [&] { int lit = 0; for (size_t i = 0; i < leds.size(); i += 3) { lit += leds[i] > 0; } return lit; }; SURE(count() == 2); keyHint(leds.data(), 8, 8, -1, 64, 400); SURE(count() == 2); } // only those two, and none for a board that does not say
  { S s; SURE(s.step(JOINED, K::NONE, true, 0) == S::NOTHING && s.screen == S::POOL); SURE(s.step(JOINED, K::OFF, true, 100) == S::CLOSE && s.screen == S::STAYS); SURE(s.step(JOINED, K::NONE, true, 100 + S::SIGN) == S::NOTHING && s.screen == S::POOL); // on Wi-Fi the connection stays, and a notice says so
    SURE(s.step(JOINED, K::TEXT, true, 9000) == S::ALLOW && s.screen == S::SET); SURE(s.step(JOINED, K::CODE, true, 9500) == S::ALLOW && s.screen == S::SET); SURE(s.step(JOINED, K::NONE, true, 9500 + S::SIGN) == S::NOTHING && s.screen == S::POOL); }
  SURE(STAY >= 60000 && STAY <= 300000);
}
// A question for a name, as a phone sends it: the header, one name, what is asked, and with `larger` the addition for larger answers (EDNS).
static std::vector<uint8_t> asks(const char *name, int kind, bool larger, int questions = 1) {
  std::vector<uint8_t> q = {0x12, 0x34, 0x01, 0x20, 0, (uint8_t) questions, 0, 0, 0, 0, 0, (uint8_t) larger};
  for (const char *p = name; *p;) { const char *dot = strchr(p, '.'); const size_t n = dot ? (size_t) (dot - p) : strlen(p); q.push_back((uint8_t) n); q.insert(q.end(), p, p + n); p += n + (dot ? 1 : 0); }
  q.insert(q.end(), {0, (uint8_t) (kind >> 8), (uint8_t) kind, 0, 1}); if (larger) q.insert(q.end(), {0, 0, 41, 0x04, 0xD0, 0, 0, 0, 0, 0, 0});
  return q;
}
static void names() {
  const uint8_t ip[4] = {192, 168, 4, 1}; uint8_t out[320]; const char *const host = "connectivitycheck.gstatic.com"; const int asked = (int) strlen(host) + 2 + 4;
  const auto answer = [&](const std::vector<uint8_t> &q, int room = (int) sizeof out) { memset(out, 0xEE, sizeof out); return dnsReply(q.data(), (int) q.size(), out, room, ip); };
  const auto counts = [&](int answers, int more) { return out[4] == 0 && out[5] == 1 && out[6] == 0 && out[7] == answers && out[8] == 0 && out[9] == 0 && out[10] == 0 && out[11] == more; };
  // An address: the same number, an answer, no error, the question again and one record that points back at the name and holds the panel's address.
  auto q = asks(host, 1, false); int n = answer(q); SURE(n == 12 + asked + 16); SURE(out[0] == 0x12 && out[1] == 0x34 && (out[2] & 0x80) && (out[2] & 1) && (out[3] & 15) == 0 && counts(1, 0));
  SURE(!memcmp(out + 12, q.data() + 12, (size_t) asked)); const uint8_t *r = out + 12 + asked; SURE(r[0] == 0xC0 && r[1] == 12 && r[3] == 1 && r[5] == 1 && r[10] == 0 && r[11] == 4 && !memcmp(r + 12, ip, 4)); SURE(out[n] == 0xEE);
  // The same with the addition for larger answers, which Android sends: no "wrong format", the address, and an addition in return.
  q = asks(host, 1, true); n = answer(q); SURE(n == 12 + asked + 16 + 11); SURE((out[3] & 15) == 0 && counts(1, 1)); SURE(out[n - 11] == 0 && out[n - 10] == 0 && out[n - 9] == 41 && out[n - 1] == 0);
  // An address of the newer kind, and how to reach a site: the name exists (no error) and has none. "No such name" would say it has no address at all.
  q = asks(host, 28, false); n = answer(q); SURE(n == 12 + asked); SURE((out[3] & 15) == 0 && counts(0, 0));
  q = asks(host, 65, true); n = answer(q); SURE(n == 12 + asked + 11); SURE((out[3] & 15) == 0 && counts(0, 1));
  // What is no question for one name gets an error and never an address; an answer is never answered, and nothing is written past the room.
  q = asks(host, 1, false, 2); n = answer(q); SURE(n == 12 && (out[3] & 15) == 1 && out[7] == 0);
  q = asks(host, 1, false); q[2] = 0x28; n = answer(q); SURE(n == 12 && (out[3] & 15) == 4);
  q = asks(host, 1, false); q[2] |= 0x80; SURE(answer(q) == 0);
  q = asks(host, 1, false); q.resize(q.size() - 3); n = answer(q); SURE(n == 12 && (out[3] & 15) == 1);
  q = asks(host, 1, false); q[12] = 200; n = answer(q); SURE(n == 12 && (out[3] & 15) == 1);
  // What is written down about a question: its kind, + for the addition, the name, and what was said.
  char text[80]; q = asks(host, 1, true); n = answer(q); dnsNote(q.data(), (int) q.size(), out, n, text, sizeof text); SURE(!strcmp(text, "A+ connectivitycheck.gstatic.com =here"));
  q = asks("www.google.com", 28, false); n = answer(q); dnsNote(q.data(), (int) q.size(), out, n, text, sizeof text); SURE(!strcmp(text, "AAAA www.google.com =none"));
  q = asks("a.b", 16, false, 2); n = answer(q); dnsNote(q.data(), (int) q.size(), out, n, text, sizeof text); SURE(!strcmp(text, "16 a.b =error1"));
  q = asks("bad\"name", 1, false); q.resize(q.size() - 3); dnsNote(q.data(), (int) q.size(), out, 0, text, sizeof text); SURE(!strcmp(text, "0 bad?name =silence")); char tiny[12]; dnsNote(q.data(), 9, out, 0, tiny, sizeof tiny); SURE(strlen(tiny) < sizeof tiny);
  q = asks(host, 1, true); SURE(answer(q, 12 + asked + 16) == 0 && out[12 + asked + 16] == 0xEE); SURE(answer({1, 2, 3}) == 0);
}
static void door() {
  typedef PortalTo To; const auto to = [](const char *url, bool get, bool open, bool near, bool settings = false, bool guarded = false) { return portalRoute(url, get, open, near, settings, guarded); };
  // The panel's own network is open: the panel's address and what a phone asks for to test the network give the choice; each page keeps what it asks for itself.
  SURE(to("/", true, true, true, true) == To::CHOICE && to("/generate_204", true, true, true) == To::CHOICE && to("/hotspot-detect.html", true, true, true) == To::CHOICE);
  SURE(to("/wifi", true, true, true) == To::ESPHOME && to("/config.json", true, true, true) == To::ESPHOME && to("/wifisave", true, true, true) == To::ESPHOME);
  SURE(to("/events", true, true, true, true) == To::ESPHOME && to("/number/speed", true, true, true, true) == To::ESPHOME && to("/number/speed/set", false, true, true, true) == To::ESPHOME);
  SURE(to("/settings", true, true, true) == To::SETTINGS && to("/settings", true, false, false) == To::SETTINGS);
  // On the home's Wi-Fi nothing changes: the settings are at the panel's address.
  SURE(to("/", true, false, false, true) == To::ESPHOME && to("/generate_204", true, false, false) == To::ESPHOME && to("/wifi", true, false, false) == To::ESPHOME);
  // Erasing and restarting: only for whoever is on the panel's own network.
  SURE(to("/button/factory_reset/press", false, false, false, true, true) == To::REFUSED && to("/button/factory_reset/press", false, true, false, true, true) == To::REFUSED);
  SURE(to("/button/factory_reset/press", false, true, true, true, true) == To::ESPHOME && to("/button/feed/press", false, false, false, true, false) == To::ESPHOME);
  // A request for another computer, which is what a phone's test of the network is, is sent on to the panel's own address while its network is open.
  SURE(portalRoute("/generate_204", true, true, true, false, false, false) == To::ELSEWHERE && portalRoute("/", true, true, true, true, false, false) == To::ELSEWHERE && portalRoute("/hotspot-detect.html", true, true, true, false, false, false) == To::ELSEWHERE);
  SURE(portalRoute("/", true, false, false, true, false, false) == To::ESPHOME && portalRoute("/number/speed/set", false, true, true, true, false, false) == To::ESPHOME);
  // The notes: one that repeats is counted, what comes when they are full is only counted, and a long one is cut.
  PortalNotes notes; SURE(notes.count() == 0); notes.add(5, "one"); notes.add(6, "two"); notes.add(9, "one"); SURE(notes.count() == 2 && notes.note(0).times == 2 && notes.note(0).at == 5 && !strcmp(notes.note(1).text, "two"));
  for (int i = 0; i < PortalNotes::MOST; i++) { char t[16]; snprintf(t, sizeof t, "more %d", i); notes.add(10 + i, t); } SURE(notes.count() == PortalNotes::MOST && !strcmp(notes.note(0).text, "one") && !strcmp(notes.note(PortalNotes::MOST - 1).text, "more 29") && notes.missed() == 2);
  notes.add(98, "one"); SURE(notes.note(0).times == 3 && notes.missed() == 2); notes.clear(); SURE(notes.count() == 0 && notes.missed() == 0); notes.add(99, std::string(200, 'x').c_str()); SURE(strlen(notes.note(0).text) == PortalNotes::TEXT);
  // What ESPHome's page asks for beside itself arrives without the beginning; the page itself and everything else stay as they are.
  SURE(!strcmp(portalBeside("/settings/events"), "/events") && !strcmp(portalBeside("/settings/switch/Pause/turn_on"), "/switch/Pause/turn_on") && !strcmp(portalBeside("/settings/"), "/settings"));
  SURE(!portalBeside("/settings") && !portalBeside("/settingsx/events") && !portalBeside("/events") && !portalBeside("/") && !portalBeside("/wifi/settings/"));
  // Looking for a newer version: GitHub says where the latest release is, and the address says the version and where the update is.
  { Release r; const char *path = nullptr; char host[40]; int port = 0;
    SURE(addressParts("https://github.com/o/n/releases/latest/download/tidepool-cosmic-unicorn.json", host, sizeof host, &port, &path) && !strcmp(host, "github.com") && port == 443 && !strcmp(path, "/o/n/releases/latest/download/tidepool-cosmic-unicorn.json"));
    SURE(addressParts("https://example.org", host, sizeof host, &port, &path) && !strcmp(path, "/") && addressParts("https://b:8443/x", host, sizeof host, &port, &path) && !strcmp(host, "b") && port == 8443 && !strcmp(path, "/x"));
    SURE(!addressParts("http://github.com/x", host, sizeof host, &port, &path) && !addressParts("https://a@b/x", host, sizeof host, &port, &path) && !addressParts("https://b:/x", host, sizeof host, &port, &path) && !addressParts("https://b:70000/x", host, sizeof host, &port, &path) && !addressParts("https://b:4x/x", host, sizeof host, &port, &path) && !addressParts("https:///x", host, sizeof host, &port, &path) && !addressParts("https://:443/x", host, sizeof host, &port, &path) && !addressParts("https://github.com/x", host, 5, &port, &path));
    SURE(!strcmp(headed("Location: https://x/y", "location"), "https://x/y") && !strcmp(headed("location:\t/y", "location"), "/y") && !headed("Content-Location: /y", "location") && !headed("Locations: /y", "location") && !headed("Loc", "location"));
    SURE(releaseAt("https://github.com/o/n/releases/download/v2.0.1/tidepool-cosmic-unicorn.json", "github.com", r) && !strcmp(r.version, "2.0.1") && !strcmp(r.update, "https://github.com/o/n/releases/download/v2.0.1/tidepool-cosmic-unicorn.bin.gz"));
    SURE(releaseAt("/o/n/releases/download/3.10.0/a.json?x=1", "h.example", r) && !strcmp(r.version, "3.10.0") && !strcmp(r.update, "https://h.example/o/n/releases/download/3.10.0/a.bin.gz"));
    SURE(!releaseAt("https://github.com/o/n/releases/download/v2.0.1/a.bin.gz", "github.com", r) && !releaseAt("https://github.com/o/n/releases/tag/v2.0.1", "github.com", r) && !releaseAt("https://github.com/login?return_to=x.json", "github.com", r));
    SURE(!releaseAt("https://github.com/o/n/releases/download/latest/a.json", "github.com", r) && !releaseAt("https://github.com/o/n/releases/download/v2.0.1/deep/a.json", "github.com", r) && !releaseAt("http://github.com/o/n/releases/download/v2.0.1/a.json", "github.com", r) && !releaseAt("https://github.com/o/n/releases/download/v2.0<1/a.json", "github.com", r));
    const std::string longer = "https://github.com/" + std::string(200, 'o') + "/releases/download/v2.0.1/a.json"; SURE(!releaseAt(longer.c_str(), "github.com", r) && !releaseAt("https://github.com/o/n/releases/download/v12345678901234567890123456/a.json", "github.com", r));
    // An encrypted connection with small pieces takes 13.2 KB, measured; a panel has about 27 free.
    SURE(updateNeeds("https://github.com/x") >= 15000 && updateNeeds("https://github.com/x") <= 22000 && updateNeeds("http://192.168.1.5/a.json") <= 14000 && updateNeeds("") <= 14000); }
  // What became of the tries to join: the furthest any got decides, nothing tried says nothing, and each sentence fits a note.
  SURE(!*joinSays(0, false) && strstr(joinSays(0, true), "is on your Wi-Fi") && strstr(joinSays(JOIN_NOT_FOUND | JOIN_FAILED, false), "not found") && strstr(joinSays(JOIN_FAILED, false), "did not answer"));
  SURE(strstr(joinSays(JOIN_HEARD | JOIN_LET_IN | JOIN_REFUSED | JOIN_NOT_FOUND, false), "password was not accepted") && strstr(joinSays(JOIN_REFUSED | JOIN_NOT_FOUND | JOIN_HEARD, false), "WPA3") && strstr(joinSays(JOIN_HEARD | JOIN_FAILED | JOIN_NOT_FOUND, false), "did not let the panel in"));
  SURE(strstr(joinSays(JOIN_HEARD | JOIN_LET_IN | JOIN_KEYED, false), "no address")); for (uint32_t seen = 0; seen < 4096; seen += 4) SURE(strlen(joinSays(seen, false)) + 6 <= PortalNotes::TEXT);
  // The page with the choice names both ways and nothing secret.
  const std::string page = std::string(PORTAL_CHOICE) + joinSays(JOIN_NOT_FOUND, false) + PORTAL_CHOICE_END; SURE(page.find("not found") != std::string::npos && page.find("</p><a href=/wifi") != std::string::npos); SURE(page.find("href=/wifi") != std::string::npos && page.find("href=/settings") != std::string::npos && page.find("assword") == std::string::npos && page.size() < 1500);
}
int main(int n, char **word) {
  const std::string which = n > 1 ? word[1] : ""; const struct { const char *name; void (*run)(); } ALL[] = {{"settings", settings}, {"order", order}, {"old", old}, {"damaged", damaged}, {"erase", erase}, {"pacing", pacing}, {"freeze", freeze}, {"sun", sun}, {"days", days}, {"letters", letters}, {"password", password}, {"code", code}, {"screens", screens}, {"volume", volume}, {"hotspot", hotspot}, {"names", names}, {"door", door}};
  if (which == "clock-trace") {
    PoolClock clock;
    float elapsed, pace;
    while (scanf("%f %f", &elapsed, &pace) == 2) {
      const int ticks = clock.advance(elapsed, pace);
      printf("%d %.9g\n", ticks, clock.ahead());
    }
    return 0;
  }
  if (which == "matrix" && n > 2) { Qr q; if (!q.make(word[2], n > 3 ? atoi(word[3]) : -1)) return 1; for (int y = 0; y < Qr::DOTS; y++) { for (int x = 0; x < Qr::DOTS; x++) putchar(q.dark(x, y) ? '#' : '.'); putchar('\n'); } return 0; }
  bool ran = false; for (const auto &c : ALL) if (which == c.name) { c.run(); ran = true; } if (!ran) { printf("no such check: %s\n", which.c_str()); return 1; } if (!wrong) printf("%s: fine\n", which.c_str()); return wrong ? 1 : 0;
}
