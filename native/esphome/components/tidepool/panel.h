// What the panel's firmware decides without touching its hardware: which settings it keeps and how they are written, when everything is erased,
// when the pool counts as frozen, how high the sun stands, when a day has passed, and the words on the LEDs. Nothing of Arduino, ESPHome or the
// engine is included here, so that a computer can compile and test it (test/panel-core.test.mjs).
#pragma once
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
namespace esphome { namespace tidepool {

// A late picture should not force the next one to do twice the work. Keep
// the fixed tick for ordinary jitter. Use at most 50 ms of elapsed time
// per step under load, and a second step only for accelerated playback.
constexpr float FRAME_STEP = 1.f / 30;
inline float nextStep(float &due, float speed, int taken) {
  if (due < FRAME_STEP) return 0;
  if (taken >= (speed > 1 ? 2 : 1)) { due = 0; return 0; }
  const float dt = (speed <= 1 && due > FRAME_STEP * 1.1f) ? fminf(due, .05f) : FRAME_STEP;
  due -= dt;
  return dt;
}

/** A setting that the panel keeps. Numbers outside least..most are not believed; NAN as usual: not known until somebody says. */
struct Setting { const char *name; bool text; float usual = 0, least = 0, most = 0; };
/** Every setting, under the name that stands in the file. A name never changes its meaning: a new meaning gets a new name, and a name that is
 * no longer used is left out here and then travels along unread. The order means nothing. tidepool.cpp replaces what is usual for crowd,
 * roam, food, floor, breeding, wrap and smooth by what native/pool.config.mjs says. */
inline constexpr Setting SETTINGS[] = {
  {"rotation", true}, {"fade", false, 0, 0, 1}, {"area", true}, {"guests", true}, {"names", true}, {"year", true}, // the choice as its list in Home Assistant spells it; area: its id
  {"speed", false, 100, 10, 200}, {"crowd", false, 120, 20, 300}, {"tour", false, 0, 0, 240}, {"name-for", false, 15, 3, 60}, {"age", false, 0, 0, 255},
  {"life", false, 1, 1, 100000}, // as times ten minutes, not as a place in the list
  {"days", false, 1, 0, 1}, {"seasons", false, 1, 0, 1}, {"lit", false, 1, 0, 1}, {"brightness", false, 50, 0, 100},
  {"roam", false, 100, 0, 250}, {"food", false, 100, 0, 250}, {"floor", false, 100, 0, 250}, {"breeding", false, 100, 0, 250}, {"wrap", false, 0, 0, 1}, {"smooth", false, 0, 0, 1},
  {"temperature-from", true}, {"humidity-from", true}, {"co2-from", true}, {"dust-from", true}, // entity IDs of Home Assistant
  {"updates", true}, // where newer versions are announced
  {"refused", true}, // the version that ran and why a new one was not installed, when the panel had to start again after it (newer.cpp)
  {"latitude", false, NAN, -90, 90}, {"longitude", false, NAN, -180, 180}, // for the sun when Home Assistant is away, in tenths of a degree
  {"day", false, 0, 0, 100000}, // the last day that was counted for age, in days since 1970
  {"freezes", false, 0, 0, 100000}, // how often the panel restarted because the pool stood still
  {"hotspot", false, 1, 0, 1}, {"hotspot-password", true}, // 0: the panel's own network was turned off with the volume keys; the password this panel made for it (hotspot.h)
};

/** The settings as one small text file: a first line "pool-settings 1", then a line "name=value" for each setting that was ever changed.
 * Kept by name, so a new version may add, drop and reorder settings without moving the others; what it does not know it writes back unchanged,
 * for the version that does. Only what differs from the usual is kept: what was never touched follows the usual of a new version. */
class Settings {
 public:
  static constexpr int COUNT = sizeof SETTINGS / sizeof *SETTINGS, LONGEST = 120, VERSION = 1;
  Settings() { for (int i = 0; i < COUNT; i++) usual_[i] = SETTINGS[i].usual; }
  static int find(const char *name, size_t length) { for (int i = 0; i < COUNT; i++) if (strlen(SETTINGS[i].name) == length && !memcmp(SETTINGS[i].name, name, length)) return i; return -1; }
  static int find(const char *name) { return find(name, strlen(name)); }
  /** What it is now: as kept, or the usual. NAN and an empty text for a name that does not exist. */
  float number(const char *name) const { const int i = find(name); return i < 0 || SETTINGS[i].text ? NAN : has_[i] ? number_[i] : usual_[i]; }
  std::string text(const char *name) const { const int i = find(name); return i < 0 || !SETTINGS[i].text ? std::string() : has_[i] ? text_[i] : usualText_[i]; }
  bool has(const char *name) const { const int i = find(name); return i >= 0 && has_[i]; }
  void usually(const char *name, float v) { const int i = find(name); if (i >= 0 && !SETTINGS[i].text) usual_[i] = v; }
  void usually(const char *name, const std::string &v) { const int i = find(name); if (i >= 0 && SETTINGS[i].text) usualText_[i] = clean(v); }
  /** True when this changed something, so that the file has to be written. A number that is not believed changes nothing. */
  bool set(const char *name, float v) {
    const int i = find(name); if (i < 0 || SETTINGS[i].text || !believed(i, v) || same(v, has_[i] ? number_[i] : usual_[i])) return false; number_[i] = v; has_[i] = true; return true;
  }
  bool set(const char *name, const std::string &v) {
    const int i = find(name); if (i < 0 || !SETTINGS[i].text) return false; const std::string t = clean(v); if (t == (has_[i] ? text_[i] : usualText_[i])) return false; text_[i] = t; has_[i] = true; return true;
  }
  /** Takes over a file. False when it is not a file of settings at all; a line that makes no sense is left out and the others still count. */
  bool read(const char *file, size_t size) {
    static const char HEAD[] = "pool-settings "; const size_t head = sizeof HEAD - 1; if (size < head || memcmp(file, HEAD, head)) return false;
    const char *p = static_cast<const char *>(memchr(file, '\n', size)), *const end = file + size; version_ = atoi(std::string(file + head, (p ? p : end) - file - head).c_str()); other_.clear();
    while (p && p < end) {
      const char *line = p + 1, *stop = static_cast<const char *>(memchr(line, '\n', end - line)); p = stop; if (!stop) stop = end; if (stop > line && stop[-1] == '\r') stop--;
      const char *is = static_cast<const char *>(memchr(line, '=', stop - line)); if (!is || is == line) continue; const int i = find(line, is - line); const std::string value(is + 1, stop - is - 1);
      if (i < 0) { if (other_.size() + (stop - line) + 1 <= OTHER) other_.append(line, stop - line).push_back('\n'); continue; } // of another version
      if (SETTINGS[i].text) { text_[i] = clean(value); has_[i] = true; continue; }
      char *rest; const float v = strtof(value.c_str(), &rest); if (rest == value.c_str() || *rest || !believed(i, v)) continue; number_[i] = v; has_[i] = true;
    }
    return true;
  }
  std::string write() const {
    std::string all = "pool-settings " + std::to_string(VERSION) + "\n"; char number[24];
    for (int i = 0; i < COUNT; i++) if (has_[i]) { all += SETTINGS[i].name; all += '='; if (SETTINGS[i].text) all += text_[i]; else { snprintf(number, sizeof number, "%.7g", (double) number_[i]); all += number; } all += '\n'; }
    return all + other_;
  }
  /** What a panel kept before there was this file: /life held one byte, the place in the list of life times, and /tuning up to six bytes in the
   * order roam, food, floor, breeding, wrap, smooth. life: as times ten minutes, below 1 when there was no such file. */
  void old(float life, const uint8_t *tuning, int count) {
    static const char *const ORDER[] = {"roam", "food", "floor", "breeding", "wrap", "smooth"}; if (life >= 1) set("life", life); for (int i = 0; i < count && i < 6; i++) set(ORDER[i], tuning[i]);
  }
  int version() const { return version_; }
 private:
  static constexpr size_t OTHER = 512;
  static bool same(float a, float b) { return a == b || (std::isnan(a) && std::isnan(b)); }
  static bool believed(int i, float v) { return v >= SETTINGS[i].least && v <= SETTINGS[i].most; }
  /** One line and not too long: a text must not be able to start a line of its own. */
  static std::string clean(const std::string &v) { std::string t = v.substr(0, LONGEST); for (char &c : t) if (static_cast<unsigned char>(c) < 32) c = ' '; return t; }
  float number_[COUNT]{}, usual_[COUNT]; std::string text_[COUNT], usualText_[COUNT], other_; bool has_[COUNT]{}; int version_ = VERSION;
};

/** Erasing everything, so that it cannot happen by accident. It begins when the button in Home Assistant is pressed, or when both brightness keys
 * have been down for HOLD; then the LEDs count down for COUNT. Letting go of the keys stops it, and after the button any key on the panel or a
 * second press does. */
struct Erase {
  static constexpr uint32_t HOLD = 1500, COUNT = 10000;
  bool counting = false, byKeys = false, held = false, done = false; uint32_t since = 0;
  /** Called for every picture. asked: the button was pressed. both: both brightness keys are down. other: another key was pressed.
   * Returns the seconds to show while it counts, 0 when nothing is going on, and -1 once, when everything is to be erased now. */
  int step(bool asked, bool both, bool other, uint32_t now) {
    if (done) return 0;
    if (!counting) {
      if (asked) { counting = true; byKeys = false; since = now; } else if (!both) held = false; else if (!held) { held = true; since = now; } else if (now - since >= HOLD) { counting = byKeys = true; since = now; }
      return counting ? (int) (COUNT / 1000) : 0;
    }
    if (byKeys ? !both : asked || other || both) { counting = held = false; return 0; }
    const uint32_t gone = now - since; if (gone >= COUNT) { counting = false; done = true; return -1; } return (int) ((COUNT - gone + 999) / 1000);
  }
};

/** The second core marks every turn with the time; true when the last mark is older than limit. A mark that is a moment newer than `now`
 * (the other core wrote it in between) is not old, and neither is one from before the clock of milliseconds began again after 49 days. */
inline bool frozen(uint32_t now, uint32_t mark, uint32_t limit) { return (int32_t) (now - mark) > (int32_t) limit; }

/** How high the middle of the sun stands, in degrees above the horizon, at a time in seconds since 1970 and a place in degrees (north and east
 * count up). Good to about a quarter of a degree, which is a minute or two of sunrise. Needs no time zone. */
inline float sunHeight(uint32_t epoch, float latitude, float longitude) {
  constexpr float RAD = 3.14159265f / 180; const uint32_t day = epoch / 86400; const float part = (epoch % 86400) / 86400.f, d = (float) ((int32_t) day - 10957) + part - .5f; // days since noon on 1 January 2000
  const float mean = fmodf(280.46f + .9856474f * d, 360), anomaly = (357.528f + .9856003f * d) * RAD, along = (mean + 1.915f * sinf(anomaly) + .02f * sinf(2 * anomaly)) * RAD, tilt = 23.439f * RAD;
  const float lean = asinf(sinf(tilt) * sinf(along)), ascent = atan2f(cosf(tilt) * sinf(along), cosf(along)) / RAD; // where the sun stands among the stars
  const float turned = (part * 360 - 180 + longitude + mean - ascent) * RAD, lat = latitude * RAD; // how far the place has turned past its noon
  return asinf(sinf(lat) * sinf(lean) + cosf(lat) * cosf(lean) * cosf(turned)) / RAD;
}
/** 0 by day .. 1 at night: half at sunrise and sunset, when the middle of the sun is .83 degrees below the horizon, and all the way about half an hour from there. */
inline float nightOf(float sun) { const float n = .5f - (sun + .833f) / 11; return n < 0 ? 0 : n > 1 ? 1 : n; }

/** Counts the days a pool has lived. With a clock: one for every new date that it sees, however long the panel was off in between, and never
 * two for the same date, also across a restart (the caller keeps `day`). Without a clock: one for every 24 hours that it runs. */
struct Days {
  uint32_t ran = 0, last = 0; bool begun = false;
  /** epoch: seconds since 1970, 0 when not known. now: milliseconds. day: the last date that was counted, 0 for none. True: count one day. */
  bool step(uint32_t epoch, uint32_t now, float &day) {
    const uint32_t gone = begun ? now - last : 0; begun = true; last = now;
    if (epoch) { const float today = (float) (epoch / 86400); ran = 0; if (!(day > 0)) { day = today; return false; } if (today <= day) return false; day = today; return true; }
    ran += gone; if (ran < 86400000u) return false; ran -= 86400000u; return true;
  }
};

/** Words in the letters of the names (capitals, digits, - ' . and the space) on a dark strip along the bottom, coming in from the right:
 * shift is how many LEDs they have moved. False when they have gone out on the left and nothing was drawn. font: from the space to Z, each
 * with its width w and five rows of dots, the left dot highest (Glyph in types.h). */
template <class G> bool words(uint8_t *rgb, int cols, int rows, const G *font, const char *text, int shift) {
  const auto glyph = [font](char c) -> const G & { return font[c >= 32 && c < 91 ? c - 32 : 0]; }; int wide = -1; for (const char *s = text; *s; s++) wide += glyph(*s).w + 1;
  int x = cols - shift; if (x + wide < 0 || rows < 7) return false; const int y = rows - 6;
  for (int j = rows - 7; j < rows; j++) for (int i = 0; i < cols * 3; i++) { uint8_t &v = rgb[j * cols * 3 + i]; v = (uint8_t) (v * 72 / 256); }
  for (const char *s = text; *s; x += glyph(*s).w + 1, s++) { const G &g = glyph(*s); for (int j = 0; j < 5; j++) for (int i = 0; i < g.w; i++) if (g.row[j] >> (g.w - 1 - i) & 1 && x + i >= 0 && x + i < cols) memset(rgb + ((y + j) * cols + x + i) * 3, 255, 3); }
  return true;
}
/** The countdown before everything is erased: the picture goes dark and red, with ERASE at the top and the seconds left in large digits. */
template <class G> void countdown(uint8_t *rgb, int cols, int rows, const G *font, int seconds) {
  for (int i = 0; i < cols * rows; i++) { uint8_t *p = rgb + i * 3; p[0] = (uint8_t) (40 + p[0] / 6); p[1] /= 10; p[2] /= 10; }
  const auto put = [&](const char *text, int top, int size) {
    int wide = -1; for (const char *s = text; *s; s++) wide += font[*s - 32].w + 1; int x = (cols - wide * size) / 2;
    for (const char *s = text; *s; x += (font[*s - 32].w + 1) * size, s++) { const G &g = font[*s - 32]; for (int j = 0; j < 5 * size; j++) for (int i = 0; i < g.w * size; i++) if (g.row[j / size] >> (g.w - 1 - i / size) & 1 && x + i >= 0 && x + i < cols && top + j < rows) memset(rgb + ((top + j) * cols + x + i) * 3, 255, 3); }
  };
  char digits[4]; snprintf(digits, sizeof digits, "%d", seconds < 0 ? 0 : seconds > 99 ? 99 : seconds); put("ERASE", 2, 1); put(digits, rows / 2 - 6, cols >= 24 ? 3 : 1);
}
/** While the panel's own network is open the words come by once a minute, the first time after five seconds. since: milliseconds since it
 * opened. Returns how far they have moved, at 14 LEDs a second, or -1 between two passes. */
inline int hintShift(uint32_t since) { const uint32_t at = (since + 55000) % 60000; return at < 30000 ? (int) (at * 14 / 1000) : -1; }
} }
