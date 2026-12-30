import * as THREE from 'three';
import { metal, matte, glow, HEX, bake } from './materials.js';
import { mesh, displace } from './parts.js';
import { smooth, rng } from './noise.js';

export function createStage({ size = 1200 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size); renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.transmissionResolutionScale = 1;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  const stage = { THREE, renderer, scene, camera,
    /** place the camera; fov stays 28 so all nine Gu share one lens */
    view(pos = [0, 2.3, 9.2], look = [0, -0.1, 0]) { camera.position.set(...pos); camera.lookAt(...look); },
    /** softbox studio. rim = rank colour behind, fill = accent from below */
    light({ rim = HEX.blood, fill = HEX.jade, key = 2.6, env = 0.85 } = {}) {
      const s = new THREE.Scene(); s.background = new THREE.Color(0x0b0a0c);
      const panel = (c, i, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
      panel(0xfff0da, 9, 5, 4, [4, 7, 5]); panel(0xffffff, 7, 1.1, 8, [-7, 2, 3]); panel(0xdfe8ff, 5, 1, 8, [8, 1, 0]);
      panel(rim, 6, 5, 3, [-5, 3, -7]); panel(rim, 3, 2, 5, [7, 2, -6]); panel(fill, 1.6, 7, 3, [-1, -5, 5]); panel(0xfff6e8, 1.2, 9, 5, [0, 2, 10]);
      scene.environment = new THREE.PMREMGenerator(renderer).fromScene(s, 0.02).texture; scene.environmentIntensity = env;
      const k = new THREE.DirectionalLight(0xfff0dc, key); k.position.set(3.2, 6, 4.5); k.castShadow = true; k.shadow.mapSize.set(4096, 4096); Object.assign(k.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); k.shadow.radius = 5; k.shadow.bias = -0.0004; k.shadow.normalBias = 0.015; scene.add(k);
      const r = new THREE.DirectionalLight(rim, 2.4); r.position.set(-4, 3, -5); scene.add(r);
    },
    /** carved stone plinth; higher rank = richer trim. Returns the y of the top surface. */
    pedestal({ rank = 1, y = -1.75, r = 1.9 } = {}) {
      const stone = matte({ a: 0x141214, b: 0x4b4246, roughness: 0.78, bump: 2.2, repeat: [4, 1] }), top = matte({ a: 0x1b1719, b: 0x453a3d, roughness: 0.85, bump: 1.6, envMapIntensity: 0.5 });
      const trim = metal({ roughness: 0.28, repeat: [10, 1], size: 512 }), R = rng(rank * 7);
      const prof = [[0, 0], [r, 0], [r + 0.03, -0.03], [r + 0.03, -0.1], [r - 0.05, -0.14], [r - 0.05, -0.27], [r + 0.08, -0.33], [r + 0.13, -0.42], [r + 0.13, -0.5], [0, -0.5]].map(([a, b]) => new THREE.Vector2(a, b));
      mesh(new THREE.LatheGeometry(prof, 160), stone, [0, y, 0], scene);
      const cap = mesh(new THREE.CircleGeometry(r - 0.01, 128), top, [0, y + 0.004, 0], scene); cap.rotation.x = -Math.PI / 2;
      const ring = (rad, t, yy) => { const m = mesh(new THREE.TorusGeometry(rad, t, 16, 200), trim, [0, y + yy, 0], scene); m.rotation.x = Math.PI / 2; };
      ring(r * 0.9, 0.022, 0.008); if (rank >= 2) ring(r + 0.035, 0.018, -0.065); if (rank >= 4) ring(r + 0.135, 0.02, -0.46);
      if (rank >= 3) for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; mesh(new THREE.SphereGeometry(0.028, 16, 12), trim, [Math.cos(a) * (r - 0.045), y - 0.205, Math.sin(a) * (r - 0.045)], scene); }
      if (rank >= 6) for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; const m = mesh(new THREE.SphereGeometry(0.06, 24, 16), glow(HEX.jade, 0.7), [Math.cos(a) * (r + 0.1), y - 0.375, Math.sin(a) * (r + 0.1)], scene); m.scale.y = 0.6; }
      return y;
    },
    shoot() { renderer.render(scene, camera); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
  };
  return stage;
}
