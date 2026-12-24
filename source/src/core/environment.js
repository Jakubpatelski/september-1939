// Early-morning September light: low sun, haze, broken cloud, smoke on the horizon.
// The sky is drawn once into a cube map, so it costs nothing per frame.
// A battlefield can bring its own light: map.mood, any of the keys of MORNING.
// photo: which sky picture. columns: smoke columns on the horizon. mist: [thickness, ground level, height]. glow: haze towards the sun.
const MORNING = {
  sun: [0.80, 0.29, 0.40], haze: 0xc2bcb0, fog: 0.0038, sunColor: 0xffdfb8, sunLight: 5, photo: 'sky',
  sky: 0xb4c6e0, ground: 0x7a6440, skyLight: 0.85, reflect: 0.85, // light from above and below
  tint: [1, 1, 1], relief: 0, smoke: 0, // colour over the sky, and how much of it is hidden by smoke, 0 to 1
  columns: 1, mist: null, glow: 0.8, cloudShadow: 0.45, rays: 1, exposure: 1.15,
  motes: { count: 260, colour: 0xffe2b0, bright: 2, size: 0.012, wind: 0.25, fall: 0.02, shine: 1 }, birds: { count: 14, colour: 0x1c1b1a, high: 34, size: 0.75 }, // see gfx/life.js
};
// What `night` in a mood changes; a battle can give its own values there, as in `night: { sunLight: 1.2 }`.
// The moon stands where the sun of the day will be, so the measured light fits both and night can turn into morning (see turn).
const NIGHT = {
  haze: 0x1a2430, sunColor: 0xa9c2ee, sunLight: 1.35, sky: 0x54709f, ground: 0x1a1e26, skyLight: 0.5, reflect: 1, smoke: 0, columns: 0.8, glow: 0.35, cloudShadow: 0.25, rays: 0, exposure: 1.25,
  eye: [0.095, 6],
};
// How high the sun stands in each sky picture, in degrees. The picture is bent so that it stands where the light of the battle comes from.
const PHOTO_SUN = { sky: 17, skyMist: 14 };
const EYE = [0.17, 3]; // how bright the eye wants the picture, and how far it goes to get it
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
    uniforms: { sun: { value: sunDir }, haze: { value: haze }, photo: { value: null }, columns: { value: 1 }, tint: { value: tint }, murk: smoke, night: { value: 0 }, air: { value: new THREE.Vector4() }, photoSun: { value: 0 }, relief: { value: 0 } },
    defines: ctx.gfx ? { PHOTO: 1 } : {},
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      varying vec3 d; uniform vec3 sun; uniform vec3 haze; uniform sampler2D photo; uniform vec3 tint; uniform float murk, columns, night, photoSun, relief; uniform vec4 air;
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
        float turn = fract((atan(v.z, v.x) - atan(sun.z, sun.x)) / 6.28318 + .5), high = asin(h) / 1.5708;
        if (photoSun > 0.) { // bend the picture to the height of this sun, but keep the sun and the clouds around it round
          float own = asin(sun.y) / 1.5708, bent = high < own ? high * photoSun / own : photoSun + (high - own) * (1. - photoSun) / (1. - own), side = abs(turn - .5) * 2.;
          vec2 near = vec2(.5 + (turn - .5) * cos(own * 1.5708) / cos(photoSun * 1.5708), max(photoSun + high - own, high * photoSun / own)); float k = smoothstep(.55, .12, acos(clamp(dot(v, sun), -1., 1.)));
          bent = mix(high, bent, smoothstep(.95, .3, side)); // only on the side of the sun, and there as much wider as it gets higher
          turn = .5 + (turn - .5) * mix(1., min(1., photoSun / own), (1. - side) * (1. - side));
          turn = mix(turn, near.x, k); high = mix(bent, near.y, k);
        }
        col = textureLod(photo, vec2(turn, high), 0.).rgb * 6. * .85;
        col *= mix(1., .62 + .62 * smoothstep(.25, .75, n + (n - m) * 1.6), relief * smoothstep(.02, .3, h)); // shape in a closed layer of cloud
        #endif
        col *= tint;
        float bank = fbm(v.xz / (h + .3) * .9 + 9.);
        col = mix(col, haze * (.55 + bank * .7), murk * smoothstep(.1, .75, bank + .25 - h * .25));
        if (night > 0.) {
          vec3 dark = mix(vec3(.046,.059,.080), vec3(.011,.017,.031), pow(h,.45)); vec2 a2 = abs(v.y) > .7 ? v.xz / v.y : vec2(atan(v.z, v.x) * 1.2, v.y * 1.4);
          for (int i=0;i<2;i++) { vec2 q = a2 * (i == 0 ? 70. : 150.), cell = floor(q); float r = hash(cell + float(i) * 17.); vec2 f = fract(q) - .5 - (vec2(hash(cell + 3.), hash(cell + 9.)) - .5) * .6;
            dark += mix(vec3(.75,.85,1.), vec3(1.,.9,.75), hash(cell + 5.)) * step(i == 0 ? .986 : .982, r) * smoothstep(i == 0 ? .11 : .2, .0, length(f)) * (i == 0 ? .5 : .13) * (.15 + 1.5 * pow(hash(cell + 21.), 5.)) * smoothstep(.05, .45, h); }
          float cover = smoothstep(.42, .74, n), near = pow(s, 6.), rim = pow(s, 60.);
          dark = mix(dark, vec3(.016,.022,.034) + vec3(.10,.13,.17) * (near * .5 + rim) * (.4 + clamp(.5 + (n-m)*3., 0., 1.)), cover * .92 * smoothstep(0., .14, h));
          dark += vec3(.20,.25,.33) * (pow(s, 30.) * .12 + pow(s, 400.) * .5);
          float disc = smoothstep(.99955, .99972, s); dark = mix(dark, vec3(1.5,1.55,1.5) * (.72 + .4 * noise(v.xy * 90. + 4.)), disc * (1. - cover * .75));
          col = mix(col, dark, night);
        }
        // The same air as in gfx/air.js, so that far woods and the sky behind them belong together.
        vec3 far = haze * (mix(vec3(.88,.94,1.02), vec3(1.), .5 + .5 * dot(v, sun)) + air.rgb * (pow(s,5.)*.7 + pow(s,40.)*.9) * air.w);
        col = mix(col, far, exp(-h*11.));
        float a = atan(v.x, v.z);
        float smoke = 0.;
        for (int i=0;i<4;i++){ float k=float(i); float c0 = -.75 + k*.47 + .13*sin(k*5.);
          float w = .018 + h*.22; float x = a - c0 - h*.7 - (fbm(vec2(h*16.-k*4.,k*9.))-.5)*.14;
          smoke += exp(-x*x/(w*w)) * smoothstep(.42,.05,h) * smoothstep(-.02,.03,v.y); }
        col = mix(col, vec3(.17,.155,.14) * mix(1., .09, night), clamp(smoke,0.,1.)*(.55 + murk*.35)*columns);
        col += vec3(1.,.88,.68)*(smoothstep(.99985,.99994,s)*26. + smoothstep(.996,1.,s)*1.2)*(1.-night)*(1.-c*.6)*(1.-murk*.7);
        #ifdef PHOTO
        col *= 1. + (hash(gl_FragCoord.xy + v.xy * 91.) - .5) * .02; // hides steps in the smooth sky
        #endif
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMat);
  const skyScene = new THREE.Scene();
  skyScene.add(sky);
  const newCube = (size = 1024, more) => new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false, ...more }), cube = newCube();
  const eye = new THREE.CubeCamera(0.1, 50, cube);
  scene.background = cube.texture;

  // For a night that ends, the sky of the night and that of the day are drawn once when the battle starts. While it gets light
  // the two are only blended, and so are their reflections, because drawing the clouds again would make the game stutter.
  let pair = null;
  const mix = { value: 0 }, blend = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { a: { value: null }, b: { value: null }, k: mix, level: { value: 0 } },
    vertexShader: skyMat.vertexShader, fragmentShader: 'varying vec3 d; uniform samplerCube a, b; uniform float k, level; void main() { gl_FragColor = vec4(mix(textureLod(a, d, level).rgb, textureLod(b, d, level).rgb, k), 1.); }',
  }), blendScene = new THREE.Scene().add(new THREE.Mesh(sky.geometry, blend));
  function drawSky(target) { eye.renderTarget = target; eye.update(renderer, skyScene); }
  function mirror(target) { pmrem ||= new THREE.PMREMGenerator(renderer); return pmrem.fromCubemap(target.texture); }
  function dropPair() { if (pair) for (const t of Object.values(pair)) t.dispose(); pair = null; }
  function drawPair({ day, night }) {
    dropPair(); pair = {}; const small = newCube(512); // enough for reflections, and saves memory
    for (const [name, look, k] of [['day', day, 0], ['night', night, 1]]) { dress(look, k); drawSky(pair[name] = newCube()); drawSky(small); pair[`${name}Light`] = mirror(small); }
    small.dispose();
    const { width, texture } = pair.dayLight; // the blended one is laid out like three's own: one level for each roughness
    pair.light = newCube(width, { minFilter: texture.minFilter, colorSpace: texture.colorSpace, depthBuffer: false });
    pair.light.texture.mipmaps = texture.mipmaps.map((m) => ({ ...m })); pair.light.texture.isPMREMTexture = true;
  }
  function blendPart(day, night, to, level, size) {
    blend.uniforms.a.value = day.texture; blend.uniforms.b.value = night.texture; blend.uniforms.level.value = level;
    to.viewport.set(0, 0, size, size); eye.renderTarget = to; eye.activeMipmapLevel = level; eye.update(renderer, blendScene); eye.activeMipmapLevel = 0; to.viewport.set(0, 0, to.width, to.width);
  }
  function blendPair(k) {
    mix.value = k; blendPart(pair.day, pair.night, cube, 0, cube.width);
    pair.light.texture.mipmaps.forEach((m, level) => blendPart(pair.dayLight, pair.nightLight, pair.light, level, m.width));
  }
  function dress(look, k) { haze.set(look.haze); tint.setRGB(...look.tint); smoke.value = look.smoke; skyMat.uniforms.columns.value = look.columns; skyMat.uniforms.night.value = k; skyMat.uniforms.relief.value = look.relief || 0;
    c1.set(look.sunColor); skyMat.uniforms.air.value.set(c1.r, c1.g * 0.85, c1.b * 0.6, look.glow); skyMat.uniforms.photoSun.value = (PHOTO_SUN[look.photo] || 0) / 90; }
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
  let mood = null, reflections = null, pmrem = null;
  const base = new THREE.Vector3(), c1 = new THREE.Color(), c2 = new THREE.Color(), shine = new THREE.Color(), bounce = new THREE.Color();

  const api = { rays: 1, night: 0, eye: EYE }, life = ctx.gfx?.life();

  // Sets the light of a battle. Does nothing when it is already right.
  function setMood(own) {
    if (mood && mood.own === own) return;
    const day = { ...MORNING, eye: EYE, ...own };
    mood = { ...day, own, day, night: own?.night ? { ...day, ...NIGHT, fog: day.fog * 1.15, ...own.night } : null };
    api.mood = mood; base.fromArray(mood.sun).normalize(); sunDir.copy(base);
    skyMat.uniforms.photo.value = ctx.gfx ? ctx.gfx.sky(mood.photo) : null;
    turn(mood.night ? 1 : 0, true);
    if (ctx.gfx) { ctx.gfx.setAir(mood, base); life.set(mood, base); }
  }
  // 1 is night, 0 is day, for battles with `night` in their mood. Changes only when there is enough to see.
  let drawn = -1;
  function turn(k, now) {
    if (!mood.night) k = 0;
    if (!now && Math.abs(k - drawn) < 0.04 && (k > 0 && k < 1 || k === drawn)) return;
    drawn = k;
    k = 1 - (1 - k) ** 3; // daylight is so much stronger than the night that it has to come in slowly
    const { day, night } = mood;
    if (night) for (const key of ['haze', 'sunColor', 'sky', 'ground']) mood[key] = c1.set(day[key]).lerp(c2.set(night[key]), k).getHex();
    if (night) for (const key of ['fog', 'sunLight', 'skyLight', 'reflect', 'smoke', 'columns', 'glow', 'cloudShadow', 'rays', 'exposure']) mood[key] = day[key] + (night[key] - day[key]) * k;
    if (night) mood.eye = day.eye.map((v, i) => v + (night.eye[i] - v) * k);
    if (now || !night) {
      const live = sunDir.clone(); sunDir.copy(base); // a burning flare may have turned it
      reflections?.dispose(); reflections = null;
      if (night) drawPair(mood); else { dropPair(); dress(mood, 0); drawSky(cube); reflections = mirror(cube); }
      sunDir.copy(live);
    }
    if (pair) blendPair(k);
    scene.environment = (pair ? pair.light : reflections).texture;
    scene.environmentIntensity = mood.reflect * (ctx.gfx ? 1 : 0.65);
    scene.fog.color.set(mood.haze); scene.fog.density = mood.fog;
    hemi.color.set(mood.sky); hemi.groundColor.set(mood.ground);
    api.rays = mood.rays; api.eye = mood.eye; api.night = k;
    expose();
    if (ctx.gfx) ctx.gfx.tintLight(ctx.map, ...shades(), 0.32 + 0.5 * k); // rooms keep more light at night, or nobody finds the door
    if (ctx.gfx && !now) ctx.gfx.setAir(mood, base);
    relight(); backdrop();
  }
  // Hills painted on the horizon take no light, so they fade with the haze they were painted for.
  function backdrop() {
    c1.set(mood.haze); c2.set(mood.day.haze); const r = c1.r / c2.r, g = c1.g / c2.g, b = c1.b / c2.b;
    ctx.map?.root?.traverse((o) => { const m = o.material; if (!m?.isMeshBasicMaterial || m.transparent || !m.vertexColors) return; m.userData.day ||= m.color.clone(); m.color.copy(m.userData.day); m.color.r *= r; m.color.g *= g; m.color.b *= b; });
  }
  // Light thrown back by sunlit ground, and the sunlight itself.
  function shades() { shine.set(mood.sunColor).multiplyScalar(mood.sunLight); bounce.copy(shine).multiply(c1.setRGB(0.341, 0.3025, 0.231)); return [bounce, shine]; }
  // A flare burns instead of the moon: { position, colour, power }, or null. Its light and its shadows use the one sun light.
  let flare = null;
  function setFlare(f) { if (!f && !flare) return; flare = f; relight(); }
  function relight() {
    const lift = flare ? flare.power / 60 : 0;
    if (flare) { sun.color.set(flare.colour); sun.intensity = flare.power; } else { sun.color.set(mood.sunColor); sun.intensity = mood.sunLight; sunDir.copy(base); }
    hemi.intensity = (mood.skyLight + lift) * (ctx.gfx ? 1 : 0.73);
    aim();
  }
  function aim() { right.set(0, 1, 0).cross(sunDir).normalize(); up.crossVectors(sunDir, right).normalize(); }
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
      lit = { map: ctx.map, mood }; guardLight(() => ctx.gfx.lightFor(ctx.map, base.clone(), ...shades()));
    }
    if (ctx.gfx) guardLight(() => ctx.gfx.lightStep(dt, stepped));
    const cam = ctx.camera;
    cam.getWorldDirection(focus);
    focus.y = 0;
    if (focus.lengthSq() > 1e-6) focus.normalize();
    focus.multiplyScalar(q.range * 0.5).add(cam.position);
    focus.y = 0;
    if (flare) { sunDir.copy(flare.position).sub(focus).normalize(); aim(); }
    const texel = (q.range * 2) / q.shadow;
    const a = focus.dot(right), b = focus.dot(up);
    focus.addScaledVector(right, Math.round(a / texel) * texel - a).addScaledVector(up, Math.round(b / texel) * texel - b);
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(sunDir, 130);
  }
  return Object.assign(api, { update, watch, setMood, turn, setFlare, sun, sunDir });
}
