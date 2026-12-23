// Soldier bodies: one merged skinned mesh per side and variant, plus a light version for distance.
import * as THREE from 'three';
import { Builder, mat, KIND, box, loft, cylY, cylZ, cylX, ball, torus, plate, tube } from './geo.js';
import { MESH } from './kit.js';

// Unpack the draped uniform, heads and hands.
const bytes = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
const part = n => { const k = MESH[n]; if (!k.count) { k.p = Float32Array.from(bytes(k.p, Int16Array), v => v / 16000); k.n = Float32Array.from(bytes(k.n, Int8Array), v => v / 127); k.u = Float32Array.from(bytes(k.u, Uint16Array), v => v / 65535); k.i = bytes(k.i, Uint16Array); k.j = bytes(k.j, Uint8Array); k.w = Float32Array.from(bytes(k.w, Uint8Array), v => v / 255); k.count = k.p.length / 3; } return k; };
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
    tunic: mat(0x8d7b52, 0.93, 0, C), trousers: mat(0x86744c, 0.93, 0, C), collar: mat(0x8d7b52, 0.93, 0, C), helmet: mat(0x6b5a30, 0.95, 0, 0),
    leather: mat(0x6a4123, 0.58, 0, L), boot: mat(0x4a2c1a, 0.52, 0, L), pack: mat(0x8b8262, 0.96, 0, W), metal: mat(0xa9aaa6, 0.4, 0.5), piping: mat(0x1f2c52, 0.8), canister: mat(0x8d8058, 0.95, 0, W), wrap: mat(0x8a7850, 0.96, 0, W), blanket: mat(0x7a6a48, 0.97, 0, C),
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

function ribbon(b, path, w, t, m, off = 0.006, seg = 14, bones = torsoW) { // strap lying on the tunic, path of [angle,y]
  const cv = new THREE.CatmullRomCurve3(path.map(([a, y]) => new THREE.Vector3(a, y, 0))), pos = [], idx = [], P = [], NN = [], up = new THREE.Vector3(), side = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { const q = cv.getPoint(i / seg); P.push(new THREE.Vector3(...onTorso(q.x, q.y, off))); NN.push(surface(q.x, q.y).n); }
  for (let i = 0; i <= seg; i++) {
    const p = P[i]; up.copy(P[Math.min(seg, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); n.copy(NN[i]); side.crossVectors(up, n).normalize();
    for (const [s, o] of [[-1, -t], [-1, t], [1, t], [1, -t]]) pos.push(p.x + side.x * s * w / 2 + n.x * o, p.y + side.y * s * w / 2 + n.y * o, p.z + side.z * s * w / 2 + n.z * o);
    if (i) for (let k = 0; k < 4; k++) { const a = (i - 1) * 4 + k, d = (i - 1) * 4 + (k + 1) % 4; idx.push(a, a + 4, d, d, a + 4, d + 4); }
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
const ROWS = [0.118, 0.112, 0.10, 0.085, 0.068, 0.054, 0.044, 0.038, 0.034, 0.031, 0.028, 0.025, 0.022, 0.018, 0.014, 0.010, 0.006, 0.001, -0.004, -0.009, -0.014, -0.019, -0.024, -0.029, -0.034, -0.040, -0.045, -0.049, -0.052, -0.0545, -0.0568, -0.0585, -0.0602, -0.0625, -0.065, -0.068, -0.071, -0.075, -0.080, -0.086, -0.092, -0.098, -0.105, -0.112, -0.118];
const TONES = [0xffffff, 0xf0ddcf, 0xfff4ec], SKIN = [0xc89878, 0xbd8a68, 0xd0a384];
function head(b, side, v, lo) {
  if (!lo) {
    b.raw(part('head' + v % 3), mat(TONES[v % 3], 0.56, 0, KIND.skin));
    for (const s of [-1, 1]) {
      const [x, y, z] = [s * -MESH.eye[0][0], MESH.eye[0][1], MESH.eye[0][2]];
      b.add(ball(0.0121, 14, 10), mat(0xcfc6b8, 0.22), { p: [x, y, z], w: 4 }); b.add(ball(0.0060, 12, 6), mat([0x4d6a7d, 0x4a3420, 0x5f7360][v % 3], 0.12), { p: [x, y - 0.0008, z - 0.0083], s: [1, 1, 0.68], w: 4 }); b.add(ball(0.0028, 8, 5), mat(0x050505, 0.08), { p: [x, y - 0.0008, z - 0.0113], s: [1, 1, 0.5], w: 4 });
    }
    return;
  }
  const tone = [0xc89878, 0xbd8a68, 0xd0a384][v % 3], skin = mat(tone, 0.62, 0, KIND.skin), nu = lo ? 12 : 34, nv = lo ? 9 : ROWS.length - 1;
  const wide = [1, 1.05, 0.96][v % 3], jaw = [1, 1.08, 0.92][v % 3], nose = [1, 0.85, 1.15][v % 3];
  const pos = [], col = [], idx = [], g2 = (x, y, a, c, s, t) => Math.exp(-(((x - a) / s) ** 2 + ((y - c) / t) ** 2));
  const brow = new THREE.Color([0x4b3423, 0x2f2118, 0x6b4d2c][v % 3]), lip = new THREE.Color(0x9c5b4c), stub = new THREE.Color(0x5b4a40), base = skin.c, tmp = new THREE.Color();
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const u = i / nu * 2 - 1, an = Math.PI * Math.sign(u) * Math.abs(u) ** 1.35; // more columns at the front of the face
    const fy = lo ? 0.118 - 0.236 * j / nv : ROWS[j], [hw, hf, hb] = skull(fy), sx = Math.sin(an), cz = -Math.cos(an), front = Math.max(0, -cz), ex = 2 / 2.25;
    let X = Math.sign(sx) * Math.abs(sx) ** ex * hw * wide * (fy < -0.04 ? 1 + (jaw - 1) * 0.8 : 1), Z = Math.sign(cz) * Math.abs(cz) ** ex * (cz < 0 ? hf : hb);
    const F = sm(0.3, 0.65, front), A = Math.abs(X), k = F; let d = 0;
    d += 0.0215 * nose * g2(X, fy, 0, -0.021, 0.0105, 0.0125) + 0.0125 * nose * g2(X, fy, 0, 0.001, 0.0078, 0.017) + 0.0055 * g2(A, fy, 0.0125, -0.027, 0.006, 0.007);
    d += 0.0055 * g2(A, fy, 0.027, 0.029, 0.020, 0.007) - 0.0095 * g2(A, fy, 0.031, 0.011, 0.014, 0.0095) - 0.004 * g2(X, fy, 0, 0.018, 0.009, 0.007) + 0.005 * g2(A, fy, 0.046, -0.016, 0.016, 0.013);
    d -= 0.0055 * g2(A, fy, 0.045, -0.050, 0.013, 0.017); d += 0.0062 * g2(X, fy, 0, -0.0525, 0.022, 0.0048) + 0.0068 * g2(X, fy, 0, -0.0645, 0.018, 0.0052) - 0.0050 * g2(X, fy, 0, -0.0585, 0.026, 0.0020) - 0.0045 * g2(X, fy, 0, -0.076, 0.024, 0.0055) + 0.0075 * jaw * g2(X, fy, 0, -0.094, 0.020, 0.011) - 0.002 * g2(X, fy, 0, -0.041, 0.004, 0.006);
    Z -= d * F; pos.push(X, fy + 1.655, Z - 0.018);
    tmp.copy(base);
    tmp.lerp(stub, 0.42 * F * sm(-0.030, -0.055, fy) * [1, 0.35, 0.8][v % 3]);
    tmp.lerp(lip, 0.8 * k * Math.max(g2(X, fy, 0, -0.0530, 0.021, 0.0045), g2(X, fy, 0, -0.0640, 0.018, 0.0050))); tmp.lerp(new THREE.Color(0x3a1a14), 0.8 * k * g2(X, fy, 0, -0.0585, 0.024, 0.0016));
    tmp.lerp(brow, 0.9 * k * g2(A, fy, 0.030, 0.0275 - (A - 0.03) * 0.1, 0.016, 0.0036)); tmp.lerp(stub, 0.35 * k * g2(A, fy, 0.031, 0.010, 0.017, 0.009));
    tmp.lerp(new THREE.Color(0xb86a55), 0.25 * k * (g2(A, fy, 0.043, -0.024, 0.016, 0.016) + g2(X, fy, 0, -0.022, 0.012, 0.01)));
    if (cz > 0.05 || fy > 0.055) tmp.lerp(brow, 0.85 * sm(-0.045, -0.02, fy) * Math.max(sm(0.05, 0.3, cz), sm(0.055, 0.07, fy)));
    col.push(tmp.clone());
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, c = j * nu + (i + 1) % nu; idx.push(a, c, a + nu, c, c + nu, a + nu); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  let n = 0; b.add(g, skin, { w: 4, tint: (x, y, z, c) => c.copy(col[n++]) });
  if (!lo) for (const s of [-1, 1]) {
    const ex = s * 0.0305 * wide, ey = 1.667, ez = -0.0845;
    b.add(ball(0.0118, 12, 8), mat(0xd9d2c6, 0.25), { p: [ex, ey, ez], w: 4 }); b.add(ball(0.0062, 10, 6), mat([0x4d6a7d, 0x4a3420, 0x5f7360][v % 3], 0.15), { p: [ex, ey, ez - 0.0078], s: [1, 1, 0.68], w: 4 }); b.add(ball(0.003, 8, 5), mat(0x050505, 0.1), { p: [ex, ey, ez - 0.0112], s: [1, 1, 0.5], w: 4 });
    for (const [dy] of [[1], [-1]]) b.add(new THREE.SphereGeometry(0.0132, 10, 5, 0, Math.PI * 2, 0, dy > 0 ? 0.95 : 0.8), skin, { p: [ex, ey, ez], r: [dy > 0 ? -0.48 : Math.PI + 0.42, 0, 0], w: 4 });
    b.add(ball(0.02, 9, 7), skin, { p: [s * 0.0755 * wide, 1.652, 0.002], s: [0.35, 1.45, 0.9], r: [0.15, 0, 0], w: 4 });
  }
  b.add(loft([[1.46, 0.062, 0.062, 0, 0.012], [1.52, 0.056, 0.058, 0, 0.010], [1.60, 0.055, 0.058, 0, 0.014]], lo ? 8 : 16), skin, { w: (x, y) => two(3, 4, sm(1.52, 1.58, y)) });
}

function helmet(b, side, K, lo) {
  const seg = lo ? 14 : 36, pos = [], idx = [], ger = side === 'germany', rows = lo ? 5 : 14, P = (x, y, z) => pos.push(x, y, z);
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
  b.add(g, K.helmet, { w: 4 });
  if (lo) return;
  for (const s of [-1, 1]) b.add(tube([[s * 0.092, 1.685, -0.005], [s * 0.081, 1.62, -0.018], [s * 0.052, 1.562, -0.045], [0, 1.538, -0.066]], 0.0028, 12, 5), K.leather, { s: [1, 1, 1], w: 4 });
  if (ger) {
    for (const s of [-1, 1]) b.add(ball(0.0055, 8, 5), K.helmet, { p: [s * 0.104, 1.708, -0.018], w: 4 });
    // tricolour shield decal, right side
    const m = new THREE.Matrix4().makeRotationY(Math.PI / 2 + 0.06); m.setPosition(0.1025, 1.712, 0.022);
    for (const [c, y0, y1] of [[0x141414, 0.006, 0.017], [0xd8d6cc, -0.004, 0.006], [0x8e1f1c, -0.015, -0.004]]) b.add(plate([[-0.012, y1], [-0.012, y0], [0.012 * (y0 < -0.01 ? 0 : 1), y0], [0.012, y1]].map(([x, y]) => [y0 < -0.01 && y === y0 ? 0 : x, y]), 0.002), mat(c, 0.6), { m, w: 4 });
  }
}

function hand(b, bone, x, side, m) { // simple fist for distance
  b.add(loft([[WY + 0.03, 0.024, 0.030, x, SZ], [WY - 0.085, 0.015, 0.041, x, SZ, 2.8]], 6), m, { w: bone }); b.add(box(0.035, 0.05, 0.075), m, { p: [x - side * 0.02, WY - 0.10, SZ], w: bone });
}

export function arm(b, s, K, skin, lo, side, bare) {
  const o = { flip: s > 0, bones: s > 0 ? toRight : undefined, plain: false }, chest = 2;
  b.raw(part(lo ? 'sleeve_lo' : 'sleeve'), K.tunic, o);
  if (lo) { const v0 = b.pos.length / 3; hand(b, s < 0 ? 7 : 10, s * SX, s, skin); b.move(TO_BIND, v0); return; }
  b.raw(part('hand'), { ...skin, c: skin.c.clone().multiplyScalar(0.72) }, { ...o, plain: true });
  if (bare || side === 'civilian') return;
  // shoulder strap
  ribbon(b, [[s * 1.62, 1.452], [s * 1.60, 1.470], [s * 1.57, 1.485], [s * 1.55, 1.492]], 0.044, 0.003, side === 'germany' ? K.collar : K.tunic, 0.007, 8, () => [[chest, 1]]);
}

function leg(b, s, K, side, lo) {
  const x = s * HX, [th, sh, ft] = s < 0 ? [11, 12, 13] : [14, 15, 16], seg = lo ? 8 : 18, ger = side === 'germany';
  const w = (_, y) => y > 0.7 ? two(th, 0, sm(0.88, 0.99, y) * 0.6) : y > 0.4 ? two(sh, th, sm(KY - 0.05, KY + 0.05, y)) : two(ft, sh, sm(0.075, 0.12, y));
  if (!K.skirt) b.raw(part(lo ? 'leg_lo' : 'leg'), K.trousers, { flip: s > 0, bones: s > 0 ? toRight : undefined }); const v0 = b.pos.length / 3;
  const zc = HZ + 0.008;
  if (K.skirt) b.add(loft([[0.62, 0.066, 0.072, x, HZ], [0.48, 0.052, 0.058, x, zc], [0.40, 0.052, 0.060, x, zc], [0.32, 0.050, 0.060, x, zc], [0.2, 0.036, 0.042, x, zc], [0.10, 0.031, 0.037, x, zc], [0.06, 0.034, 0.045, x, zc]], seg), K.stocking, { w });
  else if (side === 'civilian') b.add(loft([[0.50, 0.074, 0.082, x, zc], [0.36, 0.070, 0.080, x, zc], [0.2, 0.067, 0.078, x, zc], [0.085, 0.068, 0.082, x, zc + 0.004], [0.075, 0.060, 0.074, x, zc + 0.004]], seg), K.trousers, { w });
  else if (ger) b.add(loft((lo ? [[0.37, 0.062, 0.068], [0.2, 0.052, 0.058], [0.08, 0.044, 0.056]] : [[0.375, 0.057, 0.064], [0.372, 0.0635, 0.0705], [0.33, 0.063, 0.071], [0.26, 0.060, 0.068], [0.2, 0.053, 0.059], [0.15, 0.048, 0.054], [0.11, 0.046, 0.056], [0.07, 0.045, 0.060]]).map(([y, a, c]) => [y, a, c, x, zc]), seg), K.boot, { w });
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
  p.addScaledVector(out, o + low * tip * 0.004); p.y += y; return p;
}
// Stand-and-fall collar grown from the neck edge of the tunic.
function collar(b, K) {
  const n = 56, pos = [], idx = [], rows = 9, R = [0, 1, 1.5, 2, 2.5, 3, 3.7, 4.4, 5];
  for (const r of R) for (let i = 0; i <= n; i++) pos.push(...collarPoint(i / n * Math.PI * 2, r).toArray());
  for (let r = 0; r < rows - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const q = 8 * (n + 1) + Math.round(n / 4); if (g.attributes.normal.getX(q) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  b.add(g, K.collar, { w: 3 });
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
  if (lo) { b.add(loft([[1.475, 0.075, 0.070, 0, 0.01], [1.525, 0.066, 0.066, 0, 0.012]], 10), K.collar, { w: 3 }); }
  // ammunition pouches
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = s * (0.42 + i * 0.30);
    if (lo) { if (i === 1) mount(b, box(0.17, 0.085, 0.04), K.leather, a, 1.035, 0.02); continue; }
    if (ger) { mount(b, box(0.056, 0.078, 0.034, 0.006), K.leather, a, 1.035, 0.024, 0); mount(b, box(0.058, 0.034, 0.038, 0.006), K.leather, a, 1.062, 0.025, 0); mount(b, box(0.012, 0.045, 0.006, 0.002), K.leather, a, 1.03, 0.045, 0); mount(b, ball(0.004, 6, 4), K.metal, a, 1.013, 0.048, 0); }
    else { mount(b, box(0.058, 0.092, 0.036, 0.010), K.leather, a, 1.025, 0.024, 0); mount(b, box(0.060, 0.050, 0.040, 0.010), K.leather, a, 1.052, 0.026, 0); mount(b, ball(0.005, 6, 4), K.metal, a, 1.028, 0.048, 0); }
  }
  // shoulder straps meeting at the back
  if (!lo) for (const s of [-1, 1]) {
    ribbon(b, [[s * 0.72, 1.06], [s * 0.70, 1.2], [s * 0.66, 1.33], [s * 0.80, 1.42], [s * 1.15, 1.468], [s * 1.57, 1.487], [s * 2.05, 1.478], [s * 2.45, 1.42], [s * 2.75, 1.34], [Math.PI * s * 0.985, 1.24]], 0.030, 0.0028, K.leather, 0.008, 34);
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
    b.add(box(0.21, 0.19, 0.055, 0.02), K.pack, { p: [0.105, 0.93, 0.165], r: [0, 0.42, 0], w: 0 }); // bread bag
    if (!lo) { b.add(box(0.215, 0.11, 0.06, 0.02), K.pack, { p: [0.106, 0.975, 0.168], r: [0, 0.42, 0], w: 0 }); b.add(ball(0.062, 14, 10), mat(0x5a4632, 0.95, 0, C), { p: [0.135, 0.925, 0.215], s: [1, 1.35, 0.6], r: [0, 0.5, 0], w: 0 }); b.add(cylY(0.026, 0.022, 0.05, 12), mat(0x1c1c1c, 0.5, 0.2), { p: [0.135, 1.015, 0.215], w: 0 });
      b.add(box(0.12, 0.17, 0.02, 0.006), K.leather, { p: [-0.185, 0.90, 0.045], r: [0, 1.4, 0], w: 0 }); b.add(cylY(0.013, 0.015, 0.30, 10), mat(0x8a6640, 0.7, 0, KIND.wood), { p: [-0.205, 0.80, 0.05], r: [0.05, 0, 0], w: (x, y) => two(11, 0, sm(0.7, 0.92, y)) }); // spade
      b.add(cylY(0.008, 0.012, 0.29, 8), K.leather, { p: [-0.20, 0.87, -0.015], r: [0.12, 0, 0], w: (x, y) => two(11, 0, sm(0.75, 0.95, y)) }); }
    if (v === 1) { b.add(cylY(0.055, 0.055, 0.34, lo ? 8 : 16), mat(0x55604a, 0.95, 0, C), { p: [0, 1.30, 0.175], r: [0, 0, Math.PI / 2], w: 2 }); if (!lo) for (const x of [-0.1, 0.1]) b.add(torus(0.057, 0.005, 5, 18), K.leather, { p: [x, 1.30, 0.175], r: [0, Math.PI / 2, 0], w: 2 }); }
  } else {
    b.add(box(0.30, 0.31, 0.12, 0.03), K.pack, { p: [0, 1.265, 0.177], w: 2 }); // pack with rolled blanket
    if (!lo) { b.add(box(0.31, 0.20, 0.128, 0.03), K.pack, { p: [0, 1.328, 0.179], w: 2 }); for (const x of [-0.08, 0.08]) { b.add(box(0.020, 0.29, 0.008, 0.002), K.leather, { p: [x, 1.27, 0.244], w: 2 }); b.add(box(0.026, 0.02, 0.012, 0.003), K.metal, { p: [x, 1.19, 0.246], w: 2 }); } }
    const roll = tube([[-0.178, 1.13, 0.182], [-0.183, 1.30, 0.182], [-0.165, 1.425, 0.182], [-0.09, 1.462, 0.182], [0.09, 1.462, 0.182], [0.165, 1.425, 0.182], [0.183, 1.30, 0.182], [0.178, 1.13, 0.182]], 0.042, lo ? 10 : 34, lo ? 5 : 12); b.add(roll, K.blanket, { w: 2 });
    if (!lo) for (const x of [-1, 1]) for (const y of [1.18, 1.34]) b.add(torus(0.043, 0.004, 5, 16), K.leather, { p: [x * 0.182, y, 0.182], r: [Math.PI / 2, 0, 0], w: 2 });
    b.add(box(0.19, 0.19, 0.075, 0.02), K.canister, { p: [-0.185, 0.92, 0.075], r: [0, 1.2, 0], w: 0 }); // gas mask bag
    b.add(box(0.19, 0.17, 0.055, 0.02), K.pack, { p: [0.165, 0.93, 0.115], r: [0, 0.95, 0], w: 0 }); // bread bag
    if (!lo) { b.add(box(0.195, 0.08, 0.08, 0.02), K.canister, { p: [-0.186, 0.985, 0.076], r: [0, 1.2, 0], w: 0 }); b.add(box(0.195, 0.09, 0.06, 0.02), K.pack, { p: [0.166, 0.975, 0.117], r: [0, 0.95, 0], w: 0 }); ribbon(b, [[0.95, 1.44], [0.35, 1.33], [-0.3, 1.18], [-1.1, 1.0]], 0.026, 0.0022, K.pack, 0.007, 18);
      b.add(cylY(0.013, 0.015, 0.27, 10), mat(0x8a6640, 0.7, 0, KIND.wood), { p: [0.20, 0.83, 0.02], r: [0.05, 0, 0], w: (x, y) => two(14, 0, sm(0.72, 0.92, y)) }); }
  }
}

// ---- civilians ----
// 0 a man in a jacket and flat cap, 1 a woman with a headscarf, 2 an old man, bareheaded, 3 a woman with her hair up.
const TWEED = (c) => mat(c, 0.95, 0, C);
const CIVIL = [
  { tunic: TWEED(0x4a4139), trousers: TWEED(0x35332f), shirt: TWEED(0xb9b2a0), hat: TWEED(0x3d3a36) },
  { tunic: TWEED(0x5a3a3c), skirt: TWEED(0x3a3d46), scarf: TWEED(0x9a8f7c), stocking: mat(0x7d6352, 0.8, 0, C), shirt: TWEED(0xc7beaa) },
  { tunic: TWEED(0x54534e), trousers: TWEED(0x40372e), shirt: TWEED(0xc9c3b4), hair: mat(0x9b968c, 0.95) },
  { tunic: TWEED(0x34464a), skirt: TWEED(0x34464a), stocking: mat(0x6f5748, 0.8, 0, C), shirt: TWEED(0xcfc5b0), hair: mat(0x3a261a, 0.8), bun: true },
].map((k) => ({ boot: mat(0x2a1d16, 0.5, 0, L), collar: k.tunic, metal: mat(0x2c2622, 0.6), ...k }));

// Cloth or hair round the head, open at the face. open(y) = half the width of the opening, as an angle; gap = how far off the skull.
function wrap(b, m, ys, open, gap, lo) {
  const n = lo ? 12 : 30, pos = [], idx = [];
  for (const y of ys) { const [w, f, k] = skull(Math.max(-0.117, Math.min(0.117, y))), o = open(y), g = gap(y); for (let i = 0; i <= n; i++) { const a = o + (Math.PI * 2 - 2 * o) * (i / n), c = -Math.cos(a); pos.push(Math.sin(a) * (w + g), y + 1.655, c * ((c < 0 ? f : k) + g) - 0.018); } }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; idx.push(a, a + 1, c, a + 1, c + 1, c, a, c, a + 1, a + 1, c, c + 1); }
  const half = pos.length / 3, g = new THREE.BufferGeometry(); // two sides: the second copy of the points keeps its own normals
  const front = [], back = []; for (let i = 0; i < idx.length; i += 12) { front.push(...idx.slice(i, i + 6)); back.push(...idx.slice(i + 6, i + 12).map((q) => q + half)); }
  g.setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...pos], 3)); g.setIndex([...front, ...back]); g.computeVertexNormals();
  b.add(g, m, { w: (x, y) => two(3, 4, sm(1.52, 1.58, y)) });
}

function clothes(b, K, lo) {
  b.raw(part(lo ? 'torso_lo' : 'torso'), K.tunic);
  if (lo) b.add(loft([[1.475, 0.075, 0.070, 0, 0.01], [1.525, 0.066, 0.066, 0, 0.012]], 10), K.collar, { w: 3 });
  else {
    b.add(loft([[1.47, 0.066, 0.066, 0, 0.010], [1.535, 0.0605, 0.062, 0, 0.010]], 20), K.shirt, { w: 3 }); collar(b, K);
    for (let i = 0; i < 4; i++) mount(b, ball(0.008, 8, 5), K.metal, angleAt(0.012, 0.98 + i * 0.12), 0.98 + i * 0.12, 0.003);
  }
  if (!K.skirt) return;
  // The skirt hangs from the hips; each side follows its own leg.
  const w = (x, y) => { const r = sm(-0.09, 0.09, x), k = sm(0.95, 0.74, y), low = sm(0.56, 0.40, y) * 0.55; return [[0, 1 - k], [11, k * (1 - r) * (1 - low)], [14, k * r * (1 - low)], [r > 0.5 ? 15 : 12, k * low]]; };
  const rings = [[0.98, 0.150, 0.118], [0.92, 0.172, 0.140], [0.84, 0.186, 0.156], [0.74, 0.196, 0.166], [0.64, 0.206, 0.176], [0.54, 0.216, 0.186], [0.44, 0.226, 0.196], [0.40, 0.229, 0.199]];
  b.add(loft(rings.map(([y, a, c]) => [y, a, c, 0, HZ, 2.3]), lo ? 12 : 40, 'y', lo ? undefined : (an, y) => 1 + Math.sin(an * 11) * 0.035 * sm(0.9, 0.45, y)), K.skirt, { w });
}

function headwear(b, K, lo) {
  if (K.hat) { // flat cap
    b.add(loft([[1.700, 0.082, 0.100, 0, -0.012], [1.716, 0.092, 0.112, 0, -0.016], [1.752, 0.108, 0.128, 0, -0.018], [1.772, 0.102, 0.118, 0, -0.018], [1.786, 0.070, 0.080, 0, -0.014]], lo ? 10 : 28), K.hat, { w: 4 });
    b.add(loft([[-0.165, 0.030, 0.004, 0, 1.704], [-0.150, 0.058, 0.005, 0, 1.708], [-0.120, 0.074, 0.006, 0, 1.714], [-0.080, 0.078, 0.006, 0, 1.720]], lo ? 6 : 18, 'z'), K.hat, { w: 4 });
  }
  const crown = [0.117, 0.112, 0.10, 0.085, 0.068];
  if (K.scarf) {
    wrap(b, K.scarf, [...crown, 0.05, 0.03, 0, -0.03, -0.06, -0.085, -0.105, -0.13], (y) => (y > 0.075 ? 0 : 0.95 * sm(0.075, 0.04, y) * (1 - 0.55 * sm(-0.05, -0.12, y))), (y) => 0.013 + 0.010 * sm(-0.02, -0.12, y), lo);
    if (!lo) { b.add(ball(0.018, 10, 7), K.scarf, { p: [0, 1.532, -0.092], s: [1.3, 0.9, 0.8], w: 3 }); for (const s of [-1, 1]) b.add(loft([[1.53, 0.010, 0.006, s * 0.008, -0.094], [1.46, 0.022, 0.005, s * 0.028, -0.112]], 8), K.scarf, { w: 3 }); }
  }
  if (K.hair) {
    wrap(b, K.hair, [...crown, 0.05, 0.03, 0.01, -0.02, -0.05, K.bun ? -0.07 : -0.06], (y) => (y > 0.082 ? 0 : (0.75 + 0.75 * sm(0.06, 0, y)) * sm(0.082, 0.06, y)), (y) => (K.bun ? 0.014 : 0.006) * sm(-0.08, -0.03, y) + 0.001, lo);
    if (K.bun) b.add(ball(0.042, lo ? 8 : 16, lo ? 6 : 12), K.hair, { p: [0, 1.665, 0.108], s: [1.15, 0.95, 0.75], w: 4 });
  }
}

function civilianGeometry(v, lo) {
  const K = CIVIL[v % 4], b = new Builder(), vox = lo ? 0.03 : 0.013, face = [0, 2, 1, 2][v % 4], skin = skinFor(face);
  clothes(b, K, lo); head(b, 'civilian', face, lo); headwear(b, K, lo); for (const s of [-1, 1]) leg(b, s, K, 'civilian', lo);
  b.bake(vox, 0.9);
  for (const s of [-1, 1]) { arm(b, s, K, skin, lo, 'civilian'); b.bake(vox, 0.7); }
  return b.build();
}

const cache = {};
export function soldierGeometry(side, v, lo) {
  const key = side + v + (lo ? 'lo' : 'hi'); if (cache[key]) return cache[key];
  const done = (g) => { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1.5), new THREE.Vector3(1, 2, 1.5)); return (cache[key] = g); };
  if (side === 'civilian') return done(civilianGeometry(v, lo));
  const K = KIT[side], b = new Builder(), vox = lo ? 0.03 : 0.013;
  const shade = [1, 0.9, 1.08][v % 3], K2 = { ...K, tunic: { ...K.tunic, c: K.tunic.c.clone().multiplyScalar(shade) }, trousers: { ...K.trousers, c: K.trousers.c.clone().multiplyScalar(2 - shade) } };
  if (side === 'poland') K2.collar = K2.tunic;
  torso(b, side, K2, v, lo); head(b, side, v, lo); helmet(b, side, K2, lo); for (const s of [-1, 1]) leg(b, s, K2, side, lo);
  b.bake(vox, 0.9);
  const skin = mat([0xc89878, 0xbd8a68, 0xd0a384][v % 3], 0.62, 0, KIND.skin);
  for (const s of [-1, 1]) { arm(b, s, K2, skin, lo, side); b.bake(vox, 0.7); }
  return done(b.build());
}
export const skinFor = v => mat([0xc89878, 0xbd8a68, 0xd0a384][v % 3], 0.62, 0, KIND.skin);
export const kitFor = side => KIT[side];
