// stream: brown water between banks, without foam. Otherwise it is the sea.
// One flat sheet of water under the whole map. The ground hides it wherever there is land.
// With `ground` (the realistic look) the edge of the water is clear and lapping, and it gets darker and rougher with depth.
export function waterMesh(THREE, level, time, ground, stream = false) {
  const S = 256, h = new Float32Array(S * S), d = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) h[j * S + i] = swell(i / S, j / S);
  for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k += 4) {
    const dx = (h[j * S + ((i + 1) % S)] - h[j * S + ((i + S - 1) % S)]) * 9, dy = (h[((j + 1) % S) * S + i] - h[((j + S - 1) % S) * S + i]) * 9, l = Math.hypot(dx, dy, 1);
    d[k] = (-dx / l * 0.5 + 0.5) * 255; d[k + 1] = (-dy / l * 0.5 + 0.5) * 255; d[k + 2] = (1 / l * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  const map = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  map.repeat.set(75, 75);
  const mat = new THREE.MeshStandardMaterial({ color: 0x1d2b30, roughness: 0.16, metalness: 0, normalMap: map, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.7 });
  if (ground) shore(THREE, mat, level, time, ground, stream);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), mat);
  m.position.y = level; m.name = 'map-water'; m.receiveShadow = true;
  m.onBeforeRender = () => { map.offset.set(time.value * 0.018, time.value * 0.011); };
  return m;
}
const SPAN = 400; // metres covered by the depth picture
function shore(THREE, mat, level, time, ground, stream) {
  const S = 512, d = new Uint8Array(S * S * 4);
  for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k += 4) d[k] = Math.min(1, Math.max(0, (level - ground(((i + 0.5) / S - 0.5) * SPAN, ((j + 0.5) / S - 0.5) * SPAN) + 0.5) / 3)) * 255;
  const deep = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); deep.magFilter = THREE.LinearFilter; deep.minFilter = THREE.LinearMipmapLinearFilter; deep.generateMipmaps = true; deep.needsUpdate = true;
  Object.assign(mat, { transparent: true, roughness: 0.07, envMapIntensity: 0.8 }); mat.color.set(0x17262a);
  mat.onBeforeCompile = (s) => {
    s.uniforms.tDeep = { value: deep }; s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tDeep; uniform float uTime; varying vec2 vPlace; float wDeep, wFoam;')
      .replace('#include <map_fragment>', `
        wDeep = texture2D(tDeep, vPlace / ${SPAN.toFixed(1)} + .5).r * 3. - .5; if (max(abs(vPlace.x), abs(vPlace.y)) > ${(SPAN / 2).toFixed(1)}) wDeep = 2.5;
        float lap = wDeep + sin(uTime * .8 + vPlace.x * .35 + vPlace.y * .27) * .035;
        float froth = texture2D(normalMap, vPlace / 1.7 + uTime * .03).x + texture2D(normalMap, vPlace.yx / 2.3 - uTime * .02).y - 1.;
        wFoam = smoothstep(.0, .02, lap) * smoothstep(.13, .03, lap) * smoothstep(-.05, .3, froth) * ${stream ? '0.' : '.4'};
        diffuseColor.rgb = mix(mix(vec3(.085, .075, .045), diffuseColor.rgb, smoothstep(.1, 1.2, wDeep)), vec3(.75), wFoam);
        ${stream ? 'diffuseColor.rgb = mix(vec3(.05, .045, .022), vec3(.018, .024, .014), smoothstep(.1, .6, wDeep)); diffuseColor.a = smoothstep(-.02, .3, lap) * .9;' : 'diffuseColor.a = max(smoothstep(-.02, .75, lap) * .5 + smoothstep(.5, 1.8, lap) * .46, wFoam);'}`)
      // Low mirror rays meet the banks and trees, or at sea the haze, and not the bright sky.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float up = (vec4(reflect(-normalize(vViewPosition), normal), 0.) * viewMatrix).y; reflectedLight.indirectSpecular *= mix(vec3(${stream ? '.2, .23, .13' : '.6, .66, .7'}), vec3(${stream ? '.85, .82, .66' : '1.'}), smoothstep(${stream ? '.12, .42' : '.0, .3'}, up));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .8, wFoam);')
      .replace('#include <normal_fragment_maps>', `
        vec3 a = texture2D(normalMap, vPlace / 13. + uTime * vec2(.016, .011)).xyz * 2. - 1., b = texture2D(normalMap, vec2(.8 * vPlace.x - .6 * vPlace.y, .6 * vPlace.x + .8 * vPlace.y) / 4.7 + uTime * vec2(-.021, .017)).xyz * 2. - 1., c2 = texture2D(normalMap, vPlace.yx / 41. - uTime * .006).xyz * 2. - 1.;
        float calm = ${stream ? '.3' : '.35 + .65 * smoothstep(.4, 2., wDeep)'}, far = clamp(40. / length(vViewPosition), .25, 1.);
        normal = normalize(tbn * normalize(vec3((a.xy * .55 + b.xy * .5 * far + c2.xy * .6) * .5 * calm, 1.)));`);
  };
  mat.customProgramCacheKey = () => `map-shore-${stream}`;
}
// Sine waves with whole repeats, so the pattern tiles.
function swell(u, v) {
  let s = 0; const T = 6.28318;
  for (const [a, b, p, k] of [[3, 7, 0, 1], [-2, 9, 1.7, .8], [5, 11, 4, .55], [-7, 13, 2.2, .4], [9, 17, 5, .3], [-12, 21, .6, .22], [17, 9, 3, .2], [23, -19, 1, .14], [-29, 27, 2, .1]]) s += Math.sin(T * (a * u + b * v) + p + Math.sin(T * (2 * u - v)) * 0.7) * k;
  return s * 0.06;
}
