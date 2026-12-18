// Things drawn over the scene: the air readings.
import { clamp } from '../core/math.js';
const GLYPH = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111', C: '111100100100111', O: '111101101101111', '%': '101001010100101', d: '110110000000000', ' ': '000000000000000' };
const co2Color = co2 => co2 > 1400 ? '#ff7a66' : co2 > 800 ? '#ffc15c' : '#9df0b0';
function pixelText(c, str, x, y, col) {
  for (const [d, fill] of [[1, 'rgba(0,0,0,.75)'], [0, col]]) {
    c.beginPath(); let cx = x + d; for (const ch of str) { const g = GLYPH[ch] || GLYPH[' ']; for (let i = 0; i < 15; i++) if (g[i] === '1') c.rect(cx + i % 3, y + d + (i / 3 | 0), 1, 1); cx += 4; } c.fillStyle = fill; c.fill();
  }
}
export function pixelReadings(c, air, rows) {
  c.setTransform(1, 0, 0, 1, 0, 0); pixelText(c, 'CO2 ' + Math.round(air.co2), 2, rows - 13, co2Color(air.co2)); pixelText(c, `${Math.round(air.temp)}dC ${Math.round(air.hum)}%`, 2, rows - 6, '#e6f6f7');
}
export function readings(view, air) {
  const c = view.ctx, fs = clamp(Math.min(view.vw, view.vh) / 28, 10, 15), x = view.vw - fs * .8, y = fs * .7, a = `CO₂ ${Math.round(air.co2)} ppm`, b = `${air.temp.toFixed(1)} °C · ${Math.round(air.hum)} %`;
  c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); c.font = `600 ${fs}px system-ui,sans-serif`; c.textAlign = 'right'; c.textBaseline = 'top';
  c.fillStyle = 'rgba(0,0,0,.45)'; c.fillText(a, x + 1, y + 1); c.fillText(b, x + 1, y + fs * 1.3 + 1); c.fillStyle = co2Color(air.co2); c.fillText(a, x, y); c.fillStyle = '#e6f6f7'; c.fillText(b, x, y + fs * 1.3);
}
