// The big staff maps behind the menu, one per battle, with the pencil marks drawn over them.
import { MAP, contourPath } from './staffmap.js';
import { FONTS } from './theme.js';
import * as FIELD from '../map/layouts/mokra.js';
import * as SPIT from '../map/layouts/westerplatte.js';
import * as HILL from '../map/layouts/wizna.js';
import { LAYOUTS } from '../map/layout.js';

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

// Mokra, drawn from the battlefield's own data: Germans from the south, the railway in the Polish rear.
// One metre is 3 units here, with the middle of the battlefield at 840, 500.
function mokra(c) {
  const { w, h } = SHEET, n = noise(39), r = rng(1939), S = 3, X = (x) => 840 + x * S, Y = (z) => 500 + z * S;
  const { ROADS = [], BUILDINGS = [], WOODS = [], TRENCHES = [], WINDMILL, EMBANKMENT, streamAt = () => 50 } = FIELD;
  c.fillStyle = MAP.paper; c.fillRect(0, 0, w, h);
  const river = (x) => Y(streamAt((x - 840) / S));

  // Woods, with a loose edge. Those at the edge of the battlefield run on to the edge of the sheet.
  const woods = WOODS.map(({ r: [a, b, d, e] }) => [a < -140 ? -999 : a, b < -140 ? -999 : b, d > 140 ? 999 : d, e > 140 ? 999 : e]);
  const inWood = (px, py) => {
    const x = (px - 840) / S, z = (py - 500) / S, loose = (n(px / 34, py / 34) - 0.5) * 22 + 2;
    return woods.some(([a, b, d, e]) => x > a - loose && x < d + loose && z > b - loose && z < e + loose) && Math.abs(py - river(px)) > 26;
  };
  c.fillStyle = MAP.forest;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (inWood(x, y)) c.fillRect(x, y, 2.3, 2.3);
  c.strokeStyle = 'rgba(31,38,34,.42)'; c.lineWidth = 0.8; c.beginPath();
  for (let i = 0; i < 5200; i++) { const x = r() * (w - 8), y = r() * (h - 8); if (inWood(x, y)) { c.moveTo(x + 2, y); c.arc(x, y, 2, 0, Math.PI); } }
  c.stroke();

  // Height lines: gentle ground, the valley of the stream and the windmill hill
  const step = 8, cols = w / step + 1, rows = h / step + 1, height = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = x * step, py = y * step, valley = Math.min(1, Math.abs(py - river(px)) / 240);
    height[y * cols + x] = (n(px / 190, py / 190) * 0.75 + n(px / 70, py / 70) * 0.2) * (0.25 + valley * 0.6) + valley * 0.25 + 0.55 * Math.exp(-((px - X(-30)) ** 2 + (py - Y(96)) ** 2) / 5200);
  }
  c.strokeStyle = MAP.contour;
  for (let k = 0; k < 24; k++) {
    c.lineWidth = k % 5 === 0 ? 1.5 : 0.65; c.globalAlpha = k % 5 === 0 ? 0.85 : 0.6;
    c.stroke(contourPath(height, cols, rows, 0.08 + k * 0.055, step, step));
  }
  c.globalAlpha = 1; c.lineJoin = c.lineCap = 'round';

  const twice = (path, wide, color) => { path(); c.strokeStyle = MAP.ink; c.lineWidth = wide + 2; c.stroke(); path(); c.strokeStyle = color; c.lineWidth = wide; c.stroke(); };
  const stream = () => { c.beginPath(); for (let x = 0; x <= w; x += 6) c.lineTo(x, river(x)); };
  twice(stream, 9, MAP.water);
  // Roads, smoothed. All the outlines first, so that crossings stay open.
  const road = (pts) => {
    const p = pts.map(([x, z]) => [X(x), Y(z)]); c.beginPath(); c.moveTo(...p[0]);
    for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    c.lineTo(...p.at(-1));
  };
  for (const [color, more] of [[MAP.ink, 2], [MAP.road, 0]]) for (const { w: half, pts } of ROADS) { road(pts); c.strokeStyle = color; c.lineWidth = half * 2.4 + more; c.stroke(); }
  c.lineCap = 'butt';
  // Railway on its bank
  const rail = Y(EMBANKMENT?.z ?? -86);
  c.strokeStyle = MAP.ink; c.lineWidth = 0.8; c.beginPath(); for (let x = 0; x < w; x += 9) { c.moveTo(x, rail - 13); c.lineTo(x, rail - 6); c.moveTo(x + 4, rail + 6); c.lineTo(x + 4, rail + 13); } c.stroke();
  const track = () => { c.beginPath(); c.moveTo(0, rail); c.lineTo(w, rail); };
  track(); c.lineWidth = 5; c.stroke(); c.setLineDash([12, 12]); track(); c.strokeStyle = MAP.paper; c.lineWidth = 2.6; c.stroke(); c.setLineDash([]);

  c.fillStyle = 'rgba(31,38,34,.38)'; for (const { r: [a, b, d, e] } of TRENCHES) c.fillRect(X(a), Y(b), (d - a) * S, (e - b) * S);
  c.fillStyle = MAP.ink; for (const { r: [a, b, d, e] } of BUILDINGS) c.fillRect(X(a), Y(b), (d - a) * S, (e - b) * S);
  // Farms beyond the battlefield
  for (let i = 0; i < 26; i++) { const x = r() < 0.5 ? r() * 350 : 1340 + r() * 250, y = 270 + r() * 520; if (!inWood(x, y) && Math.abs(y - river(x)) > 40) c.fillRect(x, y, 12 + r() * 20, 12 + r() * 12); }
  // Windmill
  if (WINDMILL) {
    const [x, y] = [X(WINDMILL.x), Y(WINDMILL.z)];
    c.strokeStyle = MAP.ink; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x - 13, y - 13); c.lineTo(x + 13, y + 13); c.moveTo(x + 13, y - 13); c.lineTo(x - 13, y + 13); c.stroke(); c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
  }

  // Grid
  c.strokeStyle = 'rgba(31,38,34,.28)'; c.lineWidth = 0.7; c.beginPath();
  for (let x = 100; x < w; x += 200) { c.moveTo(x, 0); c.lineTo(x, h); }
  for (let y = 100; y < h; y += 200) { c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();

  c.fillStyle = MAP.ink;
  const word = (t, x, y, size = 17) => {
    c.font = `500 ${size}px ${FONTS.title}`; c.lineJoin = 'round';
    c.strokeStyle = MAP.paper; c.lineWidth = 4; c.strokeText(t, x, y); c.fillText(t, x, y);
  };
  // Ordinary Polish map words: school, chapel, windmill, bridge, manor farm, station, forester's house, wood.
  word('Mokra', 984, 482, 32); word('Szkoła', 872, 392); word('Kaplica', 1036, 308); word('Wiatrak', 652, 828); word('Most', 930, 692);
  word('Folwark', 1146, 488); word('Stacja Mokra', 1184, 206); word('Leśniczówka', 446, 526); word('Las', 1010, 140, 24); word('Las', 1190, 926, 24);
}

// Westerplatte with north at the top: the Baltic above, the harbour canal below, the land gate on the right.
// Drawn from the battlefield's own data. One metre is 2.25 units here; its +z is east and its +x is north.
function westerplatte(c) {
  const { w, h } = SHEET, n = noise(47), r = rng(47), S = 2.25, X = (z) => 836 + z * S, Y = (x) => 500 - x * S;
  const { ROADS = [], BUILDINGS = [], WOODS = [], TRENCHES = [], SCENE = {} } = SPIT;
  const box = ([a, b, d, e], grow = 0) => [X(b) - grow, Y(d) - grow, (e - b) * S + grow * 2, (d - a) * S + grow * 2];
  const top = (x) => Y(123) + Math.sin(x / 130) * 7 + Math.sin(x / 47) * 3 + Math.max(0, 500 - x) * 0.75;
  const bottom = (x) => Y(-84) - Math.max(0, 470 - x) * 0.9;
  const west = 330;
  const land = new Path2D();
  land.moveTo(west, (top(west) + bottom(west)) / 2);
  for (let x = west + 8; x <= w; x += 8) land.lineTo(x, top(x));
  for (let x = w; x >= west + 8; x -= 8) land.lineTo(x, bottom(x));
  land.closePath();
  const south = new Path2D(); south.moveTo(0, h); south.lineTo(0, 830);
  for (let x = 0; x <= w; x += 8) south.lineTo(x, 812 + Math.sin(x / 260) * 8 - (x > 1180 ? (x - 1180) * 0.12 : 0));
  south.lineTo(w, h); south.closePath();

  const sea = '#a9c3c7';
  c.fillStyle = sea; c.fillRect(0, 0, w, h);
  // Water lines that follow the shore
  c.strokeStyle = MAP.water; c.lineWidth = 1;
  for (let k = 1; k <= 9; k++) {
    c.globalAlpha = 0.75 - k * 0.07; c.beginPath();
    for (let x = 0; x <= w; x += 8) c.lineTo(x, top(Math.max(x, west)) - k * k * 2.2 - 6 - Math.max(0, west - x) * 0.05);
    c.stroke();
  }
  c.globalAlpha = 1;
  for (const p of [land, south]) { c.fillStyle = MAP.paper; c.fill(p); c.strokeStyle = MAP.ink; c.lineWidth = 1.8; c.stroke(p); }

  c.save(); c.clip(land);
  const woods = WOODS.map(({ r: [a, b, d, e] }) => [a, b < -140 ? -999 : b, d, e > 140 ? 999 : e]);
  const wood = (px, py) => {
    const z = (px - 836) / S, x = (500 - py) / S, loose = (n(px / 26, py / 26) - 0.5) * 16 + 2;
    return woods.some(([a, b, d, e]) => x > a - loose && x < d + loose && z > b - loose && z < e + loose) && py > top(px) + 30 && py < bottom(px) - 26;
  };
  c.fillStyle = MAP.forest;
  for (let y = 210; y < 700; y += 2) for (let x = west; x < w; x += 2) if (wood(x, y)) c.fillRect(x, y, 2.3, 2.3);
  c.strokeStyle = 'rgba(31,38,34,.42)'; c.lineWidth = 0.8; c.beginPath();
  for (let i = 0; i < 4200; i++) { const x = west + r() * (w - west), y = 210 + r() * 490; if (wood(x, y)) { c.moveTo(x + 2, y); c.arc(x, y, 2, 0, Math.PI); } }
  c.stroke();
  const step = 8, cols = w / step + 1, rows = h / step + 1, height = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) height[y * cols + x] = n(x / 9, y / 9) * 0.8 + n(x / 3.4, y / 3.4) * 0.2;
  c.strokeStyle = MAP.contour;
  for (let k = 0; k < 9; k++) { c.lineWidth = k % 4 ? 0.65 : 1.4; c.globalAlpha = 0.6; c.stroke(contourPath(height, cols, rows, 0.15 + k * 0.09, step, step)); }
  c.globalAlpha = 1;
  // Beach
  c.fillStyle = MAP.ink;
  for (let i = 0; i < 2000; i++) { const x = west + 30 + r() * (w - west), y = top(x) + 4 + r() * 24; c.fillRect(x, y, 1.2, 1.2); }
  c.restore();

  // Roads, smoothed, all outlines first so that crossings stay open
  c.lineJoin = c.lineCap = 'round';
  const road = (pts) => {
    const p = pts.map(([x, z]) => [X(z), Y(x)]); c.beginPath(); c.moveTo(...p[0]);
    for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    c.lineTo(...p.at(-1));
  };
  for (const [color, more] of [[MAP.ink, 2], [MAP.road, 0]]) for (const { w: half, pts } of ROADS) { road(pts); c.strokeStyle = color; c.lineWidth = half * 2.2 + more; c.stroke(); }
  c.lineCap = 'butt';
  if (SCENE.track) {
    const rail = () => { c.beginPath(); c.moveTo(w, Y(SCENE.track.x)); c.lineTo(X(66), Y(SCENE.track.x)); };
    rail(); c.strokeStyle = MAP.ink; c.lineWidth = 4; c.stroke(); c.setLineDash([12, 12]); rail(); c.strokeStyle = MAP.paper; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
  }

  c.fillStyle = 'rgba(31,38,34,.38)'; for (const t of TRENCHES) c.fillRect(...box(t.r));
  c.fillStyle = MAP.ink; for (const b of BUILDINGS) c.fillRect(...box(b.r));
  // Earth banks round the magazines, open on one side
  c.strokeStyle = MAP.contour; c.lineWidth = 3;
  for (const b of BUILDINGS) if (b.store) {
    const [x, y, a, d] = box(b.r, 8); c.beginPath();
    if (b.open === 'W') { c.moveTo(x, y + d); c.lineTo(x, y); c.lineTo(x + a, y); c.lineTo(x + a, y + d); } else { c.moveTo(x, y); c.lineTo(x, y + d); c.lineTo(x + a, y + d); c.lineTo(x + a, y); }
    c.stroke();
  }
  // The pier, and the wall across the spit with its breaches
  c.strokeStyle = MAP.ink; c.lineWidth = 5; c.beginPath(); c.moveTo(X(18.5), top(X(18.5)) + 6); c.lineTo(X(18.5), Y(141)); c.stroke();
  c.lineWidth = 6; c.beginPath(); for (const [a, b] of [[-84, -54], [-45, -16.5], [1.5, 15], [25, 43], [52, 83], [94, 123]]) { c.moveTo(X(124), Y(a)); c.lineTo(X(124), Y(b)); } c.stroke();
  // Schleswig-Holstein, moored on the far side of the canal
  c.fillStyle = MAP.ink; c.save(); c.translate(X(60), 762); c.beginPath(); c.moveTo(-92, 0); c.quadraticCurveTo(-60, -15, -10, -15); c.lineTo(66, -13); c.quadraticCurveTo(84, 0, 66, 13); c.lineTo(-10, 15); c.quadraticCurveTo(-60, 15, -92, 0); c.fill();
  c.fillStyle = sea; for (const x of [-48, -8, 14, 48]) { c.beginPath(); c.arc(x, 0, 5, 0, 7); c.fill(); } c.restore();

  c.strokeStyle = 'rgba(31,38,34,.28)'; c.lineWidth = 0.7; c.beginPath();
  for (let x = 100; x < w; x += 200) { c.moveTo(x, 0); c.lineTo(x, h); }
  for (let y = 100; y < h; y += 200) { c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();
  c.fillStyle = MAP.ink;
  const word = (t, x, y, size = 17, halo = MAP.paper) => {
    c.font = `500 ${size}px ${FONTS.title}`; c.lineJoin = 'round'; c.strokeStyle = halo; c.lineWidth = 4; c.strokeText(t, x, y); c.fillText(t, x, y);
  };
  // Polish names, as on a Polish map: barracks, guardhouse, magazines, power station, outpost, fort, harbour canal, Baltic Sea.
  word('Nowe Koszary', 566, 568); word('Wartownia 1', 890, 536); word('Wartownia 5', 690, 600); word('Magazyny', 800, 484); word('Elektrownia', 926, 652, 15); word('Prom', 1030, 474); word('Stary fort', 790, 296);
  word('Westerplatte', 676, 372, 32);
  word('Morze Bałtyckie', 892, 180, 26, sea); word('Kanał Portowy', 620, 744, 24, sea); word('Schleswig-Holstein', 1072, 772, 17, sea);
}

// Warsaw, the Ochota district: Grójecka Street runs north from open ground to Narutowicz Square.
// One metre on the battlefield is 4.6 units here, with the crossing of the two axes at 840, 480.
function warsaw(c) {
  const { w, h } = SHEET, r = rng(61), X = (x) => 840 + x * 4, Y = (z) => 540 + z * 4;
  c.fillStyle = MAP.paper; c.fillRect(0, 0, w, h);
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
  const bands = [[-70, Y(-137)], [Y(-131), Y(-109)], [Y(-104), Y(-86)], [Y(-80), Y(-47)], [Y(-40), Y(-14)], [Y(0), Y(30)], [Y(49), Y(75)], [Y(85), Y(133)]];
  for (const x of streets) for (const [y0, y1] of bands) {
    let a = x + (x === 840 ? 44 : 12), b = x + 220 - (x + 220 === 840 ? 44 : 12);
    if (y0 === bands[3][0] && a < X(55) && b > X(-55)) { if (x === 840) a = X(41); else b = X(-39.5); }
    if (y0 === bands[2][0] && x === 840) a = X(17); if (y0 === bands[2][0] && x + 220 === 840) b = X(-17);
    if (y0 === bands[6][0] && x + 220 === 840) a = X(-22); // the market takes the rest of this block
    block(a, y0, b, y1);
  }
  // The square, with trees round its edge, and the church at its head
  c.fillStyle = MAP.forest; c.strokeStyle = MAP.ink; c.lineWidth = 1;
  for (let i = 0; i < 9; i++) for (const y of [Y(-79), Y(-49)]) { const x = X(-34) + i * 34; if (Math.abs(x - 840) < 34) continue; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.stroke(); }
  c.fillStyle = MAP.ink; c.fillRect(X(-5), Y(-104), 40, 72); c.fillRect(X(-10), Y(-98), 80, 20);

  // Tram tracks along Grójecka Street
  c.strokeStyle = MAP.ink;
  c.lineWidth = 1; c.beginPath(); for (const x of [833, 837, 843, 847]) { c.moveTo(x, Y(-44)); c.lineTo(x, h); } c.stroke();
  // Zieleniak market: an open square with stalls round a roofed hall, and its office in the corner
  const [mx, my, mw, mh] = [X(-50), Y(47), 108, 112];
  c.lineWidth = 2; c.strokeRect(mx, my, mw, mh); c.fillStyle = MAP.ink;
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) if (x < 1 || x > 4 || y < 1 || y > 4) c.fillRect(mx + 9 + x * 16.5, my + 9 + y * 18, 9, 5);
  c.fillStyle = '#a3a797'; c.lineWidth = 1.4; c.fillRect(mx + 30, my + 32, 50, 40); c.strokeRect(mx + 30, my + 32, 50, 40);
  c.beginPath(); c.moveTo(mx + 30, my + 52); c.lineTo(mx + 80, my + 52); c.stroke();
  c.fillStyle = MAP.ink; c.fillRect(X(-50), Y(64), 44, 36);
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
  word('pl. Narutowicza', 774, 327, 28); word('Kościół św. Jakuba', 888, 146); word('Dom Akademicki', 622, 372);
  word('ul. Opaczewska', 634, 706); word('ul. Kopińska', 634, 518); word('ul. Grójecka', 884, 872, 18, -Math.PI / 2); word('Zieleniak', 652, 866);
}

// Wizna, drawn from the battlefield's own data: Germans from the south over the Narew, the bunkers on the hill above it.
// One metre is 2.4 units here, with the middle of the battlefield at 850, 380.
function wizna(c) {
  const { w, h } = SHEET, n = noise(73), r = rng(73), S = 2.4, X = (x) => 850 + x * S, Y = (z) => 380 + z * S;
  const { ROADS = [], BUILDINGS = [], WOODS = [], TRENCHES = [], LAND } = HILL;
  c.fillStyle = MAP.paper; c.fillRect(0, 0, w, h);
  // The banks run straight on the battlefield and start to wind beyond it
  const wind = (x) => { const out = Math.max(0, Math.abs(x - 850) - 330); return (out * out) / 5200 * Math.sin(x / 210 + 1); };
  const near = (x) => Y(102) + Math.sin(x / 46) * 3 + wind(x), far = (x) => Y(160) + Math.sin(x / 61 + 2) * 4 + wind(x);

  const woods = WOODS.map(({ r: [a, b, d, e] }) => [a < -140 ? -999 : a, b < -140 ? -999 : b, d > 140 ? 999 : d, e]);
  const wood = (px, py) => {
    const x = (px - 850) / S, z = (py - 380) / S, loose = (n(px / 30, py / 30) - 0.5) * 20 + 2;
    return woods.some(([a, b, d, e]) => x > a - loose && x < d + loose && z > b - loose && z < e + loose) || (py > far(px) + 60 && n(px / 80 + 5, py / 80) > 0.72 && Math.abs(px - 850) > 330);
  };
  c.fillStyle = MAP.forest;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (wood(x, y)) c.fillRect(x, y, 2.3, 2.3);
  c.strokeStyle = 'rgba(31,38,34,.42)'; c.lineWidth = 0.8; c.beginPath();
  for (let i = 0; i < 5000; i++) { const x = r() * (w - 8), y = r() * h; if (wood(x, y)) { c.moveTo(x + 2, y); c.arc(x, y, 2, 0, Math.PI); } }
  c.stroke();

  // Height lines from the real ground, 1.25 m apart; beyond the battlefield the hill runs on more loosely
  const step = 8, cols = w / step + 1, rows = h / step + 1, height = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = x * step, py = y * step, mx = (px - 850) / S, mz = (py - 380) / S, out = Math.min(1, Math.max(0, Math.abs(mx) - 120) / 60);
    const real = LAND?.height(Math.max(-150, Math.min(150, mx)), Math.max(-150, Math.min(100, mz))) ?? 0;
    height[y * cols + x] = mz > 100 ? n(px / 120, py / 90) * 4 : real * (1 - out * 0.35) + (n(px / 150, py / 110) - 0.5) * 9 * out;
  }
  c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); for (let x = w; x >= 0; x -= 8) c.lineTo(x, near(x) - 8); c.closePath();
  c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, far(x) + 8); c.lineTo(w, h); c.closePath(); c.clip();
  c.strokeStyle = MAP.contour;
  for (let k = 0; k < 17; k++) { c.lineWidth = k % 4 === 3 ? 1.5 : 0.7; c.globalAlpha = k % 4 === 3 ? 0.85 : 0.6; c.stroke(contourPath(height, cols, rows, 1.6 + k * 1.25, step, step)); }
  c.restore(); c.globalAlpha = 1;

  // The Narew, with lines that follow the banks, and reeds
  const river = '#a9c3c7';
  c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, near(x)); for (let x = w; x >= 0; x -= 8) c.lineTo(x, far(x)); c.closePath();
  c.fillStyle = river; c.fill(); c.strokeStyle = MAP.ink; c.lineWidth = 1.8; c.stroke();
  c.strokeStyle = MAP.water; c.lineWidth = 1;
  for (const q of [0.08, 0.2, 0.36, 0.64, 0.8, 0.92]) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, near(x) + (far(x) - near(x)) * q); c.stroke(); }
  c.strokeStyle = 'rgba(31,38,34,.5)'; c.lineWidth = 0.9; c.beginPath();
  for (let i = 0; i < 170; i++) { const x = r() * w, y = (i % 2 ? near(x) - 5 - r() * 9 : far(x) + 6 + r() * 9); if (Math.abs(x - 850) > 16) { c.moveTo(x - 5, y); c.lineTo(x + 5, y); c.moveTo(x, y); c.lineTo(x, y - 5); } }
  c.stroke();

  // Roads, smoothed, all outlines first so that crossings stay open. The road to Wizna goes on behind the bridge.
  c.lineJoin = c.lineCap = 'round';
  const road = (pts) => {
    const p = pts.map(([x, z]) => [X(x), Y(z)]); c.beginPath(); c.moveTo(...p[0]);
    for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    c.lineTo(...p.at(-1));
  };
  const all = [...ROADS, { w: 2.5, pts: [[0, 160], [0, 186], [-6, 210], [-4, 270]] }, { w: 1.7, pts: [[-225, 206], [-110, 194], [-50, 192], [0, 200], [60, 199], [140, 208], [320, 200]] }];
  for (const [color, more] of [[MAP.ink, 2], [MAP.road, 0]]) for (const { w: half, pts } of all) { road(pts); c.strokeStyle = color; c.lineWidth = half * 2.3 + more; c.stroke(); }
  c.lineCap = 'butt';
  // The bridge: both ends stand, the middle is gone
  c.strokeStyle = MAP.ink; c.lineWidth = 1.8; c.beginPath();
  for (const [a, b] of [[100, 117], [144, 161]]) { for (const x of [-3.4, 3.4]) { c.moveTo(X(x), Y(a)); c.lineTo(X(x), Y(b)); } for (let z = a; z <= b; z += 3) { c.moveTo(X(-3.4), Y(z)); c.lineTo(X(3.4), Y(z)); } }
  c.stroke();

  c.fillStyle = 'rgba(31,38,34,.38)'; for (const { r: [a, b, d, e] } of TRENCHES) c.fillRect(X(a), Y(b), (d - a) * S, (e - b) * S);
  c.fillStyle = MAP.ink; c.strokeStyle = MAP.ink; c.lineWidth = 2;
  for (const { r: [a, b, d, e], bunker } of BUILDINGS) {
    c.fillRect(X(a), Y(b), (d - a) * S, (e - b) * S);
    // A bunker has a rim on the side it fires to
    if (bunker) { c.beginPath(); c.arc(X((a + d) / 2), Y((b + e) / 2), 21, -0.15, Math.PI + 0.15); c.stroke(); }
  }
  // Wizna on the far bank, with its church
  const houses = [[-128, 200], [-104, 188], [-86, 199], [-68, 190], [-47, 199], [12, 194], [30, 206], [60, 192], [82, 201], [106, 190], [132, 199]];
  for (const [x, z] of houses) c.fillRect(X(x) - 8 - r() * 4, Y(z) - 7, 17 + r() * 9, 13);
  { const [x, y] = [X(-18), Y(201)]; c.fillRect(x - 9, y - 6, 18, 24); c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y - 24); c.moveTo(x - 6, y - 17); c.lineTo(x + 6, y - 17); c.stroke(); }

  c.strokeStyle = 'rgba(31,38,34,.28)'; c.lineWidth = 0.7; c.beginPath();
  for (let x = 100; x < w; x += 200) { c.moveTo(x, 0); c.lineTo(x, h); }
  for (let y = 100; y < h; y += 200) { c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();
  c.fillStyle = MAP.ink;
  const word = (t, x, y, size = 17, halo = MAP.paper) => {
    c.font = `500 ${size}px ${FONTS.title}`; c.lineJoin = 'round'; c.strokeStyle = halo; c.lineWidth = 4; c.strokeText(t, x, y); c.fillText(t, x, y);
  };
  // Polish names, as on a Polish map: hill, hamlet, command bunker, meadows, river, blown bridge.
  word('Strękowa Góra', 898, 220, 28); word('Schron dowodzenia', 896, 150); word('Kurpiki', 684, 465, 22); word('Łąki', 1010, 556, 20);
  word('Narew', 1010, 708, 28, river); word('zerwany most', 648, 704, 17, river); word('Wizna', 1004, 820, 28);
}

// Any other battlefield, drawn from what its layout exports. A layout can add `SHEET = { paper, wood, contour, sea, words: [[text, x, z, size]] }`.
function anyField(c, L) {
  const { w, h } = SHEET, look = L.SHEET || {}, n = noise(91), r = rng(91), half = L.HALF || 150, S = 360 / half, X = (x) => 850 + x * S, Y = (z) => 500 + z * S;
  const paper = look.paper || MAP.paper, sea = look.sea || '#a9c3c7', edge = half - 12;
  c.fillStyle = paper; c.fillRect(0, 0, w, h);
  const ground = (x, z) => L.LAND?.height?.(Math.max(-half, Math.min(half, x)), Math.max(-half, Math.min(half, z))) ?? 0;
  const step = 8, cols = w / step + 1, rows = h / step + 1, height = new Float32Array(cols * rows), bare = new Float32Array(cols * rows); let lo = Infinity, hi = -Infinity;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = x * step, py = y * step, mx = (px - 850) / S, mz = (py - 500) / S, out = Math.min(1, Math.max(0, Math.hypot(Math.max(0, Math.abs(mx) - half * 0.8), Math.max(0, Math.abs(mz) - half * 0.8))) / 70);
    const v = height[y * cols + x] = (bare[y * cols + x] = ground(mx, mz)) + (n(px / 150, py / 130) - 0.5) * 7 * out; if (out < 0.2) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  }
  const wet = L.WATER != null && L.WATER > lo ? (x, z) => ground(x, z) < L.WATER : () => false;

  // Woods with a loose edge. Those at the edge of the battlefield run on to the edge of the sheet.
  const woods = (L.WOODS || []).map(({ r: [a, b, d, e] }) => [a < -edge ? -999 : a, b < -edge ? -999 : b, d > edge ? 999 : d, e > edge ? 999 : e]);
  const wood = (px, py) => {
    const x = (px - 850) / S, z = (py - 500) / S, loose = ((n(px / 32, py / 32) - 0.5) * 22 + 2) * (half / 150);
    return woods.some(([a, b, d, e]) => x > a - loose && x < d + loose && z > b - loose && z < e + loose);
  };
  for (const [color, test] of [[look.wood || MAP.forest, wood], [sea, (px, py) => wet((px - 850) / S, (py - 500) / S)]]) {
    c.fillStyle = color; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (test(x, y)) c.fillRect(x, y, 2.3, 2.3);
  }
  c.strokeStyle = 'rgba(31,38,34,.42)'; c.lineWidth = 0.8; c.beginPath();
  for (let i = 0; i < 5200; i++) { const x = r() * (w - 8), y = r() * (h - 8); if (wood(x, y)) { c.moveTo(x + 2, y); c.arc(x, y, 2, 0, Math.PI); } }
  c.stroke();
  if (L.WATER != null && L.WATER > lo) { c.strokeStyle = MAP.ink; c.lineWidth = 1.8; c.stroke(contourPath(bare, cols, rows, L.WATER, step, step)); }
  c.strokeStyle = look.contour || MAP.contour;
  const gap = Math.max(0.5, (hi - lo) / 20), low = Math.max(lo, L.WATER ?? -Infinity);
  for (let k = 0, at = low + gap / 2; k < 40 && at < hi + gap * 3; k++, at += gap) { c.lineWidth = k % 5 === 4 ? 1.5 : 0.7; c.globalAlpha = k % 5 === 4 ? 0.85 : 0.6; c.stroke(contourPath(height, cols, rows, at, step, step)); }
  c.globalAlpha = 1; c.lineJoin = c.lineCap = 'round';

  const road = (pts) => {
    const p = pts.map(([x, z]) => [X(x), Y(z)]); c.beginPath(); c.moveTo(...p[0]);
    for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    c.lineTo(...p.at(-1));
  };
  const lines = [...(L.STREAM?.pts ? [{ ...L.STREAM, water: true }] : []), ...(L.ROADS || []).filter((o) => o.pts?.length > 1)];
  for (const more of [2, 0]) for (const { w: wide, pts, water } of lines) { road(pts); c.strokeStyle = more ? MAP.ink : water ? MAP.water : MAP.road; c.lineWidth = wide * S * 0.9 + more; c.stroke(); }
  c.lineCap = 'butt';
  const box = ([a, b, d, e]) => c.fillRect(X(a), Y(b), (d - a) * S, (e - b) * S);
  if (L.EMBANKMENT) { const y = Y(L.EMBANKMENT.z); c.strokeStyle = MAP.ink; c.lineWidth = 5; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); c.setLineDash([12, 12]); c.strokeStyle = paper; c.lineWidth = 2.6; c.stroke(); c.setLineDash([]); }
  c.fillStyle = 'rgba(31,38,34,.38)'; for (const t of L.TRENCHES || []) if (t.r) box(t.r);
  c.fillStyle = L.CITY ? '#9da292' : MAP.ink; for (const b of L.BUILDINGS || []) if (b.r) { box(b.r); if (L.CITY) { const [x, z, d, e] = b.r; c.strokeStyle = MAP.ink; c.lineWidth = 1.4; c.strokeRect(X(x), Y(z), (d - x) * S, (e - z) * S); } }
  c.strokeStyle = 'rgba(31,38,34,.28)'; c.lineWidth = 0.7; c.beginPath();
  for (let x = 100; x < w; x += 200) { c.moveTo(x, 0); c.lineTo(x, h); }
  for (let y = 100; y < h; y += 200) { c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();
  c.fillStyle = MAP.ink; c.lineJoin = 'round';
  const word = (t, x, y, size = 17) => { c.font = `500 ${size}px ${FONTS.title}`; c.strokeStyle = paper; c.lineWidth = 4; c.strokeText(t, x, y); c.fillText(t, x, y); };
  if (look.words) for (const [t, x, z, size] of look.words) word(t, X(x), Y(z), size);
  else (L.OBJECTIVES || []).forEach((o, i, all) => word(o.name, X(o.x) + 20, Y(o.z) + 6, i === all.length - 1 ? 26 : 19));
}
// Pencil marks for it: the defenders hold the first place, two arrows come from +Z and end at the last place.
function anyMarks(L) {
  const S = 360 / (L.HALF || 150), O = [...(L.OBJECTIVES || [])].sort((a, b) => b.z - a.z); if (!O.length) return null;
  const X = (x) => Math.round(850 + x * S), Y = (z) => Math.round(500 + z * S), a = O[0], b = O.at(-1), x = X(a.x), y = Math.min(790, Y(a.z) + 34), bx = X(b.x), by = Y(b.z) + 26, my = Math.round((y + by) / 2);
  const tip = (px, py, lean) => `M${px - 27 + lean} ${py + 36}L${px} ${py}L${px + 27 + lean} ${py + 36}`;
  return {
    line: [`M${x - 210} ${y - 14}C${x - 120} ${y + 4} ${x - 50} ${y + 6} ${x} ${y + 4}S${x + 140} ${y + 4} ${x + 210} ${y - 12}`], teeth: [-180, -108, -36, 36, 108, 180].map((d) => `M${x + d} ${y}l0 24`),
    push: [-84, 84].map((d) => `M${x + d} 990C${x + d + 14} ${Math.round((990 + y) / 2) + 40} ${x + d - 10} ${y + 90} ${x + d} ${y + 46}`), tips: [-84, 84].map((d) => tip(x + d, y + 40, 0)),
    taken: [-84, 84].map((d) => `M${x + d} ${y + 46}C${x + d - 10} ${my} ${bx + d * 0.6} ${my} ${bx + Math.sign(d) * 26} ${by}`), takenTips: [-1, 1].map((d) => tip(bx + d * 26, by, d * 8)),
  };
}

const DRAW = { mokra, westerplatte, warsaw, wizna };

// Pencil marks per battle: the Polish line, and the German arrows with their tips.
const MARKS = {
  mokra: {
    line: ['M604 500C690 516 760 520 842 514S1000 510 1084 498'], teeth: [640, 720, 800, 880, 960, 1040].map((x) => `M${x} 510l0 24`),
    push: ['M790 975C776 860 792 740 780 596', 'M986 975C1000 860 984 740 970 596'], tips: ['M752 626L781 588L808 630', 'M944 630L969 588L1000 624'],
    taken: ['M780 596C770 480 800 400 800 266', 'M970 596C958 500 930 400 896 266'], takenTips: ['M774 296L800 258L824 298', 'M884 304L894 258L928 288'],
  },
  westerplatte: {
    line: ['M1012 292C1030 370 1010 430 1026 500S1016 610 1022 676'], teeth: [330, 390, 450, 510, 570, 630].map((y) => `M1020 ${y}l24 0`),
    push: ['M1290 372C1220 356 1160 372 1092 366', 'M1290 588C1220 604 1160 584 1092 592'], tips: ['M1120 340L1084 367L1122 392', 'M1118 566L1084 593L1122 616'],
    taken: ['M1092 366C980 376 860 400 752 462', 'M1092 592C960 602 860 590 752 536'], takenTips: ['M782 426L742 467L792 480', 'M790 522L742 531L774 566'],
  },
  warsaw: {
    line: ['M628 722C700 734 780 742 840 742S990 734 1062 720'], teeth: [660, 732, 804, 876, 948, 1020].map((x) => `M${x} 736l0 22`),
    push: ['M836 985C846 930 832 870 838 806', 'M1060 985C1052 930 1068 870 1060 806'], tips: ['M810 834L839 797L866 836', 'M1032 836L1060 797L1088 832'],
    taken: ['M838 806C848 690 832 540 836 352', 'M1060 806C1072 640 1064 470 978 352'], takenTips: ['M810 382L836 342L862 382', 'M978 388L971 344L1012 360'],
  },
  wizna: {
    line: ['M640 566C720 580 790 584 850 580S1000 584 1070 570'], teeth: [670, 742, 814, 886, 958, 1030].map((x) => `M${x} 578l0 24`),
    push: ['M770 880C784 800 770 720 782 640', 'M948 880C936 800 952 720 940 640'], tips: ['M754 670L782 632L810 672', 'M912 670L940 632L968 668'],
    taken: ['M782 640C776 500 800 360 822 226', 'M940 640C946 500 920 360 884 262'], takenTips: ['M790 252L824 216L844 262', 'M876 304L881 254L918 286'],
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
    if (DRAW[id]) DRAW[id](c); else if (LAYOUTS[id]) anyField(c, LAYOUTS[id]); else plain(c);
  }
  function plain(c) { c.fillStyle = MAP.paper; c.fillRect(0, 0, SHEET.w, SHEET.h); }
  // state: 'plan' before the battle, 'held' when the defenders' line stood, 'taken' when it broke.
  function set(battle, side, state = 'plan', attacker = 'germany') {
    if (battle !== drawn) {
      drawn = battle; paint(battle);
      document.fonts?.load(`500 17px ${FONTS.title}`, 'Młyn').then(() => { if (drawn === battle) paint(battle); }, () => {});
    }
    const m = MARKS[battle] || (LAYOUTS[battle] && anyMarks(LAYOUTS[battle]));
    if (!m || state === 'none') { svg.replaceChildren(); return; }
    const line = side === attacker ? 'foe' : 'own', push = side === attacker ? 'own' : 'foe';
    const p = (d, cls, wait) => `<path pathLength="1" class="${cls}" style="animation-delay:${wait.toFixed(2)}s" d="${d}"/>`;
    let out = '';
    if (state !== 'taken') out += m.line.map((d) => p(d, line, 0)).join('') + m.teeth.map((d, i) => p(d, `${line} tip`, 0.12 + i * 0.08)).join('');
    if (state !== 'held') out += m.push.map((d, i) => p(d, push, 0.35 + i * 0.12)).join('');
    if (state === 'plan') out += m.tips.map((d, i) => p(d, `${push} tip`, 0.98 + i * 0.12)).join('');
    if (state === 'taken') out += m.taken.map((d, i) => p(d, push, 0.9 + i * 0.12)).join('') + m.takenTips.map((d, i) => p(d, `${push} tip`, 1.5 + i * 0.12)).join('');
    svg.innerHTML = out;
  }
  return { root, set };
}
