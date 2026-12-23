// Pieces of earth, stone, wood and brick thrown by explosions and breaking things. The graphics card works out their flight:
// each piece is given its whole path when it is born, with one bounce, and then lies still until it sinks away.
const MAX = 320;

/** shape: 'lump' for earth and stone, 'board' for wood. */
export function createDebris(ctx, shape = 'lump') {
  const { THREE, scene } = ctx, geo = new THREE.InstancedBufferGeometry(), base = shape === 'board' ? new THREE.BoxGeometry(1, 1, 1).toNonIndexed() : new THREE.IcosahedronGeometry(0.5, 0), pos = base.attributes.position, seen = new Map();
  for (let i = 0; i < pos.count; i++) { // dents, the same for corners that meet
    const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => v.toFixed(2)).join(); if (!seen.has(k)) seen.set(k, shape === 'board' ? 0.94 + Math.random() * 0.1 : 0.7 + Math.random() * 0.55);
    const s = seen.get(k); pos.setXYZ(i, pos.getX(i) * s, pos.getY(i) * s, pos.getZ(i) * s);
  }
  base.computeVertexNormals(); geo.setAttribute('position', pos); geo.setAttribute('normal', base.attributes.normal);
  const attr = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; };
  const from = attr('dFrom'), fly = attr('dFly'), look = attr('dLook'), turn = attr('dTurn'), all = [from, fly, look, turn], time = { value: 0 }; geo.instanceCount = 0;
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: false });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 dFrom, dFly, dLook, dTurn; uniform float uTime; varying vec3 vPiece; // place, birth | speed, seconds in the air | three sizes, life | axis, spin
      mat3 dSpin(float a) { vec3 k = dTurn.xyz; float c = cos(a), s = sin(a); return mat3(c + k.x*k.x*(1.-c), k.y*k.x*(1.-c) + k.z*s, k.z*k.x*(1.-c) - k.y*s, k.x*k.y*(1.-c) - k.z*s, c + k.y*k.y*(1.-c), k.z*k.y*(1.-c) + k.x*s, k.x*k.z*(1.-c) + k.y*s, k.y*k.z*(1.-c) - k.x*s, c + k.z*k.z*(1.-c)); }`)
      .replace('#include <beginnormal_vertex>', `float dAge = uTime - dFrom.w, dAir = min(dAge, dFly.w), dHop = clamp((dAge - dFly.w) / .32, 0., 1.);
      mat3 dTurnBy = dSpin(dTurn.w * (dAir + dHop * .2) + dFrom.x); vec3 objectNormal = dTurnBy * (normal / dLook.xyz) ; objectNormal = normalize(objectNormal);${shape === 'board' ? ' objectNormal = normalize(mix(objectNormal, vec3(0., 1., 0.), dHop * .8));' : ''}`)
      .replace('#include <begin_vertex>', `vPiece = color; float dLeft = smoothstep(dLook.w, dLook.w - 1.2, dAge) * step(0., dAge);
      vec3 dAt = dTurnBy * (position * dLook.xyz); ${shape === 'board' ? 'vec3 dP = position * dLook.xyz; dAt = mix(dAt, vec3(dP.x * cos(dFrom.x) - dP.y * sin(dFrom.x), dP.z, dP.x * sin(dFrom.x) + dP.y * cos(dFrom.x)), dHop * dHop);' : ''} // boards end up lying flat
      vec3 transformed = dAt * dLeft + dFrom.xyz + dFly.xyz * dAir; transformed.y -= 4.9 * dAir * dAir;
      transformed.xz += dFly.xz * .32 * .35 * dHop; transformed.y += dHop * (1. - dHop) * min(1.2, .07 * length(dFly.xyz));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPiece;').replace('#include <color_fragment>', 'diffuseColor.rgb = vPiece;');
  };
  mat.customProgramCacheKey = () => `debris-${shape}`; // both shapes come from the same lines above, so three would take them for one
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); tint.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('color', tint); all.push(tint); mat.vertexColors = true;
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'fx-debris'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.raycast = () => {}; mesh.userData.moves = true; scene.add(mesh);
  let next = 0, until = 0, dirty = false; const axis = new THREE.Vector3();
  return {
    mesh,
    /** size: [x, y, z] in metres. */
    throw(x, y, z, vx, vy, vz, { size, color, life = 9, spin = 9 }) {
      if (shape === 'board') { const [thin, mid, long] = [...size].sort((a, b) => a - b); size = [mid, long, thin]; }
      const h = ctx.map?.groundHeight; let land = 2;
      for (let i = 0, floor = h ? h(x, z) : 0; i < 3; i++) { land = (vy + Math.sqrt(Math.max(0, vy * vy + 19.6 * Math.max(0, y - floor)))) / 9.8; if (h) floor = h(x + vx * land, z + vz * land) + (shape === 'board' ? size[2] * 0.6 : size[1] * 0.3); }
      axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      from.setXYZW(next, x, y, z, time.value); fly.setXYZW(next, vx, vy, vz, Math.max(0.05, land)); look.setXYZW(next, ...size, life); turn.setXYZW(next, axis.x, axis.y, axis.z, (Math.random() - 0.5) * 2 * spin); tint.setXYZ(next, ...color);
      next = (next + 1) % MAX; geo.instanceCount = Math.max(geo.instanceCount, next || MAX); until = Math.max(until, time.value + life); dirty = true;
    },
    update(dt) { time.value += dt; if (dirty) { for (const a of all) a.needsUpdate = true; dirty = false; } if (geo.instanceCount && time.value > until) { geo.instanceCount = 0; next = 0; } mesh.visible = geo.instanceCount > 0; },
    clear() { geo.instanceCount = 0; next = 0; until = 0; look.array.fill(0); },
  };
}
