// Buildings, walls and props. Each call adds both what you see and what stops you.
import { HALF, BUILDINGS, WALLS, PROPS, TRAIN, WINDMILL, EMBANKMENT, TRENCHES, DRESS, SIGNPOST, SIGNS, SPAWNS, PHASE_SPAWNS, STONY } from './layout.js';
import { rng } from './util.js';
import { createDetail } from './detail.js';
import { createRooms } from './rooms.js';
import { createProps } from './props.js';

// Lime paints in the rooms: blue against flies, cream, green, pink, grey.
const PAINT = [0x9db7c9, 0xd9c9a0, 0xa9bd9a, 0xd3ab98, 0xc9c6b6, 0x8fb0b5, 0xd8b978];
const T = 0.4;                       // wall thickness
const TRIM = 0xd9d2bf, BEAM = 0x5b4632, PLANK = 0x8a7053, IRON = 0x4a4a48, OLIVE = 0x5c6047;
const WALL = {                       // look: [texture, texture size in metres, turned, hit material]
  plaster: ['plaster', 4, false, 'plaster'], brick: ['brick', 2, false, 'brick'], log: ['wood', 2.6, true, 'wood'], plank: ['wood', 2, false, 'wood'], board: ['board', 2, false, 'wood'], // painted boards: the layout brings the material `board`
};
const SHUTTER = [0x4f6b5c, 0x5d7486, 0x7a4a3a, 0x6b6a4a];

export function buildStructures(B, ground, windows, sacks) {
  const keep = []; (function points(v) { if (Array.isArray(v) && typeof v[0] === 'number') keep.push(v.length > 2 ? [v[0], v[2]] : v); else if (v && typeof v.x === 'number') keep.push([v.x, v.z]); else if (v && typeof v === 'object') Object.values(v).forEach(points); })([SPAWNS, PHASE_SPAWNS]);
  const D = createDetail(B), Rooms = createRooms(B, keep), props = createProps(B), R = rng(1939), G = rng(77), pick = (a) => a[(R() * a.length) | 0];

  function wallPiece(w, hex, x0, y0, z0, x1, y1, z1, skip) {
    if (y1 - y0 < 0.02 || x1 - x0 < 0.02 || z1 - z0 < 0.02) return;
    B.box(w[0], x0 - 0.003, y0, z0 - 0.003, x1 + 0.003, y1 + 0.003, z1 + 0.003, hex, { uv: w[1], turn: w[2], skip: skip || (y0 <= 0 ? 'B' : ''), shade: y0 <= 0 ? 0.74 : 1 });
    B.solid(x0, y0, z0, x1, y1, z1, w[3]);
  }
  // A wall along x (side S/N) or z (side E/W) with door and window openings.
  function wall(b, w, side, a0, a1, line, h, openings, trim) {
    const alongX = side === 'S' || side === 'N', out = side === 'S' || side === 'E' ? 1 : -1, l0 = out > 0 ? line - T : line, l1 = l0 + T;
    const P = (a, y, d) => (alongX ? [a, y, d] : [d, y, a]);
    // The pieces of a wall have no end faces where they meet, else those shine through as a bright line. reveal: the sides of an opening.
    const ends = (l, r) => (alongX ? (l ? 'W' : '') + (r ? 'E' : '') : (l ? 'N' : '') + (r ? 'S' : ''));
    const piece = (s, e, y0, y1, l = true, r = true) => { const p = P(s, y0, l0), q = P(e, y1, l1); wallPiece(w, b.color, p[0], p[1], p[2], q[0], q[1], q[2], ends(l, r) + (y0 <= 0 ? 'B' : '') + ' '); };
    const reveal = (at, from, y0, y1) => { const p = P(Math.min(at, from), y0, l0), q = P(Math.max(at, from), y1, l1), keep = ends(at < from, at > from); B.box(w[0], ...p, ...q, b.color, { uv: w[1], turn: w[2], skip: 'NSEWTB'.replace(keep, '') }); };
    const deco = (mat, hex, s, e, y0, y1, d0, d1, uv = 1.5) => { const p = P(s, y0, Math.min(d0, d1)), q = P(e, y1, Math.max(d0, d1)); B.box(mat, p[0], p[1], p[2], q[0], q[1], q[2], hex, { uv, turn: mat === 'wood' && e - s > y1 - y0 }); };
    let a = a0;
    for (const o of [...openings].sort((p, q) => p.c - q.c)) {
      const s = o.c - o.w / 2, e = o.c + o.w / 2;
      piece(a, s, 0, h, a > a0); piece(s, e, 0, o.y0); piece(s, e, o.y1, h); reveal(s, s - 0.01, o.y0, o.y1); reveal(e, e + 0.01, o.y0, o.y1);
      a = e;
      const face = out > 0 ? line : line - 0, f0 = face - out * 0.12, f1 = face + out * (b.wall === 'log' ? 0.1 : 0.05), leaf = b.wall === 'log' ? 0.12 : 0.06;
      const lap = 0.008; // frames reach a little into the opening: in one plane with the wall they would flicker
      deco('wood', trim, s - 0.1, s + lap, Math.max(o.y0 - 0.1, 0), o.y1 + 0.12, f0, f1); deco('wood', trim, e - lap, e + 0.1, Math.max(o.y0 - 0.1, 0), o.y1 + 0.12, f0, f1);
      deco('wood', trim, s + lap, e - lap, o.y1 - lap, o.y1 + 0.12, f0, f1);
      if (o.y0 > 0) {
        deco('wood', trim, s - 0.12, e + 0.12, o.y0 - 0.1, o.y0 + lap, f0, face + out * 0.12);
        if (o.glass) { // four panes in a wooden cross, some already gone
          const m = (o.y0 + o.y1) * 0.5 + 0.12, g0 = face - out * 0.09, g1 = face - out * 0.045, z = face - out * 0.067;
          deco('wood', trim, o.c - 0.025, o.c + 0.025, o.y0, o.y1, g0, g1); deco('wood', trim, s, e, m - 0.02, m + 0.02, g0, g1);
          if (alongX) B.at(0, 0, z, 0); else B.at(z, 0, 0, -1.5708);
          for (const [p, q] of [[s, o.c - 0.025], [o.c + 0.025, e]]) for (const [y0, y1] of [[o.y0, m - 0.02], [m + 0.02, o.y1]]) B.pane(p, y0, q, y1, 0, G() > 0.22);
          B.home();
        }
        if (o.shutter) for (const q of [-1, 1]) { const m = q < 0 ? s - 0.12 - o.w * 0.5 : e + 0.12; deco('wood', o.shutter, m, m + o.w * 0.5, o.y0, o.y1, face, face + out * leaf, 0.9); }
        windows.push({ x: alongX ? o.c : line - out * (T + 0.55), z: alongX ? line - out * (T + 0.55) : o.c, dx: alongX ? 0 : out, dz: alongX ? out : 0 });
      } else deco('wood', BEAM, s, e, 0.0, 0.03, l0, l1);
    }
    piece(a, a1, 0, h, a > a0, false);
  }

  function gable(r, h, ridgeX, mat, uv, endMat, endHex, endUv, hex = 0xffffff, pitch = 0.8, over = 0.55, t = 0.2) {
    const [x0, z0, x1, z1] = r, span = ridgeX ? z1 - z0 : x1 - x0, rise = (span / 2) * pitch, c = ridgeX ? (z0 + z1) / 2 : (x0 + x1) / 2;
    const l0 = (ridgeX ? x0 : z0) - over, l1 = (ridgeX ? x1 : z1) + over, P = (l, y, d) => (ridgeX ? [l, y, c + d] : [c - d, y, l]);
    const half = span / 2 + over, eave = h - over * pitch, len = Math.hypot(half, half * pitch), top = h + rise;
    for (const s of [1, -1]) {
      const A = s > 0 ? l0 : l1, Z = s > 0 ? l1 : l0, u0 = A / uv, u1 = Z / uv, v = len / uv;
      B.quad(mat, [P(A, eave + t, s * half), P(Z, eave + t, s * half), P(Z, top + t, 0), P(A, top + t, 0)], [[u0, 0], [u1, 0], [u1, v], [u0, v]], hex, 0.8);
      B.quad('wood', [P(Z, eave, s * half), P(A, eave, s * half), P(A, top, 0), P(Z, top, 0)], [[0, 0], [(l1 - l0) / 2, 0], [(l1 - l0) / 2, len / 2], [0, len / 2]], BEAM);
      B.quad('wood', [P(A, eave, s * half), P(Z, eave, s * half), P(Z, eave + t, s * half), P(A, eave + t, s * half)], [[0, 0], [0, 3], [0.1, 3], [0.1, 0]], PLANK);
      for (const e of [l0, l1]) { // barge boards
        const f = (e === l1) === (s > 0), straw = mat === 'thatch', q = [P(e, eave, s * half), P(e, eave + t, s * half), P(e, top + t, 0), P(e, top, 0)]; if (f) q.reverse();
        B.quad(straw ? mat : 'wood', q, straw ? [[0, 0], [0, 0.16], [3, 0.16], [3, 0]] : [[0, 0], [0.1, 0], [0.1, 3], [0, 3]], straw ? 0xe2d8c0 : PLANK);
      }
    }
    for (const e of [0, 1]) { // gable ends
      const l = e ? l1 - over : l0 + over, d = span / 2, q = [P(l, h, d), P(l, h, -d), P(l, top, 0)]; if (!e) { const k = q[0]; q[0] = q[1]; q[1] = k; }
      B.quad(endMat, q, q.map((p) => [(ridgeX ? p[2] : p[0]) / endUv, p[1] / endUv]), endHex, 1, true);
      B.quad(endMat, [q[1], q[0], q[2]], [[0, 0], [2, 0], [1, 2]], endHex, 0.7, true);
    }
    const m = mat === 'tile' ? 'brick' : 'wood', n = 4; // stepped boxes stand in for the slopes
    for (let i = 0; i < n; i++) { const d = (span / 2) * (1 - i / n), p = P(l0 + over, 0, -d), q = P(l1 - over, 0, d); B.solid(p[0], h + (rise * i) / n, p[2], q[0], h + (rise * (i + 1)) / n, q[2], m); }
    return top;
  }

  function furnish(b, h, openings) {
    const [x0, z0, x1, z1] = b.r, kind = b.id === 'school' ? 'school' : b.flat ? 'army' : b.h >= 4 && b.wall === 'brick' ? 'store' : 'home', taken = [];
    if (kind !== 'store') {
      const x = x0 + 2.2, z = z0 + 2.2;
      B.box('wood', x - 0.7, 0.72, z - 0.45, x + 0.7, 0.8, z + 0.45, PLANK, { uv: 1.2 });
      for (const [a, c] of [[-0.6, -0.36], [0.6, -0.36], [-0.6, 0.36], [0.6, 0.36]]) B.box('wood', x + a - 0.05, 0, z + c - 0.05, x + a + 0.05, 0.72, z + c + 0.05, BEAM, { uv: 1 });
      B.solid(x - 0.7, 0, z - 0.45, x + 0.7, 0.8, z + 0.45, 'wood'); Rooms.table(x, z, 0.8);
      // Tiled stove in a corner and a cupboard against a wall.
      Rooms.stove(x1 - 1.5, 0, z0 + T, x1 - T, 1.95, z0 + 1.5, 'W'); B.box('metal', x1 - 1.25, 1.9, z0 + 0.6, x1 - 1.05, h, z0 + 0.8, 0x3b3a38); B.solid(x1 - 1.5, 0, z0 + T, x1 - T, 1.9, z0 + 1.5, 'plaster');
      B.box('wood', x0 + T, 0, z1 - 2, x0 + 0.95, 1.7, z1 - 0.9, 0x6d4f35, { uv: 1.1 }); B.solid(x0 + T, 0, z1 - 2, x0 + 0.95, 1.7, z1 - 0.9, 'wood');
      taken.push({ side: 'N', a: x1 - 1.7, b: x1 }, { side: 'E', a: z0, b: z0 + 1.7 }, { side: 'W', a: z1 - 2.2, b: z1 - 0.7 }, { side: 'W', a: z0, b: z0 + 3.4 }, { side: 'N', a: x0, b: x0 + 3.4 });
    }
    const half = { c: Math.floor((z0 + z1) / 2) + 0.5, w: 1.6, door: true }, p = b.part, first = (l, h0, h1) => l.filter((t) => t.side === 'N' ? t.b > h0 && t.a < h1 : t.side === (h0 === x0 ? 'W' : 'E'));
    if (kind === 'school') { Rooms.classroom([x0 + T, z0 + T, p - 0.1, z1 - T]); taken.push({ side: 'W', a: z0, b: z1 }, { side: 'S', a: x0, b: p }); }
    if (p) { Rooms.room([x0 + T, z0 + T, p - 0.1, z1 - T], h, { ...openings, E: [half] }, kind, first(taken, x0, p)); Rooms.room([p + 0.1, z0 + T, x1 - T, z1 - T], h, { ...openings, W: [half] }, kind, first(taken, p, x1)); } else Rooms.room([x0 + T, z0 + T, x1 - T, z1 - T], h, openings, kind, taken);
  }

  function building(b) {
    if (b.own) return; // built by the layout itself
    const [x0, z0, x1, z1] = b.r, w = WALL[b.wall], h = b.h || 2.9, trim = b.barn ? BEAM : TRIM, shutter = b.barn || b.chapel || b.flat || b.id === 'school' ? 0 : pick(SHUTTER);
    if (b.ruin) return ruin(b, w);
    const all = {};
    for (const side of 'SNEW') {
      const ax = side === 'S' || side === 'N', a0 = ax ? x0 : z0 + T, a1 = ax ? x1 : z1 - T, line = { S: z1, N: z0, E: x1, W: x0 }[side];
      const open = b.doors.filter((d) => d[0] === side).map(([, c, width]) => ({ c, w: width || 1.6, y0: 0, y1: b.barn ? 2.7 : 2.2 }));
      const step = b.barn ? 5 : b.chapel ? 3.6 : 2.7, n = Math.floor((a1 - a0 - 1) / step), ww = b.barn ? 0.9 : 1.1;
      for (let i = 0; i < n; i++) {
        const c = a0 + ((i + 0.5) * (a1 - a0)) / n;
        if (open.some((o) => Math.abs(o.c - c) < o.w / 2 + ww / 2 + 0.55) || (ax && b.part && Math.abs(c - b.part) < 1)) continue;
        open.push({ c, w: ww, y0: 1, y1: b.chapel ? 3.4 : 2.05, shutter, glass: !b.barn });
      }
      wall(b, w, side, a0, a1, line, h, open, trim); D.wall(b, side, a0, a1, line, h, open); all[side] = open.map((o) => ({ c: o.c, w: o.w, door: o.y0 <= 0 }));
    }
    if (b.wall === 'log') D.corners(b.r, h, b.color);
    B.box(b.barn ? 'dirt' : 'wood', x0 + T, -0.05, z0 + T, x1 - T, 0.025, z1 - T, b.barn ? 0xb0a088 : b.flat || b.store ? 0x9a8468 : 0xb0956f, { uv: 2, skip: 'BNSEW' });
    if (!b.barn && !b.chapel) { // how the rooms are painted
      const [i0, k0, i1, k1] = [x0 + T, z0 + T, x1 - T, z1 - T], n = Math.abs(Math.round(x0 * 7 + z0 * 3)), kind = b.id === 'school' ? 0xb9c4a0 : b.flat ? 0xa9b49a : 0, add = (r, k) => B.rooms.push({ r, top: h, paint: kind || PAINT[k % PAINT.length], pattern: !kind });
      if (b.part) { add([i0, k0, b.part, k1], n); add([b.part, k0, i1, k1], n + 3); } else add([i0, k0, i1, k1], n);
    }
    if (b.part) { // inner wall with a gap
      const p = b.part, m = Math.floor((z0 + z1) / 2) + 0.5;
      wallPiece(WALL.plaster, 0xd9d2c0, p - 0.1, 0, z0 + T, p + 0.1, h, m - 0.8); wallPiece(WALL.plaster, 0xd9d2c0, p - 0.1, 0, m + 0.8, p + 0.1, h, z1 - T); wallPiece(WALL.plaster, 0xd9d2c0, p - 0.1, 2.2, m - 0.8, p + 0.1, h, m + 0.8);
    }
    const ridgeX = x1 - x0 >= z1 - z0, tall = b.roof === 'thatch' ? 0.95 : 0.8;
    if (!b.barn && !b.chapel) {
      const limed = b.wall !== 'log' && b.roof !== 'thatch' && !(h >= 4 && b.wall === 'brick'); // better houses have a plastered ceiling, cottages and stores show their boards
      B.box(limed ? 'plaster' : 'wood', x0 + T, h - 0.02, z0 + T, x1 - T, h + 0.1, z1 - T, limed ? 0xd8d2c4 : 0xb39b7c, { uv: limed ? 4 : 2, skip: 'NSEWT' });
      if (!limed) for (let x = x0 + 1.5; x < x1 - 1; x += 1.9) B.box('wood', x - 0.09, h - 0.2, z0 + T, x + 0.09, h, z1 - T, 0x9b8164, { uv: 2, skip: 'NST' });
      else for (const [p, q, e, f] of [[x0 + T, z0 + T, x1 - T, z0 + T + 0.09], [x0 + T, z1 - T - 0.09, x1 - T, z1 - T], [x0 + T, z0 + T, x0 + T + 0.09, z1 - T], [x1 - T - 0.09, z0 + T, x1 - T, z1 - T]]) B.box('wood', p, h - 0.11, q, e, h - 0.02, f, 0xe6dfd0, { uv: 2, skip: 'T', turn: true });
      B.solid(x0, h, z0, x1, h + 0.12, z1, 'wood'); furnish(b, h, all);
      if (b.flat) return flatRoof(b, h);
      const cx = ridgeX ? x0 + (x1 - x0) * 0.62 : (x0 + x1) / 2 + 0.6, cz = ridgeX ? (z0 + z1) / 2 + 0.6 : z0 + (z1 - z0) * 0.6, top = h + (Math.min(x1 - x0, z1 - z0) / 2) * tall;
      B.box('brick', cx - 0.4, h, cz - 0.4, cx + 0.4, top + 0.9, cz + 0.4, 0xffffff, { uv: 2 }); B.box('stone', cx - 0.48, top + 0.9, cz - 0.48, cx + 0.48, top + 1.02, cz + 0.48, 0xbdb7a8);
      for (const [s, c] of b.doors) { // a step stone at the doors
        if (s === 'S' || s === 'N') B.box('stone', c - 0.95, 0, s === 'S' ? z1 : z0 - 0.7, c + 0.95, 0.1, s === 'S' ? z1 + 0.7 : z0, 0xb5ae9f, { uv: 1.4 });
      }
    }
    if (b.barn) {
      for (let x = x0 + 2.5; x < x1 - 1; x += 3) B.box('wood', x - 0.12, h - 0.25, z0 + T, x + 0.12, h, z1 - T, BEAM, { uv: 2 });
      for (const [x, z, q] of [[x0 + 1.6, z0 + 1.7, 1.9], [x1 - 1.6, z1 - 1.7, 1.2], [x1 - 1.6, z0 + 1.7, 0.9]]) {
        if (b.store) { for (let k = 0; k < q; k += 0.45) for (const e of [-1.05, 0.05]) B.box('wood', x - 0.9, k, z + e, x + 0.9, Math.min(k + 0.42, q), z + e + 1, 0x6b7056, { uv: 1.1 }); } else hayHeap(x, z, 1, 1.1, q);
        B.solid(x - 1, 0, z - 1.1, x + 1, q, z + 1.1, b.store ? 'wood' : 'hay', q < 1.5);
      }
      Rooms.room([x0 + T, z0 + T, x1 - T, z1 - T], h, all, b.store ? 'depot' : 'barn', [['N', x0, x0 + 3.2], ['N', x1 - 3.2, x1], ['E', z0, z0 + 3.4], ['E', z1 - 3.4, z1], ['S', x1 - 3.2, x1], ['W', z0, z0 + 3.4]].map(([side, a, c]) => ({ side, a, b: c })));
    }
    const end = b.barn || b.wall === 'log' || b.roof === 'thatch' ? ['wood', PLANK, 2] : [w[0], b.color, w[1]];
    const roofMat = b.roof === 'shingle' ? 'wood' : b.roof === 'slate' ? 'stone' : b.roof, top = gable(b.r, h, ridgeX, roofMat, b.roof === 'tile' ? 2.6 : 2.2, ...end, b.roof === 'shingle' ? 0x77695a : b.roof === 'slate' ? 0x6d737b : 0xffffff, tall, 0.55, b.roof === 'thatch' ? 0.34 : 0.2);
    D.roof(b, b.r, h, ridgeX, tall, 0.55, b.roof === 'thatch' ? 0.34 : 0.2);
    if (b.chapel) chapelTower(b, h, top);
    if (b.sign) { B.at((x0 + x1) / 2 + 2.05, 2.3, z1 + 0.03).quad('sign', [[-1.3, 0, 0.04], [1.3, 0, 0.04], [1.3, 0.55, 0.04], [-1.3, 0.55, 0.04]], b.sign === SIGNS[1] ? [[0, 0], [1, 0], [1, 0.5], [0, 0.5]] : [[0, 0.5], [1, 0.5], [1, 1], [0, 1]]); B.home(); flag(x0 + 2.2, 2.6, z1); }
  }

  // Plastered concrete with a flat roof. `top` adds a closed upper floor with painted-in windows.
  function flatRoof(b, h) {
    const [x0, z0, x1, z1] = b.r, top = h + (b.top || 0.5), w = WALL[b.wall], sill = 0xcfc8b8;
    B.box(w[0], x0, h, z0, x1, top, z1, b.color, { uv: w[1], skip: 'TB' }); B.solid(x0, h, z0, x1, top, z1, w[3]);
    B.box('plaster', x0 - 0.35, top, z0 - 0.35, x1 + 0.35, top + 0.28, z1 + 0.35, 0xb5b0a2, { uv: 3.4 }).box('metal', x0 - 0.38, top + 0.28, z0 - 0.38, x1 + 0.38, top + 0.31, z1 + 0.38, 0x4d504f, { uv: 3 }); B.solid(x0 - 0.35, top, z0 - 0.35, x1 + 0.35, top + 0.28, z1 + 0.35, 'stone');
    B.box('brick', x1 - 2.6, top + 0.28, z0 + 1.2, x1 - 1.7, top + 1.5, z0 + 2.1, 0xffffff, { uv: 2 });
    if (b.top > 1.8) for (const [n, a0, a1] of [[1, x0, x1], [0, z0, z1]]) for (let i = 0, c = Math.floor((a1 - a0) / 2.9); i < c; i++) {
      const m = a0 + ((i + 0.5) * (a1 - a0)) / c, y = h + 0.75, hole = R() < 0.25 ? 0x0d0c0b : 0x2a3236;
      for (const f of n ? [z0 - 0.03, z1 - 0.02] : [x0 - 0.03, x1 - 0.02]) {
        const P = (d, y0, y1, hex, q) => (n ? B.box('wood', m - d, y0, f - q, m + d, y1, f + 0.05 + q, hex, { uv: 9 }) : B.box('wood', f - q, y0, m - d, f + 0.05 + q, y1, m + d, hex, { uv: 9 }));
        P(0.62, y - 0.08, y + 1.33, sill, 0); P(0.52, y, y + 1.25, hole, 0.015); if (f > (n ? z0 : x0)) (n ? B.at(0, 0, f + 0.08) : B.at(f + 0.08, 0, 0, -1.5708)).pane(m - 0.52, y, m + 0.52, y + 1.25, 0, hole !== 0x0d0c0b); else (n ? B.at(0, 0, f - 0.03) : B.at(f - 0.03, 0, 0, -1.5708)).pane(m - 0.52, y, m + 0.52, y + 1.25, 0, hole !== 0x0d0c0b); B.home(); P(0.03, y, y + 1.25, sill, 0.025);
      }
    }
    D.flat(b.r, h, top, b.doors, b.top > 1.8); if (b.flag) flag(x0 + 2.2, h + 0.3, z1);
  }

  function flag(x, y, z) {
    B.at(x, y, z, 0, 0.7).cyl('wood', 0, 0, 0, 0.03, 0.03, 2.2, TRIM); B.home();
    const a = [x, y + 0.6, z + 0.45], b = [x, y + 1.7, z + 1.4];
    for (const [t0, t1, hex] of [[0, 0.5, 0xf1eee6], [0.5, 1, 0xb3202c]]) for (const s of [1, -1]) {
      const p = (t, u) => [x + (u ? 0.02 : 0), a[1] + (b[1] - a[1]) * u - t * 0.95, a[2] + (b[2] - a[2]) * u], q = [p(t1, 0), p(t1, 1), p(t0, 1), p(t0, 0)]; if (s < 0) q.reverse();
      B.quad('flag', q, [[0, 0], [1, 0], [1, 1], [0, 1]], hex);
    }
  }

  function chapelTower(b, h, top) {
    const [x0, r0, x1, r1] = b.r, cx = (x0 + x1) / 2, z0 = r1 - 0.4, w = 2.2, H = 11; // the tower rides on the front gable
    B.box(WALL[b.wall][0], cx - w, h, z0 - 2 * w, cx + w, H, z0, b.color, { uv: 4, skip: 'B' }); B.solid(cx - w, h + 0.2, z0 - 2 * w, cx + w, H, z0, 'plaster');
    B.box('stone', cx - w - 0.15, H, z0 - 2 * w - 0.15, cx + w + 0.15, H + 0.25, z0 + 0.15, 0xc9c2b1);
    for (const [x, z, ry] of [[cx, z0 + 0.02, 0], [cx + w + 0.02, z0 - w, 1.5708], [cx, z0 - 2 * w - 0.02, 3.1416], [cx - w - 0.02, z0 - w, -1.5708]]) { B.at(x, H - 2.6, z, ry).box('wood', -0.6, 0, 0, 0.6, 1.8, 0.05, 0x3a2f25, { turn: true, uv: 1 }); }
    B.home(); const e = w + 0.35, y = H + 0.25, a = [cx, H + 6, z0 - w], c = [[cx - e, y, z0 - w + e], [cx + e, y, z0 - w + e], [cx + e, y, z0 - w - e], [cx - e, y, z0 - w - e]];
    for (let i = 0; i < 4; i++) B.quad(b.roof === 'slate' ? 'stone' : 'tile', [c[i], c[(i + 1) % 4], a], [[0, 0], [2, 0], [1, 2.3]], b.roof === 'slate' ? 0x6d737b : 0x8f8a86, 1, true);
    B.box('metal', cx - 0.04, H + 5.8, z0 - w - 0.04, cx + 0.04, H + 7.4, z0 - w + 0.04, 0x2c2b29).box('metal', cx - 0.4, H + 6.8, z0 - w - 0.04, cx + 0.4, H + 6.88, z0 - w + 0.04, 0x2c2b29);
    for (let i = 0; i < 4; i++) for (const x of [cx - 2.8, cx + 2.8]) { const z = r0 + 2.5 + i * 2.6; if (x < cx && i === 1) continue; B.box('wood', x - 1.3, 0.42, z - 0.2, x + 1.3, 0.5, z + 0.2, 0x6b4b31).box('wood', x - 1.3, 0, z - 0.28, x + 1.3, 1, z - 0.2, 0x6b4b31); B.solid(x - 1.3, 0, z - 0.28, x + 1.3, 1, z + 0.2, 'wood', true); }
  }

  // A burnt-out house: no roof, broken wall tops, empty window holes with soot above them, heaps of brick inside.
  // Plastered walls show their bricks where the plaster has come off, along the broken edge most of all.
  const crumbs = rng(77), chance = rng(1409);
  function ruin(b, w) {
    const [x0, z0, x1, z1] = b.r, rocky = STONY || b.core === 'stone', plastered = w[0] !== 'brick', core = rocky ? 'stone' : 'brick', DARKEN = (hex, k) => [16, 8, 0].reduce((c, q) => c | (Math.min(255, ((hex >> q) & 255) * k) << q), 0), brick = rocky ? 0xd8ccb6 : plastered ? 0xb3a093 : b.color; // in limestone country the walls are stone behind the plaster
    for (const side of 'SNEW') {
      const ax = side === 'S' || side === 'N', a0 = ax ? x0 : z0 + 1, a1 = ax ? x1 : z1 - 1, line = { S: z1, N: z0, E: x1, W: x0 }[side], l0 = side === 'S' || side === 'E' ? line - T : line, bays = [];
      let last = 2.4, before = 0;
      for (let a = a0; a < a1; a++) {
        if (b.doors.some((d) => d[0] === side && Math.abs(d[1] - a - 0.5) < 1)) { bays.push(null); continue; }
        const corner = a === a0 || a === a1 - 1; last = corner && ax ? 2.9 : Math.max(0.9, Math.min(3, last + (R() - 0.55) * 1.7));
        R(); R(); bays.push({ a, from: before || last, to: last, corner }); before = last;
      }
      // Window holes where the wall still stands high enough, never two side by side
      bays.forEach((m, i) => { if (m && !m.corner && m.to > 1.75 && !bays[i - 1]?.hole && chance() < 0.62) m.hole = [1, Math.min(2.05, m.to > 2.35 ? 2.05 : 9)]; });
      const box = (mat, s, y, d, e, y2, d2, hex, o) => (ax ? B.box(mat, s, y, l0 + d, e, y2, l0 + d2, hex, { uv: 2, ...o }) : B.box(mat, l0 + d, y, s, l0 + d2, y2, e, hex, { uv: 2, ...o }));
      // Plaster on one face of the wall, from (s, y) to (e, y2 / y3); d: depth in the wall, out: which way it looks
      const skin = (s, e, y, y2, y3, d, out, hex) => { if (Math.max(y2, y3) - y < 0.03) return; const P = (u, v) => (ax ? [u, v, l0 + d] : [l0 + d, v, u]), q = [P(s, y), P(e, y), P(e, Math.max(y, y3)), P(s, Math.max(y, y2))], t = q.map((_, k) => [[s, e, e, s][k] / w[1], [y, y, y3, y2][k] / w[1]]); if ((out > 0) !== ax) { q.reverse(); t.reverse(); q.push(q.shift(), q.shift()); q.push(q.shift(), q.shift()); } for (let k = 0; k < 4; k++) { const v = (k + 1) % 4; if (Math.hypot(q[k][0] - q[v][0], q[k][1] - q[v][1], q[k][2] - q[v][2]) < 1e-4) { q.splice(k, 1); t.splice(k, 1); return void B.quad(w[0], q, t, hex, 1, true); } } B.quad(w[0], q, t, hex); }; // a side without height makes it a triangle
      // The lowest 0.86 m in one piece from door to door, so that no joints show
      const LOW = 0.86, dim = DARKEN(b.color, 0.6), g = plastered ? 0.02 : 0;
      for (let i = 0; i < bays.length;) {
        if (!bays[i]) { i++; continue; } let j = i; while (bays[j + 1]) j++; const s = bays[i].a, e = bays[j].a + 1; i = j + 1; box(core, s, 0, g, e, LOW, T - g, brick, { shade: 0.6, skip: 'BT' });
        if (plastered) for (const [d, out] of [[0.004, -1], [T - 0.004, 1]]) skin(s, e, 0, LOW, LOW, d, out, (out > 0) === (l0 === line) ? dim : b.color);
      }
      for (const m of bays) {
        if (!m) continue; const { a, hole } = m, tops = [];
        for (let i = 0; i < 4; i++) tops.push(Math.round((m.from + (m.to - m.from) * (i + 0.5) / 4 + (crumbs() - 0.5) * 0.3) / 0.075) * 0.075);
        const flat = hole ? (Math.min(...tops) > 2.7 ? Math.min(...tops) - 0.4 : 0) : Math.max(LOW, Math.min(...tops) - 0.32); if (flat > LOW && !hole) box(core, a, LOW, g, a + 1, flat, T - g, brick, { skip: 'BT' });
        if (hole) box(core, a, LOW, g, a + 1, 1, T - g, brick, { skip: 'B' });
        for (let i = 0; i < 4; i++) {
          const y = tops[i], s = a + i / 4, e = s + 0.25, edge = 0.03 + crumbs() * 0.09, parts = hole ? [[hole[1], y]] : [[flat, y]];
          for (const [lo, hi] of parts) {
            if (hi - lo < 0.04) continue; const top = Math.max(lo, hi - 0.15 - crumbs() * 0.12);
            if (hi === y && top > lo) { box(core, s, lo, g, e, top, T - g, brick, { shade: lo ? 1 : 0.6, skip: 'B' }); box(core, s, top, g + edge, e, hi, T - g - edge * 0.7, brick, { skip: 'B' }); } else box(core, s, lo, g, e, hi, T - g, brick, { shade: lo ? 1 : 0.6, skip: 'B' });
          }
        }
        if (hole && m.to > 2.35) box('wood', a - 0.02, hole[1] - 0.1, 0.05, a + 1.02, hole[1], T - 0.05, 0x3a322b);
        if (hole) { box('stone', a - 0.06, 0.93, -0.05, a + 1.06, 1, T + 0.05, 0x9c958a); if (chance() < 0.6) box('wood', a, 1, 0.12, a + 0.07, 1.4 + chance() * 0.6, 0.2, 0x2b2622); }
        if (plastered) for (const [d, out] of [[0.004, -1], [T - 0.004, 1]]) for (let i = 0; i < 4; i++) { // the edge of the plaster runs its own way below the broken bricks
          const s = a + i / 4, e = s + 0.25, drop = (u) => 0.1 + 0.62 * Math.max(0, Math.sin(u * 1.9 + line * 0.7 + out) * 0.6 + Math.sin(u * 4.7 + line) * 0.4 + 0.25), t0 = tops[i] - drop(s), t1 = tops[i] - drop(e), inside = (out > 0) === (l0 === line), hex = inside ? dim : b.color;
          if (hole) { if (!i) skin(a, a + 1, LOW, 0.93, 0.93, d, out, hex); skin(s, e, hole[1], t0, t1, d, out, DARKEN(b.color, 0.42)); continue; }
          const edges = [0, 1, 2, 3].flatMap((k) => [tops[k] - drop(a + k / 4), tops[k] - drop(a + k / 4 + 0.25)]), low = Math.max(LOW, Math.min(...edges)); if (!i) skin(a, a + 1, LOW, low, low, d, out, hex); skin(s, e, low, t0, t1, d, out, hex);
        }
        const solid = (y, y2, low) => (ax ? B.solid(a, y, l0, a + 1, y2, l0 + T, 'brick', low) : B.solid(l0, y, a, l0 + T, y2, a + 1, 'brick', low));
        if (hole) { solid(0, 1, true); if (m.to > hole[1] + 0.1) solid(hole[1], m.to, false); } else solid(0, m.to, m.to < 1.5);
      }
    }
    for (let i = 0; i < 6; i++) B.at(x0 + 2 + R() * 8, 0.2 + R() * 0.3, z0 + 1.6 + R() * 4, R() * 3, (R() - 0.5) * 0.5).box('wood', -0.1, -0.1, -2, 0.1, 0.1, 2, 0x4a4038);
    for (let i = 0; i < 90; i++) { const s = 0.05 + R() * 0.09; B.at(x0 - 1 + R() * 14, 0.03, z0 - 1 + R() * 9, R() * 3, R()).box(plastered && i % 3 === 0 ? 'plaster' : core, -s * 1.5, -s * 0.5, -s * 0.8, s * 1.5, s * 0.5, s * 0.8, plastered && i % 3 === 0 ? b.color : 0xb8a79c, { uv: 1, skip: 'B' }); }
    heaps(b);
    // The chimney stands longest: a wide foot with the hole of the stove, a shaft, and a torn top
    B.home(); const cx = x0 + 5.3, cz = z0 + 3.8, C = rocky ? 0xd2c5ad : 0xa89488; B.box(core, cx - 0.7, 0, cz - 0.4, cx + 0.7, 1.7, cz + 0.4, C, { uv: 2, shade: 0.6, skip: 'B' }).box('metal', cx - 0.25, 0.35, cz + 0.36, cx + 0.25, 0.75, cz + 0.405, 0x14110f, { skip: 'NTBEW' });
    B.box(core, cx - 0.5, 1.7, cz - 0.36, cx + 0.5, 1.86, cz + 0.36, C, { uv: 2, skip: 'B' }).box(core, cx - 0.38, 1.86, cz - 0.32, cx + 0.38, 4, cz + 0.32, C, { uv: 2, skip: 'B' });
    for (let k = 0; k < 6; k++) B.box(core, cx - 0.38 + (k % 3) * 0.253, 4, cz - 0.32 + (k > 2 ? 0.32 : 0), cx - 0.127 + (k % 3) * 0.253, 4.08 + crumbs() * 0.52, cz + (k > 2 ? 0.32 : 0), C, { uv: 2, skip: 'B' });
    B.solid(x0 + 4.6, 0, z0 + 3.4, x0 + 6, 4.6, z0 + 4.2, 'brick');
  }
  // Low heaps of fallen brick along the inside of the walls: shallow enough to walk over, only for the eye.
  function heaps(b) {
    const [x0, z0, x1, z1] = b.r, rocky = STONY || b.core === 'stone', mat = b.wall === 'brick' && !rocky ? 'brick' : 'stone';
    for (const [x, z, a, c, h] of [[x0 + 2.1, z0 + 1.5, 1.6, 1.0, 0.34], [x1 - 1.9, z1 - 1.6, 1.4, 1.1, 0.3], [x1 - 1.6, z0 + 1.7, 1.1, 1.2, 0.26]]) {
      const n = 14, ring = (k, y) => Array.from({ length: n + 1 }, (_, i) => { const t = ((i % n) / n) * 6.2832, q = k * (1 + 0.16 * Math.sin(t * 3 + x) + 0.1 * Math.sin(t * 5 + z)); return [Math.sin(t) * a * q, y, Math.cos(t) * c * q]; });
      B.at(x, 0, z); B.surface(mat, [ring(1, -0.06), ring(0.72, h * 0.45), ring(0.4, h * 0.85), ring(0.02, h)], mat === 'brick' ? 0x8f8076 : 0xa89d8d, { from: [0, -1, 0], map: (i, k) => [Math.sin((k / n) * 6.2832) * (1 - i * 0.3) * a / 1.3, Math.cos((k / n) * 6.2832) * (1 - i * 0.3) * c / 1.3] });
      for (let k = 0; k < 26; k++) { const t = crumbs() * 6.28, d = Math.sqrt(crumbs()) * 0.95, s = 0.06 + crumbs() * 0.04; B.at(x + Math.sin(t) * d * a, h * (1 - d * d) + 0.02, z + Math.cos(t) * d * c, crumbs() * 6, (crumbs() - 0.5) * 1.2, (crumbs() - 0.5) * 0.9).box(rocky ? 'stone' : 'brick', -s * 1.9, -s * 0.55, -s * 0.9, s * 1.9, s * 0.55, s * 0.9, [0xc0aa9e, 0xa08a7e, 0xd0c0b2][k % 3], { uv: 1.2, skip: 'B' }); }
    }
    B.home();
  }

  function run([type, x0, z0, x1, z1]) {
    const alongX = z0 === z1, len = alongX ? x1 - x0 : z1 - z0, H = { stone: 1.1, fence: 1.1, sandbag: 1.0 }[type], th = { stone: 0.5, fence: 0.12, sandbag: 0.7 }[type];
    const piece = (make) => (type === 'fence' ? B.unit('fence', make) : make());
    for (let a = 0; a < len - 0.01; a += 2) piece(() => { // short pieces follow the ground
      const e = Math.min(a + 2, len), m = (a + e) / 2, y = alongX ? Math.min(ground(x0 + a, z0), ground(x0 + e, z0), ground(x0 + m, z0)) : Math.min(ground(x0, z0 + a), ground(x0, z0 + e));
      const yy = type === 'sandbag' || type === 'stone' ? y - 0.1 : y, X0 = alongX ? x0 + a : x0 - th / 2, X1 = alongX ? x0 + e : x0 + th / 2, Z0 = alongX ? z0 - th / 2 : z0 + a, Z1 = alongX ? z0 + th / 2 : z0 + e;
      B.solid(X0, yy, Z0, X1, y + H, Z1, { stone: 'stone', fence: 'wood', sandbag: 'sandbag' }[type], true);
      if (type === 'stone') { const t = y + H - 0.12 + R() * 0.14; B.box('stone', X0, yy, Z0, X1, t, Z1, 0xffffff, { uv: 2.2, shade: 0.7, skip: 'B' }); for (let k = a; k < e; k += 0.5) { const q = 0.18 + R() * 0.12; B.at(alongX ? x0 + k + 0.25 : x0, t, alongX ? z0 : z0 + k + 0.25, R()).box('stone', -0.22, -0.06, -q, 0.22, q * 0.5, q, 0xf4efe4, { uv: 2.2 }); } B.home(); }
      if (type === 'fence') {
        for (let k = a; k < e; k += 0.17) { if (R() < 0.05) continue; const t = y + 1.02 + R() * 0.14, p = alongX ? [x0 + k, z0] : [x0, z0 + k]; B.at(p[0], y, p[1], alongX ? 0 : 1.5708, 0, (R() - 0.5) * 0.06).box('splinter', 0, 0, 0.02, 0.1, t - y, 0.05, 0x9b8a72, { uv: 1.3, skip: 'B' }); }
        B.at(alongX ? x0 + a : x0, y, alongX ? z0 : z0 + a, alongX ? 0 : -1.5708); const L = e - a;
        for (const q of [0.3, 0.8]) B.box('splinter', 0, q, -0.05, L, q + 0.08, 0, 0x85745e, { turn: true }); B.box('splinter', 0, 0, -0.08, 0.12, 1.2, 0.04, 0x6e5e4a); B.home();
      }
    });
    if (type === 'sandbag') for (let l = 0; l < 6; l++) for (let a = (l % 2) * 0.27 + 0.05; a < len - 0.2; a += 0.54) for (const s of l < 5 ? [-0.17, 0.17] : [0]) {
      const x = alongX ? x0 + a + 0.25 : x0 + s, z = alongX ? z0 + s : z0 + a + 0.25, turn = (R() - 0.5) * 0.25, size = 0.9 + R() * 0.2, inset = l * 0.09 - 0.04;
      if (a >= inset && a + 0.5 <= len - inset + 0.04) sacks.push([x, ground(alongX ? x : x0, alongX ? z0 : z) + 0.07 + l * 0.165, z, (alongX ? 0 : 1.5708) + turn, size, l]); // the ends of the wall lean inwards, nothing hangs in the air
    }
  }

  const wheel = (x, y, z, r, axis = 'x') => {
    B.cyl('metal', axis === 'x' ? x - 0.04 : x, y, axis === 'x' ? z : z - 0.04, r, r, 0.08, IRON, { axis: axis === 'x' ? 'x' : 'z', seg: 14, caps: false, inside: true }); // tyre
    B.cyl('wood', axis === 'x' ? x - 0.1 : x, y, axis === 'x' ? z : z - 0.1, 0.1, 0.1, 0.2, BEAM, { axis: axis === 'x' ? 'x' : 'z' });
    const m = B.m.clone(); for (let i = 0; i < 5; i++) { const a = (i / 5) * 3.1416, q = new B.THREE.Matrix4(); axis === 'x' ? q.makeRotationX(a) : q.makeRotationZ(a); q.setPosition(x, y, z); B.m.copy(m).multiply(q); B.box('wood', -0.03, -r, -0.03, 0.03, r, 0.03, PLANK); } B.m.copy(m);
  };
  const turnBox = (x, z, q, hx, hz) => (q % 2 ? [x - hz, z - hx, x + hz, z + hx] : [x - hx, z - hz, x + hx, z + hz]);
  // Loose hay thrown into the corner of a barn: a heap with rounded shoulders and straw sticking out, about as big as its solid box
  function hayHeap(x, z, a, c, h) {
    const n = 20, f = (k) => { const v = Math.sin(x * 12.9 + z * 78.2 + k * 37.7) * 4375.5; return v - Math.floor(v); }, rows = [[1.42, -0.05], [1.26, 0.16], [1.1, 0.42], [0.92, 0.68], [0.66, 0.9], [0.34, 1.05], [0.03, 1.1]];
    const at = (t, i, out = 0) => { const [k, y] = rows[i], s = Math.sin(t), d = Math.cos(t), sq = 1 / Math.pow(Math.pow(Math.abs(s), 5) + Math.pow(Math.abs(d), 5), 0.2), w = k * (1 + 0.08 * Math.sin(t * 3 + x) + 0.05 * Math.sin(t * 7 + i * 1.7)) + out, lean = (1 - k / 1.42) * 0.3; return [s * sq * a * w + lean * Math.sin(x), y * h * (1 + 0.09 * Math.sin(t * 2 + z)), d * sq * c * w + lean * Math.cos(x)]; };
    B.at(x, 0, z); B.surface('hay', rows.map((_, i) => Array.from({ length: n + 1 }, (_, k) => at(((k % n) / n) * 6.28318, i))), 0xd6d2c2, { from: [0, h * 0.4, 0], map: (i, k) => [(k / n) * 6, i * 0.3 * Math.max(0.6, h * 0.7)] });
    for (let k = 0; k < 70; k++) { const t = f(k) * 6.28318, i = 1 + ((f(k + 80) * 5) | 0), p = at(t - 0.05, i, 0.0), q = at(t + 0.05, i, 0.0), e = at(t + (f(k + 160) - 0.5) * 0.3, Math.max(0, i - 1), 0.05 + f(k + 240) * 0.16), v = f(k + 300) * 3; B.quad('hay', [e, q, p], [[v + 0.05, 0], [v + 0.12, 0.4], [v, 0.4]], [0xe6e0cc, 0xb9ae94, 0xa0957a][k % 3], 0.8, true); }
    for (let k = 0; k < 34; k++) { const t = f(k + 400) * 6.28318, d = 1.15 + f(k + 440) * 0.9, l = 0.12 + f(k + 480) * 0.2; B.at(x + Math.sin(t) * d * a, 0.035, z + Math.cos(t) * d * c, f(k + 520) * 6).quad('hay', [[-0.02, 0, l], [0.02, 0.01, l], [0.02, 0, -l], [-0.02, 0.01, -l]], [[0, 0], [0.04, 0], [0.04, 0.5], [0, 0.5]], 0xd8cda8); }
    B.home();
  }
  const PROP = {
    wagon(x, z, y, q) { // farm cart, long axis along z before turning
      B.at(x, y, z, q * 1.5708); B.box('wood', -0.75, 0.75, -1.7, 0.75, 0.85, 1.7, PLANK, { uv: 1.6 });
      for (const s of [-1, 1]) { B.at(x, y, z, q * 1.5708); B.box('wood', s * 0.75 - 0.04, 0.85, -1.7, s * 0.75 + 0.04, 1.4, 1.7, PLANK, { turn: true, uv: 1.3 }); for (const e of [-1.05, 1.05]) wheel(s * 0.92, 0.55, e, 0.55); }
      B.box('wood', -0.75, 0.85, -1.74, 0.75, 1.4, -1.66, PLANK, { turn: true }); B.box('hay', -0.7, 0.85, -1.6, 0.7, 1.3, 1.2, 0xffffff, { uv: 1.2 }); B.box('wood', -0.05, 0.5, 1.05, 0.05, 0.6, 3.1, BEAM);
      for (const e of [-1.05, 1.05]) B.box('wood', -0.9, 0.49, e - 0.06, 0.9, 0.61, e + 0.06, BEAM).box('wood', -0.6, 0.61, e - 0.08, 0.6, 0.75, e + 0.08, BEAM); // axles and what the bed rests on
      B.home(); const r = turnBox(x, z, q, 0.95, 1.75); B.solid(r[0], y, r[1], r[2], y + 1.4, r[3], 'wood', true);
    },
    crates: props.crates, hedgehog: props.hedgehog, // props.js
    haystack(x, z, y) {
      // Settled hay, combed downwards by rain: an uneven dome with loose locks that hang over the foot and stand off the sides
      const r = (k) => { const v = Math.sin(x * 12.9 + z * 78.2 + k * 37.7) * 4375.5; return v - Math.floor(v); }, n = 22, turn = r(1) * 6, size = 0.92 + r(2) * 0.16;
      const wave = (a, h) => 1 + 0.05 * Math.sin(a * 2 + turn) + 0.035 * Math.sin(a * 5 + h * 2.1 + turn * 3) + 0.02 * Math.sin(a * 11 + h * 5);
      const prof = [[1.5, -0.15], [1.66, 0.25], [1.77, 0.7], [1.76, 1.15], [1.62, 1.6], [1.36, 2.02], [1.02, 2.4], [0.62, 2.72], [0.27, 2.94], [0.07, 3.08]], at = (a, h, out = 0) => { let k = 0; while (k < prof.length - 2 && prof[k + 1][1] < h) k++; const [p, q] = [prof[k], prof[k + 1]], t = Math.max(0, Math.min(1, (h - p[1]) / (q[1] - p[1]))), w = (p[0] + (q[0] - p[0]) * t) * wave(a, h) * size + out; return [Math.sin(a) * w, h * size, Math.cos(a) * w]; };
      B.at(x, y, z); B.surface('hay', prof.map(([, h]) => Array.from({ length: n + 1 }, (_, k) => at((k / n) * 6.28318, h))), 0xcfd0cc, { from: [0, 1, 0], map: (i, k) => [(k / n) * 7, prof[i][1] * 0.62] });
      for (let k = 0; k < 150; k++) { const low = k < 46, a = (low ? k / 46 : r(k + 200)) * 6.28318 + r(k) * 0.1, h = low ? 0.16 + r(k + 50) * 0.3 : 0.35 + r(k + 90) * 2.35, l = 0.28 + r(k + 130) * 0.4, w = 0.035 + r(k + 170) * 0.05, lean = (r(k + 210) - 0.5) * 0.24, p = at(a - w, h, -0.02), q = at(a + w, h, -0.02), e = at(a + lean, Math.max(-0.1, h - l), 0.05 + r(k + 250) * 0.13), v = r(k + 290) * 3; B.quad('hay', [e, q, p], [[v + 0.06, 0], [v + 0.14, l], [v, l]], [0xdfdccb, 0xbcb39c, 0xa39a80, 0xd0c9b0][k % 4], 0.8, true); }
      B.home();
      B.cyl('wood', x, y, z, 0.05, 0.04, 3.6, BEAM); B.solid(x - 1.35, y - 0.3, z - 1.35, x + 1.35, y + 2.1, z + 1.35, 'hay', true);
    },
    stook(x, z, y) { // sheaves leaning together, tied in the middle, with loose ears at the top
      for (let i = 0; i < 6; i++) {
        const r = (n) => { const s = Math.sin(x * 12.9 + z * 78.2 + i * 37.7 + n * 4.1) * 4375.5; return s - Math.floor(s); }, a = ((i + r(0) * 0.4) / 6) * 6.2832, out = 0.44 + r(1) * 0.1, h = 0.94 + r(2) * 0.14, seg = { seg: 6, caps: false, uv: 0.9 };
        B.at(x + Math.sin(a) * out, y, z + Math.cos(a) * out, a, -0.36).cyl('hay', 0, -0.05, 0, 0.25, 0.11, 0.72 * h, 0xdcc794, seg).cyl('hay', 0, 0.67 * h, 0, 0.118, 0.118, 0.05, 0x9c8350, seg).cyl('hay', 0, 0.7 * h, 0, 0.105, 0.17, 0.24, 0xead6a4, seg).cyl('hay', 0, 0.7 * h + 0.24, 0, 0.17, 0.05, 0.2, 0xf0dcae, seg);
        for (let j = 0; j < 6; j++) { const b = (j + r(j + 3)) * 1.047, l = 0.2 + r(j + 20) * 0.22, w = 0.1 + r(j + 40) * 0.05; B.at(x + Math.sin(a) * (out - 0.33 * h) + Math.sin(b) * w, y + 0.86 * h, z + Math.cos(a) * (out - 0.33 * h) + Math.cos(b) * w, b, 0.25 + r(j + 60) * 0.5).cyl('hay', 0, 0, 0, 0.042, 0.006, l, j % 2 ? 0xf3dfae : 0xc9b27a, { seg: 3, caps: false, uv: 0.5 }); }
      }
      B.home(); B.solid(x - 0.55, y, z - 0.55, x + 0.55, y + 1.15, z + 0.55, 'hay', true);
    },
    well(x, z, y) {
      B.cyl('stone', x, y, z, 0.85, 0.85, 0.95, 0xffffff, { seg: 12, uv: 2 }); for (const s of [-0.8, 0.8]) B.box('wood', x + s - 0.07, y, z - 0.07, x + s + 0.07, y + 2.1, z + 0.07, BEAM); B.cyl('wood', x - 0.8, y + 1.6, z, 0.1, 0.1, 1.6, PLANK, { axis: 'x' });
      gableSmall(x, y + 2.05, z); B.solid(x - 0.8, y, z - 0.8, x + 0.8, y + 0.95, z + 0.8, 'stone', true);
    },
    shrine(x, z, y) { // roadside shrine, common in Polish villages
      B.box('stone', x - 0.7, y, z - 0.7, x + 0.7, y + 0.5, z + 0.7, 0xd7d1c2).box('plaster', x - 0.5, y + 0.5, z - 0.5, x + 0.5, y + 2.4, z + 0.5, 0xf2eee4, { uv: 3 }).box('wood', x - 0.28, y + 1.4, z + 0.5, x + 0.28, y + 2.1, z + 0.52, 0x44586b).box('stone', x - 0.65, y + 2.4, z - 0.65, x + 0.65, y + 2.55, z + 0.65, 0xc9c2b1);
      B.box('metal', x - 0.03, y + 2.5, z - 0.03, x + 0.03, y + 3.2, z + 0.03, IRON).box('metal', x - 0.2, y + 2.9, z - 0.03, x + 0.2, y + 2.96, z + 0.03, IRON); B.solid(x - 0.7, y, z - 0.7, x + 0.7, y + 2.5, z + 0.7, 'stone');
    },
    logs: (x, z, y, q) => props.logs(x, z, y, q, R, turnBox(x, z, q, 2.2, 0.95)),
    sleepers(x, z, y) { for (let l = 0; l < 4; l++) for (let i = 0; i < 4; i++) l % 2 ? B.box('wood', x - 1.2 + i * 0.68, y + l * 0.26, z - 0.6, x - 0.9 + i * 0.68, y + l * 0.26 + 0.25, z + 0.6, 0x9a8f80) : B.box('wood', x - 1.2, y + l * 0.26, z - 0.6 + i * 0.33, x + 1.2, y + l * 0.26 + 0.25, z - 0.36 + i * 0.33, 0xa39888, { turn: true }); B.solid(x - 1.2, y - 0.4, z - 0.6, x + 1.2, y + 1.04, z + 0.6, 'wood', true); },
    wreck(x, z, y) { // burnt-out lorry
      const c = 0x4b443d; B.at(x, y, z, 0.0); B.box('metal', -1, 0.6, -2.6, 1, 0.75, 2.6, 0x2c2927).box('metal', -1, 0.75, -0.9, -0.92, 1.35, 2.6, c).box('metal', 0.92, 0.75, -0.9, 1, 1.35, 2.6, c).box('metal', -1, 0.75, 2.52, 1, 1.35, 2.6, c).box('metal', -0.95, 0.75, -1.9, 0.95, 1.3, -0.95, c);
      for (const [a, b] of [[-0.95, -1.9], [0.87, -1.9], [-0.95, -1.03], [0.87, -1.03]]) B.box('metal', a, 1.3, b, a + 0.08, 2.05, b + 0.08, c); B.box('metal', -0.95, 2.05, -1.9, 0.95, 2.1, -0.95, c).box('metal', -0.55, 0.7, -2.9, 0.55, 1.3, -1.9, c);
      for (const s of [-1, 1]) for (const e of [-2.2, 1.3]) B.cyl('metal', s * 0.92 - 0.12, 0.42, e, 0.42, 0.42, 0.24, 0x26231f, { axis: 'x', seg: 12 }); B.home(); B.solid(x - 1.05, y, z - 2.9, x + 1.05, y + 1.35, z + 2.6, 'metal', true); B.solid(x - 0.95, y + 1.35, z - 1.9, x + 0.95, y + 2.1, z - 0.95, 'metal');
    },
  };
  function gableSmall(x, y, z) { for (const s of [1, -1]) { const q = [[x - s * 1.1, y - 0.1, z + s * 0.8], [x + s * 1.1, y - 0.1, z + s * 0.8], [x + s * 1.1, y + 0.55, z], [x - s * 1.1, y + 0.55, z]], uv = [[0, 0], [1, 0], [1, 0.5], [0, 0.5]]; B.quad('wood', q, uv, 0x77695a); B.quad('wood', [q[1], q[0], q[3], q[2]], uv, BEAM); } }

  function railway() {
    const z = EMBANKMENT.z, y = EMBANKMENT.height, end = HALF + 60, at = EMBANKMENT.cross || 0;
    B.box('gravel', -end, y - 0.3, z - 1.75, end, y + 0.06, z + 1.75, 0xffffff, { uv: 1.6, skip: 'B' });
    for (let x = -end; x < end; x += 0.75) if (Math.abs(x - at) > 3.2) B.box('wood', x, y, z - 1.25, x + 0.24, y + 0.12, z + 1.25, 0x8d8274, { uv: 1.8, skip: 'B' });
    for (const s of [-0.75, 0.75]) B.box('metal', -end, y + 0.1, z + s - 0.035, end, y + 0.24, z + s + 0.035, 0x8d8780, { uv: 1.5, skip: 'B' });
    B.box('wood', at - 3.2, y, z - 1.9, at + 3.2, y + 0.2, z + 1.9, 0x6c5b48, { uv: 2, turn: true, skip: 'B' }); // crossing deck
    for (const s of [-1, 1]) { const x = at + s * 4.6, q = z + s * 3.1, g = ground(x, q); B.box('wood', x - 0.1, g, q - 0.1, x + 0.1, g + 1.1, q + 0.1, 0xd8d3c4); B.at(x, g + 1.05, q, s > 0 ? 3.1416 : 0, 0, 1.15); for (let i = 0; i < 6; i++) B.box('wood', i * 0.8, -0.05, -0.05, i * 0.8 + 0.8, 0.05, 0.05, i % 2 ? 0xe9e4d8 : 0xa82a2a); B.home(); } // raised barriers
    const wire = []; for (let x = 5 - HALF; x <= HALF - 5; x += 27) { const q = z - 7.6, g = ground(x, q); B.cyl('wood', x, g, q, 0.12, 0.09, 6.2, 0x968b7b, { seg: 7 }); B.box('wood', x - 0.05, g + 5.5, q - 0.75, x + 0.05, g + 5.62, q + 0.75, BEAM); B.solid(x - 0.14, g, q - 0.14, x + 0.14, g + 6.2, q + 0.14, 'wood'); wire.push([x, g + 5.7, q]); }
    for (let i = 1; i < wire.length; i++) for (const o of [-0.65, 0.65]) for (let k = 0; k < 6; k++) { const p = (t) => [wire[i - 1][0] + 27 * t, wire[i - 1][1] + (wire[i][1] - wire[i - 1][1]) * t - 2.4 * t * (1 - t), wire[i][2] + o], a = p(k / 6), b = p((k + 1) / 6), up = (v) => [v[0], v[1] + 0.02, v[2]]; B.quad('metal', [a, b, up(b), up(a)], [[0, 0], [1, 0], [1, 0], [0, 0]], 0x222222); B.quad('metal', [b, a, up(a), up(b)], [[0, 0], [1, 0], [1, 0], [0, 0]], 0x222222); }
    for (const [type, x0, x1] of TRAIN) stock(type, x0, x1, y + 0.24, z);
  }
  function stock(type, x0, x1, y, z) {
    const c = (x0 + x1) / 2, L = x1 - x0, w = 1.45, wheels = (r, n) => { for (let i = 0; i < n; i++) for (const s of [-0.78, 0.7]) B.cyl('metal', x0 + 1 + (i * (L - 2)) / (n - 1), y + r, z + s, r, r, 0.08, 0x3d3935, { axis: 'z', seg: 14 }); };
    B.box('metal', x0 + 0.1, y + 0.75, z - 1.2, x1 - 0.1, y + 0.95, z + 1.2, 0x2f2d2a); for (const x of [x0 - 0.35, x1 - 0.05]) for (const s of [-0.85, 0.85]) B.cyl('metal', x, y + 0.9, z + s, 0.16, 0.16, 0.4, IRON, { axis: 'x' });
    if (type === 'freight') {
      wheels(0.45, 4); B.box('wood', x0 + 0.2, y + 0.95, z - w, x1 - 0.2, y + 3.2, z + w, 0x7d4b38, { uv: 1.8 });
      for (const s of [-1, 1]) { const q = z + s * w; for (let x = x0 + 0.2; x <= x1 - 0.2; x += (L - 0.4) / 6) B.box('metal', x - 0.05, y + 0.95, q - 0.05, x + 0.05, y + 3.2, q + 0.05, 0x3f3a35); B.box('wood', c - 0.9, y + 1, q - 0.09, c + 0.9, y + 3.1, q + 0.09, 0x6a3f30, { uv: 1.2 }); }
      B.at(c, y + 3.2, z); for (const [a, h] of [[1.55, 0], [1.1, 0.18], [0.5, 0.3]]) B.box('metal', -L / 2 + 0.1, h - 0.1, -a, L / 2 - 0.1, h + 0.08, a, 0x55504a); B.home();
    } else if (type === 'armoured') {
      wheels(0.45, 4); B.box('metal', x0 + 0.3, y + 0.5, z - w, x1 - 0.3, y + 2.7, z + w, OLIVE, { uv: 3 }); B.box('metal', x0 + 1.6, y + 2.7, z - 1.15, x1 - 1.6, y + 3.0, z + 1.15, OLIVE);
      for (const s of [-1, 1]) for (let x = x0 + 1.4; x < x1 - 1; x += 1.7) B.box('metal', x - 0.22, y + 1.9, z + s * w - 0.03, x + 0.22, y + 2.08, z + s * w + 0.03, 0x1d1c1a);
      for (const s of [-1, 1]) for (let x = x0 + 0.5; x < x1 - 0.4; x += 0.42) for (const h of [0.62, 2.58]) B.box('metal', x - 0.025, y + h, z + s * (w + 0.01) - 0.012, x + 0.025, y + h + 0.05, z + s * (w + 0.01) + 0.012, 0x4c503b);
      const t = c + (x0 < 40 ? -1.6 : 1.6); B.cyl('metal', t, y + 3, z, 1.15, 1.05, 0.95, 0x6b6448, { seg: 16 }); B.cyl('metal', t, y + 3.95, z, 0.35, 0.3, 0.3, OLIVE); B.cyl('metal', t, y + 3.45, z + 0.8, 0.1, 0.07, 2.2, 0x35342f, { axis: 'z' });
    } else {
      wheels(0.62, 5); B.cyl('metal', x0 + 0.4, y + 2.0, z, 0.85, 0.85, L - 4, 0x43473a, { axis: 'x', seg: 18 }); B.box('metal', x1 - 3.7, y + 0.95, z - w, x1 - 0.3, y + 3.5, z + w, OLIVE, { uv: 3 }); B.box('metal', x0 + 0.3, y + 0.7, z - w, x1 - 3.7, y + 1.9, z - w + 0.12, OLIVE).box('metal', x0 + 0.3, y + 0.7, z + w - 0.12, x1 - 3.7, y + 1.9, z + w, OLIVE);
      B.cyl('metal', x0 + 1.3, y + 2.75, z, 0.2, 0.28, 0.9, 0x2b2a27); B.cyl('metal', x0 + 3.2, y + 2.7, z, 0.35, 0.3, 0.55, 0x43473a);
    }
    B.solid(x0 - 0.3, y - 0.4, z - w, x1 + 0.3, y + (type === 'freight' ? 3.4 : type === 'loco' ? 2.85 : 3), z + w, type === 'freight' ? 'wood' : 'metal');
  }

  function windmill() {
    const { x, z } = WINDMILL; B.lift = WINDMILL.y || 0; B.cyl('stone', x, -0.1, z, 2.2, 1.9, 0.9, 0xffffff, { seg: 12, uv: 2 }); for (const a of [0.78, -0.78]) B.at(x, 1, z, a).box('wood', -2.2, -0.2, -0.15, 2.2, 0.15, 0.15, BEAM); B.home();
    B.box('wood', x - 2.3, 1.4, z - 2.7, x + 2.3, 8, z + 2.7, 0x6d5b49, { uv: 2.2 }); gable([x - 2.3, z - 2.7, x + 2.3, z + 2.7], 8, false, 'wood', 2, 'wood', 0x6d5b49, 2, 0x77695a, 0.9, 0.35);
    B.box('wood', x - 0.5, 1.5, z - 2.76, x + 0.5, 3.4, z - 2.7, 0x43362a); B.solid(x - 2.2, 0, z - 2.2, x + 2.2, 1.4, z + 2.2, 'stone'); B.solid(x - 2.3, 1.4, z - 2.7, x + 2.3, 8, z + 2.7, 'wood'); B.lift = 0;
  }

  function revet() { // planks and stakes along the fighting trenches, loose sandbags on the lip
    for (const { r, d } of TRENCHES) {
      if (d < 1.1) continue; const [x0, z0, x1, z1] = r, ax = x1 - x0 > z1 - z0, len = ax ? x1 - x0 : z1 - z0;
      const covered = (x, z) => TRENCHES.some((t) => t.r !== r && x > t.r[0] - 0.2 && x < t.r[2] + 0.2 && z > t.r[1] - 0.2 && z < t.r[3] + 0.2);
      for (const s of [0, 1]) for (let a = 1; a < len - 1; a += 1) {
        const px = ax ? x0 + a + 0.5 : s ? x1 : x0, pz = ax ? (s ? z1 : z0) : z0 + a + 0.5; if (covered(px, pz)) continue;
        const ry = ax ? (s ? 3.1416 : 0) : s ? -1.5708 : 1.5708; // local +z points into the trench
        const h = ground(px, pz), g = h > 0.6 ? h : Math.min(h, 0.02); B.at(px, g - d, pz, ry).quad('wood', [[-0.5, 0.03, 0.85], [0.5, 0.03, 0.85], [0.5, d - 0.02, 0.06], [-0.5, d - 0.02, 0.06]], [[0, a * 0.5], [0, a * 0.5 + 0.5], [0.72, a * 0.5 + 0.5], [0.72, a * 0.5]], a % 3 ? 0x8b775c : 0x7d6a52, 0.6);
        if (a % 2) B.at(px, g - d, pz + 0, ry, -0.588).box('wood', -0.05, -0.4, 0.72, 0.05, 1.12, 0.8, 0x958a78, { uv: 1 });
        if (s && ax && R() < 0.8) { const x = px + (R() - 0.5) * 0.3, z = pz + 0.35; sacks.push([x, ground(x, z) + 0.07, z, (R() - 0.5) * 0.4, 1]); }
      }
      B.home();
    }
  }

  for (const b of BUILDINGS) { B.lift = b.y || 0; building(b); } B.lift = 0;
  WALLS.forEach(run);
  for (const [t, x, z, q] of PROPS) { const y = Math.min(ground(x, z), ground(x + 0.8, z), ground(x - 0.8, z), ground(x, z + 0.8), ground(x, z - 0.8)); PROP[t](x, z, y, q); }
  revet();
  if (EMBANKMENT) railway(); if (WINDMILL) windmill();
  if (SIGNPOST) { // village name board
    const [x, z] = SIGNPOST;
    B.at(x, ground(x, z), z).box('wood', -0.95, 0, -0.05, -0.83, 2.1, 0.05, TRIM).box('wood', 0.83, 0, -0.05, 0.95, 2.1, 0.05, TRIM).box('wood', -1.05, 1.45, -0.04, 1.05, 2.05, 0.04, TRIM);
    B.quad('sign', [[-1, 1.5, 0.05], [1, 1.5, 0.05], [1, 2, 0.05], [-1, 2, 0.05]], [[0, 0], [1, 0], [1, 0.5], [0, 0.5]]); B.home();
  }
  DRESS?.(B, ground, { rng: R, flag, sacks, windows, wall, wallPiece, rooms: Rooms });
}
