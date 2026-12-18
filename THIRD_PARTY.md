# Code and data from others

The code, the content and the artwork of Tidepool are original and under the MIT license (see [LICENSE](LICENSE)). This file lists what comes from other people, where it ends up, and under which license.

"Checked" means that the license text was read in the downloaded copy of that project (in `native/.tools`, which is not part of the repository). "Not checked" means that the license is given as the project states it on its own site, and nobody compared it here.

## In the repository

| What | Where | From | License | Checked |
|---|---|---|---|---|
| `cosmic_unicorn.pio.h` | `native/esphome/components/tidepool/` | Made by the `pioasm` tool from `libraries/cosmic_unicorn/cosmic_unicorn.pio` of [pimoroni-pico](https://github.com/pimoroni/pimoroni-pico) | MIT, Copyright (c) 2021 Pimoroni Ltd | Yes |
| `audio_i2s.pio.h` | `native/esphome/components/tidepool/` | Made by `pioasm` from `libraries/cosmic_unicorn/audio_i2s.pio` of pimoroni-pico. That file carries the notice "Copyright (c) 2020 Raspberry Pi (Trading) Ltd." | BSD-3-Clause | Yes |
| The WebAssembly program of the engine | Inside `src/native/engine.gen.js`, and so inside `index.html` | Built from `native/src` with [wasi-sdk](https://github.com/WebAssembly/wasi-sdk) 25. The program contains parts of the compiler's libraries: wasi-libc, which includes parts of musl, and LLVM's libc++. | LLVM and wasi-sdk: Apache-2.0 with LLVM exceptions. wasi-libc: the same, with parts under MIT. musl: MIT. | No. The unpacked compiler holds no license files. |

Nothing else in the repository comes from others. There are no fonts, pictures or libraries from third parties in `src/`: the pixel font (`src/native/font.js`) and all shapes are the project's own, and the page loads nothing from the internet.

## In the firmware files only

`npm run esphome` builds `tidepool-cosmic-unicorn.uf2` and `tidepool-cosmic-unicorn.bin.gz`. These files are not in the repository. They contain the project's own code together with the following.

| What | Version | License | Checked |
|---|---|---|---|
| [ESPHome](https://github.com/esphome/esphome), its C++ runtime | 2026.12.1 | GPLv3. The Python part of ESPHome, which only runs the build, is MIT. | Yes |
| [pimoroni-pico](https://github.com/pimoroni/pimoroni-pico): the Cosmic Unicorn driver and `pico_synth` | commit `536ba404f6f576cd177ffbda295e01af839d9e7a` | MIT, Copyright (c) 2021 Pimoroni Ltd | Yes |
| [Arduino-Pico](https://github.com/earlephilhower/arduino-pico), the core that ESPHome uses for this chip | PlatformIO package 1.60400.0 | LGPL-2.1, with parts under other licenses as listed in its `docs/license.rst` | Yes |
| [Raspberry Pi Pico SDK](https://github.com/raspberrypi/pico-sdk), inside Arduino-Pico | as packed in Arduino-Pico | BSD-3-Clause | Yes, as stated by Arduino-Pico |
| LittleFS, inside Arduino-Pico | as packed in Arduino-Pico | BSD-3-Clause | Yes, as stated by Arduino-Pico |
| FreeRTOS kernel, inside Arduino-Pico | as packed in Arduino-Pico | MIT | No |
| Driver and firmware of the Wi-Fi chip (cyw43-driver), inside the Pico SDK | as packed in Arduino-Pico | Raspberry Pi's own license, which allows use only with Raspberry Pi chips | No |
| lwIP, the network code inside the Pico SDK | as packed in Arduino-Pico | BSD-3-Clause | No |
| Code for encrypted connections (BearSSL or Mbed TLS, whichever Arduino-Pico links) | as packed in Arduino-Pico | MIT (BearSSL) or Apache-2.0 (Mbed TLS) | No |

Because the firmware files contain ESPHome's GPLv3 code, anybody who passes such a file on must do so under the GPLv3 for the file as a whole: say so, include the license text, and give or offer the complete source. The source is this repository at the version the file was built from, together with the versions named above.

The MIT license of this repository's own code allows this.

## Tools that are used but not included

| What | Used for | License |
|---|---|---|
| [esbuild](https://esbuild.github.io) 0.28.2 | Bundles `src/` into `index.html`. It is a development dependency. Apart from a few helper lines that it writes into a bundle, none of its code is in the built page. | MIT (checked in `node_modules/esbuild/package.json`) |
| wasi-sdk 25 (clang) | Compiles the engine to WebAssembly (`npm run engine`). | Apache-2.0 with LLVM exceptions (not checked) |
| PlatformIO and the ARM GCC toolchain | Fetched by ESPHome to compile the firmware. | Apache-2.0 and GPL (not checked) |
| Chrome or Edge | Screenshots and the export of tables. | Not included |

## Names

"Cosmic Unicorn" and "Pimoroni" name the hardware this runs on. "ESPHome" and "Home Assistant" name the software it works with. This project is not connected to any of them.
