// A picture of the battlefield from above that holds the height of whatever is on top, so that rain stops at roofs.
import * as THREE from 'three';

const SIZE = 1024, HIGH = 70;

export function topPicture(renderer, root, half) {
  root.updateMatrixWorld(true);
  const scene = new THREE.Scene(), mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `varying float vHigh; void main() { vec4 p = vec4(position, 1.);
      #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      #endif
      p = modelMatrix * p; vHigh = p.y; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: 'varying float vHigh; void main() { gl_FragColor = vec4(vHigh, 0., 0., 1.); }',
  });
  (function walk(o) {
    if (o.userData.moves || o.userData.casters || o.name === 'map-plants' || !o.visible && o.isMesh) return;
    if (o.isMesh && (o.name === 'map-water' || ![].concat(o.material)[0].transparent)) {
      const m = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, mat, 1) : new THREE.Mesh(o.geometry, mat);
      if (o.isInstancedMesh) { m.instanceMatrix = o.instanceMatrix; m.count = o.count; }
      m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); m.frustumCulled = false; scene.add(m);
    }
    o.children.forEach(walk);
  })(root);
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, HIGH + 40); cam.position.y = HIGH; cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const old = renderer.getRenderTarget(), shadows = renderer.shadowMap.enabled, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  try {
    renderer.shadowMap.enabled = false; renderer.setClearColor(0, 0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); // height 0 where there is nothing
  } finally { renderer.setRenderTarget(old); renderer.shadowMap.enabled = shadows; renderer.setClearColor(clear, alpha); mat.dispose(); }
  return { texture: target.texture, half };
}
