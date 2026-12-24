// Three men on a motorcycle with sidecar, sitting still: one drawing for all of them.
import * as THREE from 'three';
import { nearBody, farBody, FACE, FINGERS, BONES, PARENT, REST, BIND_INVERSE } from './soldier.js';
import { NF, F, basePose, put, solve } from './anim.js';
import { weaponData } from './weapons.js';

const KEYS = ['position', 'normal', 'color', 'surf', 'amap'];
// at: where he sits, x and z; the rest as in anim.js. The last one is the first to fall.
const SEATS = [
  { at: [-0.42, 0.16], look: 1, pose: { py: -0.17, prx: -0.10, srx: -0.12, pry: 0, sry: 0, hrx: 0.12, hry: 0, flx: -0.24, fly: 0.36, flz: -0.08, frx: 0.24, fry: 0.36, frz: -0.08, kn: 0.5, lx: -0.36, ly: -0.09, lz: -0.40, rx: 0.36, ry: -0.09, rz: -0.40 } }, // driver
  { at: [0.5, 0.34], look: 5, pose: { py: -0.40, prx: 0.05, srx: -0.10, pry: 0, sry: -0.15, hrx: 0.05, hry: 0.15, flx: -0.1, fly: 0.38, flz: -0.74, frx: 0.1, fry: 0.38, frz: -0.74, kn: 0.05, lx: -0.09, ly: 0.02, lz: -0.32, rx: 0.05, ry: -0.05, rz: -0.42 } }, // gunner
  { at: [-0.42, 0.64], look: 3, pose: { py: -0.10, prx: -0.08, srx: -0.08, pry: 0, sry: 0.1, hrx: 0.05, hry: -0.45, flx: -0.25, fly: 0.40, flz: -0.12, frx: 0.25, fry: 0.40, frz: -0.12, kn: 0.6, lx: -0.17, ly: -0.30, lz: -0.28, rx: 0.17, ry: -0.30, rz: -0.28 } }, // behind the driver
];

let cache = null;
function bake() {
  const out = KEYS.map(() => []), sizes = [], index = [], ranges = [[], []]; let n = 0;
  for (const far of [0, 1]) {
    const start = index.length;
    for (const { at, look, pose } of SEATS) {
      const kit = far ? farBody('germany', look, null) : nearBody('germany', look), g = kit.geometry, S = { t: 0, seed: 0.3, speed: 0, mx: 0, mz: -1, pitch: 0, points: weaponData('kar98k').points, free: true }, cur = new Float32Array(NF);
      const bones = BONES.map(() => new THREE.Bone()), root = new THREE.Group(); bones.forEach((b, i) => { const p = PARENT[i], r = REST[i], q = REST[p]; b.position.set(...(p < 0 ? r : [r[0] - q[0], r[1] - q[1], r[2] - q[2]])); if (p >= 0) bones[p].add(b); }); root.add(bones[0]);
      basePose(cur, 'idle', S); put(cur, { ...pose, lon: 0, ron: 0 }); solve(cur, S, bones, new THREE.Object3D()); root.updateMatrixWorld(true);
      const M = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, BIND_INVERSE[i])); while (M.length <= Math.max(...Object.values(FACE))) M.push(M[4]); for (let q = 0; q < 20; q++) M[FINGERS.L + q] = M[q < 10 ? 7 : 10]; // the bones of the face stay with the head, the fingers with the hand
      const v = new THREE.Vector3(), a = new THREE.Vector3(), to = new Map(), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, [from, count] = kit.look;
      const skin = (attr, i, dir) => { a.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; v.fromBufferAttribute(attr, i); a.addScaledVector(dir ? v.transformDirection(M[si.getComponent(i, k)]) : v.applyMatrix4(M[si.getComponent(i, k)]), w); } return dir ? a.normalize() : a; };
      for (let q = from; q < from + count; q++) {
        const i = g.index.getX(q); if (!to.has(i)) {
          to.set(i, n++); KEYS.forEach((k, j) => { const attr = g.attributes[k]; sizes[j] = attr.itemSize; if (j < 2) { const p = skin(attr, i, j); if (!j) { p.x += at[0]; p.z += at[1]; } out[j].push(p.x, p.y, p.z); } else for (let c = 0; c < attr.itemSize; c++) out[j].push(attr.getComponent(i, c)); });
        }
        index.push(to.get(i));
      }
      ranges[far].push([start, index.length - start]);
    }
  }
  const geometry = new THREE.BufferGeometry(); KEYS.forEach((k, j) => geometry.setAttribute(k, new THREE.Float32BufferAttribute(out[j], sizes[j]))); geometry.setIndex(index); geometry.computeBoundingSphere();
  return { geometry, ranges };
}

// show(n): how many of them are left, 0 to 3.
export function makeRiders(material) {
  const { geometry, ranges } = (cache ||= bake()), m = new THREE.Mesh(geometry, material), here = new THREE.Vector3(); let n = 3;
  m.name = 'riders'; m.castShadow = m.receiveShadow = true;
  const use = (far) => geometry.setDrawRange(...ranges[far][n - 1]);
  m.onBeforeRender = (r, s, camera) => use(here.setFromMatrixPosition(m.matrixWorld).distanceTo(camera.position) * (camera.fov || 75) / 75 > 24 ? 1 : 0); m.onBeforeShadow = () => use(1);
  m.userData.show = (k) => { n = Math.max(1, k); m.visible = k > 0; };
  return m;
}
