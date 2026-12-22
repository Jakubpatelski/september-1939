// The photographs in the film. pictures.js holds the files; timeline.js says when each one is shown and what its caption is.
import { PHOTOS } from './timeline.js';
import { PICTURES, CREDITS } from './pictures.js';
export { CREDITS };

const TOP = 83, BOTTOM = 817, SANS = '"Sofia Semi", "Arial Narrow", sans-serif';
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;

export function createPhotos() {
  const images = Object.fromEntries(Object.entries(PICTURES).map(([id, src]) => { const i = new Image(); i.src = src; i.decode?.().catch(() => {}); return [id, i]; }));
  const ready = (id) => { const i = images[id]; return i?.complete && i.naturalWidth ? i : null; };

  function caption(c, s, alpha, x = 60) {
    if (alpha <= 0) return;
    c.save(); c.globalAlpha = alpha; c.font = `400 24px ${SANS}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.shadowColor = '#000'; c.shadowBlur = 10; c.fillStyle = '#f3efe2'; c.fillText(s, x, BOTTOM - 24); c.fillText(s, x, BOTTOM - 24); c.restore();
  }

  const blurred = {};
  function backdrop(id, img) {
    if (blurred[id]) return blurred[id];
    const small = document.createElement('canvas'); small.width = 160; small.height = Math.round(160 * img.naturalHeight / img.naturalWidth);
    const g = small.getContext('2d'); g.filter = 'blur(5px)'; g.drawImage(img, -8, -8, small.width + 16, small.height + 16);
    return (blurred[id] = small);
  }

  // A wide picture fills the frame; a tall one stands in it whole, over a dim blur of itself.
  function show(c, id, k, from, to, alpha, w, stand) {
    const img = ready(id); if (!img || alpha <= 0) return;
    const iw = img.naturalWidth, ih = img.naturalHeight, h = BOTTOM - TOP, cx = mix(from[0], to[0], k), cy = mix(from[1], to[1], k), z = mix(from[2], to[2], k);
    c.save(); c.globalAlpha = alpha; c.beginPath(); c.rect(800 - w / 2, TOP, w, h); c.clip(); c.imageSmoothingQuality = 'high';
    c.fillStyle = '#0b0e0d'; c.fillRect(800 - w / 2, TOP, w, h);
    if (stand === undefined) {
      const s = Math.max(w / iw, h / ih) * z, dw = iw * s, dh = ih * s;
      const x = Math.min(800 - w / 2, Math.max(800 + w / 2 - dw, 800 - cx * dw)), y = Math.min(TOP, Math.max(BOTTOM - dh, (TOP + BOTTOM) / 2 - cy * dh));
      c.drawImage(img, x, y, dw, dh);
    } else {
      const back = backdrop(id, img), bs = Math.max(w / back.width, h / back.height) * 1.1, bw = back.width * bs, bh = back.height * bs;
      c.globalAlpha = alpha * 0.3; c.drawImage(back, 800 - bw / 2, (TOP + BOTTOM - bh) / 2, bw, bh); c.globalAlpha = alpha;
      const s = (h / ih) * z, dw = iw * s, dh = ih * s;
      c.drawImage(img, stand - dw / 2, Math.min(TOP, Math.max(BOTTOM - dh, (TOP + BOTTOM) / 2 - cy * dh)), dw, dh);
    }
    const g = c.createLinearGradient(0, BOTTOM - 190, 0, BOTTOM); g.addColorStop(0, 'rgba(6,8,7,0)'); g.addColorStop(1, 'rgba(6,8,7,.72)'); c.fillStyle = g; c.fillRect(800 - w / 2, BOTTOM - 190, w, 190);
    c.restore();
  }

  function run(c, t, w, a, b) {
    const shown = PHOTOS.filter(([, from, to]) => from >= a && from < b && t >= from && t < to);
    shown.forEach(([id, from, to, f0, f1, text, stand], i) => {
      const length = to > 900 ? 9.5 : to - from, k = to > 900 ? ease((t - from) / length) : clamp((t - from) / length), last = i === shown.length - 1;
      const fade = ease((t - from) / 0.6) * (last && to < 900 && !PHOTOS.some(([, q]) => q > from && q < to) ? ease((to - t) / 0.6) : 1);
      show(c, id, k, f0, f1, fade, w, stand);
      if (last) caption(c, text, Math.min(ease((t - from - 0.4) / 0.5), to > 900 ? ease((141.4 - t) / 0.6) : ease((to - 0.6 - t) / 0.4)), Math.max(60, 800 - w / 2 + 60));
    });
  }

  // Witold Pilecki, beside his story: first as an officer, then as the camp photographed him.
  function portraits(c, t) {
    const x = 118, y = 128, w = 306, h = 408, all = Math.min(ease((t - 48) / 0.7), ease((75.6 - t) / 0.7));
    for (const [id, a, text] of [['pilecki', 1, 'Before the war'], ['pilecki_camp', ease((t - 62.2) / 0.8), 'Auschwitz, 1940']]) {
      const img = ready(id), alpha = all * a; if (!img || alpha <= 0) continue;
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / s, sh = h / s;
      c.save(); c.globalAlpha = alpha; c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * 0.3, sw, sh, x, y, w, h);
      c.fillStyle = 'rgb(24,32,28)'; c.fillRect(x, y + h, w, 44); c.fillStyle = '#a9b3a4'; c.font = `400 22px ${SANS}`; c.textAlign = 'left'; c.fillText(text, x, y + h + 32); c.restore();
    }
  }

  return {
    cutaway: (c, t, w) => run(c, t, w, 50, 86), portraits,
    // The monument at Mokra, from its foot up to the soldiers, under the last words of the film.
    last: (c, t, w) => run(c, t, w, 130, 999),
    // Behind the title, before the film starts.
    cover: (c, w) => show(c, 'wielun_air', 0, [0.5, 0.5, 1], [0.5, 0.5, 1], 1, w),
  };
}
