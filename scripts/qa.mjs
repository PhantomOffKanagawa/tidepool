// Quality checks on the real engine, the one that panel and page run.
//
//   npm run qa                                    opens nothing by itself: says where to look at pools, sped up, with everything found (npm run dev)
//   npm run qa -- check [area,area | all]         lets pools live and lists what looks wrong, with the time and a link to look at it
//   npm run qa -- sheet <area> [--out file.png]   one picture to judge the looks by: six moments as LEDs and smooth; with --animal, that one alone
//   npm run qa -- content                       looks through every file of src/content for mistakes: unknown settings, values out of range, ids
//                                               that do not exist, nothing to eat, no home plant, not on the panel; says file, setting and what is allowed
//   npm run qa -- notes [--done <number>]         what the person wrote down on the page
//
//   --minutes 5   how long (pool time)            --screen panel|loop|wide|...   what it is shown on
//   --seeds 2     how many pools of each area     --animal koi --count 1             nobody else in the pool
//   --eggs        start from eggs                 --json                             everything in numbers
//   --vary        check: the same pool on every screen and in every light and air, one line for each
//   --sky night --season winter --co2 2000 --temp 30 --hum 15 --pm 80 --cols 64 --rows 32 --view 220 --margin .5 --crowd 1.5 --wrap
//                 a reading may also change: --co2 450@0,2200@90,450@180 is value@second, over and over
//                 everything in src/qa/settings.js; without them, as on the panel by day
//   --strict      exit with 1 for anything found, not only for what is certainly wrong
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { describe, change, query, SCREENS, SETTINGS, tidy, VARIANTS } from '../src/qa/settings.js';
import { genContent } from './gen-content.mjs';
import { KINDS, bodyFiles, filesOf, isCode, noBody } from './content.mjs';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NOTES = join(root, 'native/gen/qa-notes.json'), PAGE = join(root, 'native/gen/qa.html');
export const notes = () => existsSync(NOTES) ? JSON.parse(readFileSync(NOTES, 'utf8')) : [];
export function keepNotes(list) { mkdirSync(dirname(NOTES), { recursive: true }); writeFileSync(NOTES, JSON.stringify(list, null, 1)); }

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** The part of the address that shows this run on the QA page. */
export const address = (run, t) => '#' + query(run, { t });

/** Lets one pool live. Needs loadEngine(). */
export async function live(options, seconds) {
  const { makePool, TICK } = await import('../src/qa/run.js'), { Watch } = await import('../src/qa/watch.js');
  const pool = makePool(options), watch = new Watch(pool); for (let i = 0; i < seconds * 30; i++) { pool.step(TICK); watch.look(); } return watch;
}
async function engine() {
  genContent(); await import('../src/content/index.js'); const { loadEngine } = await import('../src/native/pool.js'); await loadEngine(); return (await import('../src/engine/registries.js')).registries;
}

async function check(which, v) {
  const R = await engine(), areas = which === 'all' ? R.areas.ids() : which.split(','), all = []; let bad = 0, odd = 0;
  for (const a of areas) if (!R.areas.has(a)) throw new Error(`There is no area "${a}". Known: ${R.areas.ids().join(', ')}`);
  if (!SCREENS[v.screen]) throw new Error(`--screen is one of ${Object.keys(SCREENS).join(', ')}`); if (v.animal && !R.species.has(v.animal)) throw new Error(`There is no animal "${v.animal}"`);
  if (v.vary) { vary(areas, v, await Promise.all(areas.flatMap(area => [{ name: 'As chosen', set: {} }, ...VARIANTS].map(async x => { const run = change(tidy({ ...v, area }), x.set); return { area, name: x.name, run, report: (await live(run, v.minutes * 60)).report() }; })))); return 0; }
  for (const area of areas) for (let seed = 1; seed <= v.seeds; seed++) {
    const run = tidy({ ...v, area, seed }), watch = await live(run, v.minutes * 60), report = { ...run, ...watch.report() }; all.push(report);
    for (const f of report.findings) if (f.level === 'bad') bad++; else odd++; if (v.json) continue;
    const died = {}; for (const k of Object.values(report.animals)) for (const [why, n] of Object.entries(k.deaths)) died[why] = (died[why] || 0) + n;
    console.log(`\n${area} #${seed}  ${clock(report.seconds)}  ${Object.entries(report.animals).filter(([, k]) => k.now).map(([id, k]) => `${id} ${k.now}`).join(', ')}`);
    console.log(`  hatched ${Object.values(report.animals).reduce((n, k) => n + k.hatched, 0)}, died: ${Object.entries(died).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}; hunts: ${Object.entries(report.hunts).map(([k, h]) => `${k} ${h.catches}/${h.chases}`).join(', ') || 'none'}`);
    for (const f of report.findings) console.log(`  ${f.level === 'bad' ? 'WRONG' : 'look '} ${f.what}: ${f.text}${f.at.length ? ` At ${f.at.slice(0, 4).map(clock).join(', ')}. /qa${address(run, Math.max(0, Math.floor(f.at[0] - 5)))}` : ''}`);
    if (!report.findings.length) console.log('  nothing odd');
  }
  if (v.json) console.log(JSON.stringify(all)); else console.log(`\n${all.length} pools: ${bad} things are wrong, ${odd} are worth a look. The links are for the page of npm run dev.`);
  return bad || (v.strict && odd) ? 1 : 0;
}
/** One line for every screen, light and air: how many live there, and what looks odd. */
function vary(areas, v, all) {
  if (v.json) { console.log(JSON.stringify(all)); return; }
  for (const area of areas) { console.log(`\n${area}`.padEnd(33) + 'alive  hatched  starved  energy  odd'); for (const x of all.filter(x => x.area === area)) { const k = Object.values(x.report.animals), n = f => k.reduce((s, a) => s + f(a), 0), now = n(a => a.now); console.log('  ' + x.name.padEnd(30) + String(now).padStart(5) + String(n(a => a.hatched)).padStart(9) + String(n(a => a.deaths.hunger || 0)).padStart(9) + `${Math.round(n(a => a.now * a.energy) / (now || 1))} %`.padStart(8) + '  ' + (x.report.findings.map(f => `${f.what}${f.animal ? ' ' + f.animal : ''}`).join(', ') || '-')); } }
}
/** Mistakes between files, which need no pool to find: [{ level, text }]. */
export function mistakes(R, device, words = []) {
  const out = [], add = (level, text) => out.push({ level, text }), foods = new Set(R.foods.ids()), homes = new Set(), lives = new Set();
  const matches = (word, sp) => word === '*' || word === sp.id || (word[0] === '#' && sp.tags.includes(word.slice(1))) || word === 'body:' + sp.body;
  for (const a of R.areas.all()) {
    const here = [...Object.keys(a.fauna), ...Object.keys(a.eggs), ...Object.keys(a.rare)], kinds = [...new Set(Object.keys(a.fauna))].map(id => R.species.find(id)).filter(Boolean), plants = [...Object.keys(a.flora.plants), ...Object.keys(a.surface), ...(a.flora.placed || []).map(p => p.plant)];
    for (const id of new Set(here)) if (!R.species.has(id)) add('bad', `area ${a.id}: there is no animal "${id}"`); else lives.add(id); for (const id of new Set(plants)) if (!R.plants.has(id)) add('bad', `area ${a.id}: there is no plant "${id}"`);
    if (words.includes(a.id)) add('bad', `area ${a.id}: the page address uses this word for something else, choose another id`); if (!device.areas.includes(a.id)) add('look', `area ${a.id} is not on the panel: add it to "areas" in native/pool.config.mjs`); homes.add(a.id);
    for (const sp of kinds) {
      const eats = Object.keys(sp.diet).filter(w => sp.diet[w] > 0); if (eats.length && !eats.some(w => foods.has(w) || kinds.some(k => k !== sp && matches(w, k)))) add('bad', `area ${a.id}: ${sp.id} finds nothing to eat (${eats.join(', ')})`);
      const home = sp.behaviors.home?.plant; if (home && home !== '*' && home !== 'any' && !plants.some(p => p === home || R.plants.find(p)?.tags?.includes(home.slice(1)))) add('look', `area ${a.id}: ${sp.id} misses its home plant (${home})`);
    }
  }
  for (const id of device.areas) if (!homes.has(id)) add('bad', `native/pool.config.mjs: there is no area "${id}"`);
  for (const sp of R.species.all()) if (!lives.has(sp.id)) add('look', `animal ${sp.id} lives in no area`);
  return out;
}
/** Files that cannot be read at all: [{ level, text }]. Looked for first, because one of them keeps all content from loading. */
export function unreadable(at = root) {
  const out = [], files = [...KINDS.filter(k => !isCode(k)).flatMap(k => filesOf(k, at)), ...bodyFiles(at)];
  for (const f of files) try { JSON.parse(readFileSync(f.path, 'utf8')); } catch (e) { out.push({ level: 'bad', text: `src/content/${f.file}: is not JSON that can be read: ${e.message}. Allowed: one { ... } with names and text in double quotes, commas between entries and none after the last, no comments.` }); }
  return out;
}
/** What is wrong inside each file of src/content, by the shapes in src/engine/kinds.js: [{ level, text }]. Needs the content loaded. */
export async function fileMistakes(at = root) {
  const from = p => import(pathToFileURL(join(at, p)).href), { problemsOf, codeProblems } = await from('src/engine/kinds.js'), { sentence } = await from('src/core/schema.js'), out = [], bad = (file, p) => out.push({ level: 'bad', text: `src/content/${file}: ${sentence(p)}` });
  for (const kind of KINDS) for (const f of filesOf(kind, at)) { const def = isCode(kind) ? (await import(pathToFileURL(f.path).href)).default : JSON.parse(readFileSync(f.path, 'utf8')); for (const p of isCode(kind) ? codeProblems(kind, def) : problemsOf(kind, def, f.id)) bad(f.file, p); }
  const animals = new Set(filesOf('species', at).map(f => f.id)), bodies = bodyFiles(at);
  for (const f of bodies) { if (!animals.has(f.id)) out.push({ level: 'bad', text: `src/content/${f.file}: is the body of an animal that has no file. Allowed: a file src/content/species/${f.id}.json beside it (npm run new -- animal ${f.id} --from <animal> writes both).` }); else for (const p of problemsOf('body', JSON.parse(readFileSync(f.path, 'utf8')), f.id)) bad(f.file, p); }
  for (const id of animals) if (!bodies.some(b => b.id === id)) out.push({ level: 'bad', text: noBody(id) });
  return out;
}
async function content() {
  const broken = unreadable(), say = list => { for (const m of list) console.log(`${m.level === 'bad' ? 'WRONG' : 'look '} ${m.text}`); console.log(`${list.filter(m => m.level === 'bad').length} mistakes, ${list.filter(m => m.level !== 'bad').length} to look at`); return list.some(m => m.level === 'bad') ? 1 : 0; };
  if (broken.length) return say(broken);
  const R = await engine(), { readHash } = await import('../src/app/hash.js'), { default: device } = await import('../native/pool.config.mjs'), list = await fileMistakes();
  const plain = JSON.stringify(readHash('#pond')), words = R.areas.ids().filter(id => { const now = readHash('#' + id); return JSON.stringify({ ...now, area: 'pond' }) !== plain; });
  // An id that does not exist is reported with its file above already.
  list.push(...mistakes(R, device, words).filter(m => !/: there is no (animal|plant) "/.test(m.text))); return say(list);
}
async function sheet(area, v) {
  const R = await engine(); if (!R.areas.has(area)) throw new Error(`There is no area "${area}"`); const { renderPage } = await import('./build.mjs'); mkdirSync(dirname(PAGE), { recursive: true }); writeFileSync(PAGE, await renderPage('qa'));
  const out = resolve(v.out || join(root, 'native/gen', `sheet-${v.animal || area}.png`)), url = pathToFileURL(PAGE).href + '#' + query(tidy({ ...v, area }), { sheet: 1 });
  process.stdout.write(execFileSync(process.execPath, [join(root, 'scripts/shot.mjs'), '--url', url, '--size', '1560x1010', '--wait', '5', '--out', out, '--sw'], { encoding: 'utf8' }));
}
function told(v) {
  const list = notes(); if (v.done) { const left = list.filter(n => n.number !== +v.done); if (left.length === list.length) throw new Error(`There is no note ${v.done}`); keepNotes(left); console.log(`note ${v.done} is done, ${left.length} left`); return; }
  for (const n of list) console.log(`${n.number}. ${n.run.area}${n.run.animal ? ' / ' + n.run.animal : ''} #${n.run.seed} on: ${describe(n.run)} at ${clock(n.t)}${n.who ? `, about ${n.who}` : ''}: ${n.verdict ? `[${{ good: 'good', bad: 'bad', A: 'A is better', B: 'this one (B) is better' }[n.verdict]}] ` : ''}${n.text}${n.base ? `\n   compared with A: ${n.base.area} on: ${describe(n.base)}` : ''}\n   /qa#${query(n.run, { t: Math.max(0, Math.floor(n.t - 5)), a: n.base && query(n.base) })}`); if (!list.length) console.log('no notes');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const text = { type: 'string' }, yes = { type: 'boolean' }, { values: v, positionals: [what, arg] } = parseArgs({ allowPositionals: true, options: { ...Object.fromEntries(SETTINGS.map(s => [s.key, s.yes ? yes : text])), minutes: { ...text, default: '5' }, seeds: { ...text, default: '2' }, screen: { ...text, default: 'panel' }, animal: text, count: { ...text, default: '3' }, out: text, done: text, vary: yes, json: yes, strict: yes } });
    if (what === 'check') process.exitCode = await check(arg || 'all', v); else if (what === 'sheet') await sheet(arg || 'pond', v); else if (what === 'content') process.exitCode = await content(); else if (what === 'notes') told(v);
    else console.log('npm run dev, then open the address with /qa at the end.\n\n' + readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(2, 19).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
