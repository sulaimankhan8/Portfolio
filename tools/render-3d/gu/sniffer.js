// Gold-Sniffing: rank 3 silver snout weevil testing a ruby ring among raw nuggets.
// Also exports the beetle anatomy helpers (limb, beetleLeg, dome) that seal.js reuses.
import * as THREE from 'three';
import { metal, bake, ramp, mix, rgb, wear, HEX } from '../lib/materials.js';
import { V, curve, frameAt, surface, hairs, mesh } from '../lib/parts.js';
import { smooth, clamp, lerp, worley, fbm, ridged, rng, rand } from '../lib/noise.js';

export const SILVER = [[0, 0x15181d], [0.3, 0x4a515b], [0.62, 0xa3abb5], [0.85, 0xd3d8de], [1, 0xf3f5f7]];
export const JOINT = [[0, 0x0a0b0e], [0.55, 0x23262d], [1, 0x59606c]];
export const phys = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });

/** smooth 3D value noise, 0..1 (for lumps on closed shapes, no seams) */
export function noise3(x, y, z, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - xi), b = f(y - yi), c = f(z - zi);
  const h = (i, j, k) => rand((xi + i) * 1.37 + (yi + j) * 17.13 + (zi + k) * 57.7 + seed * 3.1);
  const e = (k) => lerp(lerp(h(0, 0, k), h(1, 0, k), a), lerp(h(0, 1, k), h(1, 1, k), a), b);
  return lerp(e(0), e(1), c);
}
/** averages the normals of a grid row that collapses to a point, so closed ends shade smoothly */
export function closePoles(g, nu, nv) {
  const N = g.attributes.normal, P = g.attributes.position, w = nu + 1;
  for (const j of [0, nv]) {
    const p0 = V().fromBufferAttribute(P, j * w), p1 = V().fromBufferAttribute(P, j * w + (nu >> 1)); if (p0.distanceTo(p1) > 1e-3) continue;
    const m = V(), k = j ? nv - 1 : 1; for (let i = 0; i < nu; i++) m.add(V().fromBufferAttribute(N, k * w + i)); m.normalize(); for (let i = 0; i <= nu; i++) N.setXYZ(j * w + i, m.x, m.y, m.z);
  }
  return g;
}
/** closed limb with rounded ends: r(t, angle) world radius, cap = share of the length used by each rounded end */
export function limb(pts, r, { nu = 24, nv = 60, up = V(0.2, 1, 0.3), cap = 0.06, cap2 = cap, squash = 1 } = {}) {
  const c = curve(pts), fn = typeof r === 'function' ? r : (t) => lerp(r[0], r[1], t), round = (t, e) => (t >= e ? 1 : Math.sqrt(Math.max(0, 1 - (1 - t / e) ** 2)));
  const ts = Array.from({ length: nv + 1 }, (_, j) => lerp(j / nv, (1 - Math.cos(Math.PI * j / nv)) / 2, 0.8)), F = ts.map((t) => frameAt(c, t, up));
  const g = surface((u, v) => { const j = Math.round(v * nv), f = F[j], t = ts[j], a = u * Math.PI * 2 - Math.PI, k = fn(t, a) * round(t, cap) * round(1 - t, cap2); return f.p.clone().addScaledVector(f.n, Math.cos(a) * k * squash).addScaledVector(f.b, Math.sin(a) * k); }, nu, nv, true);
  return closePoles(g, nu, nv);
}
/** Beetle leg: coxa, swollen femur, knee, toothed tibia, five-part foot flat on y = floor, hooked claws, fine hairs. */
export function beetleLeg({ root, knee, ankle, toe, r = 0.1, floor, plateMat, jointMat, trimMat, hairMat, parent, seed = 1, teeth = 3, hair = 60 }) {
  const g = new THREE.Group(), a = root, b = knee, c = ankle, d = b.clone().sub(a), R = rng(seed);
  mesh(limb([a.clone().addScaledVector(d, -0.12), a.clone().addScaledVector(d, 0.05), a.clone().addScaledVector(d, 0.2)], (t) => r * (1.18 - 0.35 * t), { cap: 0.4 }), jointMat, [0, 0, 0], g);
  const side = V().crossVectors(d, V(0, 1, 0)).normalize(), bow = V().crossVectors(side, d).normalize();
  mesh(limb([a.clone().addScaledVector(d, 0.1), a.clone().lerp(b, 0.5).addScaledVector(bow, r * 0.35), b], (t) => r * (0.62 + 0.62 * Math.pow(Math.sin(Math.PI * clamp(0.1 + t * 0.74)), 1.3) + 0.1 * smooth(0.86, 0.97, t)), { nu: 32, nv: 72, cap: 0.05 }), plateMat, [0, 0, 0], g);
  // knee: dark hinge with a trim collar on either side
  const e = c.clone().sub(b), hinge = V().crossVectors(d, e).normalize();
  mesh(limb([b.clone().addScaledVector(hinge, -r * 0.72), b, b.clone().addScaledVector(hinge, r * 0.72)], () => r * 0.6, { cap: 0.3 }), jointMat, [0, 0, 0], g);
  for (const s of [-1, 1]) mesh(limb([b.clone().addScaledVector(hinge, s * r * 0.55), b.clone().addScaledVector(hinge, s * r * 0.84)], () => r * 0.34, { cap: 0.45, nv: 24 }), trimMat, [0, 0, 0], g);
  const tb = V().crossVectors(e, side).normalize(); if (tb.dot(d) < 0) tb.negate(); // outward side of the shin
  const T = [b.clone().addScaledVector(e, 0.02), b.clone().addScaledVector(e, 0.35).addScaledVector(tb, r * 0.3), b.clone().addScaledVector(e, 0.75).addScaledVector(tb, r * 0.12), c];
  const tr = (t) => r * (0.5 + 0.08 * Math.sin(t * 9) + 0.32 * smooth(0.45, 0.94, t)), tc = curve(T);
  mesh(limb(T, tr, { nu: 28, nv: 80, cap: 0.05, cap2: 0.04 }), plateMat, [0, 0, 0], g);
  for (let i = 0; i < teeth; i++) { const t = 0.5 + 0.42 * (i + 0.5) / teeth, p = tc.getPointAt(t).addScaledVector(tb, tr(t) * 0.75), dir = tb.clone().addScaledVector(e.clone().normalize(), 0.75).normalize(); mesh(limb([p, p.clone().addScaledVector(dir, r * 0.5), p.clone().addScaledVector(dir, r * 0.95).addScaledVector(e.clone().normalize(), r * 0.2)], (t) => r * 0.24 * (1 - t) + 0.002, { nu: 12, nv: 20, cap: 0.02 }), plateMat, [0, 0, 0], g); }
  for (const s of [-1, 1]) { const p = c.clone().addScaledVector(side, s * r * 0.4), q = p.clone().addScaledVector(side, s * r * 0.35).addScaledVector(e.clone().normalize(), r * 0.75); mesh(limb([p, q], (t) => r * 0.15 * (1 - t) + 0.002, { nu: 10, nv: 16, cap: 0.02 }), trimMat, [0, 0, 0], g); }
  // foot: ankle drops to the floor then runs along it
  const n = 5, k = r * 0.36, path = curve([c, c.clone().lerp(V(toe.x, floor + k, toe.z), 0.22).setY(Math.max(floor + k * 1.5, lerp(c.y, floor, 0.55))), c.clone().lerp(toe, 0.55).setY(floor + k * 0.95), V(toe.x, floor + k * 0.95, toe.z)]);
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1.12) / n, w = k * (i === n - 1 ? 0.8 : 1.12 - i * 0.06); mesh(limb([path.getPointAt(t0), path.getPointAt(clamp((t0 + t1) / 2)), path.getPointAt(clamp(t1))], (t) => w * (0.5 + 0.55 * smooth(0, 0.75, t)), { nu: 18, nv: 26, cap: 0.12, cap2: 0.2, squash: 0.85 }), i % 2 ? jointMat : plateMat, [0, 0, 0], g); }
  const td = path.getTangentAt(1).setY(0).normalize(), ts = V().crossVectors(td, V(0, 1, 0)), end = path.getPointAt(0.99);
  for (const s of [-1, 1]) mesh(limb([end, end.clone().addScaledVector(td, r * 0.45).addScaledVector(ts, s * r * 0.34).add(V(0, r * 0.22, 0)), end.clone().addScaledVector(td, r * 0.95).addScaledVector(ts, s * r * 0.44).setY(floor + 0.004)], (t) => r * 0.17 * (1 - t) + 0.003, { nu: 12, nv: 24, cap: 0.03 }), jointMat, [0, 0, 0], g);
  if (hair) hairs(hair, (i, R2) => { const t = 0.12 + 0.86 * R2(), f = frameAt(tc, t, tb), q = (R2() - 0.5) * 5, dir = f.n.clone().multiplyScalar(Math.cos(q)).addScaledVector(f.b, Math.sin(q)); return { p: f.p.clone().addScaledVector(dir, tr(t) * 0.9), dir: dir.addScaledVector(f.t, 1.1).normalize() }; }, { length: r * 0.85, radius: r * 0.022, mat: hairMat, parent: g, seed });
  parent.add(g); return g;
}
/**
 * Beetle back. section(q) → { w, h, d } half-width, height above and depth below the waist at q 0 front..1 rear.
 * n = squareness of the cross-section. point(s, u, v, off) gives wing-case points; body() closes the underside.
 */
export function dome({ z0, L, section, n = 2, reach = 1.75, gap = 0.006, relief = () => 0 }) {
  const rad = (th, { w, h, d }) => Math.pow(Math.pow(Math.abs(Math.sin(th)) / w, n) + Math.pow(Math.abs(Math.cos(th)) / (Math.cos(th) > 0 ? h : d), n), -1 / n);
  const qOf = (v) => Math.sin(v * Math.PI / 2), S = (q) => { const s = section(q); return { w: Math.max(s.w, 1e-5), h: Math.max(s.h, 1e-5), d: Math.max(s.d, 1e-5) }; };
  const point = (s, u, v, off = 0) => { const q = qOf(v), se = S(q), th = u * reach, r = rad(th, se) + (off + relief(u, v)) * smooth(0, 0.12, se.w); return V(s * (gap * smooth(0, 0.1, se.w) + r * Math.sin(th)), r * Math.cos(th), z0 - L * q); };
  return { point,
    cases: (nu = 200, nv = 260) => [-1, 1].map((s) => surface((u, v) => point(s, u, v), nu, nv)),
    body: (k = 0.95, nu = 120, nv = 160) => closePoles(surface((u, v) => { const f = 0.1, vv = Math.max(0, (v - f) / (1 - f)), open = v < f ? Math.sqrt(1 - (1 - v / f) ** 2) : 1, se = S(qOf(vv)), th = u * Math.PI * 2 - Math.PI, r = rad(th, se) * k * open * (1 + (Math.abs(th) > reach ? 0.025 * Math.cos(vv * 44) : 0)); return V(r * Math.sin(th), r * Math.cos(th), z0 - 0.03 - (L - 0.05) * qOf(vv)); }, nu, nv, true), nu, nv) };
}
/** lumpy closed solid around the origin; noise in 3D so there is no seam */
export function lump(r, seed, { nu = 110, nv = 72, amp = 0.5, freq = 1.7, squash = [1, 0.75, 0.9], ridge = 0 } = {}) {
  const cav = [], g = surface((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, d = V(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); let s = 0, A = 0.55, f = freq; for (let i = 0; i < 5; i++) { let n = noise3(d.x * f + 9, d.y * f + 9, d.z * f + 9, seed + i * 7); n = ridge ? Math.abs(n * 2 - 1) : n; s += A * n; A *= 0.5; f *= 2.03; } cav.push(s); return d.multiplyScalar(r * (1 - amp * 0.5 + amp * s * (ridge ? 1.4 : 1))).multiply(V(...squash)); }, nu, nv, true);
  const col = []; for (const s of cav) { const k = 0.3 + 0.7 * smooth(0.28, 0.6, s); col.push(k, k * lerp(0.82, 1, k), k * lerp(0.6, 1, k)); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return closePoles(g, nu, nv);
}
/** evaluate a texture function once per pixel of a bake of this size, then look it up */
export function once(fn, size) {
  const n = new URLSearchParams(location.search).has('draft') ? size >> 1 : size, d = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[y * n + x] = fn(x / n, y / n);
  return (u, v) => d[(Math.round(v * n) % n) * n + (Math.round(u * n) % n)];
}
/** Silver insect shell. relief(u,v) 0..1 height, shade(u,v) 0..1 darkening. */
export function silver({ stops = SILVER, relief = () => 0.6, shade = () => 0, bump = 3, size = 1024, roughness = 0.27, tint = 0.62, ...o } = {}) {
  shade = once(shade, size);
  return phys({ metalness: 1, clearcoat: 0.45, clearcoatRoughness: 0.16, iridescence: 0.3, iridescenceIOR: 1.35, iridescenceThicknessRange: [120, 260], anisotropy: 0.35, ...bake({ size, bump, height: (u, v) => relief(u, v) + 0.025 * fbm(u, v, 24, 24, 3, 5),
    color: (u, v, h) => ramp(stops, clamp(tint + 0.42 * fbm(u, v, 4, 4, 5, 9) + 0.5 * (h - 0.6) - shade(u, v))), rough: (u, v, h) => clamp(roughness + wear(u, v) + 0.35 * shade(u, v) + 0.2 * (0.6 - h), 0.08, 1) }), ...o });
}
export function commonMats() {
  const pits = (k, d) => (u, v) => 0.62 - d * (1 - smooth(0.12, 0.42, worley(u, v, k, k, 4).d1));
  return { pits, leg: silver({ size: 512, relief: (u, v) => 0.6 + 0.12 * fbm(u, v, 24, 3, 3, 8) - 0.18 * (1 - smooth(0.1, 0.3, worley(u, v, 10, 22, 4).d1)), bump: 1.6, tint: 0.54, roughness: 0.21, shade: (u, v) => 0.45 * (1 - smooth(0, 0.12, v)) + 0.3 * smooth(0.93, 1, v) }),
    joint: silver({ size: 512, stops: JOINT, iridescence: 0.05, roughness: 0.3, relief: pits(20, 0.2), bump: 1.5 }),
    gold: metal({ hammer: 0.25, roughness: 0.22, base: 0xd0953a, light: 0xffe0a0, size: 512, bump: 1.6 }),
    hair: phys({ color: 0xb9bfc8, metalness: 0.3, roughness: 0.5 }) };
}

function brilliant(r) { // round cut stone: table, crown, girdle, pavilion
  const ring = (k, y, n, off = 0) => Array.from({ length: n }, (_, i) => { const a = (i + off) / n * Math.PI * 2; return V(Math.cos(a) * k * r, y * r, Math.sin(a) * k * r); });
  const T = ring(0.56, 0.38, 8, 0.5), C = ring(0.82, 0.22, 8), G = ring(1, 0, 16), G2 = ring(1, -0.06, 16), K = V(0, -0.72 * r, 0), P = ring(0.5, -0.42, 8), pos = [];
  const tri = (a, b, c) => { const n = V().crossVectors(b.clone().sub(a), c.clone().sub(a)), m = a.clone().add(b).add(c); if (n.dot(m) < 0) [b, c] = [c, b]; for (const p of [a, b, c]) pos.push(p.x, p.y, p.z); };
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, h = (i + 7) % 8; tri(V(0, 0.38 * r, 0), T[i], T[j]); tri(T[i], C[i], C[j]); tri(C[j], T[i], T[j]); tri(C[i], G[i * 2], G[i * 2 + 1]); tri(C[i], G[i * 2 + 1], C[j]); tri(C[i], G[i * 2], G[(i * 2 + 15) % 16]);
    tri(P[i], G2[i * 2], G2[i * 2 + 1]); tri(P[i], G2[i * 2 + 1], P[j]); tri(P[i], G2[i * 2], G2[(i * 2 + 15) % 16]); tri(K, P[i], P[j]); }
  for (let i = 0; i < 16; i++) { const j = (i + 1) % 16; tri(G[i], G[j], G2[i]); tri(G[j], G2[j], G2[i]); }
  const col = [], R = rng(4); for (let i = 0; i < pos.length; i += 9) { const k = 0.18 + 0.95 * Math.pow(R(), 1.3); for (let j = 0; j < 3; j++) col.push(k, k * k * 0.75, k * 0.9); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

export default function build(stage) {
  const { scene } = stage;
  stage.view([0, 2.3, 12], [0, -0.1, 0]);
  stage.light({ rim: HEX.blood, fill: 0x9db4d6 });
  const floor = stage.pedestal({ rank: 3, y: -1.75, r: 1.95 }), M = commonMats();

  const bug = new THREE.Group(); bug.position.set(-0.55, floor + 0.9, -0.46); bug.rotation.set(0, 0.98, 0); bug.rotateX(-0.17); bug.scale.setScalar(0.92); scene.add(bug); bug.updateMatrixWorld(true);
  const W = (x, y, z) => bug.localToWorld(V(x, y, z)), put = (geo, mat) => mesh(geo, mat, [0, 0, 0], bug);

  // wing cases: nine grooves with a pit row in each, raised intervals between
  const N = 9, groove = (u) => { const f = ((u * N) % 1 + 1) % 1; return 1 - smooth(0.0, 0.3, Math.min(f, 1 - f)); };
  const pit = (u, v) => { const q = Math.sin(v * Math.PI / 2), c = Math.round(u * N), row = q * 30 + (c % 2) * 0.5, dv = (row - Math.round(row)) * 0.95, du = (u * N - c) * 1.5; return 1 - smooth(0.12, 0.42, Math.hypot(du, dv)); };
  const back = dome({ z0: 0.2, L: 1.72, relief: (u, v) => -0.016 * groove(u), section: (q) => { const e = Math.pow(1 - Math.pow(q, 2.3), 1 / 2.1), sh = 1 - 0.26 * Math.exp(-q * q / 0.025); return { w: 0.76 * e * sh, h: 0.9 * e * (1 - 0.32 * Math.exp(-q * q / 0.09)), d: 0.52 * e }; } });
  const shell = silver({ bump: 5, relief: (u, v) => 0.62 - 0.22 * groove(u) - 0.42 * pit(u, v), shade: (u, v) => 0.3 * groove(u) + 0.5 * pit(u, v) + 0.35 * smooth(0.86, 1, u) + 0.25 * (1 - smooth(0, 0.07, v)) + 0.32 * smooth(0.12, 0.5, fbm(u, v, 3, 5, 4, 71)), tint: 0.78 });
  for (const g of back.cases()) put(g, shell);
  const belly = silver({ stops: JOINT, relief: M.pits(30, 0.2), size: 512 }); put(back.body(), belly);
  for (const s of [-1, 1]) { put(limb(Array.from({ length: 40 }, (_, i) => back.point(s, 1, i / 39 * 0.985, 0.004)), () => 0.02, { nu: 12, nv: 160, cap: 0.01 }), M.gold); put(limb(Array.from({ length: 24 }, (_, i) => back.point(s, 0.01 + i / 23 * 0.98, 0, 0.004 - 0.016 * -groove(0.01 + i / 23 * 0.98))), () => 0.013, { nu: 12, nv: 90, cap: 0.02 }), M.gold); }

  // thorax: pitted barrel, collared front and back
  const pr = (t, a) => (0.3 + 0.27 * (1 - smooth(0.3, 0.95, t)) - 0.09 * (1 - smooth(0, 0.3, t))) * (1 - 0.1 * smooth(1.8, 3, Math.abs(a))) * (1 - 0.02 * Math.exp(-((a / 0.05) ** 2)));
  const barrel = silver({ bump: 4, relief: (u, v) => 0.62 - 0.36 * (1 - smooth(0.14, 0.44, worley(u, v, 34, 15, 4).d1)), shade: (u, v) => 0.4 * (1 - smooth(0.12, 0.42, worley(u, v, 34, 15, 4).d1)) + 0.35 * smooth(0.86, 1, v) + 0.4 * (1 - smooth(0.08, 0.2, v)), tint: 0.74 });
  put(limb([[0, 0.1, 0.02], [0, 0.1, 0.35], [0, 0.07, 0.78]], pr, { nu: 96, nv: 110, cap: 0.05, cap2: 0.025, up: V(0, 1, 0) }), barrel);
  const collar = (z, y, r, k) => put(new THREE.TorusGeometry(r, k, 16, 120), M.gold).position.set(0, y, z);
  collar(0.755, 0.074, 0.298, 0.016);
  // head and rostrum in one flowing form
  const rp = [[0, 0.06, 0.66], [0, 0.08, 0.92], [-0.01, 0.18, 1.2], [-0.03, 0.29, 1.52], [-0.07, 0.27, 1.84], [-0.12, 0.09, 2.08], [-0.15, -0.16, 2.18]], rc = curve(rp), rr = (t, a) => (0.062 + 0.215 * (1 - smooth(0.09, 0.32, t)) + 0.03 * smooth(0.84, 0.97, t)) * (1 + 0.05 * Math.cos(a * 6) * smooth(0.3, 0.45, t));
  const snout = silver({ bump: 3, relief: (u, v) => 0.62 + 0.14 * Math.cos(u * Math.PI * 12) * smooth(0.35, 0.5, v) - 0.3 * (1 - smooth(0.12, 0.4, worley(u, v, 16, 40, 6).d1)), shade: (u, v) => 0.25 * (0.5 - 0.5 * Math.cos(u * Math.PI * 12)) * smooth(0.35, 0.5, v) + 0.3 * smooth(0.9, 1, v) + 0.45 * (1 - smooth(0.05, 0.14, v)), tint: 0.6, roughness: 0.2 });
  put(limb(rp, rr, { nu: 72, nv: 200, cap: 0.05, cap2: 0.03, up: V(0, 1, 0) }), snout);
  const tip = frameAt(rc, 0.985, V(0, 1, 0));
  for (const s of [-1, 1]) put(limb([tip.p.clone().addScaledVector(tip.b, s * 0.05).addScaledVector(tip.t, -0.03), tip.p.clone().addScaledVector(tip.b, s * 0.085).addScaledVector(tip.t, 0.05), tip.p.clone().addScaledVector(tip.b, s * 0.015).addScaledVector(tip.t, 0.11)], (t) => 0.036 * (1 - t) + 0.004, { nu: 14, nv: 24 }), M.joint);
  const eyeM = phys({ ...bake({ size: 512, bump: 0.2, height: (u, v) => 1 - worley(u, v, 40, 26, 8).d1, color: (u, v) => mix(rgb(0x050608), rgb(0x2a2f3d), clamp(0.3 + fbm(u, v, 3, 3, 3, 2))), rough: () => 0.12 }), clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 0.5, iridescenceIOR: 1.6 });
  for (const s of [-1, 1]) {
    const e = put(new THREE.SphereGeometry(0.105, 48, 32), eyeM); e.position.set(0.195 * s, 0.14, 0.93); e.scale.set(0.62, 1.05, 0.95);
    const so = put(new THREE.TorusGeometry(0.103, 0.017, 14, 64), M.gold); so.position.set(0.2 * s, 0.14, 0.93); so.rotation.y = Math.PI / 2; so.scale.y = 1.05;
    // elbowed antenna: scape out from mid-snout, seven beads, three-part club
    const f = frameAt(rc, 0.52, V(0, 1, 0)), o = f.p.clone().add(V(0.055 * s, 0.01, 0)), el = o.clone().add(V(0.3 * s, 0.44, -0.2)), en = el.clone().add(V(0.24 * s, 0.1, 0.52));
    put(new THREE.SphereGeometry(0.036, 20, 14), M.joint).position.copy(o);
    put(limb([o, o.clone().lerp(el, 0.5).add(V(0.03 * s, 0.03, -0.02)), el], (t) => 0.017 + 0.017 * smooth(0.6, 0.95, t), { nu: 16, nv: 50 }), M.leg);
    const fc = curve([el, el.clone().lerp(en, 0.4).add(V(0.02 * s, 0.09, 0)), en]);
    for (let i = 0; i < 7; i++) put(limb([fc.getPointAt(i / 10), fc.getPointAt((i + 1.25) / 10)], (t) => 0.014 + 0.014 * smooth(0.1, 0.75, t), { nu: 14, nv: 20, cap: 0.1, cap2: 0.25 }), i ? M.joint : M.leg);
    put(limb([fc.getPointAt(0.68), fc.getPointAt(0.84), fc.getPointAt(1)], (t) => 0.06 * Math.pow(Math.sin(Math.PI * clamp(0.12 + 0.83 * t)), 0.8) * (1 - 0.14 * Math.exp(-(((t - 0.38) / 0.03) ** 2)) - 0.14 * Math.exp(-(((t - 0.68) / 0.03) ** 2))), { nu: 24, nv: 70 }), M.gold);
  }
  // legs: front pair reaches toward the ring, hind pair braces behind
  [[0.3, 0.48, [0.62, 0.3, 0.78], [0.72, 1.06], [0.76, 1.3]], [0.42, -0.02, [0.92, 0.26, 0.08], [1.08, 0.14], [1.24, 0.2]], [0.42, -0.62, [0.88, 0.3, -0.76], [0.98, -0.92], [1.06, -1.1]]].forEach(([x, z, k, a, t], i) => { for (const s of [-1, 1]) {
    const g = (px, pz, y) => { const w = W(px * s, 0, pz); w.y = y; return w; };
    beetleLeg({ root: W(x * s, -0.28, z), knee: W(k[0] * s, k[1] - 0.12, k[2]), ankle: g(a[0], a[1], floor + 0.17), toe: g(t[0], t[1], floor), r: 0.105, floor, plateMat: M.leg, jointMat: M.joint, trimMat: M.gold, hairMat: M.hair, parent: scene, seed: i * 2 + (s > 0) + 3 }); } });
  // sparse hairs along the back and thorax
  hairs(500, (i, R) => { const s = R() > 0.5 ? 1 : -1, u = (Math.floor(R() * N) + 0.5) / N, v = 0.05 + 0.85 * R(), p = back.point(s, u, v), q = back.point(s, u, v, 0.05); return { p, dir: q.sub(p).normalize().add(V(0, 0, -1.3)).normalize() }; }, { length: 0.05, radius: 0.0022, mat: M.hair, parent: bug });

  // the ring: D-shaped band, bezel, six prongs, ruby
  const ring = new THREE.Group(), rg = 0.34, gold = metal({ hammer: 0.08, roughness: 0.14, base: 0xe0a640, light: 0xffe6a8, repeat: [6, 1], bump: 1.2 });
  mesh(surface((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, wide = 0.062 + 0.03 * Math.pow(0.5 + 0.5 * Math.sin(a), 3), r = rg + 0.042 * Math.cos(b) * (Math.cos(b) > 0 ? 1.15 : 0.55); return V(Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * wide); }, 200, 40, true), gold, [0, 0, 0], ring);
  const gem = new THREE.Group(); gem.position.y = rg + 0.165; ring.add(gem);
  mesh(new THREE.LatheGeometry([[0.05, -0.14], [0.075, -0.13], [0.1, -0.08], [0.15, -0.035], [0.166, 0], [0.16, 0.012], [0.146, 0], [0.09, -0.07]].map((p) => new THREE.Vector2(...p)), 80), gold, [0, 0, 0], gem);
  const ruby = new THREE.MeshPhysicalMaterial({ color: 0xe81a36, vertexColors: true, metalness: 0.45, roughness: 0.05, ior: 1.77, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x4a0008, emissiveIntensity: 0.35, flatShading: true, envMapIntensity: 1.7 });
  mesh(brilliant(0.17), ruby, [0, 0.015, 0], gem);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; mesh(limb([p(0.1, -0.1), p(0.162, -0.02), p(0.16, 0.035), p(0.118, 0.056)], (t) => 0.018 - 0.004 * t, { nu: 14, nv: 30, cap: 0.08 }), gold, [0, 0, 0], gem); }
  ring.position.set(1.22, floor + 0.385, 0.8); ring.rotation.set(0.08, 0.12, 0.5); scene.add(ring);

  // raw gold and gold-veined ore
  const raw = metal({ hammer: 0.9, roughness: 0.3, base: 0xd6963a, light: 0xffd98a, dark: 0x4a2508, repeat: [2, 1], bump: 3.2 }); raw.vertexColors = true;
  const vein = (u, v) => smooth(0.7, 0.8, ridged(u, v, 3, 3, 4, 14)), rock = phys({ vertexColors: true, ...bake({ bump: 4, height: (u, v) => 0.5 + 0.6 * fbm(u, v, 6, 6, 5, 3) + 0.25 * vein(u, v), color: (u, v, h) => mix(mix(rgb(0x3a3438), rgb(0x8d8488), clamp(h)), rgb(0xf0b850), vein(u, v)), rough: (u, v, h) => lerp(0.8 - 0.2 * h, 0.25, vein(u, v)), metal: vein }) });
  const drop = (r, x, z, seed, o = {}, mat = raw) => { const g = lump(r, seed, o); g.rotateY(seed); g.computeBoundingBox(); mesh(g, mat, [x, floor - g.boundingBox.min.y - r * 0.05, z], scene); };
  drop(0.3, 1.42, 0.3, 3); drop(0.19, 0.95, 1.2, 5); drop(0.13, 1.42, 1.02, 8); drop(0.1, 0.58, 1.36, 11); drop(0.12, 1.64, 0.62, 13); drop(0.075, 1.2, 1.3, 17); drop(0.07, 0.3, 1.5, 23);
  drop(0.36, 1.1, -0.55, 19, { ridge: 1, freq: 1.2, amp: 0.6, squash: [1.1, 0.8, 0.9] }, rock); drop(0.17, 1.5, -0.2, 29, { ridge: 1, freq: 1.3, amp: 0.6 }, rock);
}
