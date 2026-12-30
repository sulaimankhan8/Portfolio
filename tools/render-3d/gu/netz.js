// Netz: rank 4 golden scarab. Graph-paper shell with a glowing sine curve, wing cases lifting off an amber crystal, orbits like a flight path.
import * as THREE from 'three';
import { bake, mix, ramp, rgb, glow } from '../lib/materials.js';
import { V, surface, taper, wing, hairs, mesh, curve } from '../lib/parts.js';
import { smooth, clamp, lerp, rng } from '../lib/noise.js';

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
const PI = Math.PI, gauss = (x, w) => Math.exp(-(x / w) * (x / w)), line = (d, w) => 1 - smooth(w * 0.5, w, Math.abs(d));
const memo = (n, fn) => { const c = new Float32Array(n * n).fill(NaN); return (u, v) => { const i = ((v * n) | 0) * n + ((u * n) | 0); return c[i] === c[i] ? c[i] : (c[i] = fn(u, v)); }; };
const phys = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });

/** gold insect shell: etched lines, glowing inlay, pores, polished wear, slight thin-film shift */
function shell({ size = 1024, stops = [[0, 0x4a2208], [0.4, 0xc07c20], [0.75, 0xf0b545], [1, 0xffe6a4]], etch = () => 0, inlay = () => 0, shade = () => 0, roughness = 0.24, bump = 2, pores = 40, ...o } = {}) {
  const E = memo(size, etch), I = memo(size, inlay), P = memo(size, (u, v) => 1 - smooth(0.06, 0.26, worley(u, v, pores, pores, 2).d1));
  return phys({ envMapIntensity: 1.15, metalness: 1, clearcoat: 0.7, clearcoatRoughness: 0.12, iridescence: 0.35, iridescenceIOR: 1.5, iridescenceThicknessRange: [220, 420], emissiveIntensity: 1.5, ...bake({ size, bump,
    height: (u, v) => 0.6 + 0.12 * fbm(u, v, 5, 5, 5, 7) - 0.03 * P(u, v) - 0.26 * E(u, v) - 0.2 * I(u, v),
    color: (u, v) => { const n = fbm(u, v, 3, 4, 5, 31); return mix(ramp(stops, clamp(0.62 + 0.55 * n - 0.55 * shade(u, v) - 0.12 * P(u, v))), rgb(0x2a1004), clamp(0.88 * E(u, v) + I(u, v))); },
    rough: (u, v) => clamp(roughness + wear(u, v) + 0.35 * E(u, v) + 0.1 * P(u, v), 0.08, 1), metal: (u, v) => 0.84 - 0.6 * I(u, v),
    emit: (u, v) => mix([0, 0, 0], rgb(0xff7d12), I(u, v)) }), ...o });
}
// 3x5 numerals for the axis labels
const GLYPH = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111' };
const digit = (n, x, y) => (x < 0 || y < 0 || x >= 1 || y >= 1 ? 0 : +GLYPH[n][Math.floor(y * 5) * 3 + Math.floor(x * 3)]);

function rimTube(fn, r, mat, parent, n = 160) { const c = new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => fn(i / n)), false, 'centripetal'); return mesh(new THREE.TubeGeometry(c, n * 2, r, 10), mat, [0, 0, 0], parent); }

export default function build(stage) {
  const { scene } = stage;
  stage.view([0, 2.3, 12], [0, -0.1, 0]);
  stage.light({ rim: 0xe08a2c, fill: 0xd6a54a });
  const floor = stage.pedestal({ rank: 4 });

  const plain = shell({ size: 512, roughness: 0.2 });
  const bronze = shell({ size: 512, stops: [[0, 0x140703], [0.5, 0x4d2409], [1, 0x9c5a1c]], roughness: 0.3, iridescence: 0.8, etch: (u, v) => 0.6 * line((v * 9) % 1 - 0.5, 0.05) });
  const joint = shell({ size: 512, stops: [[0, 0x0e0502], [0.6, 0x3a1a08], [1, 0x7a4416]], roughness: 0.34 });

  const yaw = -0.5, pos = V(0.05, -0.74, -0.2), S = 1.24;
  const body = new THREE.Group(); body.position.copy(pos); body.rotation.set(0.17, yaw, 0, 'YXZ'); body.scale.setScalar(S); scene.add(body);
  const ground = new THREE.Group(); ground.position.set(pos.x, 0, pos.z); ground.rotation.y = yaw; scene.add(ground);
  body.updateMatrixWorld(true); ground.updateMatrixWorld(true);

  // ---- underside, abdomen ----
  const blob = (nu, nv, fn) => surface((u, v) => { const a = u * 2 * PI, t = v; return fn(a, t); }, nu, nv, true);
  // sternum
  mesh(blob(80, 80, (a, t) => { const z = lerp(-0.6, 1.0, t), k = Math.pow(Math.sin(PI * clamp(t, 0.0001, 0.9999)), 0.5); return V(Math.sin(a) * 0.56 * k, -0.1 + Math.cos(a) * 0.24 * k * (1 + 0.04 * Math.sin(t * 40)), z); }), bronze, [0, 0, 0], body);
  // abdomen: overlapping rings that narrow to the tip
  const rings = 7; mesh(blob(110, 210, (a, t) => { const s = (t * rings) % 1, k = Math.pow(Math.sin(PI * (0.5 + 0.5 * clamp(t, 0, 0.9999))), 0.62) * (0.95 + 0.07 * Math.pow(s, 1.5) * (1 - smooth(0.93, 1, s))); const top = Math.cos(a) > 0 ? 0.33 : 0.27; return V(Math.sin(a) * 0.66 * k, 0.02 + Math.cos(a) * top * k, 0.3 - 1.5 * t); }),
    shell({ size: 1024, stops: [[0, 0x1a0803], [0.45, 0x6e320c], [0.8, 0xb8721f], [1, 0xe9b04a]], roughness: 0.28, iridescence: 0.9, shade: (u, v) => { const s = (v * rings) % 1; return 1.1 * (1 - smooth(0, 0.35, s)) + 0.5 * smooth(0.92, 1, s); }, etch: (u, v) => 0.4 * line(((u * 60) % 1) - 0.5, 0.12) * smooth(0.6, 0.7, (v * rings) % 1) }), [0, 0, 0], body);

  // ---- pronotum: number plane with axes, numerals and a sine curve ----
  const pro = (u, v) => { const a = lerp(-1.72, 1.72, u), e = Math.min(v, 1 - v), roll = 1 - 0.13 * Math.exp(-e * 34), t = v; const W = 0.77 * (1 - 0.1 * Math.pow(1 - t, 3)) * (1 - 0.34 * Math.pow(t, 2.4)), H = 0.47 * (1 - 0.3 * Math.pow(t, 2)); const ca = Math.cos(a), sa = Math.sin(a);
    const dent = 0.022 * gauss(sa, 0.05) * smooth(0, 0.3, t) * (1 - smooth(0.7, 1, t)) + 0.03 * gauss(Math.abs(sa) - 0.62, 0.09) * gauss(t - 0.45, 0.13);
    return V(Math.sign(sa) * Math.pow(Math.abs(sa), 0.86) * W * roll, (ca > 0 ? Math.pow(ca, 0.86) : ca) * H * roll - 0.03 - dent, lerp(0.3, 1.06, t) + 0.09 * t * (Math.abs(sa) - 0.6) - 0.06 * (1 - t) * (1 - sa * sa) * -1); };
  const px = (u) => (u - 0.5) * 16, py = (v) => (v - 0.5) * 8;
  const proEtch = (u, v) => { const x = px(u), y = py(v); if (Math.abs(x) > 6.6 || Math.abs(y) > 3.1) return Math.max(line(Math.abs(y) - 3.3, 0.07), line(Math.abs(x) - 6.8, 0.08)); const fx = Math.abs(x - Math.round(x)), fy = Math.abs(y - Math.round(y)); let g = Math.max(0.8 * line(fx, 0.06), 0.8 * line(fy, 0.06), line(x, 0.08), line(y, 0.08));
    if (fx < 0.05 * 2 && Math.abs(y) < 0.2) g = Math.max(g, line(fx, 0.09)); for (let n = 1; n < 6; n++) for (const s of [-1, 1]) g = Math.max(g, digit(n, (x - s * n + 0.17) / 0.34 , 1 - (y + 0.82) / 0.56)); return g; };
  const sine = (u, v) => { const x = px(u), y = py(v); if (Math.abs(x) > 6.4) return 0; return line((y - 2.05 * Math.sin(x * PI / 3)) / Math.hypot(1, 2.05 * PI / 3 * Math.cos(x * PI / 3)), 0.13); };
  const edgeShade = (u, v) => 1 - smooth(0, 0.09, Math.min(v, 1 - v, u * 0.6, (1 - u) * 0.6));
  mesh(surface(pro, 150, 90), shell({ size: 2048, etch: proEtch, inlay: sine, shade: edgeShade, roughness: 0.22, bump: 1.7 }), [0, 0, 0], body);
  rimTube((t) => pro(t, 0.0), 0.024, plain, body); rimTube((t) => pro(t, 1), 0.022, plain, body); for (const s of [0, 1]) rimTube((t) => pro(s, t), 0.022, plain, body, 40);
  for (const s of [-1, 1]) for (const t of [0, 1]) mesh(new THREE.SphereGeometry(0.036, 24, 16), plain, pro(s > 0 ? 1 : 0, t), body);

  // ---- head: broad clypeus with six teeth ----
  const head = new THREE.Group(); head.position.set(0, -0.04, 1.03); head.rotation.x = 0.08; head.scale.setScalar(1.16); body.add(head);
  const HW = 0.5, front = (x) => { const q = clamp(Math.abs(x) / HW), a = Math.asin(q), k = Math.abs(((a / 1.3) * 3) % 1 - 0.5) * 2; return 0.08 + 0.44 * Math.pow(Math.max(0, 1 - Math.pow(q, 2.6)), 0.55) + (a < 1.3 ? 0.125 * Math.pow(1 - k, 0.75) * smooth(1.3, 0.9, a) * (0.8 + 0.2 * q) + 0.0 : 0) - 0.05; };
  const hd = (u, v) => { const x = HW * Math.sin((u - 0.5) * PI), top = v < 0.6, t = top ? v / 0.6 : 1 - (v - 0.6) / 0.4, q = Math.abs(x) / HW, z = lerp(-0.28, front(x), t);
    const dome = Math.pow(Math.max(0, 1 - Math.pow(q, 2.4)), 0.6) * (1 - 0.92 * Math.pow(t, 1.5)), V1 = gauss(t - 0.55 - 0.28 * (1 - q), 0.035) * smooth(0.95, 0.6, q), rim = 0.018 * gauss(t - 0.9, 0.05), horn = 0.045 * gauss(x, 0.05) * smooth(-0.1, 0.1, z) * smooth(0.36, 0.2, z);
    return V(x * (1 + 0.1 * gauss(t - 0.3, 0.2)), top ? 0.23 * dome + 0.022 * V1 + rim * smooth(1, 0.96, t) + horn + 0.014 * smooth(1, 0.95, t) : -0.05 * Math.pow(1 - q * q, 0.6) * smooth(0, 0.3, 1 - t) - 0.014 * smooth(1, 0.95, t), z - 0.25 * horn + 0.0); };
  mesh(surface(hd, 300, 130), shell({ size: 1024, roughness: 0.24, etch: (u, v) => { const t = v / 0.6; return t > 1 ? 0 : Math.max(0.7 * line(t - 0.86, 0.013), 0.6 * line(t - 0.8, 0.007)); }, shade: (u, v) => { const t = v / 0.6; return t > 1 ? 0.8 : 0.5 * smooth(0.35, 0.05, t) + 0.55 * gauss(t - 0.62 - 0.28 * (1 - Math.abs(Math.sin((u - 0.5) * PI))), 0.05); } }), [0, 0, 0], head);
  mesh(blob(48, 40, (a, t) => { const k = Math.sqrt(Math.sin(PI * clamp(t, 1e-4, 0.9999))); return V(Math.sin(a) * 0.34 * k, Math.cos(a) * 0.17 * k, lerp(-0.3, 0.2, t)); }), bronze, [0, 0, 0], head);
  const leafy = shell({ size: 512, metalness: 0.45, stops: [[0, 0xa8641c], [0.6, 0xe8ae48], [1, 0xffe3a0]] });
  const facets = bake({ size: 512, bump: 0.7, height: (u, v) => 1 - worley(u, v, 34, 24, 8).d1, color: (u, v) => mix(rgb(0x120401), rgb(0x7a3008), clamp(0.4 + fbm(u, v, 3, 3, 3, 2) + 0.5 * (v - 0.5))), emit: (u, v) => mix(rgb(0x100300), rgb(0xb8560c), clamp(1.4 * (0.5 - v))), rough: () => 0.12 });
  const eyeMat = phys({ ...facets, emissiveIntensity: 0.7, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 0.6, iridescenceIOR: 1.8 });
  const palp = shell({ size: 512, stops: [[0, 0x3a1807], [0.6, 0x9a5a1c], [1, 0xe0a845]] });
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.135, 48, 32), eyeMat, [0.385 * s, 0.105, 0.07], head).scale.set(0.9, 0.95, 1.15);
    const so = mesh(new THREE.TorusGeometry(0.128, 0.022, 14, 60), plain, [0.38 * s, 0.095, 0.065], head); so.rotation.set(PI / 2 - 0.55, 0.75 * s, 0); so.scale.set(1, 1.15, 1);
    // antenna: elbowed stalk, club of leaf plates
    const A = [[0.36 * s, 0.0, 0.26], [0.53 * s, -0.04, 0.42], [0.62 * s, 0.0, 0.53], [0.67 * s, 0.09, 0.57]];
    mesh(taper(A, (t) => 0.026 * (1 - 0.35 * t) * (1 + 0.22 * Math.abs(Math.sin(t * 28))), { nu: 14, nv: 120 }), palp, [0, 0, 0], head);
    for (let i = 0; i < 4; i++) { const an = 0.0 + i * 0.33, d = V(Math.cos(an) * s, Math.sin(an), 0.1).normalize(), o = V(0.665 * s, 0.08, 0.565 + i * 0.012), w = V(-d.y, d.x, 0);
      mesh(surface((a, t) => { const th = a * 2 * PI, k = 0.012 + 0.04 * Math.pow(Math.sin(PI * Math.pow(clamp(t, 0, 0.9999), 1.5)), 0.75); return o.clone().addScaledVector(d, 0.21 * t).addScaledVector(w, Math.cos(th) * k).add(V(0, 0, Math.sin(th) * k * 0.4 + 0.05 * t * t)); }, 24, 36, true), leafy, [0, 0, 0], head); }
  }
  hairs(150, (i, r) => { const a = (r() * 2 - 1) * 1.6; return { p: V(Math.sin(a) * 0.42, -0.03, Math.cos(a) * 0.38), dir: V(Math.sin(a), -0.7, Math.cos(a)).normalize() }; }, { length: 0.12, radius: 0.004, mat: palp, parent: head });

  // ---- wing cases, lifted ----
  const EL = 1.55, ew = (t) => 0.73 * (t < 0.35 ? 0.86 + 0.14 * Math.sin(t / 0.35 * PI / 2) : Math.pow(1 - Math.pow((t - 0.35) / 0.65, 2.5), 0.62));
  const ely = (off) => (u, v) => { const t = 1 - Math.pow(1 - v, 1.35), th = u * 1.78, W = ew(clamp(t, 0, 0.9995)), H = 0.4 * Math.pow(W / 0.73, 0.85); const e = Math.min(u * 1.3, (1 - u) * 1.3, v * 2), r = 1 + (off - 0.05 * Math.exp(-e * 30)); const rib = 0.006 * Math.cos(u * 2 * PI * 8) * smooth(0, 0.1, e); return V(Math.sin(th) * W * r, (Math.cos(th) * H + rib) * r, -EL * t); };
  const gu2 = (u) => u * 8, gv = (v) => v * 16;
  const eEtch = (u, v) => { const x = gu2(u), y = gv(v), fx = Math.abs(x - Math.round(x)), fy = Math.abs(y - Math.round(y)), in_ = u > 0.06 && u < 0.94 && v > 0.03; if (!in_) return Math.max(line(u - 0.05, 0.008), line(u - 0.95, 0.008)); const maj = Math.round(y) % 4 === 0; return Math.max(0.85 * line(fx, 0.06), (maj ? 1 : 0.8) * line(fy, maj ? 0.1 : 0.06), gauss(Math.hypot(fx, fy), 0.1) * 0.9, line(x - 4, 0.075)); };
  const eSine = (u, v) => { if (v < 0.05 || v > 0.93) return 0; const k = v * 2 * PI * 1.75, d = u - 0.5 - 0.27 * Math.sin(k); return line(d / Math.hypot(1, 0.27 * 2 * PI * 1.75 * 0.5 * Math.cos(k)), 0.02); };
  const eMat = shell({ size: 2048, etch: eEtch, inlay: eSine, roughness: 0.2, bump: 1.7, shade: (u, v) => 0.9 * (1 - smooth(0, 0.07, Math.min(u, 1 - u))) + 0.45 * smooth(0.6, 1, v) + 0.4 * (1 - smooth(0, 0.12, v)) });
  const inner = shell({ size: 512, stops: [[0, 0x1c0903], [0.5, 0x6a300c], [1, 0xc07a28]], roughness: 0.32, iridescence: 1, etch: (u, v) => 0.5 * smooth(0.75, 0.95, ridged(u, v, 4, 6, 3, 3)) });
  const pivot = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(0.15 * s, 0.05, 0.26); g.rotation.set(0.86, -0.62 * s, -0.3 * s, 'YXZ'); body.add(g); pivot.push(g);
    const m = new THREE.Group(); m.scale.x = s; g.add(m);
    mesh(surface(ely(0.03), 130, 150), eMat, [0, 0, 0], m); mesh(surface(ely(-0.03), 60, 80), inner, [0, 0, 0], m);
    const f = ely(0.0); rimTube((t) => f(0, t * 0.995), 0.02, plain, m); rimTube((t) => f(1, t * 0.995), 0.02, plain, m); rimTube((t) => f(t, 0), 0.02, plain, m); mesh(taper([f(0.5, 0.97), f(0.5, 1), f(0.5, 1).add(V(0, 0.01, -0.05))], (t) => 0.03 * Math.sqrt(1 - t) + 0.001, { nu: 16, nv: 20 }), plain, [0, 0, 0], m);
  }

  // ---- hind wings ----
  const film = bake({ size: 1024, bump: 0.7, height: (u, v) => 0.5 + 0.3 * fbm(u, v, 6, 6, 4, 3), color: (u, v) => mix(rgb(0xffa844), rgb(0xffeec2), clamp(v + 0.4 * fbm(u, v, 4, 4, 4, 6))), emit: (u, v) => mix(rgb(0x3a1600), rgb(0x140a00), v) });
  const memb = phys({ ...film, emissiveIntensity: 0.7, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.5, envMapIntensity: 0.5, depthWrite: false, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [150, 520], clearcoat: 1 });
  for (const s of [-1, 1]) { const w = wing({ length: 1.72, outline: (t) => [0.03 + 0.1 * Math.sin(PI * Math.pow(t, 0.7)), 0.02 + 0.33 * Math.pow(Math.sin(PI * Math.pow(t, 0.85)), 0.75)], membraneMat: memb, veinMat: plain, veins: 6, cross: 7, vein: 0.012, bend: 0.35 }), g = new THREE.Group(); g.add(w); g.position.set(0.26 * s, 0.2, 0.08); g.scale.x = s; g.rotation.set(-0.5, 0.42 * s, 0.34 * s, 'YXZ'); body.add(g); }

  // ---- amber crystal in a claw setting ----
  const gem = new THREE.Group(); gem.position.set(0, 0.25, -0.24); gem.scale.setScalar(1.16); gem.rotation.set(-0.2, 0.3, 0.06); body.add(gem);
  const cut = (sc, seed) => { const R = rng(seed), P = [], n = 7, rows = [[0, 0.2], [0.2, 0.3], [0.68, 0.27], [0.98, 0.13]], L = rows.map(([y, r], j) => Array.from({ length: n }, (_, i) => { const a = (i + (j % 2) * 0.5 + 0.18 * (R() - 0.5)) / n * 2 * PI, q = r * (0.92 + 0.16 * R()); return V(Math.cos(a) * q, y + 0.05 * (R() - 0.5) * (j ? 1 : 0), Math.sin(a) * q); })), tip = V(0.03, 1.16, -0.02), bot = V(0, -0.08, 0);
    const tri = (a, b, c) => P.push(a, b, c); for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = L[j][i], b = L[j][(i + 1) % n], o = j % 2, c = L[j + 1][o ? (i + 1) % n : i], c0 = L[j + 1][o ? i : (i + n - 1) % n]; tri(a, c, b); tri(a, c0, c); } for (let i = 0; i < n; i++) { tri(L[3][i], tip, L[3][(i + 1) % n]); tri(L[0][(i + 1) % n], bot, L[0][i]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x * sc, (p.y - 0.5) * sc + 0.5, p.z * sc]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap((p) => [Math.atan2(p.z, p.x) / (2 * PI) + 0.5, clamp(p.y / 1.2)]), 2)); g.computeVertexNormals(); return g; };
  const crack = (u, v) => smooth(0.8, 0.95, ridged(u + 0.05 * noise(u, v, 4, 4, 3), v, 3, 3, 4, 12));
  const heart = phys({ metalness: 0, roughness: 0.35, emissiveIntensity: 1.1, ...bake({ size: 512, bump: 3, height: (u, v) => fbm(u, v, 5, 5, 5, 6), color: (u, v) => ramp([[0, 0x3a0e00], [0.5, 0xa8640a], [1, 0xffc850]], clamp(0.5 + fbm(u, v, 4, 4, 5, 6))), emit: (u, v) => ramp([[0, 0x1a0500], [0.45, 0x7a4204], [0.8, 0xffb42c], [1, 0xffeaa0]], clamp(0.36 + 1.1 * fbm(u, v, 4, 4, 5, 6) + 0.5 * crack(u, v) + 0.35 * (0.5 - v))) }) });
  mesh(cut(0.72, 5), heart, [0, 0, 0], gem).castShadow = false;
  const amber = phys({ side: THREE.FrontSide, color: 0xffcf70, transmission: 0.9, ior: 1.55, thickness: 0.5, attenuationColor: new THREE.Color(0xffab30), attenuationDistance: 0.8, clearcoat: 1, clearcoatRoughness: 0.02, metalness: 0, specularIntensity: 1, emissiveIntensity: 0.35, envMapIntensity: 1.3,
    ...bake({ size: 1024, bump: 0.9, height: (u, v) => 0.5 + 0.4 * fbm(u + 0.08 * noise(u, v, 3), v, 3, 3, 4, 8), rough: (u, v) => 0.04 + 0.5 * wear(u, v), emit: (u, v) => mix(rgb(0x3a2000), rgb(0xffc050), clamp(0.3 + 0.6 * crack(u, v))) }) });
  const am = mesh(cut(1, 5), amber, [0, 0, 0], gem); am.castShadow = false;
  // sun-spangles and bubbles sealed inside
  { const R = rng(4), sp = glow(0xffd27a, 1.6); for (let i = 0; i < 16; i++) { const a = R() * 2 * PI, y = 0.15 + 0.7 * R(), m = mesh(new THREE.SphereGeometry(0.008 + 0.014 * R(), 14, 10), sp, [Math.cos(a) * 0.215, y, Math.sin(a) * 0.215], gem); m.scale.set(1, 0.6, 1); m.castShadow = false; } }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + 0.2, c = Math.cos(a), s = Math.sin(a); mesh(taper([[c * 0.36, -0.12, s * 0.36], [c * 0.38, 0.05, s * 0.38], [c * 0.335, 0.2, s * 0.335], [c * 0.27, 0.32, s * 0.27]], (t) => 0.045 * Math.pow(1 - t, 0.6) + 0.005, { nu: 14, nv: 30 }), plain, [0, 0, 0], gem); }
  const base = mesh(new THREE.TorusGeometry(0.345, 0.04, 18, 90), plain, [0, 0.0, 0], gem); base.rotation.x = PI / 2;
  const lamp = new THREE.PointLight(0xff9a30, 2.2, 3, 2); lamp.position.set(0, 0.75, 0.42); gem.add(lamp);

  // ---- legs ----
  const legMat = shell({ size: 512, roughness: 0.24, stops: [[0, 0x3a1706], [0.4, 0xb06c1e], [0.75, 0xe3a63c], [1, 0xffdd92]], shade: (u, v) => 0.7 * (1 - smooth(0, 0.16, v)) + 0.6 * smooth(0.86, 1, v), etch: (u, v) => 0.5 * line(((u * 10) % 1) - 0.5, 0.07) * smooth(0.1, 0.25, v) * (1 - smooth(0.75, 0.9, v)) });
  const toLocal = (p) => ground.worldToLocal(body.localToWorld(p));
  const limb = (a, b, r, prof, flat, mat, bow = 0.04) => { const d = b.clone().sub(a), m = a.clone().lerp(b, 0.5).add(V(0, d.length() * bow, 0)); const side = V(0, 1, 0).cross(d).normalize(), geo = taper([a, m, b], (t) => 1, { nu: 24, nv: 50, up: side }); const c = curve([a, m, b]), p = geo.attributes.position;
    for (let j = 0; j <= 50; j++) for (let i = 0; i <= 24; i++) { const k = j * 25 + i, ctr = c.getPointAt(j / 50), v = V().fromBufferAttribute(p, k).sub(ctr), n = v.dot(side), rr = r * prof(j / 50); v.addScaledVector(side, -n).addScaledVector(side, n * flat).multiplyScalar(rr).add(ctr); p.setXYZ(k, v.x, v.y, v.z); } geo.computeVertexNormals(); return mesh(geo, mat, [0, 0, 0], ground); };
  const cone = (o, d, l, r, mat = legMat) => mesh(taper([o.clone().addScaledVector(d, -l * 0.15), o.clone().addScaledVector(d, l * 0.5), o.clone().addScaledVector(d, l).add(V(0, -l * 0.12, 0))], (t) => r * Math.pow(1 - t, 0.75) + 0.001, { nu: 10, nv: 14 }), mat, [0, 0, 0], ground);
  const femur = (t) => 0.5 + 0.62 * Math.pow(Math.sin(PI * clamp(t * 0.9 + 0.06)), 0.8), tibia = (t) => 0.42 + 0.95 * Math.pow(t, 0.85) - 0.8 * smooth(0.9, 1, t);
  const LEGS = [ // coxa in body space, knee + ankle + toe in ground space
    { c: [0.42, -0.2, 0.66], k: [1.12, -0.66, 1.0], a: [1.2, floor + 0.1, 1.42], f: [1.02, floor + 0.022, 1.62], r: 0.165, teeth: 4 },
    { c: [0.48, -0.2, 0.12], k: [1.24, -0.5, 0.22], a: [1.52, floor + 0.1, 0.34], f: [1.72, floor + 0.022, 0.5], r: 0.12, teeth: 3 },
    { c: [0.44, -0.16, -0.36], k: [1.12, -0.36, -0.7], a: [1.3, floor + 0.1, -0.96], f: [1.36, floor + 0.022, -1.18], r: 0.125, teeth: 3 }];
  for (const s of [-1, 1]) for (const L of LEGS) {
    const m = (p) => V(p[0] * s, p[1], p[2]), c = toLocal(m(L.c)), k = m(L.k), a = m(L.a), f = m(L.f), r = L.r;
    mesh(new THREE.SphereGeometry(r * 1.05, 28, 20), joint, c, ground); limb(c, k, r, femur, 0.75, legMat, 0.06);
    mesh(new THREE.SphereGeometry(r * 0.52, 28, 20), joint, k, ground); limb(k, a, r * 0.72, tibia, 0.55, legMat, 0.09);
    const out = V(s, 0, 0.25).normalize(), d = a.clone().sub(k), td = d.clone().normalize();
    for (let i = 0; i < L.teeth; i++) { const t = 0.32 + 0.52 * i / (L.teeth - 1), o = k.clone().addScaledVector(d, t).addScaledVector(out, r * 0.5); cone(o, out.clone().addScaledVector(td, 0.7).normalize(), (0.16 + 0.07 * t) * r / 0.13, 0.36 * r); }
    for (const q of [-1, 1]) cone(a.clone().addScaledVector(td, -0.03), V(s * 0.3 * q, -0.35, 0.8 * q).normalize(), 0.1, 0.02, joint);
    // five-part tarsus and paired claws
    const T = [a, a.clone().lerp(f, 0.35).setY(floor + 0.05), f]; const tc = curve(T);
    mesh(taper(T, (t) => (0.026 + 0.017 * Math.pow(Math.abs(Math.sin(t * PI * 5)), 0.6)) * (1 - 0.25 * t), { nu: 14, nv: 90 }), joint, [0, 0, 0], ground);
    const e = tc.getTangentAt(1).setY(0).normalize(), sd = V(-e.z, 0, e.x); for (const q of [-1, 1]) mesh(taper([f, f.clone().addScaledVector(e, 0.06).addScaledVector(sd, 0.045 * q).add(V(0, 0.025, 0)), f.clone().addScaledVector(e, 0.13).addScaledVector(sd, 0.05 * q).add(V(0, -0.012, 0))], [0.017, 0.002], { nu: 8, nv: 14 }), legMat, [0, 0, 0], ground);
  }

  // ---- orbits ----
  const ringMat = shell({ size: 512, roughness: 0.16, pores: 20 }), bead = glow(0xff9420, 0.95), pearl = glow(0xffb648, 0.8);
  [[2.34, 0.013, 0.5, 0.2, [0.75, 2.0, 4.5]], [2.42, 0.01, 0.6, -0.24, [1.25, 5.3, 3.7]]].forEach(([r, t, rx, rz, B], j) => { const g = new THREE.Group(); g.position.set(0, 0.0 + j * 0.05, 0); g.rotation.set(rx, 0, rz); scene.add(g);
    const q = mesh(new THREE.TorusGeometry(r, t, 12, 260), ringMat, [0, 0, 0], g); q.rotation.x = PI / 2; q.castShadow = false;
for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI, n = mesh(new THREE.SphereGeometry(i % 6 ? 0.017 : 0.026, 16, 12), ringMat, [Math.cos(a) * r, 0, Math.sin(a) * r], g); n.castShadow = false; }
    B.forEach((a, i) => { const p = [Math.cos(a) * r, 0, Math.sin(a) * r]; mesh(new THREE.SphereGeometry(i ? 0.045 : 0.062, 28, 20), i % 2 ? pearl : bead, p, g).castShadow = false; const h = mesh(new THREE.TorusGeometry(i ? 0.064 : 0.086, 0.009, 10, 50), ringMat, p, g); h.rotation.set(0.4 + i, a, 0); h.castShadow = false; }); });
}
