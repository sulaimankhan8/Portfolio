// Silent Link: rank 2 red-steel spider on an orb web. Knots are network nodes; one route is lit in jade and its last node transmits.
import * as THREE from 'three';
import { metal, chitin, HEX, bake, mix, rgb, wear } from '../lib/materials.js';
import { V, curve, surface, taper, mesh } from '../lib/parts.js';
import { smooth, clamp, lerp, fbm, worley, rng } from '../lib/noise.js';

export default function build(stage) {
  const { scene } = stage, PI = Math.PI;
  stage.view([0, 2.3, 12], [0, -0.1, 0]);
  stage.light({ rim: HEX.blood, fill: HEX.jade });
  const floor = stage.pedestal({ rank: 2, y: -1.75, r: 1.9 });

  // ---------- materials
  const gold = metal({ hammer: 0.25, roughness: 0.22, base: 0xd89a35, repeat: [2, 2], size: 512 });
  const RED = { light: 0xffa88e, base: 0xe4523c, dark: 0x4a0c08 };
  const steel = (o = {}) => metal({ ...RED, hammer: 0.16, roughness: 0.2, bump: 1.6, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 1.3, size: 512, ...o });
  const plainRed = steel();
  const joint = chitin({ stops: [[0, 0x120404], [0.6, 0x5e1c14], [1, 0xb04a34]], metalness: 0.7, size: 512 });
  // leg segments: v runs along the segment, darker at both ends, three engraved bands
  const legMat = steel({ engrave: (u, v) => clamp(0.85 * smooth(0.012, 0.004, Math.min(Math.abs(v - 0.14), Math.abs(v - 0.2), Math.abs(v - 0.84))) + 0.3 * smooth(0.1, 0, v) + 0.3 * smooth(0.92, 1, v)) });
  const silk = new THREE.MeshPhysicalMaterial({ color: 0xcdb08a, metalness: 0.55, roughness: 0.32, sheen: 0.4 });
  const lit = new THREE.MeshPhysicalMaterial({ ...bake({ size: 256, color: (u, v) => mix(rgb(0x0f7a54), rgb(0x57dca6), v), emit: (u, v) => mix(rgb(0x0a6a48), rgb(0x3fd39a), smooth(0, 1, v)) }), emissiveIntensity: 0.55, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
  const thread = new THREE.MeshStandardMaterial({ color: 0x2aa877, emissive: 0x34c78f, emissiveIntensity: 0.5, roughness: 0.3 });

  // ---------- web frame: tilted disc facing the viewer; the spider sits head-down on it
  const T = 0.86, C = V(0, 0.12, -0.12), Rw = 1.72, yaw = new THREE.Matrix4().makeRotationY(-0.2);
  const ex = V(1, 0, 0).applyMatrix4(yaw), nn = V(0, Math.cos(T), Math.sin(T)).applyMatrix4(yaw), dn = V(0, -Math.sin(T), Math.cos(T)).applyMatrix4(yaw);
  const K = 16, J = [0.32, 0.56, 0.8, 1.04, 1.28, 1.51], R = rng(12), jit = Array.from({ length: K }, () => (R() - 0.5) * 0.1);
  const ang = (k) => (((k % K) + K) % K) / K * 2 * PI + jit[((k % K) + K) % K] + Math.floor(k / K) * 2 * PI;
  const W = (th, r) => C.clone().addScaledVector(ex, Math.cos(th) * r).addScaledVector(dn, -Math.sin(th) * r).addScaledVector(nn, -0.14 * (1 - (r / Rw) ** 2));
  const knot = (k, j) => W(ang(k), j < J.length ? J[j] : Rw - 0.03);
  const strand = (k, j, i) => { const s = i / 6, th = lerp(ang(k), ang(k + 1), s); return W(th, J[j] * (1 - 0.055 * Math.sin(PI * s))); };
  const tube = (pts, r, mat, n = pts.length * 6) => { const m = mesh(new THREE.TubeGeometry(curve(pts), n, r, 8), mat, [0, 0, 0], scene); return m; };

  // twisted gold ring with a thorn at each radial
  mesh(surface((u, v) => { const th = v * 2 * PI, a = u * 2 * PI, r = 0.05 * (1 + 0.16 * Math.cos(3 * a + 48 * th)), o = V().addScaledVector(ex, Math.cos(th)).addScaledVector(dn, -Math.sin(th)); return W(th, Rw).addScaledVector(o, Math.cos(a) * r).addScaledVector(nn, Math.sin(a) * r); }, 24, 900, true), gold, [0, 0, 0], scene);
  for (let k = 0; k < K; k++) {
    const th = ang(k), o = W(th, 2).sub(W(th, 1)).normalize(), a = W(th, Rw), side = V().crossVectors(o, nn);
    mesh(taper([a.clone().addScaledVector(o, 0.02), a.clone().addScaledVector(o, 0.1).addScaledVector(nn, 0.02), a.clone().addScaledVector(o, 0.2).addScaledVector(side, 0.05)], (t) => 0.042 * Math.pow(1 - t, 0.8) + 0.002, { nu: 12, nv: 16, up: nn }), gold, [0, 0, 0], scene);
    tube([0.12, 0.4, 0.8, 1.25, Rw - 0.02].map((r) => W(th, r)), 0.0135, silk, 40);
  }
  J.forEach((_, j) => { const p = []; for (let k = 0; k < K; k++) for (let i = 0; i < 6; i++) p.push(strand(k, j, i)); p.push(p[0].clone()); tube(p, 0.011, silk, 400); });

  // four gold thorn-posts from plinth to ring
  for (const [th, bx, bz, bow] of [[0.8, 1.12, -1.12, 0.3], [PI - 0.8, -1.12, -1.12, 0.3], [-0.95, 1.0, 1.02, 0.12], [PI + 0.95, -1.0, 1.02, 0.12]]) {
    const top = W(th, Rw), b = V(bx, floor, bz), out = V(bx, 0, bz).normalize(), m = b.clone().lerp(top, 0.5).addScaledVector(out, bow);
    mesh(taper([b.clone().add(V(0, -0.12, 0)), b.clone().add(V(0, 0.08, 0)), b.clone().lerp(m, 0.55).addScaledVector(out, bow * 0.2), m, top], (t) => 0.034 + 0.034 * Math.pow(1 - t, 2) + 0.05 * Math.exp(-t * 14) + 0.012 * Math.exp(-(((t - 0.5) / 0.02) ** 2)), { nu: 20, nv: 160, up: V(1, 0, 0.3) }), gold, [0, 0, 0], scene);
    const knob = mesh(new THREE.SphereGeometry(0.078, 32, 20), gold, top, scene); knob.scale.setScalar(0.95);
    mesh(new THREE.TorusGeometry(0.115, 0.024, 14, 48), gold, [bx, floor + 0.022, bz], scene).rotation.x = PI / 2;
  }

  // ---------- nodes
  const dew = new THREE.MeshPhysicalMaterial({ ...bake({ size: 256, bump: 0.3, height: (u, v) => 0.5 + 0.4 * fbm(u, v, 3, 3, 3, 8), color: (u, v) => mix(rgb(0x6f9d92), rgb(0xe6fff6), v) }), transparent: true, opacity: 0.5, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 0.6, iridescenceIOR: 1.35, envMapIntensity: 1.6 });
  const cup = (p, r) => { const m = mesh(new THREE.TorusGeometry(r * 0.98, r * 0.16, 10, 36), gold, p, scene); m.quaternion.setFromUnitVectors(V(0, 0, 1), nn); };
  for (const [k, j] of [[0, 5], [1, 4], [3, 3], [12, 5], [13, 4], [14, 5], [15, 4], [11, 4], [10, 3], [8, 3], [6, 5], [5, 2], [4, 3], [15, 2]]) { const r = 0.05 + 0.014 * ((k * 7 + j) % 3) / 2; mesh(new THREE.SphereGeometry(r, 32, 24), dew, knot(k, j).addScaledVector(nn, 0.01), scene).castShadow = false; cup(knot(k, j).addScaledVector(nn, 0.01), r); }
  const route = [[10, 5], [9, 5], [8, 5], [8, 4], [7, 4], [6, 4], [5, 4], [5, 5], [4, 5], [3, 5], [2, 5], [2, 6]];
  for (let i = 0; i < route.length - 1; i++) {
    const [a, j] = route[i], [b, l] = route[i + 1];
    tube(j === l ? Array.from({ length: 7 }, (_, s) => strand(b, j, s)) : [0, 0.33, 0.66, 1].map((s) => knot(a, j).lerp(knot(b, l), s)), 0.02, thread, 24);
  }
  route.forEach(([k, j], i) => { const r = i === route.length - 1 ? 0.12 : i % 2 ? 0.045 : 0.068, p = knot(k, j).addScaledVector(nn, 0.015); mesh(new THREE.SphereGeometry(r, 40, 28), lit, p, scene); if (r > 0.05) cup(p, r); });
  // transmitter: three arcs, facing the camera
  const bp = knot(2, 6);
  [0.27, 0.42, 0.57].forEach((r, i) => mesh(taper(Array.from({ length: 13 }, (_, s) => { const a = 0.6 + (s / 12 - 0.5) * 1.35; return bp.clone().add(V(Math.cos(a) * r, Math.sin(a) * r, 0.1)); }), (t) => (0.021 - 0.003 * i) * Math.pow(Math.sin(PI * clamp(t, 0.02, 0.98)), 0.5), { nu: 10, nv: 60, up: V(0, 0, 1) }), thread, [0, 0, 0], scene));

  // ---------- spider, local axes: x right, y dorsal (away from web), z head
  const phi = 0.24, hd = dn.clone().multiplyScalar(Math.cos(phi)).addScaledVector(ex, -Math.sin(phi)), hx = V().crossVectors(nn, hd);
  const sp = new THREE.Group(); sp.position.copy(C).addScaledVector(nn, 0.3).addScaledVector(hd, 0.2); sp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hx, nn, hd)); scene.add(sp); sp.updateMatrixWorld(true);
  const toLocal = (p) => sp.worldToLocal(p.clone());

  // abdomen: gem cut. Facets are the tangent planes of mirrored sphere points
  const cuts = []; for (let i = 0; i < 74; i++) { const y = 1 - (2 * i + 1) / 74, a = i * 2.39996, s = Math.sqrt(1 - y * y), x = Math.cos(a) * s, z = Math.sin(a) * s; if (x > 0.17) cuts.push([x, y, z], [-x, y, z]); }
  for (let i = 0; i < 9; i++) cuts.push([0, Math.sin(i * 0.7 + 0.35), Math.cos(i * 0.7 + 0.35)]);
  const dir = (u, v) => { const a = u * 2 * PI - PI, s = Math.sin(PI * v); return [Math.sin(a) * s, Math.cos(a) * s, Math.cos(PI * v)]; };
  const facet = (d) => { let m = -9, q = -9, id = 0; cuts.forEach((p, i) => { const k = d[0] * p[0] + d[1] * p[1] + d[2] * p[2]; if (k > m) { q = m; m = k; id = i; } else if (k > q) q = k; }); return { m, e: m - q, id: Math.floor(id / 2) }; };
  const abd = (u, v, lift = 0) => { const d = dir(u, v), f = facet(d), r = 1 / (f.m + 0.012 * Math.exp(-f.e / 0.012)) + lift; const egg = 1 - 0.2 * d[2] - 0.12 * d[2] * d[2]; return V(d[0] * r * 0.46 * egg, d[1] * r * 0.4 * egg, d[2] * r * 0.6); };
  const memo = new Map(), fc = (u, v) => { const k = Math.round(u * 4096) * 8192 + Math.round(v * 4096); let f = memo.get(k); if (!f) memo.set(k, (f = facet(dir(u, v)))); return f; };
  const seam = (u, v) => 1 - smooth(0.004, 0.02, fc(u, v).e);
    const am = bake({ size: 1024, bump: 1.6, height: (u, v) => 0.7 - 0.3 * seam(u, v) + 0.05 * (0.5 - worley(u, v, 26, 26, 3).d1) + 0.03 * fbm(u, v, 24, 24, 3, 5),
    color: (u, v) => { const f = fc(u, v), t = (f.id * 0.618) % 1, s = 1 - smooth(0.004, 0.02, f.e), edge = smooth(0.07, 0.02, f.e); return mix(mix(mix(rgb(0xb52a1e), rgb(0xf57258), clamp(0.15 + 0.6 * t + 0.4 * fbm(u, v, 4, 4, 4, 9))), rgb(0xffb8a0), edge * 0.6), rgb(0x240403), s); },
    rough: (u, v) => clamp(0.3 + 0.1 * ((fc(u, v).id * 0.37) % 1) + wear(u, v) + 0.4 * seam(u, v), 0.08, 1) });
  const cutRed = new THREE.MeshPhysicalMaterial({ ...am, metalness: 0.92, clearcoat: 0.45, clearcoatRoughness: 0.16, iridescence: 0.25, iridescenceIOR: 1.6 });
  const ab = new THREE.Group(); ab.position.set(0, 0.17, -0.66); ab.rotation.x = 0.14; sp.add(ab);
  mesh(surface(abd, 300, 200, true), cutRed, [0, 0, 0], ab);
  // network motif: gold wire inlay joining set stones along the back
  const uv = (a, v) => [0.5 + a / (2 * PI), v], N = [[0, 0.2], [0, 0.44], [0, 0.72], [0.62, 0.3], [-0.62, 0.3], [0.78, 0.55], [-0.78, 0.55]].map(([a, v]) => uv(a, v));
  for (const [a, b] of [[0, 3], [0, 4], [0, 1], [1, 3], [1, 4], [1, 5], [1, 6], [1, 2], [2, 5], [2, 6], [3, 5], [4, 6]]) mesh(new THREE.TubeGeometry(curve(Array.from({ length: 15 }, (_, i) => abd(lerp(N[a][0], N[b][0], i / 14), lerp(N[a][1], N[b][1], i / 14), 0.008))), 60, 0.0115, 8), gold, [0, 0, 0], ab);
  N.forEach(([u, v], i) => { const p = abd(u, v), q = V(p.x / 0.21, p.y / 0.16, p.z / 0.36).normalize(), r = i === 1 ? 0.07 : 0.046; const s = mesh(new THREE.SphereGeometry(r, 32, 20), lit, p, ab); s.quaternion.setFromUnitVectors(V(0, 0, 1), q); s.scale.z = 0.6; const t = mesh(new THREE.TorusGeometry(r * 1.05, r * 0.24, 12, 40), gold, p, ab); t.quaternion.copy(s.quaternion); });
  // spinnerets
  for (const s of [-1, 0, 1]) mesh(taper([[0.05 * s, -0.04, -0.52], [0.07 * s, -0.05, -0.64], [0.08 * s, -0.09, -0.72]], [0.045, 0.012], { nu: 14, nv: 14 }), joint, [0, 0, 0], ab);
  // pedicel
  mesh(taper([[0, 0.08, -0.05], [0, 0.1, -0.2], [0, 0.12, -0.32]], (t) => 0.1 - 0.03 * Math.sin(PI * t), { nu: 24, nv: 20 }), joint, [0, 0, 0], sp);

  // cephalothorax: domed carapace with grooves radiating from the fovea, raised head
  const Z0 = 0.17, cep = (u, v, lift = 0) => {
    const a = u * 2 * PI - PI, z = Math.cos(PI * v), s = Math.pow(Math.sin(PI * v), 0.75), front = smooth(-0.1, 1, z), top = Math.cos(a) > 0;
    const wd = 0.33 * (1 - 0.3 * front), ht = top ? 0.23 + 0.05 * front : 0.13;
    const x = Math.sin(a) * s * wd, zz = z * 0.4, rad = Math.atan2(x, zz + 0.1), dist = Math.hypot(x, zz + 0.1);
    const g = top ? Math.pow(Math.abs(Math.cos(rad * 4)), 14) * smooth(0.04, 0.1, dist) * smooth(0.36, 0.2, dist) * Math.cos(a) : 0, neck = top ? Math.exp(-(((z - 0.28 - 0.5 * Math.abs(x)) / 0.07) ** 2)) * Math.cos(a) : 0;
    return V(x, Math.cos(a) * s * ht - 0.012 * g - 0.022 * neck + lift * Math.cos(a), zz + Z0);
  };
  mesh(surface(cep, 420, 320, true), steel({ size: 1024, engrave: (u, v) => { const p = cep(u, v), x = p.x, z = p.z - Z0 + 0.1, top = Math.cos(u * 2 * PI - PI) > 0; return top ? clamp(0.75 * smooth(0.965, 1, Math.abs(Math.cos(Math.atan2(x, z) * 4))) * smooth(0.05, 0.1, Math.hypot(x, z)) * smooth(0.36, 0.24, Math.hypot(x, z))) : 0.5; } }), [0, 0, 0], sp);
  const rimPts = []; for (let i = 0; i <= 80; i++) { const t = i / 80; rimPts.push(t < 0.5 ? cep(0.74, 0.12 + 1.6 * t * 0.96) : cep(0.26, 0.12 + 1.6 * (1 - t) * 0.96)); }
  mesh(new THREE.TubeGeometry(curve(rimPts), 240, 0.016, 10), gold, [0, 0, 0], sp);

  // eyes: glossy cluster in gold sockets
  const eyeMat = new THREE.MeshPhysicalMaterial({ ...bake({ size: 256, color: (u, v) => mix(rgb(0x03110c), rgb(0x2a9a70), Math.pow(v, 1.8)), emit: (u, v) => mix([0, 0, 0], rgb(0x2fae7c), Math.pow(v, 2.2)) }), emissiveIntensity: 0.4, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02 });
  for (const s of [-1, 1]) for (const [a, v, r] of [[0.72, 0.13, 0.072], [1.12, 0.2, 0.05], [0.44, 0.24, 0.046], [0.86, 0.3, 0.038]]) {
    const p = cep(0.5 + s * a / (2 * PI), v), q = V(p.x * 2.4, p.y * 2 + 0.05, (p.z - Z0) * 1.1).normalize();
    const e = mesh(new THREE.SphereGeometry(r, 40, 28), eyeMat, p, sp); e.quaternion.setFromUnitVectors(V(0, 1, 0), V(-0.2, 0.6, 0.5).normalize());
    mesh(new THREE.TorusGeometry(r * 1.0, r * 0.2, 12, 40), gold, p.clone().addScaledVector(q, r * 0.12), sp).quaternion.setFromUnitVectors(V(0, 0, 1), q);
  }
  // chelicerae, fangs, pedipalps
  for (const s of [-1, 1]) {
    mesh(taper([[0.085 * s, 0.03, 0.46], [0.1 * s, 0.0, 0.62], [0.1 * s, -0.1, 0.74]], (t) => 0.085 * (0.8 + 0.45 * Math.sin(PI * clamp(t * 0.9 + 0.1))) * (1 - 0.3 * t), { nu: 28, nv: 30 }), plainRed, [0, 0, 0], sp);
    mesh(new THREE.SphereGeometry(0.06, 24, 16), joint, [0.1 * s, -0.1, 0.735], sp);
    mesh(taper([[0.105 * s, -0.09, 0.75], [0.12 * s, -0.17, 0.83], [0.07 * s, -0.27, 0.82], [0.03 * s, -0.32, 0.74]], (t) => 0.042 * Math.pow(1 - t, 0.75) + 0.002, { nu: 16, nv: 40 }), gold, [0, 0, 0], sp);
  }
  // jointed limb through points; each segment is waisted, swells, and ends in a gold cuff
  const limb = (P, rad) => { for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], d = b.clone().sub(a), L = d.length(), last = i === P.length - 2, r0 = rad[i], r1 = rad[i + 1], mid = a.clone().lerp(b, 0.5).add(V(0, L * (last ? 0.05 : 0.03), 0));
    mesh(taper([a, mid, b], (t) => lerp(r0, r1, t) * (last ? (1 - 0.25 * t) * Math.sqrt(1 - 0.97 * Math.pow(t, 14)) : 0.72 + 0.42 * Math.pow(Math.sin(PI * clamp(t * 0.8 + 0.1)), 1.2) + 0.2 * smooth(0.9, 1, t)), { nu: 24, nv: 48, up: V(0.1, 1, 0.13) }), legMat, [0, 0, 0], sp);
    if (i) mesh(new THREE.SphereGeometry(r0 * 0.92, 24, 16), joint, a, sp);
    if (!last) { const c = mesh(new THREE.TorusGeometry(r1 * 0.9, r1 * 0.2, 12, 32), gold, b.clone().addScaledVector(d, -0.03), sp); c.quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().normalize()); }
  } };
  for (const s of [-1, 1]) limb([V(0.17 * s, -0.04, 0.44), V(0.29 * s, 0.1, 0.6), V(0.33 * s, 0.04, 0.8), V(0.25 * s, -0.16, 0.92)], [0.045, 0.042, 0.036, 0.022]);
  // eight legs. Feet stand on radials: [side, radial, distance from hub, hip z, knee height]
  const legs = [[-1, 10, 1.42, 0.36, 0.48], [-1, 8, 1.36, 0.24, 0.56], [-1, 7, 1.16, 0.1, 0.56], [-1, 5, 1.4, -0.02, 0.5], [1, 13, 1.42, 0.36, 0.48], [1, 15, 1.36, 0.24, 0.56], [1, 0, 1.16, 0.1, 0.56], [1, 2, 1.4, -0.02, 0.5]];
  for (const [s, k, r, z, kh] of legs) {
    const foot = toLocal(W(ang(k), r).addScaledVector(nn, 0.018)), hip = V(0.2 * s, -0.03, z), f = foot.clone().sub(hip), at = (t, y) => V(hip.x + f.x * t, y, hip.z + f.z * t);
    const A = at(0.1, 0.05), B = at(0.44, kh), D = at(0.57, kh - 0.05), E = at(0.85, lerp(kh, foot.y, 0.62));
    limb([hip, A, B, D, E, foot], [0.075, 0.074, 0.062, 0.055, 0.042, 0.016]);
    // claws hooked round the thread
    for (const q of [-1, 1]) { const g = V(q * 0.03, 0, 0.0); mesh(taper([foot.clone().add(V(0, 0.03, 0)), foot.clone().add(g).add(V(0, 0.005, 0)), foot.clone().addScaledVector(g, 0.8).add(V(0, -0.04, 0))], [0.013, 0.002], { nu: 8, nv: 12 }), gold, [0, 0, 0], sp); }
  }
}
