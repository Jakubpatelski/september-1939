// Scenery that more than one battlefield uses.
const SHIELD = 0x59604a, BARREL = 0x4c523f, STAKE = 0x958a78;

// The Polish 75 mm field gun, without its crew. ry = 0 points the barrel to +Z.
export function gun75(B, ground, x, z, ry) {
  const y = ground(x, z), c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hx = c + 0.6 * s, hz = 0.6 * c + s;
  B.at(x, y, z, ry); B.box('metal', -0.75, 0.55, 0.32, -0.12, 1.5, 0.36, SHIELD).box('metal', 0.12, 0.55, 0.32, 0.75, 1.5, 0.36, SHIELD).box('metal', -0.12, 1.15, 0.32, 0.12, 1.5, 0.36, SHIELD);
  B.cyl('metal', 0, 1, -0.5, 0.09, 0.07, 2.5, BARREL, { axis: 'z' }).box('metal', -0.13, 0.75, -0.6, 0.13, 0.9, 0.9, SHIELD).box('metal', -0.1, 0.1, -2.4, 0.1, 0.6, -0.4, SHIELD);
  for (const q of [-0.95, 0.85]) B.cyl('wood', q, 0.62, 0, 0.62, 0.62, 0.1, 0x4c4a38, { axis: 'x', seg: 14 });
  B.home(); B.solid(x - hx, y, z - hz, x + hx, y + 1.35, z + hz, 'metal', true);
}

const RUST = 0x7a6a5e;
// Two rows of stakes with barbed wire between them, along x. Stops walking, not bullets. R = the layout's random numbers.
export function wire(B, ground, R, x0, x1, z) {
  const h = (k) => { const v = Math.sin(k * 12.9898 + z * 78.233) * 43758.5; return v - Math.floor(v); }; // own small chances, so that R keeps its order
  for (let x = x0; x <= x1; x += 2) for (const s of [-0.55, 0.55]) { const y = ground(x, z + s), k = x * 3 + s; B.at(x, y - 0.1, z + s, h(k) * 6, 0.04 + h(k + 1) * 0.12).cyl('wood', 0, 0, 0, 0.05, 0.036, 1.12 + h(k + 2) * 0.18, STAKE, { seg: 6, uv: 0.6 }); }
  B.home();
  const strand = (a, b, t) => { const up = (p) => [p[0], p[1] + t, p[2]], uv = [[0, 0], [1, 0], [1, 0.1], [0, 0.1]]; B.quad('metal', [a, b, up(b), up(a)], uv, RUST); B.quad('metal', [b, a, up(a), up(b)], uv, RUST); };
  for (let x = x0; x < x1; x += 2) for (let k = 0; k < 5; k++) {
    const s = [-0.55, 0.55, 0, -0.55, 0.55][k], q = [0.35, 0.35, 0.6, 0.85, 0.85][k], a = [x, ground(x, z) + q + R() * 0.08, z + s], b = [x + 2, ground(x + 2, z) + q + R() * 0.08, k > 1 ? z - s : z + s], sag = 0.05 + h(x + k * 7) * 0.13, on = (t) => [a[0] + 2 * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < 4; i++) strand(on(i / 4), on((i + 1) / 4), 0.009);
    for (let i = 0; i < 9; i++) { const p = on((i + 0.3 + h(x + k + i) * 0.4) / 9), r = h(x * 2 + k * 5 + i) * 3.14, c = Math.cos(r) * 0.032, e = Math.sin(r) * 0.032; strand([p[0] - 0.006, p[1] - c, p[2] - e], [p[0] + 0.006, p[1] + c, p[2] + e], 0.007); }
  }
  B.solid(x0, ground((x0 + x1) / 2, z) - 0.5, z - 0.5, x1, ground((x0 + x1) / 2, z) + 1.1, z + 0.5, 'wire').boundary = true;
}
