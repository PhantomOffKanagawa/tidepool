# Tidepool Studio

[Add to Home Assistant Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=PhantomOffKanagawa&repository=tidepool&category=plugin) · [Try the interactive card](https://phantomoffkanagawa.github.io/tidepool/welcome/#studio)

## Install

1. Install Tidepool 1.2 or newer for all features on your Cosmic Unicorn. Add the panel to Home Assistant through ESPHome.
2. Follow the link above to add the custom repository. Alternatively, use `https://github.com/PhantomOffKanagawa/tidepool` under Marketplace custom repositories and choose **Dashboard**.
3. Download **Tidepool Studio**, refresh your browser, then edit your dashboard and choose **Add card → Tidepool Studio**.
4. With one panel, the card detects the **Area** and **Pool camera** entities. Otherwise select the panel’s Area entity. You can pick the camera separately if you renamed it. Keep the standard shared ESPHome prefix for controls. Leaving Area blank runs a demo.

For a manual installation, download [tidepool-studio.js](https://github.com/PhantomOffKanagawa/tidepool/releases/latest/download/tidepool-studio.js), copy it to Home Assistant’s `www` folder and register `/local/tidepool-studio.js` as a JavaScript module in dashboard resources. Use only one installation method.

## Using the card

- **Pool** shows the native camera through Home Assistant. Tap the picture to drop food at that spot. **Feed** chooses a random spot. Feeding and calling a guest act immediately. The species list counts all animals in the current habitat, including those swimming beyond the visible edges. Pixel portraits appear by default. Tap **Pixel art** to toggle them, or set `pixel_art: false` in the card configuration to start with names only. Recent visitors shows up to five rare arrivals, newest first.
- **Habitats** opens in **Visit now** mode. Choose **Set order** to tap the portraits in rotation order without changing the current habitat. The numbers on the portraits update as you go. Tap a numbered portrait again to remove it. **Use all** restores the default order. Set **Rotate every** to zero to stop the timer. **Fade in on change** brings the new habitat up to full brightness over 0.8 seconds. It is off by default.
- **Room** shows the readings used by the panel. Selecting a sensor links it immediately. Clear the sensor to unlock the manual slider once the panel confirms. An offline sensor stays linked and the panel retains its last reading. The effects below each reading describe its individual influence on color, swimming speed, plant growth or silt. They use the same targets as the engine, which combines them and eases toward them over time.
- **Settings** controls panel brightness, floor brightness (0–100% in 5% steps), edge travel, wrapping, seasons and motion. Switches act immediately. Sliders send their value when released. Changing brightness also turns the panel on.

The camera keeps showing snapshots during edits. If only the camera is unavailable, controls still operate the connected panel. When the panel is offline, the card runs a local simulation. Reconnecting discards simulation edits. The camera excludes setup screens and Wi-Fi credentials. The optional PNG diagnostic endpoint at `http://<panel-address>/api/frame.png` is accessible without authentication on the local network. Keep the panel on a trusted network.

## Panel support

Live counts, the five most recent visitors since startup, custom rotation and fades require Tidepool firmware 1.2 or later. The panel keeps the rotation and fade settings across restarts and runs them without Home Assistant. With the original 1.1 firmware the card still shows the animal total, records visitors it sees during this session and offers the regular rotation timer.

The **Species counts** sensor follows the options of **Call an animal**, excluding the initial **choose** option. Keep that select enabled. The firmware samples the pool every half second and reports counts to Home Assistant every three seconds when they change. **Habitat rotation** stores ordered, comma-separated area IDs. An empty list uses the panel order.

## Local checks

Run `npm run dev` and open `/qa?portraits` on the local server to check all species at their Studio size and at 4× on light or dark backgrounds. The **Pixel art** button on the QA page opens the same gallery.

Run `node dashboard/build.mjs` from the project root and open `dashboard/preview.html`. Run `node dashboard/test.mjs` with Playwright Core and Chromium available. Run `node --test test/pool-snapshot.test.mjs` with Node 22 and a C++17 compiler for the frame checks.
