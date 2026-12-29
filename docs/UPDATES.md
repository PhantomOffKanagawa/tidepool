# Two kinds of updates (plan, 17 December 2026)
For the LED panel with ESPHome, once it is a gift and out of reach of a USB cable. The pack is not built yet. Built for the system update: one version from `package.json` in the program and in `native/build/tidepool-cosmic-unicorn.json`, the **Update address** as a setting, settings that are kept by name so that an update never moves them, the encrypted connection to Home Assistant, and signing: a panel only installs a program signed with your key (`native/README.md`, "Versions and updates", "What the panel keeps" and "Signed updates"). Signing of packs is not built, as packs are not.

| | System update | Customization update |
|---|---|---|
| What | the program: engine, behaviors, controls, Wi-Fi, ESPHome | a **pack**: areas, animals, plants, names, colors |
| Size | 561 KB, compressed | about 1.5 KB an animal, 1 KB an area; everything there is today is under 100 KB |
| Takes | about 15 s and a restart | a second or two, the pool fades over, no restart |
| How often | seldom, and only tested versions | whenever there is something new |
| When it goes wrong | safe mode, then an older version over the network | the pack before it, or the one inside the program |
| Signed | yes, the whole file, checked before it is installed | planned, with the same key |
| In Home Assistant | **Update** (exists) | **Pool pack** (new), and a switch "New pools by themselves" |

**The rule:** what is only numbers goes into a pack; what is new code needs a system update. New code is a new kind of floor layer, behavior, pool rule, body part or control. An area, an animal or a plant made of the existing parts never needs one.

## Checking from Home Assistant

Starting with firmware 1.2.1, open the panel’s ESPHome device and press **Check for updates**.
The native **Update** entity’s check command follows the same path. Both use the configured
**Update address**. The automatic six-hour check continues to run.

Read **Firmware check** under Diagnostics for the result. If the check failed, **Update** can
still show the previous result. Check Wi-Fi and the update address, then try again.
A check never installs firmware. Choose **Install** on **Update** separately. Updating the
Marketplace card does not change the firmware. Older panels need their existing update path
or a USB firmware installation to gain these controls.

## The pack
One file, `pool.pack`, written from the same content as today (`scripts/native/export.mjs`).
- **Head**: format number, the list of things it needs from the engine (layers, behaviors, parts), name, version, size, checksum, signature.
- **Body**: the tables that are compiled in now, with places instead of addresses. They are turned into addresses while the pack is written to flash, so the engine reads it there and it costs no memory.
- A pack is always **complete**: all areas and animals the panel should have, not a difference. "A set of creatures" is then a choice made when the pack is built, and the panel never has to merge anything. Diets refer to animals by number, so loose parts would not fit together anyway.

## Flash
The pools that are kept (one file for each area, 4 KB of flash each) already live in the store for updates, beside a waiting update; nothing has to be set aside for them. `SPARE` in `scripts/native/esphome.mjs` keeps 96 KB free for them and for the settings.

Now (since December 2026, `native/README.md`, "How the flash is divided"): program up to 1156 KB, then 888 KB where a system update waits; the program is 998 KB and an update 653 of the 792 KB it may be (682 without zopfli). The two were chosen so that the program and its update run out of room together. Planned: two places of 96 KB for packs. They would come from the end of the program's room, which becomes 964 KB: less than the program is today. So before packs are built, either the program gets smaller by what moves into a pack (the areas and animals), or the places come out of both sides and `ROOM` is chosen anew, which is only possible while no panel is out.
- **Making room later moves the line between the program and the store, and nothing may be lost by it.** An update can only make the program's room smaller (a larger program would be written over the store that holds it during the install). The program that does so finds its store at a new place, so at its first start it opens the store at the old place (the program's room was 1156 KB until then), reads the settings and each area's pool into memory, sets up the new store and writes them back. Wi-Fi and the key of Home Assistant are in ESPHome's own block and never move.
- A new pack goes into the place that is not in use. Only when its checksum and signature are right does the panel switch to it.
- The program keeps a small pool of its own (3 areas), for a panel without a pack.
- **These places can never move once a panel is given away.** This is the one part that has to be finished before the gift.

## How they fit together
- The program names the formats it reads, the pack what it needs. A pack that needs more is refused, and Home Assistant says "needs a system update first".
- A system update leaves the settings alone: they are a file of names and values in the store, and a program skips the names it does not know and writes them back (`Settings` in `native/esphome/components/tidepool/panel.h`). A pack must keep to this: what it adds to the settings gets a name there.
- A system update leaves the pack alone. A program that no longer reads an old format shows its own pool until a new pack arrives, so both are published together in that case.

## Publishing
A public GitHub repository with two releases: `system` (manifest, program) and `pools` (manifest, pack). The first half is decided and built: the repository is `PhantomOffKanagawa/tidepool`, a panel starts with the address `https://github.com/PhantomOffKanagawa/tidepool/releases/latest/download/tidepool-cosmic-unicorn.json`, and the files of a release are `tidepool-cosmic-unicorn.uf2`, `.bin.gz`, `.bin.gz.md5` and `.json` (`native/README.md`, "Versions and updates"). GitHub answers that address with where the latest release is, and the panel reads the version from that answer: one question to `github.com`, no file, while the pool lives (`native/esphome/components/tidepool/newer.h`). The files are fetched when somebody installs.
- `npm run publish -- pools`: builds the pack, runs each area for 10 minutes as `npm run native` does, uploads. Putting a pack straight onto your own panel over the local network is not built yet.
- `npm run publish -- system`: first only to a test channel that your own panel follows, then, after a few days without restarts, `-- system --release`.
- The program has a version of its own, the one of `package.json` (`esphome: project:` in the yaml); `npm run esphome` writes the `tidepool-cosmic-unicorn.json` for it. The panel offers whatever version the manifest names when it is not its own, so only the newest is ever published, and with the same `--updates`, `--gift` and `--place` as the panels that are out.
- Nothing in either may hold Wi-Fi or passwords.

## Safety
- The chip cannot check whom it is downloading from. So programs are signed with a key that stays on your computer, and the panel holds the public half: [Signing a system update](#signing-a-system-update). Arduino's updater has a place for the check (`installSignature`), and ESPHome hands it the whole file unchanged, so nothing of ESPHome had to be changed.
- Packs will be signed with the same key and checked by the same code (`signedProgram()` in `native/esphome/components/tidepool/verify.h`), before the panel switches to one.
- An encrypted connection as ESPHome makes it needs 27 KB of memory, more than a panel with a living pool has free (about 28 KB), and without memory the chip stops. So the look uses a connection of its own with small pieces, which `github.com` agrees to: 13 KB, measured. The panel looks only while there is enough (18 KB free for `https`, 12 KB for `http`). An install over `https` needs the large kind: the pool is kept in its file and set aside for it (104 KB free then), the LEDs hold the last picture, and the panel restarts into the new version, or into the old one when the file was refused, with the pool as it was kept.
- So an `https` Update address has to answer as GitHub's "latest release" does (a redirect to `.../releases/download/<tag>/<name>.json`, with `<name>.bin.gz` and `<name>.bin.gz.md5` beside it). A plain `http://` address in the house is read as before: the `.json` manifest, by ESPHome.
- A pack that makes the panel restart three times within a minute is put aside, and the one before it comes back.

## Signing a system update
How it works and what was tried on a panel is in `native/README.md` under "Signed updates". The steps:

1. **Make the key, once:** `npm run esphome -- --new-key` writes `private/update-key.pem`. It never replaces one that is there.
2. **Back it up the same day**, outside this computer: a stick in a drawer, a password manager. Losing it means that no panel that was given away can ever be updated again; there is no way round, and that is the point of it. Whoever has a copy can put any program on every panel, so it does not belong in git, in a chat or on a shared drive.
3. **Build the gift** with `npm run esphome -- --gift --updates <address> --place <latitude>,<longitude>`. The build refuses without the key, compiles the public half in and prints the short name of the key, such as `0085b072`. That name is what **Updates are** shows on the panel.
4. **Publish an update:** raise the version in `package.json`, build with the same words on the computer that has the key, and put `tidepool-cosmic-unicorn.json` and the `.bin.gz` it names at the address. The `.bin.gz` carries its signature at its end; nothing else has to be uploaded. `npm test` checks that what lies in `native/build` is signed with the key of this computer.
5. **What the recipient sees:** **Update** in Home Assistant offers the new version and installs it at a click; the pool stands still for a few seconds and restarts with everything as it was. If the file was changed on the way, or comes from somebody else, the panel downloads it, refuses it, and goes on with the version it has: **Update** offers it again, and **Updates are**, among the diagnostic entities, says `refused: not signed with key ...`. Nothing has to be done; the next proper update installs as usual.
6. **Your own panel, while working on it:** a build without `--gift` takes `esphome upload` over the local network unsigned, and checks only what comes from the update address. To send a signed build to a gift panel that is still on your network: `npm run esphome -- --gift ... --send <its address>`. A panel that still runs a program from before signing gets its first build with a key by `esphome upload` or USB, never as a signed file: it would install the signature with it and need the cable.

## A release, step by step
A release is made by GitHub (`.github/workflows/release.yml`) when `version` in `package.json` rises, and by nothing else. Nobody makes a tag or a release by hand, so the version in the program, the tag and the release cannot differ.

1. **Everything green:** `npm run finish`.
2. **Raise the version:** `npm version patch --no-git-tag-version` (or `minor`, `major`) changes `package.json` and `package-lock.json`. A panel is offered whatever version is published when it is not its own, so a version is never used twice and never goes down: the workflow refuses a version lower than the newest tag.
3. **Try it at home first, when the change is to the panel:** `npm run release` on the computer that has `private/update-key.pem` builds the same files the workflow will build, into `native/build/release-<version>/`, and publishes nothing. Copy the `.uf2` to your own panel over USB (BOOTSEL), see the pool, the settings from before and the version (`python scripts/native/usb.py hello`). To try the update itself and not only the program, give the panel a build that calls itself older (`npm run esphome -- --version 0.9.9`, never for a gift): it then takes the published version as an update.
4. **Merge to main.** A change to `package.json` needs the owner's review (`.github/CODEOWNERS`). Every push to main reads the version: when a release `v<version>` exists nothing happens, so ordinary merges serve no update.
5. **Approve in GitHub.** The tests run, then the job waits in the environment `release` for the owner. Approved, it builds with `npm run release` (the key comes from the environment's secret `TIDEPOOL_UPDATE_KEY` and is removed after the build) and makes the tag `v<version>` and the release together on that commit, marked as the latest, with seven firmware assets and the Tidepool Card.
6. **Afterwards:** panels look every six hours and one minute after a start; **Update** in Home Assistant or on the panel's page of settings then offers the version, and installs it at a click. `curl -sI https://github.com/PhantomOffKanagawa/tidepool/releases/latest/download/tidepool-cosmic-unicorn.json` shows what they will see: the `location` line names the version.

Both targets are built and checked together under the same release approval. MatrixPortal uses ESP-IDF signed app verification on update with the same RSA-3072 key. This does not enable hardware secure boot or program eFuses.

What `npm run release` does, there and at home: it builds as `npm run esphome -- --gift` does, so the program takes signed updates only, also over the local network, and looks for newer versions at the releases of `PhantomOffKanagawa/tidepool`. Then it checks what it built (`releaseProblems` in `scripts/native/release.mjs`): the files for both boards are there, the manifest names this version and the update beside it with the right checksum, the checksum file holds the same, the update is signed with the key, unpacks, says the version, fits the room a panel has, and holds nothing of `private/leaks.txt` (a file that only exists at home; without it the user and folders of the building computer are still looked for). Any problem ends it with an error, and then nothing is published. The names must stay as they are, because panels ask for them:
- `tidepool-cosmic-unicorn.uf2`: the first install over USB, and what the install page of the site offers.
- `tidepool-cosmic-unicorn.bin.gz`: the update, compressed, with its signature at the end.
- `tidepool-cosmic-unicorn.bin.gz.md5`: its checksum, which a panel fetches when it installs from GitHub.
- `tidepool-cosmic-unicorn.json`: announces the version and names the `.bin.gz` beside it, for a panel whose Update address is a plain `http://` one, and for the site.
- `tidepool-matrix-portal-s3.factory.bin` contains the bootloader, partition table and first signed application for USB at offset zero.
- `tidepool-matrix-portal-s3.ota.bin` contains just the signed application for the inactive slot.
- `tidepool-matrix-portal-s3.json` identifies the ESP32-S3 build and its OTA checksum.

What the build fetches is pinned by version where it can be: ESPHome (`ESPHOME` in `scripts/native/esphome.mjs`), Pimoroni's driver (a commit), the chip's platform (a commit) and Arduino core (a release file), the web server's libraries (versions), and what `npm ci` installs (`package-lock.json`, with checksums). Not pinned: the patch version of Python 3.13 that uv fetches, the Python packages ESPHome depends on beyond those it pins itself, and the compiler and tools PlatformIO chooses for the platform (`toolchain-rp2040-earlephilhower`, `tool-picotool`, `tool-pioasm`, `tool-scons`).

Never publish a file from `native/build` itself: a build for a trial (`--hotspot-password`, no `--gift`) lies there under the same names. `npm run release -- --check` checks the files that are there without building, and cannot see how they were built.

## Order of work
1. Reserve the two places, and make the program read its own tables through the same door a pack will use. *Before the gift.*
2. Signing, for both kinds. *Before the gift: the public key has to be on it.* Done for the program; the pack uses the same key and check when it exists.
3. Pack writer and reader, tried with **Send** over the local network.
4. Lists of areas and animals in Home Assistant that follow the pack (ESPHome can change them while running; Home Assistant may only see it after the panel reconnects).
5. Publishing to GitHub, and the **Pool pack** update in Home Assistant.

Steps 3 to 5 could reach a panel that is already given away, as a system update.

## Needed from you
- Whether new pools arrive by themselves or wait for a click. Suggested: pools by themselves, system updates with a click.
