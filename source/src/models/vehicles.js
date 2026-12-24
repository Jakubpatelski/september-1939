// Vehicles. Origin on the ground at the centre, front towards -Z.
import * as THREE from 'three';
import { Builder, mat, KIND, box, coarser, frustum, prism, cylX, cylY, cylZ, ball, torus, tube, rivet, plate, loft } from './geo.js';
import { makeMaterial } from './material.js';
import { more } from './more-vehicles.js';

const HIGH = b => { for (let i = 2; i < b.surf.length; i += 4) b.surf[i] += 10; return b; }; // parts above the dust line
const GREY = mat(0x50575b, 0.62, 0.15, KIND.paint), CAMO = mat(0xffffff, 0.8, 0.05, KIND.camo), TRACK = mat(0x3a3735, 0.7, 0.35, KIND.earth), RUBBER = mat(0x1b1b1a, 0.9, 0, KIND.plain);
const STEEL = mat(0x2a2c2f, 0.42, 0.5), SLIT = mat(0x030303, 1), GLASS = mat(0x7f857c, 0.12, 0.2), RUST = mat(0x553524, 0.9, 0.1, KIND.earth), WOOD = mat(0x7a5a38, 0.8, 0, KIND.wood), WHITE = mat(0xd9d7cd, 0.8), CROSSGREY = mat(0x24282a, 0.75), LAMP = mat(0x3c1412, 0.4), STRAP = mat(0x3a2619, 0.7, 0, KIND.leather), CANVAS = mat(0x6d6a50, 0.95, 0, KIND.cloth);
const rot = Math.PI / 2;

// Mirror helper: calls f with -1 and 1
const both = f => { f(-1); f(1); };
function rivets(b, m, a, c, n, r = 0.012, e = [0, 0, 0]) { for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1); b.add(rivet(r), m, { p: [0, 1, 2].map(k => a[k] + (c[k] - a[k]) * t), r: e }); } }
// Balkenkreuz: dark cross with white edging. m = placement matrix, facing local +Z
function cross(b, size, m) {
  const w = size * 0.17, o = size * 0.06, h = size / 2;
  const P = (a, l) => [[-a, -l], [a, -l], [a, -a], [l, -a], [l, a], [a, a], [a, l], [-a, l], [-a, a], [-l, a], [-l, -a], [-a, -a]];
  b.add(plate(P(w / 2 + o, h), 0.004), WHITE, { m }); b.add(plate(P(w / 2, h), 0.006), CROSSGREY, { m });
}
const place = (x, y, z, ry = 0, rx = 0) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')); m.setPosition(x, y, z); return m; };
function headlamp(b, x, y, z, r, paint) { b.add(cylZ(r * 0.7, r, r * 1.3, 16), paint, { p: [x, y, z] }); b.add(ball(r * 0.94, 14, 6), GLASS, { p: [x, y, z - r * 0.62], s: [1, 1, 0.28] }); b.add(torus(r, r * 0.1, 6, 18), paint, { p: [x, y, z - r * 0.65] }); b.add(cylY(r * 0.2, r * 0.2, r * 1.5, 8), STEEL, { p: [x, y - r * 1.3, z] }); }
function visor(b, m, paint, w = 0.3, h = 0.13) { b.add(box(w, h, 0.05, 0.012), paint, { m, p: [0, 0, 0.02] }); b.add(box(w * 0.62, 0.014, 0.01, 0.002), SLIT, { m, p: [0, h * 0.08, 0.043] }); b.add(cylX(0.013, w * 0.95, 8), paint, { m, p: [0, h * 0.55, 0.03] }); for (const x of [-1, 1]) for (const y of [-1, 1]) b.add(rivet(0.009), paint, { m, p: [x * w * 0.42, y * h * 0.36, 0.045], r: [rot, 0, 0] }); }
function tool(b, x, y, z, len, head) { b.add(cylZ(0.014, 0.014, len, 8), WOOD, { p: [x, y, z] }); if (head) b.add(box(...head, 0.006), STEEL, { p: [x, y, z - len / 2] }); both(s => b.add(box(0.05, 0.03, 0.02, 0.004), STEEL, { p: [x, y, z + s * len * 0.28] })); }
// Things the crew carries outside
function roll(b, x, y, z, len, r = 0.1) { b.add(cylX(r, len, 12), CANVAS, { p: [x, y, z] }); b.add(cylX(r * 0.55, len * 1.03, 9), CANVAS, { p: [x, y, z] }); for (const k of [-0.3, 0.3]) b.add(torus(r * 1.02, 0.012, 5, 14), STRAP, { p: [x + k * len, y, z], r: [0, rot, 0] }); }
function can(b, x, y, z, ry = 0, paint = GREY) { const m = place(x, y, z, ry); b.add(box(0.15, 0.36, 0.33, 0.03), paint, { m }); for (const s of [-1, 1]) { b.add(box(0.006, 0.02, 0.3, 0.002), paint, { m, p: [s * 0.077, 0, 0], r: [0.75, 0, 0] }); b.add(box(0.006, 0.02, 0.3, 0.002), paint, { m, p: [s * 0.077, 0, 0], r: [-0.75, 0, 0] }); } for (const k of [-0.045, 0, 0.045]) b.add(box(0.014, 0.05, 0.15, 0.005), paint, { m, p: [k, 0.2, 0.02] }); b.add(cylY(0.03, 0.03, 0.05, 8), STEEL, { m, p: [0, 0.2, -0.12] }); }
function links(b, x, y, z, n, w, step, rx) { for (let i = 0; i < n; i++) { b.add(box(step * 0.86, 0.045, w, 0.008), TRACK, { p: [x + (i - (n - 1) / 2) * step, y, z], r: [rx, 0, 0] }); } }
const cable = (b, pts) => b.add(tube(pts, 0.014, 28, 6), STEEL);
const rod = (b, x, y, z, h) => { b.add(cylY(0.022, 0.028, 0.1, 8), STEEL, { p: [x, y + 0.05, z] }); b.add(cylY(0.003, 0.006, h, 5), STEEL, { p: [x, y + 0.1 + h / 2, z] }); };
function rect(w, z0, z1) { return [[-w / 2, z0], [w / 2, z0], [w / 2, z1], [-w / 2, z1]]; }

// wheel builders, axle along X, centred on the origin
function roadWheel(r, w, paint, style) {
  const b = new Builder();
  b.add(cylX(r, w, 28), RUBBER); b.add(cylX(r * 0.82, w * 1.04, 24), paint);
  both(s => { b.add(torus(r * 0.80, r * 0.035, 6, 26), paint, { p: [s * w * 0.52, 0, 0], r: [0, rot, 0] }); b.add(cylX(r * 0.28, w * 1.5, 14), paint); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.add(rivet(r * 0.045), STEEL, { p: [s * w * 0.76, Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2], r: [0, 0, -s * rot] }); }
    if (style === 'holes') for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.add(cylX(r * 0.085, 0.004, 7), SLIT, { p: [s * w * 0.525, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55] }); }
    if (style === 'spokes') for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; b.add(box(w * 0.2, r * 0.5, r * 0.12, 0.004), paint, { p: [s * w * 0.55, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5], r: [a, 0, 0] }); } });
  return b.bake(r * 0.09, 0.85).build();
}
function sprocket(r, w, paint, teeth = 20) {
  const b = new Builder();
  both(s => { b.add(cylX(r * 0.88, w * 0.12, 26), paint, { p: [s * w * 0.4, 0, 0] }); b.add(torus(r * 0.8, r * 0.05, 5, 26), paint, { p: [s * w * 0.47, 0, 0], r: [0, rot, 0] }); for (let i = 0; i < teeth; i++) { const a = i / teeth * Math.PI * 2; b.add(new THREE.BoxGeometry(w * 0.1, r * 0.16, r * 0.10), STEEL, { p: [s * w * 0.4, Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93], r: [a, 0, 0] }); } for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.add(cylX(r * 0.1, 0.005, 10), SLIT, { p: [s * w * 0.465, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55] }); } });
  b.add(cylX(r * 0.35, w * 0.98, 16), paint); return b.bake(r * 0.09, 0.85).build();
}
function trackLink(pitch, w) {
  const b = new Builder(), T = TRACK; // local: X across, Z along the track, +Y outwards
  b.add(box(w, 0.018, pitch * 0.80, 0.004), T); const bx = (x, y, z) => new THREE.BoxGeometry(x, y, z); b.add(bx(w * 0.96, 0.016, pitch * 0.22), T, { p: [0, 0.014, 0] }); b.add(cylX(0.011, w * 1.02, 5), T, { p: [0, 0, pitch * 0.46] }); both(s => b.add(bx(0.018, 0.045, pitch * 0.45), T, { p: [s * w * 0.13, -0.028, 0] }));
  return b.build();
}
// Closed belt round a list of circles [z, y, r] given clockwise from the front, with optional sag on the top run
function beltPath(circles, sag = 0.02) {
  const pts = [], n = circles.length;
  const tang = (a, b) => { const dz = b[0] - a[0], dy = b[1] - a[1], D = Math.hypot(dz, dy), th = Math.atan2(dy, dz), be = Math.asin((a[2] - b[2]) / D), an = th + rot - be; return an; }; // outward normal angle, left side of travel
  const N = circles.map((c, i) => tang(c, circles[(i + 1) % n]));
  for (let i = 0; i < n; i++) {
    const c = circles[i]; let a0 = N[(i - 1 + n) % n], a1 = N[i]; while (a1 > a0 + 1e-6) a1 -= Math.PI * 2; while (a1 < a0 - Math.PI * 2) a1 += Math.PI * 2; if (a0 - a1 > Math.PI * 1.7) a1 = a0;
    const k = Math.max(1, Math.ceil((a0 - a1) / 0.15)); for (let j = 0; j <= k; j++) { const a = a0 + (a1 - a0) * j / k; pts.push([c[0] + Math.cos(a) * c[2], c[1] + Math.sin(a) * c[2]]); }
    const d = circles[(i + 1) % n], a = N[i], q = [d[0] + Math.cos(a) * d[2], d[1] + Math.sin(a) * d[2]], p = pts[pts.length - 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (Math.sin(a) > 0.8 && L > 0.4) for (let j = 1; j < 8; j++) { const t = j / 8; pts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - Math.sin(t * Math.PI) * sag * L]); }
  }
  const len = [0]; for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const total = len[pts.length];
  return { total, at(s, o) { s = ((s % total) + total) % total; let lo = 0, hi = pts.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; len[m] <= s ? lo = m : hi = m; } const a = pts[lo], b = pts[(lo + 1) % pts.length], t = (s - len[lo]) / ((len[lo + 1] - len[lo]) || 1); o.z = a[0] + (b[0] - a[0]) * t; o.y = a[1] + (b[1] - a[1]) * t; o.a = Math.atan2(b[1] - a[1], b[0] - a[0]); return o; } };
}

const DEF = {
  panzer2() {
    const b = new Builder(), G = GREY, t = new Builder(), g = new Builder(), H = 0.74;
    // lower hull, nose and superstructure
    b.add(prism([[-2.0, 0.62], [-1.86, 0.40], [1.75, 0.36], [2.12, 0.66], [2.12, 1.05], [1.9, 1.16], [-0.98, 1.16], [-1.35, 1.02], [-1.98, 0.88]], 1.16), G);
    b.add(frustum(rect(1.62, -0.98, 1.05), [[-0.76, -0.86], [0.76, -0.86], [0.78, 0.98], [-0.78, 0.98]], 1.08, 1.42), G); b.add(prism([[1.0, 1.08], [1.0, 1.34], [1.25, 1.32], [2.1, 1.13], [2.1, 1.05]], 1.45), G);
    both(s => { // mudguards
      b.add(box(0.42, 0.018, 3.55, 0.006), G, { p: [s * 0.85, 1.075, 0.15] }); b.add(box(0.42, 0.016, 0.62, 0.005), G, { p: [s * 0.85, 1.035, -1.92], r: [-0.14, 0, 0] }); b.add(box(0.42, 0.016, 0.38, 0.005), G, { p: [s * 0.85, 1.0, 2.08], r: [0.42, 0, 0] }); b.add(box(0.012, 0.05, 3.55, 0.003), G, { p: [s * 1.055, 1.06, 0.15] });
      visor(b, place(s * 0.80, 1.27, -0.55, s * rot, -0.06), G, 0.28, 0.13); headlamp(b, s * 0.80, 1.16, -1.66, 0.09, G);
      rivets(b, G, [s * 0.812, 1.11, -0.9], [s * 0.812, 1.11, 0.98], 16, 0.011, [0, 0, -s * rot]); rivets(b, G, [s * 0.5, 0.905, -1.9], [s * 0.5, 1.03, -1.32], 5, 0.012);
      cross(b, 0.36, place(s * 0.805, 1.25, 0.35, s * rot, -0.08));
      b.add(tube([[s * 0.42, 0.72, -2.02], [s * 0.42, 0.68, -2.10], [s * 0.42, 0.60, -2.08], [s * 0.42, 0.58, -1.98]], 0.022, 10, 7), STEEL);
    });
    visor(b, place(-0.34, 1.26, -0.935, Math.PI, -0.32), G, 0.42, 0.15); b.add(ball(0.05, 10, 6), G, { p: [0.36, 1.25, -0.94] }); b.add(box(0.5, 0.02, 0.36, 0.006), G, { p: [-0.02, 0.97, -1.62], r: [0.235, 0, 0] }); b.add(box(0.44, 0.024, 0.02, 0.004), G, { p: [-0.02, 1.02, -1.45], r: [0.235, 0, 0] });
    for (let i = 0; i < 9; i++) b.add(box(0.5, 0.012, 0.045, 0.003), G, { p: [0.36, 1.325 - i * 0.019, 1.22 + i * 0.082], r: [0.55, 0, 0] }); b.add(box(0.44, 0.02, 0.62, 0.006), G, { p: [-0.36, 1.265, 1.6], r: [0.225, 0, 0] });
    b.add(cylX(0.10, 0.95, 18), RUST, { p: [0.05, 0.98, 2.24] }); b.add(tube([[0.52, 0.98, 2.24], [0.62, 0.99, 2.25], [0.66, 1.05, 2.3]], 0.03, 8, 8), RUST);
    tool(b, 0.92, 1.12, 0.1, 1.1, [0.16, 0.02, 0.2]); tool(b, -0.96, 1.12, 0.3, 1.2, [0.05, 0.05, 0.12]); b.add(box(0.26, 0.17, 0.5, 0.015), G, { p: [-0.88, 1.17, 1.3] }); b.add(box(0.27, 0.02, 0.51, 0.006), G, { p: [-0.88, 1.245, 1.3] }); b.add(cylY(0.05, 0.05, 0.26, 12), G, { p: [0.90, 1.18, 0.95], r: [rot, 0, 0] });
    roll(b, 0.05, 1.33, 1.92, 1.25, 0.11); can(b, 0.84, 1.27, -0.72); can(b, 0.84, 1.27, -0.36); links(b, 0, 0.82, -2.0, 7, 0.24, 0.1, 1.05); rod(b, -0.98, 1.1, 0.7, 1.5);
    cable(b, [[-0.6, 1.17, -1.2], [-0.72, 1.12, -0.7], [-0.72, 1.12, 0.4], [-0.7, 1.13, 1.2], [-0.55, 1.18, 1.7], [-0.2, 1.17, 1.75]]);
    // turret: many-sided, sloped
    const base = [[-0.30, -0.66], [0.30, -0.66], [0.60, -0.30], [0.60, 0.38], [0.34, 0.68], [-0.34, 0.68], [-0.60, 0.38], [-0.60, -0.30]], top = base.map(([x, z]) => [x * 0.80, z * 0.80 + 0.01, z < 0 ? 0.385 : 0.41]);
    t.add(cylY(0.60, 0.60, 0.04, 30), G, { p: [0, 0.01, 0] }); t.add(frustum(base, top, 0.03, 0.40), G);
    t.add(frustum([[-0.24, 0.02], [0.24, 0.02], [0.24, 0.46], [-0.24, 0.46]], [[-0.23, 0.03], [0.23, 0.03], [0.23, 0.45], [-0.23, 0.45]], 0.39, 0.425), G); t.add(cylX(0.012, 0.42, 8), G, { p: [0, 0.43, 0.03] }); t.add(tube([[-0.06, 0.425, 0.3], [-0.05, 0.46, 0.3], [0.05, 0.46, 0.3], [0.06, 0.425, 0.3]], 0.008, 8, 6), STEEL);
    both(s => { visor(t, place(s * 0.555, 0.23, 0.02, s * rot, -0.32), G, 0.26, 0.12); visor(t, place(s * 0.41, 0.22, -0.46, s * (Math.PI - 0.70), -0.27), G, 0.2, 0.1); cross(t, 0.26, place(s * 0.435, 0.21, 0.52, s * 0.72, -0.27)); rivets(t, G, [s * 0.595, 0.06, -0.26], [s * 0.595, 0.06, 0.35], 7, 0.01, [0, 0, -s * rot]); });
    g.add(box(0.60, 0.24, 0.10, 0.03), G, { p: [0, 0, -0.04] }); g.add(cylX(0.085, 0.56, 18), G, { p: [0, 0, -0.04] });
    g.add(cylZ(0.045, 0.035, 0.22, 16), G, { p: [-0.12, 0, -0.18] }); g.add(cylZ(0.022, 0.018, 0.95, 14), STEEL, { p: [-0.12, 0, -0.62] }); g.add(cylZ(0.028, 0.028, 0.11, 14), STEEL, { p: [-0.12, 0, -1.10] }); g.add(cylZ(0.013, 0.013, 0.004, 10), SLIT, { p: [-0.12, 0, -1.157] });
    g.add(cylZ(0.02, 0.02, 0.38, 12), STEEL, { p: [0.15, 0, -0.27] }); g.add(cylZ(0.026, 0.026, 0.05, 12), STEEL, { p: [0.15, 0, -0.47] });
    const wheels = []; both(s => { for (let i = 0; i < 5; i++) wheels.push(['road', s * 0.89, 0.325, -1.28 + i * 0.64, 0.275]); for (let i = 0; i < 4; i++) wheels.push(['small', s * 0.89, 0.80, -1.02 + i * 0.70, 0.105]); wheels.push(['drive', s * 0.89, 0.66, -1.94, 0.31], ['idler', s * 0.89, 0.60, 1.93, 0.27]); for (let i = 0; i < 5; i++) b.add(box(0.05, 0.10, 0.52, 0.02), G, { p: [s * 0.67, 0.42, -1.10 + i * 0.64], r: [0.28, 0, 0] }); });
    return { size: [2.22, 1.99, 4.81], b, t, g, turret: [0.06, 1.42, 0.05], gun: [0, 0.21, -0.60], muzzle: [-0.12, 0, -1.17], paint: G, wheels,
      wheelGeo: { road: () => roadWheel(0.275, 0.16, G, 'holes'), small: () => roadWheel(0.105, 0.16, G), drive: () => sprocket(0.31, 0.26, G, 22), idler: () => roadWheel(0.27, 0.12, G, 'spokes') },
      track: { x: 0.89, w: 0.28, pitch: 0.098, circles: [[-1.94, 0.66, 0.315], [-1.02, 0.80, 0.12], [1.08, 0.80, 0.12], [1.93, 0.60, 0.285], [1.28, 0.325, 0.29], [-1.28, 0.325, 0.29]] } };
  },

  '7tp'() {
    const b = new Builder(), G = CAMO, t = new Builder(), g = new Builder();
    b.add(prism([[-1.95, 0.72], [-1.78, 0.42], [1.70, 0.40], [2.06, 0.62], [2.10, 1.36], [1.95, 1.42], [0.62, 1.50], [-0.88, 1.50], [-1.0, 1.02], [-1.92, 0.90]], 1.10), G);
    b.add(prism([[-0.92, 1.02], [-0.86, 1.50], [0.72, 1.50], [0.80, 1.02]], 1.72), G); b.add(prism([[0.72, 1.02], [0.72, 1.34], [2.02, 1.28], [2.05, 1.02]], 1.52), G);
    b.add(prism([[-1.42, 0.98], [-1.36, 1.44], [-0.8, 1.50], [-0.8, 1.0]], 0.74), G, { p: [0.06, 0, 0] }); // driver's box
    visor(b, place(0.06, 1.27, -1.41, Math.PI, -0.12), G, 0.44, 0.18); b.add(box(0.03, 0.40, 0.02, 0.004), STEEL, { p: [0.06, 1.2, -1.40] });
    both(s => {
      b.add(box(0.40, 0.018, 3.3, 0.006), G, { p: [s * 0.96, 1.03, 0.25] }); b.add(box(0.40, 0.016, 0.74, 0.005), G, { p: [s * 0.96, 0.995, -1.75], r: [-0.10, 0, 0] }); b.add(box(0.40, 0.016, 0.3, 0.005), G, { p: [s * 0.96, 0.97, 2.02], r: [0.45, 0, 0] });
      rivets(b, G, [s * 0.865, 1.09, -0.84], [s * 0.865, 1.09, 0.74], 15, 0.014, [0, 0, -s * rot]); rivets(b, G, [s * 0.865, 1.45, -0.80], [s * 0.865, 1.45, 0.68], 14, 0.014, [0, 0, -s * rot]); rivets(b, G, [s * 0.765, 1.10, 0.85], [s * 0.765, 1.08, 1.98], 10, 0.013, [0, 0, -s * rot]);
      headlamp(b, s * 0.62, 1.16, -1.42, 0.085, G); rivets(b, G, [s * 0.50, 0.93, -1.88], [s * 0.50, 1.0, -1.06], 8, 0.013);
      b.add(tube([[s * 0.40, 0.80, -1.95], [s * 0.40, 0.76, -2.05], [s * 0.40, 0.66, -2.03], [s * 0.40, 0.62, -1.90]], 0.022, 10, 7), STEEL);
      visor(b, place(s * 0.862, 1.30, -0.45, s * rot), G, 0.24, 0.12); b.add(box(0.012, 0.22, 0.55, 0.004), G, { p: [s * 0.765, 1.2, 1.4] }); for (let i = 0; i < 6; i++) b.add(box(0.02, 0.02, 0.5, 0.004), SLIT, { p: [s * 0.768, 1.12 + i * 0.032, 1.4] });
    });
    for (let i = 0; i < 8; i++) b.add(box(0.9, 0.012, 0.05, 0.003), G, { p: [0, 1.40 - i * 0.008, 0.95 + i * 0.11], r: [0.5, 0, 0] }); b.add(box(1.0, 0.02, 0.05, 0.004), G, { p: [0, 1.415, 0.86] });
    b.add(cylX(0.085, 0.80, 18), RUST, { p: [0.1, 1.22, 2.18] }); b.add(tube([[-0.3, 1.22, 2.18], [-0.42, 1.22, 2.18], [-0.48, 1.18, 2.24]], 0.03, 8, 8), RUST);
    tool(b, 1.0, 1.08, 0.3, 1.15, [0.17, 0.02, 0.2]); tool(b, -1.0, 1.08, 0.1, 1.2, [0.05, 0.05, 0.12]); b.add(box(0.27, 0.18, 0.55, 0.015), G, { p: [-0.95, 1.13, 1.45] }); b.add(cylZ(0.09, 0.09, 0.62, 14), CANVAS, { p: [0.95, 1.13, 1.45] });
    roll(b, 0.05, 1.53, 1.75, 1.2, 0.11); links(b, 0.1, 0.88, -1.99, 6, 0.22, 0.092, 1.2); can(b, 1.0, 1.23, -0.62, 0, CAMO); rod(b, 0.62, 1.5, 0.55, 1.4);
    cable(b, [[-0.45, 0.98, -1.7], [-0.72, 1.05, -1.2], [-0.8, 1.06, -0.2], [-0.8, 1.06, 0.6], [-0.7, 1.35, 1.0], [-0.55, 1.45, 1.5]]);
    // single turret with 37 mm Bofors
    const base = [[-0.40, -0.68], [0.40, -0.68], [0.66, -0.36], [0.66, 0.42], [0.44, 0.94], [-0.44, 0.94], [-0.66, 0.42], [-0.66, -0.36]], top = base.map(([x, z]) => [x * 0.80, z * 0.82, z < 0 ? 0.50 : 0.53]);
    t.add(cylY(0.63, 0.63, 0.05, 30), G, { p: [0, 0.0, 0] }); t.add(frustum(base, top, 0.03, 0.52), G); t.add(box(0.72, 0.022, 0.52, 0.008), G, { p: [0, 0.535, 0.16] }); both(s => t.add(cylX(0.014, 0.12, 8), G, { p: [s * 0.24, 0.55, -0.10] })); t.add(cylY(0.05, 0.05, 0.14, 14), G, { p: [-0.28, 0.58, -0.26] }); t.add(box(0.06, 0.05, 0.05, 0.01), SLIT, { p: [-0.28, 0.63, -0.285] }); t.add(cylY(0.065, 0.065, 0.02, 14), G, { p: [-0.28, 0.66, -0.26] });
    both(s => { visor(t, place(s * 0.60, 0.30, 0.02, s * rot, -0.27), G, 0.24, 0.11); rivets(t, G, [s * 0.655, 0.065, -0.32], [s * 0.655, 0.065, 0.38], 8, 0.012, [0, 0, -s * rot]); rivets(t, G, [s * 0.545, 0.48, -0.26], [s * 0.545, 0.49, 0.30], 7, 0.012, [0, 0, -s * rot]); });
    t.add(box(0.5, 0.26, 0.02, 0.008), G, { p: [0, 0.27, 0.865], r: [-0.33, 0, 0] });
    g.add(box(0.72, 0.30, 0.10, 0.035), G, { p: [0, 0, -0.02] }); g.add(loft([[0.0, 0.15, 0.13, 0, 0, 3], [-0.12, 0.13, 0.11, 0, 0, 3], [-0.16, 0.08, 0.075, 0, 0, 2.5]], 18, 'z'), G); g.add(box(0.13, 0.10, 0.46, 0.02), G, { p: [0, -0.07, -0.34] });
    g.add(cylZ(0.042, 0.03, 1.25, 16), STEEL, { p: [0, 0.01, -0.78] }); g.add(cylZ(0.036, 0.036, 0.06, 16), STEEL, { p: [0, 0.01, -1.40] }); g.add(cylZ(0.0185, 0.0185, 0.004, 12), SLIT, { p: [0, 0.01, -1.432] }); g.add(cylZ(0.032, 0.032, 0.42, 14), STEEL, { p: [0.24, 0, -0.26] }); g.add(cylZ(0.012, 0.012, 0.12, 10), STEEL, { p: [0.24, 0, -0.52] });
    for (const x of [-0.31, 0.31]) for (const y of [-0.11, 0.11]) g.add(rivet(0.013), G, { p: [x, y, -0.07], r: [-rot, 0, 0] });
    const wheels = []; both(s => { for (let i = 0; i < 8; i++) wheels.push(['road', s * 1.0, 0.215, -1.30 + i * 0.355 + (i > 3 ? 0.10 : 0), 0.165]); for (let i = 0; i < 4; i++) wheels.push(['small', s * 1.0, 0.845, -0.98 + i * 0.68, 0.10]); wheels.push(['drive', s * 1.0, 0.62, -1.86, 0.31], ['idler', s * 1.0, 0.54, 1.78, 0.29]);
      for (let i = 0; i < 4; i++) { const z = -1.12 + i * 0.71 + (i > 1 ? 0.10 : 0); b.add(box(0.10, 0.13, 0.42, 0.03), G, { p: [s * 0.84, 0.31, z] }); b.add(prism([[-0.42, 0.46], [-0.30, 0.52], [0.30, 0.52], [0.42, 0.46], [0.30, 0.44], [-0.30, 0.44]], 0.09), STEEL, { p: [s * 0.86, 0, z + (i % 2 ? -0.18 : 0.18)] }); } });
    return { size: [2.43, 2.30, 4.60], b, t, g, turret: [-0.10, 1.52, -0.08], gun: [0, 0.27, -0.63], muzzle: [0, 0.01, -1.44], paint: G, wheels,
      wheelGeo: { road: () => roadWheel(0.165, 0.20, G), small: () => roadWheel(0.10, 0.18, G), drive: () => sprocket(0.31, 0.26, G, 20), idler: () => roadWheel(0.29, 0.13, G, 'spokes') },
      track: { x: 1.0, w: 0.267, pitch: 0.09, circles: [[-1.86, 0.62, 0.32], [-0.98, 0.845, 0.112], [1.06, 0.845, 0.112], [1.78, 0.54, 0.30], [1.285, 0.215, 0.178], [-1.30, 0.215, 0.178]] } };
  },

  tks() {
    const b = new Builder(), G = CAMO, g = new Builder();
    b.add(prism([[-1.12, 0.50], [-1.0, 0.28], [0.98, 0.26], [1.16, 0.46], [1.16, 0.80], [-1.02, 0.80]], 0.86), G); b.add(prism([[-1.02, 0.78], [-0.52, 0.84], [-0.52, 0.76], [-1.0, 0.70]], 1.02), G);
    b.add(frustum(rect(1.34, -0.56, 0.62), [[-0.60, -0.44], [0.60, -0.44], [0.60, 0.50], [-0.60, 0.50]], 0.74, 1.27), G); b.add(prism([[0.55, 0.76], [0.50, 1.05], [1.12, 0.96], [1.17, 0.76]], 1.20), G);
    b.add(frustum([[0.02, -0.72], [0.52, -0.72], [0.52, -0.40], [0.02, -0.40]], [[0.06, -0.64], [0.48, -0.64], [0.48, -0.40], [0.06, -0.40]], 0.82, 1.16), G); // gunner's bulge
    visor(b, place(-0.30, 1.13, -0.475, Math.PI, -0.22), G, 0.34, 0.12);
    both(s => { b.add(box(0.27, 0.014, 2.05, 0.004), G, { p: [s * 0.74, 0.775, 0.1] }); b.add(box(0.27, 0.014, 0.42, 0.004), G, { p: [s * 0.74, 0.745, -1.12], r: [-0.15, 0, 0] }); b.add(box(0.54, 0.022, 0.62, 0.008), G, { p: [s * 0.29, 1.283, 0.06] }); b.add(cylX(0.012, 0.4, 8), G, { p: [s * 0.29, 1.29, -0.26] }); visor(b, place(s * 0.632, 1.09, -0.1, s * rot, -0.12), G, 0.2, 0.09); rivets(b, G, [s * 0.67, 0.81, -0.5], [s * 0.67, 0.81, 0.56], 11, 0.011, [0, 0, -s * rot]); rivets(b, G, [s * 0.615, 1.23, -0.38], [s * 0.615, 1.23, 0.45], 9, 0.011, [0, 0, -s * rot]);
      b.add(tube([[s * 0.32, 0.56, -1.13], [s * 0.32, 0.53, -1.20], [s * 0.32, 0.46, -1.18], [s * 0.32, 0.44, -1.08]], 0.016, 8, 6), STEEL); });
    rivets(b, G, [-0.62, 0.85, -0.555], [-0.04, 0.85, -0.555], 6, 0.011, [-rot, 0, 0]); headlamp(b, -0.52, 0.95, -0.80, 0.075, G); b.add(cylY(0.04, 0.04, 0.12, 12), G, { p: [-0.42, 1.34, -0.28] }); b.add(box(0.05, 0.04, 0.05, 0.008), SLIT, { p: [-0.42, 1.385, -0.30] });
    b.add(cylX(0.06, 0.52, 14), RUST, { p: [0.0, 0.86, 1.23] }); for (let i = 0; i < 5; i++) b.add(box(0.8, 0.01, 0.04, 0.002), G, { p: [0, 1.055 - i * 0.015, 0.62 + i * 0.09], r: [0.5, 0, 0] }); tool(b, 0.76, 0.81, 0.3, 0.9, [0.14, 0.02, 0.18]); b.add(box(0.2, 0.13, 0.4, 0.012), G, { p: [-0.75, 0.85, 0.6] });
    g.add(ball(0.095, 18, 12), G); g.add(cylZ(0.05, 0.05, 0.10, 14), G, { p: [0, 0, -0.09] }); g.add(cylZ(0.035, 0.035, 0.42, 16), STEEL, { p: [0, 0, -0.30] }); g.add(cylZ(0.022, 0.016, 0.06, 12), STEEL, { p: [0, 0, -0.54] }); g.add(cylZ(0.009, 0.009, 0.003, 8), SLIT, { p: [0, 0, -0.571] });
    const wheels = []; both(s => { for (let i = 0; i < 4; i++) wheels.push(['road', s * 0.74, 0.175, -0.62 + i * 0.36, 0.135]); for (let i = 0; i < 3; i++) wheels.push(['small', s * 0.74, 0.595, -0.55 + i * 0.5, 0.06]); wheels.push(['drive', s * 0.74, 0.46, -1.08, 0.215], ['idler', s * 0.74, 0.35, 1.02, 0.185]); b.add(box(0.05, 0.07, 1.5, 0.015), G, { p: [s * 0.62, 0.34, -0.08] }); both(q => b.add(prism([[-0.34, 0.24], [0, 0.34], [0.34, 0.24], [0.3, 0.21], [0, 0.29], [-0.3, 0.21]], 0.05), STEEL, { p: [s * 0.63, 0, -0.08 + q * 0.36] })); });
    return { size: [1.78, 1.33, 2.58], b, g, gun: [0.27, 1.0, -0.69], muzzle: [0, 0, -0.58], paint: G, wheels, wheelGeo: { road: () => roadWheel(0.135, 0.13, G), small: () => roadWheel(0.06, 0.1, G), drive: () => sprocket(0.215, 0.16, G, 18), idler: () => roadWheel(0.185, 0.10, G, 'spokes') },
      track: { x: 0.74, w: 0.17, pitch: 0.058, circles: [[-1.08, 0.46, 0.222], [-0.55, 0.595, 0.068], [0.45, 0.595, 0.068], [1.02, 0.35, 0.195], [0.46, 0.175, 0.148], [-0.62, 0.175, 0.148]] } };
  },

  sdkfz222() {
    const b = new Builder(), G = GREY, t = new Builder(), g = new Builder();
    // two-part hull: walls slope in above and below the waistline
    const W = [[-0.38, -2.22], [0.38, -2.22], [0.80, -1.05], [0.88, -0.75], [0.88, 0.85], [0.70, 1.55], [0.45, 2.25], [-0.45, 2.25], [-0.70, 1.55], [-0.88, 0.85], [-0.88, -0.75], [-0.80, -1.05]];
    const L = W.map(([x, z]) => [x * 0.70, z * 0.93]), U = [[-0.32, -2.05, 1.13], [0.32, -2.05, 1.13], [0.54, -1.02, 1.36], [0.58, -0.62, 1.60], [0.60, 0.72, 1.60], [0.50, 1.45, 1.42], [0.34, 2.14, 1.28], [-0.34, 2.14, 1.28], [-0.50, 1.45, 1.42], [-0.60, 0.72, 1.60], [-0.58, -0.62, 1.60], [-0.54, -1.02, 1.36]];
    b.add(frustum(L, W, 0.48, 1.0), G); b.add(frustum(W, U.map(([x, z, y]) => [x, z, y]), 1.0, 1.6, [[1, 0], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]]), G); b.add(box(0.5, 0.18, 3.6, 0.03), STEEL, { p: [0, 0.46, 0] });
    b.add(box(0.62, 0.02, 0.5, 0.008), G, { p: [0, 1.27, -1.5], r: [0.22, 0, 0] });
    visor(b, place(-0.25, 1.50, -0.84, Math.PI, -1.0), G, 0.34, 0.13); visor(b, place(0.25, 1.50, -0.84, Math.PI, -1.0), G, 0.34, 0.13);
    both(s => {
      visor(b, place(s * 0.71, 1.35, -0.42, s * rot, -0.44), G, 0.26, 0.12);
      b.add(box(0.012, 0.42, 0.56, 0.005), G, { p: [s * 0.775, 0.79, 0.1], r: [0, 0, -s * 0.47] }); both(q => b.add(cylY(0.014, 0.014, 0.08, 8), G, { p: [s * 0.85, 0.95 , 0.1 + q * 0.22], r: [0, 0, -s * 0.47] }));
      cross(b, 0.34, place(s * 0.752, 1.28, 0.42, s * rot, -0.44));
      for (const z of [-1.42, 1.40]) { // mudguards
        const arc = new THREE.CylinderGeometry(0.56, 0.56, 0.40, 22, 1, true, rot - 1.25, 2.5); b.add(arc, G, { p: [s * 0.80, 0.50, z], r: [0, 0, rot] }); b.add(arc, G, { p: [s * 0.80, 0.50, z], r: [0, 0, rot], s: [0.985, -1, 0.985] }); b.add(torus(0.56, 0.012, 5, 24, 2.5), G, { p: [s * 1.0, 0.50, z], r: [0, rot, 0.32] });
      }
      headlamp(b, s * 0.78, 1.20, -1.90, 0.10, G); b.add(box(0.24, 0.16, 0.6, 0.015), G, { p: [s * 0.86, 0.70, 0.45 - 0.75] }); b.add(tube([[s * 0.93, 1.05, -1.95], [s * 0.95, 1.4, -1.96]], 0.006, 3, 5), STEEL); b.add(ball(0.018, 8, 6), WHITE, { p: [s * 0.95, 1.41, -1.96] });
      rivets(b, G, [s * 0.885, 1.0, -0.7], [s * 0.885, 1.0, 0.8], 12, 0.010, [0, 0, -s * rot]); b.add(cylZ(0.05, 0.05, 0.7, 12), RUST, { p: [s * 0.74, 0.72, 1.35 + 0.65] });
    });
    for (let i = 0; i < 7; i++) b.add(box(0.62, 0.012, 0.045, 0.003), G, { p: [0, 1.46 - i * 0.017, 1.36 + i * 0.09], r: [0.55, 0, 0] }); b.add(cylX(0.035, 1.3, 10), STEEL, { p: [0, 0.62, -2.18] }); b.add(torus(0.33, 0.085, 10, 24), RUBBER, { p: [0, 1.0, 2.33] }); b.add(cylZ(0.25, 0.25, 0.10, 18), G, { p: [0, 1.0, 2.33] });
    roll(b, 0, 1.36, -1.72, 0.85, 0.085); can(b, 0.84, 0.92, -0.62, 0); can(b, -0.84, 0.92, -0.62, 0); rod(b, -0.5, 1.58, 0.65, 1.3);
    const n = 10, ring = r => [...Array(n)].map((_, i) => { const a = (i + 0.5) / n * Math.PI * 2; return [Math.sin(a) * r, -Math.cos(a) * r]; });
    t.add(frustum(ring(0.62), ring(0.50), 0.0, 0.32), G); t.add(frustum(ring(0.47), ring(0.46), 0.318, 0.322), SLIT); // open top
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; t.add(rivet(0.010), G, { p: [Math.sin(a) * 0.575, 0.05, -Math.cos(a) * 0.575], r: [-rot, 0, 0] }); }
    both(s => { for (let i = 0; i < 9; i++) t.add(cylZ(0.004, 0.004, 0.84, 5), STEEL, { p: [s * (0.03 + i * 0.052), 0.44 - i * 0.012, 0] }); for (let i = 0; i < 9; i++) t.add(cylX(0.004, 0.44, 5), STEEL, { p: [s * 0.24, 0.392, -0.40 + i * 0.1], r: [0, 0, -s * 0.23] }); });
    t.add(tube([[-0.47, 0.34, -0.42], [0, 0.45, -0.42], [0.47, 0.34, -0.42], [0.47, 0.34, 0.42], [0, 0.45, 0.42], [-0.47, 0.34, 0.42], [-0.47, 0.34, -0.42]], 0.009, 50, 6), STEEL);
    g.add(box(0.44, 0.26, 0.08, 0.02), G, { p: [0, 0, 0] }); g.add(cylZ(0.05, 0.04, 0.22, 16), STEEL, { p: [-0.07, 0, -0.14] }); g.add(cylZ(0.022, 0.018, 0.95, 14), STEEL, { p: [-0.07, 0, -0.68] }); g.add(cylZ(0.028, 0.028, 0.11, 14), STEEL, { p: [-0.07, 0, -1.16] }); g.add(cylZ(0.013, 0.013, 0.004, 10), SLIT, { p: [-0.07, 0, -1.217] }); g.add(cylZ(0.022, 0.022, 0.5, 14), STEEL, { p: [0.12, 0, -0.28] });
    const wheels = []; both(s => { for (const z of [-1.42, 1.40]) wheels.push(['tyre', s * 0.80, 0.47, z, 0.47]); });
    const tyre = () => { const q = new Builder(); q.add(torus(0.355, 0.115, 14, 34), RUBBER, { r: [0, rot, 0] }); for (let i = 0; i < 34; i++) { const a = i / 34 * Math.PI * 2; both(s => q.add(new THREE.BoxGeometry(0.105, 0.022, 0.05), RUBBER, { p: [s * 0.052, Math.cos(a) * 0.463, Math.sin(a) * 0.463], r: [a, 0, 0] })); } q.add(cylX(0.27, 0.13, 26), G); both(s => { q.add(torus(0.255, 0.018, 6, 26), G, { p: [s * 0.07, 0, 0], r: [0, rot, 0] }); q.add(cylX(0.09, 0.05, 16), G, { p: [s * 0.08, 0, 0] }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; q.add(rivet(0.014), STEEL, { p: [s * 0.066, Math.cos(a) * 0.14, Math.sin(a) * 0.14], r: [0, 0, -s * rot] }); } }); return q.bake(0.03, 0.85).build(); };
    return { size: [1.95, 2.0, 4.80], b, t, g, turret: [0, 1.60, 0.02], gun: [0, 0.23, -0.52], muzzle: [-0.07, 0, -1.23], paint: G, wheels, wheelGeo: { tyre } };
  },

  // Three-ton Opel Blitz lorry with a canvas cover, open at the back. No gun.
  opel() {
    const b = new Builder(), G = GREY, W = 1.12;
    both(s => b.add(box(0.09, 0.2, 5.5, 0.01), STEEL, { p: [s * 0.4, 0.68, 0.1] })); b.add(box(1.9, 0.14, 0.1, 0.02), G, { p: [0, 0.62, -2.98] });
    // bonnet, radiator and cab
    b.add(frustum([[-0.42, -2.72], [0.42, -2.72], [0.56, -1.5], [-0.56, -1.5]], [[-0.32, -2.66], [0.32, -2.66], [0.46, -1.5], [-0.46, -1.5]], 0.78, 1.42), G);
    b.add(box(0.72, 0.68, 0.06, 0.03), G, { p: [0, 1.08, -2.72] }); for (let i = 0; i < 11; i++) b.add(box(0.03, 0.54, 0.02, 0.004), SLIT, { p: [-0.25 + i * 0.05, 1.08, -2.755] }); b.add(cylY(0.035, 0.035, 0.07, 10), STEEL, { p: [0, 1.45, -2.68] });
    both(s => { for (let i = 0; i < 9; i++) b.add(box(0.012, 0.22, 0.03, 0.003), SLIT, { p: [s * (0.445 + i * 0.012), 1.14, -2.4 + i * 0.09], r: [0, 0, s * 0.15] }); });
    b.add(box(1.76, 0.85, 1.25, 0.05), G, { p: [0, 1.12, -0.92] }); b.add(frustum(rect(1.74, -1.5, -0.3), [[-0.78, -1.26], [0.78, -1.26], [0.78, -0.32], [-0.78, -0.32]], 1.54, 2.14), G); b.add(box(1.62, 0.07, 1.02, 0.03), G, { p: [0, 2.16, -0.8] });
    both(s => { b.add(box(0.66, 0.4, 0.02, 0.01), GLASS, { p: [s * 0.37, 1.83, -1.395], r: [0.38, 0, 0] }); b.add(box(0.02, 0.4, 0.62, 0.01), SLIT, { p: [s * 0.835, 1.83, -0.82], r: [0, 0, s * 0.15] }); b.add(box(0.014, 0.8, 0.86, 0.01), G, { p: [s * 0.885, 1.14, -0.88] }); b.add(cylZ(0.014, 0.014, 0.12, 8), STEEL, { p: [s * 0.905, 1.4, -0.6] }); });
    // front mudguards, running boards and lamps
    both(s => {
      const arc = new THREE.CylinderGeometry(0.56, 0.56, 0.34, 18, 1, true, rot - 1.3, 2.6); b.add(arc, G, { p: [s * 0.88, 0.5, -1.95], r: [0, 0, rot] }); b.add(arc, G, { p: [s * 0.88, 0.5, -1.95], r: [0, 0, rot], s: [0.985, -1, 0.985] });
      b.add(box(0.32, 0.03, 1.05, 0.01), G, { p: [s * 0.9, 0.56, -0.86] }); headlamp(b, s * 0.62, 1.12, -2.62, 0.13, G); b.add(box(0.02, 0.36, 0.02, 0.004), STEEL, { p: [s * 1.02, 0.95, -2.35] });
      cross(b, 0.34, place(s * 0.896, 1.08, -0.86, s * rot));
    });
    // plank body, frames and the canvas
    b.add(box(2 * W, 0.1, 3.3, 0.01), WOOD, { p: [0, 1.0, 1.35] }); both(s => { for (let i = 0; i < 3; i++) b.add(box(0.045, 0.2, 3.3, 0.01), G, { p: [s * W, 1.16 + i * 0.215, 1.35] }); for (let i = 0; i < 5; i++) b.add(box(0.05, 0.72, 0.07, 0.01), G, { p: [s * (W + 0.03), 1.32, -0.2 + i * 0.77] }); b.add(box(0.36, 0.05, 3.1, 0.01), WOOD, { p: [s * 0.86, 1.45, 1.35] }); b.add(box(0.34, 0.42, 0.7, 0.03), G, { p: [s * 0.82, 0.72, 0.35] }); b.add(box(0.5, 0.03, 0.95, 0.01), G, { p: [s * 0.86, 0.96, 1.72] }); });
    b.add(box(2 * W, 0.62, 0.05, 0.01), G, { p: [0, 1.36, -0.28] }); b.add(box(2 * W, 0.6, 0.04, 0.01), G, { p: [0, 0.72, 3.04], r: [-0.12, 0, 0] }); // tailgate, let down
    const hoop = [[-W, 1.7], [-W * 0.97, 2.3], [-W * 0.72, 2.62], [0, 2.74], [W * 0.72, 2.62], [W * 0.97, 2.3], [W, 1.7]];
    for (let i = 0; i < 6; i++) { const [x0, y0] = hoop[i], [x1, y1] = hoop[i + 1], L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); b.add(box(L + 0.03, 0.035, 3.32, 0.012), CANVAS, { p: [(x0 + x1) / 2, (y0 + y1) / 2, 1.35], r: [0, 0, a] }); }
    b.add(box(2 * W - 0.05, 0.75, 0.03, 0.01), CANVAS, { p: [0, 2, -0.29] }); b.add(box(1.4, 0.35, 0.03, 0.01), CANVAS, { p: [0, 2.48, -0.29] }); b.add(box(2 * W - 0.08, 0.85, 0.02, 0.005), SLIT, { p: [0, 1.95, 0.35] }); // dark inside
    for (const z of [0.4, 1.3, 2.2, 2.98]) both(s => b.add(cylY(0.016, 0.016, 0.66, 6), CANVAS, { p: [s * (W + 0.012), 1.98, z] }));
    b.add(cylX(0.12, 0.7, 14), RUST, { p: [0.1, 0.55, 2.6] });
    const wheels = []; both(s => wheels.push(['front', s * 0.86, 0.45, -1.95, 0.45], ['rear', s * 0.86, 0.45, 1.75, 0.45]));
    const wheel = twin => () => { const q = new Builder(); for (const x of twin ? [-0.13, 0.13] : [0]) { q.add(torus(0.35, 0.1, 10, 26), RUBBER, { p: [x, 0, 0], r: [0, rot, 0] }); q.add(cylX(0.28, 0.12, 20), G, { p: [x, 0, 0] }); } both(s => { q.add(cylX(0.09, 0.08, 12), G, { p: [s * (twin ? 0.2 : 0.08), 0, 0] }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; q.add(cylX(0.035, 0.01, 8), SLIT, { p: [s * (twin ? 0.192 : 0.062), Math.cos(a) * 0.18, Math.sin(a) * 0.18] }); } }); return q.bake(0.04, 0.85).build(); };
    return { size: [2.3, 2.76, 6.05], b, paint: G, wheels, wheelGeo: { front: wheel(false), rear: wheel(true) } };
  },
};

Object.assign(DEF, more({ both, place, cross, headlamp, roll, can, GREY, RUBBER, STEEL, SLIT, GLASS, RUST, LEATHER: STRAP, WHITE }));
export const VEHICLE_IDS = Object.keys(DEF);
const cache = {};
// Adds a plain version behind a wheel or track link in the same geometry, for shadows and from some distance.
const PLAIN_FROM = 20;
function withPlain(g, plain) {
  const full = g.index.count, n = g.attributes.position.count, out = new THREE.BufferGeometry();
  for (const k in g.attributes) { const a = g.attributes[k], c = plain.attributes[k], v = new Float32Array(a.array.length + c.array.length); v.set(a.array); v.set(c.array, a.array.length); out.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize)); }
  out.setIndex([...g.index.array, ...Array.from(plain.index.array, i => i + n)]); out.setDrawRange(0, full); out.computeBoundingSphere(); out.computeBoundingBox(); out.userData = { near: [0, full], far: [full, plain.index.count] }; return out;
}
function plainWheel(r, w, paint) { const b = new Builder(); b.add(cylX(r * 0.98, w, 14), RUBBER); b.add(cylX(r * 0.8, w * 1.05, 10), paint); return b.build(); }
const plainLink = (pitch, w) => new Builder().add(new THREE.BoxGeometry(w, 0.05, pitch), TRACK).build();
function hullWithPlain(g) { const [near, far] = coarser(g, 0.09); g.userData = { near, far }; return g; }
// Chooses the version just before each drawing. mult: how much further away the full one is kept.
const AT = new THREE.Vector3();
function choose(m, v, mult = 1) {
  const g = m.geometry, { near, far } = g.userData; if (!far) return m;
  m.onBeforeRender = (r, s, camera) => { const d = AT.setFromMatrixPosition(v.matrixWorld).distanceTo(camera.position) * (camera.fov || 75) / 75; g.setDrawRange(...(d > PLAIN_FROM * mult ? far : near)); };
  m.onBeforeShadow = () => g.setDrawRange(...far); m.onAfterRender = m.onAfterShadow = () => g.setDrawRange(...near); return m;
}
function data(id) {
  if (!DEF[id]) { console.warn('models: unknown vehicle', id); id = 'panzer2'; }
  if (cache[id]) return cache[id];
  const d = DEF[id](); d.id = id;
  d.bodyGeo = (d.high ? HIGH(d.b.bake(0.09, 0.8)) : d.b.bake(d.size[2] < 2.4 ? 0.03 : 0.05, 1)).build(); if (d.t) d.turretGeo = HIGH(d.t.bake(0.035, 0.9)).build(); if (d.g) d.gunGeo = HIGH(d.g.bake(0.022, 0.8)).build();
  for (const k of ['bodyGeo', 'turretGeo', 'gunGeo']) if (d[k]) hullWithPlain(d[k]);
  d.geos = {}; for (const k in d.wheelGeo) { const g = d.wheelGeo[k](), s = g.boundingBox; d.geos[k] = d.wheelShade ? withPlain(g, new Builder().add(torus(s.max.y * 0.88, s.max.y * 0.13, 5, 16), RUBBER, { r: [0, rot, 0] }).build()) : withPlain(g, plainWheel(s.max.y, (s.max.x - s.min.x) * 0.9, d.paint)); }
  if (d.track) { d.path = beltPath(d.track.circles); d.links = Math.round(d.path.total / d.track.pitch); d.linkGeo = withPlain(trackLink(d.path.total / d.links, d.track.w), plainLink(d.path.total / d.links, d.track.w)); }
  d.b = d.t = d.g = null;
  return (cache[id] = d);
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), O = { z: 0, y: 0, a: 0 };
function layout(v) {
  const R = v.userData.rig, d = R.d;
  for (const k in R.wheels) { const w = R.wheels[k]; w.list.forEach(([, x, y, z, r], i) => { w.mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(-(x < 0 ? R.left : R.right) / r, 0, 0)), ONE)); }); w.mesh.instanceMatrix.needsUpdate = true; }
  if (R.track) { const p = d.path.total / d.links; let n = 0; for (const s of [-1, 1]) for (let i = 0; i < d.links; i++) { d.path.at(i * p + (s < 0 ? R.left : R.right), O); R.track.setMatrixAt(n++, M.compose(P.set(s * d.track.x, O.y, O.z), Q.setFromEuler(E.set(-O.a, 0, 0)), ONE)); } R.track.instanceMatrix.needsUpdate = true; }
}
export function makeVehicle(id) {
  const d = data(id), v = new THREE.Group(), material = makeMaterial(); v.name = d.id;
  const mesh = (g, name) => { const m = new THREE.Mesh(g, material); m.name = name; m.castShadow = m.receiveShadow = true; return choose(m, v, 2.2); };
  v.add(mesh(d.bodyGeo, 'body'));
  let mount = v; if (d.turretGeo) { const t = new THREE.Group(); t.name = 'turret'; t.position.fromArray(d.turret); t.add(mesh(d.turretGeo, 'turret-body')); v.add(t); mount = t; }
  const g = new THREE.Group(); g.name = 'gun';
  if (d.gunGeo) {
    g.position.fromArray(d.gun); g.add(mesh(d.gunGeo, 'gun-body')); mount.add(g);
    const mz = new THREE.Object3D(); mz.name = 'muzzle'; mz.position.fromArray(d.muzzle); g.add(mz);
  }
  if (d.prop) { const p = new THREE.Mesh(new THREE.CircleGeometry(d.prop.r, 28), new THREE.MeshStandardMaterial({ color: 0x222222, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); p.name = 'propeller'; p.position.set(0, d.prop.y, d.prop.z); v.add(p); }
  const inst = (geo, n, name) => { const m = new THREE.InstancedMesh(geo, material, n); m.name = name; m.castShadow = name === 'tracks' || !!d.wheelShade; m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3.2); v.add(m); return choose(m, v); };
  const rig = { d, left: 0, right: 0, wheels: {}, last: new THREE.Vector3(NaN, 0, 0), yaw: 0 };
  for (const k in d.geos) { const list = d.wheels.filter(w => w[0] === k); rig.wheels[k] = { list, mesh: inst(d.geos[k], list.length, k) }; }
  if (d.linkGeo) rig.track = inst(d.linkGeo, d.links * 2, 'tracks');
  Object.defineProperty(v.userData, 'rig', { value: rig, enumerable: false });
  v.userData.size = new THREE.Vector3(...d.size);
  v.userData.setDestroyed = on => { material.userData.burn.value = on ? 1 : 0; g.rotation.x = on ? -0.16 : 0; if (mount !== v) { mount.rotation.z = on ? 0.05 : 0; } };
  // For a wreck that never moves again: all its parts in one mesh, of which only the hull and turret throw a shadow.
  v.userData.freeze = () => {
    v.updateMatrixWorld(true); const to = v.matrixWorld.clone().invert(), parts = [], names = ['position', 'normal', 'color', 'surf', 'amap']; v.traverse(m => { if (m.isMesh) parts.push(m); }); const rank = (m) => (/body/.test(m.name) ? 0 : /small|idler/.test(m.name) ? 2 : 1); parts.sort((a, b) => rank(a) - rank(b));
    const out = names.map(() => []), at = new THREE.Vector3(), one = new THREE.Matrix4(), full = new THREE.Matrix4(), turn = new THREE.Matrix3(); let shade = 0, far = 0, n = 0; const index = [];
    for (const m of parts) for (let i = 0; i < (m.isInstancedMesh ? m.count : 1); i++) {
      const g = m.geometry; full.multiplyMatrices(to, m.matrixWorld); if (m.isInstancedMesh) { m.getMatrixAt(i, one); full.multiply(one); } turn.getNormalMatrix(full);
      names.forEach((k, j) => { const a = g.attributes[k]; if (!a) return; for (let q = 0; q < a.count; q++) { if (j < 2) { at.fromBufferAttribute(a, q); j ? at.applyMatrix3(turn).normalize() : at.applyMatrix4(full); out[j].push(at.x, at.y, at.z); } else for (let c = 0; c < a.itemSize; c++) out[j].push(a.getComponent(q, c)); } });
      const c = g.attributes.position.count; if (g.index) for (let q = 0, e = g.userData.near ? g.userData.near[1] : g.index.count; q < e; q++) index.push(g.index.getX(q) + n); else for (let q = 0; q < c; q++) index.push(q + n); n += c; if (/body/.test(m.name)) shade = index.length; if (rank(m) < 2) far = index.length;
    }
    const g = new THREE.BufferGeometry(); names.forEach((k, j) => { if (out[j].length) g.setAttribute(k, new THREE.Float32BufferAttribute(out[j], d.bodyGeo.attributes[k].itemSize)); }); g.setIndex(index);
    const still = new THREE.Mesh(g, material); still.name = 'wreck'; still.position.copy(v.position); still.quaternion.copy(v.quaternion); still.castShadow = still.receiveShadow = true;
    still.onBeforeShadow = () => g.setDrawRange(0, shade); still.onAfterShadow = () => g.setDrawRange(0, Infinity); still.onBeforeRender = (r, s, camera) => g.setDrawRange(0, camera.position.distanceToSquared(still.position) > 1600 ? far : Infinity); // small wheels only from close by
    return still;
  };
  layout(v); return v;
}
const F = new THREE.Vector3(), W = new THREE.Vector3(), WQ = new THREE.Quaternion();
export function updateVehicle(v) {
  const R = v.userData.rig; if (!v.parent) { R.last.x = NaN; return; }
  v.getWorldPosition(W); v.getWorldQuaternion(WQ); F.set(0, 0, -1).applyQuaternion(WQ); const yaw = Math.atan2(-F.x, -F.z);
  if (!Number.isNaN(R.last.x)) {
    const f = P.copy(W).sub(R.last).dot(F); let dy = yaw - R.yaw; if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI; const half = R.track ? R.d.track.x : 0;
    if (Math.abs(f) < 3 && (Math.abs(f) > 1e-5 || Math.abs(dy) > 1e-5)) { R.right += f + dy * half; R.left += f - dy * half; layout(v); }
  }
  R.last.copy(W); R.yaw = yaw;
}
