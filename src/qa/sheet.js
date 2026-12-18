// One picture to judge the looks by: six moments, half a second apart, as LEDs and smooth. With an animal: that one alone, the smooth row close up.
import { registries as R } from '../engine/registries.js';
import { offscreen } from '../render/canvas.js';
import { el } from '../ui/dom.js';
import { makePool, TICK } from './run.js';
import { describe, screenOf } from './settings.js';
import { Stage } from './stage.js';

const SIZE = 248, MOMENTS = 6;
export function sheet(run) {
  const pool = makePool({ ...run, count: 1 }), screen = screenOf(run), box = { clientWidth: SIZE + 32, clientHeight: SIZE + 32 }, stages = [true, false].map(leds => { const s = new Stage(box, el('div'), offscreen()[0], offscreen()[0]); s.leds = leds; s.trails = false; return s; });
  const [cv, c] = offscreen(MOMENTS * (SIZE + 10) + 10, 3 * (SIZE + 26) + 70); document.body.className = 'sheet'; document.body.replaceChildren(cv); c.fillStyle = '#0e1012'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#e8eaed'; c.font = '600 20px system-ui,sans-serif';
  const sp = run.animal && R.species.get(run.animal), one = () => pool.creatures[0]; c.fillText(`${sp ? sp.name + ' in ' : ''}${R.areas.get(run.area).name}`, 12, 30); c.font = '14px system-ui,sans-serif'; c.fillStyle = '#9aa3ad';
  c.fillText(`${describe(run)}, ${screen.view} units across${sp ? `; ${Math.round(one()?.len || 0)} units long = ${((one()?.len || 0) / screen.view * Math.min(screen.cols, screen.rows)).toFixed(1)} LEDs` : ''}`, 12, 50);
  const step = n => { for (let i = 0; i < n; i++) pool.step(TICK); }; step(sp ? 90 : 600);
  if (sp) { for (let i = 0; i < 1800 && !(one() && one().x > pool.w * .25 && one().x < pool.w * .75 && one().y > pool.h * .25 && one().y < pool.h * .75); i++) step(1); }
  for (let m = 0; m < MOMENTS; m++) {
    const x = 10 + m * (SIZE + 10); stages.forEach((s, row) => { s.show(pool, screen, !!sp); s.draw(-1); const [w, h] = s.size; c.drawImage(s.view.canvas, x + (SIZE - w) / 2, 70 + row * (SIZE + 26) + (SIZE - h) / 2, w, h); });
    const a = one(), y = 70 + 2 * (SIZE + 26); // close up: around the animal, or around the first one in view
    const near = sp ? a : pool.creatures.filter(q => q.alive && q.x > 0 && q.y > 0 && q.x < pool.w && q.y < pool.h).sort((p, q) => q.len - p.len)[m % 3]; if (near) close(stages[1], near, x, y);
    c.fillStyle = '#9aa3ad'; c.fillText(`${(m * .5).toFixed(1)} s`, x, 70 + SIZE + 16); if (near) c.fillText(near.sp.name, x, y + SIZE + 16); step(15);
  }
  function close(s, a, x, y) {
    const across = Math.min(pool.w, pool.h, Math.max(30, a.len * 1.7)), [big, g] = offscreen(SIZE * 2, SIZE * 2), clamped = (v, size) => Math.max(0, Math.min(size - across, v - across / 2)); s.close(g, clamped(a.x, pool.w), clamped(a.y, pool.h), across, SIZE * 2); c.drawImage(big, x, y, SIZE, SIZE);
  }
}
