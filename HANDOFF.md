# Where things stand

## Done
Modular source, content registries, new animals, starter-file command, tests, README. Fixed since: animals circling (`wander`), weak hunting (`hunt`, `flee`), address bar settings, behavior settings that vary between individuals.

The refactor is finished and tested.

Since then, not published yet: the floor and plants keep fixed places (reload, resize, pixel view), and the readings do more. Temperature colors water, plants and animals and sets the pace, humidity grows taller and more plants up to 90 %, stale air clouds the water. Checked 4 minutes per area in cold, hot, dry, humid and hot-humid air: no collapse, dry pools are sparser.

The Cosmic Unicorn version is in `native/`, see `native/README.md`.

## Updates for a panel that is given away
The plan is in `docs/UPDATES.md`: new versions from the releases of a public GitHub repository, through ESPHome. The earlier plan for our own firmware went with that firmware.

What a panel needs before it is given away is built: settings by name, erasing everything, a version, night without Home Assistant, a watch on the second core, words on the LEDs without Wi-Fi, the encrypted connection to Home Assistant, signed updates (`native/README.md`, "Signed updates"), and `npm run esphome -- --gift`. What of it has been tried on a real panel and what has not: `native/README.md`, "Before giving it away", is the list to go through. The first update of a panel from before this forgets its Wi-Fi once.

Decided, and still to try:
- Decided and built: updates come from the releases of `PhantomOffKanagawa/tidepool` on GitHub unless a panel is told another address, and they are signed; the key is `private/update-key.pem`, which is never in git and has to be kept somewhere safe outside this computer.
- Decided and built: the panel's own network is "Tidepool" with a password that each panel makes and shows on its LEDs; the volume keys show it, show a QR code, and turn the network off (`native/README.md`, "The panel's own network"). To try by hand: the keys, and whether a phone reads the QR code through the printed diffuser (from bare LEDs it does not; the password always works).
- Built: settings over the cable for a panel without Wi-Fi (`native/USB.md`, `scripts/native/usb.py`), tried on the panel. ESPHome's web page is in every build: on the panel's own network a phone gets a page with two buttons, Wi-Fi and settings (`portal.h`; `native/README.md`, "The panel's own web page"), and the panel answers the names itself so that the phone opens it. To try by hand: that a phone opens it by itself. The flash was divided anew (`ROOM` 888 KB): final once a panel is out. No zoom while the pool runs: `native/README.md`, "Other boards and other sizes", says why.
- To try with the first release on GitHub: that a panel fetches an update through GitHub's redirects.

## On another machine
Needs Node 22 or later. `npm install`, then `npm test` and `npm run build`. For firmware (Linux or WSL, about 1.4 GB, needs `uv` and git): `npm run esphome`. Only screenshots (`npm run shot`) need Chrome, see below; `npm run native`, `npm run engine` and the tests do not.

## Known problems, for later
Both are mild and only show with "Wrap around the edges" on (`WRAP` in `native/src/pool.h`).
- **Food does not wrap when there is room off-screen.** It comes in on the other side only while animals swim less than 30 units past the edge (`foods` in `native/src/systems.cpp`). With more room, the page's usual 15% included, it disappears 30 units past the edge, out of view. Left so on purpose: food in the hidden stretch would count toward the food limit and draw fish off-screen. Fish do find food across the edge at any setting.
- **Fish gather in the corners, most of all at 0% off-screen room.** They follow the food, which follows the plants, and those stand mostly at the edges and corners. In a loop all four corners meet. Measured at 1280x720 (1 = evenly spread): corners 1.39 without wrap, 1.25 with it at 15%, 1.63 at 0%. Idea: let more food drift through the open middle when wrap is on.

## Wanted, after the clean-up
Asked for by the owner on 2026-12-17; none of it is started.
- **Being eaten shows.** A caught animal does not just vanish: it freezes and fades away, or thrashes first, then freezes and fades.
- **Arriving looks natural.** A hatched animal grows and/or fades in instead of appearing. A large visitor such as a manta ray on 32 × 32 LEDs comes in gradually instead of flashing in and filling half the screen.
- **Water light without a visible repeat.** The refraction pattern must not be one texture that tiles perfectly: on larger screens the repeat shows.
- **Maybe: the QA page compares engines**, not only setups, so a change such as the ones above can be judged side by side with the engine before it.

## Ideas, none of them needed
- `spacing` is the most expensive behavior: it reads `len` for every pair before checking the distance.
- No area uses these plants now: sargassum, emberkelp, reefkelp, reefweed, reefgrass, pinkbud.
- Arrivals by drifting egg are now held to the species' cap; long runs from eggs were not repeated after that.

Known small limits: a stingray cannot look buried, the moon jelly's shadow covers only its dome.

## In WSL
- Open the page from Windows through `\\wsl.localhost\<distribution>\<path to the repository>\index.html`, or run `npm run dev` and open the printed address.
- Screenshots need libraries that are not installed yet: `sudo apt install -y libnss3 libnspr4 libasound2t64`. Then: `export CHROME_PATH=$(ls ~/.cache/ms-playwright/chromium-*/chrome-linux/chrome)`
