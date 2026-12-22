// The drawn scenes: the map of September 1939, Witold Pilecki, the camps, and one light for every thousand victims.
// Everything is laid out on a 1600 x 900 frame and depends only on the time.
import { REEL } from './timeline.js';
import { createMokra } from './mokra.js';
import { LAND, GERMANY, SLOVAKIA, USSR, POLAND, ROMANIA_HUNGARY, LINE, VISTULA, PLACES as P } from './mapdata.js';

const SERIF = 'Poltawski, Georgia, serif', SANS = '"Sofia Semi", "Arial Narrow", sans-serif';
const INK = '#1f2622', PAPER = '#d5dacb', RED = '#b5231c', BLUE = '#1f4fa3', BROWN = '#7a4a1c', LIGHT = '#ece7d8', DIM = '#a9b3a4', GOLD = '#ffc46b';
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const between = (t, a, b, fade = 0.7) => Math.min(ease((t - a) / fade), ease((b - t) / fade));
const mix = (a, b, k) => a + (b - a) * k;

// Map camera: [time, x, y, zoom, where the point sits across the frame]
const CAM = [[31, 1220, 730, 0.95, 0.5], [34, 1235, 735, 1.02, 0.5], [44, 1275, 745, 1.12, 0.5], [47.4, 1215, 760, 1.9, 0.66], [53, 1215, 800, 2.35, 0.77], [61, 1200, 832, 2.5, 0.77], [75, 1204, 834, 2.56, 0.77], [79, 1262, 805, 2.35, 0.5], [92, 1262, 805, 2.5, 0.5]];

// Pencil arrows, in map units.
const ATTACK = [
  ['M905 655C985 690 1010 742 1110 742', RED, 32.3], ['M925 790C1010 805 1070 806 1122 838', RED, 32.6], ['M1010 880C1060 905 1100 912 1140 916', RED, 32.9],
  ['M985 600C1030 590 1060 592 1098 610', RED, 32.8], ['M1255 520C1262 580 1262 625 1256 682', RED, 33.1], ['M1135 1010C1165 985 1172 965 1188 938', RED, 33.3],
];
const SOVIET = [['M1740 560C1660 560 1610 575 1545 590', BROWN, 34.6], ['M1770 715C1680 700 1620 705 1500 716', BROWN, 34.9], ['M1770 880C1690 870 1610 870 1510 880', BROWN, 35.2], ['M1730 1010C1660 985 1610 980 1545 972', BROWN, 35.5]];

const CAMPS = [
  ['chelmno', 'Chełmno', 'at least 152,000', 82.6, -1, -4], ['belzec', 'Bełżec', 'about 435,000', 83.5, 1, 0], ['sobibor', 'Sobibór', 'at least 167,000', 84.4, 1, 0],
  ['treblinka', 'Treblinka', 'about 925,000', 85.3, 1, -8], ['auschwitz', 'Auschwitz-Birkenau', 'about 1,000,000', 86.2, -1, 8],
];

// One light stands for 1,000 people. Bands share the same height, so their width is a fair comparison.
const ROWS = 60, CELL = 7.2, GAP = 24;
const BANDS = [
  { n: 6000, at: 92.9, to: 98.6, name: 'Jews', count: '6,000,000' },
  { n: 3300, at: 101.8, to: 104.8, name: 'Soviet prisoners of war', count: '3,300,000' },
  { n: 1800, at: 106.2, to: 108.4, name: 'Poles', count: '1,800,000' },
  { n: 250, at: 110.6, to: 112.2, name: 'Roma', count: 'at least 250,000', low: 0 },
  { n: 250, at: 113.6, to: 115.2, name: 'People with disabilities', count: 'at least 250,000', low: 1 },
];

export function createSheets(reel) {
  const path = (d) => new Path2D(d);
  const shapes = { land: path(LAND), germany: path(GERMANY), slovakia: path(SLOVAKIA), ussr: path(USSR), poland: path(POLAND), other: path(ROMANIA_HUNGARY), line: path(LINE), vistula: path(VISTULA) };
  const west = path(`${LINE}L1350 1150L700 1150L700 450L1346 450Z`), east = path(`${LINE}L1350 1150L1900 1150L1900 300L1346 300Z`);
  const lengths = new Map(), probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const measure = (d) => { if (!lengths.has(d)) { probe.setAttribute('d', d); const L = probe.getTotalLength(), e = probe.getPointAtLength(L), q = probe.getPointAtLength(L - 6); lengths.set(d, { L, p: path(d), x: e.x, y: e.y, a: Math.atan2(e.y - q.y, e.x - q.x) }); } return lengths.get(d); };

  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const grain = document.createElement('canvas'); grain.width = grain.height = 256;
  { const g = grain.getContext('2d'), im = g.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = 118 + rnd() * 90; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 26; } g.putImageData(im, 0, 0); }
  const hatch = (color) => { const c = document.createElement('canvas'); c.width = c.height = 12; const g = c.getContext('2d'); g.strokeStyle = color; g.lineWidth = 1.7; g.beginPath(); for (const o of [-12, 0, 12]) { g.moveTo(o, 12); g.lineTo(o + 12, 0); } g.stroke(); return c; };
  const hatches = { red: hatch(RED), brown: hatch(BROWN) };

  const glow = (r, g, b) => { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'), q = x.createRadialGradient(24, 24, 0, 24, 24, 24); q.addColorStop(0, `rgba(255,252,240,1)`); q.addColorStop(0.16, `rgba(${r},${g},${b},.95)`); q.addColorStop(0.36, `rgba(${r},${g},${b},.26)`); q.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = q; x.fillRect(0, 0, 48, 48); return c; };
  const white = glow(255, 226, 178), warm = glow(255, 158, 58);

  // Lay out the lights once. Each has a moment when it appears.
  const dots = [], total = BANDS.reduce((s, b) => s + Math.ceil(b.n / ROWS), 0) * CELL + GAP * (BANDS.length - 1);
  let left = (1600 - total) / 2; const top = 270;
  for (const b of BANDS) {
    const cols = Math.ceil(b.n / ROWS); b.x = left; b.w = cols * CELL;
    for (let i = 0; i < b.n; i++) {
      const col = Math.floor(i / ROWS), row = i % ROWS, u = clamp((col + rnd() * Math.min(16, cols * 0.6)) / (cols + Math.min(16, cols * 0.6)));
      dots.push({ x: left + (col + 0.5 + (rnd() - 0.5) * 0.62) * CELL, y: top + (row + 0.5 + (rnd() - 0.5) * 0.62) * CELL, lum: 0.45 + 0.55 * rnd() ** 1.4, big: 0.8 + rnd() * 0.5, at: i === 0 && b === BANDS[0] ? 87.6 : mix(b.at, b.to, u), polish: b === BANDS[0] && col >= 51, tw: rnd() * 6.28, off: rnd() });
    }
    left += b.w + GAP;
  }
  const order = dots.slice().sort((p, q) => p.at - q.at), first = dots[0];
  const wall = document.createElement('canvas'), wallCtx = wall.getContext('2d'); let wallCount = 0, wallScale = 0;

  function text(c, s, x, y, size, { font = SERIF, weight = 600, color = LIGHT, align = 'left', alpha = 1, halo = null } = {}) {
    if (alpha <= 0.004) return;
    c.globalAlpha = alpha; c.font = `${weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'alphabetic';
    if (halo) { c.lineJoin = 'round'; c.strokeStyle = halo; c.lineWidth = size * 0.26; c.strokeText(s, x, y); }
    c.fillStyle = color; c.fillText(s, x, y); c.globalAlpha = 1;
  }
  function pencil(c, d, color, k, width, { tip = true, dash = false, alpha = 0.9 } = {}) {
    k = ease(k); if (k <= 0) return;
    const { L, p, x, y, a } = measure(d);
    c.save(); c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round';
    c.setLineDash(dash && k >= 1 ? [width * 2.6, width * 2.4] : [L * k, L * 2]); c.stroke(p); c.setLineDash([]);
    if (tip && k > 0.97) { const s = width * 4.2; c.beginPath(); for (const q of [2.55, -2.55]) { c.moveTo(x + Math.cos(a + q) * s, y + Math.sin(a + q) * s); c.lineTo(x, y); } c.stroke(); }
    c.restore();
  }

  function camera(t) {
    let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
    const A = CAM[i], B = CAM[i + 1], k = ease((t - A[0]) / (B[0] - A[0]));
    return { x: mix(A[1], B[1], k), y: mix(A[2], B[2], k), z: Math.exp(mix(Math.log(A[3]), Math.log(B[3]), k)), at: mix(A[4], B[4], k) };
  }

  function map(c, t, w, h, unit) {
    const cam = camera(t), night = ease((t - 75) / 3.4), z = cam.z;
    const sx = (x) => 1600 * cam.at + (x - cam.x) * z, sy = (y) => 440 + (y - cam.y) * z;
    c.save(); c.fillStyle = '#a3bbbf'; c.fillRect(-w, -h, w * 3, h * 3);
    c.translate(1600 * cam.at, 440); c.scale(z, z); c.translate(-cam.x, -cam.y);
    const fill = (s, color) => { c.fillStyle = color; c.strokeStyle = color; c.lineWidth = 1.2; c.fill(s); c.stroke(s); };
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(31,38,34,.16)'; c.lineWidth = 7 / z; c.stroke(shapes.land);
    fill(shapes.land, PAPER); fill(shapes.germany, '#a5a797'); fill(shapes.slovakia, '#bfc2b0'); fill(shapes.ussr, '#cbb893'); fill(shapes.other, PAPER);
    fill(shapes.poland, '#f1f1e6');
    // Occupation: hatching runs in from both sides.
    c.save(); c.clip(shapes.poland);
    const zone = (region, tile, from, to, dir) => {
      const k = ease((t - from) / (to - from)); if (k <= 0) return;
      c.save(); c.clip(region); const x0 = 950, x1 = 1640, w0 = (x1 - x0) * k; c.beginPath(); c.rect(dir > 0 ? x0 : x1 - w0, 300, w0, 900); c.clip();
      const pat = c.createPattern(tile, 'repeat'); pat.setTransform(new DOMMatrix().scale(1 / z ** 0.55)); c.fillStyle = pat; c.globalAlpha = 0.5 - 0.27 * ease((t - 46) / 2.5); c.fillRect(900, 300, 900, 900); c.restore();
    };
    zone(west, hatches.red, 37.5, 42.6, 1); zone(east, hatches.brown, 36.6, 41.6, -1);
    c.restore();
    c.strokeStyle = 'rgba(31,38,34,.28)'; c.lineWidth = 1 / z; c.beginPath(); for (let x = -400; x < 2900; x += 150) { c.moveTo(x, -400); c.lineTo(x, 1900); } for (let y = -400; y < 1900; y += 150) { c.moveTo(-400, y); c.lineTo(2900, y); } c.globalAlpha = 0.5; c.stroke(); c.globalAlpha = 1;
    c.strokeStyle = INK; c.lineWidth = 1.1 / z; c.stroke(shapes.land);
    c.strokeStyle = '#6f95a0'; c.lineWidth = 2.6 / z ** 0.7; c.stroke(shapes.vistula);
    c.strokeStyle = BLUE; c.lineWidth = 3.4 / z ** 0.7; c.stroke(shapes.poland);
    pencil(c, LINE, INK, (t - 40.4) / 2.2, 2.6 / z ** 0.6, { tip: false, alpha: 0.9 });
    const old = 1 - ease((t - 45.5) / 2);
    for (const [d, color, at] of [...ATTACK, ...SOVIET]) pencil(c, d, color, (t - at) / 0.9, 7.5 / z ** 0.4, { alpha: 0.9 * old });
    // Pilecki: Warsaw to Auschwitz, his reports back to Warsaw, his escape east.
    const story = 1 - ease((t - 75) / 2), { warsaw: W, auschwitz: A } = P;
    if (story > 0 && t > 50) {
      pencil(c, `M${W[0]} ${W[1]}C${W[0] - 14} ${W[1] + 60} ${A[0] + 6} ${A[1] - 80} ${A[0] + 2} ${A[1] - 5}`, BLUE, (t - 56.6) / 3.4, 6 / z ** 0.5, { alpha: 0.9 * story });
      pencil(c, `M${A[0] + 8} ${A[1] - 6}C${A[0] + 62} ${A[1] - 40} ${W[0] + 26} ${W[1] + 90} ${W[0] + 6} ${W[1] + 9}`, INK, (t - 67.2) / 2.6, 3.4 / z ** 0.5, { dash: true, alpha: 0.85 * story });
      pencil(c, `M${A[0] + 5} ${A[1] + 3}C${A[0] + 22} ${A[1] + 14} ${P.bochnia[0] - 14} ${P.bochnia[1] + 10} ${P.bochnia[0]} ${P.bochnia[1] + 3}`, BLUE, (t - 71.6) / 1.8, 6 / z ** 0.5, { alpha: 0.9 * story });
    }
    c.restore();

    const pt = (p, r, color) => { c.beginPath(); c.arc(sx(p[0]), sy(p[1]), r, 0, 7); c.fillStyle = color; c.fill(); };
    const label = (s, x, y, size, a, o = {}) => text(c, s, sx(x), sy(y), size, { color: INK, alpha: a * (1 - night), align: 'center', weight: 500, ...o });
    const wide = 1 - ease((t - 45) / 2);
    label('Germany', 850, 745, 46, wide); label('Poland', 1295, 838, 50, wide, { weight: 600, halo: '#f1f1e6' }); label('Soviet Union', 1790, 660, 46, wide); label('Slovakia', 1160, 1050, 22, wide); label('East Prussia', 1240, 500, 22, wide);
    const city = (p, name, a, dx = 12, dy = 7, align = 'left', size = 25) => { if (a <= 0) return; c.globalAlpha = a * (1 - night); pt(p, 5, INK); c.globalAlpha = 1; text(c, name, sx(p[0]) + dx, sy(p[1]) + dy, size, { color: INK, weight: 500, alpha: a * (1 - night), align, halo: '#f1f1e6' }); };
    city(P.berlin, 'Berlin', wide); city(P.warsaw, 'Warsaw', 1, 14, -8, 'left', mix(25, 32, ease((t - 46) / 3)));
    city(P.mokra, 'Mokra', wide, -12, 7, 'right');
    city(P.auschwitz, 'Auschwitz', ease((t - 61.6) / 0.6), -14, 34, 'right', 36);
    text(c, 'Oświęcim in Polish', sx(P.auschwitz[0]) - 14, sy(P.auschwitz[1]) + 62, 21, { font: SANS, weight: 400, color: INK, align: 'right', alpha: ease((t - 62.6) / 0.6) * (1 - night), halo: '#f1f1e6' });
    text(c, 'reports', sx(1262), sy(815), 22, { font: SANS, weight: 600, color: INK, alpha: between(t, 68.6, 75), halo: '#f1f1e6' });

    c.save(); c.fillStyle = c.createPattern(grain, 'repeat'); c.globalCompositeOperation = 'multiply'; c.fillRect(-w, -h, w * 3, h * 3); c.restore();
    // The left side darkens under Pilecki's story; later the whole map goes dark.
    const panel = between(t, 46.8, 76, 1.6);
    if (panel > 0) { const g = c.createLinearGradient(700, 0, 1130, 0); g.addColorStop(0, 'rgba(24,32,28,.97)'); g.addColorStop(1, 'rgba(24,32,28,0)'); c.globalAlpha = panel; c.fillStyle = g; c.fillRect(-w, -h, w * 3, h * 3); c.globalAlpha = 1; }
    if (night > 0) { c.fillStyle = `rgba(9,12,12,${0.86 * night + 0.14 * ease((t - 87) / 2)})`; c.fillRect(-w, -h, w * 3, h * 3); }

    if (night > 0) {
      const gone = 1 - ease((t - 87.2) / 1.5);
      c.save(); c.translate(1600 * cam.at, 440); c.scale(z, z); c.translate(-cam.x, -cam.y); c.strokeStyle = `rgba(213,218,203,${0.42 * night * gone})`; c.lineWidth = 1.6 / z; c.stroke(shapes.poland); c.restore();
      text(c, 'Occupied Poland', 118, 172, 46, { alpha: between(t, 78.6, 88) });
      text(c, 'Jews murdered in each camp', 118, 208, 25, { font: SANS, weight: 400, color: DIM, alpha: between(t, 82.4, 88) });
      for (const [id, name, n, at, side, dy] of CAMPS) {
        const k = ease((t - at) / 0.8) * gone; if (k <= 0) continue;
        const x = sx(P[id][0]), y = sy(P[id][1]), r = 46 * (1 + 0.06 * Math.sin(t * 5 + at * 9)); c.globalAlpha = k; c.drawImage(white, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
        const align = side > 0 ? 'left' : 'right';
        text(c, name, x + side * 24, y + 4 + dy, 34, { alpha: k, align }); text(c, n, x + side * 24, y + 33 + dy, 24, { font: SANS, weight: 400, color: LIGHT, alpha: k, align });
      }
    }

    // Dates and what happened.
    const note = (from, to, title, sub) => { const k = between(t, from, to, 0.5); text(c, title, 84, 158, 58, { color: INK, alpha: k, halo: '#c4cfc4' }); text(c, sub, 86, 196, 26, { font: SANS, weight: 600, color: INK, alpha: k, halo: '#c4cfc4' }); };
    note(32, 34, '1 September 1939', 'Germany attacks from three sides'); note(34.2, 39.4, '17 September 1939', 'The Soviet Union attacks from the east'); note(39.8, 46.2, '6 October 1939', 'The last large Polish unit stops fighting');
    if (panel > 0) {
      const X = 470; // his photographs stand to the left of this
      text(c, 'Witold Pilecki', X, 178, 66, { alpha: between(t, 48.4, 75.6) });
      text(c, 'Cavalry officer, 1901–1948', X + 2, 218, 27, { font: SANS, weight: 400, color: DIM, alpha: between(t, 49.4, 75.6) });
      const row = (at, y, when, what) => { const k = between(t, at, 75.6); text(c, when, X + 2, y, 27, { font: SANS, weight: 600, alpha: k }); what.forEach((s, i) => text(c, s, X + 2, y + 33 + i * 31, 27, { font: SANS, weight: 400, alpha: k, color: '#cfd3c4' })); };
      row(55, 296, 'September 1940', ['Lets himself be arrested in Warsaw']); row(65.4, 394, 'Prisoner 4859', ['Organises resistance inside the camp']); row(71.2, 492, 'April 1943', ['Escapes. Fights again in the', 'Warsaw Uprising of 1944.', 'Executed in 1948 by Poland’s', 'communist rulers.']);
    }
  }

  function lights(c, t, w, h, unit, clear) {
    if (!clear) { c.fillStyle = 'rgb(9,12,12)'; c.fillRect(-w, -h, w * 3, h * 3); }
    const dim = 1, out = ease((t - 117.6) / 3.6);
    // Start close to a single light, then step back.
    const back = ease((t - 90.6) / 4.6), z = Math.exp(mix(Math.log(16), 0, back)), fx = first.x + (800 - mix(800, first.x, back)) / z, fy = first.y + (440 - mix(440, first.y, back)) / z; // the first light stays in view all the way
    const X = (x) => 800 + (x - fx) * z, Y = (y) => 440 + (y - fy) * z, size = (z > 1.01 ? 5.4 * z ** 0.72 : 5.4) * 2.1;
    c.save(); c.globalCompositeOperation = 'lighter';
    const tint = ease((t - 97) / 1.6);
    const put = (g, d, x, y, s, a) => { const gold = d.polish ? tint : 0; a *= mix(1, d.lum, back); s *= mix(1, d.big, back); if (gold < 1) { g.globalAlpha = a * (1 - gold); g.drawImage(white, x - s / 2, y - s / 2, s, s); } if (gold > 0) { g.globalAlpha = a * gold; g.drawImage(warm, x - s * 0.58, y - s * 0.58, s * 1.16, s * 1.16); } };
    if (z > 1.01 || out > 0 || (tint > 0 && tint < 1)) {
      for (const d of order) {
        if (d.at > t) break;
        const x = X(d.x), y = Y(d.y); if (x < -60 || x > 1660 || y < -60 || y > 960) continue;
        const a = clamp((t - d.at) / 0.5) * dim * (out > 0 ? clamp((d.off * 0.8 + 0.2 - out) * 5) : 1); if (a > 0.01) put(c, d, x, y, size * (z > 1.5 ? 1 + 0.05 * Math.sin(t * 6 + d.tw) : 1), a);
      }
      wallCount = 0; wallScale = 0;
    } else {
      // Standing still: lights that are fully on stay painted on their own sheet.
      if (wallScale !== unit) { wallScale = unit; wallCount = 0; wall.width = Math.ceil(1600 * unit); wall.height = Math.ceil(900 * unit); wallCtx.setTransform(unit, 0, 0, unit, 0, 0); wallCtx.globalCompositeOperation = 'lighter'; }
      while (wallCount < order.length && order[wallCount].at + 0.5 <= t) { const d = order[wallCount++]; put(wallCtx, d, d.x, d.y, size, 1); }
      c.globalAlpha = dim; c.drawImage(wall, 0, 0, 1600, 900);
      for (let i = wallCount; i < order.length && order[i].at <= t; i++) put(c, order[i], order[i].x, order[i].y, size, clamp((t - order[i].at) / 0.5) * dim);
      for (let i = 0; i < 90; i++) { const d = dots[(i * 4297 + Math.floor(t * 0.7 + i / 90) * 1301) % dots.length], f = (t * 0.7 + i / 90) % 1; if (d.at + 1 < t) put(c, d, d.x, d.y, size * 1.7, Math.sin(f * Math.PI) * 0.6 * dim); }
    }
    c.restore();

    text(c, 'Each light is 1,000 people', 860, 452, 40, { alpha: between(t, 89, 92, 0.6) });
    const until = 118.6;
    BANDS.forEach((b, i) => {
      const k = between(t, b.at + (i ? 0.2 : 1.8), until);
      if (b.low === undefined) { text(c, b.count, b.x, 200, i ? 38 : 58, { alpha: k }); text(c, b.name, b.x, 238, 27, { font: SANS, weight: 400, alpha: k, color: '#cfd3c4' }); }
      else {
        const x = b.x + b.w / 2, y0 = top + ROWS * CELL + 8, y = b.low ? 802 : 758;
        c.globalAlpha = k * 0.7; c.strokeStyle = '#cfd3c4'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y - 24); c.stroke(); c.globalAlpha = 1;
        text(c, `${b.name}, ${b.count}`, b.x + b.w, y, 26, { font: SANS, weight: 600, alpha: k, align: 'right' });
      }
    });
    const pl = BANDS[0].x + 51 * CELL; text(c, 'Almost 3,000,000 were citizens of Poland', pl, 742, 27, { font: SANS, weight: 600, alpha: between(t, 97.2, until), color: GOLD });

  }

  function endOfWar(c, t, w) {
    const big = (from, to, title, sub) => { const k = between(t, from, to, 0.9); if (k <= 0) return; const g = c.createRadialGradient(800, 430, 40, 800, 430, 620); g.addColorStop(0, `rgba(9,12,12,${0.72 * k})`); g.addColorStop(1, 'rgba(9,12,12,0)'); c.fillStyle = `rgba(9,12,12,${0.34 * k})`; c.fillRect(-w, 0, w * 3, 900); c.fillStyle = g; c.fillRect(-w, 0, w * 3, 900); text(c, title, 800, 440, 104, { alpha: k, align: 'center' }); text(c, sub, 800, 496, 32, { font: SANS, weight: 400, alpha: k, align: 'center' }); };
    big(121.4, 126, '8 May 1945', 'Germany surrenders'); big(126.3, 130.3, '1939–1945', 'Almost six years of war in Europe'); big(130.8, 135.8, '60,000,000', 'people dead around the world, most of them civilians');
  }

  const mokra = createMokra({ text, pencil }), veil = (c, w, k) => { if (k > 0) { c.fillStyle = `rgba(6,8,7,${k})`; c.fillRect(-w, -100, w * 3, 1100); } };

  let filmed = true; // false while the footage cannot be shown; then its captions stay away too
  function notes(c, t, w) {
    if (!filmed) return;
    for (const [from, to, , ...all] of REEL) for (const [a, b, note] of all) if (t >= from && t < to) caption(c, note, w, between(t, a, b, 0.45));
  }
  // The end: a last title over the quiet village, then black, then the game's menu.
  function closing(c, t, w) {
    const k = between(t, 141.6, 146.2, 0.9), g = c.createRadialGradient(800, 360, 60, 800, 360, 760); g.addColorStop(0, `rgba(9,12,12,${0.6 * k})`); g.addColorStop(1, 'rgba(9,12,12,0)'); c.fillStyle = g; c.fillRect(-w, 0, w * 3, 900);
    text(c, 'Mokra, 1 September 1939', 800, 360, 84, { alpha: k, align: 'center' }); text(c, 'The first morning of the war', 800, 412, 32, { font: SANS, weight: 400, alpha: k, align: 'center' });
    veil(c, w, ease((t - 145.8) / 1.3));
  }
  function footage(c, t, w, photos) {
    filmed = reel.draw(c, t, w); if (!filmed && t < 16) photos.cover(c, w); // the photograph stands in until the footage has loaded
  }

  // Draws the frame for time t over the photographs. c is scaled so that the 1600 x 900 frame sits in the middle.
  return function draw(c, t, w, h, unit, photos) {
    if (t < 17) footage(c, t, w, photos);
    if (t < 9.2) {
      const k = between(t, 2.6, 8.4, 0.9), g = c.createLinearGradient(0, 0, 1350, 0); g.addColorStop(0, `rgba(8,11,10,${0.86 * k})`); g.addColorStop(0.55, `rgba(8,11,10,${0.66 * k})`); g.addColorStop(1, 'rgba(8,11,10,0)');
      c.fillStyle = g; c.fillRect(-w, 0, w * 3, 900); text(c, '1 September 1939', 118, 640, 84, { alpha: k }); text(c, 'The first day of the Second World War in Europe', 121, 688, 30, { font: SANS, weight: 400, alpha: k });
    }
    if (t > 15.4 && t < 24.9) { mokra.village(c, t, 15.4, 9.5, 1); veil(c, w, 1 - ease((t - 15.4) / 0.7)); caption(c, 'Drawn scene: Mokra under attack, 1 September 1939', w, between(t, 16.4, 20.4, 0.5)); }
    if (t > 24.2 && t < 33) fadeOver(c, ease((t - 24.2) / 0.7), (g) => mokra.battle(g, t, w));
    if (t > 31.4 && t < 89.4) fadeOver(c, ease((t - 31.6) / 1.1), (g) => map(g, t, w, h, unit));
    photos.portraits(c, t); photos.cutaway(c, t, w);
    if (t > 87.4 && t < 122) lights(c, t, w, h, unit, t < 89.4);
    if (t > 135.3) fadeOver(c, ease((t - 135.3) / 1.2), (g) => { mokra.village(g, t, 135.3, 12.2, 0); caption(g, 'Drawn scene: the village of Mokra, before the attack', w, between(t, 136.6, 141.2, 0.6)); closing(g, t, w); });
    if (t > 120) { footage(c, t, w, photos); endOfWar(c, t, w); }
    if (t < 15.7 || t > 120) notes(c, t, w);
  };
  function caption(c, s, w, alpha) { text(c, s, Math.max(60, 800 - w / 2 + 60), 793, 24, { font: SANS, weight: 400, color: '#f3efe2', alpha }); }
  // Draws a scene over what is already there, at strength k.
  function fadeOver(c, k, scene) {
    if (k >= 1) return scene(c); if (k <= 0) return undefined;
    const layer = buffer(c.canvas), g = layer.getContext('2d'); g.setTransform(c.getTransform()); scene(g);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = k; c.drawImage(layer, 0, 0); return c.restore();
  }
  function buffer(like) { buffer.c ??= document.createElement('canvas'); if (buffer.c.width !== like.width || buffer.c.height !== like.height) { buffer.c.width = like.width; buffer.c.height = like.height; } else buffer.c.getContext('2d').clearRect(0, 0, 1e5, 1e5); return buffer.c; }
}
