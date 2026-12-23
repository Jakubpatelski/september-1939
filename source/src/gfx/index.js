// Realistic look: photo-scanned surfaces, plants and sky, plus the light effects in post.js. See README.md.
import * as THREE from 'three';
import { createPost } from './post.js';
import { groundMaterial } from './ground.js';

const ROUGH_ONLY = { hay: 'thatch' };
const TINT = { hay: [2.1, 1.9, 1.15] };
const METAL = { metal: 0.4 };
const BUMP = { plaster: 0.8, metal: 0.6, thatch: 1.4, sack: 0.7 };

export async function loadGraphics(ctx) {
  const pictures = { ...(await import('./pictures.js')).default, ...(await import('./pictures-city.js')).default };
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

  // One scanned surface. The slow change in brightness hides the repeating picture on big walls and roofs.
  function material(name, opts = {}) {
    const from = ROUGH_ONLY[name] || name, arm = texture(`${from}R`, { srgb: false }), bump = BUMP[name] || 1;
    const m = new THREE.MeshStandardMaterial({
      map: texture(from), normalMap: texture(`${from}N`, { srgb: false }), normalScale: new THREE.Vector2(bump, bump),
      roughnessMap: arm, aoMap: arm, roughness: 1, metalness: METAL[name] || 0, ...opts,
    });
    if (TINT[name]) m.color.setRGB(...TINT[name]);
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb *= .72 + .28 * dot(textureLod(map, vMapUv * .137, 3.).rgb, vec3(.34)) / max(dot(textureLod(map, vMapUv, 9.).rgb, vec3(.34)), .02);`);
    };
    m.customProgramCacheKey = () => 'gfx-surface';
    return m;
  }

  return {
    material, texture,
    ground: (mask, half, city) => groundMaterial(THREE, texture, mask, half, city),
    foliage: (kind) => texture({ leaf: 'leaf', pine: 'pine', grass: 'blades' }[kind], { repeat: false }),
    sky: texture('sky', { repeat: false }),
    createPost: (env) => createPost(ctx, env),
  };
}
