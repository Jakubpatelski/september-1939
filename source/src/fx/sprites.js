// Smoke, dust and fire as moving pictures from a 3D simulation (pictures.js), lit by the sun of the battle.
// They are drawn into their own half-size picture after the world, and fade where they touch something. post.js lays it over the world.
import pictures from './pictures.js';

// The tall smoke column of a fire has a sheet of its own (10 x 5), as it plays in a loop: COLUMN frames, one after the other.
const COLUMN = 50;
// First cell and number of frames on the 12 x 12 sheet.
export const REEL = { dirt: [0, 36], fire: [36, 28], puff: [64, 16], burst: [200, 36] }; // puff: five kinds, one after the other. burst: a whole shell burst, from 200 on a sheet of its own (6 x 6)
const PUFFS = 5;
const PACE = { burst: 0.571, dirt: 0.67, fire: 1, puff: 0.83 }; // the simulation took more pictures early on, when things move fast
const MAX = 320, FLOATS = 16;
const FILL = { high: 9, medium: 6, low: 3.5 }; // how many whole screens of smoke may be drawn at once

/** How far a smoke column has drifted by the wind at its top, per metre of height. */
export const LEAN = [0.42, 0, 0.18];

const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 aAt, aFrame, aColor, aLook; // place and size | turn, two cells, how far between them | colour, cover | heat, two heat cells, upright (0.5: smoke column, half as wide as tall)
uniform vec3 uSun, uLean;
varying vec2 vUv; varying vec4 vFrame, vColor; varying vec3 vHeat, vLit; varying float vDepth, vSize, vColumn; varying vec3 vWorld;
void main() {
  vec3 toEye = normalize(cameraPosition - aAt.xyz), right, up;
  if (aLook.w > 0.) { up = vec3(0., 1., 0.); right = normalize(cross(up, toEye)) * aLook.w; }
  else {
    vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float c = cos(aFrame.x), s = sin(aFrame.x); right = (r * c + u * s) * (aLook.w < -.5 ? -1. : 1.); up = u * c - r * s;
  }
  if (aLook.w > 0. && aFrame.x < 0.) right *= -1.; // mirrored
  vWorld = aAt.xyz + (right * position.x + up * position.y) * aAt.w; vColumn = aFrame.y > 199. ? 2. : abs(aLook.w - .5) < .1 ? 1. : 0.; vWorld += uLean * (vColumn == 1. ? 1. : 0.) * (position.y + .5) * aAt.w; vec4 mvPosition = viewMatrix * vec4(vWorld, 1.);
  gl_Position = projectionMatrix * mvPosition;
  vUv = vec2(position.x + .5, .5 - position.y); vFrame = aFrame; vColor = aColor; vHeat = aLook.xyz; vDepth = -mvPosition.z; vSize = aAt.w;
  vLit = vec3(dot(uSun, right), dot(uSun, up), dot(uSun, toEye));
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uLight, uCover, uColumn, uColumnCover, uBurst, uBurstCover, tDepth; uniform vec2 uNearFar, uTexel; uniform vec3 uSunColor, uSky, uGround; uniform vec4 uFlash; uniform float uTime;
varying vec2 vUv; varying vec4 vFrame, vColor; varying vec3 vHeat, vLit; varying float vDepth, vSize, vColumn; varying vec3 vWorld;
vec2 tall(float i) { i = floor(i + .5); return (vec2(mod(i, 10.), floor(i / 10.)) + clamp(vUv, .008, .992)) * vec2(.09375, .1875); }
vec2 wide(float i, float size) { i = floor(i - 199.5); return (vec2(mod(i, 6.), floor(i / 6.)) + clamp(vec2(.5, .95) + (vUv - vec2(.5, .95)) * size, .006, .994)) * .1640625; }
vec2 cell(float i) { i = floor(i + .5); return (vec2(mod(i, 12.), floor(i / 12.)) + clamp(vUv, .012, .988)) * (170. / 2048.); }
float cover(float i) { return max(texture2D(uCover, cell(i)).r - .03, 0.) * 1.031; } // packing leaves faint noise in the empty parts
void main() {
  float a = 0., hot = 0.; vec3 col = vec3(0.);
  float soft = 1.;
  #ifdef SOFT
    float z = uNearFar.x * uNearFar.y / (uNearFar.y - (uNearFar.y - uNearFar.x) * texture2D(tDepth, gl_FragCoord.xy * uTexel).x);
    soft = clamp((z - vDepth) / clamp(vSize * .22, .04, 1.2), 0., 1.);
    if (soft <= 0.) discard;
  #endif
  soft *= smoothstep(.25, 1. + min(vSize, 3.) * .5, vDepth); // clears in front of the eye
  if (vColor.a > 0.) {
    vec3 l, tone = vColor.rgb; bool burst = vColumn > 1.5, column = vColumn > .5 && !burst;
    if (burst) { // cover, share of dark soot in the dust, heat
      vec3 b = mix(texture2D(uBurstCover, wide(vFrame.y, vHeat.y)).rgb, texture2D(uBurstCover, wide(vFrame.z, vHeat.z)).rgb, vFrame.w); a = max(b.r - .02, 0.) * 1.02; hot = max(b.b - .04, 0.) * 1.04; tone = mix(tone, vec3(.05, .046, .042), smoothstep(.12, .8, b.g));
    } else if (column) a = mix(texture2D(uColumnCover, tall(vFrame.y)).r, texture2D(uColumnCover, tall(vFrame.z)).r, vFrame.w); else a = mix(cover(vFrame.y), cover(vFrame.z), vFrame.w);
    a *= vColor.a * soft;
    if (a > .002) {
      if (burst) l = mix(texture2D(uBurst, wide(vFrame.y, vHeat.y)).rgb, texture2D(uBurst, wide(vFrame.z, vHeat.z)).rgb, vFrame.w); else if (column) l = mix(texture2D(uColumn, tall(vFrame.y)).rgb, texture2D(uColumn, tall(vFrame.z)).rgb, vFrame.w); else l = mix(texture2D(uLight, cell(vFrame.y)).rgb, texture2D(uLight, cell(vFrame.z)).rgb, vFrame.w); l = l * l * (1.9 - .9 * l) + .08; // deeper folds
      if (burst) l = l * l * (1.5 - .35 * l) + .02;
      float front = .3 + .7 * (l.r + l.g) * .5, thin = 1. - a;
      float sun = l.r * max(vLit.x, 0.) + l.g * max(-vLit.x, 0.) + l.b * max(vLit.y, 0.) + (1. - l.b) * .5 * max(-vLit.y, 0.) + front * max(vLit.z, 0.) + thin * thin * .9 * max(-vLit.z, 0.);
      col = tone * (uSunColor * sun * 1.15 + mix(uGround, uSky, .25 + .75 * l.b) * (.45 + .55 * l.b));
      vec3 near = uFlash.xyz - vWorld; col += tone * vec3(1., .5, .2) * uFlash.w / (2. + dot(near, near));
      if (column) col += vColor.rgb * vec3(1., .36, .09) * vHeat.x * exp(-(1. - vUv.y) * 6.5) * (.35 + .9 * (1. - l.b)); // the flames light it from below
    }
  }
  if (vHeat.x > 0. && vColumn < .5) hot = mix(cover(vHeat.y), cover(vHeat.z), vFrame.w);
  if (a < .003 && hot < .004) discard;
  gl_FragColor = vec4(col, 1.);
  #include <fog_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
  if (hot > 0.) { // glowing gas: deep red at the rim, yellow and nearly white inside
    float k = hot * min(vHeat.x, 1.); vec3 fire = vec3(k * 2.4, k * k * 1.45, k * k * k * k * 1.2) * max(vHeat.x, 1.) * soft;
    #ifdef AIR
      fire *= airClear;
    #endif
    gl_FragColor.rgb += fire; gl_FragColor.a = max(gl_FragColor.a, min(1., k * 1.5) * soft);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Part of the way to grey: smoke shows the light more evenly than leaves or earth do.
function pale(c, k) { const g = c.r * 0.3 + c.g * 0.6 + c.b * 0.1; c.r += (g - c.r) * k; c.g += (g - c.g) * k; c.b += (g - c.b) * k; }

export async function createSprites(ctx) {
  const { THREE } = ctx, own = !!ctx.gfx; // without the realistic graphics there is no extra pass: draw straight into the scene
  const load = async (url) => { const image = new Image(); image.src = url; await image.decode(); const t = new THREE.Texture(image); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const [light, cover, column, columnCover, burst, burstCover] = await Promise.all(['light', 'cover', 'column', 'columnCover', 'burst', 'burstCover'].map((k) => load(pictures[k]))); columnCover.format = THREE.RedFormat;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * FLOATS), FLOATS, 1); buf.setUsage(THREE.DynamicDrawUsage);
  ['aAt', 'aFrame', 'aColor', 'aLook'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); geo.instanceCount = 0;
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uLean: { value: new THREE.Vector3(...LEAN) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uFlash: { value: new THREE.Vector4() }, uNearFar: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() } }]);
  if (own) for (const k of ['airMist', 'airGlow', 'airWarm']) u[k] = THREE.UniformsLib.fog[k];
  Object.assign(u, { uLight: { value: light }, uCover: { value: cover }, uColumn: { value: column }, uColumnCover: { value: columnCover }, uBurst: { value: burst }, uBurstCover: { value: burstCover }, tDepth: { value: null } });
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms: u, defines: own ? { SOFT: 1, AIR: 1 } : {}, fog: true, transparent: true, depthWrite: false, depthTest: !own, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'fx-soft'; mesh.frustumCulled = false; mesh.renderOrder = 10; mesh.raycast = () => {};
  const scene = own ? new THREE.Scene() : ctx.scene; scene.add(mesh);

  const live = [], steady = new Set(), order = [], data = buf.array, eye = new THREE.Vector3(), way = new THREE.Vector3(), dir = new THREE.Vector3(); let time = 0, target = null;

  // Is the sun, or the sky, blocked here? One answer for a whole explosion or fire.
  function lit(p) {
    const env = ctx.environment, from = way.copy(p); from.y += 1.2; const sun = env?.sunDir, map = ctx.map;
    if (!sun || !map?.raycast) return { sun: 1, sky: 1 };
    const roof = map.raycast(from, dir.set(0, 1, 0), 12) ? 0.35 : 1; return { sun: map.raycast(from, sun, 70) ? 0.12 : 1, sky: roof };
  }

  const shadeOf = (s) => 0.35 + 0.65 * Math.max(s.sun, s.sky * 0.5);
  function writeSteady(s, o) {
    const column = s.reel === 'column', [first, frames] = column ? [0, COLUMN] : REEL[s.reel], at = s.at % frames, k = Math.floor(at), a = s.show * s.power, one = first + k, two = first + ((k + 1) % frames), shade = shadeOf(s);
    data[o] = s.px; data[o + 1] = s.py; data[o + 2] = s.pz; data[o + 3] = s.size; data[o + 4] = s.turn; data[o + 5] = one; data[o + 6] = two; data[o + 7] = at - k;
    for (let i = 0; i < 3; i++) data[o + 8 + i] = s.color[i] * shade; data[o + 11] = column ? s.alpha * a : 0; data[o + 12] = s.heat * a; data[o + 13] = one; data[o + 14] = two; data[o + 15] = column ? 0.5 : 1;
    return o + FLOATS;
  }

  return {
    lit, live, steady,
    /** reel: name in REEL. heat: brightness of the glow. upright: stands on the ground, never turned. speed: how much of the reel is played in one life. */
    spawn(reel, x, y, z, { vx = 0, vy = 0, vz = 0, life, size0, size1, color = [0, 0, 0], alpha = 1, heat = 0, drag = 0, rise = 0, upright = false, spin = 0, delay = 0, from = 0, to = 1, light: l = null, fadeIn = 0.04, hold = 0.35, grow = 3, back = 0, wind = 1, wide = 1 }) {
      if (live.length >= MAX) live.shift();
      live.push({ reel, x, y, z, vx, vy, vz, life, size0, size1, color, alpha, heat, drag, rise, upright, spin, born: time + delay, from, to, fadeIn, hold, grow, back, wind, wide, sun: l?.sun ?? 1, sky: l?.sky ?? 1, turn: upright ? (Math.random() < 0.5 ? -1 : 1) : Math.random() * 6.283, flip: Math.random() < 0.5 ? -1 : 0, kind: reel === 'puff' ? (Math.random() * PUFFS) | 0 : 0 });
    },
    /** Flames ('fire') or a smoke column ('column') that burn on in a loop until stop(). Move them by changing x, y, z. rate: pictures a second. */
    burn(reel, { x, y, z, size, color = [0, 0, 0], alpha = 1, heat = 0, rate = 20, back = 0, light: l = null }) {
      const s = { reel, steady: true, x, y, z, size, full: size, color, alpha, heat, rate, back, power: 0, ending: false, turn: Math.random() < 0.5 ? -1 : 1, at: Math.random() * COLUMN, sun: l?.sun ?? 1, sky: l?.sky ?? 1, stop() { s.ending = true; } };
      steady.add(s); return s;
    },
    flash(p, strength) { u.uFlash.value.set(p.x, p.y, p.z, strength); },
    update(dt) {
      time += dt; u.uTime.value = time; u.uFlash.value.w *= Math.exp(-dt * 14);
      let n = 0; for (const s of live) if (time < s.born + s.life) live[n++] = s; live.length = n;
      for (const s of steady) { s.power = Math.max(0, Math.min(1, s.power + (s.ending ? -dt / 2.5 : dt / (s.reel === 'fire' ? 0.8 : 3)))); s.at += dt * s.rate; if (s.ending && !s.power) steady.delete(s); }
      if (!n && !steady.size) { geo.instanceCount = 0; return; }
      const cam = ctx.camera; eye.setFromMatrixPosition(cam.matrixWorld); way.set(0, 0, -1).transformDirection(cam.matrixWorld);
      order.length = 0;
      for (const s of live) {
        const age = time - s.born; if (age < 0) continue;
        const t = age / s.life, e = s.drag > 0.001 ? (1 - Math.exp(-s.drag * age)) / s.drag : age, blow = (0.55 * age * age) / (age + 1.5);
        s.px = s.x + s.vx * e + 0.8 * blow * s.wind; s.py = s.y + s.vy * e + s.rise * age; s.pz = s.z + s.vz * e + 0.35 * blow * s.wind; s.t = t;
        s.size = s.size0 + (s.size1 - s.size0) * (1 - (1 - t) ** s.grow); if (s.upright) s.py += s.size * 0.42;
        s.depth = (s.px - eye.x) * way.x + (s.py - eye.y) * way.y + (s.pz - eye.z) * way.z + s.back;
        if (s.depth < -s.size * 0.5) continue;
        order.push(s);
      }
      for (const s of steady) {
        const grown = 0.35 + 0.65 * s.power * (2 - s.power); s.size = s.full * grown; s.px = s.x; s.py = s.y + s.size * 0.5; s.pz = s.z;
        s.depth = (s.px - eye.x) * way.x + (s.py - eye.y) * way.y + (s.pz - eye.z) * way.z + s.back; if (s.depth > -s.size * 0.5) order.push(s);
      }
      // Nearest first to share out the screen, then drawn from far to near.
      order.sort((a, b) => a.depth - b.depth);
      const f = cam.projectionMatrix.elements[5], budget = FILL[ctx.settings?.quality] ?? FILL.high; let used = 0, count = 0;
      for (const s of order) {
        const column = s.reel === 'column', far = 1 / Math.max(s.depth, 0.5), h = s.size * f * far * 0.5, w = (h / cam.aspect) * (column ? 0.6 : 1); // half its height and width, where the screen reaches from -1 to 1
        way.set(s.px + (column ? LEAN[0] * s.size * 0.5 : 0) - eye.x, s.py - eye.y, s.pz + (column ? LEAN[2] * s.size * 0.5 : 0) - eye.z); const m = cam.matrixWorld.elements, x = (way.x * m[0] + way.y * m[1] + way.z * m[2]) * (f / cam.aspect) * far, y = (way.x * m[4] + way.y * m[5] + way.z * m[6]) * f * far;
        const part = (Math.max(0, Math.min(1, x + w) - Math.max(-1, x - w)) * Math.max(0, Math.min(1, y + h) - Math.max(-1, y - h))) / 4; s.show = 0; if (!part) continue; used += part;
        s.show = used < budget ? 1 : Math.max(0, 1 - (used - budget) * 0.5); if (s.show > 0) count++; else s.show = 0;
      }
      let o = 0;
      for (let i = order.length - 1; i >= 0; i--) {
        const s = order[i]; if (!s.show) continue; if (s.steady) { o = writeSteady(s, o); continue; } const [first, frames] = REEL[s.reel], t = s.t, at = Math.min(frames - 1.001, (s.from + (s.to - s.from) * t ** PACE[s.reel]) * (frames - 1)), k = Math.floor(at), base = first + s.kind * 16 + k;
        const a = s.show * Math.min(1, t / s.fadeIn) * (t < s.hold ? 1 : 1 - ((t - s.hold) / (1 - s.hold)) ** 1.5), flame = s.reel === 'fire';
        data[o] = s.px; data[o + 1] = s.py; data[o + 2] = s.pz; data[o + 3] = s.size;
        data[o + 4] = s.turn + (s.upright ? 0 : s.spin * (time - s.born)); data[o + 5] = base; data[o + 6] = base + 1; data[o + 7] = at - k;
        const shade = shadeOf(s); data[o + 8] = s.color[0] * shade; data[o + 9] = s.color[1] * shade; data[o + 10] = s.color[2] * shade; data[o + 11] = flame ? 0 : s.alpha * a;
        const glow = flame ? s.heat * a : s.heat * s.show, hot = base;
        data[o + 12] = glow; data[o + 13] = hot; data[o + 14] = hot + 1;
        if (s.reel === 'burst') { const g = pictures.burstGrowth[k]; data[o + 13] = g ** (k - at); data[o + 14] = g ** (1 - at + k); } // both pictures at the size between them, or the fast growth shows double edges
        data[o + 15] = s.upright ? s.wide : s.flip;
        o += FLOATS;
      }
      geo.instanceCount = count; buf.clearUpdateRanges(); buf.addUpdateRange(0, o); buf.needsUpdate = true;
    },
    // Called by post.js between the world and the final picture. Returns the picture of the smoke, or null when there is none.
    draw(world, nearFar) {
      if (!own || !geo.instanceCount) return null;
      const { renderer, environment: env } = ctx, w = Math.max(1, world.width >> 1), h = Math.max(1, world.height >> 1);
      if (!target) target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); else if (target.width !== w || target.height !== h) target.setSize(w, h);
      scene.fog = ctx.scene.fog; u.tDepth.value = world.depthTexture; u.uNearFar.value.copy(nearFar); u.uTexel.value.set(1 / w, 1 / h); this.tint(env);
      const alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target); renderer.setClearAlpha(0); renderer.clear(); renderer.render(scene, ctx.camera); renderer.setClearAlpha(alpha); renderer.shadowMap.autoUpdate = auto;
      return target.texture;
    },
    tint(env = ctx.environment) {
      if (!env?.sun) return; u.uSun.value.copy(env.sunDir); u.uSunColor.value.copy(env.sun.color).multiplyScalar(env.sun.intensity * 0.36); pale(u.uSunColor.value, 0.45);
      const hemi = (this.hemi ||= ctx.scene.children.find((o) => o.isHemisphereLight)); if (hemi) { u.uSky.value.copy(hemi.color).multiplyScalar(hemi.intensity * 0.75); pale(u.uSky.value, 0.75); u.uGround.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity * 0.5); }
    },
    reset() { live.length = 0; steady.clear(); geo.instanceCount = 0; u.uFlash.value.w = 0; },
  };
}
