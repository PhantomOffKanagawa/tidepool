#pragma once
// Looking for a newer version at GitHub while the pool lives. Nothing of ESPHome or the chip is used here, so that a computer can check it
// (test/panel-core.cpp); newer.cpp does the asking.
//
// An encrypted connection as ESPHome makes it on this chip takes 27 KB while it lasts, 16 of them for what arrives, because a server may send
// that much in one piece. A panel on Wi-Fi with Home Assistant has about 27 KB free, and without memory the chip stops. GitHub's own server
// agrees to send in pieces of 2 KB when asked (the "maximum fragment length" of TLS), and then a connection takes 13 KB. The servers that
// hand out GitHub's files do not agree to that, but they need not be asked: GitHub answers "the latest release" with where that release is,
// and the address says which version it is:
//
//   https://github.com/<owner>/<name>/releases/latest/download/tidepool-cosmic-unicorn.json
//   is at  https://github.com/<owner>/<name>/releases/download/v2.0.1/tidepool-cosmic-unicorn.json
//
// So the look is one question to GitHub and no file. The files (the checksum, the update) are fetched when somebody installs, with the pool
// set aside for that time (Panel::aside), as it restarts into the new version anyway.
#include <cctype>
#include <cstddef>
#include <cstdio>
#include <cstring>
namespace esphome { namespace tidepool {

/** How many bytes of memory have to be free before the panel looks for a newer version at this address, measured on the panel: an encrypted
 *  connection with pieces of 2 KB takes 13.2 KB (https), a plain one (http, an address in the house, where ESPHome reads the file that
 *  announces the version) a few. Without that much the chip would stop, and again after every restart. */
inline size_t updateNeeds(const char *address) { return !strncmp(address, "https:", 6) ? 18000 : 12000; }

/** The computer, its port (443 when the address names none) and the rest of an address that begins with https://: false when it is not one. */
inline bool addressParts(const char *address, char *host, size_t room, int *port, const char **path) {
  if (strncmp(address, "https://", 8)) return false;
  const char *from = address + 8, *end = from; while (*end && *end != '/' && *end != '?' && *end != '#') end++;
  size_t n = end - from; *port = 443;
  if (const char *colon = static_cast<const char *>(memchr(from, ':', n))) {
    int p = 0; for (const char *d = colon + 1; d < end; d++) { if (!isdigit((unsigned char) *d) || p > 6553) return false; p = p * 10 + (*d - '0'); }
    if (p < 1 || p > 65535) return false;
    *port = p; n = colon - from;
  }
  if (!n || n >= room || memchr(from, '@', n)) return false;
  memcpy(host, from, n); host[n] = 0; *path = *end == '/' ? end : "/"; return true;
}
/** What a line of an answer's head says after this name and its colon (names in small letters), or null when it is another line. */
inline const char *headed(const char *line, const char *name) {
  size_t i = 0; for (; name[i]; i++) if (tolower((unsigned char) line[i]) != name[i]) return nullptr;
  if (line[i] != ':') return nullptr;
  const char *v = line + i + 1; while (*v == ' ' || *v == '\t') v++; return v;
}
/** A release as GitHub's answer names it. */
struct Release { char version[24]; char update[200]; };
/** Reads where the latest release is: the version from its tag (v2.0.1 is 2.0.1), and the update beside the file that was asked for
 *  (tidepool-cosmic-unicorn.json becomes tidepool-cosmic-unicorn.bin.gz; its checksum is that with .md5 after it). `host` is who was asked,
 *  for an answer that names no computer. False when the answer is not the address of such a file. */
inline bool releaseAt(const char *where, const char *host, Release &r) {
  char all[200]; const int n = where[0] == '/' ? snprintf(all, sizeof all, "https://%s%s", host, where) : snprintf(all, sizeof all, "%s", where);
  if (n < 0 || n >= (int) sizeof all - 4 || strncmp(all, "https://", 8)) return false;
  if (char *cut = strpbrk(all, "?# \r\n")) *cut = 0;
  static const char MARK[] = "/releases/download/"; const char *tag = strstr(all, MARK);
  if (!tag) return false;
  tag += sizeof MARK - 1;
  const char *end = strchr(tag, '/'); const size_t len = strlen(all);
  if (!end || len < 6 || strcmp(all + len - 5, ".json") || strchr(end + 1, '/')) return false;
  if ((*tag == 'v' || *tag == 'V') && isdigit((unsigned char) tag[1])) tag++;
  const size_t digits = end - tag;
  if (!digits || digits >= sizeof r.version || !isdigit((unsigned char) *tag)) return false;
  for (size_t i = 0; i < digits; i++) if (!isalnum((unsigned char) tag[i]) && tag[i] != '.' && tag[i] != '-' && tag[i] != '+') return false;
  memcpy(r.version, tag, digits); r.version[digits] = 0; snprintf(r.update, sizeof r.update, "%.*s.bin.gz", (int) len - 5, all); return true;
}

/** Asks (newer.cpp). 1: there is a release, in `r`; 0: the address has none (yet); below 0: it could not be asked, and `why` says so.
 *  `least` becomes how many bytes of memory were free while the connection stood. */
int newerLook(const char *address, Release &r, char *why, size_t room, int &least);
}}
