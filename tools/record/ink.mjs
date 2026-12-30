// "12 + 7 =" as pen strokes in page pixels: [[x, y], ...] per stroke
const arc = (cx, cy, rx, ry, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const line = (x0, y0, x1, y1, n = 8) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
// Netz reads strokes within 32 px of each other as one sum, so it is written at half size
const K = 0.5;
export const sum = (Y, X = 640, y = 0) => [
  [...line(520, y - 45, 545, y - 65, 4), ...line(545, y - 65, 545, y + 62)],
  [...arc(625, y - 28, 34, 36, 200, 385), ...line(655, y - 8, 592, y + 60), ...line(592, y + 60, 664, y + 60)],
  line(715, y + 8, 785, y + 8),
  line(750, y - 28, 750, y + 44),
  [...line(835, y - 60, 900, y - 60), ...line(900, y - 60, 860, y + 62)],
  line(950, y - 8, 1015, y - 8),
  line(950, y + 22, 1015, y + 22),
].map((st) => st.map(([a, b]) => [X + (a - 520) * K, Y + b * K]));
/** a loop drawn round the sum with the lasso */
export const loop = (Y, X = 640) => Array.from({ length: 41 }, (_, i) => { const a = -2.6 + (i / 40) * Math.PI * 2.04; return [X + 124 + 178 * Math.cos(a), Y + 88 * Math.sin(a)]; });
