// Ankenes near Narvik, 28 and 29 May 1940, compressed to 300 x 300 m. The Poles come from the snowy ridge at +Z, the fjord is at -Z.
// Outposts on the snow first, then Hill 295, the birches on the slope below it, the church of Ankenes, and the pier of Nyborg opposite Narvik.
import { fbm, noise, smooth, clamp, rng, segDist } from '../util.js';
import { dress, surfaces } from './ankenes-dress.js';

export const NAME = 'Ankenes, May 1940';
export const SIGNS = ['ANKENES', 'NARVIK'];
export const HALF = 150;
export const NORTH = [0.2, -0.98];
export const WATER = -0.9;
export const SURFACES = surfaces;
export const GROUND = 'snow';
export const LOOK = { poland: 'highland' };

// Three in the morning, and the sun does not set in May: low gold light from the north-east, blue shadows on the snow.
export const MOOD = {
  sun: [0.8, 0.27, -0.34], haze: 0xb9bccb, fog: 0.0030, sunColor: 0xffd2a0, sunLight: 4.3, sky: 0x9fb2dc, ground: 0x8b90a4, skyLight: 1.05, reflect: 0.9,
  tint: [0.96, 1, 1.1], smoke: 0.08, photo: 'sky', mist: [0.007, -1, 7], glow: 0.5, wet: 0.2, columns: 1, rays: 0.6, exposure: 0.98, cloudShadow: 0.15,
  motes: { count: 160, colour: 0xf4efe6, bright: 1.2, size: 0.013, wind: 0.5, fall: 0.12, shine: 1 }, birds: { count: 12, colour: 0xe9ecee, high: 20, size: 0.8 },
};

export const OBJECTIVES = [
  { id: 'saddle', name: 'The snow saddle', x: 6, z: 86, radius: 13 },
  { id: 'hill295', name: 'Hill 295', x: -28, z: 42, radius: 13 },
  { id: 'birches', name: 'The birch slope', x: 28, z: 2, radius: 13 },
  { id: 'ankenes', name: 'Ankenes church', x: -14, z: -44, radius: 13 },
  { id: 'nyborg', name: 'Nyborg pier', x: 12, z: -92, radius: 13 },
];

// A path from the ridge down to the village, and the coast road along the fjord.
const PATH = [[20, 225], [20, 150], [10, 112], [8, 84], [18, 62], [6, 40], [16, 18], [26, 0], [10, -20], [4, -44], [6, -66]];
const COAST = [[-225, -74], [-150, -72], [-90, -66], [-40, -68], [6, -66], [50, -72], [96, -66], [150, -72], [225, -72]];
export const ROADS = [
  { w: 0.9, pts: PATH }, { w: 1.7, pts: COAST }, { w: 1.3, pts: [[6, -66], [12, -84], [12, -101]] }, { w: 1.0, pts: [[4, -44], [-26, -40], [-52, -46], [-66, -66]] }, { w: 1.0, pts: [[4, -44], [40, -42], [60, -50], [70, -68]] },
  { w: 0.8, pts: [[6, 40], [-14, 46], [-26, 42]] },
];
export const EMBANKMENT = null, WINDMILL = null, TRAIN = [], ORCHARD = [];

export const TRENCH_SLOPE = 0.8;
export const TRENCHES = [
  { r: [-18, 80, -4, 83], d: 1 }, { r: [18, 78, 32, 81], d: 1 }, { r: [-56, 76, -44, 79], d: 0.9 }, { r: [50, 74, 62, 77], d: 0.9 },
  { r: [-44, 46, -34, 49], d: 0.9 }, { r: [-24, 47, -12, 50], d: 0.9 }, { r: [-42, 32, -39, 42], d: 0.9 },
  { r: [14, 9, 24, 12], d: 0.9 }, { r: [34, 8, 46, 11], d: 0.9 }, { r: [0, -4, 12, -1], d: 0.9 },
  { r: [-34, -28, -20, -25], d: 1 }, { r: [12, -34, 26, -31], d: 1 }, { r: [-24, -81, -10, -78], d: 1 }, { r: [26, -82, 40, -79], d: 1 },
];
export const CRATERS = [
  [-6, 98, 2.8, .8], [18, 96, 3, .8], [-30, 94, 2.6, .7], [44, 88, 2.8, .7], [-2, 72, 2.6, .7], [32, 68, 2.8, .7], [-20, 64, 3, .8], [-44, 62, 2.6, .7], [66, 90, 3, .8], [-70, 88, 2.8, .7],
  [-20, 34, 2.4, .6], [-38, 54, 2.6, .7], [-8, 30, 2.8, .7], [34, 40, 3, .8], [56, 32, 2.8, .7], [22, 24, 2.6, .7], [-58, 26, 3, .8], [44, -8, 2.8, .8], [16, -12, 2.6, .7], [-16, 4, 3, .8], [-40, -2, 2.8, .7],
  [30, -22, 2.8, .7], [-6, -30, 2.6, .7], [-36, -52, 2.6, .7], [18, -54, 2.8, .8], [-2, -58, 2.4, .6], [44, -58, 2.8, .7], [-54, -78, 2.8, .7], [0, -80, 2.6, .6], [28, -92, 2.4, .5], [-10, -92, 2.4, .5], [56, -82, 2.8, .7],
];

// Wooden houses in the colours of the north.
const red = 0xa14a37, white = 0xefebe0, ochre = 0xc69a4e, grey = 0x9a958b;
const house = (id, r, color, doors, part) => ({ id, r, wall: 'board', color, roof: 'slate', doors, part });
const LEVEL = { village: 5.2, shore: 1.5 };
const on = (y, list) => list.map((b) => ({ ...b, y }));
export const BUILDINGS = [
  ...on(LEVEL.village, [
    { id: 'church', r: [-26, -56, -17, -41], wall: 'board', color: white, roof: 'slate', h: 4.6, chapel: true, doors: [['S', -21.5], ['N', -21.5], ['E', -52.5]] },
    house('parsonage', [14, -52, 26, -44], ochre, [['S', 17.5], ['N', 22.5]], 20),
    { id: 'barn-village', r: [30, -40, 40, -29], wall: 'plank', color: red, roof: 'slate', h: 3.6, barn: true, doors: [['S', 35.5, 3], ['N', 35.5, 3], ['W', -34.5]] },
  ]),
  ...on(4.2, [house('farm-west', [-64, -44, -53, -36], white, [['S', -60.5], ['N', -56.5]], -58), { id: 'barn-west', r: [-86, -48, -76, -37], wall: 'plank', color: red, roof: 'slate', h: 3.6, barn: true, doors: [['S', -80.5, 3], ['N', -80.5, 3], ['E', -42.5]] }, house('farm-east', [72, -52, 83, -44], ochre, [['S', 75.5], ['N', 79.5]], 77)]),
  ...on(LEVEL.shore, [
    house('shop', [-14, -88, -2, -80], white, [['S', -10.5], ['N', -5.5]], -8),
    house('quay-house', [24, -98, 35, -90], ochre, [['S', 27.5], ['W', -94.5]], 29),
    { id: 'boathouse', r: [-32, -103, -23, -91], wall: 'plank', color: red, roof: 'slate', h: 3.4, barn: true, store: true, doors: [['S', -27.5, 3], ['N', -27.5, 3], ['E', -96.5]] },
    { id: 'net-loft', r: [44, -104, 54, -92], wall: 'plank', color: 0x8f4433, roof: 'slate', h: 3.4, barn: true, store: true, doors: [['S', 49.5, 3], ['N', 49.5, 3], ['W', -98.5]] },
    { id: 'burnt-house', r: [-52, -92, -42, -84], wall: 'brick', color: 0xa9a29a, ruin: true, doors: [['S', -46.5], ['N', -47.5]] },
    house('house-far', [84, -92, 95, -84], white, [['S', 87.5], ['N', 91.5]], 89),
  ]),
  { id: 'hut', r: [-68, 44, -61, 51], wall: 'log', color: 0x7a6852, roof: 'slate', y: 20, doors: [['S', -64.5], ['E', 47.5]] },
];

const S = (kind, list) => list.map((r) => [kind, ...r]);
export const WALLS = [
  ...S('sandbag', [[4, 80, 8, 80], [-22, 84, -22, 87], [34, 83, 34, 86], [-31, 36, -26, 36], [-20, 38, -20, 42], [-36, 50, -32, 50], [22, 5, 26, 5], [36, -2, 36, 2], [6, 6, 10, 6],
    [-14, -30, -10, -30], [-8, -40, -4, -40], [8, -48, 8, -44], [28, -46, 32, -46], [2, -76, 6, -76], [18, -76, 22, -76], [6, -90, 6, -86], [17, -96, 17, -92], [-20, -90, -16, -90]]),
  ...S('stone', [[-6, 90, 2, 90], [14, 91, 22, 91], [-36, 88, -28, 88], [40, 84, 48, 84], [-52, 40, -52, 48], [2, 50, 8, 50], [40, 28, 50, 28], [-10, 14, -2, 14], [50, 6, 60, 6], [-34, 12, -24, 12], [-2, 28, -2, 34], [60, -14, 70, -14], [-60, -8, -50, -8]]),
  ...S('fence', [[-40, -34, -40, -26], [-52, -58, -36, -58], [10, -58, 24, -58], [44, -46, 44, -36], [62, -40, 62, -32], [-72, -52, -72, -38], [66, -78, 78, -78], [-70, -80, -58, -80], [84, -58, 96, -58]]),
];
export const PROPS = [
  ['crates', -14, 77, 0], ['crates', 24, 75, 0], ['crates', -34, 40, 0], ['crates', -18, 34, 0], ['crates', 30, 12, 1], ['crates', 38, -6, 0], ['crates', -30, -31, 0], ['crates', 20, -37, 0], ['crates', 0, -90, 0], ['crates', 20, -86, 1], ['crates', 38, -88, 0], ['crates', 22, 132, 0], ['crates', 12, 136, 1], ['crates', -22, 128, 0],
  ['logs', 48, -26, 0], ['logs', -46, -30, 1], ['logs', 62, -64, 0], ['logs', -12, -72, 1], ['logs', 58, 14, 1], ['wagon', 22, -62, 1], ['wagon', -34, -72, 0], ['wagon', 50, -80, 1], ['well', 4, -52, 0], ['well', -50, -34, 0],
];
export const VEHICLES = [];

const kinds = (kind, list) => list.map(([x, z, s = 1]) => [kind, x, z, s]);
export const TREES = [
  // Down by the water the birches already have leaves. Higher up they are bare, see ankenes-dress.js.
  ...kinds('birch', [[-38, -40, .7], [-4, -62, .75], [30, -56, .7], [56, -38, .65], [-70, -56, .75], [-94, -56, .7], [100, -50, .75], [66, -86, .7], [-62, -88, .75], [-86, -84, .7], [108, -84, .7], [-110, -46, .7], [118, -44, .65], [-34, -78, .7], [10, -34, .6]]),
];
export const WOODS = [];
export const FRINGE = () => null;

// Streams of melted snow have cut deep beds on both wings: deep enough to hide a standing man. [points, half width, depth]
export const GULLIES = [
  [[[-86, 104], [-84, 72], [-76, 42], [-82, 12], [-62, -8], [-48, -20]], 5.2, 2.6],
  [[[80, 104], [74, 70], [82, 42], [66, 16], [72, -12], [56, -28]], 5.2, 2.6],
];
export const PLANTS = [
  { kind: 'fern', r: [-60, -30, -48, -14], density: 0.3 }, { kind: 'fern', r: [44, -40, 58, -28], density: 0.3 },
  { kind: 'bush', r: [-100, -60, -86, -48], density: 0.12 }, { kind: 'bush', r: [98, -62, 112, -48], density: 0.12 },
];
export const SIGNPOST = [9.5, -62];

const row = (z, xs) => xs.map((x) => [x, z]);
const along = (n, ts) => ts.map((t) => { const p = GULLIES[n][0], i = Math.min(p.length - 2, Math.floor(t)), k = t - i; return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k].map((v) => Math.round(v * 2) / 2); });
const BASE = [...row(124, [-30, -18, -8, 2, 28, 38, 48]), ...row(134, [-36, -24, -12, 0, 30, 40, 50])];
const REAR = [...row(-97, [-14, -6, 2, 20, 39]), ...row(-86, [-36, -20, 14.5, 44, 60]), [-58, -92], [70, -94], [38, -100]];
export const SPAWNS = { poland: BASE, germany: [...row(26, [-46, -34, -22, -10]), ...row(18, [-40, -26, 0, 36]), [6, 34], [30, 32], ...along(0, [2.4, 2.8]), ...along(1, [2.2, 2.6])] };
export const PHASE_SPAWNS = {
  saddle: SPAWNS,
  hill295: { poland: [...row(98, [-36, -20, -12, 2, 26, 50]), ...row(106, [-28, -14, 0, 22, 34]), ...along(0, [0.2, 0.6, 1]), ...along(1, [0.2, 0.6])], germany: [...row(-6, [-44, -30, -10]), ...row(-14, [-36, -22, 4, 24]), [16, 2], ...along(0, [3, 3.4]), [46, 18]] },
  birches: { poland: [...row(58, [-8, 2, 26, 38, 48]), ...row(66, [-32, -12, 10, 24, 54]), ...along(0, [1.2, 1.6, 2]), ...along(1, [1.1, 1.5, 2])], germany: [...row(-36, [-34, -10, 6, 24]), ...row(-60, [-44, -14, 14, 36]), [48, -44], [58, -54], [-46, -48]] },
  ankenes: { poland: [...row(8, [-44, -30, -18, 2]), ...row(14, [-50, -20, 10, 30]), [50, -4], [54, 0], ...along(0, [3, 3.5]), ...along(1, [3, 3.6])], germany: [...row(-86, [-36, -20, 14.5, 44]), ...row(-76, [-28, -6, 12, 34]), [-60, -86], [62, -90]] },
  nyborg: { poland: [...row(-38, [-44, -6, 8, 26]), ...row(-32, [-38, -14, 4, 46]), ...along(0, [4.4, 4.8]), ...along(1, [4.3, 4.7]), [52, -46], [-48, -52]], germany: REAR },
};
// Closed to everyone: the fjord.
export const BLOCKS = [[-154, -154, 154, -108.5]];

export const PIER = { x: 12, from: -100, to: -128, y: 0.35, w: 1.9 };
export const SCENE = {
  hideSpawns: true, raiseFlag: true,
  start: { poland: [8, 128] },
  endings: [[14, -86], [2, 60], [18, -20], [-4, -70]],
  // Narvik on the other side of the fjord, and the burnt house
  fires: [[-46, 2.2, -88, 1.5], [-70, 5, -204, 3], [24, 5, -208, 2.4], [96, 5, -206, 2.8]],
};
export const SHEET = { paper: '#e6eaea', contour: '#8a93a6', sea: '#9fbccb', words: [['Wzgórze 295', -28, 42, 24], ['Przełęcz', 6, 86, 19], ['Brzozy', 28, 2, 17], ['Ankenes', -8, -38, 24], ['Nyborg', 18, -84, 24], ['Fiord', -96, -126, 26], ['do Narwiku', 44, -134, 18]] };

const boxDist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
const PADS = BUILDINGS.map((b) => ({ r: b.r, y: b.y, reach: 8 }));
const lineDist = (pts, x, z) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return d; };
function gully(x, z) {
  let y = 0;
  for (const [pts, w, depth] of GULLIES) {
    if (Math.abs(x - pts[2][0]) > 42) continue; const d = lineDist(pts, x, z); if (d > w) continue;
    const a = pts[0], b = pts.at(-1), end = Math.min(Math.hypot(x - a[0], z - a[1]), Math.hypot(x - b[0], z - b[1])); y = Math.max(y, depth * smooth(w, 1.4, d) * smooth(-2, 9, end));
  }
  return y;
}
// From the ridge down to the fjord: [z, height].
const LINE = [[225, 46], [150, 31], [124, 26.5], [104, 26], [86, 24], [68, 21.5], [50, 20], [30, 18.5], [2, 14.5], [-18, 9], [-32, 6], [-56, 5], [-68, 3], [-82, 1.6], [-100, 1.2], [-106, -0.5], [-112, -2.6], [-128, -5], [-184, -5], [-196, 0.5], [-206, 2.6], [-225, 7]];
function line(z) { let i = 1; while (i < LINE.length - 1 && LINE[i][0] > z) i++; const [a, p] = LINE[i - 1], [b, q] = LINE[i], t = clamp((a - z) / (a - b), 0, 1); return p + (q - p) * t; }
export const LAND = {
  height(x, z) {
    let near = 99, pad = null; for (const p of PADS) { const d = boxDist(p.r, x, z) / p.reach; if (d < near) { near = d; pad = p; } }
    const wide = Math.abs(x), land = smooth(-98, -84, z), high = smooth(-24, 10, z);
    let y = (line(z + 3) + line(z - 3)) / 2; if (z < -110) return y;
    y += 8.5 * smooth(29, 5, Math.hypot(x + 28, z - 41)); // Hill 295
    y -= 2.6 * smooth(26, 8, Math.hypot(x - 6, (z - 88) * 0.8)); // the saddle between two shoulders
    y += 5 * smooth(70, 140, wide) * high;
    // Drifts and hummocks, and ledges of rock that break off on one side
    const rough = smooth(0.1, 1, near) * land, ledge = fbm(x / 14 + 24, z / 9 + 10, 0, 3) * 5;
    y += rough * ((fbm(x / 20 + 31, z / 20 + 13) - 0.5) * (1.6 + 2.6 * high) + (Math.floor(ledge) + smooth(0.55, 1, ledge - Math.floor(ledge)) - ledge) * (0.35 + 1.15 * high));
    y -= gully(x, z) * smooth(0.2, 1, near);
    if (pad && near < 1) y = pad.y + (y - pad.y) * smooth(0.12, 1, near);
    const out = Math.max(wide - HALF, 0); if (out > 0 && z > -90) y += out * 0.16 * high;
    return y;
  },
  cover(x, z, dirt, burnt, n2) {
    // Snow lies deep on the heights, in patches on the slope, and is gone by the water, where last year's grass shows.
    const n = fbm(x / 17 + 60, z / 17 + 5, 0, 3), y = LAND.height(x, z), beach = smooth(-94, -101, z + (n2 - 0.5) * 3);
    let snow = clamp(smooth(3, 21, y) * 1.25 + (n - 0.5) * 2.1 - 0.12, 0, 1); snow *= smooth(0.95, 0.35, dirt) * (1 - 0.95 * burnt) * smooth(-70, -52, z);
    for (const p of PADS) if (boxDist(p.r, x, z) < 1.2) snow = 0;
    return [clamp(Math.max(dirt * (z > 60 ? 0.8 : 1), beach * 0.9, 0.55 * smooth(0.55, 0.75, noise(x / 5, z / 5) + 0.1 * n2) * (1 - snow)), 0, 1), 0, burnt * 0.75, snow, 0];
  },
};
export const DRESS = (B, ground, kit) => dress(B, ground, { ...kit, rng: rng(1940), roads: ROADS, trenches: TRENCHES, buildings: BUILDINGS, walls: WALLS, props: PROPS, trees: TREES, zones: OBJECTIVES, pier: PIER, starts: [SPAWNS, ...Object.values(PHASE_SPAWNS)].flatMap((s) => [...s.poland, ...s.germany]), endings: SCENE.endings, first: SCENE.start.poland });
