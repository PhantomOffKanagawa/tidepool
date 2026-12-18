// Another area starts with its own animals, whichever way one gets there. With the pool of the page: the C++ engine.
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { R, EnginePool } from './helpers/engine.mjs';
import { App } from '../src/app/app.js';

const app = eggs => { const pool = new EnginePool(3); pool.area = R.areas.get('pond'); pool.resize(1400, 800); pool.setArea(pool.area); pool.populate(); return Object.assign(Object.create(App.prototype), { pool, world: pool, settings: { area: 'pond', eggs }, relayout() {}, changed() {} }); };
const strangers = p => p.creatures.filter(c => !(c.sp.id in p.residents())), ids = p => p.creatures.map(c => c.id).join();

it('leaves the old animals behind', () => { const a = app(false); App.prototype.setArea.call(a, 'reef'); assert.ok(a.pool.creatures.length > 5); assert.deepEqual(strangers(a.pool), []); });
it('does so too when the address was read first', () => { const a = app(false); a.settings.area = 'reef'; App.prototype.setArea.call(a, 'reef'); assert.ok(a.pool.creatures.length > 5); assert.deepEqual(strangers(a.pool), []); });
it('starts from eggs when that is chosen', () => { const a = app(true); App.prototype.setArea.call(a, 'reef'); assert.equal(a.pool.creatures.length, 0); assert.ok(a.pool.eggs.length > 0); });
it('keeps them when the area stays the same', () => { const a = app(false), was = ids(a.pool); assert.ok(was); App.prototype.setArea.call(a, 'pond'); a.pool.seen = -1; a.pool.mirror(); assert.equal(ids(a.pool), was); });
