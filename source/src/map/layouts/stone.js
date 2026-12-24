// Rock and mountains, shared by the battlefields outside Poland.
import { noise, smooth, rng } from '../util.js';

// A block of stone: broken off along flat faces, with worn edges, its foot in the ground.
// craggy: 0 for worn round, 1 for sharp. cap: the colour of snow left lying on top, drawn with the material `snow`.
export function rocks(B, ground, R, colours, craggy = 0.6) {
  const pick = (a) => a[(R() * a.length) | 0];
  return (x, z, r, h, solid = true, cap = 0) => {
    const y = ground(x, z) - 0.3, seed = R() * 90, turn = R() * 6.28, long = 0.7 + R() * 0.6, n = r > 1.3 ? 18 : r > 0.6 ? 12 : 6, m = r > 1.3 ? 8 : r > 0.6 ? 5 : 2, T = rng((seed * 1e4) | 0), hex = pick(colours), sharp = 6 + craggy * 34;
    const faces = [[(T() - 0.5) * 0.5, 0.95, (T() - 0.5) * 0.5, 0.86]]; for (let i = 0; i < 8; i++) { const a = (i + T() * 0.9) * 2.4, up = -0.1 + T() * T() * 0.95, w = Math.sqrt(1 - up * up); faces.push([Math.cos(a) * w, up, Math.sin(a) * w, 0.52 + T() * 0.38]); }
    const at = (i, k, out = 0) => {
      const e = (i / m) * 1.5708, a = ((k % n) / n) * 6.2832, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; let s = 0; for (const f of faces) { const c = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; if (c > 0) s += (c / f[3]) ** sharp; }
      const q = s ** (-1 / sharp) * (r > 0.6 ? 0.88 + 0.13 * noise(d[0] * 3.3 + seed, d[2] * 3.3 + d[1] * 4.7) + 0.12 * noise(d[0] * 8 + seed, d[2] * 8 + d[1] * 11) : 1); return [d[0] * q * r * 1.16 * long + d[0] * out, d[1] * q * (h + 0.3) * 1.18 + out, d[2] * q * r * 1.16 + d[2] * out];
    };
    const skin = (from, out) => { const rows = []; for (let i = from; i <= m; i++) rows.push(Array.from({ length: n + 1 }, (_, k) => at(i, k, i === from && out ? -0.05 : out))); return rows; }, rows = skin(0, 0);
    B.at(x, y, z, turn); B.surface('rock', rows, hex, { from: [0, 0, 0], map: (i, k) => [(k / n) * r * 5, (rows[i][k][1] - Math.hypot(rows[i][k][0], rows[i][k][2]) * 0.6) / 1.1] });
    if (cap && m > 4) B.surface('snow', skin(m - 3, 0.07), cap, { from: [0, 0, 0] });
    B.home();
    if (solid) { const c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)), a = r * 0.8 * long, b = r * 0.8, hx = a * c + b * s, hz = a * s + b * c; B.solid(x - hx, y - 0.3, z - hz, x + hx, y + 0.3 + h * 0.9, z + hz, 'stone', h < 1.6); }
  };
}

// Mountains on the horizon: ridges behind ridges, paler the further away and paler towards the foot, where the haze lies.
// Lit from the side of the sun. Each ring closes on itself. The material `far` is unlit and takes its colours from here.
// rings: [size 0 to 2, distance, colour of the heights]. high: how much each size rises. sun: from which side the light comes.
// open(angle): 0 to 1, how much of a ring is left standing there (angle 0 = +X, a quarter turn = +Z). snow: { colour, from } white above this height, with ragged edges.
export function mountains(B, { rings, high = [24, 50, 88], haze = [0.57, 0.62, 0.65], sun = 0.7, open = null, snow = null }) {
  const ridge = (t, k) => { let s = 0; for (let o = 0, f = 3.1, w = 0.5; o < 6; o++, f *= 2.05, w *= 0.52) s += w * (1 - Math.abs(noise(t * f + 20 + k * 37, o * 9 + k) * 2 - 1)); return s; }, near = (t) => ((t % 6.2832) + 6.2832) % 6.2832;
  const crest = (a, k) => { const t = near(a), w = smooth(5.3, 6.2832, t); return (6 + high[k] * (ridge(t, k) * (1 - w) + ridge(t - 6.2832, k) * w) ** 1.7) * (open ? open(t) : 1); }, N = 420, rows = snow ? [-1, 0.06, 0.14, 0.22, 0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.78, 0.86, 0.93, 1] : [-1, 0.12, 0.4, 0.7, 1];
  const M = snow ? 720 : N; // snow lies between ribs of rock, which needs a finer net
  for (const [k, rad, head] of rings) {
    const at = (i, t) => {
      const a = (i / M) * 6.2832, h = crest(a, k), slope = (crest(a + 0.02, k) - crest(a - 0.02, k)) / 8, spur = noise(a * 60 + t * 3, k * 7 + t * 2) - 0.5, lit = 1 + Math.max(-0.22, Math.min(0.22, -slope * Math.sin(a - sun) * 0.6 + spur * 0.3 * t)), m = smooth(-0.05, 0.75, t);
      let top = head, light = lit;
      if (snow) { // ribs run down from the crest. One side of each is in the light, and near the snow line they stand out dark
        const b = a % 6.2832, rib = (q) => Math.abs(noise(q * 19 + t * 1.6 + k * 9, t * 1.7 + k * 3) * 2 - 1) * 0.65 + Math.abs(noise(q * 47 - t * 2.4, t * 3.4 + k) * 2 - 1) * 0.35, r0 = rib(b), side = (rib(b + 0.012) - r0) * Math.sign(Math.sin(a - sun) || 1);
        const white = smooth(-4, 4, h * t - snow.from + (r0 - 0.42) * 62) * 0.95; top = head.map((v, j) => v + (snow.colour[j] - v) * white); light = 1 + Math.max(-0.34, Math.min(0.16, -slope * Math.sin(a - sun) * 0.5 - side * 1.5));
      }
      return { p: [Math.cos(a) * rad, t < 0 ? -70 : h * t, Math.sin(a) * rad], c: haze.map((v, j) => (v * (1 - m) + top[j] * m) * (1 + (light - 1) * m)) };
    };
    for (let i = 0; i < M; i++) for (let r = 0; r < rows.length - 1; r++) {
      const q = [at(i + 1, rows[r]), at(i, rows[r]), at(i, rows[r + 1]), at(i + 1, rows[r + 1])]; B.quad('far', q.map((v) => v.p), [[0, 0], [1, 0], [1, 1], [0, 1]]); const col = B.batch('far', 0, 0).col; q.forEach((v, j) => { for (let n = 0; n < 3; n++) col[col.length - 12 + j * 3 + n] = v.c[n]; });
    }
  }
}

// The real mountains round a place, as a picture in a ring round the map (gfx/pictures-far.js, made by tools/gfx/panorama.py). from, to: the angles above the horizon that it shows.
export function panorama(B, { from, to, eye }) {
  const N = 96, R = 540, tan = (d) => Math.tan(d * Math.PI / 180), low = eye + R * tan(from), high = eye + R * tan(to), at = (i, y) => [Math.cos(i / N * 6.28319) * R, y, Math.sin(i / N * 6.28319) * R];
  for (let i = 0; i < N; i++) {
    const a = i / N, b = (i + 1) / N;
    B.quad('far', [at(i + 1, low), at(i, low), at(i, high), at(i + 1, high)], [[b, 0.004], [a, 0.004], [a, 0.996], [b, 0.996]]);
    B.quad('far', [at(i + 1, -70), at(i, -70), at(i, low), at(i + 1, low)], [[b, 0.004], [a, 0.004], [a, 0.004], [b, 0.004]]);
  }
}
export function farMaterial(THREE, gfx, name) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }); m.visible = !!gfx;
  if (gfx) { m.map = gfx.texture(`far-${name}`); m.alphaTest = 0.05; m.alphaToCoverage = true; }
  return m;
}
