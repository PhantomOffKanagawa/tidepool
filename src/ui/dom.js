export const $ = id => document.getElementById(id);
/** el('button', { class: 'main', onclick: fn, 'aria-pressed': true }, 'Save', otherNode) */
export function el(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v != null && v !== false) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'class') n.className = v; else if (k in n && typeof v !== 'string') n[k] = v; else n.setAttribute(k, v === true ? '' : v); }
  n.append(...children.flat().filter(c => c != null && c !== false)); return n;
}
export const pressed = (b, on) => b.setAttribute('aria-pressed', String(!!on));
/** Refill a select only when its options changed, keeping the value if it still exists. */
export function fillSelect(sel, options, value = sel.value) {
  const key = JSON.stringify(options); if (sel._key !== key) { sel._key = key; sel.replaceChildren(...options.map(([v, l]) => el('option', { value: v }, l))); }
  sel.value = value; if (sel.selectedIndex < 0 && options.length) sel.selectedIndex = 0;
}
