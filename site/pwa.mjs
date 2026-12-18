// What makes the site an installable app: icons drawn here as PNG (no image files in the source), the web manifest and the service worker.
import { deflateSync } from 'node:zlib';
import { BRAND, markPixels, markSvg } from './brand.mjs';
import { t } from './text.mjs';

/* ---- PNG ---- */
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const t = Buffer.from(type), len = Buffer.alloc(4), sum = Buffer.alloc(4); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, sum]); };
/** An RGBA picture as a PNG file. */
export function png(w, h, rgba) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6; // 8 bits, RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy ? rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4) : raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ---- the icons: Tidepool's mark (brand.mjs) ---- */
/** A square icon of `size` pixels. full: the ground fills it (maskable, Apple), the mark within the middle `inner` share. */
export const icon = (size, { full = false, inner = .9 } = {}) => png(size, size, markPixels(BRAND, size, { full, inner }));
/** Every icon file: path in the site and its bytes. */
export const icons = () => ({
  'icons/icon-16.png': icon(16, { inner: 1.06 }), 'icons/icon-32.png': icon(32, { inner: 1 }), 'icons/icon-192.png': icon(192), 'icons/icon-512.png': icon(512), 'icons/icon.svg': markSvg(BRAND).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '),
  'icons/maskable-512.png': icon(512, { full: true, inner: .7 }), 'icons/apple-touch-icon.png': icon(180, { full: true, inner: .76 })
});

export const THEME = '#03100f'; // the pool page's ground (src/styles.css)
/** For the pool page (src/, which the site does not change): draw under the camera cutout and keep its controls clear of it and of the
 *  gesture bar. The water is a fixed canvas over the whole screen, so it runs to every edge; only the controls move in. */
export const SAFE = `<style>/* site/build.mjs: safe areas for the installed app */
@media (min-width:701px){#hud{left:calc(16px + env(safe-area-inset-left));top:calc(16px + env(safe-area-inset-top));max-height:calc(100% - 32px - env(safe-area-inset-top) - env(safe-area-inset-bottom))}#rate{right:calc(10px + env(safe-area-inset-right));bottom:calc(10px + env(safe-area-inset-bottom))}}
@media (min-width:701px) and (min-height:161px){#bShow{left:calc(16px + env(safe-area-inset-left));top:calc(16px + env(safe-area-inset-top))}}
@media (max-width:700px){#hud{padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}#rate{right:calc(10px + env(safe-area-inset-right))}}
@media (max-width:700px) and (min-width:161px) and (min-height:161px){#bShow{left:calc(16px + env(safe-area-inset-left))}}
.panel:not(#hud){inset:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}</style>`;
export const manifest = () => JSON.stringify({
  name: t('name'), short_name: t('name'), description: t('app.description'),
  start_url: './', scope: './', display: 'fullscreen', display_override: ['fullscreen', 'standalone'], background_color: THEME, theme_color: THEME, // fullscreen: no status bar, the pool to every edge
  icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
}, null, 2);
/** Tags for the head of a page `up` folders below the site's root ('' or '../'). */
export const head = up => `<link rel="manifest" href="${up}manifest.webmanifest"><meta name="theme-color" content="${THEME}"><link rel="icon" type="image/svg+xml" href="${up}icons/icon.svg"><link rel="icon" type="image/png" sizes="32x32" href="${up}icons/icon-32.png"><link rel="icon" type="image/png" sizes="16x16" href="${up}icons/icon-16.png"><link rel="apple-touch-icon" href="${up}icons/apple-touch-icon.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="${t('name').replace(/"/g, '&quot;')}">`;
/** The registration of the service worker; nothing when the page is opened from disk. */
export const tail = up => `<script>if('serviceWorker'in navigator&&location.protocol.startsWith('http'))addEventListener('load',()=>navigator.serviceWorker.register('${up}sw.js').catch(()=>{}))</script>`;
/** The service worker: keeps the site's files for offline use. Pages come from the network when there is one (so a new version shows at
 *  once) and from the cache when there is none; the rest from the cache first. A new version has a new cache name and removes the old one. */
export const worker = (version, files) => `// Tidepool ${version}: written by site/build.mjs
const CACHE = 'tidepool-${version}', FILES = ${JSON.stringify(files)};
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('tidepool-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return res; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match(new URL('./', location).href))));
    return;
  }
  e.respondWith(caches.match(r).then(m => m || fetch(r)));
});
`;
