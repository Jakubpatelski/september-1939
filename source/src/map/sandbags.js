// Sandbags. Every sack exists twice: a light shape that is always there, and a sewn sack with folds that takes its place near
// the player. Both shaders use the same distance, so exactly one of the two is seen. The light shape also throws the shadow.
import { rng } from './util.js';

const MOST = 190, NEAR = { high: 8, medium: 6, low: 0 }; // sewn sacks at once, and how near in metres

export function sandbags(THREE, list, tex, gfx) {
  const near = { value: 0 }, light = gfx ? lightShape(THREE) : ball(THREE), R = rng(3), c = new THREE.Color(), o = new THREE.Object3D();
  const material = (keep) => {
    if (!gfx) return new THREE.MeshStandardMaterial({ map: tex.sack.map, normalMap: tex.sack.normalMap, roughness: 1 });
    const m = gfx.material('sack'), base = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (s) => {
      base(s); s.uniforms.uNear = near;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uNear;').replace('#include <begin_vertex>', `#include <begin_vertex>
        if (distance(instanceMatrix[3].xyz, cameraPosition) ${keep === 'near' ? '>=' : '<'} uNear) transformed *= 0.;`);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float dust = dot(textureLod(map, vMapUv * .031, 4.).rgb, vec3(.33)) / dot(mean, vec3(.33));
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.35, .55, .1))), diffuseColor.rgb, .62); // jute, grey from rain
        diffuseColor.rgb *= mix(vec3(1.), mean / max(scan, vec3(.02)), .42) * vec3(.86, .87, .84) * mix(.8, 1.1, clamp(dust * 2. - 1.4, 0., 1.)); // a closer weave than the picture`);
    };
    m.customProgramCacheKey = () => `${key}-bag-${keep}`; return m;
  };
  const full = light.index.count, g = withBlock(THREE, light), far = material('far');
  const bands = new Map(); for (const b of list) { const k = Math.floor((b[2] + 6) / 50); if (!bands.has(k)) bands.set(k, []); bands.get(k).push(b); } // strips of the map, so that those behind the player are not drawn
  const meshes = [...bands.values()].map((part) => {
    const m = new THREE.InstancedMesh(g, far, part.length);
    part.forEach(([x, y, z, ry, s], i) => {
      o.position.set(x, y, z); o.rotation.set((R() - 0.5) * 0.12, ry + (R() < 0.5 ? Math.PI : 0), (R() - 0.5) * 0.12); o.scale.set(s * (0.96 + R() * 0.08), s * (0.92 + R() * 0.2), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      const k = 0.78 + R() * 0.32, grey = R() * 0.1; m.setColorAt(i, c.setRGB(k, k * (0.98 - grey * 0.2), k * (0.92 - grey)));
    });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.name = 'map-sandbags'; m.userData.bags = part;
    m.onBeforeShadow = () => g.setDrawRange(full, 36); m.onAfterShadow = () => g.setDrawRange(0, full); return m;
  });
  if (!gfx || !list.length) return { meshes, add: [], update() {} };

  const sewn = new THREE.InstancedMesh(sewnShape(THREE), material('near'), MOST); sewn.name = 'map-sandbags-near'; sewn.receiveShadow = true; sewn.frustumCulled = false; sewn.count = 0; sewn.userData.moves = true; sewn.setColorAt(0, c);
  const at = new THREE.Vector3(1e9, 0, 0), versions = []; let limit = 0;
  return {
    meshes, add: [sewn],
    // Picks the sacks near the player again after a step, or when some were knocked off.
    update(eye, quality) {
      const want = NEAR[quality] ?? NEAR.high; if (!want) { near.value = sewn.count = 0; at.x = 1e9; return; }
      if (limit && at.distanceToSquared(eye) < 0.8 && meshes.every((m, i) => versions[i] === m.instanceMatrix.version)) return;
      at.copy(eye); limit = want; const found = [], reach = want + 1;
      meshes.forEach((m, k) => { versions[k] = m.instanceMatrix.version; const a = m.instanceMatrix.array; for (let i = 0; i < m.count; i++) { const d = Math.hypot(a[i * 16 + 12] - eye.x, a[i * 16 + 13] - eye.y, a[i * 16 + 14] - eye.z); if (d < reach) found.push([d, m, i]); } });
      if (found.length > MOST) { found.sort((p, q) => p[0] - q[0]); limit = Math.min(want, found[MOST][0] - 0.95); found.length = MOST; }
      near.value = limit; found.forEach(([, m, i], n) => { sewn.instanceMatrix.array.set(m.instanceMatrix.array.subarray(i * 16, i * 16 + 16), n * 16); sewn.instanceColor.array.set(m.instanceColor.array.subarray(i * 3, i * 3 + 3), n * 3); });
      sewn.count = found.length; sewn.instanceMatrix.needsUpdate = sewn.instanceColor.needsUpdate = true;
    },
  };
}

// For the shadow a plain block per sack is enough: it hangs behind the real shape in the same geometry.
function withBlock(THREE, g) {
  const full = g.index.count, first = g.attributes.position.count, box = new THREE.BoxGeometry(0.5, 0.15, 0.29);
  for (const name of ['position', 'normal', 'uv']) { const a = g.attributes[name], b = box.attributes[name], joined = new Float32Array(a.array.length + b.array.length); joined.set(a.array); joined.set(b.array, a.array.length); g.setAttribute(name, new THREE.BufferAttribute(joined, a.itemSize)); }
  g.setIndex([...g.index.array, ...Array.from(box.index.array, (i) => i + first)]); g.setDrawRange(0, full); return g;
}

function ball(THREE) {
  const g = new THREE.SphereGeometry(1, 8, 4), p = g.attributes.position, f = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i), 0.6) * 0.27, f(p.getY(i), 0.75) * 0.095, f(p.getZ(i), 0.6) * 0.17);
  g.computeVertexNormals(); return g;
}

const lightShape = (THREE) => shape(THREE, [-1, -0.82, 0.82, 1], 8, false), sewnShape = (THREE) => shape(THREE, [-1.13, -1.03, -0.98, -0.88, -0.7, -0.4, 0, 0.4, 0.7, 0.88, 0.98, 1.03, 1.13], 16, true);

// A tube along x. Beyond 1 it is the flat hem, sewn shut. Filled sacks lie flat below, sag in the middle and fold near the hem.
function shape(THREE, rings, around, folds) {
  const pos = [], uv = [], idx = [], n = around + 1, sp = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  rings.forEach((t, r) => {
    const e = Math.min(1, Math.abs(t)), hem = Math.abs(t) > 1, last = r === 0 || r === rings.length - 1, side = Math.sign(t) || 1;
    const w = 0.168 * (1 - e ** 7 * 0.2) * (hem ? 1.03 : 1), h = last && folds ? 0.002 : 0.1 * (1 - e ** 3.6 * (folds ? 0.9 : 0.6));
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a); let y = sp(s, 0.8) * h, z = sp(c, 0.72) * w, x = t * 0.25;
      if (folds) {
        const fold = Math.max(0, e - 0.45) / 0.55, crease = Math.sin(a * 5 + side * 1.3) * 0.5 + Math.sin(a * 7 + side * 4) * 0.2; if (!hem) y *= 1 + crease * fold * (1 - e ** 8) * 0.24;
        y += (Math.sin(t * 5.2 + 0.6) * 0.007 + Math.sin(z * 24 + t * 3) * 0.004) * (1 - e ** 4); z += Math.sin(t * 4.1 + 1) * 0.008; x += Math.sin(z * 21 + side) * 0.006 * e; if (hem) y += Math.sin(z * 34 + side * 2) * 0.007 - 0.012;
      }
      pos.push(x, Math.max(y, -0.076), z); uv.push(t * 0.25 * 4.6, (i / around) * 0.86 * 4.6 * 0.95);
      if (r && i < around) { const q = r * n + i, p = q - n; idx.push(p, q, p + 1, q, q + 1, p + 1); }
    }
  });
  if (!folds) for (const r of [0, rings.length - 1]) for (let i = 1; i < around - 1; i++) { const q = r * n; idx.push(...(r ? [q, q + i + 1, q + i] : [q, q + i, q + i + 1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let r = 0; r < rings.length; r++) { const p = r * n, q = p + around, v = [N.getX(p) + N.getX(q), N.getY(p) + N.getY(q), N.getZ(p) + N.getZ(q)], l = Math.hypot(...v) || 1; for (const k of [p, q]) N.setXYZ(k, v[0] / l, v[1] / l, v[2] / l); }
  return g;
}
