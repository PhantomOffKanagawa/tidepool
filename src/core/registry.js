// A registry holds one kind of content (bodies, species, areas...). Files in src/content register themselves here.
/** What an id looks like. The checker of content files (src/engine/kinds.js) uses the same rule. */
export const ID = /^[a-z][a-zA-Z0-9_-]*$/;
export class Registry {
  /** prepare(def) validates a definition and fills in defaults; it runs on every add. A `note` is for people who read the file, and is left out. */
  constructor(name, prepare = d => d) { this.name = name; this.prepare = d => { if (!d || typeof d !== 'object' || !('note' in d)) return prepare(d); const { note, ...rest } = d; return prepare(rest); }; this.map = new Map(); this.builtin = new Map(); this.version = 0; }
  /** Register built-in content. Throws on a missing or duplicate id, so mistakes show at startup and in tests. */
  add(def) {
    if (!def || typeof def.id !== 'string' || !ID.test(def.id)) throw new Error(`${this.name}: needs an id like "stingray", got ${JSON.stringify(def && def.id)}`);
    if (this.map.has(def.id)) throw new Error(`${this.name}: "${def.id}" is already registered`);
    const d = this.prepare(def); this.map.set(d.id, d); this.builtin.set(d.id, d); this.version++;
    return d;
  }
  /** Add or replace at runtime (tests and checks). */
  set(def) { const d = this.prepare(def); this.map.set(d.id, d); this.version++; return d; }
  /** Undo set(): back to the built-in version, or gone if there was none. */
  reset(id) { if (this.builtin.has(id)) this.map.set(id, this.builtin.get(id)); else this.map.delete(id); this.version++; }
  get(id) { const d = this.map.get(id); if (!d) throw new Error(`${this.name}: unknown "${typeof id === 'string' ? id : typeof id}". Known: ${this.ids().join(', ')}`); return d; }
  find(id) { return this.map.get(id) || null; }
  has(id) { return this.map.has(id); }
  ids() { return [...this.map.keys()]; }
  all() { return [...this.map.values()]; }
  options() { return this.all().map(d => [d.id, d.name || d.label || d.id]); }
}
