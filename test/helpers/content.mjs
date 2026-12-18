// All content, registered, for tests that need no pool. Tests are seeded: seed(n) before anything that rolls dice.
import '../../src/content/index.js';
import { registries as R } from '../../src/engine/registries.js';
import { setRandom, mulberry } from '../../src/core/math.js';
export { R };
export const seed = n => setRandom(mulberry(n));
export const json = v => JSON.parse(JSON.stringify(v));
