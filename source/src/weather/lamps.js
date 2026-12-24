// Bright points far away and overhead: flares hanging on their parachutes, and guns flashing behind the horizon. One mesh.
import * as THREE from 'three';

const COUNT = 16;

export function createLamps(ctx) {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4), tone = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4);
  g.setAttribute('aAt', at); g.setAttribute('aTone', tone); g.instanceCount = 0;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aAt, aTone; varying vec2 vUv; varying vec4 vTone; varying float vWide;
      void main() { vUv = uv * 2. - 1.; vTone = aTone; vec4 q = viewMatrix * vec4(aAt.xyz, 1.); vWide = aTone.a; q.xy += position.xy * aAt.w * vec2(1. + vWide * .9, 1.); gl_Position = projectionMatrix * q; }`,
    // A flare is a burning point in a wide, faint halo; a gun flash is a soft dome of light.
    fragmentShader: `varying vec2 vUv; varying vec4 vTone; varying float vWide;
      void main() { float r = length(vUv), edge = smoothstep(1., .5, r), a = vWide > .5 ? pow(max(1. - r, 0.), 1.8) : exp(-r * r * 2600.) * 14. + .3 * edge / (1. + r * r * 45.);
        gl_FragColor = vec4(vTone.rgb * a * edge, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.name = 'weather-lamps'; m.frustumCulled = false; m.visible = false; m.renderOrder = 8; m.raycast = () => {}; ctx.scene.add(m);
  const lamps = new Set();
  return {
    /** Returns a lamp { position, size, colour (THREE.Color), dome }; set its colour to black to put it out. */
    add(size, dome = false) { const l = { position: new THREE.Vector3(), size, colour: new THREE.Color(0, 0, 0), dome }; lamps.add(l); return l; },
    clear() { for (const l of lamps) l.colour.setRGB(0, 0, 0); m.visible = false; },
    update() {
      let n = 0; for (const { position: p, size, colour: c, dome } of lamps) { if (c.r + c.g + c.b < 1e-3 || n >= COUNT) continue; at.setXYZW(n, p.x, p.y, p.z, size); tone.setXYZW(n++, c.r, c.g, c.b, dome ? 1 : 0); }
      m.visible = n > 0; g.instanceCount = n; if (n) at.needsUpdate = tone.needsUpdate = true;
    },
  };
}
