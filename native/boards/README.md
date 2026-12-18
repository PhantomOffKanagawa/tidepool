# Boards

One folder for each board the pool runs on. A folder holds everything that is about that board and nothing about the pool.

| Folder | Board |
| --- | --- |
| `cosmic_unicorn` | Pimoroni Cosmic Unicorn: 32x32 LEDs, nine keys (all are used), Pico W. The panel of today. |
| `host` | No board: a computer, for the tests. The shortest example of a board. |

## What is where

- **The pool** is `native/src`. It is asked through one class, `Pool` in `native/src/pool_api.h`.
- **The pool on a panel** is `Panel` in `native/esphome/components/tidepool/pool_panel.h`, with `pool_panel.cpp`, `store.cpp` and `panel.h`:
  the loop that makes the pictures, the keys, the settings, the files of the pools, the words and the countdown on the LEDs; `hotspot.h`:
  the password, the QR code and the screens of the panel's own network; and `usb.h`: the settings over the cable. They include no header of a board, of Arduino or of ESPHome.
- **The firmware around it** is `tidepool.cpp` and `sources.cpp` in the same folder, and `native/esphome/tidepool.yaml`: ESPHome, Wi-Fi,
  Home Assistant, updates. It knows no board either.
- **The board** is one file here that fills in `board.h`.

## Adding a board

Make `native/boards/<name>/board.cpp` and write the functions of `native/esphome/components/tidepool/board.h` in it. That is the whole list:

| Function | What it does |
| --- | --- |
| `shape()` | How many LEDs: columns and rows. The pool takes its size from this when it starts. |
| `memory(bytes)` | Where the pool lives: a block of the board's own, or how many bytes it may ask the system for. |
| `run(begin, turn)` | Starts what draws: `begin` once, then `turn` again and again, on a second core if there is one. |
| `begin()` | Makes the LEDs ready. |
| `show(rgb)` | One picture: red, green, blue for each LED, row by row from the top left. |
| `dark()` | Every LED off. |
| `brightness(v)` | 0 dark .. 1 as bright as the board should ever be. |
| `keys()` | The keys that are down, one bit each (feed, next area, fill anew, from eggs, lights, brighter, darker, volume up, volume down). 0 without keys. Volume up (128) shows the password of the panel's own network, volume down (256) its QR code, and both held turn that network off. A board without them never sets the two bits: its LEDs still show the password by themselves while the panel has no Wi-Fi, but there is no code, and the network cannot be turned off on the panel. A panel smaller than 32 LEDs across or down has no room for the screen and the code: its pool stays, and after two minutes the words pass along the bottom. |
| `beside(key)` | The LED nearest to a key, counted row by row from the top left, or a negative number. Asked for the two brightness keys (32 and 64): an LED beside each glows while they change how bright the password of the panel's own network is. A board that says -1 has no such glow. |
| `light()` | How light the room is, 0 to 1, from a sensor on the board; a negative number without one. Home Assistant shows it as **Room light**, on a scale where every doubling of the light adds the same amount. |
| `random()` | A number that differs at every start. |
| `millis()`, `micros()`, `wait(ms)` | The clock. |
| `read`, `write`, `rename`, `remove`, `format` | A few small files that stay while the power is off. |

Restarting, the watchdog, the log and forgetting the Wi-Fi are not in the list: ESPHome does them the same way on every board
(`restart()`, `forget()` and `said()` in `tidepool.cpp`). The pool counts as frozen when `turn` has not come by for 15 seconds, and the
panel is then restarted from the first core.

Then:

1. In `scripts/native/esphome.mjs`, `BOARD` names the folder whose files `gather()` copies beside the component (with the driver of the
   LEDs from Pimoroni for the Cosmic Unicorn), and the firmware's files are called after it: `tidepool-cosmic-unicorn.uf2`. Name the new
   board there, bring its driver, and write the same name into `board:` at the top of `native/esphome/tidepool.yaml`: the panel says it
   over the cable and in its log.
2. In `native/esphome/tidepool.yaml` choose the chip (`rp2040:` or `esp32:`) and take out the two entities that only this board has, if it
   has no such keys.
3. A build draws up to 64 LEDs each way. For more, build with `-DPOOL_MOST_SIDE=128`: sums in the drawing code then use wider numbers.
4. `node --test test/boards.test.mjs` says what a pool of the new size takes: `native/gen/host --size 64x64 board 3`
   prints the bytes and the time of a picture. Compare the bytes with what `memory()` gives.

`pool_ram.py` in the component puts the drawing code into the Pico's memory, as its flash is slow. It is asked for the Pico only and another
chip does not need it.

## What a pool takes

Measured by `test/boards.test.mjs` on a computer; the bytes are the same on a chip.

| LEDs | Pool in units | Memory | A picture, against 32x32 |
| --- | --- | --- | --- |
| 32x32 | 180x180 | 71 KB | 1 |
| 64x32 | 360x180 | 96 KB | 1.4 |
| 64x64 | 180x180, the same pool in finer LEDs | 152 KB | 1.8 |
| 64x64 | 360x360, four times the water | 171 KB | 2.0 to 2.2 |

The Pico W of the Cosmic Unicorn gives the pool 96 KB, so 64x64 is refused there with a sentence in the log. A Pico 2 W (520 KB) or an
ESP32-S3 (512 KB) has room for 200 KB, which is the budget the test holds 64x64 to.
