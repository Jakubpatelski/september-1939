// The big staff maps behind the menu, one per battle, with the pencil marks drawn over them.
import { MAP, contourPath } from './staffmap.js';
import { FONTS } from './theme.js';

function rng(seed) {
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

export const SHEET = { w: 1600, h: 1000 };

function mokra(c) {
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
    c.font = `500 ${size}px ${FONTS.title}`; c.lineJoin = 'round';
    c.strokeStyle = MAP.paper; c.lineWidth = 4; c.strokeText(t, x, y); c.fillText(t, x, y);
  };
  word('Mokra', 1105, 440, 34); word('Kościół', 1078, 345); word('Młyn', 1212, river(1212) - 14); word('Cegielnia', 1010, 800);
  word('Most', 1002, river(990) + 30); word('Folwark', 712, 452); word('Las', 1400, 250, 24);
}

// Westerplatte with north at the top: the Baltic above, the harbour canal below, the land gate on the right.
function westerplatte(c) {
  const { w, h } = SHEET, n = noise(47), r = rng(47);
  const top = (x) => 318 + Math.sin(x / 130) * 16 + Math.sin(x / 47) * 5 + Math.max(0, 560 - x) * 0.42;
  const bottom = (x) => 640 + Math.sin(x / 300) * 8 - Math.max(0, 520 - x) * 0.55;
  const west = 372;
  const land = new Path2D();
  land.moveTo(west, (top(west) + bottom(west)) / 2);
  for (let x = west + 8; x <= w; x += 8) land.lineTo(x, top(x));
  for (let x = w; x >= west + 8; x -= 8) land.lineTo(x, bottom(x));
  land.closePath();
  const south = new Path2D(); south.moveTo(0, h); south.lineTo(0, 820);
  for (let x = 0; x <= w; x += 8) south.lineTo(x, 800 + Math.sin(x / 260) * 10 - (x > 1180 ? (x - 1180) * 0.12 : 0));
  south.lineTo(w, h); south.closePath();

  c.fillStyle = '#a9c3c7'; c.fillRect(0, 0, w, h);
  // Water lines that follow the shore
  c.strokeStyle = MAP.water; c.lineWidth = 1;
  for (let k = 1; k <= 9; k++) {
    c.globalAlpha = 0.75 - k * 0.07; c.beginPath();
    for (let x = 0; x <= w; x += 8) c.lineTo(x, top(Math.max(x, west)) - k * k * 2.6 - 6 - Math.max(0, west - x) * 0.05);
    c.stroke();
  }
  c.globalAlpha = 1;
  for (const p of [land, south]) { c.fillStyle = MAP.paper; c.fill(p); c.strokeStyle = MAP.ink; c.lineWidth = 1.8; c.stroke(p); }

  c.save(); c.clip(land);
  const step = 8, cols = w / step + 1, rows = h / step + 1, height = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) height[y * cols + x] = n(x / 9, y / 9) * 0.8 + n(x / 3.4, y / 3.4) * 0.2;
  const clear = [[610, 470, 110], [800, 482, 62], [980, 480, 40]];
  const wood = (x, y) => n(x / 74 + 8, y / 74 + 3) > 0.34 && y > top(x) + 34 && y < bottom(x) - 52 && x > 470 && x < 1210 + n(y / 34, 5) * 230 && !clear.some(([a, b, d]) => Math.hypot(x - a, (y - b) * 1.4) < d);
  c.fillStyle = MAP.forest;
  for (let y = 300; y < 660; y += 2) for (let x = 440; x < 1450; x += 2) if (wood(x, y)) c.fillRect(x, y, 2.3, 2.3);
  c.strokeStyle = 'rgba(31,38,34,.42)'; c.lineWidth = 0.8; c.beginPath();
  for (let i = 0; i < 1900; i++) { const x = 440 + r() * 1010, y = 300 + r() * 350; if (wood(x, y)) { c.moveTo(x + 2, y); c.arc(x, y, 2, 0, Math.PI); } }
  c.stroke();
  c.strokeStyle = MAP.contour;
  for (let k = 0; k < 9; k++) { c.lineWidth = k % 4 ? 0.65 : 1.4; c.globalAlpha = 0.65; c.stroke(contourPath(height, cols, rows, 0.15 + k * 0.09, step, step)); }
  c.globalAlpha = 1;
  // Beach
  c.fillStyle = MAP.ink;
  for (let i = 0; i < 1500; i++) { const x = west + 30 + r() * (w - west), y = top(x) + 4 + r() * 20; c.fillRect(x, y, 1.2, 1.2); }
  c.restore();

  const path = (pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
  const road = (pts, wide) => { c.lineJoin = 'round'; path(pts); c.strokeStyle = MAP.ink; c.lineWidth = wide + 2; c.stroke(); path(pts); c.strokeStyle = MAP.road; c.lineWidth = wide; c.stroke(); };
  road([[800, 392], [806, 470], [800, 560], [812, 612]], 4); road([[640, 400], [650, 480], [640, 600]], 4);
  road([[1600, 520], [1250, 508], [1090, 500], [940, 492], [860, 512], [730, 508], [660, 484], [560, 482], [470, 470]], 6);
  const rail = [[1600, 566], [1240, 552], [1060, 552], [900, 566], [700, 604], [520, 596]];
  path(rail); c.strokeStyle = MAP.ink; c.lineWidth = 4; c.stroke(); c.setLineDash([12, 12]); path(rail); c.strokeStyle = MAP.paper; c.lineWidth = 2; c.stroke(); c.setLineDash([]);

  // The wall across the spit, with its gate and gaps
  c.strokeStyle = MAP.ink; c.lineWidth = 6; c.beginPath();
  for (const [a, b] of [[332, 392], [410, 470], [530, 540], [566, 600], [616, 640]]) { c.moveTo(1092, a); c.lineTo(1092, b); }
  c.stroke();
  c.fillStyle = MAP.ink;
  const house = (x, y, a, b) => c.fillRect(x - a / 2, y - b / 2, a, b);
  house(610, 470, 26, 92); house(800, 482, 24, 30); house(712, 402, 20, 22); house(826, 372, 20, 22); house(716, 566, 20, 22);
  house(838, 606, 22, 24); house(662, 612, 24, 30); house(654, 372, 22, 28); house(890, 396, 22, 24); house(912, 540, 24, 24);
  house(990, 452, 34, 10); house(1000, 510, 34, 10);
  house(760, 632, 74, 14); house(900, 632, 74, 14); // quay warehouses
  // Schleswig-Holstein, moored on the far side of the canal
  c.save(); c.translate(1010, 752); c.rotate(-0.03); c.beginPath(); c.moveTo(-92, 0); c.quadraticCurveTo(-60, -15, -10, -15); c.lineTo(66, -13); c.quadraticCurveTo(84, 0, 66, 13); c.lineTo(-10, 15); c.quadraticCurveTo(-60, 15, -92, 0); c.fill();
  c.fillStyle = '#a9c3c7'; for (const x of [-48, -8, 14, 48]) { c.beginPath(); c.arc(x, 0, 5, 0, 7); c.fill(); } c.restore();

  c.strokeStyle = 'rgba(31,38,34,.28)'; c.lineWidth = 0.7; c.beginPath();
  for (let x = 100; x < w; x += 200) { c.moveTo(x, 0); c.lineTo(x, h); }
  for (let y = 100; y < h; y += 200) { c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();
  c.fillStyle = MAP.ink;
  const word = (t, x, y, size = 17, halo = MAP.paper) => {
    c.font = `500 ${size}px ${FONTS.title}`; c.lineJoin = 'round'; c.strokeStyle = halo; c.lineWidth = 4; c.strokeText(t, x, y); c.fillText(t, x, y);
  };
  // Polish names, as on a Polish map: barracks, guardhouse, power station, outpost, harbour canal, Baltic Sea.
  word('Nowe Koszary', 560, 536); word('Wartownia 1', 818, 474); word('Elektrownia', 846, 590, 15); word('Prom', 968, 440); word('Brama', 1104, 490);
  word('Westerplatte', 690, 446, 32);
  word('Morze Bałtyckie', 820, 190, 36, '#a9c3c7'); word('Kanał Portowy', 560, 728, 24, '#a9c3c7'); word('Schleswig-Holstein', 1112, 762, 17, '#a9c3c7');
}

// Warsaw, the Ochota district: Grójecka Street runs north from open ground to Narutowicz Square.
// One metre on the battlefield is 4.6 units here, with the crossing of the two axes at 840, 480.
function warsaw(c) {
  const { w, h } = SHEET, n = noise(61), r = rng(61), X = (x) => 840 + x * 4, Y = (z) => 540 + z * 4;
  c.fillStyle = MAP.paper; c.fillRect(0, 0, w, h);
  const south = Y(46) + 12;

  // Open ground, gardens and height lines south of the city
  const step = 8, cols = w / step + 1, rows = h / step + 1, height = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) height[y * cols + x] = n(x / 22, y / 22) * 0.8 + n(x / 8, y / 8) * 0.2;
  c.save(); c.beginPath(); c.rect(0, south, w, h - south); c.clip();
  c.fillStyle = MAP.forest;
  const green = (x, y) => n(x / 95 + 2, y / 95 + 9) > 0.56 && Math.abs(x - 840) > 60;
  for (let y = south; y < h; y += 2) for (let x = 0; x < w; x += 2) if (green(x, y)) c.fillRect(x, y, 2.3, 2.3);
  c.strokeStyle = 'rgba(31,38,34,.42)'; c.lineWidth = 0.8; c.beginPath();
  for (let i = 0; i < 1500; i++) { const x = r() * w, y = south + r() * (h - south); if (green(x, y)) { c.moveTo(x + 2, y); c.arc(x, y, 2, 0, Math.PI); } }
  c.stroke();
  c.strokeStyle = MAP.contour;
  for (let k = 0; k < 9; k++) { c.lineWidth = k % 4 ? 0.65 : 1.4; c.globalAlpha = 0.7; c.stroke(contourPath(height, cols, rows, 0.2 + k * 0.075, step, step)); }
  c.restore(); c.globalAlpha = 1;
  c.strokeStyle = MAP.ink; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, south); c.lineTo(w, south); c.stroke();

  // City blocks: houses around yards, with streets between them
  const block = (x0, y0, x1, y1) => {
    if (x1 - x0 < 16 || y1 - y0 < 16) return;
    c.globalAlpha = x0 < 600 && y0 < 330 ? 0.4 : 1; // quieter behind the title and the battle tabs
    c.fillStyle = '#a3a797'; c.strokeStyle = MAP.ink; c.lineWidth = 1.4; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.strokeRect(x0, y0, x1 - x0, y1 - y0);
    const wide = x1 - x0, tall = y1 - y0, yards = Math.max(1, Math.round(wide / 75)), t = 20;
    if (wide < 60 || tall < 60) { c.globalAlpha = 1; return; }
    for (let i = 0; i < yards; i++) {
      const a = x0 + t + (i * (wide - t)) / yards, b = (wide - t) / yards - t, d = r() * 14;
      c.fillStyle = MAP.paper; c.fillRect(a, y0 + t + d, b, tall - t * 2 - d); c.lineWidth = 0.9; c.strokeRect(a, y0 + t + d, b, tall - t * 2 - d);
    }
    // Party walls between the houses
    c.lineWidth = 0.8; c.beginPath();
    for (let x = x0 + 30; x < x1 - 20; x += 26 + r() * 14) { c.moveTo(x, y0); c.lineTo(x, y0 + t); c.moveTo(x + 6, y1 - t); c.lineTo(x + 6, y1); }
    c.stroke(); c.globalAlpha = 1;
  };
  const streets = [-4, -3, -2, -1, 0, 1, 2, 3].map((k) => X(k * 55));
  const bands = [[-70, Y(-137)], [Y(-131), Y(-109)], [Y(-104), Y(-86)], [Y(-80), Y(-47)], [Y(-40), Y(-14)], [Y(0), Y(30)]];
  for (const x of streets) for (const [y0, y1] of bands) {
    let a = x + (x === 840 ? 44 : 12), b = x + 220 - (x + 220 === 840 ? 44 : 12);
    if (y0 === bands[3][0] && a < X(55) && b > X(-55)) { if (x === 840) a = X(41); else b = X(-39.5); }
    if (y0 === bands[2][0] && x === 840) a = X(17); if (y0 === bands[2][0] && x + 220 === 840) b = X(-17);
    block(a, y0, b, y1);
  }
  // The square, with trees round its edge, and the church at its head
  c.fillStyle = MAP.forest; c.strokeStyle = MAP.ink; c.lineWidth = 1;
  for (let i = 0; i < 9; i++) for (const y of [Y(-79), Y(-49)]) { const x = X(-34) + i * 34; if (Math.abs(x - 840) < 34) continue; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.stroke(); }
  c.fillStyle = MAP.ink; c.fillRect(X(-5), Y(-104), 40, 72); c.fillRect(X(-10), Y(-98), 80, 20);

  // Small houses and plots along the road out of town
  for (let i = 0; i < 46; i++) { const x = r() * w, y = south + 30 + r() * (h - south - 60); if (Math.abs(x - 840) < 330 || green(x, y)) continue; c.fillRect(x, y, 9 + r() * 9, 8 + r() * 6); }

  // Grójecka Street with its tram tracks
  c.strokeStyle = MAP.ink; c.lineWidth = 1.6; c.fillStyle = MAP.road;
  c.fillRect(816, south, 48, h - south); c.beginPath(); for (const x of [816, 864]) { c.moveTo(x, south); c.lineTo(x, h); } c.stroke();
  c.lineWidth = 1; c.beginPath(); for (const x of [833, 837, 843, 847]) { c.moveTo(x, Y(-44)); c.lineTo(x, h); } c.stroke();
  // Zieleniak market: a walled yard with rows of stalls
  c.lineWidth = 2; c.fillStyle = MAP.paper; c.fillRect(X(-56), Y(57), 156, 88); c.strokeRect(X(-56), Y(57), 156, 88);
  c.fillStyle = MAP.ink; for (let y = 0; y < 4; y++) for (let x = 0; x < 9; x++) c.fillRect(X(-56) + 12 + x * 15.5, Y(57) + 12 + y * 19, 10, 5);
  // Barricades, and the tram on its side
  const cross = (x, y) => { c.beginPath(); c.moveTo(x - 5, y - 5); c.lineTo(x + 5, y + 5); c.moveTo(x + 5, y - 5); c.lineTo(x - 5, y + 5); c.stroke(); };
  c.lineWidth = 2.6; for (let i = -2; i <= 2; i++) { cross(840 + i * 11, Y(46)); cross(840 + i * 11, Y(-44)); }
  c.save(); c.translate(X(-3), Y(3)); c.rotate(0.45); c.fillStyle = MAP.ink; c.fillRect(-30, -7, 60, 14); c.restore();

  c.strokeStyle = 'rgba(31,38,34,.28)'; c.lineWidth = 0.7; c.beginPath();
  for (let x = 100; x < w; x += 200) { c.moveTo(x, 0); c.lineTo(x, h); }
  for (let y = 100; y < h; y += 200) { c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();
  const word = (t, x, y, size = 17, turn = 0) => {
    c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = MAP.ink; c.font = `500 ${size}px ${FONTS.title}`; c.lineJoin = 'round'; c.strokeStyle = MAP.paper; c.lineWidth = 4; c.strokeText(t, 0, 0); c.fillText(t, 0, 0); c.restore();
  };
  // Polish names, as on a Polish map: street, square, church, student house, market.
  word('pl. Narutowicza', 774, 300, 28); word('Kościół św. Jakuba', 888, 146); word('Dom Akademicki', 622, 372);
  word('ul. Opaczewska', 634, 706); word('ul. Kopińska', 634, 518); word('ul. Grójecka', 888, 884, 18, -Math.PI / 2); word('Zieleniak', 650, 878);
}

const DRAW = { mokra, westerplatte, warsaw };

// Pencil marks per battle: the Polish line, and the German arrows with their tips.
const MARKS = {
  mokra: {
    line: ['M700 470C800 440 880 478 985 462S1080 455 1130 460'], teeth: [740, 820, 900, 985, 1070].map((x) => `M${x} 463l0 24`),
    push: ['M756 862C746 780 752 700 786 580', 'M984 862C1000 790 985 690 994 585'], tips: ['M758 608L789 572L804 616', 'M970 612L995 575L1018 613'],
    taken: ['M786 580C800 500 806 440 820 300', 'M994 585C1000 500 990 420 985 290'], takenTips: ['M796 330L821 292L842 334', 'M962 322L985 282L1008 322'],
  },
  westerplatte: {
    line: ['M930 352C948 420 928 480 944 540S936 600 940 628'], teeth: [384, 440, 496, 552, 606].map((y) => `M938 ${y}l24 0`),
    push: ['M1152 396C1100 384 1060 392 1006 404', 'M1152 560C1100 580 1050 566 1002 574'], tips: ['M1034 380L998 406L1036 428', 'M1030 550L994 575L1032 596'],
    taken: ['M1002 404C900 420 800 420 690 452', 'M1000 574C900 580 800 560 690 512'], takenTips: ['M718 424L682 454L724 474', 'M724 498L682 508L708 542'],
  },
  warsaw: {
    line: ['M628 722C700 734 780 742 840 742S990 734 1062 720'], teeth: [660, 732, 804, 876, 948, 1020].map((x) => `M${x} 736l0 22`),
    push: ['M770 985C780 930 766 870 788 800', 'M950 985C938 930 950 870 920 800'], tips: ['M762 826L791 791L812 830', 'M894 830L917 791L946 824'],
    taken: ['M788 800C808 690 818 560 822 352', 'M920 800C880 690 866 560 862 352'], takenTips: ['M798 382L822 342L842 380', 'M844 380L862 342L888 382'],
  },
};

// One map view, moved between the menu and the end screen.
export function createMapView() {
  const root = document.createElement('div'), canvas = document.createElement('canvas');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  root.className = 'ui-map'; root.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', `0 0 ${SHEET.w} ${SHEET.h}`); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  root.append(canvas, svg);
  const scale = 1.5; canvas.width = SHEET.w * scale; canvas.height = SHEET.h * scale;
  let drawn = '';
  function paint(id) {
    const c = canvas.getContext('2d'); c.setTransform(scale, 0, 0, scale, 0, 0); c.setLineDash([]); c.globalAlpha = 1;
    (DRAW[id] || plain)(c);
  }
  function plain(c) { c.fillStyle = MAP.paper; c.fillRect(0, 0, SHEET.w, SHEET.h); }
  // state: 'plan' before the battle, 'held' when the Polish line stood, 'taken' when it broke.
  function set(battle, side, state = 'plan') {
    if (battle !== drawn) {
      drawn = battle; paint(battle);
      document.fonts?.load(`500 17px ${FONTS.title}`, 'Młyn').then(() => { if (drawn === battle) paint(battle); }, () => {});
    }
    const m = MARKS[battle];
    if (!m) { svg.replaceChildren(); return; }
    const pole = side === 'poland' ? 'own' : 'foe', german = side === 'poland' ? 'foe' : 'own';
    const p = (d, cls, wait) => `<path pathLength="1" class="${cls}" style="animation-delay:${wait.toFixed(2)}s" d="${d}"/>`;
    let out = '';
    if (state !== 'taken') out += m.line.map((d) => p(d, pole, 0)).join('') + m.teeth.map((d, i) => p(d, `${pole} tip`, 0.12 + i * 0.08)).join('');
    if (state !== 'held') out += m.push.map((d, i) => p(d, german, 0.35 + i * 0.12)).join('');
    if (state === 'plan') out += m.tips.map((d, i) => p(d, `${german} tip`, 0.98 + i * 0.12)).join('');
    if (state === 'taken') out += m.taken.map((d, i) => p(d, german, 0.9 + i * 0.12)).join('') + m.takenTips.map((d, i) => p(d, `${german} tip`, 1.5 + i * 0.12)).join('');
    svg.innerHTML = out;
  }
  return { root, set };
}
