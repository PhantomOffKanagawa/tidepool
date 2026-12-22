// The welcome page on phones, in a headless Chrome (CHROME_PATH or a usual place; skipped without one, or before the site is built):
// nothing is wider than the screen at 360, 390 and 416 px at any of 20 places down the page, measured both with the page's guard
// against sideways overflow and without it (so that a cause is found, not only hidden); and the drawing's pinned stage stays at the
// top of the screen while touch scrolls through it and the screen's height changes as an address bar would; and while the lit panel
// holds still at the end of that stretch (the plateau), every control under it is the top element at its own center and a finger
// dragging a slider changes its value (the spacer after the stage, once positioned, lay over them all and took every touch). Sideways overflow on a
// phone widens the layout viewport (fixed things only follow it, so they are not counted) and so makes it taller too: the pinned stage then sat above the screen, under the browser's bar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { browserPath, chrome } from './phone.mjs';

const file = fileURLToPath(new URL('../dist/welcome/index.html', import.meta.url)), url = pathToFileURL(file).href;
const skip = !browserPath() ? 'no Chrome (set CHROME_PATH)' : !existsSync(file) ? 'build the site first: node site/build.mjs' : false;
const wait = ms => new Promise(r => setTimeout(r, ms));
const UNGUARD = `(()=>{const s=document.createElement('style');s.id='unguard';s.textContent='html,body{overflow-x:visible!important}';document.head.append(s);return 1})()`;
const WIDE = `(()=>{document.documentElement.dataset.still=1;const fixedIn=e=>{for(;e;e=e.parentElement)if(getComputedStyle(e).position==='fixed')return true;return false};const W=document.documentElement.clientWidth,o=[];for(const e of document.querySelectorAll('body *')){const r=e.getBoundingClientRect();if(r.width&&r.height&&(r.right>W+.5||r.left<-.5)&&!fixedIn(e))o.push((e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+[...e.classList].join('.'))+' '+Math.round(r.left)+'..'+Math.round(r.right))}
  return {W,sw:document.documentElement.scrollWidth,vv:Math.round(visualViewport.offsetTop),out:o.slice(0,6)}})()`;

test('nothing is wider than a phone, anywhere down the page', { skip, timeout: 600000 }, async () => {
  const page = await chrome(), bad = [];
  try {
    for (const w of [360, 390, 416]) for (const guard of [true, false]) {
      await page.size(w, 800); await page.open(url, 3); if (!guard) await page.eval(UNGUARD);
      const H = await page.eval('document.documentElement.scrollHeight - innerHeight');
      for (let i = 0; i < 20; i++) {
        await page.eval(`scrollTo({top:${Math.round(H * i / 19)},behavior:'instant'})`); await wait(150);
        const m = await page.eval(WIDE); if (m.sw > m.W || m.out.length) bad.push(`${w} px${guard ? '' : ' (no guard)'}, place ${i}: page ${m.sw} wide on a ${m.W} screen ${m.out.join(', ')}`);
      }
    }
  } finally { await page.close(); }
  assert.deepEqual(bad, []);
});

test('the drawing stays pinned at the top while a finger scrolls and the screen height changes', { skip, timeout: 600000 }, async () => {
  const page = await chrome(), bad = [];
  try {
    await page.size(390, 844); await page.open(url, 3);
    for (let i = 0; i < 12; i++) {
      if (i % 2) await page.size(390, i % 4 === 1 ? 788 : 844); // the address bar slides away and back
      await page.swipe(200, 640, 300); await wait(1300);
      const m = await page.eval(`(()=>{const b=document.getElementById('build').getBoundingClientRect(),s=document.getElementById('stage').getBoundingClientRect(),v=visualViewport;return{pinned:b.top<-2&&b.bottom>s.height+2,top:Math.round(s.top-v.offsetTop),vv:v.offsetTop}})()`);
      if (m.pinned && m.top !== 0) bad.push(`swipe ${i}: the pinned drawing is at ${m.top} px on screen`);
      if (m.vv) bad.push(`swipe ${i}: the screen shows the page from ${m.vv} px below the layout's top`);
    }
  } finally { await page.close(); }
  assert.deepEqual(bad, []);
});

const CONTROLS = `(()=>{const d=e=>e?(e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+[...e.classList].join('.')):'nothing';
  const els=[...document.querySelectorAll('#stage [role=slider], #stage button, #stage [role=tab], .frame-arrow')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&r.top>=0&&r.bottom<=innerHeight&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>.5});
  return {n:els.length,sliders:els.filter(e=>e.getAttribute('role')==='slider').length,covered:els.flatMap(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return t===e||e.contains(t)?[]:[d(e)+' is under '+d(t)]})}})()`;
const AT = f => `(async()=>{document.documentElement.dataset.still=1;const b=document.getElementById('build'),R=b.querySelector('.run'),pl=R.querySelector('.plateau').offsetHeight,run=R.offsetHeight-pl;scrollTo({top:b.offsetTop+run+${f}*pl,behavior:'instant'});await new Promise(r=>setTimeout(r,700));return pl})()`;

test('under the lit panel every control takes touches, all through the plateau', { skip, timeout: 600000 }, async () => {
  const page = await chrome(), bad = [];
  try {
    for (const [w, h] of [[390, 844], [360, 640], [412, 915]]) {
      await page.size(w, h); await page.open(url, 3);
      for (const f of [0, .25, .5, .75, .98]) {
        const pl = await page.eval(AT(f)); if (!(pl > 0)) bad.push(`${w}x${h}: no plateau`);
        const m = await page.eval(CONTROLS);
        if (m.sliders < 1) bad.push(`${w}x${h} at ${f}: no slider on screen`);
        for (const c of m.covered) bad.push(`${w}x${h} at ${f}: ${c}`);
      }
      await page.eval(AT(.5));
      const before = await page.eval(`(()=>{const all=[...document.querySelectorAll('#stage [role=slider]')],s=all.find(e=>{const r=e.getBoundingClientRect();return r.width&&r.top>0&&r.bottom<innerHeight});const r=s.getBoundingClientRect();return {k:all.indexOf(s),name:s.getAttribute('aria-label'),v:s.getAttribute('aria-valuenow'),x:r.left+r.width*.2,x1:r.left+r.width*.85,y:r.top+r.height/2}})()`);
      await page.drag(before.x, before.y, before.x1); await wait(300);
      const after = await page.eval(`document.querySelectorAll('#stage [role=slider]')[${before.k}].getAttribute('aria-valuenow')`);
      if (after === before.v) bad.push(`${w}x${h}: dragging the ${before.name} slider left it at ${before.v}`);
    }
  } finally { await page.close(); }
  assert.deepEqual(bad, []);
});

test('The Tidepool card keeps the introduction readable beside the preview or stacks it below the title', { skip }, async () => {
  const page = await chrome();
  try {
    await page.size(1024, 905, false);
    await page.open(url + '#studio', 1);
    for (const width of [360, 700, 761, 838, 861, 900, 1024, 1280, 1600]) {
      await page.size(width, 905, false);
      const layout = await page.eval(`(() => {
        const box = selector => document.querySelector('#studio ' + selector).getBoundingClientRect();
        const copy = box('.studio-copy'), frame = box('iframe'), title = box('h2');
        return { text: copy.width, card: frame.width, right: frame.right, left: frame.left,
          clear: title.bottom <= copy.top && (copy.right <= frame.left || copy.bottom <= frame.top) };
      })()`);
      const message = width + 'px: ' + JSON.stringify(layout);
      assert.ok(layout.text >= 280 && layout.card >= 280, message);
      assert.ok(layout.clear && layout.left >= 0 && layout.right <= width, message);
    }
  } finally { await page.close(); }
});

test('The Tidepool card paints the preview canvas the same color as the rounded card', { skip }, async () => {
  const page = await chrome();
  try {
    await page.size(380, 540, false);
    await page.open(new URL('../studio/index.html', url).href, 1);
    const colors = await page.eval(`(() => {
      const card = document.querySelector('tidepool-studio').shadowRoot.querySelector('ha-card');
      return [document.documentElement, card].map(el => getComputedStyle(el).backgroundColor);
    })()`);
    assert.notEqual(colors[0], 'rgba(0, 0, 0, 0)');
    assert.equal(colors[0], colors[1]);
  } finally { await page.close(); }
});

test('Welcome feed hint fits between the install link and area button', { skip }, async () => {
  const page = await chrome();
  try {
    await page.size(875, 905, false);
    await page.open(url, 1);
    for (const width of [875, 838, 761, 900, 1024, 1280]) {
      await page.size(width, 905, false);
      await wait(100);
      const layout = await page.eval(`(() => {
        const rect = s => document.querySelector(s).getBoundingClientRect();
        const hint = rect('.hero .slot .hint');
        return { visible: hint.width > 0, height: hint.height,
          left: hint.left - rect('.hero .cta a:last-of-type').right,
          right: rect('#nextArea').left - hint.right };
      })()`);
      const message = width + 'px ' + JSON.stringify(layout);
      if (width >= 900) assert.ok(layout.visible, message);
      if (layout.visible) assert.ok(layout.left >= 16 && layout.right >= 11 && layout.height <= 40, message);
    }
  } finally { await page.close(); }
});
