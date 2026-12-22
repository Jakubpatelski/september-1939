// Pictures of the guns, made from the game's own 3D models.

export function createArt(ctx) {
  const { THREE, renderer } = ctx;
  const guns = new Map();

  // Renders to an off-screen target and returns its pixels, leaving the game's renderer as it was.
  function shoot(scene, camera, w, h) {
    const target = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
    const old = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), shadow: renderer.shadowMap.autoUpdate };
    const px = new Uint8Array(w * h * 4);
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, px);
    } finally {
      renderer.setRenderTarget(old.target); renderer.setClearColor(old.color, old.alpha); renderer.shadowMap.autoUpdate = old.shadow;
      target.dispose();
    }
    return px;
  }
  function light(scene, x, y, z) {
    const d = new THREE.DirectionalLight(0xffffff, 3.2); d.position.set(x, y, z);
    scene.add(d, new THREE.HemisphereLight(0xd0d8e0, 0x504838, 1.4));
  }
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // A side view of a gun in its own colours, as an image address, or null when there is no model for it.
  function gun(id) {
    if (guns.has(id)) return guns.get(id);
    let out = null;
    try {
      const scene = new THREE.Scene(), m = ctx.models.weapon(id); scene.add(m); light(scene, -3, 3, 0);
      const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const w = 360, h = Math.max(24, Math.min(240, Math.round((w * size.y) / size.z)));
      const hw = size.z / 2, hh = (hw * h) / w, camera = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.01, 10);
      camera.position.set(mid.x - 3, mid.y, mid.z); camera.lookAt(mid);
      const px = shoot(scene, camera, w, h), cv = sheet(w, h), c = cv.getContext('2d'), img = c.createImageData(w, h);
      const tone = Uint8Array.from({ length: 256 }, (_, i) => 255 * (i / 255) ** 0.4545); // linear light to screen
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = ((h - 1 - y) * w + x) * 4, i = (y * w + x) * 4;
        for (let k = 0; k < 3; k++) img.data[o + k] = tone[px[i + k]];
        img.data[o + 3] = px[i + 3];
      }
      c.putImageData(img, 0, 0); out = cv.toDataURL();
    } catch { out = null; }
    guns.set(id, out);
    return out;
  }
  return { gun };
}
