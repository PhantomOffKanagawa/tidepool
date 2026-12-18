# Making animals, areas and plants

For people and LLMs. Everything is a `.json` file under `src/content`: edit it, check it, build, look, and keep it with git. Claude Code has a skill for each of these (`.claude/skills`: make-animal, make-plant, make-area, tune-pool, review-look), which follow this text step by step.

## rules: for an LLM
1. Work in the files. `git status` and `git diff` say what is changed and not committed yet; never write over changes that are not yours without asking.
2. Don't commit, push or put anything on a panel unless the person told you to.
3. After every edit: `npm run qa -- content`. It reads every file and says what is wrong, with the file, the setting and what is allowed. `0 mistakes` is what you want; lines that start with `look` are hints, not mistakes.
4. Look at your work: `npm run qa -- sheet <area> --out <file>.png` (with `--animal <id>` for one animal alone), then read the picture. Change, look again.
5. Say in one or two sentences what you changed and what you are unsure about. The person looks at the same pool at `/qa` of `npm run dev` and leaves notes there: `npm run qa -- notes`.
6. Original artwork only. Everything is seen from above. Plants and tails stay calm.

## the files
One file for each thing, named after its id. JSON has no comments: a sentence for people goes into `"note"`.

| What | File | What it may contain |
|---|---|---|
| An animal: how it lives | `src/content/species/<id>.json` | `docs/schema/species.schema.json` |
| An animal: what it looks like | `src/content/species/<id>.body.json`, beside it | `docs/schema/species.body.schema.json` |
| An area | `src/content/areas/<id>.json` | `docs/schema/areas.schema.json` |
| A plant | `src/content/plants/<id>.json` | `docs/schema/plants.schema.json` |
| A food, a look | `src/content/foods/<id>.json`, `src/content/looks/<id>.json` | `docs/schema/foods.schema.json`, `looks.schema.json` |
| A behavior, a rule, a relation, a kind of floor layer | `src/content/behaviors`, `systems`, `relations`, `layers`: name, help and settings as `.json`; what it does is a C++ function | `docs/schema/<folder>.schema.json` |

The schema files list every setting with its limits and a sentence about what it does, and every id that exists. They are large, with one setting on one line: search them for the setting you need (`grep -n '"speed"' docs/schema/species.schema.json`) rather than reading them whole. The nearest existing file is the best example. Where the settings are declared, if you need to change what is allowed:

| What | Where its settings are declared |
|---|---|
| An area, a food, a look | `WATER_FIELDS`, `FLORA_FIELDS`, `FOOD_FIELDS`, `LOOK_FIELDS` in `src/engine/registries.js`; the whole shape in `src/engine/kinds.js` |
| A floor layer | `src/content/layers/<type>.json` |
| A plant | `src/content/plantTypes/<type>.js`; the parts of a plant of type `made` are `PARTS` in `src/native/flora.js` |
| An animal's life | `SIZE_FIELDS`, `MOVE_FIELDS`, `LIFE_FIELDS` and `TRAIT_FIELDS` in `src/engine/species.js`; `src/content/behaviors/<id>.json` for each behavior; "Species" in [ARCHITECTURE.md](ARCHITECTURE.md) |
| An animal's body | `PARTS`, `DRIVERS` and `BODY` in `src/native/parts.js` |
| A habit | `SEES`, `ACTS` and `HABIT_FIELDS` in `src/engine/habits.js` |

A number may be `[least, most]` wherever the schema allows it: each animal or plant then rolls its own. Colors are `[hue, saturation, lightness]`.

## change: something that is there
1. Edit the file: `src/content/areas/reef.json` (`"density": 2` in `flora`, `"koi": 4` in `fauna`; leave an animal out of `fauna` to take it out), `src/content/species/<id>.json`, `src/content/species/<id>.body.json` or `src/content/plants/<id>.json`.
2. `npm run qa -- content`.
3. `npm run qa -- sheet reef --out reef.png` and read the picture; `git diff` shows what you changed. `npm run dev` rebuilds the page by itself when a file in `src/` changes.
4. `npm run finish` builds and tests everything.

Animals, areas and plants reach the engine as numbers when a pool starts, so their files need no build step before `qa`. `npm run engine` is needed only after a change to the C++ in `native/src`, to the list of settings (`fields`) of a behavior, rule, relation or layer, or when one of those or a food is added or removed; `npm run finish` does it too, and a test fails when it was forgotten.

## area: a new place
1. Take the area that is nearest to it: `npm run new -- area bay --from reef` writes `src/content/areas/bay.json`.
2. Edit it: `name`, `look`, `water`, `floor` (layers, painted in order), `flora.plants` (shares), `surface` (floating), `fauna` (numbers for a large pool) and `eggs`. The id is small letters and digits. A new kind of layer is painted by a function `PORTED(id)` in `native/src/floors.h` (`npm run new -- layer <id>` shows one); without it nothing is painted. Only animals and plants that really live there. Every hunter needs prey, and the plants its animals need (clownfish: anemone).
3. Add the id to `areas` in `native/pool.config.mjs`, or the panel will not have it.
4. `npm run qa -- content`, `npm run qa -- sheet bay --out bay.png`. Change the file and look again as often as needed.
5. Let it live: `npm run qa -- check bay --minutes 20 --seeds 3`, and the same with `--eggs`. Nothing should die out or take over.
6. `npm run finish`.

## plant: a new plant
1. `npm run new -- plant fan --from seafan` writes `src/content/plants/fan.json`. Its `type` names a file in `src/content/plantTypes`, which lists the settings that `params` may hold.
2. Edit `name` and `params`. For a shape that no type has, use type `made` with a list `parts` (stem, leaves, buds, blades, arms, branches, disc, flower, scattered leaves; at most 5, drawn in order): `PARTS` in `src/native/flora.js` says what every part can do.
3. Into an area: `"fan": 1` in `flora.plants` is its share among the plants of the area; in `surface`, a number of floating ones.
4. `npm run qa -- content`, `npm run qa -- sheet <area> --out fan.png`, then `npm run finish`.

## animal: a new animal
First what it looks like, then how it lives. Its two files stand side by side and nothing else has to list it: page and panel take every animal that lives in one of their areas.

1. Take the animal nearest to it and an area for it: `npm run new -- animal moon --from nautilus --area reef` writes `src/content/species/moon.json` (how it lives) and `src/content/species/moon.body.json` (what it looks like), both copied from the nautilus, and puts 2 of them into the reef (`--count 3` for another number).
2. Edit `moon.body.json`. Each line of `parts` is one part: `kind` says which (`spine`, `shape`, `oval`, `limb`, `legs`, `chains`...), and `docs/schema/species.body.schema.json` or `PARTS` in `src/native/parts.js` what settings that kind has; `drivers` are what makes parts move. Points are [forward, sideways], in body lengths; give one side, the other is mirrored. Exactly one part is the `main` body.
3. `npm run qa -- content`, then `npm run qa -- sheet reef --animal moon --out moon.png`. Compare with the real animal seen from above: outline, proportions, where the limbs start, how it moves over the six moments.
4. Its life is `moon.json`: `name`, size (`shape.len`, in pool units: a koi is about 60; on a body with a spine `shape.wid` is the width that the marks of its pattern are sized for, and `shape` holds nothing else), `move.speed`, `life`, `diet`, `behaviors`, `tags` (others eat `#small`) and `palettes` (its colors; `natural` is required, an area with another look uses the colorings of that name if there are any).
5. `npm run finish -- moon` builds and tests everything, and lets the pools it lives in run for ten minutes.

Every animal needs both files. For a species file without its body file, `npm run qa -- content` and the build stop and say so; `npm run new -- animal <id> --from <animal>` then writes only the body, copied from that animal.

To take an animal out again: delete its two files and its lines in the areas (`npm run qa -- content` says where it is still named).

## behavior: what an animal does
First look whether one of the behaviors does it already: `src/content/behaviors` has one file for each, with its settings (`"behaviors": { "school": true }` in the species file, or `"school": { ...settings }`). For anything else there are habits: building blocks, up to six for each animal. They need no program, and run the same in the page and on the panel.

A habit says what it notices (`see`), what it does about that (`act`), how strongly, and when. Examples, as entries of `"habits": [...]` in a species file (faces the current, as a trout does; sleeps between the corals, as a tang; plays now and then; shies away from turtles):
```json
{ "see": "current", "act": "away", "strength": 0.6 }
{ "see": "plant", "who": "#shelter", "act": "toward", "time": "night" }
{ "see": "nothing", "act": "circle", "every": 60, "lasts": 8, "speed": 1.5 }
{ "see": "animal", "who": "turtle", "act": "away", "within": 90, "fright": 0.4 }
```
Then watch it: `npm run qa -- content`, and `npm run qa -- check <area> --animal <id> --count 2 --minutes 3` for the animal alone, or the same pool at `/qa` of `npm run dev`. Behaviors mostly pull with 1 to 3; a habit of 0.3 is a leaning, one of 4 wins. Strong habits keep animals from feeding, so let the pool live afterwards: `npm run qa -- check <area> --minutes 10`.
