# site/

Tidepool's public site. `node site/build.mjs` builds it into `site/dist/`, which GitHub Pages serves at
https://phantomoffkanagawa.github.io/tidepool/. Every page works at a sub-path like that and at a domain's root.

- `dist/index.html`: the pool itself, built by the repository's own `scripts/build.mjs`, made installable as an app.
- `dist/welcome/`: the welcome page (`src/index.html`, `src/main.js`, `src/styles.css`), with live pools from the same engine.
- `dist/install/`: the install guide for a panel (`src/install/`): Wi-Fi over USB (Improv), the panel's log, and its settings over
  USB (`native/USB.md`), all on one serial connection (`serial.js`, `settings.js`; tested against a simulated panel in `test/`).
- `dist/studio/` contains the interactive Home Assistant card embedded in the welcome page.
- `dist/qa/` includes the pool checks and the Studio portrait gallery at `qa/?portraits`.
- `dist/brand/`: the logo and the icon options.
- `dist/manifest.webmanifest`, `dist/sw.js`, `dist/icons/`: what makes it an app that works offline (`pwa.mjs`).
- `site/index.html`: the welcome page for opening from disk, pointing into `dist/`.

## Build and test

```sh
cd site && npm ci && cd ..
node site/build.mjs                  # firmware links point at the latest GitHub release
node site/build.mjs --downloads ''   # no firmware links
cd site && npm test                  # after the build: some tests read site/dist; the phone tests need Chrome (CHROME_PATH)
```

The site workflow builds and tests pull requests before merge. Only main deploys to Pages.
The Studio test follows the welcome iframe, checks its script against the filename in
`hacs.json`, and compares its bytes with a fresh `npm run build:studio` from the same checkout.
Run `node --test site/test/studio.test.mjs` after building the site to check just the preview.
A signed release may still be awaiting approval when Pages deploys.

## The words

Every word a visitor reads is in `text.md`, page by page in reading order; its first lines say exactly how it is written. The build
puts the texts in place and stops, naming the key, when one is missing, unknown or has lost a {placeholder}. `node site/text.mjs
check` says the same without building. The file is in one regular form, so reading and writing it back changes nothing. In the code a
text is `{{t:key}}` in an HTML template (`{{tp:key}}` as paragraphs, `{{ta:key}}` in an attribute) and `t('key', { name })` or
`th('key', ...)` in a script. `test/text.test.mjs` fails on any word on a built page that is not from `text.md`, and on words for people
written into a script.

`--root <dir>` builds from another copy of the repository, `--out <dir>` writes elsewhere. `.github/workflows/site.yml` builds the site
and publishes it on GitHub Pages on a push to `main` that changes what the site is built from.

## Logo and icons

`brand.mjs` draws them, with no image files. `WORD` picks the wordmark and `BRAND` picks the favicon and app icon. Both default to
`'bowl'`: the word Tidepool with water in its p, and that p as the icon. `ICONS` holds other icons (koi and lily pads). The brand sheet,
`dist/brand/index.html`, shows every option.

## What is bundled

Nothing is loaded from elsewhere at run time: no fonts, pictures or scripts. The install page bundles `@improv-wifi/serial-sdk` with
`lit` and `@material/web` (Apache-2.0, BSD-3-Clause, 0BSD); `dist/NOTICES.txt` carries their licenses, written by the build. The rest
is Tidepool's own, under the MIT license. The firmware files that the guide links to also contain ESPHome, under the GPLv3.
