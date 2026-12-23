// Light of the sky and of sunlit ground, measured once per battle for the whole map, so that rooms, gateways and woods are
// darker than open fields and get their light from the side where the sky is. Also one shadow picture of everything that
// stands still, for the distance that the moving shadow map does not reach.
import * as THREE from 'three';

const CELL = 1.25, HIGH = 26, DIRECTIONS = 40, WIDE = 1536, FAR_SHADOW = 4096;
// Given to every material by reference. sky: xz = side the light comes from, z of the picture = share of the sky seen, w = light from sunlit ground.
export const light = {
  airSky: { value: null }, airSkyFrom: { value: new THREE.Vector3() }, airSkySize: { value: new THREE.Vector4(1, 1, 1, 0) },
  airSunMap: { value: null }, airSunAt: { value: new THREE.Matrix4() }, airBounce: { value: new THREE.Color() },
};

// Open sky outside the measured box.
const SKY_AT = `
  vec4 airSkyAt(vec3 at) {
    vec3 q = (at - airSkyFrom) * airSkySize.xyz; float inside = smoothstep(.5, .47, max(abs(q.x - .5), abs(q.z - .5))) * smoothstep(1., .92, q.y);
    return mix(vec4(0., 0., 1., 0.), textureLod(airSky, q.xzy, 0.), inside);
  }`;
export const LIGHT_PARS = `
  uniform mediump sampler3D airSky; uniform vec3 airSkyFrom, airBounce;
  #ifdef AIR_CHEAP
  varying vec4 vAirSky;
  #endif
  uniform vec4 airSkySize; uniform highp sampler2DShadow airSunMap; uniform mat4 airSunAt;${SKY_AT}
  float airFarShadow(vec3 at) {
    vec3 q = (airSunAt * vec4(at, 1.)).xyz; if (min(q.x, q.y) < 0. || max(q.x, q.y) > 1.) return 1.;
    #ifdef AIR_CHEAP
    return texture(airSunMap, q);
    #else
    vec2 t = vec2(.9, .5) * ${(1 / FAR_SHADOW).toFixed(7)};
    return (texture(airSunMap, vec3(q.xy + t, q.z)) + texture(airSunMap, vec3(q.xy - t, q.z))) * .5;
    #endif
  }`;
// Beyond the reach of the moving shadow map the still one takes over.
export const LIGHT_SUN = `
  if (airSkySize.w > 0.) { vec2 rim = abs(vDirectionalShadowCoord[ i ].xy - .5); float past = smoothstep(.42, .49, max(rim.x, rim.y));
    if (past > 0.) directLight.color *= mix(1., airFarShadow(geometryPosition * mat3(viewMatrix) + cameraPosition), past); }`;
export const LIGHT_SKY = `
  #if defined(USE_FOG) && defined(RE_IndirectDiffuse)
  if (airSkySize.w > 0.) {
    vec3 airN = geometryNormal * mat3(viewMatrix);
    #ifdef AIR_CHEAP
    vec4 sky4 = vAirSky;
    #else
    vec4 sky4 = airSkyAt(geometryPosition * mat3(viewMatrix) + cameraPosition + airN * .65);
    #endif
    float airUp = sky4.z * .5, airOpen = .5 + .5 * airN.y;
    float airGet = max(sky4.z * .5 + dot(airN, vec3(sky4.x, airUp, sky4.y)), 0.), airLit = mix(.32, 1., pow(clamp((airGet + .22 * sky4.z) / (airOpen + .22), 0., 1.), .85));
    irradiance *= airLit;
    irradiance += airBounce * sky4.w * smoothstep(0., .3, sky4.z) * (.65 - .35 * airN.y);
    #ifdef RE_IndirectSpecular
    radiance *= airLit;
    #endif
  }
  #endif
`;

// Grass and leaves cover the screen many times over, so with the define AIR_CHEAP they read the light once for each corner.
export const cheapLight = (material) => { material.defines.AIR_CHEAP = ''; return material; };
export const CHEAP_PARS = `
  #ifdef AIR_CHEAP
  uniform mediump sampler3D airSky; uniform vec3 airSkyFrom; uniform vec4 airSkySize; varying vec4 vAirSky;${SKY_AT}
  #endif`;
export const CHEAP_VERTEX = `
  #ifdef AIR_CHEAP
  vAirSky = airSkySize.w > 0. ? airSkyAt(mvPosition.xyz * mat3(viewMatrix) + cameraPosition + vec3(0., .5, 0.)) : vec4(0., 0., 1., 0.);
  #endif`;
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

/** root: the map. sun: direction. land: { t, span } heights of the ground. bounce: colour of light thrown back by sunlit ground. */
export function measureLight(renderer, root, half, sun, land, twigs) {
  const began = performance.now();
  root.updateMatrixWorld(true);
  const scene = new THREE.Scene(), plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), leafy = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: twigs, alphaTest: 0.42 });
  const own = [], put = (m, matrix) => { m.matrixAutoUpdate = false; if (matrix) m.matrix.copy(matrix); m.frustumCulled = false; m.matrixWorldNeedsUpdate = true; scene.add(m); };
  (function walk(o) {
    if (o.userData.moves || o.name === 'map-plants' || o.name === 'map-water' || !o.visible && o.isMesh) return;
    if (o.userData.casters) { for (const [wood, leaf, matrices] of o.userData.casters()) for (const [g, mat] of [[wood, plain], [leaf, leafy]]) { const m = new THREE.InstancedMesh(g, mat, matrices.length); matrices.forEach((t, i) => m.setMatrixAt(i, t)); own.push(m); put(m, o.matrixWorld); } return; }
    if (o.isMesh && ![].concat(o.material)[0].transparent) {
      const m = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, plain, 1) : new THREE.Mesh(o.geometry, plain);
      if (o.isInstancedMesh) { m.instanceMatrix = o.instanceMatrix; m.count = o.count; }
      put(m, o.matrixWorld);
    }
    o.children.forEach(walk);
  })(root);

  const old = { target: renderer.getRenderTarget(), auto: renderer.autoClear, shadows: renderer.shadowMap.enabled, tone: renderer.toneMapping };
  renderer.shadowMap.enabled = false; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true;
  const cam = new THREE.OrthographicCamera(), centre = new THREE.Vector3(0, 6, 0), reach = half * 1.45 + 12, depthOf = (size, compare) => {
    const t = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat }); t.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    if (compare) { t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; }
    return t;
  };
  const toMap = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), at = new THREE.Matrix4();
  function look(dir, target, wide) { // draws the map as seen from direction dir
    Object.assign(cam, { left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: reach * 2 + 80 }); cam.up.set(0, 1, 0.001);
    cam.position.copy(centre).addScaledVector(dir, reach + 40); cam.lookAt(centre); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    renderer.setRenderTarget(target); renderer.render(scene, cam);
    return at.copy(toMap).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }

  const bias = (m, metres) => { m.elements[14] -= metres / (cam.far - cam.near); return m; };
  const still = depthOf(FAR_SHADOW, true), sunAt = bias(look(sun, still, half * 1.22 + 8).clone(), 0.12);

  // Adds one direction after the other into the measured box.
  const n = Math.ceil((half * 2 + 8) / CELL), floors = Math.ceil(HIGH / CELL), size = n * CELL, low = -5, from = new THREE.Vector3(-size / 2, low, -size / 2);
  const box = new THREE.WebGL3DRenderTarget(n, n, floors, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false }); box.texture.minFilter = box.texture.magFilter = THREE.LinearFilter;
  const seen = depthOf(WIDE), U = { tDepth: { value: seen.depthTexture }, tLand: { value: land.t }, uAt: { value: at }, uDir: { value: new THREE.Vector3() }, uFloor: { value: 0 }, uJitter: { value: new THREE.Vector3() }, uDeep: { value: 1 }, uShare: { value: 1 / DIRECTIONS } };
  const head = `varying vec2 vUv; uniform highp sampler2D tDepth; uniform sampler2D tLand; uniform mat4 uAt; uniform vec3 uDir, uJitter; uniform float uFloor, uDeep, uShare;
    vec3 spot(vec3 j) { vec3 p = vec3((vUv.x - .5) * ${size.toFixed(2)}, ${low.toFixed(1)} + (uFloor + .5) * ${CELL}, (vUv.y - .5) * ${size.toFixed(2)}) + j; p.y = max(p.y, texture2D(tLand, p.xz / ${land.span.toFixed(1)} + .5).r + .35); return p; }`;
  const pass = (fragmentShader) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: head + fragmentShader, uniforms: U, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false });
  const sky = pass(`void main() { vec3 q = (uAt * vec4(spot(uJitter), 1.)).xyz; float free = step(q.z - .3 / uDeep, texture2D(tDepth, q.xy).x); gl_FragColor = vec4(uDir.x, uDir.z, 1., 0.) * free * uShare; }`);
  const ground = pass(`void main() { vec3 p = spot(vec3(0.)); float s = 0.;
      for (int i = 0; i < 32; i++) { float f = (float(i) + .5) / 32., y = 1. - 2. * f, r = sqrt(1. - y * y), a = float(i) * 2.39996; vec3 o = vec3(cos(a) * r, y * .7, sin(a) * r) * (1. + 5. * fract(float(i) * .618));
        vec3 q = (uAt * vec4(p + o, 1.)).xyz, d = o + uDir * (q.z - texture2D(tDepth, q.xy).x) * uDeep; float l = dot(d, d); s += l < 49. ? 1. / (1. + l * .12) : 0.; }
      gl_FragColor = vec4(0., 0., 0., s / 32.); }`);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sky), flat = new THREE.Camera(); quad.frustumCulled = false;
  const fill = (mat) => { quad.material = mat; renderer.autoClear = false; for (let f = 0; f < floors; f++) { U.uFloor.value = f; renderer.setRenderTarget(box, f); renderer.render(quad, flat); } renderer.autoClear = true; };
  const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.setClearColor(0, 0);
  for (let f = 0; f < floors; f++) { renderer.setRenderTarget(box, f); renderer.clear(); }
  renderer.setClearColor(clear, alpha);
  const dir = U.uDir.value;
  for (let i = 0; i < DIRECTIONS; i++) {
    const y = 0.04 + 0.96 * (i + 0.5) / DIRECTIONS, r = Math.sqrt(1 - y * y), a = i * 2.39996; dir.set(Math.cos(a) * r, y, Math.sin(a) * r);
    look(dir, seen, reach); U.uDeep.value = cam.far - cam.near;
    const j = (k) => (((i + 1) * k) % 1 - 0.5) * CELL; U.uJitter.value.set(j(0.618), j(0.755), j(0.569));
    fill(sky);
  }
  dir.copy(sun); look(dir, seen, reach); U.uDeep.value = cam.far - cam.near; fill(ground);

  renderer.setRenderTarget(old.target); renderer.autoClear = old.auto; renderer.shadowMap.enabled = old.shadows; renderer.toneMapping = old.tone;
  for (const m of own) m.dispose(); seen.depthTexture.dispose(); seen.dispose(); for (const m of [plain, leafy, sky, ground]) m.dispose(); quad.geometry.dispose();
  console.info('[light] measured in', Math.round(performance.now() - began), 'ms');
  return { sky: box.texture, from, size: new THREE.Vector4(1 / size, 1 / (floors * CELL), 1 / size, 1), sunMap: still.depthTexture, sunAt };
}

export function useLight(m, bounce) {
  light.airSkySize.value.w = m ? 1 : 0; if (!m) return;
  light.airSky.value = m.sky; light.airSkyFrom.value.copy(m.from); light.airSkySize.value.copy(m.size); light.airSunMap.value = m.sunMap; light.airSunAt.value.copy(m.sunAt); light.airBounce.value.copy(bounce);
}
