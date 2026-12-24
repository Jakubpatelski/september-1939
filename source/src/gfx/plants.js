// Grass, weeds, ferns, bushes, standing grain, reeds and dune grass. Planted square by square as the player comes near.
import * as THREE from 'three';
import { rng, fbm, smooth } from '../map/util.js';
import { roughLight } from './rough.js';
import { cheapLight } from './skylight.js';

// Where each plant sits in the picture sheet (in cells of 512, from the top left), and its natural width and height in metres.
const SHEET = [4, 3];
const LOOKS = {
  grass: { at: [0, 0, 2, 1], w: 0.95, h: 0.38 }, wild: { at: [2, 0, 2, 1], w: 0.95, h: 0.46 }, grain: { at: [0, 1, 2, 1], w: 1.15, h: 1.02 }, nettle: { at: [2, 1, 1, 1], w: 0.85, h: 0.75 },
  seed: { at: [3, 1, 1, 1], w: 0.5, h: 0.34 }, fern: { at: [0, 2, 2, 1], w: 1.5, h: 0.8 }, reed: { at: [2, 2, 1, 1], w: 1.45, h: 2.35 }, bush: { at: [3, 2, 1, 1], w: 2.1, h: 1.9 },
};
for (const l of Object.values(LOOKS)) l.uv = [l.at[0] / SHEET[0], 1 - (l.at[1] + l.at[3]) / SHEET[1], l.at[2] / SHEET[0], l.at[3] / SHEET[1]];
// size: metres of one square. far: how far they are drawn. share: how many are kept.
const LAYERS = {
  small: { size: 17, far: { high: 46, medium: 34, low: 20 }, share: { high: 1, medium: 0.7, low: 0.45 } },
  blades: { size: 10, far: { high: 14, medium: 11, low: 7 }, share: { high: 1, medium: 0.75, low: 0.5 } }, // close to the player every blade is a shape of its own
  tall: { size: 34, far: { high: 130, medium: 100, low: 65 }, share: { high: 1, medium: 0.8, low: 0.55 } },
};
// Looks that are drawn as separate blades nearby: natural width and height of a tuft.
const BLADES = { grass: { w: 1, h: 0.34 }, wild: { w: 1, h: 0.4 }, stubble: { w: 1, h: 0.13 } };
const inside = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];

// A tuft of separate blades. position: the middle line of a blade, with y from 0 to 1. normal: towards its side, as long as it is wide.
// uv: how light this blade is, and the height along it.
function tuft(seed, count, spread, lean, wide, joints) {
  const R = rng(seed), p = [], n = [], u = [], index = [];
  for (let b = 0; b < count; b++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * spread, turn = a + (R() - 0.5) * 2, l = lean * (0.3 + R() * 1.1), h = 0.45 + R() * 0.55, w = wide * (0.7 + R() * 0.6), side = R() * 6.28, x = Math.cos(a) * r, z = Math.sin(a) * r, k = p.length / 3, light = 0.72 + R() * 0.5;
    joints.forEach(([t, share]) => { for (const s of share ? [-1, 1] : [0]) { p.push(x + Math.cos(turn) * l * t * t, h * (t - 0.18 * l * 2 * t * t), z + Math.sin(turn) * l * t * t); n.push(Math.cos(side) * w * share * s, 0, Math.sin(side) * w * share * s); u.push(light, t); } });
    let i = k; for (let j = 1; j < joints.length; j++) if (joints[j][1]) { index.push(i, i + 1, i + 3, i, i + 3, i + 2); i += 2; } else index.push(i, i + 1, i + 2);
  }
  const f = (a, s) => new THREE.Float32BufferAttribute(a, s); return { position: f(p, 3), normal: f(n, 3), uv: f(u, 2), index };
}

function material(gfx, U, blades = false) {
  const m = new THREE.MeshStandardMaterial(blades ? { side: THREE.DoubleSide, roughness: 0.95 } : { map: gfx.texture('plants', { repeat: false }), alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.95, alphaToCoverage: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); roughLight(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSpot; uniform float uTime, uFar, uBlades; uniform vec3 uEye; varying float vTall;')
      .replace('#include <uv_vertex>', blades ? 'vTall = uv.y; float light = uv.x;' : 'vMapUv = aSpot.xy + uv * aSpot.zw; vTall = uv.y;')
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize(normalMatrix * instanceMatrix[1].xyz);')
      .replace('#include <begin_vertex>', `vec3 at = instanceMatrix[3].xyz; float away = distance(at.xz, uEye.xz), dice = fract(sin(dot(at.xz, vec2(12.99, 78.23))) * 43758.5);
        ${blades ? 'vec3 transformed = (position + normal * (1. + away * .09)) * smoothstep(uFar, uFar * .6, away + dice * uFar * .25); vColor.rgb *= light;'
          : `vec3 transformed = position * smoothstep(uFar, uFar * .72, away + dice * uFar * .2);
        if (aSpot.y < .6) transformed.y *= mix(.3, 1., smoothstep(.5, 1.6, away)); // grain and reeds are trodden down where the player stands
        if (aSpot.y > .6) transformed *= smoothstep(uBlades * .42, uBlades * .8, away + dice * uBlades * .2);`}`)
      .replace('#include <project_vertex>', `
        vec4 place = instanceMatrix * vec4(transformed, 1.); float high = place.y - at.y;
        float wave = sin(uTime * 1.1 + at.x * .22 + at.z * .16 + sin(at.z * .11 + uTime * .3) * 1.5), shiver = sin(uTime * 3.7 + at.x * 2.1 + at.z * 1.3);
        place.xz += vec2(.9, .45) * high * (wave * .13 + .06 + shiver * .035) / (1. + high * .5);
        vec2 off = place.xz - uEye.xz; float push = smoothstep(1., .15, length(off)) * smoothstep(2.2, .8, high); place.xz += normalize(off + .001) * push * high * .5; place.y -= push * high * .4;
        vec4 mvPosition = viewMatrix * place; gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = place;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTall;')
      .replace('#include <map_fragment>', blades ? 'diffuseColor.rgb *= mix(vec3(.045, .058, .018), vec3(.36, .37, .13), vTall * vTall * .5 + vTall * .5);' : `#include <map_fragment>
        vec2 px = vMapUv * vec2(textureSize(map, 0)); diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))) * .12;
        diffuseColor.rgb *= mix(.6, 1.02, smoothstep(0., .6, vTall));`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.1, .6) * directionalLights[0].color * pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 3.) * .1 * vTall;`);
  };
  m.customProgramCacheKey = () => (blades ? 'gfx-blades' : 'gfx-plants');
  return cheapLight(m);
}

/** land: { half, ground(x, z), cover(x, z), parcel(x, z), lane(x, z), clear(x, z), grows(x, z), open(x, z), dry(x, z), plants, starts, city, floor }. Returns { group, update(camera, quality, all), flatten(x, z, radius), reset() }. */
export function createPlants(ctx, gfx, land, time) {
  const group = new THREE.Group(); group.name = 'map-plants';
  const quads = [], uv = [], index = []; // two crossed cards
  for (const a of [0.3, 1.9]) { const c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, k = quads.length / 3; quads.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1); index.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const base = { position: new THREE.Float32BufferAttribute(quads, 3), uv: new THREE.Float32BufferAttribute(uv, 2), normal: new THREE.Float32BufferAttribute(quads.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3) };
  const TUFTS = { grass: tuft(3, 15, 0.27, 0.32, 0.0046, [[0, 0.8], [0.5, 1], [1, 0]]), stubble: tuft(8, 13, 0.16, 0.13, 0.0036, [[0, 1], [1, 0.9]]) };
  const eye = { value: new THREE.Vector3() }, uBlades = { value: 15 }, bare = [], o = new THREE.Object3D(), { half, ground, plants = [] } = land;
  const layers = Object.entries(LAYERS).map(([name, l]) => ({ ...l, name, uFar: { value: 40 }, tiles: new Map() }));
  for (const l of layers) l.mat = material(gfx, { uTime: time, uEye: eye, uFar: l.uFar, uBlades }, l.name === 'blades');

  // What grows at a spot: [look, size, red, green, blue], or null for bare ground.
  function small(R, x, z, [dirt, field, burnt, fourth = 0, needles = 0]) {
    const paved = land.city ? fourth : 0, sand = land.city ? 0 : land.floor === 'snow' ? smooth(0.12, 0.4, fourth) : fourth, q = R();
    const k = 0.8 + q * 0.4;
    if (land.floor === 'desert') return null; // camel thorn comes from the layout
    if (dirt > 0.4 && !land.city && burnt < 0.1) { const d = land.lane(x, z); if (d < 0.5) return R() < 0.75 - d ? ['grass', 0.3 + q * 0.3, 1.1 * k, 1.05 * k, 0.8 * k] : null; } // the strip between the wheels
    if (R() < smooth(0.12, 0.6, dirt) + burnt * 0.9 + paved * 1.4) return null;
    const lush = fbm(x / 9 + 3, z / 9, 0, 2), dry = fbm(x / 14 + 70, z / 14 + 20, 0, 2);
    if (field > 0.3 + R() * 0.65) { // grass grows into the edge of a field
      const { kind, balk } = land.parcel(x + (R() - R()) * 1.2, z + (R() - R()) * 1.2); // the two sides grow into each other
      if (balk > 0.25 + R() * 0.6) return ['wild', 0.7 + q * 0.6, 1.3 * k, 1.2 * k, 0.85 * k];
      if (kind < 2) return R() < (kind ? 0.985 : 0.95) ? null : lush > 0.5 ? ['nettle', 0.25 + q * 0.25, k, k, 0.9 * k] : ['wild', 0.35 + q * 0.3, 1.2 * k, 1.2 * k, 0.85 * k]; // weeds
    }
    if (R() < sand) return land.floor ? null : R() < 0.72 + 0.6 * (0.5 - lush) ? null : ['wild', 0.8 + q * 0.7, 1.35 * k, 1.35 * k, 1.0 * k];
    if (R() < needles) return R() < 0.8 ? null : lush > 0.52 && q > 0.3 ? ['fern', 0.55 + q * 0.5, ...bracken(x, z, k)] : ['grass', 0.5 + q * 0.4, k * 1.05, k * 0.98, k * 0.8];
    if (dirt > 0.12) return ['wild', 0.35 + q * 0.4, 1.15 * k, 1.2 * k, 0.85 * k]; // thin tufts along the lanes
    if (lush > 0.62 && R() < 0.12) return ['nettle', 0.5 + q * 0.6, k * 1.05, k, k * 0.9];
    if (R() < 0.1) return ['seed', 0.8 + q * 0.6, k, k * 0.92, k * 0.75];
    const s = 0.55 + lush * 0.75 + q * 0.25;
    if (R() < smooth(0.42, 0.68, dry)) return ['wild', s, 1.02 * k, 0.98 * k, 0.72 * k];
    return ['grass', s, (0.95 + dry * 0.55) * k, 1.05 * k, 0.85 * k];
  }
  // Cut straw, standing in the drilled rows that ground.js draws.
  function straw(R, x, z, [dirt, field, burnt]) {
    if (field < 0.25 + R() * 0.6 || R() < dirt * 1.2 + burnt) return null; const { kind, balk } = land.parcel(x + (R() - R()) * 1.2, z + (R() - R()) * 1.2); if (kind || balk > 0.1 + R() * 0.6) return null;
    const k = 0.8 + R() * 0.45; return ['stubble', 0.8 + R() * 0.5, 1.5 * k, 1.2 * k, 1.35 * k];
  }
  // Bracken turns from green to yellow and brown in September, some patches sooner than others.
  function bracken(x, z, k) { const t = smooth(0.4, 0.75, fbm(x / 6 + 31, z / 6 + 7, 0, 3)); return [k * (0.95 + t * 1.5), k * (0.8 + t * 0.25), k * (0.42 - t * 0.1)]; }
  function tall(R, x, z, kind) {
    const q = R(), k = 0.85 + q * 0.3, patch = fbm(x / 5, z / 5, 0, 2);
    if (kind === 'grain') return ['grain', 0.9 + patch * 0.25, k * 0.92, k * 0.87, k * 0.82];
    if (kind === 'reed') return R() < smooth(0.75, 0.35, patch) * 0.8 ? null : ['reed', 0.65 + q * 0.5, k, k, k];
    if (kind === 'dune') return R() < smooth(0.62, 0.4, patch) ? null : ['wild', 1.1 + q * 0.8, k * 1.45, k * 1.42, k * 1.05]; // marram on the sand
    if (kind === 'fern') return R() < smooth(0.7, 0.35, patch) ? null : ['fern', 0.8 + q * 0.6, ...bracken(x, z, k)];
    return ['bush', 0.55 + q * 0.6, k * (1.2 + patch * 0.3), k * 1.05, k * 0.62];
  }
  const PER = { grain: 5, reed: 2.4, dune: 5, fern: 1.4, bush: 0.12 }; // plants per square metre at full density

  function plant(layer, tx, tz) {
    const S = layer.size, x0 = tx * S, z0 = tz * S, R = rng((tx + 500) * 7919 + (tz + 500) * 104729 + (layer.name === 'tall' ? 5 : 0)), found = [];
    const end = half + (land.city || layer.name === 'tall' ? 0 : 32); // grass goes on for a while beyond the edge
    if (x0 >= end || z0 >= end || x0 + S <= -end || z0 + S <= -end) return [];
    if (layer.name !== 'tall') {
      const blades = layer.name === 'blades';
      // The cover changes slowly, so it is read on a half-metre grid.
      const n = S * 2 + 1, grid = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) grid.push(land.cover(x0 + i / 2, z0 + j / 2));
      for (let i = 0; i < S * S * (blades ? 13 : 10); i++) {
        const u = R() * S, v = R() * S, x = x0 + u, z = z0 + v, c = grid[Math.round(v * 2) * n + Math.round(u * 2)], p = (blades && straw(R, x, z, c)) || small(R, x, z, c);
        if (blades && p && !(p[0] in BLADES)) continue;
        if (p && !plants.some((a) => a.kind === 'grain' && inside(a.r, x, z)) && (Math.max(Math.abs(x), Math.abs(z)) > half ? land.dry(x, z) : land.grows(x, z))) found.push(x, z, p);
      }
    } else for (const a of plants) {
      const x1 = Math.max(x0, a.r[0]), z1 = Math.max(z0, a.r[1]), w = Math.min(x0 + S, a.r[2]) - x1, d = Math.min(z0 + S, a.r[3]) - z1; if (w <= 0 || d <= 0) continue;
      for (let i = Math.round(w * d * PER[a.kind] * (a.density ?? 1)); i > 0; i--) {
        const x = x1 + R() * w, z = z1 + R() * d, p = tall(R, x, z, a.kind);
        if (!p || !(a.kind === 'reed' || a.kind === 'dune' ? land.open : land.clear)(x, z)) continue;
        if (a.kind !== 'grain' && a.kind !== 'dune' && land.starts?.some((s) => Math.hypot(s[0] - x, s[1] - z) < (a.kind === 'bush' ? 5 : 2.5))) continue; // nobody starts with leaves in the face
        if (a.kind === 'grain' && land.cover(x, z)[0] > 0.4) continue;
        if (a.kind === 'bush') for (let k = 0; k < 3; k++) found.push(x + (R() - 0.5) * 0.7, z + (R() - 0.5) * 0.7, p); // a few together
        found.push(x, z, p);
      }
    }
    for (let i = found.length - 3; i >= 0; i -= 3) if (bare.some((b) => Math.hypot(found[i] - b.x, found[i + 1] - b.z) < b.r)) found.splice(i, 3);
    if (layer.name !== 'blades') return grow(layer, R, found, base, index);
    const parts = [[], []]; for (let i = 0; i < found.length; i += 3) parts[found[i + 2][0] === 'stubble' ? 1 : 0].push(found[i], found[i + 1], found[i + 2]);
    return [...grow(layer, R, parts[0], TUFTS.grass, TUFTS.grass.index), ...grow(layer, R, parts[1], TUFTS.stubble, TUFTS.stubble.index)];
  }

  const up = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3(), tilt = new THREE.Quaternion();
  // One mesh with everything in `found`: x, z, [look, size, red, green, blue], ... Returns a list with that mesh, or an empty one.
  function grow(layer, R, found, shape, index) {
    const n = found.length / 3, blades = layer.name === 'blades'; if (!n) return [];
    const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, shape[k]); g.setIndex(index);
    const spot = new Float32Array(n * 4), mesh = new THREE.InstancedMesh(g, layer.mat, n), colours = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = found[i * 3], z = found[i * 3 + 1], [kind, s, r, gr, b] = found[i * 3 + 2], l = blades ? BLADES[kind] : LOOKS[kind], w = l.w * (0.8 + R() * 0.4) * (0.6 + s * 0.4), y = ground(x, z);
      o.position.set(x, y - 0.02, z); o.rotation.set(0, R() * 6.28, 0);
      if (layer.name !== 'tall') { slope.set(y - ground(x + 0.4, z), 0.4, y - ground(x, z + 0.4)).normalize(); if (slope.y < 0.97) o.quaternion.premultiply(tilt.setFromUnitVectors(up, slope.lerp(up, 0.35).normalize())); } // on banks plants grow half out from the slope
      o.scale.set(w, l.h * s * (0.85 + R() * 0.3), w); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); if (!blades) spot.set(l.uv, i * 4); colours.set([r, gr, b], i * 3);
    }
    if (!blades) g.setAttribute('aSpot', new THREE.InstancedBufferAttribute(spot, 4)); mesh.instanceColor = new THREE.InstancedBufferAttribute(colours, 3);
    mesh.receiveShadow = true; mesh.renderOrder = 0.4; mesh.name = layer.name === 'small' ? 'map-grass' : 'map-plants'; mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 1; mesh.userData.full = n; mesh.visible = false; group.add(mesh);
    return [mesh];
  }

  const thin = (l, d) => (l.name === 'blades' ? 1 : d > 0.5 ? 0.55 : d > 0.3 ? 0.8 : 1);
  function drop(l, key) { for (const m of l.tiles.get(key).meshes) { group.remove(m); m.dispose(); m.geometry.dispose(); } l.tiles.delete(key); }

  // Takes away the plants in a circle until reset(). Only the latest 40 circles are remembered for squares planted later.
  function flatten(x, z, r) {
    bare.push({ x, z, r }); if (bare.length > 40) bare.shift();
    for (const l of layers) for (const t of l.tiles.values()) {
      if (Math.hypot(Math.max(t.tx * l.size - x, 0, x - (t.tx + 1) * l.size), Math.max(t.tz * l.size - z, 0, z - (t.tz + 1) * l.size)) > r) continue;
      for (const m of t.meshes) { const a = m.instanceMatrix.array; for (let i = 0; i < a.length; i += 16) if (Math.hypot(a[i + 12] - x, a[i + 14] - z) < r) for (let j = 0; j < 11; j++) a[i + j] = 0; m.instanceMatrix.needsUpdate = true; t.bare = true; }
    }
  }
  function reset() { if (!bare.length) return; bare.length = 0; for (const l of layers) for (const [key, t] of l.tiles) if (t.bare) drop(l, key); }

  // Plants at most a square or two per call, unless `all` is set, which is for the start of a battle.
  function update(camera, quality = 'high', all = false) {
    camera.getWorldPosition(eye.value); const { x, z } = eye.value; uBlades.value = LAYERS.blades.far[quality] || LAYERS.blades.far.high;
    for (const l of layers) {
      if (l.name === 'tall' && !plants.length) continue;
      const S = l.size, far = l.far[quality] || l.far.high, share = l.share[quality] || 1, n = Math.ceil(far / S), cx = Math.floor(x / S), cz = Math.floor(z / S), missing = []; l.uFar.value = far;
      const away = (tx, tz) => Math.hypot(Math.max(tx * S - x, 0, x - tx * S - S), Math.max(tz * S - z, 0, z - tz * S - S));
      for (const [key, t] of l.tiles) {
        const d = away(t.tx, t.tz); if (d > far * 2 + 30) { drop(l, key); continue; }
        for (const m of t.meshes) { m.visible = d < far; m.count = Math.ceil(m.userData.full * share * thin(l, d / far)); }
      }
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const tx = cx + i, tz = cz + j, d = away(tx, tz); if (d < far && !l.tiles.has(tx * 1000 + tz)) missing.push([d, tx, tz]); }
      missing.sort((a, b) => a[0] - b[0]); if (!all) missing.length = Math.min(missing.length, 1);
      for (const [d, tx, tz] of missing) { const meshes = plant(l, tx, tz); for (const m of meshes) { m.visible = true; m.count = Math.ceil(m.userData.full * share * thin(l, d / far)); } l.tiles.set(tx * 1000 + tz, { tx, tz, meshes }); }
    }
  }
  return { group, update, flatten, reset };
}
