// Geometry kit: builds one merged mesh out of many shaped parts, with per-vertex colour, surface type and baked occlusion.
import * as THREE from 'three';

export const KIND = { plain: 0, cloth: 1, skin: 2, wood: 3, leather: 4, camo: 5, paint: 6, earth: 7, canvas: 9, helmet: 27 };
// c colour, r roughness, m metalness, k surface kind
export const mat = (c, r = 0.8, m = 0, k = 0) => ({ c: new THREE.Color(c), r, m, k });

const M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), EU = new THREE.Euler();
const V = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3();

export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.surf = []; this.si = []; this.map = []; this.sw = []; this.idx = []; this.aoFrom = 0; this.triFrom = 0; this.skinned = false; }

  // opts: p position, r euler, s scale, w bone index or (x,y,z)=>[[bone,weight],...], tint (x,y,z,colour)=>void
  add(g, m, o = {}) {
    const s = o.s === undefined ? 1 : o.s;
    M.compose(P.fromArray(o.p || [0, 0, 0]), Q.setFromEuler(EU.fromArray(o.r || [0, 0, 0])), Array.isArray(s) ? S.fromArray(s) : S.setScalar(s));
    if (o.m) M.premultiply(o.m);
    N.getNormalMatrix(M);
    const flip = M.determinant() < 0, base = this.pos.length / 3, p = g.attributes.position, n = g.attributes.normal, c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i).applyMatrix4(M);
      const { x, y, z } = V;
      this.pos.push(x, y, z);
      V.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); this.nor.push(V.x, V.y, V.z);
      c.copy(m.c); if (o.tint) o.tint(x, y, z, c);
      this.col.push(c.r, c.g, c.b); this.surf.push(m.r, m.m, m.k, 1); this.map.push(-1, 0);
      if (o.w !== undefined) {
        this.skinned = true;
        const w = typeof o.w === 'number' ? [[o.w, 1]] : o.w(x, y, z);
        for (let j = 0; j < 4; j++) { this.si.push(w[j] ? w[j][0] : 0); this.sw.push(w[j] ? w[j][1] : 0); }
      }
    }
    const ix = g.index, count = ix ? ix.count : p.count;
    for (let i = 0; i < count; i += 3) {
      const a = base + (ix ? ix.getX(i) : i), b = base + (ix ? ix.getX(i + 1) : i + 1), d = base + (ix ? ix.getX(i + 2) : i + 2);
      flip ? this.idx.push(a, d, b) : this.idx.push(a, b, d);
    }
    return this;
  }

  // Finished mesh with its own weights and map, and perhaps a shade of colour per corner (c, 128 = unchanged). flip mirrors it across x; bones maps a bone index to another, tile picks one of the sixteen faces in the picture of faces,
  // u changes where on the picture of folds a point looks, cut and above leave out what lies below or above a height, w may give a point other weights.
  raw(k, m, o = {}) {
    const base = this.pos.length / 3, s = o.flip ? -1 : 1; this.skinned = true;
    for (let i = 0; i < k.count; i++) {
      this.pos.push(k.p[i * 3] * s, k.p[i * 3 + 1], k.p[i * 3 + 2]); this.nor.push(k.n[i * 3] * s, k.n[i * 3 + 1], k.n[i * 3 + 2]);
      k.c ? this.col.push(m.c.r * k.c[i * 3] / 128, m.c.g * k.c[i * 3 + 1] / 128, m.c.b * k.c[i * 3 + 2] / 128) : this.col.push(m.c.r, m.c.g, m.c.b); this.surf.push(m.r, m.m, m.k, 1); o.plain ? this.map.push(-1, 0) : o.tile ? this.map.push((o.tile[0] + k.u[i * 2]) / 4, (4 - o.tile[1] + k.u[i * 2 + 1]) / 5) : this.map.push(o.u ? o.u(k.u[i * 2]) : k.u[i * 2], k.u[i * 2 + 1]);
      const own = o.w && o.w(k.p[i * 3], k.p[i * 3 + 1], k.p[i * 3 + 2]); if (own) { for (let j = 0; j < 4; j++) { this.si.push(own[j]?.[0] ?? 0); this.sw.push(own[j]?.[1] ?? 0); } continue; }
      for (let j = 0; j < 4; j++) { const b = k.j[i * 4 + j]; this.si.push(o.bones ? o.bones(b) : b); this.sw.push(k.w[i * 4 + j]); }
    }
    for (let i = 0; i < k.i.length; i += 3) if (!(o.above && Math.min(k.p[k.i[i] * 3 + 1], k.p[k.i[i + 1] * 3 + 1], k.p[k.i[i + 2] * 3 + 1]) > o.above) && (!o.cut || Math.max(k.p[k.i[i] * 3 + 1], k.p[k.i[i + 1] * 3 + 1], k.p[k.i[i + 2] * 3 + 1]) > o.cut)) s < 0 ? this.idx.push(base + k.i[i], base + k.i[i + 2], base + k.i[i + 1]) : this.idx.push(base + k.i[i], base + k.i[i + 1], base + k.i[i + 2]);
    return this;
  }

  // Move everything from vertex v0 on by its bones, M = one matrix per bone.
  move(M, v0 = 0) {
    const a = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = v0; i < this.pos.length / 3; i++) {
      a.set(0, 0, 0); n.set(0, 0, 0);
      for (let j = 0; j < 4; j++) { const w = this.sw[i * 4 + j]; if (!w) continue; const m = M[this.si[i * 4 + j]]; a.addScaledVector(t.fromArray(this.pos, i * 3).applyMatrix4(m), w); n.addScaledVector(t.fromArray(this.nor, i * 3).transformDirection(m), w); }
      n.normalize(); a.toArray(this.pos, i * 3); n.toArray(this.nor, i * 3);
    }
    return this;
  }

  // Voxel occlusion for everything added since the last bake. size = voxel edge in metres.
  bake(size, strength = 1, steps = 7) {
    const { pos, nor, idx, surf } = this, v0 = this.aoFrom, v1 = pos.length / 3, grid = new Set();
    const key = (x, y, z) => ((x + 512) << 20) | ((y + 512) << 10) | (z + 512);
    for (let i = this.triFrom; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const l = Math.max(Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]), Math.hypot(pos[a] - pos[c], pos[a + 1] - pos[c + 1], pos[a + 2] - pos[c + 2]), Math.hypot(pos[c] - pos[b], pos[c + 1] - pos[b + 1], pos[c + 2] - pos[b + 2]));
      const n = Math.min(60, Math.ceil(l / size * 1.3));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        const f = u / n, g = v / n, h = 1 - f - g;
        grid.add(key(Math.floor((pos[a] * h + pos[b] * f + pos[c] * g) / size), Math.floor((pos[a + 1] * h + pos[b + 1] * f + pos[c + 1] * g) / size), Math.floor((pos[a + 2] * h + pos[b + 2] * f + pos[c + 2] * g) / size)));
      }
    }
    const dirs = [];
    for (let i = 0; i < 40; i++) { const y = 1 - (i + 0.5) / 20, r = Math.sqrt(1 - y * y), t = i * 2.39996; dirs.push([Math.cos(t) * r, y, Math.sin(t) * r]); }
    for (let i = v0; i < v1; i++) {
      const j = i * 3, nx = nor[j], ny = nor[j + 1], nz = nor[j + 2]; let tot = 0, occ = 0;
      for (const d of dirs) {
        const dot = d[0] * nx + d[1] * ny + d[2] * nz; if (dot < 0.25) continue; tot += dot;
        for (let s = 1; s <= steps; s++) {
          const t = s * size;
          if (grid.has(key(Math.floor((pos[j] + nx * size * 1.6 + d[0] * t) / size), Math.floor((pos[j + 1] + ny * size * 1.6 + d[1] * t) / size), Math.floor((pos[j + 2] + nz * size * 1.6 + d[2] * t) / size)))) { occ += dot * (1 - (s - 1) / steps); break; }
        }
      }
      surf[i * 4 + 3] = tot ? Math.max(0.12, 1 - occ / tot * strength) : 1;
    }
    this.aoFrom = v1; this.triFrom = idx.length;
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('surf', f(this.surf, 4)); g.setAttribute('amap', f(this.map, 2));
    if (this.skinned) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', f(this.sw, 4)); }
    g.setIndex(this.idx); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// Appends coarser versions to a geometry's index: corners in the same small cube (size in metres) become one.
// Returns [start, count] of the full version and of each coarse one, for setDrawRange. Costs no extra corners.
export function coarser(g, ...sizes) {
  const p = g.attributes.position, full = Array.from(g.index.array), all = full.slice(), out = [[0, full.length]];
  for (const s of sizes) {
    const cells = new Map(), to = new Uint32Array(p.count), start = all.length, seen = new Set();
    for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) / s)},${Math.round(p.getY(i) / s)},${Math.round(p.getZ(i) / s)}`; if (!cells.has(k)) cells.set(k, i); to[i] = cells.get(k); }
    for (let i = 0; i < full.length; i += 3) {
      const a = to[full[i]], b = to[full[i + 1]], c = to[full[i + 2]]; if (a === b || b === c || a === c) continue;
      const m = Math.min(a, b, c), k = m === a ? `${a},${b},${c}` : m === b ? `${b},${c},${a}` : `${c},${a},${b}`; if (!seen.has(k)) { seen.add(k); all.push(a, b, c); }
    }
    out.push([start, all.length - start]);
  }
  g.setIndex(all); g.setDrawRange(0, full.length); return out;
}

export function fromArrays(pos, idx, nor) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  return g;
}

// Box with chamfered edges that catch the light.
export function box(w, h, d, b = Math.min(w, h, d) * 0.12) {
  const pos = [], nor = [], idx = [], H = [w / 2, h / 2, d / 2], id = {};
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) {
    const s = [x, y, z]; id[x + ',' + y + ',' + z + ',' + a] = pos.length / 3;
    for (let i = 0; i < 3; i++) { pos.push(s[i] * (i === a ? H[i] : H[i] - b)); nor.push(i === a ? s[i] : 0); }
  }
  const tri = (a, b2, c) => {
    const p = i => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), A = p(a), B = p(b2), C = p(c);
    const n = B.clone().sub(A).cross(C.clone().sub(A)); n.dot(A.add(B).add(C)) < 0 ? idx.push(a, c, b2) : idx.push(a, b2, c);
  };
  const quad = (a, b2, c, e) => { tri(a, b2, c); tri(a, c, e); };
  const g = (s, a) => id[s.join(',') + ',' + a];
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3, mk = (sa, su, sv) => { const s = []; s[a] = sa; s[u] = su; s[v] = sv; return s; };
    for (const s of [-1, 1]) quad(g(mk(s, -1, -1), a), g(mk(s, 1, -1), a), g(mk(s, 1, 1), a), g(mk(s, -1, 1), a));
    for (const su of [-1, 1]) for (const sv of [-1, 1]) quad(g(mk(-1, su, sv), u), g(mk(1, su, sv), u), g(mk(1, su, sv), v), g(mk(-1, su, sv), v));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(g([x, y, z], 0), g([x, y, z], 1), g([x, y, z], 2));
  return fromArrays(pos, idx, nor);
}

// Smooth skin through superellipse rings. ring: [t, ra, rb, ca=0, cb=0, e=2]. axis 'y': t=y a=x b=z. axis 'z': t=z a=x b=y.
export function loft(rings, seg = 16, axis = 'y', mod) {
  const pos = [], idx = [], n = rings.length;
  const pt = (t, a, b) => axis === 'y' ? pos.push(a, t, b) : pos.push(a, b, t);
  for (const [t, ra, rb, ca = 0, cb = 0, e = 2] of rings) for (let i = 0; i < seg; i++) {
    const an = i / seg * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), k = mod ? mod(an, t) : 1;
    pt(t, ca + Math.sign(c) * Math.abs(c) ** (2 / e) * ra * k, cb + Math.sign(s) * Math.abs(s) ** (2 / e) * rb * k);
  }
  const up = (rings[n - 1][0] > rings[0][0]) === (axis === 'y');
  const T = (a, b, c) => up ? idx.push(a, b, c) : idx.push(a, c, b);
  for (let r = 0; r < n - 1; r++) for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg, a = r * seg + i, b = r * seg + j, c = a + seg, d = b + seg; T(a, c, b); T(b, c, d);
  }
  const g = fromArrays(pos, idx); const nor = Array.from(g.attributes.normal.array);
  // flat end caps
  for (const [r, sgn] of [[0, -1], [n - 1, 1]]) {
    const R = rings[r], base = pos.length / 3, f = (rings[n - 1][0] > rings[0][0] ? 1 : -1) * sgn, nn = axis === 'y' ? [0, f, 0] : [0, 0, f];
    for (let i = 0; i < seg; i++) { const q = (r * seg + i) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); nor.push(...nn); }
    pt(R[0], R[3] || 0, R[4] || 0); nor.push(...nn);
    for (let i = 0; i < seg; i++) { const a = base + i, b = base + (i + 1) % seg, c = base + seg; sgn > 0 ? T(a, c, b) : T(a, b, c); }
  }
  return fromArrays(pos, idx, nor);
}

// Flat-faced solid between two polygons in x,z with the same point count (hulls, turrets).
// strip: list of [right, left] index pairs, for a roof that bends along its length.
export function frustum(bottom, top, y0, y1, strip) {
  const pos = [], n = bottom.length, cen = p => p.reduce((a, q) => [a[0] + q[0] / n, a[1] + q[1] / n], [0, 0]), cb = cen(bottom), ct = cen(top);
  const mid = new THREE.Vector3((cb[0] + ct[0]) / 2, (y0 + y1) / 2, (cb[1] + ct[1]) / 2);
  const B = bottom.map(q => new THREE.Vector3(q[0], q[2] ?? y0, q[1])), T = top.map(q => new THREE.Vector3(q[0], q[2] ?? y1, q[1]));
  const tri = (a, b, c) => { const m = b.clone().sub(a).cross(c.clone().sub(a)); if (m.lengthSq() < 1e-12) return; const o = a.clone().add(b).add(c).divideScalar(3).sub(mid); for (const v of m.dot(o) < 0 ? [a, c, b] : [a, b, c]) pos.push(v.x, v.y, v.z); };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(B[i], B[j], T[j]); tri(B[i], T[j], T[i]); if (i > 0 && i < n - 1) { tri(B[0], B[i], B[i + 1]); if (!strip) tri(T[0], T[i], T[i + 1]); } }
  if (strip) for (let i = 0; i < strip.length - 1; i++) { const [a, b] = strip[i], [c, e] = strip[i + 1]; for (const t of [[T[a], T[b], T[c]], [T[c], T[b], T[e]]]) { const up = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).y > 0; for (const v of up ? t : [t[0], t[2], t[1]]) pos.push(v.x, v.y, v.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

// Extrude a side profile [[z,y],...] across x from -w/2 to w/2. Convex or concave.
export function prism(profile, w) {
  const sh = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(-z, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
  g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); // shape x -> -z
  return g;
}
// Outline [[x,y],...] as a thin plate facing +Z.
export const plate = (pts, d = 0.004) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: d, bevelEnabled: false });

export const cylY = (r0, r1, h, seg = 14, open = false) => new THREE.CylinderGeometry(r1, r0, h, seg, 1, open);
export const cylZ = (r0, r1, h, seg = 14, open = false) => cylY(r0, r1, h, seg, open).rotateX(-Math.PI / 2); // r1 = front (-Z)
export const cylX = (r, h, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg).rotateZ(Math.PI / 2);
export const ball = (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b);
export const torus = (r, t, a = 6, b = 16, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
export const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
export const tube = (pts, r, seg = 8, rs = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rs);
export const rivet = (r) => new THREE.SphereGeometry(r, 5, 2, 0, Math.PI * 2, 0, Math.PI / 2);
