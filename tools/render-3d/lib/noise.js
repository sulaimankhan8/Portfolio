// Tileable gradient noise. All functions take u,v in 0..1 and wrap at 1.
const mod = (n, m) => ((n % m) + m) % m;
export function rand(n) { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }
/** Seeded random generator: const r = rng(7); r() → 0..1 */
export function rng(seed = 1) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function h2(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
/** gradient noise, about -1..1; fx, fy = integer cells across the tile */
export function noise(u, v, fx = 8, fy = fx, seed = 0) {
  const x = u * fx, y = v * fy, xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const g = (i, j) => { const a = h2(mod(xi + i, fx), mod(yi + j, fy), seed) * Math.PI * 2; return Math.cos(a) * (xf - i) + Math.sin(a) * (yf - j); };
  const a = fade(xf), b = fade(yf);
  const p = g(0, 0) + (g(1, 0) - g(0, 0)) * a, q = g(0, 1) + (g(1, 1) - g(0, 1)) * a;
  return (p + (q - p) * b) * 1.5;
}
export function fbm(u, v, fx = 4, fy = fx, oct = 5, seed = 0) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * noise(u, v, fx << i, fy << i, seed + i); a *= 0.5; } return s; }
/** sharp ridges, 0..1 */
export function ridged(u, v, fx = 4, fy = fx, oct = 4, seed = 0) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise(u, v, fx << i, fy << i, seed + i)); s += a * n * n; a *= 0.5; } return s; }
/** cells: { d1, d2, id } nearest and second-nearest distance (in cells), id 0..1 */
export function worley(u, v, fx = 8, fy = fx, seed = 0) {
  const x = u * fx, y = v * fy, xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = mod(xi + i, fx), cy = mod(yi + j, fy);
    const d = Math.hypot(xi + i + h2(cx, cy, seed) - x, yi + j + h2(cx, cy, seed + 91) - y);
    if (d < d1) { d2 = d1; d1 = d; id = h2(cx, cy, seed + 17); } else if (d < d2) d2 = d;
  }
  return { d1, d2, id };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
