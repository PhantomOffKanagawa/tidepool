// The lines of the settings over USB (native/esphome/components/tidepool/usb.h) on a computer, for test/usb.test.mjs and scripts/native/usb.py:
// usb-host <file for what is handed on, or -> [room]. It reads bytes as a panel's port would, answers on its output, and writes every byte that
// is not for the protocol to the file, as the firmware hands them to Improv. The byte 0x1e in the input is a pause of 100 ms and is not a byte
// of the port. room: how many bytes can be written between two bytes that arrive, and then one line goes out for each byte that arrives (a slow
// reader); without it there is always room.
// The things are made up, one of each kind, with the rules of the real ones.
#include "usb.h"
#include <cmath>
#include <string>
#include <unistd.h>
#include <vector>
using namespace esphome::tidepool;

struct Made { const char *id, *kind, *name, *group; std::vector<std::string> options; float min, max, step; const char *unit; std::string text; float number; bool on; int pressed; };
struct Things : UsbThings {
  std::vector<Made> all; size_t left = 1 << 20; bool slow = false;
  Things() {
    std::vector<std::string> many; for (int i = 0; i < 40; i++) many.push_back("animal number " + std::to_string(i) + " with a long name");
    all = {
      {"area", "select", "Area", "", {"Pond", "Reef", "Deep sea", "Say \"neon\""}, 0, 0, 0, "", "Reef", 0, false, 0},
      {"call_an_animal", "select", "Call an animal", "", many, 0, 0, 0, "", "animal number 0 with a long name", 0, false, 0},
      {"speed", "number", "Speed", "", {}, 10, 200, 10, "%", "", 100, false, 0},
      {"temperature", "number", "Temperature", "", {}, -10, 50, .1f, "°C", "", 18.3f, false, 0},
      {"day_and_night", "switch", "Day and night", "", {}, 0, 0, 0, "", "", 0, true, 0},
      {"update_address", "text", "Update address", "config", {}, 0, 120, 0, "", "https://example.org/a.json", 0, false, 0},
      {"panel", "light", "Panel", "", {}, 0, 0, 0, "", "", 50, true, 0},
      {"feed", "button", "Feed", "", {}, 0, 0, 0, "", "", 0, false, 0},
      {"factory_reset", "button", "Factory reset", "config", {}, 0, 0, 0, "", "", 0, false, 0},
      {"animals", "sensor", "Animals", "", {}, 0, 0, 0, "", "", 17, false, 0},
      {"next_egg_hatches_in", "sensor", "Next egg hatches in", "", {}, 0, 0, 0, "h", "", NAN, false, 0},
      {"season", "text_sensor", "Season", "", {}, 0, 0, 0, "", "winter", 0, false, 0},
    };
  }
  int count() override { return (int) all.size(); }
  void id(int i, char *to, size_t size) override { snprintf(to, size, "%s", all[i].id); }
  size_t value(const Made &m, char *to, size_t size) {
    const std::string kind = m.kind;
    if (kind == "select" || kind == "text" || kind == "text_sensor") return jsonText(to, size, m.text.c_str());
    if (kind == "switch" || kind == "light") return (size_t) snprintf(to, size, m.on ? "true" : "false");
    return jsonNumber(to, size, m.number);
  }
  size_t thing(int i, char *to, size_t size) override {
    const Made &m = all[i]; const std::string kind = m.kind; size_t n = (size_t) snprintf(to, size, "\"id\":\"%s\",\"kind\":\"%s\",\"name\":", m.id, m.kind); n += jsonText(to + n, size - n, m.name);
    if (kind != "button") { n += (size_t) snprintf(to + n, size - n, ",\"value\":"); n += value(m, to + n, size - n); }
    if (kind == "select") n += (size_t) snprintf(to + n, size - n, ",\"options\":%d", (int) m.options.size());
    if (kind == "number") { n += (size_t) snprintf(to + n, size - n, ",\"min\":"); n += jsonNumber(to + n, size - n, m.min); n += (size_t) snprintf(to + n, size - n, ",\"max\":"); n += jsonNumber(to + n, size - n, m.max); n += (size_t) snprintf(to + n, size - n, ",\"step\":"); n += jsonNumber(to + n, size - n, m.step); }
    if (kind == "number" || kind == "sensor") { n += (size_t) snprintf(to + n, size - n, ",\"unit\":"); n += jsonText(to + n, size - n, m.unit); }
    if (kind == "text") n += (size_t) snprintf(to + n, size - n, ",\"max\":%d", (int) m.max);
    if (kind == "light") n += (size_t) snprintf(to + n, size - n, ",\"brightness\":%d", (int) m.number);
    n += (size_t) snprintf(to + n, size - n, ",\"group\":\"%s\"", m.group); return n;
  }
  int options(int i) override { return (int) all[i].options.size(); }
  const char *option(int i, int k) override { return all[i].options[k].c_str(); }
  const char *set(int i, const char *text, char *now, size_t size) override {
    Made &m = all[i]; const std::string kind = m.kind; float v;
    if (kind == "select") { bool has = false; for (const auto &o : m.options) has = has || o == text; if (!has) return "bad value"; m.text = text; }
    else if (kind == "number") { if (!usbNumber(text, m.min, m.max, v)) return "bad value"; m.number = v; }
    else if (kind == "switch") { const int on = usbSwitch(text); if (on < 0) return "bad value"; m.on = on; }
    else if (kind == "text") { if (strlen(text) > (size_t) m.max) return "bad value"; m.text = text; }
    else if (kind == "light") { const int on = usbSwitch(text); if (on >= 0) m.on = on; else if (usbNumber(text, 1, 100, v)) { m.on = true; m.number = v; } else return "bad value"; }
    else return "read only";
    value(m, now, size); return nullptr;
  }
  const char *press(int i) override { if (strcmp(all[i].kind, "button")) return "read only"; all[i].pressed++; fprintf(stderr, "pressed %s %d\n", all[i].id, all[i].pressed); return nullptr; }
  size_t hello(char *to, size_t size) override { return (size_t) snprintf(to, size, "\"name\":\"tidepool\",\"version\":\"2.0.0\",\"board\":\"host\""); }
  // Three notes, as portal.cpp keeps them; one holds what JSON has to escape.
  int notes() override { return 3; }
  size_t note(int k, char *to, size_t size) override { static const char *const ALL[] = {"joined: 1", "name A+ connectivitycheck.gstatic.com =here", "agent \"quoted\" \\ Dalvik/2.1.0"}; int n = snprintf(to, size, "\"at\":%d,\"times\":%d,\"note\":", 10 + k, k + 1); n += (int) jsonText(to + n, size - (size_t) n, ALL[k]); return (size_t) n; }
  size_t room() override { return left; }
  void write(const char *bytes, size_t len) override { fwrite(bytes, 1, len, stdout); fflush(stdout); if (slow) left = len > left ? 0 : left - len; }
};

int main(int argc, char **argv) {
  FILE *on = argc > 1 && strcmp(argv[1], "-") ? fopen(argv[1], "wb") : nullptr; const size_t room = argc > 2 ? (size_t) atoi(argv[2]) : 0;
  Things things; things.slow = room > 0; if (room) things.left = 0;
  UsbPort port; uint32_t now = 1000; unsigned char byte; uint8_t pass[5];
  const auto turn = [&] { if (room) things.left = room; port.work(things); };
  while (read(0, &byte, 1) == 1) {
    if (byte == 0x1e) { now += 100; continue; }
    if (!room) for (int i = 0; i < 2000 && port.waiting(); i++) turn(); // as the firmware does: the next byte is fetched when the line before is answered
    now += 1; const int n = port.take(byte, now, pass); if (on && n) { fwrite(pass, 1, (size_t) n, on); fflush(on); }
    turn(); if (!room) for (int i = 0; i < 2000 && port.busy(); i++) turn(); // a reader that is fast gets a whole list before the next byte arrives
  }
  for (int i = 0; i < 2000 && port.busy(); i++) turn(); // what was still being sent when the input ended
  if (on) fclose(on);
  return 0;
}
