// Realistic look: photo-scanned surfaces, plants and sky, plus the light effects in post.js. See README.md.
import * as THREE from 'three';
import { createPost } from './post.js';
import { groundMaterial } from './ground.js';
import { createTrees } from './trees.js';
import { createPlants } from './plants.js';
import { createLife } from './life.js';
import { installAir, setAir, airTime, setWeather, setFlare, setGlow } from './air.js';
import { createShafts } from './shafts.js';
import { light, measureLight, useLight } from './skylight.js';

const ROUGH_ONLY = { hay: 'thatch' };
const TINT = { granite: [.52, .52, .54], hay: [1.75, 1.62, 1.12] };
const METAL = { metal: 0.4 };
// Paint and cloth keep the colour they are given and take only the wear of a scan: [scan, how much of it shows].
const WORN = { paint: ['metal', 0.5], cloth: ['sack', 0.55], granite: ['plaster', 0.45] };
const RENDER = new Set(['plaster', 'facade']), OUTSIDE = new Set(['plaster', 'facade', 'brick', 'wood', 'stone', 'metal', 'paint', 'sack', 'granite']); // walls that weather
const WALL_NOISE = `
  float wallHash(vec2 p) { p = fract(p * vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 17.); }
  float wallNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wallHash(i), wallHash(i + vec2(1., 0.)), f.x), mix(wallHash(i + vec2(0., 1.)), wallHash(i + vec2(1.)), f.x), f.y); }`;
const WALLS = new Set(['plaster', 'facade', 'brick', 'stone']); // painted where they face a room
const ROOFS = new Set(['tile', 'thatch']); // roofs grow moss: vMapUv.y counts up from the eaves
const BUMP = { granite: 0.35, plaster: 0.8, metal: 0.6, thatch: 1.4, sack: 0.7 };

// Lime paint in rooms: a darker band of oil paint below, a line, and above it the pattern that painters rolled on with a rubber
// roller, as was usual in Polish homes. Old plaster shows where the paint has come off.
const ROOM_WALL = `
  float motif(vec2 p, float kind) {
    vec2 c = p / vec2(.19, .24); c.x += .5 * mod(floor(c.y), 2.); vec2 q = fract(c) - .5; float r = length(q), a = atan(q.y, q.x);
    float d = kind < .33 ? r - .17 - .09 * cos(a * 5.) : kind < .66 ? min(abs(abs(q.x) + abs(q.y) - .3) - .035, r - .07) : min(r - .06, abs(r - .24) - .03 - .05 * cos(a * 4.));
    float w = fwidth(p.x + p.y) * 3.5; return (1. - smoothstep(-w, w, d)) * clamp(.14 / w, 0., 1.);
  }
  vec3 roomWall(vec4 room, vec3 face, float up, vec3 scan, float slow) {
    vec3 paint = pow(room.rgb, vec3(2.2)), old = vec3(.42, .37, .3); float bricks = dot(scan, vec3(.33)), grain = PLAIN_GRAIN, at1 = dot(vAt.xz, vec2(-face.z, face.x)) + dot(vAt.xz, face.xz) * .37;
    vec2 on1 = abs(face.y) > .5 ? vAt.xz : vec2(at1, up); float wear = wallNoise(on1 * vec2(.5, .8)) * .55 + wallNoise(on1 * 2.3) * .27 + wallNoise(on1 * 8.) * .12 + wallNoise(on1 * 27.) * .06, gone = smoothstep(.69, .70, wear), rim = smoothstep(.665, .69, wear) * (1. - gone); // where old paint has come off
    if (abs(face.y) > .5) return mix(vec3(.7, .675, .61) * (.85 + .15 * grain) * (1. - .12 * rim), old, gone * .5);
    float flag = fract(room.a * 127.5 + .001), along = dot(vAt.xz, vec2(-face.z, face.x)), kind = fract(dot(room.rgb, vec3(31.7, 17.3, 53.1))), band = smoothstep(1.245, 1.25, up);
    vec3 c = mix(paint * .55, mix(paint, vec3(.72, .68, .58), .35), band); c = mix(c, paint * .3, step(abs(up - 1.265), .015));
    if (flag > .25) c = mix(c, mix(paint * .55, vec3(.62, .5, .3), .25), motif(vec2(along, up), kind) * band * .5);
    c *= (.82 + .18 * grain) * (.86 + .14 * slow) * mix(.62, 1., smoothstep(0., .5, up)); c = mix(c, vec3(.07, .055, .04), step(up, .12) * .85);
    float damp = smoothstep(.5, .8, wallNoise(on1 * vec2(.4, .25) + 31.)); c *= 1. - .16 * damp - .22 * rim; return mix(c, old * (.45 + .55 * bricks), gone * .85);
  }`;

export async function loadGraphics(ctx) {
  installAir();
  const parts = await Promise.all([import('./pictures.js'), import('./pictures-ground.js'), import('./pictures-city.js'), import('./pictures-plants.js'), import('./pictures-far.js')]), pictures = Object.assign({}, ...parts.map((p) => p.default));
  const images = {};
  await Promise.all(Object.entries(pictures).map(async ([name, url]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    images[name] = image;
  }));
  const aniso = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
  const cache = {};
  function texture(name, { srgb = true, repeat = true } = {}) {
    if (cache[name]) return cache[name];
    const t = new THREE.Texture(images[name]);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    t.needsUpdate = true;
    return (cache[name] = t);
  }

  // The shape of the ground, so that walls can be dirty where rain splashes earth against them.
  let land = null, job = null; // job: measuring the light, one step each frame
  function setLand(height, half) {
    const S = 384, span = half * 2 + 40, d = new Uint16Array(S * S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) d[j * S + i] = THREE.DataUtils.toHalfFloat(height(((i + 0.5) / S - 0.5) * span, ((j + 0.5) / S - 0.5) * span));
    const t = new THREE.DataTexture(d, S, S, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    land = { t, span };
  }

  // Which spots of the map are rooms, and how the walls there are painted. list: { r: [x0, z0, x1, z1] inside, top, paint, pattern }
  let rooms = null;
  function setRooms(list, half) {
    if (!list.length) return void (rooms = null); const S = Math.min(1024, Math.ceil(half * 2 * 3)), d = new Uint8Array(S * S * 4), at = (v) => Math.max(0, Math.min(S, Math.round((v / (half * 2) + 0.5) * S)));
    for (const { r, top, paint, pattern } of list) for (let j = at(r[1]); j < at(r[3]); j++) for (let i = at(r[0]); i < at(r[2]); i++) d.set([paint >> 16, (paint >> 8) & 255, paint & 255, Math.min(127, Math.ceil(top * 15)) * 2 + (pattern ? 1 : 0)], (j * S + i) * 4);
    const t = new THREE.DataTexture(d, S, S); t.needsUpdate = true; rooms = { t, span: half * 2 };
  }

  // One scanned surface. Slow changes in brightness hide the repeating picture on big walls and roofs.
  function material(name, { metalness, joints = false, ...opts } = {}) { // joints: the ground floor looks like big stone blocks
    const [scan, shows] = WORN[name] || [ROUGH_ONLY[name] || name, 1], arm = texture(`${scan}R`, { srgb: false }), bump = BUMP[name] || BUMP[scan] || 1, weather = land && OUTSIDE.has(name) ? land : null, inside = weather && rooms, wall = inside && WALLS.has(name);
    const m = new THREE.MeshStandardMaterial({
      map: texture(scan), normalMap: texture(`${scan}N`, { srgb: false }), normalScale: new THREE.Vector2(bump, bump).multiplyScalar(name === 'paint' ? 0.5 : 1),
      roughnessMap: arm, aoMap: arm, roughness: name === 'paint' ? 0.75 : 1, metalness: metalness ?? METAL[name] ?? 0, ...opts,
    });
    if (TINT[name]) m.color.setRGB(...TINT[name]);
    m.onBeforeCompile = (s) => {
      if (weather) {
        s.uniforms.tLand = { value: weather.t };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace;').replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 at4 = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
          at4 = instanceMatrix * at4;
          #endif
          vAt = (modelMatrix * at4).xyz; vFace = mat3(modelMatrix) * normal;`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLand; varying vec3 vAt, vFace;' + (inside ? `\nuniform sampler2D tRooms; float gRoom = 0.; ${wall ? ROOM_WALL.replace('PLAIN_GRAIN', name === 'plaster' || name === 'facade' ? 'bricks' : '.93 + .14 * wallNoise(vAt.xy * 9. + vAt.z * 7.)') : ''}` : ''));
        if (inside) s.uniforms.tRooms = { value: inside.t };
      }
      if (RENDER.has(name) || wall || ROOFS.has(name)) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WALL_NOISE);
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
        vec3 mean = max(textureLod(map, vMapUv, 9.).rgb, vec3(.02)), scan = texture2D(map, vMapUv).rgb; float slow = dot(textureLod(map, vMapUv * .137, 3.).rgb, vec3(.34)) / dot(mean, vec3(.34));
        ${WORN[name] ? `scan = mix(vec3(1.), scan / mean, ${shows.toFixed(2)});` : ''}
        ${RENDER.has(name) ? `
        ${weather ? `vec3 wall = normalize(vFace); vec2 on = abs(wall.y) > .5 ? vAt.xz : vec2(dot(vAt.xz, vec2(wall.z, -wall.x)), vAt.y); float house = dot(vAt.xz, wall.xz) * .37;` : 'vec2 on = vMapUv * 4.; float house = 0.;'}
        // Where plaster has come off follows its own slow pattern, not the picture's, so that no two walls or window bays are alike.
        float lost = wallNoise(on * vec2(.21, .3) + house) * .62 + wallNoise(on * .9 + house * 1.7) * .26 + wallNoise(on * 3.1) * .1 + (wallNoise(on * 13.) - .5) * .035, low = dot(scan, vec3(.33)) / dot(mean, vec3(.33));
        float whole = 1. - smoothstep(.61, .632, lost + (1. - low) * .06);
        vec3 lime = vec3(dot(mean, vec3(.33))) * vec3(1.06, 1.03, 1.), fresh = lime * (.93 + .14 * wallNoise(on * vec2(.35, .12) + house + 9.) + .06 * (wallNoise(on * 7.) - .5) + .1 * (low - 1.));
        vec3 bare = scan * mix(vec3(1.), vec3(dot(mean, vec3(.33))) / mean, .35);
        scan = mix(bare, fresh, whole) * (1. - .22 * smoothstep(.57, .6, lost) * whole); slow = mix(slow, 1., .7);` : ''}
        ${name === 'brick' || name === 'tile' ? 'scan = mix(vec3(dot(scan, vec3(.4, .5, .1))), scan, .74) * vec3(.94, .96, .98);' : ''} // old bricks, less red than the picture
        ${ROOFS.has(name) ? `
        { vec2 r = vMapUv * 2.4; float patch1 = wallNoise(r * .45 + 3.) * .6 + wallNoise(r * 1.9) * .28 + wallNoise(r * 9.) * .12, l = dot(scan, vec3(.33)), lm = dot(mean, vec3(.33));
          scan *= .82 + .36 * wallNoise(r * vec2(${name === 'tile' ? '3.4, 3.' : '.8, .3'}) + 11.); scan = mix(scan, vec3(l) * ${name === 'tile' ? 'vec3(1.12, .98, .86)' : 'vec3(.98, .96, .92)'}, ${name === 'tile' ? '.3' : '.45'} * wallNoise(r * .3 + 20.) + .08);
          float moss = smoothstep(.56, .72, patch1 + (l / lm - 1.) * -.1 + .1 * smoothstep(1.6, 0., vMapUv.y)); scan = mix(scan, vec3(.085, .1, .035) * (.55 + .6 * l / lm), moss * ${name === 'tile' ? '.6' : '.7'}); }` : ''}
        diffuseColor.rgb *= scan * (.72 + .28 * slow);
        ${weather ? `
        vec3 face = normalize(vFace); float vUpright = 1. - abs(face.y), up = vAt.y - texture2D(tLand, vAt.xz / ${weather.span.toFixed(1)} + .5).r;
        ${inside ? `vec4 room = texture2D(tRooms, (vAt.xz + face.xz * .45) / ${inside.span.toFixed(1)} + .5); float top = floor(room.a * 127.5) / 15.; gRoom = step(.01, room.a) * step(up, top + .02);` : 'const float gRoom = 0.;'}
        float rough1 = textureLod(map, vMapUv * .43, 2.5).g / mean.g;
        float splash = (1. - gRoom) * vUpright * smoothstep(1.15, -.05, up + (rough1 - 1.) * .9) * step(-.6, up);
        ${joints ? `
        float upright = step(.9, vUpright) * (1. - gRoom), row = (up - .62) / .46, line = floor(row), run = dot(vAt.xz, vec2(face.z, -face.x)) / 1.05 + .5 * mod(line, 2.), px = fwidth(row) + 1e-4;
        vec2 cell = vec2(fract(run), fract(row)), rim = min(cell, 1. - cell) * vec2(1.05, .46); gBlock = upright * step(0., row) * step(row, 6.);
        float seam = smoothstep(.034, .012, min(rim.x, rim.y)) * clamp(.09 / px, 0., 1.), part = fract(sin(floor(run) * 12.7 + line * 78.2) * 437.5);
        gLean = gBlock * clamp(.09 / px, 0., 1.) * vec2(rim.x < .04 ? sign(cell.x - .5) : 0., rim.y < .04 ? sign(cell.y - .5) : 0.) * smoothstep(.04, .02, min(rim.x, rim.y));
        diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .39, .36), seam * gBlock) * (1. + gBlock * (part - .5) * .16);` : ''}
        diffuseColor.rgb *= mix(vec3(1.), vec3(.5, .42, .32), splash * .75);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .06, .025), smoothstep(.45, .05, up + (rough1 - 1.) * .5) * vUpright * step(-.6, up) * .4 * (1. - gRoom));
        ${RENDER.has(name) ? `{ float run = on.x + .05 * sin(on.y * 2.3), wet = wallNoise(vec2(run * 6.5, on.y * .32 + house)) * wallNoise(vec2(run * 1.4 + 5., on.y * .5 + house)); diffuseColor.rgb *= 1. - .34 * smoothstep(.3, .62, wet) * vUpright * (1. - gRoom); }` : ''}` : ''}`);
      if (RENDER.has(name)) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, whole * .82));');
      if (joints) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nfloat gBlock = 0.; vec2 gLean = vec2(0.);').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (gBlock > 0.) { vec3 w = normalize(vFace), side = vec3(w.z, 0., -w.x); normal = normalize(normal + (viewMatrix * vec4(side * gLean.x + vec3(0., gLean.y, 0.), 0.)).xyz * .7); }`);
      if (inside && name === 'wood') s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(.8)) * vec3(1.15, 1.1, 1.02) + .01, gRoom);');
      // Wood out of doors goes grey in sun and rain, and is never black.
      if (name === 'wood' || name === 'bark') s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float l = dot(diffuseColor.rgb, vec3(.3, .6, .1)), out1 = ${inside && weather ? '1. - gRoom' : '1.'}; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(l) * vec3(1.06, 1., .92), diffuseColor.rgb, .62) * (1. + 1.1 * smoothstep(.13, .01, l)), out1); }`);
      if (wall) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (gRoom > .5) diffuseColor.rgb = roomWall(room, face, up, scan / mean, slow);`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif (gRoom > .5) normal = normalize(mix(normal, nonPerturbedNormal, ${name === 'plaster' || name === 'facade' ? '.8' : '.96'}));`);
    };
    m.customProgramCacheKey = () => `gfx-surface-${WORN[name] ? name : ''}-${RENDER.has(name)}-${['stone', 'brick', 'tile', 'thatch', 'wood', 'bark'].includes(name) ? name : ''}-${weather?.span || 0}-${inside ? (wall ? 'wall' : 'in') : ''}${joints ? '-joints' : ''}`;
    return m;
  }

  const api = {
    material, texture, setLand, setRooms, setAir, airTime, setWeather, setFlare, setGlow,
    ground: (masks, half, opts) => groundMaterial(THREE, { texture, image: (name) => images[name] }, masks, half, opts),
    trees: (list, time, around) => createTrees(ctx, api, list, time, around),
    plants: (land, time) => createPlants(ctx, api, land, time),
    sky: (name = 'sky') => texture(name, { repeat: false }),
    life: () => createLife(ctx),
    // Light of the sky for a map, measured the first time it is needed. sun: direction, bounce: colour of light from sunlit ground.
    lightFor(map, sun, bounce, sunlight = bounce) {
      useLight(null); job?.stop(); job = null; if (!map) return;
      if (map.shafts === undefined) { map.shafts = createShafts(map, sun); if (map.shafts) map.root.add(map.shafts); }
      map.shafts?.material.uniforms.uLight.value.copy(sunlight).multiplyScalar(0.02); const done = (m) => { useLight(map.light = m, bounce); job = null; };
      if (map.light) return done(map.light);
      const steps = measureLight(ctx.renderer, map.root, map.bounds.max + 1, sun, map.land ||= land, texture('branches', { repeat: false }), ctx.settings.quality === 'low' ? 20 : 40);
      job = () => { const s = steps.next(); if (s.done) done(s.value); }; job.stop = () => steps.return();
    },
    /** New colours for the same direction of light, while night turns into day. */
    tintLight(map, bounce, sunlight, floor) { light.airBounce.value.copy(bounce); light.airFloor.value = floor; map?.shafts?.material.uniforms.uLight.value.copy(sunlight).multiplyScalar(0.02); },
    get measuring() { return !!job; },
    /** Once per frame: one step of measuring, then the new light comes in softly. all: finish at once. */
    lightStep(dt, all) {
      if (job) { do job(); while (all && job); if (job) return; }
      const s = light.airSkySize.value; if (s.w > 0) s.w = all ? 1 : Math.min(1, s.w + dt * 1.2);
    },
    createPost: (env) => createPost(ctx, env),
  };
  return api;
}
