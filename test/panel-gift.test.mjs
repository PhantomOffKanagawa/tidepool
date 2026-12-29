// A panel that is given away: nothing of the giver in the program, nothing of ours in the block where ESPHome keeps Wi-Fi, one version everywhere,
// and the things a stranger needs (the panel's own network, erasing everything) are there.
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { root } from '../scripts/build.mjs';
import { FLASH, ROOM, SPARE, manifest, mustNotHold, programOf, version } from '../scripts/native/esphome.mjs';

const cosmic = readFileSync(join(root, 'native/boards/cosmic_unicorn/panel.yaml'), 'utf8');
const matrix = readFileSync(join(root, 'native/boards/matrix_portal_s3/panel.yaml'), 'utf8');
const yaml = readFileSync(join(root, 'native/esphome/tidepool.yaml'), 'utf8'), code = yaml.split('\n').map(l => l.replace(/ # .*$/, '')).join('\n'), built = join(root, 'native/build');

it('ESPHome keeps nothing of ours: its block has fixed places, and a setting more or less would move the Wi-Fi', () => {
  assert.doesNotMatch(code, /restore_value/); assert.deepEqual([...code.matchAll(/restore_mode: (\w+)/g)].map(m => m[1]).filter(m => !['ALWAYS_ON', 'ALWAYS_OFF', 'DISABLED'].includes(m)), []);
  assert.doesNotMatch(readFileSync(join(root, 'native/esphome/components/tidepool/sources.cpp'), 'utf8') + readFileSync(join(root, 'native/esphome/components/tidepool/store.cpp'), 'utf8'), /make_preference/);
});
it('the configuration holds no network, no password, no key, no place and no address of the giver', () => {
  assert.doesNotMatch(code, /\b(password|networks|key|manual_ip|use_address)\s*:/); assert.deepEqual([...code.matchAll(/\bssid: *(.*)/g)].map(m => m[1].trim()), ['${hotspot}']);
  const start = Object.fromEntries([...yaml.split('\nesphome:')[0].matchAll(/^  (\w+): *("[^"]*"|[^#\n]*)/gm)].map(m => [m[1], m[2].trim()])); assert.equal(start.updates, '"https://github.com/PhantomOffKanagawa/tidepool/releases/latest/download/tidepool-cosmic-unicorn.json"', 'a panel looks at the releases unless it is told otherwise'); assert.match(cosmic, /verify_ssl: false/); assert.match(matrix, /verify_ssl: true/); assert.match(code, /^http_request:\n  timeout: 15s\n  follow_redirects: true\n  redirect_limit: 5$/m, 'a release answers with a redirect'); assert.equal(start.hotspot_password, '""'); assert.equal(start.latitude, 'NAN'); assert.equal(start.longitude, 'NAN');
  assert.doesNotMatch(code, /\b(?:\d{1,3}\.){3}\d{1,3}\b/); assert.deepEqual([...code.matchAll(/entity_id: *([\w.]+)/g)].map(m => m[1]).filter(e => !['sun.sun', 'zone.home'].includes(e)), []); assert.match(code, /timezone: UTC[^]*timezone: UTC/);
});
it('the panel\'s own network is Tidepool, its password comes from the panel and is shown nowhere but on the LEDs', () => {
  const start = Object.fromEntries([...yaml.split('\nesphome:')[0].matchAll(/^  (\w+): *("[^"]*"|[^#\n]*)/gm)].map(m => [m[1], m[2].trim()])); assert.equal(start.hotspot, 'Tidepool');
  assert.match(code, /^tidepool:\s*\n  id: pool\n  hotspot: \$\{hotspot\}\n  hotspot_password: "\$\{hotspot_password\}"$/m); assert.match(code, /^  ap:\n    ssid: \$\{hotspot\}\ncaptive_portal:/m);
  assert.match(code, /^logger:\n  logs: \{ wifi: INFO, captive_portal: WARN, improv_serial: INFO \}/m, 'or ESPHome writes passwords to the log: when the network opens, and when a Wi-Fi is entered in the page or over the cable'); assert.doesNotMatch(code, /hotspot_password\(\)/, 'no entity and no lambda reads the password');
  const part = join(root, 'native/esphome/components/tidepool'), sources = readdirSync(part).filter(f => /\.(h|cpp)$/.test(f)).map(f => readFileSync(join(part, f), 'utf8')).join('\n');
  assert.deepEqual(sources.split('\n').filter(l => /ESP_LOG|\blog\(|said\(/.test(l) && /pass_|hotspot_password\(\)|one_|two_|hint_|join\b/.test(l) && !/virtual void restart/.test(l)), [], 'the password is never written to the log');
  assert.match(sources, /own\.set_password\(hotspot_password\(\)\); wifi::global_wifi_component->set_ap\(own\); allow_hotspot\(hotspot_allowed\(\)\);/); assert.match(readFileSync(join(root, 'scripts/native/esphome.mjs'), 'utf8'), /secret \? \{ hotspot_password: secret \} : \{\}/);
});
it('the panel runs without Home Assistant and without Wi-Fi, and can be erased from Home Assistant', () => {
  assert.equal([...code.matchAll(/reboot_timeout: 0s/g)].length, 2); assert.match(code, /captive_portal:/); assert.match(code, /improv_serial:/); assert.match(code, /platform: sntp/);
  assert.match(code, /name: Factory reset, [^\n]*entity_category: config, on_press: \{ lambda: 'id\(pool\)\.erase\(\);' \}/); assert.match(code, /^  encryption:\s*$/m);
  assert.equal([...code.matchAll(/on_begin: \{ lambda: 'id\(pool\)\.(updating\(true\)|install_begins\(\));' \}/g)].length, 2); assert.match(readFileSync(join(root, 'native/esphome/components/tidepool/newer.cpp'), 'utf8'), /void Tidepool::install_begins\(\) \{\n  updating\(true\);/);
});
it('the flash is divided as the panels that are out have it, and the program and its update run out of room together', () => {
  // Whoever changes ROOM changes this line too, and reads native/README.md first: a panel that is out cannot take a program that was divided differently.
  assert.equal(ROOM, 888 * 1024, 'the store for updates must never move once a panel is out'); assert.equal(FLASH, 2093056); assert.equal(ROOM % 4096, 0); assert.equal(SPARE % 4096, 0);
  assert.match(cosmic, /board_build\.filesystem_size: \$\{update_room\}/);
  const program = FLASH - ROOM, update = ROOM - SPARE, pressed = .683; assert.ok(Math.abs(program * pressed - update) < 16 * 1024, `a full program of ${program >> 10} KB makes an update of ${Math.round(program * pressed) >> 10} KB, and the room for one is ${update >> 10} KB`);
  const areas = readdirSync(join(root, 'src/content/areas')).filter(f => f.endsWith('.json')).length; assert.ok((areas + 9) * 4096 <= SPARE, `${areas} kept pools and what the store needs do not fit in ${SPARE >> 10} KB`);
});
it('there is one version: package.json, the firmware and the manifest', () => {
  assert.match(version(), /^\d+\.\d+\.\d+$/); assert.equal(version(), JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version); for (const config of [cosmic, matrix]) assert.match(config, /project: \{ name: [\w-]+\.[\w-]+, version: "\$\{version\}" \}/);
  const gz = Buffer.from('a program'), m = manifest('3.1.0', 'pool.bin.gz', gz); assert.equal(m.version, '3.1.0'); assert.equal(m.builds[0].chipFamily, 'RP2040'); assert.deepEqual(Object.keys(m.builds[0].ota).sort(), ['md5', 'path', 'summary']);
  assert.equal(m.builds[0].ota.md5, createHash('md5').update(gz).digest('hex')); assert.equal(m.builds[0].ota.path, 'pool.bin.gz');
});
it('what must not leak is found, also as wide letters, and is never repeated', () => {
  const program = Buffer.concat([Buffer.from('....Home-Net-5G....'), Buffer.from('hunter2-wifi', 'utf16le'), Buffer.from(homedir() + '/x.cpp')]), found = mustNotHold(program, '# the Wi-Fi\nHome-Net-5G\n\nhunter2-wifi\nnot-in-there\nab\n');
  assert.deepEqual(found.filter(f => f.startsWith('line')), ['line 2 of private/leaks.txt', 'line 4 of private/leaks.txt']); assert.ok(found.includes("this computer's home folder")); assert.doesNotMatch(found.join(), /Home-Net|hunter2/);
  assert.deepEqual(mustNotHold(Buffer.from('nothing of that kind'), 'Home-Net-5G\n'), []);
});
it('the programs that are built hold nothing of this computer and nothing of private/leaks.txt', t => {
  const files = existsSync(built) ? readdirSync(built).filter(f => /^tidepool-cosmic-unicorn\.(uf2|bin\.gz)$/.test(f)) : []; if (!files.length) return t.skip('nothing built: npm run esphome');
  for (const f of files) { const all = readFileSync(join(built, f)); assert.deepEqual(mustNotHold(f.endsWith('.gz') ? gunzipSync(programOf(all)) : all), [], f); }
  if (existsSync(join(built, 'tidepool-cosmic-unicorn.json'))) { const m = JSON.parse(readFileSync(join(built, 'tidepool-cosmic-unicorn.json'), 'utf8')), file = join(built, m.builds[0].ota.path); assert.equal(m.builds[0].ota.md5, createHash('md5').update(readFileSync(file)).digest('hex')); }
});

it('ESPHome itself writes no password to the log at the levels the panel logs at', t => {
  // The log over USB is shown in a browser by the install page. ESPHome marks secrets in its log lines with LOG_SECRET, which only hides them on a terminal: the text is there.
  // Every such line that names a password, in the parts this firmware uses, must be below the level its part logs at (logger: logs: in the yaml).
  const base = join(root, 'native/.tools/esphome/venv/lib'); if (!existsSync(base)) return t.skip('ESPHome is not fetched: npm run esphome');
  const home = join(base, readdirSync(base)[0], 'site-packages/esphome/components'), levels = { ESP_LOGE: 1, ESP_LOGW: 2, ESP_LOGI: 3, ESP_LOGCONFIG: 4, ESP_LOGD: 5, ESP_LOGV: 6, ESP_LOGVV: 7 }, shown = { wifi: 3, captive_portal: 2, improv_serial: 3 }, found = [];
  for (const part of ['wifi', 'captive_portal', 'improv_serial', 'api', 'ota', 'esphome/ota', 'http_request', 'http_request/ota', 'http_request/update', 'update', 'web_server', 'web_server_base', 'logger', 'mdns', 'network', 'sntp', 'light', 'safe_mode']) {
    const folder = join(home, part); if (!existsSync(folder)) continue;
    for (const f of readdirSync(folder).filter(f => /\.(cpp|h)$/.test(f) && !/esp8266|esp_idf|libretiny|esp32|zephyr|host/.test(f))) {
      const text = readFileSync(join(folder, f), 'utf8'); for (const m of text.matchAll(/(ESP_LOG[A-Z]+)\(([^;]*?)\);/gs)) if (/LOG_SECRET/.test(m[2]) && /[Pp]assword|[Pp]sk|[Kk]ey/.test(m[2])) found.push({ part: part.split('/')[0], file: f, level: levels[m[1]] });
    }
  }
  assert.ok(found.length >= 2, 'the search finds the lines it is for'); for (const line of found) assert.ok(line.level > (shown[line.part] ?? 5), `${line.file} writes a password at a level that the log shows: set logger: logs: for ${line.part}`);
});
