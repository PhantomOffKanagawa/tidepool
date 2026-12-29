// The pool on a panel, whatever board it has: what is asked of it, what it keeps, its keys, the handing over of pools between the two cores,
// and the loop that makes the pictures. Nothing of ESPHome, Arduino or a board's driver is included here, in pool_panel.cpp or in store.cpp:
// the pool comes through pool_api.h, the hardware through board.h, and the firmware around it through three functions that tidepool.cpp
// fills in (restart, forget, said). A computer compiles and runs this too, with the board in boards/host (test/boards.test.mjs).
#pragma once
#include <cstring>
#include <atomic>
#include <string>
#include "hotspot.h"
#include "panel.h"
#include "pool_api.h"
namespace esphome { namespace tidepool {
const char *area_name(int i); int area_of(const uint8_t *from, int size); float usual(int which); constexpr int TUNINGS = 6;
/** The pool runs on the second core, the firmware on the first. What is asked here is taken over between two pictures. */
class Panel {
 public:
  // The renderer hands one complete census to the ESPHome core at a time.
  struct Census {
    uint16_t counts[64]{};
    int visitors[5]{-1,-1,-1,-1,-1};
  };
  std::string species_counts();
  std::string recent_visitors() const;
  int next_rotation() const;
  void fade(bool on) { fade_ = on; keep("fade", on ? 1 : 0); }
  virtual ~Panel() = default;
  /** On the first core. start: once, before anything else; it takes the pool's memory and reads what was kept. work: again and again; net says
   *  how the panel stands with Wi-Fi, for what the LEDs show about its own network. stop: before a restart or a new version. */
  void start(); void work(Net net); void stop();
  // asked for once
  // Publish a complete LED position across cores in one operation. Zero means idle.
  void feed_at(const std::string &point) {
    unsigned value=0,col=0,digits=0;
    bool comma=false;
    for (char c:point) {
      if (c==',' && !comma && digits) { col=value; comma=true; value=digits=0; continue; }
      if (c<'0' || c>'9' || ++digits>2) return;
      value=value*10+c-'0';
      if (value>31) return;
    }
    if (comma && digits) tap_.store(1+col+32*value,std::memory_order_release);
  }
  void feed() { feed_ = true; } void fresh() { fresh_ = true; } void hatch() { hatch_ = true; } void scare() { scare_ = true; } void next() { next_ = true; } /** The pool that was there before the last fresh() or hatch(). */ void back() { back_ = true; } void guest() { guest_ = true; } void name() { name_ = true; }
  /** Everything is erased after a countdown on the LEDs: Wi-Fi, the key of Home Assistant, the pools and all settings. Asked again while it counts, it stops. */ void erase() { erase_ = true; }
  void area(int i); void visitor(int i) { visitor_ = i; }
  // how it should be. light: 0 off .. 1. guests, names: which of GUEST_MINUTES and NAME_SECONDS in choices.h
  void light(float v) { if (recalled_) light_ = v; } void pause(bool on) { paused_ = on; } void speed(float percent) { if (recalled_) speed_ = percent / 100; keep("speed", percent); } void crowd(float percent) { if (recalled_) crowd_ = percent / 100; keep("crowd", percent); } void guests(int i) { guests_ = i; } void names(int i) { names_ = i; } void name_for(float s) { name_for_ = s; keep("name-for", s); }
  /** What the light is set to, to be kept: after a start the panel is as bright as it was, or as dark. */
  void lit(bool on, float brightness) { keep("lit", on); if (on) keep("brightness", roundf(brightness * 100)); }
  void air(float temp, float hum, float co2, float pm) { temp_ = temp; hum_ = hum; co2_ = co2; pm_ = pm; }
  /** The settings (panel.h) are kept in a file by their names, never in ESPHome's own block, where a new version would move them. keep() is what an entity calls when it changes; until recall(), which on_boot calls, nothing is kept: every entity first reports the value it is made with.
   * kept() is what an entity shows after a start. usually(): what a setting is until somebody changes it. */
  void recall() { recalled_ = true; } void keep(const char *name, float v); void keep(const char *name, const std::string &v); float kept(const char *name) const { return kept_.number(name); } std::string kept_text(const char *name) const { return kept_.text(name); }
  void usually(const char *name, float v) { kept_.usually(name, v); place(); } void usually(const char *name, const std::string &v) { kept_.usually(name, v); } int area_kept() const;
  /** 0 by day .. 1 at night; below 0: no night. */
  void night(float v) { night_ = v; }
  /** Night by the height of the sun in degrees (nightOf in panel.h). */
  void sun(float elevation) { night(nightOf(elevation)); }
  /** Once a second. wanted: day and night is switched on. home: the height of the sun as Home Assistant says it now, NAN when it says nothing. Then the panel works it out
   * from its clock and the place it was last told, and without those it stays day. */
  void daylight(bool wanted, float home) { const uint32_t now = clock_; if (!wanted) night(-1); else if (!std::isnan(home)) sun(home); else if (now && !std::isnan(latitude_) && !std::isnan(longitude_)) sun(sunHeight(now, latitude_, longitude_)); else night(-1); }
  /** Where the panel hangs, from Home Assistant's home: kept in tenths of a degree, which is enough for the sun and says no address. */
  void place(float latitude, float longitude) { if (std::isnan(latitude) || std::isnan(longitude)) return; keep("latitude", roundf(latitude * 10) / 10); keep("longitude", roundf(longitude * 10) / 10); place(); }
  bool south() const { return latitude_ < 0; }
  /** The day of the year, 1..366; 0: no seasons. choice: 0 by the date, 1 winter .. 4 autumn. */
  void season(int day, bool south, int choice) { year_ = choice ? (choice - 1) * .25f : day ? fmodf((day + 9.5f) / 365.2425f + (south ? .5f : 0), 1) : -1; }
  /** The days since this pool was started, which the panel counts itself (Days in panel.h). */
  void grown(float days) { if (recalled_) grown_ = days; keep("age", days); } float age() const { return grown_; }
  /** How long a life takes: which of LIFE_TIMES in choices.h. Kept as times ten minutes. */
  void life(int i); int life_now() const { return life_; }
  /** In percent: 0 how far past the edge animals swim (of the panel's width), 1 food, 2 brightness of the floor, 3 how often eggs are laid; 4 is 1 when the pool is a loop, 5 when the LEDs fade. */
  void zoom(float percent);
  void tune(int which, float percent); float tuned(int which) const { return tune_[which]; }
  /** Once a second: seconds since 1970, 0 when not known. Eggs go on ripening while their pool is not shown or the power is off, and the days are counted. */
  void clock(uint32_t now);
  /** While a new version is written the second core is held still again and again: then it is not taken for frozen. */
  void updating(bool on) { updating_ = on; }
  bool aside(); bool away() const { return gone_; }
  /** Before start(): the name of the panel's own network, and the password that the build was given for it. Without one the panel makes its
   *  own at the first start and keeps it with the settings, so erasing everything makes a new one. */
  void hotspot(const std::string &name, const std::string &given) { snprintf(network_, sizeof network_, "%s", name.c_str()); snprintf(pass_, sizeof pass_, "%s", given.c_str()); }
  /** The password of the panel's own network, from start() on. It is for the firmware's Wi-Fi and for the LEDs, and for nothing else: never write it to the log or show it in Home Assistant. */
  const char *hotspot_password() const { return pass_; }
  /** False when the panel's own network was turned off with the volume keys: then the firmware does not open it, also not after a restart. */
  bool hotspot_allowed() const { return kept_.number("hotspot") > 0; }
  /** What the volume keys ask of the firmware's Wi-Fi, once for each time (HotspotShow::Ask): open the network now, allow it again, or close it and leave it closed. The choice is kept here. */
  int hotspot_asked() { const int ask = ask_; if (!ask || !recalled_) return 0; ask_ = 0; keep("hotspot", ask != HotspotShow::CLOSE); return ask; }
  /** For Home Assistant, in words. */
  const char *hotspot_now() const { const Net net = (Net) net_; return !hotspot_allowed() ? "off by the keys" : net == OPEN_NEW || net == OPEN_LOST ? "open" : "opens when Wi-Fi is lost"; }
  /** What the LEDs show about that network now (HotspotShow::Screen), and whether the small sign is in the pool's corner. */
  /** The words that pass over the pool while the panel's own network is open: on a panel that lost its Wi-Fi they never say the password. */
  const char *hotspot_words() const { return (Net) net_ == OPEN_LOST ? lost_ : hint_; }
  int hotspot_screen() const { return show_.screen; } bool hotspot_sign() const { return show_.sign((Net) net_); }
  /** How often the panel restarted itself because the pool stood still. */
  float freezes() const { return kept_.number("freezes"); }
  // how it is
  int area_now() const { return area_; } int animals() const { return animals_; } /** Hours until the next egg hatches; NAN: there is none. */ float next_egg() const { const float s = egg_; return s < 0 ? NAN : s / 3600; } float fps() const { return fps_; } /** How light the room is, 0 to 100, smoothed over about a second; NAN on a board without the sensor. The scale is that of the eye, not of the sensor: every doubling of the light adds the same amount, because a lit room is only a hundredth of what the sensor can tell and sunlight is all of it. */ float room_light() const { const float v = glow_; return v < 0 ? NAN : 100 * logf(1 + v * 4095) / logf(4096); } /** Milliseconds of work for one picture, on average and at most; a thirtieth of a second is there. */ float work() const { return work_; } float most_work() const { return most_; } const char *guest_now() const; const char *season_now() const;
  /** Which of the panel's own keys were pressed since the last time that change something ESPHome remembers: 1 lights, 2 brighter, 4 darker. */
  int keys() { const int k = keys_; keys_ = 0; return k; }
  /** The kind that has just hatched, once for each, or nullptr; only in lives of six hours and more. */
  const char *hatched();
  /** How many LEDs the pool fills; 0 when it could not be started. */
  int cols() const; int rows() const;
  /** On the second core (board::run). */
  void begin(); void turn();
 protected:
  Census census_, published_;
  std::atomic<unsigned> census_busy_{0};
  std::atomic<bool> fade_{false};
  uint32_t surveyed_ = 0;
  int previous_guest_ = -1;
  uint32_t fade_start_ = 0;
  bool fading_ = false;
  void survey();
  /** What the firmware around the pool does for it, the same on every board (tidepool.cpp). restart: after everything was told to stop.
   *  forget: erase what the firmware itself keeps, such as the Wi-Fi. said: one line for the log; level is E, W, I or D. */
  virtual void restart() = 0; virtual void forget() = 0; virtual void said(char level, const char *text) = 0;
  void log(char level, const char *format, ...) __attribute__((format(printf, 3, 4)));
  /** room_: how many bytes a pool of this size takes at most when it is kept (Pool::saveRoom); box_ has that many, after the four bytes that say when. */
  int room_ = 0; uint8_t *file_ = nullptr, *box_ = nullptr; bool failed_ = false; enum Job : uint8_t { NONE, ASKED, DONE }; enum Then : uint8_t { STAY, FRESH, EGGS, BACK }; /* after it was kept */ volatile Then then_ = STAY; volatile bool young_ = false, back_ = false; volatile uint8_t born_[16]; volatile uint8_t bornIn_ = 0, bornOut_ = 0; // store.cpp: box_ belongs to the first core while ASKED and to the second one otherwise
  volatile Job job_ = NONE; volatile int size_ = 0, from_ = -1, to_ = -1, life_ = 0; volatile uint32_t since_ = 0, clock_ = 0, late_ = 0, away_ = 0, ripen_ = 0; volatile bool keep_ = false; volatile float egg_ = -1;
  volatile int zoom_ = 100;
  volatile uint8_t tune_[TUNINGS]{}; uint32_t keptAt_ = 0; Settings kept_; Days days_; void read_settings(); void write_settings(); void apply(); void place() { latitude_ = kept_.number("latitude"); longitude_ = kept_.number("longitude"); } void wipe(); void stuck(); void fetch(const std::string &file); void put(int area); void serve(); void gap(); void hand(int next, Then then = STAY); void show(int area); void choose();
  void *own_ = nullptr; volatile bool leave_ = false, gone_ = false; // the pool's memory when it was asked for here; aside()
  bool recalled_ = false, wiped_ = false, updating_ = false; float latitude_ = NAN, longitude_ = NAN; char hint_[112]{}, lost_[80]{};
  /** The panel's own network: its name, its password and the two lines the LEDs show of it, the code that joins it, and what the LEDs show now. All but show_ are written once, in start(); show_ belongs to the second core. */
  char network_[33]{}, pass_[64]{}, shown_[33]{}, one_[32]{}, two_[32]{}; Qr code_; bool coded_ = false; HotspotShow show_; void secret(); bool notify(uint8_t *rgb);
  volatile bool erase_ = false, wipe_ = false; volatile uint8_t net_ = ALONE, ask_ = 0; volatile uint32_t mark_ = 0; // wiped_: nothing is written any more; net_: how it stands with Wi-Fi; ask_: what the volume keys ask of the Wi-Fi; mark_: when the second core last came by
  std::atomic<unsigned> tap_{0};
  volatile bool ready_ = false, feed_ = false, fresh_ = false, hatch_ = false, scare_ = false, next_ = false, guest_ = false, name_ = false, paused_ = false;
  volatile int wanted_ = -1, visitor_ = -1, guests_ = 0, names_ = 0, area_ = 0, animals_ = 0, guest_now_ = -1, keys_ = 0;
  volatile float light_ = .5f, speed_ = 1, crowd_ = 0, name_for_ = 0, night_ = -1, year_ = -1, grown_ = 255, fps_ = 0, glow_ = -1, work_ = 0, most_ = 0, temp_ = NAN, hum_ = NAN, co2_ = NAN, pm_ = NAN;
};
} }
