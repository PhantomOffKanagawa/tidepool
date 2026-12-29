# Tidepool on the Adafruit MatrixPortal S3

This standalone hardware test runs the shared C++ engine, all ten habitats and all 32 species on one 64×64 HUB75 panel. The ESPHome HUB75 component drives the panel with double buffering. The engine allocates its pool in quad PSRAM. The test starts in Reef at low brightness and rotates every minute.

- Press **Up** to feed.
- Press **Down** to open the next habitat and reset the one-minute timer.
- USB serial at 115200 reports frame rate, lit pixels, animal count, internal memory and stack margin every five seconds.

Each habitat opens a new pool. This test has no persistent saves, networking, Home Assistant entities or OTA updates. Keep the existing Cosmic Unicorn firmware and update manifests separate.

## Build and install

Use Node 22, npm dependencies and ESPHome 2026.12.1. The build uses the existing native/.tools/esphome/venv if present, otherwise it runs esphome from PATH. From the repository root:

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
