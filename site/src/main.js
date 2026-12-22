// The page: a live pool behind the title, the exploded drawing that comes together as one scrolls, and the overview.
import { t, th } from './text.js';
import { Live, loadEngine, areas, PANEL } from './pools.js';
import { Hero } from './hero.js';
import { Blueprint } from './blueprint.js';
import { roomPanel, fitEnds, room, READINGS } from './air.js';

// The areas that read well behind the hero's words at phone and desktop size.
const HERO_AREAS = ['river', 'pond', 'reef', 'lagoon', 'kelp', 'ancient', 'deepsea', 'midnight', 'neon', 'ink', 'abyss']; // not Mangrove creek (a bright olive field under the words) nor Arctic ice (a white block of ice behind the lede)
const PANEL_AREA = 'pond';
const $ = id => document.getElementById(id), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const build = $('build'), steps = [...document.querySelectorAll('[data-from]')], parts = [...document.querySelectorAll('.parts li')], list = document.querySelector('.parts');

/** On a picture of the pool: a click or a tap feeds there, a right click or a touch held still for half a second scares there, a touch that
 * moves is a scroll and does nothing. The menu of a right click or a long press is kept away only here. at(x, y, scare) gets CSS pixels. */
function feeds(el, at, live = () => true, self = false) {
  let down = null, hold = 0;
  const here = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, off = () => { clearTimeout(hold); down = null; };
  el.addEventListener('pointerdown', e => {
    off(); if (!e.isPrimary || (self && e.target !== el)) return;
    if (e.button === 2) { at(...here(e), true); return; }
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (e.pointerType !== 'mouse') { const p = here(e); hold = setTimeout(() => { if (down) { down = null; at(...p, true); } }, 500); }
  });
  el.addEventListener('pointermove', e => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) off(); });
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerup', e => { const d = down; off(); if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 500) return; at(...here(e), false); });
  el.addEventListener('contextmenu', e => { if (live() && (!self || e.target === el)) e.preventDefault(); });
  if (!self) { el.style.cursor = 'pointer'; el.style.webkitTouchCallout = 'none'; el.style.userSelect = 'none'; }
}
if (matchMedia('(pointer: coarse)').matches) for (const h of document.querySelectorAll('.verb')) h.textContent = h.closest('.hero-note') ? t('hero.hint.touch') : t('feed.hint.touch');
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), span = (q, a, b) => ease((q - a) / (b - a));
/** What the side shows at q: every change follows the scroll position, both ways, and nothing changes the layout (the parts and the
 *  areas with the air share one box of fixed size and cross-fade). */
function place(q) {
  for (const s of steps) { const o = Math.min(span(q, +s.dataset.from - .015, +s.dataset.from + .015), 1 - span(q, +s.dataset.to - .015, +s.dataset.to + .015)); show(s, o); }
  show(list, 1 - span(q, .73, .79)); show($('room'), span(q, .78, .84));
  for (const l of parts) l.classList.toggle('off', l.dataset.group !== (q < .25 ? 'back' : 'front'));
}
function show(el, o) { el.style.opacity = o.toFixed(3); const on = o > .02; if (el.inert === on) el.inert = !on; el.style.visibility = on ? '' : 'hidden'; el.setAttribute('aria-hidden', String(o < .5)); }

/** How far the reader is through the drawing's section, 0..1, from the scroll position only. Assembled when motion is to be reduced. */
function progress() {
  if (reduce) return 1; const r = build.getBoundingClientRect(), run = drawn();
  return run > 0 ? Math.max(0, Math.min(1, -r.top / run)) : 1;
}
/** How much of the pinned stretch the drawing takes: all of it but the plateau at its end, where the lit panel stays put (its cards and tabs
 *  in use) so that a flick comes to rest there rather than beyond it. */
function drawn() {
  const r = build.querySelector('.run'); return r.offsetHeight - (r.querySelector('.plateau')?.offsetHeight || 0);
}

/** The hero's corner control: the area's name, the rare guest that is visiting, and a press for the next area. The water fades to dark
 *  and back (no flash, nothing moves); the label follows the guest as it comes and goes. */
function nextArea(hero, top, wake) {
  const b = $('nextArea'), where = document.querySelector('.hero .slot .where'), names = new Map(areas().map(a => [a.id, a.name]));
  const label = () => { const n = names.get(hero.area) ?? hero.area; if (where.textContent !== n) { where.textContent = n; b.setAttribute('aria-label', t('hero.another.now', { area: n })); } };
  // The slot left of the button shows the area's name for a moment after a change, and while the button is pointed at or focused.
  const note = b.closest('.hero-note'); let shown = 0, over = false; const naming = () => note.classList.toggle('naming', over || shown > 0);
  const tell = () => { clearTimeout(shown); shown = setTimeout(() => { shown = 0; naming(); }, 2500); naming(); };
  for (const [ev, on] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]]) b.addEventListener(ev, () => { over = on; naming(); });
  label(); setInterval(label, 1000);
  const fade = (to, ms) => new Promise(done => { const from = dim, t0 = performance.now(); fading = true; const go = now => { const k = Math.min(1, (now - t0) / ms); dim = from + (to - from) * k * k * (3 - 2 * k); wake(); if (k < 1) requestAnimationFrame(go); else { fading = false; done(); } }; requestAnimationFrame(go); });
  let busyNow = false;
  b.addEventListener('click', async () => {
    if (busyNow) return; busyNow = true; b.classList.remove('turning'); void b.offsetWidth; b.classList.add('turning');
    const next = HERO_AREAS[(HERO_AREAS.indexOf(hero.area) + 1) % HERO_AREAS.length];
    await fade(0, 320); hero.setArea(next); top.draw(); label(); tell(); await fade(1, 520); busyNow = false;
  });
}

// An anchor jump can race the initial habitat layout, scroll restoration and
// the auto-glide over the drawing. Keep the target aligned until the first input.
let alignStudio = location.hash === '#studio';
function positionStudio() {
  if (!alignStudio || location.hash !== '#studio') return;
  const {top, height} = $('studio').getBoundingClientRect();
  const inset = height > innerHeight ? 24 : (innerHeight - height) / 2;
  if (Math.abs(top - inset) > 1) scrollBy({top: top - inset, behavior: 'instant'});
}
for (const event of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
  addEventListener(event, () => { alignStudio = false; }, {passive:true});
}
addEventListener('pageshow', () => requestAnimationFrame(positionStudio));
document.fonts.ready.then(positionStudio);
new ResizeObserver(positionStudio).observe(document.body);

async function start() {
  let ready = true; try { await loadEngine(); } catch (e) { console.error(e); ready = false; }
  // The top of the page shows an area picked at random from those that read well behind the words, never the panel's first one; the panel
  // always starts on the Pond area.
  const pick = list => list[Math.floor(Math.random() * list.length)], heroArea = pick(HERO_AREAS.filter(a => a !== PANEL_AREA)), panelArea = PANEL_AREA;
  const hero = ready && new Live(heroArea, 11), reef = ready && new Live(panelArea, 29);
  if (hero) hero.keepGuest = true; // one of the area's rare guests is always here or on its way
  const top = hero && new Hero($('pool'), hero); if (hero) hero.setArea(hero.area); /* filled for the size it has */
  if (hero) nextArea(hero, top, () => wake());
  const front = document.querySelector('.hero-front');
  // The hint in the corner goes for good once the water has been fed or startled, or after 12 seconds; on a short window it is left out
  // when it would come near the actions.
  const hint = document.querySelector('.hero .slot .hint'), slot = document.querySelector('.hero .slot'), hide = () => hint?.classList.add('gone'); setTimeout(hide, 12000);
  const roomy = () => { if (!slot) return; slot.classList.remove('cramped'); hint.style.display = narrow.matches ? 'none' : ''; const h = slot.getBoundingClientRect(), near = [...document.querySelectorAll('.hero .cta .pill, .hero .logo .brand')].some(e => { const a = e.getBoundingClientRect(); return h.top < a.bottom && h.bottom > a.top && h.left < a.right + 16; }); if (near) slot.classList.add('cramped'); };
  // Where the area pill goes: at the end of the actions' row, or, when that row cannot hold it, at the end of the logo's row.
  const heroNote = document.querySelector('.hero-note'), narrow = matchMedia('(max-width: 760px)');
  const placeNote = () => { if (!heroNote || isNight) return; const to = narrow.matches ? document.querySelector('.logo-row') : document.querySelector('.hero-row'); if (heroNote.parentElement !== to) to.append(heroNote); roomy(); };
  // Over the night water the same button sits fixed in the lower right, so that other areas can be looked at from down there too.
  const nightBox = document.querySelector('.night-note');
  nightNote = on => { nightBox.classList.toggle('on', on); if (on) nightBox.append(heroNote); else placeNote(); };
  placeNote(); narrow.addEventListener('change', placeNote);
  roomy(); addEventListener('resize', roomy); document.fonts?.ready.then(roomy);
  if (hero) feeds($('pool'), (x, y, scare) => { hide(); if (scare) hero.scare(...top.at(x, y)); else hero.feed(...top.at(x, y)); });
  const plan = new Blueprint($('plan'), reef || { canvas: document.createElement('canvas') });
  if (reef) feeds($('plan'), (x, y, scare) => { if (progress() < .9) return; const f = plan.face(), c = (x - f.left) / f.pitch + reef.ox, r = (y - f.top) / f.pitch + reef.oy; if (scare) reef.scare(c, r); else reef.feed(c, r); }, () => progress() >= .9); // once it is face on
  if (reef) { plan.lit = true; busy(4); plan.water = true; fitField(); reef.setArea(reef.area); plan.shine(); /* filled for the size it has */ } else document.documentElement.classList.add('noengine');
  const seen = new Map([[$('top'), hero], [build, reef]]);
  const io = new IntersectionObserver(list => { for (const e of list) { const l = seen.get(e.target); if (l) l.on = e.isIntersecting; if (e.target === build) plan.on = e.isIntersecting; } wake(); });
  io.observe($('top')); io.observe(build);
  // Left halfway between the water and the panel, the page finishes the move by itself, slowly: on to the panel when the reader was going
  // down, back to the water when going up. The same while the panel lights up. Any wheel, key or touch takes over at once.
  { let lastY = scrollY, dir = 1, idle = 0, gliding = 0;
    const still = matchMedia('(prefers-reduced-motion: reduce)'), stop = () => { cancelAnimationFrame(gliding); gliding = 0; };
    const glide = to => { const from = scrollY, t0 = performance.now(), ms = 900 + Math.min(1100, Math.abs(to - from) * 1.6); const go = now => { const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; scrollTo({ top: from + (to - from) * e, behavior: 'instant' }); gliding = k < 1 ? requestAnimationFrame(go) : 0; }; gliding = requestAnimationFrame(go); };
    addEventListener('hashchange', () => {
      alignStudio = location.hash === '#studio';
      if (alignStudio) { stop(); clearTimeout(idle); requestAnimationFrame(positionStudio); }
    });
    let fingers = 0; // never while a finger is on the screen: the glide starts only once the touch, and the momentum after it, are over
    addEventListener('touchstart', e => { fingers = e.touches.length; }, { passive: true }); for (const ev of ['touchend', 'touchcancel']) addEventListener(ev, e => { fingers = e.touches.length; }, { passive: true });
    const settle = () => { if (alignStudio || gliding || still.matches || fingers > 0) return; const hh = $('top').offsetHeight, u = scrollY / hh; if (u > .04 && u < .97) { glide(dir > 0 ? build.offsetTop : 0); return; }
      // Stopped, going either way, while the panel's face shows LEDs still dark (from .74, as it turns face on and starts to light, to .94): on,
      // slowly, until all are lit; or, when hardly any are lit yet, back to the drawing's last frame before that. Before that the drawing is left where the reader stopped, to be read.
      const q = progress(), run = drawn(); if (run > 0 && q > .74 && q < .94) glide(build.offsetTop + (span(q, .76, .94) < .05 ? .735 : .95) * run); }; // under 5 % lit: back to the drawing's last frame before the dark face
    addEventListener('scroll', () => { if (gliding) return; if (scrollY !== lastY) dir = scrollY > lastY ? 1 : -1; lastY = scrollY; clearTimeout(idle); idle = setTimeout(settle, 220); }, { passive: true });
    for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(ev, () => { if (gliding) stop(); clearTimeout(idle); if (ev === 'keydown' || ev === 'pointerdown' && !fingers) idle = setTimeout(settle, 900); }, { passive: true });
    addEventListener('touchend', () => { clearTimeout(idle); if (!fingers) idle = setTimeout(settle, 900); }, { passive: true }); // after the last finger; any momentum's scroll events push it on
  }
  const overview = document.querySelector('.overview'); new IntersectionObserver(l => { nightOn = l[0].isIntersecting; wake(); }, { rootMargin: '0px 0px 100% 0px' }).observe(overview);
  if (hero) feeds(overview, (x, y, scare) => { if (!isNight) return; const r = $('pool').getBoundingClientRect(), o = overview.getBoundingClientRect(), [c, w] = top.at(x + o.left - r.left, y + o.top - r.top); if (scare) hero.scare(c, w); else hero.feed(c, w); }, () => isNight, true); // where water shows between the texts

  // The closing stretch: each part rises into place as it comes up the screen (both ways, with the scroll), and the readings' small
  // graphs show the last half minute of the same made-up room as the cards beside the panel.
  const dawnEl = $('dawn'), rising = [...overview.querySelectorAll('.ov, .notes, .dawn-card')], sparks = [...overview.querySelectorAll('.reading')].map(e => ({ r: READINGS.find(x => x.k === e.dataset.k), c: e.querySelector('canvas') }));
  let lastSpark = 0; const nightBtn = $('nextArea'), texts = [...overview.querySelectorAll('h2, h3, p, li, .reading, .notes, .dawn-card .cta')];
  const closing = now => {
    if (!reduce && !document.documentElement.dataset.still) for (const e of rising) { const b = e.getBoundingClientRect(), k = ease(Math.max(0, Math.min(1, (innerHeight - b.top) / (innerHeight * .32)))).toFixed(3); if (e.style.getPropertyValue('--in') !== k) e.style.setProperty('--in', k); }
    // The area button over the night water steps aside while text is under it.
    const nb = nightBtn?.getBoundingClientRect(); if (nb?.width) { const over = texts.some(e => { const r = e.getBoundingClientRect(); return r.top < nb.bottom + 8 && r.bottom > nb.top - 8 && r.left < nb.right + 8 && r.right > nb.left - 8; }); if (over !== nightBox.classList.contains('over-text')) nightBox.classList.toggle('over-text', over); }
    if (now - lastSpark < 120) return; lastSpark = now; const tt = now / 1000;
    for (const { r, c } of sparks) {
      const b = c.getBoundingClientRect(); if (!r || b.bottom < 0 || b.top > innerHeight) continue;
      const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(b.width * dpr), h = Math.round(b.height * dpr); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const g = c.getContext('2d'), N = 90, y = v => h - 3 * dpr - Math.max(0, Math.min(1, (v - r.min) / (r.max - r.min))) * (h - 6 * dpr); g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(207,230,234,.22)'; g.lineWidth = dpr; g.setLineDash([2 * dpr, 3 * dpr]); for (const v of r.lines) { const ly = Math.round(y(v)) + .5; g.beginPath(); g.moveTo(0, ly); g.lineTo(w, ly); g.stroke(); } g.setLineDash([]);
      g.strokeStyle = '#7fe0ec'; g.lineWidth = 1.5 * dpr; g.beginPath(); for (let i = 0; i < N; i++) { const v = room(tt - (N - 1 - i) / 3)[r.k], x = i / (N - 1) * (w - 4 * dpr); i ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)); } g.stroke();
      const v = room(tt)[r.k]; g.fillStyle = '#7fe0ec'; g.beginPath(); g.arc(w - 4 * dpr, y(v), 2.5 * dpr, 0, 7); g.fill();
    }
  };

  let p = -1, last = performance.now(), raf = 0, want = true;
  const frame = now => {
    raf = 0; const dt = (now - last) / 1000; last = now; const q = progress(); let again = false;
    if (hero && (hero.on || nightOn)) {
      // The hero's water is fixed behind the page. At the top: pinned while its lights swell, then the drawing's section slides over it.
      // Further down, behind the overview, it comes back as the same pool at night, darker, drifting slowly with the scroll.
      const hh = $('top').offsetHeight, u = Math.max(0, Math.min(1, scrollY / hh));
      // The night begins as the device's part of the page ends: its dark ground fades out with the scroll and the water shows through.
      const endEl = $('later').classList.contains('emptied') || !$('later').offsetHeight ? build : $('later'), eb = endEl.getBoundingClientRect().bottom;
      const out = Math.max(0, Math.min(1, (innerHeight - eb) / (innerHeight * .6))), outS = (out * out * (3 - 2 * out)).toFixed(3);
      if (outS !== lastOut) { lastOut = outS; document.documentElement.style.setProperty('--out', outS); }
      const ov = overview.getBoundingClientRect(), np = Math.max(0, Math.min(1, -ov.top / Math.max(1, ov.height - innerHeight)));
      const atTop = scrollY < hh, night = !atTop && +outS > 0;
      if (night !== isNight) { isNight = night; lastHour = night ? 23 : null; hero.clock(lastHour, null); nightNote(night); } // the engine's own night: the water darkens, plankton glows, some animals rest
      // At the very end the night turns toward dawn: the engine's hour runs from 23 to 7 over the last screen, and the water brightens.
      const dr = dawnEl?.getBoundingClientRect(), dawn = night && dr ? ease(Math.max(0, Math.min(1, 1 - dr.top / innerHeight))) : 0;
      if (night) { const h = (23 + 8 * dawn) % 24; if (Math.abs(h - lastHour) > .04) { lastHour = h; hero.clock(h, null); } }
      if (night) closing(now);
      let fresh = hero.tick(dt); if (night ? top.night(np) : top.scroll(u)) fresh = true; if (fresh) top.draw();
      const f = Math.max(0, Math.min(1, (u - .76) / .24)), o = atTop ? (1 - .9 * f * f * (3 - 2 * f)) : +outS * (NIGHT_LIGHT[hero.area] ?? .64) * (1 + .45 * dawn);
      const os = (o * dim).toFixed(3); if (os !== faded || fading) { faded = os; $('pool').style.opacity = os; }
      front.style.transform = `translate3d(0,${(-.3 * u * innerHeight).toFixed(1)}px,0)`; // the words go a little faster than the page
      again = atTop || night;
    }
    if (plan.on) {
      let fresh = false; if (reef) { day += Math.min(.1, dt); roomAir(day, dt); fresh = reef.tick(dt); if (fresh) plan.shine(); again = true; watch(dt); }
      if (fresh || q !== p || want) { if (reef && fitted !== plan.canvas.clientWidth + 'x' + plan.canvas.clientHeight) fitField(); plan.draw(q); if (q !== p) place(q); p = q; if (q > .6) row?.show(); }
      if (fresh) row?.live();
    }
    if (row?.tick(dt)) again = true; // the area tile pointed at runs its own pool
    want = false; if (again) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  addEventListener('scroll', wake, { passive: true });
  /** When the column beside the drawing is too short for everything, the long sentences of the steps go (never anything over anything). */
  const tight = () => { const st = $('stage'), side = st.querySelector('.side'); st.classList.remove('tight'); if (side.scrollHeight > side.clientHeight + 1) st.classList.add('tight'); };
  tight(); document.fonts?.ready.then(tight);
  const resized = () => { tight(); top?.size(); plan.size(); if (reef) fitField(); want = true; wake(); };
  addEventListener('resize', resized); visualViewport?.addEventListener('resize', resized); // the address bar sliding in or out
  // a made-up day in a room drives the reef's air, as Home Assistant's sensors drive a panel's; it starts where the air is going stale
  let day = 40; const roomAir = reef ? roomPanel($('room'), air => reef.air(air)) : () => {}; fitEnds(); addEventListener('resize', () => fitEnds()); document.fonts?.ready.then(() => fitEnds());
  const row = reef && areaRow($('areas'), reef, () => { want = true; wake(); });
  // The areas sit in the box beside or under the drawing, with the air.
  const phone = matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5)');
  // Phone: the same box under the device holds either the air or the areas, by two tabs, so that a chosen area is seen on the panel at once.
  const arrange = () => { document.querySelector('.areas-here').append($('areas')); $('later').classList.add('emptied'); tight(); };
  const tabs = [...document.querySelectorAll('.side-tabs [role=tab]')], roomBox = $('room');
  const pickTab = t => { for (const x of tabs) { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; } roomBox.dataset.tab = t.id === 'tab-areas' ? 'areas' : 'air'; if (t.id === 'tab-areas') row?.show(); fitEnds(); };
  tabs.forEach((t, i) => { t.addEventListener('click', () => pickTab(t)); t.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; pickTab(n); n.focus(); } }); });
  roomBox.dataset.tab = 'air';
  // Phone: the air and the areas share one cell, as tall as the taller. Where the air leaves room in it, words fill it: the caption's
  // sentence above the cards and a line on what the readings do now below them; the live line goes first when there is not room for both.
  const fill = () => { const air = document.querySelector('.pane-air'), ar = document.querySelector('.pane-areas'), words = [...air.querySelectorAll('.fill')];
    if (!phone.matches) { words.forEach(w => w.hidden = true); return; }
    const was = roomBox.dataset.tab; words.forEach(w => w.hidden = false);
    for (const w of [words[1], words[0]]) { if (air.getBoundingClientRect().height <= ar.getBoundingClientRect().height + .5) break; w.hidden = true; }
    roomBox.dataset.tab = was; };
  fill(); addEventListener('resize', fill); document.fonts?.ready.then(fill); setTimeout(fill, 600);
  // Phone: arrows on either side of the frame, and a sideways swipe over it, change the area once the drawing is face on.
  const arrows = [...document.querySelectorAll('.frame-arrow')], frameName = document.querySelector('.frame-name'); let nameT = 0;
  const flip = d => { if (!row) return; const n = row.step(d); if (frameName) { frameName.textContent = n; frameName.classList.add('on'); clearTimeout(nameT); nameT = setTimeout(() => frameName.classList.remove('on'), 1600); } };
  arrows.forEach(a => a.addEventListener('click', () => flip(+a.dataset.d)));
  const placeArrows = () => { const on = !!row && phone.matches && progress() >= .9; for (const a of arrows) a.classList.toggle('on', on); if (!phone.matches) return;
    const f = plan.face(), pr = $('plan').getBoundingClientRect(), sr = $('stage').getBoundingClientRect(), free = pr.height - plan.keep, y = pr.top - sr.top + free / 2; // the face is centered in the drawing, above the strip it keeps free
    for (const a of arrows) a.style.top = `${y.toFixed(1)}px`; if (frameName) frameName.style.top = `${(pr.top - sr.top + free + 4).toFixed(1)}px`; /* in the strip kept free under the panel */ };
  addEventListener('scroll', () => requestAnimationFrame(placeArrows), { passive: true }); addEventListener('resize', placeArrows); setInterval(() => { if (phone.matches) placeArrows(); }, 400); // the drawing settles a moment after the scroll
  { let sw = null; const pl = $('plan');
    pl.addEventListener('pointerdown', e => { sw = e.pointerType !== 'mouse' && phone.matches && progress() >= .9 ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null; });
    const end = e => { if (!sw || e.pointerId !== sw.id) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) flip(dx < 0 ? 1 : -1); };
    pl.addEventListener('pointerup', end); pl.addEventListener('pointercancel', end); }
  // Phone: a quiet line under the cards while the areas are still further down, only where there is room for it. A tap goes to them.
  const more = document.querySelector('.more-areas');
  // On the plateau, the lit panel held still: a quiet cue at the bottom says there is more, and takes one there if pressed.
  const hinting = () => { if (!more) return; const b = build.getBoundingClientRect(), on = !reduce && progress() >= 1 && b.bottom > innerHeight + 4 && b.top < -4; if (on !== more.classList.contains('on')) more.classList.toggle('on', on); };
  more?.addEventListener('click', () => document.querySelector('.overview').scrollIntoView({ behavior: reduce ? 'instant' : 'smooth' }));
  addEventListener('scroll', hinting, { passive: true }); addEventListener('resize', hinting); setTimeout(hinting, 500);
  arrange(); phone.addEventListener('change', () => { arrange(); fitEnds(); });
  requestAnimationFrame(positionStudio);
  window.tidepool = { progress, hero, reef, plan, fps: () => rate }; // for checks
  wake();

  /** The pool around the panel: as many LEDs as fill the drawing at the panel's own size, up to `most` across; the same pool, the same animals. */
  function fitField() { plan.size(); fitted = plan.w + 'x' + plan.h; const [c, r] = plan.field().map(n => Math.max(PANEL, Math.min(n, most) || PANEL)); /* never less than the panel, even in a tiny window */ if (c !== reef.cols || r !== reef.rows) { busy(); reef.size(c, r); plan.shine(); } }
  /** Keeps it smooth: when the frames come slower than about 50 a second for two seconds, the pool around the panel gets smaller. */
  function watch(dt) { if (dt > .25 || performance.now() < calm) return; rate = rate * .95 + .05 / Math.max(dt, 1e-3); slow = rate < 50 ? slow + dt : 0; if (slow > 2 && most > PANEL + 8) { most = Math.max(PANEL + 8, 2 * Math.round(Math.max(reef.cols, reef.rows) * .375)); slow = 0; fitField(); } }
}
let nightNote = () => {};
let lastHour = null;
let most = 96, rate = 60, slow = 0, calm = 0, fitted = '', faded = '', dim = 1, fading = false, nightOn = false, isNight = false, lastOut = '';
// How bright the water behind the overview may be, by area (the brightest areas darker), so that the text over it reads well.
const NIGHT_LIGHT = { reef: .44, lagoon: .44, kelp: .5, arctic: .4, river: .56, pond: .56, ancient: .56, neon: .56 }; // calm: until when not to judge the frame rate (the engine is busy setting up)
const busy = (s = 2) => { calm = performance.now() + s * 1000; rate = 60; slow = 0; };

/** The areas, as small panels with their names: stills made by the engine on first view, and the chosen one live. Choosing one changes the pool. */
function areaRow(box, reef, changed) {
  const list = areas(), row = box.querySelector('.area-row'), off = list.filter(a => !a.panel).map(a => a.name);
  box.querySelector('.area-note').textContent = t('areas.note', { on: list.length - off.length, total: list.length });
  // The areas the panel does not carry sit together in an outlined box of their own, after the others.
  const away = document.createElement('div'); away.className = 'area-away'; away.setAttribute('role', 'presentation'); away.innerHTML = `<p class="away-label">${th('areas.away')}</p>`;
  // Every area keeps its own pool: a Live of the panel's field (the panel is its middle 32 x 32, as the tile shows), paused while it is not
  // looked at. Choosing an area trades it with the panel's pool, so the animals in the tile are the ones on the panel, and the area left
  // behind is kept where it was. Pointing at a tile (or focusing it) runs that area's pool in the tile.
  const kept = new Map(); let seed = 31;
  const keep = id => { let l = kept.get(id); if (!l) { l = new Live(id, seed++, reef.cols, reef.rows); kept.set(id, l); } else if (l.cols !== reef.cols || l.rows !== reef.rows) l.size(reef.cols, reef.rows); return l; };
  const tiles = [...list.filter(a => a.panel), ...list.filter(a => !a.panel)].map(a => {
    const b = document.createElement('button'); b.className = 'area' + (a.panel ? '' : ' away'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(a.id === reef.area));
    b.innerHTML = `<canvas width="${PANEL}" height="${PANEL}" aria-hidden="true"></canvas><span>${a.name}</span>`; b.setAttribute('aria-label', a.panel ? a.name : t('areas.away.one', { area: a.name }));
    b.onclick = () => choose(a.id); b.onkeydown = e => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (k) { e.preventDefault(); const n = (list.findIndex(x => x.id === reef.area) + k + list.length) % list.length; choose(list[n].id); tiles[n].b.focus(); } };
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') play(a.id); }); b.addEventListener('pointerleave', () => stop(a.id));
    b.addEventListener('focus', () => play(a.id)); b.addEventListener('blur', () => stop(a.id));
    b.tabIndex = a.id === reef.area ? 0 : -1; (a.panel ? row : away).append(b); return { a, b, c: b.querySelector('canvas').getContext('2d') };
  }); if (off.length) row.append(away);
  const tileOf = id => tiles.find(t => t.a.id === id), draw = (t, l) => t?.c.drawImage(l.canvas, l.ox, l.oy, PANEL, PANEL, 0, 0, PANEL, PANEL);
  let playing = null; // the area whose tile runs
  function play(id) { if (id === reef.area || !made) return; playing = id; keep(id); changed(); }
  function stop(id) { if (playing === id) playing = null; }
  let made = false;
  function choose(id) {
    if (id === reef.area) return; busy(); const was = reef.area, l = keep(id); kept.delete(id); reef.swap(l); kept.set(was, l); draw(tileOf(was), l); if (playing === id) playing = null;
    for (const t of tiles) { const on = t.a.id === id; t.b.setAttribute('aria-checked', String(on)); t.b.tabIndex = on ? 0 : -1; } changed();
  }
  return {
    /** The area before (-1) or after (1) the panel's, in the order of the tiles. */
    step(d) { const i = tiles.findIndex(t => t.a.id === reef.area), t = tiles[(i + d + tiles.length) % tiles.length]; choose(t.a.id); return t.a.name; },
    /** The stills, made one a frame the first time the row is seen: each area's own kept pool, at its start. */
    show() {
      if (made) return; busy(tiles.length / 20 + 2); let i = 0;
      const next = () => { const t = tiles[i++]; if (!t) { made = true; return; } if (t.a.id !== reef.area) draw(t, keep(t.a.id)); requestAnimationFrame(next); };
      requestAnimationFrame(next);
    },
    /** The chosen area's small panel shows what the big one shows; the tile pointed at runs its own pool. Returns whether one runs. */
    live() { draw(tileOf(reef.area), reef); },
    tick(dt) { const l = playing && kept.get(playing); if (!l) return false; if (l.tick(dt)) draw(tileOf(playing), l); return true; },
  };
}
start();
