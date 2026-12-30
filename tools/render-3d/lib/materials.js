import * as THREE from 'three';
import { noise, fbm, ridged, worley, clamp, smooth, lerp } from './noise.js';

const DRAFT = new URLSearchParams(location.search).has('draft');
export const HEX = { r1: 0x6fbf8a, r2: 0xe0664e, r3: 0xc9cdd3, r4: 0xe0b341, r6: 0xd6a54a, gold: 0xd6a54a, jade: 0x5fd3a0, blood: 0xb8261f, bone: 0xe8dfca, ink: 0x0c0b0c };

/**
 * Bake a matching set of maps from code.
 *   height(u,v) → 0..1             drives the normal map
 *   color(u,v,h) → [r,g,b] 0..1    sRGB; optional (multiplies material.color)
 *   rough(u,v,h) → 0..1            optional
 *   metal(u,v,h) → 0..1            optional
 *   emit(u,v,h) → [r,g,b]          optional
 * Returns material props to spread: { map, normalMap, roughnessMap, ... } plus roughness/metalness = 1 where mapped.
 */
export function bake({ size = 1024, height, color, rough, metal, emit, bump = 3, repeat = [1, 1] }) {
  if (DRAFT) size >>= 1;
  const n = size, H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = height ? height(x / n, y / n) : 0;
  const make = (fn, srgb) => {
    const d = new Uint8Array(n * n * 4);
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const c = fn(x, y); d[i] = clamp(c[0]) * 255; d[i + 1] = clamp(c[1]) * 255; d[i + 2] = clamp(c[2]) * 255; d[i + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 16;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  const out = {}, at = (x, y) => H[((y + n) % n) * n + ((x + n) % n)];
  if (height) out.normalMap = make((x, y) => {
    const k = bump * n / 256, dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y - 1) - at(x, y + 1)) * k, l = Math.hypot(dx, dy, 1);
    return [dx / l * 0.5 + 0.5, dy / l * 0.5 + 0.5, 1 / l * 0.5 + 0.5];
  });
  const h = (x, y) => H[y * n + x];
  if (color) out.map = make((x, y) => color(x / n, y / n, h(x, y)), true);
  if (rough || metal) {
    const t = make((x, y) => [0, rough ? rough(x / n, y / n, h(x, y)) : 1, metal ? metal(x / n, y / n, h(x, y)) : 1]);
    if (rough) { out.roughnessMap = t; out.roughness = 1; }
    if (metal) { out.metalnessMap = t; out.metalness = 1; }
  }
  if (emit) { out.emissiveMap = make((x, y) => emit(x / n, y / n, h(x, y)), true); out.emissive = new THREE.Color(0xffffff); }
  return out;
}
export const rgb = (hex) => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** colour ramp: ramp([[0,hex],[1,hex]], t) → [r,g,b] */
export function ramp(stops, t) { for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix(rgb(stops[i - 1][1]), rgb(stops[i][1]), clamp((t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]))); return rgb(stops.at(-1)[1]); }

const phys = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });
/** smudges, fine scratches: add to any roughness */
export const wear = (u, v) => 0.1 * fbm(u, v, 5, 5, 4, 40) + 0.12 * Math.pow(clamp(ridged(u, v, 3, 24, 3, 9)), 6);

/** Cast precious metal: hammered micro-relief, dark creases, polished highs. `engrave(u,v)` 0..1 = groove depth. */
export function metal({ light = 0xffdf94, base = HEX.gold, dark = 0x4a2508, roughness = 0.24, hammer = 0.35, engrave, bump = 2.4, repeat, size, ...o } = {}) {
  const height = (u, v) => 0.6 + hammer * 0.35 * (0.5 - worley(u, v, 14, 14, 3).d1) + 0.05 * fbm(u, v, 16, 16, 3, 5) - (engrave ? 0.5 * engrave(u, v) : 0);
  return phys({ metalness: 1, clearcoat: 0.35, clearcoatRoughness: 0.2, ...bake({ size, repeat, bump, height,
    color: (u, v) => { const g = engrave ? engrave(u, v) : 0, n = 0.5 + 0.7 * fbm(u, v, 4, 4, 4, 21); return mix(mix(rgb(base), rgb(light), clamp(n)), rgb(dark), clamp(g * 0.92)); },
    rough: (u, v) => clamp(roughness + wear(u, v) + (engrave ? 0.4 * engrave(u, v) : 0), 0.06, 1) }), ...o });
}
/** Insect shell: pores, growth lines, gradient and thin-film colour shift. */
export function chitin({ stops = [[0, 0x1a0d06], [0.5, 0x7a4a16], [1, 0xe0b341]], roughness = 0.26, metalness = 0.6, pores = 26, iridescence = 0.7, film = [180, 480], bump = 2, repeat, size, pattern, ...o } = {}) {
  return phys({ clearcoat: 1, clearcoatRoughness: 0.08, iridescence, iridescenceIOR: 1.7, iridescenceThicknessRange: film, metalness, ...bake({ size, repeat, bump,
    height: (u, v) => 0.6 - 0.3 * (1 - smooth(0.08, 0.3, worley(u, v, pores, pores, 2).d1)) + 0.16 * fbm(u, v, 3, 18, 4, 7) - (pattern ? 0.4 * pattern(u, v) : 0),
    color: (u, v) => ramp(stops, clamp(0.55 + 0.75 * fbm(u, v, 3, 5, 5, 31) - 0.35 * (1 - smooth(0.05, 0.3, worley(u, v, pores, pores, 2).d1)) - (pattern ? 0.6 * pattern(u, v) : 0))),
    rough: (u, v) => clamp(roughness + wear(u, v) + (pattern ? 0.25 * pattern(u, v) : 0), 0.05, 1) }), ...o });
}
/** Translucent living tissue that glows from inside (use for membranes, joints). */
export function membrane({ color = HEX.jade, deep = 0x0a3a2a, glow = 0.8, ...o } = {}) {
  const f = (u, v) => clamp(0.5 + 0.9 * fbm(u, v, 5, 9, 5, 13)), vein = (u, v) => smooth(0.78, 0.93, ridged(u, v, 5, 5, 3, 4));
  return phys({ metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0.5, sheenColor: new THREE.Color(color), emissiveIntensity: glow, ...bake({ bump: 2, height: (u, v) => f(u, v) + 0.3 * vein(u, v),
    color: (u, v) => mix(rgb(deep), rgb(color), f(u, v)), rough: (u, v) => 0.22 + wear(u, v), emit: (u, v) => mix(mix(rgb(deep), rgb(color), f(u, v) * 0.7), rgb(color), vein(u, v)) }), ...o });
}
/** Clear body with depth and internal distortion: amber, lenses, dew. */
export function glass({ color = 0xffffff, attenuation = color, depth = 1, ior = 1.5, roughness = 0.05, thickness = 1, distort = 0.4, ...o } = {}) {
  return phys({ side: THREE.FrontSide, color, transmission: 0.92, ior, thickness, attenuationColor: new THREE.Color(attenuation), attenuationDistance: depth, clearcoat: 1, clearcoatRoughness: 0.03, roughness, metalness: 0,
    ...bake({ size: 512, bump: distort, height: (u, v) => 0.5 + 0.5 * fbm(u + 0.08 * noise(u, v, 3), v, 3, 3, 4, 8) }), ...o });
}
/** Directional brushed metal (anisotropic highlights). */
export function brushed({ light = 0xf4f6f9, base = HEX.r3, dark = 0x3b4048, roughness = 0.3, engrave, repeat, ...o } = {}) {
  const grain = (u, v) => 0.5 + 0.5 * fbm(u, v, 2, 128, 3, 6);
  return phys({ metalness: 1, anisotropy: 0.75, clearcoat: 0.2, ...bake({ repeat, bump: 1.4, height: (u, v) => 0.6 + 0.1 * grain(u, v) - (engrave ? 0.5 * engrave(u, v) : 0),
    color: (u, v) => mix(mix(rgb(base), rgb(light), clamp(0.5 + fbm(u, v, 3, 3, 4, 2))), rgb(dark), engrave ? clamp(engrave(u, v)) : 0),
    rough: (u, v) => clamp(roughness + 0.12 * (grain(u, v) - 0.5) + wear(u, v), 0.08, 1) }), ...o });
}
/** Matte stone, cloth, paper, wood: pass colours and a height function. */
export function matte({ a = 0x2a2528, b = 0x4a4144, roughness = 0.8, height = (u, v) => 0.5 + 0.7 * fbm(u, v, 5, 5, 6, 12), bump = 3, repeat, ...o } = {}) {
  return phys({ metalness: 0, ...bake({ repeat, bump, height, color: (u, v, h) => mix(rgb(a), rgb(b), clamp(h)), rough: (u, v, h) => clamp(roughness - 0.15 * h + wear(u, v)) }), ...o });
}
export const glow = (c, i = 2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.3 });
