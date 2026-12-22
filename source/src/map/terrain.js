// Ground heightfield. groundHeight() reads the same triangles that are drawn, so feet and bullets match the picture.
import { HALF, ROADS, EMBANKMENT as E, TRENCHES, TRENCH_SLOPE as TS, CRATERS, BUILDINGS, LAND } from './layout.js';
import { clamp, smooth, fbm, segDist } from './util.js';

const EDGE = 175;
export const roadDist = (x, z) => {
  let best = 1e9;
  for (const r of ROADS) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i];
    best = Math.min(best, segDist(x, z, a[0], a[1], b[0], b[1]) - r.w);
  }
  return best;
};
export function trenchDepth(x, z) {
  let d = 0;
  for (const { r, d: depth } of TRENCHES) {
    const inside = Math.min(x - r[0], r[2] - x, z - r[1], r[3] - z);
    if (inside > 0) d = Math.max(d, Math.min(inside / TS, 1) * depth);
  }
  return d;
}
function craters(x, z) {
  let y = 0;
  for (const [cx, cz, cr, cd] of CRATERS) {
    const q = Math.hypot(x - cx, z - cz) / cr;
    if (q < 1.6) y += q < 1 ? -cd * (1 - q * q) + 0.16 * q * q : 0.16 * (1.6 - q) / 0.6;
  }
  return y;
}
function shape(x, z) {
  if (LAND) return LAND.height(x, z) + craters(x, z) - trenchDepth(x, z);
  // Rolling fields in front, a low swell that hides the attackers' start, rougher ground in the rear woods.
  const field = smooth(46, 56, z), rear = smooth(-69, -78, z);
  let y = (field + rear) * (fbm(x / 17 + 40, z / 17 + 40) - 0.5) * 1.5;
  y += 2.1 * Math.exp(-(((z - 75) / 5) ** 2)) * (0.72 + 0.28 * Math.sin(x / 11));
  // Sunken lane: a covered way up the middle for the attackers.
  if (z > 44 && z < 84) y -= 1.1 * smooth(1.2, -0.9, roadDist(x, z)) * smooth(46, 51, z) * smooth(83, 77, z);
  // Railway embankment, with a gentler ramp where the road crosses.
  const toe = E.toe + 4 * (1 - smooth(3, 7, Math.abs(x)));
  y += E.height * clamp((toe - Math.abs(z - E.z)) / (toe - E.crest), 0, 1);
  y += craters(x, z) - trenchDepth(x, z);
  const out = Math.max(Math.abs(x), Math.abs(z)) - HALF;
  if (out > 0) y += out * 0.07 + (fbm(x / 23, z / 23) - 0.5) * Math.min(out * 0.1, 3);
  return y;
}

export class Terrain {
  constructor() {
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

// Ground cover weights 0..1: bare dirt, stubble field, scorched.
export function cover(x, z) {
  const n = fbm(x / 5 + 9, z / 5 + 9, 0, 3), n2 = fbm(x / 1.6, z / 1.6, 0, 2);
  let dirt = smooth(0.9, -0.7, roadDist(x, z) + (n2 - 0.5) * 1.8);
  for (const { r, barn } of BUILDINGS) {
    const d = Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
    if (d < 4) dirt = Math.max(dirt, smooth(barn ? 4 : 2.4, 0, d + (n2 - 0.5) * 2) * 0.9);
  }
  for (const { r } of TRENCHES) {
    const d = Math.max(r[0] - x, x - r[2], r[1] - z, z - r[3]);
    if (d < 2) dirt = Math.max(dirt, smooth(1.7, 0.1, d + (n2 - 0.5) * 1.4));
  }
  const rail = E ? Math.abs(z - E.z) : 99; if (rail < 3.2) dirt = Math.max(dirt, smooth(3.2, 2, rail + n2 * 0.6));
  dirt = Math.max(dirt, smooth(0.62, 0.78, n) * 0.6);
  let burnt = 0;
  for (const [cx, cz, cr] of CRATERS) { const q = Math.hypot(x - cx, z - cz) / cr + (n2 - 0.5) * 0.6; if (q < 1.9) { burnt = Math.max(burnt, smooth(1.7, 0.4, q)); dirt = Math.max(dirt, smooth(1.5, 0.9, q)); } }
  if (LAND) return LAND.cover(x, z, dirt, burnt, n2);
  const ruin = Math.hypot(Math.max(34 - x, 0, x - 46), Math.max(-36 - z, 0, z + 29)); burnt = Math.max(burnt, smooth(4, 0, ruin + n2 * 2) * 0.8);
  const front = smooth(44.5, 46, z) * smooth(82, 80, z) * smooth(92, 90, Math.abs(x));
  const side = smooth(63, 65, Math.abs(x)) * smooth(88, 86, Math.abs(x)) * smooth(-46, -44, z) * smooth(36, 34, z);
  return [dirt, Math.max(front, side), burnt];
}
