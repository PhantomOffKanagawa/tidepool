# Tidepool on the Adafruit MatrixPortal S3

Use one 64×64 HUB75 matrix with its E address line connected. The board adapter runs the shared panel loop on the second core, uses PSRAM for the pool and keeps settings and habitats in NVS. The display uses double buffering and a conservative brightness range. There is no onboard room light reading.

| Button | Tap | Hold for one second and release |
| --- | --- | --- |
| Up | Feed | Show the hotspot password |
| Down | Next habitat | Show the hotspot QR code |

Hold both for two seconds to turn off the hotspot. USB settings and Home Assistant expose the other actions, including factory reset. The camera reports a 512×512 JPEG with an 8×8 block per LED. The panel also serves the original 64×64 pixels at `/api/frame.png`.

## Build and install

Use Node 22 and uv. For local signed builds create a development key once with `npm run esphome -- --new-key`. A board flashed with a development key needs the public release factory image over USB before it can accept production updates.

```sh
npm ci
npm run matrix-s3
```

The USB image is `native/build/tidepool-matrix-portal-s3.factory.bin`. Check that the serial device is the intended MatrixPortal S3 with 8 MB flash and 2 MB PSRAM. Back up existing firmware before writing. With esptool 5 and PORT set to that board’s serial path:

```sh
esptool --chip esp32s3 --port "$PORT" read-flash 0 0x800000 original.bin
esptool --chip esp32s3 --port "$PORT" --after watchdog-reset write-flash 0 native/build/tidepool-matrix-portal-s3.factory.bin
```

If the board stays in download mode, release Boot and tap Reset. For repeated halves, check the address E connection against [Adafruit’s pinout](https://learn.adafruit.com/adafruit-matrixportal-s3/pinouts) and the panel datasheet.
