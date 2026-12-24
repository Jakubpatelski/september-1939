// The battlefields. See README.md for what other parts can use.
import { HALF, NAME, SIGNS, OBJECTIVES, SPAWNS, PHASE_SPAWNS, BUILDINGS, ROADS, TRENCHES, EMBANKMENT, WINDMILL, VEHICLES, BLOCKS, WATER, NORTH, SCENE, CITY, SURFACES, MOOD, CIVILIANS, STREAM, PLANTS, FOREST, FRINGE, LAYOUTS, useLayout } from './layout.js';
import { waterMesh } from './water.js';
import { Terrain, cover, roadDist, parcel } from './terrain.js';
import { Builder } from './builder.js';
import { Nav } from './nav.js';
import { buildStructures } from './structures.js';
import { treeList, buildTrees, clumpMeshes, grassTiles } from './foliage.js';
import { makeTextures, canvasTexture } from './textures.js';
import { createGlass } from './glass.js';
import { createBreakables } from './breakables.js';
import { rng, segDist, fbm, smooth } from './util.js';

const GRASS = { high: [75, 1], medium: [50, 0.6], low: [28, 0.35] };

// Maps are built when first needed and kept. use(id) makes one the current ctx.map and hides the other.
export function create(ctx) {
  const made = {};
  const use = (id) => {
    if (!LAYOUTS[id]) id = 'mokra';
    useLayout(id);
    const map = (made[id] ||= Object.assign(build(ctx), { id, use }));
    for (const k in made) made[k].root.visible = made[k] === map;
    return (ctx.map = map);
  };
  return use('mokra');
}

function build(ctx) {
  const { THREE } = ctx, V = THREE.Vector3, terrain = new Terrain(), groundHeight = terrain.height;
  const colliders = [], windows = [], sacks = [], B = new Builder(THREE, colliders); if (CITY) { B.split = 47; B.flat = new Set(['boards', 'posters', 'soot', 'mural', 'glass', 'slabs']); B.whole = new Set([...B.flat, 'bark', 'hay', 'tile', 'paint']); } // fewer things to draw
  if (HALF > 100) { B.chunk = 75; B.wide = new Set(['plaster', 'stone', 'metal', 'hay']); B.flat = new Set(['dirt', 'gravel', 'cloth', 'paint', 'sign']); B.whole = new Set(['splinter', ...B.flat, 'thatch', 'tile', 'bark']); }

  B.whole.add('flag'); B.flat.add('flag');
  const trees = treeList(), clumps = ctx.gfx && ctx.scene ? { trees: [] } : { leaf: [], pine: [] };

  buildStructures(B, groundHeight, windows, sacks);
  buildTrees(B, trees, groundHeight, clumps);
  if (!CITY) backdrop(B, groundHeight, clumps);
  const wrecks = VEHICLES.map(([id, x, z, ry, w, h, l]) => {
    const y = Math.min(...[-1, 1].flatMap((i) => [-1, 1].map((j) => groundHeight(x + (i * w) / 2, z + (j * l) / 2)))), hull = Math.min(h, 1.35);
    B.solid(x - w / 2, y - 0.2, z - l / 2, x + w / 2, y + hull, z + l / 2, 'metal', true);
    if (h > 1.5) B.solid(x - w * 0.36, y + hull, z - l * 0.24, x + w * 0.36, y + h, z + l * 0.24, 'metal');
    return { id, x, y, z, ry, w, l, hull };
  });
  for (const [a, b, c, d] of [[-HALF - 4, -HALF - 4, -HALF + 1, HALF + 4], [HALF - 1, -HALF - 4, HALF + 4, HALF + 4], [-HALF, -HALF - 4, HALF, -HALF + 1], [-HALF, HALF - 1, HALF, HALF + 4]]) B.solid(a, -5, b, c, 30, d, 'boundary').boundary = true;

  for (const [a, b, c, d] of BLOCKS) B.solid(a, -5, b, c, 30, d, 'boundary').boundary = true;

  const surface = (x, z) => { if (WATER != null && groundHeight(x, z) < WATER) return 'water'; const [dirt, field, burnt, paved = 0] = cover(x, z); if (paved > 0.5) return 'stone'; return dirt > 0.45 || field > 0.5 || burnt > 0.4 ? 'dirt' : 'grass'; };
  const nav = new Nav(THREE, terrain, colliders, surface);
  const at = ([x, z]) => new V(x, groundHeight(x, z), z), both = (s) => ({ poland: s.poland.map(at), germany: s.germany.map(at) });
  const phases = Object.fromEntries(Object.entries(PHASE_SPAWNS).map(([k, s]) => [k, both(s)]));

  const root = new THREE.Group(); root.name = 'map';
  const time = { value: 0 }; let tiles = [], sails = null, flags = null, glass = null, breakable = null, pieces = null, bags = [], tick = 0, growth = [], fresh = true;
  if (typeof document !== 'undefined' && ctx.scene) { draw(); ctx.scene.add(root); }

  function draw() {
    for (const v of wrecks) {
      let o = null; try { o = ctx.models?.vehicle?.(v.id); o?.userData.setDestroyed?.(true); } catch (err) { console.warn('[map] no model for', v.id, err); }
      if (o) { o.position.set(v.x, v.y, v.z); o.rotation.y = v.ry; root.add(o.userData.freeze?.() || o); } else B.box('metal', v.x - v.w / 2, v.y, v.z - v.l / 2, v.x + v.w / 2, v.y + v.hull, v.z + v.l / 2, 0x3a3631);
    }
    const gfx = ctx.gfx; gfx?.setLand(groundHeight, HALF); gfx?.setRooms?.(B.rooms, HALF);
    const tex = gfx ? null : (textures ||= makeTextures(THREE, 4)), std = (t, o = {}) => gfx ? gfx.material(t, { vertexColors: true, ...o }) : new THREE.MeshStandardMaterial({ map: tex[t].map, normalMap: tex[t].normalMap, roughness: tex[t].roughness, metalness: tex[t].metalness, vertexColors: true, ...o });
    const mats = { plaster: std('plaster'), brick: std('brick'), wood: std('wood'), bark: std('bark'), thatch: std('thatch'), tile: std('tile'), stone: std('stone'), metal: std('metal'), hay: std('hay'), dirt: std('dirt'), gravel: std('gravel'), cloth: gfx ? std('cloth') : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), paint: gfx ? std('paint') : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }), sand: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, normalMap: gfx ? gfx.texture('sandN', { srgb: false }) : std('dirt').normalMap }), sign: new THREE.MeshStandardMaterial({ map: signs(THREE, SIGNS), vertexColors: true, roughness: 0.8 }) };
    if (SURFACES) Object.assign(mats, SURFACES(THREE, gfx, std, canvasTexture));
    mats.splinter = mats.wood; mats.flag = mats.cloth; const built = B.meshes(mats); flags = built.find((o) => o.name === 'map-flag'); pieces = built.find((o) => o.name === 'map-splinter'); if (pieces) pieces.userData.moves = true; bags = sandbags(THREE, sacks, tex, gfx);
    root.add(...built, groundMesh(THREE, terrain, tex, gfx), ...(gfx ? [] : clumpMeshes(THREE, clumps, time)), ...bags);
    glass = createGlass(ctx, B.panes); root.add(glass.group);
    if (WINDMILL) { sails = windmillSails(THREE, mats.wood); root.add(sails); }
    if (WATER != null) root.add(waterMesh(THREE, WATER, time, gfx && groundHeight, FOREST));
    const open = (x, z) => nav.isClear(x, z) && !BUILDINGS.some(({ r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3]) && (!EMBANKMENT || Math.abs(z - EMBANKMENT.z) > 1.9);
    const clear = (x, z) => (WATER == null || groundHeight(x, z) > WATER + 0.5) && open(x, z);
    if (gfx) {
      growth = [gfx.trees(clumps.trees, time, CITY ? null : { half: HALF, ground: groundHeight, wood: (x, z, row) => woodland(groundHeight, x, z, row), clearing: (x, z) => clearing(groundHeight, x, z) }), gfx.plants({ half: HALF, ground: groundHeight, cover, parcel, lane: laneDist, clear, dry: (x, z) => WATER == null || groundHeight(x, z) > WATER + 0.5, open, plants: PLANTS, starts: [SPAWNS, ...Object.values(PHASE_SPAWNS)].flatMap((s) => [...s.poland, ...s.germany]), city: CITY }, time)];
      root.add(...growth.map((g) => g.group)); return;
    }
    tiles = grassTiles(THREE, groundHeight, time, clear);
    root.add(...tiles); setGrass();
  }
  function setGrass() {
    const [far, share] = GRASS[ctx.settings?.quality] || GRASS.high, p = ctx.camera?.position; if (!p) return;
    for (const t of tiles) { const d = Math.hypot(t.userData.x - p.x, t.userData.z - p.z) - 14; t.visible = d < far; t.count = Math.ceil(t.userData.full * share * (d > far * 0.55 ? 0.6 : 1)); }
  }

  // Polish flags come down when the place has fallen.
  ctx.events?.on('game:end', ({ won, cause }) => { if (flags && cause !== 'civilians' && won === (ctx.side === 'germany')) flags.visible = false; });

  const objectives = OBJECTIVES.map((o) => ({ id: o.id, name: o.name, position: at([o.x, o.z]), radius: o.radius }));
  const coverPoints = findCover(THREE, nav, B.low, windows, groundHeight);
  if (pieces) breakable = createBreakables(ctx, { units: B.units, mesh: pieces, bags, colliders, nav, coverPoints, objectives });
  return {
    name: NAME, north: NORTH, scene: SCENE, endingSpots: (SCENE?.endings || []).map(at), mood: MOOD, civilians: CIVILIANS, bounds: { min: -HALF + 1, max: HALF - 1 },
    panes: B.panes, rooms: B.rooms, breakable, colliders, groundHeight, objectives, coverPoints, spawns: both(SPAWNS), terrain, nav, root,
    raycast: (o, d, m) => nav.raycast(o, d, m), findPath: (a, b, risk) => nav.findPath(a, b, risk), isWalkable: (x, z) => nav.walkable(x, z),
    spawnsFor: (id) => phases[id] || both(SPAWNS),
    // Flat shapes for a minimap: rectangles are [x0, z0, x1, z1].
    plan: { buildings: BUILDINGS.map((b) => ({ id: b.id, rect: b.r })), roads: ROADS, trenches: TRENCHES.map((t) => t.r), railwayZ: EMBANKMENT?.z, water: STREAM, trees: trees.map((t) => [t.x, t.z]) },
    // For things that arrive later, such as tanks. Returns a function that takes the obstacle away again.
    addObstacle(box, material = 'metal') {
      box.material = material; box.added = true; colliders.push(box); nav.patch(box, true); ctx.physics?.refresh?.();
      return () => { const i = colliders.indexOf(box); if (i >= 0) { colliders.splice(i, 1); nav.patch(box, false); ctx.physics?.refresh?.(); } };
    },
    update(dt) {
      time.value += dt; if (sails) sails.rotation.z -= dt * 0.35; glass?.update(dt);
      for (const g of growth) g.update(ctx.camera, ctx.settings?.quality, fresh); fresh = false;
      if (tick++ % 10 === 0) setGrass();
    },
    // Grass and weeds are gone where a shell has landed, until the next battle.
    flatten(x, z, radius) { for (const g of growth) g.flatten?.(x, z, radius); },
    reset() { if (flags) flags.visible = true; setGrass(); glass?.reset(); breakable?.reset(); for (const g of growth) g.reset?.(); fresh = true; }, // plant everything around the player at once, on the first step
  };
}

// Points beside low cover, at windows and in trenches. Each Vector3 also has `kind`, and `faces` ('germany' | 'poland' | null):
// the side whose fire it protects from.
function findCover(THREE, nav, low, windows, ground) {
  let from = null; const out = [], add = (x, z, kind, dx, dz, gap = 1.3) => {
    if (!nav.walkable(x, z) || out.some((p) => Math.abs(p.x - x) < gap && Math.abs(p.z - z) < gap)) return;
    const p = new THREE.Vector3(x, ground(x, z), z); p.kind = kind; p.faces = dz > 0.5 ? 'germany' : dz < -0.5 ? 'poland' : null; p.facing = new THREE.Vector3(dx, 0, dz); p.box = from; out.push(p);
  };
  for (const { r, d } of TRENCHES) { const ax = r[2] - r[0] > r[3] - r[1]; for (let a = 1.5; a < (ax ? r[2] - r[0] : r[3] - r[1]) - 1; a += 3) ax ? add(r[0] + a, d > 1.1 ? r[3] - 1.1 : r[1] + 1.5, 'trench', 0, 1) : add((r[0] + r[2]) / 2, r[1] + a, 'trench', 0, d > 1.1 ? 1 : -1); }
  for (const b of low) {
    from = b; const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, g = 0.6;
    const wide = b.max.x - b.min.x, deep = b.max.z - b.min.z;
    if (wide > 0.8) { add(cx, b.min.z - g, 'low', 0, 1); add(cx, b.max.z + g, 'low', 0, -1); }
    if (deep > 0.8) { add(b.min.x - g, cz, 'low', 1, 0); add(b.max.x + g, cz, 'low', -1, 0); }
  }
  from = null; for (const w of windows) add(w.x, w.z, 'window', w.dx, w.dz);
  for (const { r } of BUILDINGS) for (const [x, z, dz] of [[r[0] - 0.6, r[1] + 0.8, 1], [r[2] + 0.6, r[1] + 0.8, 1], [r[0] - 0.6, r[3] - 0.8, -1], [r[2] + 0.6, r[3] - 0.8, -1]]) add(x, z, 'corner', 0, dz);
  return out;
}

// Metres from the middle of the nearest lane.
function laneDist(x, z) {
  let best = 1e9; for (const { pts } of ROADS) for (let i = 1; i < pts.length; i++) best = Math.min(best, segDist(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
  return best;
}

function groundMesh(THREE, terrain, tex, gfx) {
  const S = HALF > 100 ? 768 : 512, span = 2 * HALF, data = new Uint8Array(S * S * 4), more = new Uint8Array(S * S * 4);
  for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k += 4) { const x = ((i + 0.5) / S) * span - HALF, z = ((j + 0.5) / S) * span - HALF, c = cover(x, z); data[k] = c[0] * 255; data[k + 1] = c[1] * 255; data[k + 2] = c[2] * 255; data[k + 3] = CITY || gfx ? (c[3] || 0) * 255 : 255; more[k] = (c[4] || 0) * 255; more[k + 1] = gfx && !CITY ? Math.min(1, laneDist(x, z) / 4) * 255 : 255; if (c[1] > 0) { const p = parcel(x, z); more[k + 2] = p.kind === 1 ? 255 * (1 - p.balk) : 0; more[k + 3] = p.kind === 2 ? 255 : p.balk * 255; } }
  const [mask, extra] = [data, more].map((d) => { const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; });
  const m = gfx ? gfx.ground([mask, extra], HALF, { city: CITY, wet: MOOD?.wet || 0, mud: FOREST }) : new THREE.MeshStandardMaterial({ map: tex.grass.map, normalMap: tex.dirt.normalMap, roughness: 1 });
  if (!gfx) m.onBeforeCompile = (s) => {
    s.uniforms.tMask = { value: mask }; s.uniforms.tDirt = { value: tex.dirt.map }; s.uniforms.tField = { value: tex.stubble.map };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMask, tDirt, tField;')
      .replace('#include <map_fragment>', `
        vec2 wp = vMapUv * 3.0;
        vec3 w = texture2D(tMask, wp / ${span.toFixed(1)} + .5).rgb;
        if (max(abs(wp.x), abs(wp.y)) > ${HALF.toFixed(1)}) w = vec3(0.);
        vec3 gr = texture2D(map, vMapUv).rgb * .6 + texture2D(map, vMapUv * .37 + .3).rgb * .5;
        vec3 di = texture2D(tDirt, vMapUv).rgb, fi = texture2D(tField, vMapUv * .8).rgb;
        float big = texture2D(map, wp / 61.).g * 1.1 + texture2D(tDirt, wp / 37.).g * .5;
        vec3 c = mix(gr, fi, smoothstep(.25, .75, w.g));
        c = mix(c, di, smoothstep(.25, .7, w.r + (di.g - .35) * .5));${CITY ? '\n        c = mix(c, vec3(.33, .32, .3) * (.6 + .8 * texture2D(tDirt, vMapUv * 2.).g), max(abs(wp.x), abs(wp.y)) > 100. ? 0. : texture2D(tMask, wp / 200. + .5).a);' : ''}
        c *= mix(1., .32, w.b) * (.72 + .75 * big);
        diffuseColor.rgb *= c;`);
  };
  const mesh = new THREE.Mesh(terrain.geometry(THREE), m); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = 'map-ground'; mesh.renderOrder = 0.5; return mesh; // after everything that stands on it, so that hidden ground costs nothing
}

function sandbags(THREE, list, tex, gfx) {
  const g = gfx ? new THREE.SphereGeometry(1, 9, 5).rotateZ(Math.PI / 2) : new THREE.SphereGeometry(1, 8, 4), p = g.attributes.position; // squash a ball into a filled sack
  for (let i = 0; i < p.count; i++) { const f = (v, e) => Math.sign(v) * Math.abs(v) ** e; p.setXYZ(i, f(p.getX(i), 0.6) * 0.27, f(p.getY(i), 0.75) * 0.095, f(p.getZ(i), 0.6) * 0.17); }
  if (gfx) for (let i = 0; i < p.count; i++) { // tied, flat ends, and the weave laid along the sack
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), end = Math.min(1, Math.abs(x) / 0.27) ** 5; p.setXYZ(i, x * (1 + end * 0.06), y * (1 - end * 0.45) - end * 0.02, z * (1 - end * 0.22)); g.attributes.uv.setXY(i, x * 2.6, (z + y * 1.6) * 2.6);
  }
  g.computeVertexNormals();
  // For the shadow a plain block per sack is enough: it hangs behind the real shape in the same geometry, and the hooks below switch to it.
  const full = g.index.count, box = new THREE.BoxGeometry(0.5, 0.15, 0.29), first = p.count;
  for (const name of ['position', 'normal', 'uv']) { const a = g.attributes[name], b = box.attributes[name], joined = new Float32Array(a.array.length + b.array.length); joined.set(a.array); joined.set(b.array, a.array.length); g.setAttribute(name, new THREE.BufferAttribute(joined, a.itemSize)); }
  g.setIndex([...g.index.array, ...Array.from(box.index.array, (i) => i + first)]); g.setDrawRange(0, full);
  const mat = gfx ? gfx.material('sack') : new THREE.MeshStandardMaterial({ map: tex.sack.map, normalMap: tex.sack.normalMap, roughness: 1 }), o = new THREE.Object3D(), c = new THREE.Color(), R = rng(3);
  const bands = new Map(); for (const b of list) { const k = Math.floor((b[2] + 6) / 50); if (!bands.has(k)) bands.set(k, []); bands.get(k).push(b); } // strips of the map, so that those behind the player are not drawn
  return [...bands.values()].map((part) => { const m = new THREE.InstancedMesh(g, mat, part.length); part.forEach(([x, y, z, ry, s], i) => { o.position.set(x, y, z); o.rotation.set((R() - 0.5) * 0.12, ry, (R() - 0.5) * 0.12); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const k = 0.8 + R() * 0.3; m.setColorAt(i, c.setRGB(k, k * 0.98, k * 0.92)); });
  m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.name = 'map-sandbags'; m.userData.bags = part; m.onBeforeShadow = () => g.setDrawRange(full, box.index.count); m.onAfterShadow = () => g.setDrawRange(0, full); return m; });
}

function windmillSails(THREE, mat) {
  const B = new Builder(THREE, []);
  for (let i = 0; i < 4; i++) { B.at(0, 0, 0, 0, 0, (i * Math.PI) / 2 + 0.4); B.box('wood', -0.08, 0, -0.06, 0.08, 6, 0.06, 0x4c3d30); for (let y = 1.2; y < 6; y += 0.45) B.box('wood', -0.1, y, -0.02, 1.1, y + 0.06, 0.02, 0x75634f); for (const x of [0.5, 1.05]) B.box('wood', x, 1.2, -0.02, x + 0.06, 5.8, 0.02, 0x75634f); }
  const g = new THREE.Group(); g.userData.moves = true; g.add(...B.meshes({ wood: mat })); g.position.set(WINDMILL.x, 7.2 + (WINDMILL.y || 0), WINDMILL.z + 3.2); return g;
}

// Woods beyond the edge of the map, so there is no visible end to the world.
function backdrop(B, ground, clumps) {
  const R = rng(21), far = [], wide = HALF / 100; for (let i = 0; i < 210 * wide; i++) { const side = i % 4, a = (-135 + R() * 270) * wide, d = HALF + 3 + R() ** 1.5 * 34; const [x, z] = side === 0 ? [a, d] : side === 1 ? [a, -d] : side === 2 ? [d, a] : [-d, a]; if (Math.max(Math.abs(x), Math.abs(z)) < HALF + 2 || (EMBANKMENT && Math.abs(z - EMBANKMENT.z) < 6) || roadDist(x, z) < 1.5 || (WATER != null && ground(x, z) < WATER + 0.6)) continue; const kind = FRINGE ? FRINGE(x, z, R()) : R() < 0.82 ? 'pine' : 'birch'; if (kind) far.push({ kind, x, z, s: 1.1 + R() * 0.5, far: true }); }
  buildTrees(B, far, ground, clumps);
}

// How tall the drawn woods are at a place around the map, from 0 for none to 1. Row 0 is close to the edge, the others are far away.
function woodland(ground, x, z, row) {
  const end = HALF + 74, k = (v) => Math.max(-end, Math.min(end, v)); // where there is forest all around, a stream runs into it
  if (WATER != null && !FOREST && ground(k(x), k(z)) < WATER + 0.6) return 0; return FRINGE && !FRINGE(x, z, 0.5) ? (row ? 0.5 : 0) : 1; // low behind open country, so that what stands there shows
}
// How far the edge of the woods steps back, from 0 to 1: where lanes and rails run into them, and here and there between fields.
function clearing(ground, x, z) {
  const lane = Math.min(roadDist(x, z), WATER != null && ground(x, z) < WATER + 0.8 ? 0 : 99, EMBANKMENT ? Math.abs(z - EMBANKMENT.z) - 3 : 99); return Math.max(smooth(22, 6, lane), FOREST ? smooth(0.5, 0.35, fbm(x / 50, z / 50, 0, 2)) : 0);
}

let textures = null; // shared by all maps
const signs = (THREE, [upper, lower]) => canvasTexture(THREE, 512, 256, (g) => {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#e9e4d4'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#1f1d1a'; g.lineWidth = 6; g.strokeRect(9, 9, 494, 110); g.strokeRect(9, 137, 494, 110);
  g.fillStyle = '#1f1d1a'; g.font = 'bold 78px Georgia, serif'; g.fillText(upper, 256, 68, 480); g.fillText(lower, 256, 196, 480);
});
