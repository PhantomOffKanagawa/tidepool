// The built pool page (site/dist/index.html: the repository's own page, wrapped by build.mjs) in a headless Chrome at phone and desktop
// size: its controls are really styled. The panel is positioned with its own background; the area select, the LEDs and Smooth tabs, the
// Feed button and the four rows (Animals, Air and season, Picture, More) have the page's styles, not the browser's, and sensible boxes;
// the hide button hides the panel and brings out the one that shows it again. It fails when the page was built with another stylesheet
// (which happened once). `POOL_PAGE=<file>` checks another copy of the page, to prove that. Skipped without Chrome or before the build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { browserPath, chrome } from './phone.mjs';

const file = process.env.POOL_PAGE || fileURLToPath(new URL('../dist/index.html', import.meta.url)), url = pathToFileURL(file).href;
const skip = !browserPath() ? 'no Chrome (set CHROME_PATH)' : !existsSync(file) ? 'build the site first: node site/build.mjs' : false;
const wait = ms => new Promise(r => setTimeout(r, ms));

const LOOK = `(()=>{const $=s=>document.querySelector(s),cs=e=>getComputedStyle(e),box=e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]};
  const bad=[],hud=$('#hud');if(!hud)return['no #hud'];
  const h=cs(hud),[x,y,w,ht]=box(hud);
  if(h.position!=='fixed')bad.push('the panel is not fixed but '+h.position);
  if(/rgba\\(0, 0, 0, 0\\)|transparent/.test(h.backgroundColor))bad.push('the panel has no background');
  if(parseFloat(h.borderTopLeftRadius)<4)bad.push('the panel has square corners');
  if(w<240||ht<120||x<-1||y<-1||x+w>innerWidth+1||y+ht>innerHeight+1)bad.push('the panel box is '+[x,y,w,ht].join(' '));
  const ctl=[['#sTheme','the area select'],['#bLeds','the LEDs tab'],['#bSmooth','the Smooth tab'],['#bFood','the Feed button'],['#bHide','the hide button']];
  for(const [s,n] of ctl){const e=$(s);if(!e){bad.push('no '+n);continue}const c=cs(e),[,,bw,bh]=box(e);
    if(bh<22||bh>60||bw<20||bw>w)bad.push(n+' box is '+bw+' x '+bh);
    if(e.closest('.tabs')){if(parseFloat(c.borderTopWidth)>0||!/rgba\\(0, 0, 0, 0\\)/.test(c.backgroundColor))bad.push(n+' keeps the browser\\'s button look, not a tab')}else if(e.tagName==='BUTTON'&&parseFloat(c.borderTopLeftRadius)<3)bad.push(n+' has the browser\\'s square corners');
    if(e.tagName==='BUTTON'&&c.cursor!=='pointer')bad.push(n+' has no pointer cursor');}
  const sel=$('#sTheme');if(sel&&cs(sel).appearance!=='none'&&parseFloat(cs(sel).borderTopLeftRadius)<3)bad.push('the area select has the browser\\'s look');
  const rows=[...hud.querySelectorAll(':scope > details > summary')];if(rows.length!==4)bad.push(rows.length+' rows, not 4');
  for(const r of rows){const c=cs(r),[,,rw,rh]=box(r);if(c.display==='list-item')bad.push('the row '+r.textContent.trim()+' keeps the browser\\'s marker');if(rh<24||rh>64||rw<w*.7)bad.push('the row '+r.textContent.trim()+' box is '+rw+' x '+rh);
    if(c.cursor!=='pointer')bad.push('the row '+r.textContent.trim()+' has no pointer cursor');}
  return bad})()`;

test('the pool page\'s controls are styled, at phone and desktop size, and hide', { skip, timeout: 300000 }, async () => {
  const page = await chrome(), bad = [];
  try {
    for (const [w, h, mobile] of [[390, 844, true], [1440, 900, false]]) {
      await page.size(w, h, mobile); await page.open(url, 3);
      for (const b of await page.eval(LOOK)) bad.push(`${w}x${h}: ${b}`);
      const hid = await page.eval(`(async()=>{const hud=document.getElementById('hud'),b=document.getElementById('bHide'),s=document.getElementById('bShow');if(!b||!s)return 'no hide or show button';b.click();await new Promise(r=>setTimeout(r,400));
        const gone=getComputedStyle(hud).visibility==='hidden'||+getComputedStyle(hud).opacity<.05||getComputedStyle(hud).display==='none',shown=getComputedStyle(s).display!=='none'&&s.getBoundingClientRect().width>=20;
        if(!gone)return 'the hide button left the panel showing';if(!shown)return 'after hiding, no button to show the panel again';s.click();await new Promise(r=>setTimeout(r,400));return getComputedStyle(hud).visibility==='hidden'?'the show button did not bring the panel back':''})()`);
      if (hid) bad.push(`${w}x${h}: ${hid}`);
    }
  } finally { await page.close(); }
  await wait(0);
  assert.deepEqual(bad, []);
});
