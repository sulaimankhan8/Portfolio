// Myriad Voices: rank 6 gold cicada-dragon worm. Plates carry engraved sound ripples, jade membranes glow between them.
import * as THREE from 'three';
import { metal, membrane, chitin, glow, HEX, bake, mix, rgb } from '../lib/materials.js';
import { V, curve, frameAt, sweep, plate, taper, leg, wing, hairs, mesh } from '../lib/parts.js';
import { smooth, clamp, lerp, worley, fbm } from '../lib/noise.js';

export default function build(stage) {
  const { scene } = stage;
  stage.view([0, 2.3, 12], [0, -0.1, 0]);
  stage.light({ rim: HEX.blood, fill: HEX.jade });
  const floor = stage.pedestal({ rank: 6, y: -1.75, r: 1.95 });

  // tail coils on the plinth, then the neck rises and leans toward the viewer
  const pts = [];
  for (let i = 0; i <= 26; i++) { const t = i / 26, a = -1.75 + t * 6.0, r = lerp(0.6, 1.3, smooth(0, 0.55, t)); pts.push(V(Math.cos(a) * r, floor + 0.12 + 0.3 * smooth(0, 0.5, t) + 0.1 * t, Math.sin(a) * r * 0.86)); }
  pts.push(V(0.28, -1.02, -1.12), V(0.62, -0.62, -0.92), V(0.55, -0.02, -0.68), V(0.22, 0.52, -0.42), V(0, 0.98, -0.02), V(-0.05, 1.22, 0.48), V(-0.08, 1.2, 0.95));
  const c = curve(pts);
  // back of the body faces up while lying flat and away from the viewer while rising
  const up = (t) => { let k = 0; for (let i = -4; i <= 4; i++) k += c.getTangentAt(clamp(t + i * 0.012)).y / 9; return V(0, 1, 0).lerp(V(0, 0.25, -1), smooth(0.12, 0.75, k)); };
  const R = (t) => 0.06 + 0.36 * smooth(0, 0.42, t) - 0.07 * smooth(0.62, 0.8, t) + 0.05 * Math.exp(-Math.pow((t - 0.86) / 0.05, 2));

  const ripple = (u, v) => { const d = Math.hypot((u - 0.5) * 2.6, v - 0.05), w = Math.abs(Math.sin(d * 21)); return smooth(0.86, 0.98, w) * smooth(0.12, 0.2, d) * (1 - smooth(0.9, 1.05, d)); };
  const gold = metal({ engrave: ripple, hammer: 0.22, roughness: 0.2, light: 0xffe3a0, base: 0xd89a35, dark: 0x3a1a05, bump: 2 });
  const plain = metal({ hammer: 0.25, roughness: 0.2, base: 0xd89a35, repeat: [2, 2], size: 512 });
  const jade = membrane({ glow: 0.3, color: 0x3fae82, deep: 0x04211a });
  const dark = chitin({ stops: [[0, 0x120604], [0.6, 0x5a2a0c], [1, 0xb87a24]], metalness: 0.7, size: 512 });

  const scute = metal({ hammer: 0.3, roughness: 0.3, base: 0xa8671f, light: 0xe8b45a, dark: 0x2a1204, size: 512, engrave: (u, v) => 0.7 * smooth(0.9, 1, Math.abs(Math.sin(v * 16))) });

  mesh(sweep(c, (t, a) => R(t) * (0.93 + 0.035 * Math.cos(t * 34 * Math.PI * 2)), { up, nv: 420 }), jade, [0, 0, 0], scene);
  const N = 30, end = 0.955;
  for (let i = 0; i < N; i++) {
    const t0 = 0.012 + (end - 0.012) * i / N, t1 = t0 + (end / N) * 1.12;
    // the head end overlaps the tail end, so flare toward the tail: build from t1 to t0
    const [shell, rim] = plate(c, (t) => R(t) * 1.0, t1, t0, { up, arc: 1.95, flare: 0.13, thick: 0.018 + 0.01 * R(t0), point: 0.22 });
    mesh(shell, gold, [0, 0, 0], scene); mesh(rim, plain, [0, 0, 0], scene);
    { // belly scutes: narrower dark-gold bands with jade showing between them
      const down = (t) => frameAt(c, t, up).n.negate(), [bs, br] = plate(c, (t) => R(t) * 0.97, t0 + 0.004, t1 - 0.005, { up: down, arc: 0.98, flare: 0.05, thick: 0.012, point: 0.12 });
      mesh(bs, scute, [0, 0, 0], scene); mesh(br, plain, [0, 0, 0], scene);
    }
    if (i > 3) { // dorsal crest, largest over the shoulders
      const f = frameAt(c, lerp(t0, t1, 0.4), up), r = R(t0), h = r * (0.35 + 0.5 * Math.exp(-Math.pow((t0 - 0.74) / 0.16, 2)));
      const a = f.p.clone().addScaledVector(f.n, r * 0.98);
      mesh(taper([a, a.clone().addScaledVector(f.n, h * 0.6).addScaledVector(f.t, -h * 0.25), a.clone().addScaledVector(f.n, h).addScaledVector(f.t, -h * 0.95)], (t) => 0.055 * (1 - t) * (1 + 0.5 * Math.sin(t * 3)) * (h * 3 + 0.4) + 0.002, { nu: 12, nv: 24, up: f.b }), plain, [0, 0, 0], scene);
    }
  }

  // head: broad cicada face, set on the last frame
  const hf = frameAt(c, 1, up), head = new THREE.Group(); head.position.copy(hf.p).addScaledVector(hf.t, 0.02);
  head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hf.b.clone().negate(), hf.n, hf.t)); head.rotateX(0.3); head.scale.setScalar(1.18); scene.add(head);
  const skull = new THREE.SphereGeometry(0.36, 96, 64); { const p = skull.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const front = smooth(0, 0.36, z); x *= 1.16 - 0.36 * front; y *= 0.82 - 0.16 * front; z *= 1 + 0.25 * front; y -= 0.05 * front; const brow = Math.exp(-Math.pow((z - 0.14) / 0.09, 2)) * smooth(0.02, 0.2, y); y += 0.05 * brow; y -= 0.03 * Math.exp(-Math.pow(x / 0.03, 2)) * smooth(0, 0.2, y); p.setXYZ(i, x, y, z); } skull.computeVertexNormals(); }
  mesh(skull, metal({ hammer: 0.3, roughness: 0.19, base: 0xd89a35, engrave: (u, v) => 0.8 * smooth(0.9, 0.99, Math.abs(Math.sin(v * 40))) * smooth(0.52, 0.6, v) }), [0, 0, 0], head);
  const facets = bake({ size: 512, bump: 2, height: (u, v) => 1 - worley(u, v, 34, 24, 8).d1, color: (u, v) => mix(rgb(0x0b5a40), rgb(0x9dffd8), clamp(0.45 + fbm(u, v, 3, 3, 3, 2) + 0.4 * (v - 0.5))), emit: (u, v) => mix(rgb(0x04301f), rgb(0x49d79c), clamp(v)), rough: () => 0.12 });
  const eye = new THREE.MeshPhysicalMaterial({ ...facets, emissiveIntensity: 0.75, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 1, iridescenceIOR: 1.8 });
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.155, 48, 32), eye, [0.32 * s, 0.06, 0.14], head); e.scale.set(0.8, 1, 1.1);
    const socket = mesh(new THREE.TorusGeometry(0.15, 0.026, 16, 64), plain, [0.31 * s, 0.06, 0.14], head); socket.rotation.y = Math.PI / 2 - 0.5 * s * 0.3;
    // swept horn, antenna, whisker, mandible
    mesh(taper([[0.17 * s, 0.2, 0.0], [0.3 * s, 0.5, -0.12], [0.36 * s, 0.78, -0.42], [0.26 * s, 1.0, -0.78]], (t) => 0.062 * (1 - t) * (1 + 0.1 * Math.sin(t * 60)) + 0.003, { nu: 20, nv: 160 }), plain, [0, 0, 0], head);
    mesh(taper([[0.12 * s, 0.17, 0.26], [0.34 * s, 0.5, 0.42], [0.78 * s, 0.62, 0.35], [1.08 * s, 0.4, 0.3]], (t) => 0.017 * (1 - 0.75 * t) * (1 + 0.25 * Math.max(0, Math.sin(t * 110))), { nu: 12, nv: 220 }), dark, [0, 0, 0], head);
    mesh(new THREE.SphereGeometry(0.035, 24, 16), glow(HEX.jade, 1.3), [1.08 * s, 0.4, 0.3], head);
    mesh(taper([[0.17 * s, -0.12, 0.24], [0.27 * s, -0.24, 0.4], [0.17 * s, -0.31, 0.54], [0.05 * s, -0.29, 0.58]], (t) => 0.056 * Math.pow(1 - t, 0.7) + 0.003, { nu: 16 }), dark, [0, 0, 0], head);
  }
  mesh(new THREE.OctahedronGeometry(0.06, 2), glow(HEX.jade, 1.4), [0, 0.2, 0.27], head).scale.set(0.8, 1.2, 0.6);

  // wings: clear, veined, with sound ripples spreading from the root
  const film = bake({ size: 1024, bump: 0.6, height: (u, v) => 0.5 + 0.3 * fbm(u, v, 6, 6, 4, 3), color: (u, v) => { const d = Math.hypot((u - 0.5) * 0.9, v), k = smooth(0.8, 1, Math.sin(d * 46)) * (1 - v * 0.6); return mix(mix(rgb(0xffcf7a), rgb(0xbff5dc), v), rgb(0xffffff), k); }, emit: (u, v) => { const d = Math.hypot((u - 0.5) * 0.9, v), k = smooth(0.8, 1, Math.sin(d * 46)) * (1 - v * 0.7); return mix([0, 0, 0], rgb(HEX.jade), k * 0.8); } });
  const memb = new THREE.MeshPhysicalMaterial({ ...film, emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.5, envMapIntensity: 0.45, depthWrite: false, side: THREE.DoubleSide, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [150, 520], clearcoat: 1 });
  const th = frameAt(c, 0.845, up);
  for (const s of [-1, 1]) for (const [len, z, y, off] of [[2.35, 0.6, -0.42, 0.05], [1.6, 0.02, -0.5, -0.1]]) {
    const w = wing({ length: len, outline: (t) => [0.03 + 0.13 * Math.sin(Math.PI * Math.pow(t, 0.7)), 0.02 + 0.27 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.95)), 0.8)], membraneMat: memb, veinMat: plain, vein: 0.013, bend: 0.3 }), g = new THREE.Group(); g.add(w);
    g.position.copy(th.p).addScaledVector(th.n, 0.24).addScaledVector(V(1, 0, 0), 0.16 * s).add(V(0, off, 0));
    g.scale.x = s; g.rotation.set(0, y * -s, z * s); scene.add(g);
  }
  // three pairs of grasping legs on the raised chest
  [0.8, 0.845, 0.885].forEach((t, i) => { const f = frameAt(c, t, up); for (const s of [-1, 1]) { const o = f.p.clone().addScaledVector(f.n, -0.16).add(V(0.24 * s, 0, 0)); leg([o, o.clone().add(V(0.3 * s, 0.06 - 0.05 * i, 0.22)), o.clone().add(V(0.42 * s, -0.3, 0.42)), o.clone().add(V(0.25 * s, -0.52, 0.6))], 0.07, plain, dark, scene, { seed: i * 2 + s + 3, spines: 4 }); } });
  // stub legs along the coil
  for (let i = 0; i < 13; i++) { const f = frameAt(c, 0.16 + i * 0.038, up), r = R(0.16 + i * 0.038); for (const s of [-1, 1]) { const o = f.p.clone().addScaledVector(f.b, s * r * 0.85).addScaledVector(f.n, -r * 0.45); mesh(taper([o, o.clone().addScaledVector(f.b, s * 0.13).add(V(0, -0.02, 0)), o.clone().addScaledVector(f.b, s * 0.17).add(V(0, -0.2, 0))], [0.045, 0.004], { nu: 12, nv: 20 }), dark, [0, 0, 0], scene); } }
}
