// What stands and hangs in the rooms. Furniture with a collider keeps to free stretches of wall, away from doors, windows and
// the places in `keep`; everything else is only for the eye.
import { rng } from './util.js';

const T = 0.4, BEAM = 0x5b4632, PLANK = 0x8a7053, DARKWOOD = 0x53392a, IRON = 0x2f2e2c, LINEN = 0xcfc7b3, WOODS = [0x53392a, 0x6d4f35, 0x7b5c40, 0x44584f, 0x5a4a5a];
// Directions along the wall and into the room for someone looking at that wall from inside.
const IN = { N: [0, 1, 0], S: [3.14159, -1, 0], E: [-1.5708, 0, -1], W: [1.5708, 0, 1] };

export function createRooms(B, keep = []) {
  let R = rng(1409); const pick = (a) => a[(R() * a.length) | 0], Q = rng(613), pickQ = (a) => a[(Q() * a.length) | 0]; // Q: for what came later, so that the furniture stays where it was
  let place = null; // [x, z, turn] of the wall now worked on
  const go = (x, z, ry) => { place = [x, z, ry]; B.at(x, 0, z, ry); }, back = () => B.at(place[0], 0, place[1], place[2]);
  const world = (x, z) => { const c = Math.cos(place[2]), s = Math.sin(place[2]); return [place[0] + x * c + z * s, place[1] - x * s + z * c]; };
  const solid = (x0, z0, x1, z1, h, mat = 'wood', low = false) => { const a = world(x0, z0), b = world(x1, z1); B.solid(a[0], 0, a[1], b[0], h, b[1], mat, low); };
  const wood = (x0, y0, z0, x1, y1, z1, hex, o) => B.box('wood', x0, y0, z0, x1, y1, z1, hex, { uv: 1.3, ...o });
  const tilt = (x, y, z, ry, rx, rz, draw) => { const m = B.m.clone(); B.m.multiply(new B.THREE.Matrix4().makeRotationFromEuler(new B.THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)); draw(); B.m.copy(m); };

  function chair(hex) { for (const x of [-0.19, 0.15]) for (const z of [-0.19, 0.15]) wood(x, 0, z, x + 0.04, z < 0 ? 0.92 : 0.44, z + 0.04, hex, { skip: 'B' }); wood(-0.2, 0.43, -0.2, 0.2, 0.47, 0.2, hex); for (const y of [0.62, 0.82]) wood(-0.17, y, -0.185, 0.17, y + 0.08, -0.16, hex, { skip: 'EW' }); }
  function pots(x0, x1, y, z) { for (let x = x0; x < x1 - 0.08; x += 0.17 + R() * 0.1) { const r = 0.045 + R() * 0.03; if (R() < 0.8) B.cyl(R() < 0.4 ? 'metal' : 'plaster', x + r, y, z, r * 0.8, r, 0.07 + R() * 0.12, pick([0xd9d2bf, 0x7f93a3, 0x9b5b3c, 0xe5dfcf, 0x5f6b6a]), { seg: 6, caps: false, inside: true }); } }

  // Things of a given width that stand against the wall: [width, needed free height above, draw(x)]
  const HOME = [
    [1.1, (x) => { const c = pick(WOODS); wood(x, 0, 0.02, x + 1.1, 1.95, 0.56, c, { skip: 'NB' }); wood(x - 0.04, 1.95, 0, x + 1.14, 2.03, 0.62, c, { skip: 'N' }); for (const s of [0, 1]) wood(x + 0.06 + s * 0.5, 0.18, 0.56, x + 0.54 + s * 0.5, 1.85, 0.58, 0xd8c8b0, { uv: 0.9, skip: 'N' }); B.box('metal', x + 0.5, 0.95, 0.58, x + 0.53, 1.1, 0.61, 0xa08a55); solid(x, 0, x + 1.1, 0.58, 2); }], // wardrobe
    [2.05, (x) => { const c = pick(WOODS); wood(x, 0, 0.05, x + 0.07, 1.0, 0.98, c); wood(x + 1.95, 0, 0.05, x + 2.02, 0.75, 0.98, c); wood(x, 0.22, 0.9, x + 2, 0.42, 0.96, c); B.box('cloth', x + 0.07, 0.36, 0.07, x + 1.95, 0.56, 0.9, LINEN, { uv: 0.8 }); B.box('cloth', x + 0.6, 0.54, 0.05, x + 1.96, 0.62, 0.94, pick([0x7c4238, 0x46586b, 0x5e6b48]), { uv: 0.8 }); tilt(x + 0.32, 0.62, 0.48, 0.1, 0, 0.18, () => B.box('cloth', -0.2, -0.07, -0.32, 0.2, 0.08, 0.32, 0xe6dfce, { uv: 0.8 })); solid(x, 0, x + 2.02, 0.98, 0.7, 'wood', true); }], // bed
    [1.25, (x) => { const c = pick(WOODS); wood(x, 0, 0.02, x + 1.25, 0.88, 0.5, c, { skip: 'NB' }); wood(x - 0.03, 0.88, 0, x + 1.28, 0.92, 0.54, PLANK); for (const s of [0, 1]) wood(x + 0.05 + s * 0.6, 0.12, 0.5, x + 0.6 + s * 0.6, 0.8, 0.52, 0xd0bfa6, { uv: 0.8, skip: 'N' }); for (const e of [0, 1.19]) wood(x + e, 0.92, 0.02, x + e + 0.06, 1.95, 0.3, c); wood(x, 0.92, 0.01, x + 1.25, 1.95, 0.03, c, { skip: 'N' }); for (const y of [1.25, 1.6, 1.93]) { wood(x, y, 0.02, x + 1.25, y + 0.03, 0.3, c); if (y < 1.9) pots(x + 0.08, x + 1.15, y + 0.03, 0.16); } pots(x + 0.1, x + 1.1, 0.92, 0.25); solid(x, 0, x + 1.25, 0.52, 1.95); }], // dresser with crockery
    [1.05, (x) => { const c = pick([0x44584f, 0x7a4a3a, 0x46586b]); wood(x, 0, 0.05, x + 1.05, 0.5, 0.58, c, { uv: 1 }); wood(x - 0.02, 0.5, 0.03, x + 1.07, 0.58, 0.61, c); for (const e of [0.12, 0.88]) B.box('metal', x + e, 0, 0.58, x + e + 0.05, 0.58, 0.62, IRON); solid(x, 0, x + 1.05, 0.6, 0.58, 'wood', true); }], // painted chest
    [0.6, (x) => { tilt(x + 0.3, 0, 0.32, 0.1 + R() * 0.3, 0, 0, () => chair(pick(WOODS))); }],
    [0.7, (x) => { B.cyl('metal', x + 0.2, 0, 0.25, 0.13, 0.17, 0.3, 0x7d8381, { seg: 9, inside: true }); B.cyl('wood', x + 0.55, 0, 0.12, 0.012, 0.012, 1.4, PLANK, { seg: 5 }); B.cyl('hay', x + 0.55, 0, 0.12, 0.09, 0.03, 0.3, 0xd8c79a, { seg: 6 }); }], // bucket and broom
  ];
  const ARMY = [
    [2.0, (x) => { for (const e of [0, 1.92]) for (const z of [0.06, 0.86]) B.box('metal', x + e, 0, z, x + e + 0.05, 1.75, z + 0.05, IRON); for (const y of [0.4, 1.3]) { B.box('metal', x, y, 0.06, x + 1.97, y + 0.05, 0.91, IRON); B.box('cloth', x + 0.05, y + 0.05, 0.08, x + 1.92, y + 0.17, 0.88, LINEN, { uv: 0.8 }); B.box('cloth', x + 0.55, y + 0.13, 0.07, x + 1.93, y + 0.2, 0.9, 0x6a6a55, { uv: 0.8 }); B.box('cloth', x + 0.1, y + 0.17, 0.2, x + 0.42, y + 0.27, 0.76, 0xd9d2bf, { uv: 0.8 }); } solid(x, 0, x + 1.97, 0.92, 1.5); }], // bunk
    [1.3, (x) => { wood(x, 0, 0.02, x + 1.3, 0.12, 0.34, DARKWOOD); wood(x, 0.95, 0.02, x + 1.3, 1.05, 0.16, DARKWOOD); for (let k = 0; k < 6; k++) if (R() < 0.6) tilt(x + 0.14 + k * 0.2, 0.12, 0.26, 0, -0.16, 0, () => { wood(-0.025, 0, -0.03, 0.025, 0.72, 0.05, 0x7a5236, { skip: 'B' }); B.cyl('metal', 0, 0.7, 0.01, 0.012, 0.01, 0.45, 0x2b2c2e, { seg: 5 }); }); solid(x, 0, x + 1.3, 0.34, 1.1); }], // rifles
    [1.0, (x) => { for (const [a, y, w] of [[0, 0, 0.95], [0.08, 0.36, 0.8], [0.02, 0.72, 0.6]]) { if (y && R() < 0.3) break; wood(x + a, y, 0.05, x + a + w, y + 0.35, 0.55, 0x5f6448, { uv: 1 }); wood(x + a + 0.1, y - 0.0, 0.55, x + a + 0.17, y + 0.35, 0.57, 0x474b36); wood(x + a + w - 0.17, y, 0.55, x + a + w - 0.1, y + 0.35, 0.57, 0x474b36); } solid(x, 0, x + 1, 0.56, 0.72, 'wood', true); }], // ammunition boxes
    [0.55, (x) => { B.box('metal', x, 0, 0.02, x + 0.5, 1.8, 0.48, 0x5c6350, { uv: 2, skip: 'NB' }); for (const y of [1.45, 1.53, 1.61]) B.box('metal', x + 0.12, y, 0.48, x + 0.38, y + 0.02, 0.49, IRON); solid(x, 0, x + 0.5, 0.48, 1.8, 'metal'); }], // locker
  ];
  const STORE = [
    [2.2, (x) => { for (const [a, y] of [[0, 0], [1.05, 0], [0.5, 0.75], [1.2, 0.75]]) { if (y && R() < 0.45) continue; const c = pick([0x8c8061, 0x7a6a4c, 0x9a8a68]); wood(x + a, y, 0.08, x + a + 0.95, y + 0.74, 0.9, c, { uv: 1.1, skip: 'B' }); for (const e of [0.05, 0.62]) wood(x + a - 0.01, y + e, 0.07, x + a + 0.96, y + e + 0.08, 0.92, 0x6b6047, { uv: 1.1 }); } solid(x, 0, x + 2, 0.92, 0.75, 'wood', true); }], // crates
    [1.8, (x) => { for (const [a, z] of [[0.35, 0.4], [1.05, 0.42], [1.6, 0.36]]) { B.cyl('wood', x + a, 0, z, 0.26, 0.32, 0.42, 0x6d4f35, { seg: 10, uv: 1, caps: false }); B.cyl('wood', x + a, 0.42, z, 0.32, 0.26, 0.42, 0x6d4f35, { seg: 10, uv: 1 }); for (const y of [0.16, 0.6]) B.cyl('metal', x + a, y, z, 0.312, 0.312, 0.05, IRON, { seg: 10, caps: false }); } solid(x, 0, x + 1.9, 0.74, 0.84, 'wood', true); }], // barrels
    [1.9, (x) => { for (let l = 0; l < 3; l++) for (let k = 0; k < 3 - (l > 1 ? 1 : 0); k++) tilt(x + 0.35 + k * 0.6 + l * 0.12, 0.13 + l * 0.22, 0.42, 1.5708 + (R() - 0.5) * 0.25, 0, 0, () => { B.cyl('cloth', 0, 0, -0.38, 0.1, 0.17, 0.2, 0xb7a47c, { axis: 'z', seg: 7, uv: 0.7 }); B.cyl('cloth', 0, 0, -0.18, 0.17, 0.17, 0.36, 0xb7a47c, { axis: 'z', seg: 7, uv: 0.7, caps: false }); B.cyl('cloth', 0, 0, 0.18, 0.17, 0.1, 0.2, 0xb7a47c, { axis: 'z', seg: 7, uv: 0.7 }); }); solid(x, 0, x + 1.9, 0.85, 0.65, 'sandbag', true); }], // sacks of grain
  ];
  const SCHOOL = [HOME[0], HOME[3], HOME[4], HOME[4], [1.5, (x) => { for (const e of [0, 1.44]) wood(x + e, 0, 0.02, x + e + 0.06, 1.9, 0.3, DARKWOOD); for (const y of [0.1, 0.55, 1.0, 1.45, 1.87]) { wood(x, y, 0.02, x + 1.5, y + 0.03, 0.3, DARKWOOD); if (y < 1.8) for (let a = 0.08; a < 1.36; a += 0.035 + R() * 0.03) if (R() < 0.8) B.box('cloth', x + a, y + 0.03, 0.06, x + a + 0.032, y + 0.22 + R() * 0.1, 0.24, pick([0x6b2f28, 0x2f4257, 0x3f4f38, 0xa8986f, 0x3a2c22]), { skip: 'B' }); } solid(x, 0, x + 1.5, 0.32, 1.9); }]];
  const BARN = [STORE[1], STORE[2],
    [0.75, (x) => tilt(x + 0.36, 0, 0.62, 0, -0.17, 0, () => { for (const e of [-0.24, 0.2]) wood(e, 0, -0.03, e + 0.05, 2.7, 0.03, 0xa58d6c); for (let y = 0.3; y < 2.6; y += 0.3) wood(-0.2, y, -0.02, 0.21, y + 0.04, 0.02, 0x9b8364, { turn: true, skip: 'EW' }); })], // ladder
    [1.3, (x) => { // fork, rake and scythe
      const pole = (a, l, lean) => (draw) => tilt(x + a, 0, 0.34, 0, -0.16, lean, () => { B.cyl('wood', 0, 0, 0, 0.017, 0.015, l, 0xb39a76, { seg: 5, caps: false }); draw(l); });
      pole(0.15, 1.5, 0.04)((l) => { for (const e of [-0.09, 0, 0.09]) B.box('metal', e - 0.006, l, -0.006, e + 0.006, l + 0.32, 0.006, IRON); B.box('metal', -0.09, l - 0.01, -0.008, 0.09, l + 0.012, 0.008, IRON); });
      pole(0.55, 1.6, -0.05)((l) => { wood(-0.32, l, -0.025, 0.32, l + 0.045, 0.025, 0xa58d6c, { turn: true }); for (let e = -0.28; e < 0.3; e += 0.08) wood(e, l + 0.01, 0.02, e + 0.014, l + 0.03, 0.11, 0xa58d6c); });
      pole(1.0, 1.55, 0.03)((l) => { for (let k = 0; k < 5; k++) { const a = (t) => [t * 0.16, l + 0.02 - t * t * 0.022, 0.02], w = 0.07 - k * 0.012, p = a(k), q = a(k + 1); B.quad('metal', [[p[0], p[1] - w, 0.02], [q[0], q[1] - w + 0.012, 0.02], q, p], [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], 0x8f9290); } });
    }],
    [1.7, (x) => { wood(x, 0.78, 0.06, x + 1.7, 0.86, 0.66, 0xa58d6c, { turn: true }); for (const e of [0.06, 1.54]) for (const z of [0.1, 0.52]) wood(x + e, 0, z, x + e + 0.1, 0.78, z + 0.1, 0x8b735a, { skip: 'TB' }); wood(x + 0.1, 0.2, 0.12, x + 1.6, 0.24, 0.6, 0x9b8364, { turn: true }); B.box('metal', x + 0.2, 0.86, 0.5, x + 0.34, 1.02, 0.72, IRON); wood(x + 0.9, 0.86, 0.25, x + 1.3, 0.93, 0.31, 0xb39a76, { turn: true }); solid(x, 0.05, x + 1.7, 0.66, 0.86, 'wood', true); }], // workbench
    [0.95, (x) => { for (const [a, z] of [[0.2, 0.25], [0.62, 0.3], [0.4, 0.62]]) { B.cyl('metal', x + a, 0, z, 0.16, 0.16, 0.42, 0x9aa09e, { seg: 9, caps: false }).cyl('metal', x + a, 0.42, z, 0.16, 0.09, 0.12, 0x9aa09e, { seg: 9, caps: false }).cyl('metal', x + a, 0.54, z, 0.105, 0.105, 0.05, 0x868c8a, { seg: 9 }); } }], // milk cans
  ];
  const KIND = { home: HOME, army: ARMY, store: STORE, school: SCHOOL, barn: BARN, depot: STORE }, GOODS = new Set(['store', 'barn', 'depot']);

  // Hangs on the wall, centre at x
  function hang(x, kind) {
    const k = R();
    if (GOODS.has(kind)) { if (k < 0.5) { B.cyl('metal', x, 1.5, 0.05, 0.02, 0.02, 0.12, IRON, { axis: 'z', seg: 5 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, b = (i + 1) / 9 * 6.283; B.quad('hay', [[x + Math.sin(a) * 0.17, 1.33 + Math.cos(a) * 0.2, 0.05], [x + Math.sin(a) * 0.13, 1.33 + Math.cos(a) * 0.16, 0.07], [x + Math.sin(b) * 0.13, 1.33 + Math.cos(b) * 0.16, 0.07], [x + Math.sin(b) * 0.17, 1.33 + Math.cos(b) * 0.2, 0.05]], [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], 0x9a8a62); } } return; }
    if (kind === 'army' && k < 0.6 || k < 0.2) { wood(x - 0.45, 1.62, 0, x + 0.45, 1.72, 0.03, DARKWOOD); for (const e of [-0.35, -0.1, 0.15, 0.36]) if (R() < 0.65) { const c = pick([0x6a6a50, 0x4a4238, 0x3c4650]); B.quad('cloth', [[x + e - 0.17, 0.85, 0.09], [x + e + 0.17, 0.85, 0.09], [x + e + 0.07, 1.66, 0.05], [x + e - 0.07, 1.66, 0.05]], [[0, 0], [0.4, 0], [0.3, 1], [0.1, 1]], c, 0.6); } return; } // coats
    if (k < 0.45) { const w = 0.16 + R() * 0.12, h = w * 1.3, tiltIt = (R() - 0.5) * (R() < 0.3 ? 0.4 : 0.06); tilt(x, 1.65, 0, 0, 0, tiltIt, () => { wood(-w, -h, 0, w, h, 0.03, DARKWOOD, { uv: 0.8 }); B.box('cloth', -w + 0.03, -h + 0.03, 0.03, w - 0.03, h - 0.03, 0.033, pick([0x8b8468, 0x5d6a6e, 0x8a5a44, 0xc9bfa0]), { uv: 0.5, skip: 'NTBEW' }); B.box('plaster', -w * 0.35, -h * 0.35, 0.033, w * 0.35, h * 0.4, 0.035, 0x4c4238, { skip: 'NTBEW' }); }); return; } // picture
    if (k < 0.6) { wood(x - 0.02, 1.62, 0, x + 0.02, 2.0, 0.025, DARKWOOD); wood(x - 0.11, 1.84, 0, x + 0.11, 1.88, 0.025, DARKWOOD); return; } // cross
    if (k < 0.85) { wood(x - 0.45, 1.5, 0, x + 0.45, 1.53, 0.2, PLANK); for (const e of [-0.36, 0.33]) wood(x + e, 1.36, 0, x + e + 0.03, 1.5, 0.16, PLANK); pots(x - 0.4, x + 0.42, 1.53, 0.1); return; } // shelf
    wood(x - 0.13, 1.4, 0, x + 0.13, 2.02, 0.12, DARKWOOD); B.cyl('plaster', x, 1.84, 0.12, 0.09, 0.09, 0.01, 0xe5dfcf, { axis: 'z', seg: 12 }); B.box('metal', x - 0.006, 1.84, 0.13, x + 0.006, 1.91, 0.135, IRON); B.box('metal', x - 0.02, 1.5, 0.12, x + 0.02, 1.7, 0.13, 0xa08a55); // clock
  }

  const CURTAIN = [0xb9ae98, 0xa88f7a, 0x8f9a8c, 0xc4b9a4, 0x9b6f5e];
  // Curtains on a rod, in folds, one of them sometimes half torn down. c: middle of the window, seen from inside; d: depth of the room's wall face.
  function curtains(c, w, sill = 1, head = 2.05) {
    const hex = pickQ(CURTAIN), rod = head + 0.14; B.cyl('metal', c - w / 2 - 0.22, rod, 0.09, 0.012, 0.012, w + 0.44, 0x4a4038, { axis: 'x', seg: 4, caps: false });
    for (const s of [-1, 1]) {
      const out = c + s * (w / 2 + 0.16), wide = 0.3 + Q() * 0.16, low = sill - 0.22 - Q() * 0.1, torn = Q() < 0.16, n = 5, side = (i, y) => { const t = i / n, gather = y < sill ? 0.8 : y < head ? 0.62 : 1; return [out - s * t * wide * gather, y, 0.075 + (i % 2) * 0.05]; };
      for (let i = 0; i < n; i++) { const top = torn && i < 3 ? rod - 0.34 + i * 0.1 : rod, col = i % 2 ? hex : dim(hex, 0.9), rows = [low + (torn ? 0.12 * i : 0), 1.35, top]; for (let k = 0; k < 2; k++) { const q = [side(i, rows[k]), side(i + 1, rows[k]), side(i + 1, rows[k + 1]), side(i, rows[k + 1])], v = [[0, 0], [0.1, 0], [0.1, 0.6], [0, 0.6]]; if (s > 0) q.reverse(); B.quad('cloth', q, v, col); B.quad('cloth', [q[1], q[0], q[3], q[2]], v, dim(col, 0.8)); } }
    }
  }
  const dim = (hex, k) => [16, 8, 0].reduce((c, b) => c | ((((hex >> b) & 255) * k) << b), 0);
  // A woven striped rug, as on every better floor in the country
  function rug(x, z, turn, w = 1.3, l = 2.2) {
    const a = pickQ([0x7a3b34, 0x3f4f63, 0x5b5f3e, 0x6b4a36]), c = pickQ([0xb9a888, 0xa9835a, 0xc2b8a0]); B.at(x, 0.027, z, turn);
    for (let i = 0; i < 11; i++) { const y0 = -l / 2 + (i * l) / 11, y1 = y0 + l / 11, k = 0.004 * (i % 2), col = [a, c, a, dim(a, 0.7), c, a, a, c, dim(a, 0.7), a, c][i]; B.quad('cloth', [[-w / 2, k, y1], [w / 2, k, y1], [w / 2, k, y0], [-w / 2, k, y0]], [[0, 0], [w, 0], [w, 0.2], [0, 0.2]], col); }
    for (const e of [-1, 1]) B.quad('cloth', [[-w / 2, 0.001, e > 0 ? l / 2 + 0.07 : -l / 2], [w / 2, 0.001, e > 0 ? l / 2 + 0.07 : -l / 2], [w / 2, 0.002, e > 0 ? l / 2 : -l / 2 - 0.07], [-w / 2, 0.002, e > 0 ? l / 2 : -l / 2 - 0.07]], [[0, 0], [w, 0], [w, 0.1], [0, 0.1]], dim(c, 0.8)); B.home();
  }
  // Something in the middle of a large room, so that it is not an empty hall. It keeps clear of doors, of spawn points and 1.6 m of every wall.
  function middle([x0, z0, x1, z1], h, openings, kind) {
    const w = x1 - x0, d = z1 - z0, along = w >= d, L = along ? w : d, W = along ? d : w; if (L < 7.5 || W < 5.6) return;
    const doors = [...'NSEW'].flatMap((s) => (openings[s] || []).filter((o) => o.door).map((o) => (s === 'N' ? [o.c, z0] : s === 'S' ? [o.c, z1] : s === 'E' ? [x1, o.c] : [x0, o.c]))), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const step = kind === 'army' ? 4.6 : kind === 'store' ? 4.2 : 5.2, n = Math.max(1, Math.floor((L - 3) / step));
    for (let i = 0; i < n; i++) {
      const t = (i - (n - 1) / 2) * step, x = along ? cx + t : cx, z = along ? cz : cz + t, half = [1.25, 0.95];
      if (doors.some(([a, b]) => Math.hypot(a - x, b - z) < 2.7) || keep.some((s) => Math.hypot(s[0] - x, s[1] - z) < 2.1)) continue; go(x, z, along ? 0 : 1.5708);
      if (kind === 'army') { // a mess table with benches, or a pillar with a rifle rack round it
        wood(-1.1, 0.72, -0.38, 1.1, 0.78, 0.38, 0xa58d6c, { turn: true }); for (const e of [-0.9, 0.82]) { wood(e, 0, -0.3, e + 0.08, 0.72, 0.3, BEAM); } for (const s of [-0.82, 0.56]) { wood(-1.05, 0.42, s, 1.05, 0.47, s + 0.26, 0x9b8364, { turn: true }); for (const e of [-0.85, 0.77]) wood(e, 0, s + 0.03, e + 0.08, 0.42, s + 0.23, BEAM); }
        for (const [a, b] of [[-0.7, 0.15], [0.1, -0.18], [0.65, 0.12]]) if (Q() < 0.8) { B.cyl('metal', a, 0.78, b, 0.05, 0.055, 0.09, 0x7f8784, { seg: 7, inside: true, caps: false }); B.cyl('metal', a + 0.2, 0.78, b, 0.1, 0.12, 0.025, 0x8f9694, { seg: 8, inside: true, caps: false }); }
        solid(-1.1, -0.82, 1.1, 0.82, 0.78, 'wood', true);
      } else if (kind === 'store') {
        wood(-0.1, 0, -0.1, 0.1, h, 0.1, 0x8b735a, { skip: 'TB' }); for (const s of [-1, 1]) tilt(s * 0.32, h - 0.35, 0, 0, 0, s * -0.8, () => wood(-0.05, -0.42, -0.05, 0.05, 0.42, 0.05, 0x8b735a, { skip: 'TB' })); // post with braces, goods stacked round it
        for (const [a, b, y] of [[-1.05, -0.45, 0], [0.15, -0.5, 0], [-0.95, 0.1, 0.62]]) { const c = pickQ([0xa39675, 0x92805f, 0xb3a17d]); wood(a, y, b, a + 0.9, y + 0.6, b + 0.75, c, { uv: 1.1, skip: 'B' }); for (const e of [0.06, 0.44]) wood(a - 0.01, y + e, b - 0.012, a + 0.91, y + e + 0.09, b + 0.762, 0x8a7a5c, { uv: 1.1, turn: true, skip: 'TB' }); } solid(-1.05, -0.5, 1.05, 0.5, 0.62, 'wood', true);
      } else if (Q() < 0.75) { back(); rug(x, z, (along ? 1.5708 : 0) + (Q() - 0.5) * 0.3); if (Q() < 0.7) { const r = 0.52; B.at(x, 0, z, Q()); B.cyl('wood', 0, 0.72, 0, r, r, 0.04, 0x9b7b58, { seg: 12, uv: 1 }).cyl('wood', 0, 0.06, 0, 0.05, 0.08, 0.66, DARKWOOD, { seg: 7, caps: false }); for (const q of [0, 2.09, 4.18]) B.cyl('wood', Math.sin(q) * 0.12, 0, Math.cos(q) * 0.12, 0.03, 0.04, 0.12, DARKWOOD, { seg: 5 }); go(x, z, 0); solid(-0.5, -0.5, 0.5, 0.5, 0.76); B.at(x, 0.762, z).cyl('cloth', 0, 0, 0, 0.36, 0.36, 0.004, 0xd9d2bf, { seg: 10 }).cyl('plaster', 0.05, 0.004, 0, 0.05, 0.07, 0.16, 0x7f93a3, { seg: 8 }); for (const q of [0.4, 2.6]) { B.at(x + Math.sin(q) * 0.8, 0, z + Math.cos(q) * 0.8, q + 3.14159); chair(DARKWOOD); } } B.home(); }
    }
    B.home();
  }

  /** One room. r: its inside, openings: { N, S, E, W } lists of { c, w, door }, taken: places on the walls that are in use, as { side, a, b }. */
  function room(r, h, openings, kind, taken = []) {
    const [x0, z0, x1, z1] = r, stock = KIND[kind], usual = R; if (kind === 'barn' || kind === 'depot') R = Q;
    for (const side of 'NSEW') {
      const [ry, dx, dz] = IN[side], ax = dz === 0 && dx !== 0; go(ax ? (x0 + x1) / 2 : side === 'E' ? x1 : x0, ax ? (side === 'N' ? z0 : z1) : (z0 + z1) / 2, ry);
      const L = ax ? x1 - x0 : z1 - z0, mid = ax ? (x0 + x1) / 2 : (z0 + z1) / 2, k = side === 'N' || side === 'E' ? 1 : -1, cuts = [...(openings[side] || []).map((o) => [k * (o.c - mid) - o.w / 2 - (o.door ? 0.75 : 0.2), k * (o.c - mid) + o.w / 2 + (o.door ? 0.75 : 0.2)]), ...taken.filter((t) => t.side === side).map((t) => [k * (t.a - mid), k * (t.b - mid)].sort((p, q) => p - q)), [L / 2 - (ax ? 0.12 : 1.05), 99]].sort((p, q) => p[0] - q[0]);
      if (kind === 'home') for (const o of openings[side] || []) { const c = k * (o.c - mid); if (!o.door && Math.abs(c) < L / 2 && Q() < 0.72) curtains(c, o.w); }
      let x = -L / 2 + (ax ? 0.12 : 1.05), last = ''; // the other two walls fill the corners
      for (const [a, e] of cuts) {
        while (a - x > 0.65) {
          const room = a - x, fits = stock.filter(([w]) => w <= room && w !== last); if (!fits.length || R() < (GOODS.has(kind) ? 0.25 : 0.3)) { if (room > 0.7 && h > 2.2) hang(x + Math.min(room / 2, 0.6), kind); x += Math.min(room, 1.3); last = ''; continue; }
          const [w, draw] = pick(fits), p = world(x + w / 2, 0.5); if (keep.some((s) => Math.hypot(s[0] - p[0], s[1] - p[1]) < w / 2 + 0.9)) { x += 0.8; continue; }
          draw(x); if (w > 0.9 && w !== 1.25 && w !== 1.1 && w !== 1.5 && !GOODS.has(kind) && kind !== 'army' && R() < 0.7) hang(x + w / 2, kind); last = w; x += w + 0.1 + R() * 0.5;
        }
        x = Math.max(x, e);
      }
    }
    if (kind !== 'school' && kind !== 'barn' && kind !== 'depot') middle(r, h, openings, kind); clutter(r, h, kind); R = usual;
  }

  // On the floor and from the ceiling
  function clutter([x0, z0, x1, z1], h, kind, floor = 0) {
    B.home(); const w = x1 - x0, d = z1 - z0;
    for (let i = 0, n = Math.round(w * d * (floor ? 0.16 : 0.3)); i < n; i++) { const x = x0 + 0.2 + R() * (w - 0.4), z = z0 + 0.2 + R() * (d - 0.4), s = 0.03 + R() * R() * 0.09, paper = R() < 0.3 && !GOODS.has(kind); B.at(x, floor + 0.03, z, R() * 6); if (paper) B.quad('cloth', [[-0.1, 0.008, 0.14], [0.1, 0.012, 0.14], [0.1, 0.008, -0.14], [-0.1, 0.02, -0.14]], [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], 0xd8d0ba); else B.box(GOODS.has(kind) ? 'hay' : 'plaster', -s, 0, -s * 0.7, s, s * 0.5, s * 0.7, 0xb8b0a0, { skip: 'B', uv: 1 }); }
    if (kind === 'barn') for (let i = 0, n = Math.round(w * d * 0.9); i < n; i++) { // trodden straw, thicker towards the walls
      const u = Q(), x = x0 + 0.3 + (w - 0.6) * (Q() < 0.5 ? u : u * u * (Q() < 0.5 ? 1 : -1) + (u > 0 ? 0 : 1)), z = z0 + 0.3 + Q() * (d - 0.6); if (x < x0 + 0.2 || x > x1 - 0.2) continue; const l = 0.14 + Q() * 0.24, k = 0.015 + Q() * 0.03; B.at(x, 0.032 + Q() * 0.012, z, Q() * 6).quad('hay', [[-k, 0, l], [k, 0.008, l], [k * 1.4, 0, -l], [-k, 0.01, -l]], [[0, 0], [0.08, 0], [0.08, 0.5], [0, 0.5]], [0xd8cda8, 0xb9ab84, 0x9a8d6c][i % 3]);
    }
    B.home();
    if (h < 4.3 && w > 2.5 && kind !== 'barn' && kind !== 'depot') { const x = (x0 + x1) / 2 + 0.3, z = (z0 + z1) / 2; B.home(); B.box('metal', x - 0.006, h - 0.75, z - 0.006, x + 0.006, h - 0.02, z + 0.006, IRON, { skip: 'TB' }); B.cyl('metal', x, h - 0.85, z, 0.19, 0.05, 0.12, kind === 'army' ? 0x4c5a4a : 0xc9c2ae, { seg: 10, caps: false, inside: true }); B.cyl('plaster', x, h - 0.88, z, 0.03, 0.04, 0.07, 0xe9e0c0, { seg: 6 }); }
    B.home();
  }

  /** Pictures, shelves and coats along one wall of a room. */
  function hangings([x0, z0, x1, z1], side, from, to) {
    const [ry, dx] = IN[side], ax = Math.abs(dx) === 1; go(ax ? 0 : side === 'E' ? x1 : x0, ax ? (side === 'N' ? z0 : z1) : 0, ry); const k = side === 'N' || side === 'E' ? 1 : -1;
    for (let c = from + 0.7; c < to - 0.6; c += 1.4 + R() * 1.6) hang(k * c, 'home'); B.home();
  }

  /** A laid table with chairs round it; x, z is its middle. The table itself stands already. */
  function table(x, z, y) {
    B.at(x, y, z, R()); B.cyl('plaster', 0.1, 0, 0.05, 0.05, 0.11, 0.05, 0xd9d2bf, { seg: 9 }).cyl('metal', -0.25, 0, -0.08, 0.035, 0.04, 0.09, 0x8f9694, { seg: 7 }).cyl('hay', 0.35, 0.05, 0.12, 0.05, 0.05, 0.22, 0xb98a4e, { axis: 'x', seg: 6 });
    B.at(x, y, z).cyl('metal', -0.4, 0, 0.2, 0.06, 0.05, 0.06, 0x7a6a45, { seg: 7 }).cyl('plaster', -0.4, 0.06, 0.2, 0.03, 0.035, 0.14, 0xd9dcd6, { seg: 6 });
    for (const [a, c, t] of [[0, 0.68, 3.14], [0.15, -0.68, 0]]) if (R() < 0.75) { B.at(x + a, 0, z + c, t + (R() - 0.5)); chair(DARKWOOD); }
    if (R() < 0.5) { B.at(x + 1.15, 0.2, z + 0.2, R() * 6, 0, 1.5708); chair(DARKWOOD); } B.home();
  }
  /** Rows of school benches and a blackboard on the west wall. Low benches, nobody has to walk between them. */
  function classroom(r) {
    const [x0, z0, x1, z1] = r, m = (z0 + z1) / 2; B.home(); wood(x0, 1, m + 0.9, x0 + 0.05, 2.1, m + 2.9, BEAM); B.box('metal', x0 + 0.05, 1.06, m + 0.96, x0 + 0.055, 2.04, m + 2.84, 0x1f2a25, { skip: 'NSTB' }); for (let i = 0; i < 4; i++) B.box('plaster', x0 + 0.056, 1.8 - i * 0.18, m + 1.1, x0 + 0.058, 1.815 - i * 0.18, m + 1.7 + R() * 0.9, 0xd8d8d0, { skip: 'NSTB' });
    for (let x = x0 + 2.2; x < x1 - 1.6; x += 1.5) { const z = z1 - 2.3; B.home(); wood(x, 0.68, z - 0.55, x + 0.42, 0.73, z + 0.55, PLANK); wood(x + 0.62, 0.4, z - 0.55, x + 0.88, 0.44, z + 0.55, PLANK); for (const e of [-0.55, 0.51]) { wood(x + 0.05, 0, z + e, x + 0.85, 0.08, z + e + 0.04, DARKWOOD); wood(x + 0.15, 0.08, z + e, x + 0.28, 0.68, z + e + 0.04, DARKWOOD); wood(x + 0.7, 0.08, z + e, x + 0.8, 0.4, z + e + 0.04, DARKWOOD); } B.solid(x, 0, z - 0.55, x + 0.45, 0.73, z + 0.55, 'wood', true); }
  }
  /** Glazed tile stove. face: the side of its little doors. */
  function stove(x0, y0, z0, x1, y1, z1, face, hex = pick([0xd9d3bd, 0x8a9c7c, 0xa8794f, 0xe2ddcc])) {
    B.home(); const dark = 0x4d4538, paint = (a, b, c, d, e, f, h, o) => B.box('paint', a, b, c, d, e, f, h, { uv: 1.5, ...o });
    paint(x0, y0 + 0.12, z0, x1, y1 - 0.1, z1, hex, { skip: 'TB' }); paint(x0 - 0.03, y0, z0 - 0.03, x1 + 0.03, y0 + 0.14, z1 + 0.03, hex); paint(x0 - 0.05, y1 - 0.12, z0 - 0.05, x1 + 0.05, y1, z1 + 0.05, hex);
    const n = Math.round((y1 - y0 - 0.26) / 0.23), e = 0.004; for (let i = 1; i < n; i++) { const y = y0 + 0.14 + i * (y1 - y0 - 0.26) / n; paint(x0 - e, y, z0 - e, x1 + e, y + 0.012, z1 + e, dark, { skip: 'TB' }); }
    const nx = Math.round((x1 - x0) / 0.23), nz = Math.round((z1 - z0) / 0.23); for (let i = 1; i < nx; i++) { const x = x0 + i * (x1 - x0) / nx; paint(x, y0 + 0.14, z0 - e, x + 0.012, y1 - 0.12, z1 + e, dark, { skip: 'EWTB' }); } for (let i = 1; i < nz; i++) { const z = z0 + i * (z1 - z0) / nz; paint(x0 - e, y0 + 0.14, z, x1 + e, y1 - 0.12, z + 0.012, dark, { skip: 'NSTB' }); }
    const ew = face === 'E' || face === 'W', c = ew ? (z0 + z1) / 2 : (x0 + x1) / 2, w = face === 'E' ? x1 : face === 'W' ? x0 : face === 'S' ? z1 : z0;
    for (const [a, b, s] of [[0.32, 0.62, 0.15], [0.17, 0.27, 0.11]]) { const m = [c - s, w - 0.03, c + s, w + 0.03]; B.box('metal', ew ? m[1] : m[0], y0 + a, ew ? m[0] : m[1], ew ? m[3] : m[2], y0 + b, ew ? m[2] : m[3], IRON); }
  }
  return { room, stove, table, classroom, clutter, hangings, chair, at: B.at.bind(B) };
}
