// Grass, dirt, stubble, stones and scorched earth, blended by the map's cover mask.
export function groundMaterial(THREE, texture, mask, half, city = false) {
  const m = new THREE.MeshStandardMaterial({ map: texture('grass'), normalMap: texture('grassN', { srgb: false }), roughness: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      tMask: { value: mask }, tDirt: { value: texture('dirt') }, tStony: { value: texture('stony') }, tField: { value: texture(city ? 'rubble' : 'stubble') },
      tBurnt: { value: texture('burnt') }, tDirtN: { value: texture('dirtN', { srgb: false }) },
      ...(city ? { tCob: { value: texture('cobble') }, tCobN: { value: texture('cobbleN', { srgb: false }) }, tCobR: { value: texture('cobbleR', { srgb: false }) }, tRubN: { value: texture('rubbleN', { srgb: false }) } } : {}),
    });
    s.fragmentShader = (city ? street(s.fragmentShader, half) : fields(s.fragmentShader, half));
  };
  m.customProgramCacheKey = () => (city ? 'gfx-street' : 'gfx-ground');
  return m;
}

const fields = (shader, half) => shader
  .replace('#include <common>', `#include <common>
        uniform sampler2D tMask, tDirt, tStony, tField, tBurnt, tDirtN; vec3 gW; float gRow;
        float gLum(vec3 c) { return dot(c, vec3(.3, .6, .1)); }`)
  .replace('#include <map_fragment>', `
        vec2 wp = vMapUv * 3.;
        gW = texture2D(tMask, wp / ${(2 * half).toFixed(1)} + .5).rgb;
        if (max(abs(wp.x), abs(wp.y)) > ${half.toFixed(1)}) gW = vec3(0.);
        vec2 turned = mat2(.8, .6, -.6, .8) * vMapUv;
        float slow = textureLod(tField, wp / 41., 2.).g / .29, slow2 = textureLod(tStony, wp / 23. + .4, 2.).g / .09;
        vec3 gr = mix(texture2D(map, vMapUv).rgb, texture2D(map, turned * .43 + .3).rgb, .45);
        gr *= mix(vec3(1.25, 1.02, .72), vec3(.82, .98, .9), clamp(slow2 * .8 - .3, 0., 1.));
        vec3 di = texture2D(tDirt, vMapUv).rgb, st = texture2D(tStony, turned * 1.1).rgb;
        di = mix(di, st * 1.25, smoothstep(.75, 1.25, slow2 + (gLum(st) - .09) * 3.));
        vec3 fi = texture2D(tField, vMapUv).rgb;
        gRow = .5 + .5 * sin(wp.x * 6.2832 / .55 + (slow - 1.) * 2.5);
        fi = mix(di * .85, fi * 1.12, smoothstep(.25, .8, gRow + (gLum(fi) - .28) * 2.2));
        gW.g = smoothstep(.25, .75, gW.g);
        gW.r = smoothstep(.3, .62, gW.r + (gLum(di) - gLum(gr)) * 1.4);
        vec3 c = mix(mix(gr, fi, gW.g), di, gW.r);
        c = mix(c, texture2D(tBurnt, vMapUv).rgb * .8, smoothstep(.15, .75, gW.b));
        diffuseColor.rgb *= c * (.7 + .3 * slow);`)
  .replace('#include <normal_fragment_maps>', `
        vec3 gn = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.;
        vec3 dn = texture2D(tDirtN, vNormalMapUv).xyz * 2. - 1.;
        gn = normalize(mix(gn, dn, max(gW.r, gW.g)) * vec3(1.3, 1.3, 1.));
        gn.x += gW.g * (1. - gW.r) * cos(vMapUv.x * 3. * 6.2832 / .55) * .3;
        normal = normalize(tbn * gn);`);

// City ground: cobbles over earth and grass, with rubble and scorch marks. The mask holds dirt, rubble, scorch and cobbles.
const street = (shader, half) => shader
  .replace('#include <common>', `#include <common>
        uniform sampler2D tMask, tDirt, tStony, tField, tBurnt, tDirtN, tCob, tCobN, tCobR, tRubN; vec4 gW; vec2 gC;`)
  .replace('#include <map_fragment>', `
        vec2 wp = vMapUv * 3.;
        gW = texture2D(tMask, wp / ${(2 * half).toFixed(1)} + .5);
        gC = wp / 2.3;
        float slow = textureLod(tField, wp / 37., 3.).g / .18, slow2 = textureLod(tCob, wp / 53. + .3, 3.).g / .145;
        vec3 gr = mix(texture2D(map, vMapUv).rgb, texture2D(map, mat2(.8, .6, -.6, .8) * vMapUv * .43 + .3).rgb, .45);
        vec3 di = texture2D(tDirt, vMapUv).rgb, ru = texture2D(tField, vMapUv * 1.3).rgb, co = texture2D(tCob, gC).rgb;
        vec3 c = mix(gr, di * .85, smoothstep(.3, .62, gW.r));
        gW.a = smoothstep(.35, .65, gW.a + (co.g - .145) * 1.2);
        c = mix(c, co * mix(vec3(.86, .9, 1.), vec3(1.1, 1., .88), clamp(slow2 - .5, 0., 1.)), gW.a);
        gW.g = smoothstep(.3, .7, gW.g + (ru.g - .18) * 1.5);
        c = mix(c, ru, gW.g);
        c = mix(c, texture2D(tBurnt, vMapUv).rgb * .8, smoothstep(.2, .9, gW.b) * .85);
        diffuseColor.rgb *= c * (.72 + .28 * slow);`)
  .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = mix(1., clamp(texture2D(tCobR, gC).g * .82, .3, 1.), gW.a * (1. - gW.g));`)
  .replace('#include <normal_fragment_maps>', `
        vec3 gn = mix(texture2D(tDirtN, vNormalMapUv).xyz, texture2D(tCobN, gC).xyz, gW.a);
        gn = mix(gn, texture2D(tRubN, vNormalMapUv * 1.3).xyz, gW.g) * 2. - 1.;
        normal = normalize(tbn * normalize(gn * vec3(1.3, 1.3, 1.)));`);
