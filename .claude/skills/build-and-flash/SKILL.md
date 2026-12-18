---
name: build-and-flash
description: Build the pool's web page and the ESPHome firmware for the LED panel, and put the firmware on a panel. Use for "build it", "flash the panel", "update the panel".
---
# Build and flash

1. `npm run finish`: content, tables, engine, page and tests. Everything must be fine.
2. `npm run esphome`: `native/build/tidepool-cosmic-unicorn.uf2` (USB), `.bin.gz` (over Wi-Fi) and `tidepool-cosmic-unicorn.json`, with the version of `package.json`. It prints the sizes; it stops by itself when an update would no longer fit, or when the program holds this computer's folders or a line of `private/leaks.txt`. Never print that file.
   - It also says whether the update is signed, and with which key. The key is `private/update-key.pem`: never print it, never make a new one where one exists, and never run `--new-key` without being asked. A panel only takes updates signed with the key in its own program (`native/README.md`, "Signed updates").
   - The panel's own network "Tidepool" has a password that each panel makes and shows on its LEDs. Never add a log line, an entity or a debug print that shows it, and never build with `--hotspot-password` unless the person asks: that puts one password on every panel with that program.
   - A panel looks for newer versions at the releases of `PhantomOffKanagawa/tidepool` on GitHub unless `--updates <address>` or `--no-updates` says otherwise.
   - For a panel that is given away: `npm run esphome -- --gift --place <latitude>,<longitude>`, then every step of "Before giving it away" in `native/README.md`. Ask the person for the place; do not guess it.
3. **Ask before you touch a panel,** unless the person has just told you to install. Say which panel and what changes.
   - USB: hold BOOTSEL while plugging it in, copy the `.uf2` to the drive that appears (a panel that runs goes there by itself when its port is opened at 1200 baud and closed; `esphome upload --device /dev/ttyACM0` does that, and then needs rights for picotool that the computer may not give: copy the file to the `RPI-RP2` drive instead). This does not erase the stored Wi-Fi, settings and pools. Only **Factory reset** in Home Assistant, or both brightness keys held for the countdown, does; never start that without a clear yes.
   - Wi-Fi: upload through ESPHome to the address that the person gives. A build without `--gift` takes `esphome upload`; a gift build refuses it and takes only the signed file: `npm run esphome -- --gift ... --send <address>`.
4. Without a network the panel still answers on its cable: `python scripts/native/usb.py hello`, `list`, `set <id> <value>`, `log` (`native/USB.md`; use `native/.tools/esphome/venv/bin/python`, which has pyserial).
5. Check afterwards: the picture runs, 30 pictures a second in the fullest area, Home Assistant shows the entities with the values from before, **Pool version** is the new one, **Updates are** names the key that the build printed, and **Restarts after standing still** has not gone up.
6. Never share anything from `native/build/old`: the old firmware's files there contain passwords. Never print or commit `native/*.local.json`. Publishing a release needs a clear yes each time.
