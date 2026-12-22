// Soldier bodies: one merged skinned mesh per side and variant, plus a light version for distance.
import * as THREE from 'three';
import { Builder, mat, KIND, box, loft, cylY, cylZ, cylX, ball, torus, plate, tube } from './geo.js';

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
const SX = 0.172, SY = 1.435, HX = 0.092;
export const DIM = { ua: 0.285, fa: 0.255, th: 0.435, sh: 0.40, ankle: 0.09 };
export const REST = [[0, 0.95, 0], [0, 1.06, 0], [0, 1.24, 0], [0, 1.49, 0.012], [0, 1.56, 0.005],
  [-SX, SY, 0.005], [-SX, SY - DIM.ua, 0.005], [-SX, SY - DIM.ua - DIM.fa, 0.005], [SX, SY, 0.005], [SX, SY - DIM.ua, 0.005], [SX, SY - DIM.ua - DIM.fa, 0.005],
  [-HX, 0.925, 0], [-HX, 0.49, 0], [-HX, 0.09, 0], [HX, 0.925, 0], [HX, 0.49, 0], [HX, 0.09, 0]];

const C = KIND.cloth, L = KIND.leather;
const KIT = {
  germany: {
    tunic: mat(0x59604f, 0.92, 0, C), trousers: mat(0x5d6163, 0.92, 0, C), collar: mat(0x26392f, 0.9, 0, C), helmet: mat(0x474e48, 0.55, 0.12, 0),
    leather: mat(0x1d1a18, 0.48, 0, L), boot: mat(0x1b1816, 0.42, 0, L), pack: mat(0x5c5f4a, 0.95, 0, C), metal: mat(0x8d9091, 0.4, 0.5), piping: mat(0xd9dad4, 0.7), canister: mat(0x4c5547, 0.6, 0.15),
  },
  poland: {
    tunic: mat(0x7c7253, 0.93, 0, C), trousers: mat(0x766b4e, 0.93, 0, C), collar: mat(0x7c7253, 0.93, 0, C), helmet: mat(0x57522f, 0.95, 0, 0),
    leather: mat(0x6a4123, 0.58, 0, L), boot: mat(0x4a2c1a, 0.52, 0, L), pack: mat(0x8b8262, 0.96, 0, C), metal: mat(0xa9aaa6, 0.4, 0.5), piping: mat(0x1f2c52, 0.8), canister: mat(0x8d8058, 0.95, 0, C), wrap: mat(0x807456, 0.96, 0, C), blanket: mat(0x6b6a55, 0.97, 0, C),
  },
};

const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const two = (a, b, t) => t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]];

// Tunic cross-sections: y, half width, half depth, depth offset
const TORSO = [[0.765, 0.186, 0.142, 0.004], [0.80, 0.188, 0.143, 0.004], [0.88, 0.184, 0.140, 0.004], [0.96, 0.172, 0.130, 0.002], [1.02, 0.158, 0.120, 0], [1.05, 0.154, 0.117, 0], [1.10, 0.160, 0.121, -0.002],
  [1.18, 0.172, 0.127, -0.004], [1.27, 0.182, 0.130, -0.004], [1.35, 0.186, 0.124, 0], [1.41, 0.176, 0.108, 0.006], [1.455, 0.142, 0.086, 0.010], [1.485, 0.095, 0.070, 0.010], [1.50, 0.070, 0.064, 0.008]];
function torsoAt(y) {
  let i = 0; while (i < TORSO.length - 2 && TORSO[i + 1][0] < y) i++;
  const a = TORSO[i], b = TORSO[i + 1], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}
const E = 2.35;
// Point on the tunic. angle 0 = front (-Z), positive toward +X.
function onTorso(ang, y, off = 0) {
  const [rx, rz, cz] = torsoAt(y), s = Math.sin(ang), c = -Math.cos(ang);
  const x = Math.sign(s) * Math.abs(s) ** (2 / E) * (rx + off), z = Math.sign(c) * Math.abs(c) ** (2 / E) * (rz + off) + cz;
  return [x, y, z];
}
function torsoW(x, y, z) {
  if (y < 0.93) { const k = 0.62 * sm(0.93, 0.78, y) * (z < 0.02 ? 1 : 0.45), r = sm(-0.05, 0.05, x); return [[0, 1 - k], [11, k * (1 - r)], [14, k * r]]; }
  if (y < 1.13) return two(0, 1, sm(1.0, 1.13, y));
  if (y < 1.42) return two(1, 2, sm(1.15, 1.30, y));
  return two(2, 3, sm(1.47, 1.53, y) * 0.8);
}

function ribbon(b, path, w, t, m, off = 0.006, seg = 14) { // strap lying on the tunic, path of [angle,y]
  const cv = new THREE.CatmullRomCurve3(path.map(([a, y]) => new THREE.Vector3(a, y, 0))), pos = [], idx = [], P = [], up = new THREE.Vector3(), side = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { const q = cv.getPoint(i / seg); P.push(new THREE.Vector3(...onTorso(q.x, q.y, off))); }
  for (let i = 0; i <= seg; i++) {
    const p = P[i], c = torsoAt(p.y)[2]; up.copy(P[Math.min(seg, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); n.set(p.x * 0.7, p.y > 1.41 ? 0.12 : 0, p.z - c).normalize(); side.crossVectors(up, n).normalize();
    for (const [s, o] of [[-1, -t], [-1, t], [1, t], [1, -t]]) pos.push(p.x + side.x * s * w / 2 + n.x * o, p.y + side.y * s * w / 2 + n.y * o, p.z + side.z * s * w / 2 + n.z * o);
    if (i) for (let k = 0; k < 4; k++) { const a = (i - 1) * 4 + k, d = (i - 1) * 4 + (k + 1) % 4; idx.push(a, a + 4, d, d, a + 4, d + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  b.add(g, m, { w: torsoW });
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
function head(b, side, v, lo) {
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

function hand(b, bone, x, side, m, lo) { // rest pose: fingers down, palm inwards, thumb forward; fingers curl round a grip
  const y = REST[bone][1], z = 0.005, s = side; // s=+1 right hand (palm faces -X)
  const w = bone; b.add(loft([[y + 0.03, 0.024, 0.030, x, z], [y - 0.01, 0.019, 0.034, x, z], [y - 0.055, 0.0165, 0.042, x, z, 2.6], [y - 0.085, 0.015, 0.041, x - s * 0.002, z, 2.8]], lo ? 6 : 12), m, { w });
  if (lo) { b.add(box(0.035, 0.05, 0.075), m, { p: [x - s * 0.02, y - 0.10, z], w }); return; }
  for (let i = 0; i < 4; i++) {
    const fz = z - 0.030 + i * 0.0205, l = [0.036, 0.040, 0.038, 0.030][i], y0 = y - 0.082; let px = x - s * 0.002, py = y0, a = 0.35;
    for (let k = 0; k < 3; k++) { const len = l * [1, 0.72, 0.55][k], nx = px - s * Math.sin(a) * len, ny = py - Math.cos(a) * len; b.add(new THREE.CapsuleGeometry(0.0092 - k * 0.0006, len, 2, 7), m, { p: [(px + nx) / 2, (py + ny) / 2, fz], r: [0, 0, -s * a], w }); px = nx; py = ny; a += 0.95; }
  }
  b.add(new THREE.CapsuleGeometry(0.0115, 0.035, 2, 8), m, { p: [x - s * 0.016, y - 0.045, z - 0.040], r: [0.55, 0, -s * 0.5], w });
  b.add(new THREE.CapsuleGeometry(0.0100, 0.030, 2, 8), m, { p: [x - s * 0.038, y - 0.076, z - 0.050], r: [0.1, 0, -s * 0.85], w });
}

export function arm(b, s, K, skin, lo, side) {
  const x = s * SX, [ua, fa, ha] = s < 0 ? [5, 6, 7] : [8, 9, 10], ye = SY - DIM.ua, z = 0.005, seg = lo ? 8 : 18;
  const w = (_, y) => y > ye + 0.055 ? [[ua, 1]] : two(fa, ua, sm(ye - 0.05, ye + 0.055, y));
  const r = lo ? [[SY + 0.05, 0.028, 0.03], [SY + 0.015, 0.056, 0.062], [SY - 0.12, 0.056, 0.060], [ye, 0.047, 0.05], [ye - 0.12, 0.044, 0.046], [ye - 0.235, 0.033, 0.036]]
    : [[SY + 0.054, 0.016, 0.022], [SY + 0.046, 0.038, 0.044], [SY + 0.022, 0.053, 0.060], [SY - 0.015, 0.057, 0.064], [SY - 0.06, 0.054, 0.061], [SY - 0.13, 0.049, 0.055], [SY - 0.20, 0.045, 0.050], [ye + 0.035, 0.043, 0.047], [ye, 0.045, 0.048], [ye - 0.035, 0.044, 0.047], [ye - 0.09, 0.043, 0.045], [ye - 0.16, 0.041, 0.043], [ye - 0.215, 0.036, 0.038], [ye - 0.219, 0.040, 0.042], [ye - 0.262, 0.0375, 0.040]];
  b.add(loft(r.map(([y, a, c]) => [y, a, c, x - s * (y > SY ? (y - SY) * 0.55 : 0), z]), seg), K.tunic, { w });
  hand(b, ha, x, s, skin, lo);
  if (!lo && side === 'germany') b.add(box(0.10, 0.006, 0.044, 0.002), K.collar, { p: [x - s * 0.052, SY + 0.052, z + 0.004], r: [0, 0, -s * 0.30], w: 2 });
  if (!lo && side === 'poland') b.add(box(0.10, 0.006, 0.044, 0.002), K.tunic, { p: [x - s * 0.052, SY + 0.052, z + 0.004], r: [0, 0, -s * 0.30], w: 2 });
}

function leg(b, s, K, side, lo) {
  const x = s * HX, [th, sh, ft] = s < 0 ? [11, 12, 13] : [14, 15, 16], seg = lo ? 8 : 18, ger = side === 'germany';
  const w = (_, y) => y > 0.7 ? two(th, 0, sm(0.88, 0.99, y) * 0.6) : y > 0.4 ? two(sh, th, sm(0.43, 0.55, y)) : two(ft, sh, sm(0.075, 0.12, y));
  const tr = lo ? [[0.96, 0.085, 0.10], [0.72, 0.082, 0.088], [0.5, 0.062, 0.066], [0.33, 0.058, 0.062]] : [[0.99, 0.08, 0.10], [0.93, 0.089, 0.108], [0.85, 0.090, 0.104], [0.75, 0.085, 0.094], [0.65, 0.077, 0.084], [0.56, 0.069, 0.075], [0.52, 0.067, 0.072], [0.48, 0.066, 0.071], [0.44, 0.066, 0.071], [0.38, 0.069, 0.076], [0.345, 0.066, 0.074], [0.33, 0.055, 0.062]];
  b.add(loft(tr.map(([y, a, c]) => [y, a, c, x, 0.004]), seg), K.trousers, { w });
  const zc = 0.012;
  if (ger) b.add(loft((lo ? [[0.37, 0.062, 0.068], [0.2, 0.052, 0.058], [0.08, 0.044, 0.056]] : [[0.375, 0.057, 0.064], [0.372, 0.0635, 0.0705], [0.33, 0.063, 0.071], [0.26, 0.060, 0.068], [0.2, 0.053, 0.059], [0.15, 0.048, 0.054], [0.11, 0.046, 0.056], [0.07, 0.045, 0.060]]).map(([y, a, c]) => [y, a, c, x, zc]), seg), K.boot, { w });
  else {
    const rings = []; const n = lo ? 3 : 26; for (let i = 0; i <= n; i++) { const t = i / n, y = 0.405 - t * 0.265, cal = 0.047 + 0.0155 * Math.sin(Math.min(1, (1 - t) * 1.25) * Math.PI * 0.62), r = lo ? 0 : (i % 3 === 0 ? 0.0022 : i % 3 === 1 ? 0.0008 : -0.0012); rings.push([y, cal + r, cal * 1.12 + r, x, zc]); }
    b.add(loft(rings, seg), K.wrap, { w }); b.add(loft([[0.165, 0.044, 0.051, x, zc], [0.12, 0.045, 0.055, x, zc], [0.07, 0.045, 0.060, x, zc]], seg), K.boot, { w });
  }
  // foot along -Z
  b.add(loft([[0.082, 0.024, 0.030, x, 0.045, 2.2], [0.072, 0.034, 0.042, x, 0.052, 2.3], [0.02, 0.040, 0.050, x, 0.062, 2.3], [-0.05, 0.042, 0.043, x, 0.055, 2.3], [-0.11, 0.047, 0.034, x, 0.046, 2.4], [-0.16, 0.044, 0.029, x, 0.042, 2.4], [-0.19, 0.030, 0.020, x, 0.036, 2.2]], lo ? 7 : 16, 'z'), K.boot, { w: ft });
  b.add(loft([[0.086, 0.028, 0.009, x, 0.010, 3], [0.03, 0.041, 0.010, x, 0.010, 3], [-0.04, 0.040, 0.008, x, 0.012, 3], [-0.11, 0.050, 0.008, x, 0.010, 3], [-0.17, 0.046, 0.008, x, 0.010, 3], [-0.198, 0.028, 0.008, x, 0.011, 3]], lo ? 7 : 14, 'z'), mat(0x14110f, 0.9), { w: ft });
  if (!lo && !ger) for (let i = 0; i < 4; i++) b.add(cylX(0.0022, 0.045, 5), mat(0x1a1310, 0.8), { p: [x, 0.094 - i * 0.0045, -0.050 - i * 0.018], r: [0, i % 2 ? 0.25 : -0.25, 0], w: ft });
}

function torso(b, side, K, v, lo) {
  const ger = side === 'germany', seg = lo ? 12 : 32;
  b.add(loft((lo ? TORSO.filter((_, i) => i % 2 === 0 || i > 10) : TORSO).map(([y, rx, rz, cz]) => [y, rx, rz, 0, cz, E]), seg), K.tunic, { w: torsoW });
  b.add(loft([[1.028, 0.163, 0.125, 0, 0, E], [1.072, 0.163, 0.125, 0, 0, E]], seg), K.leather, { w: 0 }); // belt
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
    ribbon(b, [[s * 0.62, 1.06], [s * 0.66, 1.2], [s * 0.72, 1.33], [s * 0.86, 1.42], [s * 1.25, 1.458]], 0.030, 0.0025, K.leather, 0.015); ribbon(b, [[s * 1.25, 1.458], [s * 2.2, 1.44], [s * 2.75, 1.34], [Math.PI * s * 0.985, 1.24]], 0.028, 0.0025, K.leather, 0.006);
    mount(b, torus(0.012, 0.0025, 5, 12), K.metal, s * 0.69, 1.27, 0.019);
  }
  if (!lo) ribbon(b, [[Math.PI, 1.25], [Math.PI, 1.16], [Math.PI, 1.06]], 0.032, 0.0025, K.leather, 0.004, 6);
  // buckle, buttons, placket, pockets
  if (!lo) {
    mount(b, box(0.062, 0.048, 0.006, 0.002), K.metal, 0, 1.05, 0.011, 0); if (ger) mount(b, torus(0.014, 0.0018, 5, 16), K.metal, 0, 1.05, 0.015, 0); else mount(b, box(0.036, 0.024, 0.008, 0.002), K.leather, 0, 1.05, 0.012, 0);
    ribbon(b, [[0.06, 0.80], [0.055, 1.0], [0.05, 1.2], [0.05, 1.42]], 0.045, 0.0022, K.tunic, 0.001, 16);
    for (let i = 0; i < 6; i++) mount(b, ball(0.0085, 8, 5), K.metal, 0.05, 0.90 + i * 0.1 - (i === 1 ? -0.0 : 0) + (i > 1 ? 0.02 : 0), 0.003);
    for (const s of [-1, 1]) {
      for (const [y, h, w, a] of [[1.285, 0.125, 0.115, 0.62], [0.885, 0.15, 0.13, 0.68]]) { mount(b, box(w, h, 0.012, 0.005), K.tunic, s * a, y, 0.002); mount(b, box(0.026, h * 0.95, 0.014, 0.004), K.tunic, s * a, y - 0.003, 0.003); mount(b, box(w + 0.006, 0.042, 0.012, 0.004), K.tunic, s * a, y + h / 2 - 0.014, 0.007); mount(b, ball(0.0075, 7, 5), K.metal, s * a, y + h / 2 - 0.026, 0.014); }
    }
    if (ger) { // breast badge kept to a plain eagle outline
      const m = new THREE.Matrix4().makeRotationY(Math.PI - 0.42); m.setPosition(...onTorso(0.62, 1.375, 0.004)); b.add(plate([[-0.036, 0.010], [-0.008, 0.006], [0, 0.013], [0.008, 0.006], [0.036, 0.010], [0.028, 0.000], [0.009, -0.004], [0.004, -0.014], [-0.004, -0.014], [-0.009, -0.004], [-0.028, 0.0]], 0.002), mat(0xaeb0a6, 0.8, 0, C), { m, w: torsoW });
    }
    // collar: standing and folded
    b.add(loft([[1.478, 0.083, 0.076, 0, 0.012], [1.50, 0.076, 0.073, 0, 0.012], [1.535, 0.068, 0.069, 0, 0.012], [1.537, 0.063, 0.064, 0, 0.012]], 28), K.collar, { w: 3 });
    b.add(loft([[1.480, 0.092, 0.085, 0, 0.010], [1.505, 0.083, 0.079, 0, 0.011], [1.537, 0.069, 0.070, 0, 0.012]], 28), K.collar, { w: 3 });
    for (const s of [-1, 1]) { // collar patches
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.32, Math.PI - s * 0.42, 0, 'YXZ')); m.setPosition(s * 0.036, 1.502, -0.0655);
      if (ger) { b.add(box(0.036, 0.018, 0.003, 0.001), K.collar, { m, w: 3 }); for (const y of [-0.0045, 0.0045]) { const m2 = m.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, 0.002)); b.add(box(0.030, 0.0045, 0.002, 0.0005), mat(0x9ea39a, 0.8, 0, C), { m: m2, w: 3 }); } }
      else { b.add(plate([[-0.018, -0.011], [0.018, -0.011], [0.018, 0.011], [-0.018, 0.011]], 0.003), K.piping, { m, w: 3 }); for (let i = 0; i < 4; i++) b.add(box(0.012, 0.003, 0.002, 0.0005), mat(0xc9c9c0, 0.5, 0.2), { m: m.clone().multiply(new THREE.Matrix4().makeTranslation(-0.012 + i * 0.008, 0, 0.004)).multiply(new THREE.Matrix4().makeRotationZ(i % 2 ? 0.8 : -0.8)), w: 3 }); }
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
    b.add(box(0.30, 0.31, 0.12, 0.03), K.pack, { p: [0, 1.265, 0.195], w: 2 }); // pack with rolled blanket
    if (!lo) { b.add(box(0.31, 0.20, 0.128, 0.03), K.pack, { p: [0, 1.328, 0.197], w: 2 }); for (const x of [-0.08, 0.08]) { b.add(box(0.020, 0.29, 0.008, 0.002), K.leather, { p: [x, 1.27, 0.262], w: 2 }); b.add(box(0.026, 0.02, 0.012, 0.003), K.metal, { p: [x, 1.19, 0.264], w: 2 }); } }
    const roll = tube([[-0.178, 1.13, 0.20], [-0.183, 1.30, 0.20], [-0.165, 1.425, 0.20], [-0.09, 1.462, 0.20], [0.09, 1.462, 0.20], [0.165, 1.425, 0.20], [0.183, 1.30, 0.20], [0.178, 1.13, 0.20]], 0.042, lo ? 10 : 34, lo ? 5 : 12); b.add(roll, K.blanket, { w: 2 });
    if (!lo) for (const x of [-1, 1]) for (const y of [1.18, 1.34]) b.add(torus(0.043, 0.004, 5, 16), K.leather, { p: [x * 0.182, y, 0.20], r: [Math.PI / 2, 0, 0], w: 2 });
    b.add(box(0.19, 0.19, 0.075, 0.02), K.canister, { p: [-0.185, 0.92, 0.075], r: [0, 1.2, 0], w: 0 }); // gas mask bag
    b.add(box(0.19, 0.17, 0.055, 0.02), K.pack, { p: [0.165, 0.93, 0.115], r: [0, 0.95, 0], w: 0 }); // bread bag
    if (!lo) { b.add(box(0.195, 0.08, 0.08, 0.02), K.canister, { p: [-0.186, 0.985, 0.076], r: [0, 1.2, 0], w: 0 }); b.add(box(0.195, 0.09, 0.06, 0.02), K.pack, { p: [0.166, 0.975, 0.117], r: [0, 0.95, 0], w: 0 }); ribbon(b, [[0.95, 1.44], [0.35, 1.33], [-0.3, 1.18], [-1.1, 1.0]], 0.026, 0.0022, K.pack, 0.007, 18);
      b.add(cylY(0.013, 0.015, 0.27, 10), mat(0x8a6640, 0.7, 0, KIND.wood), { p: [0.20, 0.83, 0.02], r: [0.05, 0, 0], w: (x, y) => two(14, 0, sm(0.72, 0.92, y)) }); }
  }
}

const cache = {};
export function soldierGeometry(side, v, lo) {
  const key = side + v + (lo ? 'lo' : 'hi'); if (cache[key]) return cache[key];
  const K = KIT[side], b = new Builder(), vox = lo ? 0.03 : 0.013;
  const shade = [1, 0.9, 1.08][v % 3], K2 = { ...K, tunic: { ...K.tunic, c: K.tunic.c.clone().multiplyScalar(shade) }, trousers: { ...K.trousers, c: K.trousers.c.clone().multiplyScalar(2 - shade) } };
  if (side === 'poland') K2.collar = K2.tunic;
  torso(b, side, K2, v, lo); head(b, side, v, lo); helmet(b, side, K2, lo); for (const s of [-1, 1]) leg(b, s, K2, side, lo);
  b.bake(vox, 0.95);
  const skin = mat([0xc89878, 0xbd8a68, 0xd0a384][v % 3], 0.62, 0, KIND.skin);
  for (const s of [-1, 1]) { arm(b, s, K2, skin, lo, side); b.bake(vox, 0.7); }
  const g = b.build(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1.5), new THREE.Vector3(1, 2, 1.5));
  return (cache[key] = g);
}
export const skinFor = v => mat([0xc89878, 0xbd8a68, 0xd0a384][v % 3], 0.62, 0, KIND.skin);
export const kitFor = side => KIT[side];
