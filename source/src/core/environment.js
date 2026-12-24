// Early-morning September light: low sun, haze, broken cloud, smoke on the horizon.
// The sky is drawn once into a cube map, so it costs nothing per frame.
// A battlefield can bring its own light: map.mood, any of the keys of MORNING.
// photo: which sky picture. columns: smoke columns on the horizon. mist: [thickness, ground level, height]. glow: haze towards the sun.
const MORNING = {
  sun: [0.80, 0.29, 0.40], haze: 0xc2bcb0, fog: 0.0038, sunColor: 0xffdfb8, sunLight: 5, photo: 'sky',
  sky: 0xb4c6e0, ground: 0x7a6440, skyLight: 0.85, reflect: 0.85, // light from above and below
  tint: [1, 1, 1], smoke: 0, // colour over the sky, and how much of it is hidden by smoke, 0 to 1
  columns: 1, mist: null, glow: 0.8, cloudShadow: 0.45, rays: 1, exposure: 1.15,
  motes: { count: 260, colour: 0xffe2b0, bright: 2, size: 0.012, wind: 0.25, fall: 0.02, shine: 1 }, birds: { count: 14, colour: 0x1c1b1a, high: 34, size: 0.75 }, // see gfx/life.js
};
const QUALITY = {
  high: { ratio: 1.5, shadow: 2048, range: 48 }, // further away gfx/skylight.js draws the shadows of everything that stands still
  medium: { ratio: 1, shadow: 2048, range: 42 },
  low: { ratio: 0.85, shadow: 1024, range: 34 },
};

export function createEnvironment(ctx) {
  const { THREE, scene, renderer } = ctx;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = ctx.gfx ? 1.15 : 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const sunDir = new THREE.Vector3();
  const haze = new THREE.Color(), tint = new THREE.Color(), smoke = { value: 0 };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { sun: { value: sunDir }, haze: { value: haze }, photo: { value: null }, columns: { value: 1 }, tint: { value: tint }, murk: smoke },
    defines: ctx.gfx ? { PHOTO: 1 } : {},
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      varying vec3 d; uniform vec3 sun; uniform vec3 haze; uniform sampler2D photo; uniform vec3 tint; uniform float murk, columns;
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
      void main(){
        vec3 v = normalize(d); float h = max(v.y, 0.);
        float s = max(dot(v, sun), 0.);
        vec3 col = mix(vec3(.44,.53,.62), vec3(.13,.24,.42), pow(h,.6));
        col += vec3(1.,.72,.42) * (pow(s,8.)*.16 + pow(s,64.)*.35);
        vec2 p = v.xz / (h + .14);
        float n = fbm(p*1.1 + 3.7), m = fbm(p*1.1 + 3.7 + sun.xz*.16);
        float c = smoothstep(.44,.74,n);
        vec3 lit = mix(vec3(.40,.41,.44), vec3(1.,.93,.82), clamp(.62 + (n-m)*3.2, 0., 1.));
        lit += vec3(1.,.8,.55)*pow(s,10.)*.35;
        col = mix(col, lit, c*.88*smoothstep(0.,.16,h));
        #ifdef PHOTO
        float turn = fract((atan(v.z, v.x) - atan(sun.z, sun.x)) / 6.28318 + .5);
        col = textureLod(photo, vec2(turn, asin(h) / 1.5708), 0.).rgb * 6. * .85;
        #endif
        col *= tint;
        float bank = fbm(v.xz / (h + .3) * .9 + 9.);
        col = mix(col, haze * (.55 + bank * .7), murk * smoothstep(.1, .75, bank + .25 - h * .25));
        col = mix(col, haze, exp(-h*9.));
        float a = atan(v.x, v.z);
        float smoke = 0.;
        for (int i=0;i<4;i++){ float k=float(i); float c0 = -.75 + k*.47 + .13*sin(k*5.);
          float w = .018 + h*.22; float x = a - c0 - h*.7 - (fbm(vec2(h*16.-k*4.,k*9.))-.5)*.14;
          smoke += exp(-x*x/(w*w)) * smoothstep(.42,.05,h) * smoothstep(-.02,.03,v.y); }
        col = mix(col, vec3(.17,.155,.14), clamp(smoke,0.,1.)*(.55 + murk*.35)*columns);
        col += vec3(1.,.86,.62)*smoothstep(.9993,.9998,s)*9.*(1.-c*.6)*(1.-murk*.7);
        #ifdef PHOTO
        col *= 1. + (hash(gl_FragCoord.xy + v.xy * 91.) - .5) * .02; // hides steps in the smooth sky
        #endif
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMat);
  const skyScene = new THREE.Scene();
  skyScene.add(sky);
  const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: false });
  const eye = new THREE.CubeCamera(0.1, 50, cube);
  scene.background = cube.texture;
  scene.environmentIntensity = 1;
  scene.fog = new THREE.FogExp2(0, 0);

  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun, sun.target);

  // Shadow map axes, used to move it in whole texels so edges do not shimmer.
  const right = new THREE.Vector3(), up = new THREE.Vector3();
  let mood = null, reflections = null;

  const api = { rays: 1 }, life = ctx.gfx?.life();

  // Draws the sky again and sets every light. Does nothing when the light is already right.
  function setMood(own) {
    if (mood && mood.own === own) return;
    mood = { ...MORNING, ...own, own };
    sunDir.fromArray(mood.sun).normalize();
    haze.set(mood.haze); tint.setRGB(...mood.tint); smoke.value = mood.smoke;
    skyMat.uniforms.columns.value = mood.columns;
    if (ctx.gfx) {
      skyMat.uniforms.photo.value = ctx.gfx.sky(mood.photo);
      ctx.gfx.setAir(mood, sunDir);
      life.set(mood, sunDir);
      expose();
      api.rays = mood.rays;
    }
    right.set(0, 1, 0).cross(sunDir).normalize();
    up.crossVectors(sunDir, right).normalize();
    eye.update(renderer, skyScene);
    const pmrem = new THREE.PMREMGenerator(renderer);
    reflections?.dispose();
    reflections = pmrem.fromCubemap(cube.texture);
    pmrem.dispose();
    scene.environment = reflections.texture;
    scene.environmentIntensity = mood.reflect * (ctx.gfx ? 1 : 0.65);
    scene.fog.color.set(mood.haze); scene.fog.density = mood.fog;
    hemi.color.set(mood.sky); hemi.groundColor.set(mood.ground); hemi.intensity = mood.skyLight * (ctx.gfx ? 1 : 0.73);
    sun.color.set(mood.sunColor); sun.intensity = mood.sunLight;
  }
  setMood();
  const focus = new THREE.Vector3();
  let q = QUALITY.high;
  let scale = 1;

  function expose() { if (ctx.gfx) renderer.toneMappingExposure = mood.exposure; }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.ratio) * scale);
    renderer.setSize(innerWidth, innerHeight, false);
    ctx.camera.aspect = innerWidth / innerHeight;
    ctx.camera.updateProjectionMatrix();
  }
  function apply() {
    q = QUALITY[ctx.settings.quality] || QUALITY.high;
    scale = 1;
    expose();
    const c = sun.shadow.camera;
    c.left = c.bottom = -q.range;
    c.right = c.top = q.range;
    c.near = 1;
    c.far = 260;
    c.updateProjectionMatrix();
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    resize();
  }
  addEventListener('resize', resize);
  ctx.events.on('settings:changed', apply);
  apply();

  // Lower the resolution when a machine cannot keep up. On battery a laptop may cap the game at 30 frames a second:
  // then fewer pixels do not help, so after two steps without a gain the old sharpness comes back.
  let slow = 0, mean = 1 / 60, before = null, capped = false;
  function watch(frame) {
    if (document.hidden || frame > 0.5 || ctx.gfx?.measuring) return;
    mean += (frame - mean) * 0.04;
    if (capped) { if (mean > 1 / 45) return; capped = false; before = null; }
    slow = Math.max(0, slow + (frame > 1 / 38 ? frame : -frame * 1.5));
    if (slow <= 4) return;
    slow = 0;
    if (before && before.steps >= 2) {
      if (mean > before.mean * 0.92) { scale = before.scale; before = null; capped = true; resize(); return; }
      before = null;
    }
    if (scale <= 0.55) return;
    before ||= { scale, mean, steps: 0 };
    before.steps++;
    scale -= 0.15; resize();
  }

  let clock = 0, lit = null; const stepped = /[?&]manual\b/.test(globalThis.location?.search || ''); // test scripts want the finished light at once
  function guardLight(measure) { try { measure(); } catch (err) { console.error('[light] not measured, using plain sky light:', err); ctx.gfx.lightFor(null); } }
  function update(dt = 0) {
    ctx.gfx?.airTime(clock += dt);
    life?.update(dt);
    if (ctx.gfx && ctx.map?.root && (lit?.map !== ctx.map || lit.mood !== mood)) { // a new map or a new sun
      lit = { map: ctx.map, mood }; guardLight(() => ctx.gfx.lightFor(ctx.map, sunDir, new THREE.Color(mood.sunColor).multiplyScalar(mood.sunLight * 0.55).multiply(new THREE.Color(0.62, 0.55, 0.42)), new THREE.Color(mood.sunColor).multiplyScalar(mood.sunLight)));
    }
    if (ctx.gfx) guardLight(() => ctx.gfx.lightStep(dt, stepped));
    const cam = ctx.camera;
    cam.getWorldDirection(focus);
    focus.y = 0;
    if (focus.lengthSq() > 1e-6) focus.normalize();
    focus.multiplyScalar(q.range * 0.5).add(cam.position);
    focus.y = 0;
    const texel = (q.range * 2) / q.shadow;
    const a = focus.dot(right), b = focus.dot(up);
    focus.addScaledVector(right, Math.round(a / texel) * texel - a).addScaledVector(up, Math.round(b / texel) * texel - b);
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(sunDir, 130);
  }
  return Object.assign(api, { update, watch, setMood, sun, sunDir });
}
