// Weapon models. Origin = right-hand grip, barrel along -Z, metres.
import * as THREE from 'three';
import { coarser, Builder, mat, KIND, box, loft, cylZ, cylX, cylY, ball, torus, lathe, prism, tube } from './geo.js';

const STEEL = mat(0x3a3e44, 0.38, 0.55), DARK = mat(0x24262a, 0.45, 0.45), WORN = mat(0x7d7f82, 0.32, 0.65), HOLE = mat(0x050505, 1, 0);
const WALNUT = mat(0x6a4a30, 0.52, 0, KIND.wood), BEECH = mat(0x7d5c3b, 0.55, 0, KIND.wood), BAKE = mat(0x3a1f14, 0.4, 0), BLACKGRIP = mat(0x1a1817, 0.55, 0);
const BRASS = mat(0x8f6d30, 0.33, 0.7), LEATHER = mat(0x4a2f1c, 0.7, 0, KIND.leather), FIELD = mat(0x4d5442, 0.65, 0.15), HANDLE = mat(0xa27c50, 0.75, 0, KIND.wood);

// Points: p.muzzle, p.support, p.sight, p.eject. Parts: body plus moving parts with a pivot.
class Gun {
  constructor() { this.b = new Builder(); this.parts = {}; this.points = {}; }
  part(name, pivot) { const b = new Builder(); this.parts[name] = { b, pivot }; return b; }
}
// Fills in rings between the given ones along a smooth curve, for stocks without visible bends.
function smooth(rings, step = 0.012) {
  const n = rings.length, get = (r, k) => r[k] ?? (k === 5 ? 2 : 0), slope = [];
  for (let k = 0; k < 6; k++) { const d = []; for (let i = 0; i < n - 1; i++) d.push((get(rings[i + 1], k) - get(rings[i], k)) / (rings[i + 1][0] - rings[i][0])); slope.push(rings.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))); }
  const out = [];
  for (let i = 0; i < n - 1; i++) { const h = rings[i + 1][0] - rings[i][0], c = Math.max(1, Math.round(Math.abs(h) / step)); for (let j = 0; j < c; j++) { const t = j / c, u = t * t, v = u * t; out.push([rings[i][0] + h * t, ...[1, 2, 3, 4, 5].map(k => get(rings[i], k) * (2 * v - 3 * u + 1) + slope[k][i] * h * (v - 2 * u + t) + get(rings[i + 1], k) * (3 * u - 2 * v) + slope[k][i + 1] * h * (v - u))]); } }
  out.push([rings[n - 1][0], ...[1, 2, 3, 4, 5].map(k => get(rings[n - 1], k))]); return out;
}
const at = (x, y, z, r) => ({ p: [x, y, z], r });

function frontSight(b, y, z, hood) {
  b.add(box(0.008, 0.014, 0.016), STEEL, at(0, y + 0.006, z)); b.add(box(0.0022, 0.012, 0.008), WORN, at(0, y + 0.017, z));
  if (hood) b.add(cylZ(0.0105, 0.0105, 0.02, 14, true), STEEL, at(0, y + 0.018, z)).add(cylZ(0.0095, 0.0095, 0.02, 14, true), DARK, { p: [0, y + 0.018, z], s: [-1, 1, 1] });
}
// Open rear notch: 5 mm gap, floor 5 mm below the aiming line at height y
function notch(b, y, z, d = 0.003) { for (const x of [-0.0045, 0.0045]) b.add(box(0.004, 0.009, d, 0.0005), STEEL, at(x, y - 0.0043, z)); b.add(box(0.013, 0.004, d, 0.0005), STEEL, at(0, y - 0.0072, z)); }
function guard(b, z, y, len = 0.062, h = 0.03) {
  b.add(tube([[0, y, z + len / 2], [0, y - h * 0.8, z + len * 0.38], [0, y - h, z], [0, y - h * 0.8, z - len * 0.4], [0, y, z - len / 2]], 0.0032, 14, 6), STEEL, { s: [1.9, 1, 1] });
  b.add(tube([[0, y, z + 0.006], [0, y - h * 0.4, z], [0, y - h * 0.75, z - 0.007]], 0.0026, 6, 5), WORN);
}

// A flat strap along a path: across = the direction of its width.
function strap(path, width, thick, across, n = 40) {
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
const STROKE = { a: [0, 1, 1, 0], b: [0.5, 0.5, 1, 1], c: [0.5, -0.5, 1, 1], d: [0, -1, 1, 0], e: [-0.5, -0.5, 1, 1], f: [-0.5, 0.5, 1, 1], g: [0, 0, 1, 0], k: [0.05, -0.5, 1.3, 2], m: [0.05, 0.5, 1.3, 3], n: [0, 0, 2.1, 3], q: [0, -1, 0.25, 0] };
function stamp(b, text, h, place) {
  const M = new THREE.Matrix4().compose(new THREE.Vector3(...place.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(place.r || [0, 0, 0]))), new THREE.Vector3(1, 1, 1)), u = h / 2, w = h * 0.55; let x = -(text.length - 1) * h * 0.4;
  for (const ch of text) { for (const s of STROKES[ch] || '') { const [cx, cy, l, turn] = STROKE[s], flat = turn === 0, g = box((flat ? w : u) * l, h * 0.10, 0.0004, 0.0001), r = turn === 1 ? Math.PI / 2 : turn === 2 ? -1.1 : turn === 3 ? 1.1 : 0; b.add(g, HOLE, { m: M.clone().multiply(new THREE.Matrix4().makeTranslation(x + cx * w, cy * u, 0)).multiply(new THREE.Matrix4().makeRotationZ(r)) }); } x += h * 0.8; }
}

function mauser(o) {
  const g = new Gun(), b = g.b, W = o.wood;
  // stock: butt, wrist, forend as one loft
  b.add(loft(smooth([[0.335, 0.020, 0.062, 0, -0.053, 2.8], [0.325, 0.0215, 0.0635, 0, -0.053, 2.6], [0.24, 0.0215, 0.054, 0, -0.044, 2.4], [0.15, 0.021, 0.042, 0, -0.027, 2.2], [0.085, 0.0195, 0.028, 0, -0.008, 2],
    [0.04, 0.0185, 0.0225, 0, 0.006, 2], [0.0, 0.020, 0.0225, 0, 0.012, 2.2], [-0.04, 0.0225, 0.0245, 0, 0.013, 2.6], [-0.14, 0.0235, 0.026, 0, 0.012, 2.8], [-0.24, 0.0225, 0.0235, 0, 0.016, 2.6], [-0.36, 0.0205, 0.0215, 0, 0.021, 2.4], [o.fore, 0.0175, 0.018, 0, 0.026, 2.3]]), 30, 'z', (a, z) => 1 - 0.05 * Math.exp(-(((Math.abs(Math.cos(a)) - 0.93) / 0.10) ** 2)) * (z < -0.20 && z > -0.38 ? Math.min(1, (z + 0.38) * 30, (-0.20 - z) * 30) : 0)), W); // finger grooves on the fore-end
  b.add(loft([[0.342, 0.019, 0.061, 0, -0.053, 2.8], [0.334, 0.0205, 0.063, 0, -0.053, 2.8]], 16, 'z'), STEEL); // butt plate
  b.add(cylX(0.011, 0.0445, 14), STEEL, at(0, -0.045, 0.24)); b.add(cylX(0.005, 0.046, 10), DARK, at(0, -0.045, 0.24));
  b.add(loft([[-0.19, 0.0165, 0.012, 0, 0.044], [-0.3, 0.016, 0.0125, 0, 0.044], [-0.46, 0.0145, 0.0115, 0, 0.043]], 14, 'z'), W); // handguard
  // receiver, barrel
  b.add(loft([[0.035, 0.011, 0.012, 0, 0.040], [0.02, 0.0155, 0.0155, 0, 0.040], [-0.13, 0.0165, 0.0165, 0, 0.040], [-0.165, 0.0165, 0.0165, 0, 0.040], [-0.175, 0.0145, 0.0145, 0, 0.041], [-0.24, 0.0115, 0.0115, 0, 0.041], [-0.5, 0.0095, 0.0095, 0, 0.041], [o.muz, 0.0083, 0.0083, 0, 0.041]], 36, 'z'), STEEL);
  b.add(cylZ(0.0042, 0.0042, 0.003, 10), HOLE, at(0, 0.041, o.muz - 0.0005));
  b.add(box(0.020, 0.010, 0.082, 0.002), DARK, at(0.0035, 0.052, -0.055));
  b.add(box(0.026, 0.009, 0.075, 0.002), STEEL, at(0, -0.016, -0.075)); // floor plate
  guard(b, -0.012, -0.006, 0.066, 0.032);
  // receiver ring, clip guide, ejector box, gas ports, stamped marks and screws
  b.add(cylZ(0.0172, 0.0172, 0.030, 36), STEEL, at(0, 0.040, -0.128)); b.add(box(0.024, 0.012, 0.014, 0.002), STEEL, at(0, 0.0535, -0.006)); b.add(box(0.012, 0.012, 0.0145, 0.001), DARK, at(0, 0.0565, -0.006));
  b.add(box(0.005, 0.013, 0.030, 0.001), STEEL, at(-0.0175, 0.041, -0.004)); b.add(loft([[0.072, 0.0035, 0.0022, 0, 0.0262, 2.2], [0.066, 0.0055, 0.0032, 0, 0.0270, 2.4], [0.040, 0.0075, 0.0050, 0, 0.0290, 2.6], [0.024, 0.0085, 0.0060, 0, 0.0300, 2.6]], 18, 'z'), STEEL);
  for (const z of [-0.108, 0.030]) { b.add(cylY(0.0042, 0.0042, 0.003, 14), WORN, at(0, -0.0205, z)); b.add(box(0.0068, 0.0006, 0.0011, 0.0002), HOLE, at(0, -0.0222, z)); }
  for (let i = 0; i < 9; i++) b.add(box(0.0135, 0.0007, 0.0007, 0.0002), WORN, at(0, 0.0646, -0.194 - i * 0.0062)); // range marks
  b.add(box(0.017, 0.006, 0.010, 0.001), STEEL, at(0, 0.0645, -0.232)); b.add(cylX(0.0035, 0.024, 10), STEEL, at(0, 0.058, -0.258));
  for (let i = 0; i < 9; i++) b.add(box(0.036, 0.0007, 0.0009, 0.0002), HOLE, at(0, -0.10 + i * 0.011, 0.3425)); // grooves in the butt plate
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
  k.add(cylZ(0.0085, 0.0085, 0.135, 28), WORN, at(0, 0.004, -0.055));
  k.add(loft([[0.0135, 0.0112, 0.0112, 0, 0], [0.017, 0.0120, 0.0120, 0, 0], [0.034, 0.0120, 0.0120, 0, 0], [0.038, 0.0112, 0.0112, 0, 0], [0.040, 0.0118, 0.0118, 0, 0], [0.050, 0.0112, 0.0112, 0, 0], [0.0555, 0.0092, 0.0092, 0, 0], [0.058, 0.0062, 0.0062, 0, 0]], 32, 'z'), STEEL);
  k.add(cylZ(0.0052, 0.0044, 0.009, 22), WORN, at(0, 0, 0.061)); // cocking piece
  k.add(cylZ(0.0042, 0.0042, 0.024, 18), STEEL, at(0, 0.0125, 0.040)).add(box(0.0030, 0.0125, 0.0085, 0.0012), STEEL, at(0.0085, 0.0165, 0.0475, [0, 0, -0.9])); // safety, turned to fire
  for (let i = 0; i < 7; i++) k.add(box(0.0006, 0.0080, 0.0007, 0.0002), HOLE, at(0.0110, 0.0178, 0.0450 + i * 0.0009, [0, 0, -0.9]));
  if (o.bent) k.add(tube([[0.008, 0, 0.004], [0.024, -0.004, 0.005], [0.037, -0.022, 0.008]], 0.0042, 18, 16), WORN).add(ball(0.0092, 26, 18), WORN, at(0.041, -0.03, 0.009));
  else k.add(cylX(0.0042, 0.045, 18), WORN, at(0.03, 0, 0.004)).add(ball(0.0095, 26, 18), WORN, at(0.056, 0, 0.004));
  // struck into the metal: maker and year on the ring, the serial number on its side
  stamp(b, o.maker[0], 0.0042, at(0, 0.0574, -0.1225, [-Math.PI / 2, 0, 0])); stamp(b, o.maker[1], 0.0042, at(0, 0.0574, -0.1335, [-Math.PI / 2, 0, 0]));
  stamp(b, o.serial, 0.0036, at(-0.0171, 0.0400, -0.128, [0, -Math.PI / 2, 0]));
  g.points = { muzzle: [0, 0.041, o.muz], support: [0, 0.0, -0.31], sight: [0, 0.069, -0.195], eject: [0.018, 0.055, -0.05], boltHand: [0.045, 0.02, 0.03] };
  return g;
}

// Telescopic sight over the receiver, bore line at height Y. The bolt handle must be the turned-down one.
function scope(g) {
  const b = g.b, Y = 0.100;
  b.add(loft([[0.075, 0.0165, 0.0165, 0, Y], [0.070, 0.0175, 0.0175, 0, Y], [0.035, 0.0175, 0.0175, 0, Y], [0.018, 0.0132, 0.0132, 0, Y], [-0.135, 0.0132, 0.0132, 0, Y], [-0.155, 0.0185, 0.0185, 0, Y], [-0.200, 0.0185, 0.0185, 0, Y], [-0.204, 0.0178, 0.0178, 0, Y]], 24, 'z'), DARK);
  const LENS = mat(0x26364a, 0.06, 0.35);
  for (const [z, r] of [[0.0755, 0.0142], [-0.2045, 0.0155]]) { b.add(cylZ(r, r, 0.0016, 24), LENS, at(0, Y, z)); b.add(torus(r + 0.0010, 0.0014, 6, 26), STEEL, at(0, Y, z)); }
  // elevation and windage drums
  b.add(cylY(0.0095, 0.0095, 0.016, 18), STEEL, at(0, Y + 0.018, -0.055)); b.add(cylY(0.0110, 0.0110, 0.006, 18), DARK, at(0, Y + 0.027, -0.055));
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
    b.add(cylZ(0.0195, 0.0195, 0.215, 36), STEEL, at(0, Y, -0.045)); stamp(b, '2751', 0.0036, at(0, Y + 0.0194, 0.052, [-Math.PI / 2, 0, 0])); // receiver tube
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.add(box(0.003, 0.003, 0.15, 0.001), DARK, at(Math.cos(a) * 0.019, Y + Math.sin(a) * 0.019, -0.03)); } // grooves
    b.add(loft([[0.0625, 0.0195, 0.0195, 0, Y], [0.072, 0.0193, 0.0193, 0, Y], [0.080, 0.0178, 0.0178, 0, Y], [0.085, 0.0145, 0.0145, 0, Y], [0.0868, 0.0095, 0.0095, 0, Y]], 36, 'z'), STEEL); b.add(cylZ(0.0062, 0.0062, 0.003, 20), DARK, at(0, Y, 0.0875));
    b.add(loft([[0.045, 0.014, 0.013, 0, 0.038, 4], [-0.09, 0.0165, 0.017, 0, 0.040, 4], [-0.15, 0.0165, 0.018, 0, 0.042, 4]], 16, 'z'), BAKE); // lower
    b.add(box(0.027, 0.098, 0.036, 0.008), BAKE, at(0, -0.018, 0.014, [-0.27, 0, 0])); b.add(box(0.029, 0.07, 0.022, 0.004), STEEL, at(0, -0.015, 0.014, [-0.27, 0, 0]));
    guard(b, -0.03, 0.026, 0.058, 0.032);
    b.add(box(0.030, 0.058, 0.046, 0.005), STEEL, at(0, 0.035, -0.175)); b.add(cylZ(0.0205, 0.0205, 0.05, 20), STEEL, at(0, Y, -0.175));
    b.add(cylZ(0.0165, 0.013, 0.05, 18), DARK, at(0, Y, -0.225)); b.add(cylZ(0.0085, 0.0085, 0.2, 14), STEEL, at(0, Y, -0.33)); b.add(cylZ(0.0115, 0.0115, 0.026, 14), STEEL, at(0, Y, -0.425)); b.add(cylZ(0.0045, 0.0045, 0.002, 10), HOLE, at(0, Y, -0.4385));
    b.add(box(0.010, 0.012, 0.15, 0.003), BAKE, at(0, Y - 0.016, -0.32)); b.add(box(0.012, 0.024, 0.02, 0.003), STEEL, at(0, Y - 0.018, -0.39)); // barrel rest
    frontSight(b, Y + 0.008, -0.418, true);
    b.add(box(0.018, 0.012, 0.03, 0.002), STEEL, at(0, Y + 0.0175, -0.115)); notch(b, Y + 0.031, -0.105);
    // folding stock, extended
    for (const x of [-0.021, 0.021]) b.add(cylZ(0.0045, 0.0045, 0.25, 8), STEEL, at(x, 0.028, 0.18, [0.1, 0, 0]));
    b.add(cylX(0.012, 0.05, 12), STEEL, at(0, 0.038, 0.06)); b.add(tube([[0, 0.05, 0.303], [0, 0.03, 0.315], [0, -0.03, 0.318], [0, -0.065, 0.306]], 0.007, 10, 6), STEEL, { s: [2.4, 1, 1] }); b.add(cylX(0.0045, 0.045, 8), STEEL, at(0, 0.014, 0.305));
    const k = g.part('bolt', [-0.02, Y, -0.03]); k.add(cylX(0.004, 0.03, 8), WORN, at(-0.012, 0, 0)).add(ball(0.0065, 8, 6), WORN, at(-0.028, 0, 0));
    const m = g.part('magazine', [0, 0.02, -0.175]); m.add(box(0.019, 0.205, 0.032, 0.003), DARK, at(0, -0.09, 0)); for (const x of [-0.0098, 0.0098]) m.add(box(0.001, 0.18, 0.012, 0.0003), STEEL, at(x, -0.09, 0)); m.add(box(0.022, 0.006, 0.035, 0.002), STEEL, at(0, -0.194, 0));
    g.points = { muzzle: [0, Y, -0.44], support: [0, -0.035, -0.17], supportGrip: 'fist', sight: [0, 0.096, -0.105], eject: [0.02, 0.08, -0.12] };
    return g;
  },

  mors() {
    const g = new Gun(), b = g.b, Y = 0.05;
    b.add(loft(smooth([[0.345, 0.019, 0.058, 0, -0.045, 2.6], [0.25, 0.021, 0.05, 0, -0.038, 2.4], [0.14, 0.0205, 0.037, 0, -0.02, 2.2], [0.07, 0.019, 0.025, 0, 0.0, 2], [0.0, 0.020, 0.023, 0, 0.014, 2.3], [-0.1, 0.0225, 0.025, 0, 0.016, 2.8], [-0.24, 0.0225, 0.024, 0, 0.02, 2.8]]), 28, 'z'), BEECH);
    b.add(loft([[0.352, 0.018, 0.057, 0, -0.045, 2.6], [0.344, 0.0195, 0.0585, 0, -0.045, 2.6]], 14, 'z'), STEEL);
    b.add(cylZ(0.0185, 0.0185, 0.30, 20), STEEL, at(0, Y, -0.09)); b.add(cylZ(0.014, 0.0185, 0.03, 18), STEEL, at(0, Y, 0.074));
    b.add(cylZ(0.0165, 0.0165, 0.24, 18), STEEL, at(0, Y, -0.36)); b.add(cylZ(0.019, 0.019, 0.02, 18), STEEL, at(0, Y, -0.245)); b.add(cylZ(0.009, 0.009, 0.07, 12), STEEL, at(0, Y, -0.515)); b.add(cylZ(0.0045, 0.0045, 0.002, 10), HOLE, at(0, Y, -0.5505));
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.5; b.add(cylY(0.0058, 0.0058, 0.0012, 10), HOLE, { p: [Math.sin(a) * 0.0165, Y + Math.cos(a) * 0.0165, -0.29 - r * 0.048], r: [0, 0, -a] }); }
    b.add(box(0.028, 0.045, 0.05, 0.005), STEEL, at(0, 0.0, -0.175));
    b.add(loft([[-0.095, 0.012, 0.014, 0, -0.282, 2.3], [-0.06, 0.0145, 0.017, 0, -0.277, 2.3], [-0.02, 0.013, 0.016, 0, -0.27, 2.3], [0.03, 0.017, 0.02, 0, -0.265, 2.5]], 14, 'y'), BEECH); // front grip
    b.add(cylY(0.016, 0.016, 0.008, 14), STEEL, at(0, 0.034, -0.265));
    guard(b, -0.015, -0.006, 0.062, 0.03);
    frontSight(b, Y + 0.008, -0.53, false); b.add(box(0.02, 0.014, 0.05, 0.002), STEEL, at(0, Y + 0.0175, -0.10)); notch(b, Y + 0.031, -0.085);
    const k = g.part('bolt', [0.018, Y, -0.03]); k.add(cylX(0.004, 0.028, 8), WORN, at(0.012, 0, 0)).add(ball(0.007, 8, 6), WORN, at(0.027, 0, 0));
    const m = g.part('magazine', [0, -0.02, -0.175]); m.add(box(0.019, 0.195, 0.033, 0.003), DARK, at(0, -0.09, 0)).add(box(0.022, 0.006, 0.036, 0.002), STEEL, at(0, -0.188, 0));
    g.points = { muzzle: [0, Y, -0.552], support: [0, -0.035, -0.277], supportGrip: 'fist', sight: [0, 0.081, -0.085], eject: [0.02, 0.065, -0.13] };
    return g;
  },

  mg34() {
    const g = new Gun(), b = g.b, Y = 0.075;
    b.add(loft([[0.05, 0.02, 0.027, 0, Y - 0.006, 4], [-0.20, 0.022, 0.03, 0, Y - 0.006, 4], [-0.235, 0.0215, 0.0235, 0, Y, 3]], 20, 'z'), STEEL);
    b.add(box(0.062, 0.022, 0.13, 0.004), STEEL, at(-0.008, Y + 0.022, -0.125)); b.add(box(0.05, 0.008, 0.16, 0.002), DARK, at(0, Y + 0.0325, -0.12));
    b.add(cylZ(0.0215, 0.0215, 0.47, 22), STEEL, at(0, Y, -0.46));
    for (let r = 0; r < 9; r++) for (let i = 0; i < 8; i++) { const a = (i + (r % 2) / 2) / 8 * Math.PI * 2; b.add(cylY(0.0066, 0.0066, 0.0014, 10), HOLE, { p: [Math.sin(a) * 0.0214, Y + Math.cos(a) * 0.0214, -0.27 - r * 0.046], r: [0, 0, -a], s: [1, 1, 1.25] }); }
    for (const z of [-0.235, -0.655, -0.69]) b.add(cylZ(0.0235, 0.0235, 0.014, 22), STEEL, at(0, Y, z));
    b.add(cylZ(0.0135, 0.0135, 0.06, 16), STEEL, at(0, Y, -0.72)); b.add(cylZ(0.0135, 0.0215, 0.05, 18), DARK, at(0, Y, -0.77)); b.add(cylZ(0.012, 0.012, 0.002, 14), HOLE, at(0, Y, -0.7955));
    b.add(loft([[0.05, 0.018, 0.022, 0, Y - 0.005, 2.5], [0.09, 0.0175, 0.02, 0, Y - 0.006, 2.4], [0.18, 0.018, 0.026, 0, Y - 0.013, 2.4], [0.26, 0.0195, 0.047, 0, Y - 0.026, 2.6], [0.33, 0.021, 0.066, 0, Y - 0.034, 2.8], [0.345, 0.02, 0.063, 0, Y - 0.034, 2.8]], 18, 'z'), BLACKGRIP);
    b.add(box(0.03, 0.105, 0.04, 0.009), BLACKGRIP, at(0, -0.018, 0.018, [-0.22, 0, 0])); guard(b, -0.03, 0.044, 0.062, 0.045);
    b.add(box(0.02, 0.02, 0.10, 0.003), STEEL, at(0, 0.040, -0.06));
    b.add(box(0.014, 0.02, 0.006, 0.002), STEEL, at(0, Y + 0.0265, -0.20)); notch(b, Y + 0.043, -0.20, 0.005); frontSight(b, Y + 0.02, -0.665, false);
    for (const s of [-1, 1]) { b.add(cylY(0.0055, 0.007, 0.27, 8), STEEL, { p: [s * 0.075, Y - 0.145, -0.635], r: [0, 0, s * 0.5] }); b.add(box(0.03, 0.006, 0.035, 0.002), STEEL, at(s * 0.142, Y - 0.268, -0.635)); }
    b.add(box(0.05, 0.02, 0.025, 0.004), STEEL, at(0, Y - 0.025, -0.635));
    const k = g.part('bolt', [0.022, Y + 0.004, -0.06]); k.add(box(0.03, 0.012, 0.012, 0.003), WORN, at(0.013, 0, 0));
    const m = g.part('magazine', [-0.028, Y + 0.01, -0.125]); // 50-round drum on the left
    m.add(cylZ(0.056, 0.056, 0.075, 24), FIELD, at(-0.045, -0.045, 0)); for (const z of [-0.038, 0.038]) m.add(torus(0.05, 0.004, 6, 22), FIELD, at(-0.045, -0.045, z)); m.add(box(0.045, 0.03, 0.07, 0.004), FIELD, at(-0.012, 0.0, 0)); m.add(torus(0.025, 0.003, 5, 12, Math.PI), STEEL, at(-0.045, 0.01, 0));
    for (let i = 0; i < 4; i++) m.add(cylZ(0.0058, 0.0055, 0.055, 8), BRASS, at(-0.03 + i * 0.014, 0.02, 0));
    g.points = { muzzle: [0, Y, -0.80], support: [0, 0.047, -0.30], sight: [0, 0.118, -0.20], eject: [0, 0.03, -0.12] };
    return g;
  },

  wz28() {
    const g = new Gun(), b = g.b, Y = 0.07;
    b.add(loft([[0.05, 0.018, 0.03, 0, Y - 0.018, 5], [-0.02, 0.0205, 0.036, 0, Y - 0.018, 5], [-0.2, 0.0215, 0.036, 0, Y - 0.018, 5], [-0.225, 0.019, 0.026, 0, Y - 0.012, 4]], 20, 'z'), STEEL);
    b.add(box(0.044, 0.014, 0.06, 0.002), DARK, at(0.0005, Y - 0.002, -0.10)); 
    b.add(loft([[-0.215, 0.022, 0.026, 0, Y - 0.022, 2.8], [-0.30, 0.0245, 0.029, 0, Y - 0.022, 2.8], [-0.42, 0.022, 0.025, 0, Y - 0.02, 2.6]], 18, 'z'), BEECH);
    for (let i = 0; i < 6; i++) b.add(box(0.05, 0.003, 0.12, 0.001), DARK, at(0, Y - 0.036 + i * 0.006, -0.33));
    b.add(cylZ(0.0125, 0.010, 0.43, 16), STEEL, at(0, Y, -0.43)); for (let i = 0; i < 13; i++) b.add(cylZ(0.0165, 0.0165, 0.005, 16), STEEL, at(0, Y, -0.245 - i * 0.0125));
    b.add(cylZ(0.009, 0.009, 0.26, 12), STEEL, at(0, Y - 0.027, -0.50)); b.add(box(0.018, 0.04, 0.03, 0.003), STEEL, at(0, Y - 0.013, -0.60));
    b.add(cylZ(0.010, 0.014, 0.075, 16), DARK, at(0, Y, -0.68)); b.add(cylZ(0.0075, 0.0075, 0.002, 12), HOLE, at(0, Y, -0.7185));
    b.add(loft([[0.045, 0.0175, 0.026, 0, Y - 0.02, 2.6], [0.10, 0.019, 0.028, 0, Y - 0.028, 2.4], [0.2, 0.021, 0.042, 0, Y - 0.05, 2.4], [0.31, 0.022, 0.056, 0, Y - 0.068, 2.4], [0.335, 0.022, 0.064, 0, Y - 0.070, 2.4]], 18, 'z'), BEECH);
    b.add(loft([[0.345, 0.0215, 0.062, 0, Y - 0.07, 2.4], [0.334, 0.0225, 0.065, 0, Y - 0.07, 2.4]], 14, 'z'), STEEL);
    b.add(loft([[-0.082, 0.0145, 0.0185, 0, 0.028, 2.6], [-0.03, 0.0155, 0.0185, 0, 0.014, 2.5], [0.025, 0.0165, 0.022, 0, 0.004, 2.5]], 16, 'y'), BEECH);
    guard(b, -0.038, 0.017, 0.062, 0.034);
    frontSight(b, Y + 0.012, -0.625, false); b.add(box(0.022, 0.014, 0.05, 0.002), STEEL, at(0, Y + 0.024, -0.0)); b.add(torus(0.006, 0.0018, 5, 12), STEEL, at(0, Y + 0.035, 0.018));
    for (const s of [-1, 1]) { b.add(cylY(0.005, 0.006, 0.27, 8), STEEL, { p: [s * 0.072, Y - 0.15, -0.645], r: [0, 0, s * 0.48] }); b.add(box(0.012, 0.03, 0.012, 0.003), STEEL, at(s * 0.135, Y - 0.27, -0.645)); }
    b.add(box(0.045, 0.02, 0.022, 0.004), STEEL, at(0, Y - 0.025, -0.645));
    const k = g.part('bolt', [-0.022, Y + 0.006, -0.12]); k.add(box(0.022, 0.012, 0.018, 0.003), WORN, at(-0.008, 0, 0));
    const m = g.part('magazine', [0, 0.02, -0.105]); m.add(box(0.022, 0.125, 0.082, 0.004), DARK, at(0, -0.055, 0, [0.05, 0, 0])).add(box(0.025, 0.006, 0.086, 0.002), STEEL, at(0, -0.118, -0.003, [0.05, 0, 0]));
    g.points = { muzzle: [0, Y, -0.72], support: [0, 0.018, -0.32], sight: [0, 0.105, 0.018], eject: [0.022, 0.07, -0.10] };
    return g;
  },

  p08() {
    const g = new Gun(), b = g.b;
    b.add(loft([[-0.09, 0.0125, 0.019, 0, 0.032, 3.2], [-0.05, 0.0125, 0.0185, 0, 0.022, 3.2], [-0.01, 0.0125, 0.0165, 0, 0.010, 3.2], [0.02, 0.0125, 0.018, 0, 0.004, 3.2]], 16, 'y'), STEEL);
    for (const x of [-0.0115, 0.0115]) b.add(loft([[-0.084, 0.0035, 0.016, x, 0.031, 3], [-0.04, 0.0045, 0.0155, x, 0.0195, 3], [0.004, 0.0035, 0.014, x, 0.007, 3]], 12, 'y'), WALNUT);
    b.add(box(0.021, 0.016, 0.115, 0.003), STEEL, at(0, 0.027, -0.028)); b.add(box(0.017, 0.012, 0.09, 0.002), STEEL, at(0, 0.039, -0.045));
    b.add(cylZ(0.0085, 0.0068, 0.105, 16), STEEL, at(0, 0.039, -0.135)); b.add(cylZ(0.0043, 0.0043, 0.002, 10), HOLE, at(0, 0.039, -0.188)); b.add(box(0.0025, 0.009, 0.009, 0.0005), STEEL, at(0, 0.0485, -0.178));
    guard(b, -0.028, 0.018, 0.05, 0.027);
    const k = g.part('bolt', [0, 0.041, 0.0]); k.add(box(0.014, 0.011, 0.055, 0.002), WORN, at(0, 0, -0.022)); for (const x of [-0.0115, 0.0115]) k.add(cylX(0.0095, 0.006, 14), STEEL, at(x, 0.003, 0.012)); k.add(box(0.013, 0.010, 0.03, 0.002), STEEL, at(0, -0.001, 0.025));
    const m = g.part('magazine', [0, -0.01, 0.012]); m.add(box(0.015, 0.09, 0.024, 0.003), STEEL, at(0, -0.035, 0.010, [-0.3, 0, 0])).add(box(0.02, 0.01, 0.03, 0.003), HANDLE, at(0, -0.083, 0.025, [-0.3, 0, 0]));
    g.points = { muzzle: [0, 0.039, -0.19], support: [-0.012, -0.03, 0.0], pistol: true, sight: [0, 0.053, 0.02], eject: [0, 0.055, -0.02] };
    return g;
  },

  vis35() {
    const g = new Gun(), b = g.b;
    b.add(loft([[-0.092, 0.0125, 0.021, 0, 0.022, 3.6], [-0.04, 0.0125, 0.019, 0, 0.012, 3.6], [0.015, 0.0125, 0.021, 0, 0.004, 3.6]], 16, 'y'), STEEL);
    for (const x of [-0.0122, 0.0122]) b.add(box(0.006, 0.082, 0.03, 0.002), BLACKGRIP, at(x, -0.042, 0.013, [-0.2, 0, 0]));
    b.add(box(0.021, 0.014, 0.135, 0.003), STEEL, at(0, 0.017, -0.055)); guard(b, -0.03, 0.012, 0.052, 0.028);
    b.add(cylZ(0.0065, 0.0065, 0.012, 14), WORN, at(0, 0.036, -0.156)); b.add(cylZ(0.0045, 0.0045, 0.002, 10), HOLE, at(0, 0.036, -0.1625));
    b.add(box(0.006, 0.018, 0.010, 0.002), STEEL, at(0, 0.036, 0.040, [-0.5, 0, 0]));
    const k = g.part('bolt', [0, 0.034, -0.06]); k.add(loft([[0.092, 0.0125, 0.0135, 0, 0, 4], [-0.088, 0.0125, 0.0135, 0, 0, 4], [-0.094, 0.0105, 0.0115, 0, 0, 4]], 20, 'z'), STEEL);
    for (let i = 0; i < 7; i++) for (const x of [-1, 1]) k.add(box(0.001, 0.018, 0.0018, 0.0002), DARK, at(x * 0.0126, 0, 0.05 + i * 0.005)); k.add(box(0.001, 0.010, 0.024, 0.0003), DARK, at(0.0126, 0.004, -0.02));
    k.add(box(0.0025, 0.005, 0.010, 0.0005), STEEL, at(0, 0.0155, -0.08)); for (const x of [-0.004, 0.004]) k.add(box(0.004, 0.005, 0.006, 0.0005), STEEL, at(x, 0.0155, 0.08));
    const m = g.part('magazine', [0, -0.01, 0.012]); m.add(box(0.015, 0.09, 0.028, 0.003), WORN, at(0, -0.035, 0.006, [-0.2, 0, 0])).add(box(0.022, 0.006, 0.036, 0.002), STEEL, at(0, -0.085, 0.014, [-0.2, 0, 0]));
    g.points = { muzzle: [0, 0.036, -0.164], support: [-0.012, -0.03, 0.0], pistol: true, sight: [0, 0.052, 0.02], eject: [0.01, 0.045, -0.05] };
    return g;
  },

  stielhandgranate() {
    const g = new Gun(), b = g.b;
    b.add(loft([[-0.13, 0.0125, 0.0125], [-0.11, 0.0135, 0.0135], [0.0, 0.0115, 0.0115], [0.12, 0.0135, 0.0135]], 14, 'y'), HANDLE);
    b.add(cylY(0.0145, 0.0145, 0.022, 14), STEEL, at(0, -0.135, 0)); b.add(cylY(0.0145, 0.019, 0.016, 14), FIELD, at(0, 0.122, 0));
    b.add(lathe([[0.019, 0.128], [0.034, 0.131], [0.0355, 0.136], [0.0355, 0.206], [0.034, 0.212], [0, 0.213]].map(p => p), 22), FIELD);
    b.add(box(0.012, 0.075, 0.003, 0.001), STEEL, at(0, 0.175, -0.036));
    g.points = { muzzle: [0, 0.2, 0], support: [0, -0.13, 0], grenade: true };
    return g;
  },

  wz33() {
    const g = new Gun(), b = g.b, pts = [];
    for (let i = 0; i <= 28; i++) { const t = i / 28 * Math.PI, gr = Math.abs(Math.sin(t * 5)) < 0.35 ? 0.9 : 1; pts.push([Math.sin(t) * 0.029 * gr + 0.0002, -Math.cos(t) * 0.043]); }
    const body = lathe(pts, 32); { const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = Math.abs(Math.sin(a * 4)) < 0.3 ? 0.91 : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } body.computeVertexNormals(); }
    b.add(body, mat(0x3d4231, 0.7, 0.2)); b.add(cylY(0.011, 0.009, 0.03, 12), WORN, at(0, 0.055, 0)); b.add(tube([[0, 0.07, 0], [0.014, 0.068, 0], [0.03, 0.045, 0], [0.034, 0.0, 0], [0.031, -0.025, 0]], 0.003, 12, 5), WORN, { s: [1, 1, 2] }); b.add(torus(0.011, 0.0013, 5, 14), WORN, at(-0.02, 0.06, 0));
    g.points = { muzzle: [0, 0.05, 0], support: [0, 0, 0], grenade: true };
    return g;
  },
};

export const WEAPON_IDS = Object.keys(BUILD);
const cache = {};
export function weaponData(id) {
  if (!BUILD[id]) { console.warn('models: unknown weapon', id); id = 'kar98k'; }
  if (cache[id]) return cache[id];
  const g = BUILD[id]();
  g.b.bake(id === 'mg34' || id === 'wz28' ? 0.006 : 0.004, 0.9);
  const parts = {};
  for (const [n, { b, pivot }] of Object.entries(g.parts)) {
    b.bake(0.004, 0.7); parts[n] = { geometry: b.build(), pivot };
  }
  const merged = mergedFrom(g, parts);
  return (cache[id] = { id, body: g.b.build(), parts, merged, ranges: coarser(merged, 0.009, 0.016), points: g.points });
}
function mergedFrom(g, parts) {
  const o = new Builder(), put = (b, p) => {
    const base = o.pos.length / 3;
    for (let i = 0; i < b.pos.length; i += 3) o.pos.push(b.pos[i] + p[0], b.pos[i + 1] + p[1], b.pos[i + 2] + p[2]);
    o.nor = o.nor.concat(b.nor); o.col = o.col.concat(b.col); o.surf = o.surf.concat(b.surf); o.map = o.map.concat(b.map); for (const i of b.idx) o.idx.push(i + base);
  };
  put(g.b, [0, 0, 0]); for (const { b, pivot } of Object.values(g.parts)) put(b, pivot);
  return o.build();
}

export function makeWeapon(id, material) {
  const d = weaponData(id), root = new THREE.Object3D(); root.name = d.id;
  const add = (geo, name, p) => { const m = new THREE.Mesh(geo, material); m.name = name; m.castShadow = m.receiveShadow = true; if (p) m.position.fromArray(p); root.add(m); };
  add(d.body, 'body'); for (const [n, q] of Object.entries(d.parts)) add(q.geometry, n, q.pivot);
  for (const n of ['muzzle', 'support', 'sight', 'eject']) { if (!d.points[n]) continue; const o = new THREE.Object3D(); o.name = n; o.position.fromArray(d.points[n]); root.add(o); }
  for (const [n, p] of [['grip', [0, 0, 0]], ['foregrip', d.points.support]]) { const o = new THREE.Object3D(); o.name = n; o.position.fromArray(p); root.add(o); }
  root.userData.points = d.points;
  return root;
}
