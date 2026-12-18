# Tidepool

A top-down fish ecosystem in one self-contained page and on an LED panel. Original artwork: do not recreate a specific existing game or site.

- Read `docs/ARCHITECTURE.md` before changing anything. Edit `src/`, never the built `index.html`.
- One simulation: the C++ engine in `native/src`, on the panel and (as WebAssembly) in the page. `src/content` names things and holds settings; what a behavior, rule or relation does is its `PORTED(id)` function in C++.
- One picture: the engine draws it for the LEDs view and for the Smooth view, which is the same picture on LEDs as fine as the screen's pixels. Nothing may ask which view it is; only the size of an LED in pool units may make a difference (`native/README.md`, `test/one-picture.test.mjs`). A change to what a panel shows goes under "Changes to the panel's picture" in `native/README.md`.
- After a change: `npm test`, then `npm run build`. The user opens `index.html` directly, so always leave it freshly built.
- Making an animal, area or plant: follow `docs/MAKE.md`. `npm run finish` does every build step and the tests in order.
- Content is plain data: one `.json` file for each animal, plant, area, food, look, behavior, rule and layer in `src/content/<kind>/` (`npm run new -- <kind> <id>`). An animal is two files side by side, `<id>.json` (how it lives) and `<id>.body.json` (what it looks like): `npm run new -- animal <id> --from <animal> --area <area>` writes both. No ids hard-coded elsewhere. Only patterns and kinds of plants are `.js`. Every animal needs its body file: without one the build and `npm run qa -- content` stop and say how to make it.
- After editing content: `npm run qa -- content` says what is wrong, with file, setting and what is allowed. What a file may contain: `docs/schema/<kind>.schema.json` (generated from `src/engine/kinds.js`; search it, do not read it whole).
- Check looks with screenshots (`npm run shot`, always `--sw`: GPU mode gives broken pictures). In WSL set `CHROME_PATH` (see `HANDOFF.md`).
- Check how pools live and move with `npm run qa -- check <areas|all> --minutes 10` (the C++ engine, 23 s for all), content files with `npm run qa -- content`, looks with `npm run qa -- sheet <area> --animal <id>`. The person looks at the same things at `/qa` of `npm run dev` and leaves notes there: `npm run qa -- notes`.
- Skills for all of this are in `.claude/skills`: make-animal, make-plant, make-area, tune-pool, review-look, build-and-flash.
- Keep: no WebGL, at most 2 simulation steps per frame, calm plants and tails, everything seen from above, dragging does nothing, a click feeds.
- Commit and push only when asked. `native/*.local.json` and `native/build/old` are left from the old firmware and hold Wi-Fi and tokens: never commit or print them.
- There is no editor: content is edited as files and kept with git. `git status` says what is changed; never flash a panel unless told to (skill build-and-flash).
