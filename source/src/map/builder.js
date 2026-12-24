// Collects static geometry into one mesh per material and quarter of the map, and collision boxes alongside.
export class Builder {
  constructor(THREE, colliders) {
    this.THREE = THREE; this.colliders = colliders; this.batches = new Map(); this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.low = []; this.c = new THREE.Color();
    this.cache = new Map(); this.split = Infinity; // a second cut across the map, for places with a lot to draw on both sides of it
    this.chunk = 0; // for large maps: cut into squares this big (metres) instead of quarters, so that what is out of view is not drawn
    this.lift = 0; // raises whatever is built, for houses on a hill
    this.rooms = []; // insides of houses and the paint on their walls: { r, top, paint, pattern }, see setRooms in gfx/index.js
    this.panes = []; // window glass that can break, see glass.js
    this.units = []; // things that can break, see breakables.js
    this.wide = new Set(); // materials cut into squares twice as big
    this.whole = new Set(['splinter']); this.flat = new Set(); // materials kept in one piece, and materials that throw no shadow of their own
  }
  at(x, y, z, ry = 0, rx = 0, rz = 0) { this.m.makeRotationFromEuler(new this.THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z); return this; }
  home() { this.m.identity(); return this; }
  linear(hex) { let c = this.cache.get(hex); if (!c) { this.c.set(hex); c = [this.c.r, this.c.g, this.c.b]; this.cache.set(hex, c); } return c; }
  batch(mat, x, z) {
    const c = this.chunk * (this.wide.has(mat) ? 2 : 1), k = this.whole.has(mat) ? mat : this.chunk ? `${mat}|${Math.floor(x / c)}|${Math.floor(z / c)}` : `${mat}|${x > 0 ? 1 : 0}${z > this.split ? 2 : z > -6 ? 1 : 0}`; let b = this.batches.get(k);
    if (!b) this.batches.set(k, b = { mat, pos: [], nor: [], uv: [], col: [], idx: [] }); return b;
  }
  // Corners in order round the face, seen from outside anticlockwise. shade darkens the first two corners.
  quad(mat, p, uv, hex = 0xffffff, shade = 1, tri = false) {
    const V = this.THREE.Vector3, q = p.map((a) => new V(a[0], a[1], a[2]).applyMatrix4(this.m)), n = new V().subVectors(q[1], q[0]).cross(new V().subVectors(q[2], q[0])).normalize();
    const b = this.batch(mat, q[0].x, q[0].z), k = b.pos.length / 3, c = this.linear(hex);
    if (this.lift) for (const a of q) a.y += this.lift;
    q.forEach((a, i) => { const s = i < 2 ? shade : 1; b.pos.push(a.x, a.y, a.z); b.nor.push(n.x, n.y, n.z); b.uv.push(uv[i][0], uv[i][1]); b.col.push(c[0] * s, c[1] * s, c[2] * s); });
    b.idx.push(k, k + 1, k + 2); if (!tri) b.idx.push(k, k + 2, k + 3);
  }
  // A curved skin through rows of points, lit smoothly. from: a point inside, so that the outside is the side that is seen.
  surface(mat, rows, hex, { from, uv = 1.5, map } = {}) {
    const V = this.THREE.Vector3, P = rows.map((r) => r.map((a) => new V(...a))), N = P.map((r) => r.map(() => new V())), h = P.length - 1, w = P[0].length - 1, c = new V(...from), a = new V(), b = new V(), n = new V(); let side = 0; const faces = [];
    for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const q = [P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]]; n.copy(a.subVectors(q[2], q[0]).cross(b.subVectors(q[3], q[1]))); side += n.dot(a.copy(q[0]).add(q[2]).multiplyScalar(0.5).sub(c)); for (const [k, l] of [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]) N[k][l].add(n); faces.push([i, j]); }
    const s = side < 0 ? -1 : 1, t = P[0][0].clone().applyMatrix4(this.m), k = this.batch(mat, t.x, t.z), base = k.pos.length / 3, col = this.linear(hex), turn = new this.THREE.Matrix3().getNormalMatrix(this.m);
    for (let i = 0; i <= h; i++) for (let j = 0; j <= w; j++) { const p = P[i][j], u = map ? map(i, j) : [p.z / uv, (p.y + Math.abs(p.x)) / uv]; a.copy(p).applyMatrix4(this.m); n.copy(N[i][j]).multiplyScalar(s).applyMatrix3(turn).normalize(); k.pos.push(a.x, a.y + this.lift, a.z); k.nor.push(n.x, n.y, n.z); k.uv.push(...u); k.col.push(...col); }
    for (const [i, j] of faces) { const p = base + i * (w + 1) + j, q = p + w + 1; k.idx.push(...(s > 0 ? [p, p + 1, q + 1, p, q + 1, q] : [p, q + 1, p + 1, p, q, q + 1])); }
    return this;
  }
  // One pane of glass, upright, from (x0, y0) to (x1, y1) at depth z of the current place.
  pane(x0, y0, x1, y1, z, whole = true) {
    const V = this.THREE.Vector3, c = new V((x0 + x1) / 2, (y0 + y1) / 2, z).applyMatrix4(this.m), right = new V(1, 0, 0).transformDirection(this.m), normal = new V(0, 0, 1).transformDirection(this.m);
    this.panes.push({ x: c.x, y: c.y + this.lift, z: c.z, w: x1 - x0, h: y1 - y0, right, normal, whole });
  }
  // Everything drawn with the material "splinter" and made solid inside `make` is one thing that breaks as a whole.
  unit(kind, make) { const b = this.batch('splinter', 0, 0), solids = this.colliders.length, boards = (this.boards = []); make(); this.boards = null; this.units.push({ kind, solids: this.colliders.slice(solids), parts: boards.map((at, i) => ({ from: at, end: boards[i + 1] ?? b.pos.length / 3 })) }); return this; }
  // o.uv = texture size in metres, o.turn swaps the texture direction, o.skip = faces to leave out, o.shade = darkening at the foot.
  box(mat, x0, y0, z0, x1, y1, z1, hex, o = {}) {
    if (this.boards && mat === 'splinter') this.boards.push(this.batch(mat, 0, 0).pos.length / 3);
    const s = 1 / (o.uv || 2.4), t = o.turn, sh = o.shade ?? 1, k = o.skip || '';
    const u = (a, b) => (t ? [b * s, a * s] : [a * s, b * s]);
    if (!k.includes('S')) this.quad(mat, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [u(x0, y0), u(x1, y0), u(x1, y1), u(x0, y1)], hex, sh);
    if (!k.includes('N')) this.quad(mat, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [u(-x1, y0), u(-x0, y0), u(-x0, y1), u(-x1, y1)], hex, sh);
    if (!k.includes('E')) this.quad(mat, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [u(-z1, y0), u(-z0, y0), u(-z0, y1), u(-z1, y1)], hex, sh);
    if (!k.includes('W')) this.quad(mat, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [u(z0, y0), u(z1, y0), u(z1, y1), u(z0, y1)], hex, sh);
    if (!k.includes('T')) this.quad(mat, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [u(x0, -z1), u(x1, -z1), u(x1, -z0), u(x0, -z0)], hex);
    if (!k.includes('B')) this.quad(mat, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [u(x0, z0), u(x1, z0), u(x1, z1), u(x0, z1)], hex);
    return this;
  }
  // Upright (axis y) or lying (axis x / z) round bar.
  cyl(mat, x, y, z, r0, r1, len, hex, { axis = 'y', seg = 8, caps = true, uv = 1.5, inside = false } = {}) {
    const P = (a, r, h) => { const c = Math.cos(a) * r, s = Math.sin(a) * r; return axis === 'y' ? [x + s, y + h, z + c] : axis === 'x' ? [x + h, y + s, z + c] : [x + c, y + s, z + h]; };
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * 6.2832, b = ((i + 1) / seg) * 6.2832, ua = a * r0 / uv, ub = b * r0 / uv;
      this.quad(mat, [P(a, r0, 0), P(b, r0, 0), P(b, r1, len), P(a, r1, len)], [[ua, 0], [ub, 0], [ub, len / uv], [ua, len / uv]], hex);
      if (inside) this.quad(mat, [P(b, r0, 0), P(a, r0, 0), P(a, r1, len), P(b, r1, len)], [[ub, 0], [ua, 0], [ua, len / uv], [ub, len / uv]], hex);
      if (caps) { this.quad(mat, [P(a, r1, len), P(b, r1, len), P(0, 0, len)], [[0, 0], [r1, 0], [0, r1]], hex, 1, true); this.quad(mat, [P(b, r0, 0), P(a, r0, 0), P(0, 0, 0)], [[0, 0], [r0, 0], [0, r0]], hex, 1, true); }
    }
    return this;
  }
  solid(x0, y0, z0, x1, y1, z1, material, cover = false) {
    y0 += this.lift; y1 += this.lift;
    const V = this.THREE.Vector3, b = new this.THREE.Box3(new V(Math.min(x0, x1), y0, Math.min(z0, z1)), new V(Math.max(x0, x1), y1, Math.max(z0, z1)));
    b.material = material; this.colliders.push(b); if (cover) this.low.push(b); return b;
  }
  meshes(materials) {
    const T = this.THREE, out = [];
    for (const b of this.batches.values()) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3)); g.setIndex(b.idx);
      const m = new T.Mesh(g, materials[b.mat]); m.castShadow = !this.flat.has(b.mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = `map-${b.mat}`; out.push(m);
    }
    this.batches.clear(); return out;
  }
}
