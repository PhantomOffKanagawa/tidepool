// Runs one area in its own thread, in the C++ engine (see areas.test.mjs), and reports when each resident was last seen alive.
import { workerData, parentPort } from 'node:worker_threads';
import { pool, run } from './engine.mjs';
const { id, seconds, w, h } = workerData, p = pool(id, { w, h }), seen = {}, most = {};
p.populate();
run(p, seconds, t => { for (const [s, n] of Object.entries(p.counts())) { seen[s] = t; most[s] = Math.max(most[s] || 0, n); } });
parentPort.postMessage({ seen, most, counts: p.counts(), expected: Object.fromEntries(Object.keys(p.area.fauna).map(s => [s, p.expected(s)])), foods: p.foods.length, plants: p.flora().filter(q => q.grow > 0).length, scale: p.scale, crowd: p.crowd * p.roomy });
