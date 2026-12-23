// What stays behind: bullet holes for each kind of surface, soot on walls, and shell craters that follow the ground.
const HOLES = 220, CRATERS = 26, G = 12;
export const HOLE = { stone: [0, 1], wood: [2, 3], metal: [4], dirt: [5], sack: [6], soot: [7] };

function noise(THREE) { // smooth random field, 0 to 1
  const L = Float32Array.from({ length: 4096 }, () => Math.random()), at = (x, y) => L[(y & 63) * 64 + (x & 63)];
  const one = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  return (x, y) => one(x, y) * 0.55 + one(x * 2.1 + 7, y * 2.1) * 0.28 + one(x * 4.3, y * 4.3 + 3) * 0.17;
}
// Paints a picture and the normal map that goes with its height. paint(x, y) in -1..1 returns [shade, cover, height] or [r, g, b, cover, height].
function sheet(THREE, cols, rows, size, bump, paint) {
  const W = cols * size, H = rows * size, map = new Uint8Array(W * H * 4), nor = new Uint8Array(W * H * 4), h = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = Math.floor(x / size), r = Math.floor(y / size), p = paint(r * cols + c, ((x % size) + 0.5) / size * 2 - 1, ((y % size) + 0.5) / size * 2 - 1), k = (y * W + x) * 4, [cr, cg, cb, a, hh] = p.length === 5 ? p : [p[0], p[0], p[0], p[1], p[2]];
    map[k] = Math.min(255, cr * 255); map[k + 1] = Math.min(255, cg * 255); map[k + 2] = Math.min(255, cb * 255); map[k + 3] = Math.max(0, Math.min(1, a)) * 255; h[y * W + x] = hh;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const at = (i, j) => h[Math.min(H - 1, Math.max(0, y + j)) * W + Math.min(W - 1, Math.max(0, x + i))], nx = (at(-1, 0) - at(1, 0)) * bump, ny = (at(0, -1) - at(0, 1)) * bump, l = Math.hypot(nx, ny, 1), k = (y * W + x) * 4;
    nor[k] = (nx / l * 0.5 + 0.5) * 255; nor[k + 1] = (ny / l * 0.5 + 0.5) * 255; nor[k + 2] = (1 / l * 0.5 + 0.5) * 255; nor[k + 3] = 255;
  }
  const tex = (d) => { const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return { map: tex(map), normalMap: tex(nor) };
}
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createMarks(ctx) {
  const { THREE, scene } = ctx, n = noise(THREE), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();

  const holes = sheet(THREE, 4, 2, 128, 7, (i, x, y) => {
    const d = Math.hypot(x, y), a = Math.atan2(y, x), rough = n(Math.cos(a) * 1.6 + 10 + i * 5, Math.sin(a) * 1.6 + 10), fine = n(x * 9 + 20 + i * 3, y * 9 + 20), out = step(1, 0.85, d);
    if (i < 2) { // broken plaster or brick: a pale dish with a dark hole
      const R = 0.38 + rough * 0.55, dish = step(R, R - 0.1, d), hole = step(0.2, 0.12, d + (fine - 0.5) * 0.1); return [(0.75 + fine * 0.6 - (d < 0.3 ? 0.25 : 0)) * (1 - hole * 0.95), Math.max(dish, step(0.95, 0.3, d) * 0.28) * out, -dish * (1 - d / R) * 1.4 - hole + fine * 0.25 * dish];
    }
    if (i < 4) { // wood: a small hole with splinters torn along the grain
      const g = Math.hypot(x * 1.9, y * 0.75), split = 0.2 + n(x * 11 + 40 + i * 9, y * 1.2 + 40) * 0.75, torn = step(split, split - 0.16, g), hole = step(0.17, 0.1, d); return [(1.2 + fine * 0.5) * (1 - hole * 0.97), torn * out, -torn * 0.5 - hole + n(x * 14, y * 2) * torn * 0.6];
    }
    if (i === 4) { const hole = step(0.2, 0.13, d), rim = step(0.2, 0.24, d) * step(0.42 + rough * 0.12, 0.28, d); return [(1.7 * rim + 0.3) * (1 - hole * 0.97), Math.max(hole, rim, step(0.8, 0.2, d) * 0.35) * out, rim * 0.7 - hole]; } // bright bare metal round the hole
    if (i === 5) { const R = 0.35 + rough * 0.5; return [0.35 + fine * 0.4, step(R + 0.1, R - 0.25, d) * 0.9 * out, -step(R, 0, d) * 1.2 + fine * 0.3]; }
    if (i === 6) { const g = Math.hypot(x * 0.8, y * 1.8), R = 0.24 + rough * 0.2, tear = step(R, R - 0.1, g), fray = step(R + 0.2, R, g); return [tear > 0.5 ? 0.25 : 0.95, Math.max(tear, fray * 0.6 * fine * 1.6) * out, -tear]; }
    return [0.5, step(0.35 + rough * 0.75, 0.05, d) * 0.85 * (0.65 + fine * 0.6) * out, 0]; // soot
  });
  const mat = new THREE.MeshStandardMaterial({ ...holes, normalScale: new THREE.Vector2(1, 1), roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const cells = new THREE.InstancedBufferAttribute(new Float32Array(HOLES), 1), plane = new THREE.PlaneGeometry(1, 1); plane.setAttribute('aCell', cells);
  mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvec2 cellAt = (vec2(mod(aCell, 4.), floor(aCell / 4.)) + .02 + uv * .96) / vec2(4., 2.); vMapUv = cellAt; vNormalMapUv = cellAt;'); };
  const mesh = new THREE.InstancedMesh(plane, mat, HOLES); mesh.name = 'fx-holes'; mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.raycast = () => {}; mesh.setColorAt(0, c.setRGB(1, 1, 1)); mesh.userData.moves = true; scene.add(mesh);
  let next = 0;

  // One crater picture, turned a different way each time.
  const pit = sheet(THREE, 1, 1, 256, 5, (_, x, y) => {
    const d = Math.hypot(x, y), a = Math.atan2(y, x), wide = 0.3 + n(Math.cos(a) * 1.5 + 5, Math.sin(a) * 1.5 + 5) * 0.18, clod = n(x * 13 + 30, y * 13 + 30), grain = n(x * 40, y * 40), ray = n(Math.cos(a) * 6 + 20, Math.sin(a) * 6 + 20);
    const inside = step(wide, wide * 0.35, d), rim = step(wide * 0.6, wide, d) * step(wide + 0.2, wide, d), spread = step(0.55 + ray * 0.75, 0.3, d) * step(1, 0.8, d);
    const lit = 0.25 + clod * 0.5 + grain * 0.25, burnt = 1 - 0.78 * step(wide + 0.12, 0.05, d); // scorched in the middle, fresh earth on the rim
    return [lit * 1.05 * burnt, lit * 0.98 * burnt, lit * 0.9 * burnt, Math.max(inside, rim, spread * (0.3 + clod * 1.05)), -inside * 2.2 + rim * 1.5 + clod * 0.6 * (0.3 + spread) + grain * 0.12];
  });
  const N = G * G, verts = new Float32Array(CRATERS * N * 3), norm = new Float32Array(CRATERS * N * 3), uv = new Float32Array(CRATERS * N * 2), col = new Float32Array(CRATERS * N * 3), idx = [];
  for (let k = 0; k < CRATERS; k++) for (let j = 0; j < G - 1; j++) for (let i = 0; i < G - 1; i++) { const a = k * N + j * G + i; idx.push(a, a + G, a + 1, a + 1, a + G, a + G + 1); }
  const geo = new THREE.BufferGeometry(); geo.setIndex(idx); [['position', verts, 3], ['normal', norm, 3], ['uv', uv, 2], ['color', col, 3]].forEach(([name, d, z]) => geo.setAttribute(name, new THREE.BufferAttribute(d, z).setUsage(THREE.DynamicDrawUsage)));
  const earth = new THREE.MeshStandardMaterial({ ...pit, normalScale: new THREE.Vector2(1, 1), roughness: 1, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -8 });
  const pits = new THREE.Mesh(geo, earth); pits.name = 'fx-craters'; pits.frustumCulled = false; pits.receiveShadow = true; pits.renderOrder = 1; pits.raycast = () => {}; pits.visible = false; pits.userData.moves = true; geo.setDrawRange(0, 0); scene.add(pits);
  let nextPit = 0, used = 0;

  return {
    /** kind: a list of cells from HOLE. color: the material that shows where the surface is broken. */
    hole(kind, p, normal, size, color, upright = false) {
      q.setFromUnitVectors(Z, normal); if (!upright) q.multiply(q2.setFromAxisAngle(Z, Math.random() * 6.283));
      mesh.setMatrixAt(next, m.compose(v.copy(p).addScaledVector(normal, 0.006 + next * 2e-5), q, s.set(size, size, 1))); mesh.setColorAt(next, c.setRGB(...color)); cells.setX(next, kind[(Math.random() * kind.length) | 0]);
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = cells.needsUpdate = true; next = (next + 1) % HOLES; mesh.count = Math.max(mesh.count, next || HOLES);
    },
    /** A crater of `size` metres across, laid over the shape of the ground. */
    crater(p, size, color) {
      const h = ctx.map?.groundHeight; if (!h) return; const o = nextPit * N, turn = Math.random() * 6.283, cs = Math.cos(turn), sn = Math.sin(turn), lift = 0.025 + nextPit * 0.0006, e = 0.25;
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
        const u = i / (G - 1), w = j / (G - 1), a = (u - 0.5) * size, b = (w - 0.5) * size, x = p.x + a * cs - b * sn, z = p.z + a * sn + b * cs, k = o + j * G + i, r = Math.hypot(u - 0.5, w - 0.5) * 2;
        const rim = 0.045 * size * 0.4 * step(0.15, 0.42, r) * step(0.75, 0.42, r); // a real rim, so that it stands out seen from low down
        verts.set([x, h(x, z) + lift + rim, z], k * 3); uv.set([u, w], k * 2); v.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(); norm.set([v.x, v.y, v.z], k * 3); col.set(color, k * 3);
      }
      for (const a of Object.values(geo.attributes)) { a.clearUpdateRanges(); a.addUpdateRange(o * a.itemSize, N * a.itemSize); a.needsUpdate = true; }
      nextPit = (nextPit + 1) % CRATERS; used = Math.max(used, nextPit || CRATERS); geo.setDrawRange(0, used * (G - 1) * (G - 1) * 6); pits.visible = true;
    },
    clear() { next = 0; mesh.count = 0; nextPit = used = 0; geo.setDrawRange(0, 0); pits.visible = false; },
  };
}
