// Trees grown from a few rules: a trunk, branches, and cards of scanned twigs. Close ones are drawn in full,
// far ones as pictures of the same trees that turn towards the camera.
import * as THREE from 'three';
import { rng } from '../map/util.js';
import { roughLight } from './rough.js';
import { cheapLight } from './skylight.js';

// cells: which twig cards in the sheet. crown: where the branches start, as a share of the height. reach: branch length at the widest.
// lift: how steeply branches rise (radians) low down and at the top. fall: how much the tips hang.
const KINDS = {
  pine: { n: 4, H: 15, r: 0.25, crown: 0.5, reach: 2.9, lift: [0.05, 0.9], fall: 0.1, branches: 30, cards: 4, size: 1.75, flat: 0.8, cells: [0, 1], bark: [0x8d8078, 0xc58a5e], leaf: [0.7, 0.78, 0.72], round: 0.55, dead: 5 },
  birch: { n: 3, H: 11, r: 0.15, crown: 0.3, reach: 2.3, lift: [0.75, 1.15], fall: 0.75, branches: 26, cards: 5, size: 1.45, flat: 0, cells: [4, 5], bark: [0xd8d4ca, 0xf2efe6], leaf: [1.25, 1.15, 0.75], round: 0.8 },
  lime: { n: 3, H: 10.5, r: 0.34, crown: 0.2, reach: 3.9, lift: [0.25, 1.35], fall: 0.45, branches: 46, cards: 9, size: 1.7, flat: 0, cells: [2, 3], bark: [0xa89c8c, 0xb5aa9a], leaf: [0.82, 0.84, 0.75], round: 0.55 },
  apple: { n: 2, H: 4.6, r: 0.15, crown: 0.33, reach: 2, lift: [0.35, 1.1], fall: 0.3, branches: 20, cards: 5, size: 1.1, flat: 0, cells: [3, 7], bark: [0x7d7266, 0x8d8274], leaf: [0.95, 1, 0.85], round: 0.9 },
  poplar: { n: 2, H: 18, r: 0.34, crown: 0.12, reach: 1.7, lift: [1.15, 1.35], fall: 0, branches: 46, cards: 4, size: 1.7, flat: 0.2, cells: [6, 6], bark: [0x7c7468, 0x8f877a], leaf: [1.05, 1.05, 0.8], round: 0.35 },
};
const CELL = 512, SHEET = 4;
const NEAR = { high: 62, medium: 46, low: 30 };
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

function grow(k, seed) {
  const R = rng(seed * 97 + 13), wood = { p: [], n: [], u: [], c: [], i: [] }, leaf = { p: [], n: [], u: [], c: [], i: [] };
  const low = new THREE.Color(k.bark[0]), high = new THREE.Color(k.bark[1]), col = new THREE.Color();
  const H = k.H * (0.9 + R() * 0.2), a0 = R() * 6.28, lean = R() * 0.35;
  const spine = (t) => { const b = Math.max(0, t - 0.2); return V(Math.sin(a0) * lean * b * b * 3 + Math.sin(t * 9 + seed) * 0.1 * b, H * t, Math.cos(a0) * lean * b * b * 3 + Math.cos(t * 7 + seed) * 0.1 * b); };
  const width = (t) => k.r * ((1 - t) ** 0.8 * 0.92 + 0.08) * (1 + 0.5 * Math.exp(-t * H / 0.35));
  function tube(points, radii, sides, tone, rep) {
    const base = wood.p.length / 3, axis = V(0, 0, 0), x = V(0, 0, 0), z = V(0, 0, 0); let run = 0;
    points.forEach((q, j) => {
      axis.subVectors(points[Math.min(j + 1, points.length - 1)], points[Math.max(j - 1, 0)]).normalize();
      x.set(1, 0, 0.01).cross(axis).normalize(); z.crossVectors(axis, x); if (j) run += q.distanceTo(points[j - 1]);
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * 6.2832, cx = Math.cos(a), cz = Math.sin(a), nx = x.x * cx + z.x * cz, ny = x.y * cx + z.y * cz, nz = x.z * cx + z.z * cz;
        wood.p.push(q.x + nx * radii[j], q.y + ny * radii[j], q.z + nz * radii[j]); wood.n.push(nx, ny, nz); wood.u.push((s / sides) * rep, run / 1.3);
        col.lerpColors(low, high, Math.min(1, Math.max(0, tone(q.y / H)))); wood.c.push(col.r, col.g, col.b);
      }
    });
    for (let j = 0; j < points.length - 1; j++) for (let s = 0; s < sides; s++) { const a = base + j * (sides + 1) + s, b = a + sides + 1; wood.i.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const rings = [0, 0.02, 0.06, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 1];
  tube(rings.map(spine), rings.map(width), 9, (t) => (t - 0.25) * 2.2, 2);
  const mid = spine((k.crown + 1) / 2), halfUp = (H * (1 - k.crown)) / 2;

  // One card, folded along its middle so that it never vanishes when seen from the edge.
  function card(at, dir, roll, size, cell, shade) {
    const side = V(0, 0, 0).crossVectors(dir, UP); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize().applyAxisAngle(dir, roll);
    const over = V(0, 0, 0).crossVectors(side, dir), base = leaf.p.length / 3, u0 = (cell % 4) / 4, v0 = 1 - ((cell >> 2) + 1) / 2, flip = R() < 0.5;
    for (const [s, t] of [[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
      const q = at.clone().addScaledVector(dir, t * size).addScaledVector(side, s * size * 0.5).addScaledVector(over, (s ? 0.16 : 0) * size - t * t * 0.1 * size);
      leaf.p.push(q.x, q.y, q.z);
      const out = V((q.x - mid.x) / k.reach, ((q.y - mid.y) / halfUp) * 0.8 + 0.35, (q.z - mid.z) / k.reach), deep = Math.min(1, Math.hypot(out.x, (q.y - mid.y) / halfUp, out.z));
      out.normalize().addScaledVector(over, 0.35).normalize(); leaf.n.push(out.x, out.y, out.z);
      const tone = shade * (0.5 + 0.55 * deep * deep) * (0.9 + 0.1 * out.y); leaf.c.push(k.leaf[0] * tone, k.leaf[1] * tone, k.leaf[2] * tone);
      leaf.u.push(u0 + (flip ? 1 - (s + 1) / 2 : (s + 1) / 2) / 4, v0 + t / 2);
    }
    leaf.i.push(base, base + 1, base + 4, base, base + 4, base + 3, base + 1, base + 2, base + 5, base + 1, base + 5, base + 4);
  }

  for (let b = 0; b < k.branches; b++) {
    const f = (b + R() * 0.7) / k.branches, t = k.crown + (0.97 - k.crown) * f, a = b * 2.4 + R() * 0.7 + seed;
    const shape = Math.sin(Math.PI * Math.min(1, 0.18 + f * 0.82)) ** k.round, L = k.reach * Math.max(0.28, shape) * (0.75 + R() * 0.4), rise = k.lift[0] + (k.lift[1] - k.lift[0]) * f + (R() - 0.5) * 0.3;
    const pts = [spine(t)], dirs = []; let e = rise;
    for (let j = 0; j < 4; j++) { const d = V(Math.cos(e) * Math.sin(a + j * 0.08), Math.sin(e), Math.cos(e) * Math.cos(a + j * 0.08)); dirs.push(d); pts.push(pts[j].clone().addScaledVector(d, L / 4)); e += k === KINDS.pine ? 0.14 : -k.fall * 0.3; }
    const w = Math.max(0.012, width(t) * 0.42); tube(pts, [w, w * 0.8, w * 0.6, w * 0.4, 0.008], 4, (y) => (y - 0.25) * 2.2, 1);
    for (let c = 0; c < k.cards; c++) {
      const g = c === k.cards - 1 ? 0.92 : 0.3 + (0.62 * c) / k.cards, j = Math.min(3, Math.floor(g * 4)), at = pts[j].clone().lerp(pts[j + 1], g * 4 - j);
      const turn = c === k.cards - 1 ? (R() - 0.5) * 0.5 : (c % 2 ? 1 : -1) * (0.5 + R() * 0.7), d = dirs[j].clone().applyAxisAngle(UP, turn); d.y += (R() - 0.35) * 0.5 - k.fall * 0.4; d.normalize();
      card(at.addScaledVector(d, -0.12 * k.size), d, (R() - 0.5) * 3.1 * (1 - k.flat), k.size * (0.8 + R() * 0.4), k.cells[(R() * 2) | 0], 0.85 + R() * 0.3);
    }
  }
  for (let c = 0; c < 5; c++) card(spine(0.93 + c * 0.012), V(Math.sin(c * 1.3) * 0.5, 1, Math.cos(c * 1.3) * 0.5).normalize(), R() * 3, k.size * 0.9, k.cells[c % 2], 1);
  for (let c = 0; c < (k.dead || 0); c++) { // bare stubs under a pine's crown
    const t = 0.22 + 0.26 * (c / k.dead) + R() * 0.03, a = R() * 6.28, l = 0.4 + R() * 0.7, p = spine(t); tube([p, p.clone().add(V(Math.sin(a) * l, 0.05 - R() * 0.2, Math.cos(a) * l))], [0.025, 0.007], 3, () => 0, 1);
  }
  const make = (s) => { const g = new THREE.BufferGeometry(); for (const [name, key, size] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'u', 2], ['color', 'c', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(s[key], size)); g.setIndex(s.i); return g; };
  return { wood: make(wood), leaf: make(leaf), H: H + k.size * 0.9, W: k.reach + k.size * 0.75 };
}

const FADE = 7; // metres over which the full tree and its picture change places, one screen dot at a time
const DITHER = 'float dots = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));';
const WIND = `float gust = sin(uTime * .7 + at.x * .06 + at.z * .05) * .6 + sin(uTime * 1.9 + at.x * .21) * .25;`;

function patch(mat, U, part) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); if (part === 'leaf') roughLight(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uNear; uniform vec3 uEye; varying float vAway;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 at = instanceMatrix[3].xyz; vAway = distance(at.xz, uEye.xz); ${WIND}
        float tall = position.y * position.y * .0011; transformed.x += gust * tall; transformed.z += gust * tall * .6;
        ${part === 'leaf' ? 'transformed.y += sin(uTime * 3.1 + position.x * 2.3 + position.z * 3.1 + at.x) * .025 * (1. + gust);' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNear; varying float vAway;')
      .replace('#include <map_fragment>', `${DITHER} if (dots < (vAway - uNear) / ${FADE.toFixed(1)}) discard;\n#include <map_fragment>
        ${part === 'leaf' ? `vec2 px = vMapUv * vec2(textureSize(map, 0)); diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))) * .3;` : ''}`);
    if (part === 'leaf') s.fragmentShader = shine(s.fragmentShader).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;');
  };
  mat.customProgramCacheKey = () => `gfx-tree-${part}`;
  return cheapLight(mat);
}
// Sunlight through leaves, seen when looking towards the sun.
const shine = (shader) => shader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.15, .5) * directionalLights[0].color * pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 3.) * .16;`);

// Turns the card towards the camera, or towards the sun when shadows are drawn.
const TURN = `vec3 at = instanceMatrix[3].xyz; vec3 back = normalize(vec3(viewMatrix[0][2], 0., viewMatrix[2][2]) + vec3(1e-5, 0., 0.)), side = vec3(back.z, 0., -back.x);
  float big = length(instanceMatrix[1].xyz); vec3 transformed = (side * position.x * aBox.x + vec3(0., position.y * aBox.y, 0.)) * big;`;
const ATLAS = `vMapUv = (vec2(mod(aCell, ${SHEET}.), floor(aCell / ${SHEET}.)) + vec2(uv.x * aFlip + (1. - aFlip) * .5, uv.y)) / ${SHEET}.;`;
const PLACE = 'vec4 mvPosition = viewMatrix * vec4(at + transformed, 1.); gl_Position = projectionMatrix * mvPosition;';

function farMaterial(sheet, U) {
  const m = new THREE.MeshStandardMaterial({ map: sheet, alphaTest: 0.42, roughness: 1, alphaToCoverage: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); roughLight(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell, aFlip; attribute vec2 aBox; uniform vec3 uEye; varying float vAway; varying vec2 vSpot; varying vec3 vSide;')
      .replace('#include <uv_vertex>', ATLAS).replace('#include <begin_vertex>', `${TURN} vAway = distance(at.xz, uEye.xz); vSpot = vec2(uv.x * 2. - 1., uv.y * 2. - 1.); vSide = normalize(mat3(viewMatrix) * side);`)
      .replace('#include <project_vertex>', PLACE).replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(at + transformed, 1.);');
    s.fragmentShader = shine(s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNear; uniform mat4 viewMatrix_; varying float vAway; varying vec2 vSpot; varying vec3 vSide;')
      .replace('#include <map_fragment>', `${DITHER} if (dots >= (vAway - uNear) / ${FADE.toFixed(1)}) discard;\n#include <map_fragment>
        vec2 px = vMapUv * vec2(textureSize(map, 0)); diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))) * .22; diffuseColor.rgb *= .78;`)
      .replace('#include <normal_fragment_begin>', 'vec3 up = normalize(mat3(viewMatrix) * vec3(0., 1., 0.)); vec3 normal = normalize(vSide * vSpot.x * 1.1 + up * (.35 + vSpot.y * .5) + cross(vSide, up) * .55); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;'))
      .replace('uniform mat4 viewMatrix_;', '');
  };
  m.customProgramCacheKey = () => 'gfx-tree-far';
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: sheet, alphaTest: 0.42 });
  d.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell, aFlip; attribute vec2 aBox;').replace('#include <uv_vertex>', ATLAS).replace('#include <begin_vertex>', TURN).replace('#include <project_vertex>', PLACE);
  };
  d.customProgramCacheKey = () => 'gfx-tree-far-depth';
  return [m, d];
}

let grown = null; // shared by all maps
function shapes(ctx, gfx) {
  if (grown) return grown;
  const twigs = gfx.texture('branches', { repeat: false }), all = []; let cell = 0;
  for (const [kind, k] of Object.entries(KINDS)) for (let i = 0; i < k.n; i++) all.push({ kind, cell: cell++, ...grow(k, i + 1 + kind.length * 7) });
  // Take each tree's picture once.
  const sheet = new THREE.WebGLRenderTarget(CELL * SHEET, CELL * SHEET, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
  sheet.texture.colorSpace = THREE.SRGBColorSpace; sheet.texture.format = THREE.RGBAFormat;
  const { renderer } = ctx, scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), old = { target: renderer.getRenderTarget(), colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), auto: renderer.autoClear, tone: renderer.toneMapping };
  const bark = new THREE.MeshBasicMaterial({ map: gfx.texture('bark'), vertexColors: true, toneMapped: false }), leaves = new THREE.MeshBasicMaterial({ map: twigs, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, toneMapped: false });
  renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x3c4a24, 0); renderer.setRenderTarget(sheet); renderer.clear();
  for (const s of all) {
    const pair = [new THREE.Mesh(s.wood, bark), new THREE.Mesh(s.leaf, leaves)]; scene.add(...pair);
    Object.assign(cam, { left: -s.W, right: s.W, bottom: 0, top: s.H, near: 0.1, far: 60 }); cam.position.set(0, 0, 30); cam.updateProjectionMatrix();
    sheet.viewport.set((s.cell % SHEET) * CELL, Math.floor(s.cell / SHEET) * CELL, CELL, CELL); sheet.scissor.copy(sheet.viewport); sheet.scissorTest = true;
    renderer.setRenderTarget(sheet); renderer.render(scene, cam); scene.remove(...pair);
  }
  renderer.setRenderTarget(old.target); renderer.setClearColor(old.colour, old.alpha); renderer.autoClear = old.auto; renderer.toneMapping = old.tone;
  bark.dispose(); leaves.dispose();
  return (grown = { all, sheet: sheet.texture, twigs });
}

/** list: { kind, x, y, z, s }. Returns { group, update(camera, quality) }; call update a few times a second. */
export function createTrees(ctx, gfx, list, time) {
  const { all, sheet, twigs } = shapes(ctx, gfx), group = new THREE.Group(); group.name = 'map-trees';
  const U = { uTime: time, uNear: { value: 60 }, uEye: { value: V(0, 0, 0) } }, R = rng(41);
  const bark = patch(gfx.material('bark', { vertexColors: true }), U, 'wood'), leaves = patch(new THREE.MeshStandardMaterial({ map: twigs, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true, alphaToCoverage: true }), U, 'leaf');
  const o = new THREE.Object3D(), tint = new THREE.Color();
  const trees = list.map((t) => {
    const same = all.filter((s) => s.kind === (KINDS[t.kind] ? t.kind : 'lime')), shape = same[(R() * same.length) | 0];
    o.position.set(t.x, t.y - 0.06, t.z); o.rotation.set(0, R() * 6.28, 0); o.scale.set(t.s, t.s * (0.92 + R() * 0.16), t.s); o.updateMatrix(); const k = 0.82 + R() * 0.32;
    return { x: t.x, z: t.z, shape, m: o.matrix.clone(), c: [k * (0.94 + R() * 0.16), k, k * 0.92], flip: R() < 0.5 ? -1 : 1 };
  });
  group.userData.casters = () => all.map((s) => [s.wood, s.leaf, trees.filter((t) => t.shape === s).map((t) => t.m)]).filter((c) => c[2].length);
  const near = new Map();
  for (const s of all) {
    const count = trees.filter((t) => t.shape === s).length; if (!count) continue;
    const meshes = [[s.wood, bark], [s.leaf, leaves]].map(([g, m]) => { const mesh = new THREE.InstancedMesh(g, m, Math.min(count, 90)); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.name = `map-${s.kind}`; group.add(mesh); return mesh; });
    meshes[1].setColorAt(0, tint); near.set(s, meshes);
  }
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), n = Math.max(1, trees.length), cells = new Float32Array(n), flips = new Float32Array(n), boxes = new Float32Array(n * 2);
  const [farMat, farDepth] = farMaterial(sheet, U), pictures = new THREE.InstancedMesh(quad, farMat, n);
  quad.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 1)); quad.setAttribute('aFlip', new THREE.InstancedBufferAttribute(flips, 1)); quad.setAttribute('aBox', new THREE.InstancedBufferAttribute(boxes, 2));
  pictures.customDepthMaterial = farDepth; pictures.castShadow = pictures.receiveShadow = true; pictures.frustumCulled = false; pictures.count = 0; pictures.name = 'map-far-trees'; pictures.setColorAt(0, tint); group.add(pictures);

  const look = V(0, 0, 0); let last = '';
  function update(camera, quality) {
    const zoom = Math.min(3, Math.max(1, 62 / camera.fov)), eye = camera.getWorldPosition(U.uEye.value), reach = NEAR[quality] || NEAR.high; camera.getWorldDirection(look);
    const key = [Math.round(eye.x * 2), Math.round(eye.z * 2), Math.round(look.x * 12), Math.round(look.z * 12), Math.round(zoom * 4), reach].join(); if (key === last) return; last = key;
    U.uNear.value = reach; let k = 0; for (const meshes of near.values()) meshes[0].count = 0;
    for (const t of trees) {
      const dx = t.x - eye.x, dz = t.z - eye.z, d = Math.hypot(dx, dz), ahead = dx * look.x + dz * look.z;
      const inScope = zoom > 1.3 && ahead > d * 0.93 && d < reach * zoom, full = d < reach + FADE || inScope;
      if (full) {
        const [wood, leaf] = near.get(t.shape), i = wood.count;
        if (i < wood.instanceMatrix.count) { wood.setMatrixAt(i, t.m); leaf.setMatrixAt(i, t.m); leaf.setColorAt(i, tint.setRGB(...t.c)); wood.count++; }
      }
      if (d > reach && (ahead > -14 || d < reach + 30)) { pictures.setMatrixAt(k, t.m); pictures.setColorAt(k, tint.setRGB(...t.c)); cells[k] = t.shape.cell; flips[k] = t.flip; boxes[k * 2] = t.shape.W * 2; boxes[k * 2 + 1] = t.shape.H; k++; }
    }
    for (const [wood, leaf] of near.values()) { leaf.count = wood.count; wood.visible = leaf.visible = wood.count > 0; wood.instanceMatrix.needsUpdate = leaf.instanceMatrix.needsUpdate = leaf.instanceColor.needsUpdate = true; }
    pictures.count = k; pictures.instanceMatrix.needsUpdate = pictures.instanceColor.needsUpdate = true; for (const a of ['aCell', 'aFlip', 'aBox']) quad.attributes[a].needsUpdate = true;
  }
  return { group, update };
}
