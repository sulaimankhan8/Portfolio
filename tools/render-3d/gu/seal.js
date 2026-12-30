// Blood Seal: rank 3 silver rhinoceros beetle whose body is a carved seal block, lifted off a fresh cinnabar print.
import * as THREE from 'three';
import { bake, ramp, mix, rgb, wear, HEX } from '../lib/materials.js';
import { V, surface, mesh } from '../lib/parts.js';
import { smooth, clamp, lerp, worley, fbm } from '../lib/noise.js';
import { SILVER, JOINT, phys, limb, beetleLeg, dome, silver, commonMats, once } from './sniffer.js';

const GLYPH = "'Ma Shan Zheng','KaiTi','SimSun',serif";
/** draw on a canvas, get a smooth sampler (u right, v up) → 0..1 per channel. */
function stencil(w, h, draw, blur = 0) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h); if (blur) x.filter = `blur(${blur}px)`; draw(x, w, h);
  const d = x.getImageData(0, 0, w, h).data, px = (i, j, k) => d[(clamp(j, 0, h - 1) * w + clamp(i, 0, w - 1)) * 4 + k] / 255;
  return (u, v, k = 0) => { const a = u * w - 0.5, b = (1 - v) * h - 0.5, i = Math.floor(a), j = Math.floor(b), s = a - i, t = b - j; return lerp(lerp(px(i, j, k), px(i + 1, j, k), s), lerp(px(i, j + 1, k), px(i + 1, j + 1, k), s), t); };
}
/** one face of the block: red channel = raised scrollwork, green = gilded parts */
function carving(x, w, h) {
  const line = (pts, lw, col) => { x.strokeStyle = col; x.lineWidth = lw; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); };
  const R = '#f00', G = '#ff0'; x.globalCompositeOperation = 'lighten';
  const spiral = (cx, cy, r, turns, a0, dir, lw, col = R) => line(Array.from({ length: 90 }, (_, i) => { const t = i / 89, a = a0 + dir * t * turns * Math.PI * 2, q = r * (1 - 0.86 * t); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; }), lw, col);
  // frame and key-fret band
  x.strokeStyle = G; x.lineWidth = h * 0.028; x.strokeRect(w * 0.075, h * 0.09, w * 0.85, h * 0.82); 
  const n = 9, bw = w * 0.77 / n, y0 = h * 0.145, bh = h * 0.115;
  for (let i = 0; i < n; i++) { const a = w * 0.115 + i * bw; line([[a, y0 + bh], [a, y0], [a + bw * 0.78, y0], [a + bw * 0.78, y0 + bh * 0.72], [a + bw * 0.36, y0 + bh * 0.72], [a + bw * 0.36, y0 + bh * 0.38]], h * 0.017, R); }
  line([[w * 0.1, h * 0.3], [w * 0.9, h * 0.3]], h * 0.014, G);
  // mirrored ruyi clouds around a gilded sun disc
  for (const s of [-1, 1]) { const X = (k) => w / 2 + s * k * w, dir = s;
    spiral(X(0.13), h * 0.53, h * 0.125, 1.7, s > 0 ? Math.PI : 0, dir, h * 0.03); spiral(X(0.29), h * 0.47, h * 0.105, 1.6, s > 0 ? Math.PI * 0.8 : Math.PI * 0.2, dir, h * 0.027);
    spiral(X(0.31), h * 0.71, h * 0.11, 1.6, s > 0 ? Math.PI * 1.2 : -Math.PI * 0.2, -dir, h * 0.027); spiral(X(0.13), h * 0.76, h * 0.085, 1.5, s > 0 ? Math.PI : 0, -dir, h * 0.024);
    line([[X(0.02), h * 0.86], [X(0.1), h * 0.855], [X(0.22), h * 0.83], [X(0.3), h * 0.835], [X(0.385), h * 0.8]], h * 0.024, R); line([[X(0.385), h * 0.36], [X(0.36), h * 0.44], [X(0.385), h * 0.56], [X(0.365), h * 0.68]], h * 0.02, R); }
  x.fillStyle = G; x.beginPath(); x.arc(w / 2, h * 0.655, h * 0.05, 0, 7); x.fill(); x.strokeStyle = G; x.lineWidth = h * 0.014; x.beginPath(); x.arc(w / 2, h * 0.655, h * 0.078, 0, 7); x.stroke();
}
export default async function build(stage) {
  const { scene } = stage;
  stage.view([0, 2.3, 12], [0, -0.1, 0]);
  stage.light({ rim: HEX.blood, fill: 0xb08a70 });
  const floor = stage.pedestal({ rank: 3, y: -1.75, r: 1.95 }), M = commonMats();

  const bug = new THREE.Group(); bug.position.set(0.22, floor + 0.2, -0.42); bug.rotation.set(0, -0.8, 0); bug.rotateX(-0.17); scene.add(bug); bug.updateMatrixWorld(true);
  const W = (x, y, z) => bug.localToWorld(V(x, y, z)), put = (geo, mat) => mesh(geo, mat, [0, 0, 0], bug);

  // ---- seal block: rounded square section, four carved faces, waisted under the shell
  const hw = 0.66, hd = 0.72, BH = 1.14, corner = 0.12, cut = stencil(1024, 1024 * 0.8 | 0, carving, 2.2);
  const edge = (u, w, d, c) => { // u 0..1 around; each face owns a quarter. returns point + outward normal
    const f = Math.floor(u * 4) % 4, t = u * 4 - Math.floor(u * 4), L = f % 2 ? d : w, D = f % 2 ? w : d, arc = c * Math.PI / 2, half = L - c, tot = half * 2 + arc, s = t * tot;
    let x, y, nx, ny; if (s < arc / 2) { const a = Math.PI / 4 * (1 - s / (arc / 2)); x = -half - c * Math.sin(a); y = D - c + c * Math.cos(a); nx = -Math.sin(a); ny = Math.cos(a); } else if (s > tot - arc / 2) { const a = Math.PI / 4 * (1 - (tot - s) / (arc / 2)); x = half + c * Math.sin(a); y = D - c + c * Math.cos(a); nx = Math.sin(a); ny = Math.cos(a); } else { x = -half + (s - arc / 2); y = D; nx = 0; ny = 1; }
    const q = f * Math.PI / 2, C = Math.cos(q), S = Math.sin(q); return [x * C + y * S, -x * S + y * C, nx * C + ny * S, -nx * S + ny * C]; };
  const prof = (v) => 0.045 * smooth(0.12, 0, v) - 0.1 * smooth(0.84, 1, v) - 0.03 * Math.sin(Math.PI * v); // flared foot, shoulders tucked under the shell
  const relief = (u, v) => { const t = (u * 4) % 1, k = smooth(0.02, 0.05, v) * (1 - smooth(0.95, 0.98, v)); return cut(t, v, 0) * k; };
  const block = surface((u, v) => { const [x, z, nx, nz] = edge(u, hw, hd, corner), o = prof(v) + 0.022 * relief(u, v); return V(x + nx * o, v * BH, z + nz * o); }, 720, 180, true);
  const carved = once(relief, 1536), gild = (u, v) => smooth(0.3, 0.6, cut((u * 4) % 1, v, 1)) * (carved(u, v) > 0 ? 1 : 0);
  put(block, phys({ metalness: 1, anisotropy: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.2, ...bake({ size: 1536, bump: 6,
    height: (u, v) => 0.4 + 0.3 * carved(u, v) + 0.012 * fbm(u, v, 4, 256, 2, 6) + 0.02 * fbm(u, v, 24, 8, 3, 3),
    color: (u, v) => { const r = carved(u, v), t = (u * 4) % 1, inF = smooth(0.09, 0.11, t) * smooth(0.91, 0.89, t) * smooth(0.1, 0.13, v) * smooth(0.9, 0.87, v), n = 0.12 * fbm(u, v, 12, 6, 4, 8); const s = ramp(SILVER, clamp(lerp(0.54, lerp(0.27, 0.88, smooth(0.15, 0.7, r)), Math.max(inF, r)) + n)); return mix(s, ramp([[0, 0x7a4312], [0.5, 0xd89c3c], [1, 0xffe2a0]], clamp(0.55 + 2 * n + 0.2 * r)), gild(u, v)); },
    rough: (u, v) => clamp(0.3 + wear(u, v) + 0.15 * (1 - carved(u, v)) + 0.06 * fbm(u, v, 4, 200, 2, 4), 0.1, 1) }) }));
  const lid = (y, o, mat, flip = 1) => { const g = surface((u, v) => { const [x, z, nx, nz] = edge(u, hw, hd, corner), k = v; return V((x + nx * o) * k, y, (z + nz * o) * k); }, 160, 8, true); put(g, mat); };
  lid(BH, -0.1, M.joint);
  // gilded moulding at the foot
  { const y = 0.035, o = 0.05, k = 0.026; put(surface((u, v) => { const [x, z, nx, nz] = edge(u, hw, hd, corner), a = v * Math.PI * 2, q = o + k * Math.cos(a); return V(x + nx * q, y + k * Math.sin(a), z + nz * q); }, 240, 16, true), M.gold); }

  // ---- cinnabar paste: thick wet band that squeezes out around the foot of the block
  const paste = phys({ metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.4, sheenColor: new THREE.Color(0xff5030), ...bake({ bump: 3.5, height: (u, v) => 0.5 + 0.55 * fbm(u, v, 24, 3, 5, 7), color: (u, v, h) => ramp([[0, 0x3a0302], [0.5, 0x9c0f09], [1, 0xd92a17]], clamp(h * 1.02 - 0.06)), rough: (u, v, h) => clamp(0.18 + 0.55 * smooth(0.55, 0.25, h) + wear(u, v)) }) });
  const ooze = (u) => 0.5 + 0.9 * fbm(u, 0.3, 14, 4, 3, 12);
  put(surface((u, v) => { const [x, z, nx, nz] = edge(u, hw, hd, corner), k = ooze(u), top = 0.02 + 0.045 * k, a = lerp(Math.PI * 0.62, -Math.PI * 0.5, v), b = 0.055 + 0.03 * k; let o = 0.02 + b * Math.cos(a), y = -0.05 + (Math.sin(a) > 0 ? top + 0.04 : 0.09) * Math.sin(a); if (v > 0.9) { o = lerp(0.02, -0.05, (v - 0.9) / 0.1); y = -0.14; } return V(x + nx * o, y, z + nz * o); }, 480, 40, true), paste);
  lid(-0.13, -0.02, paste);
  // drips and fallen drops of wet paste
  for (const [u, L] of [[0.045, 0.1], [0.1, 0.17], [0.185, 0.08], [0.33, 0.12], [0.44, 0.07], [0.8, 0.13], [0.87, 0.08], [0.93, 0.15]]) { const [x, z, nx, nz] = edge(u, hw, hd, corner), o = 0.05, a = W(x + nx * o, -0.08, z + nz * o); const b = a.clone(); b.y = Math.max(floor + 0.02, a.y - L); mesh(limb([a, a.clone().lerp(b, 0.5), b], (t) => 0.034 - 0.022 * Math.sin(Math.PI * clamp(t * 0.8)) + 0.006 * t, { nu: 20, nv: 40, cap: 0.1, cap2: 0.2, up: V(0, 0, 1) }), paste, [0, 0, 0], scene); if (L > 0.11) { const d = mesh(new THREE.SphereGeometry(0.06 * (0.6 + L * 3), 36, 20), paste, [a.x - 0.02, floor + 0.006, a.z + 0.03], scene); d.scale.set(1.25, 0.2, 0.95); } }

  // ---- wing cases: squared dome that caps the block, brushed along its length
  const N = 6, groove = (u) => { const f = ((u * N) % 1 + 1) % 1; return 1 - smooth(0, 0.16, Math.min(f, 1 - f)); };
  const cap = new THREE.Group(); cap.position.y = BH - 0.02; bug.add(cap);
  const back = dome({ z0: 0.3, L: 1.16, n: 2.7, reach: 1.63, relief: (u) => -0.014 * groove(u), section: (q) => { const e = Math.pow(1 - Math.pow(q, 3.4), 1 / 2.4); return { w: 0.79 * e, h: 0.62 * e * (0.86 + 0.14 * smooth(0, 0.35, q)), d: 0.4 * e }; } });
  const cloud = stencil(512, 512, (x, w, h) => { x.strokeStyle = '#fff'; x.lineCap = 'round'; for (const [cx, cy, r, d] of [[0.42, 0.72, 0.13, 1], [0.6, 0.55, 0.15, -1], [0.4, 0.36, 0.12, 1]]) { x.lineWidth = w * 0.018; x.beginPath(); for (let i = 0; i < 80; i++) { const t = i / 79, a = d * t * 10 + 1, q = r * (1 - 0.85 * t); x.lineTo((cx + Math.cos(a) * q) * w, (cy + Math.sin(a) * q * 0.9) * h); } x.stroke(); } }, 1.2);
  const wings = silver({ bump: 4, anisotropy: 0.8, tint: 0.74, relief: (u, v) => 0.62 - 0.3 * groove(u) + 0.03 * fbm(u, v, 128, 2, 2, 4) - 0.1 * (1 - smooth(0.1, 0.3, worley(u, v, 30, 30, 4).d1)), shade: (u, v) => 0.55 * groove(u) + 0.3 * smooth(0.84, 1, u) + 0.3 * (1 - smooth(0, 0.08, v)) + 0.16 * smooth(0.1, 0.5, fbm(u, v, 3, 3, 4, 71)) });
  for (const g of back.cases(180, 200)) mesh(g, wings, [0, 0, 0], cap);
  mesh(back.body(0.95), M.joint, [0, 0, 0], cap);
  for (const s of [-1, 1]) { mesh(limb(Array.from({ length: 50 }, (_, i) => back.point(s, 1, 0.1 + i / 49 * 0.89, 0.006)), () => 0.026, { nu: 14, nv: 200, cap: 0.01 }), M.gold, [0, 0, 0], cap); mesh(limb(Array.from({ length: 40 }, (_, i) => back.point(s, 0.006, 0.02 + i / 39 * 0.9, 0.0)), () => 0.013, { nu: 10, nv: 120, cap: 0.01 }), M.gold, [0, 0, 0], cap); }

  // ---- thorax shield: broad saddle over the front of the block with a forward horn
  const thx = (t, a) => { const w = 0.36 + 0.4 * (1 - smooth(0.32, 0.97, t)) - 0.08 * (1 - smooth(0, 0.25, t)), c = Math.abs(a); const k = Math.pow(Math.pow(Math.abs(Math.sin(a)), 2.5) + Math.pow(Math.abs(Math.cos(a)) / (c < Math.PI / 2 ? 0.84 : 0.5), 2.5), -1 / 2.5); return w * k * (1 + 0.05 * Math.exp(-((a / 0.22) ** 2)) * smooth(0.2, 0.7, t)); };
  const shield = silver({ bump: 4, anisotropy: 0, tint: 0.74, relief: (u, v) => 0.62 - 0.22 * (1 - smooth(0.1, 0.36, worley(u, v, 44, 18, 4).d1)) * smooth(0.1, 0.35, Math.abs(u - 0.5)) * smooth(0.93, 0.86, v), shade: (u, v) => 0.25 * (1 - smooth(0.1, 0.36, worley(u, v, 44, 18, 4).d1)) * smooth(0.1, 0.35, Math.abs(u - 0.5)) * smooth(0.93, 0.86, v) + 0.35 * smooth(0.88, 1, v) + 0.4 * (1 - smooth(0.04, 0.16, v)) });
  put(limb([[0, BH + 0.02, 0.16], [0, BH + 0.0, 0.5], [0, BH - 0.06, 1.0]], thx, { nu: 120, nv: 110, cap: 0.07, cap2: 0.025, up: V(0, 1, 0) }), shield);
  const hornMat = silver({ bump: 2.6, tint: 0.72, roughness: 0.2, anisotropy: 0.3, relief: (u, v) => 0.62 + 0.1 * Math.sin(v * 170) * smooth(0.62, 0.3, v) + 0.04 * fbm(u, v, 40, 3, 3, 4), shade: (u, v) => 0.22 * (0.5 - 0.5 * Math.sin(v * 170)) * smooth(0.62, 0.3, v) + 0.3 * (1 - smooth(0.02, 0.12, v)) });
  put(limb([[0, BH + 0.46, 0.46], [0, BH + 0.7, 0.62], [0, BH + 0.86, 0.9], [0, BH + 0.86, 1.24]], (t) => 0.02 + 0.075 * Math.pow(1 - t, 0.7) + 0.09 * (1 - smooth(0, 0.3, t)), { nu: 32, nv: 130, cap: 0.03, up: V(0, 1, -1) }), hornMat);

  { const loop = Array.from({ length: 41 }, (_, i) => { const a = i / 40 * Math.PI * 2 - Math.PI, q = thx(0.95, a) + 0.004; return V(Math.sin(a) * q, BH - 0.055 + Math.cos(a) * q, 0.965); }); put(limb(loop, () => 0.018, { nu: 12, nv: 180, cap: 0.005 }), M.gold); }
  // ---- head: small wedge, great forked horn sweeping up, ruby eyes
  const H = new THREE.Group(); H.position.set(0, BH - 0.1, 1.02); H.rotation.x = 0.1; bug.add(H); const hp = (g, m) => mesh(g, m, [0, 0, 0], H);
  const plain = silver({ size: 512, bump: 2.2, tint: 0.74, relief: (u, v) => 0.62 - 0.18 * (1 - smooth(0.1, 0.34, worley(u, v, 20, 26, 9).d1)) * smooth(0.84, 0.72, v), shade: (u, v) => 0.2 * (1 - smooth(0.1, 0.34, worley(u, v, 20, 26, 9).d1)) * smooth(0.84, 0.72, v) + 0.35 * (1 - smooth(0.02, 0.2, v)) });
  hp(limb([[0, 0.02, -0.16], [0, 0.03, 0.1], [0, -0.03, 0.3], [0, -0.09, 0.47]], (t, a) => (0.3 - 0.1 * smooth(0.25, 0.8, t)) * (1 - 0.22 * Math.abs(Math.cos(a))), { nu: 64, nv: 80, cap: 0.12, cap2: 0.3, up: V(0, 1, 0) }), plain);
  const hc = [[0, 0.06, 0.14], [0, 0.2, 0.4], [0, 0.46, 0.64], [0, 0.82, 0.74], [0, 1.14, 0.66]];
  hp(limb(hc, (t) => (0.135 - 0.075 * smooth(0, 0.75, t) + 0.022 * smooth(0.8, 1, t)), { nu: 36, nv: 180, cap: 0.04, cap2: 0.05, up: V(0, 0, 1) }), hornMat);
  // brow ridge and dark upper lip
  hp(limb([[-0.17, 0.02, 0.36], [0, 0.0, 0.47], [0.17, 0.02, 0.36]], (t) => 0.034 * (0.6 + 0.4 * Math.sin(Math.PI * t)), { nu: 18, nv: 60 }), M.gold);
  hp(limb([[-0.1, -0.12, 0.4], [0, -0.13, 0.5], [0.1, -0.12, 0.4]], () => 0.05, { nu: 20, nv: 50, cap: 0.2 }), M.joint);
  for (const s of [-1, 1]) {
    hp(limb([[-0.02 * s, 1.02, 0.7], [0.03 * s, 1.1, 0.685], [0.13 * s, 1.24, 0.62], [0.27 * s, 1.34, 0.5], [0.33 * s, 1.33, 0.36]], (t) => (0.066 * Math.pow(1 - t, 0.7) + 0.01) * lerp(0.62, 1, smooth(0, 0.3, t)), { nu: 24, nv: 70, cap: 0.05 }), plain);
    const socket = [0.262 * s, 0.07, 0.1]; const so = hp(new THREE.TorusGeometry(0.084, 0.018, 14, 60), M.gold); so.position.set(...socket); so.rotation.y = Math.PI / 2 - 0.35 * s;
    const e = hp(new THREE.SphereGeometry(0.082, 40, 28), phys({ color: 0xb00a1c, emissive: 0x5a0209, emissiveIntensity: 0.5, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02 })); e.position.set(...socket);
    // elbowed antenna with a fanned three-leaf club
    const A = V(0.2 * s, -0.02, 0.27), B = V(0.37 * s, 0.13, 0.42), C = V(0.47 * s, 0.33, 0.58);
    hp(limb([A, B], [0.024, 0.03], { nu: 14, nv: 24, cap: 0.1 }), M.joint); for (let i = 0; i < 5; i++) hp(limb([B.clone().lerp(C, i / 5), B.clone().lerp(C, (i + 1.2) / 5)], (t) => 0.02 + 0.008 * t, { nu: 12, nv: 16, cap: 0.25 }), M.joint);
    for (let i = -1; i <= 1; i++) hp(limb([C, C.clone().add(V((0.03 + i * 0.05) * s, 0.09, 0.06 - i * 0.03)), C.clone().add(V((0.05 + i * 0.1) * s, 0.18, 0.09 - i * 0.05))], (t) => 0.036 * Math.pow(Math.sin(Math.PI * (0.15 + 0.7 * t)), 0.7), { nu: 14, nv: 30, cap: 0.12 }), M.gold);
    hp(limb([[0.09 * s, -0.12, 0.38], [0.15 * s, -0.17, 0.5], [0.07 * s, -0.19, 0.6]], (t) => 0.045 * (1 - t) + 0.006, { nu: 16, nv: 30 }), M.joint);
  }

  // ---- six legs brace the raised seal on the plinth
  [[0.62, 0.62, [1.0, BH + 0.02, 0.98], [1.13, 1.06], [1.2, 1.27]], [0.7, 0.05, [1.17, BH + 0.02, 0.1], [1.3, 0.12], [1.5, 0.2]], [0.68, -0.42, [1.08, BH - 0.02, -0.66], [1.2, -0.84], [1.32, -1.0]]].forEach(([x, z, k, a, t], i) => { for (const s of [-1, 1]) {
    const g = (px, pz, y) => { const w = W(px * s, 0, pz); w.y = y; return w; };
    beetleLeg({ root: W(x * s, BH - 0.12, z), knee: W(k[0] * s, k[1], k[2]), ankle: g(a[0], a[1], floor + 0.18), toe: g(t[0], t[1], floor), r: 0.118, floor, plateMat: M.leg, jointMat: M.joint, trimMat: M.gold, hairMat: M.hair, parent: scene, seed: i * 2 + (s > 0) + 3, hair: 30 }); } });

  // ---- the document: aged paper, ruled columns, brush line and the fresh 律 print
  const PW = 1.16, PH = 1.28, sq = { x: 0.58, y: 0.47, s: 0.62 }; // print centre and width in paper units (u, v, share of width)
  const page = stencil(1024, 1200, (x, w, h) => { x.strokeStyle = '#c00'; x.lineWidth = 2.5; for (let i = 0; i <= 7; i++) { const a = w * (0.1 + 0.8 * i / 7); x.beginPath(); x.moveTo(a, h * 0.07); x.lineTo(a, h * 0.93); x.stroke(); } x.lineWidth = 6; x.strokeRect(w * 0.08, h * 0.055, w * 0.84, h * 0.89);
    x.globalCompositeOperation = 'lighter'; x.fillStyle = '#0f0'; x.font = `${w * 0.13}px ${GLYPH}`; x.textAlign = 'center'; x.textBaseline = 'middle'; [...'立此为据'].forEach((c, i) => x.fillText(c, w * 0.157, h * (0.3 + i * 0.13))); });
  const stamp = stencil(1024, 1024, (x, w) => { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(w * 0.05, w * 0.05, w * 0.9, w * 0.9, w * 0.035); x.fill(); x.strokeStyle = '#000'; x.lineWidth = w * 0.014; x.strokeRect(w * 0.105, w * 0.105, w * 0.79, w * 0.79); x.fillStyle = '#000'; x.strokeStyle = '#000'; x.font = `bold ${w * 0.76}px ${GLYPH}`; x.lineWidth = w * 0.022; x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle'; const m = x.measureText('律'), oy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, ox = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2; x.fillText('律', w / 2 + ox, w / 2 + oy); x.strokeText('律', w / 2 + ox, w / 2 + oy); }, 1);
  const ink = once((u, v) => { const a = (u - sq.x) / sq.s + 0.5 + 0.006 * fbm(u, v, 40, 40, 2, 3), b = (v - sq.y) * (PH / PW) / sq.s + 0.5 + 0.006 * fbm(u, v, 40, 40, 2, 5); if (a <= 0 || a >= 1 || b <= 0 || b >= 1) return 0; const worn = smooth(0.66, 0.86, 0.5 + fbm(u, v, 40, 40, 4, 17) * 0.8), edge = Math.min(a, 1 - a, b, 1 - b); return smooth(0.35, 0.65, stamp(a, b) + 0.25 * fbm(u, v, 90, 90, 2, 8)) * (1 - worn * (0.35 + 0.65 * (1 - smooth(0.06, 0.16, edge)))); }, 1536);
  const fibre = once((u, v) => 0.5 + 0.35 * fbm(u, v, 8, 8, 5, 3) + 0.25 * fbm(u, v, 90, 12, 2, 9), 1536);
  const paper = phys({ metalness: 0, clearcoat: 0.0, ...bake({ size: 1536, bump: 2.5, height: (u, v) => 0.4 + 0.14 * fibre(u, v) + 0.05 * ink(u, v) * (1 + fbm(u, v, 50, 50, 3, 2)),
    color: (u, v) => { const e = Math.min(u, 1 - u, v, 1 - v), age = clamp(0.75 * (1 - smooth(0, 0.16, e + 0.05 * fbm(u, v, 9, 9, 4, 6))) + 0.45 * smooth(0.05, 0.5, fbm(u, v, 3, 3, 5, 44))); let c = mix(mix(rgb(0xe3d1a6), rgb(0xcdb383), fibre(u, v)), rgb(0x8a6234), age * 0.75); c = mix(c, rgb(0xa8412c), 0.5 * smooth(0.2, 0.7, page(u, v, 0))); c = mix(c, rgb(0x1d1612), 0.9 * smooth(0.3, 0.6, page(u, v, 1)) * (1 - 0.3 * fibre(u, v))); const k = ink(u, v); return mix(c, ramp([[0, 0x8c0a08], [0.5, 0xc4160f], [1, 0xe02c1c]], clamp(0.5 + 0.8 * fbm(u, v, 14, 14, 4, 23))), k); },
    rough: (u, v) => lerp(0.86, 0.24 + 0.15 * fbm(u, v, 20, 20, 3, 4), ink(u, v)) }) });
  const sheet = new THREE.Group(); sheet.position.set(-0.64, floor + 0.012, 0.86); sheet.rotation.y = 0.16; scene.add(sheet);
  const curl = (u, v) => { const k = (a, b, r, h) => { const d = Math.hypot((u - a) * PW, (v - b) * PH); return h * Math.pow(clamp(1 - d / r), 2); }; return  k(0, 0, 0.42, 0.17) + k(1, 0, 0.36, 0.1) + k(0, 1, 0.45, 0.2) + k(1, 1, 0.3, 0.05) + 0.4 * Math.pow(smooth(0.05, 1.25, v), 1.4) + 0.006 * (1 + fbm(u, v, 3, 3, 3, 5)); };
  const sheetAt = (u, v, o = 0) => { const wob = 0.006 * fbm(u, v, 16, 16, 3, 9), h = curl(u, v), pull = 1 - 0.3 * Math.max(0, h); return V((u - 0.5) * PW + wob, h + o, -(v - 0.5) * PH * pull + wob); };
  mesh(surface((u, v) => sheetAt(u, v, 0.006), 120, 140), paper, [0, 0, 0], sheet);
  { const rim = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]; for (const [a, b, c, d] of rim) mesh(limb(Array.from({ length: 30 }, (_, i) => sheetAt(lerp(a, c, i / 29), lerp(b, d, i / 29), 0.003)), () => 0.005, { nu: 6, nv: 100, cap: 0.005 }), phys({ color: 0xb79a68, roughness: 0.9 }), [0, 0, 0], sheet); }
}
