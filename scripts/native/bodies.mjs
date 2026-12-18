/** A body as the text of its file (src/content/species/<id>.body.json): one line for each part and driver, so that changes are easy to read. */
export function write(b) {
  const line = v => JSON.stringify(v, (k, x) => x, 1).replace(/\n\s*/g, ' ').replace(/\[ /g, '[').replace(/ \]/g, ']'), list = (v, open, close) => `${open}\n${v.map(x => '    ' + x).join(',\n')}\n  ${close}`;
  const value = (k, v) => k === 'parts' ? list(v.map(line), '[', ']') : k === 'drivers' && Object.keys(v).length ? list(Object.entries(v).map(([id, d]) => `${JSON.stringify(id)}: ${line(d)}`), '{', '}') : line(v);
  return `{\n${Object.entries(b).map(([k, v]) => `  ${JSON.stringify(k)}: ${value(k, v)}`).join(',\n')}\n}\n`;
}
