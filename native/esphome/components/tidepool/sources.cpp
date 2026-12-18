// Which sensors of Home Assistant the pool follows, chosen while it runs. ESPHome can do this for the inputs of its wizard (api_wizard.cpp);
// here the choice comes from a text field that the panel remembers. Apart from tidepool.cpp, as it was when that file also had the board's headers, which clash with these.
#include "tidepool.h"
#include "esphome/components/api/api_connection.h"
#include "esphome/components/api/api_server.h"
#include "esphome/components/api/api_wizard.h"
#include "esphome/core/helpers.h"
#include "esphome/core/log.h"
namespace esphome { namespace tidepool {
static const char *const SENSORS[4] = {"temp_source", "hum_source", "co2_source", "pm_source"}; // ids in tidepool.yaml
static const char *const FROM[4] = {"temperature-from", "humidity-from", "co2-from", "dust-from"}; // their names in panel.h
std::string Tidepool::chosen(int which) const { return kept_.text(FROM[which]); }
void Tidepool::source(int which, const std::string &entity) {
  if (!recalled_) return; const char *sensor = SENSORS[which]; // the fields start empty, before what is kept was read
  const uint32_t key = fnv1_hash(sensor); size_t from = entity.find_first_not_of(" \t"), to = entity.find_last_not_of(" \t"); std::string id = from == std::string::npos ? "" : entity.substr(from, to - from + 1);
  if (!id.empty() && id.find('.') == std::string::npos) { ESP_LOGW("pool", "'%s' is not an entity ID such as sensor.bedroom_co2", id.c_str()); id.clear(); }
  keep(FROM[which], id);
  for (int i = 0; i < API_WIZARD_INPUT_COUNT; i++) {
    const api::WizardInputEntry &e = api::API_WIZARD_INPUTS[i]; if (e.key != key || id.size() >= api::WIZARD_ENTITY_ID_BUFFER_SIZE) continue;
    memcpy(e.entity_id, id.c_str(), id.size() + 1); api::APIServer *server = api::global_api_server; if (!server) return;
    if (!strcmp(sensor, "temp_source")) { // its unit too; that may come after the first reading
      fahrenheit_ = false; reading_ = NAN;
      if (!asked_) { asked_ = true; server->subscribe_home_assistant_state(e.entity_id, "unit_of_measurement", [this](StringRef unit) { const bool f = strstr(unit.c_str(), "F") != nullptr; if (f != fahrenheit_) { fahrenheit_ = f; if (!std::isnan(reading_)) again_ = true; } }); }
    }
    server->update_state_subscription_entity_id(e.entity_id); if (!id.empty()) for (auto &client : server->active_clients()) client->resend_state_subscriptions(e.entity_id);
  }
}
} }
