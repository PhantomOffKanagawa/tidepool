// The pool as a part of ESPHome: starts it, lets it work, and does for it what only the firmware can (restart, forget, log). The pool's side
// is Panel (pool_panel.cpp), the hardware is in native/boards.
#include "tidepool.h"
#include "esphome/core/application.h"
#include "esphome/core/log.h"
#include "esphome/core/preferences.h"
#include "esphome/components/network/util.h"
#include "esphome/components/api/api_server.h"
#include "esphome/components/wifi/wifi_component.h"
#include "verify.h"
#include "esphome/core/version.h"
#ifdef USE_ESP32
#include <esp_system.h>
#else
#include <Arduino.h>
#include <WiFi.h>
#endif

namespace esphome { namespace tidepool {
static const char *const TAG = "tidepool";
// Turning the panel's own network off and on again needs four things of ESPHome's Wi-Fi that are not public there: whether there is such a
// network at all, and the three steps with which ESPHome itself opens and closes it. The class cannot be derived from, so they are reached
// the one way the language allows from outside: a template that is made for a member by name may name any member. This holds for the
// version of ESPHome that scripts/native/esphome.mjs fetches; after changing that version, try the volume keys on a panel.
template <class Tag, typename Tag::type Member> struct Reach { friend typename Tag::type reach(Tag) { return Member; } };
struct HasAp { using type = bool wifi::WiFiComponent::*; friend type reach(HasAp); }; template struct Reach<HasAp, &wifi::WiFiComponent::has_ap_>;
struct SetUpAp { using type = void (wifi::WiFiComponent::*)(); friend type reach(SetUpAp); }; template struct Reach<SetUpAp, &wifi::WiFiComponent::setup_ap_config_>;
struct ListNetworks { using type = void (wifi::WiFiComponent::*)(); friend type reach(ListNetworks); }; template struct Reach<ListNetworks, &wifi::WiFiComponent::start_portal_scan_>;
struct ServePage { using type = void (wifi::WiFiComponent::*)(); friend type reach(ServePage); }; template struct Reach<ServePage, &wifi::WiFiComponent::start_ap_portal_>;
struct ShutAp { using type = void (wifi::WiFiComponent::*)(); friend type reach(ShutAp); }; template struct Reach<ShutAp, &wifi::WiFiComponent::disable_ap_>;
void Tidepool::allow_hotspot(bool on) { wifi::global_wifi_component->*reach(HasAp()) = on; }
/** As ESPHome does it for a panel that knows no Wi-Fi: the network, the list of networks around for the page, and the page. */
void Tidepool::open_hotspot() { auto *w = wifi::global_wifi_component; (w->*reach(SetUpAp()))(); if (!w->has_sta()) (w->*reach(ListNetworks()))(); (w->*reach(ServePage()))(); }
void Tidepool::close_hotspot() { auto *w = wifi::global_wifi_component; if (w->is_ap_active()) (w->*reach(ShutAp()))(); }

/** Before ESPHome's Wi-Fi starts: its own network gets the password of this panel (the one it made, or the one the build was given), and none
 * at all when the volume keys turned it off. The password is never written to the log: tidepool.yaml keeps ESPHome's Wi-Fi from doing so. */
void Tidepool::setup() {
  listen_to_cable(); open_door(); start(); refused_before(); wifi::WiFiAP own = wifi::global_wifi_component->get_ap(); own.set_password(hotspot_password()); wifi::global_wifi_component->set_ap(own); allow_hotspot(hotspot_allowed());
}
/** With only its own hotspot on, the Arduino core takes "join this network" for "open a hotspot with that name" (WiFiClass::_beginInternal), so a panel could never be given its Wi-Fi.
 * And once it has gone from the hotspot to a network it starts again, because nothing could connect to it then. Not under the hands of somebody
 * who sets the Wi-Fi up over the cable, though: a restart takes the port away, and the page that just said "connected" says "error". There the
 * panel waits: when Home Assistant has found it within three minutes, it needs no restart, and otherwise it restarts then, when the page is long done. */
void Tidepool::loop() {
  auto *const w = wifi::global_wifi_component; const bool joined = network::is_connected(), open = w->is_ap_active(); work(joined ? JOINED : !open ? ALONE : w->has_sta() ? OPEN_LOST : OPEN_NEW);
  // Without its own network ESPHome never switches the radio on for a panel that knows no Wi-Fi, and then a computer on the cable would see no networks to choose from.
  if (!listened_ && recalled_ && !hotspot_allowed() && !w->has_sta()) { listened_ = true; (w->*reach(ListNetworks()))(); }
  switch (hotspot_asked()) {
    case HotspotShow::OPEN: allow_hotspot(true); if (!joined && !open) { ESP_LOGI(TAG, "A volume key opens the panel's own network"); open_hotspot(); } break;
    case HotspotShow::ALLOW: allow_hotspot(true); break;
    case HotspotShow::CLOSE: allow_hotspot(false); ESP_LOGI(TAG, "The volume keys turn the panel's own network off"); close_hotspot(); break;
    default: break;
  }
#ifndef USE_ESP32
  if (WiFi.getMode() == WIFI_AP) { WiFi.mode(WIFI_AP_STA); hotspot_ = true; }
#endif
  answer_cable(); answer_names(); watch_join();
  // For whoever reads the log over the cable: what the panel is and how it is doing, in one line, soon after the start, when the network changes and every minute.
  // It names no network and no password; the address is the panel's own on the home's network, for whoever looks for it there.
  static uint32_t toldAt = 0; static int toldNet = -1; const int net = joined ? 3 : !open ? 0 : w->has_sta() ? 2 : 1;
  if (millis() > 3000 && (!toldAt || net != toldNet || millis() - toldAt > 60000)) {
#ifdef USE_ESP32
    char reason[24];
    snprintf(reason, sizeof reason, "ESP reset %d", (int)esp_reset_reason());
    const int free_kb = esp_get_free_heap_size() / 1024;
#else
    static const char *const WHY[] = {"unknown", "power on", "the reset key", "a restart that was asked for", "a restart by the program", "a debugger", "a glitch", "too little power"}; const int why = (int) rp2040.getResetReason();
    const char *reason = WHY[why >= 0 && why < 8 ? why : 0];
    const int free_kb = rp2040.getFreeHeap() / 1024;
#endif
    toldAt = millis() | 1; toldNet = net;
    char ip[network::IP_ADDRESS_BUFFER_SIZE], wifi[80]; if (joined) snprintf(wifi, sizeof wifi, "on Wi-Fi at %s", network::get_ip_addresses()[0].str_to(ip));
    ESP_LOGI(TAG, "Tidepool " ESPHOME_PROJECT_VERSION " on " TIDEPOOL_BOARD ": %s; its own network: %s; updates: %s; %d animals, %.0f pictures a second, %d KB of memory free; last start: %s",
             joined ? wifi : net == 2 ? "Wi-Fi lost" : w->has_sta() ? "joining Wi-Fi" : "no Wi-Fi set up", hotspot_now(), update_guard(), animals(), (double) fps(), free_kb, reason);
  }
  if (hotspot_ && joined) {
    hotspot_ = false;
    if (!improv_lately(180000)) { ESP_LOGI(TAG, "On Wi-Fi for the first time, restarting"); this->set_timeout(6000, []() { App.safe_reboot(); }); } // by then whoever set it up has the answer
    else { ESP_LOGI(TAG, "On Wi-Fi for the first time, set up over the cable: no restart while that is going on"); this->set_timeout(180000, []() { if (api::global_api_server != nullptr && api::global_api_server->is_connected()) { ESP_LOGI(TAG, "Home Assistant is connected: no restart needed"); return; } ESP_LOGI(TAG, "Nothing has connected since the Wi-Fi was set up, restarting"); App.safe_reboot(); }); }
  }
}
void Tidepool::on_shutdown() { stop(); }
void Tidepool::dump_config() { ESP_LOGCONFIG(TAG, "Tidepool: %d areas, %d kinds of animals, %dx%d LEDs; its own network: %s", Pool::areas(), Pool::kinds(), cols(), rows(), hotspot_now()); }
void Tidepool::restart() { App.safe_reboot(); }
void Tidepool::forget() { global_preferences->reset(); }
void Tidepool::said(char level, const char *text) {
  if (level == 'E') ESP_LOGE(TAG, "%s", text); else if (level == 'W') ESP_LOGW(TAG, "%s", text); else if (level == 'I') ESP_LOGI(TAG, "%s", text); else ESP_LOGD(TAG, "%s", text);
}
} }
