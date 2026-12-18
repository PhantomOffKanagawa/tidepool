// npm run new -- animal <id> --from <animal> [--area <area>] [--count 2]: a whole new animal in one step. Writes its two files side by side,
// src/content/species/<id>.json (how it lives) and <id>.body.json (what it looks like), both copied from the animal it is most like, and
// with --area puts it into that area. Nothing else has to know about it: page and panel take every animal that lives in one of their areas.
// For an animal that has its first file but no body file yet, it writes only the body.
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BODY, format, readJson, root } from '../content.mjs';
import { genContent } from '../gen-content.mjs';
import '../../src/content/index.js';
import { registries as R } from '../../src/engine/registries.js';
import { check } from '../../src/native/parts.js';
import { write } from './bodies.mjs';

export async function createAnimal(id, from, at = root, { area, count = 2 } = {}) {
  const dir = join(at, 'src/content/species'), species = join(dir, id + '.json'), file = join(dir, id + BODY), home = area && join(at, 'src/content/areas', area + '.json');
  if (!/^[a-z][a-z0-9]{1,23}$/.test(id || '')) throw new Error('The id must be small letters and digits, like "moonkoi"'); const lives = existsSync(species); if (existsSync(file) || R.species.has(id) && !lives) throw new Error(`There is an animal "${id}" already: src/content/species/${id}.json`);
  if (!R.species.has(from) || !existsSync(join(dir, from + BODY))) throw new Error(`Say which animal it should be like to start with: --from <${R.species.ids().filter(x => existsSync(join(dir, x + BODY))).join(' | ')}>`); if (area && !existsSync(home)) throw new Error(`There is no area "${area}". There are: ${R.areas.ids().join(', ')}`); if (!(count > 0 && count <= 60)) throw new Error('--count is how many live in the area, 1 to 60');
  const name = id[0].toUpperCase() + id.slice(1), body = check({ ...readJson(join(dir, from + BODY)), id });
  if (!lives) { const { note, ...s } = readJson(join(dir, from + '.json')); writeFileSync(species, format({ id, name, note: `Lives like ${from} so far: change what it eats, how it moves and what it does.`, ...Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'id' && k !== 'name')) }), { flag: 'wx' }); }
  writeFileSync(file, write(body), { flag: 'wx' });
  if (area) { const a = readJson(home); if (!lives || !a.fauna?.[id]) { a.fauna = { ...a.fauna, [id]: +count }; writeFileSync(home, format(a)); } }
  genContent(at);
  return [lives ? `Wrote src/content/species/${id}.body.json (what it looks like), copied from ${from}. src/content/species/${id}.json was there and is unchanged.` : `Wrote src/content/species/${id}.json (how it lives) and src/content/species/${id}.body.json (what it looks like), both copied from ${from}.`,
    area ? `${readJson(home).fauna[id]} of them live in ${area} (fauna in src/content/areas/${area}.json).` : lives ? 'Where it lives is unchanged.' : `It lives nowhere yet: add "${id}": 2 to the fauna of an area (src/content/areas/<area>.json), or say --area <area> next time.`,
    `Check it: npm run qa -- content. Look at it: npm run qa -- sheet ${area || '<area>'} --animal ${id} --out ${id}.png. When it is right: npm run finish -- ${id}`].join('\n');
}
