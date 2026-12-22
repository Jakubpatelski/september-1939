import { createAtlas, createLayer, TILE } from './particles.js';

const MAX_TRACERS = 64, MAX_HOLES = 160, MAX_SCORCH = 20;
const rand = (a, b) => a + Math.random() * (b - a);

// Linear colours. dust: what a bullet kicks up. chip: solid bits thrown out.
const SURFACES = {
  dirt: { dust: [0.22, 0.165, 0.11], chip: [0.09, 0.065, 0.04], puff: 1, hole: 0.7 },
  grass: { dust: [0.2, 0.17, 0.105], chip: [0.075, 0.08, 0.03], puff: 0.8, hole: 0 },
  stone: { dust: [0.46, 0.41, 0.35], chip: [0.3, 0.25, 0.2], puff: 1.15, hole: 1, sparks: 3 },
  wood: { dust: [0.34, 0.26, 0.17], chip: [0.3, 0.19, 0.09], puff: 0.6, hole: 0.8 },
  metal: { dust: [0.25, 0.25, 0.25], chip: [0.1, 0.1, 0.1], puff: 0.35, hole: 0.75, sparks: 14 },
  glass: { dust: [0.6, 0.65, 0.65], chip: [0.6, 0.68, 0.68], puff: 0.4, hole: 0.6 },
  water: { dust: [0.55, 0.6, 0.62], chip: [0.5, 0.56, 0.6], puff: 0.9, hole: 0 },
  flesh: { dust: [0.16, 0.022, 0.016], chip: [0.09, 0.008, 0.006], puff: 0.4, hole: 0 },
};

const MATCH = [
  ['flesh', /flesh|body|skin|blood|person|soldier/], ['metal', /metal|steel|iron|armou?r|tank|vehicle/], ['glass', /glass|window/],
  ['water', /water|river|mud_?wet/], ['wood', /wood|plank|tree|bark|timber|log|crate|door|fence|bridge/],
  ['stone', /stone|brick|concrete|plaster|wall|rock|cobble|road|tile|roof|rubble|asphalt|gravel/],
  ['grass', /grass|hay|straw|leaf|bush|hedge|crop|wheat|field/],
];
export function surfaceOf(material) {
  const m = String(material?.name ?? material ?? '').toLowerCase();
  if (SURFACES[m]) return m;
  for (const [name, re] of MATCH) if (re.test(m)) return name;
  return 'dirt';
}

function decalTexture(THREE, scorch) {
  const n = 64, d = new Uint8Array(n * n * 4);
  const spokes = Array.from({ length: 24 }, () => Math.random());
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, r = Math.hypot(x, y), k = (Math.atan2(y, x) / Math.PI + 1) * 12;
    const f = k - Math.floor(k), edge = spokes[Math.floor(k) % 24] * (1 - f) + spokes[Math.floor(k + 1) % 24] * f;
    const p = (j * n + i) * 4;
    let shade, a;
    if (scorch) { shade = 0.035; a = Math.max(0, 1 - r / (0.6 + edge * 0.4)) ** 0.8 * 0.85; }
    else { const core = r < 0.3; shade = core ? 0.03 : 0.62; a = core ? 0.95 : Math.max(0, 1 - (r - 0.3) / (0.2 + edge * 0.5)) * 0.6; }
    d[p] = d[p + 1] = d[p + 2] = shade * 255; d[p + 3] = Math.min(1, a) * 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export function createVisuals(ctx) {
  const { THREE, scene } = ctx, atlas = createAtlas(THREE);
  const smoke = createLayer(ctx, atlas, { count: 2200, glow: false });
  const glow = createLayer(ctx, atlas, { count: 1200, glow: true });
  const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), WHITE = [1, 1, 1];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), s = new THREE.Vector3();
  const quality = () => ({ low: 0.45, medium: 0.7 }[ctx.settings?.quality] ?? 1);
  const times = (k) => Math.max(1, Math.round(k * quality()));

  // Always in the scene at zero strength: adding a light later would recompile every material mid-fight.
  const lights = Array.from({ length: 4 }, (_, i) => {
    const light = new THREE.PointLight(0xffa04d, 0, i ? 16 : 45, 2);
    light.name = 'fx-light'; light.userData = { peak: 0, left: 0, life: 1 };
    scene.add(light);
    return light;
  });
  let nextLight = 0;
  function flash(p, peak, life, big = false) { // slot 0 is kept for explosions
    const l = big ? lights[0] : lights[1 + (nextLight++ % 3)];
    l.position.copy(p); l.userData.peak = peak; l.userData.left = l.userData.life = life;
  }

  function decals(count, scorch) {
    const mat = new THREE.MeshBasicMaterial({ map: decalTexture(THREE, scorch), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, count);
    mesh.name = scorch ? 'fx-scorch' : 'fx-holes'; mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.raycast = () => {};
    scene.add(mesh);
    let next = 0;
    const clear = () => { m.makeScale(0, 0, 0); for (let i = 0; i < count; i++) mesh.setMatrixAt(i, m); mesh.instanceMatrix.needsUpdate = true; };
    clear();
    return {
      clear,
      add(p, normal, size) {
        q.setFromUnitVectors(Z, normal).multiply(q2.setFromAxisAngle(Z, Math.random() * 6.283));
        mesh.setMatrixAt(next, m.compose(v.copy(p).addScaledVector(normal, scorch ? 0.03 : 0.006), q, s.set(size, size, 1)));
        mesh.instanceMatrix.needsUpdate = true; next = (next + 1) % count;
      },
    };
  }
  const holes = decals(MAX_HOLES, false), scorches = decals(MAX_SCORCH, true);

  // Tracers: ribbons that face the camera and widen with distance so they stay visible across the field.
  const tGeo = new THREE.BufferGeometry(), tPos = new THREE.Float32BufferAttribute(new Float32Array(MAX_TRACERS * 12), 3), tCol = new THREE.Float32BufferAttribute(new Float32Array(MAX_TRACERS * 16), 4);
  tPos.setUsage(THREE.DynamicDrawUsage); tCol.setUsage(THREE.DynamicDrawUsage);
  tGeo.setAttribute('position', tPos); tGeo.setAttribute('color', tCol);
  tGeo.setIndex(Array.from({ length: MAX_TRACERS }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => k + i * 4)).flat());
  const tMesh = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  tMesh.name = 'fx-tracers'; tMesh.frustumCulled = false; tMesh.renderOrder = 12; tMesh.raycast = () => {};
  scene.add(tMesh);
  const tracers = [], eye = new THREE.Vector3(), head = new THREE.Vector3(), rear = new THREE.Vector3(), side = new THREE.Vector3();

  function drawTracers(dt) {
    eye.setFromMatrixPosition(ctx.camera.matrixWorld);
    let i = 0;
    for (let k = tracers.length - 1; k >= 0; k--) {
      const t = tracers[k];
      if (t.at - t.streak > t.length) { tracers.splice(k, 1); continue; }
      head.copy(t.from).addScaledVector(t.dir, Math.min(t.at, t.length));
      rear.copy(t.from).addScaledVector(t.dir, Math.max(0, t.at - t.streak));
      for (let e = 0; e < 2; e++) {
        const p = e ? head : rear, d = eye.distanceTo(p), w = Math.min(Math.max(t.width, d * 0.0011), d * 0.005);
        side.subVectors(p, eye).cross(t.dir).normalize().multiplyScalar(w);
        const o = i * 4 + e * 2, a = e ? t.alpha : 0;
        tPos.setXYZ(o, p.x + side.x, p.y + side.y, p.z + side.z); tPos.setXYZ(o + 1, p.x - side.x, p.y - side.y, p.z - side.z);
        tCol.setXYZW(o, ...t.color, a); tCol.setXYZW(o + 1, ...t.color, a);
      }
      i++;
      t.at += t.speed * dt;
    }
    tGeo.setDrawRange(0, i * 6);
    if (i) { tPos.needsUpdate = true; tCol.needsUpdate = true; }
  }

  // Random direction inside a cone around `axis`.
  const cone = (axis, spread, speed) => v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(spread).add(axis).normalize().multiplyScalar(speed);

  const emitters = new Set();

  const api = {
    muzzle(p, dir, { size = 1, sprite = true } = {}) {
      flash(p, 26 * size, 0.055);
      if (sprite) {
        glow.spawn(p.x, p.y, p.z, dir.x, dir.y, dir.z, { life: 0.055, size0: 0.3 * size, size1: 0.42 * size, color: [2.6, 1.5, 0.6], tile: TILE.star });
        glow.spawn(p.x, p.y, p.z, 0, 0, 0, { life: 0.07, size0: 0.5 * size, size1: 0.8 * size, color: [1.1, 0.5, 0.17], alpha: 0.45, tile: TILE.glow });
        glow.spawn(p.x, p.y, p.z, dir.x * 7, dir.y * 7, dir.z * 7, { life: 0.05, size0: 0.11 * size, size1: 0.2 * size, color: [2.6, 1.3, 0.45], tile: TILE.fire, stretch: 0.05 });
      }
      for (let i = 0; i < times(2); i++) {
        cone(dir, 0.18, rand(1.5, 5) * size);
        smoke.spawn(p.x + dir.x * 0.15, p.y + dir.y * 0.15, p.z + dir.z * 0.15, v.x, v.y, v.z, { life: rand(0.5, 1.1), size0: 0.12, size1: rand(0.6, 1) * size, color: [0.5, 0.49, 0.47], alpha: sprite ? 0.2 : 0.1, drag: 4.5, gravity: -0.25, tile: TILE.smoke, spin: rand(-0.8, 0.8) });
      }
    },

    tracer(from, to, { bright = false } = {}) {
      const dir = new THREE.Vector3().subVectors(to, from), length = dir.length();
      if (length < 3 || tracers.length >= MAX_TRACERS) return;
      tracers.push({ from: from.clone(), dir: dir.divideScalar(length), length, at: rand(1, 4), speed: bright ? 330 : 420, streak: bright ? 11 : 7, width: bright ? 0.02 : 0.009, color: bright ? [4, 1.9, 0.6] : [1.2, 1.05, 0.8], alpha: bright ? 1 : 0.32 });
    },

    impact(material, p, normal, { decal = true } = {}) {
      const name = surfaceOf(material), f = SURFACES[name];
      n.copy(normal || UP).normalize();
      const far = eye.distanceTo(p) > 60, { x, y, z } = p;
      for (let i = 0; i < times(far ? 2 : 5); i++) {
        cone(n, 0.45, rand(0.8, 4.5) * f.puff);
        smoke.spawn(x, y, z, v.x, v.y, v.z, { life: rand(0.45, 1.3) * (0.6 + f.puff * 0.4), size0: 0.08, size1: rand(0.45, 1.1) * f.puff, color: f.dust, alpha: 0.65, drag: 4, gravity: 0.25, tile: name === 'flesh' ? TILE.splash : TILE.smoke, spin: rand(-1, 1) });
      }
      if (far) return;
      for (let i = 0; i < times(name === 'flesh' ? 4 : 8); i++) {
        cone(n, 0.7, rand(1.5, 6));
        smoke.spawn(x, y, z, v.x, v.y, v.z, { life: rand(0.35, 0.9), size0: rand(0.02, 0.055), size1: 0.03, color: f.chip, alpha: 1, drag: 0.6, gravity: 9.8, tile: TILE.clod, spin: rand(-9, 9) });
      }
      if (f.sparks) {
        for (let i = 0; i < times(f.sparks); i++) { cone(n, 0.8, rand(4, 13)); glow.spawn(x, y, z, v.x, v.y, v.z, { life: rand(0.1, 0.4), size0: 0.018, size1: 0.01, color: [5, 3, 1.1], drag: 1.5, gravity: 9.8, tile: TILE.spark, stretch: 0.025 }); }
        glow.spawn(x, y, z, 0, 0, 0, { life: 0.05, size0: 0.25, size1: 0.35, color: [3, 2, 0.9], alpha: f.sparks > 5 ? 0.9 : 0.35, tile: TILE.glow });
      }
      if (decal && f.hole) holes.add(p, n, 0.13 * f.hole * rand(0.85, 1.25));
    },

    explosion(p, { radius = 7, ground = true } = {}) {
      const k = Math.min(1.8, Math.max(0.6, radius / 7)), { x, y, z } = p;
      flash(v.copy(p).setY(y + 1.2), 900 * k, 0.28, true);
      glow.spawn(x, y + 0.6, z, 0, 0, 0, { life: 0.12, size0: 4 * k, size1: 7 * k, color: [1.6, 0.9, 0.4], tile: TILE.glow });
      for (let i = 0; i < times(16); i++) { // fireball
        v.set(rand(-1, 1), rand(0, 1.3), rand(-1, 1)).normalize().multiplyScalar(rand(3, 13) * k);
        glow.spawn(x, y + 0.4, z, v.x, v.y, v.z, { life: rand(0.22, 0.6), size0: 0.8 * k, size1: rand(1.8, 3.6) * k, color: [1.7, 0.62, 0.17], alpha: 0.7, drag: 5.5, gravity: -2, tile: TILE.fire, spin: rand(-2, 2) });
      }
      for (let i = 0; i < times(26); i++) { // dark column
        v.set(rand(-1, 1), rand(0.3, 2.2), rand(-1, 1)).multiplyScalar(rand(1.5, 5.5) * k);
        const c = rand(0.035, 0.12);
        smoke.spawn(x + rand(-0.5, 0.5), y + rand(0.2, 1), z + rand(-0.5, 0.5), v.x, v.y, v.z, { life: rand(2.6, 8), size0: 1 * k, size1: rand(3, 6.5) * k, color: [c, c * 0.94, c * 0.86], alpha: rand(0.45, 0.85), drag: 1.9, gravity: -0.1, tile: TILE.smoke, spin: rand(-0.35, 0.35), delay: rand(0, 0.12) });
      }
      for (let i = 0; i < times(ground ? 20 : 6); i++) { // dust rolling out along the ground
        const a = rand(0, 6.283), sp = rand(5, 13) * k;
        smoke.spawn(x, y + 0.3, z, Math.cos(a) * sp, rand(0.2, 1.4), Math.sin(a) * sp, { life: rand(2.5, 6.5), size0: 0.7 * k, size1: rand(2.6, 5.4) * k, color: SURFACES.dirt.dust, alpha: rand(0.35, 0.65), drag: 2.8, gravity: -0.05, tile: TILE.smoke, spin: rand(-0.4, 0.4) });
      }
      for (let i = 0; i < times(55); i++) { // earth thrown up
        v.set(rand(-1, 1), rand(0.7, 2.6), rand(-1, 1)).normalize().multiplyScalar(rand(5, 19) * Math.sqrt(k));
        smoke.spawn(x, y + 0.2, z, v.x, v.y, v.z, { life: rand(0.9, 2.6), size0: rand(0.07, 0.32), size1: rand(0.07, 0.25), color: SURFACES.dirt.chip, alpha: 1, drag: 0.35, gravity: 9.8, tile: TILE.clod, spin: rand(-8, 8) });
      }
      for (let i = 0; i < times(26); i++) {
        v.set(rand(-1, 1), rand(0.1, 1.6), rand(-1, 1)).normalize().multiplyScalar(rand(12, 34));
        glow.spawn(x, y + 0.3, z, v.x, v.y, v.z, { life: rand(0.2, 0.75), size0: 0.05, size1: 0.02, color: [5, 2.6, 0.8], drag: 1.8, gravity: 9.8, tile: TILE.spark, stretch: 0.03 });
      }
      if (ground) scorches.add(p, UP, rand(2.6, 3.6) * k);
    },

    puff(p, { color = [0.3, 0.29, 0.27], size = 2.5, count = 8, life = 3, alpha = 0.5 } = {}) {
      for (let i = 0; i < times(count); i++) { cone(UP, 1.2, rand(0.4, 1.8)); smoke.spawn(p.x, p.y + 0.3, p.z, v.x, v.y, v.z, { life: rand(0.6, 1.2) * life, size0: size * 0.25, size1: size * rand(0.7, 1.3), color, alpha, drag: 1.4, gravity: -0.2, tile: TILE.smoke, spin: rand(-0.4, 0.4) }); }
    },

    // A steady fire or smoke column. at: Vector3 or Object3D to follow.
    emitter(type, at, { size = 1 } = {}) {
      const h = { type, at, size, wait: 0, stop() { emitters.delete(h); } };
      emitters.add(h);
      return h;
    },

    update(dt) {
      for (const l of lights) {
        const u = l.userData;
        u.left = Math.max(0, u.left - dt);
        const k = u.left / u.life;
        l.intensity = u.peak * k * k;
      }
      for (const h of emitters) {
        h.wait -= dt;
        if (h.wait > 0) continue;
        if (h.at.isObject3D) h.at.getWorldPosition(head); else head.copy(h.at);
        const far = eye.distanceTo(head) > 90, k = h.size, { x, y, z } = head;
        h.wait = (h.type === 'fire' ? 0.07 : 0.16) * (far ? 2 : 1) / quality();
        if (h.type === 'fire') glow.spawn(x + rand(-0.4, 0.4) * k, y + rand(0, 0.3), z + rand(-0.4, 0.4) * k, 0, rand(1.2, 2.8) * k, 0, { life: rand(0.5, 1.1), size0: rand(1, 1.6) * k, size1: 0.5 * k, color: [1.7, 0.65, 0.18], alpha: 0.7, tile: TILE.fire, spin: rand(-1.5, 1.5) });
        if (h.type !== 'fire' || Math.random() < 0.4) {
          const c = rand(0.03, 0.09);
          smoke.spawn(x + rand(-0.3, 0.3) * k, y + 0.8 * k, z + rand(-0.3, 0.3) * k, rand(-0.3, 0.3), rand(2, 3.4), rand(-0.3, 0.3), { life: rand(5, 9), size0: 0.8 * k, size1: rand(4, 7) * k, color: [c, c, c * 0.95], alpha: 0.55, drag: 0.25, gravity: 0, tile: TILE.smoke, spin: rand(-0.3, 0.3) });
        }
      }
      drawTracers(dt);
      smoke.update(dt); glow.update(dt);
    },

    reset() {
      emitters.clear(); tracers.length = 0;
      smoke.clear(); glow.clear(); holes.clear(); scorches.clear();
      for (const l of lights) { l.intensity = 0; l.userData.left = 0; }
      tGeo.setDrawRange(0, 0);
    },
  };
  return api;
}
