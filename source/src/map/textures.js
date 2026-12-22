// Every surface is painted in code: a colour map and a normal map from the same height field, both tiling.
import { fbm, noise, clamp, smooth, mix, rng } from './util.js';

const vor = (x, y, p) => { // tiling cell pattern: [distance to edge, cell value]
  const xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, wx = ((cx % p) + p) % p, wy = ((cy % p) + p) % p;
    const d = Math.hypot(cx + 0.15 + 0.7 * noise(wx + 0.01, wy * 7 + 3) - x, cy + 0.15 + 0.7 * noise(wx * 5 + 11, wy + 0.01) - y);
    if (d < a) { b = a; a = d; id = noise(wx * 3 + 1, wy * 3 + 5); } else if (d < b) b = d;
  }
  return [b - a, id];
};
// Each painter gets u, v in 0..1 and returns [r, g, b, height], colours 0..255.
const tone = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const PAINT = {
  plaster: { size: 512, bump: 1.6, rough: 0.95, fn(u, v) {
    const n = fbm(u * 6, v * 6, 6, 5), f = fbm(u * 48, v * 48, 48, 2), chip = smooth(0.66, 0.69, fbm(u * 5 + 3, v * 5 + 7, 5, 4));
    const crack = smooth(0.02, 0.0, Math.abs(fbm(u * 4 + 1, v * 4, 4, 4) - 0.5)) * smooth(0.5, 0.62, n);
    const k = 0.84 + (n - 0.5) * 0.34 + (f - 0.5) * 0.12 - crack * 0.3;
    if (chip > 0.5) { const c = tone([176, 128, 100], 0.75 + f * 0.5); return [...c, 0.2 + f * 0.25]; }
    return [255 * k, 250 * k, 240 * k, 0.75 + f * 0.12 - crack * 0.4];
  } },
  brick: { size: 512, bump: 3, rough: 0.92, fn(u, v) {
    const rows = 24, cols = 8, y = v * rows, r = Math.floor(y), x = u * cols + (r % 2) * 0.5, c = Math.floor(x) % cols, fx = x - Math.floor(x), fy = y - r;
    const e = Math.min(Math.min(fx, 1 - fx) * 3.2, Math.min(fy, 1 - fy)), m = smooth(0.06, 0.16, e), f = fbm(u * 64, v * 64, 64, 2), id = noise(c * 3 + 0.3, r * 5 + 0.7), s = fbm(u * 3, v * 3, 3, 3);
    const b = tone([150 + id * 34, 78 + id * 22, 56 + id * 12], 0.72 + f * 0.4 + (s - 0.5) * 0.3), g = tone([158, 150, 136], 0.7 + f * 0.4);
    return [mix(g[0], b[0], m), mix(g[1], b[1], m), mix(g[2], b[2], m), m * 0.7 + f * 0.25];
  } },
  wood: { size: 512, bump: 2.4, rough: 0.9, fn(u, v) { // boards run along v
    const n = 10, x = u * n, b = Math.floor(x), fx = x - b, gap = smooth(0.0, 0.05, Math.min(fx, 1 - fx)), id = noise(b * 3 + 0.5, 2.5);
    const g = fbm(u * 90, v * 5 + id * 9, 0, 3), g2 = noise(u * 160, (v + id) * 6), wear = fbm(u * 5, v * 5, 5, 3);
    const seam = v < 0.012 || v > 0.988 ? 0.6 : 1, k = (0.62 + id * 0.25 + g * 0.42 + (g2 - 0.5) * 0.18 + (wear - 0.5) * 0.25) * (0.25 + 0.75 * gap) * seam;
    return [212 * k, 203 * k, 190 * k, gap * 0.7 + g * 0.3];
  } },
  bark: { size: 256, bump: 5, rough: 1, fn(u, v) {
    const r = fbm(u * 14 + fbm(u * 4, v * 4, 4) * 1.5, v * 4, 0, 3), f = fbm(u * 40, v * 40, 40, 2), mark = smooth(0.66, 0.74, fbm(u * 3, v * 22, 0, 3)), k = (0.5 + r * 0.6 + (f - 0.5) * 0.3) * (1 - mark * 0.55); return [215 * k, 206 * k, 196 * k, r];
  } },
  thatch: { size: 512, bump: 4, rough: 1, fn(u, v) {
    const lay = (v * 5) % 1, s = fbm(u * 120, v * 9, 0, 2) * 0.6 + noise(u * 230, v * 14) * 0.4, moss = smooth(0.55, 0.72, fbm(u * 4, v * 4, 4, 3)), k = 0.42 + s * 0.65 + lay * 0.14;
    return [mix(178, 122, moss) * k, mix(156, 124, moss) * k, mix(116, 78, moss) * k, s * 0.7 + lay * 0.3];
  } },
  tile: { size: 512, bump: 4.5, rough: 0.85, fn(u, v) {
    const rows = 10, cols = 12, y = v * rows, r = Math.floor(y), x = u * cols + (r % 2) * 0.5, c = Math.floor(x) % cols, fx = x - Math.floor(x), fy = y - r;
    const cu = Math.sin(fx * Math.PI), id = noise(c * 3.1 + 0.4, r * 4.3 + 0.6), f = fbm(u * 40, v * 40, 40, 2), moss = smooth(0.6, 0.75, fbm(u * 5 + 2, v * 5, 5, 3));
    const e = smooth(0, 0.12, fy) * smooth(0, 0.08, Math.min(fx, 1 - fx)), k = (0.55 + id * 0.35 + f * 0.3) * (0.4 + 0.6 * e);
    return [mix(178, 108, moss) * k, mix(92, 104, moss) * k, mix(66, 66, moss) * k, (cu * 0.4 + (1 - fy) * 0.5 + f * 0.1) * e];
  } },
  stone: { size: 512, bump: 5, rough: 0.95, fn(u, v) {
    const [d, id] = vor(u * 7, v * 9, 63), m = smooth(0.03, 0.16, d), f = fbm(u * 32, v * 32, 32, 3), k = (0.6 + id * 0.45 + (f - 0.5) * 0.5) * (0.42 + 0.58 * m);
    return [172 * k, 166 * k, 152 * k, m * 0.75 + f * 0.25];
  } },
  metal: { size: 256, bump: 0.8, rough: 0.62, metal: 0.45, fn(u, v) {
    const n = fbm(u * 6, v * 6, 6, 5), f = fbm(u * 60, v * 60, 60, 2), rust = smooth(0.56, 0.7, n), k = 0.75 + f * 0.3;
    return [mix(225, 140, rust) * k, mix(225, 92, rust) * k, mix(225, 62, rust) * k, 0.5 + rust * f * 0.5];
  } },
  hay: { size: 256, bump: 4, rough: 1, fn(u, v) {
    const s = noise(u * 40 + fbm(u * 5, v * 5, 5) * 6, v * 90) * 0.5 + noise(u * 100, v * 34) * 0.5, k = 0.4 + s * 0.75; return [226 * k, 192 * k, 118 * k, s];
  } },
  sack: { size: 128, bump: 0.5, rough: 1, fn(u, v) {
    const w = (Math.sin(u * 200.96) * Math.sin(v * 200.96) + 1) / 2, n = fbm(u * 4, v * 4, 4, 3), k = 0.62 + w * 0.08 + n * 0.42; return [186 * k, 166 * k, 126 * k, w];
  } },
  dirt: { size: 512, bump: 3, rough: 1, fn(u, v) {
    const n = fbm(u * 8, v * 8, 8, 5), [d, id] = vor(u * 44, v * 44, 44), p = id > 0.7 ? smooth(0.12, 0.5, d) * 0.6 : 0, k = 0.62 + n * 0.6;
    return [mix(152 * k, 168, p * 0.6), mix(126 * k, 156, p * 0.6), mix(94 * k, 136, p * 0.6), n * 0.9 + p * 0.3];
  } },
  grass: { size: 512, bump: 3, rough: 1, fn(u, v) {
    const n = fbm(u * 7, v * 7, 7, 4), b = noise(u * 150 + n * 8, v * 70) * 0.5 + noise(u * 70, v * 150 + n * 8) * 0.5, dry = smooth(0.45, 0.7, fbm(u * 5 + 4, v * 5, 5, 3)), k = 0.42 + b * 0.75;
    return [mix(104, 158, dry) * k, mix(120, 140, dry) * k, mix(58, 78, dry) * k, b];
  } },
  stubble: { size: 512, bump: 3.5, rough: 1, fn(u, v) {
    const row = Math.abs(((u * 14) % 1) - 0.5) * 2, n = fbm(u * 9, v * 9, 9, 4), s = noise(u * 130, v * 130), st = smooth(0.75, 0.25, row + (s - 0.5) * 0.9), k = 0.6 + s * 0.4 + (n - 0.5) * 0.5;
    return [mix(138, 208, st) * k, mix(114, 178, st) * k, mix(80, 112, st) * k, st * 0.7 + s * 0.3];
  } },
  gravel: { size: 256, bump: 5, rough: 1, fn(u, v) {
    const [d, id] = vor(u * 20, v * 20, 20), m = smooth(0, 0.3, d), k = (0.5 + id * 0.55) * (0.4 + 0.6 * m); return [164 * k, 156 * k, 146 * k, m];
  } },
};

export function makeTextures(THREE, aniso = 4) {
  const out = {};
  for (const [name, p] of Object.entries(PAINT)) {
    const S = p.size, col = new Uint8Array(S * S * 4), nor = new Uint8Array(S * S * 4), h = new Float32Array(S * S);
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const c = p.fn((x + 0.5) / S, (y + 0.5) / S);
      col[k * 4] = clamp(c[0], 0, 255); col[k * 4 + 1] = clamp(c[1], 0, 255); col[k * 4 + 2] = clamp(c[2], 0, 255); col[k * 4 + 3] = 255; h[k] = c[3];
    }
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const dx = (h[y * S + ((x + S - 1) % S)] - h[y * S + ((x + 1) % S)]) * p.bump, dy = (h[((y + S - 1) % S) * S + x] - h[((y + 1) % S) * S + x]) * p.bump, l = Math.hypot(dx, dy, 1);
      nor[k * 4] = (dx / l * 0.5 + 0.5) * 255; nor[k * 4 + 1] = (dy / l * 0.5 + 0.5) * 255; nor[k * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; nor[k * 4 + 3] = 255;
    }
    const make = (data, srgb) => {
      const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
    };
    out[name] = { map: make(col, true), normalMap: make(nor, false), roughness: p.rough, metalness: p.metal || 0 };
  }
  return out;
}

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export function canvasTexture(THREE, w, h, draw) { const t = new THREE.CanvasTexture(canvas(w, h, draw)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// Leaf clumps, pine boughs and grass blades with alpha. The clear pixels keep the leaf colour, so edges do not glow.
export function foliageTexture(THREE, kind) {
  const R = rng(kind.length * 77 + 5);
  const t = canvasTexture(THREE, 512, 512, (g) => {
    g.scale(2, 2);
    const base = { leaf: '#6b7a3a', pine: '#3b4a2c', grass: '#5d5c30' }[kind];
    g.fillStyle = base; g.globalAlpha = 0.004; g.fillRect(0, 0, 256, 256); g.globalAlpha = 1;
    if (kind === 'grass') for (let i = 0; i < 64; i++) {
      const x = 20 + R() * 216, l = 90 + R() * 150, b = (R() - 0.5) * 90; g.strokeStyle = `hsl(${52 + R() * 26},${24 + R() * 14}%,${20 + R() * 17}%)`; g.lineWidth = 1.6 + R() * 2.4;
      g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + b * 0.2, 256 - l * 0.6, x + b, 256 - l); g.stroke();
    } else if (kind === 'pine') for (let i = 0; i < 1900; i++) {
      const a = R() * 6.283, r = Math.sqrt(R()) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * 0.8, q = a + (R() - 0.5) * 1.5, l = 12 + R() * 14;
      g.strokeStyle = `hsl(${85 + R() * 30},${24 + R() * 14}%,${15 + R() * 17}%)`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); g.stroke();
    } else for (let i = 0; i < 1700; i++) {
      const a = R() * 6.283, r = Math.sqrt(R()) * 112, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r; g.save(); g.translate(x, y); g.rotate(R() * 6.283);
      g.fillStyle = `hsl(${66 + R() * 22},${28 + R() * 12}%,${21 + R() * 13}%)`; g.beginPath(); g.ellipse(0, 0, 4.6 + R() * 2.6, 2.4 + R() * 1.4, 0, 0, 6.283); g.fill(); g.restore();
    }
  });
  return t;
}
