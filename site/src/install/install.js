// The install page: the Improv Wi-Fi button (by the makers of ESPHome, bundled here, nothing is fetched) and a line that says how it went;
// beside it the panel's log over the same USB cable. One connection (serial.js) serves the log and the settings; the Wi-Fi widget opens
// the port itself, so the connection lets go of it while the widget is open and takes it again afterwards.
import '@improv-wifi/serial-sdk';
import { startProvisioning } from '@improv-wifi/serial-sdk/dist/provision.js';
import { Link, colors } from './serial.js';
import { settingsPanel } from './settings.js';
import { t } from '../text.js';

const link = new Link(), MOST = 2000;
globalThis.tidepoolLink = link; // for the page's own checks (a stand-in port in place of navigator.serial)

for (const b of document.querySelectorAll('improv-wifi-serial-launch-button')) {
  const out = b.parentElement.closest('.usb')?.querySelector('output');
  // Before the widget asks for the port: close ours, so that the port is free for it. Its own click handler is skipped and started here.
  b.addEventListener('click', async e => {
    if (!link.open || !e.target.closest('[slot=activate]')) return;
    e.stopPropagation(); e.preventDefault(); await link.release(); startProvisioning(b);
  }, true);
  b.addEventListener('closed', e => {
    const d = e.detail || {}; link.resume();
    if (!out) return;
    out.textContent = d.provisioned ? t('usb.done') : d.improv === false ? t('usb.none') : '';
  });
}

/* ---- the log ---- */
for (const usb of document.querySelectorAll('.usb')) {
  const open = usb.querySelector('.log-open'), box = usb.querySelector('.log'); if (!open || !box) continue;
  const lines = box.querySelector('.log-lines'), state = box.querySelector('.log-state'), kept = []; let paused = false, waiting = [];
  if (!link.supported) {
    const p = document.createElement('p'); p.className = 'note';
    p.textContent = t('log.unsupported');
    usb.append(p); continue;
  }
  open.hidden = false;
  const atEnd = () => lines.scrollHeight - lines.scrollTop - lines.clientHeight < 24;
  const add = text => {
    const follow = atEnd(), row = document.createElement('div');
    for (const { text: t, cls } of colors(text)) { const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = t; row.append(s); }
    lines.append(row); kept.push(text.replace(/\x1b\[[0-9;]*m/g, ''));
    while (kept.length > MOST) { kept.shift(); lines.firstChild?.remove(); }
    if (follow) lines.scrollTop = lines.scrollHeight;
  };
  link.onLine(l => { if (box.hidden || l.startsWith('TP1 ')) return; if (paused) { waiting.push(l); if (waiting.length > MOST) waiting.shift(); } else add(l); });
  link.onState(s => {
    box.classList.toggle('on', s === 'open');
    state.textContent = s === 'open' ? t('log.open') : s === 'lost' ? t('log.lost') : link.held ? t('log.paused') : t('log.idle');
    open.textContent = s === 'open' && link.users.has('log') ? t('log.hide') : t('log.show');
  });
  open.addEventListener('click', async () => {
    if (!box.hidden && link.users.has('log')) { box.hidden = true; open.textContent = t('log.show'); await link.leave('log'); return; }
    box.hidden = false;
    try { await link.use('log'); open.textContent = t('log.hide'); } catch (e) { state.textContent = e.name === 'NotFoundError' ? t('port.none') : t('port.fail', { error: e.message }); }
  });
  box.querySelector('.log-tools').addEventListener('click', async e => {
    const what = e.target.closest('button')?.dataset.do; if (!what) return;
    if (what === 'pause') { paused = !paused; e.target.setAttribute('aria-pressed', String(paused)); e.target.textContent = paused ? t('log.goon') : t('log.pause'); if (!paused) { const w = waiting; waiting = []; w.forEach(add); } }
    if (what === 'clear') { kept.length = 0; lines.textContent = ''; }
    if (what === 'copy') { try { await navigator.clipboard.writeText(kept.join('\n')); state.textContent = t('log.copied', { n: kept.length }); } catch { state.textContent = t('log.nocopy'); } }
    if (what === 'save') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([kept.join('\n') + '\n'], { type: 'text/plain' })); a.download = `tidepool-log-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
    if (what === 'close') { box.hidden = true; open.textContent = t('log.show'); await link.leave('log'); }
  });
}

/* ---- the settings, when the page has a place for them ---- */
for (const box of document.querySelectorAll('.settings')) settingsPanel(box, link);

// Keep both guides available to links and browser search.
function selectGuide() {
  const links = [...document.querySelectorAll('.boards a')];
  const active = links.find(a => location.hash.startsWith(a.hash)) || links[0];
  for (const a of links) {
    if (a === active) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange', selectGuide);
selectGuide();
