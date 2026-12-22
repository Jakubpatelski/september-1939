// Draws the 1930s staff-map look shared by the menu sheet and the minimap.
export const MAP = {
  paper: '#d5dacb', forest: '#a9bd9a', contour: '#a87c52', ink: '#1f2622',
  water: '#7fa3ad', road: '#f1f0e4', own: '#1f4fa3', enemy: '#b5231c',
};

// Marching squares. Returns a Path2D per call, in output pixels.
export function contourPath(h, cols, rows, level, sx, sy) {
  const p = new Path2D();
  const at = (x, y) => h[y * cols + x];
  const mix = (a, b) => (level - a) / (b - a);
  for (let y = 0; y < rows - 1; y++) {
    for (let x = 0; x < cols - 1; x++) {
      const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1);
      const pts = [];
      if (a < level !== b < level) pts.push([x + mix(a, b), y]);
      if (b < level !== c < level) pts.push([x + 1, y + mix(b, c)]);
      if (d < level !== c < level) pts.push([x + mix(d, c), y + 1]);
      if (a < level !== d < level) pts.push([x, y + mix(a, d)]);
      for (let i = 0; i + 1 < pts.length; i += 2) {
        p.moveTo(pts[i][0] * sx, pts[i][1] * sy);
        p.lineTo(pts[i + 1][0] * sx, pts[i + 1][1] * sy);
      }
    }
  }
  return p;
}

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noise(seed) {
  const r = rng(seed), g = Array.from({ length: 4096 }, r);
  const v = (x, y) => g[((y & 63) << 6) | (x & 63)];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = s(x - xi), w = s(y - yi);
    return (v(xi, yi) * (1 - u) + v(xi + 1, yi) * u) * (1 - w)
      + (v(xi, yi + 1) * (1 - u) + v(xi + 1, yi + 1) * u) * w;
  };
}

// The menu sheet: a 1600 x 1000 drawing, painted once.
export const SHEET = { w: 1600, h: 1000 };
export function drawSheet(canvas, scale = 1.5) {
  canvas.width = SHEET.w * scale; canvas.height = SHEET.h * scale;
  const c = canvas.getContext('2d'); c.scale(scale, scale);
  const { w, h } = SHEET, n = noise(39), r = rng(1939);
  c.fillStyle = MAP.paper; c.fillRect(0, 0, w, h);

  const step = 8, cols = w / step + 1, rows = h / step + 1;
  const height = new Float32Array(cols * rows), wood = new Float32Array(cols * rows);
  const river = (x) => 560 + Math.sin(x / 210) * 40 + Math.sin(x / 83 + 1) * 13;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = x * step, py = y * step, i = y * cols + x;
    const valley = Math.min(1, Math.abs(py - river(px)) / 240);
    height[i] = (n(px / 190, py / 190) * 0.75 + n(px / 70, py / 70) * 0.2) * (0.25 + valley * 0.75) + valley * 0.25;
    wood[i] = n(px / 150 + 20, py / 150 + 9) * 0.8 + n(px / 36, py / 36 + 30) * 0.2;
  }
  // Woods, filled cell by cell then dotted with tree signs.
  c.fillStyle = MAP.forest;
  const woodAt = (px, py) => {
    const x = Math.min(cols - 2, Math.floor(px / step)), y = Math.min(rows - 2, Math.floor(py / step)), u = px / step - x, v = py / step - y, i = y * cols + x;
    return (wood[i] * (1 - u) + wood[i + 1] * u) * (1 - v) + (wood[i + cols] * (1 - u) + wood[i + cols + 1] * u) * v;
  };
  const inWood = (px, py) => woodAt(px, py) > 0.6 && Math.abs(py - river(px)) > 60;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (inWood(x, y)) c.fillRect(x, y, 2.3, 2.3);
  c.strokeStyle = 'rgba(31,38,34,.42)'; c.lineWidth = 0.8; c.beginPath();
  for (let i = 0; i < 5200; i++) {
    const x = r() * (w - 8), y = r() * (h - 8);
    if (inWood(x, y)) { c.moveTo(x + 2, y); c.arc(x, y, 2, 0, Math.PI); }
  }
  c.stroke();

  c.strokeStyle = MAP.contour;
  for (let k = 0; k < 22; k++) {
    c.lineWidth = k % 5 === 0 ? 1.5 : 0.65; c.globalAlpha = k % 5 === 0 ? 0.85 : 0.6;
    c.stroke(contourPath(height, cols, rows, 0.08 + k * 0.05, step, step));
  }
  c.globalAlpha = 1;

  const line = (fn, from, to, vertical) => {
    c.beginPath();
    for (let t = from; t <= to; t += 6) vertical ? c.lineTo(fn(t), t) : c.lineTo(t, fn(t));
  };
  const stroke = (color, width) => { c.strokeStyle = color; c.lineWidth = width; c.stroke(); };
  line(river, 0, w); stroke(MAP.ink, 6); line(river, 0, w); stroke(MAP.water, 4.4);

  const roadA = (y) => 980 + Math.sin(y / 150) * 42;
  const roadB = (x) => 400 + Math.sin(x / 260 + 2) * 50;
  const track = (y) => 1330 - y * 0.22 + Math.sin(y / 90) * 16;
  for (const [f, to, v, wide] of [[roadB, w, false, 5], [roadA, h, true, 7]]) {
    line(f, 0, to, v); stroke(MAP.ink, wide + 2); line(f, 0, to, v); stroke(MAP.road, wide);
  }
  c.setLineDash([9, 5]); line(track, 0, h, true); stroke(MAP.ink, 1.3); c.setLineDash([]);
  // Railway
  const rail = (x) => 318 - x * 0.09 + Math.sin(x / 300) * 18;
  line(rail, 0, w); stroke(MAP.ink, 4); c.setLineDash([12, 12]); line(rail, 0, w); stroke(MAP.paper, 2); c.setLineDash([]);

  // Village blocks along the roads
  c.fillStyle = MAP.ink;
  const house = (x, y, a) => { c.save(); c.translate(x, y); c.rotate(a); c.fillRect(-3 - r() * 3, -3, 7 + r() * 6, 6); c.restore(); };
  for (let i = 0; i < 74; i++) { const y = 320 + r() * 160; house(roadA(y) + (r() < 0.5 ? -1 : 1) * (13 + r() * 26), y, r() * 0.4); }
  for (let i = 0; i < 46; i++) { const x = 800 + r() * 360; house(x, roadB(x) + (r() < 0.5 ? -1 : 1) * (13 + r() * 16), r() * 0.4); }
  for (let i = 0; i < 16; i++) { const y = 690 + r() * 170; house(roadA(y) + (r() < 0.5 ? -1 : 1) * 15, y, 0); }
  // Church sign
  c.lineWidth = 2; c.strokeStyle = MAP.ink; c.beginPath(); c.arc(1062, 352, 6, 0, 7); c.moveTo(1062, 346); c.lineTo(1062, 328); c.moveTo(1055, 334); c.lineTo(1069, 334); c.stroke();

  // Grid
  c.strokeStyle = 'rgba(31,38,34,.28)'; c.lineWidth = 0.7; c.beginPath();
  for (let x = 100; x < w; x += 200) { c.moveTo(x, 0); c.lineTo(x, h); }
  for (let y = 100; y < h; y += 200) { c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();

  // Ordinary Polish map words: church, mill, wood, bridge, brickworks, manor farm.
  c.fillStyle = MAP.ink;
  const word = (t, x, y, size = 17) => {
    c.font = `500 ${size}px Poltawski, Georgia, serif`; c.lineJoin = 'round';
    c.strokeStyle = MAP.paper; c.lineWidth = 4; c.strokeText(t, x, y); c.fillText(t, x, y);
  };
  word('Mokra', 1105, 440, 34); word('Kościół', 1078, 345); word('Młyn', 1212, river(1212) - 14); word('Cegielnia', 1010, 800);
  word('Most', 1002, river(990) + 30); word('Folwark', 712, 452); word('Las', 1400, 250, 24);
}
