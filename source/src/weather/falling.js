// Rain, the small splashes it makes, and snow. Each is one instanced mesh that is moved on the graphics card:
// the drops fill a box around the camera and come back in at the top. They stop at whatever top.js has seen from above.
import * as THREE from 'three';
import { rng } from '../map/util.js';

const MOST = { rain: 9000, splash: 1100, snow: 5200 }, SHARE = { high: 1, medium: 0.65, low: 0.35 };
const HEAD = `
  attribute vec4 seed; uniform float uTime, uHalf; uniform vec3 uWind; uniform sampler2D uTop; varying vec2 vUv; varying float vShow; varying vec3 vLight;
  uniform vec3 uFlareAt, uFlare, uAir;
  float topAt(vec2 p) { vec2 q = vec2(p.x, -p.y) / uHalf * .5 + .5; return any(greaterThan(abs(q - .5), vec2(.5))) ? -50. : textureLod(uTop, q, 0.).r; }
  vec3 around(vec3 p, vec3 box, float up) { vec3 c = cameraPosition + vec3(0., up, 0.); return mod(p - c + box * .5, box) - box * .5 + c; }
  vec3 lit(vec3 p) { vec3 f = uFlareAt - p; return uAir + uFlare / (1. + dot(f, f) * .0003); }
  void gone() { gl_Position = vec4(2., 2., 2., 1.); vShow = 0.; }`;
const RAIN = `${HEAD}
  void main() {
    vUv = uv; bool far = seed.w > .45; vec3 box = far ? vec3(52., 26., 52.) : vec3(20., 14., 20.);
    vec3 v = vec3(uWind.x, -9.2, uWind.z) * (.88 + .24 * fract(seed.w * 37.)), p = around(seed.xyz * box + v * uTime, box, far ? 7. : 2.5);
    vec3 to = p - cameraPosition; float away = length(to); vLight = lit(p);
    if (p.y < topAt(p.xz) || away < .5) { gone(); return; }
    float wide = max(.0024, away * .0008); vec3 dir = normalize(v), side = normalize(cross(dir, to));
    p += dir * position.y * (far ? 1.1 : .42) + side * position.x * wide * 2.;
    vShow = smoothstep(.5, 1.4, away) * smoothstep(box.x * .5, box.x * .36, max(abs(to.x), abs(to.z))) * (far ? .28 : .3);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const SPLASH = `${HEAD}
  float h1(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    vUv = uv; float life = uTime * 4.5 + seed.w * 7.; float turn = floor(life); life = fract(life);
    vec3 box = vec3(22., 1., 22.), p = around(vec3(h1(seed.x * 91. + turn * 1.7), 0., h1(seed.z * 57. + turn * 2.3)) * box, box, 0.); p.y = topAt(p.xz);
    vec3 to = p - cameraPosition; float away = length(to); vLight = lit(p);
    if (abs(to.y) > 7. || away < .7) { gone(); return; }
    float size = (.045 + .05 * seed.y) * (.4 + life);
    vec4 q = viewMatrix * vec4(p, 1.); q.xy += vec2(position.x, position.y + .42) * size * vec2(1.3, 1.);
    vShow = (1. - life) * smoothstep(11., 7., max(abs(to.x), abs(to.z))) * .55; gl_Position = projectionMatrix * q;
  }`;
const SNOW = `${HEAD}
  void main() {
    vUv = uv; bool far = seed.w > .6; vec3 box = far ? vec3(56., 26., 56.) : vec3(18., 13., 18.);
    float own = fract(seed.w * 37.), t = uTime; vec3 v = vec3(uWind.x, -1.25, uWind.z) * (.7 + .6 * own);
    vec3 sway = vec3(sin(t * (.9 + own) + seed.x * 40.), sin(t * .7 + seed.z * 30.) * .4, cos(t * (.8 + own * .7) + seed.y * 40.)) * .3, p = around(seed.xyz * box + v * t + sway, box, far ? 5. : 1.5);
    vec3 to = p - cameraPosition; float away = length(to); vLight = lit(p);
    if (p.y < topAt(p.xz) || away < .5) { gone(); return; }
    float size = max(mix(.011, .026, own), away * .0014) * (far ? 1.5 : 1.);
    vec4 q = viewMatrix * vec4(p, 1.); q.xy += position.xy * size;
    vShow = smoothstep(.5, 1.6, away) * smoothstep(box.x * .5, box.x * .36, max(abs(to.x), abs(to.z))) * (far ? .75 : .95); gl_Position = projectionMatrix * q;
  }`;
const paint = (shape) => `varying vec2 vUv; varying float vShow; varying vec3 vLight;
  void main() { float a = ${shape}; a *= vShow; if (a < .004) discard; gl_FragColor = vec4(vLight, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const SHAPES = {
  rain: [RAIN, 'smoothstep(.5, .1, abs(vUv.x - .5)) * smoothstep(0., .25, vUv.y) * smoothstep(1., .7, vUv.y)'],
  // a low crown: two drops thrown to the sides and one in the middle
  splash: [SPLASH, 'max(max(smoothstep(.16, .05, length((vUv - vec2(.2, .62)) * vec2(1., .7))), smoothstep(.16, .05, length((vUv - vec2(.8, .55)) * vec2(1., .7)))), smoothstep(.5, .1, abs(vUv.x - .5) * 1.2 + vUv.y * 1.6))'],
  snow: [SNOW, 'smoothstep(.5, .2, length(vUv - .5))'],
};

export function createFalling(ctx) {
  const R = rng(77), quad = new THREE.PlaneGeometry(1, 1), blank = new THREE.DataTexture(new Float32Array([-50, 0, 0, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType); blank.needsUpdate = true;
  const u = { uTime: { value: 0 }, uHalf: { value: 100 }, uWind: { value: new THREE.Vector3() }, uTop: { value: blank }, uFlareAt: { value: new THREE.Vector3() }, uFlare: { value: new THREE.Color(0, 0, 0) }, uAir: { value: new THREE.Color() } };
  const strength = { rain: 0, splash: 0, snow: 0 }, meshes = {}, sky = new THREE.Color();
  for (const [name, [vertexShader, shape]] of Object.entries(SHAPES)) {
    const g = new THREE.InstancedBufferGeometry(), seeds = new Float32Array(MOST[name] * 4); for (let i = 0; i < seeds.length; i++) seeds[i] = R();
    g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
    const m = meshes[name] = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader: paint(shape), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.name = `weather-${name}`; m.frustumCulled = false; m.visible = false; m.renderOrder = 10; m.raycast = () => {}; ctx.scene.add(m);
  }
  function count() { for (const [name, m] of Object.entries(meshes)) { m.visible = strength[name] > 0; m.geometry.instanceCount = Math.round(MOST[name] * strength[name] * (SHARE[ctx.settings.quality] ?? 1)); } }
  ctx.events.on('settings:changed', count);
  return {
    set(rain, snow, wind = [0, 0], top = null) {
      Object.assign(strength, { rain, splash: rain, snow }); u.uWind.value.set(wind[0], 0, wind[1]);
      u.uTop.value = top?.texture || blank; u.uHalf.value = top?.half || 100; count();
    },
    update(time, flare) {
      u.uTime.value = time; const mood = ctx.environment?.mood; if (!mood) return;
      // Drops show the sky: a little brighter than the haze behind them.
      u.uAir.value.set(mood.haze).lerp(sky.set(mood.sky).multiplyScalar(0.55 * mood.skyLight), 0.4).multiplyScalar(strength.snow ? 1.25 : 1.5);
      if (flare) { u.uFlareAt.value.copy(flare.position); u.uFlare.value.set(flare.colour).multiplyScalar(flare.power * 0.2); } else u.uFlare.value.setRGB(0, 0, 0);
    },
  };
}
