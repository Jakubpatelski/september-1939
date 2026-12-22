// Early-morning September light: low sun, haze, broken cloud, smoke on the horizon.
// The sky is drawn once into a cube map, so it costs nothing per frame.
const HAZE = 0xb9b4a4;
const QUALITY = {
  high: { ratio: 1.5, shadow: 2048, range: 62 },
  medium: { ratio: 1, shadow: 2048, range: 48 },
  low: { ratio: 0.75, shadow: 1024, range: 34 },
};

export function createEnvironment(ctx) {
  const { THREE, scene, renderer } = ctx;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = ctx.gfx ? 1.15 : 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const sunDir = new THREE.Vector3(0.72, 0.42, 0.32).normalize();
  const haze = new THREE.Color(HAZE);

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { sun: { value: sunDir }, haze: { value: haze }, photo: { value: ctx.gfx?.sky || null } },
    defines: ctx.gfx ? { PHOTO: 1 } : {},
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `
      varying vec3 d; uniform vec3 sun; uniform vec3 haze; uniform sampler2D photo;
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
        col = mix(col, haze, exp(-h*9.));
        float a = atan(v.x, v.z);
        float smoke = 0.;
        for (int i=0;i<4;i++){ float k=float(i); float c0 = -.75 + k*.47 + .13*sin(k*5.);
          float w = .018 + h*.22; float x = a - c0 - h*.7 - (fbm(vec2(h*16.-k*4.,k*9.))-.5)*.14;
          smoke += exp(-x*x/(w*w)) * smoothstep(.42,.05,h) * smoothstep(-.02,.03,v.y); }
        col = mix(col, vec3(.17,.155,.14), clamp(smoke,0.,1.)*.55);
        col += vec3(1.,.86,.62)*smoothstep(.9993,.9998,s)*9.*(1.-c*.6);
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
  new THREE.CubeCamera(0.1, 50, cube).update(renderer, skyScene);
  scene.background = cube.texture;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromCubemap(cube.texture).texture;
  scene.environmentIntensity = ctx.gfx ? 0.85 : 0.55;
  pmrem.dispose();
  sky.geometry.dispose();
  skyMat.dispose();

  scene.fog = new THREE.FogExp2(HAZE, 0.0052);

  const hemi = new THREE.HemisphereLight(0xb8c8d8, 0x6b5a3e, ctx.gfx ? 0.75 : 0.55);
  const sun = new THREE.DirectionalLight(0xffdfb0, 3.4);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun, sun.target);

  // Shadow map axes, used to move it in whole texels so edges do not shimmer.
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), sunDir).normalize();
  const up = new THREE.Vector3().crossVectors(sunDir, right).normalize();
  const focus = new THREE.Vector3();
  let q = QUALITY.high;
  let scale = 1;

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.ratio) * scale);
    renderer.setSize(innerWidth, innerHeight, false);
    ctx.camera.aspect = innerWidth / innerHeight;
    ctx.camera.updateProjectionMatrix();
  }
  function apply() {
    q = QUALITY[ctx.settings.quality] || QUALITY.high;
    scale = 1;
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

  // Lower the resolution when a machine cannot keep up.
  let slow = 0;
  function watch(frame) {
    if (document.hidden || frame > 0.5) return;
    slow = Math.max(0, slow + (frame > 1 / 38 ? frame : -frame * 1.5));
    if (slow > 4 && scale > 0.55) { scale -= 0.15; slow = 0; resize(); }
  }

  function update() {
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
  return { update, watch, sun, sunDir };
}
