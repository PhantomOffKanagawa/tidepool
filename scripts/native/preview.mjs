// Writes a picture of what the Cosmic Unicorn shows: one row per area, six moments each, drawn by the device's own code on this PC.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { root } from '../build.mjs';
export const hostPath = join(root, 'native/gen/host');
export function buildHost() { execFileSync('g++', ['-O2', '-std=c++17', '-Wall', '-Wno-misleading-indentation', '-I' + join(root, 'native/src'), '-o', hostPath, ...['behaviors', 'systems', 'world', 'chain', 'parts', 'plants', 'relations', 'kit', 'canvas', 'render', 'saves', 'pool_api', 'host'].map(f => join(root, 'native/src', f + '.cpp'))], { stdio: 'inherit' }); }
export function png(w, h, rgb) {
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(data.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8); const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export async function preview(out, every = 4, cols = 6, s = 7) {
  const { areas, width: C, height: N } = (await import(pathToFileURL(join(root, 'native/pool.config.mjs')).href)).default, cell = N * s + 8, wide = C * s + 8, W = wide * cols, H = cell * areas.length, img = Buffer.alloc(W * H * 3, 24);
  areas.forEach((id, r) => { const tmp = join(root, 'native/gen/frames.rgb'); execFileSync(hostPath, ['frames', id, '20', String(every), String(cols), tmp]); const d = readFileSync(tmp);
    for (let f = 0; f < cols; f++) for (let y = 0; y < N * s; y++) for (let x = 0; x < C * s; x++) { const on = x % s && y % s, i = (f * C * N + Math.floor(y / s) * C + Math.floor(x / s)) * 3, o = ((r * cell + y + 4) * W + f * wide + x + 4) * 3; for (let k = 0; k < 3; k++) img[o + k] = on ? d[i + k] : 4; } });
  writeFileSync(out, png(W, H, img));
}
