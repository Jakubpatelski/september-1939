// Sunlight standing in the dusty air of rooms, behind every window that the sun reaches. One mesh for a whole map.
import * as THREE from 'three';

const LONG = 4.2, SLICE = 0.38, FAR = 45;

/** panes: from Builder.pane, rooms: from Builder.rooms, sun: direction to the sun, raycast: of the map. Null when no window has sun. */
export function createShafts({ panes = [], rooms = [], raycast }, sun) {
  const at = [], uv = [], index = [], inRoom = (x, z) => rooms.some(({ r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
  const from = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), beam = sun.clone().multiplyScalar(-LONG), dir = sun.clone();
  const quad = (p, q, i, k) => { // p and q: ends of a line across the window
    const n = at.length / 3; at.push(p.x, p.y, p.z, q.x, q.y, q.z, q.x + beam.x, q.y + beam.y, q.z + beam.z, p.x + beam.x, p.y + beam.y, p.z + beam.z);
    uv.push(0, 0, i, k, 1, 0, i, k, 1, 1, i, k, 0, 1, i, k); index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const p of panes) {
    const s = p.normal.x * sun.x + p.normal.z * sun.z, out = Math.sign(s); if (Math.abs(s) < 0.18) continue;
    if (!inRoom(p.x - p.normal.x * out * 0.7, p.z - p.normal.z * out * 0.7)) continue;
    from.set(p.x + p.normal.x * out * 0.6, p.y + 0.2, p.z + p.normal.z * out * 0.6); if (raycast(from, dir, 70)) continue;
    const spot = (v, u, w) => v.set(p.x + p.right.x * u * p.w, p.y + w * p.h, p.z + p.right.z * u * p.w), slices = (l) => Math.max(1, Math.min(3, Math.round(l / SLICE))), nu = slices(p.w), nw = slices(p.h), power = Math.min(1, Math.abs(s) * 1.6) * 6 / (nu + nw);
    for (let i = 0; i < nu; i++) { const u = (i + 0.5) / nu - 0.5; quad(spot(a, u, -0.47), spot(b, u, 0.47), power, Math.abs(u) * 2); }
    for (let i = 0; i < nw; i++) { const w = (i + 0.5) / nw - 0.5; quad(spot(a, -0.47, w), spot(b, 0.47, w), power, Math.abs(w) * 2); }
  }
  if (!index.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aSpot', new THREE.Float32BufferAttribute(uv, 4)); g.setIndex(index);
  const m = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: new THREE.Vector3().copy(sun) }, uLight: { value: new THREE.Color() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `attribute vec4 aSpot; varying vec4 vSpot; varying vec3 vSee; void main() { vSpot = aSpot; vSee = position - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec4 vSpot; varying vec3 vSee; uniform vec3 uSun, uLight;
      void main() {
        float far = length(vSee), to = .5 + .5 * dot(vSee / far, uSun), rim = smoothstep(0., .3, vSpot.x) * smoothstep(1., .7, vSpot.x);
        float fade = (1. - vSpot.y) * (1. - vSpot.y) * smoothstep(0., .3, vSpot.y) * 1.3 * rim * (1. - .5 * vSpot.w) * vSpot.z * smoothstep(.15, .9, far) * smoothstep(${FAR.toFixed(1)}, ${(FAR * 0.6).toFixed(1)}, far);
        gl_FragColor = vec4(uLight * fade * (.3 + 1.7 * to * to * to), 0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'map-shafts'; mesh.userData.moves = true; mesh.renderOrder = 3; mesh.matrixAutoUpdate = false; return mesh;
}
