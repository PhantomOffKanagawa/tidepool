// The stem of a seaweed or grass at rest: where its joints are. The engine sways it; an animal that nibbles is sent to one of these joints.
import { rand, TAU } from '../core/math.js';

export class Strand {
  constructor(x, y, { n, seg, rest = rand(TAU), curl = rand(-.06, .06), soft = .045 }) {
    this.n = Math.max(3, Math.round(n)); this.seg = seg; this.rest = rest; this.curl = curl; this.soft = soft; this.sway = rand(.5, 1); this.seed = rand(100);
    const p = this.p = new Float32Array(this.n * 2); let a = rest; p[0] = x; p[1] = y;
    for (let i = 1; i < this.n; i++) { a += curl; p[2 * i] = p[2 * i - 2] + Math.cos(a) * seg; p[2 * i + 1] = p[2 * i - 1] + Math.sin(a) * seg; }
  }
  translate(dx, dy) { for (let i = 0; i < this.p.length; i += 2) { this.p[i] += dx; this.p[i + 1] += dy; } }
}
