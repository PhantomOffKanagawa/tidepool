# Settings over USB

A panel that never joins a Wi-Fi can still be set up: every setting that Home Assistant gets can be read and changed through the cable. It is the same serial port (USB CDC, any speed, 115200 by habit) that carries the log and Improv, and the three share it: a log line, an Improv packet and a line of this protocol can follow one another in either direction.

The code is `usb.h` (the lines, compiled and tested on a computer too) and `usb_port.cpp` (the entities of ESPHome) in `native/esphome/components/tidepool`. The tool is `scripts/native/usb.py`.

## Lines

- **To the panel:** `TP1 <seq> <command>[ <arguments>]` and a line feed (`\n`; a `\r` before it is dropped). At most 240 bytes, UTF-8.
- `TP1 ` must be the first four bytes of a line: right after a `\n`, or after the port was silent for 50 ms. A client that is not sure where the panel's reader is sends one `\n` first. Everything that does not start so is not for this protocol and goes on to Improv untouched.
- `<seq>` is a number from 0 to 65535 that the client chooses; every reply to the line repeats it. Use a new one for each line.
- **From the panel:** `TP1 ` and one JSON object, then `\r\n`. A line is at most 400 bytes. Every object has `"seq"`. Lines that do not start with `TP1 {` are the log (text, with color codes) or Improv (they start with `IMPROV`): skip them.
- The last line of every reply has `"ok"`: `true`, or `false` with `"error"`. A reply of several lines is not interleaved with another reply, but log lines can come between its lines.
- Lines that are sent one right after the other are answered in order. Only a list takes time: a line that arrives while a list is still being sent gets `"error":"busy"`.

## Commands

| Command | What it does | Reply |
|---|---|---|
| `hello` | Who is there. | `{"seq":1,"ok":true,"tp":1,"name":"tidepool","version":"1.0.0","board":"cosmic_unicorn","count":57}` |
| `list` | Everything: settings, buttons and what the panel reports. | One line for each thing (and after a select, its options), then `{"seq":2,"ok":true,"count":57}` |
| `get <id>` | One thing. | Its line (and options), then `{"seq":3,"ok":true,"count":1}` |
| `set <id> <value>` | Changes a setting. The value is the rest of the line; for a text it may be empty. | `{"seq":4,"ok":true,"id":"speed","value":150}` with the value the panel now has |
| `press <id>` | Presses a button. | `{"seq":5,"ok":true,"id":"feed"}` |
| `portal` | What the panel wrote down about its own network since the first device joined it: one line for each note, then the line with `ok`. See below. | `{"seq":6,"i":0,"of":12,"at":118,"times":1,"note":"joined: 1"}` ... `{"seq":6,"ok":true,"count":12}` |

A setting changed here is kept like one changed in Home Assistant, and Home Assistant sees the new value. Nothing is pushed: to see what a key on the panel or Home Assistant changed, ask again.

## A thing

```
TP1 {"seq":2,"i":3,"of":57,"id":"speed","kind":"number","name":"Speed","value":100,"min":10,"max":200,"step":10,"unit":"%","group":""}
TP1 {"seq":2,"i":0,"of":57,"id":"area","kind":"select","name":"Area","value":"Pond","options":10,"group":""}
TP1 {"seq":2,"id":"area","from":0,"options":["Pond","Reef","Deep sea"]}
TP1 {"seq":2,"id":"area","from":3,"options":["Kelp forest","Neon"]}
```

- `i` counts from 0, `of` is how many there are. The order is the same every time for one version.
- `id` is the name in small letters, with `_` for everything that is not a letter, a digit or `-` (`Room beyond the edges` is `room_beyond_the_edges`, `Wi-Fi signal` is `wi-fi_signal`). It is the same as the end of the entity's id in Home Assistant, and it only changes when the name does.
- `group` is `""`, `"config"` or `"diagnostic"`, as Home Assistant sorts them.
- `kind` and `value`:

| kind | value | also | `set` takes |
|---|---|---|---|
| `select` | the option, a string | `options`: how many; the options follow in lines with `from` and `options`, in order | an option, exactly as written |
| `number` | a number | `min`, `max`, `step`, `unit` | a number between `min` and `max` (a decimal point, no thousands) |
| `switch` | `true` or `false` | | `on` or `off` |
| `text` | a string | `max`: the most bytes | the text, up to `max` bytes; nothing for an empty one |
| `light` | `true` or `false` | `brightness`, 0 to 100 | `on`, `off`, or a number from 1 to 100 (on, that bright) |
| `button` | no `value` | | nothing: use `press` |
| `sensor` | a number, or `null` when there is none yet | `unit` | nothing: read only |
| `text_sensor` | a string | | nothing: read only |

Two things of Home Assistant are not there: the entity **Update** (a new version is installed from Home Assistant, or by itself from the update address) and the event **Hatched**.

Strings are JSON strings: `"` and `\` are escaped, bytes below 32 are `\u00xx`, everything else is UTF-8 as it is.

## The notes about the panel's own network
For finding out why a phone does not open the panel's page by itself after joining "Tidepool". `at` is seconds since the panel started, `times` how often the same thing happened, `note` a text of at most 71 letters:

| Note | Means |
|---|---|
| `joined: 1` | How many devices are on the panel's network. The notes begin anew when the first one joins. |
| `address .16 for a device ending a9:56` | The panel gave out 4.3.2.16 to a device whose hardware address ends so. |
| `name A+ connectivitycheck.gstatic.com =here` | A device asked for a name: the kind of question (`A` an address, `AAAA` one of the newer kind, `HTTPS`, or a number), `+` when it came with the addition for larger answers (EDNS), the name, and the answer: `here` (the panel's address), `none` (no such address, no error), `error1` and so on, `silence`. |
| `http GET connectivitycheck.gstatic.com/generate_204 > 302` | A request to the panel's web server: for which computer and address (each cut), and who answered: `302` sent on to http://4.3.2.1/, `choice` the page with the two buttons, `settings`, `esphome` (ESPHome's page for the Wi-Fi or what its pages ask for), `403` refused. |
| `agent Dalvik/2.1.0 (Linux; U; Android 14; ...` | What the device that asked called itself, the first 60 letters. |
| `wifi: Your Wi-Fi was found, and the password was not accepted.` | What became of the tries to join the home's Wi-Fi, without its name: written once, again when it changes, and anew when another name or password is saved. The others: `was not found: out of reach, off, or on 5 GHz only`, `was found and refused the panel: maybe WPA3 only`, `was found and did not let the panel in`, `took the password and gave the panel no address`, `did not answer`, `The panel is on your Wi-Fi.` |
| `later ones that found no room` | There is room for 32 different notes; `times` says how many came after. |

A phone that does what it should asks for the name of the site it tests the network with (Android: `connectivitycheck.gstatic.com`, also `www.google.com`; Apple: `captive.apple.com`), gets `here`, fetches a page from it, gets `302`, and then fetches `4.3.2.1/` and gets `choice`. Connections to other ports than 80 (encrypted ones, 443 and 853) are refused at once and leave no note.

The notes hold the names of the sites a phone asked for while it was on the panel's network, and nothing else of it: no password, no content. They are in memory only, are gone at a restart, and only the cable gives them.

## Errors

`{"seq":7,"ok":false,"error":"..."}` with one of:

| error | when |
|---|---|
| `bad line` | No number after `TP1 `, or nothing after it. `seq` is `null` when it could not be read. |
| `too long` | More than 240 bytes before the line feed. The rest of the line is dropped. |
| `unknown command` | Not one of the five. |
| `unknown id` | No thing has that id. |
| `read only` | `set` on a sensor or a button, `press` on what is no button. |
| `bad value` | Not an option, not a number, out of range, too long a text, not `on` or `off`. Nothing was changed. |
| `busy` | A list is still being sent. Wait for its last line. |

## Timing

- The first line of a reply comes within half a second, the last line of a list within five seconds. The panel sends a list one line at a time between its other work, so the pictures keep their rate. Keep reading: the port holds 256 bytes, and the panel waits with the next line until they are fetched.
- No reply after five seconds: send a `\n` and the line again. `set`, `get`, `list` and `hello` can be repeated safely; a repeated `press` may press twice.
- After `press restart` or `press factory_reset` the port goes away and comes back; start again with `hello`.

## What is never sent

- The password of the home's Wi-Fi: it can only be written, through Improv, as before.
- The password of the panel's own network: it is on the LEDs for whoever stands in front of the panel (volume up), and the cable does not show it. A program on the computer the panel is plugged into could otherwise read it without anybody seeing.
- The key of Home Assistant.

## With Improv and the log

Improv packets start with `IMPROV`, lines of this protocol with `TP1 `, so one reader tells them apart: the panel takes its own lines out of what arrives and hands every other byte to ESPHome's Improv, in order. A browser can set the Wi-Fi with Improv and the settings with this protocol on the same open port, in either order. The log goes on meanwhile.

## The tool

```
python scripts/native/usb.py list                  # every thing and its value
python scripts/native/usb.py get speed
python scripts/native/usb.py set speed 150
python scripts/native/usb.py set area "Deep sea"
python scripts/native/usb.py press feed
python scripts/native/usb.py portal                # what phones did on the panel's own network
python scripts/native/usb.py log                   # the log, without the lines of this protocol
python scripts/native/usb.py --port /dev/ttyACM1 hello
```

It needs `pyserial` (the Python of `native/.tools/esphome/venv` has it). `--program "<command>"` talks to a program's input and output instead of a port, which is how the tests use it.
