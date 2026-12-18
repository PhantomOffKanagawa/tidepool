# Tidepool: how it fits together

`index.html` in the root is **built**: one self-contained file that opens by double-click. Edit `src/`, then `npm run build` (or `npm run dev` to rebuild and reload on save).

| Folder | What is in it | May import |
|---|---|---|
| `src/core` | maths, color, fields and shapes with their checker (`schema.js`), registries, events | nothing else |
| `src/engine` | what content is made of: registries, species, habits, what a file of each kind may contain (`kinds.js`), what the air does (`climate.js`) | core |
| `src/content` | everything you add: one file per thing, plain data as `.json` | core, engine |
| `src/render` | putting the engine's picture on a canvas, as dots or as it is; sizes; the skeletons drawn over it | core, engine |
| `src/native` | the pool: the C++ engine (`native/src`) as WebAssembly, the tables it reads, where plants stand | core, engine |
| `src/app` | state, address bar settings, how often guests come and animals are named | all above |
| `src/ui` | the page: main panel, pixel settings | all above |

There is one simulation: the C++ engine in `native/src`. It runs on the LED panel and, as WebAssembly, in the page (`src/native/pool.js`, `EnginePool`). The files in `src/content` name things and hold their settings; what animals, rules and plants do and how they are drawn is C++. Tests run the same engine in Node (`test/helpers/engine.mjs`).

## Adding things

Put a file in the right `src/content` folder. It registers itself at the next build (`scripts/gen-content.mjs` lists the files in `src/content/index.js`); nothing else needs editing, and no id is written down anywhere else. Names in menus, the statistics and the address bar all come from the registries. `npm run new -- <kind> <id>` writes a starter file.

Content is **plain data, one `.json` file for each thing**, named after its id. Only two kinds hold functions and are `.js` files with a `default` export (`scripts/content.mjs` is the one place that says which): patterns (how the marks are placed) and kinds of plants (where an animal can nibble). In those folders, files starting with `_` are shared helpers. A `.json` file may carry a `"note"`: a sentence for people, which nothing reads.

| Folder | Form | Definition |
|---|---|---|
| `species` | `.json` | An animal, as two files side by side: `<id>.json` says how it lives (size, movement, life, diet, behaviors, habits, pattern, colors), `<id>.body.json` what it looks like (parts) |
| `bodies` | `.json` | A kind of body (fish, ray, crab): a word for a sort of animal, `{ id, name }` |
| `areas` | `.json` | A place: look, water, floor layers, plants, animals |
| `plants` | `.json` | A named plant: a kind of plant with its values |
| `foods` | `.json` | Something to eat that drifts in the water |
| `looks` | `.json` | The colors of food, eggs and rings; how animals are painted is a style of the engine |
| `behaviors` | `.json` | One reason to go somewhere (school, hunt, keep a home): name, help and settings; what it does is in `native/src/behaviors.cpp` |
| `systems` | `.json` | A rule of the whole pool (breeding, decay, newcomers): name, help and settings; what it does is in `native/src/systems.cpp` |
| `relations` | `.json` | A special effect between neighbors (cleaning, sheltering, stinging): who, and settings; what happens is in `native/src/relations.cpp` |
| `layers` | `.json` | One kind of floor layer: name and settings; painted by `native/src/floors.h` |
| `patterns` | `.js` | Markings: settings and `marks()` |
| `plantTypes` | `.js` | A kind of plant: its settings and where an animal nibbles. The engine draws it |

### What a file may contain, and the checker
`src/engine/kinds.js` has one shape for each kind of data: which settings there are, their limits, which are required, and which name other content. The shapes are put together from the same fields that fill in defaults when content is registered, so a limit is written once. From them come:
- `npm run qa -- content`: every problem in every file, as file, setting, what is wrong and what is allowed, in plain words. A setting that does not exist is a mistake (it is usually a typo, and the likely word is suggested), and so is the id of an animal, plant, food, layer or look that does not exist. After the files it looks at what is wrong between them: a hunter without prey, a home plant that is missing, an area that is not on the panel.
- `test/content.test.mjs`: the same judge for every file, and that the registries keep what it lets through.
- `docs/schema/<kind>.schema.json`: the same rules as JSON Schema, for editors and language models. Written at every build and by `npm test`; a test fails when they are older than the content.

A registry itself (`core/registry.js`) only refuses a missing or second id and fills in defaults: the page must still open with a mistake in a file. The page gets the data without `note` and `help` (`contentData` in `scripts/build.mjs`).

### Fields
Anything tunable is declared once as a field (`core/schema.js`). In a `.json` file a field is `{ "type": "num", "key": "view", "label": "How far it sees friends", "min": 20, "max": 400, "step": 5, "def": 120, "help": "..." }`; the types are `num`, `color`, `select` (with `options`), `toggle`, `text` and `ref` (the id of other content, with `to`). In code the same is `num(key, label, min, max, step, def, { group, help })`, `color`, `select`, `toggle`, `text`, `ref`, and `group('Title', ...fields)`. Fields supply defaults, clamp values, and become the members of the C++ structs that behaviors and rules read, in the order of the list (`npm run native`, `npm run engine`). `help` says what a setting does where its label does not: it shows in the checker's messages and in `docs/schema`. A num in a species (behavior settings too) or plant may be `[lo, hi]`: each individual rolls its own. `one(v)` in `core/math.js` resolves such a value.

### Body
An animal is built, moved and drawn by the engine from its file of parts, `src/content/species/<id>.body.json` (`id`: the id of the animal; `eye`: `[ahead, out, radius]` in body lengths; then drivers, beat, water and the parts). `PARTS`, `DRIVERS` and `BODY` in `src/native/parts.js` are the only place that says which parts and settings exist. `npm run new -- animal <id> --from <animal>` writes both files of a new animal; the body is edited as a file, part by part (`docs/MAKE.md`, the skill make-animal).

Every animal needs its body file. One without is in no pool, and `npm run qa -- content`, `npm run build` and `npm run native` stop and name the file that is missing and the command that makes it (`npm run new -- animal <id> --from <animal> --area <area>` writes only the body when the first file is there already). The species file says two things about its looks: `shape.len`, its length in pool units, and on a body with a spine `shape.wid`, the width that the marks of its pattern are sized for.

A kind of body (`content/bodies/<kind>.json`, `{ id, name }`) is a word for a sort of animal, which a species takes with `"body": "<kind>"`. Others mean all of that sort with `body:<kind>` in a diet or a relation, and the stinging relation spares animals of the stinger's own kind (`native/src/relations.cpp`). It says nothing about looks.

### Species
See `content/species/koi.json`. `diet` maps a food id, species id, `#tag`, `body:ray` or `*` to how much it is liked; `preySize` limits prey length relative to the hunter. Who flees from whom follows from diets (`appetite()` in `engine/species.js`). `layer`: `floor`, `water`, `surface`. `palettes.natural` is required; an area's `palette` picks another by name. A palette is `{ base, accent?, fin?, glow?, weight? }` in `[h, s, l]`; without `accent` the pattern is not drawn. `life.floor` is the count below which newcomers arrive, `life.cap` the most at once.

### Area
See `content/areas/neon.json`. `look` is a look id and `palette` the animals' palette (normally the look's id). `water`: `tint`, `caustics`, `shadow`, `current` (strength of the eddies), `stream` (steady pull to the right, 0 for none). `flora.placed` lists single plants at chosen places as `{ plant, x, y }`, x and y from 0 to 1. `rare` lists animals that come by now and then, as `{ id: how likely }`. `seed` (any word, normally the id) gives another arrangement. `floor` lists layers as `{ type, ...its fields }` in painting order. The background stays put: each layer and each clump of plants is rolled from a fixed seed made from the area id (`floorNumbers` in `src/native/floor.js`, `place()` in `src/native/placement.js`, the same for page and panel), so a reload, a resize or the pixel view never changes it. Readings change colors (a haze and the color of the light, `render()` in `native/src/render.cpp`) and how tall plants are and how many are up (the engine: `airStep` and `wants` in `native/src`; extra clumps carry a `need` and wait until it is humid enough), never where things are. At the comfortable temperature (`comfort` in `native/pool.config.mjs`), 50 % and fresh air everything looks and behaves as designed. `flora.plants` maps plants to their share, `flora.density` sets how many and `flora.edge` how many keep to the sides. `surface`, `fauna` and `eggs` map ids to counts for a 1400×800 pool. The id is also a word in the page address: small letters and digits only, and not one of the options in `app/hash.js`.

### Behavior
`{ id, name, help, order, fields }`, a `.json` file. What it does is the function `PORTED(id) { ... }` in `native/src/behaviors.cpp`: `c` is the animal, `s` where it wants to go (`s.push(x, y)`, `s.toward(x, y, strength)`, `s.urge`, `s.hold`), `p.<field>` the settings, `w` the pool. Strengths are about 1 for wandering, 3.5 for walls, 5 to 7 for hunting and fleeing. Habits (`engine/habits.js`) are behavior as plain data in a species and need no code.

### System
`{ id, name, help, order, fields }`, a `.json` file. What it does is `PORTED(id) { ... }` in `native/src/systems.cpp`, with `r.<field>` for the settings. The air is apart: the page and the panel hand the engine the readings (`setAir`), and `airStep` in `native/src/world.cpp` eases toward them and works out what they do; `systems/air.json` holds its settings, `engine/climate.js` what the page needs to know besides (night, time of year, the demo room).

### Relation
`{ id, name, help, from, to | plant, radius, every, fields }`. `from` and `to` are species selectors, `plant` is a plant id or `#tag`. The engine runs `PORTED(id) { ... }` in `native/src/relations.cpp` every `every` seconds (that is also `dt`) for each pair nearer than `radius` plus half of `a`'s length. `r` holds the fields; a field called `radius` replaces `radius`.

A file in `behaviors`, `systems` or `relations` without its function in C++ is left out, `npm run native` says so and `test/engine.test.mjs` fails.

### Plant type
`{ id, name, layer: 'floor' | 'surface', fields, parts?, create(p), translate(p, dx, dy), tip(p) }`. `create` rolls what is the plant's own, `tip` says where an animal can nibble (values in `p.look`, height 0..1 in `p.grow`). How it looks is a list of parts for the engine: `floraOf` in `src/native/flora.js` makes it from the settings, or the plant lists its parts itself (`parts: true`).

### Floor layer, look, food, pattern
- Layer: `{ id, name, fields }`: a kind of floor layer and its settings, which are colors or numbers. The engine paints it: `PORTED(id)` in `native/src/floors.h`, once for the size of LED that is shown. A new kind needs that function, then `npm run finish`.
- Look: `{ id, name, finScale, ripple, foodColors, egg }`. `foodColors` names the color a food lists under `colors` for this look (`neon`); without it food has its own color. How animals are painted is one of the engine's styles (`PAINTS` in `src/native/tables.js`); a look with another id is painted like `natural`.
- Food: `{ id, name, radius, life, value, drift, wobble, color, alpha, shape, colors: { neon } }`.
- Pattern: `{ id, name, fields, marks(p, random) -> [{ t, s, r, e } | { band: true, t, r, edge }] }`. The engine knows the patterns in `PATTERNS` (`src/native/tables.js`).

## Making things
There is no editor: animals, plants and areas are made by editing their files in `src/content` (`docs/MAKE.md`, and the skills in `.claude/skills` for an LLM), looked at with `npm run qa -- sheet` and at `/qa` of `npm run dev`, and kept with git. The page shows pools and has light settings only. The editors there once were are gone (`docs/HISTORY.md`). Rules of the whole pool (systems, relations) are changed in their files.

## Checking
- Drawing without the graphics card (`src/render/canvas.js`, `noGpu`): canvases live in ordinary memory, at most 30 pictures a second, about 1.1 million pixels. The page switches to it by itself when the graphics driver gives up (`contextlost`), and remembers that in this browser; the button is under "Under the hood". A canvas cannot change over, so the page loads again.
- `npm test` runs everything headless in about half a minute, one file per subject so they run in parallel. New content is picked up by itself: `content` (every file passes the checker, and the checker finds the usual mistakes), `draw` (every species, plant type, layer and area as the engine hands them over, on a strict stand-in for the canvas, `test/helpers/canvas.mjs`), `species` (a minute each), `areas` (two minutes each), `prepare` (saving as text, hostile input, diets), `heredity` (what young inherit: every species for 200 generations, schools, eggs of a well-fed animal), `pond`, `hash`, `build`, `new`. One file: `node --test test/draw.test.mjs`. One thing: add `--test-name-pattern=koi`.
- Tests are seeded: a pool of `test/helpers/engine.mjs` with the same number is the same pool. Use `rnd()` and friends from `core/math.js`, never `Math.random()`, in anything that places or paints.
- `test/native-host.test.mjs` compiles the C++ engine for this computer (`native/src/host.cpp`, needs g++, skipped without it) and runs its own checks: every area lives for 10 minutes full and from eggs, saves come back the same, fullness, the panel's choices, and the pool as a loop. About 35 s. `test/native-restart.test.mjs` does the same for a panel that was off (`host restart`): animals come back with their age and looks, eggs have ripened by the clock, in lives of ten minutes, a week and a month.
- `test/boards.test.mjs` runs the same engine at 64x64 LEDs, at 64x32 and with twice the view, three minutes in every area, and holds the memory and the time of a picture against what the boards they are for have (`BUDGET` in the test says which). It also compiles the pool's side of the firmware with a board that is only a computer (`native/boards/host`), and fails when a file outside the engine uses one of the engine's globals. About 40 s.
- `test/native-tables.test.mjs` writes the tables for the panel twice (`npm run native` is plain Node and needs no browser) and fails when `native/gen/data.h` is older than the content: run `npm run native`.
- Only `npm run shot` and `npm run qa -- sheet` need Chrome. No test does.
- Node 22 or later (`.nvmrc`, `engines` in `package.json`); every build and test says so on an older one.
- `npm run qa -- check all --minutes 10` runs every area in the engine for ten pool minutes (about 23 s) and lists what is odd.
- `npm run shot -- --area neon --pixels 78x78 --out neon.png` takes a screenshot of `index.html`; `--src` uses `src/` as it is now, `--eval "app.pool.counts()"` prints a value. The short form is `node scripts/shot.mjs <url> <w> <h> <seconds> out.png sw`, with `perf` in the address and code in the `EXPR` environment variable. `window.app` exists only with `perf`.

## Cosmic Unicorn
`npm run esphome` builds the pool for a 32×32 LED panel, as firmware with ESPHome. Content reaches it as tables (`npm run native` writes them for the C++ engine); behaviors, systems and relations are C++ functions. Habits (`engine/habits.js`) are behavior as data: what an animal notices, what it does, when. They need none. See `native/README.md`, and `docs/UPDATES.md` for how new versions are to reach a panel.

The page runs on the engine of the panel, as WebAssembly (`src/native/`); both views show the LEDs that this engine fills, unchanged (`EnginePool.leds()`, `src/render/ledPanel.js`): the LEDs view as many as a panel has, as dots, the Smooth view about as many as the canvas has pixels. There is no second way of drawing, and only the size of an LED may make a difference (`test/one-picture.test.mjs`). After changing `native/src` or the settings of a behavior or rule run `npm run engine` (`npm run finish` does): see "The engine in the browser" in `native/README.md`.

Whoever runs the engine asks it through one class, `Pool` in `native/src/pool_api.h`: the size and the settings go in, the readings of the air, night and the time of year go in, feeding and the other actions are functions, and the picture, the animals and a pool as bytes come out. The firmware, the page (`web.cpp`), the program for this computer (`host.cpp`) and the tests use it; the globals behind it are the engine's own. How many LEDs there are is said when the pool starts (`Pool::begin`), in every build. On a chip the pool takes its memory then, once and in one piece, and a pool that does not fit is refused with a sentence. A build draws up to 64 LEDs each way (`POOL_MOST_SIDE`).

The firmware has three layers (and `usb.h` with `usb_port.cpp`: every setting through the cable, `native/USB.md`; `portal.h` with `portal.cpp`: what a phone meets on the panel's own network). `Panel` (`pool_panel.h` in `native/esphome/components/tidepool`) is the pool on a panel and knows neither ESPHome nor a board. `Tidepool` (`tidepool.cpp`) is the part of ESPHome around it. A board is one folder in `native/boards` that fills in `board.h`: LEDs, keys, clock, files, second core. `native/boards/README.md` lists what a new board has to provide.

Bodies for the panel are data made of parts, see "Bodies made of parts" in `native/README.md`.

## Quality checks

`src/qa` is a page of its own (`/qa` of `npm run dev`) and never part of `index.html`. `settings.js` is the one list of what can be chosen (screens, light, air, start) and of the variants to compare; the page, its address, the notes and the command line all read it. `run.js` makes a pool from a few choices; the same choices always give the same pool. `watch.js` looks at a pool after every step and records what is odd, with the time. `stage.js` draws, `sheet.js` makes the picture sheets, `main.js` is the page. `scripts/qa.mjs` runs the same checks without a browser, looks for mistakes in the content, and keeps the notes (`native/gen/qa-notes.json`, not in git).
