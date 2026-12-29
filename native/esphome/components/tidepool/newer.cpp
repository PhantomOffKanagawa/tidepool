// Asks GitHub where the latest release is (newer.h), tells ESPHome's Update what it found, and sets the pool aside when one is installed.
#include "tidepool.h"
#include "newer.h"
#include "verify.h"
#include "esphome/core/application.h"
#include "esphome/core/log.h"
#include "esphome/core/version.h"
#include "esphome/components/network/util.h"
#include "esphome/components/http_request/update/http_request_update.h"
#ifndef USE_ESP32
#include <Arduino.h>
#include <WiFiClientSecure.h>
namespace esphome { namespace tidepool {
static const char *const TAG = "tidepool";
// What ESPHome's Update shows is written here, as its own look would write it: its class takes no other way (see Reach in tidepool.cpp).
template <class Tag, typename Tag::type Member> struct Reach { friend typename Tag::type reach(Tag) { return Member; } };
struct Found { using type = update::UpdateInfo update::UpdateEntity::*; friend type reach(Found); }; template struct Reach<Found, &update::UpdateEntity::update_info_>;
struct State { using type = update::UpdateState update::UpdateEntity::*; friend type reach(State); }; template struct Reach<State, &update::UpdateEntity::state_>;

int newerLook(const char *address, Release &r, char *why, size_t room, int &least) {
  char host[80]; const char *path; int port; if (!addressParts(address, host, sizeof host, &port, &path)) { snprintf(why, room, "the address is not one that begins with https://"); return -1; }
  BearSSL::WiFiClientSecure line; line.setInsecure(); line.setBufferSizes(2048, 512); line.setTimeout(8000); // certificates cannot be checked on this chip: the signature of the update is what counts (verify.cpp)
  if (!line.connect(host, port)) { char said[60] = ""; line.getLastSSLError(said, sizeof said); snprintf(why, room, "no connection to %s (%s)", host, said[0] ? said : "no answer"); return -1; }
  least = rp2040.getFreeHeap(); char named[90]; if (port == 443) snprintf(named, sizeof named, "%s", host); else snprintf(named, sizeof named, "%s:%d", host, port);
  line.printf("GET %s HTTP/1.1\r\nHost: %s\r\nUser-Agent: tidepool/" ESPHOME_PROJECT_VERSION "\r\nAccept: */*\r\nConnection: close\r\n\r\n", path, named);
  // Only the head of the answer is read, a line at a time; what is longer than a line here is cut, and no line that matters is.
  char text[260]; int at = 0, status = 0, lines = 0; bool found = false, done = false; const uint32_t began = millis();
  while (!done && millis() - began < 8000 && (line.connected() || line.available())) {
    const int c = line.read(); if (c < 0) { delay(2); continue; } if (c == '\r') continue;
    if (c != '\n') { if (at < (int) sizeof text - 1) text[at++] = (char) c; continue; }
    text[at] = 0; at = 0; if (!lines++) status = !strncmp(text, "HTTP/", 5) && strchr(text, ' ') ? atoi(strchr(text, ' ') + 1) : -1;
    else if (!text[0]) done = true; else if (const char *to = headed(text, "location")) found = releaseAt(to, named, r);
  }
  if (const int now = rp2040.getFreeHeap(); now < least) least = now;
  line.stop();
  if (status >= 300 && status < 400 && found) return 1; if (status == 404) return 0;
  if (!done) snprintf(why, room, "%s did not answer to the end", host); else if (status >= 300 && status < 400) snprintf(why, room, "%s leads somewhere that is not a release", host); else snprintf(why, room, "%s answers %d and not where the latest release is", host, status);
  return -1;
}

/** After a start: what the last install said when it was refused, as long as the version that it was refused under still runs. */
#else
#include "update_key.h"
static constexpr const char *TAG = "tidepool";
namespace esphome { namespace tidepool {
#if UPDATE_KEY_BYTES
#if !CONFIG_SECURE_SIGNED_ON_UPDATE_NO_SECURE_BOOT || CONFIG_SECURE_BOOT
#error Expected signed app updates without hardware secure boot
#endif
const char *update_guard() { return "signed " UPDATE_KEY_NAME; }
#else
const char *update_guard() { return "unsigned development build"; }
#endif
void update_is_local(bool) {}
void update_failed() {}
void update_refused(const char *) {}
#endif
void Tidepool::refused_before() {
  static const char MINE[] = ESPHOME_PROJECT_VERSION " "; const std::string was = kept_text("refused"); if (was.empty()) return;
  if (!strncmp(was.c_str(), MINE, sizeof MINE - 1)) update_refused(was.c_str() + sizeof MINE - 1); else keep("refused", std::string());
}
void Tidepool::updates(http_request::HttpRequestUpdate *entity, http_request::OtaHttpRequestComponent *install) { newer_ = entity; install_ = install; }
/** Where ESPHome's own look reads: the address when it is a plain one, and otherwise nowhere, so that a look that Home Assistant asks for
 *  never opens an encrypted connection of the large kind while the pool lives. */
#ifdef USE_ESP32
void Tidepool::update_address(const std::string &address) { if (newer_) newer_->set_source_url(address.c_str()); }
#else
void Tidepool::update_address(const std::string &address) { if (newer_) newer_->set_source_url(!strncmp(address.c_str(), "http://", 7) ? address.c_str() : "http://update.invalid/none.json"); }
#endif
void Tidepool::look_for_newer() {
  const std::string at = kept_text("updates");
  if (!newer_ || at.empty()) { check_status = "Update address not set"; return; }
  if (!network::is_connected()) { check_status = "Check failed: Wi-Fi disconnected"; return; }
  if (newer_->state == update::UPDATE_STATE_INSTALLING) { check_status = "Installing"; return; }
  if (away()) { check_status = "Pool busy: try again"; return; }
  check_status = "Checking";
#ifdef USE_ESP32
  newer_->update();
#else
  const int room = rp2040.getFreeHeap(), needs = (int) updateNeeds(at.c_str());
  if (room < needs) { check_status = "Check failed: insufficient free memory"; ESP_LOGW(TAG, "Only %d bytes of memory are free, and looking for a newer version takes %d: not looking", room, needs); return; }
  if (strncmp(at.c_str(), "https:", 6)) { newer_->update(); return; } // a plain address: ESPHome reads the file that announces the version
  Release r; char why[120] = ""; int least = room; const uint32_t began = millis(); const int found = newerLook(at.c_str(), r, why, sizeof why, least);
  if (!found) { check_status = "Check failed: release not found (404)"; return; }
  if (found < 0) { check_status = std::string("Check failed: ") + why; ESP_LOGW(TAG, "Could not look for a newer version: %s", why); return; }
  update::UpdateInfo &info = newer_->*reach(Found()); const bool had = newer_->state == update::UPDATE_STATE_AVAILABLE;
  info.current_version = ESPHOME_PROJECT_VERSION; info.latest_version = r.version; info.title = "Tidepool"; info.md5.clear(); info.firmware_url = r.update; info.has_progress = false;
  const bool is = info.latest_version != info.current_version; newer_->*reach(State()) = is ? update::UPDATE_STATE_AVAILABLE : update::UPDATE_STATE_NO_UPDATE; newer_->publish_state();
  ESP_LOGI(TAG, "Looked for a newer version in %u ms: %d bytes of memory were free before, %d during, %d are after; %s%s", (unsigned) (millis() - began), room, least, (int) rp2040.getFreeHeap(), found ? "the latest is " : "none is published there", found ? r.version : "");
  if (is && !had) newer_->get_update_available_trigger()->trigger(info);
#endif
}
/** A version is about to be fetched. One that comes over an encrypted connection needs the pool's memory: the pool is kept and set aside,
 *  and the LEDs show its last picture until the panel restarts, into the new version or, when that was refused, into the one that runs. */
void Tidepool::install_begins() {
  updating(true);
#ifndef USE_ESP32
  keep("refused", std::string()); if (!newer_ || !install_) return; const std::string &from = newer_->update_info.firmware_url;
  if (strncmp(from.c_str(), "https:", 6)) return; if (newer_->update_info.md5.empty()) install_->set_md5_url(from + ".md5");
  const int before = rp2040.getFreeHeap(); const bool gone = aside(); ESP_LOGI(TAG, "The pool is %s for the new version: %d bytes were free, %d are now", gone ? "kept and set aside" : "still there", before, (int) rp2040.getFreeHeap());
#endif
}
/** It did not become the program. Why is kept, because a panel whose pool was set aside starts again to get it back: with the version that
 *  runs in front, so that the note ends when another version runs (refused_before). */
void Tidepool::install_failed() {
  updating(false); update_failed(); if (!away()) return;
  if (!strncmp(update_guard(), "refused", 7)) keep("refused", std::string(ESPHOME_PROJECT_VERSION " ") + update_guard()); ESP_LOGW(TAG, "The new version was not installed: restarting into the one that runs, with the pool as it was kept"); restart();
}
}}
