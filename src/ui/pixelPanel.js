// The "Picture" section: how much of the pool is shown, the panel's size, LEDs and how fine the smooth picture is. The names and meanings are those of the
// LED panel (src/app/panelFields.js).
import { $, pressed, fillSelect } from './dom.js';
import { clamp } from '../core/math.js';
import { SHARP } from '../app/hash.js';

export function createPixelPanel(app) {
  let editing = false; const box = $('pxBox'), W = $('pW'), H = $('pH'), preset = $('pPreset'), px = () => app.settings.pixels;
  fillSelect($('pSharp'), SHARP.map(([v, name]) => [String(v), name]));
  const toggle = (on = !px().on) => { app.setPixels({ on }); };
  const size = (i, d) => { const v = Math.round(+i.value); return v > 0 ? clamp(v, 8, 512) : d; }, apply = () => { editing = false; app.setPixels({ cols: size(W, px().cols), rows: size(H, px().rows), fit: false }); };
  $('bLeds').onclick = () => toggle(true); $('bSmooth').onclick = () => toggle(false); $('pApply').onclick = apply; 
  preset.onchange = () => {
    const v = preset.value; if (v === 'custom') { editing = true; $('pLedRow').hidden = true; $('pSize').hidden = false; W.focus(); W.select(); return; } editing = false;
    if (v === 'fit') app.setPixels({ fit: true, cols: clamp(px().cols, 16, 256) }); else { const [cols, rows] = v.split('x').map(Number); app.setPixels({ fit: false, cols, rows }); }
  };
  for (const i of [W, H]) { i.onfocus = () => { editing = true; }; i.oninput = () => { editing = true; preset.value = 'custom'; }; i.onkeydown = e => { if (e.key === 'Enter') apply(); }; }
  for (const [id, key] of [['pMargin', 'margin'], ['pFloor', 'floor'], ['pFill', 'fill'], ['pGap', 'gap']]) $(id).oninput = e => app.setPixels({ [key]: +e.target.value / 100 });
  $('pLed').oninput = e => app.setPixels({ led: +e.target.value });
  $('pView').oninput = e => app.setPixels({ view: +e.target.value }); $('pAuto').onclick = () => app.setPixels({ view: 0 }); $('pDevice').onclick = () => { box.open = true; editing = false; app.asPanel(); };
  $('pCrowd').oninput = e => { $('oCrowd').textContent = e.target.value + '%'; }; $('pCrowd').onchange = e => app.setCrowd(e.target.value / 100);
  $('pShape').onchange = e => app.setPixels({ shape: e.target.value }); $('pSharp').onchange = e => app.setPixels({ sharp: +e.target.value }); $('pWrap').onchange = e => app.setPixels({ wrap: e.target.checked }); $('pVivid').onchange = e => app.setPixels({ vivid: e.target.checked }); $('pGlide').onchange = e => app.setPixels({ glide: e.target.checked });
  app.on('change', () => {
    const p = px(), live = app.view.panel, key = p.fit ? 'fit' : p.cols + 'x' + p.rows, pc = v => Math.round(v * 100);
    pressed($('bLeds'), p.on); pressed($('bSmooth'), !p.on); $('oPx').textContent = p.on ? `${live.cols} × ${live.rows} LEDs` : 'smooth';
    if (!editing) { preset.value = [...preset.options].some(o => o.value === key) ? key : 'custom'; W.value = p.cols; H.value = p.fit ? live.rows : p.rows; $('pSize').hidden = preset.value !== 'custom'; }
    $('pLedRow').hidden = !p.on || preset.value !== 'fit'; const led = Math.round(live.s / app.view.dpr); $('pLed').value = p.led || led; $('oLed').textContent = `${led} px`;
    $('pView').value = p.view || app.view.across; $('oView').textContent = Math.round(p.view || app.view.across) + (p.view ? '' : ' (fits)'); pressed($('pAuto'), !p.view); for (const [id, key] of [['Margin', 'margin'], ['Crowd', 'crowd'], ['Floor', 'floor']]) { $('p' + id).value = pc(p[key]); $('o' + id).textContent = pc(p[key]) + '%'; } $('pFill').value = pc(p.fill); $('oFill').textContent = pc(p.fill) + '%'; $('pGap').value = pc(p.gap); $('oGap').textContent = pc(p.gap) + '%';
    $('pGap').disabled = p.shape === 'plain'; $('pShape').value = p.shape; $('pSharp').value = String(p.sharp); $('pSharpRow').hidden = p.on; $('pVivid').checked = p.vivid; $('pGlide').checked = !!p.glide; $('pWrap').checked = !!p.wrap;
  });
  return { toggle };
}
