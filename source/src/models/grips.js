// How hands hold things: the bones of the fingers and their poses.
import * as THREE from 'three';
import { FINGER_JOINTS } from './soldier.js';

// Made by tools/models/grips.py. How each gun is held, in gun space, left and right hand: where the hand bone is, how it is turned (quaternion), and per finger, thumb first,
// the turn of the knuckle (three numbers) and the bend of the middle joint, in degrees from the stored hand.
export const GRIPS = {
  kar98k: {
    L: { at: [-0.0733, -0.038, -0.2165], turn: [0.2305, 0.2321, 0.6982, 0.6367], bend: [[-6, -6, -1, 6], [-2, 3, -33, -14], [0, -1, -5, -1], [0, 1, 3, -6], [-2, 3, 6, -20]] },
    R: { at: [0.053, 0.0251, 0.1291], turn: [0.4746, -0.014, -0.0951, 0.8749], bend: [[35, -36, 26, 26], [5, 4, -26, -26], [-3, 4, 28, -1], [-1, 14, 43, -28], [-4, 20, 40, -42]] } },
  wz29: {
    L: { at: [-0.0696, -0.0266, -0.2137], turn: [0.2256, 0.1635, 0.6519, 0.7053], bend: [[36, -35, -28, -30], [-1, 0, 1, -3], [2, 3, 28, -22], [0, 12, 40, -42], [-1, 15, 32, -42]] },
    R: { at: [0.0478, 0.0121, 0.1282], turn: [0.5338, -0.0155, -0.0404, 0.8445], bend: [[36, -16, 34, 38], [-4, 1, -13, -28], [2, 2, 18, 16], [2, 6, 21, 16], [-1, 15, 33, 10]] } },
  mp38: {
    L: { at: [-0.0641, -0.0338, -0.1057], turn: [0.7014, -0.1222, 0.1217, 0.6915], bend: [[15, -16, 4, 41], [-1, -3, 27, 10], [0, 3, 26, 16], [3, 4, 13, 17], [4, -4, -10, 3]] },
    R: { at: [0.0255, 0.0211, 0.0836], turn: [0.5715, -0.1026, 0.0367, 0.8134], bend: [[-30, -24, 30, -30], [1, -3, 21, 5], [0, 4, 32, 5], [0, 10, 32, -6], [0, 4, 9, -6]] } },
  mors: {
    L: { at: [-0.0741, -0.0411, -0.2061], turn: [0.7101, -0.1703, 0.14, 0.6687], bend: [[3, -35, 8, -3], [1, -3, 22, 8], [1, 2, 15, 19], [0, 0, -2, 18], [1, -12, -26, 1]] },
    R: { at: [0.0483, 0.019, 0.1275], turn: [0.5272, -0.0175, -0.0522, 0.848], bend: [[35, -28, 35, 32], [-7, 1, -20, -25], [-3, 4, 30, -4], [-2, 15, 44, -26], [1, 15, 32, -3]] } },
  mg34: {
    L: { at: [-0.0743, 0.0053, -0.2079], turn: [0.22, 0.1827, 0.7475, 0.5995], bend: [[-14, -4, 1, 5], [-3, 4, -39, -4], [1, -1, -6, 5], [-2, 2, 5, -11], [0, -1, -2, -19]] },
    R: { at: [0.0391, 0.013, 0.084], turn: [0.6231, -0.0428, -0.0314, 0.7803], bend: [[-26, 12, -21, 26], [9, 0, -1, 34], [2, 2, 14, 25], [0, 11, 33, -7], [0, 7, 15, -11]] } },
  wz28: {
    L: { at: [-0.0673, -0.0091, -0.2331], turn: [0.2269, 0.2889, 0.6833, 0.631], bend: [[-14, -14, 12, 5], [-7, 2, -28, -31], [1, -1, -8, -9], [0, 0, -1, -8], [-2, 4, 9, -26]] },
    R: { at: [0.0488, 0.0126, 0.0945], turn: [0.6004, 0.0013, -0.057, 0.7977], bend: [[-37, -36, 29, 3], [-6, 1, -24, 7], [6, 0, 6, 21], [-1, 0, -1, 15], [1, -12, -27, 0]] } },
  p08: {
    L: { at: [-0.091, -0.0284, 0.0475], turn: [0.5219, -0.1259, 0.3269, 0.7778], bend: [[-13, 4, -34, -7], [3, -1, 6, -10], [0, 1, 6, -12], [-1, 2, 5, -18], [-1, -2, -3, -21]] },
    R: { at: [0.0349, 0.0045, 0.1119], turn: [0.6386, -0.0101, 0.0235, 0.7691], bend: [[14, -28, 3, -12], [-3, 1, -13, -11], [-1, 1, 7, 9], [-1, -2, -6, 12], [2, -11, -24, -10]] } },
  vis35: {
    L: { at: [-0.0637, -0.0141, 0.0536], turn: [0.5658, -0.0275, 0.1826, 0.8036], bend: [[2, -24, -26, 5], [-2, -1, 12, 5], [0, 3, 24, -17], [0, 6, 20, -22], [1, 10, 22, -22]] },
    R: { at: [0.0298, 0.0066, 0.109], turn: [0.6289, 0.001, 0.0661, 0.7747], bend: [[-36, -12, -10, 41], [3, 0, 4, -36], [9, 0, -9, 25], [1, -3, -10, 8], [4, 18, 43, -1]] } },
};
GRIPS.kar98k_scope = GRIPS.kar98k; GRIPS.wz29_scope = GRIPS.wz29;

const axis = FINGER_JOINTS.map(j => j.axis), rad = Math.PI / 180;
// Hands that hold nothing special. Numbers per finger: how far the knuckle and the middle joint are closed, in degrees from the stored hand.
const bent = (...f) => f.map(([a, b], k) => [axis[k].x * a, axis[k].y * a, axis[k].z * a, b]);
export const LOOSE = bent([-6, -4], [-12, -14], [-10, -10], [-8, -8], [-6, -4]), FIST = [[30, 30, 30, 40], ...bent([0, 0], [44, 42], [46, 44], [46, 44], [44, 42]).slice(1)], PINCH = bent([10, 12], [22, 26], [30, 34], [34, 38], [36, 38]);
const turns = new Map(), v = new THREE.Vector3(), q = new THREE.Quaternion();
// Quaternions of the ten finger bones; s = 1 mirrors them for the right hand.
export function fingerTurns(bend, s) {
  if (!turns.has(bend)) turns.set(bend, {}); const c = turns.get(bend), side = s > 0 ? 'R' : 'L'; if (c[side]) return c[side];
  const make = (x, y, z) => { v.set(x, s > 0 ? -y : y, s > 0 ? -z : z).multiplyScalar(rad); const a = v.length(); return new THREE.Quaternion().setFromAxisAngle(a ? v.divideScalar(a) : v.set(1, 0, 0), a); };
  return (c[side] = bend.flatMap(([x, y, z, m], k) => [make(x, y, z), make(axis[k].x * m, axis[k].y * m, axis[k].z * m)]));
}
// The finger bones of one hand. pose(a, b, k) lays them k of the way from bend a to bend b.
export function makeFingers(hand, s) {
  const m = s > 0 ? -1 : 1, bones = FINGER_JOINTS.flatMap(({ at, mid }) => { const a = new THREE.Bone(), b = new THREE.Bone(); a.position.set(at.x * m, at.y, at.z); b.position.set(mid.x * m, mid.y, mid.z); a.add(b); hand.add(a); return [a, b]; });
  for (const b of bones) b.matrixAutoUpdate = false; let was = null, wasB = null, wasK = -1;
  const pose = (a, b = a, k = 0) => {
    if (a === was && b === wasB && Math.abs(k - wasK) < 0.004) return; was = a; wasB = b; wasK = k; const A = fingerTurns(a, s), B = fingerTurns(b, s);
    bones.forEach((o, i) => { o.quaternion.slerpQuaternions(A[i], B[i], k); o.updateMatrix(); });
  };
  pose(LOOSE); return { bones, pose };
}
