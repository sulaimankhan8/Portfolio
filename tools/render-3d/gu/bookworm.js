// InkShelfs: rank 4 bookworm. A silk-bodied jade worm that has eaten its way up through three antique novels.
import * as THREE from 'three';
import { metal, matte, glass, chitin, bake, mix, ramp, rgb } from '../lib/materials.js';
import { V, curve, frameAt, surface, sweep, taper, hairs, mesh } from '../lib/parts.js';
import { smooth, clamp, lerp, rng } from '../lib/noise.js';

const phys = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });
// Same tileable noises as lib/noise.js but about ten times faster (gradient table, no closures); these scenes bake many large maps.
const GX = Float32Array.from({ length: 1024 }, (_, i) => Math.cos(i / 512 * Math.PI)), GY = Float32Array.from({ length: 1024 }, (_, i) => Math.sin(i / 512 * Math.PI));
const hash = (x, y, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const wrap = (n, m) => { n %= m; return n < 0 ? n + m : n; };
function noise(u, v, fx = 8, fy = fx, seed = 0) {
  const x = u * fx, y = v * fy, xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, x0 = wrap(xi, fx), y0 = wrap(yi, fy), x1 = x0 + 1 === fx ? 0 : x0 + 1, y1 = y0 + 1 === fy ? 0 : y0 + 1;
  const A = hash(x0, y0, seed) >>> 22, B = hash(x1, y0, seed) >>> 22, C = hash(x0, y1, seed) >>> 22, D = hash(x1, y1, seed) >>> 22;
  const s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10);
  const p = GX[A] * a + GY[A] * b, q = GX[C] * a + GY[C] * (b - 1), P = p + (GX[B] * (a - 1) + GY[B] * b - p) * s, Q = q + (GX[D] * (a - 1) + GY[D] * (b - 1) - q) * s;
  return (P + (Q - P) * t) * 1.5;
}
function fbm(u, v, fx = 4, fy = fx, oct = 5, seed = 0) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * noise(u, v, fx << i, fy << i, seed + i); a *= 0.5; } return s; }
function ridged(u, v, fx = 4, fy = fx, oct = 4, seed = 0) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise(u, v, fx << i, fy << i, seed + i)); s += a * n * n; a *= 0.5; } return s; }
function worley(u, v, fx = 8, fy = fx, seed = 0) {
  const x = u * fx, y = v * fy, xi = Math.floor(x), yi = Math.floor(y); let d1 = 99, d2 = 99, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const h = hash(wrap(xi + i, fx), wrap(yi + j, fy), seed), dx = xi + i + (h & 65535) / 65536 - x, dy = yi + j + (h >>> 16) / 65536 - y, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; id = (h >>> 8 & 255) / 255; } else if (d < d2) d2 = d; }
  return { d1: Math.sqrt(d1), d2: Math.sqrt(d2), id };
}
const wear = (u, v) => 0.1 * fbm(u, v, 5, 5, 4, 40) + 0.12 * Math.pow(clamp(ridged(u, v, 3, 24, 3, 9)), 6);
const PI = Math.PI;
/** cache a texture function per texel: bake() asks for the same u,v several times */
const memo = (n, fn) => { const c = new Float32Array(n * n).fill(NaN); return (u, v) => { const i = ((v * n) | 0) * n + ((u * n) | 0); return c[i] === c[i] ? c[i] : (c[i] = fn(u, v)); }; };
const gauss = (x, w) => Math.exp(-(x / w) * (x / w));

// ---------- books ----------
/** point k (0..1) on the outline of a rounded rectangle, w along x, l along z */
function outline(k, w, l, r) {
  const a = w / 2 - r, b = l / 2 - r, q = (PI / 2) * r, S = [2 * b, q, 2 * a, q, 2 * b, q, 2 * a, q], T = S.reduce((x, y) => x + y);
  let d = (((k % 1) + 1) % 1) * T, i = 0; while (i < 7 && d > S[i]) d -= S[i++];
  const f = d / S[i], arc = (x, z, s) => [x + r * Math.cos(s + f * PI / 2), z + r * Math.sin(s + f * PI / 2)];
  return [() => [w / 2, lerp(-b, b, f)], () => arc(a, b, 0), () => [lerp(a, -a, f), l / 2], () => arc(-a, b, PI / 2), () => [-w / 2, lerp(b, -b, f)], () => arc(-a, -b, PI), () => [lerp(-a, a, f), -l / 2], () => arc(a, -b, PI * 1.5)][i]();
}
const holeR = (a, j = 0) => 0.53 + 0.05 * noise(a / (2 * PI) + 0.5, 0.3, 7, 3, 4) + 0.045 * noise(a / (2 * PI) + 0.5, 0.7, 19, 3, 9 + j) + 0.02 * noise(a / (2 * PI) + 0.5, 0.2, 47, 3, 2 + j);

/** cover board, thickness h, top at y = 0; optional chewed hole {x,z} */
function board(w, l, h, hole) {
  const c = hole || { x: 0, z: 0 }, e = 0.014, nu = 520;
  const rows = [...(hole ? [[0, -h], [0, -0.02], [0.012, 0]] : [[0, 0]]), ...Array.from({ length: 14 }, (_, i) => [0.05 + 0.93 * (i / 13), 0]), [1, -e * 0.25, e * 0.35], [1, -e, 0], [1, -h + e, 0], [1, -h, e]];
  const pts = [], g = surface((u, v) => {
    const [k, y, inset = 0] = rows[Math.round(v * (rows.length - 1))], o = outline(u, w, l, 0.035), a = Math.atan2(o[1] - c.z, o[0] - c.x), r = hole ? holeR(a) : 0;
    let x = lerp(c.x + Math.cos(a) * r, o[0], k), z = lerp(c.z + Math.sin(a) * r, o[1], k); const s = 1 - inset * 1.2; x *= s; z *= s;
    // hinge groove beside the spine, dented corners, gentle warp; the cover lifts where the worm broke through
    let dy = -0.022 * gauss(x + w / 2 - 0.13, 0.028) * (y === 0 ? 1 : 0) + 0.006 * noise(x / w + 0.5, z / l + 0.5, 3, 4, 7);
    if (hole) dy += 0.055 * (0.4 + 0.6 * Math.sin(a * 5 + 1)) * gauss(k, 0.16);
    pts.push(x / w + 0.5 + Math.cos(a) * -y / w * 0.8, z / l + 0.5 + Math.sin(a) * -y / l * 0.8); return V(x, y + dy, z);
  }, nu, rows.length - 1, true);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pts, 2)); return g;
}
/** worn leather or cloth with stamped gold. tool(u,v) 0..1 = gold leaf */
function leather({ hue, light, tool: tool0, edge, size = 1024, cloth = false }) {
  const tool = memo(size, tool0), grain = memo(size, (u, v) => { if (cloth) return 0.5 + 0.28 * Math.sin(u * 2 * PI * 150) * Math.sin(v * 2 * PI * 200); const w = worley(u, v, 54, 72, 6); return smooth(0.02, 0.32, w.d2 - w.d1); });
  const scuff = memo(size, (u, v) => clamp(smooth(0.86, 1.0, ridged(u, v, 5, 7, 4, 17)) * 0.55 + (edge ? edge(u, v) * (0.75 + 0.9 * fbm(u, v, 9, 9, 4, 41)) : 0)));
  const flake = memo(size, (u, v) => smooth(-0.36, -0.12, fbm(u, v, 14, 18, 4, 66)));
  return phys({ clearcoat: 0.25, clearcoatRoughness: 0.45, ...bake({ size, bump: 1.5,
    height: (u, v) => 0.55 + 0.1 * grain(u, v) + 0.16 * fbm(u, v, 4, 4, 5, 11) - 0.2 * tool(u, v) - 0.14 * scuff(u, v),
    color: (u, v) => { const n = clamp(0.4 + 0.9 * fbm(u, v, 3, 4, 5, 23) + 0.25 * (grain(u, v) - 0.6)), b = mix(mix(rgb(hue), rgb(light), n), rgb(0xa9794c), 0.72 * scuff(u, v)); return mix(b, mix(rgb(0xb98327), rgb(0xffdc8a), clamp(0.5 + fbm(u, v, 6, 6, 3, 3))), tool(u, v) * flake(u, v)); },
    rough: (u, v) => clamp(lerp(0.55 + 0.25 * fbm(u, v, 6, 6, 3, 5) + 0.2 * scuff(u, v), 0.24, tool(u, v) * flake(u, v))), metal: (u, v) => tool(u, v) * flake(u, v) }) });
}
const line = (d, w) => 1 - smooth(w * 0.55, w, Math.abs(d));
/** double-ruled border with corner fans, in world units */
function coverTool(w, l) {
  return (u, v) => { const x = Math.abs(u - 0.5) * w, z = Math.abs(v - 0.5) * l, ex = w / 2 - x, ez = l / 2 - z, e = Math.min(u < 0.5 ? ex - 0.1 : ex, ez), cx = w / 2 - (u < 0.5 ? 0.23 : 0.13) - x, cz = l / 2 - 0.13 - z, cr = Math.hypot(cx, cz), ca = Math.atan2(cz, cx);
    let g = Math.max(line(e - 0.07, 0.009), line(e - 0.115, 0.005));
    if (cx > 0 && cz > 0) { g = Math.max(g, line(cr - 0.24, 0.007), line(cr - 0.27, 0.005), cr < 0.23 ? line(cr - 0.2 * Math.pow(Math.abs(Math.sin(ca * 6)), 0.6), 0.009) : 0, cr < 0.045 ? 1 : 0); }
    return g; };
}
const coverEdge = (w, l) => (u, v) => { const d = Math.min((0.5 - Math.abs(u - 0.5)) * w, (0.5 - Math.abs(v - 0.5)) * l), c = Math.hypot(Math.max(0, 0.16 - (0.5 - Math.abs(u - 0.5)) * w), Math.max(0, 0.16 - (0.5 - Math.abs(v - 0.5)) * l)); return clamp(1 - smooth(0.004, 0.034, d) + smooth(0.16, 0.23, c)); };
const BANDS = [0.17, 0.34, 0.5, 0.66, 0.83];

let paperMat, crumbMat, threadMat, headbandMat;
function sharedMaterials() {
  const line64 = (v) => { const k = Math.floor(v * 30), f = v * 30 - k; return Math.pow(Math.sin(PI * f), 0.35) * (0.55 + 0.45 * Math.abs(Math.sin(k * 12.9898) * 43758.5 % 1)); };
  paperMat = phys({ sheen: 0.3, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xe9cf9c), ...bake({ size: 1024, bump: 1.6, repeat: [3, 1],
    height: (u, v) => line64(v) * 0.8 + 0.12 * fbm(u, v, 8, 30, 3, 8),
    color: (u, v) => { const h = line64(v), stain = smooth(0.1, 0.5, fbm(u, v, 5, 3, 4, 31)); return mix(ramp([[0, 0x3d2411], [0.35, 0x8d6a3e], [0.7, 0xc9a873], [1, 0xe2c796]], clamp(h + 0.22 * fbm(u, v, 9, 30, 2, 5))), rgb(0x8a5a2c), 0.55 * stain); },
    rough: (u, v) => 0.82 + 0.3 * fbm(u, v, 12, 12, 3, 4) }) });
  // printed leaf: vertical columns of brush-like marks
  const ink = (u, v) => { if (u < 0.09 || u > 0.91 || v < 0.08 || v > 0.92) return 0; const c = (u - 0.09) / 0.82 * 9, r = (v - 0.08) / 0.84 * 17, fc = c % 1, fr = r % 1, id = Math.floor(c) * 31 + Math.floor(r); if (Math.floor(c) === 8 && r > 9) return 0; const inX = fc > 0.16 && fc < 0.84 && fr > 0.12 && fr < 0.88; return Math.max(inX ? smooth(0.1, 0.3, noise((fc + id * 0.37) % 1, (fr + id * 0.61) % 1, 5, 6, id % 97)) : 0, line(fc - 0.02, 0.025) * 0.6); };
  crumbMat = phys({ ...bake({ size: 1024, bump: 1, height: (u, v) => 0.5 + 0.4 * fbm(u, v, 9, 9, 5, 2), color: (u, v) => { const e = Math.min(u, 1 - u, v, 1 - v); return mix(mix(mix(rgb(0xc9a874), rgb(0xe9d5aa), clamp(0.6 + fbm(u, v, 4, 4, 5, 3))), rgb(0x7a4c22), 0.75 * (1 - smooth(0, 0.1 + 0.05 * fbm(u, v, 9, 9, 3, 1), e))), rgb(0x20140e), 0.95 * ink(u, v)); }, rough: (u, v) => 0.8 + 0.2 * fbm(u, v, 9, 9, 3, 1) }) });
  threadMat = matte({ a: 0x8a6a30, b: 0xf0d79a, roughness: 0.6, height: (u, v) => 0.5 + 0.5 * Math.sin((u + v * 9) * 2 * PI * 2), bump: 2 });
  headbandMat = matte({ a: 0x7a1714, b: 0xe9cf96, roughness: 0.6, height: (u, v) => smooth(-0.3, 0.3, Math.sin(v * 2 * PI * 9)), bump: 1 });
}

function book({ w, l, t, y, rot, hue, light, cloth, hole, seed, at = [0, 0] }, scene) {
  const g = new THREE.Group(); g.position.set(at[0], y, at[1]); g.rotation.y = rot; scene.add(g);
  const h = 0.05, R = rng(seed), mat = leather({ hue, light, cloth, tool: coverTool(w, l), edge: coverEdge(w, l) });
  mesh(board(w, l, h, hole), mat, [0, t, 0], g); mesh(board(w, l, h), mat, [0, h, 0], g);
  // leaves: every gathering has its own jitter, the fore-edge is hollow and the back is round
  const n = 30, J = Array.from({ length: n + 1 }, () => [(R() - 0.5) * 0.02, (R() - 0.5) * 0.022, R() * 0.01]), pw = w - 0.09, pl = l - 0.11, y0 = h - 0.004, y1 = t - h + 0.004;
  const lay = (v) => { const q = v * n, k = Math.min(n - 1, Math.floor(q)), f = q - k; return [J[k], Math.pow(Math.sin(PI * clamp(f, 0.02, 0.98)), 0.4) * 0.008, k]; };
  mesh(surface((u, v) => { const [j, puff, k] = lay(v), o = outline(u, pw, pl, 0.012), s = 1 - Math.pow(2 * v - 1, 2), q = 1 + (puff - j[2] + 0.006 * noise(u, k / n, 40, n, 3)) / 0.9; return V(o[0] * q - 0.02 - 0.075 * s + j[0] * 0.6, lerp(y0, y1, v) + 0.004 * noise(u, k / n, 12, n, 5), o[1] * q + j[1] * 0.6); }, 420, n * 5, true), paperMat, [0, 0, 0], g).castShadow = false; // self-shadowing between leaves only makes stripes
  if (hole) mesh(surface((u, v) => { const [j, puff, k] = lay(v), a = u * 2 * PI - PI, r = holeR(a, k % 5) - 0.015 - puff * 2 + j[0]; return V(hole.x + Math.cos(a) * r, lerp(y0, y1, v), hole.z + Math.sin(a) * r); }, 220, n * 4, true), paperMat, [0, 0, 0], g);
  // rounded spine with raised cords and stamped panels
  const st = (u, v) => { let b = 0; for (const p of BANDS) b = Math.max(b, line(Math.abs(v - p) * l - 0.045, 0.007)); const c = [0, ...BANDS, 1]; for (let i = 0; i < 6; i++) { const m = (c[i] + c[i + 1]) / 2, dz = (v - m) * l, dy = (u - 0.5) * t * 1.35, d = Math.hypot(dz, dy), a = Math.atan2(dy, dz); if (Math.abs(dz) < 0.12) { if (i === 1) b = Math.max(b, line(Math.abs(dy) - 0.1, 0.007) * (Math.abs(dz) < 0.115 ? 1 : 0), line(Math.abs(dz) - 0.11, 0.007) * (Math.abs(dy) < 0.1 ? 1 : 0), Math.abs(dy) < 0.065 && Math.abs(dz) < 0.08 ? smooth(0.12, 0.25, noise(u, v, 34, 60, 5)) : 0); else b = Math.max(b, line(d - 0.075 * (0.55 + 0.45 * Math.abs(Math.cos(a * 2))), 0.009), d < 0.018 ? 1 : 0); } } return Math.max(b, line(v * l - 0.035, 0.008), line((1 - v) * l - 0.035, 0.008)); };
  const sm = leather({ hue, light, cloth, tool: st, edge: (u, v) => { let b = 0; for (const p of BANDS) b = Math.max(b, gauss((v - p) * l, 0.014)); return clamp(0.75 * b * (1 - Math.pow(Math.abs(u * 2 - 1), 3)) + 1 - smooth(0.004, 0.03, Math.min(v, 1 - v) * l)); } });
  mesh(surface((u, v) => { const a = lerp(-PI / 2, PI / 2, u), end = Math.min(v, 1 - v) * l, sh = Math.min(1, Math.pow(end / 0.03, 0.5)) * 0.018 - 0.018; let d = 0; for (const p of BANDS) d += 0.03 * Math.exp(-Math.pow((v - p) * l / 0.021, 4)); const c = Math.cos(a), k = 0.13 + sh + d * Math.pow(c, 0.5); return V(-w / 2 + 0.03 - k * Math.pow(c, 0.8), t / 2 + (t / 2 - 0.004 + sh) * Math.sin(a) + 0, lerp(-l / 2, l / 2, v)); }, 40, 300), sm, [0, 0, 0], g);
  for (const s of [-1, 1]) mesh(taper(Array.from({ length: 9 }, (_, i) => { const a = lerp(-1.25, 1.25, i / 8); return [-w / 2 + 0.03 - 0.1 * Math.cos(a), t / 2 + (t / 2 - 0.05) * Math.sin(a), s * (l / 2 - 0.045)]; }), [0.022, 0.022], { nu: 10, nv: 60 }), headbandMat, [0, 0, 0], g);
  return g;
}

// ---------- scene ----------
export default function build(stage) {
  const { scene } = stage;
  stage.view([0, 2.3, 12], [0, -0.1, 0]);
  stage.light({ rim: 0xd99a3a, fill: 0x5fd3a0 });
 const floor = stage.pedestal({ rank: 4 });
 sharedMaterials();  const gold = metal({ hammer: 0.2, roughness: 0.18, size: 512 }), copper = chitin({ stops: [[0, 0x180b06], [0.5, 0x6b3a1c], [1, 0xc8894a]], metalness: 0.65, size: 512 });

  const T = [0.38, 0.35, 0.42], y1 = floor + 0.006, y2 = y1 + T[0] + 0.006, y3 = y2 + T[1] + 0.006, top = y3 + T[2];
  book({ w: 1.95, l: 2.72, t: T[0], y: y1, rot: PI / 2 + 0.16, hue: 0x0d1016, light: 0x2b3140, seed: 3, at: [0, -0.05] }, scene);
  book({ w: 1.78, l: 2.42, t: T[1], y: y2, rot: -PI / 2 - 0.2, hue: 0x07281c, light: 0x1c5a40, cloth: true, seed: 8, at: [0.03, -0.05] }, scene);
  const RT = PI / 2 - 0.3, topBook = book({ w: 1.66, l: 2.26, t: T[2], y: y3, rot: RT, hue: 0x4a0a0a, light: 0x96201a, seed: 14, hole: { x: 0.04, z: 0 }, at: [-0.02, -0.08] }, scene);
  topBook.updateMatrixWorld(true);
  const hc = topBook.localToWorld(V(0.04, T[2], 0));

  // torn leaves curling out of the hole
  const R = rng(21);
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 15; i++) {
    const a = (i + ring * 0.37 + 0.3 * R()) / 15 * 2 * PI, wd = 0.075 + 0.06 * R(), len = (0.22 + 0.24 * R()) * (1 - ring * 0.13), curl = 0.7 + 1.5 * R() - ring * 0.25, r0 = 0.5 - ring * 0.012, j = R(), tw = (R() - 0.5) * 0.9;
    const g = surface((u, v) => { const th = 1.45 - curl * v * 1.1, s = v * len, out = r0 + s * Math.cos(th) * 0.75 + 0.05 * v * v, up = -0.07 + s * Math.sin(Math.max(th, -0.4)) + 0.02; const wdv = wd * (1 - 0.75 * Math.pow(v, 1.6)) * (1 + 0.3 * noise(v, j, 7, 5, i)), q = (u - 0.5) * 2 * wdv, n = 0.02 * noise(u, v, 4, 5, i + ring * 20);
      const ex = 0.05 * noise(u, 0.4, 7, 3, i * 3 + ring) * smooth(0.6, 1, v), aa = a + tw * v * 0.4; return V(Math.cos(aa) * (out + ex) - Math.sin(aa) * q, up + n + ex + 0.05 * tw * q * 10 * v, Math.sin(aa) * (out + ex) + Math.cos(aa) * q); }, 14, 16);
    mesh(g, crumbMat, [hc.x, hc.y, hc.z], scene);
  }

  // ---- worm ----
  const c = curve([[hc.x, top - 0.42, hc.z], [hc.x + 0.02, top + 0.02, hc.z - 0.02], [hc.x + 0.16, -0.3, -0.16], [0.42, 0.12, -0.3], [0.36, 0.56, -0.34], [0.06, 0.92, -0.18], [-0.12, 1.14, 0.1]]);
  const up = V(0.05, 0.25, -1), N = 9;
  const seg = (t) => { const s = (t * N) % 1; return s; };
  const lobe = (s) => (s < 0.14 ? 0.9 : 0.9 + 0.13 * Math.pow(Math.sin(PI * clamp((s - 0.14) / 0.86, 0.001, 0.999)), 0.6)) - 0.02 * gauss(s - 0.6, 0.045);
  const RW = (t) => 0.4 - 0.03 * t + 0.045 * Math.sin(t * PI);
  const bandAt = (s) => smooth(0.0, 0.018, s) * (1 - smooth(0.122, 0.14, s));
  const rad = (t, a) => { const s = seg(t), belly = Math.pow(clamp(-Math.cos(a)), 2); return RW(t) * (lobe(s) + 0.032 * Math.sqrt(Math.max(0, Math.sin(PI * clamp(s / 0.14))))) * (1 + 0.05 * gauss(Math.abs(a) - 1.75, 0.35) * Math.sin(PI * s) - 0.03 * belly); };
  const belly = (u) => smooth(0.3, 0.42, Math.abs(u - 0.5));
  const wr = memo(2048, (u, v) => { const s = seg(v), w = 0.02 * noise(u, v, 9, 11, 5); return Math.max(0.8 * gauss(s - 0.6 + w * 0.5, 0.03), 0.4 * gauss(s - 0.8 + w, 0.02), 0.3 * gauss(s - 0.38 + w * 1.6, 0.018), gauss(s - 0.155, 0.02), gauss(s - 0.99, 0.02)); });
  const spot = (u, v) => { const s = seg(v); let k = 0; for (const p of [0.19, 0.81]) k = Math.max(k, 1 - smooth(0.02, 0.026, Math.hypot(u - p, (s - 0.45) * 0.085))); return k; };
  const spotRing = (u, v) => { const s = seg(v); let k = 0; for (const p of [0.19, 0.81]) k = Math.max(k, line(Math.hypot(u - p, (s - 0.45) * 0.085) - 0.029, 0.006)); return k; };
  const skin = phys({ sheen: 0.45, sheenRoughness: 0.35, sheenColor: new THREE.Color(0x9fe8bd), clearcoat: 0.45, clearcoatRoughness: 0.28, iridescence: 0.25, iridescenceIOR: 1.4, emissiveIntensity: 0.22, ...bake({ size: 2048, bump: 1.6,
    height: (u, v) => 0.55 - 0.22 * wr(u, v) + 0.12 * fbm(u, v, 10, 28, 4, 3) + 0.05 * (0.5 - worley(u, v, 60, 90, 4).d1) - 0.16 * spot(u, v) + 0.12 * spotRing(u, v) + (bandAt(seg(v)) ? 0.06 * Math.sin(u * 2 * PI * 70) * gauss(seg(v) - 0.07, 0.03) : 0),
    color: (u, v) => { const s = seg(v), n = fbm(u, v, 6, 14, 5, 9), l = Math.pow(Math.sin(PI * clamp((s - 0.12) / 0.88)), 0.7), b = belly(u);
      let k = ramp([[0, 0x02120b], [0.3, 0x063a24], [0.62, 0x0f6b42], [0.88, 0x2b9a63], [1, 0x63c48c]], clamp(0.78 * l + 0.38 * n - 0.3 * wr(u, v)));
      k = mix(k, ramp([[0, 0x0c2a14], [0.45, 0x3a7d45], [1, 0x9cc574]], clamp(0.85 * l + 0.4 * n - 0.45 * wr(u, v))), 0.8 * b);
      k = mix(k, rgb(0x9a6a30), 0.6 * smooth(0.05, 0.35, n)); k = mix(k, rgb(0x1a0c05), 0.9 * spot(u, v)); return mix(k, ramp([[0, 0xa86a22], [1, 0xffdc8c]], clamp(0.5 + 0.9 * n)), clamp(bandAt(s) + spotRing(u, v))); },
    rough: (u, v) => clamp(lerp(0.42 + 0.25 * fbm(u, v, 20, 40, 3, 2) + 0.2 * wr(u, v), 0.24, bandAt(seg(v)))), metal: (u, v) => clamp(bandAt(seg(v)) + spotRing(u, v)),
    emit: (u, v) => { const s = seg(v); return mix([0, 0, 0], rgb(0x2f9a63), Math.pow(Math.sin(PI * s), 1.5) * (1 - bandAt(s))); } }) });
  mesh(sweep(c, rad, { up, nu: 112, nv: 560 }), skin, [0, 0, 0], scene);
  const fuzz = phys({ color: 0x8fcf94, roughness: 0.7, sheen: 0.4, sheenColor: new THREE.Color(0xd8ffd8) });
  const F = Array.from({ length: 401 }, (_, i) => frameAt(c, i / 400, up));
  hairs(8000, (i, r) => { let t = 0.24 + 0.72 * r(); t = (Math.floor(t * N) + 0.3 + 0.6 * r()) / N; const f = F[Math.round(clamp(t) * 400)], a = (r() * 2 - 1) * PI, d = f.n.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.b, Math.sin(a)); return { p: f.p.clone().addScaledVector(d, rad(t, a) - 0.004), dir: d.addScaledVector(f.t, 0.5) }; }, { length: 0.06, radius: 0.0022, mat: fuzz, parent: scene });

  const claw = chitin({ stops: [[0, 0x4a2410], [0.5, 0xa8652e], [1, 0xe6ad62]], metalness: 0.55, iridescence: 0.3, size: 512 });
  // fleshy prolegs low down, small hooked true legs on the chest
  const foot = phys({ sheen: 0.45, sheenColor: new THREE.Color(0x9fe8bd), clearcoat: 0.4, clearcoatRoughness: 0.3, ...bake({ size: 512, bump: 1.6, height: (u, v) => 0.5 + 0.1 * Math.sin(v * 2 * PI * 5) + 0.3 * fbm(u, v, 6, 6, 4, 2), color: (u, v, h) => mix(ramp([[0, 0x0b4a2c], [0.55, 0x2f8f58], [0.74, 0x6fb46a], [0.8, 0xb5702f], [1, 0x7a4319]], v), rgb(0x0b3423), 0.6 * (1 - h)), rough: (u, v) => 0.45 + wear(u, v) }) });
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.57) / N; if (t < 0.3 || t > 0.95) continue; const f = frameAt(c, t, up), chest = i > 4;
    for (const s of [-1, 1]) { const a = s * (chest ? 2.25 : 2.35), d = f.n.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.b, Math.sin(a)), o = f.p.clone().addScaledVector(d, rad(t, a) * 0.9);
      if (chest) { const e = f.b.clone().multiplyScalar(s), p = [o, o.clone().addScaledVector(d, 0.13).addScaledVector(e, 0.03), o.clone().addScaledVector(d, 0.2).addScaledVector(e, -0.02).add(V(0, -0.08, 0.02)), o.clone().addScaledVector(d, 0.2).addScaledVector(e, -0.1).add(V(0, -0.15, 0.03))];
        mesh(taper(p, (q) => 0.056 * Math.pow(1 - q, 0.6) * (1 + 0.09 * Math.cos(q * 2 * PI * 3)) + 0.003, { nu: 20, nv: 60 }), claw, [0, 0, 0], scene); }
      else { const p = [o, o.clone().addScaledVector(d, 0.07).add(V(0, -0.02, 0)), o.clone().addScaledVector(d, 0.12).add(V(0, -0.055, 0)), o.clone().addScaledVector(d, 0.15).add(V(0, -0.1, 0))];
        mesh(taper(p, (q) => (0.105 - 0.05 * q + 0.026 * gauss(q - 0.85, 0.1)) * Math.sqrt(clamp(1 - Math.pow(q, 16))) + 0.001, { nu: 28, nv: 50 }), foot, [0, 0, 0], scene); } }
  }

  // ---- head ----
  const head = new THREE.Group(); head.position.set(-0.12, 1.3, 0.34); head.rotation.set(0.1, -0.1, 0.09); scene.add(head);
  const hs = new THREE.SphereGeometry(0.5, 140, 100); { const p = hs.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = smooth(0, 0.5, z), low = smooth(0.05, -0.35, y);
    x *= 1.06 + 0.1 * low * f; y *= 0.94; z *= 0.93; for (const s of [-1, 1]) { const ck = gauss(Math.hypot(x - 0.3 * s, y + 0.17), 0.15) * f; z += 0.06 * ck; x += 0.03 * s * ck; z -= 0.09 * gauss(Math.hypot(x - 0.225 * s, y - 0.05), 0.15) * f; }
    z += 0.05 * gauss(Math.hypot(x, y + 0.13), 0.11) * f; y -= 0.025 * gauss(x, 0.035) * smooth(0.15, 0.4, y); p.setXYZ(i, x, y, z); } hs.computeVertexNormals(); }
  const crown = (u, v) => smooth(0.62, 0.66, v + 0.1 * Math.cos((u - 0.25) * 2 * PI) * -1 + 0.012 * noise(u, v, 12, 6, 3));
  const crownRim = (u, v) => { const k = crown(u, v); return 4 * k * (1 - k); };
  mesh(hs, phys({ sheen: 0.8, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xa8ecc4), clearcoat: 0.7, clearcoatRoughness: 0.18, iridescence: 0.3, emissiveIntensity: 0.16, ...bake({ size: 1024, bump: 1.4,
    height: (u, v) => 0.5 + 0.14 * fbm(u, v, 12, 8, 5, 4) + 0.1 * crown(u, v) + 0.16 * crownRim(u, v) - 0.08 * smooth(0.1, 0.35, 0.5 - worley(u, v, 40, 26, 7).d1),
    color: (u, v) => { const n = fbm(u, v, 5, 4, 5, 8), front = 0.5 + 0.5 * Math.cos((u - 0.25) * 2 * PI); let k = ramp([[0, 0x052a1a], [0.45, 0x14734a], [0.75, 0x37a26c], [1, 0x8fd49a]], clamp(0.2 + 0.55 * front + 0.4 * n - 0.15 * Math.abs(v - 0.45))); for (const q of [0.14, 0.36]) k = mix(k, rgb(0xd98a4e), 0.6 * gauss(Math.hypot((u - q) * 1.6, v - 0.36), 0.075)); k = mix(k, ramp([[0, 0x5a2c12], [1, 0xc27a3c]], clamp(0.5 + n)), 0.92 * crown(u, v)); k = mix(k, rgb(0xf0c062), crownRim(u, v)); return mix(k, rgb(0x0c3a26), 0.55 * smooth(0.28, 0.42, 0.5 - worley(u, v, 40, 26, 7).d1) * smooth(0.45, 0.7, v)); },
    metal: (u, v) => clamp(0.6 * crown(u, v) + crownRim(u, v)), rough: (u, v) => 0.32 + wear(u, v) + 0.15 * fbm(u, v, 9, 9, 3, 2), emit: (u, v) => mix([0, 0, 0], rgb(0x2f9a63), 0.5) }) }), [0, 0, 0], head);
  hairs(800, (i, r) => { const a = r() * 2 * PI, y = lerp(-0.2, 0.93, r()), q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q); if (d.z > 0.45 && y < 0.75) d.z *= -1; return { p: V(d.x * 0.525, d.y * 0.462, d.z * 0.46), dir: d }; }, { length: 0.055, radius: 0.0022, mat: fuzz, parent: head });

  // eyes: near-black wells with a green-amber iris glow low in the ball
  const eyeMat = phys({ clearcoat: 1, clearcoatRoughness: 0.01, emissiveIntensity: 0.55, ...bake({ size: 512, bump: 0.3, height: (u, v) => fbm(u, v, 8, 8, 3, 2), color: (u, v) => { const d = Math.hypot((u - 0.25) * 2, v - 0.5); return mix(rgb(0x050302), rgb(0x3a1c0a), smooth(0.13, 0.2, d) * (1 - smooth(0.24, 0.32, d))); }, rough: () => 0.08, emit: (u, v) => { const d = Math.hypot((u - 0.25) * 2, v - 0.5), a = Math.atan2(v - 0.5, (u - 0.25) * 2), k = smooth(0.13, 0.17, d) * (1 - smooth(0.2, 0.27, d)) * (0.6 + 0.4 * Math.sin(a * 40)) * (0.35 + 0.65 * smooth(0.1, -0.2, v - 0.5)); return mix([0, 0, 0], rgb(0xb9702a), k); } }) });
  const lid = phys({ sheen: 1, sheenColor: new THREE.Color(0xa8ecc4), clearcoat: 0.6, clearcoatRoughness: 0.2, ...bake({ size: 512, bump: 1.4, height: (u, v) => 0.5 + 0.2 * Math.sin(v * 2 * PI * 16) + 0.2 * fbm(u, v, 9, 9, 3, 1), color: (u, v, h) => mix(rgb(0x11543a), rgb(0x4aa978), h), rough: () => 0.4 }) });
  const lens = glass({ color: 0xffffff, attenuation: 0xfff0cc, depth: 6, ior: 1.18, thickness: 0.05, distort: 0.06, roughness: 0.02, envMapIntensity: 0.7 });
  for (const s of [-1, 1]) {
    const eg = new THREE.Group(); eg.position.set(0.215 * s, 0.05, 0.32); eg.rotation.y = 0.14 * s; head.add(eg);
    mesh(new THREE.SphereGeometry(0.17, 64, 48), eyeMat, [0, 0, 0], eg).rotation.set(0.02, -0.14 * s, 0);
    const l = mesh(new THREE.SphereGeometry(0.182, 64, 24, 0, 2 * PI, 0, 0.7), lid, [0, 0, -0.004], eg); l.rotation.set(0.0, 0, -0.17 * s);
    const lw = mesh(new THREE.SphereGeometry(0.182, 64, 24, 0, 2 * PI, 2.38, PI - 2.38), lid, [0, 0, -0.004], eg); lw.rotation.set(0.1, 0, 0);
    const cl = new THREE.MeshBasicMaterial({ color: 0xfff6e6 }); mesh(new THREE.SphereGeometry(0.026, 20, 14), cl, [0.05, 0.062, 0.146], eg).scale.set(1, 1.15, 0.3); mesh(new THREE.SphereGeometry(0.011, 16, 10), cl, [-0.055, -0.06, 0.15], eg).scale.z = 0.3;
    // spectacles
    const sg = new THREE.Group(); sg.position.set(0.237 * s, 0.035, 0.535); sg.rotation.y = 0.13 * s; head.add(sg);
    mesh(new THREE.TorusGeometry(0.212, 0.02, 20, 120), gold, [0, 0, 0], sg); mesh(new THREE.TorusGeometry(0.196, 0.008, 12, 100), gold, [0, 0, 0.012], sg);
    const lg = mesh(surface((u, v) => { const a = u * 2 * PI, r = 0.2 * v; return V(Math.cos(a) * r, Math.sin(a) * r, 0.03 * (1 - v * v)); }, 80, 20, true), lens, [0, 0, 0], sg); lg.castShadow = false;
    mesh(taper([[0.2 * s, 0.07, 0], [0.27 * s, 0.085, -0.03], [0.315 * s, 0.09, -0.16], [0.335 * s, 0.09, -0.42], [0.32 * s, 0.03, -0.62]], (t) => 0.0155 + 0.008 * gauss(t - 0.13, 0.05), { nu: 14, nv: 90 }), gold, [0, 0, 0], sg);
    // antennae: short, ringed, with a soft club
    mesh(taper([[0.15 * s, 0.4, 0.1], [0.23 * s, 0.6, 0.14], [0.36 * s, 0.74, 0.16], [0.5 * s, 0.76, 0.2]], (t) => (0.028 - 0.012 * t) * (1 + 0.2 * Math.sin(t * 90)) + 0.034 * gauss(t - 0.93, 0.07) * smooth(1, 0.985, t), { nu: 20, nv: 200 }), copper, [0, 0, 0], head);
    mesh(new THREE.TorusGeometry(0.034, 0.014, 12, 32), gold, [0.153 * s, 0.41, 0.103], head).rotation.x = -PI / 2 + 0.3;
    // mandibles
    mesh(taper([[0.19 * s, -0.24, 0.4], [0.225 * s, -0.32, 0.46], [0.18 * s, -0.395, 0.5], [0.1 * s, -0.41, 0.52]], (t) => 0.036 * Math.pow(1 - t, 0.6) + 0.003, { nu: 18, nv: 40 }), copper, [0, 0, 0], head);
  }
  mesh(taper([[-0.05, 0.07, 0.548], [-0.02, 0.1, 0.565], [0.02, 0.1, 0.565], [0.05, 0.07, 0.548]], [0.016, 0.016], { nu: 14, nv: 40 }), gold, [0, 0, 0], head);
  mesh(taper([[-0.17, -0.185, 0.475], [-0.09, -0.235, 0.505], [0, -0.25, 0.515], [0.09, -0.235, 0.505], [0.17, -0.185, 0.475]], (t) => 0.013 * Math.pow(Math.sin(PI * clamp(t, 0.02, 0.98)), 0.4), { nu: 10, nv: 50 }), matte({ a: 0x07140d, b: 0x123323, roughness: 0.5 }), [0, 0, 0], head);

  // ---- ribbon, thread, loose leaves, crumbs ----
  const silk = phys({ sheen: 0.1, envMapIntensity: 0.4, sheenColor: new THREE.Color(0xc03020), ...bake({ size: 512, bump: 0.6, height: (u, v) => 0.5 + 0.3 * Math.sin(u * 2 * PI * 40) + 0.2 * fbm(u, v, 3, 9, 3, 2), color: (u, v, h) => mix(rgb(0x4a0807), rgb(0xa81c16), clamp(h)), rough: () => 0.72 }) });
  { const rc = curve([[0.62, y2 + 0.2, 0.55], [0.66, y2 + 0.19, 0.86], [0.69, y2 + 0.13, 1.03], [0.72, y1 + T[0] - 0.02, 1.1], [0.74, y1 + 0.16, 1.17], [0.77, floor + 0.05, 1.22], [0.8, floor + 0.016, 1.3], [0.86, floor + 0.016, 1.42]]);
    mesh(surface((u, v) => { const p = rc.getPointAt(v), q = u - 0.5; return p.add(V(q * 0.13, 0.008 * Math.sin(u * PI * 3 + v * 9) + 0.004, 0.012 * Math.sin(v * 14 + u * 3))).add(V(0, 0, v > 0.985 ? -Math.abs(q) * -0.12 : 0)); }, 16, 140), silk, [0, 0, 0], scene); }
  const leaf = (x, z, y, rot, w, l, bend, sd, tilt = 0) => { const g = mesh(surface((u, v) => { const a = (u - 0.5) * w, b = (v - 0.5) * l, e = Math.min(u, 1 - u, v, 1 - v), rag = 0.018 * noise(u, v, 13, 17, sd) * (1 - smooth(0, 0.06, e)); return V(a + rag, 0.012 + bend * (Math.pow(Math.abs(u - 0.35) * 1.5, 3) + 0.6 * Math.pow(Math.max(0, v - 0.55) * 2, 3) * u) + 0.012 * (1 + noise(u, v, 3, 3, sd)), b + rag); }, 40, 50), crumbMat, [x, y, z], scene); g.rotation.set(tilt, rot, 0); return g; };
  leaf(-0.98, 1.12, floor + 0.03, 0.5, 0.52, 0.7, 0.1, 3, 0.02); leaf(-0.55, 1.36, floor + 0.042, -0.35, 0.42, 0.56, 0.07, 6); leaf(1.36, 0.95, floor + 0.03, -0.5, 0.42, 0.56, 0.1, 9);
  for (let i = 0; i < 46; i++) { const onTop = i < 20, a = R() * 2 * PI, r = onTop ? 0.62 + 0.22 * R() : 1.32 + 0.4 * R(), s = 0.02 + 0.035 * R(), x = Math.cos(a) * r + (onTop ? hc.x : 0), z = Math.sin(a) * r + (onTop ? hc.z : 0); if (!onTop && z < 0.3) continue;
    const g = mesh(surface((u, v) => { const b = u * 2 * PI, q = v * s * (0.7 + 0.6 * (0.5 + noise(u, 0.4, 7, 2, i))); return V(Math.cos(b) * q, 0.35 * s * v * v * Math.sin(b * 2 + i), Math.sin(b) * q); }, 14, 4, true), crumbMat, [x, (onTop ? top : floor) + s * 0.35, z], scene); g.rotation.set((R() - 0.5) * 0.7, R() * 6, (R() - 0.5) * 0.7); }
  // hand-sewn thread along the top cover's hinge
  for (let i = 0; i < 9; i++) { const z = -0.94 + i * 0.235; mesh(taper([[-0.83, T[2] - 0.03, z], [-0.8, T[2] + 0.012, z + 0.005], [-0.72, T[2] + 0.014, z + 0.015], [-0.645, T[2] + 0.008, z + 0.02], [-0.63, T[2] - 0.02, z + 0.02]], [0.0105, 0.0105], { nu: 8, nv: 40 }), threadMat, [0, 0, 0], topBook); if (i < 8) mesh(taper([[-0.64, T[2] + 0.004, z + 0.02], [-0.638, T[2] + 0.014, z + 0.13], [-0.64, T[2] + 0.004, z + 0.255]], [0.0095, 0.0095], { nu: 8, nv: 24 }), threadMat, [0, 0, 0], topBook); }
}
