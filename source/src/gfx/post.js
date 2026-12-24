// Draws the scene into a texture and adds what a camera would see: darker corners, glow, haze towards the sun, and film grading.
// Quality "low" keeps the grading and the eye that gets used to the dark, and skips the rest.
import * as THREE from 'three';

const LEVELS = { high: { samples: 4, ao: 8, rays: 28, glow: true }, medium: { samples: 4, ao: 6, rays: 16, glow: true }, low: { samples: 2, ao: 0, rays: 0 } };
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const VIEW = `
  uniform sampler2D tDepth; uniform vec2 uProj; uniform vec2 uNearFar;
  float viewZ(float d) { return uNearFar.x * uNearFar.y / ((uNearFar.y - uNearFar.x) * d - uNearFar.y); }
  vec3 viewPos(vec2 uv) { float z = viewZ(texture2D(tDepth, uv).x); return vec3((uv * 2. - 1.) / uProj * -z, z); }`;

export function createPost(ctx, env) {
  const { renderer, scene, camera } = ctx;
  const size = new THREE.Vector2(), sunView = new THREE.Vector3();
  const quad = new THREE.Mesh(new THREE.BufferGeometry(), null), quadCam = new THREE.Camera();
  quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  quad.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  quad.frustumCulled = false;

  const shared = { tDepth: { value: null }, uProj: { value: new THREE.Vector2() }, uNearFar: { value: new THREE.Vector2() } };
  const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, uniforms: { ...shared, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false, ...extra,
  });

  // Red: corners. Green: small shadows towards the sun that the shadow map is too coarse for, 0.1 to 0.6 m long.
  const ao = pass(`${VIEW} uniform vec3 uSunView;
    void main() {
      vec3 p = viewPos(vUv);
      if (p.z < -70.) { gl_FragColor = vec4(1.); return; }
      vec3 n = normalize(cross(dFdx(p), dFdy(p))), p0 = p;
      p += n * .012 * max(1., -p.z * .25);
      float radius = clamp(-p.z * .12, .25, 1.5), dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), a = 6.2832 * dither;
      float hit = 0.;
      for (int i = 0; i < COUNT; i++) {
        float t = (float(i) + .5) / float(COUNT), r = radius * t * t + .02; a += 2.39996;
        vec3 q = viewPos(vUv + vec2(cos(a), sin(a)) * r * uProj / -p.z * .5) - p;
        float l = length(q);
        hit += max(dot(q / max(l, 1e-4), n) - .12, 0.) * smoothstep(radius * 1.6, radius * .5, l);
      }
      float v = clamp(1. - hit * 2.3 / float(COUNT), 0., 1.);
      float dark = 0., reach = clamp(-p0.z * .05, .12, .6);
      if (dot(n, uSunView) > .05 && p0.z > -45.) for (int i = 0; i < 6; i++) {
        float t = (float(i) + .3 + .7 * dither) / 6.; vec3 q = p0 + n * .006 * max(1., -p0.z * .4) + uSunView * reach * t; if (q.z > -.05) break;
        float over = viewZ(texture2D(tDepth, q.xy * uProj / -q.z * .5 + .5).x) - q.z;
        if (over > .004 * -p0.z + .01 && over < reach * .6 + .05) { dark = 1. - t * t * .7; break; }
      }
      gl_FragColor = vec4(mix(v * v, 1., smoothstep(45., 70., -p.z)), 1. - dark * smoothstep(45., 25., -p0.z), 0., 1.);
    }`, { uSunView: { value: sunView } }, { defines: { COUNT: 8 } });
  const aoBlur = pass(`${VIEW} uniform sampler2D tMap; uniform vec2 uTexel;
    void main() {
      float z = viewZ(texture2D(tDepth, vUv).x), w = 0.; vec2 sum = vec2(0.);
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
        vec2 uv = vUv + vec2(x, y) * uTexel;
        float k = exp(-abs(viewZ(texture2D(tDepth, uv).x) - z) * 12. / max(1., -z * .3)) + 1e-4;
        sum += texture2D(tMap, uv).rg * k; w += k;
      }
      gl_FragColor = vec4(sum / w, 0., 1.);
    }`, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const bright = pass(`uniform sampler2D tMap, tGun, tSoft; uniform float uGun, uSoft; uniform vec2 uTexel;
    void main() {
      vec3 c = vec3(0.);
      for (int i = 0; i < 4; i++) {
        vec2 uv = vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * uTexel; vec4 g = texture2D(tGun, uv) * uGun, m = texture2D(tSoft, uv) * uSoft;
        vec3 s = clamp((texture2D(tMap, uv).rgb * (1. - m.a) + m.rgb) * (1. - min(g.a, 1.)) + g.rgb, 0., 12.); float l = max(s.r, max(s.g, s.b));
        c += s * smoothstep(1.1, 2.6, l) / (1. + l * .25);
      }
      gl_FragColor = vec4(c * .25, 1.);
    }`, { tMap: { value: null }, tGun: { value: null }, uGun: { value: 0 }, tSoft: { value: null }, uSoft: { value: 0 }, uTexel: { value: new THREE.Vector2() } });
  const down = pass(`uniform sampler2D tMap; uniform vec2 uTexel;
    void main() {
      vec3 c = texture2D(tMap, vUv).rgb * 4.;
      for (int i = 0; i < 4; i++) c += texture2D(tMap, vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * uTexel).rgb;
      gl_FragColor = vec4(c / 8., 1.);
    }`, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const up = pass(`uniform sampler2D tMap, tFine; uniform vec2 uTexel;
    void main() {
      vec3 c = vec3(0.);
      for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1) * 2. - 1.; c += texture2D(tMap, vUv + d * uTexel).rgb * 2. + texture2D(tMap, vUv + (i < 2 ? vec2(d.x, 0.) : vec2(0., d.x)) * 2. * uTexel).rgb; }
      gl_FragColor = vec4(texture2D(tFine, vUv).rgb + c / 12., 1.);
    }`, { tMap: { value: null }, tFine: { value: null }, uTexel: { value: new THREE.Vector2() } });
  // How bright the picture is on average, one pixel, following slowly like an eye. The middle counts most.
  const eye = pass(`uniform sampler2D tMap, tOld; uniform float uBlend;
    void main() {
      float s = 0., w = 0.;
      for (int y = 0; y < 9; y++) for (int x = 0; x < 12; x++) {
        vec2 q = (vec2(x, y) + .5) / vec2(12., 9.), c = q * 2. - 1.; float k = exp(-dot(c, c) * .8) * (q.y > .62 ? .35 : 1.);
        s += log(clamp(dot(texture2D(tMap, q).rgb, vec3(.3, .6, .1)), .004, 4.)) * k; w += k;
      }
      gl_FragColor = vec4(mix(texture2D(tOld, vec2(.5)).r, s / w, uBlend), 0., 0., 1.);
    }`, { tMap: { value: null }, tOld: { value: null }, uBlend: { value: 1 } });
  const rays = pass(`${VIEW} uniform vec3 uSun;
    void main() {
      vec2 d = (uSun.xy - vUv) / float(COUNT) * .8, uv = vUv + d * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); float s = 0.;
      for (int i = 0; i < COUNT; i++) { s += step(.99999, texture2D(tDepth, uv).x) * (1. - float(i) / float(COUNT)); uv += d; }
      gl_FragColor = vec4(s * 2. / float(COUNT) * uSun.z);
    }`, { uSun: { value: new THREE.Vector3() } }, { defines: { COUNT: 28 } });
  const final = pass(`${VIEW}
    uniform sampler2D tMap, tAo, tBloom, tRays, tGun, tEye, tSoft; uniform vec2 uEye; uniform float uGun, uSoft, uNight, uContact; uniform vec3 uSunView, uSun; uniform vec3 uSunTone; uniform float uTime; uniform vec2 uTexel;
    void main() {
      vec3 c = texture2D(tMap, vUv).rgb, p = viewPos(vUv), v = normalize(p);
      vec3 near = texture2D(tMap, vUv + vec2(uTexel.x, 0.)).rgb + texture2D(tMap, vUv - vec2(uTexel.x, 0.)).rgb + texture2D(tMap, vUv + vec2(0., uTexel.y)).rgb + texture2D(tMap, vUv - vec2(0., uTexel.y)).rgb;
      c = max(c + clamp((c - near * .25) * .22, -.06, .06), 0.);
      vec2 shade = texture2D(tAo, vUv).rg; float open = shade.r, l = dot(c, vec3(.3, .6, .1)), mean = exp(texture2D(tEye, vec2(.5)).r);
      c *= mix(vec3(1.), mix(vec3(open), vec3(1.), .25 * smoothstep(.3, 1.2, l)), step(-uNearFar.y * .98, p.z));
      c *= 1. - (1. - shade.g) * uContact * smoothstep(.45, 1.2, l / mean); // only where the sun shines
      float s = max(dot(v, uSunView), 0.);
      c += uSunTone * texture2D(tRays, vUv).r * pow(s, 5.) * .32;
      if (uSoft > 0.) { // smoke and fire from src/fx/sprites.js, half the size: at edges take the neighbour that is as far away as this point
        vec4 smoke = texture2D(tSoft, vUv); vec2 half2 = vec2(textureSize(tSoft, 0)), at = vUv * half2 - .5, base = floor(at); float best = 1e9, worst = 0.; vec4 same = smoke;
        for (int i = 0; i < 4; i++) { vec2 q = (base + vec2(i & 1, i >> 1) + .5) / half2; float off = abs(viewZ(texture2D(tDepth, q).x) - p.z); if (off < best) { best = off; same = texture2D(tSoft, q); } worst = max(worst, off); }
        if (worst > .06 * -p.z + .15) smoke = same;
        c = c * (1. - smoke.a) + smoke.rgb;
      }
      vec4 gun = texture2D(tGun, vUv) * uGun;
      c = c * (1. - min(gun.a, 1.)) + gun.rgb;
      c += texture2D(tBloom, vUv).rgb * .16;
      c *= clamp(pow(uEye.x / mean, .55), .8, uEye.y);
      vec2 corner = vUv - .5; c *= 1. - dot(corner, corner) * .55;
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      vec3 g = gl_FragColor.rgb; float k = dot(g, vec3(.3, .59, .11));
      g = mix(g, g * smoothstep(-.1, .55, g), .5); // deeper shadows
      g = mix(g * vec3(.95, 1., 1.05), g * vec3(1.015, 1.002, .985), smoothstep(.02, .4, k)); // cool in the shade, warm in the light
      g = mix(vec3(dot(g, vec3(.3, .59, .11))), g, 1.06);
      g = mix(g, dot(g, vec3(.22, .6, .18)) * vec3(.80, .97, 1.22), uNight * .52 * smoothstep(.5, .08, k)); // eyes see hardly any colour in the dark
      gl_FragColor.rgb = max(g, 0.);
      #include <colorspace_fragment>
      float n = fract(sin(dot(gl_FragCoord.xy + uTime * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5;
      gl_FragColor.rgb += n * .015;
    }`, {
    tMap: { value: null }, tAo: { value: null }, tBloom: { value: null }, tRays: { value: null }, tGun: { value: null }, tEye: { value: null }, uEye: { value: new THREE.Vector2(0.17, 3) }, uGun: { value: 0 }, tSoft: { value: null }, uSoft: { value: 0 }, uSunView: { value: sunView }, uSun: { value: new THREE.Vector3() },
    uSunTone: { value: new THREE.Color() }, uTime: { value: 0 }, uNight: { value: 0 }, uContact: { value: 0 }, uTexel: { value: new THREE.Vector2() },
  }, { toneMapped: true });

  let level = null, targets = null;
  const target = (w, h, opts = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...opts });
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); white.needsUpdate = black.needsUpdate = true;
  let eyes = [0, 1].map(() => target(1, 1)), seen = 0;
  function dispose() {
    if (!targets) return;
    for (const t of [targets.main, targets.gun, targets.ao, targets.aoBlur, targets.rays, ...targets.down, ...targets.up]) t.dispose();
    targets.main.depthTexture.dispose();
    targets = null;
  }
  function build(w, h) {
    dispose();
    const main = target(w, h, { depthBuffer: true, samples: level.samples });
    main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const byte = { type: THREE.UnsignedByteType, format: THREE.RedFormat }, two = { type: THREE.UnsignedByteType, format: THREE.RGFormat }, steps = [4, 8, 16, 32, 64];
    targets = {
      w, h, main, gun: target(w, h, { depthBuffer: true, samples: level.samples }), ao: target(w / 2, h / 2, two), aoBlur: target(w / 2, h / 2, two), rays: target(w / 4, h / 4, byte),
      down: steps.map((s) => target(w / s, h / s)), up: steps.slice(0, -1).map((s) => target(w / s, h / s)),
    };
  }
  function draw(material, to) {
    quad.material = material;
    renderer.setRenderTarget(to);
    renderer.render(quad, quadCam);
  }
  // The gun hangs off the camera and wipes the depth of the world behind it, which the effects still need.
  // So the world and the gun are drawn into separate textures and put together at the end.
  const hidden = [];
  function hide(list, keep) {
    for (const o of list) if (o.visible && !o.isLight && o !== keep) { o.visible = false; hidden.push(o); }
  }
  function show() { while (hidden.length) hidden.pop().visible = true; }
  function drawWorldAndGun(t) {
    const holding = camera.children.some((o) => o.visible && !o.isLight);
    hide(camera.children);
    renderer.setRenderTarget(t.main);
    renderer.render(scene, camera);
    show();
    if (!holding) return 0;
    const { background } = scene, shadows = renderer.shadowMap.autoUpdate, alpha = renderer.getClearAlpha();
    hide(scene.children, camera);
    scene.background = null;
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(t.gun);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setClearAlpha(alpha);
    renderer.shadowMap.autoUpdate = shadows;
    scene.background = background;
    show();
    return 1;
  }
  const texel = (u, t) => u.uTexel.value.set(1 / t.width, 1 / t.height);

  function render() {
    level = LEVELS[ctx.settings.quality] || LEVELS.high;
    renderer.getDrawingBufferSize(size);
    if (!targets || targets.w !== size.x || targets.h !== size.y || targets.main.samples !== level.samples) build(size.x, size.y);
    if (level.ao && ao.defines.COUNT !== level.ao) {
      ao.defines.COUNT = level.ao; rays.defines.COUNT = level.rays;
      ao.needsUpdate = rays.needsUpdate = true;
    }
    const t = targets, auto = renderer.info.autoReset;
    renderer.info.autoReset = false;
    renderer.info.reset();
    const gun = drawWorldAndGun(t);
    bright.uniforms.tGun.value = final.uniforms.tGun.value = t.gun.texture;
    bright.uniforms.uGun.value = final.uniforms.uGun.value = gun;

    shared.tDepth.value = t.main.depthTexture;
    shared.uProj.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5]);
    shared.uNearFar.value.set(camera.near, camera.far);
    const smoke = ctx.fx?.visuals?.sprites?.draw(t.main, shared.uNearFar.value);
    bright.uniforms.tSoft.value = final.uniforms.tSoft.value = smoke || black; bright.uniforms.uSoft.value = final.uniforms.uSoft.value = smoke ? 1 : 0;
    sunView.copy(env.sunDir).transformDirection(camera.matrixWorldInverse);
    const ahead = THREE.MathUtils.smoothstep(-sunView.z, 0.15, 0.5);
    rays.uniforms.uSun.value.set((sunView.x / -sunView.z) * shared.uProj.value.x * 0.5 + 0.5, (sunView.y / -sunView.z) * shared.uProj.value.y * 0.5 + 0.5, ahead);

    const now = performance.now(), waited = (now - seen) / 1000; seen = now; eyes.reverse();
    eye.uniforms.tMap.value = t.main.texture; eye.uniforms.tOld.value = eyes[1].texture; eye.uniforms.uBlend.value = waited > 0.5 ? 1 : 1 - Math.exp(-waited * 2.2);
    draw(eye, eyes[0]);
    const f = final.uniforms;
    f.tMap.value = t.main.texture; f.tEye.value = eyes[0].texture; f.tAo.value = white; f.tBloom.value = f.tRays.value = black;
    if (level.ao) {
      draw(ao, t.ao);
      aoBlur.uniforms.tMap.value = t.ao.texture; texel(aoBlur.uniforms, t.ao);
      draw(aoBlur, t.aoBlur); f.tAo.value = t.aoBlur.texture;
    }
    if (level.rays && ahead > 0) { draw(rays, t.rays); f.tRays.value = t.rays.texture; }
    if (level.glow) f.tBloom.value = glow(t);
    f.uNight.value = env.night || 0; f.uContact.value = 0.6 * Math.min(1, env.sun.intensity / 4);
    if (env.eye) f.uEye.value.fromArray(env.eye);
    f.uSunTone.value.copy(env.sun.color).multiplyScalar(env.rays ?? 1); f.uTime.value = (f.uTime.value + 0.017) % 7; texel(f, t.main);
    draw(final, null);
    renderer.info.autoReset = auto;
  }
  function glow(t) {
    bright.uniforms.tMap.value = t.main.texture; texel(bright.uniforms, t.main);
    draw(bright, t.down[0]);
    for (let i = 1; i < t.down.length; i++) {
      down.uniforms.tMap.value = t.down[i - 1].texture; texel(down.uniforms, t.down[i - 1]);
      draw(down, t.down[i]);
    }
    let last = t.down.at(-1);
    for (let i = t.up.length - 1; i >= 0; i--) {
      up.uniforms.tMap.value = last.texture; up.uniforms.tFine.value = t.down[i].texture; texel(up.uniforms, last);
      draw(up, t.up[i]);
      last = t.up[i];
    }
    return last.texture;
  }
  return { render };
}
