// Collision queries and pathfinding over the map's axis-aligned boxes.
import { HALF as SIZE } from './layout.js';
import { clamp } from './util.js';

const CELL = 4;                              // broadphase, metres
const F = 4;                                 // fine clearance grid, 0.25 m
// Each map has its own size, so every Nav keeps HALF, N (broadphase cells), FN (fine cells) and W (path cells, 1 m) along one side.
const RADIUS = 0.46, STEP = 0.45, HEAD = 1.75;

export class Nav {
  constructor(THREE, terrain, colliders, material) {
    const W = 2 * SIZE; this.HALF = SIZE; this.N = W / CELL; this.FN = W * F + 1; this.W = W;
    this.THREE = THREE; this.terrain = terrain; this.colliders = colliders; this.material = material;
    this.g = new Float32Array(W * W); this.from = new Int32Array(W * W); this.seen = new Uint32Array(W * W); this.done = new Uint32Array(W * W); this.stamp = 0;
    this.rebuild();
  }
  rebuild() {
    const { HALF, N, FN, W } = this;
    this.cells = Array.from({ length: N * N }, () => []);
    this.fine = new Uint8Array(FN * FN);
    this.edges = this.colliders.filter((b) => b.boundary);
    const h = this.terrain.height, idx = (v) => clamp(Math.floor((v + HALF) / CELL), 0, N - 1);
    for (const b of this.colliders) {
      if (!b.boundary) for (let j = idx(b.min.z); j <= idx(b.max.z); j++) for (let i = idx(b.min.x); i <= idx(b.max.x); i++) this.cells[j * N + i].push(b);
      const f0 = (v) => clamp(Math.ceil((v - RADIUS + HALF) * F), 0, FN - 1), f1 = (v) => clamp(Math.floor((v + RADIUS + HALF) * F), 0, FN - 1);
      for (let j = f0(b.min.z); j <= f1(b.max.z); j++) for (let i = f0(b.min.x); i <= f1(b.max.x); i++) {
        const y = h(i / F - HALF, j / F - HALF);
        if (b.max.y > y + STEP && b.min.y < y + HEAD) this.fine[j * FN + i] = 1;
      }
    }
    // Path grid: open cells, their ground height, and a small cost for hugging walls.
    this.y = new Float32Array(W * W); this.cost = new Float32Array(W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i; this.y[k] = h(i + 0.5 - HALF, j + 0.5 - HALF);
      this.cost[k] = this.fine[(j * F + 2) * FN + i * F + 2] ? 0 : 1;
    }
    for (let j = 1; j < W - 1; j++) for (let i = 1; i < W - 1; i++) {
      const k = j * W + i; if (!this.cost[k]) continue;
      if (!this.cost[k - 1] || !this.cost[k + 1] || !this.cost[k - W] || !this.cost[k + W]) this.cost[k] = 1.35;
    }
    // The largest connected region is the playable one. Targets snap into it.
    this.region = new Int32Array(W * W); let id = 0, best = 0; this.main = 0; this.regions = [];
    for (let s = 0; s < W * W; s++) {
      if (!this.cost[s] || this.region[s]) continue;
      const q = [s]; this.region[s] = ++id;
      for (let n = 0; n < q.length; n++) this.neighbours(q[n], (k) => { if (!this.region[k]) { this.region[k] = id; q.push(k); } });
      this.regions.push(q.length);
      if (q.length > best) { best = q.length; this.main = id; }
    }
  }
  // One box has come (add) or gone: update only the ground around it. Much faster than rebuild().
  // It assumes the box leaves a way round, as a vehicle in a street does.
  patch(b, add) {
    const { HALF, N, FN, W } = this;
    const h = this.terrain.height, idx = (v) => clamp(Math.floor((v + HALF) / CELL), 0, N - 1), near = new Set();
    for (let j = idx(b.min.z); j <= idx(b.max.z); j++) for (let i = idx(b.min.x); i <= idx(b.max.x); i++) { const c = this.cells[j * N + i], at = c.indexOf(b); if (add && at < 0) c.push(b); else if (!add && at >= 0) c.splice(at, 1); }
    const lo = (v) => clamp(Math.floor(v + HALF) - 1, 1, W - 2), i0 = lo(b.min.x), i1 = lo(b.max.x) + 2, j0 = lo(b.min.z), j1 = lo(b.max.z) + 2; // metre cells
    for (let j = idx(j0 - 1 - HALF); j <= idx(j1 + 2 - HALF); j++) for (let i = idx(i0 - 1 - HALF); i <= idx(i1 + 2 - HALF); i++) for (const c of this.cells[j * N + i]) near.add(c);
    const f1x = (i1 + 1) * F, f1z = (j1 + 1) * F, open = new Set();
    for (let j = j0 * F; j <= f1z; j++) for (let i = i0 * F; i <= f1x; i++) {
      const x = i / F - HALF, z = j / F - HALF, y = h(x, z); let shut = x < 1 - HALF || z < 1 - HALF ? 1 : 0;
      for (const c of near) if (x >= c.min.x - RADIUS && x <= c.max.x + RADIUS && z >= c.min.z - RADIUS && z <= c.max.z + RADIUS && c.max.y > y + STEP && c.min.y < y + HEAD) { shut = 1; break; }
      for (const c of this.edges) if (x >= c.min.x - RADIUS && x <= c.max.x + RADIUS && z >= c.min.z - RADIUS && z <= c.max.z + RADIUS) shut = 1;
      this.fine[j * FN + i] = shut;
    }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * W + i, free = !this.fine[(j * F + 2) * FN + i * F + 2]; if (free && !this.cost[k]) open.add(k); this.cost[k] = free ? 1 : 0; if (!free) this.region[k] = 0; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * W + i; if (this.cost[k] && (!this.cost[k - 1] || !this.cost[k + 1] || !this.cost[k - W] || !this.cost[k + W])) this.cost[k] = 1.35; }
    // Reopened ground joins the region it touches.
    for (let grown = true; grown && open.size;) { grown = false; for (const k of open) this.neighbours(k, (n) => { if (open.has(k) && this.region[n]) { this.region[k] = this.region[n]; open.delete(k); grown = true; } }); }
  }
  neighbours(k, fn) {
    const { FN, W } = this;
    const i = k % W, j = (k / W) | 0, c = this.cost, f = this.fine, m = (j * F + 2) * FN + i * F + 2;
    // Also test the midpoint, so thin fences between two open cells still block.
    const e = i < W - 1 && c[k + 1] && !f[m + 2] && !f[m + 1] && !f[m + 3], w = i > 0 && c[k - 1] && !f[m - 2] && !f[m - 1] && !f[m - 3];
    const s = j < W - 1 && c[k + W] && !f[m + 2 * FN] && !f[m + FN] && !f[m + 3 * FN], n = j > 0 && c[k - W] && !f[m - 2 * FN] && !f[m - FN] && !f[m - 3 * FN];
    if (e) fn(k + 1, 1); if (w) fn(k - 1, 1); if (s) fn(k + W, 1); if (n) fn(k - W, 1);
    const dg = (dx, dz) => c[k + dz * W + dx] && !f[m + dz * FN + dx] && !f[m + 2 * (dz * FN + dx)] && !f[m + 3 * (dz * FN + dx)];
    if (e && s && dg(1, 1)) fn(k + W + 1, 1.4142); if (e && n && dg(1, -1)) fn(k - W + 1, 1.4142);
    if (w && s && dg(-1, 1)) fn(k + W - 1, 1.4142); if (w && n && dg(-1, -1)) fn(k - W - 1, 1.4142);
  }
  isClear(x, z) {
    const { HALF, FN } = this;
    const i = Math.round((x + HALF) * F), j = Math.round((z + HALF) * F);
    return i > 0 && j > 0 && i < FN && j < FN && !this.fine[j * FN + i];
  }
  // Whether plants can grow at a place: nothing solid stands there. Places out of bounds count as free.
  grows(x, z) {
    const { HALF, N } = this, y = this.terrain.height(x, z), at = (v) => clamp(Math.floor((v + HALF) / CELL), 0, N - 1);
    return !this.cells[at(z) * N + at(x)].some((b) => x > b.min.x - 0.12 && x < b.max.x + 0.12 && z > b.min.z - 0.12 && z < b.max.z + 0.12 && b.max.y > y + 0.1 && b.min.y < y + 0.7);
  }
  // Nearest cell of the main region, or -1.
  snap(x, z) {
    const { HALF, W } = this;
    const i0 = clamp(Math.floor(x + HALF), 0, W - 1), j0 = clamp(Math.floor(z + HALF), 0, W - 1);
    for (let r = 0; r < 24; r++) {
      let best = -1, bd = 1e9;
      for (let j = Math.max(0, j0 - r); j <= Math.min(W - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(W - 1, i0 + r); i++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || this.region[j * W + i] !== this.main) continue;
        const d = Math.hypot(i + 0.5 - HALF - x, j + 0.5 - HALF - z); if (d < bd) { bd = d; best = j * W + i; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  walkable(x, z) { return this.isClear(x, z) && this.region[Math.floor(z + this.HALF) * this.W + Math.floor(x + this.HALF)] === this.main; }
  straight(ax, az, bx, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2);
    for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; if (!this.isClear(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }
  // risk (optional) { cell, n, half, data }: extra cost per metre on a coarser grid, for ground worth going round.
  findPath(from, to, risk = null) {
    const { HALF, W } = this;
    const V = this.THREE.Vector3, h = this.terrain.height, s = this.snap(from.x, from.z), t = this.snap(to.x, to.z);
    if (s < 0 || t < 0) return [];
    const { g, from: prev, seen, done, cost, y } = this, st = ++this.stamp, ti = t % W, tj = (t / W) | 0;
    const greed = risk ? 1.3 : 1.001; // with extra costs a slightly longer way is fine, a slow search is not
    const est = (k) => { const a = Math.abs((k % W) - ti), b = Math.abs(((k / W) | 0) - tj); return (a + b - 0.5858 * Math.min(a, b)) * greed; };
    const extra = risk ? (i, j) => risk.data[Math.min(risk.n - 1, ((j + 0.5 - HALF + risk.half) / risk.cell) | 0) * risk.n + Math.min(risk.n - 1, ((i + 0.5 - HALF + risk.half) / risk.cell) | 0)] || 0 : null;
    const heap = [], key = [];
    const push = (k, f) => { let i = heap.length; heap.push(k); key.push(f); while (i) { const p = (i - 1) >> 1; if (key[p] <= f) break; heap[i] = heap[p]; key[i] = key[p]; i = p; } heap[i] = k; key[i] = f; };
    const pop = () => {
      const r = heap[0], k = heap.pop(), f = key.pop(), n = heap.length;
      if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && key[c + 1] < key[c]) c++; if (key[c] >= f) break; heap[i] = heap[c]; key[i] = key[c]; i = c; } heap[i] = k; key[i] = f; }
      return r;
    };
    g[s] = 0; seen[s] = st; prev[s] = -1; push(s, est(s));
    while (heap.length) {
      const k = pop(); if (k === t) break; if (done[k] === st) continue; done[k] = st;
      this.neighbours(k, (n, d) => {
        const c = g[k] + d * (extra ? cost[n] + extra(n % W, (n / W) | 0) : cost[n]) + Math.abs(y[n] - y[k]) * 0.8;
        if (seen[n] !== st || c < g[n]) { seen[n] = st; g[n] = c; prev[n] = k; push(n, c + est(n)); }
      });
    }
    if (seen[t] !== st) return [];
    const pts = []; for (let k = t; k >= 0; k = prev[k]) pts.push([(k % W) + 0.5 - HALF, ((k / W) | 0) + 0.5 - HALF, g[k]]);
    pts.reverse();
    if (this.isClear(from.x, from.z) && this.straight(from.x, from.z, pts[0][0], pts[0][1])) pts[0] = [from.x, from.z, 0];
    if (this.walkable(to.x, to.z) && this.straight(pts[pts.length - 1][0], pts[pts.length - 1][1], to.x, to.z)) pts.push([to.x, to.z, pts[pts.length - 1][2] + 0.7]);
    // Pull the string tight, but not across ground the path went round on purpose.
    const cheap = (a, b) => {
      if (!extra) return true;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(l) || 1; let c = l;
      for (let q = 0; q < m; q++) c += extra(Math.floor(a[0] + (b[0] - a[0]) * (q + 0.5) / m + HALF), Math.floor(a[1] + (b[1] - a[1]) * (q + 0.5) / m + HALF)) * (l / m);
      return c <= (b[2] - a[2]) * 1.05 + 0.4;
    };
    const out = []; let a = 0; if (this.straight(from.x, from.z, pts[0][0], pts[0][1]) === false) out.push(pts[0]);
    while (a < pts.length - 1) { let b = a + 1; while (b + 1 < pts.length && b - a < 28 && this.straight(pts[a][0], pts[a][1], pts[b + 1][0], pts[b + 1][1]) && cheap(pts[a], pts[b + 1])) b++; out.push(pts[b]); a = b; }
    if (!out.length) out.push(pts[pts.length - 1]);
    return out.map(([x, z]) => new V(x, h(x, z), z));
  }
  raycast(origin, dir, maxDist = 300) {
    const { HALF, N } = this;
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1, dx = dir.x / len, dy = dir.y / len, dz = dir.z / len, { x: ox, y: oy, z: oz } = origin;
    let best = maxDist, box = null, axis = 0;
    // Walk the broadphase cells the ray crosses.
    let i = Math.floor((ox + HALF) / CELL), j = Math.floor((oz + HALF) / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ddx = dx ? CELL / Math.abs(dx) : Infinity, ddz = dz ? CELL / Math.abs(dz) : Infinity;
    let tx = dx ? ((i + (si > 0 ? 1 : 0)) * CELL - HALF - ox) / dx : Infinity, tz = dz ? ((j + (sj > 0 ? 1 : 0)) * CELL - HALF - oz) / dz : Infinity;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    for (let t = 0; t <= best;) {
      if (i >= 0 && j >= 0 && i < N && j < N) for (const b of this.cells[j * N + i]) {
        let t0 = -Infinity, t1 = Infinity, ax = 0;
        const slab = (o, d, inv, lo, hi, a) => {
          if (!d) { if (o < lo || o > hi) t0 = Infinity; return; }
          let p = (lo - o) * inv, q = (hi - o) * inv; if (p > q) { const s = p; p = q; q = s; }
          if (p > t0) { t0 = p; ax = a; } if (q < t1) t1 = q;
        };
        slab(ox, dx, ix, b.min.x, b.max.x, 0); slab(oy, dy, iy, b.min.y, b.max.y, 1); slab(oz, dz, iz, b.min.z, b.max.z, 2);
        if (t0 <= t1 && t0 >= 0 && t0 < best) { best = t0; box = b; axis = ax; }
      }
      if (tx < tz) { t = tx; tx += ddx; i += si; } else { t = tz; tz += ddz; j += sj; }
      if ((i < 0 && si < 0) || (j < 0 && sj < 0) || (i >= N && si > 0) || (j >= N && sj > 0)) break;
    }
    // Ground: march, then bisect.
    const h = this.terrain.height, top = this.terrain.max + 0.01, below = (t) => oy + dy * t - h(ox + dx * t, oz + dz * t);
    let ground = false, a = 0;
    if (oy > top) a = dy < 0 ? (top - oy) / dy : Infinity;
    if (a < best && below(a) > 0) for (let t = a; t < best;) {
      const n = Math.min(t + 0.4, best), y = oy + dy * n;
      if (dy >= 0 && y > top) break;
      if (Math.abs(ox + dx * n) > HALF * 1.6 || Math.abs(oz + dz * n) > HALF * 1.6) break;
      if (below(n) <= 0) { let lo = t, hi = n; for (let q = 0; q < 12; q++) { const m = (lo + hi) / 2; if (below(m) > 0) lo = m; else hi = m; } best = lo; ground = true; break; }
      t = n; if (t >= best) break;
    }
    if (!ground && !box) return null;
    const V = this.THREE.Vector3, point = new V(ox + dx * best, oy + dy * best, oz + dz * best), normal = new V();
    if (ground) this.terrain.normal(point.x, point.z, normal);
    else normal.setComponent(axis, -Math.sign(axis === 0 ? dx : axis === 1 ? dy : dz));
    return { point, normal, distance: best, material: ground ? this.material(point.x, point.z) : box.material };
  }
}
