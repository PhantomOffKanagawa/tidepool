// What the page draws over the engine's picture: the skeletons. Everything else of the pool comes from the C++ engine as LEDs
// (src/native/pool.js, src/render/ledPanel.js).
import { TAU } from '../core/math.js';

/** The skeletons of a pool over a picture that is there already. k: pixels per pool unit; (x, y): where the corner of the pool is, in pixels;
 *  PX: pool units for one pixel, which is how thin a line may be. */
export function skeletons(c, W, k, x, y, PX) {
  c.setTransform(k, 0, 0, k, x, y); const by = new Map(W.creatures.map(cr => [cr.id, cr])); c.lineCap = c.lineJoin = 'round';
  for (const { id, lines } of W.bones()) {
    const cr = by.get(id); if (!cr) continue; c.strokeStyle = cr.alive ? 'rgba(255,240,180,.9)' : 'rgba(200,200,200,.5)'; c.lineWidth = Math.max(1.2, PX * .4); c.beginPath(); for (const l of lines) { c.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]); } c.stroke();
    c.fillStyle = 'hsl(50,100%,60%)'; c.beginPath(); const r = Math.max(1.8, PX * .5); for (const l of lines) for (let i = 0; i < l.length; i += 2) { c.moveTo(l[i] + r, l[i + 1]); c.arc(l[i], l[i + 1], r, 0, TAU); } c.fill(); rays(c, cr, by.get(cr.hunts));
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
}
/** Where it looks, where it wants to go and what it hunts. */
function rays(c, cr, prey) {
  if (!cr.alive) return; const ray = (a, l, col) => { c.strokeStyle = col; c.beginPath(); c.moveTo(cr.x, cr.y); c.lineTo(cr.x + Math.cos(a) * l, cr.y + Math.sin(a) * l); c.stroke(); };
  ray(cr.h, Math.max(18, cr.speed * .4), 'rgba(120,220,255,.9)'); ray(cr.desired, 26, cr.mode === 'hunt' ? 'rgba(255,90,80,.9)' : cr.mode === 'feed' ? 'rgba(140,255,140,.9)' : 'rgba(255,255,255,.5)');
  if (prey && prey.alive) { c.setLineDash([4, 5]); c.strokeStyle = 'rgba(255,90,80,.5)'; c.beginPath(); c.moveTo(cr.x, cr.y); c.lineTo(prey.x, prey.y); c.stroke(); c.setLineDash([]); }
}
