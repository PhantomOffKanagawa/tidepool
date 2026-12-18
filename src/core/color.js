// Colors are [hue, saturation %, lightness %] arrays everywhere; hex only at the edges (color inputs).
import { clamp } from './math.js';
export const HEX = /^#[0-9a-f]{6}$/i;
export const isHsl = c => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite);
export const hsl = (c, a = 1, dl = 0) => `hsla(${c[0]},${c[1]}%,${clamp(c[2] + dl, 0, 100)}%,${a})`;
/** A color as seen on a creature that is `pale` (0..1): keeps its hue, loses saturation, drifts to white. */
export const faded = (c, pale, a = 1, dl = 0) => `hsla(${c[0]},${c[1] * (1 - .9 * pale)}%,${clamp(c[2] + (90 - c[2]) * pale * .75 + dl, 0, 100)}%,${a})`;
export function hexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return [0, 0, 50];
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
export function hslToHex([h, s, l]) {
  s /= 100; l /= 100;
  const f = n => { const k = (n + h / 30) % 12, c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}
