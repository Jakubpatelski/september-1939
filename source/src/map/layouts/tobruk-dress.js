// Scenery that only Tobruk has: pale stones, camel thorn, tents under nets, petrol cans and drums, telegraph poles, the concrete of the old strongpoint, the cairn on Medauar.
import { fbm, noise, segDist } from '../util.js';
import { rocks, mountains } from './stone.js';
import { wire } from './parts.js';

const STONE = [0xe8d3ab, 0xd6bf96, 0xf2e2c0, 0xc4ab80], CONCRETE = 0xc9bda6, POLE = 0x6f5b47, CANVAS = [0xb59a68, 0xa98f60, 0xc2a877], THORN = [0x7a6f48, 0x8a7a50, 0x66603f];

export function surfaces(THREE, gfx, std) {
  return { rock: std(gfx ? 'granite' : 'stone', { roughness: 0.97 }), wall: std(gfx ? 'facade' : 'plaster'), tent: std(gfx ? 'cloth' : 'plaster', { roughness: 1, side: THREE.DoubleSide }), far: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }), thorn: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }) };
}

export function dress(B, ground, { rng: R, roads, trenches, buildings, walls, props, trees, vehicles, wires, ditch, zones, starts, endings, first }) {
  B.whole.add('far'); B.flat.add('far').add('thorn'); B.wide.add('rock').add('wall').add('tent');
  const pick = (a) => a[(R() * a.length) | 0], dist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
  const roadGap = (x, z) => { let d = 99; for (const { w, pts } of roads) for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, ...pts[i - 1], ...pts[i]) - w); return d; };
  const people = [...starts, ...endings, first], taken = [], free = (x, z, r) => roadGap(x, z) > r + 0.5 && !trenches.some((t) => dist(t.r, x, z) < r + 0.8) && !buildings.some((b) => dist(b.r, x, z) < r + 1.6) && Math.abs(z - ditch.z) > ditch.half + r
    && !walls.some((w) => segDist(x, z, w[1], w[2], w[3], w[4]) < r + 1.2) && !props.some((p) => Math.hypot(p[1] - x, p[2] - z) < r + 2) && !vehicles.some((v) => Math.hypot(v[1] - x, v[2] - z) < r + 4) && !trees.some((t) => Math.hypot(t[1] - x, t[2] - z) < r + 1.4)
    && !wires.some((w) => x > w[0] - r - 0.6 && x < w[1] + r + 0.6 && Math.abs(z - w[2]) < r + 1.4) && !people.some((p) => Math.hypot(p[0] - x, p[1] - z) < r + 1.3) && !taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + r + 0.9);

  // ---- stones: many small ones, few that a man can kneel behind ----
  const rock = rocks(B, ground, R, STONE, 0.6); let made = 0;
  for (let i = 0; i < 3000 && made < 190; i++) {
    const x = -146 + R() * 292, z = -146 + R() * 292, big = R(), r = big < 0.6 ? 0.8 + R() * 0.6 : big < 0.93 ? 1.3 + R() * 0.8 : 2.2 + R() * 1;
    if (fbm(x / 24 + 45, z / 24 + 14, 0, 2) < 0.46 + 0.1 * R() || !free(x, z, r) || zones.some((o) => Math.hypot(o.x - x, o.z - z) < (r > 2 ? 7 : 3.5))) continue;
    taken.push([x, z, r]); made++; rock(x, z, r, r < 1.4 ? 0.7 + R() * 0.35 : 0.6 * r + R() * 0.4);
  }
  for (let i = 0; i < 620; i++) { const x = -146 + R() * 292, z = -146 + R() * 292; if (fbm(x / 13 + 5, z / 13 + 44, 0, 2) < 0.5 || roadGap(x, z) < 0.4) continue; rock(x, z, 0.12 + R() * R() * 0.4, 0.08 + R() * 0.2, false); }
  for (let i = 0; i < 420; i++) { const a = R() * 6.28, d = 17 * Math.sqrt(R()), x = zones[1].x + Math.cos(a) * d, z = zones[1].z + Math.sin(a) * d, s = 0.06 + R() * R() * 0.3; B.at(x, ground(x, z) + s * 0.15, z, R() * 3, R() - 0.5, R() - 0.5).box('rock', -s, -s * 0.5, -s * 0.7, s, s * 0.5, s * 0.7, pick([0xffffff, 0xfff8ea, 0xf4ead6]), { uv: 1.4, skip: 'B' }); } B.home(); // the white stone that gave the knoll its name
  // Camel thorn: low, dry, thin as wire
  for (let i = 0, n = 0; i < 2600 && n < 620; i++) {
    const x = -148 + R() * 296, z = -148 + R() * 296; if (fbm(x / 19 + 8, z / 19 + 70, 0, 2) < 0.48 || roadGap(x, z) < 0.6 || taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] * 0.8) || trenches.some((t) => dist(t.r, x, z) < 0.5) || buildings.some((b) => dist(b.r, x, z) < 0.5)) continue; n++;
    const y = ground(x, z) - 0.03, size = 0.28 + R() * 0.4, hex = pick(THORN); for (let k = 0; k < 20; k++) { const a = R() * 6.28, l = size * (0.6 + R() * 0.7), up = l * (0.4 + R() * 0.6), c = Math.cos(a), s = Math.sin(a), w = 0.005 + size * 0.008; B.quad('thorn', [[x - s * w, y, z + c * w], [x + s * w, y, z - c * w], [x + c * l, y + up, z + s * l]], [[0, 0], [1, 0], [0, 1]], hex, 0.6, true); const m = 0.55; B.quad('thorn', [[x + c * l * m, y + up * m, z + s * l * m], [x + c * l * m + s * w * 1.5, y + up * m + 0.02, z + s * l * m - c * w * 1.5], [x + c * l * 0.8 - s * l * 0.4, y + up * 1.1, z + s * l * 0.8 + c * l * 0.4]], [[0, 0], [1, 0], [0, 1]], hex, 0.8, true); }
  }

  for (const [a, b, z] of wires) wire(B, ground, R, a, b, z);

  // ---- tents: some behind the Polish start, some Italian behind the hill ----
  function tent(x, z, turn, w = 1.5, l = 2.1, h = 1.7) {
    const y = ground(x, z) - 0.05, hex = pick(CANVAS); B.at(x, y, z, turn);
    for (const s of [1, -1]) { const q = [[s * w, 0, s * l], [s * w, 0, -s * l], [0, h, -s * l], [0, h, s * l]]; B.quad('tent', q, [[0, 0], [2.4, 0], [2.4, 1.4], [0, 1.4]], hex, 0.8); }
    for (const s of [1, -1]) B.quad('tent', s > 0 ? [[-w, 0, l], [-0.25, 0, l], [0, h, l]] : [[w, 0, -l], [-w, 0, -l], [0, h, -l]], [[0, 0], [1, 0], [0.5, 1]], hex, 0.7, true);
    for (const s of [1, -1]) B.cyl('wood', 0, 0, s * (l + 0.03), 0.035, 0.03, h + 0.12, POLE, { seg: 5 }); B.home();
    const c = Math.abs(Math.cos(turn)), n = Math.abs(Math.sin(turn)); B.solid(x - w * c - l * n, y, z - w * n - l * c, x + w * c + l * n, y + 1.1, z + w * n + l * c, 'wood', true);
  }
  for (const [x, z, a] of [[-46, 126, 0.2], [-52, 134, 0.1], [-60, 128, -0.2], [62, 128, 0.3], [70, 134, 0.1], [-46, -116, 1.7], [-54, -122, 1.5], [46, -118, 1.4], [54, -124, 1.8], [-28, 138, 0.1]]) tent(x, z, a);
  // Drums and petrol cans, and a heap of empty shell cases
  for (const [x, z, n] of [[-42, 134, 5], [56, 132, 6], [-40, -112, 5], [40, -112, 6], [30, -40, 4], [-30, 78, 3], [38, -4, 3], [-34, -36, 4], [46, 64, 3]]) for (let k = 0; k < n; k++) {
    const px = x + (R() - 0.5) * 3, pz = z + (R() - 0.5) * 2.4, y = ground(px, pz); if (!free(px, pz, 0.3)) continue; taken.push([px, pz, 0.4]); const hex = pick([0x6d6a4c, 0x7d5a3c, 0x59604a, 0xa08c5c]);
    if (R() < 0.35) { B.at(px, y + 0.29, pz, R() * 6.28).cyl('metal', -0.44, 0, 0, 0.29, 0.29, 0.88, hex, { axis: 'x', seg: 14, uv: 1.4 }); B.home(); B.solid(px - 0.4, y, pz - 0.4, px + 0.4, y + 0.56, pz + 0.4, 'metal', true); }
    else { B.cyl('metal', px, y - 0.03, pz, 0.29, 0.29, 0.88, hex, { seg: 14, uv: 1.4 }); for (const q of [0.28, 0.56]) B.cyl('metal', px, y + q, pz, 0.305, 0.305, 0.03, hex, { seg: 14, uv: 1.4 }); B.solid(px - 0.27, y, pz - 0.27, px + 0.27, y + 0.86, pz + 0.27, 'metal', true); }
  }
  // Telegraph poles beside the track, some leaning, the wire torn
  for (let z = 142, i = 0; z > -146; z -= 24, i++) {
    const pts = roads[0].pts; let k = 1; while (k < pts.length - 1 && pts[k][1] > z) k++; const [a, b] = [pts[k - 1], pts[k]], x = a[0] + (b[0] - a[0]) * (a[1] - z) / (a[1] - b[1]) - 4.4; if (!free(x, z, 0.1) || Math.abs(z - ditch.z) < 6) continue; const y = ground(x, z), lean = (noise(i * 3.7, 2) - 0.5) * 0.36;
    B.at(x, y - 0.3, z, i, lean).cyl('wood', 0, 0, 0, 0.11, 0.08, 6.4, POLE, { seg: 7, uv: 1.6 }).box('wood', -0.75, 5.7, -0.05, 0.75, 5.82, 0.05, POLE, { uv: 2, turn: true }); for (const s of [-0.62, 0.62]) B.cyl('paint', s, 5.82, 0, 0.035, 0.03, 0.13, 0xdedace, { seg: 6 }); B.home(); B.solid(x - 0.13, y, z - 0.13, x + 0.13, y + 5, z + 0.13, 'wood');
    if (i % 2 === 0) for (let s = 0; s < 5; s++) { const p = (t) => [x + 0.6 + t * 2.6, y + 5.5 * (1 - t) ** 2.2 + 0.05, z - t * 1.8]; const u = p(s / 5), v = p((s + 1) / 5); B.quad('paint', [[u[0], u[1], u[2]], [v[0], v[1], v[2]], [v[0], v[1] + 0.02, v[2]], [u[0], u[1] + 0.02, u[2]]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x2c2a28); B.quad('paint', [[v[0], v[1], v[2]], [u[0], u[1], u[2]], [u[0], u[1] + 0.02, u[2]], [v[0], v[1] + 0.02, v[2]]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x2c2a28); }
  }
  // The strongpoint of 1940: rings of concrete let into the ground, with round openings for machine guns
  for (const [x, z] of [[-30, -28], [2, -36], [-12, -56]]) {
    const y = ground(x, z), n = 14, r = 1.5; for (let i = 0; i < n; i++) { if (i === 3) continue; const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, P = (t, q, h) => [x + Math.cos(t) * q, y + h, z + Math.sin(t) * q], uv = [[0, 0], [0.5, 0], [0.5, 0.4], [0, 0.4]]; B.quad('wall', [P(b, r + 0.45, -0.3), P(a, r + 0.45, -0.3), P(a, r + 0.3, 0.62), P(b, r + 0.3, 0.62)], uv, CONCRETE, 0.8); B.quad('wall', [P(a, r, -0.3), P(b, r, -0.3), P(b, r, 0.62), P(a, r, 0.62)], uv, CONCRETE, 0.55); B.quad('wall', [P(b, r + 0.3, 0.62), P(a, r + 0.3, 0.62), P(a, r, 0.62), P(b, r, 0.62)], uv, CONCRETE); }
    for (const [x0, z0, x1, z1] of [[-1.9, -1.9, -1.2, 1.9], [1.2, -1.9, 1.9, 0.4], [-1.2, -1.9, 1.2, -1.3], [-1.2, 1.3, 0.2, 1.9]]) B.solid(x + x0, y - 0.3, z + z0, x + x1, y + 0.62, z + z1, 'stone', true);
  }
  // The cairn on the top of Medauar with a pole for the flag
  { const x = 11, z = -96, y = ground(x, z); for (let i = 0; i < 46; i++) { const h = R(), r = 1.5 * (1 - h) * Math.sqrt(R()), a = R() * 6.28, s = 0.2 + R() * 0.2; B.at(x + Math.cos(a) * r, y + h * 1.5, z + Math.sin(a) * r, R() * 3, R() - 0.5, R() - 0.5).box('rock', -s, -s * 0.6, -s * 0.8, s, s * 0.6, s * 0.8, pick(STONE), { uv: 1.2 }); } B.home(); B.solid(x - 0.9, y - 0.3, z - 0.9, x + 0.9, y + 1.2, z + 0.9, 'stone', true);
    B.cyl('wood', x, y, z, 0.06, 0.04, 7.4, 0x9a8a6c, { seg: 7 });
    for (const [t0, t1, hex] of [[0, 0.5, 0xb3202c], [0.5, 1, 0xf1eee6]]) for (let i = 0; i < 6; i++) { const w = (k) => Math.sin(k * 1.3) * 0.14 * (k / 6), p = (k, t) => [x + 0.05 + k * 0.42, y + 5.6 + t * 1.6 - k * 0.04, z + w(k)], q = [p(i, t0), p(i + 1, t0), p(i + 1, t1), p(i, t1)]; B.quad('flag', q, [[0, 0], [1, 0], [1, 1], [0, 1]], hex); B.quad('flag', [q[1], q[0], q[3], q[2]], [[0, 0], [1, 0], [1, 1], [0, 1]], hex); } }

  // ---- the edge of the desert plateau ----
  mountains(B, { rings: [[2, 520, [0.28, 0.26, 0.32]], [1, 440, [0.24, 0.215, 0.24]]], high: [5, 9, 15], haze: [0.35, 0.33, 0.38], sun: 1.1 });
}
