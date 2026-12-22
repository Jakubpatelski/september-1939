// Turns the game's own 3D soldiers and guns into flat poster prints.
import { COLORS } from './theme.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// Brightness steps from dark to light, one flat ink per step.
const INKS = {
  poland: [[0.33, COLORS.ink], [0.57, COLORS.polandDark], [9, COLORS.paper]],
  germany: [[0.31, COLORS.ink], [0.48, COLORS.germanyDark], [0.66, '#8b979d'], [9, COLORS.paper]],
};

export function createArt(ctx) {
  const { THREE, renderer } = ctx;
  const soldiers = new Map(), guns = new Map();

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

  // Light glinting on a helmet turns into a small mark that could be taken for an emblem.
  // Paint such spots over with the ink around them. Rows run from the bottom up.
  function cleanHelmet(step, w, h) {
    const from = Math.floor(h * 0.872) * w, seen = new Uint8Array(step.length);
    for (let s = from; s < step.length; s++) {
      if (seen[s] || step[s] === 255) continue;
      const ink = step[s], spot = [s]; let around = -1; seen[s] = 1;
      for (let n = 0; n < spot.length; n++) for (const d of [1, -1, w, -w]) {
        const j = spot[n] + d;
        if (j < from || j >= step.length) continue;
        if (step[j] !== ink) { if (step[j] !== 255) around = step[j]; } else if (!seen[j]) { seen[j] = 1; spot.push(j); }
      }
      if (spot.length < 900 && around >= 0) for (const i of spot) step[i] = around;
    }
  }

  function soldier(side, weaponId) {
    const key = `${side}|${weaponId}`;
    if (soldiers.has(key)) return soldiers.get(key);
    let out = null;
    try {
      const w = 840, h = 1200, scene = new THREE.Scene(); light(scene, -3, 4, -4);
      const s = ctx.models.soldier(side, { variant: 0 });
      if (weaponId) s.setWeapon(weaponId);
      scene.add(s.object3D); s.play('idle');
      for (let i = 0; i < 25; i++) s.update(1 / 30);
      s.object3D.traverse((o) => { if (o.name === 'body') o.visible = true; if (o.name === 'body-far') o.visible = false; });
      const camera = new THREE.PerspectiveCamera(24, w / h, 0.1, 50);
      camera.position.set(-1.2, 1.25, -4.6); camera.lookAt(0, 0.95, 0);
      const px = shoot(scene, camera, w, h); s.dispose?.();
      // Brightness, softened a little so the ink edges come out clean.
      const lum = new Float32Array(w * h), soft = new Float32Array(w * h);
      for (let i = 0; i < lum.length; i++) lum[i] = ((0.4 * px[i * 4] + 0.46 * px[i * 4 + 1] + 0.14 * px[i * 4 + 2]) / 255) ** 0.4545;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        let a = 0, n = 0;
        for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const i = (y + j) * w + x + k; if (px[i * 4 + 3] > 127) { a += lum[i]; n++; } }
        soft[y * w + x] = n ? a / n : 0;
      }
      out = sheet(w, h);
      const c = out.getContext('2d'), img = c.createImageData(w, h), inks = INKS[side].map(([t, col]) => [t, rgb(col)]);
      const step = new Uint8Array(w * h);
      for (let i = 0; i < step.length; i++) step[i] = px[i * 4 + 3] < 8 ? 255 : inks.findIndex(([t]) => soft[i] < t);
      cleanHelmet(step, w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, o = ((h - 1 - y) * w + x) * 4;
        if (step[i] === 255) continue;
        const [r, g, b] = inks[step[i]][1];
        img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = px[i * 4 + 3];
      }
      c.putImageData(img, 0, 0);
    } catch (err) { console.warn('ui: no soldier picture', err); out = null; }
    soldiers.set(key, out);
    return out;
  }

  // A flat side view of a gun, as an image address, or null when there is no model for it.
  function gun(id) {
    if (guns.has(id)) return guns.get(id);
    let out = null;
    try {
      const scene = new THREE.Scene(), m = ctx.models.weapon(id); scene.add(m); light(scene, -3, 3, 0);
      const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const w = 360, h = Math.max(24, Math.min(240, Math.round((w * size.y) / size.z)));
      const hw = size.z / 2, hh = (hw * h) / w, camera = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.01, 10);
      camera.position.set(mid.x - 3, mid.y, mid.z); camera.lookAt(mid);
      const px = shoot(scene, camera, w, h), cv = sheet(w, h), c = cv.getContext('2d'), img = c.createImageData(w, h), [r, g, b] = rgb(COLORS.paper);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = ((h - 1 - y) * w + x) * 4;
        img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = px[(y * w + x) * 4 + 3];
      }
      c.putImageData(img, 0, 0); out = cv.toDataURL();
    } catch { out = null; }
    guns.set(id, out);
    return out;
  }
  return { soldier, gun };
}
