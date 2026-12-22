#pragma once
#include "esphome/core/component.h"
#include "pool_panel.h"
namespace esphome { namespace web_server { class WebServer; } namespace http_request { class HttpRequestUpdate; class OtaHttpRequestComponent; } }
namespace esphome { namespace tidepool {
/** The panel as a part of ESPHome. Nearly everything is Panel (pool_panel.h), which knows neither ESPHome nor the board; here is what only
 *  ESPHome can do: start and stop it, restart, write to the log, and ask Home Assistant for sensors. The entities are in tidepool.yaml. */
class Tidepool : public Component, public Panel {
 public:
  void setup() override; void loop() override; void on_shutdown() override; void dump_config() override;
  float get_setup_priority() const override { return setup_priority::HARDWARE; }
  /** From now on this entity of Home Assistant gives the temperature (0), humidity (1), CO2 (2) or fine dust (3); none when empty. In sources.cpp. */
  void source(int which, const std::string &entity); std::string chosen(int which) const;
  /** A reading of the temperature sensor, which comes in the unit that is chosen in Home Assistant. */
  bool reread() { const bool r = again_; again_ = false; return r; } float reading() const { return reading_; }
  float celsius(float v) { reading_ = v; return fahrenheit_ ? (v - 32) * 5 / 9 : v; }
  /** ESPHome's page of settings, when the program has one: then it is at /settings as well. */
  void settings_page(web_server::WebServer *page);
  /** Newer versions (newer.cpp). updates: ESPHome's Update and what installs for it. update_address: where they are announced has changed.
   *  look_for_newer: now, while the pool lives. install_begins, install_failed: what ESPHome says of a version that is fetched. */
  void updates(http_request::HttpRequestUpdate *entity, http_request::OtaHttpRequestComponent *install); void update_address(const std::string &address);
  std::string check_status = "Not checked yet";
  void look_for_newer(); void install_begins(); void install_failed(); void refused_before();
 protected:
  void restart() override; void forget() override; void said(char level, const char *text) override;
  /** The panel's own network, as the volume keys want it (tidepool.cpp). */
  void allow_hotspot(bool on); void open_hotspot(); void close_hotspot();
  /** Settings over the cable (usb_port.cpp, native/USB.md). */
  void listen_to_cable(); void answer_cable(); bool improv_lately(uint32_t ms) const;
  /** portal.cpp: the page with the choice between Wi-Fi and settings, and the names on the panel's own network. */
  void open_door(); void answer_names(); void watch_join();
  http_request::HttpRequestUpdate *newer_ = nullptr; http_request::OtaHttpRequestComponent *install_ = nullptr;
  bool hotspot_ = false, listened_ = false, fahrenheit_ = false, asked_ = false, again_ = false; float reading_ = NAN;
};
} }
