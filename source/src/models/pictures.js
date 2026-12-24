// Pictures for soldiers and guns: a map of folds and seams, photographed faces, and close-up surfaces.
// Everything starts neutral and fills in once the pictures are decoded, so nothing has to wait for them.
import * as THREE from 'three';
import { PIC } from './kit.js';

const W = 2048, H = 1024, S = 512, LAYERS = 6; // layers: wool, leather, wood, steel, canvas, and the skin of the soldiers' hands
const fill = (n, c) => { const a = new Uint8Array(n * 4); for (let i = 0; i < a.length; i += 4) a.set(c, i); return a; };
function setup(t, mip = true) { t.generateMipmaps = mip; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; }

const folds = setup(new THREE.DataTexture(fill(W * H, [128, 128, 255, 128]), W, H));
const skin = setup(new THREE.DataTexture(fill(1, [186, 142, 120, 255]), 1, 1)); skin.colorSpace = THREE.SRGBColorSpace;
const hand = setup(new THREE.DataTexture(fill(1, [200, 148, 124, 255]), 1, 1)); hand.colorSpace = THREE.SRGBColorSpace;
const detail = setup(new THREE.DataArrayTexture(fill(S * S * LAYERS, [128, 128, 128, 255]), S, S, LAYERS)); detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
const noRelief = setup(new THREE.DataTexture(fill(1, [128, 128, 255, 255]), 1, 1)), relief = setup(new THREE.DataTexture(fill(1, [128, 128, 255, 255]), 1, 1));
export const uniforms = { uFolds: { value: folds }, uSkin: { value: skin }, uDetail: { value: detail }, uRelief: { value: relief } };
export const handUniforms = { ...uniforms, uSkin: { value: hand }, uRelief: { value: noRelief } }; // the player's own hands have their own picture

const open = async (url) => { const im = new Image(); im.src = url; await im.decode(); return im; };
async function pixels(url) {
  const im = await open(url);
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height);
}
// Sixteen photographed faces in one picture. The browser hands it straight to the graphics card; on Low at half size.
let half = false, faces = null;
async function showFaces() {
  const small = half, im = await open(PIC.faces); if (small !== half) return showFaces(); let src = im;
  if (small) { src = document.createElement('canvas'); src.width = im.width / 2; src.height = im.height / 2; const x = src.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, src.width, src.height); }
  const t = setup(new THREE.Texture(src)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; uniforms.uSkin.value = t; faces?.dispose(); faces = t;
}
export function faceDetail(quality) { const low = quality === 'low'; if (low === half) return; half = low; if (faces) showFaces(); }
let started = null;
export function loadPictures() {
  return started ||= (async () => {
    const mix = async (tex, keys) => { const src = await Promise.all(keys.map(k => pixels(PIC[k]))), d = tex.image.data; src.forEach((s, c) => { const a = s.data; for (let i = 0; i < a.length; i += 4) d[i + c] = a[i]; }); tex.needsUpdate = true; };
    await mix(folds, ['nx', 'ny', 'ao', 'mul']);
    { const [x, y] = await Promise.all([pixels(PIC.facenx), pixels(PIC.faceny)]), d = new Uint8Array(x.data.length).fill(255); for (let i = 0; i < d.length; i += 4) { d[i] = x.data[i]; d[i + 1] = y.data[i]; } relief.dispose(); relief.image = { data: d, width: x.width, height: x.height }; relief.needsUpdate = true; }
    await showFaces();
    await mix(detail, ['lum', 'dnx', 'dny']);
    for (const [tex, key] of [[hand, 'hand']]) { const s = await pixels(PIC[key]); tex.dispose(); tex.image = { data: new Uint8Array(s.data.buffer), width: s.width, height: s.height }; tex.needsUpdate = true;
      const d = detail.image.data, k = s.width / S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 3; c++) { let sum = 0; for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) sum += s.data[((y * k + b) * s.width + x * k + a) * 4 + c]; d[((5 * S + y) * S + x) * 4 + c] = sum / (k * k); } detail.needsUpdate = true; }
  })().catch(e => console.warn('models: pictures did not load, using plain surfaces', e));
}
