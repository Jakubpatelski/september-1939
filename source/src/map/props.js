// Things that stand in the open: ammunition crates, log piles, tank traps. Shapes only draw; what stops you is in the same call.
// Chances come from the place itself (r), so that the shared random numbers of structures.js keep their order.
const chance = (x, z) => (k) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
const tint = (hex, f) => [16, 8, 0].reduce((c, s) => c | (Math.max(0, Math.min(255, Math.round(((hex >> s) & 255) * f))) << s), 0);

// The wood scan shows nine boards side by side. plank(v, l, k): a point on one of them, v = 0..1 across it, l = metres along it.
const plank = (v, l, k) => [0.067 + (Math.floor(k * 9) + v * 0.88) * 0.1115, l * 0.55 + k * 7];

export function createProps(B) {
  // A box whose faces are each one board. long: the axis that the grain follows.
  function board(mat, p, q, hex, long, k, skip = '') {
    const L = 'xyz'.indexOf(long), F = { S: [0, 1, 2, 1], N: [0, 1, 2, 0], E: [2, 1, 0, 1], W: [2, 1, 0, 0], T: [0, 2, 1, 1], B: [0, 2, 1, 0] }; B.boards?.push(B.batch(mat, 0, 0).pos.length / 3);
    for (const [id, [a, b, c, far]] of Object.entries(F)) {
      if (skip.includes(id)) continue; const flip = 'NET'.includes(id), pts = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => { const o = [0, 0, 0]; o[a] = (flip ? !u : u) ? q[a] : p[a]; o[b] = v ? q[b] : p[b]; o[c] = far ? q[c] : p[c]; return o; });
      const wide = L === a ? b : a; // the end of a board shows the scan across as well, darker
      B.quad(mat, pts, pts.map((o) => plank((o[wide] - p[wide]) / (q[wide] - p[wide]), o[L === a || L === b ? L : b], k)), L === c ? tint(hex, 0.7) : hex);
    }
  }
  const PAINT = [0xa79a7c, 0x9a9684, 0x7f8468, 0xb3a07c]; // bare, weathered, olive paint, new wood
  // One crate: a dark box, boards on it with gaps between them, battens at the corners, a lid that stands over the edge.
  function crate(r, k, w, h, d) {
    const hex = PAINT[(r(k) * PAINT.length) | 0], dark = tint(hex, 0.42), batten = tint(hex, 0.86), e = 0.014;
    B.box('splinter', -w, 0, -d, w, h, d, dark, { skip: 'BT' });
    const n = Math.max(2, Math.round(h / 0.19)), s = h / n, tex = (a, v, i) => plank(v, a, r(k + i));
    for (let i = 0; i < n; i++) {
      const y0 = i * s + 0.005, y1 = (i + 1) * s - 0.005;
      for (const [sx, sz, l, o] of [[1, 0, w, d], [-1, 0, w, d], [0, 1, d, w], [0, -1, d, w]]) { // front, back, right, left
        const at = (a, y) => (sx ? [a * sx, y, (o + e) * sx] : [(o + e) * sz, y, -a * sz]), id = i * 4 + (sx ? 1 - sx : 2 - sz) + 20;
        B.quad('splinter', [at(-l, y0), at(l, y0), at(l, y1), at(-l, y1)], [tex(-l, 0, id), tex(l, 0, id), tex(l, 1, id), tex(-l, 1, id)], tint(hex, 0.82 + r(k + id * 3) * 0.32), i ? 1 : 0.8);
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (w - 0.05), z = sz * (d + 0.024); board('splinter', [x - 0.042, 0, z - 0.014], [x + 0.042, h, z + 0.014], batten, 'y', r(k + sx * 2 + sz + 40), sz > 0 ? 'NBT' : 'SBT'); }
    const m = 3; for (let i = 0; i < m; i++) { const a = -d - 0.03 + ((2 * d + 0.06) * i) / m, b = a + (2 * d + 0.06) / m - 0.008; board('splinter', [-w - 0.03, h, a], [w + 0.03, h + 0.026 + r(k + i + 70) * 0.006, b], tint(hex, 0.92 + r(k + i + 60) * 0.25), 'x', r(k + i + 80)); }
  }
  return {
    crates: (x, z, y) => B.unit('crates', () => {
      const r = chance(x, z);
      for (const [i, [a, c, s, l]] of [[-0.6, 0, 0.55, 0], [0.55, 0.05, 0.5, 0], [-0.5, 0.05, 0.4, 1.1]].entries()) {
        const h = s * (l ? 1.2 : 2), g = y + l; B.at(x + a, g + (l ? 0.03 : 0), z + c, (r(i) - 0.5) * (l ? 0.5 : 0.1));
        if (l) crate(r, 100, s + 0.06, h - 0.05, s - 0.1); else { crate(r, 100 + i * 100, s, h / 2 - 0.03, s); B.at(x + a + (r(i + 5) - 0.5) * 0.05, g + h / 2, z + c + (r(i + 6) - 0.5) * 0.05, (r(i + 7) - 0.5) * 0.12); crate(r, 150 + i * 100, s, h / 2 - 0.03, s); }
        B.home(); B.solid(x + a - s, g, z + c - s, x + a + s, g + h, z + c + s, 'wood', !l);
      }
    }),
    // R is asked once for each log, as before. box: the collider, from turnBox.
    logs(x, z, y, q, R, box) {
      const r = chance(x, z); B.at(x, y, z, q * 1.5708); let k = 0;
      for (const [n, h, o] of [[5, 0.2, 0], [4, 0.53, 0.19], [3, 0.86, 0.38]]) for (let i = 0; i < n; i++, k++) {
        const from = -2.2 + R() * 0.2 - r(k) * 0.16, to = 2 + r(k + 20) * 0.3, cz = -0.76 + o + i * 0.38, seg = 9, thick = 0.195 - r(k + 40) * 0.022, flip = r(k + 60) > 0.5, turn = r(k + 80) * 6, hex = tint(0xb09c86, 0.78 + r(k + 100) * 0.3);
        const ring = (at, rad) => Array.from({ length: seg + 1 }, (_, j) => { const a = (j / seg) * 6.28318, w = rad * (1 + 0.06 * Math.sin(a * 2 + turn) + 0.04 * Math.sin(a * 3 + turn * 2)); return [at, h + Math.sin(a) * w, cz + Math.cos(a) * w]; });
        const a = ring(from, flip ? thick * 0.88 : thick), b = ring(to, flip ? thick : thick * 0.88);
        B.surface('bark', [a, b], hex, { from: [0, h, cz], map: (e, j) => [(j / seg) * 1.1 + turn, e * 3.1] });
        const cut = tint(0xe2cba4, 0.72 + r(k + 120) * 0.3), end = (p, q0, at, order) => { const uv = (v) => [(v[1] - h) * 1.2 + turn, (v[2] - cz) * 1.2]; B.quad('wood', order > 0 ? [p, q0, [at, h, cz]] : [q0, p, [at, h, cz]], [uv(p), uv(q0), [turn, 0]], cut, 0.72, true); };
        for (let j = 0; j < seg; j++) { end(a[j], a[j + 1], from, 1); end(b[j], b[j + 1], to, -1); }
      }
      for (const e of [-1.3, 1.25]) for (const s of [-1, 1]) B.at(x, y, z, q * 1.5708).cyl('wood', e, -0.1, s * 1.02, 0.045, 0.035, 0.85 + r(e * 9 + s) * 0.3, 0xa09482, { seg: 5, uv: 0.6 }); // stakes that hold the pile
      B.home(); B.solid(box[0], y, box[1], box[2], y + 1.05, box[3], 'wood', true);
    },
    hedgehog(x, z, y) { // three rolled steel beams with flanges, held by plates in the middle
      const r = chance(x, z), yaw = 0.6 + (r(0) - 0.5) * 0.5;
      for (let i = 0; i < 3; i++) {
        const hex = tint([0x8d7663, 0x7b6f66, 0x95745a][i], 0.85 + r(i + 1) * 0.3), l = 0.93 + r(i + 4) * 0.07; B.at(x, y + 0.55, z, yaw + i * 2.0944, 0.78, 0);
        for (const s of [-0.066, 0.066]) B.box('metal', -0.07, -l, s - 0.007, 0.07, l, s + 0.007, hex, { uv: 0.9 });
        B.box('metal', -0.006, -l, -0.06, 0.006, l, 0.06, tint(hex, 0.8), { uv: 0.9, skip: 'NS' });
        B.box('metal', -0.17, -0.15, 0.074, 0.17, 0.15, 0.086, tint(hex, 1.1), { uv: 0.7, skip: 'N' });
        for (const [a, b] of [[-0.12, -0.1], [0.12, -0.1], [-0.12, 0.1], [0.12, 0.1]]) B.box('metal', a - 0.016, b - 0.016, 0.086, a + 0.016, b + 0.016, 0.1, hex, { skip: 'N' });
      }
      B.home(); B.solid(x - 0.45, y, z - 0.45, x + 0.45, y + 1, z + 0.45, 'metal', true);
    },
  };
}
