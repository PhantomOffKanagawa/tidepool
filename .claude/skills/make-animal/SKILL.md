---
name: make-animal
description: Make a new animal for Tidepool, or change what an existing one looks like. Use for "add a fish/crab/whale", "make a ...", "the manta looks wrong", "bigger tail".
---
# Make an animal

Works in the files. Original artwork only, everything seen from above, calm tails. An animal is two files side by side in `src/content/species`: `<id>.json` (how it lives) and `<id>.body.json` (what it looks like). Nothing else lists it.

1. **Know the animal.** Write down for yourself, from above: outline, proportions (width at widest / length), where fins or limbs start, how it moves, colors, real length, where it lives, what it eats and what eats it.
2. **Start from the nearest one.** `npm run qa -- sheet <area> --animal <like> --out <scratch>/like.png` shows a candidate. Then `npm run new -- animal <id> --from <like> --area <area>` (small letters and digits). That writes both files as copies of `<like>` and puts 2 of them into the area's `fauna`.
3. **Looks:** edit `src/content/species/<id>.body.json`. One line of `parts` is one part, drawn in that order; `drivers` are what makes parts move. `docs/schema/species.body.schema.json` lists every kind of part and driver with its settings, limits and what they do (one setting is one line; for all settings of a kind of part: `grep -n '"const": "chains"' -A32 docs/schema/species.body.schema.json`); `PARTS` and `DRIVERS` in `src/native/parts.js` are where they are declared. Points are [forward, sideways] in body lengths, one side only, the other is mirrored. Exactly one part is the `main` body. At most 16 parts and 32 joints. Leave `format`, `id` and `replaces` as they were written.
4. **Life:** edit `src/content/species/<id>.json`: `name`, `shape.len` (pool units: a koi is about 60, the LED panel shows 180 across; an animal longer than 150 fills the panel), `move`, `life`, `diet`, `behaviors`, `tags`, `palettes`. Colors are [hue, saturation, lightness], and `palettes.natural` is required. `docs/schema/species.schema.json` lists every setting with its limits and what it does, one line each (`grep -n '"drain"' docs/schema/species.schema.json`); see "the files" in `docs/MAKE.md`. `shape` holds only `len` and, on a body with a spine, `wid` (the width that the marks of its pattern are sized for): everything else about its looks is in the body file.
5. **A home:** it is in the `fauna` of the area from step 2. Large, rare ones belong in `rare` instead. It needs food there (something in its `diet` that the area has), and its home plant if it has one.
6. `npm run qa -- content` after every edit: it names the file, the setting and what is allowed. Then `npm run qa -- sheet <area> --animal <id> --out <scratch>/a.png`, and **read the picture**. Compare with step 1, row by row: can one tell on the LEDs what it is? Is the outline right close up? Does the movement over the six moments make sense? Change and repeat until it does; three rounds are normal.
7. `npm run qa -- check <area> --animal <id> --count 2 --minutes 3` (does it move well alone?), then `npm run qa -- check <area> --minutes 10` (does it fit in?). Compare the second with the same check from before the animal was there: run it once before step 2 and keep the output.
8. `npm run finish -- <id>`. Show the person the sheet and the address of the QA page for it, and say what you are unsure about. Do not commit, and do not send anything to a panel.

An animal without its body file is a mistake that `npm run qa -- content` and the build report; for a species file that has none, `npm run new -- animal <id> --from <like>` writes only the body.

To take it out again: delete both files and its line in the area; `npm run qa -- content` says where it is still named.
