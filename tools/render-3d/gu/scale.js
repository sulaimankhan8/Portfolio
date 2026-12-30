// Truth-Seeking: rank 2 red-steel mantis whose raptorial arms are the two arms of a balance: scrolls against a jade pearl.
import * as THREE from 'three';
import { metal, matte, HEX, bake, mix, rgb, ramp } from '../lib/materials.js';
import { V, curve, frameAt, sweep, plate, taper, mesh, surface } from '../lib/parts.js';
import { smooth, clamp, lerp, worley, fbm, ridged, rng } from '../lib/noise.js';

/** Red steel with heat tint: violet-blue where it ends, straw-orange where it was hottest. v runs along the part. */
function heat({ stops = [[0, 0x40497f], [0.07, 0x66376f], [0.15, 0x8e2350], [0.26, 0xa81c12], [0.5, 0xd2401a], [0.62, 0xe37a2e], [0.78, 0xb01f12], [0.88, 0x8e2350], [0.95, 0x66376f], [1, 0x40497f]], engrave, roughness = 0.24, size = 1024, repeat, bump = 1.8, shift = 0, ...o } = {}) {
  const e = engrave || (() => 0);
  return new THREE.MeshPhysicalMaterial({ metalness: 1, clearcoat: 0.5, clearcoatRoughness: 0.12, anisotropy: 0.4, side: THREE.DoubleSide, iridescence: 0.08, iridescenceIOR: 1.5, iridescenceThicknessRange: [240, 460], ...bake({ size, repeat, bump,
    height: (u, v) => 0.6 + 0.05 * fbm(u, v, 48, 3, 3, 6) + 0.08 * (0.5 - worley(u, v, 18, 18, 3).d1) - 0.5 * e(u, v),
    color: (u, v) => { const g = e(u, v), c = ramp(stops, clamp(v + 0.1 * fbm(u, v, 4, 4, 4, 21) * Math.sin(Math.PI * v) + shift)); return mix(mix(c, rgb(0xffa060), 0.22 * smooth(0.2, 0.6, fbm(u, v, 6, 6, 4, 3))), rgb(0x1a0506), 0.92 * g); },
    rough: (u, v) => clamp(roughness + 0.16 * fbm(u, v, 5, 5, 4, 40) + 0.16 * Math.pow(ridged(u, v, 3, 24, 3, 9), 6) + 0.4 * e(u, v), 0.08, 1) }), ...o });
}

export default function build(stage) {
  const { scene } = stage;
  stage.view([0, 2.3, 12], [0, 0.02, 0]);
  stage.light({ rim: HEX.blood, fill: 0xc08a68, key: 2.6 });
  const floor = stage.pedestal({ rank: 2, y: -1.75, r: 1.95 });

  const steel = heat(), small = heat({ size: 512, repeat: [1, 1] });
  const banded = heat({ engrave: (u, v) => 0.8 * smooth(0.9, 0.99, Math.abs(Math.sin(v * Math.PI * 5))) * smooth(0.05, 0.12, Math.min(u, 1 - u)) });
  const seg = heat({ stops: [[0, 0x6a1512], [0.3, 0x9c1a12], [0.7, 0xd4481c], [0.9, 0x7a2348], [1, 0x35306e]], size: 512, engrave: (u, v) => 0.6 * smooth(0.93, 1, Math.abs(Math.sin(u * Math.PI * 9))) * smooth(0.2, 0.4, v) * (1 - smooth(0.7, 0.85, v)) });
  const deep = heat({ stops: [[0, 0x1c0a10], [0.5, 0x4d1014], [1, 0x241433]], size: 512, roughness: 0.34 });
  const gold = metal({ hammer: 0.2, roughness: 0.22, base: 0xc98a34, light: 0xffdf9c, size: 512, repeat: [2, 2] });
  const add = (g, m, p = scene) => mesh(g, m, [0, 0, 0], p);
  const F = V(0, 0, 1);

  // ───────── abdomen, sweeping back and to the right
  const M = V(-0.12, -0.42, -0.12);
  const ab = curve([V(-0.2, -0.3, 0.0), M, V(0.3, -0.56, -0.42), V(0.78, -0.78, -0.74), V(1.2, -1.06, -0.98), V(1.42, -1.26, -1.1)]);
  const ra = (t) => 0.27 * Math.pow(Math.sin(Math.PI * clamp(0.2 + 0.79 * t)), 0.6) * (1 + 0.25 * Math.exp(-Math.pow((t - 0.45) / 0.25, 2))) + 0.01;
  add(sweep(ab, (t) => ra(t) * 0.93, { nv: 120 }), deep);
  for (let i = 0; i < 9; i++) { const t0 = 0.1 + 0.88 * i / 9, t1 = Math.min(1, t0 + 0.88 / 9 * 1.18); const [a, b] = plate(ab, ra, t0, t1, { arc: 2.7, flare: 0.08, thick: 0.012, point: 0.1 }); add(a, seg); add(b, gold); }
  for (const s of [-1, 1]) { const f = frameAt(ab, 0.97); add(taper([f.p, f.p.clone().addScaledVector(f.t, 0.14).addScaledVector(f.b, 0.07 * s), f.p.clone().addScaledVector(f.t, 0.28).addScaledVector(f.b, 0.13 * s)], [0.026, 0.004], { nu: 10, nv: 20 }), deep); }

  // folded forewings lying over the back
  const wc = curve([V(-0.26, -0.02, -0.16), V(0.1, -0.16, -0.42), V(0.62, -0.42, -0.72), V(1.16, -0.78, -1.02), V(1.8, -1.22, -1.3)]);
  const vk = (u, v) => { const k = u * 8, d = Math.abs(k - Math.round(k)); return 1 - smooth(0.05, 0.11, d); }, vx = (u, v) => { const k = Math.floor(u * 8), q = v * 20 + (k % 2) * 0.5 + 0.35 * Math.sin((u * 8 % 1) * Math.PI), d = Math.abs(q - Math.round(q)); return 1 - smooth(0.04, 0.1, d); };
  const wingMat = new THREE.MeshPhysicalMaterial({ ...bake({ bump: 1.6, height: (u, v) => 0.4 + 0.35 * Math.max(vk(u, v), 0.6 * vx(u, v)) + 0.08 * fbm(u, v, 12, 12, 3, 4),
    color: (u, v) => { const c = ramp([[0, 0x5b1230], [0.15, 0xa3200f], [0.45, 0xd9541d], [0.7, 0xb02a17], [0.88, 0x6a2a60], [1, 0x35407e]], clamp(v + 0.12 * fbm(u, v, 3, 3, 4, 2))); return mix(mix(c, rgb(0x240608), 0.25), mix(c, rgb(0xffc080), 0.5), Math.max(vk(u, v), 0.7 * vx(u, v))); }, rough: (u, v) => 0.34 - 0.12 * vk(u, v) }), metalness: 0.75, clearcoat: 0.8, clearcoatRoughness: 0.15, iridescence: 0.25, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 460], side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const at = (u, v) => { const f = frameAt(wc, v), prof = Math.pow(Math.sin(Math.PI * clamp(0.1 + 0.9 * v)), 0.6), a = s * lerp(-0.12, 1.75, u) * (0.35 + 0.65 * prof), r = 0.4 * prof * (1 - 0.15 * v) + 0.012 + (s > 0 ? 0.014 : 0); return f.p.clone().addScaledVector(f.n, Math.cos(a) * r * 0.9 + 0.02).addScaledVector(f.b, Math.sin(a) * r); };
    add(surface(at, 60, 90), wingMat); add(taper(Array.from({ length: 31 }, (_, i) => at(1, i / 30)), [0.02, 0.008], { nu: 10, nv: 90 }), gold); add(taper(Array.from({ length: 31 }, (_, i) => at(0, i / 30)), [0.012, 0.006], { nu: 8, nv: 90 }), small);
    for (let k = 1; k < 8; k += 2) add(taper(Array.from({ length: 24 }, (_, i) => at(k / 8, 0.02 + 0.95 * i / 23)), [0.009, 0.004], { nu: 8, nv: 70 }), small);
  }

  // ───────── long prothorax rising toward the viewer
  const pc = curve([V(0.3, -0.56, -0.42), V(0.04, -0.52, -0.2), V(-0.13, -0.32, -0.02), V(-0.17, 0.0, 0.07), V(-0.14, 0.32, 0.11), V(-0.08, 0.72, 0.16), V(0, 1.12, 0.26), V(0.01, 1.3, 0.34)]);
  const pu = (t) => V(-0.35, -1, 0.35).lerp(F, smooth(0.08, 0.34, t)), pb = (t) => pu(t).negate();
  const rp = (t, a = 0) => { const w = 0.125 + 0.15 * (1 - smooth(0.22, 0.5, t)) + 0.05 * Math.exp(-Math.pow((t - 0.2) / 0.1, 2)) + 0.1 * Math.exp(-Math.pow((t - 0.77) / 0.1, 2)) - 0.045 * smooth(0.88, 1, t); return w * (1 + 0.16 * Math.pow(Math.abs(Math.sin(a)), 3)); };
  add(sweep(pc, (t, a) => rp(t, a) * 0.95, { up: pu, nv: 160 }), deep);
  { const [a, b] = plate(pc, rp, 0.985, 0.34, { up: pb, arc: 1.75, flare: 0.16, thick: 0.02, nv: 60 }); add(a, steel); add(b, gold); } // pronotum shield on the back
  for (let i = 0; i < 12; i++) { const t0 = 0.05 + 0.9 * i / 12, t1 = t0 + 0.075 * 1.22; const [a, b] = plate(pc, rp, t1, t0, { up: pu, arc: lerp(1.9, 1.3, smooth(0.2, 0.5, t0)), flare: 0.1, thick: 0.014, point: 0.35 }); add(a, seg); add(b, gold); }
  // the seal of judgement: a small jade drop set in the chest
  { const f = frameAt(pc, 0.76, F), p = f.p.clone().addScaledVector(f.n, rp(0.76) + 0.045); const g = new THREE.Group(); g.position.copy(p); scene.add(g); const j = mesh(new THREE.OctahedronGeometry(0.062, 3), new THREE.MeshPhysicalMaterial({ color: 0x1f7f5b, emissive: 0x2fae7e, emissiveIntensity: 0.7, roughness: 0.1, clearcoat: 1 }), [0, 0, 0], g); j.scale.set(0.8, 1.35, 0.5); const r = mesh(new THREE.TorusGeometry(0.064, 0.013, 12, 48), gold, [0, 0, -0.005], g); r.scale.set(0.85, 1.35, 1); }

  // ───────── limbs
  const limb = (pts, r, mat, up = V(0.2, 1, 0.3), flat = 1) => add(sweep(curve(pts), (t, a) => r(t) * (1 + (flat - 1) * Math.pow(Math.abs(Math.cos(a)), 2)), { up, nu: 24, nv: 70 }), mat);
  const swell = (a, b, m) => (t) => lerp(a, b, t) + m * Math.pow(Math.sin(Math.PI * clamp(t * 0.92 + 0.04)), 1.3);
  const joint = (p, r, dir) => { const m = mesh(new THREE.SphereGeometry(r, 28, 20), deep, p, scene); m.scale.set(1, 0.85, 1); m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); const c = mesh(new THREE.TorusGeometry(r * 0.88, r * 0.2, 12, 40), gold, p, scene); c.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize()); };
  const spine = (p, d, l, r) => add(taper([p, p.clone().addScaledVector(d, l * 0.55), p.clone().addScaledVector(d, l).add(V(0, l * 0.15, 0))], [r, 0.001], { nu: 8, nv: 8, up: V(0.3, 0.2, 1) }), deep);
  // four walking legs: hip, knee, ankle, toe
  for (const [h, k, a, toe] of [
    [[-0.36, -0.38, 0.06], [-1.02, 0.02, 0.36], [-1.24, -1.6, 0.66], [-1.42, -1.73, 0.82]],
    [[-0.04, -0.4, -0.08], [0.56, -0.1, 0.62], [0.62, -1.6, 1.08], [0.72, -1.73, 1.28]],
    [[-0.22, -0.46, -0.28], [-0.82, -0.02, -0.7], [-1.0, -1.6, -0.92], [-1.12, -1.73, -1.08]],
    [[0.26, -0.6, -0.2], [0.86, -0.28, 0.06], [1.24, -1.6, 0.3], [1.44, -1.73, 0.4]],
  ].map((l) => l.map((p) => V(...p)))) {
    const d1 = k.clone().sub(h), d2 = a.clone().sub(k);
    limb([h, h.clone().lerp(k, 0.5).add(V(0, 0.05, 0)), k], swell(0.075, 0.034, 0.028), steel); joint(h, 0.1, d1);
    limb([k, k.clone().lerp(a, 0.5).add(V(Math.sign(k.x - h.x) * 0.05, 0, 0.02)), a], swell(0.036, 0.02, 0.012), small); joint(k, 0.052, d2);
    for (let i = 0; i < 7; i++) { const p = k.clone().lerp(a, 0.3 + 0.62 * i / 7), o = V(Math.sign(k.x - h.x) * (i % 2 ? 1 : -1), -0.5, 0.3).normalize(); spine(p, o, 0.075, 0.011); }
    const ts = curve([a, a.clone().lerp(toe, 0.35).add(V(0, -0.045, 0)), toe]); add(sweep(ts, (t) => 0.021 * (1 - 0.45 * t) * (1 + 0.35 * Math.abs(Math.sin(t * Math.PI * 4))), { nu: 14, nv: 60 }), deep); joint(a, 0.03, d2);
    const dir = toe.clone().sub(a).setY(0).normalize(), sd = V(-dir.z, 0, dir.x); for (const q of [-1, 1]) add(taper([toe, toe.clone().addScaledVector(dir, 0.05).addScaledVector(sd, 0.03 * q).add(V(0, 0.012, 0)), toe.clone().addScaledVector(dir, 0.09).addScaledVector(sd, 0.045 * q).add(V(0, -0.012, 0))], [0.011, 0.002], { nu: 8, nv: 12 }), gold);
  }

  // ───────── raptorial arms: coxa, spined femur, sickle tibia
  const hooks = [];
  for (const s of [-1, 1]) {
    const S = V(-0.05 + 0.2 * s, 0.82, 0.3), E = V(0.74 * s, 0.4, 0.66), K = V(1.46 * s, 1.24, 0.6), T = [V(1.46 * s, 1.24, 0.6), V(1.62 * s, 1.38, 0.6), V(1.79 * s, 1.33, 0.6), V(1.88 * s, 1.14, 0.6), V(1.83 * s, 0.98, 0.6)];
    limb([S, S.clone().lerp(E, 0.5).add(V(0.02 * s, 0.05, 0.05)), E], swell(0.095, 0.06, 0.03), banded, V(0, 1, 0.3)); joint(S, 0.115, E.clone().sub(S)); joint(E, 0.085, K.clone().sub(E));
    const fu = V(-s, 0.9, 0), fc = curve([E, E.clone().lerp(K, 0.45).add(V(-0.05 * s, 0.06, 0)), K]), fr = swell(0.07, 0.05, 0.075);
    add(sweep(fc, (t, a) => fr(t) * (1 - 0.32 * Math.pow(Math.abs(Math.sin(a)), 2)), { up: fu, nu: 40, nv: 100 }), steel);
    for (let i = 0; i < 9; i++) for (const q of [-1, 1]) { const t = 0.2 + 0.7 * i / 8, f = frameAt(fc, t, fu), d = f.n.clone().multiplyScalar(-1).addScaledVector(f.b, 0.35 * q).normalize(); spine(f.p.clone().addScaledVector(d, fr(t) * 0.82), d, i % 2 ? 0.1 : 0.16, 0.02); }
    joint(K, 0.068, T[1].clone().sub(K));
    const tc = curve(T), tu = V(0, 1, 0.01), tr = (t) => 0.062 * Math.pow(1 - t, 0.75) + 0.004;
    add(sweep(tc, tr, { up: V(0, 0, 1), nu: 24, nv: 80 }), small);
    for (let i = 0; i < 6; i++) { const t = 0.2 + 0.5 * i / 5, p = tc.getPointAt(t), d = V(1.6 * s, 1.08, 0.6).sub(p).normalize(); spine(p.clone().addScaledVector(d, tr(t) * 0.8), d, 0.085, 0.014); }
    hooks.push(tc.getPointAt(0.72));
  }

  // ───────── pans on linked chains
  const link = new THREE.TorusGeometry(0.021, 0.0062, 10, 24); link.scale(0.72, 1.25, 1);
  const chain = (a, b) => { const L = a.distanceTo(b), n = Math.round(L / 0.041), im = new THREE.InstancedMesh(link, gold, n), o = new THREE.Object3D(), d = b.clone().sub(a).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d); for (let i = 0; i < n; i++) { o.position.copy(a).lerp(b, (i + 0.5) / n); o.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (i % 2) * Math.PI / 2 + 0.4)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = im.receiveShadow = true; scene.add(im); };
  const RP = 0.52, bowl = [[0, -0.17], [0.16, -0.165], [0.32, -0.125], [0.44, -0.06], [RP, 0.02], [RP + 0.012, 0.03], [RP - 0.006, 0.034], [0.43, -0.035], [0.31, -0.1], [0.16, -0.138], [0, -0.143]].map(([x, y]) => new THREE.Vector2(x, y));
  const panMat = heat({ stops: [[0, 0x7a160f], [0.3, 0xc03a18], [0.47, 0x6a2a60], [0.55, 0x4a2a66], [0.7, 0xc9451b], [1, 0xe08a3a]], engrave: (u, v) => 0.5 * smooth(0.94, 1, Math.abs(Math.sin(u * Math.PI * 24))) * smooth(0.66, 0.7, v) * (1 - smooth(0.78, 0.82, v)) + 0.7 * (1 - smooth(0.004, 0.012, Math.abs(v - 0.65))) });
  const pans = hooks.map((h, i) => {
    const top = h.clone().add(V(0, -0.075, 0)), c = V(top.x, 0.02, top.z);
    const r1 = mesh(new THREE.TorusGeometry(0.058, 0.011, 12, 40), gold, h.clone().add(V(0, -0.028, 0)), scene); r1.rotation.y = Math.PI / 2 - 0.5;
    const cap = mesh(new THREE.LatheGeometry([[0, 0.03], [0.018, 0.022], [0.022, 0], [0.05, -0.03], [0.055, -0.045], [0, -0.045]].map(([x, y]) => new THREE.Vector2(x, y)), 40), gold, top.clone().add(V(0, -0.025, 0)), scene);
    mesh(new THREE.LatheGeometry(bowl, 128), panMat, c, scene); const rim = mesh(new THREE.TorusGeometry(RP + 0.004, 0.015, 14, 160), gold, c.clone().add(V(0, 0.028, 0)), scene); rim.rotation.x = Math.PI / 2;
    mesh(new THREE.LatheGeometry([[0, -0.26], [0.012, -0.25], [0.03, -0.215], [0.018, -0.195], [0.06, -0.17], [0, -0.16]].map(([x, y]) => new THREE.Vector2(x, y)), 32), gold, c, scene);
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + (i ? 0.5 : Math.PI - 0.5) + Math.PI / 6, e = V(Math.cos(a), 0, Math.sin(a)); chain(top.clone().addScaledVector(e, 0.04).add(V(0, -0.06, 0)), c.clone().addScaledVector(e, RP + 0.004).add(V(0, 0.07, 0))); const lug = mesh(new THREE.TorusGeometry(0.026, 0.009, 10, 28), gold, c.clone().addScaledVector(e, RP + 0.004).add(V(0, 0.052, 0)), scene); lug.rotation.y = -a; }
    return c;
  });

  // left: evidence scrolls, properly rolled
  const paper = matte({ a: 0xb59a6b, b: 0xf0e3c4, roughness: 0.85, bump: 1.2, height: (u, v) => clamp(0.72 + 0.35 * fbm(u, v, 6, 6, 5, 12)) }), cord = matte({ a: 0x4a0806, b: 0xb8261f, roughness: 0.6, height: (u, v) => 0.5 + 0.5 * Math.sin((u * 6 + v * 60) * Math.PI * 2) });
  const scroll = (pos, len, r, ry, rz) => { const g = new THREE.Group(); g.position.copy(pos); g.rotation.set(0, ry, rz); scene.add(g); const turns = 3.6;
    const at = (u, v) => { const a = u * turns * Math.PI * 2, rr = r * (0.28 + 0.72 * u) + 0.002; return V((v - 0.5) * len + 0.012 * Math.sin(u * 9) * (v - 0.5), Math.cos(a) * rr, Math.sin(a) * rr); };
    mesh(surface(at, 220, 12), paper, [0, 0, 0], g);
    for (const x of [-0.02, 0.02]) { const t = mesh(new THREE.TorusGeometry(r + 0.004, 0.0085, 10, 60), cord, [x, 0, 0], g); t.rotation.y = Math.PI / 2; }
    for (const q of [-1, 1]) { mesh(taper([[0, r, 0.02], [0.05 * q, r + 0.05, 0.04], [0.085 * q, r + 0.015, 0.05], [0, r + 0.004, 0.025]], [0.008, 0.008], { nu: 8, nv: 40, up: V(0, 0, 1) }), cord, [0, 0, 0], g); mesh(taper([[0, r, 0.02], [0.02 * q, r - 0.01, 0.06], [0.045 * q, r - 0.07, 0.085]], [0.008, 0.005], { nu: 8, nv: 20 }), cord, [0, 0, 0], g); } };
  const L = pans[0]; scroll(L.clone().add(V(-0.02, 0.0, -0.115)), 0.5, 0.085, 0.12, 0.02); scroll(L.clone().add(V(0.02, 0.0, 0.085)), 0.5, 0.085, -0.16, -0.02); scroll(L.clone().add(V(0.01, 0.142, -0.02)), 0.58, 0.084, 0.38, 0.05);

  // right: the glowing jade pearl in a gold claw setting
  const Q = pans[1].clone().add(V(0, 0.115, 0)), sw = (u, v) => clamp(0.5 + 0.9 * fbm(u + 0.12 * fbm(u, v, 3, 3, 3, 9), v, 3, 4, 5, 13));
  mesh(new THREE.SphereGeometry(0.215, 96, 64), new THREE.MeshPhysicalMaterial({ ...bake({ bump: 0.15, height: sw, color: (u, v) => mix(rgb(0x0d5a40), rgb(0x7fe3b8), sw(u, v)), emit: (u, v) => mix(rgb(0x07402c), rgb(0x4fd8a0), sw(u, v)), rough: () => 0.12 }), emissiveIntensity: 0.45, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.6, iridescenceIOR: 1.4, sheen: 0.4, sheenColor: new THREE.Color(0xbfffe6) }), Q, scene);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, e = V(Math.cos(a), 0, Math.sin(a)); add(taper([Q.clone().addScaledVector(e, 0.1).add(V(0, -0.235, 0)), Q.clone().addScaledVector(e, 0.2).add(V(0, -0.15, 0)), Q.clone().addScaledVector(e, 0.226).add(V(0, -0.02, 0)), Q.clone().addScaledVector(e, 0.2).add(V(0, 0.08, 0))], [0.024, 0.005], { nu: 12, nv: 30, up: e }), gold); }
  const pl = new THREE.PointLight(HEX.jade, 0.6, 1.6); pl.position.copy(Q).add(V(-0.1, 0.35, 0.15)); scene.add(pl);

  // ───────── head
  const H = new THREE.Group(); H.position.set(0.01, 1.52, 0.42); H.rotation.set(0.1, -0.06, 0.07); H.scale.setScalar(1.12); scene.add(H);
  const skull = new THREE.SphereGeometry(1, 128, 96); { const p = skull.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const up = smooth(-0.95, 0.55, y), w = lerp(0.085, 0.36, up) * (1 - 0.12 * smooth(0.6, 1, y));
    const dip = 0.035 * Math.exp(-Math.pow(x / 0.35, 2)) * smooth(0.5, 1, y), ridge = 0.03 * Math.exp(-Math.pow((Math.abs(x) - 0.28) / 0.1, 2)) * smooth(-0.4, 0.4, z); p.setXYZ(i, x * w, y * 0.33 * (y < 0 ? 1.12 : 0.86) - dip, z * lerp(0.1, 0.2, up) + ridge + 0.02 * smooth(0, 1, z) * (1 - up)); } skull.computeVertexNormals(); }
  mesh(skull, heat({ stops: [[0, 0x35306e], [0.12, 0x6a2352], [0.3, 0xa81d12], [0.55, 0xd9481c], [0.75, 0xb02414], [1, 0x4a1f56]], engrave: (u, v) => 0.5 * smooth(0.95, 1, Math.abs(Math.sin(v * Math.PI * 14))) * (1 - smooth(0.2, 0.32, v)) }), [0, 0, 0], H);
  // face shield, lip and mandibles
  const bare = new THREE.Mesh(skull, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
  const zf = (x, y) => { ray.set(V(x, y, 2), V(0, 0, -1)); return ray.intersectObject(bare)[0]?.point.z ?? 0; };
  const shield = (cx, cy, w0, w1, h, mat, lift = 0.014) => { const at = (u, v) => { const x = (u - 0.5) * lerp(w0, w1, v) + cx, y = cy + (0.5 - v) * h, e = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 9); return V(x, y, zf(x, y) + lift * smooth(0, 1, e) + 0.001); }; mesh(surface(at, 30, 30), mat, [0, 0, 0], H); const e = []; for (let i = 0; i <= 10; i++) e.push(at(i / 10, 0)); for (let i = 1; i <= 10; i++) e.push(at(1, i / 10)); for (let i = 9; i >= 0; i--) e.push(at(i / 10, 1)); for (let i = 9; i >= 0; i--) e.push(at(0, i / 10)); mesh(taper(e, [0.006, 0.006], { nu: 8, nv: 160, up: V(0, 0, 1) }), gold, [0, 0, 0], H); };
  shield(0, -0.01, 0.27, 0.17, 0.12, seg, 0.022); shield(0, -0.15, 0.16, 0.1, 0.14, small, 0.024); shield(0, -0.275, 0.1, 0.07, 0.08, seg, 0.016); 
  const facets = bake({ size: 512, bump: 1.6, height: (u, v) => 1 - worley(u, v, 40, 28, 8).d1, color: (u, v) => mix(rgb(0x052a1e), rgb(0x5fd3a0), clamp(0.5 + 0.5 * fbm(u, v, 3, 3, 3, 2) + 0.6 * (v - 0.5))), emit: (u, v) => mix(rgb(0x04301f), rgb(0x49d79c), clamp(v)), rough: () => 0.12 });
  const eyeMat = new THREE.MeshPhysicalMaterial({ ...facets, emissiveIntensity: 0.4, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 0.5, iridescenceIOR: 1.8 });
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(0.315 * s, 0.085, 0.045); g.rotation.set(0, 0.35 * s, -0.38 * s); H.add(g);
    const e = mesh(new THREE.SphereGeometry(1, 64, 48), eyeMat, [0, 0, 0], g); e.scale.set(0.128, 0.205, 0.155);
    const pp = mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0x03110c, roughness: 0.08, clearcoat: 1 }), [-0.03 * s, 0.035, 0.141], g); pp.scale.set(0.027, 0.055, 0.015);
    const so = mesh(new THREE.TorusGeometry(1, 0.1, 16, 80), gold, [-0.088 * s, 0, 0], g); so.scale.set(0.12, 0.158, 0.14); so.rotation.y = Math.PI / 2;
    // antennae, ocelli, mandibles, palps
    mesh(taper([[0.07 * s, 0.1, 0.17], [0.16 * s, 0.4, 0.26], [0.42 * s, 0.78, 0.2], [0.86 * s, 0.98, 0.02], [1.12 * s, 0.9, -0.1]], (t) => (0.017 * (1 - 0.72 * t)) * (1 + 0.22 * Math.max(0, Math.sin(t * 150))), { nu: 12, nv: 260, up: V(0, 0, 1) }), deep, [0, 0, 0], H);
    mesh(new THREE.TorusGeometry(0.022, 0.008, 10, 32), gold, [0.07 * s, 0.1, 0.182], H);
    mesh(taper([[0.055 * s, -0.27, 0.08], [0.085 * s, -0.35, 0.12], [0.05 * s, -0.42, 0.15], [0.008 * s, -0.43, 0.155]], (t) => 0.032 * Math.pow(1 - t, 0.7) + 0.002, { nu: 14 }), deep, [0, 0, 0], H);
    mesh(taper([[0.07 * s, -0.24, 0.05], [0.13 * s, -0.36, 0.09], [0.12 * s, -0.47, 0.13]], (t) => 0.012 * (1 - 0.5 * t) * (1 + 0.3 * Math.sin(t * 20)), { nu: 10 }), gold, [0, 0, 0], H);
  }
  for (const [x, y] of [[0, 0.13], [-0.035, 0.085], [0.035, 0.085]]) mesh(new THREE.SphereGeometry(0.014, 20, 14), eyeMat, [x, y, zf(x, y) + 0.004], H);
}
