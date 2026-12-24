// Scenery that only Ankenes has: grey rock in the snow, bare birches, the pier, boats, drying racks for fish, Narvik across the water, and the mountains around the fjord.
import { fbm, noise, smooth, segDist, rng } from '../util.js';
import { rocks, panorama, farMaterial } from './stone.js';

const ROCK = [0xb4b3b0, 0x9c9d9f, 0xc4c0b8, 0x8f9194], BIRCH = [0xe9e4da, 0xd8d2c6, 0xf4efe6], TWIG = 0x5a453b, TIMBER = 0x8d8376, SNOW = 0xf2f5fb;

// One bough of a birch in May, still bare: fine twigs that hang over at their ends, with the first buds.
function twigs(g) {
  const R = rng(5); g.clearRect(0, 0, 512, 512); g.lineCap = 'round';
  const shoot = (x, y, a, l, w, deep) => {
    const n = 8; for (let i = 0; i < n; i++) {
      const u = x + Math.sin(a) * l / n, v = y - Math.cos(a) * l / n; g.strokeStyle = deep ? ['#8a6a5e', '#9a7768', '#775c53'][(R() * 3) | 0] : '#8b8079'; g.lineWidth = Math.max(1.7, w * (1 - i / n * 0.6)); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); x = u; y = v;
      a += (R() - 0.5) * 0.24 + (deep ? Math.sin(a) * 0.09 : 0); if (deep < 2 && i > 0) shoot(x, y, a + (i % 2 ? 1 : -1) * (0.5 + R() * 0.5), l * (deep ? 0.42 : 0.5) * (1 - i / n * 0.45), w * 0.5, deep + 1);
      if (deep > 1 && R() < 0.16) { g.fillStyle = ['#7f8a4a', '#8d7a4c', '#6f5a45'][(R() * 3) | 0]; g.beginPath(); g.ellipse(x, y, 2, 3.4, a, 0, 7); g.fill(); }
    }
  };
  shoot(256, 512, 0, 470, 9, 0);
}
export function surfaces(THREE, gfx, std, canvasTexture) {
  return { rock: std(gfx ? 'granite' : 'stone', { roughness: 0.95 }), board: std(gfx ? 'paint' : 'plaster', { roughness: 0.85 }), snow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), far: farMaterial(THREE, gfx, 'ankenes'), twig: new THREE.MeshStandardMaterial({ map: canvasTexture(THREE, 512, 512, twigs), vertexColors: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 1 }) };
}

export function dress(B, ground, { rng: R, roads, trenches, buildings, walls, props, trees, zones, pier, starts, endings, first }) {
  for (const m of ['far', 'snow']) B.whole.add(m); B.whole.add('twig'); B.flat.add('far'); B.wide.add('rock').add('board');
  const pick = (a) => a[(R() * a.length) | 0], dist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
  const roadGap = (x, z) => { let d = 99; for (const { w, pts } of roads) for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, ...pts[i - 1], ...pts[i]) - w); return d; };
  const people = [...starts, ...endings, first], taken = [], free = (x, z, r) => roadGap(x, z) > r + 0.5 && !trenches.some((t) => dist(t.r, x, z) < r + 0.8) && !buildings.some((b) => dist(b.r, x, z) < r + 1.6)
    && !walls.some((w) => segDist(x, z, w[1], w[2], w[3], w[4]) < r + 1.2) && !props.some((p) => Math.hypot(p[1] - x, p[2] - z) < r + 2) && !trees.some((t) => Math.hypot(t[1] - x, t[2] - z) < r + 1) && !people.some((p) => Math.hypot(p[0] - x, p[1] - z) < r + 1.3)
    && !taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + r + 0.9);

  // ---- rock, with snow left on top of the big ones ----
  const rock = rocks(B, ground, R, ROCK, 0.75);
  let made = 0;
  for (let i = 0; i < 3000 && made < 230; i++) {
    const x = -146 + R() * 292, z = -78 + R() * 224, big = R(), r = big < 0.5 ? 0.8 + R() * 0.6 : big < 0.88 ? 1.4 + R() * 0.9 : 2.4 + R() * 1.5;
    if (fbm(x / 26 + 15, z / 26 + 4, 0, 2) < 0.46 + 0.1 * R() || !free(x, z, r) || (r > 2 && zones.some((o) => Math.hypot(o.x - x, o.z - z) < 7))) continue;
    taken.push([x, z, r]); made++; const h = r < 1.4 ? 0.7 + R() * 0.5 : 0.8 * r + R() * 0.7; rock(x, z, r, h, true, r > 1.2 && z > 0 ? SNOW : 0); if (r > 1.6 && z > 0) R();
  }
  for (const [x, z, r] of taken.slice(0, 100)) for (let k = 0; k < 2; k++) { const a = R() * 6.28, d = r + 0.3 + R() * 1.4; rock(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.18 + R() * 0.3, 0.12 + R() * 0.25, false); }
  for (let i = 0; i < 260; i++) { const x = -146 + R() * 292, z = -107 + R() * 8; if (Math.abs(x - pier.x) < 3.4 || buildings.some((b) => dist(b.r, x, z) < 1)) continue; rock(x, z, 0.2 + R() * 0.45, 0.12 + R() * 0.3, false); } // stones of the beach

  // ---- mountain birches: small, crooked, several stems, still without leaves ----
  function birch(x, z, h) {
    const y = ground(x, z) - 0.15, stems = 1 + (R() * 2.4 | 0);
    for (let s = 0; s < stems; s++) {
      const turn = R() * 6.28, lean = stems > 1 ? 0.12 + R() * 0.22 : (R() - 0.5) * 0.16, tall = h * (0.7 + R() * 0.3), r = 0.045 + tall * 0.013, hex = pick(BIRCH), sx = Math.sin(turn) * Math.sin(lean), sz = Math.cos(turn) * Math.sin(lean), up = Math.cos(lean);
      B.at(x, y, z, turn, lean).cyl('board', 0, 0, 0, r, r * 0.45, tall, hex, { seg: 6, uv: 1.4, caps: false });
      const T = rng((x * 31 + z * 77 + s) | 0); for (let k = 0; k < 70; k++) R(); // the places of everything after this stay as they were
      for (let k = 0; k < 11; k++) { // boughs with their twigs, each a picture on a card
        const q = tall * (k < 9 ? 0.26 + 0.6 * (k + T()) / 9 : 0.72), a = k * 2.4 + T(), bend = k < 9 ? 0.35 + T() * 0.5 : 0.06, l = k < 9 ? (tall - q * 0.72) * (0.6 + T() * 0.4) : tall * 0.42, w = l * 0.4;
        B.at(x + sx * q, y + up * q, z + sz * q, a, bend).quad('twig', [[-w, -0.04, 0], [w, -0.04, 0], [w, l, 0], [-w, l, 0]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
    B.home(); B.solid(x - 0.14, y, z - 0.14, x + 0.14, y + h * 0.8, z + 0.14, 'wood');
  }
  let grown = 0; for (let i = 0; i < 4000 && grown < 150; i++) {
    const x = -146 + R() * 292, z = -74 + R() * 150, thick = smooth(66, 30, z) * smooth(-74, -20, z); if (fbm(x / 22 + 50, z / 22 + 30, 0, 2) < 0.6 - 0.2 * thick || R() > 0.25 + thick || !free(x, z, 0.4) || zones.some((o) => Math.hypot(o.x - x, o.z - z) < 5)) continue;
    taken.push([x, z, 0.9]); grown++; birch(x, z, 2.2 + R() * 2.6);
  }

  // ---- the pier, on posts out into the fjord. Only its first metres can be walked on ----
  { const { x, from, to, y, w } = pier;
    for (let z = from; z > to; z -= 0.34) B.box('wood', x - w, y - 0.07, z - 0.31, x + w, y, z, [0xa59a8b, 0x948a7c, 0xb0a596][(R() * 3) | 0], { uv: 2, turn: true });
    for (let z = from - 1; z > to; z -= 3.4) for (const s of [-1, 1]) { B.cyl('wood', x + s * (w - 0.1), y - 5, z, 0.15, 0.14, 5.7, TIMBER, { seg: 8, uv: 1.6 }); if (s > 0) B.box('wood', x - w, y - 0.32, z - 0.09, x + w, y - 0.08, z + 0.09, TIMBER, { uv: 2 }); }
    B.solid(x - w, y - 1.2, -109, x + w, y, from, 'wood', true); }
  // Boats: some pulled up on the beach, two on the water by the pier
  function boat(x, z, turn, y, hex, tilt = 0) {
    const n = 10, L = 2.6, at = (i, k) => { const t = i / n * 2 - 1, wide = 0.82 * (1 - Math.abs(t) ** 2.6), sheer = 0.18 * t * t; return [[-wide, 0.62 + sheer, t * L], [-wide * 0.72, 0.2, t * L * 0.95], [0, 0.02 + 0.3 * Math.abs(t) ** 4, t * L * 0.92], [wide * 0.72, 0.2, t * L * 0.95], [wide, 0.62 + sheer, t * L]][k]; };
    B.at(x, y, z, turn, 0, tilt); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const q = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)], uv = [[0, 0], [0.4, 0], [0.4, 0.6], [0, 0.6]]; B.quad('board', q, uv, hex, 0.9); B.quad('board', [q[3], q[2], q[1], q[0]], uv, 0x8a7a64, 0.8); }
    for (const t of [-1.1, 0, 1.1]) B.box('wood', -0.68, 0.4, t - 0.12, 0.68, 0.44, t + 0.12, 0xa08e74, { uv: 1.4 }); B.home();
  }
  for (const [x, z, a, hex] of [[-8, -100.5, 0.3, 0xe6e1d4], [-14, -101.5, -0.2, 0x54707a], [30, -102, 0.15, 0xe6e1d4], [62, -101, -0.4, 0x9a4a3a], [-60, -100, 0.5, 0xd9c48c], [-92, -101, 0.1, 0xe6e1d4], [104, -101, 0.4, 0x54707a]]) { const y = ground(x, z) - 0.05; boat(x, z, a, y, hex, (R() < 0.5 ? -1 : 1) * 0.16); B.solid(x - 0.9, y, z - 2.2, x + 0.9, y + 0.7, z + 2.2, 'wood', true); }
  boat(15.4, -118, 0.05, -1.12, 0xe6e1d4); boat(8.5, -123, -0.1, -1.12, 0x54707a); boat(-30, -134, 1.3, -1.12, 0xe6e1d4); boat(52, -140, 0.7, -1.12, 0x9a4a3a);
  // Racks where cod hangs to dry: poles in the shape of an A with rails between them
  for (const [x, z, n] of [[-76, -90, 4], [72, -98, 3], [112, -92, 4]]) {
    for (let i = 0; i <= n; i++) { const px = x + i * 2.4, y = ground(px, z); for (const s of [-1, 1]) B.at(px, y - 0.1, z + s * 1.3, 0, -s * 0.42).cyl('wood', 0, 0, 0, 0.06, 0.05, 3.3, TIMBER, { seg: 6, uv: 1.5 }); }
    B.home(); const y = ground(x + n * 1.2, z); for (const [d, h] of [[-0.72, 1.5], [0.72, 1.5], [-0.35, 2.3], [0.35, 2.3], [0, 2.95]]) { B.cyl('wood', x - 0.4, y + h, z + d, 0.04, 0.04, n * 2.4 + 0.8, TIMBER, { axis: 'x', seg: 6, uv: 1.5 }); for (let f = 0.4; f < n * 2.4; f += 0.34) if (R() < 0.75) B.box('cloth', x + f - 0.03, y + h - 0.55, z + d - 0.07, x + f + 0.03, y + h - 0.03, z + d + 0.07, pick([0xb7a98b, 0xa09378, 0xc6b999]), { uv: 1 }); }
    for (let i = 0; i <= n; i++) B.solid(x + i * 2.4 - 0.15, y - 0.2, z - 1.2, x + i * 2.4 + 0.15, y + 2.6, z + 1.2, 'wood');
  }
  // A flag pole by the church
  { const x = -30.5, z = -39, y = ground(x, z); B.cyl('wood', x, y - 0.2, z, 0.08, 0.05, 10, 0xe9e4da, { seg: 8 }); B.solid(x - 0.12, y, z - 0.12, x + 0.12, y + 8, z + 0.12, 'wood');
    for (const [t0, t1, hex] of [[0, 0.5, 0xb3202c], [0.5, 1, 0xf1eee6]]) for (let i = 0; i < 6; i++) { const w = (k) => Math.sin(k * 1.3) * 0.16 * (k / 6), p = (k, t) => [x + 0.06 + k * 0.5, y + 7.7 + t * 1.9 - k * 0.05, z + w(k)], q = [p(i, t0), p(i + 1, t0), p(i + 1, t1), p(i, t1)]; B.quad('flag', q, [[0, 0], [1, 0], [1, 1], [0, 1]], hex); B.quad('flag', [q[1], q[0], q[3], q[2]], [[0, 0], [1, 0], [1, 1], [0, 1]], hex); } }

  // ---- Narvik across the water: wooden houses up the hill, the ore quay, and burnt gaps between them ----
  for (let i = 0; i < 74; i++) {
    const x = -140 + R() * 280, z = -201 - R() * 21, y = ground(x, z) - 0.3, w = 2.4 + R() * 2, d = 2.2 + R() * 1.2, h = 2.6 + (R() < 0.4 ? 2.4 : 0), burnt = R() < 0.18, hex = burnt ? 0x2c2826 : pick([0xefebe0, 0xe2d9c4, 0xa14a37, 0xc69a4e, 0xd8d6cf, 0x8a9aa0]);
    if (burnt) { B.box('brick', x - 0.5, y, z - 0.5, x + 0.5, y + 4.6, z + 0.5, 0x9a8f88, { uv: 2 }).box('board', x - w, y, z - d, x + w, y + 0.8, z + d, hex, { uv: 2, skip: 'B' }); continue; }
    B.box('board', x - w, y, z - d, x + w, y + h, z + d, hex, { uv: 2, skip: 'BNT' }); const top = y + h + d * 0.8, e = 0.3;
    for (const s of [1, -1]) { const q = [[x - s * (w + e), y + h - 0.2, z + s * (d + e)], [x + s * (w + e), y + h - 0.2, z + s * (d + e)], [x + s * (w + e), top, z], [x - s * (w + e), top, z]]; B.quad('stone', q, [[0, 0], [3, 0], [3, 1.4], [0, 1.4]], 0x5f656c); }
    for (const s of [1, -1]) B.quad('board', [[x + s * w, y + h, z + s * d], [x + s * w, y + h, z - s * d], [x + s * w, top, z]], [[0, 0], [1, 0], [0.5, 1]], hex, 1, true);
    for (let a = -w + 0.8; a < w - 0.4; a += 1.3) for (let f = 0.9; f < h; f += 2.4) B.box('wood', x + a, y + f, z + d, x + a + 0.6, y + f + 1, z + d + 0.03, 0x20262a, { uv: 3, skip: 'BNT' });
  }
  B.box('wood', 58, 2.5, -196, 62, 3.4, -166, 0x6d655c, { uv: 2 }); for (let z = -194; z < -166; z += 3) for (const x of [58.4, 61.6]) B.cyl('wood', x, -5, z, 0.2, 0.2, 7.6, 0x5a534b, { seg: 6, uv: 2 }); // the ore quay

  // ---- the mountains round the fjord, white above ----
  panorama(B, { from: -1.5, to: 17, eye: 22 });
}
