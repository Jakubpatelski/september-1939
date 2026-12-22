// Trees and grass as instanced cards.
import { HALF, TREES, ORCHARD, WOODS, SPAWNS, PHASE_SPAWNS, BUILDINGS, PROPS, WALLS, TRENCHES, EMBANKMENT } from './layout.js';
import { rng, fbm, segDist } from './util.js';
import { foliageTexture } from './textures.js';
import { roadDist, cover } from './terrain.js';

const boxDist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));

export function treeList() {
  const R = rng(77), list = TREES.map(([kind, x, z, s]) => ({ kind, x, z, s })), keep = [...Object.values(SPAWNS), ...Object.values(PHASE_SPAWNS).flatMap((p) => [p.poland, p.germany])].flat();
  for (const [x, z] of ORCHARD) list.push({ kind: 'apple', x, z, s: 0.9 + R() * 0.2 });
  for (const { r, n, lime = 0 } of WOODS) for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
    const x = r[0] + R() * (r[2] - r[0]), z = r[1] + R() * (r[3] - r[1]);
    if (roadDist(x, z) < 1.6 || list.some((t) => Math.hypot(t.x - x, t.z - z) < 3.6) || keep.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.2)) continue;
    if (BUILDINGS.some((b) => boxDist(b.r, x, z) < 3) || PROPS.some((p) => Math.hypot(p[1] - x, p[2] - z) < 3.4) || WALLS.some((w) => segDist(x, z, w[1], w[2], w[3], w[4]) < 1.6) || TRENCHES.some((t) => boxDist(t.r, x, z) < 1) || (EMBANKMENT && Math.abs(z - EMBANKMENT.z) < 9)) continue;
    list.push({ kind: lime && R() < lime ? 'lime' : R() < 0.8 ? 'pine' : 'birch', x, z, s: 0.85 + R() * 0.4 }); i++;
  }
  return list;
}

export function buildTrees(B, trees, ground, clumps) {
  const R = rng(5), P = (kind, x, y, z, s, sy, hex, nx, ny, nz) => clumps[kind].push({ x, y, z, s, sy, hex, nx, ny, nz, r: R() * 6.28 });
  for (const t of trees) {
    const y = ground(t.x, t.z) - 0.1, s = t.s, k = t.kind;
    if (k === 'pine') {
      const H = 11 * s + R() * 3; B.cyl('bark', t.x, y, t.z, 0.24 * s, 0.09, H * 0.92, 0xa8795a, { seg: 7, caps: false, uv: 1.2 });
      for (let i = 0; i < 10; i++) { const f = i / 9, a = R() * 6.28, d = (1 - f) * 1.5 * s; P('pine', t.x + Math.cos(a) * d, y + H * (0.5 + 0.5 * f), t.z + Math.sin(a) * d, (3.3 - 1.7 * f) * s, 0.62, [0.8, 0.95, 1.1][(R() * 3) | 0], Math.cos(a) * 0.5, 0.8, Math.sin(a) * 0.5); }
      if (!t.far) B.solid(t.x - 0.22, y, t.z - 0.22, t.x + 0.22, y + H * 0.9, t.z + 0.22, 'wood');
    } else {
      const birch = k === 'birch', apple = k === 'apple', H = (birch ? 9 : apple ? 3.6 : 9) * s, r = birch ? 0.15 : apple ? 0.14 : 0.32, spread = (birch ? 1.5 : apple ? 1.5 : 3.1) * s, n = apple ? 9 : birch ? 13 : 24;
      B.cyl('bark', t.x, y, t.z, r * 1.2, r * 0.5, H * 0.7, birch ? 0xf0ece2 : 0x8a7a68, { seg: 8, caps: false, uv: 1.2 });
      for (let i = 0; i < 4; i++) { B.at(t.x, y + H * (0.35 + 0.07 * i), t.z, i * 1.7 + t.x, 0.75).cyl('bark', 0, 0, 0, r * 0.45, 0.03, spread * 1.05, birch ? 0xf0ece2 : 0x8a7a68, { seg: 5, caps: false }); } B.home();
      for (let i = 0; i < n; i++) { const a = i * 2.4, v = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - v * v), d = spread * (0.65 + R() * 0.35); P('leaf', t.x + Math.cos(a) * q * d, y + H * 0.7 + v * H * (birch ? 0.36 : 0.27), t.z + Math.sin(a) * q * d, (birch ? 2.1 : apple ? 1.9 : 3) * s, 0.85, (birch ? 1.25 : 0.95) * (0.85 + R() * 0.25 + v * 0.12), Math.cos(a) * q, 0.55 + v * 0.5, Math.sin(a) * q); }
      if (!t.far) B.solid(t.x - r, y, t.z - r, t.x + r, y + H * 0.7, t.z + r, 'wood');
    }
  }
}

// Three crossed cards per clump. Shaded with the clump's outward normal so crowns read as round.
export function clumpMeshes(THREE, clumps, time, gfx) {
  const card = new THREE.PlaneGeometry(1, 1), pos = [], uv = [], idx = [];
  for (const [ry, rx] of [[0, 0.15], [1.05, -0.2], [2.1, 0.2], [0.5, 1.45]]) { const g = card.clone().rotateX(rx).rotateY(ry), k = pos.length / 3; pos.push(...g.attributes.position.array); uv.push(...(gfx ? half(g.attributes.uv.array, rx > 1) : g.attributes.uv.array)); idx.push(...Array.from(g.index.array, (i) => i + k)); }
  return Object.entries(clumps).map(([kind, list]) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
    const out = new Float32Array(list.length * 3), mat = new THREE.MeshStandardMaterial({ map: gfx ? gfx.foliage(kind) : foliageTexture(THREE, kind), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, alphaToCoverage: !!gfx });
    sway(mat, time, 'crown', gfx); const m = new THREE.InstancedMesh(g, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.r, 0); const big = gfx ? 1.25 : 1; o.scale.set(p.s * big, p.s * (gfx ? Math.max(p.sy, 0.85) : p.sy) * big, p.s * big); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setRGB(p.hex, p.hex, p.hex * 0.95)); out.set([p.nx, p.ny, p.nz], i * 3); });
    g.setAttribute('aOut', new THREE.InstancedBufferAttribute(out, 3)); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.name = `map-${kind}`; return m;
  });
}

// Scanned plants come as two pictures side by side: seen from the side, and from above or a second kind.
const half = (uv, second) => Array.from(uv, (v, i) => (i % 2 ? v : v * 0.5 + (second ? 0.5 : 0)));

function sway(mat, time, kind, gfx) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;${kind === 'crown' ? 'attribute vec3 aOut;' : ''}`)
      .replace('#include <defaultnormal_vertex>', `vec3 transformedNormal = normalize(normalMatrix * ${kind === 'crown' ? 'aOut' : 'vec3(0.,1.,0.)'});`)
      .replace('#include <project_vertex>', `#include <project_vertex>`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 ip = instanceMatrix[3].xyz; float wv = sin(uTime*1.3 + ip.x*.35 + ip.z*.27) + .5*sin(uTime*2.9 + ip.x*1.7);\ntransformed.x += wv * ${kind === 'crown' ? '.012' : '.07 * position.y * position.y'};`);
    // Cards are lit the same from both sides.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;');
    if (!gfx) return;
    // Keep far leaves from thinning out, darken grass at the root, and let the sun shine through leaves.
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 px = vMapUv * vec2(textureSize(map, 0)); diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))) * ${kind === 'grass' ? '.1' : '.2'};
      ${kind === 'grass' ? 'diffuseColor.rgb *= mix(.7, 1.2, smoothstep(0., .5, vMapUv.y));' : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 3.) * .12;`);
  };
  mat.customProgramCacheKey = () => `map-sway-${kind}${gfx ? '-scan' : ''}`;
}

// Grass in 25 m tiles, so tiles out of view or far away cost nothing.
export function grassTiles(THREE, ground, time, clear, gfx) {
  const R = rng(9), S = 25, tiles = [], pos = [], uv = [], idx = [];
  for (const a of [0.3, 1.9]) { const c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, k = pos.length / 3; pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); uv.push(...(gfx ? half([0, 0, 1, 0, 1, 1, 0, 1], a > 1) : [0, 0, 1, 0, 1, 1, 0, 1])); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const mat = new THREE.MeshStandardMaterial({ map: gfx ? gfx.foliage('grass') : foliageTexture(THREE, 'grass'), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1, alphaToCoverage: !!gfx }); sway(mat, time, 'grass', gfx);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (let tx = -HALF; tx < HALF; tx += S) for (let tz = -HALF; tz < HALF; tz += S) {
    const put = [];
    for (let i = 0; i < (gfx ? 1500 : 1050); i++) {
      const x = tx + R() * S, z = tz + R() * S, [dirt, field, burnt] = cover(x, z); if (R() < dirt * 1.5 + burnt || !clear(x, z)) continue;
      const lush = fbm(x / 9 + 3, z / 9, 0, 2), h = field > 0.5 ? 0.16 + R() * 0.1 : 0.2 + lush * 0.45 * (0.6 + R() * 0.7); put.push([x, z, h, field > 0.5, R()]);
    }
    if (!put.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
    const m = new THREE.InstancedMesh(g, mat, put.length);
    put.forEach(([x, z, h, f, q], i) => { o.position.set(x, ground(x, z) - (gfx ? 0.05 : 0.03), z); o.rotation.set(0, q * 6.28, 0); const w = gfx ? (f ? 0.5 : 0.8) + q * 0.45 : 0.55 + q * 0.35; o.scale.set(w, gfx ? h * 1.4 : h, w); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, f ? c.setRGB(...(gfx ? [1.9, 1.45, 0.95] : [1.35, 1.1, 0.7])) : gfx ? c.setRGB(1.0 + q * 0.7, 1.05 + q * 0.35, 0.8) : c.setRGB(0.72 + q * 0.3, 0.8 + q * 0.2, 0.55)); });
    m.receiveShadow = true; m.computeBoundingSphere(); m.name = 'map-grass'; m.userData = { x: tx + S / 2, z: tz + S / 2, full: put.length }; tiles.push(m);
  }
  return tiles;
}
