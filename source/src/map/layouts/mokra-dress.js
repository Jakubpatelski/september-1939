// Scenery that only Mokra has: the stone bridge and the culvert, the distillery chimney, the station platform and the battery.
import { gun75 } from './parts.js';
import { CAUSEWAYS, EMBANKMENT, streamAt } from './mokra.js';

const STONE = 0xc9c2b1, SHADE = 0x14130f;

export function dress(B, ground) {
  for (const x of CAUSEWAYS) for (const s of [-1, 1]) arch(x + s * 3.0, s, streamAt(x + s * 3));
  // One side of a bridge: a stone face over the bank, and the dark mouth of the arch.
  function arch(x, s, z) {
    const face = x + s * 0.8, L = 6.2, lo = Math.min(x, face), hi = Math.max(x, face);
    B.box('stone', lo, -2.7, z - L, hi, 0.04, z + L, STONE, { uv: 2.2, shade: 0.6, skip: 'B' });
    const r = 2.1, base = -1.95, f = face + s * 0.02, ring = 10, P = (a, q) => [f, base + Math.sin(a) * q * 0.85, z + Math.cos(a) * q * s];
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * Math.PI, b = ((i + 1) / ring) * Math.PI;
      B.quad('paint', [P(b, r), P(a, r), [f, base, z]], [[0, 0], [1, 0], [0.5, 1]], SHADE, 1, true);
      const o = (p) => [p[0] + s * 0.05, p[1], p[2]]; B.quad('stone', [o(P(b, r + 0.42)), o(P(a, r + 0.42)), o(P(a, r)), o(P(b, r))], [[0, 0], [0.4, 0], [0.4, 0.2], [0, 0.2]], i % 2 ? 0xe6dfcf : 0xb4ac9b);
    }
    B.quad('paint', [[f, -2.7, z + r * s], [f, -2.7, z - r * s], [f, base, z - r * s], [f, base, z + r * s]], [[0, 0], [1, 0], [1, 1], [0, 1]], SHADE);
  }

  // Chimney of the manor's distillery, seen from all over the field.
  { const x = 122, z = -8; B.box('brick', x - 1.4, 0, z - 1.4, x + 1.4, 2.4, z + 1.4, 0xe8d6cc, { uv: 2, shade: 0.7, skip: 'B' }).cyl('brick', x, 2.4, z, 1.05, 0.7, 17, 0xf0dfd4, { seg: 12, uv: 2 }).cyl('brick', x, 19.2, z, 0.85, 0.9, 0.7, 0xc9b0a2, { seg: 12, uv: 2 }); B.solid(x - 1.4, 0, z - 1.4, x + 1.4, 2.4, z + 1.4, 'brick'); B.solid(x - 0.9, 2.4, z - 0.9, x + 0.9, 19.9, z + 0.9, 'brick'); }

  // Platform between the station and the track, with a lamp at each end.
  { const z1 = EMBANKMENT.z - 2.1, z0 = z1 - 3, y = 2.3; B.box('stone', 90, -0.1, z0, 122, y, z1, 0xbdb6a6, { uv: 2.4, shade: 0.7, skip: 'B' }).box('stone', 89.8, y, z0 - 0.15, 122.2, y + 0.12, z1 + 0.15, 0xd9d3c4, { uv: 2.4 }); B.solid(90, -0.1, z0, 122, y + 0.12, z1, 'stone');
    for (let i = 0; i < 6; i++) { const h = y * (1 - (i + 1) / 7); B.box('stone', 101, 0, z0 - 0.3 - i * 0.3, 104, h, z0 - i * 0.3, 0xcbc4b4, { uv: 2, skip: 'BN' }); B.solid(101, -0.1, z0 - 0.3 - i * 0.3, 104, h, z0 - i * 0.3, 'stone'); }
    for (const x of [92, 120]) { B.cyl('metal', x, y, z0 + 0.6, 0.07, 0.05, 3.2, 0x2c2b29, { seg: 7 }).box('metal', x - 0.18, y + 3.1, z0 + 0.42, x + 0.18, y + 3.5, z0 + 0.78, 0xd8d3b0); } }

  // Two guns of the horse artillery behind the railway, firing over it.
  gun75(B, ground, -51.5, -110.5, 0.05); gun75(B, ground, -37.5, -110.5, -0.06);
}
