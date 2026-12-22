# Tidepool Studio

[Add to Home Assistant Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=PhantomOffKanagawa&repository=tidepool&category=plugin) · [Try the interactive card](https://phantomoffkanagawa.github.io/tidepool/welcome/#studio)

## Install

1. Install Tidepool 1.1 or newer on your Cosmic Unicorn. Add the panel to Home Assistant through ESPHome.
2. Follow the link above to add the custom repository. Alternatively, use `https://github.com/PhantomOffKanagawa/tidepool` under Marketplace custom repositories and choose **Dashboard**.
3. Download **Tidepool Studio**, refresh your browser, then edit your dashboard and choose **Add card → Tidepool Studio**.
4. With one panel, the card detects the **Area** and **Pool camera** entities. Otherwise select the panel’s Area entity. You can pick the camera separately if you renamed it. Keep the standard shared ESPHome prefix for controls. Leaving Area blank runs a demo.

For a manual installation, download [tidepool-studio.js](https://github.com/PhantomOffKanagawa/tidepool/releases/latest/download/tidepool-studio.js), copy it to Home Assistant’s `www` folder and register `/local/tidepool-studio.js` as a JavaScript module in dashboard resources. Use only one installation method.

## Using the card

- **Pool** shows the native camera through Home Assistant. Tap the picture to drop food at that spot. **Feed** chooses a random spot. Feeding and calling a guest act immediately.
- **Habitats** previews a new area locally. Taps feed the preview while a habitat change is pending. Choose **Apply** to send edits to the panel or **Reset** to discard them. Zero stops rotation.
- **Room** shows the readings used by the panel. Expand a row to search for a sensor. Clear it and apply to unlock the manual slider. An offline sensor stays linked and the panel retains its last reading.
- **Settings** controls brightness, edge travel, wrapping, seasons and motion. Applying a brightness change also turns the panel on.

The camera sends stills while the card is visible. The preview switches to a separate simulation when editing or if the camera is unavailable. Individual fish can differ. The camera excludes setup screens and Wi-Fi credentials. The optional PNG diagnostic endpoint at `http://<panel-address>/api/frame.png` is accessible without authentication on the local network. Keep the panel on a trusted network.

## Local checks

Run `node dashboard/build.mjs` from the project root and open `dashboard/preview.html`. Run `node dashboard/test.mjs` with Playwright Core and Chromium available. Run `node --test test/pool-snapshot.test.mjs` with Node 22 and a C++17 compiler for the frame checks.
