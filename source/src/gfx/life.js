// Small things that move in the air: pollen in the morning sun, ash over the burning city, and birds far above.
// Both are set by the battle's mood: motes { count, colour, size, fall, wind }, birds { colour, count, high, size }.
import * as THREE from 'three';
import { rng } from '../map/util.js';

const BOX = 22; // metres; the motes fill a box around the camera and come back in on the other side

export function createLife(ctx) {
  const R = rng(12), clock = { value: 0 };
  const quad = new THREE.PlaneGeometry(1, 1), most = 500, seeds = new Float32Array(most * 4); for (let i = 0; i < seeds.length; i++) seeds[i] = R();
  const dust = new THREE.InstancedBufferGeometry(); dust.index = quad.index; dust.setAttribute('position', quad.attributes.position); dust.setAttribute('uv', quad.attributes.uv); dust.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  const u = { uTime: clock, uSize: { value: 0.02 }, uDrift: { value: new THREE.Vector3() }, uColour: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uShine: { value: 0 } };
  const motes = new THREE.Mesh(dust, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 seed; uniform float uTime, uSize, uShine; uniform vec3 uDrift, uSun; varying vec2 vUv; varying float vLight;
      void main() {
        vec3 p = seed.xyz * ${BOX.toFixed(1)} + uDrift * uTime * (.6 + seed.w * .8) + vec3(sin(uTime * .5 + seed.w * 40.), sin(uTime * .37 + seed.x * 40.) * .5, cos(uTime * .43 + seed.y * 40.)) * .6;
        p = mod(p - cameraPosition, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)}; float away = length(p);
        vec4 v = viewMatrix * vec4(cameraPosition + p, 1.); float turn = uTime * (1. + seed.w * 2.) + seed.x * 6.28; vec2 q = position.xy; q.x *= mix(1., cos(turn), step(.03, uSize)); // flakes tumble
        v.xy += mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q * uSize * (.5 + seed.z);
        gl_Position = projectionMatrix * v; vUv = uv; float s = max(dot(normalize(p), uSun), 0.);
        vLight = smoothstep(${(BOX / 2).toFixed(1)}, ${(BOX * 0.32).toFixed(1)}, away) * smoothstep(.5, 1.6, away) * mix(1., .12 + pow(s, 4.) * 1.6, uShine);
      }`,
    fragmentShader: `uniform vec3 uColour; varying vec2 vUv; varying float vLight;
      void main() { float a = smoothstep(.5, .28, length(vUv - .5)) * vLight * .8; if (a < .01) discard; gl_FragColor = vec4(uColour, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
  motes.frustumCulled = false; motes.renderOrder = 9; motes.raycast = () => {}; motes.visible = false;

  // A bird: a body and two wings of two parts each, beaten in the vertex shader.
  const shape = [[0, 0.5, 0], [0.09, 0, 0], [-0.09, 0, 0], [0, -0.42, 0]], wing = (s) => [[s * 0.06, 0.16, 0], [s * 0.06, -0.12, 0], [s * 0.55, 0.2, 0], [s * 0.55, -0.03, 0], [s * 1.15, -0.02, 0]];
  const pts = [...shape, ...wing(1), ...wing(-1)].map(([x, z]) => [x, 0, -z]), bird = new THREE.BufferGeometry(); bird.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); bird.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 6, 7, 8, 9, 11, 10, 11, 12, 10, 11, 13, 12]);
  const feathers = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); feathers.onBeforeCompile = (s) => {
    s.uniforms.uTime = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float who = instanceMatrix[1].w + float(gl_InstanceID) * 1.7, rest = smoothstep(-.2, .5, sin(uTime * .31 + who)), beat = sin(uTime * 9. + who * 3.) * rest, w = abs(position.x);
      transformed.y += w * (.12 + beat * .5) + max(w - .55, 0.) * (sin(uTime * 9. + who * 3. - 1.) * rest * .5 - .25);`);
  };
  const flock = new THREE.InstancedMesh(bird, feathers, 24); flock.frustumCulled = false; flock.visible = false; flock.name = 'birds'; motes.name = 'motes';
  const paths = Array.from({ length: 24 }, (_, i) => ({ a: R() * 6.28, r: 35 + R() * 45, y: R() * 14, v: (0.8 + R() * 0.4) * (i % 5 ? 1 : -1), s: 0.85 + R() * 0.4 })), o = new THREE.Object3D(); let birds = null;
  ctx.scene.add(motes, flock);

  return {
    set(mood, sun) {
      const m = mood.motes; birds = mood.birds || null; flock.visible = !!birds; motes.visible = !!m;
      if (m) { dust.instanceCount = Math.min(most, m.count); u.uSize.value = m.size; u.uColour.value.set(m.colour).multiplyScalar(m.bright ?? 1); u.uDrift.value.set(m.wind ?? 0.3, -(m.fall ?? 0), (m.wind ?? 0.3) * 0.5); u.uSun.value.copy(sun); u.uShine.value = m.shine ?? 0; }
      if (birds) { flock.count = birds.count; feathers.color.set(birds.colour); }
    },
    update(dt) {
      clock.value += dt; if (!birds) return;
      const t = clock.value, cx = Math.sin(t * 0.013) * 50, cz = Math.cos(t * 0.017) * 50 - 10;
      for (let i = 0; i < birds.count; i++) {
        const p = paths[i], a = p.a + (t * p.v * 7) / p.r, way = Math.sign(p.v); o.position.set(cx + Math.cos(a) * p.r, birds.high + p.y + Math.sin(t * 0.2 + p.a * 5) * 2, cz + Math.sin(a) * p.r);
        o.rotation.set(0, -a + (way > 0 ? Math.PI : 0), 0.35 * way, 'YXZ'); o.scale.setScalar(birds.size * p.s); o.updateMatrix(); flock.setMatrixAt(i, o.matrix);
      }
      flock.instanceMatrix.needsUpdate = true;
    },
  };
}
