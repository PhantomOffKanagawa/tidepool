// Every content file is complete and refers only to things that exist. The judge is problemsOf() in src/engine/kinds.js, the same one that
// `npm run qa -- content` asks; here it also has to agree with the registries, and to find the mistakes people make.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { R, seed, json } from './helpers/content.mjs';
import { mulberry } from '../src/core/math.js';
import { raw, rawOf, bodies, KINDS, isCode } from './helpers/raw.mjs';
import { format } from '../scripts/content.mjs';
import { randomValues, clean, sentence, problems, jsonSchema, num, object, meant } from '../src/core/schema.js';
import { problemsOf, codeProblems, schemas, DATA } from '../src/engine/kinds.js';

const isHsl = c => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite) && c[1] >= 0 && c[1] <= 100 && c[2] >= 0 && c[2] <= 100;
const none = (list, where) => assert.deepEqual(list.map(sentence), [], where);
/** Everything written in the file is still there after prepare(): what the checker lets through, the registries do not quietly change. */
function kept(written, prepared, path) {
  if (written === undefined) return;
  if (written === true && prepared && typeof prepared === 'object') return; // a behavior with its defaults
  if (written === null || typeof written !== 'object' || (Array.isArray(written) && typeof written[0] !== 'object')) { assert.deepEqual(json(prepared ?? null), json(written), `${path} is unknown or out of range`); return; }
  assert.ok(prepared && typeof prepared === 'object', `${path} is unknown`);
  for (const k of Object.keys(written)) kept(written[k], prepared[k], `${path}.${k}`);
}
const dice = (d, where) => { const v = randomValues(d.fields); assert.deepEqual(clean(d.fields, v), v, `${where}: random values out of range`); };
/** What a shape cannot say about a kind. */
const MORE = {
  patterns(d) {
    for (let i = 0; i < 5; i++) for (const m of d.marks(clean(d.fields, i ? randomValues(d.fields) : {}), mulberry(i + 1))) {
      for (const k of m.band ? ['t', 'r'] : ['t', 's', 'r', 'e']) assert.ok(Number.isFinite(m[k]), `mark.${k} is ${m[k]}`); assert.ok(m.t >= 0 && m.t <= 1 && m.r > 0, `mark at ${m.t}, size ${m.r}`);
    }
  },
  looks(d) { for (const f of R.foods.all()) assert.ok(isHsl(d.food(f)), `food(${f.id})`); assert.ok(d.egg.fill || d.egg.stroke, 'egg needs a fill or stroke'); }
};

describe('content', () => {
  for (const kind of KINDS) it(`has ${kind}`, () => { if (kind !== 'relations') assert.ok(R[kind].all().length); assert.deepEqual(R[kind].ids().sort(), rawOf(kind).map(r => r.def.id).sort()); });
  for (const { kind, file, id, def } of raw) it(file, () => {
    seed(1); none(isCode(kind) ? codeProblems(kind, def) : problemsOf(kind, def, id), file); const d = R[kind].get(def.id);
    if (d.fields?.length) dice(d, file); if (!isCode(kind)) { const { note, ...written } = def; kept(written, d, def.id); } MORE[kind]?.(d);
  });
  for (const { file, id, def } of bodies) it(file, () => { none(problemsOf('body', def, id), file); assert.ok(R.species.has(id), 'the animal it belongs to has a file'); });
  it('gives everything in a menu its own name', () => { for (const kind of ['species', 'plants', 'areas', 'looks', 'bodies']) { const names = R[kind].all().map(d => d.name.toLowerCase()); assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], kind); } });
});

describe('the check of what is written', () => {
  const koi = () => json(rawOf('species').find(r => r.id === 'koi').def), reef = () => json(rawOf('areas').find(r => r.id === 'reef').def);
  const says = (kind, def, ...parts) => { const text = problemsOf(kind, def, def.id).map(sentence).join('\n'); for (const p of parts) assert.ok(text.includes(p), `${p}\n${text}`); return text; };
  it('finds a setting with a typo and says which one was meant', () => { const d = koi(); d.move.sped = d.move.speed; delete d.move.speed; says('species', d, 'move.sped is not a setting that exists here (did you mean "speed"?)', 'Allowed: speed, burst, accel'); });
  it('finds a number out of range and says the limits', () => { const d = koi(); d.move.speed = 400; says('species', d, 'move.speed is 400, outside its limits', 'from 4 to 140', 'Pool units a second'); });
  it('finds an animal that does not exist, in every list of an area', () => { for (const k of ['fauna', 'eggs', 'rare']) { const d = reef(); d[k] = { ...d[k], kio: 1 }; says('areas', d, `${k}.kio is not known`, 'did you mean "koi"?'); } });
  it('finds a plant, a look, a layer and a food that do not exist', () => {
    const a = reef(); a.flora.plants.nothing = 1; a.look = 'neo'; a.floor.push({ type: 'sandd' }); says('areas', a, 'flora.plants.nothing is not known', 'look is "neo"', 'did you mean "neon"?', 'floor[', 'did you mean "sand"?');
    const d = koi(); d.diet.pelet = 1; d.behaviors.fle = true; d.pattern.id = 'patchs'; says('species', d, 'diet.pelet is not known', 'did you mean "pellet"?', 'behaviors.fle is not a setting', 'pattern.id is "patchs"');
  });
  it('finds what is missing', () => { const d = koi(); delete d.palettes; delete d.name; says('species', d, 'palettes is missing', 'name is missing'); const e = koi(); delete e.palettes.natural; says('species', e, 'palettes has no "natural"'); const a = reef(); delete a.fauna; says('areas', a, 'fauna is missing'); });
  it('finds the wrong type', () => { const d = koi(); d.move.speed = 'fast'; d.tags = 'fish'; d.depth = [0, 1]; d.palettes.natural[0].base = 'red'; says('species', d, 'move.speed is "fast", not a number', 'tags is "fish", not a list', 'depth is [0,1], not a number', 'palettes.natural[0].base is "red", not a color'); });
  it('finds settings that only a body file has, or another layer or pattern', () => { const d = koi(); d.shape.arms = 8; says('species', d, 'shape.arms is not a setting that exists here'); const a = reef(); a.floor[0] = { ...a.floor[0], density: 1 }; assert.ok(problemsOf('areas', a, 'reef').length); });
  it('finds a file under the wrong name, a floating plant that cannot float, and a relation without a second side', () => {
    says('species', koi(), ''); assert.match(problemsOf('species', koi(), 'coi').map(sentence).join(), /the file is called coi/);
    const a = reef(), floor = Object.keys(a.flora.plants)[0]; a.surface = { [floor]: 1 }; says('areas', a, 'grows on the floor and cannot float');
    const r = json(rawOf('relations')[0].def); delete r.to; delete r.plant; says('relations', r, 'to and plant are both missing');
  });
  it('finds mistakes in a body, also in the names of its settings', () => {
    const b = json(bodies.find(x => x.id === 'crab').def); b.parts[0].lenght = 1; b.beat.rate = 99; says('body', b, 'lenght is not a setting', 'beat.rate is 99');
    const c = json(bodies.find(x => x.id === 'crab').def); c.parts.forEach(p => { delete p.main; }); says('body', c, 'do not make a body');
  });
  it('finds mistakes in the fields of a behavior or rule', () => { const b = json(rawOf('behaviors')[0].def); b.fields.push({ type: 'num', key: b.fields[0].key, label: '', min: 5, max: 1, step: 1, def: 9, hlep: 'x' }); says('behaviors', b, 'uses a key that is taken already', 'has no label', 'min below max', 'did you mean "help"?'); });
  it('lets random values of every field through, and nothing else', () => {
    const f = num('n', 'N', 0, 10, 1, 5), o = object('', 'O', [f]), ctx = { ids: () => [], tags: () => [] };
    for (const [v, ok] of [[5, true], [[2, 3], true], [[3, 2], false], [[3, 3], false], [11, false], [NaN, false], ['5', false], [null, false]]) assert.equal(problems(o, { n: v }, '', ctx).length === 0, ok, JSON.stringify(v));
    assert.equal(meant('sped', ['speed', 'burst']), 'speed'); assert.equal(meant('zzzzzz', ['speed', 'burst']), null);
  });
  it('writes the same rules as JSON Schema for every kind of data', () => {
    const all = schemas(); assert.deepEqual(Object.keys(all).sort(), [...Object.keys(DATA), 'species.body'].sort());
    for (const [name, s] of Object.entries(all)) { assert.equal(s.type, 'object', name); assert.equal(s.additionalProperties, false, name); assert.ok(s.required.includes('id'), name); JSON.parse(JSON.stringify(s)); }
    assert.equal(all.species.properties.move.properties.speed.anyOf[0].maximum, 140); assert.match(all.species.properties.move.properties.speed.description, /Pool units a second/); assert.ok(all.areas.properties.fauna.propertyNames.enum.includes('koi'));
    for (const [name, s] of Object.entries(all)) assert.equal(readFileSync(new URL(`../docs/schema/${name}.schema.json`, import.meta.url), 'utf8'), format(s, '', true, 400), `docs/schema/${name}.schema.json is older than the content: npm run build`);
    assert.deepEqual(jsonSchema(num('n', 'N', 0, 1, .1, 0, { single: true, whole: true }), {}), { description: 'N', type: 'integer', minimum: 0, maximum: 1 });
  });
});
