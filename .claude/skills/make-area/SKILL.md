---
name: make-area
description: Make a new area (habitat, theme, scene) for Tidepool, or change who lives in one. Use for "add a swamp", "new area", "put sharks in the reef".
---
# Make an area

1. Decide on a real place. Write down which animals and plants truly live there together, and who eats whom. Leave out what does not belong.
2. `npm run new -- area <id> --from <nearest>` (small letters and digits, not a word that the page address uses; step 5 checks that). Edit `src/content/areas/<id>.json`; `docs/schema/areas.schema.json` lists what an area can have, with limits, every kind of floor layer and every id that exists (one setting is one line: `grep -n '"caustics"' docs/schema/areas.schema.json`; the settings of a kind of layer: `grep -n '"const": "rocks"' -A12 docs/schema/areas.schema.json`), and "Area" in `docs/ARCHITECTURE.md` explains it.
   - `fauna`: numbers for a large pool (1400 x 800); small panels get a share of it. Below 1 on a small panel, kinds take turns.
   - `rare`: guests, `eggs`: for a start from eggs. Both only with animals that belong there.
   - `floor`: layers, painted in order; each is `{ "type": "<kind>", ...its settings }`, the kinds are the files in `src/content/layers`. A new kind of layer also needs C++ in `native/src/floors.h`.
   - `flora.plants`: shares; `surface`: floating ones.
3. Every hunter needs prey, every `home` its plant, and somebody has to eat what grows.
4. Add the id to `areas` in `native/pool.config.mjs`, or the panel will not have it. That costs about 1 KB and needs a new firmware.
5. `npm run qa -- content` (it names the file, the setting and what is allowed for every mistake, and says who finds nothing to eat), `npm run qa -- sheet <id> --out <scratch>/a.png`, and **read the picture**: does it differ clearly from the other areas? Can animals be told from the floor?
6. `npm run qa -- check <id> --minutes 20 --seeds 3`, the same with `--eggs`, and with `--screen window`. Nothing may die out, take over or starve. Use the skill tune-pool for what does.
7. `npm run finish`. Show the person the sheet and the address on the QA page. Do not commit.
