// Leaves, grass and dry earth are so rough that they mirror nothing, so the light of the sky is read once instead of twice.
// Use inside onBeforeCompile. mirrors: a GLSL condition for the pixels that do need a mirror image, such as puddles.
export function roughLight(shader, mirrors) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', `
    #ifdef USE_ENVMAP
    vec3 skyLight = getIBLIrradiance(geometryNormal), mirrored = skyLight * RECIPROCAL_PI;
    ${mirrors ? `if (${mirrors}) mirrored = getIBLRadiance(geometryViewDir, geometryNormal, material.roughness);` : ''}
    irradiance += skyLight; radiance += mirrored;
    #endif`);
}
