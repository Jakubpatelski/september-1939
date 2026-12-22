// One flat sheet of water under the whole map. The ground hides it wherever there is land.
export function waterMesh(THREE, level, time) {
  const S = 256, h = new Float32Array(S * S), d = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) h[j * S + i] = swell(i / S, j / S);
  for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k += 4) {
    const dx = (h[j * S + ((i + 1) % S)] - h[j * S + ((i + S - 1) % S)]) * 9, dy = (h[((j + 1) % S) * S + i] - h[((j + S - 1) % S) * S + i]) * 9, l = Math.hypot(dx, dy, 1);
    d[k] = (-dx / l * 0.5 + 0.5) * 255; d[k + 1] = (-dy / l * 0.5 + 0.5) * 255; d[k + 2] = (1 / l * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  const map = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  map.repeat.set(75, 75);
  const mat = new THREE.MeshStandardMaterial({ color: 0x1d2b30, roughness: 0.16, metalness: 0, normalMap: map, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.7 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), mat);
  m.position.y = level; m.name = 'map-water'; m.receiveShadow = true;
  m.onBeforeRender = () => { map.offset.set(time.value * 0.018, time.value * 0.011); };
  return m;
}
// Sine waves with whole repeats, so the pattern tiles.
function swell(u, v) {
  let s = 0; const T = 6.28318;
  for (const [a, b, p, k] of [[3, 7, 0, 1], [-2, 9, 1.7, .8], [5, 11, 4, .55], [-7, 13, 2.2, .4], [9, 17, 5, .3], [-12, 21, .6, .22], [17, 9, 3, .2], [23, -19, 1, .14], [-29, 27, 2, .1]]) s += Math.sin(T * (a * u + b * v) + p + Math.sin(T * (2 * u - v)) * 0.7) * k;
  return s * 0.06;
}
