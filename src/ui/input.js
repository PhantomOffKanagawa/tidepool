// Pointer, keyboard, window size, and readings sent by a parent page.
import { $, el } from './dom.js';
import { readHash } from '../app/hash.js';
export function createInput(app, { hud, pixels }) {
  const view = $('view'); let at = null, down = null, timer = 0;
  view.onpointerdown = e => { down = [e.clientX, e.clientY]; }; view.onpointermove = e => { at = [e.clientX, e.clientY]; }; view.onpointercancel = () => { down = null; };
  view.onpointerup = e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) app.world.feed(...app.view.toWorld(e.clientX, e.clientY)); down = null; };
  const KEYS = {
    f: ['Feed, where the pointer is', () => at ? app.world.feed(...app.view.toWorld(...at)) : app.feed()], g: ['Call a rare guest', () => app.pool.callGuest()], i: ['Name an animal: outlines one and shows what it is', () => app.pool.nameOne()], ' ': ['Pause or play', () => app.setPaused(!app.paused)], x: ['LEDs or smooth', () => pixels.toggle()], h: ['Only the pool, or the controls too', () => hud.toggle()], '[': ['Previous area', () => hud.step(-1)], ']': ['Next area', () => hud.step(1)],
    r: ['Readings of the air in the picture', () => app.set({ readings: !app.settings.readings })], d: ['Play a day in a room', () => app.setDemo(!app.pool.demo)], b: ['Skeletons', () => app.set({ bones: !app.settings.bones })], '?': ['This list', () => keys()]
  };
  const box = $('keys'), keys = () => { if (box.open) { box.close(); return; } box.replaceChildren(el('h2', {}, 'Keys'), ...Object.entries(KEYS).map(([k, [what]]) => el('div', {}, el('kbd', {}, k === ' ' ? 'Space' : k.toUpperCase()), what)), el('p', { class: 'note' }, 'A click in the water drops food.'), el('button', { onclick: () => box.close() }, 'Close')); box.showModal(); }; $('bKeys').onclick = keys;
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (box.open && e.key !== '?') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox' || (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter'))) return;
    const k = KEYS[e.key.toLowerCase()]; if (k) { e.preventDefault(); k[1](); }
  });
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => app.relayout(), 150); });
  addEventListener('hashchange', () => {
    const s = readHash(); app.setLife(s.life); app.pool.demo = s.demo; app.pool.sky = s.sky; app.pool.season = s.season; app.setGuests(s.guests, false); app.setNames(s.names, false); app.setNameFor(s.nameFor, false); Object.assign(app.pool.airTarget, s.air); Object.assign(app.settings, s); app.setArea(s.area); app.setCrowd(s.pixels.crowd);
    app.relayout(); app.changed();
  });
  window.livePool = { setAir: o => app.setAir(o), get air() { return { ...app.pool.air }; } };
  addEventListener('message', e => { const d = e.data; if (d && typeof d === 'object' && (d.type === 'air' || 'co2' in d || 'temperature' in d || 'humidity' in d || 'pm25' in d)) app.setAir(d); });
}
