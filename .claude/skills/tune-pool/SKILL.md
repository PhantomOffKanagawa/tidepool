---
name: tune-pool
description: Change how animals behave or how a pool develops - dying out, too many, starving, circling, clumping, hiding, never hunting, gathering in corners. Use for "the fish swim in circles", "too many minnows", and after notes from the QA page.
---
# Tune behavior and balance

Measure first, change one thing, measure again. Everything here runs on the C++ engine, the one that panel and page use.

1. **What is wrong?** `npm run qa -- notes` (what the person wrote down) and `npm run qa -- check <areas> --minutes 10 --seeds 3`. Keep the output. Each finding has a time and an address for the QA page.
2. **Is it one animal or the company?** `npm run qa -- check <area> --animal <id> --count 2` shows whether it also happens alone. `--screen window`, `large` and `loop` show whether it belongs to small panels.
3. **The place to change it,** smallest first:
   - numbers in `src/content/species/<id>.json` (`move`, `life`, `diet`, `behaviors.*`). `docs/schema/species.schema.json` lists them with limits and what they do (one line each: `grep -n '"cohere"' docs/schema/species.schema.json`); they are declared in `src/engine/species.js` and `src/content/behaviors`. Behaviors mostly pull with 1 to 3;
   - a habit (`habits`, building blocks, no program needed): "behavior" in `docs/MAKE.md`;
   - an area's `fauna` or plants;
   - the behavior itself in `native/src/behaviors.cpp`, `systems.cpp` or `relations.cpp`. It is the only version: then `npm run finish`.
   Does it only happen in some light, air or arrangement? `npm run qa -- check <area> --vary` runs the pool on every screen, at every time of day and year and in every air, one line for each. Single ones: `--sky night --season winter --temp 30 --cols 64`, a reading that changes as `--co2 450@0,2200@90,450@180` (value@second, then over again), and the others in `src/qa/settings.js`.
4. `npm run qa -- content`, and `npm run engine` if you changed C++ or the list of settings (`fields`) of a behavior or rule; then the same check with the same seeds. Report before and after as numbers. One seed proves nothing: use at least three, and look at all areas the animal lives in.
5. What to aim for: circling below 25 % of the time, large animals on top of each other below 12 %, deaths more by age than by hunger, nothing died out. Some circling is natural for schools, and for clownfish at their anemone. Never change a limit in `src/qa/watch.js` to make a finding go away without telling the person.
6. Behavior must make sense in nature, and nobody should notice a rule: no straight lines, no sudden turns, no crowd at one place.
7. `npm run finish`. Give the person two or three addresses on the QA page to judge by eye. After they agree, `npm run qa -- notes --done <number>`.
