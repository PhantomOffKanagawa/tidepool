// Minimal event emitter: on() returns an unsubscribe function.
export function emitter() {
  const map = new Map();
  return {
    on(type, fn) { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); return () => map.get(type).delete(fn); },
    emit(type, data) { const s = map.get(type); if (s) for (const fn of s) fn(data); }
  };
}
