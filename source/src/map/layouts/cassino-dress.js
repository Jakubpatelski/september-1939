// Scenery that only Monte Cassino has: white rock, shattered olive trees, poppies, the ruined fort, the shell of the abbey, and the mountains around.
import { fbm, noise, smooth, segDist } from '../util.js';

const LIME = [0xf3e6cc, 0xe4d6bb, 0xfff3dc, 0xd4c5a8], WALL = 0xd9cfba, INNER = 0xc4b8a1, TRIM = 0xe6dfcf, CHAR = 0x3d342c, DEAD = [0xd8cdbd, 0xb8ab9a, 0x8f8272];

export function surfaces(THREE, gfx, std) {
  return { rock: std(gfx ? 'granite' : 'stone', { roughness: 0.96 }), wall: std(gfx ? 'facade' : 'plaster'), far: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }), bloom: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }) };
}

export function dress(B, ground, { rng: R, bare, abbey, fort, mounds, terraces, roads, trenches, buildings, walls, props, trees, zones, starts, endings, first }) {
  for (const m of ['far', 'bloom']) { B.whole.add(m); B.flat.add(m); } B.wide.add('rock').add('wall');
  const pick = (a) => a[(R() * a.length) | 0], dist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
  const roadGap = (x, z) => { let d = 99; for (const { w, pts } of roads) for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, ...pts[i - 1], ...pts[i]) - w); return d; };
  const people = [...starts, ...endings, first], free = (x, z, r) => roadGap(x, z) > r + 0.5 && !trenches.some((t) => dist(t.r, x, z) < r + 0.8) && !buildings.some((b) => dist(b.r, x, z) < r + 1.4) && dist(fort.r, x, z) > r && dist(abbey.r, x, z) > r + 2
    && !walls.some((w) => segDist(x, z, w[1], w[2], w[3], w[4]) < r + 1.2) && !props.some((p) => Math.hypot(p[1] - x, p[2] - z) < r + 2) && !trees.some((t) => Math.hypot(t[1] - x, t[2] - z) < r + 1) && !people.some((p) => Math.hypot(p[0] - x, p[1] - z) < r + 1.3);

  // ---- rock ----
  // A block of limestone: a ball pushed out of shape, flat on top, with its foot in the ground.
  function rock(x, z, r, h, solid = true) {
    const y = ground(x, z) - 0.3, seed = R() * 90, turn = R() * 6.28, long = 0.7 + R() * 0.6, n = r > 1 ? 12 : 7, m = r > 1 ? 7 : 3, rows = [];
    for (let i = 0; i <= m; i++) { const t = i / m, ring = []; for (let k = 0; k <= n; k++) { const a = (k % n) / n * 6.2832, c = Math.cos(a), s = Math.sin(a), q = 0.62 + 0.5 * noise(c * 1.7 + seed, s * 1.7 + t * 2.1) + (r > 1 ? 0.34 * (noise(c * 4.4 + seed, s * 4.4 + t * 6) - 0.4) : 0) + (r > 1 && i % 2 ? 0.07 : 0), w = Math.sqrt(Math.max(0, 1 - t ** 3.2)); ring.push([c * r * w * q * long, (h + 0.3) * Math.min(1, t * 1.12) * (0.84 + 0.26 * noise(c * 1.4 + seed, s * 1.4 + 9)), s * r * w * q]); } rows.push(ring); }
    const hex = pick(LIME); B.at(x, y, z, turn);
    for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const q = [rows[i][k + 1], rows[i][k], rows[i + 1][k], rows[i + 1][k + 1]], u = (p, j) => [(k + j) / n * r * 5, (Math.hypot(p[0], p[2]) * -0.6 + p[1]) / 1.1]; B.quad('rock', q, [u(q[0], 1), u(q[1], 0), u(q[2], 0), u(q[3], 1)], hex, i ? 1 : 0.6); }
    B.home();
    if (solid) { const c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)), a = r * 0.8 * long, b = r * 0.8, hx = a * c + b * s, hz = a * s + b * c; B.solid(x - hx, y - 0.3, z - hz, x + hx, y + 0.3 + h * 0.9, z + hz, 'stone', h < 1.6); }
  }
  let made = 0; const taken = [];
  for (let i = 0; i < 2600 && made < 260; i++) {
    const x = -146 + R() * 292, z = -146 + R() * 292, big = R(), r = big < 0.55 ? 0.8 + R() * 0.6 : big < 0.9 ? 1.4 + R() * 0.9 : 2.4 + R() * 1.4;
    if (fbm(x / 26 + 5, z / 26 + 40, 0, 2) < 0.44 + 0.1 * R() || !free(x, z, r) || taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + r + 1.6) || (r > 2 && zones.some((o) => Math.hypot(o.x - x, o.z - z) < 7))) continue;
    taken.push([x, z, r]); made++; rock(x, z, r, r < 1.4 ? 0.7 + R() * 0.5 : 0.8 * r + R() * 0.7);
  }
  for (const [x, z, r] of taken.slice(0, 120)) for (let k = 0; k < 2; k++) { const a = R() * 6.28, d = r + 0.3 + R() * 1.4; rock(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.18 + R() * 0.3, 0.12 + R() * 0.25, false); }
  // Loose masonry on the heaps
  for (const [cx, cz, w, d] of mounds) for (let i = 0; i < w * d * 1.1; i++) { const a = R() * 6.28, q = Math.sqrt(R()), x = cx + Math.cos(a) * w * q, z = cz + Math.sin(a) * d * q, s = 0.12 + R() * R() * 0.42; B.at(x, ground(x, z) + s * 0.2, z, R() * 3, (R() - 0.5) * 0.9, (R() - 0.5) * 0.9).box('rock', -s, -s * 0.6, -s * 0.7, s, s * 0.6, s * 0.7, pick([WALL, INNER, TRIM, 0xb9ac95]), { uv: 1.6 }); } B.home();

  for (let i = 0; i < 700; i++) { const x = abbey.r[0] + 1 + R() * 82, z = abbey.r[1] + 1 + R() * 48, s = 0.07 + R() * R() * 0.3; if (fbm(x / 6, z / 6 + 9, 0, 2) < 0.42) continue; B.at(x, ground(x, z) + s * 0.2, z, R() * 3, (R() - 0.5) * 0.7, (R() - 0.5) * 0.7).box('rock', -s, -s * 0.6, -s * 0.7, s, s * 0.6, s * 0.7, pick([WALL, INNER, TRIM, 0xb9ac95]), { uv: 1.6, skip: 'B' }); } B.home();

  // ---- trees shot to pieces ----
  function stump(x, z, h) {
    const y = ground(x, z) - 0.2, hex = pick(DEAD), r = 0.13 + h * 0.022, lean = (R() - 0.5) * 0.16, a = R() * 6;
    B.at(x, y, z, a, lean).cyl('bark', 0, 0, 0, r, r * 0.6, h, hex, { seg: 7, uv: 1.2, caps: false });
    for (let k = 0; k < 4; k++) B.quad('wood', [[Math.cos(k * 1.57) * r * 0.6, h - 0.05, Math.sin(k * 1.57) * r * 0.6], [Math.cos(k * 1.57 + 1.2) * r * 0.6, h - 0.05, Math.sin(k * 1.57 + 1.2) * r * 0.6], [Math.cos(k * 1.57 + 0.5) * r * 0.2, h + 0.25 + R() * 0.4, Math.sin(k * 1.57 + 0.5) * r * 0.2]], [[0, 0], [0.2, 0], [0.1, 0.5]], 0xb39a77, 1, true);
    const n = h > 2.4 ? 3 : 1; for (let k = 0; k < n; k++) { const s = h * (0.5 + R() * 0.45), b = R() * 6, l = 0.6 + R() * 1.4, m = B.m.clone(); B.at(x + Math.sin(a) * lean * s, y + s, z + Math.cos(a) * lean * s, b, 0.7 + R() * 0.6).cyl('bark', 0, 0, 0, r * 0.45, 0.02, l, hex, { seg: 5, uv: 1.2, caps: false }); B.m.copy(m); }
    B.home(); B.solid(x - 0.2, y, z - 0.2, x + 0.2, y + h, z + 0.2, 'wood');
  }
  let dead = 0; for (let i = 0; i < 900 && dead < 70; i++) { // olives in rows on the terraces, others here and there
    const grove = i < 500, x = grove ? -70 + Math.round(R() * 20) * 7 + R() * 1.6 : -140 + R() * 280, z = grove ? pick(terraces) - 4.6 + (R() - 0.5) * 2 : -20 + R() * 130;
    if (!free(x, z, 0.5) || taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + 0.9)) continue; taken.push([x, z, 1.6]); dead++; stump(x, z, grove ? 1.1 + R() * 2.2 : 1.6 + R() * 3.4);
  }

  // ---- poppies ----
  const beds = []; while (beds.length < 80) beds.push([-110 + R() * 220, -62 + R() * 190, 1.5 + R() * 3.5]);
  for (const [bx, bz, wide] of beds) for (let i = 0; i < 14 * wide; i++) {
    const turn = R() * 6.28, far = wide * Math.sqrt(R()), x = bx + Math.cos(turn) * far, z = bz + Math.sin(turn) * far; if (roadGap(x, z) < 0.2 || taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] * 0.8)) continue;
    if (bare(x, z) > 0.4) continue; const y = ground(x, z), h = 0.28 + R() * 0.25, a = R() * 6.28, s = 0.03 + R() * 0.022, lx = x + (R() - 0.5) * 0.1, red = pick([0xb0180f, 0x96120c, 0xc4261a]);
    B.quad('bloom', [[x - 0.005, y, z], [x + 0.005, y, z], [lx, y + h, z]], [[0, 0], [1, 0], [0, 1]], 0x4d6b34, 1, true);
    for (let k = 0; k < 4; k++) { const u = a + k * 1.57, c = Math.cos(u) * s, d = Math.sin(u) * s; B.quad('bloom', [[lx, y + h, z], [lx + c - d * 0.8, y + h + s * 0.7, z + d + c * 0.8], [lx + c * 1.3, y + h + s * 0.9, z + d * 1.3], [lx + c + d * 0.8, y + h + s * 0.7, z + d - c * 0.8]], [[0, 0], [1, 0], [1, 1], [0, 1]], red, 0.75); }
  }

  // ---- walls of masonry with windows, broken off at the top ----
  // Along x or z from a0 to a1 at `line`. top(a) = height left standing there. rows = heights of the window sills. gaps = places without a wall.
  function masonry({ x: alongX, a0, a1, line, t = 1.1, y, top, sills = [], every = 5, ww = 1.5, wh = 2.4, gaps = [], hex = WALL, arches = 0 }) {
    const P = (a, h, d) => (alongX ? [a, h, line + d] : [line + d, h, a]), step = 0.5, N = Math.round((a1 - a0) / step);
    const cut = (a) => gaps.find((g) => a > g[0] && a < g[1]); let runs = [];
    const box = (s, e, lo, hi, mat = 'wall', c = hex, d0 = 0, d1 = t) => { const p = P(s, y + lo, d0), q = P(e, y + hi, d1); B.box(mat, Math.min(p[0], q[0]), p[1], Math.min(p[2], q[2]), Math.max(p[0], q[0]), q[1], Math.max(p[2], q[2]), c, { uv: 4, skip: 'B', shade: lo ? 1 : 0.7 }); };
    for (let i = 0; i < N; i++) {
      const s = a0 + i * step, e = s + step, m = s + step / 2, gap = cut(m), h = Math.max(0, (gap ? gap[2] || 0 : top(m)) + (noise(m * 1.9 + line, 3) - 0.5) * 1.1); if (h < 0.25) { runs.push(null); continue; }
      const k = Math.abs(((m - a0) % every) - every / 2) < ww / 2, holes = k ? sills.filter((w) => w < h - 0.4).map((w) => [w, Math.min(h, w + (w < 1 && arches ? arches : wh))]) : [];
      runs.push({ s, e, h, holes });
    }
    // The masonry in long pieces, so that no joints show. Plaster has come off along the foot and at the broken edge.
    const alike = (p, q) => p && q && p.holes.length === q.holes.length && p.holes.every((h, i) => h[0] === q.holes[i][0] && (h[1] === q.holes[i][1] || i === p.holes.length - 1));
    for (let i = 0; i < runs.length;) {
      if (!runs[i]) { i++; continue; } let j = i + 1; while (alike(runs[i], runs[j])) j++;
      const list = runs.slice(i, j), last = (r) => r.holes.at(-1)?.[1] || 0, s = list[0].s, e = list.at(-1).e, from = Math.max(...list.map(last)); let y0 = 0;
      const put = (lo, hi, foot) => { if (hi - lo < 0.02) return; const mid = foot ? Math.min(hi, 0.75 + noise(s, 8) * 0.5) : lo; if (mid > lo) box(s, e, lo, mid, 'stone', 0xd8ccb6, -0.05, t + 0.05); if (hi > mid) box(s, e, mid, hi); };
      for (const [lo] of list[0].holes) { put(y0, lo, !y0); y0 = list[0].holes.find((h) => h[0] === lo)[1]; } y0 = from;
      const floor = Math.min(...list.map((r) => r.h)) - 0.9; if (floor > y0) { put(y0, floor, !y0); y0 = floor; }
      for (const r of list) { const lo = Math.max(y0, 0), mid = Math.max(lo, r.h - 0.5 - noise(r.s * 3, 4) * 0.8); if (mid > lo) box(r.s, r.e, lo, mid); if (r.h > mid) box(r.s, r.e, mid, r.h, 'stone', 0xd2c5ad, 0.05, t - 0.05); }
      i = j;
    }
    // One solid for neighbours that are alike, so that there are few of them
    for (let i = 0; i < runs.length;) {
      const r = runs[i]; if (!r) { i++; continue; } let j = i + 1, h = r.h; const same = (q) => q && q.holes.length === r.holes.length && (!!q.holes[0] === !!r.holes[0]) && Math.abs(q.h - r.h) < 1.4; while (j < runs.length && j - i < 6 && same(runs[j])) { h = Math.min(h, runs[j].h); j++; }
      const e = runs[j - 1].e, put = (lo, hi) => { if (hi - lo < 0.2) return; const p = P(r.s, y + lo, 0), q = P(e, y + hi, t); B.solid(Math.min(p[0], q[0]), p[1], Math.min(p[2], q[2]), Math.max(p[0], q[0]), q[1], Math.max(p[2], q[2]), 'stone', hi < 1.5); };
      let from = -0.5; for (const [lo, hi] of r.holes) { put(from, lo); from = hi; } put(from, h); i = j;
    }
    // Stone frames round the windows and a band between the floors
    for (let a = a0 + every / 2; a < a1; a += every) for (const w of sills) { if (cut(a) || top(a) < w + wh + 0.7 || w < 0.5) continue; for (const [d0, d1] of [[-0.07, 0.05], [t - 0.05, t + 0.07]]) { box(a - ww / 2 - 0.2, a - ww / 2 + 0.02, w - 0.1, w + wh + 0.2, 'wall', TRIM, d0, d1); box(a + ww / 2 - 0.02, a + ww / 2 + 0.2, w - 0.1, w + wh + 0.2, 'wall', TRIM, d0, d1); box(a - ww / 2 - 0.3, a + ww / 2 + 0.3, w - 0.26, w - 0.02, 'wall', TRIM, d0 * 1.7, d1 + (d1 > 1 ? 0.06 : 0)); } }
  }
  const wild = (base, swing, k) => (a) => Math.max(1, base + (fbm(a / 9 + k, 5, 0, 3) - 0.5) * swing);

  { // The abbey: outer walls of four floors, the inner walls of its wings, two cloisters
    const [x0, z0, x1, z1] = abbey.r, y = abbey.y, floors = [1.15, 5, 8.8, 12.4];
    masonry({ x: true, a0: x0, a1: x1, line: z1 - 1.3, t: 1.3, y, top: wild(9.5, 17, 1), sills: floors, gaps: [[-28, -16, 0.3], [7, 13, 0], [15, 26, 0.9]] });                      // front, with the gate and two breaches
    masonry({ x: true, a0: x0, a1: x1, line: z0, t: 1.3, y, top: wild(12, 15, 14), sills: floors, gaps: [[-17, -7, 0.3], [0, 8, 0], [22, 30, 0.8]] });
    masonry({ x: false, a0: z0 + 1.3, a1: z1 - 1.3, line: x0, t: 1.3, y, top: wild(10, 18, 30), sills: floors, gaps: [[-99, -86, 0.4]] });
    masonry({ x: false, a0: z0 + 1.3, a1: z1 - 1.3, line: x1 - 1.3, t: 1.3, y, top: wild(11, 16, 44), sills: floors, gaps: [[-93, -80, 0.4]] });
    masonry({ x: true, a0: x0 + 8, a1: x1 - 8, line: z1 - 9, t: 0.9, y, top: wild(4.6, 11, 60), sills: [0, 5], every: 4.5, ww: 2, arches: 3, hex: INNER, gaps: [[-18, -9, 0.2], [2, 5, 0.6], [12, 21, 0.4]] });
    masonry({ x: true, a0: x0 + 8, a1: x1 - 8, line: z0 + 8, t: 0.9, y, top: wild(5.4, 11, 75), sills: [0, 5], every: 4.5, ww: 2, arches: 3, hex: INNER, gaps: [[-12, -4, 0.2], [10, 15, 0.7]] });
    masonry({ x: false, a0: z0 + 9, a1: z1 - 9, line: x0 + 8, t: 0.9, y, top: wild(4.4, 10, 88), sills: [0, 5], every: 4.5, ww: 2, arches: 3, hex: INNER, gaps: [[-96, -90, 0.3]] });
    masonry({ x: false, a0: z0 + 9, a1: z1 - 9, line: x1 - 8.9, t: 0.9, y, top: wild(5, 10, 97), sills: [0, 5], every: 4.5, ww: 2, arches: 3, hex: INNER, gaps: [[-90, -84, 0.3]] });
    // Between the wings: cross walls, and beams that fell
    for (const [x, a, b] of [[-30, z1 - 8, z1 - 1.3], [-2, z1 - 8, z1 - 1.3], [28, z1 - 8, z1 - 1.3], [-22, z0 + 1.3, z0 + 8], [12, z0 + 1.3, z0 + 8]]) masonry({ x: false, a0: a, a1: b, line: x, t: 0.6, y, top: wild(3.4, 7, x + 50), sills: [], hex: INNER, gaps: [[a + 2.4, a + 4.2, 0]] });
    for (let i = 0; i < 26; i++) { const s = i % 4, x = s < 2 ? x0 + 4 + R() * 76 : s === 2 ? x0 + 4 : x1 - 5, z = s === 0 ? z1 - 5 : s === 1 ? z0 + 5 : z0 + 10 + R() * 30; B.at(x, ground(x, z) + 0.5 + R() * 0.5, z, R() * 3, (R() - 0.5) * 0.6).box('wood', -0.13, -0.13, -2 - R(), 0.13, 0.13, 2, CHAR, { uv: 1.6 }); } B.home();
    // Columns of the cloister, some standing, some broken
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = -16 + i * 4, z = -93 + s * 10; if (mounds.some((m) => ((x - m[0]) / m[2]) ** 2 + ((z - m[1]) / m[3]) ** 2 < 0.8) || endings.some((e) => Math.hypot(e[0] - x, e[1] - z) < 2.4)) continue; const h = [3.1, 0.9, 2.2, 3.1, 1.4, 0.6, 3.1][(i * 3 + (s > 0 ? 2 : 0)) % 7]; B.box('wall', x - 0.36, y - 0.1, z - 0.36, x + 0.36, y + 0.3, z + 0.36, TRIM, { uv: 2 }).cyl('wall', x, y + 0.3, z, 0.25, 0.21, h, TRIM, { seg: 12, uv: 2 }); if (h > 3) B.box('wall', x - 0.34, y + 0.3 + h, z - 0.34, x + 0.34, y + 0.65 + h, z + 0.34, TRIM, { uv: 2 }); B.solid(x - 0.3, y, z - 0.3, x + 0.3, y + 0.3 + h, z + 0.3, 'stone', h < 1.2); }
    // The pole for the flag, on the front wall by the gate
    B.cyl('wood', 5, y - 0.2, z1 - 3.2, 0.07, 0.045, 13, 0x8a7a62, { seg: 7 }); B.solid(4.9, y, z1 - 3.3, 5.1, y + 8, z1 - 3.1, 'wood');
    for (const [t0, t1, hex] of [[0, 0.5, 0xb3202c], [0.5, 1, 0xf1eee6]]) for (let i = 0; i < 6; i++) { const w = (k) => Math.sin(k * 1.3) * 0.16 * (k / 6), p = (k, t) => [5.06 + k * 0.6, y + 10.2 + t * 2.1 - k * 0.05, z1 - 3.2 + w(k)], q = [p(i, t0), p(i + 1, t0), p(i + 1, t1), p(i, t1)]; B.quad('flag', q, [[0, 0], [1, 0], [1, 1], [0, 1]], hex); B.quad('flag', [q[1], q[0], q[3], q[2]], [[0, 0], [1, 0], [1, 1], [0, 1]], hex); }
  }
  { // The old fort on Hill 593: low, thick walls
    const [x0, z0, x1, z1] = fort.r, y = fort.y, o = { y, hex: 0xc9bea8, sills: [1.05], ww: 1, wh: 0.7, every: 4, t: 1.1 };
    masonry({ ...o, x: true, a0: x0, a1: x1, line: z1 - 1.1, top: wild(2, 4.6, 3), gaps: [[-37, -34, 0.3], [-27, -22, 0.8]] }); masonry({ ...o, x: true, a0: x0, a1: x1, line: z0, top: wild(2.2, 4, 8), gaps: [[-33, -28, 0.2]] });
    masonry({ ...o, x: false, a0: z0 + 1.1, a1: z1 - 1.1, line: x0, top: wild(2, 4.4, 17), gaps: [[36, 41, 0.4]] }); masonry({ ...o, x: false, a0: z0 + 1.1, a1: z1 - 1.1, line: x1 - 1.1, top: wild(2, 4.4, 23), gaps: [[33, 37, 0.2], [41, 43.5, 0.7]] });
  }

  // ---- the Apennines, blue with distance ----
  // Ridges behind ridges, paler the further away and paler towards the foot, where the haze lies. Lit from the side of the sun. Each ring closes on itself.
  const ridge = (t, k) => { let s = 0; for (let o = 0, f = 3.1, w = 0.5; o < 6; o++, f *= 2.05, w *= 0.52) s += w * (1 - Math.abs(noise(t * f + 20 + k * 37, o * 9 + k) * 2 - 1)); return s; }, near = (t) => ((t % 6.2832) + 6.2832) % 6.2832;
  const crest = (a, k) => { const t = near(a), w = smooth(5.3, 6.2832, t); return 6 + [24, 50, 88][k] * (ridge(t, k) * (1 - w) + ridge(t - 6.2832, k) * w) ** 1.7; }, N = 420, HAZE = [0.57, 0.62, 0.65];
  for (const [k, rad, head] of [[2, 540, [0.33, 0.42, 0.54]], [1, 470, [0.25, 0.33, 0.40]], [0, 400, [0.19, 0.25, 0.24]]]) {
    const at = (i, t) => { const a = (i / N) * 6.2832, h = crest(a, k), slope = (crest(a + 0.02, k) - crest(a - 0.02, k)) / 8, spur = noise(a * 60 + t * 3, k * 7 + t * 2) - 0.5, lit = 1 + Math.max(-0.22, Math.min(0.22, -slope * Math.sin(a - 0.7) * 0.6 + spur * 0.3 * t)), m = smooth(-0.05, 0.75, t); return { p: [Math.cos(a) * rad, t < 0 ? -70 : h * t, Math.sin(a) * rad], c: HAZE.map((v, j) => (v * (1 - m) + head[j] * m) * (1 + (lit - 1) * m)) }; };
    const rows = [-1, 0.12, 0.4, 0.7, 1]; for (let i = 0; i < N; i++) for (let r = 0; r < 4; r++) {
      const q = [at(i + 1, rows[r]), at(i, rows[r]), at(i, rows[r + 1]), at(i + 1, rows[r + 1])]; B.quad('far', q.map((v) => v.p), [[0, 0], [1, 0], [1, 1], [0, 1]]); const col = B.batch('far', 0, 0).col; q.forEach((v, j) => { for (let n = 0; n < 3; n++) col[col.length - 12 + j * 3 + n] = v.c[n]; });
    }
  }
}
