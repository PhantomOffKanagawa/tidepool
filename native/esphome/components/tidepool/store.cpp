// Pools as files in the board's store (board.h): one for each area, under 3 KB. The first core does all reading and writing; the second one
// hands over a pool and gets one back (job_), as it must stand still for a moment whenever flash is written.
#include "pool_panel.h"
#include "board.h"
#include "choices.h"
#include "types.h"
#include <cctype>
namespace esphome { namespace tidepool {
using board::millis; using board::wait;
static const char *const LAST = "/last"; // the pool that was there before an area began again
static std::string path(int area) { return std::string("/pool-") + area_name(area); }
static const char *const KEPT = "/settings", *const NEXT = "/settings.new", *const OLD_LIFE = "/life", *const OLD_TUNING = "/tuning";
/** The settings by name (panel.h). A panel from before that file has two small ones, which are taken over once. */
void Panel::read_settings() {
  std::string all(4096, 0); const int size = board::read(KEPT, (uint8_t *) all.data(), (int) all.size());
  if (size >= 0 && kept_.read(all.data(), size)) return; uint8_t v[TUNINGS], one = 0;
  const int life = board::read(OLD_LIFE, &one, 1) == 1 ? one : -1, count = board::read(OLD_TUNING, v, sizeof v);
  if (life < 0 && count <= 0) return; kept_.old(life >= 0 && life < LIFE_CHOICES ? LIFE_TIMES[life] : 0, v, count); keptAt_ = millis() | 1;
}
/** Written beside the file and then put in its place in one step: a power cut leaves the old file or the new one, never half of one. */
void Panel::write_settings() {
  keptAt_ = 0; if (wiped_) return; const std::string all = kept_.write();
  if (!board::write(NEXT, (const uint8_t *) all.data(), (int) all.size()) || !board::rename(NEXT, KEPT)) { board::remove(NEXT); log('W', "The settings could not be kept"); return; }
  board::remove(OLD_LIFE); board::remove(OLD_TUNING); log('D', "Kept the settings: %d bytes", (int) all.size());
}
/** The password of the panel's own network: the one the build was given, else the one this panel made, else a new one from the board's dice,
 * which is then kept. With it the two lines for the LEDs, the code for a phone's camera, and the words that pass along the bottom. It is here
 * and not in pool_panel.cpp because that file is built for speed, which makes the code that works out the QR code four times as large. */
void Panel::secret() {
  if (!pass_[0]) {
    const std::string kept = kept_.text("hotspot-password");
    if (ownPassword(kept.c_str())) snprintf(pass_, sizeof pass_, "%s", kept.c_str()); else { makePassword(pass_, board::random); kept_.set("hotspot-password", std::string(pass_)); keptAt_ = millis() | 1; }
  }
  snprintf(shown_, sizeof shown_, "%s", network_); for (char &c : shown_) c = toupper(c);
  const bool said = passLines(Pool::font(), cols() ? cols() : 32, pass_, one_, two_); char join[Qr::MOST + 2]; coded_ = joinText(join, sizeof join, network_, pass_) > 0 && code_.make(join);
  snprintf(hint_, sizeof hint_, said ? "NO WI-FI - JOIN %s - PASSWORD %s%s" : "NO WI-FI - JOIN %s - THE PASSWORD IS %s %s", shown_, one_, two_);
  lostWords(lost_, sizeof lost_, shown_);
}
/** Wi-Fi, the key of Home Assistant and whatever else the firmware keeps, every pool and every setting; then a restart, into the panel's own network. */
void Panel::wipe() { wiped_ = true; log('W', "Erasing Wi-Fi, pools and settings"); board::format(); forget(); restart(); }
/** The pool stood still (pool_panel.cpp). Right after a start the pool that was kept is the likely reason and would do it again at once, so it goes. */
void Panel::stuck() { kept_.set("freezes", kept_.number("freezes") + 1); write_settings(); if (millis() < 120000) board::remove(path(area_).c_str()); wiped_ = true; }
/** A saved pool into box_; since_: when it was left, 0: not known. */
void Panel::fetch(const std::string &file) {
  size_ = 0; since_ = 0; if (!file_) return; const int n = board::read(file.c_str(), file_, 4 + room_) - 4; if (n <= 0) return;
  uint32_t when; memcpy(&when, file_, 4); size_ = n; since_ = when;
}
/** A pool's bytes in four letters, for the log: the same sum after a restart or a new version says that every animal came back as it was kept. */
static unsigned sum_of(const uint8_t *p, int n) { uint32_t h = 2166136261u; while (n-- > 0) h = (h ^ *p++) * 16777619u; return (h ^ h >> 16) & 0xffff; }
void Panel::put(int area) {
  if (size_ <= 0 || area < 0 || wiped_) return; const uint32_t when = clock_; memcpy(file_, &when, 4);
  if (!board::write(path(area).c_str(), file_, 4 + size_)) log('W', "This pool could not be kept"); else log('D', "Kept %s: %d bytes, sum %04x", area_name(area), (int) size_, sum_of(box_, size_));
}
/** What the second core asks for: keep the pool that it wrote into box_, and bring the one of another area. */
void Panel::serve() {
  if (job_ != ASKED) return; put(from_); size_ = 0; if (to_ >= 0) { fetch(path(to_)); gap(); }
  // Before an area begins again its pool becomes the last one, unless it has only just begun itself: pressed twice by mistake, the good one is still there.
  if ((then_ == FRESH || then_ == EGGS) && !young_) board::rename(path(from_).c_str(), LAST);
  if (then_ == BACK) { // what it takes the place of is the last one now, so that this can be undone too
    fetch(LAST); away_ = late_ = 0; const int area = area_of(box_, size_); if (area < 0) { size_ = 0; log('W', "There is no pool to bring back"); } else { to_ = area; if (area != from_ || !young_) board::rename(path(area).c_str(), LAST); log('I', "Brought back %s", area_name(area)); }
  }
  job_ = DONE;
}
/** How long the pool in box_ has been away. Right after a start the time is not known yet; then it is told later. */
void Panel::gap() { away_ = late_ = 0; if (!size_ || !since_) return; if (clock_) away_ = clock_ > since_ ? clock_ - since_ : 0; else late_ = since_; log('I', "A pool of %d bytes (sum %04x) goes on, %u seconds later%s", (int) size_, sum_of(box_, size_), (unsigned) away_, clock_ ? "" : " or more"); }
void Panel::clock(uint32_t now) {
  if (now) { clock_ = now; if (const uint32_t l = late_; l) { late_ = 0; if (now > l + millis() / 1000) ripen_ = now - l - millis() / 1000; } }
  if (!recalled_) return; float day = kept_.number("day"); if (days_.step(now, millis(), day) && grown_ < 255) grown(grown_ + 1); keep("day", day);
}
void Panel::stop() { // a restart, or a new version
  if (wiped_ || failed_) { if (keptAt_ && !wiped_) write_settings(); return; } if (keptAt_) write_settings(); if (gone_) return; serve(); keep_ = true; for (const uint32_t t = millis(); keep_ && millis() - t < 400;) wait(5); for (const uint32_t t = millis(); job_ != ASKED && millis() - t < 100;) wait(5); serve();
}
} }
