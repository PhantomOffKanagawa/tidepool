// The pool on a panel's LEDs: the engine runs on the second core and fills the LEDs, the first core tells it what is wanted. The same for
// every board: the hardware is behind board.h and the pool behind pool_api.h.
#pragma GCC optimize("O3")
#include "pool_panel.h"
#include "pool_snapshot.h"
#include "board.h"
#include "choices.h"
#include "types.h"
#include <cctype>
#include <cstdarg>
#include <cstdio>
#include <cstdlib>

namespace esphome { namespace tidepool {
using board::millis; using board::micros; using board::wait;
static Pool pool; static Panel *self;
/** For smooth motion: what every LED shows, in 256ths of a step of brightness. It takes its memory (6 KB on 32x32 LEDs) only while smooth motion is on:
 * off, which is how a panel comes, that memory is free for an encrypted connection. */
static uint16_t *soft;
int Panel::cols() const { return failed_ ? 0 : pool.cols(); } int Panel::rows() const { return failed_ ? 0 : pool.rows(); }
const char *area_name(int i) { return Pool::areaId(i); } int area_of(const uint8_t *from, int size) { return Pool::savedArea(from, size); }
static const char *const TUNED[TUNINGS] = {"roam", "food", "floor", "breeding", "wrap", "smooth"}; // their names in panel.h
float usual(int which) { const PoolUsual u = Pool::usual(); const float U[TUNINGS] = {u.margin * 100, 100, u.floor * 100, 100, 0, 0}; return U[which]; }
void Panel::log(char level, const char *format, ...) { char text[160]; va_list more; va_start(more, format); vsnprintf(text, sizeof text, format, more); va_end(more); said(level, text); }

/** The pool takes its memory here, before anything else of the firmware has taken much, and never again. What is kept decides the first
 * picture: the entities of Home Assistant only hear of it later (on_boot in tidepool.yaml). */
void Panel::start() {
  for (int i = 0; i < TUNINGS; i++) kept_.usually(TUNED[i], usual(i)); kept_.usually("crowd", roundf(Pool::usual().crowd * 100));
  const board::Shape shape = board::shape(); size_t bytes = 0; void *block = board::memory(bytes); PoolSize size = Pool::fit(shape.cols, shape.rows);
  size.zoomable = true;
  kept_.usually("zoom", shape.cols >= 64 && shape.rows >= 64 ? 75 : 100);
  // The pool's memory is asked for here and not by the pool, so that it can be given back (aside).
  if (!block) if (const size_t needs = Pool::needs(size); needs && (!bytes || needs <= bytes)) if ((own_ = malloc(needs))) { block = own_; bytes = needs; }
  failed_ = !pool.begin(size, block, bytes);
  if (!failed_) { room_ = pool.saveRoom(); file_ = (uint8_t *) malloc(4 + room_); failed_ = !file_; }
  if (failed_) log('E', "No pool: %s", pool.why()[0] ? pool.why() : "no memory beside it"); else { box_ = file_ + 4; log('I', "The pool has %dx%d LEDs and took %u KB", shape.cols, shape.rows, (unsigned) ((pool.holds() + 1023) / 1024)); }
  read_settings(); secret(); if (!failed_) apply(); mark_ = millis(); self = this;
  board::run([] { self->begin(); }, [] { self->turn(); });
}
int Panel::area_kept() const { const std::string id = kept_.text("area"); const int i = Pool::areaOf(id.c_str()); return i < 0 ? 0 : i; }
void Panel::apply() {
  zoom_ = 5 * (int)roundf(kept_.number("zoom") / 5);
  for (int i = 0; i < TUNINGS; i++) tune_[i] = (uint8_t) (kept_.number(TUNED[i]) + .5f); life_ = 0; for (int i = 0; i < LIFE_CHOICES; i++) if (LIFE_TIMES[i] <= kept_.number("life")) life_ = i;
  speed_ = kept_.number("speed") / 100; crowd_ = kept_.number("crowd") / 100; grown_ = kept_.number("age"); light_ = kept_.number("lit") > 0 ? kept_.number("brightness") / 100 : 0; place();
  const int i = area_kept(); fetch(std::string("/pool-") + area_name(i)); gap(); wanted_ = i;
}
void Panel::keep(const char *name, float v) { if (recalled_ && kept_.set(name, v)) keptAt_ = millis() | 1; } // written once it has been still for a moment, as a slider sends many
void Panel::keep(const char *name, const std::string &v) { if (recalled_ && kept_.set(name, v)) keptAt_ = millis() | 1; }
void Panel::area(int i) { if (!recalled_ || i < 0 || i >= Pool::areas()) return; wanted_ = i; keep("area", std::string(area_name(i))); }
void Panel::life(int i) { if (!recalled_ || i < 0 || i >= LIFE_CHOICES) return; life_ = i; keep("life", LIFE_TIMES[i]); }
void Panel::zoom(float percent) {
  if (!recalled_ || !(percent >= 50 && percent <= 150)) return;
  const int level = 5 * (int)roundf(percent / 5);
  zoom_ = level;
  keep("zoom", (float)level);
}
void Panel::tune(int i, float percent) { if (!recalled_ || !(percent >= 0 && percent <= 250)) return; tune_[i] = (uint8_t) (percent + .5f); keep(TUNED[i], (float) tune_[i]); }
/** One of the screens about the panel's own network, in place of the pool. False on a panel with too few LEDs for it: that one keeps its pool, and the words that pass say the same. */
bool Panel::notify(uint8_t *rgb) {
  static const char *const OFF[] = {"HOTSPOT", "OFF"}, *const STAYS[] = {"HOTSPOT", "OFF", "WI-FI", "STAYS ON"}, *const SET[] = {"WI-FI", "IS SET UP"}; const int cols = pool.cols(), rows = pool.rows(); const Glyph *font = Pool::font();
  switch (show_.screen) {
    case HotspotShow::TEXT: return passwordScreen(rgb, cols, rows, font, shown_, one_, two_, show_.aside(millis()));
    case HotspotShow::CODE: return codeScreen(rgb, cols, rows, code_);
    case HotspotShow::OFF: notice(rgb, cols, rows, font, OFF, 2); break;
    case HotspotShow::STAYS: notice(rgb, cols, rows, font, STAYS, 4); break;
    case HotspotShow::SET: notice(rgb, cols, rows, font, SET, 2); break;
    default: return false;
  }
  return true;
}
void Panel::work(Net net) {
  net_ = net; if (failed_) { static uint32_t told = 0; if (millis() - told > 60000) { told = millis(); log('E', "No pool: %s", pool.why()[0] ? pool.why() : "no memory beside it"); } return; }
  serve(); if (keptAt_ && millis() - keptAt_ > 3000) write_settings(); if (wipe_ && !wiped_) wipe();
  // The hardware's own watchdog only sees this core. A pool that stands still for 15 seconds is restarted from here; it comes by also while it is paused or dark.
  if (!updating_ && !wiped_ && frozen(millis(), mark_, 15000)) { log('E', "The pool stands still: restarting"); stuck(); mark_ = millis(); restart(); }
}
/** Keeps the pool in its file, as before a restart, and gives its memory back: 75 KB on a 32x32 panel, for the encrypted connection over which
 * a new version comes. The pool does not come back in this run: the panel restarts, into the new version or into this one, and goes on with
 * the pool from the file. False when the pool lives in memory of the board's own, or did not let go in three seconds. */
bool Panel::aside() { if (failed_ || !own_ || wiped_) return false; stop(); leave_ = true; for (const uint32_t t = millis(); !gone_ && millis() - t < 3000;) wait(5); return gone_; }
const char *Panel::guest_now() const { const int g = guest_now_; return g < 0 ? "none" : Pool::kind(g); }
const char *Panel::season_now() const { static const char *const S[] = {"winter", "spring", "summer", "autumn"}; const float y = year_; return y < 0 ? "none" : S[(int)(y * 4 + .5f) % 4]; }
static uint32_t began = 0; // when this pool was started, 0: long ago
/** What is chosen, as the pool takes it: before the first picture, and then before every one. */
void Panel::choose() {
  pool.zoom(zoom_);
  PoolSettings s = pool.settings(); const float crowd = crowd_; if (crowd > 0) s.crowd = crowd; s.pace = speed_; s.life = LIFE_TIMES[life_]; s.roam = pool.side() * tune_[0] * .01f; s.wrap = tune_[4];
  s.food = tune_[1] * .01f; s.floor = tune_[2] * .01f; s.breeding = fmaxf(.1f, tune_[3] * .01f); s.guests = GUEST_MINUTES[guests_]; s.names = NAME_SECONDS[names_]; s.nameFor = name_for_; pool.set(s);
}
void Panel::begin() { // which area and how full comes a moment later
  board::begin(); if (failed_) return; Pool::seed(board::random()); for (const uint32_t t = millis(); (wanted_ < 0 || crowd_ <= 0) && millis() - t < 3000;) wait(2);
  choose(); show(wanted_ >= 0 && wanted_ < Pool::areas() ? wanted_ : 0); wanted_ = -1;
}
// Rotation is a list of area IDs in the order chosen. Manual area changes
// still reach every habitat. Ignore entries from unknown firmware versions.
int Panel::next_rotation() const {
  const std::string list = kept_text("rotation");
  int first = -1, current = area_now();
  bool found = false;
  for (size_t start = 0; start < list.size();) {
    const size_t end = list.find(',', start);
    const int i = Pool::areaOf(list.substr(start, end-start).c_str());
    if (i >= 0) {
      if (first < 0) first = i;
      if (found && i != current) return i;
      found = found || i == current;
    }
    if (end == std::string::npos) break;
    start = end+1;
  }
  return first >= 0 ? first : (current+1) % Pool::areas();
}

void Panel::survey() {
  // Never let a reader delay the display. Visitors are recorded as they
  // arrive, even between updates to Home Assistant.
  const int guest = pool.guestNow();
  if (guest == previous_guest_ && surveyed_ && millis()-surveyed_ < 500) return;
  if (census_busy_.exchange(1, std::memory_order_acquire)) return;
  if (guest >= 0 && guest != previous_guest_) {
    auto &visits = census_.visitors;
    for (int i = 4; i > 0; --i) visits[i] = visits[i-1];
    visits[0] = guest;
  }
  previous_guest_ = guest;
  pool.census(census_.counts, 64);
  surveyed_ = millis();
  census_busy_.store(0, std::memory_order_release);
}

// Same order as the "Call an animal" select, excluding its "choose" entry.
// Even a full panel fits comfortably in a Home Assistant state.
std::string Panel::species_counts() {
  if (Pool::kinds() > 64) return "";
  if (!census_busy_.exchange(1, std::memory_order_acquire)) {
    published_ = census_;
    census_busy_.store(0, std::memory_order_release);
  }
  std::string out;
  for (int i = 0; i < Pool::kinds(); ++i) {
    if (i) out += ',';
    out += std::to_string(published_.counts[i]);
  }
  return out;
}

std::string Panel::recent_visitors() const {
  std::string out;
  for (int i : published_.visitors) {
    if (i < 0) break;
    if (!out.empty()) out += ',';
    out += Pool::kind(i);
  }
  return out.empty() ? "none" : out;
}

/** The pool that came in box_, or a new one. */
void Panel::show(int n) {
  fading_ = fade_.load() && area_ != n;
  surveyed_ = 0;
  area_ = n; began = 0; if (size_ > 0 && pool.load(n, box_, size_)) { pool.ripen(away_); } else { pool.area(n); began = millis() | 1; }
  size_ = 0;
  fade_start_ = millis();
}
/** Keeps the pool as it is now and, with next >= 0, asks for that area; until it comes this one goes on. */
void Panel::hand(int next, Then then) { size_ = pool.save(box_, room_); from_ = area_; to_ = next; then_ = then; young_ = began && millis() - began < 600000; job_ = ASKED; }
const char *Panel::hatched() { if (bornOut_ == bornIn_) return nullptr; const int s = born_[bornOut_ & 15]; bornOut_ = bornOut_ + 1; return Pool::kind(s); }

void Panel::turn() {
  mark_ = millis(); if (wipe_ || failed_) { board::dark(); wait(30); return; } // everything is being erased: nothing more is asked of the first core
  if (gone_) { wait(30); return; } // set aside (aside): the LEDs keep the last picture
  if (leave_ && job_ == NONE && !keep_) { free(own_); own_ = nullptr; if (soft) { free(soft); soft = nullptr; } gone_ = true; return; }
  static uint32_t last = micros(), told = last, held = 0, frames = 0, lit = 0, busy = 0, longest = 0; static PoolClock clock; static bool off = false;
  const auto take = [](volatile bool &v) { const bool x = v; if (x) v = false; return x; }; const int areas = Pool::areas(), cols = pool.cols(), rows = pool.rows();
  uint32_t down = board::keys(), hit = down & ~held; held = down; const bool both = (down & 96) == 96; if (both) hit &= ~96u; else if (down & 96 && millis() - lit > 150) { lit = millis(); hit |= down & 96; }
  // While the password or the code of the panel's own network shows, the brightness keys change how bright that is and not the pool.
  const int brighter = show_.words() ? (hit & 32 ? 1 : 0) - (hit & 64 ? 1 : 0) : 0; if (show_.words()) hit &= ~96u; if (hit >> 4 & 7) keys_ = keys_ | (hit >> 4 & 7);
  static Erase erase; const int left = erase.step(take(erase_), both, hit & 31, millis()); if (left < 0) { wipe_ = true; return; } // both brightness keys held: panel.h
  // The volume keys and the panel's own network (hotspot.h). What they ask of the Wi-Fi goes to the first core.
  static HotspotKeys volume; const Net net = (Net) net_; if (const int ask = show_.step(net, volume.step(down & 128, down & 256, both || left != 0, millis()), coded_, millis(), brighter); ask) ask_ = (uint8_t) ask;
  const bool screen = show_.screen != HotspotShow::POOL;
  if (const unsigned tap=tap_.exchange(0,std::memory_order_acquire)) {
    const unsigned pos=tap-1;
    pool.feed((pos%32+.5f)*pool.wide()/32,(pos/32+.5f)*pool.high()/32);
  }
  if (take(feed_) || hit & 1) pool.feed(); if (take(next_) || hit & 2) wanted_ = ((job_ == ASKED && to_ >= 0 ? to_ : area_) + 1) % areas; if (take(guest_)) pool.guest(); if (take(name_)) pool.name();
  static uint32_t kept = millis(); if (job_ == DONE) { if (to_ >= 0) show(to_); if (then_ == FRESH) pool.fill(); if (then_ == EGGS) pool.eggs(); if (then_ == FRESH || then_ == EGGS) began = millis() | 1; if (then_ != STAY) keep_ = true; job_ = NONE; }
  static Then wish = STAY; if (take(fresh_) || hit & 4) wish = FRESH; if (take(hatch_) || hit & 8) wish = EGGS; if (take(back_)) wish = BACK;
  if (job_ == NONE) { if (wish != STAY) { hand(-1, wish); wish = STAY; } else if (const int n = wanted_; n >= 0) { wanted_ = -1; if (n != area_ && n < areas) { hand(n); kept = millis(); } } else if (keep_ || millis() - kept > 1800000) { hand(-1); keep_ = false; kept = millis(); } }
  const float previousSide = pool.side();
  choose();
  const bool resized = previousSide != pool.side();
  if (const uint32_t s = ripen_; s) { ripen_ = 0; pool.ripen(s); }
  if (const int v = visitor_; v >= 0) { visitor_ = -1; pool.visit(v); }
  if (take(scare_)) pool.scare();
  // Night comes and goes slowly, whatever the sun's height does from one reading to the next.
  static float dusk = -1; const float night = night_; dusk = night < 0 || dusk < 0 ? night : dusk + (night - dusk < -.002f ? -.002f : night - dusk > .002f ? .002f : night - dusk);
  PoolReadings air; air.temp = temp_; air.hum = hum_; air.co2 = co2_; air.dust = pm_; air.night = dusk; air.year = year_; air.grown = air.year < 0 ? 1 : fminf(1, grown_ / (float)GROWN_IN); pool.sense(air);

  // A screen that a key asked for shows on a dark panel too, as the countdown does. The password and the code have a brightness of their own (HotspotShow::level).
  const float set = light_, light = left > 0 ? fmaxf(set, .5f) : !screen || (set <= 0 && !show_.byKey) ? set : show_.words() ? show_.light(millis()) : fmaxf(set, .5f), speed = speed_; const uint32_t now = micros(); const int ticks = clock.advance((now - last) * 1e-6f, paused_ ? 0 : speed); last = now;
  if (now - told > 5000000) { fps_ = frames * 1e6f / (now - told); work_ = frames ? busy * 1e-3f / frames : 0; most_ = longest * 1e-3f; told = now; frames = busy = longest = 0; }
  static uint32_t dark = 0; static bool gliding = false; if (light <= 0) { pool_snapshot.capture(nullptr, cols, rows); if (!off) { board::dark(); dark = millis(); } off = true; gliding = false; clock = {}; if (millis() - dark > 10000 && !paused_) { pool.ripen((millis() - dark) * .001f); dark = millis(); egg_ = pool.nextEgg(); } wait(30); return; } off = false; // eggs go on in the dark
  board::brightness(fmaxf(.02f, light * (screen ? 1 : 1 - .55f * fmaxf(0, dusk))));
  if (resized) gliding = false;
  if (!ticks && !resized) { if (left <= 0 && !screen && (!fading_ || !paused_)) { wait(1); return; } wait(20); } // the countdown and the screens of the panel's own network show on a paused pool too
  for (int n = 0; n < ticks; n++) {
    pool.step(PoolClock::STEP);
    for (int s; (s = pool.hatched()) >= 0;) if (LIFE_TIMES[life_] >= 36) { born_[bornIn_ & 15] = (uint8_t) s; bornIn_ = bornIn_ + 1; }
  }
  uint8_t *rgb = pool.picture(clock.ahead()); const int bytes = cols * rows * 3;
  // Smooth motion: every LED goes a quarter of the way to its new color with each picture, which is the page's glide of about a tenth of a second at 30 pictures a second.
  // Kept in 256ths, so that a slow change still arrives.
  if (!tune_[5] && soft) { free(soft); soft = nullptr; } else if (tune_[5] && !soft) soft = (uint16_t *) malloc(sizeof(uint16_t) * bytes);
  if (tune_[5] && soft) { uint16_t *__restrict s = soft; uint8_t *__restrict p = rgb; for (int i = 0; i < bytes; i++) { const int to = p[i] << 8; s[i] = gliding ? s[i] + (to - s[i]) * 62 / 256 : to; p[i] = (s[i] + 128) >> 8; } gliding = true; } else gliding = false;
  if (fading_) {
    const uint32_t age = millis()-fade_start_;
    if (age >= 800 || !fade_.load()) fading_ = false;
    else for (int i = 0; i < bytes; ++i) rgb[i] = rgb[i] * age / 800;
  }
  survey();
  // Save only the pool. Network credentials and setup overlays must stay on the LEDs.
  pool_snapshot.capture(set > 0 ? rgb : nullptr, cols, rows);
  // A screen about the panel's own network takes the pool's place. While that network is open and the pool shows, the pool has a small sign in its corner and once a minute words pass: on a panel
  // that lost its Wi-Fi they say which key shows the password, and on one with too few LEDs for the screen they say the password itself.
  static uint32_t opened = 0; static const int UP = board::beside(32), DOWN = board::beside(64); const bool drawn = screen && notify(rgb); if (drawn && show_.words()) keyHint(rgb, cols, rows, UP, DOWN, millis());
  if (drawn || (net != OPEN_NEW && net != OPEN_LOST)) opened = 0; else { if (!opened) opened = millis() | 1; openSign(rgb, cols, rows); if (const int shift = hintShift(millis() - opened); shift >= 0 && hint_[0]) words(rgb, cols, rows, Pool::font(), hotspot_words(), shift); }
  if (left > 0) countdown(rgb, cols, rows, Pool::font(), left);
  board::show(rgb);
  animals_ = pool.animals(); egg_ = pool.nextEgg(); guest_now_ = pool.guestNow(); frames++; { const float seen = board::light(), had = glow_; glow_ = seen < 0 ? -1 : had < 0 ? seen : had + (seen - had) * .05f; } const uint32_t took = micros() - now; busy += took; if (took > longest) longest = took;
}
} }
