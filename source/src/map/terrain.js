// Ground heightfield. groundHeight() reads the same triangles that are drawn, so feet and bullets match the picture.
import { HALF, ROADS, EMBANKMENT as E, TRENCHES, TRENCH_SLOPE as TS, CRATERS, BUILDINGS, LAND } from './layout.js';
import { clamp, smooth, fbm, noise, ragged, segDist } from './util.js';

const MARGIN = 75; // ground beyond the edge of the map
// What lies close to a place, sorted once into squares of 8 m, because the ground asks for it hundreds of thousands of times.
const SQUARE = 8;
let owner = null, squares = null;
function nearby(x, z) {
  if (owner !== ROADS) { owner = ROADS; squares = new Map(); } // another battlefield
  const i = Math.floor(x / SQUARE), j = Math.floor(z / SQUARE), k = i * 4096 + j; let s = squares.get(k); if (s) return s;
  const x0 = i * SQUARE, z0 = j * SQUARE, x1 = x0 + SQUARE, z1 = z0 + SQUARE, touches = (r, gap) => r[0] - gap < x1 && r[2] + gap > x0 && r[1] - gap < z1 && r[3] + gap > z0, reach = SQUARE * 0.71 + 4;
  squares.set(k, s = {
    roads: ROADS.flatMap(({ w, pts }) => pts.slice(1).map((b, n) => [...pts[n], ...b, w])).filter(([a, b, c, d, w]) => segDist(x0 + SQUARE / 2, z0 + SQUARE / 2, a, b, c, d) - w < reach),
    trenches: TRENCHES.filter((t) => touches(t.r, 2)), buildings: BUILDINGS.filter((b) => touches(b.r, 4)), craters: CRATERS.filter(([a, b, r]) => touches([a, b, a, b], r * 2.3)),
  });
  return s;
}
// Metres to the edge of the nearest road, or a very large number when none is within 4 m.
export const roadDist = (x, z) => {
  let best = 1e9;
  for (const r of nearby(x, z).roads) best = Math.min(best, segDist(x, z, r[0], r[1], r[2], r[3]) - r[4]);
  return best;
};
export function trenchDepth(x, z) {
  let d = 0;
  for (const { r, d: depth } of nearby(x, z).trenches) {
    const inside = Math.min(x - r[0], r[2] - x, z - r[1], r[3] - z);
    if (inside > 0) d = Math.max(d, Math.min(inside / TS, 1) * depth);
  }
  return d;
}
function craters(x, z) {
  let y = 0;
  for (const [cx, cz, cr, cd] of nearby(x, z).craters) {
    const q = Math.hypot(x - cx, z - cz) / cr;
    if (q < 1.6) y += q < 1 ? -cd * (1 - q * q) + 0.16 * q * q : 0.16 * (1.6 - q) / 0.6;
  }
  return y;
}
function shape(x, z) {
  let y = LAND.height(x, z);
  if (E) { // railway embankment, with a gentler ramp where the road crosses
    const toe = E.toe + 4 * (1 - smooth(3, 7, Math.abs(x - (E.cross || 0))));
    y += E.height * clamp((toe - Math.abs(z - E.z)) / (toe - E.crest), 0, 1);
  }
  return y + craters(x, z) - trenchDepth(x, z);
}

export class Terrain {
  constructor() {
    const EDGE = this.edge = HALF + MARGIN;
    const lines = (axis) => {
      const s = new Set();
      for (let v = -HALF; v <= HALF; v += 1.25) s.add(v);
      for (let v = HALF; v <= EDGE; v += 12.5) { s.add(v); s.add(-v); }
      for (const { r } of TRENCHES) { const a = r[axis], b = r[axis + 2]; [a, a + TS, b - TS, b].forEach((v) => s.add(v)); }
      if (axis && E) [E.crest, E.toe].forEach((v) => { s.add(E.z - v); s.add(E.z + v); });
      const all = [...s].sort((a, b) => a - b), out = [];
      for (const v of all) if (!out.length || v - out[out.length - 1] > 1e-4) out.push(v);
      return Float32Array.from(out);
    };
    this.xs = lines(0); this.zs = lines(1);
    const nx = this.xs.length, nz = this.zs.length;
    this.nx = nx; this.h = new Float32Array(nx * nz); this.max = -1e9;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const y = shape(this.xs[i], this.zs[j]);
      this.h[j * nx + i] = y;
      if (Math.abs(this.xs[i]) <= HALF && Math.abs(this.zs[j]) <= HALF) this.max = Math.max(this.max, y);
    }
    const table = (a) => { const t = new Uint16Array(EDGE * 8 + 1); let k = 0; for (let n = 0; n < t.length; n++) { const v = -EDGE + n / 4; while (k < a.length - 2 && a[k + 1] <= v) k++; t[n] = k; } return t; };
    this.tx = table(this.xs); this.tz = table(this.zs);
    this.height = this.height.bind(this);
  }
  height(x, z) {
    const EDGE = this.edge;
    x = clamp(x, -EDGE, EDGE - 0.01); z = clamp(z, -EDGE, EDGE - 0.01);
    const { xs, zs, h, nx } = this;
    let i = this.tx[((x + EDGE) * 4) | 0], j = this.tz[((z + EDGE) * 4) | 0];
    while (i < xs.length - 2 && xs[i + 1] <= x) i++;
    while (j < zs.length - 2 && zs[j + 1] <= z) j++;
    const u = (x - xs[i]) / (xs[i + 1] - xs[i]), v = (z - zs[j]) / (zs[j + 1] - zs[j]);
    const k = j * nx + i, a = h[k], b = h[k + 1], c = h[k + nx], d = h[k + nx + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  normal(x, z, out) {
    const e = 0.15, h = this.height;
    return out.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize();
  }
  geometry(THREE) {
    const { xs, zs, h, nx } = this, nz = zs.length, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [];
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
      pos[k * 3] = xs[i]; pos[k * 3 + 1] = h[k]; pos[k * 3 + 2] = zs[j];
      uv[k * 2] = xs[i] / 3; uv[k * 2 + 1] = zs[j] / 3;
      if (i < nx - 1 && j < nz - 1) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
}

// Polish fields of 1939 were narrow strips, one per family, with a grassy balk between them.
// kind: 0 stubble, 1 ploughed, 2 left green. balk: 0 to 1.
export function parcel(x, z) {
  const wide = 15, long = 72, px = x + ragged(x, z) * 0.9, v = (z + ragged(z + 90, x) * 0.7 + 400) / long, row = Math.floor(v), u = (px + 500 + row * 6.3 + Math.sin(z / 19) * 0.7) / wide, i = Math.floor(u);
  const edge = Math.min(Math.min(u - i, 1 - (u - i)) * wide, Math.min(v - row, 1 - (v - row)) * long), q = noise(i * 7 + 0.0, row * 13 + 0.0); return { kind: q < 0.55 ? 0 : q < 0.8 ? 1 : 2, balk: smooth(1.7, 0.15, edge) };
}

// Ground cover weights 0..1: bare dirt, stubble field, scorched.
export function cover(x, z) {
  const n = fbm(x / 5 + 9, z / 5 + 9, 0, 3), n2 = fbm(x / 1.6, z / 1.6, 0, 2);
  const near = nearby(x, z);
  let dirt = smooth(0.9, -0.7, roadDist(x, z) + (n2 - 0.5) * 1.8);
  for (const { r, barn } of near.buildings) {
    const d = Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
    if (d < 4) dirt = Math.max(dirt, smooth(barn ? 4 : 2.4, 0, d + (n2 - 0.5) * 2) * 0.9);
  }
  for (const { r } of near.trenches) {
    const d = Math.max(r[0] - x, x - r[2], r[1] - z, z - r[3]);
    if (d < 2) dirt = Math.max(dirt, smooth(1.7, 0.1, d + (n2 - 0.5) * 1.4));
  }
  const rail = E ? Math.abs(z - E.z) : 99; if (rail < 3.2) dirt = Math.max(dirt, smooth(3.2, 2, rail + n2 * 0.6));
  dirt = Math.max(dirt, smooth(0.62, 0.78, n) * 0.6);
  let burnt = 0;
  for (const [cx, cz, cr] of near.craters) { const q = Math.hypot(x - cx, z - cz) / cr + (n2 - 0.5) * 0.6; if (q < 1.9) { burnt = Math.max(burnt, smooth(1.7, 0.4, q)); dirt = Math.max(dirt, smooth(1.5, 0.9, q)); } }
  return LAND.cover(x, z, dirt, burnt, n2);
}
