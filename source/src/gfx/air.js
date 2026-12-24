// The air between the camera and things: haze that glows towards the sun, mist lying on low ground, and cloud shadows
// drifting over the land. Built into three's own shader parts, so every material has it, at every quality level.
import * as THREE from 'three';
import { light, LIGHT_PARS, LIGHT_SUN, LIGHT_SKY, CHEAP_PARS, CHEAP_VERTEX } from './skylight.js';

// Shared by all materials. Plain objects, because three copies its own vector types for each material.
const mist = { x: 0, y: 0, z: 1, w: 0 }; // thickness, level of the ground it lies on, height it fades over, seconds
const glow = { x: 0, y: 1, z: 0, w: 0 }; // direction of the sun, strength of the glow
const warm = { x: 1, y: 1, z: 1, w: 0 }; // colour of the glow, depth of the cloud shadows
const wet = { x: 0, y: 0, z: 0, w: 0 }; // rain on things, snow on things, seconds, height above the sea from which snow lies
const flare = { x: 0, y: 0, z: 0, w: 0 }; // where the light over the battlefield hangs, and 1 / reach squared; 0 = the sun or the moon shines

// Rain darkens things and makes them shine, snow lies on what faces up, both only where the sky is open. Set by src/weather.
const WEATHER = `
  #ifdef USE_FOG
  if (airWet.x + airWet.y > 0.) {
    vec3 wAt = cameraPosition - vViewPosition * mat3(viewMatrix), wFace = nonPerturbedNormal * mat3(viewMatrix), wBump = normal * mat3(viewMatrix); float wFar = length(vViewPosition);
    #ifdef AIR_CHEAP
    float wOpen = vAirSky.z;
    #else
    float wOpen = airSkySize.w > 0. ? airSkyAt(wAt + wFace * .65).z : 1.;
    #endif
    wOpen = smoothstep(.2, .42, wOpen); float wFlat = smoothstep(-.1, .6, wFace.y);
    if (airWet.x > 0.) {
      float w1 = airWet.x * wOpen * mix(.5, 1., wFlat);
      diffuseColor.rgb *= 1. - .4 * w1 * smoothstep(.3, .9, roughnessFactor);
      #ifndef AIR_CHEAP
      if (roughnessFactor < .14 && wFace.y > .9 && wFar < 22.) { vec2 ring = airRings(wAt.xz, airWet.z) * wOpen * smoothstep(.05, .015, length(fwidth(wAt.xz))); normal = normalize(normal + (viewMatrix * vec4(ring.x, 0., ring.y, 0.)).xyz * .5); }
      roughnessFactor = mix(roughnessFactor, min(roughnessFactor, mix(.6, .36, wFlat)), w1);
      #endif
    }
    if (airWet.y > 0.) {
      vec2 wOn = wAt.xz + wAt.y * vec2(.71, .53); float n1 = airNoise(wOn * .9) * .6 + airNoise(wOn * 5.3) * .4;
      #ifdef AIR_CHEAP
      float lies = airWet.y * wOpen * smoothstep(.3, .85, n1 * .6 + wBump.y * .6) * .85;
      #else
      float lies = smoothstep(.42, .66, wFace.y * .55 + wBump.y * .45 + (n1 - .5) * .4 + (airWet.y - 1.) * .7) * wOpen * smoothstep(.9, 1.8, wFar);
      normal = normalize(mix(normal, nonPerturbedNormal, lies * .75)); roughnessFactor = mix(roughnessFactor, .72, lies); metalnessFactor *= 1. - lies;
      #endif
      lies *= smoothstep(-1.5, 2.5, wAt.y - airWet.w + (n1 - .5) * 5.);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .64, .70) * (.86 + .2 * n1), lies);
    }
  }
  #endif
`;
const WEATHER_PARS = `
  uniform vec4 airWet, airFlare;
  float airHash(vec2 p) { p = fract(p * vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 17.); }
  float airNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(airHash(i), airHash(i + vec2(1., 0.)), f.x), mix(airHash(i + vec2(0., 1.)), airHash(i + vec2(1.)), f.x), f.y); }
  vec2 airRings(vec2 p, float t) { // rings that drops make in puddles
    vec2 sum = vec2(0.);
    for (int k = 0; k < 3; k++) {
      vec2 q = p * (2.6 + float(k) * 1.3) + float(k) * 7.7, cell = floor(q); float a = airHash(cell), life = t * (1.1 + a * .5) + a * 9.; a = airHash(cell + floor(life) * 3.7); life = fract(life);
      vec2 f = fract(q) - .5 - (vec2(a, airHash(cell.yx + a)) - .5) * .45; float l = length(f) + 1e-4, d = l - life * .34;
      sum += f / l * sin(d * 70.) * exp(-d * d * 420.) * (1. - life) * smoothstep(.5, .4, l);
    }
    return sum;
  }`;

export function installAir() {
  const own = { airMist: { value: mist }, airGlow: { value: glow }, airWarm: { value: warm }, airWet: { value: wet }, airFlare: { value: flare } }, C = THREE.ShaderChunk;
  Object.assign(THREE.UniformsLib.fog, own);
  for (const lib of Object.values(THREE.ShaderLib)) if (lib.uniforms?.fogColor) Object.assign(lib.uniforms, own);
  // Textures cannot go in with the others: three copies them for each material. So they are handed over after the copy.
  const copy = THREE.UniformsUtils.clone;
  THREE.UniformsUtils.clone = (from) => { const to = copy(from); if (to.airMist) Object.assign(to, light); return to; };
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogAt;' + CHEAP_PARS);
  C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vFogAt = mvPosition.xyz;' + CHEAP_VERTEX);
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogAt; uniform vec4 airMist, airGlow, airWarm;' + LIGHT_PARS + WEATHER_PARS);
  C.lights_physical_fragment = WEATHER + C.lights_physical_fragment;
  C.fog_fragment = `#ifdef USE_FOG
    vec3 airRay = vFogAt * mat3(viewMatrix); float airFar = length(airRay); airRay /= max(airFar, 1e-3);
    float airClear = exp(-fogDensity * fogDensity * airFar * airFar);
    if (airMist.x > 0.) { // the mist thins out with height, so add it up along the ray
      float low = (cameraPosition.y - airMist.y) / airMist.z, rise = airRay.y * airFar / airMist.z;
      float sum = airMist.x * airFar * exp(-max(low, -1.)) * (abs(rise) > .01 ? (1. - exp(-rise)) / rise : 1.);
      vec3 spot = cameraPosition + airRay * min(airFar, 40.);
      sum *= .75 + .25 * sin(spot.x * .07 + airMist.w * .13) * sin(spot.z * .06 - airMist.w * .1);
      airClear *= exp(-clamp(sum, 0., 3.));
    }
    float airSun = max(dot(airRay, airGlow.xyz), 0.);
    // Away from the sun the air is cooler and darker, and it takes blue light from far things last.
    vec3 airColor = fogColor * (mix(vec3(.88, .94, 1.02), vec3(1.), .5 + .5 * dot(airRay, airGlow.xyz)) + airWarm.rgb * (pow(airSun, 5.) * .7 + pow(airSun, 40.) * .9) * airGlow.w);
    gl_FragColor.rgb = mix(airColor, gl_FragColor.rgb, pow(vec3(airClear), vec3(.9, 1., 1.16)));
  #endif`;
  C.lights_fragment_begin = C.lights_fragment_begin.replace('vDirectionalShadowCoord[ i ] ) : 1.0;', 'vDirectionalShadowCoord[ i ] ) : 1.0;\n#ifdef USE_FOG' + LIGHT_SUN + '\n#endif');
  C.lights_fragment_end = LIGHT_SKY + C.lights_fragment_end;
  C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
    #ifdef USE_FOG
    if (airFlare.w > 0.) { vec3 toFlare = airFlare.xyz - (geometryPosition * mat3(viewMatrix) + cameraPosition); directLight.direction = normalize((viewMatrix * vec4(toFlare, 0.)).xyz); directLight.color /= 1. + dot(toFlare, toFlare) * airFlare.w; }
    if (airWarm.w > 0.) {
      vec2 sky = (geometryPosition * mat3(viewMatrix) + cameraPosition).xz * .011 + airMist.w * vec2(.021, .009);
      float cloud = sin(sky.x * 2.1 + sin(sky.y * 1.7 + 1.) * 1.4) + sin(sky.y * 2.7 + sin(sky.x * 1.3) * 1.7) + .5 * sin(sky.x * 5.3 + sky.y * 4.1 + sin(sky.y * 3.9));
      directLight.color *= 1. - airWarm.w * smoothstep(.2, 1.3, cloud);
    }
    #endif`);
}

/** mood: mist [thickness, level, height], glow, cloudShadow; sun: direction. */
export function setAir(mood, sun) {
  const [x = 0, y = 0, z = 3] = mood.mist || [], c = new THREE.Color(mood.sunColor);
  Object.assign(mist, { x, y, z }); Object.assign(glow, { x: sun.x, y: sun.y, z: sun.z, w: mood.glow ?? 0.6 }); Object.assign(warm, { x: c.r, y: c.g * 0.85, z: c.b * 0.6, w: mood.cloudShadow || 0 });
}
export const airTime = (t) => { mist.w = t; };
/** Rain and snow on things, 0 to 1. line: height above which snow lies. */
export const setWeather = (rain, snow, seconds, line = -100) => Object.assign(wet, { x: rain, y: snow, z: seconds, w: line });
/** at: where the flare hangs, null when none burns. reach: metres until its light has halved. */
export const setFlare = (at, reach = 60) => { Object.assign(flare, at ? { x: at.x, y: at.y, z: at.z, w: 1 / (reach * reach) } : { w: 0 }); };
/** Direction and strength of the glow in the haze. */
export const setGlow = (dir, strength) => Object.assign(glow, { x: dir.x, y: dir.y, z: dir.z, w: strength });
