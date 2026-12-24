// The map of the war: Europe on staff-map paper, with a pin for every mission. It moves to the chapter you look at.
import { LAND, LAKES, RIVERS } from './europe.js';
import { MAP } from './staffmap.js';
import { FONTS } from './theme.js';

// A cone laid over Europe (equidistant conic, true at 40 and 60 degrees north). One degree north is 17.45 units.
const D = Math.PI / 180, P1 = 40 * D, P2 = 60 * D, N = (Math.cos(P1) - Math.cos(P2)) / (P2 - P1), G = Math.cos(P1) / N + P1, R0 = G - 50 * D;
const project = (lon, lat) => { const r = G - lat * D, t = N * (lon - 19) * D; return [r * Math.sin(t) * 1000, (r * Math.cos(t) - R0) * 1000]; };

const SEA = '#a9c3c7', PALE = '#e6e5d2';
// Poland in 1939, clockwise from the coast west of Gdynia. Drawn by hand, good to about 10 km.
const POLAND = [[18, 54.83], [18.4, 54.75], [18.55, 54.42], [18.42, 54.33], [18.35, 54.18], [18.55, 54.06], [18.86, 54], [18.92, 53.85], [18.87, 53.72], [19.2, 53.52], [19.6, 53.32], [19.78, 53.14], [20.05, 53.28], [20.4, 53.2], [20.7, 53.18], [21.2, 53.37], [21.6, 53.48], [22.1, 53.56], [22.48, 53.72], [22.72, 54], [22.75, 54.35], [23, 54.38], [23.4, 54.15], [23.6, 53.94], [24, 53.98], [24.4, 54.25], [24.72, 54.5], [24.75, 54.9], [25.1, 55.15], [25.6, 55.32], [26.1, 55.5], [26.6, 55.68], [27.2, 55.8], [27.7, 55.8], [28.15, 55.6], [28, 55.2], [27.6, 54.8], [27.35, 54.4], [26.9, 54.15], [27.05, 53.85], [26.9, 53.5], [27.15, 53.1], [27.3, 52.75], [27.35, 52.4], [27.6, 52], [27.8, 51.55], [27.65, 51.1], [27.2, 50.75], [26.95, 50.4], [26.5, 50.05], [26.2, 49.75], [26.2, 49.3], [26.3, 48.9], [26.4, 48.52], [25.9, 48.6], [25.5, 48.5], [25.1, 48.1], [24.9, 47.75], [24.5, 47.97], [24, 48.3], [23.5, 48.6], [23, 49], [22.6, 49.1], [22, 49.25], [21.4, 49.42], [20.8, 49.36], [20.35, 49.4], [20.1, 49.2], [19.8, 49.2], [19.6, 49.45], [19.2, 49.42], [18.8, 49.52], [18.35, 49.75], [18.4, 49.95], [18.6, 50.2], [18.75, 50.42], [18.6, 50.7], [18.45, 51], [18.1, 51.1], [17.75, 51.2], [17.5, 51.5], [17, 51.58], [16.5, 51.8], [16.1, 52.1], [15.9, 52.35], [15.82, 52.62], [16.3, 52.85], [16.8, 53.05], [17.05, 53.35], [17.4, 53.6], [17.45, 53.95], [17.75, 54.3], [17.85, 54.65]];
const HILLS = [
  [6.5, 44.2, 7, 45.6, 9, 46.5, 11, 46.8, 13, 47.1, 15.2, 47.5], [8, 44.4, 10.5, 44.2, 12.5, 43.2, 13.6, 42.2, 14.6, 41.4, 15.8, 40.4, 16.3, 39.2], [17, 48.6, 18.8, 49.3, 20.2, 49.2, 22, 49.1, 24, 48.4, 25.2, 47.3, 25.8, 46, 25.2, 45.5, 23, 45.4],
  [14.5, 45.6, 16.5, 44.2, 18.5, 43.2, 20, 42.2, 21, 40.5, 21.8, 39], [23, 42.8, 25.5, 42.7, 27, 42.8], [-1.5, 43, 0.7, 42.7, 2.5, 42.5], [7, 59.6, 8.2, 61.4, 10.5, 63, 13, 65, 15.6, 67.2, 18, 68.4, 20, 69.2], [13, 50.6, 15.6, 50.8, 17, 50.2], [12.6, 50.2, 13.2, 49.1, 14.2, 48.7], [2.5, 45.4, 3.5, 44.4], [-5, 56.8, -4, 57.4, -3.4, 57], [-5.2, 35.2, -3.5, 35, -1, 35.2, 4, 36.4, 8, 36.4],
];
// Name, longitude, latitude, and the smallest scale at which it is still shown.
const TOWNS = [
  ['Warszawa', 21.01, 52.23, 0], ['Berlin', 13.4, 52.52, 0], ['Londyn', -0.12, 51.5, 0], ['Paryż', 2.35, 48.86, 0], ['Rzym', 12.5, 41.9, 0], ['Moskwa', 37.62, 55.75, 0], ['Oslo', 10.75, 59.91, 0], ['Sztokholm', 18.07, 59.33, 0], ['Kijów', 30.52, 50.45, 0], ['Ateny', 23.73, 37.98, 0], ['Budapeszt', 19.05, 47.5, 0], ['Leningrad', 30.3, 59.93, 0], ['Stalingrad', 44.5, 48.7, 0], ['Tobruk', 23.98, 32.08, 0],
  ['Wiedeń', 16.37, 48.21, 1], ['Praga', 14.42, 50.09, 1], ['Kraków', 19.94, 50.06, 1], ['Lwów', 24.03, 49.84, 1], ['Wilno', 25.28, 54.69, 1], ['Królewiec', 20.5, 54.71, 1], ['Mińsk', 27.56, 53.9, 1], ['Kopenhaga', 12.57, 55.68, 1], ['Neapol', 14.25, 40.85, 1], ['Bruksela', 4.35, 50.85, 1], ['Hamburg', 10, 53.55, 1], ['Bukareszt', 26.1, 44.43, 1],
  ['Gdańsk', 18.65, 54.35, 2], ['Poznań', 16.93, 52.41, 2], ['Łódź', 19.46, 51.76, 2], ['Wrocław', 17.03, 51.11, 2], ['Lublin', 22.57, 51.25, 2], ['Brześć', 23.7, 52.1, 2], ['Białystok', 23.16, 53.13, 2], ['Szczecin', 14.55, 53.43, 2], ['Katowice', 19.02, 50.26, 2], ['Grodno', 23.83, 53.68, 2], ['Toruń', 18.6, 53.01, 2], ['Caen', -0.36, 49.18, 2], ['Narwik', 17.43, 68.44, 2], ['Drezno', 13.74, 51.05, 2], ['Rouen', 1.1, 49.44, 2],
];
const SEAS = [['Morze Bałtyckie', 18.6, 56.6, 1], ['Morze Północne', 3.2, 56.4, 0], ['Morze Śródziemne', 17.5, 35, 0], ['Morze Norweskie', 4, 66.5, 0], ['Morze Czarne', 34, 43.4, 0], ['Adriatyk', 15.6, 42.9, 1]];

function decode(line) {
  const n = line.split(',').map(Number), pts = []; let x = 0, y = 0;
  for (let i = 0; i < n.length; i += 2) { x += n[i]; y += n[i + 1]; pts.push(project(x / 100, y / 100)); }
  return pts;
}
const trace = (path, pts, closed) => { pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); if (closed) path.closePath(); return path; };
const area = (text) => { const p = new Path2D(); for (const l of text.split('\n')) trace(p, decode(l), true); return p; };

function build() {
  const rivers = {};
  for (const l of RIVERS.split('\n')) { const [w, pts] = l.split(':'); trace(rivers[w] ||= new Path2D(), decode(pts)); }
  // Mountains as on old maps: short strokes that fall away from the ridge on both sides.
  const hills = new Path2D(); let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const h of HILLS) for (let i = 0; i + 3 < h.length; i += 2) {
    const [ax, ay] = project(h[i], h[i + 1]), [bx, by] = project(h[i + 2], h[i + 3]), len = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / len, ny = (bx - ax) / len;
    for (let d = 0; d < len; d += 0.85) for (const s of [-1, 1]) {
      const t = d / len, sway = Math.sin(d / 7 + i) * 2, off = 0.5 + rnd() * 5.5, l = 1.2 + rnd() * 2.2, lean = (rnd() - 0.5) * 0.9, x = ax + (bx - ax) * t + nx * sway, y = ay + (by - ay) * t + ny * sway;
      const ux = nx * s + (bx - ax) / len * lean, uy = ny * s + (by - ay) / len * lean;
      hills.moveTo(x + nx * s * off, y + ny * s * off); hills.lineTo(x + nx * s * off + ux * l, y + ny * s * off + uy * l);
    }
  }
  const grid = new Path2D();
  for (let lon = -40; lon <= 140; lon += 5) trace(grid, Array.from({ length: 35 }, (_, i) => project(lon, 12 + i * 2)));
  for (let lat = 15; lat <= 80; lat += 5) trace(grid, Array.from({ length: 91 }, (_, i) => project(-40 + i * 2, lat)));
  return { land: area(LAND), lakes: area(LAKES), rivers, hills, grid, poland: trace(new Path2D(), POLAND.map((p) => project(...p)), true) };
}

export function createWarMap() {
  const root = document.createElement('div'), canvas = document.createElement('canvas'), pins = document.createElement('div');
  root.className = 'ui-map w-map'; pins.className = 'w-pins'; canvas.setAttribute('aria-hidden', 'true'); root.append(canvas, pins);
  const c = canvas.getContext('2d');
  let geo = null, view = null, goal = null, spots = [], from = null, t0 = 0, frame = 0, route = [], blocked = [];

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = root.clientWidth, H = root.clientHeight; if (!W || !view) return;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    geo ||= build();
    const { k, x: vx, y: vy } = view, at = ([x, y]) => [(x - vx) * k + W / 2, (y - vy) * k + H / 2], size = Math.max(0.72, Math.min(1.1, H / 810));
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.setLineDash([]); c.globalAlpha = 1; c.lineJoin = c.lineCap = 'round';
    c.fillStyle = SEA; c.fillRect(0, 0, W, H);
    c.setTransform(dpr * k, 0, 0, dpr * k, dpr * (W / 2 - vx * k), dpr * (H / 2 - vy * k));
    const stroke = (path, color, width, alpha = 1) => { c.strokeStyle = color; c.lineWidth = width / k; c.globalAlpha = alpha; c.stroke(path); c.globalAlpha = 1; };
    // Water lines that follow the coast
    for (const w of [38, 23, 11]) { stroke(geo.land, MAP.water, w + 1.6, 0.75); stroke(geo.land, SEA, w); }
    c.fillStyle = MAP.paper; c.fill(geo.land);
    c.save(); c.clip(geo.land);
    c.fillStyle = PALE; c.fill(geo.poland);
    c.save(); c.clip(geo.poland); stroke(geo.poland, MAP.own, 15, 0.16); c.restore();
    stroke(geo.hills, MAP.contour, 0.9, 0.7);
    c.setLineDash([9 / k, 4 / k, 1.5 / k, 4 / k]); stroke(geo.poland, MAP.ink, 1.5, 0.85); c.setLineDash([]);
    c.restore();
    for (const w in geo.rivers) stroke(geo.rivers[w], MAP.water, w * (k > 2 ? 0.95 : 0.6));
    c.fillStyle = SEA; c.fill(geo.lakes); stroke(geo.lakes, MAP.water, 0.9);
    stroke(geo.land, MAP.ink, 1.3); stroke(geo.grid, MAP.ink, 0.7, 0.2);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    // The way through the war, in blue pencil: solid as far as you have come
    for (const { a, b, done } of route) {
      const [ax, ay] = at(a), [bx, by] = at(b), len = Math.hypot(bx - ax, by - ay); if (len < 40) continue;
      const bow = Math.min(46, len * 0.14), mx = (ax + bx) / 2 + ((by - ay) / len) * bow, my = (ay + by) / 2 - ((bx - ax) / len) * bow, cut = 20 / len;
      const q = (t) => [(1 - t) ** 2 * ax + 2 * (1 - t) * t * mx + t * t * bx, (1 - t) ** 2 * ay + 2 * (1 - t) * t * my + t * t * by];
      c.beginPath(); for (let i = 0; i <= 30; i++) c.lineTo(...q(cut + (1 - 2 * cut) * (i / 30)));
      c.strokeStyle = MAP.own; c.lineWidth = 4 * size; c.globalAlpha = done ? 0.85 : 0.5; c.setLineDash(done ? [] : [2, 10 * size]); c.stroke(); c.setLineDash([]);
      const [ex, ey] = q(1 - cut), [fx, fy] = q(1 - cut - 0.05), dir = Math.atan2(ey - fy, ex - fx), l = 13 * size;
      c.beginPath(); c.moveTo(ex - Math.cos(dir - 0.5) * l, ey - Math.sin(dir - 0.5) * l); c.lineTo(ex, ey); c.lineTo(ex - Math.cos(dir + 0.5) * l, ey - Math.sin(dir + 0.5) * l); c.stroke(); c.globalAlpha = 1;
    }

    // Pins first, then the names of towns where there is room for them
    const taken = [...blocked];
    for (const s of spots) {
      const [x, y] = at(s.p); s.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      if (s.main) taken.push(s.left ? [x - s.wide, y - 20, x + 20, y + 20] : [x - 20, y - 20, x + s.wide, y + 20]);
    }
    const level = k > 2.6 ? 2 : k > 1.15 ? 1 : 0, free = (r) => !taken.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]);
    c.lineJoin = 'round'; c.textBaseline = 'middle'; c.textAlign = 'left';
    for (const [name, lon, lat, min] of TOWNS) {
      if (min > level) continue;
      const [x, y] = at(project(lon, lat)), px = (min ? 14 : 17) * size; if (x < -50 || y < 0 || x > W || y > H) continue;
      c.font = `500 ${px}px ${FONTS.title}`; const box = [x - 5, y - px / 2, x + 9 + c.measureText(name).width, y + px / 2]; if (!free(box)) continue;
      taken.push(box); c.fillStyle = MAP.ink; c.beginPath(); c.arc(x, y, min ? 2.4 : 3.4, 0, 7); c.fill();
      c.strokeStyle = MAP.paper; c.lineWidth = 3.5; c.strokeText(name, x + 8, y); c.fillText(name, x + 8, y);
    }
    c.textAlign = 'center'; c.fillStyle = '#4d7480';
    for (const [name, lon, lat, min] of SEAS) {
      if (min > level) continue;
      const [x, y] = at(project(lon, lat)); c.font = `italic 500 ${20 * size}px ${FONTS.title}`; const w = c.measureText(name).width / 2; if (free([x - w, y - 12, x + w, y + 12])) c.fillText(name, x, y);
    }
  }
  function tick(now) {
    frame = 0; const t = Math.min(1, (now - t0) / 750), e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    if (!from || !goal) return;
    view = { k: from.k * (goal.k / from.k) ** e, x: from.x + (goal.x - from.x) * e, y: from.y + (goal.y - from.y) * e }; draw();
    if (t < 1) frame = requestAnimationFrame(tick);
  }
  // list: [{ at: [lat, lon], el, main, done }] in story order. free: the part of the screen that no card covers, in pixels.
  let last = null;
  function show(list, free, cards = []) {
    last = [list, free, cards]; blocked = cards; const W = root.clientWidth, H = root.clientHeight; if (!W) return;
    const main = list.filter((s) => s.main && s.at), all = list.filter((s) => s.at);
    pins.replaceChildren(...all.map((s) => s.el));
    spots = all.map((s) => ({ ...s, p: project(s.at[1], s.at[0]), left: false, wide: s.main ? s.el.offsetWidth : 0 }));
    const p = spots.filter((s) => s.main).map((s) => s.p); if (!p.length) return;
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)], label = Math.max(60, ...spots.map((s) => s.wide));
    const w = free.right - free.left, h = free.bottom - free.top;
    const room = w - label - 50, k = Math.min(Math.max(130, room) / 75, Math.max(80, room) / Math.max(1, hi[0] - lo[0]), (h - 90) / Math.max(75, hi[1] - lo[1]), Math.min(w, h) / 120);
    goal = { k, x: (lo[0] + hi[0]) / 2 + (W / 2 - (free.left + free.right) / 2 + (label - 30) / 2) / k, y: (lo[1] + hi[1]) / 2 + (H / 2 - (free.top + free.bottom) / 2) / k };
    // A name goes to the left when it would run into another pin.
    const px = (s) => [(s.p[0] - goal.x) * k, (s.p[1] - goal.y) * k], mains = spots.filter((s) => s.main);
    for (const s of mains) { const [x, y] = px(s); s.left = mains.some((o) => { const [a, b] = px(o); return o !== s && a > x && a - 22 < x + s.wide && Math.abs(b - y) < 34; }); s.el.classList.toggle('left', s.left); s.el.style.setProperty('--w', `${s.wide}px`); }
    route = main.slice(1).map((s, i) => ({ a: project(main[i].at[1], main[i].at[0]), b: project(s.at[1], s.at[0]), done: main[i].done }));
    cancelAnimationFrame(frame);
    if (!view || matchMedia('(prefers-reduced-motion:reduce)').matches) { view = { ...goal }; from = null; draw(); } else { from = { ...view }; t0 = performance.now(); frame = requestAnimationFrame(tick); }
  }
  document.fonts?.load(`500 17px ${FONTS.title}`, 'Łódź').then(() => { if (view) draw(); }, () => {});
  return { root, show, redraw: draw, still: () => { view = null; if (last) show(...last); } };
}
