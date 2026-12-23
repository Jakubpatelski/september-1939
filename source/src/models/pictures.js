// Pictures for soldiers and guns: a map of folds and seams, painted skin, and close-up surfaces.
// Everything starts neutral and fills in once the pictures are decoded, so nothing has to wait for them.
import * as THREE from 'three';
import { PIC } from './kit.js';

const W = 2048, H = 1024, S = 512, LAYERS = 5; // layers: wool, leather, wood, steel, canvas
const fill = (n, c) => { const a = new Uint8Array(n * 4); for (let i = 0; i < a.length; i += 4) a.set(c, i); return a; };
function setup(t, mip = true) { t.generateMipmaps = mip; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; }

const folds = setup(new THREE.DataTexture(fill(W * H, [128, 128, 255, 128]), W, H));
const skin = setup(new THREE.DataTexture(fill(1, [222, 193, 173, 255]), 1, 1)); skin.colorSpace = THREE.SRGBColorSpace;
const hand = setup(new THREE.DataTexture(fill(1, [200, 148, 124, 255]), 1, 1)); hand.colorSpace = THREE.SRGBColorSpace;
const detail = setup(new THREE.DataArrayTexture(fill(S * S * LAYERS, [128, 128, 128, 255]), S, S, LAYERS)); detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
export const uniforms = { uFolds: { value: folds }, uSkin: { value: skin }, uDetail: { value: detail } };
export const handUniforms = { ...uniforms, uSkin: { value: hand } }; // the player's own hands have their own picture

async function pixels(url) {
  const im = new Image(); im.src = url; await im.decode();
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height);
}
let started = null;
export function loadPictures() {
  return started ||= (async () => {
    const mix = async (tex, keys) => { const src = await Promise.all(keys.map(k => pixels(PIC[k]))), d = tex.image.data; src.forEach((s, c) => { const a = s.data; for (let i = 0; i < a.length; i += 4) d[i + c] = a[i]; }); tex.needsUpdate = true; };
    await mix(folds, ['nx', 'ny', 'ao', 'mul']);
    await mix(detail, ['lum', 'dnx', 'dny']);
    for (const [tex, key] of [[skin, 'skin'], [hand, 'hand']]) { const s = await pixels(PIC[key]); tex.dispose(); tex.image = { data: new Uint8Array(s.data.buffer), width: s.width, height: s.height }; tex.needsUpdate = true; }
  })().catch(e => console.warn('models: pictures did not load, using plain surfaces', e));
}
