import { rng } from './synth.js';

// Tiles in the 4x4 sprite sheet.
export const TILE = { smoke: [0, 1, 2, 3], fire: [4, 5, 6, 7], glow: 8, star: [9, 14], tongue: 15, spark: 10, clod: [11, 12], splash: 13 };
const GRID = 4, CELL = 128;

// A muzzle flash seen from the front: uneven tongues round a hot middle.
function burst(fbm, x, y, seed) {
  const d = Math.hypot(x, y), a = Math.atan2(y, x), f = fbm(Math.cos(a) * 1.7 + 30 + seed, Math.sin(a) * 1.7 + 30), g = fbm(Math.cos(a) * 5 + 50 + seed, Math.sin(a) * 5 + 50), reach = 0.16 + 1.5 * Math.pow(Math.max(0, f * 0.75 + g * 0.5 - 0.28), 1.7);
  return [1, Math.min(1, Math.pow(Math.max(0, 1 - d / reach), 0.9) * 1.7) * Math.min(1, Math.max(0, (1 - d) * 6))];
}
function field(r) { // smooth random field
  const lattice = Float32Array.from({ length: 64 * 64 }, r), at = (x, y) => lattice[(y & 63) * 64 + (x & 63)];
  const value = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  return (x, y) => value(x, y) * 0.52 + value(x * 2.1, y * 2.1) * 0.27 + value(x * 4.3, y * 4.3) * 0.14 + value(x * 8.7, y * 8.7) * 0.07;
}
// Four flash shapes, 2 x 2, white on black, for the player's own gun.
export function createFlashes(THREE) {
  const S = 128, fbm = field(rng(1940)), d = new Uint8Array(S * S * 16);
  for (let y = 0; y < S * 2; y++) for (let x = 0; x < S * 2; x++) { const c = burst(fbm, ((x % S) + 0.5) / S * 2 - 1, ((y % S) + 0.5) / S * 2 - 1, (Math.floor(x / S) + Math.floor(y / S) * 2) * 6.3)[1] * 255, k = (y * S * 2 + x) * 4; d[k] = d[k + 1] = d[k + 2] = d[k + 3] = c; }
  const t = new THREE.DataTexture(d, S * 2, S * 2, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// Sprite sheet painted from noise. Alpha is the shape, rgb the shading.
export function createAtlas(THREE) {
  const size = GRID * CELL, data = new Uint8Array(size * size * 4), r = rng(1939);
  const fbm = field(r);
  const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  const paint = (tile, x, y) => { // x, y in -1..1; returns [shade, alpha]
    const d = Math.hypot(x, y), ang = Math.atan2(y, x), o = tile * 9.7;
    if (tile < 8) {
      const fire = tile > 3, k = fire ? 2.6 : 2.1;
      const n = fbm(x * k + o + 8, y * k + o + 8), a = smooth(0, fire ? 0.42 : 0.55, 1 - d + (n - 0.5) * 1.25) * smooth(1, 0.8, d);
      if (fire) return [clamp(0.35 + (n - 0.38) * 2.4 + (0.5 - d) * 0.5), a * smooth(0.28, 0.6, n)];
      // Lit from above, with darker folds.
      const n2 = fbm(x * k + o + 8, (y - 0.12) * k + o + 8);
      return [clamp(0.72 + (n2 - n) * 2.6 - y * 0.17 + (n - 0.5) * 0.35), a * (0.5 + 0.5 * n) * 1.15];
    }
    if (tile === TILE.glow) return [1, Math.pow(clamp(1 - d), 2.4)];
    if (tile === 9 || tile === 14) return burst(fbm, x, y, tile * 3.1);
    if (tile === TILE.tongue) { // seen from the side: a torn flame that leaves the barrel at the bottom edge
      const t = (y + 1) / 2, wide = 0.75 * Math.pow(t + 0.02, 0.45) * Math.pow(1 - t, 0.8) * (0.55 + fbm(x * 2 + 60, y * 3.2 + 60) * 0.9); return [1, clamp(1.35 * (1 - Math.abs(x) / Math.max(wide, 0.01)))];
    }
    if (tile === TILE.spark) return [1, Math.pow(clamp(1 - Math.abs(x) * 3.2), 1.6) * smooth(1, 0.2, Math.abs(y))];
    if (tile === 11 || tile === 12) { const n = fbm(x * 2.5 + o, y * 2.5 + o); return [0.5 + n * 0.6 - y * 0.2, smooth(0.02, 0.12, 0.62 - d + (n - 0.5) * 0.9)]; }
    if (tile === TILE.splash) { const n = fbm(Math.cos(ang) * 3 + 50, Math.sin(ang) * 3 + 50 + d * 1.5); return [0.8, smooth(0, 0.25, n * 1.25 - d * 0.95) * smooth(1, 0.8, d)]; }
    return [0, 0];
  };
  for (let t = 0; t < 16; t++) {
    const ox = (t % GRID) * CELL, oy = Math.floor(t / GRID) * CELL;
    for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) {
      const [s, a] = paint(t, (i + 0.5) / CELL * 2 - 1, (j + 0.5) / CELL * 2 - 1);
      const p = ((oy + j) * size + ox + i) * 4, c = clamp(s) * 255;
      data[p] = data[p + 1] = data[p + 2] = c; data[p + 3] = clamp(a) * 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}

const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 iPos, iVel, iSize, iCol, iMisc;
uniform float uTime, uWind, uNear;
varying vec2 vUv; varying vec4 vCol; varying float vAge;
void main() {
  float age = uTime - iPos.w, t = age / max(iVel.w, 1e-4);
  vUv = vec2(0.); vCol = vec4(0.); vAge = 0.;
  if (age < 0. || t >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float k = max(iSize.z, 1e-3), e = (1. - exp(-k * age)) / k;
  vec3 p = iPos.xyz + iVel.xyz * e;
  p.y -= .5 * iSize.w * age * age;
  p.xz += vec2(.8, .35) * uWind * age * age / (age + 1.5);
  vec4 mvPosition = viewMatrix * vec4(p, 1.);
  float grow = 1. - (1. - t) * (1. - t) * (1. - t);
  float s = mix(iSize.x, iSize.y, grow);
  vec2 q = position.xy;
  if (iMisc.w > 0.) {
    vec3 v = iVel.xyz * exp(-k * age); v.y -= iSize.w * age;
    vec3 mv = (viewMatrix * vec4(v, 0.)).xyz;
    // Direction on screen, so streaks point along their travel even near the edges.
    vec2 d = mv.xy - mvPosition.xy / min(mvPosition.z, -.05) * mv.z;
    float l = length(d); d = l > 1e-4 ? d / l : vec2(0., 1.);
    q = vec2(d.y, -d.x) * q.x * s + d * q.y * (s + iMisc.w * l);
  } else {
    float a = iMisc.y + iMisc.z * age, c = cos(a), n = sin(a);
    q = mat2(c, n, -n, c) * q * s;
  }
  mvPosition.xy += q;
  gl_Position = projectionMatrix * mvPosition;
  vec2 cell = vec2(mod(iMisc.x, 4.), floor(iMisc.x / 4.));
  vUv = (cell + .5 + position.xy * .97) / 4.;
  vCol = iCol; vAge = t;
  vCol.a *= smoothstep(uNear * .25, uNear, -mvPosition.z);
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uMap;
varying vec2 vUv; varying vec4 vCol; varying float vAge;
void main() {
  #include <logdepthbuf_fragment>
  vec4 tex = texture2D(uMap, vUv);
  float left = 1. - vAge;
  #ifdef GLOW
    // Fire cools from white-yellow to deep red as it dies.
    vec3 col = vCol.rgb * tex.r * mix(vec3(1., .3, .08), vec3(1.), left * left);
    float a = tex.a * vCol.a * left * (2. - left);
  #else
    vec3 col = vCol.rgb * tex.r;
    float a = tex.a * vCol.a * smoothstep(0., .06, vAge) * left * sqrt(left);
  #endif
  if (a < .003) discard;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float f = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float f = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    #ifdef GLOW
      gl_FragColor.a *= 1. - f;
    #else
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, f);
    #endif
  #endif
}`;

// One draw call per layer. The GPU moves the particles, so the CPU only pays when one is born.
export function createLayer(ctx, atlas, { count, glow }) {
  const { THREE } = ctx, STRIDE = 20;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.instanceCount = count;
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(count * STRIDE), STRIDE, 1);
  buf.setUsage(THREE.DynamicDrawUsage);
  ['iPos', 'iVel', 'iSize', 'iCol', 'iMisc'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uWind: { value: glow ? 0.1 : 0.7 }, uNear: { value: glow ? 0.12 : 2 } }]);
  uniforms.uMap = { value: atlas };
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms, defines: glow ? { GLOW: 1 } : {}, fog: true,
    transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = glow ? 'fx-glow' : 'fx-smoke';
  mesh.frustumCulled = false; mesh.renderOrder = glow ? 11 : 10; mesh.raycast = () => {};
  ctx.scene.add(mesh);

  const a = buf.array;
  let next = 0, time = 0, from = Infinity, to = -1;
  const clear = () => { for (let i = 0; i < count; i++) { a[i * STRIDE + 3] = -1e4; a[i * STRIDE + 7] = 0; } from = 0; to = count - 1; };
  clear();
  return {
    mesh,
    spawn(x, y, z, vx, vy, vz, { life, size0, size1, color, alpha = 1, drag = 0, gravity = 0, tile, rot = Math.random() * 6.283, spin = 0, stretch = 0, delay = 0 }) {
      const o = next * STRIDE;
      a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = time + delay;
      a[o + 4] = vx; a[o + 5] = vy; a[o + 6] = vz; a[o + 7] = life;
      a[o + 8] = size0; a[o + 9] = size1; a[o + 10] = drag; a[o + 11] = gravity;
      a[o + 12] = color[0]; a[o + 13] = color[1]; a[o + 14] = color[2]; a[o + 15] = alpha;
      a[o + 16] = Array.isArray(tile) ? tile[(Math.random() * tile.length) | 0] : tile; a[o + 17] = rot; a[o + 18] = spin; a[o + 19] = stretch;
      from = Math.min(from, next); to = Math.max(to, next);
      next = (next + 1) % count;
    },
    update(dt) {
      time += dt;
      uniforms.uTime.value = time;
      if (to >= 0) { buf.addUpdateRange(from * STRIDE, (to - from + 1) * STRIDE); buf.needsUpdate = true; from = Infinity; to = -1; }
    },
    clear,
  };
}
