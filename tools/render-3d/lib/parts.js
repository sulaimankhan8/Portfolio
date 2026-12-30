import * as THREE from 'three';
import { rng, lerp, clamp } from './noise.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p))), false, 'centripetal');
export function mesh(geo, mat, pos = [0, 0, 0], parent) { const m = new THREE.Mesh(geo, mat); m.position.set(...(pos.isVector3 ? pos.toArray() : pos)); m.castShadow = m.receiveShadow = true; parent?.add(m); return m; }

/** Frame on a curve: { p, t (tangent), n (up/back), b (side) }. `up` = Vector3 or (t) => Vector3. */
export function frameAt(c, t, up = V(0, 1, 0)) {
  const p = c.getPointAt(clamp(t)), tan = c.getTangentAt(clamp(t)), u = (typeof up === 'function' ? up(t) : up).clone();
  const n = u.addScaledVector(tan, -u.dot(tan)).normalize(), b = V().crossVectors(tan, n).normalize();
  return { p, t: tan, n, b };
}
/** Grid surface from fn(u,v) → Vector3. u across, v along. Smooth normals; seam welded when closedU. */
export function surface(fn, nu = 64, nv = 64, closedU = false) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv); pos.push(p.x, p.y, p.z); uv.push(i / nu, j / nv); }
  const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (closedU) { const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu, m = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, m.x, m.y, m.z); N.setXYZ(b, m.x, m.y, m.z); } }
  return g;
}
/** Closed body along a curve. radius(t, angle) in world units; angle 0 = up/back, ±PI = belly. */
export function sweep(c, radius, { up, nu = 72, nv = 200, squash = 1 } = {}) {
  const F = Array.from({ length: nv + 1 }, (_, j) => frameAt(c, j / nv, up));
  return surface((u, v) => { const f = F[Math.round(v * nv)], a = u * Math.PI * 2 - Math.PI, r = radius(v, a); return f.p.clone().addScaledVector(f.n, Math.cos(a) * r * squash).addScaledVector(f.b, Math.sin(a) * r); }, nu, nv, true);
}
/** Curved armour plate over a body from t0 to t1, covering ±arc radians. Has a rolled edge and real thickness. */
export function plate(c, radius, t0, t1, { up, arc = 2.1, flare = 0.12, thick = 0.02, nu = 56, nv = 20, point = 0 } = {}) {
  const at = (u, v, off) => { const a = lerp(-arc, arc, u), e = 1 - Math.pow(Math.abs(u * 2 - 1), 2), t = lerp(t0, t1 + point * (t1 - t0) * e, v), f = frameAt(c, t, up);
    const edge = Math.min(v, 1 - v, u * 2, (1 - u) * 2), r = radius(clamp(t), a) * (1 + flare * v * v) + off - 0.03 * Math.exp(-edge * 26);
    return f.p.clone().addScaledVector(f.n, Math.cos(a) * r).addScaledVector(f.b, Math.sin(a) * r); };
  const g = new THREE.Group(); g.userData.geos = [surface((u, v) => at(u, v, thick), nu, nv)];
  const rim = curve(Array.from({ length: 41 }, (_, i) => at(i / 40, 1, thick * 0.6)));
  g.userData.geos.push(new THREE.TubeGeometry(rim, 80, thick * 0.9, 8)); return g.userData.geos;
}
/** Tapered tube through points. radii = [start, end] or fn(t). */
export function taper(pts, radii, { nu = 16, nv = 48, up = V(0.3, 1, 0.2) } = {}) { const c = curve(pts), r = typeof radii === 'function' ? radii : (t) => lerp(radii[0], radii[1], t); return sweep(c, r, { up, nu, nv }); }
/** Jointed insect leg through 3–5 points: swollen segments, ball joints, spines, claw. */
export function leg(points, r, mat, jointMat, parent, { spines = 5, seed = 1 } = {}) {
  const P = points.map((p) => (p.isVector3 ? p : V(...p))), R = rng(seed), g = new THREE.Group();
  for (let i = 0; i < P.length - 1; i++) {
    const k = r * Math.pow(0.68, i), a = P[i], b = P[i + 1], d = b.clone().sub(a), mid = a.clone().lerp(b, 0.5).add(V(0, d.length() * 0.04, 0));
    mesh(taper([a, mid, b], (t) => k * (0.55 + 0.6 * Math.pow(Math.sin(Math.PI * clamp(t * 0.85 + 0.12)), 0.8))), mat, [0, 0, 0], g);
    mesh(new THREE.SphereGeometry(k * 0.72, 20, 14), jointMat, a, g);
    if (i > 0) for (let s = 0; s < spines; s++) { const o = a.clone().lerp(b, 0.2 + 0.65 * s / spines), dir = V(R() - 0.5, -0.2 - R() * 0.4, R() - 0.5).normalize(); mesh(taper([o, o.clone().addScaledVector(dir, k * 1.4), o.clone().addScaledVector(dir, k * 2.4)], [k * 0.16, 0.001], { nu: 6, nv: 6 }), mat, [0, 0, 0], g); }
  }
  parent?.add(g); return g;
}
/** Fine hairs. sample(i) → { p, dir } */
export function hairs(count, sample, { length = 0.1, radius = 0.003, mat, parent, seed = 5 } = {}) {
  const R = rng(seed), geo = new THREE.ConeGeometry(radius, 1, 5); geo.translate(0, 0.5, 0); const m = new THREE.InstancedMesh(geo, mat, count), o = new THREE.Object3D();
  for (let i = 0; i < count; i++) { const { p, dir } = sample(i, R); o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.35)).normalize()); const l = length * (0.6 + 0.7 * R()); o.scale.set(1, l, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  parent?.add(m); return m;
}
/**
 * Veined insect wing in the XY plane, root at origin, growing along +X.
 * outline(t) → [lead, trail] half-widths at t 0..1. Returns a Group (membrane + raised veins).
 */
export function wing({ length = 2, outline = (t) => [0.34 * Math.sin(Math.PI * Math.pow(t, 0.6)) + 0.02, 0.5 * Math.sin(Math.PI * Math.pow(t, 0.75)) + 0.02], membraneMat, veinMat, veins = 7, cross = 9, bend = 0.25, vein = 0.012 }) {
  const g = new THREE.Group(), at = (s, t) => { const [a, b] = outline(t), y = lerp(-b, a, s) * length; return V(t * length, y, bend * Math.sin(t * Math.PI * 0.9) * length * 0.3 + 0.012 * Math.sin(s * Math.PI * veins * 2)); };
  mesh(surface((u, v) => at(u, v), 70, 90), membraneMat, [0, 0, 0], g).castShadow = false;
  const tube = (pts, r0, r1) => mesh(taper(pts, [r0, r1], { nu: 8, nv: 40, up: V(0, 0, 1) }), veinMat, [0, 0, 0], g);
  for (let i = 0; i <= veins; i++) { const s = i / veins; tube(Array.from({ length: 16 }, (_, k) => at(lerp(0.5, s, Math.min(1, k / 5)), 0.01 + 0.98 * k / 15)), vein * (i === veins ? 2 : 1.1), vein * 0.35); }
  for (let i = 0; i < veins; i++) for (let k = 0; k < cross; k++) { const t = 0.35 + 0.6 * (k + (i % 2) * 0.5) / cross; if (t < 0.97) tube([at(i / veins, t), at((i + 0.5) / veins, t + 0.012), at((i + 1) / veins, t)], vein * 0.45, vein * 0.45); }
  return g;
}
/** Merge helper: move every vertex by fn(position, normal) → signed distance along the normal. */
export function displace(geo, fn) { const p = geo.attributes.position, n = geo.attributes.normal, a = V(), b = V(); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(n, i); a.addScaledVector(b, fn(a, b)); p.setXYZ(i, a.x, a.y, a.z); } geo.computeVertexNormals(); return geo; }
