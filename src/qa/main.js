// The page with the quality checks (npm run dev, then /qa). Two copies of the same pool: one runs ahead as fast as it can and finds what is worth
// a look (watch.js), the other is shown at any speed. Because the same choices always give the same pool, any moment can be looked at again.
import '../content/index.js';
import { portrait } from '../../dashboard/ecology.js';
import { registries as R } from '../engine/registries.js';
import { loadEngine } from '../native/pool.js';
import { $, el, fillSelect, pressed } from '../ui/dom.js';
import { makePool, TICK } from './run.js';
import { change, describe, isOn, keyed, keyframes, MOST_KEYS, query, SCREENS, screenOf, SETTINGS, summary, tidy, value, VARIANTS, without, written, shown as words } from './settings.js';
import { sheet } from './sheet.js';
import { Stage } from './stage.js';
import { Timeline } from './timeline.js';
import { KINDS, LIMITS, Watch } from './watch.js';

const SPEEDS = [.1, .25, 1, 4, 16, 64], LENGTHS = [2, 5, 10, 30, 60], OVERVIEW = 300; // seconds that every other area is checked for
const GROUPS = { all: ['Everything'], odd: ['Looks odd', 'circling', 'jump', 'twist', 'pile', 'still'], hunts: ['Hunts', 'chase', 'caught'], deaths: ['Deaths', 'hunger', 'age', 'illness'], births: ['Births', 'hatched'], trips: ['Coming and going', 'arrived', 'left'] };
const TITLES = { circling: 'Circling', jump: 'Jumps', twist: 'Sudden turns', pile: 'On top of each other', still: 'Not moving', corners: 'In the corners', hunger: 'Starving', 'died out': 'Died out', 'too many': 'Too many', empty: 'Empty pool', 'out of view': 'Out of view' };
const DOES = { cruise: 'Swimming', feed: 'Feeding', hunt: 'Hunting', ambush: 'Lying in wait', rest: 'Resting' };
const VERDICTS = { good: 'Good', bad: 'Bad', A: 'A is better', B: 'B is better' }, clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, name = id => R.species.find(id)?.name || id, size = () => screenOf(state.run), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const state = { run: null /* the one that is edited */, base: null /* the other one, when two are compared */, left: false /* the edited one is A, on the left */, side: 'areas', verdict: '', minutes: 5, speed: 1, playing: true, follow: -1, tab: 'findings', group: 'all', search: '', chosen: '' };
let line, shown, other, ahead, stage, stageA, stages, tracking = true, notes = [], job = null, target = 0, seeking = false;

/* ---- the choices, kept in the address ---- */
function readAddress() {
  const q = new URLSearchParams(location.hash.slice(1)), known = raw => { const r = tidy(raw); if (!R.areas.has(r.area)) r.area = 'pond'; if (r.animal && !R.species.has(r.animal)) { delete r.animal; delete r.count; } return r; }, t = Math.min(3599, Math.max(0, Math.round(+q.get('t')) || 0)), least = Math.max(Math.min(60, +q.get('minutes') || 5), Math.ceil((t + 1) / 60));
  return { left: q.get('edit') === 'a', run: known(Object.fromEntries(q)), base: q.get('a') ? known(Object.fromEntries(new URLSearchParams(q.get('a')))) : null, t, minutes: LENGTHS.find(m => m >= least), sheet: q.has('sheet') };
}
const sides = () => state.base ? (state.left ? [state.run, state.base] : [state.base, state.run]) : [null, state.run]; // A and B, as they are shown
const addressNow = t => '#' + query(state.run, { minutes: state.minutes, a: state.base ? query(state.base) : '', edit: state.base && state.left ? 'a' : '', t });

function begin(run, t = 0, base = state.base) {
  state.run = run; state.base = base; if (!base) state.left = false; [stage, stageA] = state.left ? stages : [stages[1], stages[0]]; state.follow = -1; state.chosen = ''; history.replaceState(null, '', addressNow());
  ahead = { pool: makePool(run), done: false }; ahead.watch = new Watch(ahead.pool); $('cellA').hidden = !base; $('place').classList.toggle('compared', !!base); $('cellA').classList.toggle('editing', state.left); $('cellB').classList.toggle('editing', !state.left); restart(); seek(t); listed = ''; line.show(run); showChoices(); showSide(); showFound(); showButtons(); sync();
}
function restart() {
  shown = { pool: makePool(state.run), ticks: 0 }; stage.show(shown.pool, size(), state.run.animal); other = state.base && makePool(state.base); if (other) stageA.show(other, screenOf(state.base), state.base.animal);
}
/** Another area or animal starts from the beginning; with another setup one wants to see the same moment. */
const choose = changes => begin(change(state.run, changes)), adjust = changes => begin(change(state.run, changes), Math.min(time(), 120)), time = () => shown.ticks * TICK, end = () => state.minutes * 60;
function seek(t) { t = Math.max(0, Math.min(t, end())); if (t < time() - TICK) restart(); target = t; seeking = true; }
/** Shows a moment, from a little before it, so that one sees how it came about. */
function lookAt(t, id = -1, key = '') { state.follow = id; state.chosen = key; state.playing = true; if (state.speed > 4) state.speed = 1; seek(t - 4); showButtons(); }

/* ---- running ---- */
let last = 0, owed = 0, told = 0;
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000), until = performance.now() + (seeking ? 24 : 12); last = now;
  if (seeking) { while (time() < target - TICK / 2 && performance.now() < until) advance(); if (time() >= target - TICK / 2) { seeking = false; owed = 0; } }
  else if (state.playing && time() < end()) { owed += dt * state.speed; while (owed >= TICK && performance.now() < until) { advance(); owed -= TICK; } owed = Math.min(owed, TICK * 4); }
  runAhead(performance.now() + 8); const c = tracking && stage.zoom > 1 && shown.pool.creatures.find(c => c.id === state.follow); if (c) { stage.center(c.x, c.y); sync(); } stage.draw(state.follow); if (other) stageA.draw(-1);
  $('clock').textContent = `${clock(time())} / ${clock(end())}`; $('now').style.left = 100 * time() / end() + '%'; $('line').setAttribute('aria-valuenow', Math.round(time())); $('line').setAttribute('aria-valuetext', clock(time()));
  if (now - told > 250) { told = now; showFound(); showOne(); line.say(); showLive(); } requestAnimationFrame(frame);
}
function advance() { shown.pool.step(TICK); shown.ticks++; stage.remember(); if (other) { other.step(TICK); stageA.remember(); } }
/** What other pools came to, by their run: { found, alive, hatched, starved }. */
const results = new Map(), keyOf = run => JSON.stringify(run), areaRun = id => { const { animal, count, ...run } = state.run; return tidy({ ...run, area: id }); }, outcome = w => { const k = Object.values(w.report().animals), n = f => k.reduce((s, a) => s + f(a), 0); return { found: w.findings(), alive: n(a => a.now), hatched: n(a => a.hatched), starved: n(a => a.deaths.hunger || 0) }; };
const resultOf = run => same(run, state.run) && ahead.done ? ahead.result : results.get(keyOf(run));
/** What else is worth knowing, most wanted first: the other side of a comparison, then what the list on the left shows. */
const wanted = () => [...(state.base ? [state.base] : []), ...(state.side === 'variants' ? VARIANTS.map(v => change(state.run, v.set)) : []), ...R.areas.ids().map(areaRun)].find(run => !resultOf(run));
/** The pool that is looked at first; then, one by one, the others. */
function runAhead(until) {
  const live = (w, pool, most) => { while (performance.now() < until && w.time < most) { pool.step(TICK); w.look(); } return w.time >= most; };
  if (!ahead.done) { if (live(ahead.watch, ahead.pool, end())) { ahead.done = true; ahead.result = outcome(ahead.watch); showSide(); } return; }
  const run = wanted(); if (!run) return; if (!job || !same(job.run, run)) { job = { run, pool: makePool(run) }; job.watch = new Watch(job.pool); }
  if (live(job.watch, job.pool, OVERVIEW)) { if (results.size > 400) results.clear(); results.set(keyOf(run), outcome(job.watch)); job = null; showSide(); showHeads(); }
}

/* ---- left: areas and who lives there ---- */
const arrow = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 16 16'); p.setAttribute('d', 'm6 4 4 4-4 4'); s.append(p); return s; };
/** How many odd things a pool has, for a list. */
const badge = run => { const o = resultOf(run), f = o?.found; return el('span', { class: 'number ' + (f?.length ? worst(f) : ''), title: o ? [`${o.alive} alive, ${o.hatched} hatched, ${o.starved} starved`, ...f.map(f => `${TITLES[f.what]}${f.animal ? ': ' + name(f.animal) : ''}`)].join('\n') : 'Not checked yet' }, !o ? '…' : f.length ? String(f.length) : ''); };
const worst = l => l?.some(f => f.level === 'bad') ? 'bad' : 'look';
function showTree() {
  const r = state.run, words = state.search.toLowerCase(), hit = t => t.toLowerCase().includes(words), out = [];
  for (const a of R.areas.all()) {
    const kinds = Object.keys({ ...a.fauna, ...(a.id === r.area && r.animal && { [r.animal]: 1 }) }), some = words ? kinds.filter(id => hit(name(id))) : kinds, open = words ? some.length && !hit(a.name) : a.id === r.area; if (words && !hit(a.name) && !some.length) continue;
    out.push(el('button', { class: 'area' + (open ? ' open' : ''), 'aria-expanded': String(!!open), onclick: () => choose({ area: a.id, animal: '' }) }, arrow(), el('span', {}, a.name), badge(areaRun(a.id))));
    if (!open) continue; const row = (text, animal, n) => el('button', { 'aria-current': String(a.id === r.area && (r.animal || '') === animal), onclick: () => choose({ area: a.id, animal }) }, el('span', {}, text), el('span', { class: 'number' }, n));
    out.push(el('div', { class: 'kinds' }, words ? null : row('Everyone', '', ''), ...some.map(id => row(name(id), id, a.fauna[id] ? String(a.fauna[id]) : ''))));
  }
  $('tree').replaceChildren(...(out.length ? out : [el('p', { class: 'empty' }, 'No area or animal with that name.')]));
}

/** The screen, light, air and start of this pool. */
function showSetup() {
  const r = state.run, box = $('setup'), focus = document.activeElement?.dataset?.key, changed = k => r[k] !== undefined ? ' changed' : '', out = []; let group = '';
  const choice = (key, text, options, v) => { const s = el('select', { 'data-key': key, onchange: e => adjust({ [key]: e.target.value }) }, ...options.map(([k, l]) => el('option', { value: k }, l))); s.value = v; return el('label', { class: 'set' + changed(key) }, el('span', {}, text), s); };
  for (const s of SETTINGS) {
    if (s.group !== group) { out.push(el('h2', {}, group = s.group)); if (group === 'Start' && r.animal) out.push(el('label', { class: 'set' }, el('span', {}, 'Animals'), el('input', { type: 'number', min: 1, max: 12, value: String(r.count), 'data-key': 'count', onchange: e => adjust({ count: +e.target.value }) }))); }
    const v = value(r, s.key); if (s.options) out.push(choice(s.key, s.name, s.options, v));
    else if (s.yes) { const i = el('input', { type: 'checkbox', role: 'switch', 'data-key': s.key, onchange: e => adjust({ [s.key]: e.target.checked }) }); i.checked = v; out.push(el('label', { class: 'set' + changed(s.key) }, el('span', {}, s.name), i)); }
    else if (s.key === 'cols' || s.key === 'rows') out.push(el('label', { class: 'set' + changed(s.key) }, el('span', {}, s.name), el('input', { type: 'number', min: s.min, max: s.max, value: String(v), 'data-key': s.key, onchange: e => adjust({ [s.key]: +e.target.value }) })));
    else if (keyframes(v)) out.push(keysOf(s, keyframes(v)));
    else { const o = el('output', {}, s.show(v)), i = el('input', { type: 'range', min: s.min, max: s.max, step: s.step, 'data-key': s.key, oninput: e => { o.textContent = s.show(+e.target.value); }, onchange: e => adjust({ [s.key]: +e.target.value }) }); i.value = v; out.push(el('label', { class: 'slide' + changed(s.key) }, el('span', {}, s.name), o, keyed(s) && diamond(s, false, v), i)); }
  }
  const at = box.scrollTop; box.replaceChildren(...out); box.scrollTop = at; if (focus) box.querySelector(`[data-key=${focus}]`)?.focus();
}
const icon = d => { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 16 16'); p.setAttribute('d', d); s.append(p); return s; };
/** Turns one value into keyframes, there and back, or keyframes into one value. */
const diamond = (s, on, v) => el('button', { type: 'button', class: 'icon diamond', 'aria-pressed': String(on), title: on ? 'One steady value' : 'Let it change over time', 'aria-label': `${s.name}: ${on ? 'steady' : 'change over time'}`, onclick: e => { e.preventDefault(); const far = v - s.min > s.max - v ? s.min : s.max; adjust({ [s.key]: on ? v : written([[0, v], [90, far], [180, v]]) }); } }, icon('M8 2.5 13.5 8 8 13.5 2.5 8z'));
/** A reading that changes: its curve, and a row for each keyframe. */
function keysOf(s, keys) {
  const set = l => adjust({ [s.key]: l.length > 1 ? written(l) : l[0][1] }), length = keys.at(-1)[0], svg = icon(keys.map(([t, y], i) => `${i ? 'L' : 'M'}${t / length * 200} ${36 - (y - s.min) / (s.max - s.min) * 32}`).join('')); svg.setAttribute('class', 'curve'); svg.setAttribute('viewBox', '0 0 200 40'); svg.setAttribute('preserveAspectRatio', 'none'); svg.firstChild.setAttribute('vector-effect', 'non-scaling-stroke');
  const field = (v, label, more, done) => el('input', { type: 'number', 'aria-label': `${s.name}: ${label}`, value: String(v), ...more, onchange: e => { if (e.target.value !== '') done(+e.target.value); } }), put = (i, t, y) => set(keys.map((k, j) => j === i ? [t, y] : k));
  return el('div', { class: 'keyed changed' }, el('div', { class: 'top' }, el('span', {}, s.name), el('output', {}, words(s, written(keys))), diamond(s, true, keys[0][1])), svg, el('small', {}, el('span', {}, 'Second'), el('span', {}, 'Value')),
    ...keys.map(([t, y], i) => el('div', { class: 'frame-row' }, field(t, 'second', { min: 0, max: 3600, step: 5, disabled: !i }, v => put(i, v, y)), field(y, 'value', { min: s.min, max: s.max, step: s.step }, v => put(i, t, v)), i ? el('button', { type: 'button', class: 'icon', title: 'Remove', 'aria-label': 'Remove this keyframe', onclick: () => set(keys.filter((_, j) => j !== i)) }, icon('m4.5 4.5 7 7M11.5 4.5l-7 7')) : null)),
    keys.length < MOST_KEYS && el('button', { type: 'button', class: 'add', onclick: () => set([...keys, [Math.min(3600, length + 30), keys.at(-1)[1]]]) }, 'Add a keyframe'));
}
const reset = () => { const { area, seed, animal, count } = state.run; begin(tidy({ area, seed, animal, count }), Math.min(time(), 120)); };
/** The same pool on every screen and in every light and air, each with what came of it. A click takes it, another gives it back. */
function showVariants() {
  let group = ''; $('variants').replaceChildren(...VARIANTS.flatMap(v => { const on = isOn(state.run, v), head = v.group !== group && el('h2', {}, group = v.group); return [head, el('button', { 'aria-current': String(on), onclick: () => adjust(on ? without(v) : v.set) }, el('span', {}, v.name), badge(change(state.run, v.set)))].filter(Boolean); }));
}
const SIDES = { areas: ['Areas', showTree], setup: ['Setup', showSetup], variants: ['Variants', showVariants] };
function showSide(id = state.side) {
  const other = id !== state.side; state.side = id; $('sides').replaceChildren(...Object.entries(SIDES).map(([k, [text]]) => el('button', { role: 'tab', 'aria-selected': String(k === id), onclick: () => showSide(k) }, text)));
  $('tree').hidden = $('searchBox').hidden = id !== 'areas'; $('setup').hidden = id !== 'setup'; const n = SETTINGS.filter(s => state.run[s.key] !== undefined).length + (state.run.screen !== 'panel'); $('clearBox').hidden = !n; $('clear').querySelector('span').textContent = `Clear variants (${n})`; $('variants').hidden = id !== 'variants'; if (id !== 'setup' || other || setupOf !== keyOf(state.run)) SIDES[id][1](); setupOf = keyOf(state.run);
}
let setupOf = '';

/* ---- right: what was found ---- */
let listed = '';
function showFound() {
  const w = ahead.watch; $('progress').textContent = ahead.done ? 'Checked' : `Checking ${Math.round(100 * w.time / end())} %`;
  const key = [ahead.done, w.events.length, Math.floor(w.time / 10), state.tab, state.group, state.chosen, notes.length, w.time < 1, state.tab === 'animals' && Math.floor(time() * 2)].join(); if (key === listed) return; listed = key;
  const found = w.findings(), tab = (id, text, n) => el('button', { role: 'tab', 'aria-selected': String(state.tab === id), onclick: () => { state.tab = id; showFound(); $('list').scrollTop = 0; } }, text, n === undefined ? null : el('span', { class: 'number' }, String(n)));
  $('tabs').replaceChildren(tab('findings', 'Findings', found.length), tab('events', 'Events'), tab('animals', 'Animals'), tab('notes', 'Notes', notes.length)); line.draw();
  const VIEWS = { findings: () => findings(found), events: () => events(w), animals: () => animals(w), notes: () => kept() }, at = $('list').scrollTop; $('list').replaceChildren(...VIEWS[state.tab]()); $('list').scrollTop = at;
}
const nothing = text => [el('p', { class: 'empty' }, text)];
function findings(found) {
  if (!found.length) return nothing(ahead.done ? `Nothing odd in ${state.minutes} minutes.` : 'Nothing odd so far.');
  return found.map(f => el('article', { class: 'finding ' + f.level }, el('h2', {}, TITLES[f.what] || f.what), el('p', {}, f.text), f.at.length ? el('div', { class: 'times' }, ...f.at.map((t, i) => { const key = `${f.what} ${f.animal} ${i}`; return el('button', { 'aria-current': String(state.chosen === key), title: 'Show this moment', onclick: () => { lookAt(t, f.ids[i], key); showFound(); } }, clock(t)); })) : null));
}
function events(w) {
  const wanted = GROUPS[state.group].slice(1), list = w.events.filter(e => !wanted.length || wanted.includes(e.kind)), pick = el('select', { 'aria-label': 'Which events', onchange: e => { state.group = e.target.value; showFound(); } }, ...Object.entries(GROUPS).map(([k, [text, ...kinds]]) => el('option', { value: k }, `${text} (${kinds.length ? w.events.filter(e => kinds.includes(e.kind)).length : w.events.length})`))); pick.value = state.group;
  return [el('div', { class: 'filter' }, pick), ...list.slice(0, 500).map(e => el('button', { class: 'event', onclick: () => lookAt(e.t, e.id) }, el('time', {}, clock(e.t)), el('span', {}, `${name(e.animal)} ${KINDS[e.kind]}${e.other ? `: ${name(e.other)}` : ''}`))), ...(list.length ? list.length > 500 ? nothing(`And ${list.length - 500} more.`) : [] : nothing('None.'))];
}
/** Who is there at this moment, in both pools when two are compared; below that, how the edited one fared over the whole run. */
function animals(w) {
  const all = w.report().animals, count = pool => { const n = {}; for (const c of pool?.creatures || []) if (c.alive) n[c.sp.id] = (n[c.sp.id] || 0) + 1; return n; }, mine = count(shown.pool), theirs = other && count(other), [a, b] = state.left ? [mine, theirs] : [theirs, mine], sum = o => Object.values(o).reduce((x, y) => x + y, 0);
  const ids = [...new Set([...Object.keys(all), ...Object.keys(mine), ...Object.keys(theirs || {})])].sort((x, y) => (mine[y] || 0) - (mine[x] || 0) || (all[y]?.seen || 0) - (all[x]?.seen || 0)), num = (v, than) => el('span', { class: than !== undefined && v > than ? 'more' : v ? '' : 'zero' }, String(v));
  const fared = id => { const k = all[id]; if (!k) return null; const part = (text, v, look) => [el('b', { class: look ? 'look' : '' }, String(v)), ` ${text}`]; return el('small', { title: `Over the ${state.minutes} minutes of ${other ? (state.left ? 'A' : 'B') + ', the edited one' : 'this run'}` }, ...part('born · ', k.hatched), ...part('died · ', sum(k.deaths)), ...part('energy', k.energy + ' %', k.energy < 35), ...(k.circling ? [' · ', ...part('circling', k.circling + ' %', k.circling > LIMITS.circling * 100)] : [])); };
  return [el('div', { class: 'animal sum' }, el('span', {}, 'Alive at ', el('strong', {}, clock(time()))), el('span', { class: 'n' }, ...(other ? [el('span', {}, el('i', {}, 'A'), String(sum(a))), el('span', {}, el('i', {}, 'B'), String(sum(b)))] : [el('span', {}, String(sum(mine)))]))),
    ...ids.map(id => el('div', { class: 'animal' }, el('button', { title: 'Show alone', onclick: () => choose({ animal: id }) }, name(id)), el('span', { class: 'n' }, ...(other ? [num(a[id] || 0, b[id] || 0), num(b[id] || 0, a[id] || 0)] : [num(mine[id] || 0)])), fared(id)))];
}
function kept() {
  const here = globalThis.QA_STATIC ? [el('p', { class: 'empty' }, 'This copy has no server: notes stay in this browser.')] : [];
  if (!notes.length) return [...here, ...nothing('Write down what looks wrong. Claude finds it together with the pool, the moment and the animal.')];
  return [...here, ...[...notes].reverse().map(n => el('article', { class: 'kept' }, n.verdict && el('b', { class: 'verdict' }, VERDICTS[n.verdict]), n.text && el('p', {}, n.text), el('div', {}, el('small', {}, [R.areas.find(n.run.area)?.name || n.run.area, n.who && name(n.who), clock(n.t), (n.base ? 'B: ' : '') + describe(n.run), n.base && 'A: ' + describe(n.base)].filter(Boolean).join(' · ')), el('button', { onclick: () => { state.minutes = Math.max(state.minutes, LENGTHS.find(m => m * 60 > n.t) || 60); state.left = false; begin(tidy(n.run), Math.max(0, n.t - 4), n.base ? tidy(n.base) : null); } }, 'Show'), el('button', { onclick: () => post({ done: n.number }) }, 'Done'))))];
}
async function post(body) {
  if (globalThis.QA_STATIC) { notes = local(body); listed = ''; showFound(); return true; }
  try { const r = await fetch('/qa/notes', body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(await r.text()); notes = await r.json(); listed = ''; showFound(); return true; } catch (e) { if (body) $('about').textContent = 'Not saved: ' + e.message; return false; }
}
/** The copy on the public site has no dev server (QA_STATIC, set by site/build.mjs): notes are kept in this browser only, as the server keeps them. */
function local(body) {
  const key = 'tidepool-qa-notes'; let list = []; try { list = JSON.parse(localStorage.getItem(key)) || []; } catch { /* none yet */ }
  if (body?.done) list = list.filter(n => n.number !== body.done);
  else if (body) { const { run = {}, t, who, text, base, verdict } = body, said = String(text || '').trim().slice(0, 1000); if (said || verdict) list.push({ number: Math.max(0, ...list.map(n => n.number)) + 1, run: tidy(run), ...(base && { base: tidy(base) }), ...(verdict && { verdict }), t: +t || 0, who: who || '', text: said }); }
  try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* private mode: they last as long as the page */ } return list;
}
/** The animal that is followed. */
function showOne() {
  const c = shown.pool.creatures.find(c => c.id === state.follow), P = shown.pool; $('one').hidden = !c; $('about').textContent = `${clock(time())}${c ? ', ' + c.sp.name : ''}`; if (!c) return;
  const bar = v => [el('span', { class: 'bar' }, el('i', { style: `width:${Math.max(0, Math.min(100, v * 100))}%` })), `${Math.round(v * 100)} %`], prey = P.creatures.find(a => a.id === c.hunts), away = c.x < 0 || c.y < 0 || c.x > P.w || c.y > P.h;
  $('oneName').textContent = c.sp.name; $('oneAlone').hidden = !!state.run.animal; $('oneFacts').replaceChildren(...[['Doing', [!c.alive ? 'Dead' : (DOES[c.mode] || c.mode) + (prey ? `: ${prey.sp.name}` : '') + (away ? ', out of view' : '')]], ['Energy', bar(c.energy)], ['Age', bar(c.part)], ['Length', [`${Math.round(c.len)} units, ${(c.len / size().view * Math.min(size().cols, size().rows)).toFixed(1)} LEDs`]], ['Speed', [String(Math.round(c.speed))]]].flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, ...v)]));
}

/* ---- controls ---- */
function showChoices() {
  const r = state.run; $('crumbArea').textContent = R.areas.get(r.area).name; $('crumbAnimal').textContent = r.animal ? name(r.animal) : ''; $('crumbSlash').hidden = !r.animal; showHeads();
  fillSelect($('screen'), Object.entries(SCREENS).map(([k, s]) => [k, s.name]), r.screen); fillSelect($('minutes'), LENGTHS.map(m => [String(m), `${m} min`]), String(state.minutes)); $('seed').value = r.seed; $('line').setAttribute('aria-valuemax', end());
}
/** How many animals each picture has at this moment, and how many of them are in view. */
function showLive() { for (const [st, pool] of [[stage, shown.pool], [stageA, other]]) { const l = pool?.creatures.filter(c => c.alive) || [], o = st.place.parentNode.querySelector('.live'), text = pool ? `${l.length} animals, ${l.filter(c => c.x > 0 && c.y > 0 && c.x < pool.w && c.y < pool.h).length} in view` : ''; if (o && o.textContent !== text) o.textContent = text; } }
/** Above each picture: what it is, in full. When two are compared: which one is edited, and in color what the other one has differently. */
function showHeads() {
  const [a, b] = sides(), parts = run => [screenOf(run).name, `${screenOf(run).cols} × ${screenOf(run).rows} LEDs`, ...summary(run)], title = run => R.areas.get(run.area).name + (run.animal ? ' / ' + name(run.animal) : '');
  const head = (cell, run, letter, against) => {
    const o = resultOf(run), mine = !letter || (letter === 'A') === state.left, theirs = against && new Set(parts(against));
    $(cell).querySelector('.head').replaceChildren(...[letter && el('span', { class: 'letter' }, letter), el('span', { class: 'what' }, against && title(against) === title(run) ? null : el('b', {}, title(run)), ...parts(run).map(t => el('span', { class: theirs && !theirs.has(t) ? 'differs' : '' }, t)), el('span', { class: 'result live' }), letter && o ? el('span', { class: 'result' }, `${o.found.length} odd in ${OVERVIEW / 60} min`) : null),
      letter && el('span', { class: 'state' }, mine ? el('em', {}, 'Editing') : el('button', { onclick: e => { e.stopPropagation(); edit(letter); } }, 'Edit this one'), el('button', { class: 'icon', title: `Remove ${letter}`, 'aria-label': `Remove ${letter}`, onclick: e => { e.stopPropagation(); begin(mine ? state.base : state.run, time(), null); } }, cross()))].filter(Boolean));
    $(cell).querySelector('.head').onclick = letter && !mine ? () => edit(letter) : null;
  };
  if (a) head('cellA', a, 'A', b); head('cellB', b, a ? 'B' : '', a); showLive();
}
const cross = () => { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 16 16'); p.setAttribute('d', 'm4.5 4.5 7 7M11.5 4.5l-7 7'); s.append(p); return s; };
/** Setup, variants, areas, findings and the timeline belong to one of the two: this one from now on. Both stay where they are. */
function edit(letter) { if (!state.base || (letter === 'A') === state.left) return; state.left = !state.left; begin(state.base, time(), state.run); }
/** Starts a comparison: the setup as it is stays on the left as A, and B, a copy of it, is edited. Or ends it, keeping the edited one. */
const compare = () => { state.left = false; begin(state.run, time(), state.base ? null : state.run); }, swap = () => edit(state.left ? 'B' : 'A');
/** Zooming and moving go for both pictures. */
function sync() { stageA.zoom = stage.zoom; stageA.cx = stage.cx; stageA.cy = stage.cy; for (const s of stages) s.put(); $('zoomFit').textContent = Math.round(stage.zoom * 100) + ' %'; $('zoom').classList.toggle('on', stage.zoom !== 1 || stage.cx !== .5 || stage.cy !== .5); clearTimeout(sharpening); sharpening = setTimeout(() => { for (const s of stages) s.sharpen(); }, 180); }
let sharpening = 0;
const zoom = (by, s = stage, x, y) => { if (by) s.zoomAt(by, x, y); else { s.zoom = 1; s.cx = s.cy = .5; } if (s !== stage) { stage.zoom = s.zoom; stage.cx = s.cx; stage.cy = s.cy; } tracking = !by; sync(); };
function showButtons() {
  pressed($('compare'), !!state.base); const marks = state.base ? ['A', 'B'] : ['good', 'bad']; if (!marks.includes(state.verdict)) state.verdict = ''; $('verdict').title = state.base ? 'Which one is better?' : 'How is it?'; $('verdict').replaceChildren(...marks.map(k => el('button', { type: 'button', title: VERDICTS[k], 'aria-pressed': String(state.verdict === k), onclick: () => { state.verdict = state.verdict === k ? '' : k; showButtons(); } }, state.base ? k : VERDICTS[k])));
  pressed($('play'), state.playing); for (const k of ['trails', 'bones', 'names', 'leds']) pressed($(k), stage[k]); pressed($('smooth'), !stage.leds);
  $('speeds').replaceChildren(...SPEEDS.map(s => el('button', { 'aria-pressed': String(state.speed === s), onclick: () => { state.speed = s; state.playing = true; showButtons(); } }, `${s}×`)));
}
const both = () => stages, toggle = k => { const on = !stage[k]; for (const s of both()) s[k] = on; showButtons(); }, draw = leds => { for (const s of both()) { s.leds = leds; s.sharp = 1; s.layout(); s.sharpen(); } showButtons(); };
const play = () => { state.playing = !state.playing; showButtons(); }, jump = by => seek((seeking ? target : time()) + by), faster = by => { state.speed = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(state.speed) + by))]; state.playing = true; showButtons(); };
const odd = by => { const l = ahead.watch.events.filter(e => e.wrong), e = by > 0 ? l.find(e => e.t > time() + 5) : l.findLast(e => e.t < time() - 1); if (e) lookAt(e.t, e.id); };
const follow = by => { const P = shown.pool, l = P.creatures.filter(c => c.alive && c.x > 0 && c.y > 0 && c.x < P.w && c.y < P.h).map(c => c.id).sort((a, b) => a - b), i = l.indexOf(state.follow); state.follow = l.length ? l[i < 0 ? (by > 0 ? 0 : l.length - 1) : (i + by + l.length) % l.length] : -1; showOne(); };
const around = (list, now, by) => list[(list.indexOf(now) + by + list.length) % list.length], setting = (key, by) => adjust({ [key]: around(SETTINGS.find(s => s.key === key).options.map(o => o[0]), value(state.run, key), by) });
const area = by => choose({ area: around(R.areas.ids(), state.run.area, by), animal: '' }), kind = by => choose({ animal: around(['', ...Object.keys(R.areas.get(state.run.area).fauna)], state.run.animal || '', by) });
const variant = (group, by) => { const l = VARIANTS.filter(v => v.group === group), i = l.findIndex(v => isOn(state.run, v)), next = i < 0 ? (by > 0 ? 0 : l.length - 1) : i + by; adjust({ ...(i >= 0 && without(l[i])), ...l[next]?.set }); };
const alone = () => { const c = shown.pool.creatures.find(c => c.id === state.follow); if (state.run.animal) choose({ animal: '' }); else if (c) choose({ animal: c.sp.id }); };
const tab = i => { state.tab = ['findings', 'events', 'animals', 'notes'][i]; showFound(); }, verdict = i => $('verdict').children[i].click();
/** Every key: what it does, and with Shift where that goes the other way. Shown by "?". */
const KEYS = {
  Time: [['Space', ' ', 'Play or pause', play], ['←  →', 'ArrowLeft', '10 seconds back or on, with Shift 1 second', () => jump(-10), () => jump(-1)], ['', 'ArrowRight', '', () => jump(10), () => jump(1)], [', .', ',', 'One step back or on, when paused', () => { state.playing = false; showButtons(); jump(-TICK); }], ['', '.', '', () => { state.playing = false; showButtons(); jump(TICK); }], ['↑  ↓', 'ArrowUp', 'Faster, slower', () => faster(1)], ['', 'ArrowDown', '', () => faster(-1)], ['0', '0', 'From the beginning', () => seek(0)], ['+  -', '+', 'Timeline taller, lower', () => line.taller(40)], ['', '=', '', () => line.taller(40)], ['', '-', '', () => line.taller(-40)], ['N', 'n', 'Next odd moment, with Shift the one before', () => odd(1), () => odd(-1)]],
  Picture: [['X', 'x', 'LEDs or smooth', () => draw(!stage.leds)], ['T', 't', 'Trails', () => toggle('trails')], ['B', 'b', 'Skeletons', () => toggle('bones')], ['M', 'm', 'Names', () => toggle('names')], ['F', 'f', 'Follow the next animal in view', () => follow(1), () => follow(-1)], ['Esc', 'Escape', 'Stop following', () => { state.follow = -1; showOne(); }], ['I  U', 'i', 'Zoom in, out; the wheel does too, dragging moves', () => zoom(1.5)], ['', 'u', '', () => zoom(1 / 1.5)], ['J', 'j', 'All of the picture again', () => zoom(0)]],
  'What is checked': [['[  ]', '[', 'Previous or next area', () => area(-1)], ['', ']', '', () => area(1)], ['K', 'k', 'Next kind of animal alone', () => kind(1), () => kind(-1)], ['O', 'o', 'Only the one that is followed, or everyone', alone], ['R', 'r', 'Another pool: the next number', () => choose({ seed: state.run.seed % 9999 + 1 }), () => choose({ seed: Math.max(1, state.run.seed - 1) })]],
  Setup: [['S', 's', 'Next screen', () => variant('Screens', 1), () => variant('Screens', -1)], ['D', 'd', 'Time of day', () => setting('sky', 1), () => setting('sky', -1)], ['Y', 'y', 'Time of year', () => setting('season', 1), () => setting('season', -1)], ['A', 'a', 'Next steady air: clean, stale, cold, hot ...', () => variant('Steady air', 1), () => variant('Steady air', -1)], ['Q', 'q', 'Next changing air: clean to stale and back ...', () => variant('Changing air', 1), () => variant('Changing air', -1)], ['W', 'w', 'Wrap around the edges', () => adjust({ wrap: !value(state.run, 'wrap') })], ['E', 'e', 'From eggs, or full', () => adjust({ eggs: !value(state.run, 'eggs') })], ['Z', 'z', 'Clear variants: all as on the LED panel', reset]],
  Judge: [['C', 'c', 'Compare: keeps this as A and edits a copy, B', compare], ['V', 'v', 'Edit the other one of the two', swap], ['G', 'g', 'Good, or A is better', () => verdict(0)], ['H', 'h', 'Bad, or B is better', () => verdict(1)], ['Enter', 'Enter', 'Write a note', () => $('words').focus()], ['L', 'l', 'Copy the address of this moment', () => copyAddress()]],
  Lists: [['1 – 4', '1', 'Findings, events, animals, notes', () => tab(0)], ['', '2', '', () => tab(1)], ['', '3', '', () => tab(2)], ['', '4', '', () => tab(3)], ['5 – 7', '5', 'Areas, setup, variants', () => showSide('areas')], ['', '6', '', () => showSide('setup')], ['', '7', '', () => showSide('variants')], ['/', '/', 'Find an area or animal', () => { showSide('areas'); $('search').focus(); }], ['?', '?', 'These keys', () => keys()]]
}, ACTS = Object.fromEntries(Object.values(KEYS).flat().map(k => [k[1], k]));
const keys = () => { const d = $('keys'); if (d.open) { d.close(); return; } d.replaceChildren(el('h2', {}, 'Keys'), el('p', { class: 'empty', style: 'padding:0;text-align:left' }, 'With Shift, keys that go to the next one go back.'), el('div', { class: 'columns' }, ...Object.entries(KEYS).map(([group, l]) => el('section', {}, el('h2', {}, group), ...l.filter(k => k[0]).map(([shows, , what]) => el('div', { class: 'key' }, el('span', {}, ...shows.split(/ {2}/).map(s => el('kbd', {}, s))), what))))), el('button', { onclick: () => d.close() }, 'Close')); d.showModal(); };
async function copyAddress() { const url = location.href.split('#')[0] + addressNow(Math.floor(time())); try { await navigator.clipboard.writeText(url); $('progress').textContent = 'Address copied'; } catch { history.replaceState(null, '', addressNow(Math.floor(time()))); $('progress').textContent = 'It is in the address bar'; } }

function controls() {
  $('screen').onchange = e => adjust({ screen: e.target.value }); $('minutes').onchange = e => { state.minutes = +e.target.value; begin(state.run); }; $('seed').onchange = e => choose({ seed: e.target.value });
  $('search').oninput = e => { state.search = e.target.value.trim(); showTree(); }; $('leds').onclick = () => draw(true); $('smooth').onclick = () => draw(false); for (const k of ['trails', 'bones', 'names']) $(k).onclick = () => toggle(k);
  $('play').onclick = play; $('back').onclick = () => jump(-10); $('on').onclick = () => jump(10); $('compare').onclick = compare; $('bKeys').onclick = keys; $('clear').onclick = reset; $('oneClose').onclick = () => { state.follow = -1; showOne(); }; $('oneAlone').onclick = alone;
  line = new Timeline({ grip: $('grip'), labels: $('lanes'), line: $('line'), canvas: $('ticks'), hint: $('hint') }, { now: () => ({ watch: ahead?.watch, time: shown ? time() : 0, end: end() }), name, seek: t => seek(t), open: e => { lookAt(e.t, e.id); showOne(); } });
  for (const st of stages) { // a click follows an animal, dragging moves the picture in its room, the wheel makes it larger or smaller where the pointer is
    const f = st.frame.parentElement, place = e => { const r = st.frame.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let from = null, moved = false;
    f.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), st, ...place(e)); }, { passive: false });
    f.onpointerdown = e => { if (e.button) return; f.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY]; moved = false; };
    f.onpointermove = e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (!moved && Math.hypot(dx, dy) < 5) return; moved = true; f.classList.add('moving'); st.move(dx, dy); from = [e.clientX, e.clientY]; if (st !== stage) { stage.cx = st.cx; stage.cy = st.cy; } tracking = false; sync(); };
    f.onpointerup = f.onpointercancel = e => { f.classList.remove('moving'); if (from && !moved && e.type === 'pointerup') { if (st !== stage) edit(state.left ? 'B' : 'A'); else { state.follow = stage.at(...place(e)); tracking = true; showOne(); } } from = null; };
    f.ondblclick = () => zoom(0);
  }
  $('zoomIn').onclick = () => zoom(1.5); $('zoomOut').onclick = () => zoom(1 / 1.5); $('zoomFit').onclick = () => zoom(0);
  const keep = async () => { const c = shown.pool.creatures.find(c => c.id === state.follow), text = $('words').value.trim(); if ((text || state.verdict) && await post({ run: sides()[1], base: sides()[0], verdict: state.verdict, t: time(), who: c?.sp.id || '', text })) { $('words').value = state.verdict = ''; showButtons(); state.tab = 'notes'; showFound(); } };
  $('note').onsubmit = e => { e.preventDefault(); keep(); }; $('words').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); keep(); } }; $('words').onfocus = () => { state.playing = false; showButtons(); };
  addEventListener('keydown', e => {
    if ($('portraitGallery').open) return;
    if (e.ctrlKey || e.metaKey || e.altKey || $('keys').open && e.key !== '?') return; const typing = e.target.matches('textarea,input:not([type=range],[type=checkbox])'); if (e.key === 'Escape' && e.target !== document.body) { e.target.blur(); return; }
    if (typing || e.target.matches('select,[type=range]') && /^Arrow|^.$/.test(e.key) && !/^[?/]$/.test(e.key) || e.target.matches('button,[type=checkbox]') && (e.key === ' ' || e.key === 'Enter')) return;
    const k = ACTS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k) return; e.preventDefault(); (e.shiftKey && k[4] || k[3])();
  });
  // not at once: the floor is painted again, which takes a moment
  let settle = 0; new ResizeObserver(() => { clearTimeout(settle); settle = setTimeout(() => { for (const s of both()) s.layout(); }, 60); }).observe($('place')); addEventListener('hashchange', () => { const a = readAddress(); state.minutes = a.minutes; state.left = a.left && !!a.base; begin(a.run, a.t, a.base); });
}

function setupPortraits() {
  const dialog = $('portraitGallery'), grid = $('portraitGrid'), search = $('portraitSearch');
  const species = R.species.all().sort((a,b) => a.name.localeCompare(b.name));
  function filter() {
    const term = search.value.trim().toLowerCase();
    let count = 0;
    for (const tile of grid.children) {
      tile.hidden = !tile.dataset.search.includes(term);
      if (!tile.hidden) count++;
    }
    $('portraitCount').textContent = count + ' of ' + species.length + ' species · Card size and 4×';
  }
  function show() {
    if (!grid.children.length) for (const {id,name} of species) {
      const tile = el('figure', {}, el('div', {}, portrait(id), portrait(id)), el('figcaption', {}, name));
      tile.dataset.search = (name + ' ' + id).toLowerCase();
      grid.append(tile);
    }
    filter();
    dialog.showModal();
  }
  $('bPortraits').onclick = show;
  search.oninput = filter;
  $('portraitLight').onclick = e => pressed(e.currentTarget,grid.classList.toggle('light'));
  if (new URLSearchParams(location.search).has('portraits')) show();
}

async function start() {
  await loadEngine(); const a = readAddress(); if (a.sheet) { sheet(a.run); return; }
  stages = ['cellA', 'cellB'].map(id => { const [view, marks] = $(id).querySelectorAll('canvas'); return new Stage($(id).querySelector('.room'), $(id).querySelector('.frame'), view, marks); }); state.left = a.left && !!a.base; state.minutes = a.minutes; controls(); begin(a.run, a.t, a.base); post();
  setupPortraits();
  window.qa = { state, time, get shown() { return shown; }, get ahead() { return ahead; } }; requestAnimationFrame(t => { last = t; frame(t); });
}
start();
