# How the project got here

The repository was published with a fresh first commit, so its git history does not show how it was made. This file keeps the stages, the decisions and the dead ends. Dates are December 2026.

## In short

Tidepool began as a single web page with a pool simulated in JavaScript. Within a few days it became one engine written in C++ that runs on an LED panel and, as WebAssembly, in the page. The main lines were:

- Everything is built from code and data. Nothing is drawn from stored pictures.
- There is one engine for every place the pool runs.
- Content is data. New code is needed only for a new kind of thing.
- The build checks that the firmware fits the flash and leaves enough memory.
- Content is edited as files, by a person or a language model, and git says who changed what. For two days there was an editor for this, the pool studio.

## Stages

### Before the first commit

1. **A single-file pool.** A JavaScript simulation drawn on a canvas, in one HTML file.
2. **Parts and registries.** The code moved into `src/` with one file for each animal, area, plant or rule. Files register themselves. Random numbers come from a seeded source, so tests can repeat a run. This is still the base of everything.
3. **A designer inside the page.** Animals, plants, areas and food webs could be designed in the page and were stored in the browser. It was removed later (see "One editor").
4. **Fixes to behavior.** Animals swam in circles and hunters hunted weakly. Wandering, hunting and fleeing were reworked, and each individual got its own values. A check for circling is still part of the quality checks.
5. **Fixed places and air.** Floors and plants got fixed, seeded places. Air readings (CO2, temperature, humidity) began to color the water, the plants and the animals.
6. **The first panel firmware.** Tables were exported to a C++ header. Bodies, plants and floors were drawn in a browser and stored as small animations, up to 1.5 MB of flash. Behaviors and rules were ported to C++ by hand.

### 15 December: the pictures go away

- Fish and sharks were drawn from a simulated spine in place of stored pictures. Then every other body followed, and the firmware shrank from 1266 KB to 922 KB. This was the first proof that code needs less flash than pictures.
- **Decision: the chip runs at 200 MHz.** The RP2040 is certified for 125 MHz. The higher speed keeps the pool at 30 pictures per second. The ESPHome build still sets it.
- **Decision: bodies are data.** Each body is a small JSON file made of parts (`native/bodies`), about 600 bytes when packed. This was chosen over one C++ function for each body.
- A separate "body lab" tool was written and replaced 23 minutes later by the **pool studio**, one tool for every kind of design. The studio also brought the shared session for a person and a language model (`npm run pond`) and panels of any size.
- **Decision: the build date is not in the firmware.** An unchanged pool then gives the same file, so "is there something new" is a cheap comparison.
- **The panel's engine began to run in the page as WebAssembly.** For one day the old JavaScript engine stayed the default beside it.
- Plants became parts too, and their pictures went away. That saved 384 KB of flash.
- Air readings reached the panel, at first through MQTT with Home Assistant discovery.

### 16 December: one engine, one editor

- **Rule: an area holds only what really lives there.** No koi in the sea, no clownfish in fresh water.
- The number of animals follows the size of the water. Kinds that do not fit take turns.
- The browser began to draw the panel's own part files, so one file describes an animal everywhere.
- **Changes say whose they are**: tried out, made by the person, or made by a language model. Only the person saves. `docs/MAKE.md` was written as the guide for both.
- The page learned to draw with the processor when the browser loses its graphics driver.
- **One engine for the page, the studio and the panel.** The JavaScript engine stopped being the page's engine. It remains for tests and tools.
- The panel remembers its state across restarts.
- Fine dust (PM2.5) appears as silt. Day and night were added.
- **Habits: behavior as data.** An animal can have up to six habits. Each says what the animal notices, what it does about it, how strongly and when. New behavior of this kind needs no C++.
- **One editor.** The designer inside the page was deleted (3,811 lines). The studio became the only editor. `src/app/designs.js` remained for a day so that designs still stored in a browser could be shown and exported.
- Slow life was added: seasons from the date, animals growing in over days, rare guests, and names for animals in a pixel font of the project's own.

### 17 December: ESPHome

- **The panel moved to ESPHome** (`native/esphome`). ESPHome brings Wi-Fi setup, updates over the local network and the connection to Home Assistant. The room's sensors are chosen by entity ID.
- **Floors are painted by code.** Each floor layer has a C++ twin in `native/src/floors.h`. No pictures are left, and the program became 300 KB smaller.
- Wrap-around edges, room outside the view, and lives of up to a month were added. Each area keeps its own pool.
- **The clock no longer stops after 12 days.** The world's time was a `float` that became too large to take the small step of one picture. It is now folded back every 43,200 seconds, and every stored time moves with it.
- `docs/UPDATES.md` was written: the plan for system updates and for packs of content.

### Before publishing

- The project's own firmware from before ESPHome was removed: its updater, its Wi-Fi setup with a hotspot and QR code, and its MQTT connection to Home Assistant. ESPHome does all of this.
- A license (MIT), a list of third-party code (`THIRD_PARTY.md`), a README for strangers and automatic tests were added.
- **The pool studio was removed** (`npm run studio`, `npm run pond`: about 1,400 lines of scripts and page and 180 of C++), and with it the last of the designer in the page (`src/app/designs.js`, "Your designs"). Content is edited as files, with the skills in `.claude/skills`, the QA page and git.

## Decisions that still hold

| Decision | Why |
|---|---|
| Everything from code, nothing stored as pictures | Pictures took up to 1.5 MB of flash and could not bend or be grazed. They were removed in four steps. |
| One engine in C++ for panel and page | Two engines had to be kept in step by hand, and the page did not show what the panel shows. |
| Content as data: bodies, plants, habits | New animals and plants need no new program. This is what makes packs of content possible. |
| The build refuses a program that is too large or leaves too little memory | Memory on the Pico W ran short three times. A limit in the build finds this before the panel does. |
| Reproducible firmware without a build date | The same sources give the same file, so a checksum tells whether anything changed. |
| Seeded random numbers | Tests can repeat a run exactly. |
| Only the person commits; a language model changes files and proposes | Git shows who changed what, and nothing is committed or put on a panel unasked. |
| `npm run finish` does every build step and the tests in order | Two commits did not build or load. One command for all steps prevents this. |
| Id 0 means "nobody" | A missing animal can never be mistaken for the first one. |
| Remembered settings in ESPHome keep their order | ESPHome stores settings in the order in which they are asked for. A new one in front moves all others, and a panel can forget its Wi-Fi. |

## What was dropped, and why

1. **Stored pictures of bodies, plants and floors for the panel.** They needed too much flash and could not move like a body.
2. **A separate tool for each kind of design.** One studio was easier to keep and to learn.
3. **One hand-written C++ function for each body.** Bodies as data are smaller and need no compiler.
4. **A designer inside the page, with designs stored in the browser.** It was a second editor with a second format.
5. **Two engines side by side in the page.** This lasted one day. The differences between them were not worth keeping.
6. **Copying static tables into memory for convenience.** It left 10 KB for Wi-Fi. Tables stay in flash.
7. **An own updater, an own Wi-Fi setup and an own MQTT connection.** ESPHome does these better and is kept up by others.
8. **A `float` that counts seconds for weeks.** It loses the small steps.
9. **Changing where the page is served from before finding the cause of an error.** The way of publishing the page was changed three times in 15 minutes, and the cause was one option of one command. Find the cause first.
10. **The pool studio**: an editor with its own server, a headless browser and a third build of the engine, about as much code as the engine itself. Its unsaved work lived only in memory. Files, skills, the QA page and git do the same with nothing to keep running.

## Problems that came back

- **Memory on the Pico W.** Network buffers were cut, tables moved back to flash, and the ESPHome build needs about 50 KB free. Any change to how the engine lays out its data must be measured on a panel.
- **A commit that does not build or load.** `npm run finish` and the automatic tests are the answer.
- **The edges of the pool.** How far animals swim past the edge, room outside the view and wrap-around were each reworked. Edges need care with every new feature.

## What is planned

`docs/UPDATES.md` describes two kinds of updates for panels that are out of reach of a USB cable: system updates for the program, and packs for areas, animals and plants.
