// Trees grown from a few rules: a trunk, branches, and cards of scanned twigs. Close ones are drawn in full,
// far ones as pictures of the same trees that turn towards the camera.
import * as THREE from 'three';
import { rng } from '../map/util.js';
import { roughLight } from './rough.js';
import { cheapLight } from './skylight.js';

// cells: which twig cards in the sheet. crown: where the branches start, as a share of the height. reach: branch length at the widest.
// bare: share of a branch without leaves. wild: how much branches differ in length. wander: how crooked the trunk is.
// whorl: how many branches leave the trunk at one height. turns: where the upper colour of the bark begins, and how quickly.
// lift: how steeply branches rise (radians) low down and at the top. fall: how much the tips hang.
// puff: metres by which the twigs stand off their branch in all directions, so that crowns fill up instead of lying in shelves.
const KINDS = {
  pine: { n: 4, H: 15, r: 0.22, crown: 0.5, reach: 2.9, puff: 0.34, lift: [0.1, 0.95], fall: 0.1, branches: 26, whorl: 3, cards: 9, size: 1.5, flat: 0.4, cells: [0, 1], bark: [0x8d8078, 0xcf8a5c], turns: [0.34, 3.2], leaf: [0.98, 1.05, 1.0], round: 0.5, dead: 6, bare: 0.5, wild: 0.75, wander: 2.6 },
  birch: { n: 3, H: 11, r: 0.12, crown: 0.28, reach: 2.4, puff: 0.35, lift: [0.75, 1.15], fall: 0.75, branches: 30, cards: 7, size: 1.3, flat: 0, cells: [4, 5], bark: [0xd8d4ca, 0xf2efe6], leaf: [1.15, 1.12, 0.9], round: 0.8, bare: 0.25, wild: 0.6, wander: 1.4 },
  lime: { n: 3, H: 10.5, r: 0.3, crown: 0.18, reach: 4, puff: 0.75, lift: [0.35, 1.4], fall: 0.45, branches: 48, cards: 10, size: 1.6, flat: 0, cells: [2, 3], bark: [0xa89c8c, 0xb5aa9a], leaf: [0.95, 0.97, 0.9], round: 0.55, bare: 0.3, wild: 0.5, wander: 1.5 },
  apple: { n: 2, H: 4.6, r: 0.13, crown: 0.33, reach: 2.1, puff: 0.4, lift: [0.35, 1.1], fall: 0.3, branches: 22, cards: 6, size: 1.05, flat: 0, cells: [3, 7], bark: [0x7d7266, 0x8d8274], leaf: [1, 1, 0.95], round: 0.9, bare: 0.25, wild: 0.6, wander: 1.5 },
  poplar: { n: 2, H: 18, r: 0.3, crown: 0.12, reach: 2.1, puff: 0.2, lift: [1.05, 1.35], fall: 0, branches: 50, cards: 5, size: 1.5, flat: 0.2, cells: [6, 6], bark: [0x7c7468, 0x8f877a], leaf: [1, 1, 0.9], round: 0.8, bare: 0.2, wild: 0.6, wander: 1 },
};
const CELL = 512, SHEET = 4;
const NEAR = { high: 52, medium: 40, low: 28 };
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

function grow(k, seed) {
  const R = rng(seed * 97 + 13), wood = { p: [], n: [], u: [], c: [], i: [] }, leaf = { p: [], n: [], u: [], c: [], i: [] };
  const low = new THREE.Color(k.bark[0]), high = new THREE.Color(k.bark[1]), col = new THREE.Color();
  const H = k.H * (0.9 + R() * 0.2), a0 = R() * 6.28, lean = R() * 0.35;
  const spine = (t) => { const b = Math.max(0, t - 0.2); return V(Math.sin(a0) * lean * b * b * 3 + Math.sin(t * 9 + seed) * 0.1 * k.wander * b, H * t, Math.cos(a0) * lean * b * b * 3 + Math.cos(t * 7 + seed) * 0.1 * k.wander * b); };
  const width = (t) => k.r * ((1 - t) ** 0.8 * 0.92 + 0.08) * (1 + 0.5 * Math.exp(-t * H / 0.35));
  function tube(points, radii, sides, tone, rep, swell = () => 1) {
    const base = wood.p.length / 3, axis = V(0, 0, 0), x = V(0, 0, 0), z = V(0, 0, 0); let run = 0;
    points.forEach((q, j) => {
      axis.subVectors(points[Math.min(j + 1, points.length - 1)], points[Math.max(j - 1, 0)]).normalize();
      x.set(1, 0, 0.01).cross(axis).normalize(); z.crossVectors(axis, x); if (j) run += q.distanceTo(points[j - 1]);
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * 6.2832, cx = Math.cos(a), cz = Math.sin(a), nx = x.x * cx + z.x * cz, ny = x.y * cx + z.y * cz, nz = x.z * cx + z.z * cz;
        const r = radii[j] * swell(j, s % sides); wood.p.push(q.x + nx * r, q.y + ny * r, q.z + nz * r); wood.n.push(nx, ny, nz); wood.u.push((s / sides) * rep, run / 1.3);
        col.lerpColors(low, high, Math.min(1, Math.max(0, tone(q.y / H)))); wood.c.push(col.r, col.g, col.b);
      }
    });
    for (let j = 0; j < points.length - 1; j++) for (let s = 0; s < sides; s++) { const a = base + j * (sides + 1) + s, b = a + sides + 1; wood.i.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  // The trunk widens into roots at the ground. Its lowest ring lies below the ground, so that no gap shows on a slope.
  const feet = [-0.3, 0.02, 0.22, 0.6, 1.3], rings = [...feet.map((y) => y / H), 0.2, 0.38, 0.55, 0.75, 1], [from, speed] = k.turns || [0.25, 2.2], redden = (y) => (y - from) * speed;
  const roots = Array.from({ length: 12 }, (_, s) => (s % 5 === 0 || s === 7 ? 1 : s % 5 === 2 || s === 8 ? 0.1 : 0.35) * (0.7 + R() * 0.5));
  tube(rings.map(spine), rings.map((t) => width(Math.max(0, t))), 12, redden, 2, (j, s) => (j < 4 ? 1 + roots[s] * [1.9, 1.15, 0.5, 0.15][j] : 1));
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
      const tone = shade * (0.34 + 0.72 * deep * deep) * (0.84 + 0.2 * out.y); leaf.c.push(k.leaf[0] * tone, k.leaf[1] * tone, k.leaf[2] * tone);
      leaf.u.push(u0 + (flip ? 1 - (s + 1) / 2 : (s + 1) / 2) / 4, v0 + t / 2);
    }
    leaf.i.push(base, base + 1, base + 4, base, base + 4, base + 3, base + 1, base + 2, base + 5, base + 1, base + 5, base + 4);
  }

  for (let b = 0; b < k.branches; b++) {
    const w0 = k.whorl || 1, f = (Math.floor(b / w0) * w0 + R() * 0.7 * (k.whorl ? 1.6 : 1)) / k.branches, t = k.crown + (0.97 - k.crown) * f, a = (k.whorl ? (b % w0) * (6.2832 / w0) + Math.floor(b / w0) * 0.9 : b * 2.4) + R() * 0.7 + seed;
    const shape = Math.sin(Math.PI * Math.min(1, 0.18 + f * 0.82)) ** k.round, L = k.reach * Math.max(0.28, shape) * (1.12 - k.wild * R()), rise = k.lift[0] + (k.lift[1] - k.lift[0]) * f + (R() - 0.5) * 0.3;
    const pts = [spine(t)], dirs = []; let e = rise;
    for (let j = 0; j < 4; j++) { const d = V(Math.cos(e) * Math.sin(a + j * 0.08), Math.sin(e), Math.cos(e) * Math.cos(a + j * 0.08)); dirs.push(d); pts.push(pts[j].clone().addScaledVector(d, L / 4)); e += k === KINDS.pine ? 0.14 : -k.fall * 0.3; }
    const w = Math.max(0.012, width(t) * 0.42); tube(pts, [w, w * 0.8, w * 0.6, w * 0.4, 0.008], 3, redden, 1);
    for (let c = 0; c < k.cards; c++) {
      const g = c === k.cards - 1 ? 0.92 : k.bare + ((0.92 - k.bare) * c) / k.cards, j = Math.min(3, Math.floor(g * 4)), at = pts[j].clone().lerp(pts[j + 1], g * 4 - j);
      const turn = c === k.cards - 1 ? (R() - 0.5) * 0.5 : (c % 2 ? 1 : -1) * (0.5 + R() * 0.7), d = dirs[j].clone().applyAxisAngle(UP, turn); d.y += (R() - 0.35) * (k.puff ? 0.5 + k.puff * 1.2 : 0.5) - k.fall * 0.4; d.normalize(); if (k.puff) at.add(V((R() - 0.5) * 2 * k.puff, (R() - 0.45) * 2 * k.puff, (R() - 0.5) * 2 * k.puff));
      card(at.addScaledVector(d, -0.12 * k.size), d, (R() - 0.5) * 3.1 * (1 - k.flat), k.size * (0.8 + R() * 0.4), k.cells[(R() * 2) | 0], 0.85 + R() * 0.3);
    }
  }
  for (let c = 0; c < 5; c++) card(spine(0.93 + c * 0.012), V(Math.sin(c * 1.3) * 0.5, 1, Math.cos(c * 1.3) * 0.5).normalize(), R() * 3, k.size * 0.9, k.cells[c % 2], 1);
  for (let c = 0; c < (k.dead || 0); c++) { // bare stubs under a pine's crown
    const t = 0.22 + 0.26 * (c / k.dead) + R() * 0.03, a = R() * 6.28, l = 0.4 + R() * 0.7, p = spine(t); tube([p, p.clone().add(V(Math.sin(a) * l, 0.05 - R() * 0.2, Math.cos(a) * l))], [0.025, 0.007], 3, () => 0, 1);
  }
  const make = (s) => { const g = new THREE.BufferGeometry(); for (const [name, key, size] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'u', 2], ['color', 'c', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(s[key], size)); g.setIndex(s.i); return g; };
  return { wood: make(wood), leaf: make(leaf), H: H + k.size * 0.9 + (k.puff || 0), W: k.reach + k.size * 0.75 + (k.puff || 0) };
}

const FADE = 4; // metres over which the full tree and its picture change places, one screen dot at a time
const DITHER = 'float dots = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));';
// Leaves too small for a picture: soft edges and crowns break up into grains, larger with the distance. Stays with the tree, so that it does not flicker.
const GRAIN = `vec2 px = vMapUv * vec2(textureSize(map, 0)); float lod = max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))); vec2 leafAt = floor(px / exp2(ceil(lod)) / 1.5);
  float grain = fract(sin(dot(leafAt, vec2(12.99, 78.23))) * 43758.5), lit = dot(diffuseColor.rgb, vec3(.3, .6, .1));`;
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
        ${part === 'leaf' ? `vec2 px = vMapUv * vec2(textureSize(map, 0)); diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))) * .16;
        vec3 flat_ = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (abs(dot(flat_, normalize(vViewPosition))) < .08 + .14 * dots) discard; // a card seen from its edge` : ''}`);
    if (part === 'leaf') s.fragmentShader = shine(s.fragmentShader).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;');
  };
  mat.customProgramCacheKey = () => `gfx-tree-${part}`;
  return cheapLight(mat);
}
// Sunlight through leaves, seen when looking towards the sun.
const shine = (shader) => shader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.05, 1.15, .6) * directionalLights[0].color * pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 3.) * .16;`);

// Turns the card towards the camera, or towards the sun when shadows are drawn.
const TURN = `vec3 at = instanceMatrix[3].xyz; vec3 back = normalize(vec3(viewMatrix[0][2], 0., viewMatrix[2][2]) + vec3(1e-5, 0., 0.)), side = vec3(back.z, 0., -back.x);
  float big = length(instanceMatrix[1].xyz); vec3 transformed = (side * position.x * aBox.x + vec3(0., position.y * aBox.y, 0.)) * big;`;
const ATLAS = `vMapUv = (vec2(mod(aCell, ${SHEET}.), floor(aCell / ${SHEET}.)) + vec2(uv.x * aFlip + (1. - aFlip) * .5, uv.y)) / ${SHEET}.;`;
const PLACE = 'vec4 mvPosition = viewMatrix * vec4(at + transformed, 1.); gl_Position = projectionMatrix * mvPosition;';

function farMaterial(sheet, U) {
  const m = new THREE.MeshStandardMaterial({ map: sheet, roughness: 1, alphaToCoverage: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); roughLight(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell, aFlip; attribute vec2 aBox; uniform vec3 uEye; varying float vAway; varying vec2 vSpot; varying vec3 vSide;')
      .replace('#include <uv_vertex>', ATLAS).replace('#include <begin_vertex>', `${TURN} vAway = distance(at.xz, uEye.xz); vSpot = vec2(uv.x * 2. - 1., uv.y * 2. - 1.); vSide = normalize(mat3(viewMatrix) * side);`)
      .replace('#include <project_vertex>', PLACE).replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(at + transformed, 1.);');
    s.fragmentShader = shine(s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNear; uniform mat4 viewMatrix_; varying float vAway; varying vec2 vSpot; varying vec3 vSide;')
      .replace('#include <map_fragment>', `${DITHER} if (vSpot.y > .985 || abs(vSpot.x) > .985 || dots >= (vAway - uNear) / ${FADE.toFixed(1)}) discard;\n#include <map_fragment>
        ${GRAIN} diffuseColor.a = clamp((diffuseColor.a * (1. + lod * .1) - mix(.25, .92, grain)) * 3. + .5, 0., 1.); if (diffuseColor.a < .05) discard; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lit), .4 * step(diffuseColor.g, diffuseColor.r)); diffuseColor.rgb *= .8 * mix(.62, 1.3, fract(grain * 7.3)) * mix(.75, 1.25, smoothstep(.02, .12, lit));`)
      .replace('#include <normal_fragment_begin>', 'vec3 up = normalize(mat3(viewMatrix) * vec3(0., 1., 0.)); vec3 normal = normalize(vSide * vSpot.x * 1.1 + up * (.35 + vSpot.y * .5) + cross(vSide, up) * .55); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;'))
      .replace('uniform mat4 viewMatrix_;', '');
  };
  m.customProgramCacheKey = () => 'gfx-tree-far';
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: sheet, alphaTest: 0.42 });
  d.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell, aFlip; attribute vec2 aBox;').replace('#include <uv_vertex>', ATLAS).replace('#include <begin_vertex>', TURN).replace('#include <project_vertex>', PLACE);
  };
  d.customProgramCacheKey = () => 'gfx-tree-far-depth';
  return [cheapLight(m), d];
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
  // Each is drawn four times as large first, so that single twigs still count when it is made smaller.
  const big = new THREE.WebGLRenderTarget(CELL * 4, CELL * 4, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); big.texture.colorSpace = THREE.SRGBColorSpace;
  const shrink = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { map: { value: big.texture } }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }', depthTest: false,
    fragmentShader: 'uniform sampler2D map; varying vec2 at; void main() { vec4 c = textureLod(map, at, 2.), wide = textureLod(map, at, 5.); gl_FragColor = vec4(c.a > .02 ? (c.rgb - vec3(.0452, .0685, .0176) * (1. - c.a)) / c.a : wide.rgb, c.a); }' })); shrink.frustumCulled = false;
  for (const s of all) {
    const pair = [new THREE.Mesh(s.wood, bark), new THREE.Mesh(s.leaf, leaves)]; scene.add(...pair);
    Object.assign(cam, { left: -s.W, right: s.W, bottom: 0, top: s.H, near: 0.1, far: 60 }); cam.position.set(0, 0, 30); cam.updateProjectionMatrix();
    renderer.setRenderTarget(big); renderer.clear(); renderer.render(scene, cam); scene.remove(...pair);
    sheet.viewport.set((s.cell % SHEET) * CELL, Math.floor(s.cell / SHEET) * CELL, CELL, CELL); sheet.scissor.copy(sheet.viewport); sheet.scissorTest = true;
    renderer.setRenderTarget(sheet); renderer.render(shrink, cam);
  }
  big.dispose(); shrink.geometry.dispose(); shrink.material.dispose();
  renderer.setRenderTarget(old.target); renderer.setClearColor(old.colour, old.alpha); renderer.autoClear = old.auto; renderer.toneMapping = old.tone;
  bark.dispose(); leaves.dispose();
  return (grown = { all, sheet: sheet.texture, twigs, strip: edge(renderer, sheet.texture, all) });
}

// A strip of forest edge, put together from the pictures of the trees. The forests on the horizon are drawn with it.
function edge(renderer, sheet, all) {
  const W = 4096, H = 512, strip = new THREE.WebGLRenderTarget(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, W, H, 0, 0, 9), R = rng(5);
  strip.texture.wrapS = THREE.RepeatWrapping; strip.texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: sheet, alphaTest: 0.4, vertexColors: true, toneMapped: false }), pines = all.filter((s) => s.kind === 'pine' || s.kind === 'birch' || s.kind === 'lime');
  const p = [], u = [], c = [], n = 190; // from the back, which is higher and darker, to the front
  const quad = (x, w, y0, y1, z, cell, tone) => { for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(x + (s - 0.5) * w, y0 + t * (y1 - y0), z); u.push(((cell % SHEET) + s) / SHEET, (Math.floor(cell / SHEET) + t) / SHEET); c.push(tone, tone, tone); } };
  const put = (s, x, y, dots, z, tone) => { const w = s.W * 2 * dots; for (const k of [-W, 0, W]) if (Math.abs(x + k - W / 2) < W / 2 + w) quad(x + k, w, y, y + s.H * dots * 0.9, z, s.cell, tone); }; // 25 dots per metre
  const limes = all.filter((s) => s.kind === 'lime');
  for (let i = 0; i < 90; i++) put(limes[i % limes.length], ((i + R()) / 90) * W, -150 + R() * 30, 24 + R() * 5, -8.6 + i * 0.005, 0.26 + R() * 0.1); // dark leaves behind the trunks, so that no sky shows between them
  for (let i = 0; i < n; i++) { const s = pines[(R() ** 1.6 * pines.length) | 0]; put(s, R() * W, -60 + (1 - i / n) * 52 - (s.kind === 'pine' ? 20 : 0), 22 + R() * 8, -8 + (i / n) * 6, 0.5 + (0.5 * i) / n); }
  for (let i = 0; i < 150; i++) put(limes[i % limes.length], R() * W, -48 - R() * 30, 7 + R() * 6, -1.9 + i * 0.005, 0.5 + R() * 0.4); // undergrowth
  const g = new THREE.BufferGeometry(); for (const [name, a, size] of [['position', p, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, size));
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; scene.add(mesh);
  const old = [renderer.getRenderTarget(), renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha(), renderer.toneMapping, renderer.autoClear];
  renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.setClearColor(0x232b17, 0); renderer.setRenderTarget(strip); renderer.clear(); renderer.render(scene, cam);
  renderer.setRenderTarget(old[0]); renderer.setClearColor(old[1], old[2]); renderer.toneMapping = old[3]; renderer.autoClear = old[4]; g.dispose(); mat.dispose();
  return strip.texture;
}

// The woods around the battlefield: a row of trees close to its edge and two far away, the last on higher ground, all in one mesh.
// land: { half, ground(x, z), wood(x, z, row), clearing(x, z) }. wood says how tall a row's trees are at a place, from 0 for none to 1, clearing how far the first row steps back there, from 0 to 1.
function horizon(strip, { half, ground, wood, clearing }) {
  const p = [], n = [], u = [], c = [], index = [], end = half + 74, far = (v) => Math.max(-end, Math.min(end, v));
  [[34, 0, 23, 1], [86, 1, 28, 0.8], [140, 8, 30, 0.72]].forEach(([away, base, high, tone], row) => {
    const N = Math.round((half + away) / 1.1), at = []; // corners rounded off, as the map is a square
    for (let i = 0; i <= N; i++) { const a = (i / N) * 6.2832, s = Math.sin(a), k = Math.cos(a), round = (Math.abs(s) ** 6 + Math.abs(k) ** 6) ** (row ? 1 / 12 : 1 / 6);
      let r = (half + away + Math.sin(a * 9 + row) * 3 + Math.sin(a * 23) * 2) / round; if (!row) r += clearing(s * r, k * r) * 18; at.push([s * r, k * r, a]); }
    let along = 0; const total = at.reduce((sum, q, i) => sum + (i ? Math.hypot(q[0] - at[i - 1][0], q[1] - at[i - 1][1]) : 0), 0), turns = Math.round(total / 164) / total; // the picture is 164 m long
    const stands = at.map(([x, z]) => wood(x, z, row)), tall = stands.map((s, i) => { let sum = 0; for (let j = -5; j <= 5; j++) sum += stands[(i + j + N) % N] ? 1 : 0; return s * Math.max(0, (sum / 11) * 2 - 1) ** 0.6; }); // lower towards the ends
    at.forEach(([x, z, a], i) => {
      if (i) along += Math.hypot(x - at[i - 1][0], z - at[i - 1][1]);
      const k = p.length / 3, y = ground(far(x), far(z)) + base + (row ? (Math.sin(a * 3 + away) + Math.sin(a * 7 + away * 2)) * 2.2 : -0.4), top = y + high * tall[i] * (1 + Math.sin(a * 31 + row) * 0.08);
      for (const [h, v] of [[y - 14, 0.02], [y, 0.02], [top, 1]]) { p.push(x, h, z); n.push(-Math.sin(a) * 0.6, 0.8, -Math.cos(a) * 0.6); u.push(along * turns + row * 0.37, v); c.push(tone, tone, tone); }
      if (i < N && (tall[i] || tall[i + 1])) for (const j of [0, 1]) index.push(k + j, k + j + 1, k + j + 3, k + j + 3, k + j + 1, k + j + 4);
    });
  });
  const g = new THREE.BufferGeometry(); for (const [name, a, size] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, size)); g.setIndex(index);
  const m = new THREE.MeshStandardMaterial({ map: strip, alphaToCoverage: true, roughness: 1, vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => {
    roughLight(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      ${GRAIN} if (vMapUv.y > .1) diffuseColor.a = clamp((diffuseColor.a * (1. + lod * .1) - mix(.2, .85, grain)) * 3. + .5, 0., 1.); else diffuseColor.a = 1.; if (diffuseColor.a < .05) discard;
      float body = textureLod(map, vMapUv, 5.).g; relief = textureLod(map, vMapUv + vec2(.0022, 0.), 4.).g - textureLod(map, vMapUv - vec2(.0022, 0.), 4.).g; // rounds the crowns, and lets the light fall between them
      diffuseColor.rgb *= mix(.7, 1.25, fract(grain * 7.3)) * mix(.6, 1.2, smoothstep(.02, .11, body)) * mix(.62, 1.05, smoothstep(.1, .75, vMapUv.y));`).replace('#include <common>', '#include <common>\nfloat relief;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal + vec3(-relief * 14., 0., 0.)); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;');
  }; m.customProgramCacheKey = () => 'gfx-horizon';
  const mesh = new THREE.Mesh(g, cheapLight(m)); mesh.name = 'map-horizon'; mesh.frustumCulled = false; mesh.userData.moves = true; return mesh;
}

/** list: { kind, x, y, z, s }. Returns { group, update(camera, quality) }; call update a few times a second. around: the land for the woods around the map (see horizon), or null for none. */
export function createTrees(ctx, gfx, list, time, around = null) {
  const { all, sheet, twigs, strip } = shapes(ctx, gfx), group = new THREE.Group(); group.name = 'map-trees'; if (around) group.add(horizon(strip, around));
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
