// Scenery that only Wizna has: the bunkers, the blown bridge, the village across the river, and the bunker nobody had time to finish.
import { wire } from './parts.js';

const CONCRETE = 0x9c9a92, RAW = 0xaaa79d, STEEL = 0x4a504d, DARK = 0x0c0c0b, RUST = 0x6d4a35, TIMBER = 0x6c5a47, BOARD = 0x8b7355;
const T = 1.25, H = 2.5, TOP = 3.7;                        // walls, ceiling and roof of a bunker
const SLIT = { y0: 1.05, y1: 1.75, inner: 1.5, outer: 2.6 }; // openings to fire from, wider on the outside

export function dress(B, ground, { rng: R, flag, windows, sacks, bunkers, pit }) {
  for (const b of bunkers) { B.lift = b.y; bunker(b); B.lift = 0; }

  function block(x0, y0, z0, x1, y1, z1, o = {}) {
    if (x1 - x0 < 0.02 || y1 - y0 < 0.02 || z1 - z0 < 0.02) return;
    B.box('plaster', x0, y0, z0, x1, y1, z1, CONCRETE, { uv: 3.4, skip: y0 <= 0 ? 'B' : '', shade: y0 <= 0 ? 0.72 : 1, ...o }); B.solid(x0, y0, z0, x1, y1, z1, 'stone');
  }
  // One wall in two layers, so that the openings narrow towards the inside. slits and door are centres along the wall.
  function side([x0, z0, x1, z1], s, slits, door) {
    const alongX = s === 'S' || s === 'N', a0 = alongX ? x0 : z0 + T, a1 = alongX ? x1 : z1 - T, face = { S: z1, N: z0, E: x1, W: x0 }[s], out = s === 'S' || s === 'E' ? 1 : -1;
    for (const [d0, d1, w, lift] of [[0, T / 2, SLIT.outer, 0.12], [T / 2, T, SLIT.inner, 0]]) {
      const p = face - out * d0, q = face - out * d1, lo = Math.min(p, q), hi = Math.max(p, q);
      const piece = (a, b, y0, y1) => (alongX ? block(a, y0, lo, b, y1, hi) : block(lo, y0, a, hi, y1, b));
      let a = a0;
      for (const [c, half, y0, y1] of [...slits.map((c) => [c, w / 2, SLIT.y0 - lift, SLIT.y1 + lift]), ...(door ? [[door, 0.8, 0, 2.15]] : [])].sort((m, n) => m[0] - n[0])) {
        piece(a, c - half, 0, H); piece(c - half, c + half, 0, y0); piece(c - half, c + half, y1, H); a = c + half;
      }
      piece(a, a1, 0, H);
    }
    for (const c of slits) { const d = face - out * (T + 0.55); windows.push({ x: alongX ? c : d, z: alongX ? d : c, dx: alongX ? 0 : out, dz: alongX ? out : 0 }); }
  }
  function bunker(b) {
    const [x0, z0, x1, z1] = b.r, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (const s of 'SNEW') side(b.r, s, !b.slits.includes(s) ? [] : s === 'S' ? [x0 + 3, x0 + 7] : [cz + 0.5], b.door[0] === s ? b.door[1] : 0);
    block(x0, H, z0, x1, TOP, z1); B.box('plaster', x0 - 0.18, TOP - 0.45, z0 - 0.18, x1 + 0.18, TOP + 0.06, z1 + 0.18, RAW, { uv: 3.4 });
    B.box('dirt', x0 + T, -0.05, z0 + T, x1 - T, 0.03, z1 - T, 0xa39c90, { uv: 2, skip: 'BNSEW' });
    // Marks of the boards the concrete was poured between
    for (const y of [0.6, 1.95, 2.55, 3.1]) for (const [a, c, d, e] of [[x0, z1, x1, z1 + 0.012], [x1, z0, x1 + 0.012, z1], [x0 - 0.012, z0, x0, z1]]) if (y > SLIT.y1 || y < SLIT.y0 - 0.2) B.box('plaster', a, y, c, d, y + 0.03, e, 0x7b7971, { uv: 3 });
    // Steel door, standing open
    { const [, c] = b.door; B.box('metal', c + 0.8, 0.04, z0 - 1.45, c + 0.87, 2.1, z0 - 0.02, STEEL, { uv: 2 }); for (const y of [0.35, 1.7]) B.box('metal', c + 0.74, y, z0 - 1.4, c + 0.8, y + 0.08, z0 - 0.05, 0x343836); B.solid(c + 0.78, 0, z0 - 1.45, c + 0.9, 2.1, z0, 'metal'); }
    // Armoured dome with observation slits
    if (b.cupola) {
      const [x, z] = b.cupola, prof = [[1.05, 0], [1.05, 0.55], [0.92, 0.85], [0.62, 1.08], [0.02, 1.18]];
      B.cyl('plaster', x, TOP, z, 1.5, 1.25, 0.22, RAW, { seg: 16, uv: 3 });
      for (let i = 0; i < 4; i++) B.cyl('metal', x, TOP + 0.15 + prof[i][1], z, prof[i][0], prof[i + 1][0], prof[i + 1][1] - prof[i][1], STEEL, { seg: 18, caps: false, uv: 2.4 });
      for (let i = 0; i < 6; i++) { const a = i * 1.0472; B.at(x, TOP + 0.52, z, a).box('metal', -0.17, -0.05, 1.0, 0.17, 0.05, 1.062, DARK); } B.home();
      B.solid(x - 0.95, TOP, z - 0.95, x + 0.95, TOP + 1.2, z + 0.95, 'metal');
    }
    // Inside: ammunition, a bench and bunks
    B.box('wood', x0 + T, 0, z0 + T + 0.1, x0 + T + 0.85, 0.5, z0 + T + 2, BOARD, { uv: 1.4 }).box('cloth', x0 + T + 0.04, 0.5, z0 + T + 0.14, x0 + T + 0.8, 0.6, z0 + T + 1.96, 0x6e6a55); B.solid(x0 + T, 0, z0 + T + 0.1, x0 + T + 0.85, 0.6, z0 + T + 2, 'wood');
    for (const [q, w, y] of [[0, 0.55, 0], [0.62, 0.55, 0], [0.3, 0.5, 0.42]]) B.box('wood', x1 - T - 0.7, y, z0 + T + 0.15 + q, x1 - T - 0.05, y + 0.4, z0 + T + 0.15 + q + w, 0x6b7056, { uv: 1.1 }); B.solid(x1 - T - 0.7, 0, z0 + T + 0.15, x1 - T - 0.05, 0.8, z0 + T + 1.35, 'wood');
    B.box('wood', cx - 0.55, 0.62, cz - 0.6, cx + 0.55, 0.7, cz + 0.2, BOARD, { uv: 1.2 }); for (const [a, c] of [[-0.48, -0.53], [0.42, -0.53], [-0.48, 0.07], [0.42, 0.07]]) B.box('wood', cx + a, 0, cz + c, cx + a + 0.07, 0.62, cz + c + 0.07, TIMBER); B.solid(cx - 0.55, 0, cz - 0.6, cx + 0.55, 0.7, cz + 0.2, 'wood');
    // Sods and sandbags along the front edge of the roof, against being seen from the air
    for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.56) if (R() < 0.8) sacks.push([x, b.y + TOP + 0.13, z1 - 0.25 - R() * 0.2, (R() - 0.5) * 0.4, 0.95 + R() * 0.15]);
    if (b.flag) { B.cyl('wood', x0 + 1.4, TOP, z1 - 1.6, 0.05, 0.035, 4.2, 0xd9d2bf, { seg: 7 }); flagOn(x0 + 1.44, TOP + 3, z1 - 1.6); }
  }
  // White and red, streaming along +x.
  function flagOn(x, y, z) {
    for (const [t0, t1, hex] of [[0, 0.5, 0xb3202c], [0.5, 1, 0xf1eee6]]) for (let i = 0; i < 5; i++) {
      const w = (k) => Math.sin(k * 1.4) * 0.09 * (k / 5), p = (k, t) => [x + k * 0.34, y + t * 1.05 - k * 0.03, z + w(k)], q = [p(i, t0), p(i + 1, t0), p(i + 1, t1), p(i, t1)];
      B.quad('cloth', q, [[0, 0], [1, 0], [1, 1], [0, 1]], hex); B.quad('cloth', [q[1], q[0], q[3], q[2]], [[0, 0], [1, 0], [1, 1], [0, 1]], hex);
    }
  }

  // A bunker that was still being built: walls to chest height, shuttering, steel rods.
  {
    const [x0, z0, x1, z1] = pit.r; B.lift = pit.y;
    B.box('plaster', x0, -0.1, z0, x1, 0.06, z1, RAW, { uv: 3, skip: 'B' });
    for (const [a, c, d, e, h] of [[x0, z1 - T, x0 + 6, z1, 1.35], [x0 + 7.5, z1 - T, x1, z1, 1.1], [x0, z0 + 2, x0 + T, z1 - T, 1.3], [x1 - T, z0 + 3.5, x1, z1 - T, 0.95], [x0 + 3, z0, x1, z0 + T, 1.05]]) {
      B.box('plaster', a, 0, c, d, h, e, RAW, { uv: 3, skip: 'B', shade: 0.75 }); B.solid(a, 0, c, d, h, e, 'stone', true);
      const ax = d - a > e - c; for (let q = 0.3; q < (ax ? d - a : e - c); q += 0.45) for (const w of [0.25, T - 0.25]) { const x = ax ? a + q : a + w, z = ax ? c + w : c + q; B.at(x, h - 0.05, z, 0, (R() - 0.5) * 0.12, (R() - 0.5) * 0.12).cyl('metal', 0, 0, 0, 0.014, 0.014, 0.7 + R() * 0.5, RUST, { seg: 5, caps: false }); } B.home();
      if (ax) { for (let y = 0.05; y < h - 0.1; y += 0.24) B.box('wood', a - 0.1, y, e, d + 0.1, y + 0.22, e + 0.05, BOARD, { uv: 1.8, turn: true }); for (let q = a + 0.4; q < d; q += 1.4) B.box('wood', q, 0, e + 0.05, q + 0.1, h + 0.25, e + 0.13, TIMBER); }
    }
    for (let i = 0; i < 9; i++) B.at(x0 + 3 + R() * 4, 0.1 + i * 0.05, z0 + 4.5, (R() - 0.5) * 0.3).box('wood', -1.6, 0, -0.12, 1.6, 0.045, 0.12, BOARD, { uv: 1.8, turn: true }); B.home();
    B.lift = 0;
    const mx = x1 + 5, mz = z0 + 7, my = ground(mx, mz); // concrete mixer
    B.at(mx, my + 1.15, mz, 0.5, 0.6).cyl('metal', 0, -0.5, 0, 0.42, 0.62, 0.5, 0x7a6a3a, { seg: 14, inside: true }).cyl('metal', 0, 0, 0, 0.62, 0.36, 0.55, 0x7a6a3a, { seg: 14, inside: true, caps: false }).home();
    B.box('metal', mx - 0.7, my + 0.35, mz - 0.5, mx + 0.7, my + 0.47, mz + 0.5, 0x4b4334); for (const a of [-0.75, 0.67]) for (const c of [-0.4, 0.4]) B.cyl('metal', mx + a, my + 0.32, mz + c, 0.32, 0.32, 0.08, 0x3a3630, { axis: 'x', seg: 12 }); B.solid(mx - 0.75, my, mz - 0.6, mx + 0.75, my + 1.7, mz + 0.6, 'metal');
    for (const [x, z, r, h, hex] of [[x0 - 4, z0 + 4, 2.1, 1.15, 0xffffff], [x0 - 4.5, z0 + 8.5, 1.7, 0.9, 0xd8c39a]]) { const y = ground(x, z) - 0.1; B.cyl('gravel', x, y, z, r, 0.15, h, hex, { seg: 14, caps: false, uv: 1.8 }); B.solid(x - r * 0.62, y, z - r * 0.62, x + r * 0.62, y + h * 0.75, z + r * 0.62, 'dirt', true); }
  }

  // Barbed wire in front of each position, with gaps where the road and the paths go through.
  for (const [x0, x1, z] of [[-34, -8, 92.5], [10, 30, 91], [-80, -58, 91], [56, 80, 92], [-26, -8, 68], [42, 58, 64], [-46, -36, 58], [-8, 0, 47], [16, 30, 20], [36, 50, 17], [-28, -12, 14], [-42, -28, -24], [-14, -6, -25], [10, 24, -26], [-32, -10, -70], [16, 36, -71]]) wire(B, ground, R, x0, x1, z);

  // Wooden road bridge over the Narew, blown up on 7 September: both ends stand, the middle hangs in the water.
  const deckY = 1.55, W = 3.1, water = -1.6;
  const plank = (z, y, tilt = 0, skew = 0) => { B.at(0, y, z, skew, tilt).box('wood', -W, -0.09, 0, W, 0, 0.24, R() < 0.5 ? 0x7c6b57 : 0x6d5e4c, { uv: 1.8, turn: true, skip: 'B' }); };
  const trestle = (z, top) => { for (const x of [-2.5, -0.85, 0.85, 2.5]) B.cyl('bark', x, -6, z, 0.19, 0.17, top + 6 - R() * 0.2, 0x6b5a49, { seg: 8, uv: 1.2 }); B.box('wood', -W, top - 0.42, z - 0.15, W, top - 0.12, z + 0.15, TIMBER, { uv: 1.8, turn: true }); for (const s of [-1, 1]) B.at(0, (top + water) / 2 - 0.1, z + 0.2, 0, 0, s * 0.42).box('wood', -2.7, -0.09, 0, 2.7, 0.09, 0.08, TIMBER, { turn: true }); B.home(); };
  for (const [a, b] of [[97.4, 113], [147, 164]]) {
    for (let z = a; z < b; z += 0.27) { const ragged = Math.min(Math.abs(z - 113), Math.abs(z - 147)) < 1.6; if (ragged && R() < 0.55) continue; plank(z, deckY + (R() - 0.5) * 0.02, 0, ragged ? (R() - 0.5) * 0.4 : 0); } B.home();
    for (const x of [-2.6, -0.9, 0.9, 2.6]) B.box('wood', x - 0.12, deckY - 0.4, a, x + 0.12, deckY - 0.09, b, TIMBER, { uv: 1.8 });
    for (const s of [-1, 1]) { for (let z = a + 0.4; z < b - 1; z += 2.2) B.box('wood', s * W - 0.07, deckY - 0.3, z, s * W + 0.07, deckY + 1, z + 0.12, 0x8a7c68); for (const y of [0.5, 0.92]) B.box('wood', s * W - 0.04, deckY + y, a + 0.4, s * W + 0.04, deckY + y + 0.09, b - 1.4, 0x8a7c68); }
  }
  B.solid(-W, deckY - 0.4, 97.4, W, deckY, 113, 'wood'); for (const s of [-1, 1]) B.solid(s * W - 0.08, deckY, 98, s * W + 0.08, deckY + 1, 112, 'wood');
  for (const z of [104.5, 111.8, 148.5, 156]) trestle(z, deckY - 0.02);
  for (const [z, top] of [[118.6, -0.6], [125.5, -1.1], [134, -0.3], [141, 0.2]]) for (const x of [-2.5, -0.85, 0.85, 2.5]) { const h = top + R() * 1.1 - 0.4; B.at(x, -6, z, R() * 6, (R() - 0.5) * 0.12).cyl('bark', 0, 0, 0, 0.19, 0.16, 6 + h, 0x3b332b, { seg: 8, uv: 1.2 }); } B.home();
  for (const [z0, len, tilt] of [[112.6, 8.5, 0.36], [140, 7.6, -0.4]]) { // the spans that fell
    const y = tilt > 0 ? deckY - 0.2 : -2.0; B.at(0, y, z0, 0.03, tilt); for (const x of [-2.6, -0.9, 0.9, 2.6]) B.box('wood', x - 0.12, -0.4, 0, x + 0.12, -0.09, len, 0x4a3e33, { uv: 1.8 }); for (let z = 0; z < len; z += 0.27) if (R() < 0.72) B.box('wood', -W + R() * 0.8, -0.09, z, W - R() * 0.9, 0, z + 0.24, 0x5c4f42, { uv: 1.8, turn: true }); B.home();
  }
  for (const x of [-4.4, 4.4]) { const y = ground(x, 99) - 0.5; B.box('stone', x - 1.2, y, 97.6, x + 1.2, 1.9, 100.6, 0xb5ae9f, { uv: 2.4, skip: 'B' }); B.solid(x - 1.2, y, 97.6, x + 1.2, 1.9, 100.6, 'stone', true); }

  // Things the river carried to the bank: beams from the bridge.
  for (const [x, z, a] of [[-9, 103.4, 0.3], [-31, 104, -0.2], [28, 104.2, 0.15], [52, 103.6, -0.4], [-86, 103.8, 0.2]]) { const y = ground(x, z); B.at(x, y + 0.12, z, a).box('wood', -2.3, -0.14, -0.14, 2.3, 0.14, 0.14, 0x4b4036, { uv: 1.8, turn: true }).box('wood', -1.2, 0.05, -0.6, 1.9, 0.12, -0.34, 0x5c4f42, { uv: 1.8, turn: true }); } B.home();

  // Felled poplars: one blocks the raised road, the others were dragged aside.
  for (const [x, z, l] of [[-1.2, 86, 6.6], [-5, 35.5, 7], [-8, -14, 7], [17, -56, 7]]) {
    const y = ground(x, z), r = 0.34; B.cyl('bark', x - l / 2, y + r * 0.8, z, r, r * 0.6, l, 0x84745f, { axis: 'x', seg: 8, uv: 1.2 });
    for (let i = 0; i < 7; i++) B.at(x - l / 2 + l * (0.4 + i * 0.09), y + r, z, R() * 6, 0.5 + R() * 0.6).cyl('bark', 0, 0, 0, 0.06, 0.02, 1 + R() * 0.8, 0x7a6b5a, { seg: 5, caps: false });
    B.home(); B.solid(x - l / 2, y - 0.2, z - r, x + l / 2, y + 0.85, z + r, 'wood', true);
  }

  // Reeds at the far edge of the water. The plants near the player are not drawn this far away.
  for (let x = -146; x < 150; x += 0.8) {
    if (Math.abs(x - 38) < 7 || Math.sin(x * 0.11) + Math.sin(x * 0.27 + 2) < -0.35) continue;
    for (let i = 0; i < 7; i++) { const u = x + R() * 1.2, z = 158.2 + R() * 2.6, y = ground(u, z) - 0.2, h = 1.1 + R() * R() * 2.2, w = 0.07 + R() * 0.07, lean = (R() - 0.5) * 0.5; B.quad('hay', [[u + w, y, z], [u - w, y, z], [u - w * 0.4 + lean, y + h, z], [u + w * 0.4 + lean, y + h, z]], [[0, 0], [0.4, 0], [0.4, 1.4], [0, 1.4]], [0xa3ad62, 0x8b9850, 0xbdb56c][i % 3]); }
  }

  // The village of Wizna on the far bank: roofs and a church tower against the evening sky.
  const house = (x, z, w, l, h, turn, wallHex, roofMat = 'thatch') => {
    const y = ground(x, z) - 0.6; B.at(x, y, z, turn).box('plaster', -w / 2, 0, -l / 2, w / 2, h, l / 2, wallHex, { uv: 4, skip: 'B' });
    const k = h + w * 0.42, e = w / 2 + 0.5, f = l / 2 + 0.4; for (const s of [-1, 1]) { const q = [[s * e, h - 0.3, s * f], [s * e, h - 0.3, -s * f], [0, k, -s * f], [0, k, s * f]]; B.quad(roofMat, q, [[0, 0], [l / 2.4, 0], [l / 2.4, 2], [0, 2]]); }
    for (const s of [-1, 1]) B.quad('wood', s > 0 ? [[-w / 2, h, l / 2], [w / 2, h, l / 2], [0, k, l / 2]] : [[w / 2, h, -l / 2], [-w / 2, h, -l / 2], [0, k, -l / 2]], [[0, 0], [2, 0], [1, 1]], 0x6b5743, 1, true);
    for (const q of [-0.25, 0.25]) B.box('wood', q * w - 0.4, 1.1, -l / 2 - 0.03, q * w + 0.4, 2.1, -l / 2, 0x241f1a); B.home();
  };
  for (const [x, z, w, l, a, hex] of [[-104, 188, 8, 12, 0.3, 0xcfc6b2], [-86, 199, 8, 11, -0.2, 0xa88d6c], [-68, 190, 7, 11, 0.1, 0xd8d0bd], [-47, 199, 8, 12, 1.4, 0xb9a88c], [12, 194, 8, 12, 0.2, 0xcabfa8], [30, 206, 8, 11, -0.3, 0xa58b6b], [60, 192, 8, 12, 1.5, 0xd2c9b5], [82, 201, 7, 11, 0.2, 0xb3a184], [106, 190, 8, 12, -0.1, 0xc9bfa9], [-128, 200, 8, 11, 0.5, 0xb9a88c], [132, 199, 8, 12, 0.4, 0xa88d6c]]) house(x, z, w, l, 3.2, a, hex, l > 11 ? 'thatch' : 'tile');
  { // church
    const x = -18, z = 200, y = ground(x, z) - 0.6; B.at(x, y, z);
    B.box('brick', -5.5, 0, -7, 5.5, 8, 12, 0xd9c2b4, { uv: 2.4, skip: 'B' }).box('brick', -2.6, 0, -12, 2.6, 17, -7, 0xd9c2b4, { uv: 2.4, skip: 'B' });
    for (const s of [-1, 1]) B.quad('tile', [[s * 6.1, 7.7, s > 0 ? 12.4 : -7], [s * 6.1, 7.7, s > 0 ? -7 : 12.4], [0, 13.6, s > 0 ? -7 : 12.4], [0, 13.6, s > 0 ? 12.4 : -7]], [[0, 0], [7, 0], [7, 3], [0, 3]], 0xb0a49c);
    B.quad('brick', [[5.5, 8, -7], [-5.5, 8, -7], [0, 13.4, -7]], [[0, 0], [4, 0], [2, 2]], 0xd9c2b4, 1, true);
    const c = [[-2.9, 17, -6.7], [2.9, 17, -6.7], [2.9, 17, -12.3], [-2.9, 17, -12.3]]; for (let i = 0; i < 4; i++) B.quad('tile', [c[i], c[(i + 1) % 4], [0, 25, -9.5]], [[0, 0], [2, 0], [1, 3]], 0x7d7873, 1, true);
    B.box('metal', -0.05, 24.8, -9.55, 0.05, 27, -9.45, 0x222222).box('metal', -0.5, 26, -9.55, 0.5, 26.1, -9.45, 0x222222).box('wood', -0.7, 12, -12.05, 0.7, 14.4, -12, DARK); B.home();
  }
}
