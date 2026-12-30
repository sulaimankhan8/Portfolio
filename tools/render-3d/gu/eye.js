// Heaven's Eye: rank 3 white-silver moth whose head is one watching jade eye, framed by detection brackets.
import * as THREE from 'three';
import { metal, brushed, chitin, HEX, bake, mix, rgb, ramp } from '../lib/materials.js';
import { V, curve, frameAt, sweep, plate, taper, leg, mesh, surface } from '../lib/parts.js';
import { smooth, clamp, lerp, worley, fbm, ridged, noise, rng } from '../lib/noise.js';

/** Curved, tapered fur strands with dark roots. sample(i, R) → { p, dir, bend, len, tint } */
function fur(count, sample, { radius = 0.006, curl = 0.3, mat, parent, seed = 3 } = {}) {
  const R = rng(seed), geo = new THREE.ConeGeometry(radius, 1, 5, 6, true); geo.translate(0, 0.5, 0);
  const p = geo.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = lerp(0.22, 1, smooth(0, 0.75, y)); p.setX(i, p.getX(i) + curl * y * y); col.push(k, k, k); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = new THREE.InstancedMesh(geo, mat, count), M = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const s = sample(i, R), y = s.dir.clone().add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.3)).normalize(), x = (s.bend || V(0, -1, 0)).clone(); x.addScaledVector(y, -x.dot(y)).normalize();
    const l = s.len * (0.65 + 0.6 * R()), z = V().crossVectors(x, y); M.makeBasis(x.multiplyScalar(l), y.multiplyScalar(l), z); 
    // keep strand width constant: x carries both the curl and the width, so compensate through z only
    M.setPosition(s.p); m.setMatrixAt(i, M); const t = (s.tint ?? 1) * (0.72 + 0.4 * R()); m.setColorAt(i, c.setRGB(t, t * 1.005, t * 1.03));
  }
  m.castShadow = m.receiveShadow = true; parent?.add(m); return m;
}

const DRAFT = new URLSearchParams(location.search).has('draft');

export default function build(stage) {
  const { scene } = stage;
  stage.view([0, 2.3, 12], [0, 0.02, 0]);
  stage.light({ rim: HEX.blood, fill: 0x7f9a93, key: 2.5 });
  const floor = stage.pedestal({ rank: 3, y: -1.75, r: 1.95 });

  const silver = brushed({ light: 0xc3c9d1, base: 0x6d747e, dark: 0x14161a, roughness: 0.25 });
  const etched = brushed({ light: 0xb4bbc5, base: 0x626974, dark: 0x101216, roughness: 0.28, engrave: (u, v) => 0.8 * smooth(0.9, 0.99, Math.abs(Math.sin(v * 22 + 0.5 * Math.sin(u * Math.PI * 2)))) * smooth(0.12, 0.3, v) });
  const petalMat = brushed({ light: 0xd5dae1, base: 0x78808b, dark: 0x0f1115, roughness: 0.26, engrave: (u, v) => { const x = Math.abs(u - 0.5); return Math.max(1 - smooth(0.012, 0.035, x), 0.7 * (1 - smooth(0.03, 0.1, Math.abs(((v * 7 + x * 6) % 1) - 0.5))) * smooth(0.05, 0.1, x) * (1 - smooth(0.36, 0.42, x))) * smooth(0.02, 0.15, v) * (1 - smooth(0.85, 0.95, v)); } });
  const dark = chitin({ stops: [[0, 0x0d0f13], [0.6, 0x3c424c], [1, 0x9aa3b0]], metalness: 0.75, size: 512, film: [220, 420] });
  const bodyMat = chitin({ stops: [[0, 0x1c1f25], [0.5, 0x777f8b], [1, 0xd5dae1]], metalness: 0.8, roughness: 0.3, iridescence: 0.12, size: 512 });
  const furMat = new THREE.MeshPhysicalMaterial({ color: 0xa3abb6, roughness: 0.55, metalness: 0.1, vertexColors: true, sheen: 0.4, sheenColor: new THREE.Color(0xdfe8ff), sheenRoughness: 0.4, envMapIntensity: 0.7 });

  // ───────── the eye
  const H = new THREE.Group(); H.position.set(0, 0.62, 0.42); H.rotation.x = -0.12; scene.add(H);
  const R = 0.56, al = 0.72, ri = R * Math.sin(al), zi = R * Math.cos(al);
  const sph = (th, po, r) => V(Math.cos(th) * Math.sin(po) * r, Math.sin(th) * Math.sin(po) * r, Math.cos(po) * r);
  const sclera = bake({ size: 512, bump: 0.6, height: (u, v) => 0.5 + 0.4 * fbm(u, v, 8, 4, 4, 3), color: (u, v) => mix(rgb(0x3a424a), mix(rgb(0xb9c4c8), rgb(0x9a5a58), 0.8 * smooth(0.86, 0.97, ridged(u, v, 14, 3, 4, 9))), smooth(0.0, 0.08, v)), rough: () => 0.16 });
  mesh(surface((u, v) => sph(u * 6.28319, lerp(al - 0.01, 2.9, v), R), 96, 64, true), new THREE.MeshPhysicalMaterial({ ...sclera, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide }), [0, 0, 0], H);
  const PU = 0.36; // pupil edge, as a fraction of the iris radius
  const fibre = (u, v) => clamp(0.6 * ridged(u, v * 0.5, 46, 3, 3, 4) + 0.5 * ridged(u + 0.02 * noise(u, v, 12, 4, 2), v * 0.5, 90, 2, 2, 8));
  const iris = bake({ size: 1024, bump: 2.6, height: (u, v) => fibre(u, v) * smooth(PU, PU + 0.08, v) + 0.25 * Math.exp(-Math.pow((v - 0.56 - 0.03 * noise(u, 0, 18, 1, 5)) / 0.03, 2)),
    color: (u, v) => { const f = fibre(u, v), n = 0.05 * noise(u, v, 24, 3, 3), t = clamp((v - PU) / (1 - PU) + n); let c = ramp([[0, 0x6f5a1c], [0.13, 0xb9c867], [0.3, 0x63d3a2], [0.62, 0x23906b], [0.86, 0x0c4536], [1, 0x031511]], t); c = mix(c, rgb(0xd8ffe9), 0.55 * smooth(0.55, 0.95, f) * (1 - smooth(0.6, 0.95, t))); c = mix(c, rgb(0x02231a), 0.7 * (1 - smooth(0.25, 0.6, f))); { const sh = 1 - 0.62 * smooth(0.15, 0.95, v * Math.sin(u * 6.28319)); c = [c[0] * sh, c[1] * sh, c[2] * sh]; } return mix(rgb(0x010303), c, smooth(PU - 0.01, PU + 0.03, v + 0.012 * noise(u, 0, 40, 1, 6))); },
    emit: (u, v) => { const t = (v - PU) / (1 - PU); return mix([0, 0, 0], rgb(0x2fae7e), smooth(0, 0.08, t) * (1 - smooth(0.35, 0.9, t)) * (0.35 + 0.65 * fibre(u, v))); }, rough: () => 0.42 });
  mesh(surface((u, v) => { const a = u * 6.28319, r = v * ri * 1.01; return V(Math.cos(a) * r, Math.sin(a) * r, zi - 0.075 * (1 - v) - 0.03 * (1 - smooth(PU * 0.7, PU, v)) + 0.02 * Math.exp(-Math.pow((v - 0.56) / 0.07, 2))); }, 160, 80, true), new THREE.MeshPhysicalMaterial({ ...iris, emissiveIntensity: 0.5, envMapIntensity: 0.6, side: THREE.DoubleSide }), [0, 0, 0], H);
  mesh(new THREE.CircleGeometry(ri * PU * 0.985, 64), new THREE.MeshBasicMaterial({ color: 0x010504 }), [0, 0, zi - 0.045], H);
  const cornea = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, ior: 1.38, thickness: 0.18, roughness: 0.0, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.0, envMapIntensity: 1.15, specularIntensity: 1 });
  mesh(surface((u, v) => { const a = u * 6.28319, r = v * ri * 1.12, zb = Math.sqrt(R * R - Math.pow(ri * 1.12, 2)) - 0.004; return V(Math.cos(a) * r, Math.sin(a) * r, zb + 0.25 * Math.pow(1 - v * v, 0.75)); }, 96, 48, true), cornea, [0, 0, 0], H).castShadow = false;
  // softbox catchlights that follow the dome of the cornea
  const dome = (x, y) => { const v2 = Math.min(0.99, (x * x + y * y) / Math.pow(ri * 1.12, 2)); return V(x, y, Math.sqrt(R * R - Math.pow(ri * 1.12, 2)) + 0.002 + 0.25 * Math.pow(1 - v2, 0.75)); };
  const catchlight = (cx, cy, w, h, op, rot) => { const n = 128, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = Math.abs(i / (n - 1) * 2 - 1), Y = Math.abs(j / (n - 1) * 2 - 1), k = (j * n + i) * 4, e = 1 - smooth(0.62, 0.95, Math.pow(Math.pow(X, 4) + Math.pow(Y, 4), 0.25)); d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = 255 * e * (0.55 + 0.45 * j / n); }
    const t = new THREE.DataTexture(d, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; const co = Math.cos(rot), si = Math.sin(rot);
    const m = mesh(surface((u, v) => { const x = (u - 0.5) * w * (0.85 + 0.3 * v), y = (v - 0.5) * h; return dome(cx + x * co - y * si, cy + x * si + y * co); }, 20, 20), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), [0, 0, 0], H); m.castShadow = m.receiveShadow = false; m.renderOrder = 5; };
  catchlight(0.13, 0.125, 0.15, 0.135, 0.95, -0.5); catchlight(-0.13, -0.15, 0.13, 0.035, 0.35, -0.75);

  // eyelids: two overlapping silver shells above and below an almond opening
  const open = (th, w, h) => { const c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th)); let lo = 0, hi = 2; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (m * s < h * (1 - Math.pow(Math.min(1, m * c / w), 1.9))) lo = m; else hi = m; } return lo; };
  for (const s of [1, -1]) for (let k = 0; k < 2; k++) {
    const w = 1.1 + 0.13 * k, h = (s > 0 ? 0.66 : 0.74) + 0.2 * k, r0 = R * 1.045 + 0.035 * k;
    const at = (u, v) => { const th = s * u * Math.PI, a = open(th, w, h); return sph(th, lerp(a, 1.9, v), r0 + 0.024 * smooth(0, 0.05, v) - 0.03 * smooth(0.05, 0.2, v)); };
    mesh(surface(at, 120, 40), k === 1 ? etched : silver, [0, 0, 0], H);
    mesh(taper(Array.from({ length: 41 }, (_, i) => at(i / 40, 0.012)), (t) => 0.006 + 0.014 * Math.sin(Math.PI * t), { nu: 10, nv: 120, up: V(0, 0, 1) }), silver, [0, 0, 0], H);
  }
  // crown of leaf plates that opens over the fur
  const petal = (th, r0, r1, z0, z1, w) => { const ax = V(Math.cos(th), Math.sin(th), 0), sd = V(-Math.sin(th), Math.cos(th), 0);
    const at = (u, v) => { const x = (u - 0.5) * 2, wid = w * Math.pow(Math.sin(Math.PI * clamp(0.3 + 0.7 * v)), 0.8) + 0.003, rr = lerp(r0, r1, v); return ax.clone().multiplyScalar(Math.sqrt(Math.max(0.01, rr * rr - x * x * wid * wid * 0.6))).addScaledVector(sd, x * wid).add(V(0, 0, lerp(z0, z1, Math.pow(v, 0.8)) + 0.05 * v * v * v + (1 - x * x) * 0.055 * (1 - 0.6 * v))); };
    mesh(surface(at, 28, 40), petalMat, [0, 0, 0], H);
    const e = []; for (let i = 0; i <= 24; i++) e.push(at(0, i / 24)); for (let i = 23; i >= 0; i--) e.push(at(1, i / 24)); mesh(taper(e, [0.0075, 0.0075], { nu: 8, nv: 140, up: V(0, 0, 1) }), silver, [0, 0, 0], H); };
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2 + Math.PI / 2, y = Math.sin(a), x = Math.abs(Math.cos(a)); petal(a, R * 0.92, R * (1.5 + 0.2 * Math.max(0, y) + 0.1 * x), 0.2, 0.0, 0.125); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + Math.PI / 2; petal(a, R * 0.86, R * (1.24 + 0.08 * Math.max(0, Math.sin(a))), 0.3, 0.13, 0.105); }
  for (const a of [0, Math.PI]) petal(a, R * 0.86, R * 1.34, 0.345, 0.2, 0.07);

  // ruff
  fur(9000, (i, r) => { const a = r() * 6.28319, po = lerp(1.5, 2.3, r()), cl = noise(a / 6.28319, po / 4, 26, 6, 4), n = sph(a, po, 1), out = V(Math.cos(a), Math.sin(a), 0); return { p: n.clone().multiplyScalar(R * 1.06), dir: out.clone().multiplyScalar(1).add(n.multiplyScalar(0.5)).add(V(0, 0, lerp(0.3, -0.4, (po - 1.5) / 0.8))), bend: V(0, -0.8, -0.6), len: (0.36 + 0.13 * Math.sin(a) + 0.03 * Math.abs(Math.cos(a))) * (1 + 0.25 * cl), tint: 0.72 + 0.5 * cl + 0.4 * (po - 1.5) * r() }; }, { radius: 0.022, curl: 0.3, mat: furMat, parent: H });

  // ───────── thorax and hanging abdomen
  const steel = brushed({ light: 0x8b939e, base: 0x474d56, dark: 0x0f1013, roughness: 0.3 });
  const c = curve([[0, 0.62, -0.1], [0, 0.1, -0.06], [0, -0.42, 0.06], [0, -0.88, 0.2], [0, -1.22, 0.42], [0, -1.36, 0.6]]), up = V(0, 0.3, 1);
  const Rb = (t) => 0.4 * Math.pow(Math.sin(Math.PI * clamp(0.22 + 0.78 * t)), 0.7) * (1 - 0.35 * t) + 0.012;
  mesh(sweep(c, (t) => Rb(t) * 0.92, { up }), dark, [0, 0, 0], scene);
  const N = 9; for (let i = 0; i < N; i++) { const t0 = 0.2 + 0.77 * i / N, t1 = t0 + 0.77 / N * 1.15; const [a, b] = plate(c, Rb, t0, Math.min(1, t1), { up, arc: 2.6, flare: 0.1, thick: 0.012, point: 0.18 }); mesh(a, bodyMat, [0, 0, 0], scene); mesh(b, silver, [0, 0, 0], scene);
    fur(260, (j, r) => { const an = lerp(-2.5, 2.5, r()), t = lerp(t0, t1, 0.75), f = frameAt(c, t, up), n = f.n.clone().multiplyScalar(Math.cos(an)).addScaledVector(f.b, Math.sin(an)); return { p: f.p.clone().addScaledVector(n, Rb(t) * 1.06), dir: f.t.clone().addScaledVector(n, 0.45), bend: n.clone().negate(), len: 0.13 * (1 - 0.4 * t), tint: 0.9 }; }, { radius: 0.02, curl: 0.25, mat: furMat, parent: scene, seed: i + 20 }); }

  // ───────── wings
  const wingShape = { fore: { root: V(0.2, 0.78, 0.02), L: (u) => lerp(2.72, 1.5, Math.pow(u, 0.6)) * (1 - 0.16 * Math.exp(-Math.pow((1 - u) / 0.09, 2))), a0: 0.5, a1: -0.24, arch: 0.2, sc: 6, spot: [1.52, 0.46, 0.27] }, hind: { root: V(0.16, 0.42, -0.2), L: (u) => (lerp(1.78, 1.38, u) + 0.24 * Math.exp(-Math.pow((u - 0.62) / 0.16, 2))) * (1 - 0.2 * Math.exp(-Math.pow(u / 0.1, 2)) - 0.12 * Math.exp(-Math.pow((1 - u) / 0.1, 2))), a0: 0.04, a1: -1.2, arch: 0.04, sc: 6, spot: [0.98, -0.74, 0.24] } };
  const lay = (w, u, v) => { const scal = 1 - 0.05 * (1 - Math.pow(Math.abs(Math.sin(u * Math.PI * w.sc)), 0.7)) * smooth(0.6, 1, v), l = w.L(u) * v * scal, a = lerp(w.a0, w.a1, u) + w.arch * Math.sin(Math.PI * v * 0.95) * (1 - 1.5 * u); return [Math.cos(a) * l, Math.sin(a) * l]; };
  for (const [name, w] of Object.entries(wingShape)) {
    const [sx, sy, sr] = w.spot, vein = (u, v) => { const k = u * w.sc * 2, d = Math.abs(k - Math.round(k)) / (w.sc * 2) * 1.6 * v; return 1 - smooth(0.006, 0.016, d); };
    const px = (x, y) => [x / 3 + 0.02, y / 3 + 0.5];
    const line = (u, v, at, amp, wd, wb) => 1 - smooth(wd, wd * 2, Math.abs(v - at - amp * (Math.abs(Math.sin(u * Math.PI * w.sc)) - 0.5) + wb * 0.35));
    const tex = bake({ size: DRAFT ? 1024 : 2048, bump: DRAFT ? 1.5 : 1.1,
      height: (u, v) => { const [x, y] = px(...lay(w, u, v)), k = worley(x, y, 150, 150, 3); return 0.4 + 0.22 * (1 - k.d1) + 0.3 * vein(u, v) + 0.12 * fbm(x, y, 12, 12, 3, 8); },
      color: (u, v, h) => {
        const [x, y] = lay(w, u, v), q = px(x, y), id = worley(q[0], q[1], 150, 150, 3).id, wb = 0.05 * fbm(q[0], q[1], 9, 9, 3, 4), t = clamp(v + wb * 1.4);
        let c = ramp([[0, 0x1b1e23], [0.2, 0x4a515b], [0.42, 0x9ea5b0], [0.6, 0xccd2da], [0.74, 0x7a828e], [0.85, 0x2c3139], [0.93, 0x3d444e], [1, 0xa9b0ba]], t);
        c = mix(c, rgb(0x2a2e36), 0.85 * line(u, v, 0.36, 0.07, 0.007, wb)); c = mix(c, rgb(0x2a2e36), 0.9 * line(u, v, 0.7, 0.06, 0.008, wb)); c = mix(c, rgb(0xf0f3f6), 0.8 * line(u, v, 0.73, 0.06, 0.007, wb)); c = mix(c, rgb(0x9e2f28), 0.75 * line(u, v, 0.89, 0.05, 0.012, wb));
        const d = Math.hypot(x - sx, y - sy) / sr;
        if (d < 1.12) { let s = ramp([[0, 0x04100c], [0.24, 0x04100c], [0.29, 0x9dffd2], [0.42, 0x37b585], [0.56, 0x0b4634], [0.6, 0x120a0b], [0.65, 0xd8382c], [0.76, 0xa01d18], [0.8, 0x14100f], [0.88, 0x14100f], [0.93, 0xe9edf0], [1, 0xe9edf0]], d); s = mix(s, rgb(0xffffff), 1 - smooth(0.06, 0.11, Math.hypot(x - sx - 0.1 * sr, y - sy - 0.12 * sr) / sr)); c = mix(s, c, smooth(0.97, 1.12, d)); }
        c = mix(c, rgb(0xe8ebef), 0.45 * vein(u, v) * (d < 1 ? 0.2 : 1)); const b = (0.86 + 0.4 * id * (0.4 + h)) * (name === 'hind' ? 0.45 + 0.55 * smooth(0.02, 0.3, u + 0.12 * (1 - v)) : 1); return [c[0] * b, c[1] * b, c[2] * b];
      },
      rough: (u, v) => { const q = px(...lay(w, u, v)); return 0.46 + 0.22 * worley(q[0], q[1], 150, 150, 3).id - 0.12 * vein(u, v); } });
    const mat = new THREE.MeshPhysicalMaterial({ ...tex, metalness: 0.2, sheen: 0.35, sheenColor: new THREE.Color(0xcfdcff), sheenRoughness: 0.5, iridescence: 0.35, iridescenceIOR: 1.5, side: THREE.DoubleSide, envMapIntensity: 0.75 });
    const at = (u, v) => { const [x, y] = lay(w, u, v), m = Math.hypot(x, y); return V(x, y, 0.16 * Math.sin(m * 1.25) - 0.045 * m * m + 0.006 * Math.sin(u * Math.PI * w.sc * 4) * smooth(0.1, 0.6, v)); };
    const geo = surface(at, 220, 110), rim = taper([...Array.from({ length: 21 }, (_, i) => at(0, 0.02 + 0.98 * i / 20))], (t) => 0.034 * (1 - 0.72 * t), { nu: 12, nv: 90, up: V(0, 0, 1) }), edge = taper(Array.from({ length: 121 }, (_, i) => at(i / 120, 1)), [0.009, 0.009], { nu: 8, nv: 260, up: V(0, 0, 1) });
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(w.root.x * s, w.root.y, w.root.z); g.scale.x = s; g.rotation.y = 0.12 * s; scene.add(g);
      mesh(geo, mat, [0, 0, 0], g); mesh(rim, silver, [0, 0, 0], g); mesh(edge, dark, [0, 0, 0], g);
      for (let k = 0; k <= w.sc; k++) mesh(taper(Array.from({ length: 40 }, (_, i) => { const v = 0.05 + 0.94 * i / 39, [x, y] = lay(w, k / w.sc, v); return at(k / w.sc, v).add(V(0, 0, Math.hypot(x - sx, y - sy) < sr * 1.06 ? -0.02 : 0.004)); }), (t) => { const [x, y] = lay(w, k / w.sc, 0.05 + 0.94 * t); return Math.hypot(x - sx, y - sy) < sr * 1.02 ? 0.001 : lerp(0.014, 0.005, t); }, { nu: 8, nv: 90, up: V(0, 0, 1) }), silver, [0, 0, 0], g);
      fur(1500, (i, r) => { const u = r(), a = at(u, 0.99), b = at(u, 0.9); return { p: a, dir: a.clone().sub(b).normalize(), bend: V(0, 0, -1), len: 0.075, tint: 0.95 }; }, { radius: 0.05, curl: 0.1, mat: furMat, parent: g, seed: 9 });
      fur(900, (i, r) => { const u = r(), v = 0.05 + 0.22 * r() * r(), a = at(u, v); return { p: a, dir: at(u, v + 0.1).sub(a).normalize().add(V(0, 0, 0.45)), bend: V(0, 0, -1), len: 0.15, tint: 0.85 }; }, { radius: 0.028, curl: 0.2, mat: furMat, parent: g, seed: 12 });
    }
  }

  // ───────── feathered antennae
  for (const s of [-1, 1]) {
    const ac = curve([[0.16 * s, 1.1, 0.42], [0.34 * s, 1.5, 0.5], [0.66 * s, 1.95, 0.42], [1.05 * s, 2.2, 0.28], [1.38 * s, 2.2, 0.2]]), f = (t) => frameAt(ac, t, V(0, 0, 1));
    mesh(taper(ac.points, [0.03, 0.008], { nu: 12, nv: 80, up: V(0, 0, 1) }), dark, [0, 0, 0], scene);
    for (let i = 0; i < 32; i++) for (const q of [-1, 1]) { const t = 0.1 + 0.88 * i / 31, k = f(t), l = 0.3 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.8) + 0.02, side = k.b.clone().multiplyScalar(q); mesh(taper([k.p, k.p.clone().addScaledVector(side, l * 0.55).addScaledVector(k.t, l * 0.2), k.p.clone().addScaledVector(side, l * 0.92).addScaledVector(k.t, l * 0.62).addScaledVector(k.n, 0.05)], [0.013, 0.004], { nu: 6, nv: 10, up: V(0, 0, 1) }), silver, [0, 0, 0], scene); }
  }
  // ───────── folded legs
  [[0.2, 0.1, 0.34, 0], [0.24, -0.02, 0.24, 0.1], [0.24, -0.2, 0.14, 0.16]].forEach(([x, y, z, k], i) => { for (const s of [-1, 1]) { const e = V((0.2 + k * 0.8) * s, y - 0.72, z + 0.42); for (const q of [-1, 1]) mesh(taper([e, e.clone().add(V(0.025 * q - 0.02 * s, -0.05, 0.02)), e.clone().add(V(0.03 * q - 0.05 * s, -0.1, 0.0))], [0.016, 0.002], { nu: 10, nv: 16, up: V(0, 0, 1) }), steel, [0, 0, 0], scene); leg([V((x - 0.1) * s, y + 0.1, z - 0.08), V((0.5 + k * 0.7) * s, y - 0.16 + k * 0.4, z + 0.22), V((0.36 + k) * s, y - 0.52, z + 0.3), V((0.2 + k * 0.8) * s, y - 0.72, z + 0.42)], 0.055, dark, steel, scene, { seed: i * 3 + s + 2, spines: 4 }); } });

  // ───────── detection brackets
  const bs = new THREE.Shape(), A = 0.46, W = 0.038; bs.moveTo(0, 0); bs.lineTo(A, 0); bs.lineTo(A - 0.03, -W); bs.lineTo(W, -W); bs.lineTo(W, -A + 0.03); bs.lineTo(0, -A); bs.closePath();
  const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.016, bevelSegments: 2 });
  const red = new THREE.MeshPhysicalMaterial({ color: 0xb01810, emissive: 0xff2010, emissiveIntensity: 0.42, roughness: 0.3, metalness: 0.35, clearcoat: 1 });
  for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const m = mesh(bg, red, [(y > 0 ? 2.7 : 2.82) * x, y > 0 ? 2.38 : -1.12, 0.5], scene); m.scale.set(-x, y, 1); m.castShadow = false; }

  // ───────── anchoring glow and scan ring on the plinth
  const disc = (r, fn, col, op, blending) => { const n = 512, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (x / n - 0.5) * 2, Y = (y / n - 0.5) * 2, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = 255 * clamp(fn(Math.hypot(X, Y), Math.atan2(Y, X))); }
    const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const m = mesh(new THREE.CircleGeometry(r, 96), new THREE.MeshBasicMaterial({ map: t, color: col, transparent: true, opacity: op, depthWrite: false, blending }), [0, floor + 0.012, 0.25], scene); m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = false; return m; };
  disc(1.2, (r) => Math.pow(1 - smooth(0, 1, r), 1.5), 0x000000, 0.6, THREE.NormalBlending);
  disc(1.25, (r, a) => 0.45 * Math.exp(-Math.pow((r - 0.62) / 0.12, 2)) + (1 - smooth(0.006, 0.012, Math.abs(r - 0.62))) + (Math.abs(r - 0.7) < 0.035 && Math.abs(((a / Math.PI * 24 + 48.5) % 1) - 0.5) < 0.07 ? 0.8 : 0), HEX.jade, 0.5, THREE.AdditiveBlending).position.y += 0.003;
}
