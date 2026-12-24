// Soldier bodies: one merged skinned mesh per side and variant, plus a light version for distance.
import * as THREE from 'three';
import { coarser, Builder, mat, KIND, box, loft, cylY, cylZ, cylX, ball, torus, plate, tube, fromArrays } from './geo.js';
import { MESH } from './kit.js';

// Unpack the draped uniform, heads and hands.
const bytes = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
const part = n => { const k = MESH[n]; if (!k.count) { k.p = Float32Array.from(bytes(k.p, Int16Array), v => v / 16000); k.n = Float32Array.from(bytes(k.n, Int8Array), v => v / 127); k.u = Float32Array.from(bytes(k.u, Uint16Array), v => v / 65535); k.i = bytes(k.i, Uint16Array); k.j = bytes(k.j, Uint8Array); k.w = Float32Array.from(bytes(k.w, Uint8Array), v => v / 255); k.count = k.p.length / 3; } return k; };
// Heads: every man has his own shape, map and weights (neck, jaw, lids, brows; the rest hangs on the head).
const EYES = [0.125, 0.135], MOUTH = [0.875, 0.206]; // where the eyes and the inside of the mouth lie in his picture
function headPart(i) {
  const k = MESH.people[i]; if (k.count) return k;
  const p = Float32Array.from(bytes(k.p, Int16Array), v => v / 16000), u = Float32Array.from(bytes(k.u, Uint16Array), v => v / 65535), I = bytes(k.i, Uint16Array), W = bytes(k.w, Uint8Array), count = p.length / 3;
  const n = new Float32Array(p.length), j = new Uint8Array(count * 4), w = new Float32Array(count * 4), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = {};
  // corners doubled at the seams of the map lean the same way
  const same = Array.from({ length: count }, (_, q) => at[p.slice(q * 3, q * 3 + 3).join()] ??= q);
  for (let q = 0; q < I.length; q += 3) { a.fromArray(p, I[q] * 3); b.fromArray(p, I[q + 1] * 3).sub(a); c.fromArray(p, I[q + 2] * 3).sub(a); b.cross(c); for (let e = 0; e < 3; e++) { const s = same[I[q + e]] * 3; n[s] += b.x; n[s + 1] += b.y; n[s + 2] += b.z; } }
  k.eye = []; k.mouth = [];
  for (let q = 0; q < count; q++) {
    a.fromArray(n, same[q] * 3).normalize().toArray(n, q * 3);
    const eye = u[q * 2] < EYES[0] && u[q * 2 + 1] < EYES[1]; if (eye) k.eye.push(q); if (u[q * 2] > MOUTH[0] && u[q * 2 + 1] < MOUTH[1]) k.mouth.push(q);
    const own = eye ? [[p[q * 3] < 0 ? FACE.eyeL : FACE.eyeR, 1]] : [2, 3, FACE.jaw, FACE.lids, FACE.brows].map((bone, e) => [bone, W[q * 5 + e] / 255]); if (!eye) own.push([4, Math.max(0, 1 - own.reduce((s, o) => s + o[1], 0))]);
    own.sort((x, y) => y[1] - x[1]); const all = own.slice(0, 4).reduce((s, o) => s + o[1], 0); own.slice(0, 4).forEach(([bone, v], e) => { j[q * 4 + e] = bone; w[q * 4 + e] = v / all; });
  }
  return Object.assign(k, { p, n, u, i: I, j, w, count });
}
function lightHead(i) { // keeps some of the points of the full one
  const k = headPart(i); if (k.light) return k.light;
  const at = bytes(k.lo.s, Uint16Array), pick = (a, n) => { const r = new a.constructor(at.length * n); at.forEach((v, q) => { for (let j = 0; j < n; j++) r[q * n + j] = a[v * n + j]; }); return r; }, where = l => { const s = new Set(l), r = []; at.forEach((v, q) => { if (s.has(v)) r.push(q); }); return r; };
  return (k.light = { p: pick(k.p, 3), n: pick(k.n, 3), u: pick(k.u, 2), j: pick(k.j, 4), w: pick(k.w, 4), i: bytes(k.lo.i, Uint16Array), count: at.length, eye: where(k.eye), mouth: where(k.mouth) });
}
const toRight = b => b >= FINGERS.L && b < FINGERS.R ? b + 10 : b >= 5 && b <= 7 || b >= 11 && b <= 13 ? b + 3 : b;
// Hands: one fine left hand with two joints per finger. The player sees all of it, soldiers have some of its corners (near).
export const FINGERS = { L: 23, R: 33 }; // bones after the 17 of the body, the gun and the 5 of the face; thumb first, knuckle then middle joint
function handPart(fine) {
  const h = MESH.own; if (!h.all) {
    const j = bytes(h.j, Uint8Array).map(b => b < 2 ? 6 + b : FINGERS.L + b - 2), w = Float32Array.from(bytes(h.w, Uint8Array), v => v / 255), p = Float32Array.from(bytes(h.p, Int16Array), v => v / 16000), n = Float32Array.from(bytes(h.n, Int8Array), v => v / 127), u = Float32Array.from(bytes(h.u, Uint16Array), (v, i) => i % 2 ? 1 - v / 65535 : v / 65535);
    h.all = { p, n, u, j, w, i: bytes(h.i, Uint16Array), count: p.length / 3 };
    const at = bytes(h.near.s, Uint16Array), pick = (a, q) => { const r = new a.constructor(at.length * q); at.forEach((v, k) => { for (let c = 0; c < q; c++) r[k * q + c] = a[v * q + c]; }); return r; };
    h.some = { p: pick(p, 3), n: pick(n, 3), u: pick(u, 2), j: pick(j, 4), w: pick(w, 4), i: bytes(h.near.i, Uint16Array), count: at.length };
  }
  return fine ? h.fine ||= rounder(h.all) : h.some;
}
// Every triangle becomes four, and the new corners bulge out the way the shading says, so fingers are round and not many-sided.
// only: an edge test, to round just a part of the shape.
function rounder(k, only) {
  const p = [...k.p], n = [...k.n], u = [...k.u], j = [...k.j], w = [...k.w], i = [], seen = new Map(), v = (a, q) => [a[q * 3], a[q * 3 + 1], a[q * 3 + 2]];
  const between = (a, b) => {
    const key = a < b ? a * 65536 + b : b * 65536 + a; if (seen.has(key)) return seen.get(key);
    const A = v(p, a), B = v(p, b), NA = v(n, a), NB = v(n, b), at = p.length / 3, dot = N => N[0] * (B[0] - A[0]) + N[1] * (B[1] - A[1]) + N[2] * (B[2] - A[2]), da = -dot(NA), db = dot(NB), N = NA.map((x, c) => x + NB[c]), l = Math.hypot(...N) || 1;
    for (let c = 0; c < 3; c++) { p.push((A[c] + B[c]) / 2 + 0.19 * (NA[c] * da + NB[c] * db)); n.push(N[c] / l); }
    u.push((u[a * 2] + u[b * 2]) / 2, (u[a * 2 + 1] + u[b * 2 + 1]) / 2);
    const sum = new Map(); for (const q of [a, b]) for (let c = 0; c < 4; c++) if (w[q * 4 + c]) sum.set(j[q * 4 + c], (sum.get(j[q * 4 + c]) || 0) + w[q * 4 + c]);
    const top = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), all = top.reduce((s, x) => s + x[1], 0); for (let c = 0; c < 4; c++) { j.push(top[c]?.[0] ?? 0); w.push((top[c]?.[1] ?? 0) / all); }
    seen.set(key, at); return at;
  };
  for (let t = 0; t < k.i.length; t += 3) { const [a, b, c] = [k.i[t], k.i[t + 1], k.i[t + 2]], x = !only || only(a, b) ? between(a, b) : -1, y = !only || only(b, c) ? between(b, c) : -1, z = !only || only(c, a) ? between(c, a) : -1;
    if (x >= 0 && y >= 0 && z >= 0) i.push(a, x, z, x, b, y, z, y, c, x, y, z);
    else { const ring = [a, x, b, y, c, z], from = [1, 3, 5].find(e => ring[e] >= 0) ?? 0, order = ring.slice(from).concat(ring.slice(0, from)).filter(q => q >= 0); for (let e = 1; e + 1 < order.length; e++) i.push(order[0], order[e], order[e + 1]); } }
  return { p, n, u, j, w, i, count: p.length / 3 };
}

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
const J = MESH.J, V3 = a => new THREE.Vector3(...a), far = (a, b) => V3(a).distanceTo(V3(b));
const SX = -J.sh[0], SY = J.sh[1], SZ = J.sh[2], HX = -J.hp[0], HZ = J.hp[2];
export const DIM = { ua: far(J.sh, J.el), fa: far(J.el, J.wr), th: far(J.hp, J.kn), sh: far(J.kn, J.an) };
const EY = SY - DIM.ua, WY = EY - DIM.fa, KY = J.hp[1] - DIM.th, AY = KY - DIM.sh;
// Joints with straight arms and legs. Kit is modelled here and then moved to the pose the uniform was draped in.
export const REST = [[0, 0.95, 0], [0, 1.06, 0], [0, 1.24, 0], [0, 1.495, 0.008], [0, 1.585, 0.004],
  [-SX, SY, SZ], [-SX, EY, SZ], [-SX, WY, SZ], [SX, SY, SZ], [SX, EY, SZ], [SX, WY, SZ],
  [-HX, J.hp[1], HZ], [-HX, KY, HZ], [-HX, AY, HZ], [HX, J.hp[1], HZ], [HX, KY, HZ], [HX, AY, HZ]];

// Bone frames in the draped pose, built the same way the solver builds them.
const BIND = REST.map(r => new THREE.Matrix4().makeTranslation(...r));
{
  const basis = (dir, z, at) => { const y = dir.clone().negate(), zz = z.clone().addScaledVector(y, -z.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, zz); return new THREE.Matrix4().makeBasis(x, y, zz).setPosition(at); };
  for (const [s, sh, th] of [[1, 5, 11], [-1, 8, 14]]) {
    const at = n => V3(J[n]).multiply(new THREE.Vector3(s, 1, 1)), dir = (a, b) => b.clone().sub(a).normalize();
    for (const [i, a, b, c, sign] of [[sh, at('sh'), at('el'), at('wr'), 1], [th, at('hp'), at('kn'), at('an'), -1]]) {
      const l = dir(a, c), k = b.clone().sub(a), hinge = k.addScaledVector(l, -k.dot(l)).normalize().multiplyScalar(sign);
      if (sign < 0) hinge.set(0, 0, 1);
      BIND[i] = basis(dir(a, b), hinge, a); BIND[i + 1] = basis(dir(b, c), hinge, b); BIND[i + 2] = new THREE.Matrix4().setPosition(c);
    }
    const f = MESH.fing.map(p => V3(p).multiply(new THREE.Vector3(s, 1, 1))), wr = at('wr');
    BIND[sh + 2] = basis(dir(wr, f[2]), f[3].clone().sub(f[1]), wr);
  }
}
export const BIND_INVERSE = BIND.map(m => m.clone().invert());
// Finger joints. Their bones lie like the hand's; `at` is the place in the parent bone, `axis` closes the finger. In its own directions the right hand is the left one mirrored in x.
export const FINGER_JOINTS = MESH.own.joints.map(([a, b], k) => { const inv = BIND_INVERSE[7], p = V3(a).applyMatrix4(inv), q = V3(b).applyMatrix4(inv); return { at: p, mid: q.clone().sub(p), axis: V3(MESH.own.axes[k]).transformDirection(inv) }; });
export const FINGER_INVERSE = [[7, 1], [10, -1]].flatMap(([bone, s]) => FINGER_JOINTS.flatMap(({ at, mid }) => [at, at.clone().add(mid)].map(p => new THREE.Matrix4().makeTranslation(-p.x * s, -p.y, -p.z).multiply(BIND_INVERSE[bone]))));
const TO_BIND = BIND.map((m, i) => m.clone().multiply(new THREE.Matrix4().makeTranslation(...REST[i]).invert()));

const C = KIND.cloth, L = KIND.leather, W = KIND.canvas;
const KIT = {
  germany: {
    tunic: mat(0x5e645b, 0.92, 0, C), trousers: mat(0x5a5d5b, 0.92, 0, C), collar: mat(0x2b3a31, 0.9, 0, C), helmet: mat(0x474c49, 0.74, 0, KIND.helmet),
    leather: mat(0x1d1a18, 0.48, 0, L), boot: mat(0x1b1816, 0.42, 0, L), pack: mat(0x5a5f58, 0.95, 0, W), metal: mat(0x8d9091, 0.4, 0.5), piping: mat(0xd9dad4, 0.7), canister: mat(0x4a514c, 0.6, 0.15),
  },
  poland: {
    tunic: mat(0x857753, 0.93, 0, C), trousers: mat(0x7e704f, 0.93, 0, C), collar: mat(0x857753, 0.93, 0, C), helmet: mat(0x625637, 0.95, 0, KIND.helmet),
    leather: mat(0x6a4123, 0.58, 0, L), boot: mat(0x4a2c1a, 0.52, 0, L), pack: mat(0x8b8262, 0.96, 0, W), metal: mat(0xa9aaa6, 0.4, 0.5), piping: mat(0x1f2c52, 0.8), canister: mat(0x8d8058, 0.95, 0, W), wrap: mat(0x827452, 0.96, 0, W), blanket: mat(0x7a6a48, 0.97, 0, C),
  },
};

// What the Poles wear after 1939. brim: a flat steel helmet with a wide rim. comb: a French helmet with a ridge on top. band: white and red on the left sleeve.
// coats and legs: clothes of their own, one colour per man. caps: which men wear a cloth cap.
const LATER = {
  highland: { tunic: 0x7f6b47, helmet: 0x57523c, pack: 0x8a7a55, strap: 0x5a3a22, wrap: 0x6f6244, boot: 0x33231a, comb: true },
  desert: { tunic: 0xa38c5e, helmet: 0xa6946b, pack: 0xa09368, strap: 0x9a8d66, wrap: 0x958458, boot: 0x4a3626, brim: true },
  west: { tunic: 0x6f6047, helmet: 0x55553f, pack: 0x8c8768, strap: 0x857f60, wrap: 0x7d7758, boot: 0x1f1a17, brim: true },
  rising: { tunic: 0x6b6250, helmet: 0x4c5150, pack: 0x6d6552, strap: 0x3a2a1e, wrap: 0x4b4438, boot: 0x3a2718, band: true, caps: [1, 3, 5], coats: [0x5d5a4c, 0x3f4650, 0x6a5743, 0x554c44, 0x47503f, 0x6b6250], legs: [0x3f3c38, 0x4d463a, 0x36393e, 0x574d3e, 0x45423c, 0x3b352f] },
};
for (const [id, o] of Object.entries(LATER)) {
  const dye = (m, hex) => ({ ...m, c: mat(hex).c }), P = KIT.poland;
  KIT[`poland:${id}`] = { ...P, tunic: dye(P.tunic, o.tunic), collar: dye(P.collar, o.tunic), trousers: dye(P.trousers, o.tunic), helmet: dye(P.helmet, o.helmet), pack: dye(P.pack, o.pack), canister: dye(P.canister, o.pack), leather: dye(P.leather, o.strap), wrap: dye(P.wrap, o.wrap), boot: dye(P.boot, o.boot), brim: o.brim, comb: o.comb, band: o.band, caps: o.caps, coats: o.coats, legs: o.legs };
}
// Italian infantry of 1941 on the other side, in grey-green. round: a helmet without the German neck guard.
KIT['germany:italy'] = { ...KIT.germany, tunic: { ...KIT.germany.tunic, c: mat(0x5f6a55).c }, trousers: { ...KIT.germany.trousers, c: mat(0x5a6450).c }, collar: { ...KIT.germany.collar, c: mat(0x4a5344).c }, helmet: { ...KIT.germany.helmet, c: mat(0x4e5a49).c }, wrap: { ...KIT.poland.wrap, c: mat(0x58624e).c }, round: true };
let look = {}; // side -> one of the kits above; the soldiers of 1939 have none
export const setLook = (next) => { look = next || {}; };
export const lookOf = (side) => (look[side] ? `${side}:${look[side]}` : side);

const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const two = (a, b, t) => t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]];

// Point and outward direction on the draped tunic. angle 0 = front (-Z), positive toward +X.
const { rows: TR, cols: TC } = MESH.torsoGrid;
function surface(ang, y) {
  const k = part('torso'), u = ((ang / (Math.PI * 2)) % 1 + 1) % 1 * (TC - 1), c = Math.min(TC - 2, Math.floor(u)), f = u - c;
  const at = (a, r, i) => a[(r * TC + c) * 3 + i] * (1 - f) + a[(r * TC + c + 1) * 3 + i] * f;
  let r = 0; while (r < TR - 2 && at(k.p, r + 1, 1) < y) r++;
  const y0 = at(k.p, r, 1), y1 = at(k.p, r + 1, 1), t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0 || 1)));
  const g = a => new THREE.Vector3(...[0, 1, 2].map(i => at(a, r, i) * (1 - t) + at(a, r + 1, i) * t));
  return { p: g(k.p), n: g(k.n).normalize() };
}
const hang = (x, y, z) => y < SKIRT ? torsoW(x, y, z) : null;
function onTorso(ang, y, off = 0) { const { p, n } = surface(ang, y), l = y > 1.36 ? 1 : 0; if (!l) { n.y = 0; n.normalize(); } return [p.x + n.x * off, p.y + n.y * off, p.z + n.z * off]; }
// Angle at a distance x round the tunic from the middle of the front.
function angleAt(x, y) { const s = Math.sign(x) || 1; let d = 0, a = 0, p = surface(0, y).p; while (d < Math.abs(x) && a < 3) { a += 0.02; const q = surface(s * a, y).p; d += Math.hypot(q.x - p.x, q.z - p.z); p = q; } return s * a; }
const SKIRT = 0.99;
function torsoW(x, y, z) {
  if (y < SKIRT) { // in front the skirt lies on the thighs and is lifted by them, at the back it mostly hangs
    const k = sm(SKIRT, 0.86, y) * (0.97 - 0.55 * sm(-0.03, 0.07, z)), r = sm(-0.03, 0.03, x); return [[0, 1 - k], [11, k * (1 - r)], [14, k * r]];
  }
  if (y < 1.13) return two(0, 1, sm(1.0, 1.13, y));
  if (y < 1.42) return two(1, 2, sm(1.15, 1.30, y));
  return two(2, 3, sm(1.47, 1.53, y) * 0.8);
}

const crate = (lo, w, h, d, b) => lo ? new THREE.BoxGeometry(w, h, d) : box(w, h, d, b);
// A filled canvas bag: soft corners, a belly that hangs low, dents. from, to: which part of its height, 0 to 1; more = how much larger than the bag (the flap over it).
function sack(w, h, d, seed = 0, from = 0, to = 1, more = 0) {
  const rings = [], n = more ? 5 : 8, end = 0.014;
  for (let i = 0; i <= n; i++) {
    const t = from + (to - from) * i / n, y = (t - 0.5) * h, belly = 1 + 0.30 * Math.sin(Math.PI * Math.min(1, t * 1.08)) ** 0.8 * (1.25 - 0.6 * t), edge = Math.min(1, Math.min(more ? 1 : t, 1 - t) * h / 0.030), soft = 0.80 + 0.20 * Math.sqrt(1 - (1 - edge) ** 2);
    rings.push([y + (i === n ? more : 0), (w / 2 * soft + more) * (1 + 0.02 * Math.sin(t * 5 + seed)), d / 2 * belly * (soft * 1.25 - 0.25) + more, 0, 0, 4.2]);
  }
  if (!more) rings[0][0] += 0.002; rings.push([rings[rings.length - 1][0] + end * 0.3, w / 2 * 0.55, d * 0.22, 0, 0, 3]);
  return loft(rings, more ? 20 : 20, 'y', (an, y) => 1 + 0.030 * Math.sin(an * 3 + y * 34 + seed * 2) + 0.018 * Math.sin(an * 7 - y * 62 + seed * 5));
}
// A rolled blanket, tight under its straps, the layers showing at the ends.
function blanketRoll(len, r, at) {
  const rings = [], n = 22, pinch = x => 1 - at.reduce((s, a) => s + 0.17 * Math.exp(-(((x - a) / 0.016) ** 2)), 0);
  for (const k of [0.12, 0.42, 0.45, 0.72, 0.75]) rings.push([-len / 2 + (k === 0.42 || k === 0.72 ? 0.010 : 0.003), r * k, r * k]);
  for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * len, e = Math.min(1, (Math.min(i, n - i) + 0.9) / 1.6); rings.push([x, r * pinch(x) * (0.93 + 0.07 * e), r * pinch(x) * (0.93 + 0.07 * e) * 0.96]); }
  for (const k of [0.75, 0.72, 0.45, 0.42, 0.12]) rings.push([len / 2 - (k === 0.42 || k === 0.72 ? 0.010 : 0.003), r * k, r * k]);
  return loft(rings, 18, 'y', (an, y) => 1 + 0.028 * Math.sin(an * 2 + y * 16) + 0.020 * Math.sin(an * 5 - y * 41) + (Math.abs(an - 2.2) < 0.2 ? 0.05 : 0));
}
function ribbon(b, path, w, t, m, off = 0.006, seg = 14, bones = torsoW) { // strap lying on the tunic, path of [angle,y]
  const cv = new THREE.CatmullRomCurve3(path.map(([a, y]) => new THREE.Vector3(a, y, 0))), pos = [], idx = [], P = [], NN = [], up = new THREE.Vector3(), side = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { const q = cv.getPoint(i / seg); P.push(new THREE.Vector3(...onTorso(q.x, q.y, off))); NN.push(surface(q.x, q.y).n); }
  for (let i = 0; i <= seg; i++) {
    const p = P[i]; up.copy(P[Math.min(seg, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); n.copy(NN[i]); side.crossVectors(up, n).normalize();
    for (const [s, o] of t ? [[-1, -t], [-1, t], [1, t], [1, -t]] : [[-1, 0], [1, 0]]) pos.push(p.x + side.x * s * w / 2 + n.x * o, p.y + side.y * s * w / 2 + n.y * o, p.z + side.z * s * w / 2 + n.z * o);
    if (i && !t) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } // far away: flat
    if (i && t) for (let k = 0; k < 4; k++) { const a = (i - 1) * 4 + k, d = (i - 1) * 4 + (k + 1) % 4; idx.push(a, a + 4, d, d, a + 4, d + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  b.add(g, m, { w: bones });
}
// Attach a part on the tunic surface, facing outwards.
function mount(b, g, m, ang, y, off, w, extra = [0, 0, 0]) {
  const p = onTorso(ang, y, off), q = onTorso(ang + 0.05, y, off), r = onTorso(ang - 0.05, y, off), yaw = Math.atan2(-(q[2] - r[2]), q[0] - r[0]);
  const mm = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, yaw, 0)); mm.setPosition(...p); // local -Z points outwards
  b.add(g, m, { m: mm, r: extra, w: w ?? (() => torsoW(...p)) }); // small hard parts do not stretch
}

// Skull profile: height from the centre, half width, front depth, back depth
const SKULL = [[0.118, 0.001, 0.001, 0.001], [0.112, 0.032, 0.036, 0.040], [0.090, 0.056, 0.066, 0.074], [0.060, 0.070, 0.082, 0.093], [0.030, 0.0745, 0.0885, 0.098], [0, 0.0735, 0.0885, 0.096], [-0.030, 0.0695, 0.088, 0.083], [-0.055, 0.0635, 0.0875, 0.064], [-0.080, 0.0545, 0.085, 0.044], [-0.100, 0.041, 0.078, 0.028], [-0.112, 0.024, 0.060, 0.015], [-0.118, 0.001, 0.02, 0.001]];
function skull(y) { let i = 0; while (i < SKULL.length - 2 && SKULL[i + 1][0] > y) i++; const a = SKULL[i], b = SKULL[i + 1], t = Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0]))); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t); }
// The people, by head: 0 to 11 are soldiers, the even ones Poles, the odd ones Germans; 12 an old man with a grey beard, 13 to 15 women, 16 to 19 more men (17 sooty, 18 grey).
const HEADS = { 'poland:west': [16, 17, 19, 18, 8, 4], 'poland:rising': [17, 16, 0, 6, 8, 2], 'poland:highland': [16, 17, 19, 18, 8, 4], 'poland:desert': [0, 6, 10, 18, 8, 17], 'germany:italy': [16, 19, 2, 9, 4, 3] }; // the later battles have their own men
const headOf = (side, v) => side === 'civilian' ? CIVIL[v % CIVIL.length].who : HEADS[lookOf(side)] ? HEADS[lookOf(side)][v % MEN] : (v % MEN) * 2 + (side === 'germany' ? 1 : 0);
const SOOTY = [4, 5, 8, 17]; // their photographs carry soot
const toneOf = who => new THREE.Color(MESH.people[who].tone);
const handTone = (who, k) => { const c = toneOf(who), l = c.r * 0.3 + c.g * 0.6 + c.b * 0.1; return c.lerp(new THREE.Color(l, l, l), 0.22).multiplyScalar(k); }; // hands go with the face, a little paler than the neck (sooty and bearded men: the first man's)
export const MEN = 6; // how many different soldiers there are
// What he wears presses his hair flat. Gives the room inside at height y: half width, depth to the front and back, middle.
const helmetRoom = y => { const r = y < 1.70 ? 1 : Math.sqrt(Math.max(0, 1 - ((y - 1.70) / 0.104) ** 2)); return y < 1.668 ? null : [0.0965 * r, 0.116 * r, 0.116 * r, 0.002]; };
const capRoom = y => y < 1.690 ? null : [0.0785 - 0.25 * Math.max(0, y - 1.735), 0.0985, 0.0985, -0.012];
const scarfRoom = y => { if (y < 1.55) return null; const [w, f, k] = skull(Math.max(-0.117, Math.min(0.112, y - 1.643))); return [w + 0.009, f + 0.009, k + 0.009, -0.014]; };
function head(b, who, lo, room) {
  let k = lo ? lightHead(who) : headPart(who); const v0 = b.col.length / 3, i0 = b.idx.length;
  if (room) {
    const p = Float32Array.from(k.p);
    for (let i = 0; i < p.length; i += 3) { const r = room(p[i + 1]); if (!r) continue; const x = p[i], z = p[i + 2] - r[3], l = Math.hypot(x / r[0], z / (z < 0 ? r[1] : r[2])); if (room === scarfRoom) p[i + 1] = Math.min(p[i + 1], 1.745); if (l < 1 || (room === scarfRoom && Math.abs(Math.atan2(x, -z)) < 1.0 && p[i + 1] < 1.715)) continue; p[i] = x / l; p[i + 2] = z / l + r[3]; }
    k = { ...k, p };
  }
  const grown = k; if (!lo && !room) k = MESH.people[who].round ||= rounder(k, (a, c) => k.p[a * 3 + 1] > 1.675 && k.p[c * 3 + 1] > 1.675); // a bare head is seen against the sky
  b.raw(k, mat(0xffffff, 0.56, 0, KIND.skin), { tile: [who % 4, who >> 2], above: room === scarfRoom ? 1.728 : room ? 1.745 : undefined }); // the top is left out under a helmet
  b.face = [v0, b.pos.length / 3, i0, b.idx.length]; b.hair = lo ? null : { k: grown, who, v0, room };
  const e = MESH.people[who].e;
  for (const q of grown.eye) { b.surf[(v0 + q) * 4] = 0.09; const s = 1 - 0.55 * sm(-0.001, 0.0075, grown.p[q * 3 + 1] - e[1]); for (let c = 0; c < 3; c++) b.col[(v0 + q) * 3 + c] *= s; } // wet, in the shadow of the upper lid
  for (const q of grown.mouth) for (let c = 0; c < 3; c++) b.col[(v0 + q) * 3 + c] *= 0.45;
  // the throat, just under the skin, for the places where the head's own neck ends
  const f = who > 12 ? 0.82 : 1; b.add(loft([[1.545, 0.034 * f, 0.036 * f, 0, 0.004], [1.525, 0.050 * f, 0.050 * f, 0, 0.006], [1.505, 0.058 * f, 0.055 * f, 0, 0.008], [1.470, 0.070, 0.064, 0, 0.008]], lo ? 8 : 24), { ...mat(0xffffff, 0.6, 0, KIND.skin), c: toneOf(who) }, { w: () => [[3, 0.6], [4, 0.4]] });
}
// Bones of the face, on the head: only the close version uses them. After the 17 of the body comes the gun.
export const FACE = { jaw: 18, lids: 19, brows: 20, eyeL: 21, eyeR: 22 };
export function facePivots(side, v) { const e = MESH.people[headOf(side, v)].e; return [[0, e[1] - 0.024, e[2] + 0.068], [0, e[1], e[2]], [0, e[1] + 0.02, e[2]], e, [-e[0], e[1], e[2]]]; }

function helmet(b, side, K, lo) {
  const seg = lo ? 20 : 64, pos = [], idx = [], ger = side === 'germany' && !K.round, rows = lo ? 8 : 20, P = (x, y, z) => pos.push(x, y, z);
  // dome that turns into a skirt: rim height and flare depend on the angle around the head
  for (let j = 0; j <= rows; j++) for (let i = 0; i < seg; i++) {
    const a = i / seg * Math.PI * 2, x = Math.sin(a), z = -Math.cos(a), t = j / rows, front = Math.max(0, -z), back = Math.max(0, z), sideK = Math.abs(x);
    const rim = K.brim ? 1.712 : ger ? 1.683 - 0.052 * sm(0.55, 0.0, front) * 1 - 0.022 * back : 1.690 - 0.030 * sm(0.75, 0, front) - 0.012 * back;
    const flare = K.brim ? 0.034 + 0.008 * front ** 2 : ger ? 0.013 + 0.018 * front ** 3 + 0.030 * back ** 2 + 0.006 * sideK : 0.010 + 0.030 * front ** 4 + 0.010 * back ** 2 + 0.010 * sideK;
    const top = 1.806 + (ger ? 0 : 0.006), shoulder = K.brim ? 1.722 : 1.70, dome = Math.min(1, t / 0.68), th = dome * Math.PI / 2;
    let r = Math.sin(th) ** (ger ? 0.90 : 0.96), y = shoulder + (top - shoulder) * Math.cos(th) ** (ger ? 0.94 : 1); const fl = Math.max(0, (t - 0.66) / 0.34);
    if (t > 0.68) y = shoulder + (rim - shoulder) * fl;
    P(x * (0.101 * r + flare * fl ** (ger ? 1.7 : 1.4)), y, z * (0.122 * r + flare * fl ** (ger ? 1.7 : 1.4)) + 0.002);
  }
  // rolled edge and inside
  for (let k = 0; k < 3; k++) for (let i = 0; i < seg; i++) { // under the rim and up into the shell, always inside it, however wide the rim is
    const q = (rows * seg + i) * 3, [px, py, pz] = [pos[q], pos[q + 1], pos[q + 2]], l = Math.hypot(px, pz), a = i / seg * Math.PI * 2, dx = Math.sin(a) * 0.101, dz = -Math.cos(a) * 0.122 + 0.002, up = Math.max(0, (K.brim ? 1.722 : 1.70) - py);
    if (!k) P(px * (1 - 0.004 / l), py - 0.004, pz * (1 - 0.004 / l)); else if (k === 1) P(px + (dx - px) * 0.9, py + up * 0.75 - 0.003, pz + (dz - pz) * 0.9); else P(dx * 0.93, py + up + 0.022, dz * 0.93);
  }
  for (let j = 0; j < rows + 3; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, c = j * seg + (i + 1) % seg; idx.push(a, c, a + seg, c, c + seg, a + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // make sure faces point outwards
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  const v0 = b.pos.length / 3; b.add(g, K.helmet, { w: 4 }); for (let j = 0; j < rows + 4; j++) for (let i = 0; i < seg; i++) b.map[(v0 + j * seg + i) * 2 + 1] = Math.max(0, 1 - Math.abs(rows + 0.5 - j) / (lo ? 1.5 : 3)); // how close to the edge: there the paint wears off
  b.open = [v0, v0 + (rows - 1) * seg]; // the dome lies open to the sky
  if (K.comb) b.add(ball(1, lo ? 8 : 20, lo ? 5 : 10), K.helmet, { p: [0, 1.789, 0.006], s: [0.011, 0.034, 0.088], w: 4 }); // the ridge along a French helmet
  if (lo) return;
  for (const s of [-1, 1]) b.add(tube([[s * 0.091, 1.716, -0.012], [s * 0.0785, 1.665, -0.030], [s * 0.0715, 1.615, -0.036], [s * 0.051, 1.562, -0.048], [0, 1.538, -0.066]], 0.0028, 16, 5), K.leather, { s: [1, 1, 1], w: 4 });
  if (ger) {
    // air holes with their rims, and the three rivets of the lining
    for (const s of [-1, 1]) { b.add(torus(0.0040, 0.0013, 6, 14), K.helmet, { p: [s * 0.1030, 1.716, -0.014], r: [0, Math.PI / 2, 0], w: 4 }); b.add(ball(0.0032, 8, 4), mat(0x0c0c0c, 0.9), { p: [s * 0.1015, 1.716, -0.014], s: [0.5, 1, 1], w: 4 }); }
    for (const [x, y, z] of [[-0.079, 1.703, -0.083], [0.079, 1.703, -0.083], [0, 1.706, 0.1275]]) b.add(ball(0.0042, 8, 5), K.helmet, { p: [x, y, z], s: z > 0 ? [1, 1, 0.45] : [0.7, 1, 0.7], w: 4 });
    // tricolour shield decal, right side
    const m = new THREE.Matrix4().makeRotationY(Math.PI / 2 + 0.06); m.setPosition(0.1025, 1.712, 0.022);
    for (const [c, y0, y1] of [[0x141414, 0.006, 0.017], [0xd8d6cc, -0.004, 0.006], [0x8e1f1c, -0.015, -0.004]]) b.add(plate([[-0.012, y1], [-0.012, y0], [0.012 * (y0 < -0.01 ? 0 : 1), y0], [0.012, y1]].map(([x, y]) => [y0 < -0.01 && y === y0 ? 0 : x, y]), 0.002), mat(c, 0.6), { m, w: 4 });
  }
}

// The end of the left sleeve, turned in and running a little way back up the wrist: cloth has a thickness and an inside.
let cuffs = null;
function cuff() {
  if (cuffs) return cuffs; const S = part('sleeve'), wr = V3(J.wr), ax = V3(J.el).sub(wr).normalize(), v = new THREE.Vector3(), rim = new Map();
  let low = 1; const along = i => v.fromArray(S.p, i * 3).sub(wr).dot(ax); for (let i = 0; i < S.count; i++) low = Math.min(low, along(i));
  const x = new THREE.Vector3(0, 0, 1).cross(ax).normalize(), y = new THREE.Vector3().crossVectors(ax, x), mid = new THREE.Vector3(); let n = 0;
  for (let i = 0; i < S.count; i++) if (along(i) < low + 0.0015) { const q = v.fromArray(S.p, i * 3).clone(); rim.set(q.toArray().map(c => c.toFixed(4)).join(), q); } for (const q of rim.values()) { mid.add(q); n++; } mid.divideScalar(n);
  const ring = [...rim.values()].map(q => q.sub(mid)).sort((a, b) => Math.atan2(a.dot(y), a.dot(x)) - Math.atan2(b.dot(y), b.dot(x))), k = { p: [], n: [], u: [], j: [], w: [], i: [] };
  const rows = [[0, 0, 0.7, -0.7], [0.0016, -0.0018, 0, -1], [0.0040, 0.0005, -0.8, -0.6], [0.0080, 0.014, -0.9, -0.4], [0.0200, 0.034, -0.7, -0.7]]; // closing on the wrist; inwards, up the arm, and which way it faces: out, up
  for (const [inn, up, out, a] of rows) for (const q of ring) { const r = q.length(), d = q.clone().divideScalar(r); k.p.push(...mid.clone().addScaledVector(d, r - inn).addScaledVector(ax, up).toArray()); k.n.push(...d.multiplyScalar(out).addScaledVector(ax, a).normalize().toArray()); k.u.push(0, 0); k.j.push(6, 0, 0, 0); k.w.push(1, 0, 0, 0); }
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < n; c++) { const d = (c + 1) % n, A = r * n + c, B = r * n + d, C = A + n, D = B + n; k.i.push(A, C, B, B, C, D); }
  k.count = k.p.length / 3; return (cuffs = k);
}
export function arm(b, s, K, skin, lo, side, bare) {
  const o = { flip: s > 0, bones: s > 0 ? toRight : undefined, plain: false }, chest = 2;
  const from = b.pos.length / 3; b.raw(part(lo ? 'sleeve_lo' : 'sleeve'), K.tunic, o);
  if (K.band && s < 0) { // the armband of the Home Army, white over red, on the left upper arm
    const el = V3(J.el), axis = V3(J.sh).sub(el), l = axis.lengthSq(), p = new THREE.Vector3();
    for (let i = from; i < b.pos.length / 3; i++) { const t = p.fromArray(b.pos, i * 3).sub(el).dot(axis) / l, c = t > 0.5 && t < 0.7 ? [0.62, 0.6, 0.56] : t > 0.3 && t <= 0.5 ? [0.5, 0.03, 0.04] : null; if (c) for (let k = 0; k < 3; k++) b.col[i * 3 + k] = c[k]; }
  }
  if (!lo) b.raw(cuff(), { ...K.tunic, c: K.tunic.c.clone().multiplyScalar(0.8) }, { ...o, plain: true });
  if (bare) b.raw(handPart(true), mat(0xffffff, 0.6, 0, KIND.skin), o); // painted
  else b.raw(lo ? part('hand_lo') : handPart(), { ...skin, c: side === 'civilian' ? skin.c.clone().multiply(new THREE.Color(0.60, 0.545, 0.52)) : skin.c.clone().multiplyScalar(0.72) }, lo ? { ...o, plain: true } : { ...o, u: x => x + 2 }); // + 2: the picture of the hand, not of a face
  if (lo || bare || side === 'civilian') return;
  // shoulder strap
  ribbon(b, [[s * 1.62, 1.452], [s * 1.60, 1.470], [s * 1.57, 1.485], [s * 1.55, 1.492]], 0.044, 0.003, side === 'germany' ? K.collar : K.tunic, 0.007, 8, () => [[chest, 1]]);
}

// A boot or shoe, pointing along -Z. Stations from heel to toe: z, half the width, height of the top.
const LAST = [[0.081, 0.012, 0.062], [0.076, 0.024, 0.084], [0.060, 0.0335, 0.100], [0.030, 0.0365, 0.110], [-0.005, 0.0365, 0.112], [-0.035, 0.0375, 0.099], [-0.062, 0.0400, 0.084], [-0.090, 0.0440, 0.071], [-0.118, 0.0475, 0.0615], [-0.1335, 0.0480, 0.0580], [-0.1365, 0.0490, 0.0592], [-0.160, 0.0455, 0.0565], [-0.180, 0.0365, 0.0505], [-0.193, 0.0240, 0.0430], [-0.199, 0.0100, 0.0350]];
const SOLE = [[0.088, 0.016], [0.080, 0.031], [0.060, 0.0405], [0.022, 0.0410], [0.0215, 0.0410], [-0.020, 0.0385], [-0.060, 0.0430], [-0.105, 0.0520], [-0.140, 0.0525], [-0.170, 0.0470], [-0.192, 0.0340], [-0.204, 0.0170]];
function foot(b, x, s, bone, K, lo, laced) {
  const turn = (z) => x - s * 0.007 * sm(-0.05, -0.17, z), thin = K.skirt ? 0.88 : 1, w = { w: bone }, pick = (a, ...n) => (lo ? n.map(i => a[i]) : a);
  const over = pick(LAST, 1, 3, 5, 8, 12, 14), n = lo ? 5 : 13, pos = [], idx = [], base = 0.0235;
  for (const [z, half, top] of over) for (let i = 0; i < n; i++) {
    const t = i / (n - 1) * Math.PI, c = Math.cos(t), side = Math.sin(t), high = K.skirt ? Math.min(top, 0.078) : top, crease = lo ? 0 : 0.0016 * Math.sin((z + 0.094) * 420) * sm(0.030, 0.012, Math.abs(z + 0.092)) * side;
    pos.push(turn(z) + Math.sign(c) * Math.abs(c) ** 0.72 * half * thin * (1 + 0.05 * side), base - 0.004 + (high - base + 0.004) * side ** (z < -0.05 ? 0.80 : 0.92) + crease, z);
  }
  for (let r = 0; r < over.length - 1; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i, c = a + n; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const last = (over.length - 1) * n; for (let i = 1; i < n - 1; i++) { idx.push(last, last + i + 1, last + i); idx.push(0, i, i + 1); }
  b.add(fromArrays(pos, idx), K.boot, w);
  // sole: a welt that stands out all round, a heel, and a hollow in between
  const under = pick(SOLE, 0, 2, 3, 4, 6, 8, 11), ring = lo ? 6 : 10, heel = K.skirt ? 0.004 : 0;
  const slab = (list, top, low, wide) => b.add(loft(list.map(([z, half]) => { const l = low(z), t = top(z); return [z, (half + wide) * thin, (t - l) / 2, turn(z), (t + l) / 2, 7]; }), ring, 'z'), mat(0x15110e, 0.85), w);
  slab(under, () => 0.0205, (z) => (z > 0.0216 ? 0.012 : 0.0025 + 0.0095 * sm(-0.085, -0.02, z)), 0);
  slab(under.filter(([z]) => z > 0.0216), () => 0.0125, () => 0.0005 - heel, -0.0015);
  if (lo) return;
  b.add(loft(under.map(([z, half]) => [z, (half + 0.0008) * thin, 0.0022, turn(z), 0.0222, 7]), ring, 'z'), { ...K.boot, c: K.boot.c.clone().multiplyScalar(0.7) }, w);
  if (!laced) return;
  // tongue, facings with their eyelets, laces crossed over them and tied
  const top = (z) => { for (let i = 1; i < LAST.length; i++) if (z >= LAST[i][0]) { const [a, , p] = LAST[i - 1], [c, , q] = LAST[i]; return p + (q - p) * (a - z) / (a - c); } return 0.04; }, lace = mat(0x15100c, 0.85), at = (side, k) => { const z = -0.026 - k * 0.0135; return [x + side * (0.0125 + k * 0.0007), top(z) - 0.0010, z]; };
  for (let k = 0; k < 5; k++) for (const side of [-1, 1]) {
    const p = at(side, k), q = at(-side, k + 1); b.add(ball(0.0030, 6, 4), mat(0x2b2119, 0.5, 0.4), { p, s: [1, 0.6, 1], ...w });
    if (k < 4) b.add(tube([p, [x, (p[1] + q[1]) / 2 + 0.0042, (p[2] + q[2]) / 2], q], 0.0014, 4, 4), lace, w);
  }
  const [, ty, tz] = at(0, 0); for (const side of [-1, 1]) { b.add(tube([[x, ty + 0.004, tz], [x + side * 0.015, ty + 0.007, tz - 0.004], [x + side * 0.021, ty - 0.004, tz - 0.013], [x + side * 0.009, ty + 0.002, tz - 0.008], [x, ty + 0.004, tz]], 0.0013, 8, 4), lace, w); }
}

function leg(b, s, K, side, lo) {
  const x = s * HX, [th, sh, ft] = s < 0 ? [11, 12, 13] : [14, 15, 16], seg = lo ? 8 : 18, ger = side === 'germany';
  const w = (_, y) => y > 0.7 ? two(th, 0, sm(0.88, 0.99, y) * 0.6) : y > 0.4 ? two(sh, th, sm(KY - 0.05, KY + 0.05, y)) : two(ft, sh, sm(0.075, 0.12, y));
  if (!K.skirt) b.raw(part(lo ? 'leg_lo' : 'leg'), K.trousers, { above: 0.85, cut: ger || K.tall ? 0.392 : 0, flip: s > 0, bones: s > 0 ? toRight : undefined }); const v0 = b.pos.length / 3;
  const zc = HZ + 0.008;
  if (K.skirt) b.add(loft([[0.62, 0.066, 0.072, x, HZ], [0.48, 0.052, 0.058, x, zc], [0.40, 0.052, 0.060, x, zc], [0.32, 0.050, 0.060, x, zc], [0.2, 0.036, 0.042, x, zc], [0.10, 0.031, 0.037, x, zc], [0.06, 0.034, 0.045, x, zc]], seg), K.stocking, { w });
  else if (side === 'civilian' || K.long) { // wide trousers with a pressed crease, turned up at the hem
    const rings = lo ? [[0.56, 0.062, 0.070], [0.47, 0.076, 0.084], [0.2, 0.070, 0.081], [0.075, 0.070, 0.084]] : [[0.585, 0.058, 0.066], [0.55, 0.070, 0.078], [0.50, 0.0765, 0.0845], [0.44, 0.0765, 0.0850], [0.36, 0.0735, 0.0830], [0.28, 0.0715, 0.0815], [0.20, 0.0700, 0.0805], [0.15, 0.0705, 0.0820], [0.118, 0.0720, 0.0850], [0.1165, 0.0755, 0.0885], [0.078, 0.0755, 0.0890], [0.074, 0.0735, 0.0870], [0.080, 0.0690, 0.0820]];
    b.add(loft(rings.map(([y, a, c]) => [y, a, c, x, zc + (y < 0.13 ? 0.004 : 0)]), lo ? 8 : 36, 'y', lo ? undefined : (an, y) => 1 + 0.030 * Math.abs(Math.cos(an)) ** 14 + 0.022 * Math.sin(an * 3 + y * 31) * sm(0.34, 0.14, y) + 0.012 * Math.sin(an * 5 - y * 50) * sm(0.60, 0.45, y)), K.trousers, { w });
  }
  else if (ger || K.tall) b.add(loft((lo ? [[0.385, 0.071, 0.078], [0.2, 0.052, 0.058], [0.08, 0.044, 0.056]] : [[0.386, 0.074, 0.083], [0.390, 0.0800, 0.0890], [0.384, 0.0815, 0.0905], [0.370, 0.0795, 0.0885], [0.33, 0.0745, 0.0840], [0.30, 0.0720, 0.0815], [0.26, 0.0670, 0.0760], [0.225, 0.0610, 0.0690], [0.195, 0.0555, 0.0625], [0.170, 0.0520, 0.0590], [0.150, 0.0500, 0.0575], [0.132, 0.0485, 0.0570], [0.115, 0.0470, 0.0570], [0.098, 0.0445, 0.0575], [0.080, 0.0415, 0.0580], [0.062, 0.038, 0.0560]]).map(([y, a, c]) => [y, a, c + 0.005 * sm(0.30, 0.37, y), x, zc + 0.007 * sm(0.28, 0.37, y)]), seg, 'y', lo ? undefined : (an, y) => 1 + (0.030 * Math.sin(y * 210 + Math.sin(an) * 2.2 + s) + 0.015 * Math.sin(an * 3 + y * 90)) * sm(0.075, 0.12, y) * sm(0.25, 0.17, y)), K.boot, { w }); // creased where the ankle bends
  else {
    const rings = []; const n = lo ? 3 : 26; for (let i = 0; i <= n; i++) { const t = i / n, y = 0.405 - t * 0.265, cal = 0.047 + 0.0155 * Math.sin(Math.min(1, (1 - t) * 1.25) * Math.PI * 0.62), r = lo ? 0 : (i % 3 === 0 ? 0.0022 : i % 3 === 1 ? 0.0008 : -0.0012) - (lo ? 0 : 0.020 * sm(0.350, 0.385, y)); rings.push([y, cal + r, cal * 1.12 + r, x, zc]); }
    b.add(loft(rings, seg), K.wrap, { w }); b.add(loft([[0.165, 0.044, 0.051, x, zc], [0.12, 0.0450, 0.0560, x, zc], [0.095, 0.0435, 0.0580, x, zc], [0.062, 0.038, 0.0560, x, zc]], seg), K.boot, { w });
  }
  foot(b, x, s, ft, K, lo, !ger && !K.skirt && !K.tall);
  b.move(TO_BIND, v0);
}

// Frame on the fall of the collar: x along it, z outwards. t from the fold (0) to the edge (1).
function collarAt(a, t) {
  const P = collarPoint, e = 0.04, r = 3 + t * 2, x = P(a - e, r).sub(P(a + e, r)).normalize(), y = P(a, 3.4).sub(P(a, 5)).normalize(), z = new THREE.Vector3().crossVectors(x, y).normalize(), p = P(a, r); y.crossVectors(z, x);
  if (z.z * -Math.cos(a) + z.x * Math.sin(a) < 0) { x.negate(); z.negate(); }
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p.addScaledVector(z, 0.0015));
}
function collarPoint(a, row) {
  const k = part('torso'), n = TC - 1, c = new THREE.Vector3(); for (let i = 0; i < n; i++) c.addScaledVector(new THREE.Vector3().fromArray(k.p, ((TR - 1) * TC + i) * 3), 1 / n);
  a = Math.atan2(Math.sin(a), Math.cos(a)); const u = ((a / (Math.PI * 2)) % 1 + 1) % 1 * n, i = Math.floor(u) % n, get = (r, j) => new THREE.Vector3().fromArray(k.p, ((TR - 1) * TC + (j % n)) * 3);
  const p = get(0, i).lerp(get(0, i + 1), u - Math.floor(u)), aa = Math.abs(a), front = Math.max(0, Math.cos(a)), out = new THREE.Vector3(p.x - c.x, 0, p.z - c.z).normalize(), tip = Math.exp(-(((aa - 0.30) / 0.22) ** 2));
  const T = [[-0.012, 0.002], [0.036, -0.007], [0.042, -0.003], [0.037, 0.003], [0.014, 0.010], [-0.009, 0.013]], q = Math.min(4, Math.floor(row)), f = row - q, up = T[q][0] * (1 - f) + T[q + 1][0] * f, o = T[q][1] * (1 - f) + T[q + 1][1] * f;
  const low = Math.max(0, row - 3) / 2, y = up * (1 - 0.25 * front ** 3) + low * (front ** 60 * 0.030 - (aa > 0.05 ? tip * 0.020 : 0));
  p.addScaledVector(out, o + low * tip * 0.004 - 0.0095 * Math.min(1, row) * (1 - 0.7 * low)); // drawn in to the neck
  p.y += y; return p;
}
// Stand-and-fall collar grown from the neck edge of the tunic.
function collar(b, K, lo) {
  const n = lo ? 14 : 56, pos = [], idx = [], R = lo ? [0, 2.4, 3.6, 5] : [0, 1, 1.5, 2, 2.5, 3, 3.7, 4.4, 5], rows = R.length;
  for (const r of R) for (let i = 0; i <= n; i++) pos.push(...collarPoint(i / n * Math.PI * 2, r).toArray());
  for (let r = 0; r < rows - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const q = (rows - 1) * (n + 1) + Math.round(n / 4); if (g.attributes.normal.getX(q) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  b.add(g, K.collar, { w: 3 });
  if (!lo) neckband(b, K);
}
// The turned-down collar of a jacket: round the back of the neck and down to the lapels.
function jacketCollar(b, m) {
  const n = 36, R = [0.6, 1.4, 2, 2.6, 3.2, 4, 4.8, 5.4], pos = [], idx = [], open = 0.62;
  for (const r of R) for (let i = 0; i <= n; i++) { const a = open + (Math.PI * 2 - open * 2) * i / n, p = collarPoint(a, Math.min(5, r)), out = 1.02 + 0.03 * sm(1.4, 5, r), end = sm(0.10, 0, Math.min(i, n - i) / n); pos.push(p.x * out, p.y - 0.006 - 0.010 * sm(2.6, 5.4, r) - end * 0.012, 0.010 + (p.z - 0.010) * out); }
  for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getZ(5 * (n + 1) + n / 2) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  b.add(g, m, { w: 3 });
}
// The band of the shirt fills the room between the collar and the neck, so nobody looks down into a hollow coat.
function neckband(b, K) {
  const n = 44, pos = [], idx = [], slim = K.slim ? 0.80 : 1;
  for (let r = 0; r < 6; r++) for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, wall = collarPoint(a, 0.75), back = 0.5 - 0.5 * Math.cos(a), top = wall.y + 0.020 - 0.008 * back, neck = new THREE.Vector3(Math.sin(a) * 0.0665 * slim, top, -Math.cos(a) * 0.0605 * slim + 0.001 - (1 - slim) * 0.02);
    const [t, up, inn] = [[-0.10, -0.034, 0], [0.35, -0.006, 0], [0.75, -0.002, 0], [0.92, 0.0015, 0], [1, -0.0005, 0], [1, -0.012, 0.004]][r], q = wall.clone().lerp(neck, t); q.y = top + up + 0.0008 * Math.sin(a * 9 + r) * t; q.x -= Math.sin(a) * inn; q.z += Math.cos(a) * inn; pos.push(q.x, q.y, q.z);
  }
  for (let r = 0; r < 5; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(2 * (n + 1) + 5) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  b.add(g, K.shirt || mat(0x7b7c6a, 0.95, 0, KIND.cloth), { w: 3 });
}

function torso(b, side, K, v, lo) {
  const ger = side === 'germany', seg = lo ? 12 : 32;
  b.raw(part(lo ? 'torso_lo' : 'torso'), K.tunic, { w: hang });
  { // belt pulled tight round the tunic
    const pos = [], idx = [], n = lo ? 12 : 40, prof = [[1.024, 0.001], [1.025, 0.006], [1.068, 0.006], [1.069, 0.001]];
    for (const [y, o] of prof) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; let r = 0; for (const yy of [1.026, 1.046, 1.067]) { const q = onTorso(a, yy, o); r = Math.max(r, Math.hypot(q[0], q[2])); } pos.push(Math.sin(a) * r, y, -Math.cos(a) * r); }
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = j * n + i, c = j * n + (i + 1) % n; idx.push(a, c, a + n, c, c + n, a + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getZ(n * 2) > 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
    b.add(g, K.leather, { w: 0 });
  }
  if (lo) { collar(b, K, true); for (const s of [-1, 1]) ribbon(b, [[s * 0.72, 1.07], [s * 0.67, 1.32], [s * 1.10, 1.462], [s * 1.60, 1.49], [s * 2.3, 1.44], [Math.PI * s * 0.985, 1.24]], 0.034, 0, K.leather, 0.014, 9); }
  // ammunition pouches
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = s * (0.42 + i * 0.30);
    if (lo) { if (i === 1) mount(b, crate(true, 0.17, 0.085, 0.04), K.leather, a, 1.035, 0.02); if (!i && s > 0) mount(b, crate(true, 0.06, 0.045, 0.02), K.metal, 0, 1.05, 0.004, 0); continue; }
    if (ger) { mount(b, box(0.056, 0.078, 0.034, 0.006), K.leather, a, 1.035, 0.024, 0); mount(b, box(0.058, 0.034, 0.038, 0.006), K.leather, a, 1.062, 0.025, 0); mount(b, box(0.012, 0.045, 0.006, 0.002), K.leather, a, 1.03, 0.045, 0); mount(b, ball(0.004, 6, 4), K.metal, a, 1.013, 0.048, 0); }
    else { mount(b, box(0.058, 0.092, 0.036, 0.010), K.leather, a, 1.025, 0.024, 0); mount(b, box(0.060, 0.050, 0.040, 0.010), K.leather, a, 1.052, 0.026, 0); mount(b, ball(0.005, 6, 4), K.metal, a, 1.028, 0.048, 0); }
  }
  // shoulder straps meeting at the back
  if (!lo) for (const s of [-1, 1]) {
    ribbon(b, [[s * 0.72, 1.06], [s * 0.70, 1.2], [s * 0.66, 1.33], [s * 0.80, 1.42], [s * 1.15, 1.468], [s * 1.57, 1.487], [s * 2.05, 1.478], [s * 2.45, 1.42], [s * 2.75, 1.34], [Math.PI * s * 0.985, 1.24]], 0.030, 0.0028, K.leather, 0.0105, 34);
    mount(b, torus(0.012, 0.0025, 5, 12), K.metal, s * 0.75, 1.27, 0.014);
  }
  if (!lo) ribbon(b, [[Math.PI, 1.25], [Math.PI, 1.16], [Math.PI, 1.06]], 0.032, 0.0025, K.leather, 0.004, 6);
  // buckle, buttons, placket, pockets
  if (!lo) {
    mount(b, box(0.062, 0.048, 0.006, 0.002), K.metal, 0, 1.05, 0.011, 0); if (ger) mount(b, torus(0.014, 0.0018, 5, 16), K.metal, 0, 1.05, 0.015, 0); else mount(b, box(0.036, 0.024, 0.008, 0.002), K.leather, 0, 1.05, 0.012, 0);
    for (let i = 0; i < 6; i++) mount(b, ball(0.0085, 8, 5), K.metal, angleAt(0.008, 0.90 + i * 0.1), 0.90 + i * 0.1 + (i > 1 ? 0.02 : 0), 0.004);
    for (const s of [-1, 1]) {
      for (const [y, h, w, a] of [[1.275, 0.135, 0, 0.112], [0.885, 0.165, 0, 0.128]]) { mount(b, ball(0.0075, 7, 5), K.metal, angleAt(s * a, y + h / 2 - 0.03), y + h / 2 - 0.03, 0.005); }
    }
    if (ger) { // breast badge kept to a plain eagle outline
      const m = new THREE.Matrix4().makeRotationY(Math.PI - 0.42); m.setPosition(...onTorso(0.62, 1.365, 0.004)); b.add(plate([[-0.036, 0.010], [-0.008, 0.006], [0, 0.013], [0.008, 0.006], [0.036, 0.010], [0.028, 0.000], [0.009, -0.004], [0.004, -0.014], [-0.004, -0.014], [-0.009, -0.004], [-0.028, 0.0]], 0.002), mat(0xaeb0a6, 0.8, 0, C), { m, w: torsoW });
    }
    collar(b, K);
    if (ger && v === 5) b.add(tressLine(), mat(0xb9bbb4, 0.6, 0.25), { w: 3 });
    for (const s of [-1, 1]) { // collar patches, lying on the folded collar
      const m = collarAt(s * 0.44, 0.45), put = (g, k, x, y, z) => b.add(g, k, { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)), w: 3 });
      if (ger) { put(box(0.040, 0.021, 0.002, 0.0006), K.collar, 0, 0, 0.001); for (const y of [-0.005, 0.005]) put(box(0.034, 0.0055, 0.0016, 0.0005), mat(0x8f948b, 0.85, 0, C), 0, y, 0.0022); }
      else if (!K.legs && !K.brim) { put(plate([[-0.019, -0.011], [0.019, -0.011], [0.019, 0.011], [-0.019, 0.011]], 0.0016), K.piping, 0, 0, 0); for (let i = 0; i < 4; i++) b.add(box(0.011, 0.0026, 0.0012, 0.0004), mat(0xb5b5ac, 0.55, 0.2), { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(-0.012 + i * 0.008, 0, 0.0022)).multiply(new THREE.Matrix4().makeRotationZ(i % 2 ? 0.8 : -0.8)), w: 3 }); }
    }
  }
  // back equipment

  if (ger) {
    const tin = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 0.12, 1.15)); tin.setPosition(-0.075, 0.975, 0.172); // gas mask tin
    b.add(cylY(0.048, 0.048, 0.235, lo ? 8 : 20), K.canister, { m: tin, w: 0 });
    if (!lo) { for (let i = 0; i < 5; i++) b.add(torus(0.048, 0.0022, 5, 20), K.canister, { m: tin, p: [0, -0.07 + i * 0.034, 0], r: [Math.PI / 2, 0, 0], w: 0 }); b.add(cylY(0.051, 0.051, 0.03, 20), K.canister, { m: tin, p: [0, 0.112, 0], w: 0 }); }
    b.add(lo ? crate(lo, 0.21, 0.19, 0.055) : sack(0.21, 0.195, 0.058, 1), K.pack, { p: [0.105, 0.93, 0.165], r: [0, 0.42, 0], w: 0 }); // bread bag
    if (!lo) { b.add(sack(0.21, 0.195, 0.058, 1, 0.38, 1, 0.005), K.pack, { p: [0.106, 0.931, 0.166], r: [0, 0.42, 0], w: 0 }); b.add(ball(0.062, 14, 10), mat(0x5a4632, 0.95, 0, C), { p: [0.135, 0.925, 0.215], s: [1, 1.35, 0.6], r: [0, 0.5, 0], w: 0 }); b.add(cylY(0.026, 0.022, 0.05, 12), mat(0x1c1c1c, 0.5, 0.2), { p: [0.135, 1.015, 0.215], w: 0 });
      b.add(box(0.12, 0.17, 0.02, 0.006), K.leather, { p: [-0.185, 0.90, 0.045], r: [0, 1.4, 0], w: 0 }); b.add(cylY(0.013, 0.015, 0.30, 10), mat(0x6b5a44, 0.8, 0, KIND.wood), { p: [-0.205, 0.80, 0.05], r: [0.05, 0, 0], w: (x, y) => two(11, 0, sm(0.7, 0.92, y)) }); // spade
      b.add(cylY(0.008, 0.012, 0.29, 8), K.leather, { p: [-0.20, 0.87, -0.015], r: [0.12, 0, 0], w: (x, y) => two(11, 0, sm(0.75, 0.95, y)) }); }
    if (v === 1 || v === 4) { b.add(lo ? cylY(0.055, 0.055, 0.34, 8) : blanketRoll(0.34, 0.060, [-0.1, 0.1]), v === 4 ? mat(0x9d957f, 0.95, 0, KIND.camo) : mat(0x4d4f47, 0.95, 0, C), { p: [0, 1.30, 0.175], r: [0, 0, Math.PI / 2], w: 2 }); if (!lo) for (const x of [-0.1, 0.1]) b.add(torus(0.051, 0.005, 5, 18), K.leather, { p: [x, 1.30, 0.175], r: [0, Math.PI / 2, 0], w: 2 }); }
  } else {
    b.add(lo ? crate(lo, 0.30, 0.31, 0.12) : sack(0.30, 0.32, 0.112, 4), K.pack, { p: [0, 1.265, 0.177], w: 2 }); // pack with rolled blanket
    if (!lo) { b.add(sack(0.30, 0.32, 0.112, 4, 0.40, 1, 0.006), K.pack, { p: [0, 1.266, 0.178], w: 2 }); for (const x of [-0.08, 0.08]) { b.add(box(0.020, 0.29, 0.008, 0.002), K.leather, { p: [x, 1.27, 0.259], w: 2 }); b.add(box(0.026, 0.02, 0.012, 0.003), K.metal, { p: [x, 1.19, 0.262], w: 2 }); } }
    const roll = tube([[-0.178, 1.13, 0.182], [-0.183, 1.30, 0.182], [-0.165, 1.425, 0.182], [-0.09, 1.462, 0.182], [0.09, 1.462, 0.182], [0.165, 1.425, 0.182], [0.183, 1.30, 0.182], [0.178, 1.13, 0.182]], 0.042, lo ? 10 : 34, lo ? 5 : 12); b.add(roll, K.blanket, { w: 2 });
    if (!lo) for (const x of [-1, 1]) for (const y of [1.18, 1.34]) b.add(torus(0.043, 0.004, 5, 16), K.leather, { p: [x * 0.182, y, 0.182], r: [Math.PI / 2, 0, 0], w: 2 });
    b.add(lo ? crate(lo, 0.19, 0.19, 0.075) : sack(0.185, 0.19, 0.072, 2), K.canister, { p: [-0.185, 0.92, 0.075], r: [0, 1.2, 0], w: 0 }); // gas mask bag
    b.add(lo ? crate(lo, 0.19, 0.17, 0.055) : sack(0.19, 0.175, 0.055, 3), K.pack, { p: [0.165, 0.93, 0.115], r: [0, 0.95, 0], w: 0 }); // bread bag
    if (!lo) { b.add(sack(0.185, 0.19, 0.072, 2, 0.55, 1, 0.005), K.canister, { p: [-0.186, 0.921, 0.076], r: [0, 1.2, 0], w: 0 }); b.add(sack(0.19, 0.175, 0.055, 3, 0.48, 1, 0.005), K.pack, { p: [0.166, 0.931, 0.116], r: [0, 0.95, 0], w: 0 }); ribbon(b, [[0.95, 1.44], [0.35, 1.33], [-0.3, 1.18], [-1.1, 1.0]], 0.026, 0.0022, K.pack, 0.009, 18);
      b.add(cylY(0.013, 0.015, 0.27, 10), mat(0x6b5a44, 0.8, 0, KIND.wood), { p: [0.20, 0.83, 0.02], r: [0.05, 0, 0], w: (x, y) => two(14, 0, sm(0.72, 0.92, y)) }); }
  }
}

// Silver braid along the edge of a sergeant's collar.
function tressLine() { const p = []; for (let i = 0; i <= 40; i++) { const a = 0.05 + (Math.PI * 2 - 0.10) * i / 40, q = collarPoint(a, 4.75), c = collarPoint(a, 3.5); p.push([q.x + (q.x - c.x) * 0.05, q.y, q.z + (q.z - c.z) * 0.05]); } return tube(p, 0.0030, 60, 4); }
const CAPS = (v) => v === 3; // these men wear a cloth cap instead of the helmet
function cap(b, side, K, lo) {
  const seg = lo ? 10 : 44, m = new THREE.Matrix4().makeTranslation(0, 1.70, 0).multiply(new THREE.Matrix4().makeRotationZ(side === 'germany' ? -0.10 : 0)).multiply(new THREE.Matrix4().makeTranslation(0, -1.70, 0)), o = { m, w: 4 };
  if (side === 'germany') { // folding side cap
    b.add(loft([[1.700, 0.0800, 0.1010, 0, -0.012], [1.735, 0.0800, 0.1030, 0, -0.012], [1.752, 0.071, 0.1040, 0, -0.012], [1.766, 0.057, 0.1035, 0, -0.012], [1.777, 0.040, 0.1010, 0, -0.012], [1.784, 0.022, 0.0960, 0, -0.012], [1.786, 0.012, 0.0800, 0, -0.012], [1.781, 0.003, 0.0700, 0, -0.012]], seg), K.tunic, o);
    b.add(loft([[1.697, 0.0835, 0.1045, 0, -0.012], [1.733, 0.0838, 0.1070, 0, -0.012]], seg, 'y', (an) => 1 - 0.02 * Math.cos(an * 2)), K.trousers, o);
    if (!lo) for (const [c, r] of [[0x8e1f1c, 0.0030], [0xd8d6cc, 0.0058], [0x141414, 0.0085]]) b.add(ball(r, 10, 6), mat(c, 0.6), { m, p: [0, 1.716, -0.1202 + (r - 0.003) * 0.25], s: [1, 1, 0.35], w: 4 });
  } else { // four-cornered field cap, one corner to the front
    const four = (an, y) => 1 + (1.17 / (Math.abs(Math.cos(an)) + Math.abs(Math.sin(an))) - 0.965) * sm(1.725, 1.775, y);
    b.add(loft([[1.697, 0.0825, 0.1040, 0, -0.012], [1.728, 0.0830, 0.1050, 0, -0.012], [1.760, 0.098, 0.1190, 0, -0.012], [1.782, 0.108, 0.1290, 0, -0.012], [1.790, 0.104, 0.1240, 0, -0.012], [1.794, 0.050, 0.060, 0, -0.012]], lo ? 12 : 40, 'y', four), K.tunic, o);
    b.add(loft([[-0.168, 0.028, 0.003, 0, 1.689], [-0.150, 0.056, 0.004, 0, 1.694], [-0.120, 0.074, 0.005, 0, 1.701], [-0.080, 0.078, 0.005, 0, 1.706]], lo ? 6 : 18, 'z'), K.trousers, o);
    if (!lo) b.add(plate([[-0.020, 0.014], [-0.008, 0.009], [-0.004, 0.018], [0.004, 0.018], [0.008, 0.009], [0.020, 0.014], [0.015, -0.004], [0.006, -0.012], [-0.006, -0.012], [-0.015, -0.004]], 0.003), mat(0xb9bab4, 0.45, 0.5), { m, p: [0, 1.752, -0.137], r: [0, Math.PI, 0], w: 4 });
  }
}
// Grass and leaves pushed under a band round the helmet.
function foliage(b, side, lo) {
  let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, pos = [], idx = [], n = lo ? 14 : 110, out = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), cols = [];
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, h = rnd() * 0.55, x = Math.sin(a) * 0.104, z = -Math.cos(a) * 0.125, l = lo ? 0.07 : 0.022 + rnd() * 0.034, w = lo ? 0.012 : 0.0032 + rnd() * 0.0050; out.set(Math.sin(a), 0.25, -Math.cos(a)).normalize(); u.set((rnd() - 0.5) * 1.2, 1 - h, (rnd() - 0.5) * 1.2).addScaledVector(out, 0.35 + h).normalize(); t.crossVectors(u, out).normalize();
    const v = pos.length / 3, y = 1.720 + rnd() * 0.010; pos.push(x - t.x * w * 0.4, y, z - t.z * w * 0.4, x + u.x * l * 0.5 + t.x * w, y + u.y * l * 0.5 + t.y * w, z + u.z * l * 0.5 + t.z * w, x + u.x * l * 0.5 - t.x * w, y + u.y * l * 0.5 - t.y * w, z + u.z * l * 0.5 - t.z * w, x + u.x * l + out.x * 0.012, y + u.y * l - 0.008, z + u.z * l + out.z * 0.012);
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2, v, v + 2, v + 1, v + 1, v + 2, v + 3); const c = new THREE.Color([0x46562a, 0x5d6a33, 0x8a7d43, 0x3a4a26][i % 4]).multiplyScalar(0.8 + rnd() * 0.4); for (let k = 0; k < 4; k++) cols.push(c);
  }
  const g = new THREE.BufferGeometry(), nor = []; for (let i = 0; i < pos.length; i += 3) { t.set(pos[i], 0.05, pos[i + 2]).normalize(); nor.push(t.x, 0.35, t.z); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  let i = 0; b.add(g, mat(0xffffff, 0.9), { w: 4, tint: (x, y, z, c) => c.copy(cols[i++]) });
  if (!lo) b.add(torus(0.1, 0.004, 5, 36), mat(0x23201c, 0.8), { p: [0, 1.722, 0.002], r: [Math.PI / 2, 0, 0], s: [1.055, 1.265, 1], w: 4 });
}
// Field glasses on the chest and a map case: the man who leads.
function leader(b, K, lo) {
  const p = onTorso(0, 1.235, 0.026), dark = mat(0x1c1b1a, 0.45, 0.15);
  for (const s of [-1, 1]) { b.add(cylY(0.021, 0.017, 0.055, lo ? 6 : 14), dark, { p: [s * 0.030, p[1] - 0.022, p[2]], w: 2 }); b.add(cylY(0.013, 0.015, 0.045, lo ? 5 : 12), dark, { p: [s * 0.026, p[1] + 0.028, p[2]], w: 2 }); if (!lo) ribbon(b, [[s * 0.22, 1.25], [s * 0.42, 1.38], [s * 0.85, 1.462], [s * 1.35, 1.492]], 0.012, 0.0014, K.leather, 0.014, 14); }
  b.add(crate(lo, 0.036, 0.030, 0.016, 0.004), dark, { p: [0, p[1], p[2]], w: 2 });
  b.add(crate(lo, 0.19, 0.24, 0.035, 0.010), K.leather, { p: [-0.205, 0.875, -0.02], r: [0, 1.45, 0], w: (x, y) => two(11, 0, sm(0.75, 0.95, y)) });
  if (!lo) b.add(box(0.194, 0.11, 0.040, 0.010), K.leather, { p: [-0.207, 0.935, -0.02], r: [0, 1.45, 0], w: (x, y) => two(11, 0, sm(0.75, 0.95, y)) });
}

// ---- civilians ----
// 0 a man in a jacket and flat cap, 1 a countrywoman with headscarf, cardigan and apron, 2 an old man, bareheaded, 3 a woman in a belted coat, her hair up.
const TWEED = (c) => mat(c, 0.95, 0, C);
const PLAIN = (c) => mat(c, 0.95, 0, 8); // PLAIN: hangs smooth, no creases at knee and elbow
// Even ones are men, odd ones women. 4 to 7 share voice and manner with 0 to 3 but wear other clothes.
const CIVIL = [
  { who: 18, tunic: TWEED(0x5a5046), trousers: TWEED(0x3f3b36), shirt: PLAIN(0xa9a292), tie: PLAIN(0x452a28), hat: PLAIN(0x3f3a34) },
  { who: 13, tunic: TWEED(0x64524b), skirt: PLAIN(0x3a3c42), scarf: PLAIN(0x9a876c), apron: PLAIN(0x9d968a), stocking: mat(0x6b574a, 0.8, 0, 8), shirt: PLAIN(0xa8a090), hem: 0.36 },
  { who: 12, tunic: TWEED(0x55534c), vest: PLAIN(0x3c3a37), trousers: TWEED(0x453d35), shirt: PLAIN(0xaaa496) },
  { who: 14, tunic: TWEED(0x4c5655), skirt: PLAIN(0x4c5655), belt: TWEED(0x363f3f), stocking: mat(0x7a6252, 0.7, 0, 8), shirt: PLAIN(0xb0a898), bun: true, hem: 0.44 },
  { who: 19, tunic: TWEED(0x474c54), trousers: TWEED(0x4a443b), shirt: PLAIN(0x9ba0a0) },
  { who: 13, tunic: TWEED(0x4d443a), skirt: PLAIN(0x4d443a), belt: TWEED(0x3a332b), scarf: PLAIN(0x6d6a5e), stocking: mat(0x54463d, 0.8, 0, 8), shirt: PLAIN(0x8f8778), hem: 0.33 },
  { who: 10, tunic: TWEED(0x3b3b3d), vest: PLAIN(0x33312f), trousers: TWEED(0x37353a), shirt: PLAIN(0xa39d8f), hat: PLAIN(0x2c2b2b) },
  { who: 15, tunic: TWEED(0x6a604e), skirt: PLAIN(0x33363d), stocking: mat(0x76604f, 0.7, 0, 8), shirt: PLAIN(0xa8a294), belt: TWEED(0x2c2a28), bun: true, hem: 0.40 },
].map((k) => ({ boot: mat(0x1d1410, 0.42), collar: k.tunic, metal: mat(0x2c2622, 0.6), ...k }));
export const CIVILIANS = CIVIL.length;

// Cloth round the head, open at the face. open(y) = half the width of the opening, as an angle; gap = how far off the skull.
function wrap(b, m, ys, open, gap, lo, dy = 0, dz = 0) {
  const n = lo ? 12 : 64, pos = [], idx = [];
  for (const y of ys) { const [w, f, k] = skull(Math.max(-0.117, Math.min(0.117, y))), o = open(y); for (let i = 0; i <= n; i++) { const a = o + (Math.PI * 2 - 2 * o) * (i / n), c = -Math.cos(a), e = gap(y, a); pos.push(Math.sin(a) * (w + e), y + 1.655 + dy, c * ((c < 0 ? f : k) + e) - 0.018 + dz); } }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; idx.push(a, a + 1, c, a + 1, c + 1, c, a, c, a + 1, a + 1, c, c + 1); }
  const half = pos.length / 3, g = new THREE.BufferGeometry(); // two sides: the second copy of the points keeps its own normals
  const front = [], back = []; for (let i = 0; i < idx.length; i += 12) { front.push(...idx.slice(i, i + 6)); back.push(...idx.slice(i + 6, i + 12).map((q) => q + half)); }
  g.setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...pos], 3)); g.setIndex([...front, ...back]); g.computeVertexNormals();
  const v0 = b.map.length / 2; b.add(g, m, { w: (x, y) => two(3, 4, sm(1.52, 1.58, y)) });
}

// A piece of cloth lying on the tunic between two lines, given as distances round it from the middle of the front.
function patch(b, m, y0, y1, left, right, off, nx, ny) {
  const pos = [], idx = [];
  for (let j = 0; j <= ny; j++) { const y = y0 + (y1 - y0) * j / ny, a = angleAt(left(y), y), c = angleAt(right(y), y); for (let i = 0; i <= nx; i++) pos.push(...onTorso(a + (c - a) * i / nx, y, typeof off === 'number' ? off : off(i / nx, y))); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const q = Math.floor(pos.length / 6), n = g.attributes.normal, p = surface(angleAt((left(y0) + right(y0)) / 2, y0), y0).n; if (n.getX(q) * p.x + n.getZ(q) * p.z < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  b.add(g, m, { w: torsoW });
}
// The skirt follows the waist at the top and hangs free further down; each side goes with its own leg.
function skirt(b, m, hem, lo, top = 1.05, grow = 0, from = -Math.PI, to = Math.PI) {
  const w = (x, y, z) => { const r = sm(-0.11, 0.11, x), k = sm(0.99, 0.80, y) * 0.97, low = sm(0.56, 0.40, y) * (0.35 + 0.30 * sm(0, 0.10, z)) * Math.abs(2 * r - 1); return [[0, 1 - k], [11, k * (1 - r) * (1 - low)], [14, k * r * (1 - low)], [r > 0.5 ? 15 : 12, k * low]]; };
  const pos = [], idx = [], full = to - from > 6, n = Math.round((lo ? 14 : 80) * (full ? 1 : 0.45)), rows = lo ? 5 : 12;
  for (let j = 0; j <= rows; j++) { const t = j / rows, y = top + (hem - top) * t; for (let i = 0; i <= n; i++) {
    const a = from + (to - from) * i / n, q = surface(a, top).p, r0 = Math.hypot(q.x, q.z) + 0.009, r1 = 1 / Math.hypot(Math.sin(a) / 0.235, Math.cos(a) / 0.205), k = sm(0, 0.42, t) * 0.62 + t * 0.38;
    const r = (r0 + (r1 - r0) * k) * (1 + (Math.sin(a * 9 + 1 + 0.6 * Math.sin(a * 2)) * 0.040 + Math.sin(a * 17 + t) * 0.020) * sm(0.05, 0.8, t)) + grow; pos.push(Math.sin(a) * r, y, -Math.cos(a) * r + HZ * 0.6 * k); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const h = Math.floor(n / 2) + (n + 1); if (g.attributes.normal.getZ(h) > 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  if (full) { const N = g.attributes.normal; for (let j = 0; j <= rows; j++) { const p = j * (n + 1), q = p + n, x = N.getX(p) + N.getX(q), y = N.getY(p) + N.getY(q), z = N.getZ(p) + N.getZ(q), l = Math.hypot(x, y, z); N.setXYZ(p, x / l, y / l, z / l); N.setXYZ(q, x / l, y / l, z / l); } }
  b.add(g, m, { w });
}
// The jacket was draped as an army tunic. Its back has no pockets, so the front shows the folds of the back, mirrored.
const PLAIN_FRONT = (u) => { const t = u * 2; return (t < 0.25 ? 0.5 - t : t > 0.75 ? 1.5 - t : t) / 2; };
function clothes(b, K, lo) {
  b.raw(part(lo ? 'torso_lo' : 'torso'), K.tunic, { w: hang, u: PLAIN_FRONT, cut: K.skirt ? 1.062 : 0 });
  if (lo) b.add(loft([[1.475, 0.075, 0.070, 0, 0.01], [1.525, 0.066, 0.066, 0, 0.012]], 10), K.shirt, { w: 3 });
  else {
    const v0 = b.pos.length; collar(b, { collar: K.shirt, shirt: K.shirt, slim: !!K.skirt }); const v1 = b.pos.length;
    for (let i = v0; i < v1; i += 3) { b.pos[i] *= 0.92; b.pos[i + 2] = 0.010 + (b.pos[i + 2] - 0.010) * 0.92; b.pos[i + 1] += 0.004; } // the shirt collar sits inside the one of the jacket
    if (!K.apron) jacketCollar(b, K.tunic);
  }
  const low = K.belt ? 1.17 : K.apron ? 1.06 : 1.19, ny = lo ? 3 : 10, V = (y) => 0.062 * sm(low - 0.03, 1.45, y) ** 0.8 + 0.001, W = (y) => (K.apron ? 0.016 : 0.052 * sm(low - 0.01, 1.36, y) * (1 - 0.35 * sm(1.385, 1.40, y)) + 0.004);
  patch(b, K.vest || K.shirt, low, 1.465, (y) => -V(y) - 0.004, V2 => V(V2) + 0.004, 0.0035, lo ? 2 : 8, ny); // what shows in the opening
  if (K.vest) patch(b, K.shirt, 1.30, 1.466, (y) => -0.045 * sm(1.29, 1.45, y) - 0.001, (y) => 0.045 * sm(1.29, 1.45, y) + 0.001, 0.0055, lo ? 1 : 4, ny);
  if (K.tie) patch(b, K.tie, low, 1.462, (y) => -0.011 - 0.010 * sm(1.42, 1.25, y), (y) => 0.011 + 0.010 * sm(1.42, 1.25, y), 0.0065, 2, ny);
  for (const s of [-1, 1]) patch(b, K.tunic, low, 1.462, (y) => s * V(y), (y) => s * (V(y) + W(y)), (t) => 0.0075 + 0.004 * Math.sin(Math.min(1, t * 1.4) * Math.PI), lo ? 1 : 4, ny); // lapels
  if (!lo) for (let i = 0; i < (K.skirt ? 2 : 3); i++) { const y = low - 0.03 - i * 0.10; mount(b, ball(0.0085, 8, 5), K.metal, angleAt(0.012, y), y, 0.003); }
  if (!lo && !K.skirt) for (const s of [-1, 1]) patch(b, K.tunic, 0.955, 0.985, (y) => s * 0.075, (y) => s * 0.205, 0.004, 5, 1); // pocket flaps
  if (!K.skirt) return;
  skirt(b, K.skirt, K.hem, lo);
  if (K.apron) skirt(b, K.apron, K.hem + 0.10, lo, 1.055, 0.007, -0.95, 0.95);
  const n = lo ? 12 : 40, m = K.belt || K.apron || K.skirt; for (const [y0, y1] of [[1.035, 1.075]]) patchRound(b, m, y0, y1, 0.009, n);
  if (K.belt && !lo) { mount(b, box(0.050, 0.046, 0.008, 0.002), K.metal, 0, 1.055, 0.014, 0); mount(b, box(0.036, 0.032, 0.010, 0.002), K.belt, 0, 1.055, 0.014, 0); }
}
function patchRound(b, m, y0, y1, off, n) { // a band round the waist
  const pos = [], idx = []; for (const [y, o] of [[y0, -0.004], [y0 + 0.003, off], [y1 - 0.003, off], [y1, -0.004]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, q = onTorso(a, y, o); pos.push(...q); }
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = j * n + i, c = j * n + (i + 1) % n; idx.push(a, a + n, c, c, a + n, c + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getZ(n) > 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); } b.add(g, m, { w: torsoW });
}
// The build under the clothes. A woman: narrower waist, shoulders and arms. A man: his jacket hangs straight, it was draped with a belt. Both: no fullness at the top of the sleeve.
function figure(b, man) {
  const P = b.pos, V = new THREE.Vector3(), A = new THREE.Vector3(), line = (s, p, q) => { const a = V3(J[p]), c = V3(J[q]); a.x *= s; c.x *= s; return [a, c.sub(a)]; };
  const arms = [-1, 1].map((s) => [line(-s, 'sh', 'el'), line(-s, 'el', 'wr')]);
  for (let i = 0; i < P.length; i += 3) {
    const [x, y, z] = [P[i], P[i + 1], P[i + 2]], v = i / 3 * 4; let armW = 0, hand = 0; for (let j = 0; j < 4; j++) { const q = b.si[v + j]; if (q >= 5 && q <= 10) armW += b.sw[v + j]; if (q === 7 || q === 10 || q >= FINGERS.L) hand += b.sw[v + j]; }
    if (hand > 0.02) continue; // hands keep their shape
    if (armW > 0.05) { let best = 9, to = null; for (const [a, d] of arms[x < 0 ? 0 : 1]) { const t = Math.min(1, Math.max(0, V.set(x, y, z).sub(a).dot(d) / d.lengthSq())); A.copy(a).addScaledVector(d, t); const l = A.distanceTo(V.set(x, y, z)); if (l < best) { best = l; to = A.clone(); } } const k = ((man ? 0.06 : 0.17) + 0.16 * sm(1.30, 1.40, y)) * armW; P[i] += (to.x - x) * k; P[i + 1] += (to.y - y) * k; P[i + 2] += (to.z - z) * k; }
    if (y > 1.5 || y < 0.95) continue;
    const body = 1 - Math.min(1, armW); if (man) { if (y > 0.96) { const o = 1 + 0.17 * Math.exp(-(((y - 1.065) / 0.085) ** 2)) * body; P[i] *= o; P[i + 2] *= o; } continue; }
    const wst = 1 - 0.13 * Math.exp(-(((y - 1.09) / 0.10) ** 2)) * body, sh = 1 - 0.05 * sm(1.28, 1.40, y);
    P[i] *= wst * sh; P[i + 2] = P[i + 2] * wst - (z < 0 ? 0.020 * Math.exp(-(((y - 1.285) / 0.055) ** 2) - (((Math.abs(x) - 0.070) / 0.050) ** 2)) * body : 0);
  }
}

// More rings between the given ones, along a smooth curve.
const flowing = (rings, n) => rings.flatMap((a, i) => { const z = rings[i + 1]; if (!z) return [a]; const p = rings[Math.max(0, i - 1)], q = rings[Math.min(rings.length - 1, i + 2)]; return Array.from({ length: n }, (_, k) => { const t = k / n; return a.map((v, c) => 0.5 * (2 * v + (z[c] - p[c]) * t + (2 * p[c] - 5 * v + 4 * z[c] - q[c]) * t * t + (3 * v - p[c] - 3 * z[c] + q[c]) * t ** 3)); }); });
function headwear(b, K, lo) {
  if (K.bun) { // her hair, tied at the back, with the picture of the hair beside her temple
    const v0 = b.map.length / 2, at = [0, 1.716, 0.088], [c, r] = [K.who % 4, K.who >> 2]; b.add(ball(0.036, lo ? 8 : 20, lo ? 6 : 16), mat(0xffffff, 0.62, 0, KIND.skin), { p: at, s: [1.15, 0.95, 0.80], w: 4, tint: (x, y, z, col) => col.multiplyScalar(0.72 + 0.28 * Math.abs(Math.sin(Math.atan2(y - at[1], x) * 3 + z * 90))) });
    if (!lo) b.bun = [v0, b.map.length / 2]; for (let i = v0; i < b.map.length / 2; i++) { const [x, y, z] = [b.pos[i * 3], b.pos[i * 3 + 1] - at[1], b.pos[i * 3 + 2] - at[2]]; b.map[i * 2] = (c + 0.075 + 0.045 * Math.sin(Math.atan2(y, x))) / 4; b.map[i * 2 + 1] = (4 - r + 0.80 + 2.2 * z) / 5; }
  }
  if (K.hat) { // flat cap
    b.add(loft(flowing([[1.697, 0.084, 0.1035, 0, -0.012], [1.708, 0.086, 0.106, 0, -0.013], [1.724, 0.099, 0.118, 0, -0.017], [1.746, 0.107, 0.127, 0, -0.020], [1.766, 0.101, 0.117, 0, -0.018], [1.779, 0.078, 0.092, 0, -0.014], [1.785, 0.040, 0.050, 0, -0.010], [1.786, 0.004, 0.005, 0, -0.008]], lo ? 1 : 4), lo ? 10 : 48, 'y', lo ? undefined : (an, y) => 1 + 0.018 * Math.sin(an * 4 + 1) * sm(1.72, 1.76, y) + 0.010 * Math.sin(an * 9 + y * 60) * sm(1.72, 1.76, y)), K.hat, { w: 4 });
    b.add(loft([[-0.165, 0.030, 0.004, 0, 1.704], [-0.150, 0.058, 0.005, 0, 1.708], [-0.120, 0.074, 0.006, 0, 1.714], [-0.080, 0.078, 0.006, 0, 1.720]], lo ? 6 : 18, 'z'), K.hat, { w: 4 });
  }
  const crown = lo ? [0.117, 0.112, 0.10, 0.085] : [0.117, 0.116, 0.113, 0.108, 0.101, 0.092, 0.081];
  if (K.scarf) {
    wrap(b, K.scarf, [...crown, 0.0695, 0.0675, 0.064, 0.059, 0.052, 0.044, 0.034, 0.02, 0, -0.03, -0.06, -0.085, -0.105, -0.13], (y) => (y > 0.069 ? 0 : 0.95 * Math.sqrt(sm(0.082, 0.030, y)) * (1 - 0.55 * sm(-0.05, -0.12, y))), (y, a = 0) => 0.013 + 0.018 * sm(-0.02, -0.12, y) + 0.0030 * Math.sin(a * 9 + y * 55) * sm(0.075, 0.0, y) * sm(0, 0.5, Math.min(a, Math.PI * 2 - a) - 0.9), lo, -0.012, 0.004);
    if (!lo) { b.add(ball(0.018, 10, 7), K.scarf, { p: [0, 1.532, -0.092], s: [1.3, 0.9, 0.8], w: 3 }); for (const s of [-1, 1]) b.add(loft([[1.53, 0.010, 0.006, s * 0.008, -0.094], [1.46, 0.022, 0.005, s * 0.028, -0.112]], 8), K.scarf, { w: 3 }); }
  }
}
// Loose hairs on head, chin, lip and lids, so that hair stands off the head instead of being painted on. Each is one slim triangle, seen from
// both sides, in the colour the photograph has at its root. Where they grow is worked out beforehand (tools/models/people.py).
function strands(b) {
  if (!b.hair) return; const { k, who, v0, room } = b.hair, h = MESH.people[who].h, T = bytes(h.t, Uint16Array), B = bytes(h.b, Uint8Array), V = () => new THREE.Vector3(), eyes = MESH.people[who].e, idx = [], m = V(), o = V(), g = V(), c = V(), n = V(), d = V(), t = V(), s = V(), q = V(), woman = who >= 13 && who <= 15; let seed = who + 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) r();
  const hair = (root, tip, N, wide, dark, u, v, like) => { // like: the corner whose bones and shade it takes over
    s.subVectors(tip, root).cross(N); if (s.lengthSq() < 1e-12) s.set(1, 0, 0); s.normalize(); const lean = (r() - 0.5) * 0.9, at = b.pos.length / 3; g.copy(N).addScaledVector(s, lean).normalize();
    for (const e of [-1, 1, 0]) { q.copy(e ? root : tip).addScaledVector(s, e * wide / 2); b.pos.push(q.x, q.y, q.z); b.nor.push(g.x, g.y, g.z); const f = dark * (e ? 0.9 : 1.1); b.col.push(f, f, f); b.surf.push(0.5, 0, KIND.skin, b.surf[like * 4 + 3]); b.map.push(u, v); for (let j = 0; j < 4; j++) { b.si.push(b.si[like * 4 + j]); b.sw.push(b.sw[like * 4 + j]); } }
    idx.push(at, at + 1, at + 2, at, at + 2, at + 1);
  };
  for (let i = 0; i < T.length; i++) {
    const [b1, b2, len, kind] = B.subarray(i * 4, i * 4 + 4), w = [1 - (b1 + b2) / 255, b1 / 255, b2 / 255], at = [0, 1, 2].map(e => k.i[T[i] * 3 + e]), near = at[w.indexOf(Math.max(...w))]; let u = 0, v = 0; c.set(0, 0, 0); n.set(0, 0, 0);
    at.forEach((a, e) => { c.addScaledVector(q.fromArray(k.p, a * 3), w[e]); n.addScaledVector(q.fromArray(k.n, a * 3), w[e]); u += b.map[(v0 + a) * 2] * w[e]; v += b.map[(v0 + a) * 2 + 1] * w[e]; }); n.normalize();
    const l = len / 10000; let up, wide = 0.0008, dark;
    for (let more = kind < 2 ? 4 : 1; more--;) { // hair grows in small tufts
      const N = m.copy(n), root = o.copy(c); if (more) root.x += (r() - 0.5) * 0.006, root.y += (r() - 0.5) * 0.006, root.z += (r() - 0.5) * 0.006, root.addScaledVector(n, -q.copy(root).sub(c).dot(n)); dark = 0.75 + 0.5 * r();
      if (kind === 0) { // from the crown outwards and down; a woman's back to where it is tied
        if (woman) d.set(0, 1.716, 0.088).sub(c); else d.set(c.x * 1.3, c.y - 1.80, c.z - 0.035); const loose = woman ? 0.025 : 0.055; d.x += (r() - 0.5) * loose; d.y += (r() - 0.5) * loose; d.z += (r() - 0.5) * loose; up = woman ? 0.05 + 0.07 * r() * r() : 0.12 + 0.30 * r() * r();
      } else if (kind === 1) { d.set(c.x * 0.6 + (r() - 0.5) * 0.06, -0.07, -0.02 + (r() - 0.5) * 0.05); up = 0.35 + 0.45 * r(); wide = 0.0006; }
      else if (kind === 2) { d.set(c.x * 2.6 + (r() - 0.5) * 0.02, -0.05, -0.01); up = 0.35; wide = 0.0008; }
      else { d.set((c.x - Math.sign(c.x) * Math.abs(eyes[0])) * 55, 0.75, -1); N.set(0, 0.3, -1).normalize(); up = 0; wide = 0.0006; dark = woman ? 0.10 : 0.16; }
      d.normalize(); if (kind < 3) d.addScaledVector(n, -d.dot(n)).normalize().addScaledVector(n, up).normalize(); t.copy(root).addScaledVector(d, l * (more ? 0.7 + 0.4 * r() : 1));
      if (kind < 3 && room) { const R = room(Math.max(c.y, t.y)); if (R && (c.y > (room === capRoom ? 1.697 : 1.72) || Math.hypot(t.x / R[0], (t.z - R[3]) / (t.z < R[3] ? R[1] : R[2])) > 0.995)) continue; }
      if (kind < 3) root.addScaledVector(n, -0.0006); hair(root, t, N, wide, dark, u, v, near + v0);
    }
  }
  if (b.bun) for (let i = 0; i < 420; i++) { // the knot: hairs lie round it, a few stand away
    const a = b.bun[0] + Math.floor(r() * (b.bun[1] - b.bun[0])); c.fromArray(b.pos, a * 3); n.fromArray(b.nor, a * 3); d.set(-(c.y - 1.716), c.x, (r() - 0.5) * 0.02).normalize(); d.addScaledVector(n, -d.dot(n)).normalize().addScaledVector(n, 0.02 + 0.30 * r() ** 4).normalize();
    t.copy(c).addScaledVector(d, 0.010 + 0.010 * r()).addScaledVector(n, -0.0010); hair(c.addScaledVector(n, -0.0003), t, n, 0.0009, 0.7 + 0.6 * r(), b.map[a * 2], b.map[a * 2 + 1], a);
  }
  b.aoFrom = b.pos.length / 3; b.loose = idx; // they cast no baked shadow
}
// The baked shadow is coarse: spread it evenly over the face, and keep it off the top of the helmet.
function softShade(b, lo) {
  if (b.open) for (let i = b.open[0]; i < b.open[1]; i++) b.surf[i * 4 + 3] = Math.max(0.9, b.surf[i * 4 + 3]);
  const [v0, v1, i0, i1] = b.face, n = v1 - v0; let a = Float32Array.from({ length: n }, (_, i) => b.surf[(v0 + i) * 4 + 3]);
  for (let pass = 0; pass < (lo ? 1 : 8); pass++) {
    const sum = Float32Array.from(a), num = new Float32Array(n).fill(1);
    for (let i = i0; i < i1; i += 3) for (let k = 0; k < 3; k++) { const p = b.idx[i + k] - v0, q = b.idx[i + (k + 1) % 3] - v0; sum[p] += a[q]; sum[q] += a[p]; num[p]++; num[q]++; }
    a = sum.map((x, i) => x / num[i]);
  }
  for (let i = 0; i < n; i++) b.surf[(v0 + i) * 4 + 3] = 0.25 + 0.75 * a[i];
  strands(b);
}
function civilianGeometry(v, lo) {
  const K = CIVIL[v % CIVIL.length], b = new Builder(), vox = lo ? 0.03 : 0.013, skin = { ...skinFor(0), c: handTone(K.who, 2.2) };
  clothes(b, K, lo); head(b, K.who, lo, K.hat ? capRoom : K.scarf ? scarfRoom : null); headwear(b, K, lo); for (const s of [-1, 1]) leg(b, s, K, 'civilian', lo);
  b.bake(vox, 0.9); softShade(b, lo);
  for (const s of [-1, 1]) { arm(b, s, K, skin, lo, 'civilian'); b.bake(vox, 0.7); }
  figure(b, !K.skirt);
  return finish(soil(b, 0.12));
}
// The loose hairs go last, so that they can be left out a few metres away.
function finish(b) { const body = b.idx.length; for (const i of b.loose || []) b.idx.push(i); const g = b.build(); g.userData.body = body; return g; }

// How long he has been out here, 0 to 1. Cloth and skin carry it where hard parts carry their metal.
export function soil(b, d) { for (let i = 0; i < b.surf.length; i += 4) if ([C, KIND.skin, KIND.helmet, 8, W].includes(b.surf[i + 2])) b.surf[i + 1] = d; return b; }
const DIRT = [0.45, 0.8, 0.6, 0.35, 1, 0.7];
const cache = {};
export function soldierGeometry(side, v, lo) {
  const key = lookOf(side) + v + (lo ? 'lo' : 'hi'); if (cache[key]) return cache[key];
  const done = (g) => { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1.5), new THREE.Vector3(1, 2, 1.5)); return (cache[key] = g); };
  if (side === 'civilian') return done(civilianGeometry(v, lo));
  const K = KIT[lookOf(side)], b = new Builder(), vox = lo ? 0.03 : 0.013, own = (list, m) => (list ? mat(list[v % list.length]).c : m.c.clone()), capped = K.caps ? K.caps.includes(v) : CAPS(v);
  const shade = [1, 0.88, 1.08, 0.95, 0.82, 1.02][v % MEN], K2 = { ...K, tunic: { ...K.tunic, c: own(K.coats, K.tunic).multiplyScalar(shade) }, trousers: { ...K.trousers, c: own(K.legs, K.trousers).multiplyScalar([1, 1.1, 0.92, 1.05, 0.88, 0.97][v % MEN]) } };
  if (side === 'poland') K2.collar = K2.tunic;
  if (K.legs) { K2.long = v % 3 !== 1; K2.tall = v % 3 === 1; } // people of the city: long trousers over ankle boots, or tall boots
  torso(b, side, K2, v, lo); head(b, headOf(side, v), lo, capped ? capRoom : helmetRoom); lookOf(side) === 'poland:rising' && v === 3 ? headwear(b, { hat: PLAIN(0x3a352f) }, lo) : (capped ? cap : helmet)(b, side, K2, lo); if (v === 2) foliage(b, side, lo); if (v === 5) leader(b, K2, lo); for (const s of [-1, 1]) leg(b, s, K2, side, lo);
  b.bake(vox, 0.9); softShade(b, lo);
  const skin = { ...skinFor(0), c: handTone(SOOTY.includes(headOf(side, v)) ? 0 : headOf(side, v), 1.75) };
  for (const s of [-1, 1]) { arm(b, s, K2, skin, lo, side); b.bake(vox, 0.7); }
  soil(b, DIRT[v % MEN]); if (SOOTY.includes(headOf(side, v))) for (let i = b.face[0]; i < b.face[1]; i++) b.surf[i * 4 + 1] *= 0.25; // their photographs carry the soot already
  return done(finish(b));
}
// Several index lists, each over its own geometry, as one geometry that keeps only the corners in use.
// parts: [geometry, [start, count], bone]. bone: for parts without weights, the bone that carries them.
function joined(parts, sample) {
  const names = ['position', 'normal', 'color', 'surf', 'amap', 'skinIndex', 'skinWeight'], size = [3, 3, 3, 4, 2, 4, 4], data = names.map(() => []), index = [], ranges = [], known = new Map(); let n = 0;
  for (const [g, [start, count], bone] of parts) {
    if (!known.has(g)) known.set(g, new Map()); const to = known.get(g), from = index.length;
    for (let i = start; i < start + count; i++) {
      const v = g.index.array[i];
      if (!to.has(v)) { to.set(v, n++); names.forEach((name, k) => { const at = g.attributes[name]; for (let j = 0; j < size[k]; j++) data[k].push(at ? at.array[v * size[k] + j] : j ? 0 : name === 'skinIndex' ? bone : 1); }); }
      index.push(to.get(v));
    }
    ranges.push([from, count]);
  }
  const out = new THREE.BufferGeometry(); names.forEach((name, k) => out.setAttribute(name, name === 'skinIndex' ? new THREE.Uint16BufferAttribute(data[k], 4) : new THREE.Float32BufferAttribute(data[k], size[k])));
  out.setIndex(index); out.boundingSphere = sample.boundingSphere; out.boundingBox = sample.boundingBox; return { geometry: out, ranges };
}
export const GUN_BONE = BONES.length;
const lightRanges = g => g.userData.ranges ||= coarser(g, 0.034), ready = {};
// Up close: the full body to look at, and behind it the light and the coarse one for its shadow.
export function nearBody(side, v) {
  const key = lookOf(side) + v; if (ready[key]) return ready[key];
  const hi = soldierGeometry(side, v, false), lo = soldierGeometry(side, v, true), [light, coarse] = lightRanges(lo), { geometry, ranges } = joined([[hi, [0, hi.index.count]], [lo, light], [lo, coarse]], hi);
  geometry.setDrawRange(...ranges[0]); return (ready[key] = { geometry, look: ranges[0], bald: [0, hi.userData.body], shadow: ranges[1], shadowFar: ranges[2] });
}
// Further off: the light body and the gun in one, drawn at once, and a coarser pair for the shadow. gun: from weaponData, or null.
export function farBody(side, v, gun) {
  const key = lookOf(side) + v + (gun ? gun.id : ''); if (ready[key + 'far']) return ready[key + 'far'];
  const lo = soldierGeometry(side, v, true), [light, coarse] = lightRanges(lo), { geometry, ranges: r } = joined(gun ? [[lo, light], [gun.merged, gun.ranges[1], GUN_BONE], [lo, coarse], [gun.merged, gun.ranges[2], GUN_BONE]] : [[lo, light], [lo, coarse]], lo), h = r.length / 2, both = i => [r[i][0], r.slice(i, i + h).reduce((n, q) => n + q[1], 0)];
  geometry.setDrawRange(...both(0)); return (ready[key + 'far'] = { geometry, look: both(0), shadow: both(h) });
}
export const skinFor = v => mat([0xd2ae98, 0xc49c84, 0xd6b29c][v % 3], 0.62, 0, KIND.skin);
export const kitFor = side => KIT[lookOf(side)];
