// Window panes that break when a bullet goes through or something explodes close by. All panes of a map are drawn in one go.
// Bullets are not stopped or turned by glass, and soldiers see through it.
const SHARDS = 150;

/** list: panes from Builder.pane: { x, y, z, w, h, right, normal, whole }. */
export function createGlass(ctx, list) {
  const { THREE } = ctx, group = new THREE.Group(); group.name = 'map-panes'; group.userData.moves = true;
  const n = list.length; if (!n) return { group, update() {}, reset() {} };
  const state = new Float32Array(n * 4), size = new Float32Array(n * 3); // state: broken or not, where it was hit (0 to 1), seed. size: width, height, soot
  const plane = new THREE.PlaneGeometry(1, 1), states = new THREE.InstancedBufferAttribute(state, 4); plane.setAttribute('aState', states);
  const mat = new THREE.MeshStandardMaterial({ color: 0x20292b, roughness: 0.06, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aState; attribute vec3 aSize; varying vec4 vState; varying vec3 vSize; varying vec2 vPane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvState = aState; vSize = aSize; vPane = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vState; varying vec3 vSize; varying vec2 vPane; float gEdge;
      float gh(float a) { return fract(sin(a * 91.7 + vState.w * 37.1) * 4375.5); }`)
      .replace('#include <map_fragment>', `
      gEdge = 0.; float px = length(fwidth(vPane * vSize.xy));
      if (vState.x > .5) { // cracks run from the hit to the frame; between them stand pieces of different length, and some have fallen out
        const float N = 13.; vec2 at = vPane * vSize.xy, c = clamp(vState.yz, .15, .85) * vSize.xy, d = at - c, rim = min(vPane, 1. - vPane) * vSize.xy;
        float x = fract(atan(d.y, d.x) / 6.28318 + 1.) * N, k = floor(x); if (x < k + .7 * gh(k)) k -= 1.;
        float lo = k + .7 * gh(mod(k, N)), hi = k + 1. + .7 * gh(mod(k + 1., N)), n1 = mod(k, N), mid = (lo + hi) * .5 / N * 6.28318, r = length(d);
        vec2 way = vec2(cos(mid), sin(mid)), to = mix(c, vSize.xy - c, step(0., way)) / max(abs(way), vec2(.001)); float reach = min(to.x, to.y), luck = gh(n1 + 20.);
        float hole = luck < .3 ? 9. : reach * mix(.5, 1., sqrt(gh(n1 + 40.))), lean = mid + (gh(n1 + 60.) - .5) * 1.1, far = dot(d, vec2(cos(lean), sin(lean))) - hole;
        float stub = .004 + .012 * gh(floor((at.x + at.y) / .07) + 80.) - min(rim.x, rim.y); far = max(far, stub); if (far < 0.) discard; // crumbs stay in the putty
        float crack = r * sin(min(min(x - lo, hi - x), 3.) / N * 6.28318);
        gEdge = max(1. - smoothstep(0., .006, far), (1. - smoothstep(0., .003, crack)) * .8) * clamp(.006 / px, 0., 1.);
      }`)
      // hand-made panes: each sits a little askew and the sheet is wavy, so every window mirrors another piece of the sky
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 at = vPane * vSize.xy; float s = vState.w * 40. + vSize.z * 90. + vSize.x * 7.; vec2 lean = (vec2(gh(2.), gh(5.)) - .5) * .09 + vec2(sin(at.y * 9. + s + sin(at.x * 5. + s)), sin(at.x * 11. + s * 1.7 + sin(at.y * 4.))) * .016;
        normal = normalize(normal + (viewMatrix * vec4(0., lean.y, 0., 0.)).xyz + normalize(cross(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)) * lean.x); }`)
      .replace('#include <opaque_fragment>', `
      float mirror = .2 + .8 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.5);
      float dirt = .07 + .2 * smoothstep(.1, 0., min(min(vPane.x, 1. - vPane.x) * vSize.x, vPane.y * vSize.y)) + vSize.z, all = clamp(dirt + mirror + gEdge * .5, 0., .96);
      gl_FragColor = vec4((totalDiffuse * 2.5 * dirt + radiance * mirror + reflectedLight.directSpecular + gEdge * radiance * .6) / all, all);`);
  };
  const panes = new THREE.InstancedMesh(plane, mat, n), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  list.forEach((p, i) => { size.set([p.w, p.h, ((i * 0.618) % 1) * 0.12], i * 3); panes.setMatrixAt(i, m.makeBasis(p.right.clone().multiplyScalar(p.w), up.clone().multiplyScalar(p.h), p.normal).setPosition(p.x, p.y, p.z)); });
  plane.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3));
  panes.name = 'map-breakable'; panes.frustumCulled = false; panes.receiveShadow = true; panes.renderOrder = 2; group.add(panes);

  // Falling splinters
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.55, -0.25, 0, -0.1, 0.6, 0], 3)); tri.computeVertexNormals();
  const splinters = new THREE.InstancedMesh(tri, new THREE.MeshStandardMaterial({ color: 0xa9bcbc, roughness: 0.08, transparent: true, opacity: 0.6, side: THREE.DoubleSide, envMapIntensity: 2.2 }), SHARDS), bits = [], o = new THREE.Object3D(); let next = 0;
  splinters.count = 0; splinters.frustumCulled = false; splinters.name = 'map-splinters'; group.add(splinters);
  const hit = new THREE.Vector3(), rnd = (k) => (Math.random() - 0.5) * k;

  function smash(i, u, v, push, loud) {
    if (state[i * 4]) return; state.set([1, u, v, Math.random()], i * 4); states.needsUpdate = true; const p = list[i];
    if (ctx.camera.position.distanceToSquared(hit.set(p.x, p.y, p.z)) < 3600) for (let k = 0, c = loud ? 14 : 7; k < c; k++) {
      const a = Math.random() - 0.5, b = Math.random() - 0.5, ground = ctx.map.groundHeight(p.x, p.z);
      bits[next++ % SHARDS] = { x: p.x + p.right.x * a * p.w, y: p.y + b * p.h, z: p.z + p.right.z * a * p.w, vx: push.x * (1 + Math.random() * 2) + rnd(1.2), vy: rnd(1.6), vz: push.z * (1 + Math.random() * 2) + rnd(1.2), rx: rnd(6), ry: rnd(6), spin: rnd(18), s: 0.035 + Math.random() ** 2 * 0.13, life: 6, ground };
    }
    if (loud) { ctx.fx?.burst?.('glass', hit, p.normal); ctx.fx?.play?.('impact_glass', hit); }
  }
  // All panes on the way of a bullet. The outer faces of the walls stop it a little before the glass, so look half a metre further.
  function bullet({ origin, dir, end }) {
    if (!group.parent?.visible) return; const reach = origin.distanceTo(end) + 0.5;
    for (let i = 0; i < n; i++) {
      if (state[i * 4]) continue; const p = list[i], s = dir.x * p.normal.x + dir.z * p.normal.z; if (Math.abs(s) < 0.05) continue;
      const t = ((p.x - origin.x) * p.normal.x + (p.z - origin.z) * p.normal.z) / s; if (t < 0 || t > reach) continue;
      const v = (origin.y + dir.y * t - p.y) / p.h + 0.5, u = ((origin.x + dir.x * t - p.x) * p.right.x + (origin.z + dir.z * t - p.z) * p.right.z) / p.w + 0.5;
      if (u > 0 && u < 1 && v > 0 && v < 1) smash(i, u, v, dir, true);
    }
  }
  function blast({ position, radius = 8 }) {
    if (!group.parent?.visible) return; let loud = 3;
    for (let i = 0; i < n; i++) { const p = list[i], d = Math.hypot(p.x - position.x, p.y - position.y, p.z - position.z); if (d < radius * 1.7 && !state[i * 4]) smash(i, 0.3 + Math.random() * 0.4, 0.3 + Math.random() * 0.4, new THREE.Vector3(p.x - position.x, 0, p.z - position.z).normalize().multiplyScalar(1.6), loud-- > 0); }
  }
  ctx.events?.on('weapon:fired', bullet); ctx.events?.on('grenade:exploded', blast);

  function reset() { bits.length = 0; next = 0; splinters.count = 0; list.forEach((p, i) => state.set(p.whole ? [0, 0, 0, 0] : [1, 0.3 + ((i * 0.37) % 1) * 0.4, 0.3 + ((i * 0.71) % 1) * 0.4, (i * 0.618) % 1], i * 4)); states.needsUpdate = true; }
  function update(dt) {
    if (!bits.length) return; let k = 0;
    for (const b of bits) {
      if ((b.life -= dt) <= 0) continue;
      if (b.y > b.ground + 0.02) { b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rx += b.spin * dt; } else { b.y = b.ground + 0.02; b.rx = 1.57; }
      o.position.set(b.x, b.y, b.z); o.rotation.set(b.rx, b.ry, 0, 'YXZ'); o.scale.setScalar(b.s * Math.min(1, b.life)); o.updateMatrix(); splinters.setMatrixAt(k++, o.matrix);
    }
    splinters.count = k; splinters.instanceMatrix.needsUpdate = true; if (!k) bits.length = next = 0;
  }
  reset();
  return { group, update, reset };
}
