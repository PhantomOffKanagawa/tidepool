const KEY = 'tidepool-no-gpu', read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
/** Is the page drawn by the processor? Kept in this browser: some graphics drivers give up on the pool, and Chrome then goes black and starts them again. */
export const noGpu = read();
/** A canvas can't change who draws it, so the page loads again. Answers false when this browser keeps nothing. */
export function setNoGpu(on) { try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { return false; } if (read() !== on) return false; location.reload(); return true; }
export const context = cv => cv.getContext('2d', noGpu ? { willReadFrequently: true } : undefined);
/** An off-screen canvas and its 2D context: [canvas, ctx]. */
export function offscreen(w = 1, h = 1) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return [cv, context(cv)]; }
