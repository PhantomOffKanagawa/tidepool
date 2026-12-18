// Shared by everything that floats on the water. The engine lets it drift; here it only gets what is its own.
import { TAU, rand } from '../../core/math.js';
export function floatCreate(p) { const spin = rand(-.04, .04); Object.assign(p, { rot: rand(TAU), spin, vr: spin, vx: 0, vy: 0 }); }
