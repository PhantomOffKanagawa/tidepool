// The main panel: area, feeding, air, growth and statistics.
import { $, pressed, fillSelect, el } from './dom.js';
import { registries } from '../engine/registries.js';
import { LIFE, SEASONS, SKIES } from '../app/hash.js';
import { GUEST_TIMES, NAME_TIMES } from '../app/panelFields.js';
import { panelSettings } from '../app/app.js';
import { noGpu, setNoGpu } from '../render/canvas.js';

export function createHud(app) {
  const hud = $('hud'), show = $('bShow'), AIR = [['co2', 'iCo2', 'oCo2', v => Math.round(v) + ' ppm'], ['temp', 'iTemp', 'oTemp', v => v.toFixed(1) + ' °C'], ['hum', 'iHum', 'oHum', v => Math.round(v) + ' %'], ['pm', 'iPm', 'oPm', v => Math.round(v) + ' µg/m³']];
  const isHidden = () => app.settings.hud === null ? app.view.vw < 440 || app.view.vh < 340 : !app.settings.hud;
  const toggle = on => app.set({ hud: on ?? isHidden() });
  // the show button fades while the pointer is still, so a display stays clean
  let idle = 0; const wake = () => { show.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => show.classList.add('idle'), 2500); }; addEventListener('pointermove', wake); addEventListener('pointerdown', wake); if (app.settings.hud === false) show.classList.add('idle'); else wake(); /* opened with nohud in the address: nothing shows until the pointer moves */

  $('sTheme').onchange = e => app.setArea(e.target.value); $('bHide').onclick = () => { toggle(false); show.focus(); }; show.onclick = () => toggle(true);
  $('bFood').onclick = () => app.feed(); $('bGuest').onclick = () => { app.pool.callGuest(); guest(); };
  function guest() { const g = app.pool.guestHere(), b = $('bGuest'); b.disabled = !!g; b.firstChild.data = g ? `${g.sp.name} is here` : 'Call a guest'; } $('bAdd').onclick = () => app.pool.spawnGroup($('sAdd').value, { from: 'edge' });
  $('bBones').onclick = () => app.set({ bones: !app.settings.bones }); $('bGpu').onclick = () => setNoGpu(!noGpu); pressed($('bGpu'), noGpu); document.documentElement.classList.toggle('nogpu', noGpu); $('bPause').onclick = () => app.setPaused(!app.paused);
  $('bDemo').onclick = () => app.setDemo(!app.pool.demo); $('bRead').onclick = () => app.set({ readings: !app.settings.readings }); $('sLife').onchange = e => app.setLife(+e.target.value);
  $('sSky').onchange = e => app.setSky(e.target.value); $('bName').onclick = () => app.pool.nameOne(); $('sNameFor').oninput = e => app.setNameFor(+e.target.value); $('sNames').onchange = e => app.setNames(e.target.value); $('sGuests').onchange = e => app.setGuests(e.target.value); $('sSeason').onchange = e => app.setSeason(e.target.value);
  $('gEggs').onchange = e => app.set({ eggs: e.target.checked }); $('gFps').onchange = e => app.set({ fps: e.target.checked });
  app.on('rate', () => { const r = app.rate; if (app.settings.fps) $('rate').textContent = `${Math.round(r.fps)} fps · ${r.ms < 10 ? r.ms.toFixed(1) : Math.round(r.ms)} ms · ${r.cols}×${r.rows}`; }); $('bEggs').onclick = () => app.restart('eggs'); $('bFull').onclick = () => app.restart('full');
  for (const [key, input] of AIR) $(input).oninput = e => app.setAir({ [key]: +e.target.value });

  function syncAir() { for (const [key, i, o, fmt] of AIR) { const v = app.pool.airTarget[key]; $(i).value = v; $(o).textContent = fmt(v); if (key === 'co2') $(o).className = $('oAir').className = v > 1400 ? 'bad' : v > 800 ? 'warn' : ''; } const T = app.pool.airTarget; $('oAir').textContent = `${Math.round(T.co2)} ppm, ${Math.round(T.temp)} °C` + (T.pm > 35 ? ', dusty' : ''); }
  function sync() {
    const s = app.settings, hide = isHidden(); hud.classList.toggle('hide', hide); show.classList.toggle('on', hide);
    fillSelect($('sTheme'), registries.areas.options(), s.area); fillSelect($('sAdd'), registries.species.options());
    pressed($('bBones'), s.bones); pressed($('bPause'), app.paused); $('bPause').setAttribute('aria-label', app.paused ? 'Play' : 'Pause'); pressed($('bDemo'), app.pool.demo); pressed($('bRead'), s.readings); fillSelect($('sLife'), LIFE.map(([, name], i) => [String(i), name]), String(s.life)); $('gEggs').checked = s.eggs; $('gFps').checked = !!s.fps; $('rate').hidden = !s.fps; syncAir(); fillSelect($('sSky'), SKIES, app.pool.sky); { const v = s.nameFor || panelSettings().nameFor || 15; $('sNameFor').value = v; $('oNameFor').textContent = v + ' s'; } fillSelect($('sNames'), [['', 'As on the LED panel'], ...NAME_TIMES], s.names || ''); fillSelect($('sGuests'), [['', 'As on the LED panel'], ...GUEST_TIMES], s.guests || ''); fillSelect($('sSeason'), SEASONS, app.pool.season);
  }
  function stats() {
    const w = app.pool, c = w.counts(), rows = Object.keys({ ...w.residents(), ...c }).map(id => [registries.species.find(id)?.name || id, c[id] || 0]);
    $('oAnimals').textContent = Object.values(c).reduce((a, b) => a + b, 0); $('stats').replaceChildren(...[...rows, null, ['Eggs', w.eggs.length], ['Food', w.foods.length], ['Hatched', w.stats.births], ['Eaten', w.stats.eaten]].flatMap(row => { if (!row) return el('hr'); const [k, v] = row; return [el('span', { class: v ? '' : 'none' }, k + ' ', el('b', {}, String(v))), ' ']; }));
  }
  setInterval(() => { if (!isHidden()) { stats(); guest(); if (app.pool.demo) syncAir(); } }, 250);
  const step = by => { const l = registries.areas.ids(); app.setArea(l[(l.indexOf(app.settings.area) + by + l.length) % l.length]); };
  app.on('change', sync); app.on('layout', sync); return { sync, toggle, step };
}
