// Every area runs for two simulated minutes in the C++ engine, each in its own thread: nobody's numbers break, nobody leaves, nobody dies out.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { R } from './helpers/content.mjs';

const SECONDS = 120, top = v => Array.isArray(v) ? v[1] : v, inThread = data => new Promise((ok, no) => { const w = new Worker(new URL('./helpers/area-worker.mjs', import.meta.url), { workerData: data }); w.on('message', ok); w.on('error', no); });
/** The most of a kind that the engine lets breed (World::capOf in native/src/world.cpp). */
const capOf = (sp, r) => { const most = Math.max(1, Math.min(top(sp.life.floor), top(sp.life.cap)), Math.round(top(sp.life.cap) * Math.min(1.5, Math.max(.3, r.scale)) * Math.max(1, r.crowd))), e = r.expected[sp.id] || 0; return e > 0 ? Math.min(most, Math.ceil(e * 2)) : most; };
describe('areas', { concurrency: Math.max(2, Math.floor(availableParallelism() / 2)) }, () => {
  for (const area of R.areas.all()) it(`${area.id} stays alive for two minutes`, async () => {
    const r = await inThread({ id: area.id, seconds: SECONDS, w: 850, h: 520 }); // smaller than on a screen: the same rules, much less work
    // a kind may be down to nothing for a moment: newcomers then swim in. Kinds of which less than one fits take turns and may be away.
    for (const s of Object.keys(area.fauna)) if (r.expected[s] >= 1) assert.ok(r.seen[s] > SECONDS - 45, `no ${s} since ${r.seen[s] ?? 0} s: ${JSON.stringify(r.counts)}`);
    for (const [s, n] of Object.entries(r.most)) assert.ok(n <= Math.max(capOf(R.species.get(s), r) + 3, (r.expected[s] || 0) * 1.5), `${n} ${s}: too many`);
    assert.ok(r.plants || !Object.keys(area.flora.plants).length, 'no plants left'); assert.ok(r.foods < 1000, `${r.foods} pieces of food`);
  });
});
