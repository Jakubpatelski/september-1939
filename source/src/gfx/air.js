// The air between the camera and things: haze that glows towards the sun, mist lying on low ground, and cloud shadows
// drifting over the land. Built into three's own shader parts, so every material has it, at every quality level.
import * as THREE from 'three';
import { light, LIGHT_PARS, LIGHT_SUN, LIGHT_SKY, CHEAP_PARS, CHEAP_VERTEX } from './skylight.js';

// Shared by all materials. Plain objects, because three copies its own vector types for each material.
const mist = { x: 0, y: 0, z: 1, w: 0 }; // thickness, level of the ground it lies on, height it fades over, seconds
const glow = { x: 0, y: 1, z: 0, w: 0 }; // direction of the sun, strength of the glow
const warm = { x: 1, y: 1, z: 1, w: 0 }; // colour of the glow, depth of the cloud shadows

export function installAir() {
  const own = { airMist: { value: mist }, airGlow: { value: glow }, airWarm: { value: warm } }, C = THREE.ShaderChunk;
  Object.assign(THREE.UniformsLib.fog, own);
  for (const lib of Object.values(THREE.ShaderLib)) if (lib.uniforms?.fogColor) Object.assign(lib.uniforms, own);
  // Textures cannot go in with the others: three copies them for each material. So they are handed over after the copy.
  const copy = THREE.UniformsUtils.clone;
  THREE.UniformsUtils.clone = (from) => { const to = copy(from); if (to.airMist) Object.assign(to, light); return to; };
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogAt;' + CHEAP_PARS);
  C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vFogAt = mvPosition.xyz;' + CHEAP_VERTEX);
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogAt; uniform vec4 airMist, airGlow, airWarm;' + LIGHT_PARS);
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
    vec3 airColor = fogColor * (1. + airWarm.rgb * (pow(airSun, 5.) * .7 + pow(airSun, 40.) * .9) * airGlow.w);
    gl_FragColor.rgb = mix(airColor, gl_FragColor.rgb, airClear);
  #endif`;
  C.lights_fragment_begin = C.lights_fragment_begin.replace('vDirectionalShadowCoord[ i ] ) : 1.0;', 'vDirectionalShadowCoord[ i ] ) : 1.0;\n#ifdef USE_FOG' + LIGHT_SUN + '\n#endif');
  C.lights_fragment_end = LIGHT_SKY + C.lights_fragment_end;
  C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
    #ifdef USE_FOG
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
