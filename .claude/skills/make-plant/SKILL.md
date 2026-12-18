---
name: make-plant
description: Make a new plant or coral for Tidepool, or change one. Use for "add a sponge", "new seaweed", "the lily looks odd".
---
# Make a plant

1. Choose the nearest one in `src/content/plants`, then `npm run new -- plant <id> --from <like>`. That writes `src/content/plants/<id>.json`.
2. The plant's `type` names a file in `src/content/plantTypes`, which lists the settings that `params` may hold; `docs/schema/plants.schema.json` has them all with limits and what they do (one setting is one line; for all settings of a type: `grep -n '"const": "coral"' -A20 docs/schema/plants.schema.json`). For a shape that no type has, use type `made` with a list `parts` (stem, leaves, buds, blades, arms, branches, disc, flower, scatter; at most 5, drawn in order): `PARTS` in `src/native/flora.js` lists what each part can do.
3. Plants are calm: slow, small movements. Seen from above: no side views.
4. Put it into an area (`src/content/areas/<area>.json`): `"<id>": 1` in `flora.plants` is its share among the plants; in `surface`, a number of floating ones (only plants of a floating type). Tags such as `shelter` or `anemone` let animals use it (`#shelter`).
5. `npm run qa -- content` (file, setting and what is allowed for every mistake), `npm run qa -- sheet <area> --out <scratch>/p.png`, and **read the picture**. On 32 LEDs a plant has to be told from its neighbors by color and outline. Compare with a sheet from before.
6. `npm run qa -- check <area> --minutes 10`: plants decide where food and animals gather. Look for new findings about corners, hunger or circling.
7. `npm run finish`. Show the person the sheet. Do not commit.
