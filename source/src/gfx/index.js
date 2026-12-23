// Realistic look: photo-scanned surfaces, plants and sky, plus the light effects in post.js. See README.md.
import * as THREE from 'three';
import { createPost } from './post.js';
import { groundMaterial } from './ground.js';
import { createTrees } from './trees.js';
import { createPlants } from './plants.js';
import { createLife } from './life.js';
import { installAir, setAir, airTime } from './air.js';
import { light, measureLight, useLight } from './skylight.js';

const ROUGH_ONLY = { hay: 'thatch' };
const TINT = { hay: [1.75, 1.62, 1.12] };
const METAL = { metal: 0.4 };
// Paint and cloth keep the colour they are given and take only the wear of a scan: [scan, how much of it shows].
const WORN = { paint: ['metal', 0.5], cloth: ['sack', 0.55] };
const RENDER = new Set(['plaster', 'facade']), OUTSIDE = new Set(['plaster', 'facade', 'brick', 'wood', 'stone', 'metal', 'paint', 'sack']); // walls that weather
const BUMP = { plaster: 0.8, metal: 0.6, thatch: 1.4, sack: 0.7 };

export async function loadGraphics(ctx) {
  installAir();
  const parts = await Promise.all([import('./pictures.js'), import('./pictures-ground.js'), import('./pictures-city.js'), import('./pictures-plants.js')]), pictures = Object.assign({}, ...parts.map((p) => p.default));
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

  // One scanned surface. Slow changes in brightness hide the repeating picture on big walls and roofs.
  function material(name, { metalness, ...opts } = {}) {
    const [scan, shows] = WORN[name] || [ROUGH_ONLY[name] || name, 1], arm = texture(`${scan}R`, { srgb: false }), bump = BUMP[name] || BUMP[scan] || 1, weather = land && OUTSIDE.has(name) ? land : null;
    const m = new THREE.MeshStandardMaterial({
      map: texture(scan), normalMap: texture(`${scan}N`, { srgb: false }), normalScale: new THREE.Vector2(bump, bump).multiplyScalar(name === 'paint' ? 0.5 : 1),
      roughnessMap: arm, aoMap: arm, roughness: name === 'paint' ? 0.75 : 1, metalness: metalness ?? METAL[name] ?? 0, ...opts,
    });
    if (TINT[name]) m.color.setRGB(...TINT[name]);
    m.onBeforeCompile = (s) => {
      if (weather) {
        s.uniforms.tLand = { value: weather.t };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying float vUpright;').replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 at4 = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
          at4 = instanceMatrix * at4;
          #endif
          vAt = (modelMatrix * at4).xyz; vUpright = 1. - abs(normal.y);`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLand; varying vec3 vAt; varying float vUpright;');
      }
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
        vec3 mean = max(textureLod(map, vMapUv, 9.).rgb, vec3(.02)), scan = texture2D(map, vMapUv).rgb; float slow = dot(textureLod(map, vMapUv * .137, 3.).rgb, vec3(.34)) / dot(mean, vec3(.34));
        ${WORN[name] ? `scan = mix(vec3(1.), scan / mean, ${shows.toFixed(2)});` : ''}
        ${RENDER.has(name) ? `float whole = smoothstep(.72, 1.12, dot(textureLod(map, vMapUv * .071 + .37, 4.).rgb, vec3(.34)) / dot(mean, vec3(.34))); scan = mix(scan, mean * (.8 + .22 * scan / mean), whole * .8);` : ''}
        diffuseColor.rgb *= scan * (.72 + .28 * slow);
        ${weather ? `
        float up = vAt.y - texture2D(tLand, vAt.xz / ${weather.span.toFixed(1)} + .5).r, rough1 = textureLod(map, vMapUv * .43, 2.5).g / mean.g;
        float splash = vUpright * smoothstep(1.15, -.05, up + (rough1 - 1.) * .9) * step(-.6, up);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.5, .42, .32), splash * .75);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .06, .025), smoothstep(.45, .05, up + (rough1 - 1.) * .5) * vUpright * step(-.6, up) * .4);
        ${RENDER.has(name) || name === 'stone' ? `diffuseColor.rgb *= mix(1., .8 + .22 * textureLod(map, vec2(vMapUv.x * 1.3, vMapUv.y * .045), 2.).g / mean.g, vUpright);` : ''}` : ''}`);
    };
    m.customProgramCacheKey = () => `gfx-surface-${WORN[name] ? name : ''}-${RENDER.has(name)}-${name === 'stone'}-${weather?.span || 0}`;
    return m;
  }

  const api = {
    material, texture, setLand, setAir, airTime,
    ground: (masks, half, opts) => groundMaterial(THREE, { texture, image: (name) => images[name] }, masks, half, opts),
    trees: (list, time, forest) => createTrees(ctx, api, list, time, forest),
    plants: (land, time) => createPlants(ctx, api, land, time),
    sky: (name = 'sky') => texture(name, { repeat: false }),
    life: () => createLife(ctx),
    // Light of the sky for a map, measured the first time it is needed. sun: direction, bounce: colour of light from sunlit ground.
    lightFor(map, sun, bounce) {
      useLight(null); job?.stop(); job = null; if (!map) return; const done = (m) => { useLight(map.light = m, bounce); job = null; };
      if (map.light) return done(map.light);
      const steps = measureLight(ctx.renderer, map.root, map.bounds.max + 1, sun, map.land ||= land, texture('branches', { repeat: false }), ctx.settings.quality === 'low' ? 20 : 40);
      job = () => { const s = steps.next(); if (s.done) done(s.value); }; job.stop = () => steps.return();
    },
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
