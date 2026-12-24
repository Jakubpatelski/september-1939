// Fields and woods: grass, sandy road, churned earth, stubble, scorched earth, sand and pine needles, blended by the map's
// cover masks. Lanes get wheel ruts, a grassy strip in the middle, and puddles where the battle's weather is wet.
// Cities have their own version with cobbles and rubble.
import { roughLight } from './rough.js';

const LAYERS = ['grass', 'road', 'soil', 'stubble', 'burnt', 'sand', 'needles'];
let layers = null;

// All ground pictures in one texture, because a shader can only use 16 separate ones.
function stack(THREE, image, suffix, srgb) {
  const S = 1024, canvas = document.createElement('canvas'), data = new Uint8Array(S * S * 4 * LAYERS.length); canvas.width = canvas.height = S;
  const g = canvas.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
  LAYERS.forEach((name, i) => { g.drawImage(image(name + suffix) || image(`soil${suffix}`), 0, 0, S, S); data.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); });
  const t = new THREE.DataArrayTexture(data, S, S, LAYERS.length);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** masks: [cover (dirt, field, burnt, sand or paving), extra (forest floor, distance from the middle of the lane / 4 m)]. wet: 0 to 1. mud: the sand of this map is the muddy bed of a stream. stony: it is broken white rock. kind: 'snow' or 'desert', then the sand is that. */
export function groundMaterial(THREE, { texture, image }, [mask, extra], half, { city = false, wet = 0, mud = false, stony = false, kind = '' } = {}) {
  const used = (t, channel) => { const d = t.image.data; for (let i = channel; i < d.length; i += 4) if (d[i] > 20) return true; return false; };
  if (city) return cityMaterial(THREE, texture, mask, half, wet);
  const snow = kind === 'snow', desert = kind === 'desert', sand = used(mask, 3), needles = used(extra, 0), fields = used(mask, 1); // skip the pictures this map has no use for
  layers ||= { colour: stack(THREE, image, '', true), bumps: stack(THREE, image, 'N', false) };
  const m = new THREE.MeshStandardMaterial({ roughness: 1, map: texture(stony || desert ? 'rubble' : 'grass'), normalMap: texture(stony || desert ? 'rubbleN' : 'grassN', { srgb: false }) }); // the two pictures only switch on three's own code, except on stony ground, which shows them
  m.onBeforeCompile = (s) => {
    roughLight(s, 'material.roughness < .9'); // puddles and polished stones mirror the sky
    Object.assign(s.uniforms, { tMask: { value: mask }, tExtra: { value: extra }, tColour: { value: layers.colour }, tBumps: { value: layers.bumps }, uWet: { value: wet } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform sampler2D tMask, tExtra; uniform sampler2DArray tColour, tBumps; uniform float uWet;
        vec2 gA, gB, gSlope; vec4 gPebble; float gGrass, gRoad, gSoil, gPlough, gGreen, gRowSlope, gField, gBurnt, gSand, gNeedles, gPool;
        const mat2 TURN = mat2(.8, .6, -.6, .8);
        float gLum(vec3 c) { return dot(c, vec3(.3, .6, .1)); }
        vec3 gPic(float layer) { return texture(tColour, vec3(gA, layer)).rgb; }
        vec3 gPic2(float layer) { return mix(texture(tColour, vec3(gA, layer)).rgb, texture(tColour, vec3(gB, layer)).rgb, .45); } // two sizes, so that no pattern repeats
        float gHash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
        // Stones lying on bare earth, one in some of the squares of a grid: xy slope, z how much stone, w its colour, below 0 for its shadow.
        vec4 gStone(vec2 p, float size, float share) {
          vec2 q = p / size, cell = floor(q); float a = gHash(cell), b = gHash(cell + 7.3), k = gHash(cell + 3.1), r = mix(.1, .26, b * b), soft = max(fwidth(q.x), fwidth(q.y)); if (k > share || soft > .5) return vec4(0.);
          vec2 f = fract(q) - .5 - (vec2(a, b) - .5) * .45; float turn = a * 6.28; f = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * f; f.y *= 1.2 + a * .6; float w = r * (.88 + .12 * sin(atan(f.y, f.x) * 3. + b * 9.)), l = length(f);
          float on = smoothstep(w + soft * .6, w - soft * .6, l), rim = smoothstep(w + .1, w, l) * (1. - on), keep = smoothstep(.5, .2, soft); return vec4(on * f / w, on, on * (.5 + b) - rim) * keep;
        }
        // Twigs dropped on the forest floor, one in some of the squares of a grid: how much twig.
        float gTwig(vec2 p, float size, float share) {
          vec2 q = p / size, cell = floor(q); float soft = max(fwidth(q.x), fwidth(q.y)); if (gHash(cell + 2.7) > share || soft > .2) return 0.; float a = gHash(cell + 5.1) * 6.28, l = .2 + .22 * gHash(cell + 8.2);
          vec2 f = fract(q) - .5; f = mat2(cos(a), sin(a), -sin(a), cos(a)) * f; f.y += sin(f.x * 9. + a * 5.) * .02; return smoothstep(.024 + soft * .6, .024 - soft * .4, abs(f.y)) * smoothstep(l, l - .03, abs(f.x)) * smoothstep(.2, .1, soft);
        }
        // Old needles, grey and brown, with cushions of moss and darker damp hollows.
        vec3 gFloor(vec3 ne, vec2 p, float slow, float slow2) {
          float l = gLum(ne), near = textureLod(tColour, vec3(p / 5.2 + .2, 0.), 4.5).g / .1, moss = smoothstep(1.0, 1.6, slow2 * .55 + near * .6 + (gLum(texture(tColour, vec3(gA, 0.)).rgb) - .1) * 1.4);
          vec3 c = mix(vec3(l), ne, .5) * mix(vec3(.62, .60, .58), vec3(1.02, .95, .86), clamp(slow * 1.1 - .5, 0., 1.)); c = mix(c, texture(tColour, vec3(gB * 2.1, 0.)).rgb * vec3(.72, .78, .55), moss * .65);
          float twig = max(gTwig(p, .55, .5), gTwig(TURN * p + 3., .31, .45)); return mix(c, mix(vec3(.05, .04, .032), vec3(.17, .145, .115), smoothstep(.02, .14, l)), twig * .9);
        }
        float gRut(float d) { float r = (d - .8) / .24, k = d / .34; return exp(-r * r) - .35 * exp(-k * k); }`)
      .replace('#include <map_fragment>', `
        vec2 wp = vMapUv * 3., mv = wp / ${(2 * half).toFixed(1)} + .5; gA = vMapUv; gB = TURN * vMapUv * .43 + .3;
        vec4 w = texture2D(tMask, mv), e = texture2D(tExtra, mv);
        if (max(abs(wp.x), abs(wp.y)) > ${half.toFixed(1)}) {
          w = vec4(0., 0., 0., ${snow ? 'clamp(w.a, .15, .85)' : desert ? '1.' : 'w.a'}); e = vec4(0., 1., 0., 0.);
          ${fields ? `// Beyond the battlefield: a belt of trees, then strips of fields.
          float past = max(abs(wp.x), abs(wp.y)) - ${half.toFixed(1)}; vec2 strip = vec2((wp.x + sin(wp.y / 23.) * 1.5) / 19., floor(wp.y / 85.)); float kind = gHash(vec2(floor(strip.x), strip.y)), edge = min(fract(strip.x), 1. - fract(strip.x)) * 19.;
          w.g = smoothstep(30., 34., past + sin(wp.x * .3) + sin(wp.y * .23)); e.b = step(.5, kind) * step(kind, .72); e.a = max(step(.72, kind), smoothstep(.9, .5, edge));` : ''}
        }
        float slow = textureLod(tColour, vec3(wp / 41., 3.), 3.).g / .29, slow2 = textureLod(tColour, vec3(wp / 23. + .4, 2.), 3.).g / .12;
        vec3 gr = gPic2(0.) * mix(vec3(1.25, 1.02, .72), vec3(.82, .98, .9), clamp(slow2 * .8 - .3, 0., 1.));
        vec3 ro = gPic2(1.), so = gPic(2.), fi = gPic(3.), bu = gPic(4.), sa = ${sand ? (snow ? 'vec3(.66, .70, .77) * (.9 + .5 * (gLum(gPic2(5.)) - .3)) * mix(.84, 1.06, clamp(slow2 - .4, 0., 1.)) * mix(vec3(.80, .77, .72), vec3(1.), smoothstep(.45, .85, w.a + (slow - 1.) * .3))' : desert ? 'mix(gPic2(5.) * mix(vec3(.98, .88, .70), vec3(1.08, .98, .80), clamp(slow2 - .4, 0., 1.)), vec3(gLum(texture2D(map, gA * .8).rgb) / .18) * vec3(.40, .35, .275), smoothstep(.75, 1.2, slow * .6 + slow2 * .5) * .75)' : stony ? `vec3(gLum(mix(texture2D(map, gA * .8).rgb, texture2D(map, gB * 1.1).rgb, .4)) / .18) * mix(vec3(.30, .285, .25), vec3(.42, .405, .365), clamp(slow2 - .4, 0., 1.)) * mix(.55, 1.12, smoothstep(.55, 1.05, textureLod(tColour, vec3(TURN * wp / 3.7, 1.), 3.).g / .2)) * mix(vec3(1.), vec3(.80, .84, .70), smoothstep(.9, 1.3, slow) * .8)` : mud ? 'gPic2(2.) * vec3(1.25, 1.12, .8)' : 'gPic2(5.) * vec3(.86, .78, .66)') : 'vec3(.4)'}, ne = ${needles ? 'gPic2(6.)' : 'vec3(.1)'}; ${needles ? 'ne = gFloor(ne, wp, slow, slow2);' : ''}
        // Lanes: two ruts pressed into the earth, with grass left between them.
        float d = e.g * 4., wobble = (slow2 - 1.) * .25, lane = smoothstep(.35, .7, w.r) * smoothstep(3.8, 2.8, d), rut = gRut(d + wobble) * lane;
        vec2 stepTo = vec2(.4 / ${(2 * half).toFixed(1)}, 0.); gSlope = (vec2(gRut(texture2D(tExtra, mv + stepTo).g * 4. + wobble), gRut(texture2D(tExtra, mv + stepTo.yx).g * 4. + wobble)) * lane - rut) * .16 / .4;
        float middle = lane * smoothstep(.5, .15, d + wobble + (gLum(ro) - .2) * 1.5) * smoothstep(.75, 1.05, slow + slow2 * .3);
        gField = smoothstep(.3, .7, w.g + (gLum(fi) - .22) * .9 - (gLum(gr) - .1) * 1.2) * (1. - lane);
        // Fields: drilled rows of stubble, ploughed ridges, and strips left green with grassy balks. Rows melt together far away.
        gPlough = smoothstep(.3, .7, e.b); gGreen = smoothstep(.42, .62, e.a + (textureLod(tColour, vec3(TURN * wp / 7., 2.), 5.).g / .12 - 1.) * .55 + (textureLod(tColour, vec3(wp / 3.3, 0.), 5.).g / .1 - 1.) * .35 + (gLum(gr) - .1) * .9);
        float across = wp.x + (slow - 1.) * .25, near1 = 1. - smoothstep(.25, .7, fwidth(across) / .24), near2 = 1. - smoothstep(.3, .9, fwidth(across) / .46), wave1 = across * 6.2832 / .24, wave2 = across * 6.2832 / .46;
        float row = mix(.5 + .5 * sin(wave1) * near1, .5 + .5 * sin(wave2) * near2, gPlough); gRowSlope = mix(cos(wave1) * near1 * .22, cos(wave2) * near2 * .55, gPlough);
        gBurnt = smoothstep(.15, .75, w.b); gSand = ${sand ? snow ? 'smoothstep(.38, .62, w.a + (slow2 - 1.) * .16 - (gLum(gr) - .1) * 1.1)' : `smoothstep(.3, .7, w.a + (gLum(sa) - ${stony ? '.34' : desert ? '.3' : mud ? '.1' : '.24'}) * ${stony ? '1.7' : '.8'})` : '0.'}; gNeedles = ${needles ? 'smoothstep(.3, .65, e.r + (gLum(ne) - gLum(gr)) * .8)' : '0.'};
        gRoad = smoothstep(.3, .62, w.r + (gLum(ro) - gLum(gr)) * .9) * (1. - middle);
        gSoil = max(smoothstep(.02, .3, w.b), smoothstep(.62, .95, slow2 * .75 + (gLum(so) - .1) * 1.5) * .55 * (1. - lane));
        fi = mix(so * 1.35, fi * mix(vec3(1.02, .98, .88), vec3(1.2, 1.1, .92), clamp(slow2 - .4, 0., 1.)), smoothstep(-.1, .55, row * .55 + (gLum(fi) - .22) * 2.4));
        fi = mix(fi, so * mix(vec3(.78, .74, .7), vec3(1.65, 1.5, 1.35), row) * mix(.85, 1.15, slow), gPlough); fi = mix(fi, gr, gGreen);
        // Bare earth: pale and dusty where it is dry, dark where it is damp, narrow tracks of carts beside the ruts, and stones.
        float patchy = textureLod(tColour, vec3(wp / 12. + .7, 2.), 4.).g / .12, damp1 = smoothstep(.95, .55, patchy + (gLum(ro) - .2) * .8) + clamp(rut, 0., 1.) * .35, dry1 = smoothstep(1., 1.45, patchy + (gLum(ro) - .2));
        float track = d + (slow - 1.) * .5, marks = lane * (exp(-pow((track - 1.32) / .05, 2.)) + exp(-pow((track - .42) / .045, 2.)) * .8) * smoothstep(.8, 1.1, slow2) * smoothstep(.12, .03, fwidth(track));
        vec3 earth = mix(ro, so * 1.15, gSoil); earth *= mix(vec3(1.), vec3(.6, .57, .55), clamp(damp1, 0., 1.)); earth = mix(earth, vec3(gLum(earth)) * vec3(1.42, 1.32, 1.14), dry1 * .55); earth *= 1. - marks * .35;
        gPebble = vec4(0.); if (gRoad > .3) {
          float bed = smoothstep(.3, .8, gRoad) * (1. - gSand * .8); vec4 big = gStone(wp + 5., .36, .1), few = gStone(TURN * wp, .13, .3 + .25 * dry1); gPebble = mix(few, big, big.z) * bed; float shade = min(big.w, 0.) + min(few.w, 0.);
          earth *= 1. + shade * .45 * bed; earth = mix(earth, mix(vec3(.1, .09, .08), vec3(.17, .152, .13), fract(gPebble.w * 7.)) * (.7 + 1.5 * gLum(ro)) + earth * .25, gPebble.z * .8);
        }
        ${stony ? 'gr = mix(gr, vec3(gLum(gr)) * mix(vec3(1.02, 1.0, .72), vec3(1.5, 1.3, .86), smoothstep(.85, 1.25, slow2)), .6) * .92;' : ''}
        ${stony ? 'earth = mix(earth, vec3(gLum(earth)) * vec3(1.5, 1.42, 1.28), .6);' : ''}
        ${desert ? 'gr = sa;' : ''}
        vec3 c = mix(gr, ne, gNeedles); c = mix(c, fi, gField); c = mix(c, earth, gRoad); c = mix(c, sa * mix(.92, 1.1, clamp(slow2 - .5, 0., 1.)), gSand); c = mix(c, bu * vec3(1.5, 1.3, 1.1), gBurnt * .85);
        c *= 1. - .3 * clamp(rut, 0., 1.);
        // Rain water stands in the deepest parts of the ruts and in hollows, in separate puddles with a dark, wet rim.
        float hollow = textureLod(tColour, vec3(wp / 9. + .15, 2.), 5.).g / .12 * .6 + textureLod(tColour, vec3(wp / 31. + .6, 2.), 4.).g / .12 * .4;
        float damp = uWet * gRoad * (1. - gSand), level = clamp(rut, 0., 1.) * .3 + hollow * .9 - gLum(ro) * .35 + uWet * .1; gPool = damp * smoothstep(1.1, 1.17, level);
        c *= mix(1., .7, damp * .7) * mix(1., .6, damp * smoothstep(.94, 1.1, level)); c = mix(c, c * .6 + vec3(.012, .009, .005), gPool);
        gGrass = (1. - gNeedles) * (1. - gField) * (1. - gRoad) * (1. - gSand); gRow = row;
        // Far away, where no plants stand, the meadow keeps the darker, tufted look that they give it nearby.
        float tufts = textureLod(tColour, vec3(wp / 6.3, 3.), 4.).g / .29 * .6 + textureLod(tColour, vec3(TURN * wp / 2.1, 0.), 4.5).g / .1 * .4;
        c *= mix(vec3(1.), vec3(.74, .82, .7) * mix(.62, 1.3, clamp(tufts * 1.6 - 1.1, 0., 1.)), gGrass * smoothstep(18., 42., length(vViewPosition)));
        diffuseColor.rgb *= c * (.7 + .3 * slow);`)
      .replace('vec2 gA, gB,', 'float gRow; vec2 gA, gB,')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1. - .35 * uWet * gRoad, .09, gPool);')
      .replace('#include <normal_fragment_maps>', `
        #define gBump(layer) texture(tBumps, vec3(gA, layer)).xyz
        vec3 gn = gBump(0.); ${needles ? 'gn = mix(gn, gBump(6.), gNeedles);' : ''} gn = mix(gn, mix(gBump(3.), gBump(2.), gPlough), gField * (1. - gGreen)); gn = mix(gn, mix(gBump(1.), gBump(2.), gSoil), gRoad); ${sand ? `gn = mix(gn, ${stony ? 'mix(texture2D(normalMap, gA * .8).xyz, texture2D(normalMap, gB * .55).xyz, .5) * vec3(1.7, 1.7, 1.) - vec3(.35, .35, 0.)' : mud ? 'gBump(2.)' : snow ? 'mix(vec3(.5, .5, 1.), gBump(5.), .35)' : desert ? 'mix(gBump(5.), texture2D(normalMap, gA * .8).xyz, .45)' : 'mix(vec3(.5, .5, 1.), gBump(5.), .55)'}, gSand);` : ''} gn = mix(gn, gBump(2.), gBurnt);
        gn = normalize((gn * 2. - 1.) * vec3(1.3, 1.3, 1.));
        gn.x += gField * (1. - gRoad) * gRowSlope * (1. - gGreen);
        ${snow ? `// Snow: long drifts laid by the wind, a crust with small ridges, a rim where it ends, and here and there a crystal that glints.
        vec2 lie = mat2(.92, .39, -.39, .92) * wp; vec3 drift = texture(tBumps, vec3(lie * vec2(.05, .19), 5.)).xyz * 2. - 1., crust = texture(tBumps, vec3(lie * vec2(.21, .62) + .3, 5.)).xyz * 2. - 1.;
        vec2 rim = vec2(texture2D(tMask, mv + stepTo).a, texture2D(tMask, mv + stepTo.yx).a) - w.a; gn.xy = mix(gn.xy, gn.xy + drift.xy * .5 + crust.xy * .4 - vec2(rim.x, -rim.y) * 1.6, gSand);
        vec2 grid = wp * 70.; float glint = step(.9965, gHash(floor(grid))) * smoothstep(.9, .35, fwidth(grid.x)) * gSand; gn.xy += (vec2(gHash(floor(grid) + 3.), gHash(floor(grid) + 9.)) - .5) * glint * 5.; roughnessFactor = mix(roughnessFactor, .3, glint); diffuseColor.rgb *= 1. + glint * .5;` : ''}
        gn.xy += vec2(gSlope.x, -gSlope.y) + vec2(gPebble.x, -gPebble.y) * .5; gn = mix(gn, vec3(gn.xy * .035, 1.), gPool);
        normal = normalize(tbn * normalize(gn));`);
  };
  m.customProgramCacheKey = () => `gfx-ground-${half}-${sand}-${needles}-${fields}-${mud}-${stony}-${kind}`;
  return m;
}

function cityMaterial(THREE, texture, mask, half, wet) {
  const m = new THREE.MeshStandardMaterial({ map: texture('grass'), normalMap: texture('grassN', { srgb: false }), roughness: 1 });
  m.onBeforeCompile = (s) => {
    roughLight(s, 'material.roughness < .9'); // puddles and polished stones mirror the sky
    Object.assign(s.uniforms, {
      tMask: { value: mask }, tDirt: { value: texture('dirt') }, tField: { value: texture('rubble') }, tBurnt: { value: texture('burnt') }, tDirtN: { value: texture('dirtN', { srgb: false }) }, uWet: { value: wet },
      tCob: { value: texture('cobble') }, tCobN: { value: texture('cobbleN', { srgb: false }) }, tCobR: { value: texture('cobbleR', { srgb: false }) }, tRubN: { value: texture('rubbleN', { srgb: false }) },
    });
    s.fragmentShader = street(s.fragmentShader, half);
  };
  m.customProgramCacheKey = () => `gfx-street-${half}`;
  return m;
}

// City ground: cobbles over earth and grass, with rubble and scorch marks. The mask holds dirt, rubble, scorch and cobbles.
const street = (shader, half) => shader
  .replace('#include <common>', `#include <common>
        uniform sampler2D tMask, tDirt, tField, tBurnt, tDirtN, tCob, tCobN, tCobR, tRubN; uniform float uWet; vec4 gW; vec2 gC; float gPool;`)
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
        // Water in the hollows of the paving.
        float dip = textureLod(tField, wp / 19. + .2, 3.5).g / .18; gPool = uWet * gW.a * (1. - gW.g) * smoothstep(1.02, 1.14, dip * .8 + slow2 * .25 - (co.g - .145) * .9);
        c *= mix(1., .4, gPool);
        diffuseColor.rgb *= c * (.72 + .28 * slow);`)
  .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = mix(1., clamp(texture2D(tCobR, gC).g * .82, .3, 1.), gW.a * (1. - gW.g)); roughnessFactor = mix(roughnessFactor, .05, gPool);`)
  .replace('#include <normal_fragment_maps>', `
        vec3 gn = mix(texture2D(tDirtN, vNormalMapUv).xyz, texture2D(tCobN, gC).xyz, gW.a);
        gn = mix(gn, texture2D(tRubN, vNormalMapUv * 1.3).xyz, gW.g) * 2. - 1.; gn = mix(gn, vec3(gn.xy * .035, 1.), gPool);
        normal = normalize(tbn * normalize(gn * vec3(1.3, 1.3, 1.)));`);
