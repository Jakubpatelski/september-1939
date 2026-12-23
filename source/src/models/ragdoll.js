// A falling body: points held together by lengths, pulled down by gravity, stopped by the ground and by walls.
// Works in world space. pose() turns the points back into bones.
import * as THREE from 'three';
import { REST, DIM } from './soldier.js';
import { bodyFromPoints } from './anim.js';

// 0 hipL 1 hipR 2 shoulderL 3 shoulderR 4 neck 5 head 6 elbowL 7 wristL 8 elbowR 9 wristR 10 kneeL 11 ankleL 12 kneeR 13 ankleR 14 gun grip 15 gun muzzle
const BONE = [11, 14, 5, 8, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16], R = [0.105, 0.105, 0.085, 0.085, 0.07, 0.11, 0.05, 0.035, 0.05, 0.035, 0.065, 0.07, 0.065, 0.07, 0.035, 0.03];
const W = [0.7, 0.7, 0.8, 0.8, 1, 1.2, 1.6, 2.2, 1.6, 2.2, 1.2, 1.6, 1.2, 1.6, 1, 1]; // how easily a point is moved
const HW = Math.abs(REST[11][0] * 2), SW = Math.abs(REST[5][0] * 2), side = Math.hypot(REST[5][0] - REST[11][0], REST[5][1] - REST[11][1]), cross = Math.hypot(REST[5][0] + REST[11][0], REST[5][1] - REST[11][1]);
// a, b, shortest, longest
const LINKS = [[0, 1, HW, HW], [2, 3, SW, SW], [4, 2, 0.20, 0.215], [4, 3, 0.20, 0.215], [4, 5, 0.12, 0.12], [5, 2, 0.19, 0.31], [5, 3, 0.19, 0.31],
  [2, 0, side * 0.84, side * 1.02], [3, 1, side * 0.84, side * 1.02], [2, 1, cross * 0.86, cross * 1.03], [3, 0, cross * 0.86, cross * 1.03], [4, 0, 0.44, 0.58], [4, 1, 0.44, 0.58],
  [2, 6, DIM.ua, DIM.ua], [6, 7, DIM.fa, DIM.fa], [3, 8, DIM.ua, DIM.ua], [8, 9, DIM.fa, DIM.fa], [0, 10, DIM.th, DIM.th], [10, 11, DIM.sh, DIM.sh], [1, 12, DIM.th, DIM.th], [12, 13, DIM.sh, DIM.sh],
  [2, 7, 0.22, 9], [3, 9, 0.22, 9], [0, 11, 0.36, 9], [1, 13, 0.36, 9], [10, 12, 0.15, 9], [11, 13, 0.13, 9], [6, 3, 0.27, 9], [8, 2, 0.27, 9], [6, 0, 0.14, 9], [8, 1, 0.14, 9], [7, 1, 0.17, 9], [9, 0, 0.17, 9], [7, 0, 0.13, 9], [9, 1, 0.13, 9],
  [10, 2, 0.34, 9], [12, 3, 0.34, 9], [5, 0, 0.55, 9], [5, 1, 0.55, 9], [7, 5, 0.15, 9], [9, 5, 0.15, 9]];
const N = 16, H = 1 / 60, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), inv = new THREE.Matrix4();

// vel: how the man was moving. hit: {x, y, z} speed given to him, spot 'head' | 'body' | 'all'.
export function createRagdoll({ object3D, bones, gun, muzzle, vel, hit, ground, boxes }) {
  const P = Array.from({ length: N }, () => new THREE.Vector3()), O = P.map(() => new THREE.Vector3()), V = P.map(() => new THREE.Vector3().copy(vel)), links = LINKS.map((l) => l.slice());
  object3D.updateMatrixWorld(true);
  for (let i = 0; i < 14; i++) P[i].setFromMatrixPosition(bones[BONE[i]].matrixWorld);
  gun.getWorldPosition(P[14]); P[15].fromArray(muzzle).applyMatrix4(gun.matrixWorld); const barrel = Math.max(0.1, P[14].distanceTo(P[15])); links.push([14, 15, barrel, barrel]);
  const gunUp = new THREE.Vector3(0, 1, 0).transformDirection(gun.matrixWorld), flat = new THREE.Vector3(1, 0, 0).transformDirection(gun.matrixWorld);
  const rnd = (k) => (Math.random() - 0.5) * 2 * k, push = (i, k) => { V[i].x += hit.x * k; V[i].y += hit.y * k; V[i].z += hit.z * k; };
  if (hit.spot === 'all') { const roll = Math.random() < 0.5 ? 0.35 : -0.35; for (let i = 0; i < 14; i++) push(i, 0.9 + Math.random() * 0.2 + (P[i].y - P[0].y) * roll); for (const i of [7, 9, 11, 13]) V[i].add(a.set(rnd(1.6), rnd(1), rnd(1.6))); }
  else if (hit.spot === 'head') { push(5, 1.5); push(4, 0.7); for (const i of [2, 3]) push(i, 0.35); }
  else { const twist = Math.random(); push(2, 0.6 + twist * 0.9); push(3, 1.5 - twist * 0.9); push(4, 0.8); push(5, 0.45); push(0, 0.25); push(1, 0.25); const x = rnd(0.7), z = rnd(0.7); for (const i of [2, 3, 4, 5]) V[i].add(a.set(x, 0, z)); }
  for (const i of [10, 12]) V[i].add(a.set(rnd(0.7), 0, rnd(0.7))); for (const i of [6, 7, 8, 9]) V[i].add(a.set(rnd(0.8), rnd(0.4), rnd(0.8)));
  V[14].addScaledVector(vel, 0.1).add(a.set(rnd(0.6), 0.5, rnd(0.6))); V[15].add(a.set(rnd(0.9), rnd(0.8), rnd(0.9)));
  for (let i = 0; i < N; i++) O[i].copy(P[i]).addScaledVector(V[i], -H);
  const limp = hit.spot === 'body' ? 0.34 : 0.06; // a body shot folds the knees first, a head shot drops him at once
  let t = 0, left = 0, quiet = 0;

  function frames() { // directions of hips and chest: x to his right, y up along the spine
    b.copy(P[2]).add(P[3]).multiplyScalar(0.5); a.copy(P[0]).add(P[1]).multiplyScalar(0.5); b.sub(a).normalize();
  }
  function hinge(root, mid, end, dir, k) { // knees only bend forwards, elbows only backwards
    c.copy(P[root]).add(P[end]).multiplyScalar(0.5); const s = d.copy(P[mid]).sub(c).dot(dir); if (s >= 0.012) return;
    const m = (0.012 - s) * k; P[mid].addScaledVector(dir, m * 0.6); P[root].addScaledVector(dir, -m * 0.2); P[end].addScaledVector(dir, -m * 0.2);
  }
  const legs = links.filter(([i, j]) => (i === 0 && j === 11) || (i === 1 && j === 13)), folds = links.filter(([i, j]) => (i === 10 && j === 2) || (i === 12 && j === 3)), reach = [0.52 + Math.random() * 0.22, 0.42 + Math.random() * 0.3];
  function step() {
    t += H; { const k = Math.min(1, Math.max(0, (t - 0.45) / 0.9)); legs.forEach((l, i) => { l[2] = 0.36 + (reach[i] - 0.36) * k; }); for (const l of folds) l[2] = 0.34 + 0.30 * k; } // a dead body does not stay curled up
    const g = 9.8 * H * H * (limp > 0.1 ? Math.min(1, 0.45 + 0.55 * t / limp) : 1), damp = t > 1.5 ? 0.95 : 0.992; let speed = 0;
    for (let i = 0; i < N; i++) { const p = P[i], o = O[i], x = (p.x - o.x) * damp, y = (p.y - o.y) * damp, z = (p.z - o.z) * damp; speed = Math.max(speed, Math.abs(x) + Math.abs(y) + Math.abs(z)); o.copy(p); p.x += x; p.y += y - (i > 13 ? 9.8 * H * H : g); p.z += z; }
    for (let n = 0; n < 7; n++) {
      for (const [i, j, lo, hi] of links) { d.copy(P[j]).sub(P[i]); const l = d.length() || 1e-6, want = l < lo ? lo : l > hi ? hi : l; if (want === l) continue; const w = W[i] + W[j], k = (l - want) / l / w; P[i].addScaledVector(d, k * W[i]); P[j].addScaledVector(d, -k * W[j]); }
      if (n % 2 === 0) {
        frames(); const up = b.clone(), right = P[1].clone().sub(P[0]).normalize(), front = up.clone().cross(right).normalize(); // -z of the hips
        hinge(0, 10, 11, front, 0.9); hinge(1, 12, 13, front, 0.9);
        right.copy(P[3]).sub(P[2]).normalize(); front.crossVectors(up, right).normalize(); const back = front.negate(); hinge(2, 6, 7, back, 0.6); hinge(3, 8, 9, back, 0.6);
      }
      for (let i = 0; i < N; i++) {
        const p = P[i], r = R[i], y = ground(p.x, p.z) + r; if (p.y < y) { p.y = y; const o = O[i], f = i > 13 ? 0.35 : 0.22; o.x += (p.x - o.x) * f; o.z += (p.z - o.z) * f; if (o.y < y) o.y = Math.min(y, o.y + (y - o.y)); }
        for (const B of boxes) {
          const x0 = p.x - B.min.x + r, x1 = B.max.x + r - p.x, y0 = p.y - B.min.y + r, y1 = B.max.y + r - p.y, z0 = p.z - B.min.z + r, z1 = B.max.z + r - p.z; if (x0 <= 0 || x1 <= 0 || y0 <= 0 || y1 <= 0 || z0 <= 0 || z1 <= 0) continue;
          const m = Math.min(x0, x1, y1, z0, z1), o = O[i], f = 0.22; if (m > 0.5) continue; if (m === y1) p.y += y1; else if (m === x0) p.x -= x0; else if (m === x1) p.x += x1; else if (m === z0) p.z -= z0; else p.z += z1;
          o.x += (p.x - o.x) * f; o.y += (p.y - o.y) * f; o.z += (p.z - o.z) * f;
        }
      }
    }
    quiet = speed < 0.0012 ? quiet + H : 0;
  }
  return {
    get done() { return t > 5 || (t > 1.6 && quiet > 0.25); }, points: P,
    update(dt) { left = Math.min(left + dt, 0.1); let moved = false; while (left >= H) { step(); left -= H; moved = true; } return moved; },
    pose() {
      object3D.updateWorldMatrix(true, false); inv.copy(object3D.matrixWorld).invert(); const L = P.map((p) => p.clone().applyMatrix4(inv)); bodyFromPoints(L, bones);
      gun.position.copy(L[14]); a.copy(L[14]).sub(L[15]).normalize(); b.copy(gunUp).lerp(flat, Math.min(1, t * 2.2)).transformDirection(inv); b.addScaledVector(a, -a.dot(b)).normalize(); c.crossVectors(b, a);
      gun.quaternion.setFromRotationMatrix(inv.makeBasis(c, b, a));
    },
  };
}
