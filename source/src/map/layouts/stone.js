// Rock and mountains, shared by the battlefields outside Poland.
import { noise, smooth } from '../util.js';

// A block of limestone: a ball pushed out of shape, flat on top, with its foot in the ground.
// craggy: broken out of shape, instead of worn round.
export function rocks(B, ground, R, colours, craggy = 0) {
  const pick = (a) => a[(R() * a.length) | 0];
  return (x, z, r, h, solid = true) => {
    const y = ground(x, z) - 0.3, seed = R() * 90, turn = R() * 6.28, long = 0.7 + R() * 0.6, n = r > 1 ? 12 : 7, m = r > 1 ? 7 : 3, rows = [];
    for (let i = 0; i <= m; i++) { const t = i / m, ring = []; for (let k = 0; k <= n; k++) { const a = (k % n) / n * 6.2832, c = Math.cos(a), s = Math.sin(a), q = 0.62 + 0.5 * noise(c * 1.7 + seed, s * 1.7 + t * 2.1) + (r > 1 ? 0.34 * (noise(c * 4.4 + seed, s * 4.4 + t * 6) - 0.4) : 0) + (r > 1 && i % 2 ? 0.07 : 0), w = Math.sqrt(Math.max(0, 1 - t ** 3.2)); const f = craggy ? 1 + craggy * (noise(c * 3.1 + seed + 5, s * 3.1 + t * 7) - 0.5) : 1, up = craggy ? craggy * 0.3 * (noise(c * 2.7 + seed, s * 2.7 + 30 + i) - 0.5) * Math.sin(t * 3.1) : 0; ring.push([c * r * w * q * long * f, (h + 0.3) * (Math.min(1, t * 1.12) + up) * (0.84 + 0.26 * noise(c * 1.4 + seed, s * 1.4 + 9)), s * r * w * q * f]); } rows.push(ring); }
    const hex = pick(colours); B.at(x, y, z, turn);
    for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const q = [rows[i][k + 1], rows[i][k], rows[i + 1][k], rows[i + 1][k + 1]], u = (p, j) => [(k + j) / n * r * 5, (Math.hypot(p[0], p[2]) * -0.6 + p[1]) / 1.1]; B.quad('rock', q, [u(q[0], 1), u(q[1], 0), u(q[2], 0), u(q[3], 1)], hex, i ? 1 : 0.6); }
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
