// Small letters, five dots high and as wide as they need, for names in the picture, which the engine writes (label() in native/src/render.cpp).
// scripts/native/export.mjs gives them to the engine, for the page and for the panel (FONT).
const ROWS = {
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110', E: '111 100 110 100 111', F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101', I: '1 1 1 1 1', J: '001 001 001 101 010', K: '101 101 110 101 101', L: '100 100 100 100 111', M: '10001 11011 10101 10001 10001',
  N: '1001 1101 1011 1001 1001', O: '010 101 101 101 010', P: '110 101 110 100 100', Q: '0110 1001 1001 1011 0111', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010', U: '101 101 101 101 111', V: '101 101 101 101 010', W: '10001 10001 10101 10101 01010', X: '101 101 010 101 101', Y: '101 101 010 010 010', Z: '111 001 010 100 111',
  0: '111 101 101 101 111', 1: '01 11 01 01 01', 2: '110 001 010 100 111', 3: '110 001 010 001 110', 4: '101 101 111 001 001', 5: '111 100 110 001 110', 6: '011 100 111 101 111', 7: '111 001 010 010 010', 8: '111 101 111 101 111', 9: '111 101 111 001 110', '-': '00 00 11 00 00', "'": '1 1 0 0 0', '.': '0 0 0 0 1', ' ': '00 00 00 00 00' };
/** From the space to Z: how wide, and five rows of bits with the left dot highest. */
export const FONT = Array.from({ length: 59 }, (_, i) => { const r = (ROWS[String.fromCharCode(32 + i)] || ROWS[' ']).split(' '); return [r[0].length, ...r.map(b => parseInt(b, 2))]; });
/** A name in letters that the font has: capitals without accents. */
export const letters = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^ -Z]/g, ' ');
