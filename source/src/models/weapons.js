// Weapon models. Origin = right-hand grip, barrel along -Z, metres.
import * as THREE from 'three';
import { coarser, fromArrays, Builder, mat, KIND, box, loft, cylZ, cylX, cylY, ball, torus, lathe, tube } from './geo.js';

// A kind with .25 added is the same surface, checkered; with .25 less its grain runs up instead of along; .4 is both (material.js).
const CHECK = 0.25, UP = -0.25, CHECKUP = 0.4;
const STEEL = mat(0x474747, 0.33, 0.88), DARK = mat(0x343434, 0.46, 0.85), WORN = mat(0x9a9a98, 0.30, 0.98), HOLE = mat(0x050505, 1, 0), CAP = mat(0x4a4947, 0.50, 0.86), RUB = mat(0x595854, 0.42, 0.9), KNURL = mat(0x474747, 0.42, 0.88, KIND.plain + CHECK);
const WALNUT = mat(0x5e4633, 0.52, 0, KIND.wood), BEECH = mat(0x6b563f, 0.55, 0, KIND.wood), WALNUTC = mat(0x573f2d, 0.55, 0, KIND.wood + CHECKUP), BEECHUP = mat(0x6b563f, 0.55, 0, KIND.wood + UP), BAKE = mat(0x3a1f14, 0.36, 0), BAKEC = mat(0x341b11, 0.42, 0, KIND.plain + CHECK), BLACKGRIP = mat(0x1a1817, 0.5, 0), BLACKC = mat(0x1a1817, 0.5, 0, KIND.plain + CHECK);
const BRASS = mat(0x8f6d30, 0.33, 0.7), LEATHER = mat(0x4a2f1c, 0.7, 0, KIND.leather), FIELD = mat(0x4d5442, 0.65, 0.15), HANDLE = mat(0x9a7850, 0.72, 0, KIND.wood + UP), COPPER = mat(0x8a5736, 0.35, 0.7), PAINT = mat(0xb9b6a6, 0.8, 0);

// Every gun is built twice: fine for the player's own hands, plainer for the soldiers, who are many and further off.
let fine = true;
const sg = n => fine ? n : Math.max(8, Math.round(n * 0.5));
// Splits long triangles so that baked shade has corners to sit on, and gives sharp edges their own normals.
function crease(g, longest = 0.022, angle = 0.88) {
  const a = (g.index ? g.toNonIndexed() : g).attributes.position.array; let tris = [];
  for (let i = 0; i < a.length; i += 9) tris.push([[a[i], a[i + 1], a[i + 2]], [a[i + 3], a[i + 4], a[i + 5]], [a[i + 6], a[i + 7], a[i + 8]]]);
  const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  if (fine) for (let again = true, round = 0; again && round < 5; round++) {
    again = false; const next = [];
    for (const [A, B, C] of tris) {
      const x = d(A, B) > longest, y = d(B, C) > longest, z = d(C, A) > longest; if (!x && !y && !z) { next.push([A, B, C]); continue; } again = true;
      const M = mid(A, B), N = mid(B, C), O = mid(C, A);
      if (x && y && z) next.push([A, M, O], [M, B, N], [O, N, C], [M, N, O]); else if (x && y) next.push([M, B, N], [A, M, N], [A, N, C]); else if (y && z) next.push([N, C, O], [B, N, O], [A, B, O]); else if (x && z) next.push([A, M, O], [M, B, C], [M, C, O]);
      else if (x) next.push([A, M, C], [M, B, C]); else if (y) next.push([A, B, N], [A, N, C]); else next.push([A, B, O], [B, C, O]);
    }
    tris = next;
  }
  const at = new Map(), key = p => `${Math.round(p[0] * 2e5)},${Math.round(p[1] * 2e5)},${Math.round(p[2] * 2e5)}`, pos = [], nor = [], idx = [], known = new Map(), lim = Math.cos(angle);
  const N = tris.map(([A, B, C]) => { const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; });
  tris.forEach((t, i) => t.forEach(p => { const k = key(p); at.has(k) ? at.get(k).push(i) : at.set(k, [i]); }));
  tris.forEach((t, i) => { const n = N[i], l = Math.hypot(...n); if (l < 1e-14) return; for (const p of t) { const k = key(p); let x = 0, y = 0, z = 0; for (const j of at.get(k)) { const m = N[j], q = Math.hypot(...m); if (q > 1e-14 && (m[0] * n[0] + m[1] * n[1] + m[2] * n[2]) / (l * q) > lim) { x += m[0]; y += m[1]; z += m[2]; } } const r = Math.hypot(x, y, z); x /= r; y /= r; z /= r;
    const id = `${k},${Math.round(x * 50)},${Math.round(y * 50)},${Math.round(z * 50)}`; if (!known.has(id)) { known.set(id, pos.length / 3); pos.push(...p); nor.push(x, y, z); } idx.push(known.get(id)); } });
  return fromArrays(pos, idx, nor);
}
// Rounds the corners of an outline: [a, b, radius].
function round(pts) {
  const out = [], n = pts.length;
  pts.forEach((p, i) => {
    const r = p[2] || 0; if (!r) { out.push([p[0], p[1]]); return; }
    const a = pts[(i + n - 1) % n], c = pts[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]), ka = Math.min(r / la, 0.49), kc = Math.min(r / lc, 0.49), m = fine ? 5 : 2;
    for (let j = 0; j <= m; j++) { const t = j / m, u = 1 - t; out.push([0, 1].map(k => u * u * (p[k] + (a[k] - p[k]) * ka) + 2 * u * t * p[k] + t * t * (p[k] + (c[k] - p[k]) * kc))); }
  });
  return out;
}
function solid(outline, holes, depth, bevel) {
  const to = o => round(o).map(([a, b]) => new THREE.Vector2(a, b)), sh = new THREE.Shape(to(outline)); for (const h of holes) sh.holes.push(new THREE.Path(to(h)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 }); g.translate(0, 0, bevel - depth / 2); return g;
}
// A milled part from its side outline [[z, y, corner radius], ...], w wide across x, edges rounded off by `bevel`.
const milled = (outline, w, bevel = 0.0012, holes = []) => { const f = o => o.map(([z, y, r]) => [-z, y, r]); return crease(solid(f(outline), holes.map(f), w, bevel).rotateY(Math.PI / 2)); };
// A bar with the section [[x, y, corner radius], ...] from z0 (front) to z1.
const bar = (section, z0, z1, bevel = 0.001) => crease(solid(section, [], z1 - z0, bevel).translate(0, 0, (z0 + z1) / 2));
const mirrored = half => [...half, ...half.slice().reverse().map(([x, y, r]) => [-x, y, r])];
const slot = (w, h, d) => new THREE.BoxGeometry(w, h, d); // a dark cut: no edges that could catch light
const ring = (r0, r1, l, seg = 28) => crease(lathe([[r0, -l / 2], [r1, -l / 2], [r1, l / 2], [r0, l / 2], [r0, -l / 2]], sg(seg)).rotateX(Math.PI / 2), 1);
// A barrel jacket with real holes: rows along z, `n` holes round, every second row turned by half a step.
function jacket(r, z0, rows, pitch, n, hr, long = 1, twist = 0.5) {
  const pos = [], nor = [], idx = [], K = 16, put = (a, z, rr, nn) => { pos.push(Math.sin(a) * rr, Math.cos(a) * rr, z); nor.push(...nn); return pos.length / 3 - 1; };
  for (let q = 0; q < rows; q++) for (let i = 0; i < n; i++) {
    const a0 = (i + (q % 2) * twist) / n * Math.PI * 2, zc = z0 - (q + 0.5) * pitch, half = Math.PI / n, A = [], B = [], C = [], D = [];
    for (let k = 0; k < K; k++) {
      const t = k / K * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), m = Math.max(Math.abs(c), Math.abs(s)), oa = a0 + c / m * half, oz = zc + s / m * pitch / 2, ha = a0 + c * hr / r, hz = zc + s * hr * long, N = [Math.sin(ha), Math.cos(ha), 0];
      A.push(put(oa, oz, r, [Math.sin(oa), Math.cos(oa), 0])); B.push(put(ha, hz, r, N)); const W = [-c * Math.cos(ha), c * Math.sin(ha), -s]; C.push(put(ha, hz, r, W)); D.push(put(ha, hz, r - 0.0022, W));
    }
    for (let k = 0; k < K; k++) { const j = (k + 1) % K; idx.push(A[k], A[j], B[k], A[j], B[j], B[k], C[k], C[j], D[k], C[j], D[j], D[k]); }
  }
  // wind every triangle to face its normal
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], u = [0, 1, 2].map(k => pos[b + k] - pos[a + k]), v = [0, 1, 2].map(k => pos[c + k] - pos[a + k]); if ((u[1] * v[2] - u[2] * v[1]) * nor[a] + (u[2] * v[0] - u[0] * v[2]) * nor[a + 1] + (u[0] * v[1] - u[1] * v[0]) * nor[a + 2] < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; }
  return fromArrays(pos, idx, nor);
}
function screw(b, x, y, z, r = 0.0032, turn = 0.5) { const s = Math.sign(x) || 1; b.add(cylX(r, 0.0018, sg(16)), STEEL, at(x, y, z)); if (fine) b.add(slot(0.0006, 0.0008, r * 1.7), HOLE, at(x + s * 0.0007, y, z, [turn, 0, 0])); }

// Points: p.muzzle, p.support, p.sight, p.eject. Parts: body plus moving parts with a pivot.
class Gun {
  constructor() { this.b = new Builder(); this.parts = {}; this.points = {}; }
  part(name, pivot) { const b = new Builder(); this.parts[name] = { b, pivot }; return b; }
}
// Fills in rings between the given ones along a smooth curve, for stocks without visible bends.
function smooth(rings, step = fine ? 0.012 : 0.035) {
  const n = rings.length, get = (r, k) => r[k] ?? (k === 5 ? 2 : 0), slope = [];
  for (let k = 0; k < 6; k++) { const d = []; for (let i = 0; i < n - 1; i++) d.push((get(rings[i + 1], k) - get(rings[i], k)) / (rings[i + 1][0] - rings[i][0])); slope.push(rings.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))); }
  const out = [];
  for (let i = 0; i < n - 1; i++) { const h = rings[i + 1][0] - rings[i][0], c = Math.max(1, Math.round(Math.abs(h) / step)); for (let j = 0; j < c; j++) { const t = j / c, u = t * t, v = u * t; out.push([rings[i][0] + h * t, ...[1, 2, 3, 4, 5].map(k => get(rings[i], k) * (2 * v - 3 * u + 1) + slope[k][i] * h * (v - 2 * u + t) + get(rings[i + 1], k) * (3 * u - 2 * v) + slope[k][i + 1] * h * (v - u))]); } }
  out.push([rings[n - 1][0], ...[1, 2, 3, 4, 5].map(k => get(rings[n - 1], k))]); return out;
}
const at = (x, y, z, r) => ({ p: [x, y, z], r });

function frontSight(b, y, z, hood) {
  b.add(box(0.008, 0.014, 0.016), STEEL, at(0, y + 0.006, z)); b.add(box(0.0022, 0.012, 0.008), WORN, at(0, y + 0.017, z));
  if (hood) b.add(ring(0.0094, 0.0106, 0.02), STEEL, at(0, y + 0.018, z));
}
// Open rear notch: 5 mm gap, floor 5 mm below the aiming line at height y
function notch(b, y, z, d = 0.003) { for (const x of [-0.0045, 0.0045]) b.add(box(0.004, 0.009, d, 0.0005), STEEL, at(x, y - 0.0043, z)); b.add(box(0.013, 0.004, d, 0.0005), STEEL, at(0, y - 0.0072, z)); }
function guard(b, z, y, len = 0.062, h = 0.03) {
  b.add(tube([[0, y, z + len / 2], [0, y - h * 0.8, z + len * 0.38], [0, y - h, z], [0, y - h * 0.8, z - len * 0.4], [0, y, z - len / 2]], 0.0032, 14, 6), STEEL, { s: [1.9, 1, 1] });
  b.add(tube([[0, y, z + 0.006], [0, y - h * 0.4, z], [0, y - h * 0.75, z - 0.007]], 0.0026, 6, 5), WORN);
}

// A flat strap along a path: across = the direction of its width.
function strap(path, width, thick, across, n = fine ? 40 : 14) {
  const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p))), pos = [], idx = [], A = new THREE.Vector3(...across), t = new THREE.Vector3(), o = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const p = curve.getPoint(i / n); curve.getTangent(i / n, t); o.crossVectors(t, A).normalize(); w.crossVectors(o, t).normalize();
    const bow = 0.12 * Math.sin(i * 0.9); for (const [a, c] of [[-1, -0.6], [-0.9, 1], [0.9, 1], [1, -0.6], [0.9, -1], [-0.9, -1]]) { q.copy(p).addScaledVector(w, a * width / 2).addScaledVector(o, c * thick / 2 + bow * a * thick); pos.push(q.x, q.y, q.z); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) { const a = i * 6 + k, b = i * 6 + (k + 1) % 6; idx.push(a, b, a + 6, b, b + 6, a + 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  o.fromBufferAttribute(g.attributes.normal, 6 * (n >> 1) + 1); const c = curve.getPoint((n >> 1) / n); q.fromBufferAttribute(g.attributes.position, 6 * (n >> 1) + 1).sub(c); if (o.dot(q) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
// Numbers and letters struck into the metal, drawn as short strokes. The text reads towards +X, its top towards +Y, before r and p.
const STROKES = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgecd', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', A: 'abcefg', B: 'abcdefg', F: 'aefg', R: 'abefgk', S: 'afgcd', K: 'efkm', P: 'abefg', D: 'abcdef', O: 'abcdef', M: 'abcef', '/': 'n', '.': 'q' };
const STROKE = { a: [0, 1, 1, 0], b: [0.5, 0.5, 1, 1], c: [0.5, -0.5, 1, 1], d: [0, -1, 1, 0], e: [-0.5, -0.5, 1, 1], f: [-0.5, 0.5, 1, 1], g: [0, 0, 1, 0], k: [0.05, -0.5, 1.3, 2], h: [0, 0.5, 1, 1], i: [0, -0.5, 1, 1], o: [0, 0, 2, 2], m: [0.05, 0.5, 1.3, 3], n: [0, 0, 2.1, 3], q: [0, -1, 0.25, 0] };
function stamp(b, text, h, place) {
  if (!fine) return;
  const M = new THREE.Matrix4().compose(new THREE.Vector3(...place.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(place.r || [0, 0, 0]))), new THREE.Vector3(1, 1, 1)), u = h / 2, w = h * 0.55; let x = -(text.length - 1) * h * 0.4;
  for (const ch of text) { for (const s of STROKES[ch] || '') { const [cx, cy, l, turn] = STROKE[s], flat = turn === 0, g = new THREE.PlaneGeometry((flat ? w : u) * l, h * 0.10).translate(0, 0, 0.0002), r = turn === 1 ? Math.PI / 2 : turn === 2 ? -1.1 : turn === 3 ? 1.1 : 0; b.add(g, HOLE, { m: M.clone().multiply(new THREE.Matrix4().makeTranslation(x + cx * w, cy * u, 0)).multiply(new THREE.Matrix4().makeRotationZ(r)) }); } x += h * 0.8; }
}

// Words painted round something upright, read from outside. Letters stand on the picture of a font drawn from strokes.
const MORE = { E: 'adefg', U: 'bcdef', C: 'adef', H: 'bcefg', G: 'acdef', V: 'bcdef', L: 'def', N: 'bcefo', T: 'ahi', I: 'hi', Z: 'adn', '-': 'g' };
function paintRound(b, text, h, r, y, middle) {
  const w = h * 0.5, step = h * 0.78 / r; let a = middle - (text.length - 1) * step / 2;
  for (const ch of text) { for (const s of MORE[ch] || STROKES[ch] || '') { const [cx, cy, l, turn] = STROKE[s], up = turn === 1, g = new THREE.PlaneGeometry((turn === 0 ? w : h / 2) * l, h * 0.15); if (up) g.rotateZ(Math.PI / 2); else if (turn === 2) g.rotateZ(-1.1); else if (turn === 3) g.rotateZ(1.1); g.translate(cx * w, cy * h / 2, r); b.add(g, PAINT, { p: [0, y, 0], r: [0, a, 0] }); } a += step; }
}
// A stick magazine: ribbed sheet steel, a floor plate, and the first round between the lips.
function boxMag(m, w, h, d, y, foot) {
  m.add(box(w, h, d, 0.003), DARK, at(0, y, 0)); for (const x of [-w / 2, w / 2]) { m.add(milled([[-0.0045, y + h * 0.40, 0.003], [-0.0045, y - h * 0.43, 0.003], [0.0045, y - h * 0.43, 0.003], [0.0045, y + h * 0.40, 0.003]], 0.0022, 0.0007), DARK, at(x, 0, 0)); if (fine) for (let i = 0; i < 5; i++) m.add(slot(0.0004, 0.0022, 0.0022), HOLE, at(x + Math.sign(x) * 0.0001, y + h * 0.28 - i * h * 0.15, d * 0.32)); }
  m.add(box(w + 0.003, 0.006, d + 0.0035, 0.0015), STEEL, at(0, -foot - 0.003, 0)); m.add(cylZ(0.0049, 0.0046, 0.019, sg(16)), BRASS, at(0, y + h / 2 + 0.003, 0.004)); m.add(loft([[-0.0055, 0.0045, 0.0045], [-0.0120, 0.0036, 0.0036], [-0.0155, 0.0010, 0.0010]], sg(16), 'z'), COPPER, at(0, y + h / 2 + 0.003, 0));
}

function mauser(o) {
  const g = new Gun(), b = g.b, W = o.wood;
  // stock: butt, wrist, forend as one loft
  b.add(loft(smooth([[0.335, 0.020, 0.062, 0, -0.053, 2.8], [0.325, 0.0215, 0.0635, 0, -0.053, 2.6], [0.24, 0.0215, 0.054, 0, -0.044, 2.4], [0.15, 0.021, 0.042, 0, -0.027, 2.2], [0.085, 0.0195, 0.028, 0, -0.008, 2],
    [0.04, 0.0185, 0.0225, 0, 0.006, 2], [0.0, 0.020, 0.0225, 0, 0.012, 2.2], [-0.04, 0.0225, 0.0245, 0, 0.013, 2.6], [-0.14, 0.0235, 0.026, 0, 0.012, 2.8], [-0.24, 0.0225, 0.0235, 0, 0.016, 2.6], [-0.36, 0.0205, 0.0215, 0, 0.021, 2.4], [o.fore, 0.0175, 0.018, 0, 0.026, 2.3]]), sg(30), 'z', (a, z) => 1 - 0.05 * Math.exp(-(((Math.abs(Math.cos(a)) - 0.93) / 0.10) ** 2)) * (z < -0.20 && z > -0.38 ? Math.min(1, (z + 0.38) * 30, (-0.20 - z) * 30) : 0)), W); // finger grooves on the fore-end
  b.add(loft([[0.342, 0.019, 0.061, 0, -0.053, 2.8], [0.334, 0.0205, 0.063, 0, -0.053, 2.8]], 16, 'z'), STEEL); // butt plate
  b.add(cylX(0.011, 0.0445, 14), STEEL, at(0, -0.045, 0.24)); b.add(cylX(0.005, 0.046, 10), DARK, at(0, -0.045, 0.24));
  b.add(loft([[-0.19, 0.0165, 0.012, 0, 0.044], [-0.3, 0.016, 0.0125, 0, 0.044], [-0.46, 0.0145, 0.0115, 0, 0.043]], 14, 'z'), W); // handguard
  // receiver, barrel
  b.add(loft([[0.035, 0.011, 0.012, 0, 0.040], [0.031, 0.0140, 0.0140, 0, 0.040], [0.022, 0.0160, 0.0160, 0, 0.040], [-0.018, 0.0163, 0.0163, 0, 0.040], [-0.020, 0.0156, 0.0156, 0, 0.040]], sg(36), 'z'), STEEL); // the bridge at the back
  b.add(loft([[-0.106, 0.0158, 0.0158, 0, 0.040], [-0.108, 0.0167, 0.0167, 0, 0.040], [-0.163, 0.0165, 0.0165, 0, 0.040], [-0.166, 0.0156, 0.0156, 0, 0.0405], [-0.180, 0.0140, 0.0140, 0, 0.041], [-0.24, 0.0115, 0.0115, 0, 0.041], [-0.5, 0.0095, 0.0095, 0, 0.041], [o.muz + 0.002, 0.0083, 0.0083, 0, 0.041], [o.muz, 0.0072, 0.0072, 0, 0.041]], sg(36), 'z'), STEEL);
  // between them the receiver is open: rails, a higher wall on the left, and the dark well of the magazine under the bolt
  for (const [x, h] of [[-0.0140, 0.0505], [0.0140, 0.0450]]) b.add(bar([[x - 0.0024, 0.026], [x + 0.0024, 0.026], [x + 0.0024, h, 0.001], [x - 0.0024, h, 0.003]], -0.108, -0.018, 0.0004), STEEL);
  b.add(slot(0.0235, 0.004, 0.090), HOLE, at(0, 0.0345, -0.063));
  b.add(cylZ(0.0042, 0.0042, 0.003, 10), HOLE, at(0, 0.041, o.muz - 0.0005));
  b.add(box(0.026, 0.009, 0.075, 0.002), STEEL, at(0, -0.016, -0.075)); // floor plate
  guard(b, -0.012, -0.006, 0.066, 0.032);
  // receiver ring, clip guide, ejector box, gas ports, stamped marks and screws
  b.add(bar([[-0.0125, 0.050, 0.002], [0.0125, 0.050, 0.002], [0.0125, 0.0585, 0.0015], [0.0068, 0.0605, 0.001], [0.0068, 0.0560], [-0.0068, 0.0560], [-0.0068, 0.0605, 0.001], [-0.0125, 0.0585, 0.0015]], -0.020, -0.007), STEEL); // clip guide
  b.add(milled([[0.013, 0.0345, 0.002], [0.013, 0.0475, 0.003], [-0.017, 0.0475, 0.004], [-0.020, 0.0430, 0.002], [-0.020, 0.0345, 0.002]], 0.0045), STEEL, at(-0.0177, 0, 0)); if (fine) screw(b, -0.0204, 0.041, 0.008, 0.0024); b.add(loft([[0.072, 0.0035, 0.0022, 0, 0.0262, 2.2], [0.066, 0.0055, 0.0032, 0, 0.0270, 2.4], [0.040, 0.0075, 0.0050, 0, 0.0290, 2.6], [0.024, 0.0085, 0.0060, 0, 0.0300, 2.6]], 18, 'z'), STEEL);
  for (const z of [-0.108, 0.030]) { b.add(cylY(0.0042, 0.0042, 0.003, 14), WORN, at(0, -0.0205, z)); if (fine) b.add(slot(0.0068, 0.0006, 0.0011), HOLE, at(0, -0.0222, z)); }
  if (fine) for (let i = 0; i < 9; i++) b.add(slot(0.0135, 0.0004, 0.0005), WORN, at(0, 0.0646, -0.194 - i * 0.0062)); // range marks
  b.add(box(0.017, 0.006, 0.010, 0.001), STEEL, at(0, 0.0645, -0.232)); b.add(cylX(0.0035, 0.024, 10), STEEL, at(0, 0.058, -0.258));
  if (fine) for (let i = 0; i < 9; i++) b.add(slot(0.036, 0.0007, 0.0009), HOLE, at(0, -0.10 + i * 0.011, 0.3425)); // grooves in the butt plate
  for (const x of [-0.0232, 0.0232]) screw(b, x, 0.004, -0.118, 0.0046, 0.9); // recoil bolt through the stock
  // rear sight
  b.add(box(0.020, 0.010, 0.075, 0.002), STEEL, at(0, 0.055, -0.225)); b.add(box(0.014, 0.004, 0.066, 0.001), STEEL, at(0, 0.0625, -0.222, [0.03, 0, 0]));
  b.add(box(0.005, 0.007, 0.003, 0.0005), STEEL, at(-0.005, 0.067, -0.195)); b.add(box(0.005, 0.007, 0.003, 0.0005), STEEL, at(0.005, 0.067, -0.195));
  frontSight(b, 0.046, o.muz + 0.022, o.hood);
  // bands
  for (const [z, w, h] of o.bands) b.add(loft([[z + 0.009, w, h, 0, 0.0325, 2.4], [z - 0.009, w, h, 0, 0.0325, 2.4]], 18, 'z'), STEEL);
  b.add(cylZ(0.0033, 0.0033, 0.12, 8), STEEL, at(0, 0.017, o.fore - 0.03)); // cleaning rod
  b.add(box(0.011, 0.018, 0.045, 0.002), STEEL, at(0, 0.012, o.fore + 0.012)); // bayonet lug
  // sling
  const sx = o.sideSling ? -0.024 : 0, sy = o.sideSling ? 0 : -0.03;
  if (o.sideSling) b.add(strap([[-0.0245, -0.045, 0.262], [-0.0265, -0.050, 0.232], [-0.031, -0.082, 0.08], [-0.033, -0.086, -0.10], [-0.030, -0.045, -0.28], [-0.0245, 0.010, -0.405], [-0.0235, 0.022, -0.425]], 0.024, 0.0026, [0, 1, 0.25]), LEATHER);
  else b.add(strap([[0, -0.098, 0.262], [0, -0.108, 0.235], [0.004, -0.128, 0.08], [0.006, -0.122, -0.10], [0.003, -0.072, -0.28], [0, -0.020, -0.395], [0, -0.008, -0.405]], 0.026, 0.0026, [1, 0, 0]), LEATHER);
  for (const z of [0.225, -0.385]) o.sideSling ? 0 : b.add(cylX(0.0022, 0.034, 8), STEEL, at(0, z > 0 ? -0.104 : -0.022, z));
  // bolt
  const k = g.part('bolt', [0, 0.040, 0.02]);
  k.add(cylZ(0.0088, 0.0088, 0.135, sg(28)), WORN, at(0, 0.003, -0.055));
  k.add(milled([[-0.012, 0.0035, 0.002], [-0.012, 0.0085, 0.002], [-0.110, 0.0085, 0.003], [-0.116, 0.0035, 0.002]], 0.0036, 0.0009), STEEL, at(0.0088, -0.003, 0)); k.add(ring(0.0086, 0.0098, 0.008), STEEL, at(0, 0.003, -0.075)); // the long extractor and its band
  k.add(loft([[0.0135, 0.0112, 0.0112, 0, 0], [0.017, 0.0120, 0.0120, 0, 0], [0.034, 0.0120, 0.0120, 0, 0], [0.038, 0.0112, 0.0112, 0, 0], [0.040, 0.0118, 0.0118, 0, 0], [0.050, 0.0112, 0.0112, 0, 0], [0.0555, 0.0092, 0.0092, 0, 0], [0.058, 0.0062, 0.0062, 0, 0]], sg(32), 'z'), STEEL);
  k.add(cylZ(0.0052, 0.0044, 0.009, 22), WORN, at(0, 0, 0.061)); // cocking piece
  k.add(cylZ(0.0042, 0.0042, 0.024, 18), STEEL, at(0, 0.0125, 0.040)).add(box(0.0030, 0.0125, 0.0085, 0.0012), STEEL, at(0.0085, 0.0165, 0.0475, [0, 0, -0.9])); // safety, turned to fire
  if (fine) for (let i = 0; i < 7; i++) k.add(slot(0.0006, 0.0080, 0.0005), HOLE, at(0.0110, 0.0178, 0.0450 + i * 0.0009, [0, 0, -0.9]));
  if (o.bent) k.add(tube([[0.008, 0, 0.004], [0.024, -0.004, 0.005], [0.037, -0.022, 0.008]], 0.0042, sg(18), sg(16)), WORN).add(ball(0.0092, sg(26), sg(18)), WORN, at(0.041, -0.03, 0.009));
  else k.add(cylX(0.0042, 0.045, sg(18)), WORN, at(0.03, 0, 0.004)).add(ball(0.0095, sg(26), sg(18)), WORN, at(0.056, 0, 0.004));
  // struck into the metal: maker and year on the ring, the serial number on its side
  stamp(b, o.maker[0], 0.0042, at(0, 0.0574, -0.1225, [-Math.PI / 2, 0, 0])); stamp(b, o.maker[1], 0.0042, at(0, 0.0574, -0.1335, [-Math.PI / 2, 0, 0]));
  stamp(b, o.serial, 0.0036, at(-0.0171, 0.0400, -0.128, [0, -Math.PI / 2, 0]));
  g.points = { muzzle: [0, 0.041, o.muz], support: [0, 0.0, -0.31], sight: [0, 0.069, -0.195], eject: [0.018, 0.055, -0.05], boltHand: [0.045, 0.02, 0.03] };
  return g;
}

// Telescopic sight over the receiver, bore line at height Y. The bolt handle must be the turned-down one.
function scope(g) {
  const b = g.b, Y = 0.100;
  b.add(loft([[0.075, 0.0165, 0.0165, 0, Y], [0.070, 0.0175, 0.0175, 0, Y], [0.035, 0.0175, 0.0175, 0, Y], [0.018, 0.0132, 0.0132, 0, Y], [-0.135, 0.0132, 0.0132, 0, Y], [-0.155, 0.0185, 0.0185, 0, Y], [-0.200, 0.0185, 0.0185, 0, Y], [-0.204, 0.0178, 0.0178, 0, Y]], sg(36), 'z'), DARK);
  const LENS = mat(0x26364a, 0.06, 0.35);
  for (const [z, r] of [[0.0755, 0.0142], [-0.2045, 0.0155]]) { b.add(cylZ(r, r, 0.0016, 24), LENS, at(0, Y, z)); b.add(torus(r + 0.0010, 0.0014, 6, 26), STEEL, at(0, Y, z)); }
  // elevation and windage drums
  b.add(cylY(0.0095, 0.0095, 0.016, 18), STEEL, at(0, Y + 0.018, -0.055)); b.add(cylY(0.0110, 0.0110, 0.006, sg(28)), KNURL, at(0, Y + 0.027, -0.055));
  b.add(cylZ(0.0142, 0.0142, 0.030, 24), STEEL, at(0, Y, -0.055));
  // two rings on posts, joined to the receiver by a base plate each
  for (const z of [-0.002, -0.118]) {
    b.add(cylZ(0.0160, 0.0160, 0.014, 24), STEEL, at(0, Y, z)); b.add(box(0.012, 0.030, 0.013, 0.002), STEEL, at(0, Y - 0.027, z)); b.add(box(0.022, 0.009, 0.026, 0.002), STEEL, at(0, 0.0585, z));
    for (const x of [-1, 1]) { b.add(box(0.007, 0.007, 0.012, 0.001), STEEL, at(x * 0.0175, Y, z)); b.add(cylY(0.0022, 0.0022, 0.010, 8), WORN, at(x * 0.0178, Y, z)); }
  }
  g.points.sight = [0, Y, 0.0765];
  return g;
}

const WZ29 = { maker: ['F.B', '1937'], serial: '48216', wood: BEECH, fore: -0.655, muz: -0.760, bent: false, hood: false, sideSling: false, bands: [[-0.40, 0.0208, 0.027], [-0.62, 0.0182, 0.0245], [-0.645, 0.018, 0.024]] };
const BUILD = {
  kar98k: () => mauser({ maker: ['S/42', '1938'], serial: '7394', wood: WALNUT, fore: -0.615, muz: -0.765, bent: true, hood: true, sideSling: true, bands: [[-0.42, 0.0205, 0.0265], [-0.585, 0.0185, 0.0245]] }),
  wz29: () => mauser(WZ29),

  kar98k_scope: () => scope(BUILD.kar98k()),
  wz29_scope: () => scope(mauser({ ...WZ29, bent: true })),

  mp38() {
    const g = new Gun(), b = g.b, Y = 0.065;
    const flute = (a, z) => { const c = Math.cos(a * 12); return z < 0.050 && z > -0.112 ? 1 - 0.075 * Math.min(1, Math.max(0, c * 1.6 + 0.35)) : 1; };
    b.add(fine ? loft([[0.0625, 0.0195, 0.0195, 0, Y], [0.0505, 0.0195, 0.0195, 0, Y], [0.0495, 0.0195, 0.0195, 0, Y], [0, 0.0195, 0.0195, 0, Y], [-0.056, 0.0195, 0.0195, 0, Y], [-0.1115, 0.0195, 0.0195, 0, Y], [-0.1125, 0.0195, 0.0195, 0, Y], [-0.1525, 0.0195, 0.0195, 0, Y]], 72, 'z', flute) : cylZ(0.0195, 0.0195, 0.215, 18), STEEL, fine ? {} : at(0, Y, -0.045)); stamp(b, '2751', 0.0036, at(0, Y + 0.0194, 0.056, [-Math.PI / 2, 0, 0])); // fluted receiver tube
    b.add(slot(0.0016, 0.0075, 0.118), HOLE, at(-0.0190, Y, -0.030)); // the handle runs in this slot
    b.add(loft([[0.0625, 0.0197, 0.0197, 0, Y], [0.0735, 0.0196, 0.0196, 0, Y], [0.0790, 0.0184, 0.0184, 0, Y], [0.0825, 0.0160, 0.0160, 0, Y], [0.0835, 0.0142, 0.0142, 0, Y]], sg(36), 'z'), CAP); b.add(ring(0.0040, 0.0136, 0.0030), CAP, at(0, Y, 0.0838)); b.add(torus(0.0190, 0.0007, 6, sg(40)), RUB, at(0, Y, 0.0768)); b.add(torus(0.0136, 0.0005, 6, sg(36)), RUB, at(0, Y, 0.0851)); b.add(cylZ(0.0062, 0.0056, 0.003, sg(20)), RUB, at(0, Y, 0.0862)); if (fine) b.add(slot(0.0085, 0.0012, 0.0004), HOLE, at(0, Y, 0.0878, [0, 0, 0.6])); b.add(ring(0.0190, 0.0203, 0.006), STEEL, at(0, Y, 0.0625));
    b.add(milled([[0.050, 0.034, 0.004], [0.050, 0.050, 0.003], [-0.152, 0.052, 0.002], [-0.152, 0.024, 0.003], [-0.120, 0.0235, 0.004], [-0.040, 0.0255, 0.010], [0.046, 0.0255, 0.006]], 0.030, 0.003), BAKE); // lower, of brown plastic
    b.add(slot(0.0225, 0.009, 0.040), DARK, at(0.0085, Y + 0.0115, -0.122)); // ejection port
    b.add(box(0.027, 0.098, 0.036, 0.008), BAKE, at(0, -0.018, 0.014, [-0.27, 0, 0])); for (const x of [-0.0134, 0.0134]) b.add(box(0.0022, 0.074, 0.023, 0.0008), BAKEC, at(x, -0.016, 0.014, [-0.27, 0, 0]));
    guard(b, -0.03, 0.026, 0.058, 0.032); screw(b, 0.0150, 0.036, 0.035); screw(b, 0.0150, 0.036, -0.055, 0.0032, 1.2); screw(b, -0.0150, 0.036, 0.035, 0.0045);
    // magazine housing with the round opening of the MP 38
    b.add(milled([[-0.150, 0.0620], [-0.150, 0.0100, 0.003], [-0.153, 0.0060, 0.002], [-0.197, 0.0060, 0.002], [-0.200, 0.0100, 0.003], [-0.200, 0.0620]], 0.030, 0.0022, fine ? [Array.from({ length: 16 }, (_, i) => [-0.175 + Math.cos(i / 8 * Math.PI) * 0.0075, 0.0285 + Math.sin(i / 8 * Math.PI) * 0.0075])] : []), STEEL); if (fine) b.add(slot(0.0215, 0.020, 0.020), DARK, at(0, 0.0285, -0.175));
    b.add(milled([[-0.146, 0.0220, 0.002], [-0.146, 0.0400, 0.003], [-0.158, 0.0400, 0.003], [-0.158, 0.0220, 0.002]], 0.006, 0.0012), KNURL, at(-0.0165, 0, 0)); // magazine catch
    b.add(cylZ(0.0207, 0.0207, 0.05, sg(32)), STEEL, at(0, Y, -0.175));
    b.add(loft([[-0.2, 0.0200, 0.0200, 0, Y], [-0.203, 0.0168, 0.0168, 0, Y], [-0.213, 0.0168, 0.0168, 0, Y], [-0.216, 0.0155, 0.0155, 0, Y], [-0.248, 0.0125, 0.0125, 0, Y], [-0.252, 0.0088, 0.0088, 0, Y]], sg(32), 'z'), STEEL); b.add(cylZ(0.0085, 0.0082, 0.2, sg(22)), STEEL, at(0, Y, -0.33)); b.add(ring(0.0050, 0.0115, 0.026), STEEL, at(0, Y, -0.425)); b.add(cylZ(0.0050, 0.0050, 0.002, 12), HOLE, at(0, Y, -0.4345));
    b.add(milled([[-0.250, 0.0420, 0.002], [-0.250, 0.0540, 0.002], [-0.396, 0.0545], [-0.396, 0.0440, 0.004]], 0.010, 0.002), BAKE); b.add(milled([[-0.378, 0.0585], [-0.378, 0.0370, 0.003], [-0.386, 0.0330, 0.003], [-0.400, 0.0400, 0.003], [-0.402, 0.0585]], 0.012, 0.0015), STEEL); // barrel rest
    frontSight(b, Y + 0.008, -0.418, true);
    b.add(milled([[-0.096, 0.0800, 0.001], [-0.098, 0.0880, 0.002], [-0.124, 0.0880, 0.002], [-0.130, 0.0800, 0.001]], 0.018, 0.001), STEEL); notch(b, Y + 0.031, -0.105); if (fine) b.add(cylX(0.0020, 0.0195, 12), WORN, at(0, 0.0850, -0.1105));
    // folding stock, extended
    for (const x of [-0.021, 0.021]) b.add(cylZ(0.0045, 0.0045, 0.25, sg(16)), STEEL, at(x, 0.028, 0.18, [0.1, 0, 0]));
    b.add(cylX(0.012, 0.05, sg(28)), STEEL, at(0, 0.038, 0.06)); b.add(cylX(0.0065, 0.0525, sg(20)), KNURL, at(0, 0.038, 0.06)); b.add(tube([[0, 0.05, 0.303], [0, 0.03, 0.315], [0, -0.03, 0.318], [0, -0.065, 0.306]], 0.007, sg(20), sg(12)), STEEL, { s: [2.4, 1, 1] }); b.add(cylX(0.0045, 0.045, sg(16)), STEEL, at(0, 0.014, 0.305));
    const k = g.part('bolt', [-0.02, Y, -0.03]); k.add(cylX(0.004, 0.026, sg(18)), WORN, at(-0.010, 0, 0)).add(loft([[-0.020, 0.0040, 0.0040], [-0.023, 0.0066, 0.0066], [-0.030, 0.0072, 0.0072], [-0.034, 0.0058, 0.0058], [-0.0355, 0.0030, 0.0030]].map(r => r), sg(22), 'z'), WORN, { r: [0, Math.PI / 2, 0], p: [0, 0, 0] });
    const m = g.part('magazine', [0, 0.02, -0.175]); boxMag(m, 0.019, 0.205, 0.032, -0.09, 0.1905);
    g.points = { muzzle: [0, Y, -0.44], support: [0, -0.035, -0.17], supportGrip: 'fist', sight: [0, 0.096, -0.105], eject: [0.02, 0.08, -0.12] };
    return g;
  },

  mors() {
    const g = new Gun(), b = g.b, Y = 0.05;
    b.add(loft(smooth([[0.345, 0.019, 0.058, 0, -0.045, 2.6], [0.25, 0.021, 0.05, 0, -0.038, 2.4], [0.14, 0.0205, 0.037, 0, -0.02, 2.2], [0.07, 0.019, 0.025, 0, 0.0, 2], [0.0, 0.020, 0.023, 0, 0.014, 2.3], [-0.1, 0.0225, 0.025, 0, 0.016, 2.8], [-0.24, 0.0225, 0.024, 0, 0.02, 2.8]]), sg(28), 'z'), BEECH);
    b.add(loft([[0.352, 0.018, 0.057, 0, -0.045, 2.6], [0.344, 0.0195, 0.0585, 0, -0.045, 2.6]], sg(20), 'z'), STEEL);
    b.add(cylZ(0.0185, 0.0185, 0.30, sg(36)), STEEL, at(0, Y, -0.09)); b.add(slot(0.0016, 0.0085, 0.120), HOLE, at(0.0180, Y, -0.045)); b.add(slot(0.016, 0.0085, 0.042), DARK, at(0.0085, Y + 0.0135, -0.175));
    b.add(loft([[0.058, 0.0185, 0.0185, 0, Y], [0.0585, 0.0191, 0.0191, 0, Y], [0.066, 0.0191, 0.0191, 0, Y], [0.0665, 0.0183, 0.0183, 0, Y], [0.076, 0.0175, 0.0175, 0, Y], [0.084, 0.0150, 0.0150, 0, Y], [0.0885, 0.0105, 0.0105, 0, Y]], sg(36), 'z'), CAP); b.add(torus(0.0190, 0.0005, 6, sg(36)), RUB, at(0, Y, 0.0662)); if (fine) { b.add(cylZ(0.0070, 0.0070, 0.003, 20), KNURL, at(0, Y, 0.0890)); stamp(b, 'W.Z.39', 0.0040, at(0, Y + 0.0184, 0.030, [-Math.PI / 2, 0, 0])); stamp(b, '33', 0.0040, at(0, Y + 0.0184, 0.022, [-Math.PI / 2, 0, 0])); }
    if (fine) { b.add(jacket(0.0165, -0.262, 4, 0.048, 6, 0.0058, 1.3, 0), STEEL, at(0, Y, 0)); b.add(cylZ(0.0165, 0.0165, 0.018, 30), STEEL, at(0, Y, -0.253)); b.add(ring(0.0090, 0.0165, 0.026), STEEL, at(0, Y, -0.467)); b.add(cylZ(0.0088, 0.0088, 0.26, 18), DARK, at(0, Y, -0.36)); }
    else { b.add(cylZ(0.0165, 0.0165, 0.24, 14), STEEL, at(0, Y, -0.36)); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.add(cylY(0.0058, 0.0058, 0.0012, 8), HOLE, { p: [Math.sin(a) * 0.0165, Y + Math.cos(a) * 0.0165, -0.286 - r * 0.048], r: [0, 0, -a] }); } }
    b.add(ring(0.0160, 0.0195, 0.020), STEEL, at(0, Y, -0.245)); b.add(cylZ(0.009, 0.009, 0.07, sg(22)), STEEL, at(0, Y, -0.515)); b.add(ring(0.0050, 0.0108, 0.018), STEEL, at(0, Y, -0.542)); b.add(cylZ(0.0050, 0.0050, 0.002, 12), HOLE, at(0, Y, -0.5460));
    b.add(milled([[-0.148, 0.0220], [-0.148, -0.0180, 0.003], [-0.151, -0.0225, 0.002], [-0.199, -0.0225, 0.002], [-0.202, -0.0180, 0.003], [-0.202, 0.0220]], 0.028, 0.0022), STEEL);
    b.add(loft(smooth([[-0.095, 0.012, 0.014, 0, -0.282, 2.3], [-0.06, 0.0145, 0.017, 0, -0.277, 2.3], [-0.02, 0.013, 0.016, 0, -0.27, 2.3], [0.03, 0.017, 0.02, 0, -0.265, 2.5]]), sg(22), 'y'), BEECHUP); // front grip
    b.add(cylY(0.016, 0.016, 0.008, sg(22)), STEEL, at(0, 0.034, -0.265));
    guard(b, -0.015, -0.006, 0.062, 0.03); for (const z of [-0.07, 0.045]) screw(b, z < 0 ? 0.0228 : 0.0200, 0.010, z, 0.0040, z * 20);
    frontSight(b, Y + 0.008, -0.53, false); b.add(milled([[-0.075, 0.0650, 0.001], [-0.078, 0.0735, 0.002], [-0.118, 0.0735, 0.003], [-0.128, 0.0660, 0.001]], 0.02, 0.001), STEEL); notch(b, Y + 0.031, -0.085);
    const k = g.part('bolt', [0.018, Y, -0.03]); k.add(cylX(0.004, 0.028, sg(18)), WORN, at(0.012, 0, 0)).add(ball(0.007, sg(20), sg(14)), WORN, at(0.027, 0, 0));
    const m = g.part('magazine', [0, -0.02, -0.175]); boxMag(m, 0.019, 0.195, 0.033, -0.09, 0.188);
    g.points = { muzzle: [0, Y, -0.552], support: [0, -0.035, -0.277], supportGrip: 'fist', sight: [0, 0.081, -0.085], eject: [0.02, 0.065, -0.13] };
    return g;
  },

  mg34() {
    const g = new Gun(), b = g.b, Y = 0.075, side = o => o.map(([z, y, r]) => [z, Y + y, r]);
    b.add(milled(side([[0.052, -0.030, 0.004], [0.052, 0.012, 0.004], [-0.020, 0.0190, 0.006], [-0.200, 0.0190, 0.003], [-0.232, 0.0190, 0.004], [-0.232, -0.0220, 0.004], [-0.205, -0.0340, 0.006], [0.030, -0.0340, 0.006]]), 0.042, 0.003), STEEL);
    b.add(cylZ(0.0214, 0.0214, 0.05, sg(32)), STEEL, at(0, Y, -0.225));
    // feed cover with its hinge, ribs and catch
    b.add(milled(side([[-0.030, 0.0160, 0.001], [-0.034, 0.0300, 0.003], [-0.060, 0.0355, 0.006], [-0.178, 0.0355, 0.006], [-0.196, 0.0300, 0.004], [-0.200, 0.0160, 0.001]]), 0.050, 0.0025), STEEL); b.add(milled(side([[-0.062, 0.0110, 0.002], [-0.062, 0.0265, 0.003], [-0.188, 0.0265, 0.003], [-0.188, 0.0110, 0.002]]), 0.062, 0.002), STEEL, at(-0.008, 0, 0));
    if (fine) { for (const x of [-0.0115, 0.0115]) b.add(slot(0.0030, 0.0006, 0.100), HOLE, at(x, Y + 0.0355, -0.118)); for (let i = 0; i < 5; i++) b.add(slot(0.030, 0.0007, 0.0010), HOLE, at(0, Y + 0.0330 - i * 0.0007, -0.046 + i * 0.0024)); stamp(b, 'MG34', 0.0060, at(0, Y + 0.0355, -0.085, [-Math.PI / 2, 0, 0])); stamp(b, '1938', 0.0045, at(0, Y + 0.0355, -0.095, [-Math.PI / 2, 0, 0])); }
    b.add(cylX(0.0040, 0.056, sg(18)), STEEL, at(0, Y + 0.0215, -0.202)); b.add(milled(side([[-0.026, 0.0150, 0.001], [-0.026, 0.0265, 0.002], [-0.036, 0.0300, 0.002], [-0.038, 0.0150, 0.001]]), 0.020, 0.001), KNURL);
    b.add(slot(0.0016, 0.011, 0.095), HOLE, at(0.0208, Y + 0.004, -0.110)); // slot of the cocking handle
    if (fine) { b.add(jacket(0.0215, -0.249, 9, 0.0455, 8, 0.0064, 1.45), STEEL, at(0, Y, 0)); b.add(cylZ(0.0110, 0.0110, 0.46, 20), DARK, at(0, Y, -0.46)); }
    else { b.add(cylZ(0.0215, 0.0215, 0.47, 16), STEEL, at(0, Y, -0.46)); for (let r = 0; r < 9; r++) for (let i = 0; i < 8; i++) { const a = (i + (r % 2) / 2) / 8 * Math.PI * 2; b.add(new THREE.CircleGeometry(0.0066, 8).rotateX(-Math.PI / 2), HOLE, { p: [Math.sin(a) * 0.0218, Y + Math.cos(a) * 0.0218, -0.27 - r * 0.046], r: [0, 0, -a], s: [1, 1, 1.3] }); } }
    for (const [z, l, r] of [[-0.245, 0.010, 0.0220], [-0.664, 0.020, 0.0236], [-0.692, 0.018, 0.0236]]) b.add(ring(0.0130, r, l), STEEL, at(0, Y, z));
    b.add(cylZ(0.0135, 0.0135, 0.06, sg(26)), STEEL, at(0, Y, -0.72)); b.add(crease(lathe([[0.0085, 0], [0.0135, 0], [0.0150, 0.018], [0.0212, 0.048], [0.0218, 0.050], [0.0200, 0.050], [0.0085, 0.012], [0.0085, 0]], sg(30)).rotateX(-Math.PI / 2), 1), DARK, at(0, Y, -0.745)); b.add(cylZ(0.0085, 0.0085, 0.002, 14), HOLE, at(0, Y, -0.756));
    b.add(loft(smooth([[0.05, 0.0185, 0.0205, 0, Y - 0.011, 2.6], [0.075, 0.0175, 0.0180, 0, Y - 0.014, 2.4], [0.11, 0.0170, 0.0185, 0, Y - 0.018, 2.3], [0.18, 0.018, 0.0255, 0, Y - 0.027, 2.4], [0.26, 0.0195, 0.0440, 0, Y - 0.041, 2.6], [0.33, 0.021, 0.0610, 0, Y - 0.047, 2.8], [0.345, 0.020, 0.0590, 0, Y - 0.047, 2.8]]), sg(28), 'z'), BLACKGRIP); b.add(ring(0.0150, 0.0205, 0.012), STEEL, at(0, Y - 0.011, 0.056));
    b.add(box(0.03, 0.105, 0.04, 0.009), BLACKGRIP, at(0, -0.018, 0.018, [-0.22, 0, 0])); for (const x of [-0.0148, 0.0148]) b.add(box(0.0022, 0.080, 0.026, 0.0008), BLACKC, at(x, -0.020, 0.0185, [-0.22, 0, 0])); guard(b, -0.03, 0.044, 0.062, 0.045);
    b.add(milled([[-0.005, 0.030, 0.003], [-0.005, 0.052], [-0.112, 0.052], [-0.112, 0.030, 0.003]], 0.02, 0.002), STEEL); for (const z of [0.022, -0.150]) for (const x of [-0.0213, 0.0213]) screw(b, x, Y - 0.018, z, 0.0042, z * 9 + x * 30);
    b.add(milled(side([[-0.196, 0.0300], [-0.196, 0.0370, 0.001], [-0.204, 0.0370, 0.001], [-0.214, 0.0160], [-0.200, 0.0160]]), 0.014, 0.001), STEEL); notch(b, Y + 0.043, -0.20, 0.005); frontSight(b, Y + 0.02, -0.665, false);
    for (const s of [-1, 1]) { b.add(cylY(0.0055, 0.007, 0.27, sg(16)), STEEL, { p: [s * 0.075, Y - 0.145, -0.635], r: [0, 0, s * 0.5] }); b.add(milled([[-0.016, 0.003, 0.002], [-0.016, -0.003, 0.001], [0.016, -0.003, 0.001], [0.021, -0.012, 0.002], [0.017, 0.003, 0.002]], 0.03, 0.001), STEEL, at(s * 0.142, Y - 0.268, -0.635)); if (fine) b.add(cylY(0.0078, 0.0078, 0.020, 18), KNURL, { p: [s * 0.052, Y - 0.103, -0.635], r: [0, 0, s * 0.5] }); }
    b.add(milled(side([[-0.620, -0.0340, 0.004], [-0.620, -0.0150], [-0.650, -0.0150], [-0.650, -0.0340, 0.004]]), 0.05, 0.003), STEEL); b.add(cylZ(0.0060, 0.0060, 0.036, sg(16)), WORN, at(0, Y - 0.026, -0.635));
    const k = g.part('bolt', [0.022, Y + 0.004, -0.06]); k.add(milled([[-0.007, -0.005, 0.002], [-0.007, 0.005, 0.002], [0.007, 0.005, 0.002], [0.007, -0.005, 0.002]], 0.018, 0.0012), STEEL, at(0.006, 0, 0)).add(cylY(0.0062, 0.0052, 0.030, sg(18)), WORN, at(0.021, -0.006, 0)).add(ball(0.0062, sg(18), sg(12)), WORN, at(0.021, 0.0085, 0));
    const m = g.part('magazine', [-0.028, Y + 0.01, -0.125]); // 50-round drum on the left
    m.add(crease(lathe([[0, -0.0400], [0.0440, -0.0400], [0.0460, -0.0385], [0.0480, -0.0400], [0.0545, -0.0400], [0.0565, -0.0375], [0.0565, -0.0340], [0.0552, -0.0325], [0.0552, 0.0325], [0.0565, 0.0340], [0.0565, 0.0375], [0.0545, 0.0400], [0.0480, 0.0400], [0.0460, 0.0385], [0.0440, 0.0400], [0, 0.0400]], sg(44)).rotateX(Math.PI / 2), 0.025), FIELD, at(-0.045, -0.045, 0)); m.add(box(0.045, 0.03, 0.07, 0.004), FIELD, at(-0.012, -0.004, 0));
    m.add(cylZ(0.0085, 0.0085, 0.083, sg(20)), STEEL, at(-0.045, -0.045, 0)); if (fine) { for (let i = 0; i < 3; i++) m.add(slot(0.0040, 0.0260, 0.0006), HOLE, { p: [-0.045 + Math.sin(i * 2.094) * 0.0285, -0.045 + Math.cos(i * 2.094) * 0.0285, 0.0398], r: [0, 0, -i * 2.094] }); m.add(tube([[-0.066, 0.0055, -0.020], [-0.070, 0.020, -0.018], [-0.070, 0.020, 0.018], [-0.066, 0.0055, 0.020]], 0.0022, 24, 10), STEEL); }
    for (let i = 0; i < 4; i++) { const p = [-0.031 + i * 0.0138, 0.0165 + (i < 1 ? -0.004 : 0), 0.006]; m.add(cylZ(0.0059, 0.0056, 0.046, sg(18)), BRASS, at(...p)); m.add(cylZ(0.0040, 0.0012, 0.026, sg(14)), COPPER, at(p[0], p[1], p[2] - 0.036)); m.add(cylZ(0.0070, 0.0070, 0.020, sg(18)), STEEL, at(p[0], p[1], p[2] - 0.002)); if (fine) m.add(cylZ(0.0022, 0.0022, 0.0010, 12), COPPER, at(p[0], p[1], p[2] + 0.0232)); }
    g.points = { muzzle: [0, Y, -0.80], support: [0, 0.047, -0.30], sight: [0, 0.118, -0.20], eject: [0, 0.03, -0.12] };
    return g;
  },

  wz28() {
    const g = new Gun(), b = g.b, Y = 0.07, side = o => o.map(([z, y, r]) => [z, Y + y, r]);
    b.add(milled(side([[0.050, -0.046, 0.003], [0.050, 0.004, 0.006], [0.030, 0.0165, 0.012], [-0.195, 0.0165, 0.006], [-0.226, 0.0110, 0.006], [-0.226, -0.034, 0.004], [-0.200, -0.0540, 0.004]]), 0.042, 0.0028), STEEL);
    b.add(slot(0.0016, 0.0145, 0.062), HOLE, at(0.0208, Y - 0.002, -0.100)); if (fine) b.add(slot(0.0016, 0.0100, 0.056), WORN, at(0.0211, Y - 0.0028, -0.101)); b.add(slot(0.0016, 0.0050, 0.120), HOLE, at(-0.0208, Y + 0.006, -0.090));
    b.add(milled(side([[-0.060, -0.030, 0.002], [-0.060, -0.0565, 0.002], [-0.152, -0.0610, 0.002], [-0.152, -0.030, 0.002]]), 0.030, 0.0015), STEEL); // magazine well
    for (const [x, y, z] of [[0.0212, -0.020, 0.028], [0.0212, -0.036, -0.036], [0.0212, -0.022, -0.195], [-0.0212, -0.020, 0.028], [-0.0212, -0.022, -0.195]]) screw(b, x, Y + y, z, 0.0042, z * 14); if (fine) { b.add(milled([[-0.006, 0.005, 0.003], [0.024, 0.0025, 0.002], [0.024, -0.0025, 0.002], [-0.006, -0.005, 0.003]], 0.003, 0.0008), WORN, at(-0.0218, 0.036, 0.004)); stamp(b, '1931', 0.0048, at(-0.0212, Y - 0.008, -0.150, [0, -Math.PI / 2, 0])); stamp(b, 'F.B', 0.0048, at(-0.0212, Y - 0.0005, -0.170, [0, -Math.PI / 2, 0])); }
    b.add(loft(smooth([[-0.215, 0.022, 0.026, 0, Y - 0.022, 2.8], [-0.30, 0.0245, 0.029, 0, Y - 0.022, 2.8], [-0.42, 0.022, 0.025, 0, Y - 0.02, 2.6]]), sg(28), 'z'), BEECH);
    for (let i = 0; i < 6; i++) b.add(slot(0.0492, 0.0016, 0.115), HOLE, at(0, Y - 0.036 + i * 0.006, -0.325));
    b.add(cylZ(0.0125, 0.010, 0.43, sg(28)), STEEL, at(0, Y, -0.43)); for (let i = 0; i < 13; i++) b.add(fine ? lathe([[0.0110, -0.0030], [0.0160, -0.0020], [0.0160, 0.0020], [0.0110, 0.0030]], 20).rotateX(Math.PI / 2) : cylZ(0.0165, 0.0165, 0.005, 10), STEEL, at(0, Y, -0.245 - i * 0.0125));
    b.add(cylZ(0.009, 0.009, 0.26, sg(20)), STEEL, at(0, Y - 0.027, -0.50)); b.add(cylZ(0.0104, 0.0104, 0.022, sg(20)), KNURL, at(0, Y - 0.027, -0.632)); b.add(milled(side([[-0.582, -0.0340, 0.003], [-0.582, 0.0080, 0.004], [-0.618, 0.0080, 0.004], [-0.618, -0.0340, 0.003]]), 0.020, 0.002), STEEL);
    b.add(crease(lathe([[0.0070, 0], [0.0102, 0], [0.0112, 0.010], [0.0112, 0.040], [0.0138, 0.072], [0.0130, 0.075], [0.0070, 0.070], [0.0070, 0]], sg(28)).rotateX(-Math.PI / 2), 1), DARK, at(0, Y, -0.6425)); b.add(cylZ(0.0070, 0.0070, 0.002, 12), HOLE, at(0, Y, -0.700));
    b.add(loft(smooth([[0.045, 0.0175, 0.026, 0, Y - 0.02, 2.6], [0.10, 0.019, 0.028, 0, Y - 0.028, 2.4], [0.2, 0.021, 0.042, 0, Y - 0.05, 2.4], [0.31, 0.022, 0.056, 0, Y - 0.068, 2.4], [0.335, 0.022, 0.064, 0, Y - 0.070, 2.4]]), sg(28), 'z'), BEECH);
    b.add(loft([[0.345, 0.0215, 0.062, 0, Y - 0.07, 2.4], [0.334, 0.0225, 0.065, 0, Y - 0.07, 2.4]], sg(22), 'z'), STEEL); for (const x of [-0.0205, 0.0205]) screw(b, x, Y - 0.055, 0.235, 0.0060, 0.3);
    b.add(loft(smooth([[-0.082, 0.0145, 0.0185, 0, 0.028, 2.6], [-0.03, 0.0155, 0.0185, 0, 0.014, 2.5], [0.025, 0.0165, 0.022, 0, 0.004, 2.5]]), sg(24), 'y'), BEECHUP);
    guard(b, -0.038, 0.017, 0.062, 0.034);
    frontSight(b, Y + 0.012, -0.625, false); b.add(milled(side([[0.027, 0.0100], [0.027, 0.0270, 0.002], [0.010, 0.0290, 0.002], [-0.022, 0.0260, 0.004], [-0.030, 0.0150]]), 0.022, 0.0015), STEEL); b.add(torus(0.006, 0.0016, sg(12), sg(26)), STEEL, at(0, Y + 0.035, 0.018)); b.add(cylX(0.0038, 0.032, sg(18)), KNURL, at(0, Y + 0.0215, 0.016));
    for (const s of [-1, 1]) { b.add(cylY(0.005, 0.006, 0.27, sg(16)), STEEL, { p: [s * 0.072, Y - 0.15, -0.645], r: [0, 0, s * 0.48] }); b.add(milled([[-0.006, 0.015, 0.003], [-0.010, -0.010, 0.002], [0, -0.016, 0.002], [0.012, -0.010, 0.002], [0.006, 0.015, 0.003]], 0.012, 0.0015), STEEL, at(s * 0.135, Y - 0.27, -0.645)); if (fine) b.add(cylY(0.0072, 0.0072, 0.018, 18), KNURL, { p: [s * 0.050, Y - 0.108, -0.645], r: [0, 0, s * 0.48] }); }
    b.add(milled(side([[-0.632, -0.0340, 0.004], [-0.632, -0.0100, 0.002], [-0.658, -0.0100, 0.002], [-0.658, -0.0340, 0.004]]), 0.045, 0.003), STEEL);
    const k = g.part('bolt', [-0.022, Y + 0.006, -0.12]); k.add(milled([[-0.010, -0.006, 0.002], [-0.010, 0.006, 0.002], [0.007, 0.005, 0.003], [0.007, -0.005, 0.003]], 0.012, 0.0012), WORN, at(-0.004, 0, 0)).add(cylX(0.0056, 0.014, sg(20)), WORN, at(-0.013, 0, -0.002));
    const m = g.part('magazine', [0, 0.02, -0.105]); m.add(milled([[0.0405, 0.0070, 0.002], [0.0440, -0.1180, 0.002], [-0.0390, -0.1140, 0.002], [-0.0415, 0.0070, 0.002]], 0.022, 0.0025), DARK).add(milled([[0.0465, -0.1155, 0.001], [0.0465, -0.1215, 0.001], [-0.0415, -0.1175, 0.001], [-0.0415, -0.1115, 0.001]], 0.025, 0.0010), STEEL); if (fine) for (const x of [-0.0108, 0.0108]) for (const z of [-0.018, 0.018]) m.add(milled([[z - 0.004, -0.008, 0.003], [z - 0.004, -0.100, 0.003], [z + 0.004, -0.100, 0.003], [z + 0.004, -0.008, 0.003]], 0.0018, 0.0007), DARK, at(x, 0, 0));
    g.points = { muzzle: [0, Y, -0.72], support: [0, 0.018, -0.32], sight: [0, 0.105, 0.018], eject: [0.022, 0.07, -0.10] };
    return g;
  },

  // Raked grip, forked barrel extension, and the toggle that kicks up with every shot.
  p08() {
    const g = new Gun(), b = g.b, B = 0.039;
    b.add(milled([[0.0310, 0.0300], [0.0335, 0.0210, 0.005], [0.0200, 0.0100, 0.008], [0.0120, 0.0020, 0.010], [0.0580, -0.0800, 0.004], [0.0570, -0.0880, 0.003], [0.0170, -0.0880, 0.004], [0.0170, -0.0800, 0.006], [-0.0310, 0.0010, 0.006], [-0.0360, 0.0090, 0.004], [-0.0800, 0.0090, 0.004], [-0.0900, 0.0170, 0.008], [-0.0900, 0.0300, 0.002]], 0.0235, 0.0030), STEEL);
    b.add(milled([[-0.0260, 0.0110], [-0.0300, -0.0080, 0.006], [-0.0400, -0.0190, 0.009], [-0.0660, -0.0190, 0.012], [-0.0790, -0.0050, 0.010], [-0.0800, 0.0110]], 0.0105, 0.0014, [[[-0.0330, 0.0100, 0.002], [-0.0330, -0.0060, 0.005], [-0.0420, -0.0157, 0.007], [-0.0650, -0.0157, 0.010], [-0.0755, -0.0045, 0.008], [-0.0760, 0.0100, 0.002]]]), STEEL); // trigger guard
    b.add(milled([[-0.0440, 0.0120], [-0.0500, 0.0000, 0.006], [-0.0580, -0.0110, 0.002], [-0.0610, -0.0095, 0.001], [-0.0560, 0.0010, 0.006], [-0.0540, 0.0120]], 0.0065, 0.0012), WORN); // trigger
    for (const s of [-1, 1]) { b.add(milled([[0.0075, 0.0000, 0.004], [0.0515, -0.0785, 0.003], [0.0215, -0.0800, 0.003], [-0.0220, -0.0020, 0.005], [-0.0120, 0.0050, 0.008]], 0.0050, 0.0014), WALNUTC, at(s * 0.0130, 0, 0)); screw(b, s * 0.0155, -0.0700, 0.0330, 0.0034, 0.7); }
    b.add(milled([[-0.0350, 0.0135, 0.002], [-0.0350, 0.0270, 0.002], [-0.0860, 0.0270, 0.002], [-0.0860, 0.0180, 0.004], [-0.0780, 0.0135, 0.004]], 0.0030, 0.0008), STEEL, at(-0.0125, 0, 0)); b.add(cylX(0.0040, 0.0040, sg(18)), WORN, at(-0.0135, 0.0215, -0.0800)); // side plate and its catch
    if (fine) { b.add(milled([[0.0215, 0.0190, 0.003], [0.0100, 0.0290, 0.002], [0.0060, 0.0290, 0.002], [0.0060, 0.0240, 0.002], [0.0180, 0.0140, 0.003]], 0.0032, 0.0009), WORN, at(-0.0130, 0, 0)); b.add(cylX(0.0032, 0.0040, 16), KNURL, at(-0.0140, 0.0010, -0.0240)); b.add(torus(0.0042, 0.0011, 8, 18, Math.PI * 1.5), WORN, at(0, -0.0010, 0.0190, [0, Math.PI / 2, 0])); }
    // barrel extension: two rails, closed in front round the barrel
    for (const x of [-0.0080, 0.0080]) b.add(milled([[0.0290, 0.0300], [0.0310, 0.0400, 0.004], [0.0200, 0.0455, 0.005], [-0.0150, 0.0425, 0.010], [-0.0400, 0.0455, 0.006], [-0.0620, 0.0455], [-0.0620, 0.0300]], 0.0046, 0.0008), STEEL, at(x, 0, 0));
    b.add(bar(mirrored([[0.0103, 0.0300], [0.0103, 0.0420, 0.003], [0.0070, 0.0490, 0.004]]), -0.0880, -0.0600, 0.0012), STEEL); b.add(slot(0.0116, 0.0030, 0.090), HOLE, at(0, 0.0315, -0.018));
    b.add(loft([[-0.0870, 0.0102, 0.0102, 0, B], [-0.0930, 0.0102, 0.0102, 0, B], [-0.0950, 0.0092, 0.0092, 0, B], [-0.1100, 0.0083, 0.0083, 0, B], [-0.1680, 0.0068, 0.0068, 0, B], [-0.1695, 0.0077, 0.0077, 0, B], [-0.1880, 0.0077, 0.0077, 0, B], [-0.1900, 0.0066, 0.0066, 0, B]], sg(30), 'z'), STEEL); b.add(cylZ(0.0045, 0.0045, 0.002, 14), HOLE, at(0, B, -0.1893));
    b.add(milled([[-0.1700, 0.0440], [-0.1735, 0.0475, 0.002], [-0.1775, 0.0530, 0.0006], [-0.1795, 0.0530, 0.0006], [-0.1870, 0.0480, 0.002], [-0.1870, 0.0440]], 0.0026, 0.0004), STEEL); // front sight
    if (fine) { stamp(b, 'S/42', 0.0040, at(0, 0.0491, -0.0730, [-Math.PI / 2, 0, 0])); stamp(b, '4816', 0.0030, at(-0.0104, 0.0365, -0.0740, [0, -Math.PI / 2, 0])); }
    const k = g.part('bolt', [0, 0.041, 0]); k.add(milled([[-0.0190, -0.0060], [-0.0190, 0.0060, 0.002], [-0.0560, 0.0060, 0.002], [-0.0600, 0.0030, 0.001], [-0.0600, -0.0060]], 0.0108, 0.0012), WORN); if (fine) k.add(milled([[-0.0300, 0.0056], [-0.0310, 0.0078, 0.001], [-0.0540, 0.0070, 0.001], [-0.0560, 0.0056]], 0.0042, 0.0005), STEEL); // breech block and extractor
    const t = g.part('toggle', [0, 0.0400, 0.0260]); // turns about the pin at the back
    t.add(milled([[0.0040, -0.0050, 0.003], [0.0040, 0.0060, 0.004], [-0.0100, 0.0105, 0.002], [-0.0220, 0.0085, 0.003], [-0.0460, 0.0060, 0.002], [-0.0460, -0.0040], [-0.0220, -0.0060, 0.004]], 0.0104, 0.0012), WORN);
    for (const s of [-1, 1]) { t.add(cylX(0.0100, 0.0052, sg(34)), KNURL, at(s * 0.0142, 0.0045, -0.0210)); t.add(cylX(0.0090, 0.0064, sg(34)), STEEL, at(s * 0.0142, 0.0045, -0.0210)); t.add(cylX(0.0050, 0.0120, sg(20)), STEEL, at(s * 0.0080, 0.0040, -0.0210)); }
    for (const x of [-0.0030, 0.0030]) t.add(milled([[-0.0030, 0.0070], [-0.0045, 0.0130, 0.0006], [-0.0070, 0.0130, 0.0006], [-0.0110, 0.0070]], 0.0030, 0.0004), STEEL, at(x, 0, 0)); // rear sight, a notch
    const rake = [-0.54, 0, 0], m = g.part('magazine', [0, -0.01, 0.012]); m.add(box(0.015, 0.100, 0.026, 0.003), WORN, at(0, -0.031, 0.0045, rake)); m.add(crease(lathe([[0, -0.0065], [0.0100, -0.0065], [0.0118, -0.0045], [0.0118, 0.0045], [0.0100, 0.0065], [0, 0.0065]], sg(26)), 1), HANDLE, { p: [0, -0.0830, 0.0265], s: [0.95, 1, 1.55], r: [0, 0, 0] });
    g.points = { muzzle: [0, B, -0.19], support: [-0.012, -0.03, 0.0], pistol: true, sight: [0, 0.053, 0.02], eject: [0, 0.055, -0.02] };
    return g;
  },

  vis35() {
    const g = new Gun(), b = g.b, B = 0.036;
    b.add(milled([[0.0320, 0.0215], [0.0400, 0.0165, 0.004], [0.0365, 0.0105, 0.003], [0.0270, 0.0020, 0.010], [0.0400, -0.0780, 0.030], [0.0425, -0.0900, 0.003], [0.0060, -0.0930, 0.004], [-0.0165, -0.0020, 0.010], [-0.0210, 0.0055, 0.004], [-0.1080, 0.0075, 0.003], [-0.1260, 0.0110, 0.006], [-0.1300, 0.0215]], 0.0240, 0.0030), STEEL);
    b.add(milled([[-0.0130, 0.0080], [-0.0140, -0.0080, 0.004], [-0.0220, -0.0190, 0.008], [-0.0480, -0.0200, 0.010], [-0.0640, -0.0090, 0.010], [-0.0670, 0.0080]], 0.0100, 0.0014, [[[-0.0190, 0.0060, 0.002], [-0.0190, -0.0060, 0.005], [-0.0260, -0.0160, 0.006], [-0.0470, -0.0165, 0.009], [-0.0600, -0.0075, 0.008], [-0.0620, 0.0060, 0.002]]]), STEEL);
    b.add(milled([[-0.0270, 0.0090], [-0.0300, -0.0010, 0.006], [-0.0360, -0.0115, 0.002], [-0.0390, -0.0100, 0.001], [-0.0350, 0.0000, 0.006], [-0.0350, 0.0090]], 0.0070, 0.0012), WORN);
    b.add(milled([[0.0280, 0.0060, 0.003], [0.0330, -0.0060, 0.010], [0.0355, -0.0440, 0.010], [0.0330, -0.0520], [0.0240, 0.0000]], 0.0110, 0.0020), KNURL, at(0, 0, 0.0005)); // grip safety
    for (const s of [-1, 1]) { b.add(milled([[0.0225, -0.0020, 0.005], [0.0300, -0.0500, 0.020], [0.0370, -0.0845, 0.003], [0.0105, -0.0865, 0.003], [-0.0090, -0.0100, 0.006], [0.0040, -0.0020, 0.006]], 0.0044, 0.0014), BLACKC, at(s * 0.0132, 0, 0)); for (const [y, z] of [[-0.0190, 0.0100], [-0.0700, 0.0220]]) { b.add(cylX(0.0046, 0.0046, sg(18)), BLACKGRIP, at(s * 0.0134, y, z)); screw(b, s * 0.0155, y, z, 0.0030, y * 30); } }
    b.add(milled([[-0.0100, 0.0130, 0.003], [-0.0100, 0.0195, 0.002], [-0.0480, 0.0195, 0.002], [-0.0520, 0.0165, 0.002], [-0.0480, 0.0135, 0.002]], 0.0030, 0.0008), STEEL, at(-0.0128, 0, 0)); if (fine) { b.add(milled([[-0.0070, 0.0110, 0.002], [-0.0070, 0.0200, 0.002], [-0.0170, 0.0200, 0.002], [-0.0170, 0.0110, 0.002]], 0.0020, 0.0006), KNURL, at(-0.0140, 0, 0)); b.add(cylX(0.0038, 0.0040, 16), KNURL, at(-0.0130, 0.0010, -0.0135)); } // slide catch, magazine button
    b.add(ring(0.0045, 0.0066, 0.0140), WORN, at(0, B, -0.1560)); b.add(cylZ(0.0046, 0.0046, 0.002, 14), HOLE, at(0, B, -0.1610)); b.add(cylZ(0.0042, 0.0042, 0.006, sg(16)), WORN, at(0, 0.0252, -0.1545));
    b.add(milled([[0.0290, 0.0230], [0.0370, 0.0300, 0.004], [0.0415, 0.0410, 0.004], [0.0470, 0.0470, 0.003], [0.0440, 0.0510, 0.003], [0.0340, 0.0450, 0.004], [0.0290, 0.0360]], 0.0065, 0.0012, fine ? [Array.from({ length: 12 }, (_, i) => [0.0405 + Math.cos(i / 6 * Math.PI) * 0.0024, 0.0440 + Math.sin(i / 6 * Math.PI) * 0.0024])] : []), STEEL); // ring hammer
    const k = g.part('bolt', [0, 0.034, -0.06]), y0 = -0.0125, slide = mirrored([[0.0124, y0], [0.0124, 0.0050, 0.004], [0.0095, 0.0118, 0.004], [0.0045, 0.0136, 0.003]]);
    k.add(bar(slide, -0.0940, 0.0920, 0.0012), STEEL); if (fine) { for (let i = 0; i < 9; i++) for (const x of [-1, 1]) k.add(slot(0.0008, 0.0165, 0.0013), HOLE, at(x * 0.0122, -0.0040, 0.0510 + i * 0.0036)); }
    k.add(slot(0.0116, 0.0085, 0.0360), HOLE, at(0.0067, 0.0094, 0.0020)); k.add(cylZ(0.0086, 0.0086, 0.0330, sg(26)), WORN, at(0.0030, 0.0055, 0.0020)); // the barrel shows in the port
    k.add(milled([[-0.0800, 0.0125], [-0.0815, 0.0182, 0.0008], [-0.0840, 0.0182, 0.0008], [-0.0910, 0.0125]], 0.0026, 0.0004), STEEL); for (const x of [-0.004, 0.004]) k.add(milled([[0.0850, 0.0120], [0.0840, 0.0182, 0.0008], [0.0790, 0.0182, 0.0008], [0.0740, 0.0120]], 0.0042, 0.0005), STEEL, at(x, 0, 0));
    if (fine) { k.add(milled([[0.0760, -0.0050, 0.002], [0.0790, 0.0030, 0.002], [0.0700, 0.0040, 0.002], [0.0640, -0.0040, 0.002], [0.0690, -0.0075, 0.002]], 0.0030, 0.0008), KNURL, at(-0.0132, 0, 0)); stamp(k, 'F.B RADOM', 0.0038, at(-0.0125, 0.0005, -0.0560, [0, -Math.PI / 2, 0])); stamp(k, '1938', 0.0038, at(-0.0125, 0.0005, -0.0100, [0, -Math.PI / 2, 0])); stamp(k, 'P.35', 0.0038, at(-0.0125, 0.0005, 0.0180, [0, -Math.PI / 2, 0])); }
    const m = g.part('magazine', [0, -0.01, 0.012]); m.add(box(0.015, 0.09, 0.028, 0.003), WORN, at(0, -0.035, 0.006, [-0.2, 0, 0])).add(milled([[-0.0060, -0.0835, 0.002], [0.0320, -0.0805, 0.002], [0.0325, -0.0860, 0.002], [-0.0080, -0.0890, 0.003]], 0.0220, 0.0012), STEEL);
    g.points = { muzzle: [0, B, -0.164], support: [-0.012, -0.03, 0.0], pistol: true, sight: [0, 0.052, 0.02], eject: [0.01, 0.045, -0.05] };
    return g;
  },

  stielhandgranate() {
    const g = new Gun(), b = g.b;
    b.add(loft(smooth([[-0.13, 0.0125, 0.0125], [-0.11, 0.0135, 0.0135], [0.0, 0.0115, 0.0115], [0.12, 0.0135, 0.0135]]), sg(26), 'y'), HANDLE);
    b.add(crease(lathe([[0, -0.1465], [0.0125, -0.1465], [0.0148, -0.1440], [0.0148, -0.1250], [0.0138, -0.1235], [0.0120, -0.1235]], sg(28)), 1), FIELD); b.add(crease(lathe([[0.0138, 0.1130], [0.0152, 0.1135], [0.0158, 0.1200], [0.0190, 0.1270], [0.0190, 0.1300]], sg(28)), 1), FIELD);
    b.add(crease(lathe([[0.0185, 0.1285], [0.0335, 0.1295], [0.0352, 0.1310], [0.0360, 0.1335], [0.0353, 0.1360], [0.0353, 0.2050], [0.0360, 0.2070], [0.0352, 0.2095], [0.0320, 0.2105], [0.0310, 0.2085], [0, 0.2085]], sg(44)), 0.02), FIELD);
    b.add(milled([[-0.0362, 0.1400], [-0.0390, 0.1440, 0.002], [-0.0395, 0.2000, 0.003], [-0.0362, 0.2060], [-0.0350, 0.2060], [-0.0350, 0.1400]], 0.012, 0.0006), STEEL);
    if (fine) for (const [i, w] of ['VOR', 'GEBRAUCH', 'SPRENG-', 'KAPSEL', 'EINSETZEN'].entries()) paintRound(b, w, 0.0068, 0.0354, 0.194 - i * 0.0105, Math.PI / 2);
    g.points = { muzzle: [0, 0.2, 0], support: [0, -0.13, 0], grenade: true };
    return g;
  },

  wz33() {
    const g = new Gun(), b = g.b, pts = [], n = fine ? 60 : 28, groove = (v, w) => { const d = Math.abs(v - Math.round(v)); return Math.min(1, Math.max(0, (d - w) / 0.09)); }; // blocks with rounded shoulders
    for (let i = 0; i <= n; i++) { const t = i / n * Math.PI; pts.push([Math.sin(t) ** 0.85 * 0.029 + 0.0002, -Math.cos(t) * 0.043]); }
    const body = lathe(pts, fine ? 72 : 32); { const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x) / Math.PI * 4, v = p.getY(i) / 0.0145 + 0.5, k = 1 - 0.115 * (1 - Math.min(groove(a, 0.05), groove(v, 0.06))) * Math.min(1, Math.hypot(x, z) / 0.012); p.setX(i, x * k); p.setZ(i, z * k); } body.computeVertexNormals(); }
    b.add(body, mat(0x373b2d, 0.62, 0.25)); b.add(crease(lathe([[0.0125, 0.0370], [0.0125, 0.0440], [0.0095, 0.0455], [0.0095, 0.0640], [0.0110, 0.0655], [0.0110, 0.0700], [0.0090, 0.0715], [0, 0.0715]], sg(28)), 1), WORN);
    b.add(strap([[-0.004, 0.0730, 0], [0.010, 0.0725, 0], [0.0230, 0.0630, 0], [0.0325, 0.0400, 0], [0.0345, 0.0100, 0], [0.0320, -0.0250, 0]], 0.0110, 0.0016, [0, 0, 1], fine ? 40 : 12), WORN); // the lever
    b.add(cylZ(0.0014, 0.0014, 0.024, 10), WORN, at(0, 0.0605, 0)); b.add(torus(0.0110, 0.0011, sg(12), sg(34)), WORN, at(-0.0010, 0.0520, 0.0170, [0.5, 0.3, 0]));
    g.points = { muzzle: [0, 0.05, 0], support: [0, 0, 0], grenade: true };
    return g;
  },
};

export const WEAPON_IDS = Object.keys(BUILD);
const cache = {}, own = {};
function make(id, close) { fine = close; const g = BUILD[id](); fine = true; g.b.bake(id === 'mg34' || id === 'wz28' ? 0.006 : 0.004, 0.9); for (const { b } of Object.values(g.parts)) b.bake(0.004, 0.7); return g; }
// The gun soldiers carry and drop, in one piece.
export function weaponData(id) {
  if (!BUILD[id]) { console.warn('models: unknown weapon', id); id = 'kar98k'; }
  if (cache[id]) return cache[id];
  const g = make(id, false), merged = mergedFrom(g);
  return (cache[id] = { id, merged, parts: g.parts, ranges: coarser(merged, 0.009, 0.016), points: g.points });
}
// The player's own, in moving parts.
export function ownGun(id) {
  if (!BUILD[id]) { console.warn('models: unknown weapon', id); id = 'kar98k'; } if (own[id]) return own[id];
  const g = make(id, true), parts = {}; for (const [n, { b, pivot }] of Object.entries(g.parts)) parts[n] = { geometry: b.build(), pivot };
  return (own[id] = { id, body: g.b.build(), parts, points: g.points });
}
function mergedFrom(g) {
  const o = new Builder(), put = (b, p) => {
    const base = o.pos.length / 3;
    for (let i = 0; i < b.pos.length; i += 3) o.pos.push(b.pos[i] + p[0], b.pos[i + 1] + p[1], b.pos[i + 2] + p[2]);
    o.nor = o.nor.concat(b.nor); o.col = o.col.concat(b.col); o.surf = o.surf.concat(b.surf); o.map = o.map.concat(b.map); for (const i of b.idx) o.idx.push(i + base);
  };
  put(g.b, [0, 0, 0]); for (const { b, pivot } of Object.values(g.parts)) put(b, pivot);
  return o.build();
}

export function makeWeapon(id, material) {
  const d = ownGun(id), root = new THREE.Object3D(); root.name = d.id;
  const add = (geo, name, p) => { const m = new THREE.Mesh(geo, material); m.name = name; m.castShadow = m.receiveShadow = true; if (p) m.position.fromArray(p); root.add(m); };
  add(d.body, 'body'); for (const [n, q] of Object.entries(d.parts)) add(q.geometry, n, q.pivot);
  for (const n of ['muzzle', 'support', 'sight', 'eject']) { if (!d.points[n]) continue; const o = new THREE.Object3D(); o.name = n; o.position.fromArray(d.points[n]); root.add(o); }
  for (const [n, p] of [['grip', [0, 0, 0]], ['foregrip', d.points.support]]) { const o = new THREE.Object3D(); o.name = n; o.position.fromArray(p); root.add(o); }
  root.userData.points = d.points;
  return root;
}
