import { createAtlas, createFlashes, createLayer, TILE } from './particles.js';
import { createSprites, LEAN } from './sprites.js';
import { createDebris } from './debris.js';
import { createMarks, HOLE } from './marks.js';

const MAX_TRACERS = 64;
const rand = (a, b) => a + Math.random() * (b - a);

// Linear colours. dust: what a bullet kicks up. chip: solid bits thrown out.
const SURFACES = {
  dirt: { dust: [0.22, 0.165, 0.11], chip: [0.09, 0.065, 0.04], puff: 1, hole: 0.7 },
  grass: { dust: [0.2, 0.17, 0.105], chip: [0.075, 0.08, 0.03], puff: 0.8, hole: 0 },
  stone: { dust: [0.46, 0.41, 0.35], chip: [0.3, 0.25, 0.2], puff: 1.15, hole: 1, sparks: 3 },
  wood: { dust: [0.34, 0.26, 0.17], chip: [0.3, 0.19, 0.09], puff: 0.6, hole: 0.8 },
  sack: { dust: [0.42, 0.34, 0.22], chip: [0.36, 0.28, 0.17], puff: 0.75, hole: 1.1 },
  metal: { dust: [0.25, 0.25, 0.25], chip: [0.1, 0.1, 0.1], puff: 0.35, hole: 0.75, sparks: 14 },
  glass: { dust: [0.6, 0.65, 0.65], chip: [0.6, 0.68, 0.68], puff: 0.4, hole: 0.6 },
  water: { dust: [0.55, 0.6, 0.62], chip: [0.5, 0.56, 0.6], puff: 0.9, hole: 0 },
  flesh: { dust: [0.16, 0.022, 0.016], chip: [0.09, 0.008, 0.006], puff: 0.4, hole: 0 },
};

// What shows where the surface is broken.
const BARE = { plaster: [0.34, 0.27, 0.22], brick: [0.34, 0.16, 0.1], stone: [0.42, 0.4, 0.37], wood: [0.46, 0.32, 0.18], metal: [0.45, 0.45, 0.47], sack: [0.4, 0.33, 0.22], dirt: [0.16, 0.12, 0.08], glass: [0.6, 0.65, 0.65] };

const MATCH = [
  ['sack', /sandbag|sack/],  ['flesh', /flesh|body|skin|blood|person|soldier/], ['metal', /metal|steel|iron|armou?r|tank|vehicle/], ['glass', /glass|window/],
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

// Three layers: soft (smoke, dust and fire, see sprites.js), bits (small solid pieces) and glow (sparks and flashes).
export async function createVisuals(ctx) {
  const { THREE, scene } = ctx, atlas = createAtlas(THREE), soft = await createSprites(ctx);
  const bits = createLayer(ctx, atlas, { count: 900, glow: false });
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
    const l = big ? lights[0] : lights[1 + (nextLight++ % 2)];
    l.position.copy(p); l.userData.peak = peak; l.userData.left = l.userData.life = life;
  }

  const debris = createDebris(ctx), boards = createDebris(ctx, 'board'), flashTexture = createFlashes(THREE), marks = createMarks(ctx);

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

  const emitters = new Set(), hearths = [new THREE.Vector4(), new THREE.Vector4()], low = new THREE.Vector3(0, -1, 0); let flicker = 1;
  const groundOf = (p) => surfaceOf(ctx.map?.raycast?.(head.copy(p).setY(p.y + 0.4), low, 4)?.material);

  const api = {
    sprites: soft, debris, boards, marks, flashTexture,
    muzzle(p, dir, { size = 1, sprite = true } = {}) {
      flash(head.copy(p).addScaledVector(dir, -0.2).setY(p.y - dir.y * 0.2 + 0.22), 8 * size, 0.055); // a little above and behind the muzzle, so that the gun gets some of it
      if (sprite) {
        const r = rand(0.75, 1.3) * size; // no two shots look alike
        glow.spawn(p.x, p.y, p.z, dir.x, dir.y, dir.z, { life: 0.05, size0: 0.32 * r, size1: 0.46 * r, color: [3, 1.75, 0.7], tile: TILE.star });
        glow.spawn(p.x + dir.x * 0.16 * r, p.y + dir.y * 0.16 * r, p.z + dir.z * 0.16 * r, dir.x * 5, dir.y * 5, dir.z * 5, { life: 0.045, size0: 0.26 * r, size1: 0.34 * r, color: [3.2, 1.7, 0.6], tile: TILE.tongue, stretch: 0.045 * r });
        glow.spawn(p.x, p.y, p.z, 0, 0, 0, { life: 0.07, size0: 0.7 * size, size1: 1 * size, color: [1.1, 0.5, 0.17], alpha: 0.4, tile: TILE.glow });
        if (eye.distanceTo(p) < 40) for (let i = 0; i < times(3); i++) { cone(dir, 0.35, rand(6, 16)); glow.spawn(p.x, p.y, p.z, v.x, v.y, v.z, { life: rand(0.05, 0.16), size0: 0.012, size1: 0.006, color: [5, 2.8, 1], drag: 3, gravity: 9.8, tile: TILE.spark, stretch: 0.02 }); }
      }
      if (eye.distanceTo(p) > 70) return;
      cone(dir, 0.18, rand(2, 5) * Math.sqrt(size));
      soft.spawn('puff', p.x + dir.x * 0.15, p.y + dir.y * 0.15, p.z + dir.z * 0.15, { vx: v.x, vy: v.y, vz: v.z, life: rand(0.7, 1.3) * Math.sqrt(size), from: 0.25, size0: 0.25 * size, size1: rand(1, 1.7) * size, color: [0.42, 0.41, 0.4], alpha: sprite ? 0.28 : 0.1, drag: 4.5, rise: 0.2, spin: rand(-0.5, 0.5), hold: 0.1 });
    },

    tracer(from, to, { bright = false } = {}) {
      const dir = new THREE.Vector3().subVectors(to, from), length = dir.length();
      if (length < 3 || tracers.length >= MAX_TRACERS) return;
      tracers.push({ from: from.clone(), dir: dir.divideScalar(length), length, at: rand(1, 4), speed: bright ? 330 : 420, streak: bright ? 11 : 7, width: bright ? 0.02 : 0.009, color: bright ? [4, 1.9, 0.6] : [1.2, 1.05, 0.8], alpha: bright ? 1 : 0.32 });
    },

    impact(material, p, normal, { decal = true } = {}) {
      const name = surfaceOf(material), f = SURFACES[name], bare = BARE[String(material?.name ?? material)] || BARE[name];
      n.copy(normal || UP).normalize();
      const far = eye.distanceTo(p) > 60, { x, y, z } = p, loose = (name === 'dirt' || name === 'grass' || name === 'water') && n.y > 0.6;
      const light = far ? null : soft.lit(head.copy(p).addScaledVector(n, 0.15).setY(y - 1)), dust = name === 'stone' ? bare.map((c) => c * 0.75 + 0.1) : f.dust;
      if (loose) soft.spawn('dirt', x, y - 0.03, z, { life: rand(0.7, 1), size0: 0.5 * f.puff, size1: rand(1.1, 1.8) * f.puff, color: f.dust, alpha: 0.95, upright: true, hold: 0.3, grow: 6, light }); // a spurt of earth
      for (let i = 0; i < (far || loose ? 1 : 2); i++) {
        cone(n, 0.35, rand(1.2, 4.5) * f.puff);
        soft.spawn('puff', x + n.x * 0.05, y + n.y * 0.05, z + n.z * 0.05, { vx: v.x, vy: v.y, vz: v.z, life: rand(0.8, 1.8) * (0.6 + f.puff * 0.4), from: 0.25, size0: 0.12, size1: rand(0.6, 1.25) * f.puff, color: dust, light, alpha: name === 'flesh' ? 0.25 : 0.42, drag: 4.5, rise: -0.08, spin: rand(-0.6, 0.6), hold: 0.1 });
      }
      if (far) return;
      for (let i = 0; i < times(name === 'flesh' ? 4 : 8); i++) {
        cone(n, 0.7, rand(1.5, 6));
        bits.spawn(x, y, z, v.x, v.y, v.z, { life: rand(0.35, 0.9), size0: rand(0.02, 0.055), size1: 0.03, color: f.chip, alpha: 1, drag: 0.6, gravity: 9.8, tile: TILE.clod, spin: rand(-9, 9) });
      }
      if (f.sparks) {
        for (let i = 0; i < times(f.sparks); i++) { cone(n, 0.8, rand(4, 13)); glow.spawn(x, y, z, v.x, v.y, v.z, { life: rand(0.1, 0.4), size0: 0.018, size1: 0.01, color: [5, 3, 1.1], drag: 1.5, gravity: 9.8, tile: TILE.spark, stretch: 0.025 }); }
        glow.spawn(x, y, z, 0, 0, 0, { life: 0.05, size0: 0.25, size1: 0.35, color: [3, 2, 0.9], alpha: f.sparks > 5 ? 0.9 : 0.35, tile: TILE.glow });
      }
      if (decal && f.hole && name !== 'glass') marks.hole(HOLE[name] || HOLE.dirt, p, n, 0.2 * f.hole * rand(0.8, 1.35), bare, name === 'wood');
      if (name === 'wood' || name === 'stone') for (let i = 0; i < times(2); i++) { cone(n, 0.8, rand(1.5, 4)); const t = rand(0.012, 0.03); (name === 'wood' ? boards : debris).throw(x + n.x * 0.05, y, z + n.z * 0.05, v.x, v.y + 1, v.z, { size: name === 'wood' ? [t * 0.6, t * 0.6, t * 5] : [t * 1.6, t, t * 1.3], color: bare, life: 5, spin: 20 }); }
    },

    explosion(p, { radius = 7, ground = true } = {}) {
      const k = Math.min(1.8, Math.max(0.6, radius / 7)), { x, y, z } = p;
      flash(v.copy(p).setY(y + 1.2), 900 * k, 0.28, true);
      glow.spawn(x, y + 0.6, z, 0, 0, 0, { life: 0.12, size0: 4 * k, size1: 7 * k, color: [1.6, 0.9, 0.4], tile: TILE.glow });
      soft.flash(v.copy(p).setY(y + 1), 60 * k);
      const light = soft.lit(p), floor = groundOf(p), wet = floor === 'water', { dust } = SURFACES[floor], { chip } = SURFACES[floor === 'grass' ? 'dirt' : floor], near = eye.distanceTo(p) < 90;
      if (!ground && !wet) { // a vehicle or a store goes up: burning fuel and black smoke
        for (let i = 0; i < 6; i++) soft.spawn('fire', x + rand(-1.2, 1.2) * k, y - rand(0.6, 1.4), z + rand(-1.2, 1.2) * k, { vy: rand(0.5, 3), drag: 1, life: rand(0.8, 1.6), size0: rand(2.5, 3.5) * k, size1: rand(5, 7) * k, heat: 2.4, upright: true, fadeIn: 0.06, hold: 0.35, delay: rand(0, 0.25), back: -0.3 });
        for (let i = 0; i < 7; i++) { const c = rand(0.7, 1.4); soft.spawn('puff', x + rand(-1, 1) * k, y + rand(0.5, 2.5) * k, z + rand(-1, 1) * k, { vx: rand(-1.5, 1.5), vy: rand(2, 5), vz: rand(-1.5, 1.5), life: rand(4, 8), size0: 2.5 * k, size1: rand(6, 10) * k, color: [0.045 * c, 0.042 * c, 0.039 * c], alpha: 0.85, drag: 0.8, rise: 0.8, spin: rand(-0.2, 0.2), delay: rand(0.1, 0.6), fadeIn: 0.1, hold: 0.2, light }); }
      }
      // The cloud itself is one picture, in which fire, dark soot and pale dust tear into each other. Everything below only breaks up its outline.
      soft.spawn('burst', x, y, z, { life: rand(4.2, 5.2), size0: rand(11, 13) * k, size1: 13.5 * k, wide: rand(0.8, 1.15), color: ground ? dust : [0.13, 0.12, 0.11], alpha: 1, heat: wet ? 0 : 2.6, rise: 0.12, upright: true, fadeIn: 0.001, hold: 0.32, wind: 1.6, light });
      if (ground) soft.spawn('dirt', x + rand(-0.2, 0.2), y - 0.3, z + rand(-0.2, 0.2), { life: rand(1.5, 2.1), size0: 7 * k, size1: rand(9, 11) * k, color: dust.map((c) => c * 0.4), alpha: 1, upright: true, wide: rand(0.75, 1), fadeIn: 0.001, hold: 0.3, grow: 8, back: -0.3, light }); // earth thrown up in fingers
      for (let i = 0; i < (near ? times(ground ? 6 : 3) : 2); i++) { // dust rolling out along the ground
        const a = i * 1.047 + rand(0, 1.2), sp = rand(3, 11) * k, c = rand(0.5, 0.75);
        soft.spawn('puff', x, y + 0.4 * k, z, { vx: Math.cos(a) * sp, vy: rand(0.1, 0.8), vz: Math.sin(a) * sp, life: rand(2.2, 5), size0: rand(1, 2.2) * k, size1: rand(3.5, 8.5) * k, from: 0.12, color: dust.map((q) => q * c + 0.02), alpha: rand(0.45, 0.8), drag: 2.4, spin: rand(-0.25, 0.25), hold: 0.12, light });
      }
      for (let i = 0; i < (near ? 3 : 1); i++) { // torn rags that drift off when the cloud thins out
        const c = rand(0.7, 2);
        soft.spawn('puff', x + rand(-2.5, 2.5) * k, y + rand(2.5, 7) * k, z + rand(-2, 2) * k, { vx: rand(-0.6, 0.6), vy: rand(0.2, 0.8), vz: rand(-0.6, 0.6), life: rand(4, 7), size0: rand(3, 5) * k, size1: rand(6, 9) * k, from: 0.25, color: [0.1 * c, 0.092 * c, 0.082 * c], alpha: rand(0.45, 0.7), drag: 0.8, rise: 0.3, spin: rand(-0.1, 0.1), delay: rand(1, 2.4), fadeIn: 0.25, hold: 0.3, wind: 1.6, light });
      }
      if (!wet) for (let i = 0; i < times(near ? 34 : 10); i++) { // lumps that fly off, fall and stay for a while
        v.set(rand(-1, 1), rand(0.7, 2.6), rand(-1, 1)).normalize().multiplyScalar(rand(4, 15) * Math.sqrt(k)); const t = rand(0.05, 0.09) + Math.random() ** 4 * 0.22, c = rand(0.7, 1.4);
        debris.throw(x, y + 0.2, z, v.x, v.y, v.z, { size: [t * rand(0.8, 1.5), t * rand(0.6, 1), t], color: (floor === 'stone' && Math.random() < 0.4 ? BARE.brick : chip).map((q) => q * c), life: rand(7, 14) });
      }
      for (let i = 0; i < times(near ? 48 : 16); i++) { // grit; the fastest part leaves as streaks of earth and brick
        const fast = i % 2, c = rand(0.6, 1.2); v.set(rand(-1, 1), rand(0.7, 2.6), rand(-1, 1)).normalize().multiplyScalar((fast ? rand(16, 34) : rand(6, 17)) * Math.sqrt(k));
        bits.spawn(x, y + 0.2, z, v.x, v.y, v.z, { life: fast ? rand(0.5, 1.1) : rand(0.8, 1.9), size0: rand(0.05, 0.13), size1: 0.05, color: (floor === 'stone' && i % 3 === 0 ? BARE.brick : chip).map((q) => q * c), alpha: 1, drag: fast ? 1.3 : 0.35, gravity: 9.8, tile: TILE.clod, spin: rand(-8, 8), stretch: fast ? 0.045 : 0 });
      }
      for (let i = 0; i < times(26); i++) {
        v.set(rand(-1, 1), rand(0.1, 1.6), rand(-1, 1)).normalize().multiplyScalar(rand(12, 34));
        glow.spawn(x, y + 0.3, z, v.x, v.y, v.z, { life: rand(0.2, 0.75), size0: 0.05, size1: 0.02, color: [5, 2.6, 0.8], drag: 1.8, gravity: 9.8, tile: TILE.spark, stretch: 0.03 });
      }
      if (ground && !wet) { marks.crater(p, rand(4.4, 5.4) * k, floor === 'stone' ? [0.3, 0.285, 0.27] : floor === 'wood' ? [0.2, 0.17, 0.14] : [0.2, 0.15, 0.105]); ctx.map?.flatten?.(x, z, 1.5 * k); }
      if (ctx.map?.raycast) for (let i = 0; i < 6; i++) { // soot on walls close by
        const h = ctx.map.raycast(head.copy(p).setY(y + 0.5), rear.set(Math.cos(i * 1.047), rand(0, 0.5), Math.sin(i * 1.047)).normalize(), 2.6 * k); if (h && !h.material?.includes?.('boundary') && Math.abs(h.normal.y) < 0.5) marks.hole(HOLE.soot, h.point, h.normal, rand(1.6, 2.6) * k, [0.03, 0.028, 0.026]);
      }
    },

    puff(p, { color = [0.3, 0.29, 0.27], size = 2.5, count = 8, life = 3, alpha = 0.5 } = {}) {
      const light = soft.lit(p), n = Math.max(1, Math.round(count * 0.5 * quality()));
      for (let i = 0; i < n; i++) { cone(UP, 1.2, rand(0.4, 1.8)); soft.spawn('puff', p.x, p.y + 0.3, p.z, { vx: v.x, vy: v.y, vz: v.z, life: rand(0.7, 1.3) * life, size0: size * 0.5, size1: size * rand(1.1, 2), color, alpha: Math.min(1, alpha * 1.4), drag: 1.4, rise: 0.15, spin: rand(-0.3, 0.3), hold: 0.1, light }); }
    },

    // Dust that wheels, tracks and running boots kick up. strength 1: a lorry at full speed. Nothing rises from wet ground.
    dust(p, { strength = 1, size = 1, vx = 0, vz = 0 } = {}) {
      const dry = 1 - (ctx.map?.mood?.wet || 0), floor = groundOf(p), much = { dirt: 1, grass: 0.45, sack: 1, stone: 0.4 }[floor] || 0; if (dry * much * strength < 0.08) return;
      soft.spawn('puff', p.x, p.y + size * 0.12, p.z, { vx: vx + rand(-0.5, 0.5), vy: rand(0.2, 0.7) * Math.sqrt(size), vz: vz + rand(-0.5, 0.5), life: rand(1, 1.5) * (1 + size), from: 0.2, size0: 0.4 * size, size1: rand(1.7, 2.7) * size, color: floor === 'stone' ? [0.3, 0.28, 0.25] : [0.3, 0.235, 0.16], alpha: Math.min(0.7, 0.6 * dry * much * strength), drag: 1.6, rise: 0.08, spin: rand(-0.4, 0.4), fadeIn: 0.12, hold: 0.1, wind: 1.5 });
    },

    // A steady fire or smoke column. at: Vector3 or Object3D to follow.
    emitter(type, at, { size = 1 } = {}) {
      const k = size, fire = type === 'fire', p = at.isObject3D ? at.getWorldPosition(new THREE.Vector3()) : at.clone(), light = soft.lit(p), c = rand(0.85, 1.2), tall = 15 * k, parts = [];
      const put = (reel, x, y, z, options) => parts.push([soft.burn(reel, { x: p.x + x, y: p.y + y, z: p.z + z, light, ...options }), x, y, z]);
      put('column', 0, fire ? 0.35 * k : -0.2 * k, 0, { size: tall, color: [0.05 * c, 0.047 * c, 0.043 * c], alpha: 0.97, heat: fire ? 7 : 0, rate: 11 / Math.sqrt(k), back: 0.6 * k });
      if (fire) for (const [x, z, s] of [[-0.4, 0.2, 2.3], [0.42, 0.1, 2.6], [0, -0.3, 3.3]].slice(quality() < 0.6 ? 1 : 0)) put('fire', x * k * rand(0.7, 1.3), -0.3 * k, z * k, { size: s * k * rand(0.9, 1.1), heat: 1.35, rate: rand(20, 25) / Math.sqrt(Math.max(1, k * 0.8)) });
      const h = { type, at, size, p, parts, light, tall, wait: 0, puff: 2.5, stop() { if (emitters.delete(h)) for (const [s] of parts) s.stop(); } };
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
      let closest = Infinity, next = Infinity;
      for (const h of emitters) {
        const k = h.size, { p } = h; h.wait -= dt; h.puff -= dt;
        if (h.at.isObject3D) h.at.getWorldPosition(p); else p.copy(h.at);
        for (const [s, x, y, z] of h.parts) { s.x = p.x + x; s.y = p.y + y; s.z = p.z + z; }
        const away = eye.distanceTo(p);
        if (h.type === 'fire') {
          if (away < closest) { next = closest; hearths[1].copy(hearths[0]); closest = away; hearths[0].set(p.x, p.y, p.z, k); } else if (away < next) { next = away; hearths[1].set(p.x, p.y, p.z, k); }
          if (h.wait <= 0) { // embers, carried off by the wind
            h.wait = 0.22 / quality();
            if (away < 60) for (let i = 0; i < 2; i++) glow.spawn(p.x + rand(-0.6, 0.6) * k, p.y + rand(0.2, 1.6) * k, p.z + rand(-0.6, 0.6) * k, rand(-0.7, 1.5), rand(1.5, 4.5), rand(-0.8, 1.1), { life: rand(0.8, 3), size0: rand(0.02, 0.045), size1: 0.012, color: [5, 2, 0.45], drag: 0.35, gravity: -0.5, tile: TILE.glow, delay: rand(0, 0.25) });
          }
        }
        if (h.puff <= 0) { // where the column thins out, loose smoke drifts on
          h.puff = rand(1, 1.3) * Math.sqrt(k) / Math.max(0.7, quality()); const c = rand(0.9, 1.3), up = h.tall * rand(0.52, 0.66);
          soft.spawn('puff', p.x + LEAN[0] * up, p.y + up, p.z + LEAN[2] * up, { vx: rand(0, 0.6), vy: 0.8, vz: rand(-0.2, 0.4), life: rand(7, 10), size0: h.tall * 0.34, size1: h.tall * rand(0.8, 1.15), color: [0.06 * c, 0.057 * c, 0.053 * c], alpha: 0.72, drag: 0.6, rise: rand(1.7, 2.2) * Math.sqrt(k), spin: rand(-0.12, 0.12), fadeIn: 0.22, hold: 0.25, grow: 1.6, wind: 3 * Math.sqrt(k), light: h.light });
        }
      }
      // The two nearest fires light up what is near them. The second one borrows a lamp of the muzzle flashes while no shot needs it.
      flicker += (rand(0.55, 1.25) - flicker) * Math.min(1, dt * 14);
      [closest, next].forEach((d, i) => {
        const l = lights[i ? 2 : 3], q = hearths[i]; if (d > 60 || l.userData.left > 0) return;
        l.position.set(q.x + (flicker - 0.9) * 0.4 * q.w, q.y + (0.9 + flicker * 0.3) * q.w, q.z); l.intensity = 48 * q.w * (i ? 1.8 - flicker : flicker) * Math.min(1, (60 - d) / 15);
      });
      drawTracers(dt);
      soft.update(dt); bits.update(dt); debris.update(dt); boards.update(dt); glow.update(dt);
    },

    tidy() { debris.clear(); boards.clear(); },
    reset() {
      emitters.clear(); tracers.length = 0;
      soft.reset(); bits.clear(); glow.clear(); marks.clear(); debris.clear(); boards.clear();
      for (const l of lights) { l.intensity = 0; l.userData.left = 0; }
      tGeo.setDrawRange(0, 0);
    },
  };
  return api;
}
