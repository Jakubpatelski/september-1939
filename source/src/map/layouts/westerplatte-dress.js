// Scenery that only Westerplatte has: the boundary wall, siding, wire, quay, beach and the battleship.
import { gun75 } from './parts.js';

const GREY = 0x6f757a, DARK = 0x3a3e41, DECK = 0x7d6a52, IRON = 0x4a4a48, POST = 0x5b4632;

export function dress(B, ground, { rng: R }) {
  // Red brick wall along the land border, blown open in four places on the first morning.
  const Z = 124, H = 2.4;
  for (const [a, b] of [[-84, -54], [-45, -16.5], [1.5, 15], [25, 43], [52, 83], [94, 123]]) {
    for (let x = a; x < b - 0.01; x += 3) {
      const e = Math.min(x + 3, b), y = Math.min(ground(x, Z), ground(e, Z)) - 0.2, end = x === a || e >= b, h = H - (end && x > -82 && x < 120 ? R() * 0.9 : 0);
      B.box('brick', x, y, Z - 0.22, e, y + h + 0.2, Z + 0.22, 0xffffff, { uv: 2, shade: 0.7, skip: 'B' }); B.solid(x, y, Z - 0.22, e, y + h + 0.2, Z + 0.22, 'brick');
      B.box('brick', x, y, Z - 0.36, x + 0.45, y + h + 0.3, Z + 0.36, 0xe8ddd6, { uv: 2, shade: 0.7, skip: 'B' });
      if (!end) { B.box('stone', x, y + h + 0.2, Z - 0.3, e, y + h + 0.3, Z + 0.3, 0xb7b0a2, { uv: 2.4 }); B.box('metal', x + 0.2, y + h + 0.3, Z - 0.02, x + 0.24, y + h + 0.95, Z + 0.02, IRON); for (const q of [0.55, 0.75, 0.93]) B.box('metal', x, y + h + q, Z - 0.012, e, y + h + q + 0.015, Z + 0.012, 0x55504a); }
    }
  }
  for (const x of [-49.5, 20, 47.5, 88.5]) for (let i = 0; i < 70; i++) { // rubble in the breaches
    const s = 0.08 + R() * 0.2, px = x + (R() + R() - 1) * 7, pz = Z + (R() + R() - 1) * 4.5;
    B.at(px, ground(px, pz) + s * 0.3, pz, R() * 3, R(), R()).box('brick', -s, -s * 0.6, -s * 0.7, s, s * 0.6, s * 0.7, 0xd8c6bb, { uv: 1 });
  }
  B.home();
  // Railway gate: brick piers, one iron leaf hanging open.
  for (const x of [-16.5, 1.5]) { const y = ground(x, Z); B.box('brick', x - 0.6, y - 0.2, Z - 0.6, x + 0.6, y + 3.6, Z + 0.6, 0xffffff, { uv: 2, skip: 'B' }).box('stone', x - 0.75, y + 3.6, Z - 0.75, x + 0.75, y + 3.85, Z + 0.75, 0xb7b0a2); B.solid(x - 0.6, y, Z - 0.6, x + 0.6, y + 3.8, Z + 0.6, 'brick'); }
  { const y = ground(1, Z - 2); for (let i = 0; i < 12; i++) B.box('metal', 0.95, y + 0.1, Z - 0.8 - i * 0.32, 1, y + 2.5, Z - 0.76 - i * 0.32, 0x33352f); for (const q of [0.4, 2.2]) B.box('metal', 0.94, y + q, Z - 4.4, 1.01, y + q + 0.08, Z - 0.6, 0x33352f); B.solid(0.9, y, Z - 4.4, 1.05, y + 2.5, Z - 0.6, 'metal'); }

  // Siding from the gate to a buffer stop.
  const T = -12, end = 61;
  for (let z = end; z < 225; z += 0.72) { const y = ground(T, z) + 0.02; B.box('wood', T - 1.25, y - 0.05, z, T + 1.25, y + 0.09, z + 0.24, 0x5b4d40, { uv: 1.8, skip: 'B', turn: true }); }
  for (const s of [-0.75, 0.75]) for (let z = end; z < 225; z += 1.25) {
    const a = ground(T, z) + 0.2, b = ground(T, z + 1.25) + 0.2, x = T + s, w = 0.035;
    B.quad('metal', [[x - w, a, z + 0], [x - w, b, z + 1.25], [x + w, b, z + 1.25], [x + w, a, z]], [[0, 0], [0, 1], [0.1, 1], [0.1, 0]], 0x8d8780);
    for (const q of [-1, 1]) { const p = [[x + q * w, a - 0.13, z], [x + q * w, b - 0.13, z + 1.25], [x + q * w, b, z + 1.25], [x + q * w, a, z]]; if (q > 0) p.reverse(); B.quad('metal', p, [[0, 0], [1, 0], [1, 0.1], [0, 0.1]], 0x6d625a); }
  }
  B.box('wood', T - 1.3, 0.7, end - 0.5, T + 1.3, 1.1, end - 0.1, 0x9b2f27); for (const s of [-0.9, 0.9]) B.box('wood', T + s - 0.13, 0, end - 0.6, T + s + 0.13, 1.2, end - 0.3, POST); B.solid(T - 1.3, 0, end - 0.6, T + 1.3, 1.15, end - 0.1, 'wood', true);
  goods(T, 65, 73); goods(T, 74.5, 82.5);
  function goods(x, z0, z1) {
    const y = 0.24, c = (z0 + z1) / 2; B.box('metal', x - 1.2, y + 0.7, z0 + 0.1, x + 1.2, y + 0.92, z1 - 0.1, 0x2f2d2a).box('wood', x - 1.4, y + 0.92, z0 + 0.2, x + 1.4, y + 3.1, z1 - 0.2, 0x6f4a38, { uv: 1.8 });
    for (let i = 0; i <= 6; i++) for (const s of [-1.44, 1.38]) B.box('metal', x + s, y + 0.92, z0 + 0.2 + (i * (z1 - z0 - 0.5)) / 6, x + s + 0.06, y + 3.1, z0 + 0.3 + (i * (z1 - z0 - 0.5)) / 6, DARK);
    for (const s of [-1.5, 1.44]) B.box('wood', x + s, y + 1, c - 0.9, x + s + 0.06, y + 3, c + 0.9, 0x5d3a2c, { uv: 1.2 });
    B.at(x, y + 3.1, c); for (const [a, h] of [[1.5, 0], [1.05, 0.17], [0.5, 0.28]]) B.box('metal', -a, h - 0.1, -(z1 - z0) / 2 + 0.1, a, h + 0.08, (z1 - z0) / 2 - 0.1, 0x55504a); B.home();
    for (const z of [z0 + 1.2, z0 + 2.4, z1 - 2.4, z1 - 1.2]) for (const s of [-0.78, 0.7]) B.cyl('metal', x + s, y + 0.45, z, 0.45, 0.45, 0.08, 0x3d3935, { axis: 'x', seg: 12 });
    B.solid(x - 1.4, y - 0.3, z0, x + 1.4, y + 3.3, z1, 'wood');
  }

  // Barbed wire: stops walking, not bullets.
  for (const [x0, x1, z] of [[-34, -18, 93], [10, 30, 94], [40, 56, 88], [-60, -44, 75], [-46, -40, 54], [15, 25, 56], [-22, -8, -77], [8, 22, -77], [62, 84, 92], [10, 20, 19], [-46, -36, -25], [44, 56, -34]]) {
    for (let x = x0; x <= x1; x += 2) for (const s of [-0.55, 0.55]) { const y = ground(x, z + s); B.at(x, y - 0.1, z + s, 0, s * 0.35).box('wood', -0.035, 0, -0.035, 0.035, 1.1, 0.035, POST); }
    B.home();
    for (let x = x0; x < x1; x += 2) for (let k = 0; k < 5; k++) {
      const s = [-0.55, 0.55, 0, -0.55, 0.55][k], q = [0.35, 0.35, 0.6, 0.85, 0.85][k], a = [x, ground(x, z) + q + R() * 0.08, z + s], b = [x + 2, ground(x + 2, z) + q + R() * 0.08, k > 1 ? z - s : z + s], u = (p) => [p[0], p[1] + 0.018, p[2]], uv = [[0, 0], [1, 0], [1, 0.1], [0, 0.1]];
      B.quad('metal', [a, b, u(b), u(a)], uv, 0x4b4640); B.quad('metal', [b, a, u(a), u(b)], uv, 0x4b4640);
    }
    B.solid(x0, ground((x0 + x1) / 2, z) - 0.5, z - 0.5, x1, ground((x0 + x1) / 2, z) + 1.1, z + 0.5, 'wire').boundary = true;
  }

  // Trees brought down by shells and by the garrison, and splintered stumps.
  for (const [x, z, l, ax] of [[-26, 95.5, 9, 1], [22, 97, 8, 1], [48, 105, 8, 0], [-54, 101, 7, 1], [-6, 101.5, 6, 1], [30, 92, 7, 1], [38, 52, 8, 1], [-20, 35, 7, 1], [54, 38, 7, 0], [-40, 49, 7, 1], [14, -73, 7, 1], [-30, 94, 6, 1], [50, 24, 8, 1], [-46, 30, 7, 1], [12, -40, 8, 1], [40, -38, 7, 0], [74, 60, 8, 1], [80, -30, 7, 1], [-14, -30, 7, 1], [84, 104, 8, 1]]) {
    const y = ground(x, z), r = 0.36;
    B.cyl('bark', ax ? x - l / 2 : x, y + r * 0.8, ax ? z : z - l / 2, r, r * 0.55, l, 0x8a7a68, { axis: ax ? 'x' : 'z', seg: 8, uv: 1.2 });
    for (let i = 0; i < 5; i++) { const t = -l / 2 + l * (0.45 + i * 0.13); B.at(ax ? x + t : x, y + r, ax ? z : z + t, R() * 6, 0.5 + R() * 0.6).cyl('bark', 0, 0, 0, 0.07, 0.02, 1 + R(), 0x7a6b5a, { seg: 5, caps: false }); }
    B.home(); B.solid(ax ? x - l / 2 : x - r, y - 0.2, ax ? z - r : z - l / 2, ax ? x + l / 2 : x + r, y + 0.85, ax ? z + r : z + l / 2, 'wood', true);
  }
  for (const [x, z, h] of [[-40, 104, 3.4], [16, 104, 2.6], [36, 96, 4], [-22, 114, 3], [54, 110, 3.6], [-52, 92, 2.8], [52, 82, 3.4], [-26, 34, 3], [22, 40, 2.4], [-48, -62, 3.8], [40, 60, 2.6], [30, -78, 3], [54, 20, 3], [-42, 26, 3.6], [20, -36, 2.8], [46, -46, 3.4], [70, 70, 3.2], [78, -24, 3], [90, 40, 2.6]]) {
    const y = ground(x, z) - 0.1; B.cyl('bark', x, y, z, 0.32, 0.24, h, 0x8a7a68, { seg: 8, caps: false, uv: 1.2 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05; B.at(x + Math.sin(a) * 0.15, y + h - 0.1, z + Math.cos(a) * 0.15, a, 0.12).box('wood', -0.07, 0, -0.03, 0.07, 0.35 + R() * 0.7, 0.03, 0xc9ab7c, { turn: true }); }
    B.home(); B.solid(x - 0.28, y, z - 0.28, x + 0.28, y + h, z + 0.28, 'wood');
  }

  gun75(B, ground, -24, 80.5, 0.1); // knocked out

  // Quay: stone edge, bollards, a crane.
  B.box('stone', -84.9, -5, -225, -83.6, 0.18, 225, 0xb5ae9f, { uv: 2.4, skip: 'B' });
  for (let z = -135; z <= 135; z += 15) { B.cyl('metal', -83, 0, z, 0.2, 0.17, 0.5, DARK).cyl('metal', -83, 0.5, z, 0.28, 0.25, 0.14, DARK); B.solid(-83.2, 0, z - 0.2, -82.8, 0.6, z + 0.2, 'metal'); }
  { const x = -81, z = 60; for (const [a, c] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { B.box('metal', x + a - 0.15, 0, z + c - 0.15, x + a + 0.15, 5, z + c + 0.15, 0x5a4e40); B.solid(x + a - 0.15, 0, z + c - 0.15, x + a + 0.15, 5, z + c + 0.15, 'metal'); }
    B.box('metal', x - 1.9, 5, z - 1.9, x + 1.9, 5.3, z + 1.9, 0x5a4e40).box('wood', x - 1.3, 5.3, z - 1.3, x + 1.3, 7.4, z + 1.3, 0x6a6a55, { uv: 2 }); B.solid(x - 1.9, 5, z - 1.9, x + 1.9, 7.4, z + 1.9, 'metal');
    B.at(x, 6.5, z, -1.2, -0.75); for (const s of [-0.5, 0.42]) for (const q of [0, 0.7]) B.box('metal', s, q, 0, s + 0.08, q + 0.08, 12, 0x4d4337); for (let i = 0; i < 12; i++) B.box('metal', -0.5, 0, i, 0.5, 0.06, i + 0.06, 0x4d4337).box('metal', -0.5, 0.7, i + 0.5, 0.5, 0.76, i + 0.56, 0x4d4337); B.home(); }

  // What is left of the old bathing pier.
  for (let x = 116; x < 158; x += 4) for (const z of [17, 20.4]) { const h = x > 140 && z > 18 ? 0.4 : 1.2; B.cyl('wood', x, -4, z, 0.17, 0.15, 4.4 + h, 0x5a5148, { seg: 7 }); }
  for (let x = 116; x < 146; x += 0.42) if (R() > 0.18) B.box('wood', x, 0.62 + R() * 0.05, 16.7, x + 0.34, 0.72 + R() * 0.05, 20.8 - (R() < 0.1 ? 1.4 : 0), 0x7d7468, { uv: 1.8 });
  // Fishing boats pulled up on the sand.
  for (const [x, z, a] of [[117, 70, 0.3], [118.5, 76, 0.5], [117.5, -62, -0.4]]) {
    B.at(x, ground(x, z) + 0.05, z, a, 0, 0.12); const L = 2.6, W = 0.95;
    for (let i = 0; i < 8; i++) { const u = -1 + i / 4, v = u + 0.25, w = (t) => W * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.4)), k = (t) => 0.75 + 0.35 * t * t;
      for (const q of [-1, 1]) { const p = [[q * w(u) * 0.45, 0, u * L], [q * w(v) * 0.45, 0, v * L], [q * w(v), k(v), v * L], [q * w(u), k(u), u * L]]; for (const side of [1, -1]) B.quad('wood', (q > 0) === (side > 0) ? [p[1], p[0], p[3], p[2]] : p, [[0, 0], [0.6, 0], [0.6, 0.8], [0, 0.8]], side > 0 ? 0x3f5663 : 0x6b6256); }
      B.quad('wood', [[-w(u) * 0.45, 0.04, u * L], [-w(v) * 0.45, 0.04, v * L], [w(v) * 0.45, 0.04, v * L], [w(u) * 0.45, 0.04, u * L]], [[0, 0], [0, 0.6], [0.6, 0.6], [0.6, 0]], 0x6b6256); }
    B.home(); const y = ground(x, z); B.solid(x - 1, y - 0.2, z - 2.2, x + 1, y + 0.95, z + 2.2, 'wood', true);
  }

  // Far bank: harbour warehouses.
  for (let z = -200, i = 0; z < -10; z += 27, i++) { const h = 6 + R() * 5, x = -166; B.box('brick', x - 7, -1, z, x + 7, h, z + 22, 0xc9b5aa, { uv: 4 }); B.quad('tile', [[x + 7.4, h - 0.3, z + 22.4], [x + 7.4, h - 0.3, z - 0.4], [x, h + 4, z - 0.4], [x, h + 4, z + 22.4]], [[0, 0], [8, 0], [8, 3], [0, 3]], 0xb0a49c); for (const e of [z, z + 22]) { const q = [[x - 7, h, e], [x + 7, h, e], [x, h + 4, e]]; if (e === z) q.reverse(); B.quad('brick', q, q.map((p) => [p[0] / 4, p[1] / 4]), 0xc9b5aa, 1, true); } for (let k = 1; k < 6; k++) B.box('wood', x + 7, 1.6, z + k * 3.6, x + 7.05, 3.2, z + k * 3.6 + 1.2, 0x23282b); }

  ship(-111, 60);
  // SMS Schleswig-Holstein, simplified from photographs: 127 m long, two twin turrets, two funnels.
  function ship(cx, cz) {
    const W = -1.75, y = W + 3.6, L = 63.5, B2 = 10.5, half = (t) => (Math.abs(t) < 0.55 ? 1 : Math.sqrt(Math.max(0.0004, 1 - ((Math.abs(t) - 0.55) / 0.45) ** 2)));
    const n = 24, at = (i) => { const t = -1 + (2 * i) / n; return [cz + t * L, B2 * half(t), y + 1.1 * Math.max(0, Math.abs(t) - 0.6)]; };
    for (let i = 0; i < n; i++) {
      const [z0, w0, y0] = at(i), [z1, w1, y1] = at(i + 1);
      for (const s of [-1, 1]) for (const [lo, hi, hex] of [[-0.6, 0.35, 0x4a2f2a], [0.35, 1, GREY]]) {
        const Y = (yy, k) => W + (yy - W) * k, a = [cx + s * w0 * 0.97, lo < 0 ? W - 1 : Y(y0, lo), z0], b = [cx + s * w1 * 0.97, lo < 0 ? W - 1 : Y(y1, lo), z1], c = [cx + s * w1, Y(y1, hi), z1], d = [cx + s * w0, Y(y0, hi), z0], q = s > 0 ? [b, a, d, c] : [a, b, c, d];
        B.quad('paint', q, [[z0 / 3, 0], [z1 / 3, 0], [z1 / 3, 1], [z0 / 3, 1]], hex);
      }
      B.quad('wood', [[cx - w0, y0, z0], [cx - w1, y1, z1], [cx + w1, y1, z1], [cx + w0, y0, z0]], [[0, z0 / 3], [0, z1 / 3], [6, z1 / 3], [6, z0 / 3]], DECK);
    }
    const box = (x0, y0, z0, x1, y1, z1, hex = GREY) => B.box('paint', cx + x0, y + y0, cz + z0, cx + x1, y + y1, cz + z1, hex, { uv: 4 });
    box(-7.5, 0, -22, 7.5, 2.6, 22); box(-5, 2.6, -20, 5, 5.2, -8); box(-3.5, 5.2, -18, 3.5, 8.4, -12); box(-4.6, 8.4, -16.5, 4.6, 8.8, -13); box(-4.5, 2.6, 10, 4.5, 4.8, 20);
    for (const z of [-3.5, 5.5]) B.cyl('paint', cx, y + 2.6, cz + z, 2, 1.8, 11, GREY, { seg: 14 }).cyl('paint', cx, y + 13.6, cz + z, 1.95, 1.95, 1.2, 0x2a2b2c, { seg: 14 });
    for (const [z, h] of [[-15, 27], [15, 24]]) B.cyl('paint', cx, y + 2, cz + z, 0.55, 0.2, h, GREY, { seg: 7 }).cyl('paint', cx, y + 15, cz + z, 1.3, 1.5, 1.6, GREY, { seg: 10 }).box('paint', cx - 5, y + h - 4, cz + z - 0.08, cx + 5, y + h - 3.85, cz + z + 0.08, GREY);
    for (const [z, d] of [[-29, -1], [29, 1]]) { // main turrets, trained on the depot (towards +x)
      B.cyl('paint', cx, y, cz + z, 4.4, 4.4, 3, GREY, { seg: 16 }); box(-4, 3, z - 3.4, 3.4, 5.6, z + 3.4); for (const s of [-1.2, 1.2]) B.cyl('paint', cx + 3.2, y + 4.3, cz + z + s, 0.36, 0.24, 9.5, GREY, { axis: 'x', seg: 8 });
    }
    for (const z of [-17, -9, -1, 7, 15]) { B.cyl('paint', cx + 7.4, y + 1.4, cz + z, 0.16, 0.11, 4, DARK, { axis: 'x', seg: 6 }); box(7.4, 0.5, z - 0.9, 7.7, 2.2, z + 0.9, 0x5d6367); }
    for (const z of [-11, 0, 9]) box(8, 2.6, z - 3.4, 9.6, 3.5, z + 3.4, 0xb9b4a6); // boats
    for (let z = -50; z <= 50; z += 4) box(B2 * half(z / L) + 0.0, 0, z, B2 * half(z / L) + 0.06, 1, z + 0.06, 0x9aa0a3);
  }
}
