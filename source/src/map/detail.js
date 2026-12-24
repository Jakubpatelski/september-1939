// The small things that give a house depth: round logs, battens, doors, gutters, rafters, ridges, firewood. Only looks, except that firewood and benches are solid.
import { rng } from './util.js';

const T = 0.4, BEAM = 0x5b4632, PLANK = 0x8a7053, ZINC = 0x6f7473, LOG = 0.264, IRONWORK = 0x3a3c3a;

export function createDetail(B) {
  const R = rng(4711);
  // Work on one side of a house: x runs to the right for someone standing outside, y up, z out of the wall. `u` turns a place on the map into x.
  const FACE = { S: [0, 1], N: [3.14159, -1], E: [1.5708, -1], W: [-1.5708, 1] };
  function face(side, line) { const [ry, k] = FACE[side], ax = side === 'S' || side === 'N'; B.at(ax ? 0 : line, 0, ax ? line : 0, ry); return k; }

  // Parts of the wall between and around the openings, as [x0, x1, y0, y1].
  function parts(k, a0, a1, h, openings) {
    const out = [], list = openings.map((o) => ({ x0: k * o.c - o.w / 2 - 0.1, x1: k * o.c + o.w / 2 + 0.1, y0: Math.max(0, o.y0 - 0.1), y1: o.y1 + 0.12 })).sort((p, q) => p.x0 - q.x0);
    let x = Math.min(k * a0, k * a1); const end = Math.max(k * a0, k * a1);
    for (const o of list) { out.push([x, o.x0, 0, h]); if (o.y0 > 0.05) out.push([o.x0, o.x1, 0, o.y0]); if (o.y1 < h) out.push([o.x0, o.x1, o.y1, h]); x = o.x1; }
    out.push([x, end, 0, h]); return out.filter((p) => p[1] - p[0] > 0.04);
  }

  function logs(p, hex) {
    for (const [x0, x1, y0, y1] of p) for (let i = Math.floor(y0 / LOG + 0.01); i * LOG < y1 - 0.02; i++) {
      const lo = Math.max(y0, i * LOG), hi = Math.min(y1, (i + 1) * LOG), at = (t) => i * LOG + t * LOG, y = [lo, Math.min(hi, Math.max(lo, at(0.26))), Math.min(hi, Math.max(lo, at(0.74))), hi], z = [0.004, 0.075, 0.075, 0.004], u = i * 0.37;
      for (let s = 0; s < 3; s++) if (y[s + 1] - y[s] > 0.01) B.quad('wood', [[x0, y[s], z[s]], [x1, y[s], z[s]], [x1, y[s + 1], z[s + 1]], [x0, y[s + 1], z[s + 1]]], [[y[s] / 2.6 + u, x0 / 2.6], [y[s] / 2.6 + u, x1 / 2.6], [y[s + 1] / 2.6 + u, x1 / 2.6], [y[s + 1] / 2.6 + u, x0 / 2.6]], hex, s ? 1 : 0.45);
    }
  }
  function battens(p, step, hex) {
    for (const [x0, x1, y0, y1] of p) for (let x = Math.ceil((x0 + 0.03) / step) * step; x < x1 - 0.03; x += step) B.box('wood', x - 0.03, y0, 0, x + 0.03, y1, 0.028, hex, { uv: 1.4, skip: 'NBT' });
  }
  // A door leaf of upright boards, hinge at the origin, reaching along +x.
  function leaf(w, h, hex) {
    B.box('wood', 0, 0.04, -0.025, w, h, 0.025, hex, { uv: 1.1 });
    for (const y of [0.3, h - 0.35]) for (const z of [-0.045, 0.025]) B.box('wood', 0.03, y, z, w - 0.03, y + 0.13, z + 0.02, BEAM, { turn: true, uv: 1.2 });
    for (const y of [0.33, h - 0.32]) B.box('metal', 0, y, -0.055, w * 0.6, y + 0.05, 0.055, 0x2e2c2a);
    B.box('metal', w - 0.14, h * 0.48, -0.07, w - 0.05, h * 0.48 + 0.03, 0.07, 0x2e2c2a);
  }
  // Firewood and benches stop people, or soldiers walk through them.
  function block(x0, x1, y, z0, z1) {
    const V = B.THREE.Vector3, p = new V(x0, 0, z0).applyMatrix4(B.m), q = new V(x1, 0, z1).applyMatrix4(B.m); B.solid(p.x, p.y, p.z, q.x, p.y + y, q.z, 'wood');
  }
  function firewood(x, w) {
    block(x, x + w, 1.05, 0, 0.42);
    for (let r = 0; r < 7; r++) for (let i = 0; i * 0.17 < w - 0.17; i++) { if (r === 6 && R() < 0.4) continue; const q = 0.075 + R() * 0.015; B.cyl('wood', x + 0.09 + i * 0.17 + (r % 2) * 0.08, 0.08 + r * 0.145, 0.03, q, q, 0.36 + R() * 0.06, [0xb39267, 0xa3835c, 0x8c6f50, 0xc2a273][(R() * 4) | 0], { axis: 'z', seg: 5, uv: 0.7 }); }
  }
  function bench(x) { block(x, x + 1.3, 0.48, 0.08, 0.45); B.box('wood', x, 0.42, 0.1, x + 1.3, 0.48, 0.45, PLANK, { turn: true }); for (const e of [0.12, 1.1]) B.box('wood', x + e, 0, 0.14, x + e + 0.08, 0.42, 0.41, BEAM); }

  /** One side of a house after its wall has been built. */
  function wall(b, side, a0, a1, line, h, openings) {
    const k = face(side, line), ns = side === 'S' || side === 'N', p = parts(k, ns ? a0 : a0 - T, ns ? a1 : a1 + T, h, openings), x0 = Math.min(...p.map((q) => q[0])), x1 = Math.max(...p.map((q) => q[1]));
    if (b.wall === 'log') logs(p, b.color);
    else if (b.wall === 'plank') { battens(p, 0.55, b.color); for (const x of [x0, x1 - 0.18]) B.box('wood', x, 0, 0, x + 0.18, h, 0.05, BEAM, { turn: true }); }
    else if (b.wall === 'board') { // painted planks lying over each other, with white boards at the corners
      for (const [s, e, y0, y1] of p) for (let y = Math.ceil(y0 / 0.2) * 0.2; y < y1 - 0.02; y += 0.2) B.box('board', s, y, 0, e, y + 0.035, 0.022, b.color, { uv: 2, skip: 'NEW' });
      for (const x of [x0, x1 - 0.16]) B.box('board', x, 0.3, 0, x + 0.16, h, 0.045, 0xefebe0, { uv: 2, skip: 'NB' });
    } else if (b.wall === 'brick') { // a stepped cornice and a course of upright bricks over each opening
      B.box('brick', x0, h - 0.32, 0, x1, h - 0.18, 0.04, b.color, { uv: 2, skip: 'N' }); B.box('brick', x0, h - 0.18, 0, x1, h, 0.08, b.color, { uv: 2, skip: 'N' });
      for (const o of openings) { const c = k * o.c; for (let x = c - o.w / 2 - 0.2; x < c + o.w / 2 + 0.15; x += 0.1) B.box('brick', x + 0.006, o.y1 + 0.12, 0, x + 0.094, o.y1 + 0.38, 0.03 + ((x * 77) & 1) * 0.008, b.color, { uv: 2, turn: true, skip: 'N' }); }
    } else if (!b.flat) for (const x of [x0, x1 - 0.22]) B.box('plaster', x, 0.32, 0, x + 0.22, h, 0.035, b.color, { uv: 4, skip: 'NB' });
    // Foot of rough stone, open at the doors
    if (!b.flat) { let x = x0 - 0.08; for (const d of openings.filter((o) => o.y0 <= 0).map((o) => [k * o.c - o.w / 2 - 0.1, k * o.c + o.w / 2 + 0.1]).sort((p, q) => p[0] - q[0]).concat([[x1 + 0.08, 0]])) { if (d[0] > x) B.box('stone', x, 0, 0, d[0], b.barn ? 0.22 : 0.32, 0.09, 0xa9a294, { skip: 'NB' }); x = d[1]; } }
    for (const o of openings) if (o.y0 <= 0) {
      const c = k * o.c, hex = b.barn ? b.color : [0x5a4a35, 0x4f5f52, 0x6a4a38, 0x5c5b50][(R() * 4) | 0];
      if (o.w < 2.2) for (const s of [-1, 1]) { // stands open into the room
        if (s > 0 && R() < 0.3) continue; const turn = 1.35 + R() * 0.35, q = [c + s * (o.w / 2 - 0.03), 0, -0.3], m = B.m.clone(); B.m.multiply(new B.THREE.Matrix4().makeRotationY(s < 0 ? turn : 3.14159 - turn).setPosition(q[0], q[1], q[2])); leaf(o.w / 2 - 0.02, o.y1 - 0.02, hex); B.m.copy(m);
      } else for (const s of [-1, 1]) { // barn doors lie back against the wall
        const w = o.w / 2, m0 = c + s * (o.w / 2 + 0.12), lo = Math.min(m0, m0 + s * w), hi = lo + w; if (lo < x0 - 0.3 || hi > x1 + 0.3 || openings.some((v) => v !== o && k * v.c + v.w / 2 + 0.1 > lo && k * v.c - v.w / 2 - 0.1 < hi)) continue;
        const m = B.m.clone(); B.m.multiply(new B.THREE.Matrix4().makeRotationY(s > 0 ? -0.06 : 0.06 + 3.14159).setPosition(m0, 0, 0.1)); leaf(w, o.y1, hex); B.m.copy(m);
      }
    }
    // Firewood or a bench where the wall is free
    if (!b.flat && !b.chapel) {
      let x = x0 + 0.35; for (const o of [...openings].sort((p, q) => k * (p.c - q.c)).concat({ end: true })) {
        const pad = o.end ? 0.35 : o.shutter ? 0.75 : 0.35, e = o.end ? x1 : k * o.c - o.w / 2, room = e - pad - x; if (o.y0 > 0.4 && !o.end) continue;
        if (room > 1.6 && R() < 0.4) { if (R() < 0.6) firewood(x + 0.05, Math.min(room - 0.1, 2.4)); else bench(x + (room - 1.3) * R()); } x = o.end ? x1 : k * o.c + o.w / 2 + pad;
      }
    }
    B.home();
  }

  // The ends of the logs, crossing at the corners.
  function corners(r, h, hex) {
    const [x0, z0, x1, z1] = r;
    for (const [x, sx] of [[x0, -1], [x1, 1]]) for (const [z, sz] of [[z0, -1], [z1, 1]]) for (let i = 0; (i + 1) * LOG < h; i++) {
      const y = (i + 0.5) * LOG, d = 0.17 + R() * 0.09, c = 0.128;
      if (i % 2) B.cyl('wood', sx > 0 ? x - 0.05 : x - d, y, z - sz * 0.07, c, c, d + 0.05, hex, { axis: 'x', seg: 7, uv: 1.2 }); else B.cyl('wood', x - sx * 0.07, y, sz > 0 ? z - 0.05 : z - d, c, c, d + 0.05, hex, { axis: 'z', seg: 7, uv: 1.2 });
    }
  }

  /** Eaves, ridge and gable ends. Same measures as gable() in structures.js. */
  function roof(b, r, h, ridgeX, pitch, over, t) {
    const [x0, z0, x1, z1] = r, span = ridgeX ? z1 - z0 : x1 - x0, c = ridgeX ? (z0 + z1) / 2 : (x0 + x1) / 2, l0 = (ridgeX ? x0 : z0) - over, l1 = (ridgeX ? x1 : z1) + over, half = span / 2 + over, eave = h - over * pitch, top = h + (span / 2) * pitch, slope = Math.atan(pitch), L = l1 - l0;
    for (const s of [1, -1]) { // each slope: x along the eaves, z out
      const at = (y, d, rx = 0) => (ridgeX ? B.at((l0 + l1) / 2, y, c + s * d, s > 0 ? 0 : 3.14159, rx) : B.at(c + s * d, y, (l0 + l1) / 2, s > 0 ? 1.5708 : -1.5708, rx));
      at(eave - 0.01, half, slope); for (let x = -L / 2 + 0.25; x < L / 2 - 0.1; x += 0.85) B.box('wood', x - 0.05, -0.11, -0.95, x + 0.05, 0, -0.07, BEAM, { turn: true, uv: 1.3, skip: 'TN' });
      if (b.roof === 'thatch') {
        // Straw hangs over the edge in a thick, uneven lip, and a second layer covers the ridge.
        at(eave, half); for (let x = -L / 2; x < L / 2 - 0.01; x += 0.5) { const n = Math.min(L / 2, x + 0.5), d = 0.05 + R() * 0.07, e = 0.1 + R() * 0.07; B.quad('thatch', [[x, -d, -0.02], [n, -d, -0.02], [n, t * 0.5, e], [x, t * 0.5, e]], [[x / 2.2, 0], [n / 2.2, 0], [n / 2.2, 0.16], [x / 2.2, 0.16]], 0xd8cdb4, 0.55); B.quad('thatch', [[x, t * 0.5, e], [n, t * 0.5, e], [n, t + 0.17, -0.2], [x, t + 0.17, -0.2]], [[x / 2.2, 0.16], [n / 2.2, 0.16], [n / 2.2, 0.36], [x / 2.2, 0.36]], 0xf2ead8); }
        at(top + t + 0.08, 0); for (let x = -L / 2 - 0.04; x < L / 2; x += 0.45) { const n = Math.min(L / 2 + 0.04, x + 0.45), d = 0.62 + R() * 0.12; B.quad('thatch', [[x, -d * pitch - 0.01, d], [n, -d * pitch - 0.01, d], [n, 0.02, 0], [x, 0.02, 0]], [[x / 2.2, 0], [n / 2.2, 0], [n / 2.2, 0.35], [x / 2.2, 0.35]], 0xcfc09c, 0.6); }
        for (let x = -L / 2 + 0.4; x < L / 2 - 0.2; x += 0.95) { at(top + t + 0.1, 0, slope); B.box('wood', x + s * 0.06 - 0.03, 0, -0.22, x + s * 0.06 + 0.03, 0.05, 0.72, PLANK, { turn: true, uv: 1.2, skip: 'B' }); }
      } else {
        at(eave + t * 0.55, half + 0.07); B.cyl('metal', -L / 2, 0, 0, 0.07, 0.07, L, ZINC, { axis: 'x', seg: 6 });
        const e = L / 2 - over - 0.12, d = -half + span / 2 + 0.02; for (const x of s > 0 ? [-e, e] : [e]) { B.cyl('metal', x, eave * -1 - t * 0.55 + 0.15, d, 0.05, 0.05, eave - 0.45, ZINC, { seg: 6, caps: false }); B.box('metal', x - 0.045, -0.36, d - 0.03, x + 0.045, -0.27, 0, ZINC); for (const y of [0.9, 2.1]) B.box('metal', x - 0.07, -eave + y, d - 0.08, x + 0.07, -eave + y + 0.04, d + 0.06, 0x55595a); }
        if (b.roof === 'tile') { at(top + t, 0); if (s > 0) for (let x = -L / 2; x < L / 2 - 0.05; x += 0.42) B.cyl('tile', x, 0.0, 0, 0.13, 0.115, Math.min(0.46, L / 2 - x), 0xe8dcd4, { axis: 'x', seg: 7, uv: 1.3 }); }
        else { at(top + t + 0.025, 0, slope); B.box('wood', -L / 2, 0, -0.02, L / 2, 0.03, 0.2, PLANK, { turn: true, uv: 1.6 }); }
      }
    }
    if (!b.chapel) for (const e of [0, 1]) { // a small window or hatch under the ridge
      const l = e ? l1 - over : l0 + over; if (ridgeX) B.at(l, 0, c, e ? 1.5708 : -1.5708); else B.at(c, 0, l, e ? 0 : 3.14159);
      const y = h + 0.45, w = 0.34, H = 0.75, wood = b.barn || b.wall === 'log' || b.roof === 'thatch';
      if (wood) { const u = span / 2; for (let x = -u + 0.4; x < u - 0.3; x += 0.4) { const yTop = h + (u - Math.abs(x)) * pitch - 0.03, inside = Math.abs(x) < w + 0.12; if (!inside) B.box('wood', x - 0.025, h, 0, x + 0.025, yTop, 0.025, PLANK, { uv: 1.3, skip: 'NBT' }); else if (yTop > y + H + 0.15) B.box('wood', x - 0.025, y + H + 0.1, 0, x + 0.025, yTop, 0.025, PLANK, { skip: 'NBT' }); } B.box('wood', -u, h - 0.06, 0, u, h + 0.1, 0.05, BEAM, { turn: true, uv: 1.4, skip: 'N' }); }
      if (b.barn) { B.box('wood', -w, y, 0, w, y + H, 0.045, BEAM, { uv: 1, skip: 'N' }); continue; }
      B.box('wood', -w - 0.09, y - 0.09, 0, w + 0.09, y + H + 0.09, 0.05, 0xd9d2bf, { uv: 1.2, skip: 'N' }); for (const s of [-1, 1]) for (const v of [0, 1]) B.box('metal', s < 0 ? -w : 0.025, y + v * (H / 2 + 0.02), 0.03, s < 0 ? -0.025 : w, y + v * (H / 2 + 0.02) + H / 2 - 0.02, 0.056, 0x15191b, { skip: 'NTBEW' });
    }
    B.home();
  }

  // Bands and rainwater pipes on the plain concrete buildings.
  function flat(r, h, top, doors = [], upper = false) {
    const [x0, z0, x1, z1] = r, C = 0xc9c4b6;
    for (const [side, a, e, line] of [['S', x0, x1, z1], ['N', x0, x1, z0], ['E', z0, z1, x1], ['W', z0, z1, x0]]) {
      const k = face(side, line), u0 = Math.min(k * a, k * e), u1 = Math.max(k * a, k * e);
      B.box('plaster', u0 - 0.06, h - 0.05, 0, u1 + 0.06, h + 0.13, 0.07, 0xd2ccbd, { uv: 4, skip: 'N' }); B.box('plaster', u0 - 0.1, top - 0.16, 0, u1 + 0.1, top, 0.16, 0xd2ccbd, { uv: 4, skip: 'N' }); B.box('stone', u0 - 0.04, 0, 0, u1 + 0.04, 0.3, 0.05, 0x9c978b, { skip: 'NB' });
      const bays = Math.floor((u1 - u0) / 2.9), w = (u1 - u0) / bays; // the same bays as the upper windows
      if (upper) for (let i = 0; i < bays; i++) {
        const c = u0 + (i + 0.5) * w, y = h + 0.75; for (const [p, q, v, t, d] of [[-0.72, -0.56, -0.02, 1.33, 0.09], [0.56, 0.72, -0.02, 1.33, 0.09], [-0.78, 0.78, 1.33, 1.5, 0.16], [-0.8, 0.8, -0.2, -0.06, 0.2]]) B.box('plaster', c + p, y + v, 0, c + q, y + t, d, C, { uv: 3, skip: 'N' });
        if (i && i % 2 === 0) B.box('plaster', u0 + i * w - 0.17, h + 0.13, 0, u0 + i * w + 0.17, top - 0.16, 0.055, C, { uv: 3.4, skip: 'NTB' });
      }
      for (const [d, at, wide = 1.6] of doors) if (d === side) { // slab on brackets over the door, steps, a lamp
        const c = k * at, a = wide / 2 + 0.45; B.box('plaster', c - a, 2.5, 0, c + a, 2.64, 0.95, C, { uv: 3 }).box('metal', c - a - 0.02, 2.62, 0, c + a + 0.02, 2.66, 0.98, 0x4d504f);
        for (const e of [-a + 0.12, a - 0.24]) B.quad('plaster', [[c + e, 2.1, 0.01], [c + e + 0.12, 2.1, 0.01], [c + e + 0.12, 2.5, 0.7], [c + e, 2.5, 0.7]], [[0, 0], [0.1, 0], [0.1, 0.3], [0, 0.3]], C, 0.7);
        B.box('stone', c - a + 0.1, 0, 0.05, c + a - 0.1, 0.09, 0.75, 0xa7a294, { uv: 2, skip: 'B' }); B.cyl('metal', c, 2.36, 0.4, 0.13, 0.05, 0.1, 0x3b3f3c, { seg: 8, inside: true }).cyl('plaster', c, 2.31, 0.4, 0.035, 0.04, 0.07, 0xe9e0c0, { seg: 6 });
      }
      const n = Math.max(1, Math.round((u1 - u0) / 14)); for (let i = 0; i <= n; i++) { const x = u0 + 0.3 + ((u1 - u0 - 0.6) * i) / n; if (i && i < n && side === 'N') continue; B.cyl('metal', x, 0.15, 0.13, 0.055, 0.055, top - 0.2, ZINC, { seg: 6, caps: false }); for (let y = 0.8; y < top; y += 1.8) B.box('metal', x - 0.075, y, 0, x + 0.075, y + 0.04, 0.2, 0x55595a); }
    }
    if (upper) { // vents and an aerial on the roof, a ladder up to it
      B.home();
      for (let i = 0, n = Math.max(1, Math.round((x1 - x0) / 9)); i < n; i++) { const x = x0 + 2 + i * 9, z = (z0 + z1) / 2 + (i % 2 ? 1.5 : -1); B.cyl('metal', x, top + 0.28, z, 0.13, 0.13, 0.7, ZINC, { seg: 7, caps: false }).cyl('metal', x, top + 0.98, z, 0.26, 0.05, 0.16, ZINC, { seg: 7 }); }
      const mx = x0 + 1.5, mz = z0 + 1.5; B.cyl('metal', mx, top + 0.28, mz, 0.05, 0.025, 5, 0x3c3e3d, { seg: 5 }); for (const y of [3.6, 4.6]) B.box('metal', mx - 0.7, top + y, mz - 0.015, mx + 0.7, top + y + 0.03, mz + 0.015, 0x3c3e3d);
      face('N', z0); for (const e of [0, 0.42]) B.box('metal', -x1 + 1.2 + e, 0.6, 0.12, -x1 + 1.24 + e, top + 0.9, 0.16, IRONWORK); for (let y = 0.8; y < top + 0.8; y += 0.32) B.box('metal', -x1 + 1.2, y, 0.125, -x1 + 1.64, y + 0.03, 0.155, IRONWORK);
    }
    B.home();
  }
  return { wall, corners, roof, flat };
}
