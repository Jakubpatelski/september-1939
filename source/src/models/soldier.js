// Soldier bodies: one merged skinned mesh per side and variant, plus a light version for distance.
import * as THREE from 'three';
import { coarser, Builder, mat, KIND, box, loft, cylY, cylZ, cylX, ball, torus, plate, tube } from './geo.js';
import { MESH } from './kit.js';

// Unpack the draped uniform, heads and hands.
const bytes = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
const part = n => { const k = MESH[n]; if (!k.count) { k.p = Float32Array.from(bytes(k.p, Int16Array), v => v / 16000); k.n = Float32Array.from(bytes(k.n, Int8Array), v => v / 127); k.u = Float32Array.from(bytes(k.u, Uint16Array), v => v / 65535); k.i = bytes(k.i, Uint16Array); k.j = bytes(k.j, Uint8Array); k.w = Float32Array.from(bytes(k.w, Uint8Array), v => v / 255); k.count = k.p.length / 3; } return k; };
// Heads share their corners, weights and map with the first one; the light version keeps some of its points.
let headMap;
function headPart(i) {
  const k = MESH['head' + i]; if (k.count) return k; const h = MESH.head0;
  headMap ||= { u: Float32Array.from(bytes(h.u, Uint16Array), (v, i) => i % 2 ? v / 65535 : 0.004 + 0.992 * v / 65535), i: bytes(h.i, Uint16Array), j: bytes(h.j, Uint8Array), w: Float32Array.from(bytes(h.w, Uint8Array), v => v / 255), dark: bytes(h.dark, Uint16Array), lash: h.lash };
  const p = Float32Array.from(bytes(k.p, Int16Array), v => v / 16000), n = new Float32Array(p.length), I = headMap.i, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = {};
  // corners doubled at the back of the map lean the same way
  const same = Array.from({ length: p.length / 3 }, (_, q) => at[p.slice(q * 3, q * 3 + 3).join()] ??= q);
  for (let q = 0; q < I.length; q += 3) { a.fromArray(p, I[q] * 3); b.fromArray(p, I[q + 1] * 3).sub(a); c.fromArray(p, I[q + 2] * 3).sub(a); b.cross(c); for (let e = 0; e < 3; e++) { const s = same[I[q + e]] * 3; n[s] += b.x; n[s + 1] += b.y; n[s + 2] += b.z; } }
  for (let q = 0; q < same.length; q++) { a.fromArray(n, same[q] * 3).normalize().toArray(n, q * 3); }
  return Object.assign(k, headMap, { p, n, count: p.length / 3 });
}
function lightHead(i) {
  const name = `head${i}_lo`; if (MESH[name]) return MESH[name];
  const k = headPart(i), at = bytes(MESH.headLo.s, Uint16Array), pick = (a, n) => { const r = new a.constructor(at.length * n); at.forEach((v, q) => { for (let j = 0; j < n; j++) r[q * n + j] = a[v * n + j]; }); return r; };
  return (MESH[name] = { p: pick(k.p, 3), n: pick(k.n, 3), u: pick(k.u, 2), j: pick(k.j, 4), w: pick(k.w, 4), i: bytes(MESH.headLo.i, Uint16Array), count: at.length });
}
// The hands the player sees are finer, one pose per hand, and hang on the hand bone as a whole.
let ownMap;
function ownHand(name) {
  const k = MESH[name]; if (k.count) return k;
  ownMap ||= { u: Float32Array.from(bytes(MESH.ownR.u, Uint16Array), (v, i) => i % 2 ? 1 - v / 65535 : v / 65535), i: bytes(MESH.ownR.i, Uint16Array) };
  const p = Float32Array.from(bytes(k.p, Int16Array), v => v / 16000), n = Float32Array.from(bytes(k.n, Int8Array), v => v / 127), count = p.length / 3;
  return Object.assign(k, ownMap, { p, n, count, j: new Uint8Array(count * 4).fill(7), w: Float32Array.from({ length: count * 4 }, (_, i) => i % 4 ? 0 : 1) });
}
const toRight = b => b >= 5 && b <= 7 || b >= 11 && b <= 13 ? b + 3 : b;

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
const TO_BIND = BIND.map((m, i) => m.clone().multiply(new THREE.Matrix4().makeTranslation(...REST[i]).invert()));

const C = KIND.cloth, L = KIND.leather, W = KIND.canvas;
const KIT = {
  germany: {
    tunic: mat(0x59646a, 0.92, 0, C), trousers: mat(0x555d66, 0.92, 0, C), collar: mat(0x26392f, 0.9, 0, C), helmet: mat(0x3b444a, 0.55, 0.12, 0),
    leather: mat(0x1d1a18, 0.48, 0, L), boot: mat(0x1b1816, 0.42, 0, L), pack: mat(0x5a5f58, 0.95, 0, W), metal: mat(0x8d9091, 0.4, 0.5), piping: mat(0xd9dad4, 0.7), canister: mat(0x48525a, 0.6, 0.15),
  },
  poland: {
    tunic: mat(0x857753, 0.93, 0, C), trousers: mat(0x7e704f, 0.93, 0, C), collar: mat(0x857753, 0.93, 0, C), helmet: mat(0x6b5a30, 0.95, 0, 0),
    leather: mat(0x6a4123, 0.58, 0, L), boot: mat(0x4a2c1a, 0.52, 0, L), pack: mat(0x8b8262, 0.96, 0, W), metal: mat(0xa9aaa6, 0.4, 0.5), piping: mat(0x1f2c52, 0.8), canister: mat(0x8d8058, 0.95, 0, W), wrap: mat(0x827452, 0.96, 0, W), blanket: mat(0x7a6a48, 0.97, 0, C),
  },
};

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
function onTorso(ang, y, off = 0) { const { p, n } = surface(ang, y), l = y > 1.36 ? 1 : 0; if (!l) { n.y = 0; n.normalize(); } return [p.x + n.x * off, p.y + n.y * off, p.z + n.z * off]; }
// Angle at a distance x round the tunic from the middle of the front.
function angleAt(x, y) { const s = Math.sign(x) || 1; let d = 0, a = 0, p = surface(0, y).p; while (d < Math.abs(x) && a < 3) { a += 0.02; const q = surface(s * a, y).p; d += Math.hypot(q.x - p.x, q.z - p.z); p = q; } return s * a; }
function torsoW(x, y, z) {
  if (y < 0.93) { const k = 0.62 * sm(0.93, 0.78, y) * (z < 0.02 ? 1 : 0.45), r = sm(-0.05, 0.05, x); return [[0, 1 - k], [11, k * (1 - r)], [14, k * r]]; }
  if (y < 1.13) return two(0, 1, sm(1.0, 1.13, y));
  if (y < 1.42) return two(1, 2, sm(1.15, 1.30, y));
  return two(2, 3, sm(1.47, 1.53, y) * 0.8);
}

const crate = (lo, w, h, d, b) => lo ? new THREE.BoxGeometry(w, h, d) : box(w, h, d, b);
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
  b.add(g, m, { m: mm, r: extra, w: w ?? torsoW });
}

// Skull profile: height from the centre, half width, front depth, back depth
const SKULL = [[0.118, 0.001, 0.001, 0.001], [0.112, 0.032, 0.036, 0.040], [0.090, 0.056, 0.066, 0.074], [0.060, 0.070, 0.082, 0.093], [0.030, 0.0745, 0.0885, 0.098], [0, 0.0735, 0.0885, 0.096], [-0.030, 0.0695, 0.088, 0.083], [-0.055, 0.0635, 0.0875, 0.064], [-0.080, 0.0545, 0.085, 0.044], [-0.100, 0.041, 0.078, 0.028], [-0.112, 0.024, 0.060, 0.015], [-0.118, 0.001, 0.02, 0.001]];
function skull(y) { let i = 0; while (i < SKULL.length - 2 && SKULL[i + 1][0] > y) i++; const a = SKULL[i], b = SKULL[i + 1], t = Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0]))); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t); }
// The people: shape of the head, which painted face (column, row in the skin picture), colour of the skin over it, eyes.
const PEOPLE = [
  { head: 0, face: [0, 0], tone: 0xffffff, eyes: 0x4d6a7d }, { head: 1, face: [1, 0], tone: 0xf6ebe4, eyes: 0x4a3420 }, { head: 2, face: [0, 0], tone: 0xf3e4d8, eyes: 0x5f7360 },
  { head: 3, face: [0, 0], tone: 0xfff3ec, eyes: 0x55748c }, { head: 4, face: [1, 0], tone: 0xffffff, eyes: 0x5a4a34 }, { head: 5, face: [0, 1], tone: 0xf8ece4, eyes: 0x56707c },
  { head: 6, face: [0, 1], tone: 0xf6efe8, eyes: 0x5d7486 }, { head: 7, face: [1, 1], tone: 0xf2e2d8, eyes: 0x5b4a36 }, { head: 8, face: [1, 1], tone: 0xf3e2d6, eyes: 0x4b6350 },
];
export const MEN = 6; // how many different soldiers there are
function head(b, who, lo, bare) {
  const H = PEOPLE[who], e = MESH.eyes[H.head];
  const v0 = b.col.length / 3, i0 = b.idx.length; b.raw(lo ? lightHead(H.head) : headPart(H.head), mat(H.tone, 0.56, 0, KIND.skin), { tile: H.face, above: bare ? undefined : 1.745 }); // the top is left out under a helmet
  b.face = [v0, b.pos.length / 3, i0, b.idx.length];
  if (!lo) for (const q of headMap.dark) for (let c = 0; c < 3; c++) b.col[(v0 + q) * 3 + c] *= [0.30, 0.10, 0.09][c]; // inside of the mouth
  if (lo) b.add(ball(0.040, 6, 4), mat(0xa88472, 0.6, 0, KIND.skin), { p: [0, e[1] - 0.106, e[2] + 0.034], s: [0.80, 0.50, 1.05], w: 4 }); // closes the throat under the chin
  for (const s of [-1, 1]) {
    const [x, y, z] = [s * -e[0], e[1], e[2]];
    if (lo) { b.add(ball(0.0146, 5, 3), mat(0x2a211b, 0.3), { p: [x, y, z], w: 4 }); continue; } // far away an eye is a dark spot
    b.add(eyeball(), mat(0xffffff, 0.07, 0, KIND.skin), { p: [x, y, z], w: s < 0 ? FACE.eyeL : FACE.eyeR, tint: (px, py, pz, c) => {
      const dx = px - x, dy = py - y, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), streak = 0.72 + 0.35 * Math.abs(Math.sin(a * 7 + 1)) * Math.abs(Math.sin(a * 11));
      if (r < 0.00225) c.setHex(0x030303); else if (r < 0.0058) c.setHex(H.eyes).multiplyScalar(r < 0.0032 ? 0.55 : 0.85 * streak); else if (r < 0.0066) c.setHex(H.eyes).multiplyScalar(0.22);
      else { c.setRGB(0.46, 0.40, 0.36); const red = sm(0.008, 0.0135, r); c.g *= 1 - 0.30 * red; c.b *= 1 - 0.34 * red; } // white of the eye: greyish, redder towards the corners
      c.multiplyScalar(1 - 0.62 * sm(-0.001, 0.0062, dy)); // shadow of the lid
    } });
    // lashes along the edge of the upper lid
    const k = headPart(H.head), L = k.lash[s < 0 ? 0 : 1].map(q => new THREE.Vector3().fromArray(k.p, q * 3)), pos = [], idx = [];
    L.forEach((p, i) => {
      const t = i / (L.length - 1), out = p.clone().sub(new THREE.Vector3(x, y - 0.004, z)).normalize(), l = 0.0042 * (1 - 0.55 * t);
      pos.push(p.x + out.x * 0.0002, p.y + 0.0006, p.z - 0.0002, p.x + out.x * 0.0003, p.y - 0.0004, p.z - 0.0004, p.x + out.x * l, p.y + 0.0004 + l * 0.25, p.z + out.z * l);
      if (i) { const v = i * 3; for (const [a, c, d] of [[v - 3, v - 2, v], [v, v - 2, v + 1], [v - 2, v - 1, v + 1], [v + 1, v - 1, v + 2]]) idx.push(a, c, d, a, d, c); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => [0, 0.3, -0.95][i % 3]), 3)); g.setIndex(idx); b.add(g, mat(0x1c1310, 0.8), { w: FACE.lids });
  }
  if (!lo) { // behind the lips: a dark mouth, two rows of teeth and the tongue
    const k = headPart(H.head), m = new THREE.Vector3(); for (const q of headMap.dark) m.add(new THREE.Vector3().fromArray(k.p, q * 3)); m.divideScalar(headMap.dark.length); m.x = 0;
    const front = Math.min(...Array.from(headMap.dark, q => k.p[q * 3 + 2]));
    b.add(ball(0.022, 12, 8), mat(0x1c0808, 0.9), { p: [0, m.y, front + 0.040], s: [1.30, 0.90, 0.95], w: 4 });
    const row = (y, h, w) => { const pos = [], idx = [], n = 20; for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * 1.7, gap = i % 2 ? 0 : 0.0007; for (const t of [0, 1]) pos.push(Math.sin(a) * 0.0195, y + t * h, front + 0.0355 - Math.cos(a) * (0.0215 - gap)); if (i) { const v = i * 2; idx.push(v - 2, v - 1, v, v, v - 1, v + 1, v - 2, v, v - 1, v, v + 1, v - 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 2 ? -1 : 0), 3)); g.setIndex(idx); b.add(g, mat(0x8f8268, 0.35), { w }); };
    row(m.y + 0.0005, 0.009, 4); row(m.y - 0.0095, 0.0078, FACE.jaw);
    b.add(ball(0.013, 12, 7), mat(0x5e2622, 0.35), { p: [0, m.y - 0.0085, front + 0.033], s: [1.05, 0.42, 1.25], w: FACE.jaw });
  }
  // the throat, just under the skin, for the places where the head's own neck ends
  const f = who > 6 ? 0.82 : 1; b.add(loft([[1.560, 0.034 * f, 0.036 * f, 0, 0.000], [1.535, 0.046 * f, 0.046 * f, 0, -0.002], [1.505, 0.054 * f, 0.052 * f, 0, 0.001], [1.470, 0.064, 0.060, 0, 0.004]], lo ? 8 : 24), mat(0xa98573, 0.6, 0, KIND.skin), { w: () => [[3, 0.6], [4, 0.4]] });
}
let eye; // half a ball with the bulge of the cornea, its middle towards -Z
function eyeball() {
  if (eye) return eye; const pts = [0, 0.0012, 0.0021, 0.0023, 0.0031, 0.0033, 0.0045, 0.0057, 0.0059, 0.0065, 0.0067, 0.0085, 0.0105, 0.0125, 0.0140, 0.0146].map(r => new THREE.Vector2(r, Math.sqrt(Math.max(0, 0.0146 ** 2 - r * r)) + 0.0014 * Math.max(0, 1 - (r / 0.0068) ** 2)));
  eye = new THREE.LatheGeometry(pts.reverse(), 28).rotateX(-Math.PI / 2); return eye;
}
// Bones of the face, on the head: only the close version uses them. After the 17 of the body comes the gun.
export const FACE = { jaw: 18, lids: 19, brows: 20, eyeL: 21, eyeR: 22 };
export function facePivots(side, v) { const e = MESH.eyes[PEOPLE[side === 'civilian' ? CIVIL[v % CIVIL.length].who : v % MEN].head]; return [[0, e[1] - 0.024, e[2] + 0.068], [0, e[1], e[2]], [0, e[1] + 0.02, e[2]], e, [-e[0], e[1], e[2]]]; }

function helmet(b, side, K, lo) {
  const seg = lo ? 20 : 64, pos = [], idx = [], ger = side === 'germany', rows = lo ? 8 : 20, P = (x, y, z) => pos.push(x, y, z);
  // dome that turns into a skirt: rim height and flare depend on the angle around the head
  for (let j = 0; j <= rows; j++) for (let i = 0; i < seg; i++) {
    const a = i / seg * Math.PI * 2, x = Math.sin(a), z = -Math.cos(a), t = j / rows, front = Math.max(0, -z), back = Math.max(0, z), sideK = Math.abs(x);
    const rim = ger ? 1.683 - 0.052 * sm(0.55, 0.0, front) * 1 - 0.022 * back : 1.690 - 0.030 * sm(0.75, 0, front) - 0.012 * back;
    const flare = ger ? 0.013 + 0.018 * front ** 3 + 0.030 * back ** 2 + 0.006 * sideK : 0.010 + 0.030 * front ** 4 + 0.010 * back ** 2 + 0.010 * sideK;
    const top = 1.806 + (ger ? 0 : 0.006), shoulder = 1.70, dome = Math.min(1, t / 0.68), th = dome * Math.PI / 2;
    let r = Math.sin(th), y = shoulder + (top - shoulder) * Math.cos(th); const fl = Math.max(0, (t - 0.66) / 0.34);
    if (t > 0.68) y = shoulder + (rim - shoulder) * fl;
    P(x * (0.101 * r + flare * fl ** (ger ? 1.7 : 1.4)), y, z * (0.122 * r + flare * fl ** (ger ? 1.7 : 1.4)) + 0.002);
  }
  // rolled edge and inside
  for (const [dr, dy] of [[-0.004, -0.004], [-0.012, 0.003], [-0.018, 0.03]]) for (let i = 0; i < seg; i++) { const q = (rows * seg + i) * 3, l = Math.hypot(pos[q], pos[q + 2]); P(pos[q] * (1 + dr / l), pos[q + 1] + dy, pos[q + 2] * (1 + dr / l)); }
  for (let j = 0; j < rows + 3; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, c = j * seg + (i + 1) % seg; idx.push(a, c, a + seg, c, c + seg, a + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // make sure faces point outwards
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  const v0 = b.pos.length / 3; b.add(g, K.helmet, { w: 4 }); b.open = [v0, v0 + (rows - 1) * seg]; // the dome lies open to the sky
  if (lo) return;
  for (const s of [-1, 1]) b.add(tube([[s * 0.092, 1.685, -0.005], [s * 0.081, 1.62, -0.018], [s * 0.052, 1.562, -0.045], [0, 1.538, -0.066]], 0.0028, 12, 5), K.leather, { s: [1, 1, 1], w: 4 });
  if (ger) {
    for (const s of [-1, 1]) b.add(ball(0.0055, 8, 5), K.helmet, { p: [s * 0.104, 1.708, -0.018], w: 4 });
    // tricolour shield decal, right side
    const m = new THREE.Matrix4().makeRotationY(Math.PI / 2 + 0.06); m.setPosition(0.1025, 1.712, 0.022);
    for (const [c, y0, y1] of [[0x141414, 0.006, 0.017], [0xd8d6cc, -0.004, 0.006], [0x8e1f1c, -0.015, -0.004]]) b.add(plate([[-0.012, y1], [-0.012, y0], [0.012 * (y0 < -0.01 ? 0 : 1), y0], [0.012, y1]].map(([x, y]) => [y0 < -0.01 && y === y0 ? 0 : x, y]), 0.002), mat(c, 0.6), { m, w: 4 });
  }
}

export function arm(b, s, K, skin, lo, side, bare) {
  const o = { flip: s > 0, bones: s > 0 ? toRight : undefined, plain: false }, chest = 2;
  b.raw(part(lo ? 'sleeve_lo' : 'sleeve'), K.tunic, o);
  if (bare) b.raw(ownHand(s > 0 ? 'ownR' : 'ownL'), mat(0xffffff, 0.6, 0, KIND.skin), o); // painted
  else b.raw(part(lo ? 'hand_lo' : 'hand'), { ...skin, c: side === 'civilian' ? skin.c.clone().multiply(new THREE.Color(0.60, 0.50, 0.46)) : skin.c.clone().multiplyScalar(0.72) }, { ...o, plain: true });
  if (lo || bare || side === 'civilian') return;
  // shoulder strap
  ribbon(b, [[s * 1.62, 1.452], [s * 1.60, 1.470], [s * 1.57, 1.485], [s * 1.55, 1.492]], 0.044, 0.003, side === 'germany' ? K.collar : K.tunic, 0.007, 8, () => [[chest, 1]]);
}

function leg(b, s, K, side, lo) {
  const x = s * HX, [th, sh, ft] = s < 0 ? [11, 12, 13] : [14, 15, 16], seg = lo ? 8 : 18, ger = side === 'germany';
  const w = (_, y) => y > 0.7 ? two(th, 0, sm(0.88, 0.99, y) * 0.6) : y > 0.4 ? two(sh, th, sm(KY - 0.05, KY + 0.05, y)) : two(ft, sh, sm(0.075, 0.12, y));
  if (!K.skirt) b.raw(part(lo ? 'leg_lo' : 'leg'), K.trousers, { above: 0.85, flip: s > 0, bones: s > 0 ? toRight : undefined }); const v0 = b.pos.length / 3;
  const zc = HZ + 0.008;
  if (K.skirt) b.add(loft([[0.62, 0.066, 0.072, x, HZ], [0.48, 0.052, 0.058, x, zc], [0.40, 0.052, 0.060, x, zc], [0.32, 0.050, 0.060, x, zc], [0.2, 0.036, 0.042, x, zc], [0.10, 0.031, 0.037, x, zc], [0.06, 0.034, 0.045, x, zc]], seg), K.stocking, { w });
  else if (side === 'civilian') { // wide trousers with a pressed crease, turned up at the hem
    const rings = lo ? [[0.56, 0.062, 0.070], [0.47, 0.076, 0.084], [0.2, 0.070, 0.081], [0.075, 0.070, 0.084]] : [[0.585, 0.058, 0.066], [0.55, 0.070, 0.078], [0.50, 0.0765, 0.0845], [0.44, 0.0765, 0.0850], [0.36, 0.0735, 0.0830], [0.28, 0.0715, 0.0815], [0.20, 0.0700, 0.0805], [0.15, 0.0705, 0.0820], [0.118, 0.0720, 0.0850], [0.1165, 0.0755, 0.0885], [0.078, 0.0755, 0.0890], [0.074, 0.0735, 0.0870], [0.080, 0.0690, 0.0820]];
    b.add(loft(rings.map(([y, a, c]) => [y, a, c, x, zc + (y < 0.13 ? 0.004 : 0)]), lo ? 8 : 36, 'y', lo ? undefined : (an, y) => 1 + 0.030 * Math.abs(Math.cos(an)) ** 14 + 0.022 * Math.sin(an * 3 + y * 31) * sm(0.34, 0.14, y) + 0.012 * Math.sin(an * 5 - y * 50) * sm(0.60, 0.45, y)), K.trousers, { w });
  }
  else if (ger) b.add(loft((lo ? [[0.385, 0.071, 0.078], [0.2, 0.052, 0.058], [0.08, 0.044, 0.056]] : [[0.388, 0.066, 0.073], [0.385, 0.0725, 0.0800], [0.33, 0.0685, 0.0765], [0.26, 0.0625, 0.0705], [0.2, 0.053, 0.059], [0.15, 0.048, 0.054], [0.11, 0.046, 0.056], [0.07, 0.045, 0.060]]).map(([y, a, c]) => [y, a, c, x, zc]), seg), K.boot, { w });
  else {
    const rings = []; const n = lo ? 3 : 26; for (let i = 0; i <= n; i++) { const t = i / n, y = 0.405 - t * 0.265, cal = 0.047 + 0.0155 * Math.sin(Math.min(1, (1 - t) * 1.25) * Math.PI * 0.62), r = lo ? 0 : (i % 3 === 0 ? 0.0022 : i % 3 === 1 ? 0.0008 : -0.0012); rings.push([y, cal + r, cal * 1.12 + r, x, zc]); }
    b.add(loft(rings, seg), K.wrap, { w }); b.add(loft([[0.165, 0.044, 0.051, x, zc], [0.12, 0.045, 0.055, x, zc], [0.07, 0.045, 0.060, x, zc]], seg), K.boot, { w });
  }
  // foot along -Z
  b.add(loft([[0.082, 0.024, 0.030, x, 0.045, 2.2], [0.072, 0.034, 0.042, x, 0.052, 2.3], [0.02, 0.040, 0.050, x, 0.062, 2.3], [-0.05, 0.042, 0.043, x, 0.055, 2.3], [-0.11, 0.047, 0.034, x, 0.046, 2.4], [-0.16, 0.044, 0.029, x, 0.042, 2.4], [-0.19, 0.030, 0.020, x, 0.036, 2.2]], lo ? 7 : 16, 'z'), K.boot, { w: ft });
  b.add(loft([[0.086, 0.028, 0.009, x, 0.010, 3], [0.03, 0.041, 0.010, x, 0.010, 3], [-0.04, 0.040, 0.008, x, 0.012, 3], [-0.11, 0.050, 0.008, x, 0.010, 3], [-0.17, 0.046, 0.008, x, 0.010, 3], [-0.198, 0.028, 0.008, x, 0.011, 3]], lo ? 7 : 14, 'z'), mat(0x14110f, 0.9), { w: ft });
  if (!lo && !ger && !K.skirt) for (let i = 0; i < 4; i++) b.add(cylX(0.0022, 0.045, 5), mat(0x1a1310, 0.8), { p: [x, 0.094 - i * 0.0045, -0.050 - i * 0.018], r: [0, i % 2 ? 0.25 : -0.25, 0], w: ft });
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
  b.raw(part(lo ? 'torso_lo' : 'torso'), K.tunic);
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
      else { put(plate([[-0.019, -0.011], [0.019, -0.011], [0.019, 0.011], [-0.019, 0.011]], 0.0016), K.piping, 0, 0, 0); for (let i = 0; i < 4; i++) b.add(box(0.011, 0.0026, 0.0012, 0.0004), mat(0xb5b5ac, 0.55, 0.2), { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(-0.012 + i * 0.008, 0, 0.0022)).multiply(new THREE.Matrix4().makeRotationZ(i % 2 ? 0.8 : -0.8)), w: 3 }); }
    }
  }
  // back equipment

  if (ger) {
    const tin = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 0.12, 1.15)); tin.setPosition(-0.075, 0.975, 0.172); // gas mask tin
    b.add(cylY(0.048, 0.048, 0.235, lo ? 8 : 20), K.canister, { m: tin, w: 0 });
    if (!lo) { for (let i = 0; i < 5; i++) b.add(torus(0.048, 0.0022, 5, 20), K.canister, { m: tin, p: [0, -0.07 + i * 0.034, 0], r: [Math.PI / 2, 0, 0], w: 0 }); b.add(cylY(0.051, 0.051, 0.03, 20), K.canister, { m: tin, p: [0, 0.112, 0], w: 0 }); }
    b.add(crate(lo, 0.21, 0.19, 0.055, 0.02), K.pack, { p: [0.105, 0.93, 0.165], r: [0, 0.42, 0], w: 0 }); // bread bag
    if (!lo) { b.add(box(0.215, 0.11, 0.06, 0.02), K.pack, { p: [0.106, 0.975, 0.168], r: [0, 0.42, 0], w: 0 }); b.add(ball(0.062, 14, 10), mat(0x5a4632, 0.95, 0, C), { p: [0.135, 0.925, 0.215], s: [1, 1.35, 0.6], r: [0, 0.5, 0], w: 0 }); b.add(cylY(0.026, 0.022, 0.05, 12), mat(0x1c1c1c, 0.5, 0.2), { p: [0.135, 1.015, 0.215], w: 0 });
      b.add(box(0.12, 0.17, 0.02, 0.006), K.leather, { p: [-0.185, 0.90, 0.045], r: [0, 1.4, 0], w: 0 }); b.add(cylY(0.013, 0.015, 0.30, 10), mat(0x8a6640, 0.7, 0, KIND.wood), { p: [-0.205, 0.80, 0.05], r: [0.05, 0, 0], w: (x, y) => two(11, 0, sm(0.7, 0.92, y)) }); // spade
      b.add(cylY(0.008, 0.012, 0.29, 8), K.leather, { p: [-0.20, 0.87, -0.015], r: [0.12, 0, 0], w: (x, y) => two(11, 0, sm(0.75, 0.95, y)) }); }
    if (v === 1 || v === 4) { b.add(cylY(0.055, 0.055, 0.34, lo ? 8 : 16), v === 4 ? mat(0xffffff, 0.95, 0, KIND.camo) : mat(0x55604a, 0.95, 0, C), { p: [0, 1.30, 0.175], r: [0, 0, Math.PI / 2], w: 2 }); if (!lo) for (const x of [-0.1, 0.1]) b.add(torus(0.057, 0.005, 5, 18), K.leather, { p: [x, 1.30, 0.175], r: [0, Math.PI / 2, 0], w: 2 }); }
  } else {
    b.add(crate(lo, 0.30, 0.31, 0.12, 0.03), K.pack, { p: [0, 1.265, 0.177], w: 2 }); // pack with rolled blanket
    if (!lo) { b.add(box(0.31, 0.20, 0.128, 0.03), K.pack, { p: [0, 1.328, 0.179], w: 2 }); for (const x of [-0.08, 0.08]) { b.add(box(0.020, 0.29, 0.008, 0.002), K.leather, { p: [x, 1.27, 0.244], w: 2 }); b.add(box(0.026, 0.02, 0.012, 0.003), K.metal, { p: [x, 1.19, 0.246], w: 2 }); } }
    const roll = tube([[-0.178, 1.13, 0.182], [-0.183, 1.30, 0.182], [-0.165, 1.425, 0.182], [-0.09, 1.462, 0.182], [0.09, 1.462, 0.182], [0.165, 1.425, 0.182], [0.183, 1.30, 0.182], [0.178, 1.13, 0.182]], 0.042, lo ? 10 : 34, lo ? 5 : 12); b.add(roll, K.blanket, { w: 2 });
    if (!lo) for (const x of [-1, 1]) for (const y of [1.18, 1.34]) b.add(torus(0.043, 0.004, 5, 16), K.leather, { p: [x * 0.182, y, 0.182], r: [Math.PI / 2, 0, 0], w: 2 });
    b.add(crate(lo, 0.19, 0.19, 0.075, 0.02), K.canister, { p: [-0.185, 0.92, 0.075], r: [0, 1.2, 0], w: 0 }); // gas mask bag
    b.add(crate(lo, 0.19, 0.17, 0.055, 0.02), K.pack, { p: [0.165, 0.93, 0.115], r: [0, 0.95, 0], w: 0 }); // bread bag
    if (!lo) { b.add(box(0.195, 0.08, 0.08, 0.02), K.canister, { p: [-0.186, 0.985, 0.076], r: [0, 1.2, 0], w: 0 }); b.add(box(0.195, 0.09, 0.06, 0.02), K.pack, { p: [0.166, 0.975, 0.117], r: [0, 0.95, 0], w: 0 }); ribbon(b, [[0.95, 1.44], [0.35, 1.33], [-0.3, 1.18], [-1.1, 1.0]], 0.026, 0.0022, K.pack, 0.009, 18);
      b.add(cylY(0.013, 0.015, 0.27, 10), mat(0x8a6640, 0.7, 0, KIND.wood), { p: [0.20, 0.83, 0.02], r: [0.05, 0, 0], w: (x, y) => two(14, 0, sm(0.72, 0.92, y)) }); }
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
const TWEED = (c) => mat(c, 0.95, 0, C), HAIR = (c, light, tile) => ({ r: 0.62, m: 0, k: KIND.skin, c: new THREE.Color(c).multiplyScalar(light), strands: tile });
const PLAIN = (c) => mat(c, 0.95, 0, 8), BROWN_HAIR = [0.004, 0.90], GREY_HAIR = [0.004, 0.40], LONG_HAIR = [0.504, 0.40]; // PLAIN: hangs smooth, no creases at knee and elbow
// Even ones are men, odd ones women. 4 to 7 share voice and manner with 0 to 3 but wear other clothes.
const CIVIL = [
  { who: 0, tunic: TWEED(0x5a5046), trousers: TWEED(0x3f3b36), shirt: PLAIN(0xa9a292), tie: PLAIN(0x452a28), hat: PLAIN(0x3f3a34) },
  { who: 7, tunic: TWEED(0x64524b), skirt: PLAIN(0x3a3c42), scarf: PLAIN(0x9a876c), apron: PLAIN(0x9d968a), stocking: mat(0x6b574a, 0.8, 0, 8), shirt: PLAIN(0xa8a090), hem: 0.36 },
  { who: 6, tunic: TWEED(0x55534c), vest: PLAIN(0x3c3a37), trousers: TWEED(0x453d35), shirt: PLAIN(0xaaa496), hair: HAIR(0xffffff, 1.5, GREY_HAIR) },
  { who: 8, tunic: TWEED(0x4c5655), skirt: PLAIN(0x4c5655), belt: TWEED(0x363f3f), stocking: mat(0x7a6252, 0.7, 0, 8), shirt: PLAIN(0xb0a898), hair: HAIR(0xffdcc0, 2.2, LONG_HAIR), bun: true, hem: 0.44 },
  { who: 3, tunic: TWEED(0x474c54), trousers: TWEED(0x4a443b), shirt: PLAIN(0x9ba0a0), hair: HAIR(0xffe2c4, 1.7, BROWN_HAIR) },
  { who: 8, tunic: TWEED(0x4d443a), skirt: PLAIN(0x4d443a), belt: TWEED(0x3a332b), scarf: PLAIN(0x6d6a5e), stocking: mat(0x54463d, 0.8, 0, 8), shirt: PLAIN(0x8f8778), hem: 0.33 },
  { who: 6, tunic: TWEED(0x3b3b3d), vest: PLAIN(0x33312f), trousers: TWEED(0x37353a), shirt: PLAIN(0xa39d8f), hat: PLAIN(0x2c2b2b) },
  { who: 7, tunic: TWEED(0x6a604e), skirt: PLAIN(0x33363d), stocking: mat(0x76604f, 0.7, 0, 8), shirt: PLAIN(0xa8a294), belt: TWEED(0x2c2a28), hair: HAIR(0xffd9a8, 3.4, LONG_HAIR), bun: true, hem: 0.40 },
].map((k) => ({ boot: mat(0x1d1410, 0.42), collar: k.tunic, metal: mat(0x2c2622, 0.6), ...k }));
export const CIVILIANS = CIVIL.length;

// Cloth or hair round the head, open at the face. open(y) = half the width of the opening, as an angle; gap = how far off the skull.
function wrap(b, m, ys, open, gap, lo, strands, dy = 0, dz = 0) {
  const n = lo ? 12 : 64, pos = [], idx = [];
  for (const y of ys) { const [w, f, k] = skull(Math.max(-0.117, Math.min(0.117, y))), o = open(y), g = gap(y); for (let i = 0; i <= n; i++) { const a = o + (Math.PI * 2 - 2 * o) * (i / n), c = -Math.cos(a), e = strands ? (g + 0.004) * sm(0, 0.55, Math.min(a, Math.PI * 2 - a) - o + (o ? 0 : sm(0.100, 0.117, y) + 0.25 * sm(0.085, 0.1, y))) * (1 + 0.16 * Math.sin(a * 23 + y * 60) * Math.sin(a * 7)) - 0.004 : gap(y, a); pos.push(Math.sin(a) * (w + e), y + 1.655 + dy, c * ((c < 0 ? f : k) + e) - 0.018 + dz); } }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; idx.push(a, a + 1, c, a + 1, c + 1, c, a, c, a + 1, a + 1, c, c + 1); }
  const half = pos.length / 3, g = new THREE.BufferGeometry(); // two sides: the second copy of the points keeps its own normals
  const front = [], back = []; for (let i = 0; i < idx.length; i += 12) { front.push(...idx.slice(i, i + 6)); back.push(...idx.slice(i + 6, i + 12).map((q) => q + half)); }
  g.setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...pos], 3)); g.setIndex([...front, ...back]); g.computeVertexNormals();
  const v0 = b.map.length / 2; b.add(g, m, { w: (x, y) => two(3, 4, sm(1.52, 1.58, y)) });
  if (strands) for (let i = 0; i < half * 2; i++) { b.surf[(v0 + i) * 4] = 0.5; const col = i % half % (n + 1) / n, row = Math.floor(i % half / (n + 1)) / (ys.length - 1); b.map[(v0 + i) * 2] = strands[0] + 0.045 * (1 - Math.abs(col * 2 - 1)) + 0.002; b.map[(v0 + i) * 2 + 1] = strands[1] - 0.17 * row; } // painted hair, taken from the back of a head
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
  const w = (x, y) => { const r = sm(-0.11, 0.11, x), k = sm(0.99, 0.80, y) * 0.97, low = sm(0.54, 0.40, y) * 0.35; return [[0, 1 - k], [11, k * (1 - r) * (1 - low)], [14, k * r * (1 - low)], [r > 0.5 ? 15 : 12, k * low]]; };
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
  b.raw(part(lo ? 'torso_lo' : 'torso'), K.tunic, { u: PLAIN_FRONT, cut: K.skirt ? 1.035 : 0 });
  if (lo) b.add(loft([[1.475, 0.075, 0.070, 0, 0.01], [1.525, 0.066, 0.066, 0, 0.012]], 10), K.shirt, { w: 3 });
  else collar(b, { collar: K.shirt, shirt: K.shirt, slim: !!K.skirt });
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
// A woman's build: narrower waist, shoulders and arms.
function figure(b) {
  const P = b.pos, V = new THREE.Vector3(), A = new THREE.Vector3(), line = (s, p, q) => { const a = V3(J[p]), c = V3(J[q]); a.x *= s; c.x *= s; return [a, c.sub(a)]; };
  const arms = [-1, 1].map((s) => [line(-s, 'sh', 'el'), line(-s, 'el', 'wr')]);
  for (let i = 0; i < P.length; i += 3) {
    const [x, y, z] = [P[i], P[i + 1], P[i + 2]], v = i / 3 * 4; let armW = 0; for (let j = 0; j < 4; j++) if ([5, 6, 7, 8, 9, 10].includes(b.si[v + j])) armW += b.sw[v + j];
    if (armW > 0.05) { let best = 9, to = null; for (const [a, d] of arms[x < 0 ? 0 : 1]) { const t = Math.min(1, Math.max(0, V.set(x, y, z).sub(a).dot(d) / d.lengthSq())); A.copy(a).addScaledVector(d, t); const l = A.distanceTo(V.set(x, y, z)); if (l < best) { best = l; to = A.clone(); } } const k = 0.17 * armW; P[i] += (to.x - x) * k; P[i + 1] += (to.y - y) * k; P[i + 2] += (to.z - z) * k; }
    if (y > 1.5 || y < 0.95) continue; const body = 1 - Math.min(1, armW), wst = 1 - 0.13 * Math.exp(-(((y - 1.09) / 0.10) ** 2)) * body, sh = 1 - 0.05 * sm(1.28, 1.40, y);
    P[i] *= wst * sh; P[i + 2] = P[i + 2] * wst - (z < 0 ? 0.020 * Math.exp(-(((y - 1.285) / 0.055) ** 2) - (((Math.abs(x) - 0.070) / 0.050) ** 2)) * body : 0);
  }
}

// Hair grown from the skin of the head itself: the same corners, lifted along the locks, thin at the hairline.
function hairOn(b, K, lo) {
  const H = PEOPLE[K.who], k = lo ? lightHead(H.head) : headPart(H.head), n = k.count, ey = MESH.eyes[H.head][1], thick = K.bun ? 0.013 : 0.0085, p = Float32Array.from(k.p), m = new Float32Array(n), top = Math.max(...Array.from({ length: n }, (_, i) => k.p[i * 3 + 1]));
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a = Math.abs(Math.atan2(x, -(z + 0.007))), ear = sm(1.30, 1.40, a) * sm(2.10, 1.98, a) * sm(ey + 0.030, ey + 0.014, y);
    const low = K.bun ? 1.560 : 1.582, line = ey + 0.066 - 0.010 * sm(0.75, 0.25, a) + (K.bun ? -0.012 : 0) * sm(0.55, 1.0, a);
    m[i] = Math.max(sm(1.48, 1.62, a) * sm(low, low + 0.030, y), sm(1.12, 1.30, a) * sm(ey + 0.006, ey + 0.026, y), sm(line, line + 0.013, y)) * (1 - ear);
    const lock = 1 + 0.22 * Math.sin(a * 17 + y * 90) * Math.sin(a * 6 + y * 40) + 0.10 * Math.sin(a * 41 - y * 70), lift = -0.0012 + m[i] * (0.0025 + thick * lock * (0.55 + 0.45 * sm(ey + 0.02, top, y)));
    p[i * 3] += k.n[i * 3] * lift; p[i * 3 + 1] += k.n[i * 3 + 1] * lift; p[i * 3 + 2] += k.n[i * 3 + 2] * lift;
  }
  const idx = []; for (let i = 0; i < k.i.length; i += 3) { const [q, r, t] = [k.i[i], k.i[i + 1], k.i[i + 2]]; if (Math.max(m[q], m[r], m[t]) > 0.03) idx.push(q, r, t); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); // the corners at the back are doubled: both lean the same way
  const N = g.attributes.normal, at = {}; for (let i = 0; i < n; i++) { const key = `${k.p[i * 3]},${k.p[i * 3 + 1]},${k.p[i * 3 + 2]}`, o = at[key]; if (o === undefined) at[key] = i; else { const v = new THREE.Vector3(N.getX(i) + N.getX(o), N.getY(i) + N.getY(o), N.getZ(i) + N.getZ(o)).normalize(); N.setXYZ(i, v.x, v.y, v.z); N.setXYZ(o, v.x, v.y, v.z); } }
  const v0 = b.map.length / 2; b.raw({ ...k, p, n: N.array, i: idx }, { ...K.hair, r: 0.58 }, { plain: true });
  for (let i = 0; i < n; i++) { const a = Math.abs(Math.atan2(p[i * 3], -(p[i * 3 + 2] + 0.007))) / Math.PI; b.map[(v0 + i) * 2] = K.hair.strands[0] + 0.002 + 0.042 * (1 - a); b.map[(v0 + i) * 2 + 1] = K.hair.strands[1] - 0.17 * Math.min(1, (top - p[i * 3 + 1]) / 0.19 + 0.25 * (1 - a)); } // painted hair, taken from the back of a head
}
function headwear(b, K, lo) {
  if (K.hat) { // flat cap
    b.add(loft([[1.700, 0.082, 0.100, 0, -0.012], [1.716, 0.092, 0.112, 0, -0.016], [1.752, 0.108, 0.128, 0, -0.018], [1.772, 0.102, 0.118, 0, -0.018], [1.782, 0.090, 0.103, 0, -0.017], [1.788, 0.066, 0.076, 0, -0.014]], lo ? 10 : 48, 'y', lo ? undefined : (an, y) => 1 + 0.018 * Math.sin(an * 4 + 1) * sm(1.72, 1.76, y) + 0.010 * Math.sin(an * 9 + y * 60) * sm(1.72, 1.76, y)), K.hat, { w: 4 });
    b.add(loft([[-0.165, 0.030, 0.004, 0, 1.704], [-0.150, 0.058, 0.005, 0, 1.708], [-0.120, 0.074, 0.006, 0, 1.714], [-0.080, 0.078, 0.006, 0, 1.720]], lo ? 6 : 18, 'z'), K.hat, { w: 4 });
  }
  const crown = lo ? [0.117, 0.112, 0.10, 0.085] : [0.117, 0.116, 0.113, 0.108, 0.101, 0.092, 0.081];
  if (K.scarf) {
    wrap(b, K.scarf, [...crown, 0.0695, 0.0675, 0.064, 0.059, 0.052, 0.044, 0.034, 0.02, 0, -0.03, -0.06, -0.085, -0.105, -0.13], (y) => (y > 0.069 ? 0 : 0.95 * Math.sqrt(sm(0.082, 0.030, y)) * (1 - 0.55 * sm(-0.05, -0.12, y))), (y, a = 0) => 0.013 + 0.018 * sm(-0.02, -0.12, y) + 0.0030 * Math.sin(a * 9 + y * 55) * sm(0.075, 0.0, y) * sm(0, 0.5, Math.min(a, Math.PI * 2 - a) - 0.9), lo, null, -0.012, 0.004);
    if (!lo) { b.add(ball(0.018, 10, 7), K.scarf, { p: [0, 1.532, -0.092], s: [1.3, 0.9, 0.8], w: 3 }); for (const s of [-1, 1]) b.add(loft([[1.53, 0.010, 0.006, s * 0.008, -0.094], [1.46, 0.022, 0.005, s * 0.028, -0.112]], 8), K.scarf, { w: 3 }); }
  }
  if (K.hair) { // combed back from the forehead; the edge lies on the hair painted on the head
    const [dy, dz] = PEOPLE_FIT[K.who] || [0, 0]; hairOn(b, K, lo);
    if (K.bun) { const v0 = b.map.length / 2; b.add(ball(0.040, lo ? 8 : 18, lo ? 6 : 14), K.hair, { p: [0, 1.665 + dy, 0.102 + dz], s: [1.2, 0.95, 0.80], w: 4 }); for (let i = v0; i < b.map.length / 2; i++) { b.map[i * 2] = K.hair.strands[0] + 0.03 * Math.abs(b.pos[i * 3]) / 0.05; b.map[i * 2 + 1] = K.hair.strands[1] - 0.10 * (b.pos[i * 3 + 1] - 1.62) / 0.09; } }
  }
}
// How much lower and further forward some heads sit than the first one.
const PEOPLE_FIT = { 6: [-0.010, 0.006], 7: [-0.016, 0.008], 8: [-0.013, 0.008] };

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
}
function civilianGeometry(v, lo) {
  const K = CIVIL[v % CIVIL.length], b = new Builder(), vox = lo ? 0.03 : 0.013, skin = skinFor(K.skirt ? 2 : 0);
  clothes(b, K, lo); head(b, K.who, lo, !!K.hair); headwear(b, K, lo); for (const s of [-1, 1]) leg(b, s, K, 'civilian', lo);
  b.bake(vox, 0.9); softShade(b, lo);
  for (const s of [-1, 1]) { arm(b, s, K, skin, lo, 'civilian'); b.bake(vox, 0.7); }
  if (K.skirt) figure(b);
  return soil(b, 0.12).build();
}

// How long he has been out here, 0 to 1. Cloth and skin carry it where hard parts carry their metal.
export function soil(b, d) { for (let i = 0; i < b.surf.length; i += 4) if ([C, KIND.skin, 8, W].includes(b.surf[i + 2])) b.surf[i + 1] = d; return b; }
const DIRT = [0.45, 0.8, 0.6, 0.35, 1, 0.7];
const cache = {};
export function soldierGeometry(side, v, lo) {
  const key = side + v + (lo ? 'lo' : 'hi'); if (cache[key]) return cache[key];
  const done = (g) => { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1.5), new THREE.Vector3(1, 2, 1.5)); return (cache[key] = g); };
  if (side === 'civilian') return done(civilianGeometry(v, lo));
  const K = KIT[side], b = new Builder(), vox = lo ? 0.03 : 0.013;
  const shade = [1, 0.88, 1.08, 0.95, 0.82, 1.02][v % MEN], K2 = { ...K, tunic: { ...K.tunic, c: K.tunic.c.clone().multiplyScalar(shade) }, trousers: { ...K.trousers, c: K.trousers.c.clone().multiplyScalar([1, 1.1, 0.92, 1.05, 0.88, 0.97][v % MEN]) } };
  if (side === 'poland') K2.collar = K2.tunic;
  torso(b, side, K2, v, lo); head(b, v % MEN, lo); (CAPS(v) ? cap : helmet)(b, side, K2, lo); if (v === 2) foliage(b, side, lo); if (v === 5) leader(b, K2, lo); for (const s of [-1, 1]) leg(b, s, K2, side, lo);
  b.bake(vox, 0.9); softShade(b, lo);
  const skin = mat([0xd2ae98, 0xc49c84, 0xd6b29c][v % 3], 0.62, 0, KIND.skin);
  for (const s of [-1, 1]) { arm(b, s, K2, skin, lo, side); b.bake(vox, 0.7); }
  return done(soil(b, DIRT[v % MEN]).build());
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
  const key = side + v; if (ready[key]) return ready[key];
  const hi = soldierGeometry(side, v, false), lo = soldierGeometry(side, v, true), [light, coarse] = lightRanges(lo), { geometry, ranges } = joined([[hi, [0, hi.index.count]], [lo, light], [lo, coarse]], hi);
  geometry.setDrawRange(...ranges[0]); return (ready[key] = { geometry, look: ranges[0], shadow: ranges[1], shadowFar: ranges[2] });
}
// Further off: the light body and the gun in one, drawn at once, and a coarser pair for the shadow. gun: from weaponData, or null.
export function farBody(side, v, gun) {
  const key = side + v + (gun ? gun.id : ''); if (ready[key + 'far']) return ready[key + 'far'];
  const lo = soldierGeometry(side, v, true), [light, coarse] = lightRanges(lo), { geometry, ranges: r } = joined(gun ? [[lo, light], [gun.merged, gun.ranges[1], GUN_BONE], [lo, coarse], [gun.merged, gun.ranges[2], GUN_BONE]] : [[lo, light], [lo, coarse]], lo), h = r.length / 2, both = i => [r[i][0], r.slice(i, i + h).reduce((n, q) => n + q[1], 0)];
  geometry.setDrawRange(...both(0)); return (ready[key + 'far'] = { geometry, look: both(0), shadow: both(h) });
}
export const skinFor = v => mat([0xd2ae98, 0xc49c84, 0xd6b29c][v % 3], 0.62, 0, KIND.skin);
export const kitFor = side => KIT[side];
