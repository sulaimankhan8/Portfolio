// Elimination: rank 1 green-copper isopod. Its seven back plates climb like stairs and carry a 7 x 7 matrix:
// raised cells on and right of the diagonal, a gold pivot on each plate, engraved zeros where entries were eliminated.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { metal, chitin, HEX, bake, mix, rgb, wear } from '../lib/materials.js';
import { V, curve, surface, taper, mesh } from '../lib/parts.js';
import { smooth, clamp, lerp, fbm, worley, ridged, rng } from '../lib/noise.js';

export default function build(stage) {
  const { scene } = stage, PI = Math.PI;
  stage.view([0, 2.6, 12], [0, -0.35, 0]);
  stage.light({ rim: 0xb8261f, fill: HEX.jade });
  const floor = stage.pedestal({ rank: 1, y: -1.75, r: 1.9 });

  // ---------- patinated copper: green in the hollows, bright worn copper wherever `edge` is high
  const patina = ({ edge = () => 0, groove = () => 0, size = 512, green = 0x68bd8b, hammer = 0.4, seed = 1, worn = 0.5, repeat, ...o } = {}) => {
    const H = (u, v) => 0.6 + hammer * 0.4 * (0.5 - worley(u, v, 9, 9, seed).d1) + 0.07 * fbm(u, v, 12, 12, 4, seed + 5) - 0.45 * groove(u, v);
    const cu = (u, v) => clamp(edge(u, v) * (0.75 + 0.9 * fbm(u, v, 7, 7, 3, seed + 9)) + worn * smooth(0.12, 0.5, fbm(u, v, 3, 3, 4, seed + 2)) + 0.5 * Math.pow(clamp(ridged(u, v, 3, 9, 3, seed)), 7) - 0.9 * groove(u, v));
    return new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, clearcoat: 0.5, clearcoatRoughness: 0.22, ...bake({ size, repeat, bump: 3.4, height: H,
      color: (u, v, h) => { const c = cu(u, v), p = clamp(0.5 + 0.9 * fbm(u, v, 5, 5, 4, seed + 3)); return mix(mix(mix(mix(rgb(green), rgb(0x1f6f54), 0.45), rgb(green), p), rgb(0xc4f5d4), clamp((0.62 - h) * 2.2) * 0.6), mix(rgb(0xd98250), rgb(0xffc096), p), c).map((x) => x * (1 - 0.72 * groove(u, v))); },
      rough: (u, v) => clamp(lerp(0.4, 0.32, cu(u, v)) + wear(u, v)), metal: (u, v) => lerp(0.5, 1, cu(u, v)) }), ...o });
  };
  const WALL = 0.13, sq = (u, v) => Math.min(u, 1 - u, v, 1 - v);
  const one = (u, v) => { const x = Math.abs(u - 0.52), stem = smooth(0.075, 0.05, x) * smooth(0.22, 0.25, v) * smooth(0.78, 0.75, v), foot = smooth(0.17, 0.145, x) * smooth(0.22, 0.25, v) * smooth(0.33, 0.3, v), d = Math.abs((u - 0.45) - (v - 0.7) * 0.9), flag = smooth(0.06, 0.035, d) * smooth(0.36, 0.39, u) * smooth(0.52, 0.5, u) * smooth(0.56, 0.6, v) * smooth(0.78, 0.75, v); return Math.max(stem, foot, flag); };
  const zero = (u, v) => 0.85 * smooth(0.075, 0.045, Math.abs(Math.hypot((u - 0.5) * 1.35, v - 0.5) - 0.25));
  const cellMats = [3, 8, 14, 21].map((seed) => patina({ seed, size: 512, worn: 0.12, green: [0x86dfaa, 0x97e8b9, 0x78d3a0, 0x8adfae][seed % 4], edge: (u, v) => smooth(0.05, 0.1, sq(u, v)) * smooth(0.21, 0.15, sq(u, v)) }));
  const zeroMat = patina({ seed: 31, size: 256, green: 0x4a9c78, worn: 0.15, groove: zero });
  const shellMat = patina({ seed: 5, size: 1024, green: 0x58b089, hammer: 0.6, worn: 0.25, repeat: [7, 1], edge: (u, v) => smooth(0.12, 0.02, Math.min(v, 1 - v)) });
  const skin = patina({ seed: 7, size: 512, hammer: 0.5, worn: 0.3, edge: (u, v) => smooth(0.05, 0.01, Math.abs(Math.abs(u - 0.5) - 0.25)) });
  const copper = metal({ base: 0xc8703c, light: 0xffbf94, dark: 0x3a1608, hammer: 0.3, roughness: 0.26, size: 512, repeat: [2, 2] });
  const legMat = patina({ seed: 12, size: 512, worn: 0.4, hammer: 0.25, edge: (u, v) => Math.max(smooth(0.14, 0.02, v), smooth(0.86, 0.98, v)) });
  const gold = metal({ hammer: 0.12, roughness: 0.34, metalness: 0.86, envMapIntensity: 1.5, dark: 0x5a2c08, base: 0xe0a035, light: 0xffe6a4, size: 512, engrave: (u, v) => one((u - 0.5) * 1.5 + 0.5, v) });
  const goldSide = metal({ hammer: 0.12, roughness: 0.34, metalness: 0.86, envMapIntensity: 1.5, dark: 0x5a2c08, base: 0xe0a035, light: 0xffe6a4, size: 512, engrave: (u, v) => one((v - 0.5) * 1.05 + 0.5, (0.5 - u) * 1.15 + 0.5) });
  const dark = chitin({ stops: [[0, 0x0b1410], [0.6, 0x1f4a39], [1, 0x7a5233]], metalness: 0.6, size: 512 });

  // ---------- body space: +z head, +y up, x side; turned to three-quarter view
  const bug = new THREE.Group(); bug.position.set(-0.3, floor, -0.02); bug.rotation.y = -0.8; bug.scale.setScalar(0.93); scene.add(bug);
  const N = 7, Z0 = 1.12, D = 0.31; // plate 0 is right behind the head
  const hgt = (s) => 0.76 + 1.3 * Math.pow(clamp(s / 6.6), 0.9), wid = (s) => 0.6 + 0.36 * Math.sin(clamp((s + 1.2) / 8.6) * PI * 0.86);
  // cross-section: a = angle from the crest, near-vertical flanks that flare into side lappets
  const section = (a, w, h, base) => { const s = Math.sin(a), c = Math.cos(a), p = 0.8, x = Math.sign(s) * Math.pow(Math.abs(s), p) * w, y = Math.sign(c) * Math.pow(Math.abs(c), p) * (c > 0 ? h : 0.14); return V(x * (1 + 0.1 * smooth(1.2, 1.85, Math.abs(a))), base + y, 0); };
  const ARC = 1.8, base = 0.36;
  // even spacing around the cross-section: fraction -1..1 -> angle
  const tab = Array.from({ length: N }, (_, i) => { const T = [0]; let p = section(0, wid(i), hgt(i) - base, base); for (let k = 1; k <= 200; k++) { const q = section(k / 200 * ARC, wid(i), hgt(i) - base, base); T.push(T[k - 1] + q.distanceTo(p)); p = q; } return T; });
  const even = (i, f) => { const T = tab[i], d = Math.min(1, Math.abs(f)) * T[200]; let k = 1; while (k < 200 && T[k] < d) k++; return Math.sign(f) * (k - 1 + (d - T[k - 1]) / (T[k] - T[k - 1] || 1)) / 200 * ARC; };
  // point on plate i: a across, t 0 (front) .. 1 (rear), lift along the outward direction
  const plateAt = (i, a, t, lift = 0) => {
    const w = wid(i), h = hgt(i), k = lift, q = section(a, w + k, h - base + k, base);
    q.y += -0.075 * (1 - t) * Math.cos(clamp(a, -1.5, 1.5)); // treads pitch gently toward the head
    q.y += 0.12 * (2 * clamp(t) - 1) ** 2 * smooth(1.3, ARC, Math.abs(a)); // rounded lappets
    q.z = Z0 - i * D - t * D * 1.22 - 0.1 * Math.pow(Math.abs(a) / ARC, 2) - 0.07 * smooth(1.2, ARC, Math.abs(a)) * t; return q; };
  for (let i = 0; i < N; i++) {
    // shell with a rolled front riser and tucked rear edge
    mesh(surface((u, v) => { const a = even(i, u * 2 - 1), e = Math.min(u, 1 - u); let t, l; const edge = -0.05 * Math.exp(-e * 60);
      if (v < 0.25) { const s = v / 0.25; t = 0.05 * (1 - Math.sin(s * PI / 2)); l = lerp(-0.2, 0, Math.sin(s * PI / 2)); } else if (v > 0.9) { const s = (v - 0.9) / 0.1; t = 1 + 0.02 * Math.sin(s * PI / 2); l = -0.09 * s; } else { t = 0.0 + (v - 0.25) / 0.65; l = 0; }
      return plateAt(i, a, t, l + edge); }, 160, 40), shellMat, [0, 0, 0], bug);
    // raised copper bead on the front lip
    mesh(new THREE.TubeGeometry(curve(Array.from({ length: 41 }, (_, k) => plateAt(i, lerp(-ARC, ARC, k / 40) * 0.985, 0.015, 0.004))), 160, 0.015, 8), copper, [0, 0, 0], bug);
    // seven matrix cells
    const span = 0.84, gap = 0.012;
    for (let c = 0; c < N; c++) {
      const a0 = lerp(-span, span, c / N) + gap, a1 = lerp(-span, span, (c + 1) / N) - gap, piv = c === i, out = c < i, T0 = 0.1, T1 = 0.8, H = piv ? 0.085 : 0.058;
      const g = surface((u, v) => { const in1 = (x) => { const k = clamp(x / WALL), f = (1 - Math.cos(k * PI / 2)) * 0.07; return x < WALL ? f : lerp(0.07, 0.5, (x - WALL) / (0.5 - WALL)); }, m1 = (x) => (x < 0.5 ? in1(x) : 1 - in1(1 - x)), bu = m1(u), bv = m1(v), prof = Math.sin(clamp(sq(u, v) / WALL) * PI / 2);
        return plateAt(i, even(i, lerp(a0, a1, bu)), lerp(T0, T1, bv), out ? 0.004 * prof : H * lerp(-0.1, 1, prof) + 0.012 * Math.sin(PI * bu) * Math.sin(PI * bv)); }, 40, 40);
      // face the glyphs toward the head (viewer): u right, v up the back
      mesh(g, piv ? (i > 3 ? goldSide : gold) : out ? zeroMat : cellMats[(i * 3 + c) % 4], [0, 0, 0], bug);
    }
  }
  // inner body so no gap ever shows between plates
  mesh(surface((u, v) => { const s = lerp(-0.5, 6.6, v), a = u * 2 * PI - PI, q = section(a, wid(s) - 0.2, hgt(clamp(s, 0, 6)) - base - 0.3, base); q.z = Z0 - s * D - 0.05; const cap = Math.sqrt(clamp(1 - Math.pow(Math.abs(v * 2 - 1), 8))); q.x *= cap; q.y = base + (q.y - base) * cap; return q; }, 64, 80, true), dark, [0, 0, 0], bug);

  // ---------- pleon: short falling segments, then the tail fan
  const Zp = Z0 - N * D;
  const pleon = (i, a, t, l = 0) => { const s = clamp((i + t * 1.12) / 5), f = s * PI / 2, w = lerp(0.79, 0.4, s * s), h = 0.12 + 1.34 * Math.pow(Math.cos(f), 0.85), q = section(a, w + l, h + l, base - 0.06 * s); q.y += 0.13 * (2 * t - 1) ** 2 * smooth(1.15, 1.75, Math.abs(a)); q.z = Zp + 0.06 - 0.9 * Math.sin(f) - 0.08 * Math.abs(a / ARC) ** 2; return q; };
  for (let i = 0; i < 5; i++) {
    const lip = 0.075; mesh(surface((u, v) => { const a = lerp(-1.75, 1.75, u); return v > 0.85 ? pleon(i, a, 1, lerp(lip, -0.06, (v - 0.85) / 0.15)) : pleon(i, a, v / 0.85, lip * v / 0.85); }, 120, 24), shellMat, [0, 0, 0], bug);
    mesh(new THREE.TubeGeometry(curve(Array.from({ length: 41 }, (_, k) => pleon(i, lerp(-1.75, 1.75, k / 40), 1, lip))), 140, 0.014, 8), copper, [0, 0, 0], bug);
  }
  const fan = (len, w, rx, ry, x) => { const g = new THREE.Group(); g.position.set(x, base - 0.04, Zp - 0.72); g.rotation.set(rx, ry, 0); bug.add(g);
    mesh(surface((u, v) => { const a = u * 2 * PI - PI, z = v, p = Math.pow(Math.sin(PI * clamp(0.14 + z * 0.86)), 0.6) * w; return V(Math.sin(a) * p, Math.cos(a) * 0.045 * Math.pow(1 - z, 0.5) + 0.02 * Math.exp(-((Math.sin(a) / 0.16) ** 2)) * Math.max(0, Math.cos(a)) * (1 - z), -z * len); }, 60, 40, true), skin, [0, 0, 0], g); };
  fan(0.6, 0.24, 0.3, 0, 0); for (const s of [-1, 1]) { fan(0.72, 0.19, 0.24, -0.55 * s, 0.2 * s); fan(0.66, 0.15, 0.16, -1.05 * s, 0.3 * s); }

  // ---------- head: broad shield with a rolled brow, compound eyes, antennae, mouthparts
  const hz = Z0 - 0.02, headAt = (u, v) => { const a = u * 2 * PI - PI, z = Math.cos(PI * v), s = Math.pow(Math.sin(PI * v), 0.62), c = Math.cos(a), front = smooth(0, 1, z);
    const x = Math.sin(a) * s * 0.56 * (1 - 0.12 * front), brow = 0.035 * Math.exp(-(((z - 0.62) / 0.16) ** 2)) * Math.max(0, c); return V(x, 0.36 + c * s * (c > 0 ? 0.31 - 0.05 * front : 0.2) + brow * s, hz + z * 0.36 + 0.02); };
  const hg = surface(headAt, 140, 100, true); for (let i = 0, P = hg.attributes.position, U = hg.attributes.uv; i < P.count; i++) U.setXY(i, P.getX(i) * 0.8 + 0.5, (P.getY(i) - P.getZ(i)) * 0.7); // draped uv: no pinch on the face
  mesh(hg, patina({ seed: 17, size: 1024, green: 0x62bb90, hammer: 0.5, worn: 0.25 }), [0, 0, 0], bug);
  // mouth shield under the brow
  for (const [v0, w, l] of [[0.14, 0.13, 0.02], [0.075, 0.1, 0.034]]) mesh(surface((u, v) => { const x = (u - 0.5) * 2, y = (v - 0.5) * 2, k = Math.max(Math.abs(x), Math.abs(y)), m = k ? k / Math.hypot(x, y) : 0, X = x * m * w * 1.35, Y = 0.44 - v0 + y * m * w * 0.75; const n = X / 0.5, q = Math.max(0.05, 1 - n * n - ((Y - 0.36) / 0.3) ** 2); return V(X, Y, hz + 0.02 + 0.36 * Math.pow(q, 0.5) + l * Math.sqrt(clamp(1 - k ** 6)) + 0.004); }, 40, 40), cellMats[1], [0, 0, 0], bug);
  // copper brow band and three crown studs
  mesh(new THREE.TubeGeometry(curve(Array.from({ length: 41 }, (_, k) => headAt(lerp(0.27, 0.73, k / 40), 0.27))), 120, 0.017, 10), copper, [0, 0, 0], bug);
  for (const [u, v, k] of [[0.5, 0.37, 0.05], [0.445, 0.35, 0.034], [0.555, 0.35, 0.034]]) { const st = mesh(new THREE.SphereGeometry(k, 28, 18), copper, headAt(u, v), bug); st.scale.set(1, 0.7, 1.25); }
  const eyeMat = new THREE.MeshPhysicalMaterial({ ...bake({ size: 512, bump: 0.7, height: (u, v) => 1 - worley(u, v, 30, 20, 8).d1, color: (u, v) => mix(rgb(0x070a09), rgb(0x2a6b54), smooth(0.4, 1, v)), rough: () => 0.18 }), clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.5, iridescenceIOR: 1.6 });
  for (const s of [-1, 1]) {
    const p = headAt(0.5 + s * 0.15, 0.36), q = V(0.72 * s, 0.55, 0.42).normalize(), e = mesh(new THREE.SphereGeometry(0.112, 48, 32), eyeMat, p.clone().addScaledVector(q, 0.03), bug); e.scale.set(0.95, 0.95, 1.15); e.rotation.y = 0.5 * s;
    const t = mesh(new THREE.TorusGeometry(0.108, 0.022, 14, 48), copper, p.clone().addScaledVector(q, 0.022), bug); t.quaternion.setFromUnitVectors(V(0, 0, 1), q);
    // elbowed, ringed antenna: three stout joints then a tapering whip
    const A = [V(0.17 * s, 0.32, hz + 0.33), V(0.27 * s, 0.28, hz + 0.5), V(0.52 * s, 0.34, hz + 0.62), V(0.8 * s, 0.56, hz + 0.6)];
    for (let i = 0; i < 3; i++) { limb(A[i], A[i + 1], 0.05 - 0.008 * i, 0.043 - 0.008 * i, legMat, copper); }
    mesh(taper([A[3], V(0.98 * s, 0.86, hz + 0.56), V(1.14 * s, 1.04, hz + 0.6), V(1.32 * s, 1.0, hz + 0.68)], (t) => 0.026 * (1 - 0.8 * t) * (1 + 0.3 * Math.max(0, Math.sin(t * 90))), { nu: 12, nv: 200 }), copper, [0, 0, 0], bug);
    // short inner antenna, jaw
    mesh(taper([[0.08 * s, 0.42, hz + 0.36], [0.12 * s, 0.48, hz + 0.48], [0.18 * s, 0.44, hz + 0.6]], (t) => 0.026 * (1 - 0.7 * t) * (1 + 0.2 * Math.sin(t * 45)), { nu: 12, nv: 80 }), copper, [0, 0, 0], bug);
    mesh(taper([[0.15 * s, 0.27, hz + 0.27], [0.18 * s, 0.18, hz + 0.38], [0.1 * s, 0.13, hz + 0.45], [0.02 * s, 0.14, hz + 0.46]], (t) => 0.055 * Math.pow(1 - t, 0.6) + 0.004, { nu: 16, nv: 40 }), copper, [0, 0, 0], bug);
  }
  function limb(a, b, r0, r1, mat, jm) {
    const d = b.clone().sub(a), m = a.clone().lerp(b, 0.5).add(V(0, d.length() * 0.05, 0));
    mesh(taper([a, m, b], (t) => lerp(r0, r1, t) * (0.7 + 0.45 * Math.sin(PI * clamp(t * 0.75 + 0.12)) + 0.2 * smooth(0.88, 1, t)), { nu: 20, nv: 32, up: V(0.2, 1, 0.31) }), mat, [0, 0, 0], bug);
    mesh(new THREE.SphereGeometry(r1 * 1.02, 24, 16), jm, b, bug);
  }
  // seven pairs of legs under the lappets
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
    const z = Z0 - (i + 0.5) * D, w = wid(i), sw = (3 - i) * 0.05, h = V((w - 0.16) * s, 0.36, z - 0.05);
    const P = [h, V((w + 0.05) * s, 0.27, z + sw * 0.4 - 0.05), V((w + 0.2) * s, 0.27, z + sw - 0.05), V((w + 0.3) * s, 0.11, z + sw * 1.4 - 0.05), V((w + 0.33) * s, 0.012, z + sw * 1.7 - 0.03)];
    for (let k = 0; k < 3; k++) limb(P[k], P[k + 1], 0.068 - 0.014 * k, 0.056 - 0.014 * k, legMat, copper);
    mesh(taper([P[3], P[3].clone().lerp(P[4], 0.5).add(V(0.012 * s, 0, 0)), P[4]], [0.028, 0.006], { nu: 12, nv: 16 }), copper, [0, 0, 0], bug);
  }

  // curl the whole animal: tail and head swing toward the viewer's right
  bug.updateMatrixWorld(true); const K = 0.36, inv = bug.matrixWorld.clone().invert(), a0 = V(), n0 = V();
  bug.traverse((m) => { if (!m.isMesh) return; const g = m.geometry, M = inv.clone().multiply(m.matrixWorld), Q = new THREE.Matrix3().getNormalMatrix(M), P = g.attributes.position, NN = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { a0.fromBufferAttribute(P, i).applyMatrix4(M); n0.fromBufferAttribute(NN, i).applyMatrix3(Q).normalize(); const f = K * a0.z, c = Math.cos(f), s = Math.sin(f); P.setXYZ(i, (1 - c) / K + a0.x * c, a0.y, s / K - a0.x * s); NN.setXYZ(i, n0.x * c + n0.z * s, n0.y, -n0.x * s + n0.z * c); }
  });
  bug.traverse((m) => { m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); });
  bug.position.set(-0.3, floor, -0.02); bug.rotation.y = -0.8; bug.scale.setScalar(0.93);

  // ---------- eliminated entries: cubes crumbling to zeros and dust, on the floor in front of the head end
  const R = rng(4), F = (x, z, y) => V(x, floor + y, z), o = new THREE.Object3D(), bit = new RoundedBoxGeometry(1, 1, 1, 3, 0.14), bits = [];
  // each cube is a block of small bits; more of its outer corner has fallen away the further it is from the matrix
  [[0.64, 1.13, 0.37, 0.35, 4, 1.0], [1.03, 0.85, 0.29, 0.8, 4, 0.55], [0.99, 1.2, 0.2, 0.15, 3, 0.35], [1.32, 0.72, 0.13, 0.5, 2, 0.4]].forEach(([x, z, s, r, n, keep], k) => {
    const h = s / n, c = Math.cos(r), d = Math.sin(r), G = new THREE.Vector3();
    const gone = (a, b, e) => (a + e * 0.6) / (n - 1) + b / (n - 1) > 1.55 * keep + 0.75 + 0.45 * (R() - 0.5);
    for (let a = 0; a < n; a++) for (let e = 0; e < n; e++) { let open = false; for (let b = 0; b < n; b++) { open = open || gone(a, b, e); // nothing hovers over a missing bit
      const fallen = open, lx = (a - (n - 1) / 2) * h, lz = (e - (n - 1) / 2) * h;
      if (!fallen) bits.push([F(x + lx * c + lz * d, z - lx * d + lz * c, (b + 0.5) * h), h * 0.975, 0, r, 0]);
      else if (R() < 0.45) { const q = h * (0.3 + 0.35 * R()), m = s * (0.75 + 0.55 * R()), t = -r - 0.5 + 1.9 * R(); G.copy(F(x + Math.cos(t) * m, z + Math.sin(t) * m, q * 0.5)); if (Math.hypot(G.x, G.z) < 1.62) bits.push([G.clone(), q, 0, R() * 3, 0]); } } }
  });
  cellMats.forEach((mat, k) => { const L = bits.filter((_, i) => i % 4 === k), m = new THREE.InstancedMesh(bit, mat, L.length); m.castShadow = m.receiveShadow = true; L.forEach(([p, s, a, b, c], i) => { o.position.copy(p); o.scale.setScalar(s); o.rotation.set(a, b, c); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); scene.add(m); });
  [[0.27, 1.45, 0.085], [0.66, 1.46, 0.07], [1.25, 0.99, 0.052], [1.5, 0.52, 0.045]].forEach(([x, z, r], i) => { const m = mesh(new THREE.TorusGeometry(r, r * 0.26, 16, 48), i % 2 ? copper : skin, F(x, z, r * 0.2), scene); m.rotation.set(-PI / 2, 0, R() * 3); m.scale.y = 1.3; });
  const dust = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), skin, 150); dust.castShadow = dust.receiveShadow = true;
  for (let i = 0; i < 150; i++) { const s = 0.006 + 0.02 * R() ** 3, k = R(), a = R() * 6.3, d = 0.34 * Math.sqrt(R()); o.position.copy(F(lerp(0.6, 1.4, k) + Math.cos(a) * d, lerp(1.35, 0.75, k) + Math.sin(a) * d * 0.8, s * 0.6)); if (Math.hypot(o.position.x, o.position.z) > 1.64) o.position.multiply(V(0.85, 1, 0.85)); o.rotation.set(R() * 6, R() * 6, 0); o.scale.setScalar(s); o.updateMatrix(); dust.setMatrixAt(i, o.matrix); }
  scene.add(dust);
}
