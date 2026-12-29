<h1 align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/media/logo-dark.svg"><img src="docs/media/logo-light.svg" alt="Tidepool" width="300"></picture></h1>

<p align="center"><a href="https://phantomoffkanagawa.github.io/tidepool/welcome/"><img src="docs/media/pool-three-ways.gif" width="100%" alt="One pool shown three ways, with slanted lines between them: as round LEDs, smooth, and as square pixels. A garden pond with koi, a reef and the deep sea follow each other."></a></p>

<p align="center">A pool seen from above, as a web page and as firmware for an LED panel.</p>

<p align="center"><a href="https://github.com/PhantomOffKanagawa/tidepool/releases/latest"><img src="https://img.shields.io/github/v/release/PhantomOffKanagawa/tidepool?label=release&style=flat-square&labelColor=0d343a&color=45b5c4" alt="Latest release"></a> <a href="https://github.com/PhantomOffKanagawa/tidepool/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/PhantomOffKanagawa/tidepool/test.yml?branch=main&label=tests&style=flat-square&labelColor=0d343a" alt="Tests"></a> <a href="https://esphome.io/"><img src="https://img.shields.io/badge/ESPHome-2026.12-45b5c4?style=flat-square&labelColor=0d343a&logo=esphome&logoColor=e8eaed" alt="ESPHome 2026.12"></a> <a href="https://www.home-assistant.io/"><img src="https://img.shields.io/badge/Home%20Assistant-ready-ffb050?style=flat-square&labelColor=0d343a&logo=homeassistant&logoColor=e8eaed" alt="Works with Home Assistant"></a> <a href="LICENSE"><img src="https://img.shields.io/github/license/PhantomOffKanagawa/tidepool?style=flat-square&labelColor=0d343a&color=45b5c4" alt="MIT license"></a></p>

<p align="center"><a href="https://phantomoffkanagawa.github.io/tidepool/welcome/"><img src="docs/media/link-what.gif" width="32%" alt="What it is"></a> <a href="https://phantomoffkanagawa.github.io/tidepool/"><img src="docs/media/link-live.gif" width="32%" alt="See it live"></a> <a href="https://phantomoffkanagawa.github.io/tidepool/install/"><img src="docs/media/link-install.gif" width="32%" alt="Install it on a panel"></a></p>

Every animal is a jointed skeleton that swims, schools, hunts, eats, lays eggs and grows old. The air of the room reaches the pool: with much CO₂ the animals slow down and lose their color under a murky haze, warmth turns the light amber and makes everything hungrier while cold turns it blue and slows the swimmers, plants stand tall in damp air and short in dry air, and fine dust drifts past as silt.

## What is in it

- 13 areas, such as a garden pond, a reef, a river, a kelp forest and the deep sea, with 34 kinds of animals and their plants.
- One engine, written in C++ (`native/src`). It runs on the LED panel, and in the page as WebAssembly, so both show the same pool.
- The page draws the pool as an LED panel of any size from 8 × 8 to 512 × 512, or smooth: the same picture from the same engine, on LEDs as fine as the pixels of the screen.
- Day and night, seasons, rare guests, and lives that take from 10 minutes to a month.
- Firmware for a 32 × 32 LED panel, built with [ESPHome](https://esphome.io). Home Assistant finds the panel, controls it, and can give it the readings of sensors in the room.
- Animals, plants and areas are plain files that a person or a language model edits (`docs/MAKE.md`), with a QA page (`/qa` of `npm run dev`) to judge how they look and live.
- Nothing is drawn from pictures. Animals, plants and floors are built from code and data. All artwork is original.

## Tidepool Card for Home Assistant

[Try the card](https://phantomoffkanagawa.github.io/tidepool/welcome/#studio) · [Add to Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=PhantomOffKanagawa&repository=tidepool&category=plugin) · [Setup guide](dashboard/README.md)

Tap the pool to feed the fish at that spot. In Settings, adjust Habitat zoom and Room beyond the edges to see how much water is visible and how far animals can roam. Browse ten habitats, connect room sensors and adjust the panel from a single dashboard card. Tidepool 1.1 adds a native ESPHome camera so you can see your own pool. Habitat choices, switches and sensor assignments take effect immediately. Sliders update the panel when released. Offline changes stay in the simulation and are discarded on reconnection. With firmware 1.2 or newer, [Tidepool Card](dashboard/README.md) shows species counts and recent visitors, and lets you choose a rotation order and optional fade between habitats.

## Open the page

**Double-click `index.html`.** It is one file that needs no server and no internet.

| Key | | Key | |
|---|---|---|---|
| click | feed | `X` | LEDs or smooth: the same pool and the same picture, on coarse or fine LEDs |
| `F` | feed at the pointer | `R` | show the air readings |
| `H` | only the pool, or the controls too | `B` | show skeletons |
| `Space` | pause | `D` | play a day in a room: readings that change by themselves |
| `G` | call a rare guest | `?` | every key |

## Build and test

`index.html` is built from `src/`, so edit there. You need Node 22 or later. Run `npm install` once.

| Command | |
|---|---|
| `npm run dev` | Opens a local address that rebuilds and reloads when you save. Mistakes show on the page. |
| `npm run build` | Writes `index.html`. |
| `npm test` | Runs the simulation and checks all content, without a browser. Some tests compile the C++ engine and need `g++`; they are skipped without it. |
| `npm run finish` | Does every build step and the tests in order, after a change to content or to the engine. |
| `npm run qa -- check all` | Lets every area live for a while on the C++ engine and says what looks odd. `npm run dev` shows the same at `/qa`. |
| `npm run new -- species shark` | Writes a starter file. `--from koi` copies an existing one instead. |
| `npm run shot -- --sw --area neon --pixels 78x78 --out neon.png` | Takes a screenshot with Chrome or Edge. All options are at the top of `scripts/shot.mjs`. |

The tests run on GitHub for every push and pull request, except one that changes only pictures (`.github/workflows/test.yml`).

How the code fits together, and the format of every kind of content: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). How the project got here: [docs/HISTORY.md](docs/HISTORY.md).

## The LED panel

### Hardware

- Choose a [Pimoroni Cosmic Unicorn](https://phantomoffkanagawa.github.io/tidepool/install/#cosmic-unicorn) with 32 × 32 LEDs or an [Adafruit MatrixPortal S3](https://phantomoffkanagawa.github.io/tidepool/install/#matrix-portal-s3) with one 64 × 64 HUB75 RGB matrix.
- A USB cable for the first installation, and a USB power supply.
- Home Assistant is optional: the pool runs without it. The date and time for day, night and the seasons come from Home Assistant.
- A printed diffuser and frame: the files for 3D printing are coming soon and are not in this repository yet.

### Build the firmware

```
npm run esphome
```

This writes `native/build/tidepool-cosmic-unicorn.uf2` for USB and `native/build/tidepool-cosmic-unicorn.bin.gz` for updates over the network. Neither file holds Wi-Fi names or passwords.

The build was made and tried on Linux. It needs `git` and [uv](https://docs.astral.sh/uv); no browser. The first run downloads ESPHome and Pimoroni's driver into `native/.tools`, about 1.7 GB. Both are fixed versions. Which areas the panel gets is set in `native/pool.config.mjs`.

For MatrixPortal S3 run `npm run matrix-s3`. It produces a USB factory image, an OTA image and a separate ESP32-S3 manifest. Both boards share the same simulation, sensor mappings, saved habitats, camera and Tidepool Card.

### Put it on the MatrixPortal S3

Follow the [64 × 64 guide](https://phantomoffkanagawa.github.io/tidepool/install/#matrix-portal-s3) or [flash with esptool](native/boards/matrix_portal_s3/README.md). Install the `.factory.bin` over USB. Tap Up to feed and Down to change habitat.

### Put it on the Cosmic Unicorn

1. Hold the BOOTSEL button on the back of the panel while you plug in the USB cable. The panel appears as a drive named `RPI-RP2`.
2. Copy `tidepool-cosmic-unicorn.uf2` to that drive. The panel restarts and shows the pool.
3. Give it your Wi-Fi. Either open https://web.esphome.io in Chrome or Edge with the panel still on USB, or join the network "Tidepool" that the panel opens when it knows no Wi-Fi: its password stands on the LEDs (volume down shows a QR code instead, which a phone reads through the diffuser and not from bare LEDs).
4. On the same network Home Assistant then finds the panel by itself: add it when it is offered. On another network, or if you prefer, add it by hand (Settings, Devices & services, Add integration, ESPHome) with the panel's address, which your router lists under a name beginning with `tidepool`. In Tidepool Card, open **Room** and choose the sensors the pool should follow.

Each board checks its own update manifest. Release firmware accepts signed updates. Home Assistant sets the API encryption key during pairing.

More about the panel and the engine: [native/README.md](native/README.md).

## Thanks and notes

**LiveGrid.** Tidepool was inspired by [LiveGrid](https://www.livegrid.tech/). If you have the money, please support them and buy theirs. It looks like a great product and is for a good cause. Their board acted as inspiration for this project, taking the air quality inputs and idea of fish animations and working to create a piece that I love staring at all day with new code, animals, areas, and more.

**Abzû.** The idea also owes a lot to *Abzû*, the underwater game by Giant Squid. I love the ability to just sit down and have the game follow different fish as they swim and live their own lives and this serves as a lighter alternative to when I would just run it in the background to watch and admire.

**How this was made.** Most of this code was written by AI. I steered it, tested it heavily and reviewed a great deal of it, but I have by no means read every line. It started as a quick proof of concept and grew surprisingly quickly. I love fish and have many disparate feelings about AI, so I am **very slowly** working on a hand-coded alternative. I liked this one too much not to put it out there, and it makes a perfect gift for a family member.

## License

The code and the content of this repository are under the MIT license: see [LICENSE](LICENSE).

The firmware files that `npm run esphome` builds also contain ESPHome, which is under the GPLv3, and other code from third parties. If you pass such a file on, the GPLv3 applies to it as a whole. [THIRD_PARTY.md](THIRD_PARTY.md) lists what is included and under which license.

## Address options

Settings live in the address after `#`, joined with hyphens, and the page keeps them up to date. Example: `index.html#neon-pixel-78x78-co2-1400`

| Option | |
|---|---|
| `neon`, `reef`, `river`... | The area: the file names in `src/content/areas`, without `.json` (normally `pond`) |
| `pixel` | Pixel view that fits the window. Add `78x78` (any size from 8 to 512) or `w120` (this many across) |
| `namefor-20` | Shows the name of an outlined animal for 20 seconds, 3 to 60 |
| `led-12` | With the pixel view that fits the window: LEDs of 12 pixels, 3 to 60, as many as there is room for |
| `square`, `plain` | LED shape (normally round) |
| `gap-20`, `fill-80`, `flat` | Space between LEDs in %, panel size in %, less vivid colors |
| `still` | No smooth motion, in both views: every picture is exactly one step of the pool, 30 a second, which is what a panel shows. Normally animals and plants are drawn between two steps, and coarse LEDs glide from one picture to the next |
| `smooth` | The same pool on LEDs as fine as the screen's pixels instead of dots, with a size as after `pixel`: `smooth-32x32` |
| `sharp-2`, `sharp-max` | Smooth view: the engine fills at most this many million LEDs (0.5, 1, 2 or 4), or one for every pixel of the screen. The browser spreads fewer over the screen. Normally about a million, fewer on a slow machine |
| `fps` | The frame counter in the corner: pictures a second, the time one takes, and the LEDs the engine fills |
| `wrap` | The pool is a loop: what swims out on one side comes in on the other. With `margin-0` at once, otherwise after a stretch out of sight |
| `view-220` | How much of the pool fits across the shorter side, 100 to 1600; less is zooming in |
| `margin-150` | How far animals swim past the edge, in % of the shorter side, 0 to 150 |
| `crowd-120`, `floor-60` | How full the pool is and how bright a panel's floor is, in % |
| `co2-1200`, `temp-24`, `hum-40`, `pm-35` | Air readings in ppm, °C and %, and fine dust (PM2.5) in µg/m³ |
| `sky-clock`, `sky-night`, `sky-cycle` | Day and night as it is here now, always night, or a day in 4 minutes (normally always day) |
| `season-now`, `season-spring`, `season-summer`, `season-autumn`, `season-winter`, `season-cycle` | The time of year: as it is here now, always one season, or a year in 4 minutes (normally no seasons) |
| `guests-never`, `guests-10min`, `guests-1h`, `guests-3h`, `guests-1d`, `guests-3d`, `guests-1w` | How often a rare animal visits |
| `names-never`, `names-30s`, `names-1min`, `names-5min`, `names-15min`, `names-1h` | How often an animal is outlined and named |
| `demo` | Room cycle |
| `life-10m`, `life-1h`, `life-6h`, `life-7d`, `life-30d` | How long a typical life lasts; eggs and growing up take as much longer |
| `eggs` | Start from a few eggs |
| `readings`, `bones`, `nohud` | Show readings, show skeletons, hide the controls (with `nohud` nothing shows until the pointer moves; then a small button brings the controls back) |

## Send it air readings

From a script in the same page:

```js
livePool.setAir({ co2: 950, temp: 22.5, hum: 45 }); // any one of them is enough
livePool.air; // the values the pool feels now; they ease toward the readings
```

From a page that shows the pool in an iframe:

```js
frame.contentWindow.postMessage({ type: 'air', co2: 950, temperature: 22.5, humidity: 45 }, '*');
```

`co2_ppm`, `temperature`, `humidity` and `rh`, `pm` and `pm25` also work as names. A reading turns the room cycle off.

## Add an animal

The full guide is [docs/MAKE.md](docs/MAKE.md). An animal is plain data: a file that says how it lives, and beside it a file of parts that says what it looks like. `npm run new -- animal tetra --from minnow --area pond` writes both, copied from the animal it is most like, and puts it into an area. Nothing else needs to be registered.

How it lives is the first of the two, and this one is complete. `src/content/species/tetra.json`:

```json
{
  "id": "tetra",
  "name": "Tetra",
  "body": "fish",
  "tags": ["fish", "small"],
  "depth": 0.6,
  "shape": { "len": [20, 28], "wid": [0.2, 0.24] },
  "move": { "speed": [50, 62], "burst": 2.6, "turnMax": 5, "turnGain": 4.5 },
  "life": { "span": 420, "drain": 0.007, "clutch": 3, "cooldown": 40, "cap": 30, "floor": 6, "group": [4, 8] },
  "diet": { "plankton": 1, "pellet": 1.5 },
  "behaviors": { "wander": { "rate": 0.3 }, "banks": true, "spacing": true, "school": { "view": 90, "align": 1.2, "cohere": 1.2 }, "flee": true, "forage": true },
  "pattern": { "id": "bands", "amount": 1, "size": 0.8, "edge": false },
  "palettes": { "natural": [{ "base": [205, 60, 55], "accent": [355, 85, 55] }] }
}
```

A `[least, most]` pair gives each one its own value. Hunters that eat `#small` will hunt it, and it will flee from them, because of its tags. What it looks like is `tetra.body.json` beside it, a list of parts (fins, a spine, a tail) that you edit one at a time; every animal needs that file, and the build and `npm run qa -- content` say so when it is missing. To see more of them, change its number in the `fauna` of an area, then run `npm run finish`.

`npm run qa -- content` reads every file and says what is wrong, with the file, the setting and what is allowed: a setting that does not exist (usually a typo), a number outside its limits, an animal or plant that does not exist. The same rules are in `docs/schema` as JSON Schema, for editors and language models.

## Add an area

`src/content/areas/tarn.json`:

```json
{
  "id": "tarn",
  "name": "Mountain tarn",
  "look": "natural",
  "water": { "tint": 0.25, "caustics": 0.6, "shadow": 0.3, "current": 0.6 },
  "floor": [
    { "type": "gradient", "inner": [200, 45, 38], "mid": [206, 52, 24], "outer": [214, 60, 11] },
    { "type": "grain" },
    { "type": "rocks", "size": [14, 46], "density": 1.4 },
    { "type": "vignette" }
  ],
  "flora": { "density": 0.7, "plants": { "pondweed": 2, "reefgrass": 1 } },
  "surface": { "lilypad": 2 },
  "fauna": { "minnow": 30, "koi": 4, "pike": 1 },
  "eggs": { "minnow": 3, "koi": 2 }
}
```

Open it with `index.html#tarn`. Floor layers are in `src/content/layers` and are painted in order. Use only small letters and digits in an area's id.

## Add a rule

A rule (a "system") changes the whole pool at every step. Its fields say what can be set, within which limits.

The page and the panel run one engine, the C++ in `native/src`. A rule has two parts: a file in `src/content/systems` with its name and settings, and a function in `native/src/systems.cpp` that does it. Behaviors (`src/content/behaviors`, `native/src/behaviors.cpp`) and relations work the same way. Animals, areas, plants and habits are plain data and need no C++.

`src/content/systems/rain.json`:

```json
{
  "id": "rain",
  "name": "Rain",
  "order": 65,
  "help": "Drops make rings and wash a little food into the water.",
  "fields": [
    { "type": "num", "key": "rate", "label": "Drops per second", "min": 0, "max": 10, "step": 0.1, "def": 0.4 },
    { "type": "num", "key": "food", "label": "Chance of food in a drop", "min": 0, "max": 1, "step": 0.05, "def": 0.2 }
  ]
}
```

```cpp
// native/src/systems.cpp: r holds the settings above, w is the pool, dt the seconds since the last step
PORTED(rain) {
  if (rnd() >= r.rate * dt) return;
  const float x = rnd() * WIDE, y = rnd() * HIGH;
  w.ripple(x, y, 2, .5f); if (rnd() < r.food) w.addFood(FOOD_plankton, x, y);
}
```

Then `npm run finish`. For an effect between two neighbors, such as cleaning or sheltering, write a relation instead: `npm run new -- relation cleaning`.
