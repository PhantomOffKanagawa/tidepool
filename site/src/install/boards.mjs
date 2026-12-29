// The boards Tidepool can be put on, and the steps for each. Another board is another entry: its own file and its own steps. Read by
// site/build.mjs, which writes the install page from it; nothing here runs in the browser. Steps are plain HTML; `figure` is a drawing below.
// {{download}} is the link to the board's file (or the note that it is not there yet); {{wifi}} is the widget for Wi-Fi over USB, {{settings}}
// the settings over USB. Every word is in site/text.md.
import { t, th, tp } from '../../text.mjs';

const fig = (label, body) => `<svg class="fig" viewBox="0 0 280 150" role="img" aria-label="${label}">${body}</svg>`;
const T = (x, y, s, cls = '') => `<text x="${x}" y="${y}" class="${cls}">${s}</text>`;

const DOWNLOAD = fig(t('fig.download'), `
  <path d="M104 22h52l20 20v86h-72z M156 22v20h20"/>${T(140, 92, '.uf2', 'big')}
  <path class="hi" d="M220 52v44 M208 84l12 12 12-12 M204 110h32"/>`);
// The back of the board, as a photograph of it has the parts (back view, 0.608 px to the mm, the board from x 78 and up to y 130).
const bx = x => 78 + x * .608, by = y => 130 - y * .608;

const BOOTSEL = fig(t('fig.bootsel'), `
  <rect x="78" y="6" width="124" height="124" rx="4"/>
  ${[81.1, 69.1, 57.1, 45].map(y => `<rect class="faint" x="${bx(201.5) - 2.5}" y="${by(y) - 2.5}" width="5" height="5"/>`).join('')}${[68.6, 55.7, 39, 20.6, 7.7].map(y => `<rect class="faint" x="${bx(2.6) - 2.5}" y="${by(y) - 2.5}" width="5" height="5"/>`).join('')}
  <rect class="faint" x="${bx(128.7) - 2.5}" y="${by(6.4) - 2.5}" width="5" height="5"/><circle class="faint" cx="${bx(56)}" cy="${by(37)}" r="9.7"/>
  <rect x="${bx(151.6)}" y="${by(27.8)}" width="${51.4 * .608}" height="${22.3 * .608}" rx="1.5"/>${T(170, by(27.8) - 5, 'Pico W', 'small')}
  <rect x="${bx(201)}" y="${by(18.9) - 3}" width="7" height="6" rx="1"/><path d="M${bx(201) + 7} ${by(18.9)}h66" class="cable"/>
  <circle class="hi" cx="${bx(190)}" cy="${by(19.6)}" r="3"/><path class="hi" d="M${bx(190) - 2} ${by(19.6) - 2}L150 72"/>${T(140, 66, 'BOOTSEL', 'hi small')}
  ${T(244, 110, 'USB', 'small')}${T(212, 146, t('fig.bootsel.hold'), 'small')}`);
const DRIVE = fig(t('fig.drive'), `
  <rect x="120" y="18" width="150" height="114" rx="4"/><path d="M120 40h150"/>${T(195, 33, 'RPI-RP2', 'small')}
  <path class="faint" d="M138 58h28v34h-28z M184 58h28v34h-28z"/>
  <path d="M22 54h30l12 12v40h-42z"/>${T(43, 92, 'uf2', 'small')}
  <path class="hi dash" d="M70 80c30 0 50 0 72 0"/><path class="hi" d="M134 74l8 6-8 6"/>`);
// The panel's own network on its LEDs, as the panel shows it while it has no Wi-Fi (native/README.md, "The panel's own network"): WI-FI,
// TIDEPOOL and a password of twelve letters in two lines of six. 32 x 32 LEDs, a 3 x 5 letter in every 4 columns.
const GLYPH = { T: '111010010010010', I: '111010010010111', D: '110101101101110', E: '111100110100111', P: '110101110100100', O: '010101101101010', L: '100100100100111',
  K: '101101110101101', 7: '111001010010010', W: '101101101111101', M: '101111101101101', 4: '101101111001001', H: '101101111101101', Q: '010101101110011', X: '101101010101101',
  F: '111100110100100', '-': '000000111000000', C: '011100100100011', R: '110101110101101', 9: '111101111001001', V: '101101101101010', J: '001001001101010' };
const ledText = (rows, x0, y0, cell) => { let out = ''; rows.forEach(([text, row, cls, dx = 0]) => [...text].forEach((ch, i) => [...GLYPH[ch]].forEach((on, k) => { if (on === '1') out += `<rect class="${cls}" x="${x0 + (dx + i * 4 + k % 3 + .5) * cell}" y="${y0 + (row + Math.floor(k / 3)) * cell}" width="${cell * .8}" height="${cell * .8}"/>`; }))); return out; };
const WIFI = fig(t('fig.wifi'), `
  <rect x="6" y="40" width="72" height="50" rx="3"/><path d="M0 96h84"/><path class="cable" d="M78 76h24"/><rect x="102" y="60" width="30" height="30" rx="2"/>
  ${T(46, 120, t('fig.wifi.usb'), 'small')}
  <rect x="168" y="14" width="104" height="104" rx="3"/>${ledText([['WI-FI', 2, 'led', 6], ['TIDEPOOL', 9, 'led'], ['HC4XRP', 17, 'led hi', 4], ['9DTVEJ', 24, 'led hi', 4]], 172, 18, 3)}
  ${T(214, 136, t('fig.wifi.leds'), 'small')}${T(214, 148, t('fig.wifi.example'), 'small')}`);

const FILE = 'tidepool-cosmic-unicorn.uf2';
const unicorn = {
  id: 'cosmic-unicorn',
  name: t('board.unicorn.name'),
  about: t('board.unicorn.about'),
  file: FILE,
  steps: [
    { title: t('step.download.title'), figure: DOWNLOAD, html: `<p>{{download}}</p>${tp('step.download.text')}` },
    { title: t('step.bootsel.title'), figure: BOOTSEL, html: tp('step.bootsel.text') },
    { title: t('step.drag.title'), figure: DRIVE, html: tp('step.drag.text', { file: FILE }) },
    { title: t('step.wifi.title'), figure: WIFI, html: `${tp('step.wifi.text')}
      <h4>${th('step.wifi.usb')}</h4>{{wifi}}
      <h4>${th('step.wifi.phone')}</h4>
      ${tp('hotspot.opens')}${tp('hotspot.keys')}${tp('hotspot.page')}${tp('hotspot.off')}` },
    { title: t('step.settings.title'), html: `${tp('step.settings.text')}{{settings}}${tp('step.settings.ha')}` },
    { title: t('step.ha.title'), html: `${tp('step.ha.text')}<div id="studio"><h4>${th('studio.name')}</h4>${tp('studio.install')}<div class="cta"><a class="pill primary" href="https://my.home-assistant.io/redirect/marketplace_repository/?owner=PhantomOffKanagawa&amp;repository=tidepool&amp;category=plugin">${th('studio.add')}</a><a class="pill" href="../welcome/#studio">${th('studio.name')}</a></div></div>` }
  ],
  keys: [['A', t('keys.a')], ['B', t('keys.b')], ['C', t('keys.c')], ['D', t('keys.d')], [t('keys.sleep.name'), t('keys.sleep')], [t('keys.bright.name'), t('keys.bright')], [t('keys.reset.name'), t('keys.reset')]],
  erase: tp('keys.erase')
};

const matrix = {
  id: 'matrix-portal-s3',
  name: t('board.matrix.name'),
  about: t('board.matrix.about'),
  file: 'tidepool-matrix-portal-s3.factory.bin',
  steps: [
    { title: t('matrix.prepare'), html: tp('matrix.wiring') },
    { title: t('step.download.title'), html: '<p>{{download}}</p>' },
    { title: t('matrix.flash'), html: `<p><a class="pill" target="_blank" rel="noopener" href="https://web.esphome.io/">${th('matrix.web')}</a></p>${tp('matrix.instructions')}` },
    { title: t('step.wifi.title'), figure: WIFI, html: `${tp('step.wifi.text')}
      <h4>${th('step.wifi.usb')}</h4>{{wifi}}
      <h4>${th('step.wifi.phone')}</h4>${tp('matrix.hotspot')}` },
    ...unicorn.steps.slice(4)
  ],
  keys: [[t('matrix.up'), t('keys.a')], [t('matrix.down'), t('keys.b')]],
  erase: tp('matrix.reset')
};
export const boards = [unicorn, matrix];
