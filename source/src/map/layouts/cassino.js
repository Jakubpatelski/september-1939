// Monte Cassino, 11 to 18 May 1944, compressed to 300 x 300 m. The Poles attack from +Z, the Germans hold the mountain up to the abbey at -Z.
// Phantom Ridge crosses the map first. Behind it stand Hill 593 with its ruined fort on the left, and Albaneta Farm on the right.
// Then come old olive terraces and the abbey on its own height, bombed to a shell of walls in February 1944.
import { fbm, noise, smooth, clamp, rng, segDist } from '../util.js';
import { dress, surfaces } from './cassino-dress.js';

export const NAME = 'Monte Cassino, May 1944';
export const SIGNS = ['ALBANETA', 'CASSINO 6 km'];
export const HALF = 150;
export const NORTH = [0.35, 0.94];
export const SURFACES = surfaces;
export const STONY = true;
export const LOOK = { poland: 'west' };

// A bright, hazy morning in the Italian spring, with dust and smoke of the guns over white stone.
export const MOOD = {
  sun: [0.52, 0.62, 0.42], haze: 0xc3ccd2, fog: 0.0036, sunColor: 0xfff1d8, sunLight: 5.2, sky: 0xaec6e4, ground: 0x9a9280, skyLight: 1.05, reflect: 0.9,
  tint: [0.92, 1, 1.1], smoke: 0.12, photo: 'sky', mist: [0.005, 4, 12], glow: 0.35, wet: 0, columns: 0.6, rays: 0.5, exposure: 1.02, cloudShadow: 0.35,
  motes: { count: 220, colour: 0xe9e2d0, bright: 1.2, size: 0.013, wind: 0.5, fall: 0.03, shine: 1 }, birds: null,
  night: { until: 2, flares: { every: [7, 18] } }, // the attack began in the night; it gets light once two places are taken
};

export const OBJECTIVES = [
  { id: 'phantom', name: 'Phantom Ridge', x: 4, z: 84, radius: 13 },
  { id: 'hill593', name: 'Hill 593', x: -30, z: 40, radius: 13 },
  { id: 'albaneta', name: 'Albaneta Farm', x: 34, z: 2, radius: 13 },
  { id: 'terraces', name: 'The olive terraces', x: -6, z: -42, radius: 13 },
  { id: 'abbey', name: 'The abbey', x: 0, z: -92, radius: 14 },
];

// A mule track over the ridge, and the lane from the farm up to the abbey gate.
const TRACK = [[30, 225], [30, 150], [22, 120], [32, 96], [26, 78], [10, 60], [14, 34], [20, 16], [18, -10], [30, -30], [24, -52], [10, -64], [10, -76]];
export const ROADS = [
  { w: 1.5, pts: TRACK }, { w: 1.0, pts: [[10, 60], [-10, 52], [-20, 42]] }, { w: 1.0, pts: [[-30, 28], [-34, 8], [-20, -14], [-6, -34], [-10, -58], [-10, -74]] },
  { w: 1.2, pts: [[20, 16], [52, 14], [90, 4], [150, 10], [225, 10]] },
];
export const EMBANKMENT = null, WINDMILL = null, TRAIN = [], ORCHARD = [];

// Nobody can dig deep in this rock: shallow scrapes behind heaped stones.
export const TRENCH_SLOPE = 0.8;
export const TRENCHES = [
  { r: [-20, 80, -8, 83], d: 0.8 }, { r: [12, 78, 24, 81], d: 0.8 }, { r: [-58, 74, -46, 77], d: 0.8 }, { r: [46, 76, 58, 79], d: 0.8 },
  { r: [-48, 38, -45, 50], d: 0.8 }, { r: [-14, 34, -11, 46], d: 0.8 },
  { r: [44, 14, 56, 17], d: 0.8 }, { r: [6, 4, 18, 7], d: 0.8 },
  { r: [-40, -36, -28, -33], d: 0.8 }, { r: [8, -44, 20, -41], d: 0.8 },
];
export const CRATERS = [
  [-6, 98, 2.8, .8], [14, 92, 3, .9], [-28, 94, 2.6, .7], [40, 88, 3, .8], [-2, 76, 2.6, .7], [-40, 82, 2.8, .7], [62, 90, 3, .8], [-70, 86, 2.8, .7], [2, 66, 3, .9], [30, 66, 2.6, .7], [-18, 62, 3, .9], [-44, 60, 2.6, .7],
  [-24, 54, 2.6, .7], [-40, 30, 2.8, .7], [-6, 28, 3, .9], [6, 48, 2.6, .7], [34, 46, 3, .8], [58, 38, 2.8, .7], [-64, 34, 3, .8], [20, 26, 2.6, .7], [48, -6, 2.8, .8], [26, -14, 3, .9], [8, -8, 2.6, .7], [-24, -4, 3, .9], [-46, 6, 2.6, .7],
  [60, -20, 3, .8], [-12, -24, 2.8, .8], [14, -30, 2.6, .7], [-36, -46, 2.8, .7], [-2, -52, 3, .8], [34, -46, 2.8, .7], [-20, -62, 2.8, .8], [18, -64, 3, .8], [-54, -64, 3, .8], [56, -62, 3, .8], [-4, -80, 2.6, .6], [16, -100, 2.6, .6], [-20, -104, 2.4, .6], [-80, 10, 3, .8], [86, 30, 3, .8],
];

// Heaps of fallen masonry in and around the abbey and the fort: x, z, half-width, half-depth, height. They are ground, so everyone can climb them.
export const MOUNDS = [
  [-22, -69, 7, 6, 2.6], [22, -70, 6, 5, 2.2], [-44, -92, 5, 9, 2.4], [44, -86, 5, 8, 2.2], [-24, -84, 7, 5, 2.2], [24, -96, 7, 6, 2.6], [-12, -110, 8, 5, 2.3], [12, -84, 4, 3, 1.1], [-30, -104, 5, 5, 1.8], [30, -76, 5, 4, 1.7], [4, -121, 7, 5, 2.4],
  [-38, 42, 3.5, 3, 1.2], [-24, 34, 3, 3, 1], [40, 6, 3, 2.6, 0.9], [27, -3, 2.6, 2.6, 0.8],
];

export const ABBEY = { r: [-42, -120, 42, -70], y: 21 };
export const FORT = { r: [-40, 30, -20, 48], y: 17 };
const farm = 9.5;
export const BUILDINGS = [
  { id: 'albaneta', r: [26, -8, 38, 1], wall: 'plaster', color: 0xc9bfa9, ruin: true, y: farm, doors: [['S', 30.5], ['N', 33.5], ['E', -3.5], ['W', -4.5]] },
  { id: 'albaneta-barn', r: [43, 0, 53, 9], wall: 'plaster', color: 0xbdb29c, ruin: true, y: farm, doors: [['W', 4.5], ['E', 5.5], ['S', 48.5], ['N', 47.5]] },
  { id: 'chapel', r: [-74, -18, -64, -8], wall: 'plaster', color: 0xc6bca8, ruin: true, y: 9, doors: [['S', -69.5], ['N', -68.5], ['E', -12.5]] },
  { id: 'hut', r: [72, -44, 82, -36], wall: 'plaster', color: 0xc0b6a2, ruin: true, y: 10, doors: [['S', 77.5], ['N', 76.5], ['W', -40.5]] },
  // The wings of the abbey, for the maps. Its walls are built in cassino-dress.js.
  { id: 'abbey-front', r: [-42, -78, 42, -70], own: true, y: 21 }, { id: 'abbey-back', r: [-42, -120, 42, -112], own: true, y: 21 }, { id: 'abbey-west', r: [-42, -112, -34, -78], own: true, y: 21 }, { id: 'abbey-east', r: [34, -112, 42, -78], own: true, y: 21 },
];

const S = (kind, list) => list.map((r) => [kind, ...r]);
export const WALLS = [
  // Dry stone: along the ridge, round the farm, and holding up the terraces
  ...S('stone', [[-8, 88, 0, 88], [10, 89, 16, 89], [-34, 87, -26, 87], [34, 85, 42, 85], [-74, 82, -66, 82], [64, 82, 72, 82], [-4, 74, 2, 74], [40, 60, 40, 68], [0, 52, 0, 58], [-56, 48, -56, 56],
    [20, 9, 28, 9], [40, 14, 40, 20], [20, -12, 20, -4], [56, -6, 56, 4], [6, 18, 12, 18], [62, 22, 74, 22], [-14, 14, -6, 14], [-52, 12, -42, 12], [-2, 2, -2, 8]]),
  ...S('stone', [[-52, -28, -36, -28], [-28, -28, -14, -28], [-2, -28, 12, -28], [40, -28, 54, -28], [-60, -38, -44, -38], [-24, -38, -12, -38], [-2, -38, 16, -38], [38, -38, 56, -38], [-50, -48, -34, -48], [-22, -48, -14, -48], [-4, -48, 14, -48], [34, -48, 50, -48], [-62, -58, -46, -58], [-34, -58, -16, -58], [-2, -58, 4, -58], [32, -58, 48, -58]]),
  // German machine gun posts
  ...S('sandbag', [[2, 80, 6, 80], [-6, 84, -6, 87], [-34, 45, -29, 45], [-25, 37, -25, 41], [30, 10, 34, 10], [24, 2, 24, 6], [-10, -36, -6, -36], [-24, -44, -20, -44], [4, -50, 8, -50], [-3, -72, 3, -72], [-6, -88, -2, -88], [4, -96, 8, -96], [-16, -94, -16, -90], [14, -90, 14, -86], [-4, -106, 2, -106]]),
];
export const PROPS = [
  ['crates', -16, 78, 0], ['crates', 20, 76, 0], ['crates', -36, 34, 0], ['crates', -23, 46, 0], ['crates', 22, 0, 0], ['crates', 41, -4, 0], ['crates', -30, -31, 0], ['crates', 12, -46, 0], ['crates', -28, -92, 0], ['crates', 28, -108, 0], ['crates', 26, 128, 0], ['crates', 16, 132, 1], ['crates', -20, 126, 0],
  ['wagon', 24, 14, 1], ['wagon', 60, 8, 0], ['logs', 56, -14, 1], ['logs', -60, -26, 0], ['well', 36, 10, 0],
];
// A Polish tank did get as far as Albaneta. What is left here is a German gun carriage and the wrecks of the winter battles.
export const VEHICLES = [['sdkfz222', 58, 24, 1.1, 4.4, 1.8, 3]];

const kinds = (kind, list) => list.map(([x, z, s = 1]) => [kind, x, z, s]);
export const TREES = [
  // Olives that are still alive, and a few trees by the farm. The stumps are in cassino-dress.js.
  ...kinds('apple', [[-56, -33, .9], [-41, -43, 1], [44, -33, .95], [52, -43, .9], [-30, -53, .85], [26, -54, .9], [-66, -47, 1], [64, -50, .95], [58, 16, .8], [-78, -4, 1], [84, -30, .9]]),
  ...kinds('lime', [[-100, 40, .7], [104, 56, .75], [-108, -30, .8], [110, -10, .7], [98, -70, .8], [-96, -84, .75]]),
];
export const WOODS = [];
export const FRINGE = () => null; // bare mountains all round

// Dry stream beds on both wings: deep enough to hide a standing man. [points, half width, depth]
export const GULLIES = [
  [[[-84, 104], [-86, 70], [-74, 44], [-80, 14], [-58, -8], [-62, -36], [-56, -56]], 5.2, 2.6],
  [[[78, 104], [74, 68], [80, 42], [68, 16], [70, -14], [62, -36], [60, -58]], 5.2, 2.6],
];
export const PLANTS = [
  ...GULLIES.flatMap(([pts]) => pts.slice(1, -1).map(([x, z]) => ({ kind: 'bush', r: [x - 6, z - 8, x + 6, z + 8], density: 0.1 }))),
  { kind: 'grain', r: [64, 24, 76, 34], density: 0.4 }, { kind: 'fern', r: [-70, 50, -60, 66], density: 0.3 }, { kind: 'fern', r: [88, -20, 100, 4], density: 0.3 },
];
export const SIGNPOST = [16, 52];

const row = (z, xs) => xs.map((x) => [x, z]);
const along = (n, ts) => ts.map((t) => { const p = GULLIES[n][0], i = Math.floor(t), k = t - i; return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k].map((v) => Math.round(v * 2) / 2); });
const BASE = [...row(124, [-30, -18, -8, 2, 12, 36, 46]), ...row(134, [-36, -24, -12, 0, 10, 22, 40, 50])];
const REAR = [...row(-126, [-30, -20, -10, 14, 24, 32]), ...row(-132, [-34, -24, -14, -4, 6, 18, 28])];
const BEHIND593 = [...row(24, [-46, -36, -24, -16]), ...row(18, [-40, -28, -10, 0]), [2, 36], [30, 34], [40, 38], ...along(0, [2.4, 2.8]), ...along(1, [2.2, 2.6])];
export const SPAWNS = { poland: BASE, germany: BEHIND593 };
export const PHASE_SPAWNS = {
  phantom: SPAWNS,
  hill593: { poland: [...row(98, [-34, -20, -10, 6, 22, 48]), ...row(106, [-28, -14, 0, 14, 34]), ...along(0, [0.2, 0.6, 1]), ...along(1, [0.2, 0.6])], germany: [...row(-4, [-40, -30, -14, 2]), ...row(-12, [-44, -28, -8, 10]), [16, 0], ...along(0, [3, 3.4]), [44, 20]] },
  albaneta: { poland: [...row(62, [-6, 4, 20, 34, 46]), ...row(68, [-14, 10, 26, 52]), ...along(0, [1.2, 1.6, 2]), ...along(1, [1.1, 1.5, 2])], germany: [...row(-33, [-8, 2, 22, 46]), ...row(-43, [-16, 0, 28, 42]), [62, -28], [66, -4], ...along(1, [4.2, 4.6]), ...along(0, [4.4, 4.8])] },
  terraces: { poland: [...row(10, [-36, -22, -8, 14]), ...row(16, [-44, -30, -2, 34]), [48, -12], ...along(0, [3, 3.5]), ...along(1, [3, 3.6])], germany: [...row(-66, [-34, -14, 2, 30, 38]), ...row(-80, [-14, -6, 6, 18]), [-50, -70], [50, -68]] },
  abbey: { poland: [...row(-43, [-38, -26, -4, 24, 42]), ...row(-53, [-42, -24, -10, 8, 40]), ...along(0, [4.8, 5.2]), ...along(1, [4.6, 5])], germany: REAR },
};
export const BLOCKS = [];

export const SCENE = {
  hideSpawns: true,
  raiseFlag: true, // the white and red flag goes up over the abbey when the Poles have won
  start: { poland: [6, 130] },
  endings: [[6, -92], [-4, 62], [6, 22], [-8, -62]],
  fires: [[34, 10.6, -5, 1.2], [-26, 24, -112, 1.6], [58, 11, 24, 1.2]],
};

const boxDist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
const PADS = [...BUILDINGS.filter((b) => !b.own).map((b) => ({ r: b.r, y: b.y, reach: 7 })), { ...ABBEY, reach: 13 }, { ...FORT, reach: 9 }];
const lineDist = (pts, x, z) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return d; };
function gully(x, z) {
  let y = 0;
  for (const [pts, w, depth] of GULLIES) {
    if (Math.abs(x - pts[2][0]) > 34) continue; const d = lineDist(pts, x, z); if (d > w) continue;
    const a = pts[0], b = pts.at(-1), end = Math.min(Math.hypot(x - a[0], z - a[1]), Math.hypot(x - b[0], z - b[1])); y = Math.max(y, depth * smooth(w, 1.4, d) * smooth(-2, 9, end));
  }
  return y;
}
// The mountain along the middle of the map: [z, height].
const LINE = [[225, 0], [150, 2], [118, 4.5], [98, 9], [84, 13], [72, 9.5], [60, 7], [40, 8.5], [22, 8.5], [2, 9.5], [-18, 7.5], [-28, 8.5], [-64, 19], [-72, 21], [-124, 20], [-150, 13], [-225, 2]];
function line(z) { let i = 1; while (i < LINE.length - 1 && LINE[i][0] > z) i++; const [a, p] = LINE[i - 1], [b, q] = LINE[i], t = clamp((a - z) / (a - b), 0, 1); return p + (q - p) * (t * t * (3 - 2 * t) * 0.5 + t * 0.5); }
const WALL_Z = [-28, -38, -48, -58]; // where the terraces step
function terraces(x, z, y) {
  const share = smooth(-24, -29, z) * smooth(-66, -62, z) * smooth(76, 60, Math.abs(x)); if (share <= 0) return y;
  const k = clamp((-28 - z) / 10, -1, 3.8), i = Math.floor(k), f = k - i, level = 8.5 + 2.75 * i + 2.75 * smooth(0.0, 0.2, f) + 0.5 * f;
  return y + (level - y) * share * 0.85;
}
export const heap = (x, z) => MOUNDS.reduce((m, [cx, cz, w, d, h]) => { const q = ((x - cx) / w) ** 2 + ((z - cz) / d) ** 2; return q < 1 ? Math.max(m, h * (1 - q) ** 1.2 * (0.74 + 0.52 * noise(x * 0.9 + 7, z * 0.9))) : m; }, 0);
const bare = (x, z) => { const high = 0.10 * smooth(8, 18, LAND.height(x, z)); return Math.max(smooth(0.50 - high, 0.64 - high, fbm(x / 9 + 70, z / 9 + 20, 0, 3)), smooth(0.03, 0.3, heap(x, z)), z < -70 && z > -120 && Math.abs(x) < 42 ? 0.85 : 0, boxDist(FORT.r, x, z) < 1 ? 0.7 : 0); };
export const LAND = {
  height(x, z) {
    let near = 99, pad = null; for (const p of PADS) { const d = boxDist(p.r, x, z) / p.reach; if (d < near) { near = d; pad = p; } }
    const wide = Math.abs(x), end = 1 - 0.55 * smooth(70, 150, wide) * smooth(-10, -60, z);
    let y = terraces(x, z, line(z) * end);
    y += 9.5 * smooth(30, 5, Math.hypot(x + 30, z - 39)); // Hill 593
    y -= 3.4 * smooth(78, 88, z) * smooth(96, 88, z) * smooth(9, 3, Math.abs(x - 32)); // where the track crosses the ridge
    // Broken ground: hummocks, and ledges of rock that break off on one side
    const rough = smooth(0.1, 1, near) * (z < -26 && z > -66 && wide < 66 ? 0.25 : 1), ledge = fbm(x / 13 + 4, z / 9 + 50, 0, 3) * 5;
    y += rough * ((fbm(x / 22 + 11, z / 22 + 3) - 0.5) * 4.2 + (Math.floor(ledge) + smooth(0.55, 1, ledge - Math.floor(ledge)) - ledge) * 1.5);
    y -= gully(x, z) * smooth(0.2, 1, near);
    if (pad && near < 1) y = pad.y + (y - pad.y) * smooth(0.1, 1, near);
    const out = Math.max(wide, Math.abs(z)) - HALF; if (out > 0) y += (z > 100 ? -0.02 : -0.12) * out; // the mountain falls away beyond the edge
    return y + heap(x, z);
  },
  cover(x, z, dirt, burnt, n2) {
    // White stone shows through a thin skin of grass, most of all on the heights.
    const rock = bare(x, z); return [clamp(Math.max(dirt, rock * (0.75 + 0.25 * n2)), 0, 1), 0, burnt * 0.6, clamp(rock * 0.55 * smooth(0.25, 0.6, n2 + 0.15), 0, 0.6), 0];
  },
  mounds: MOUNDS,
};
export const DRESS = (B, ground, kit) => dress(B, ground, { ...kit, rng: rng(1944), bare, abbey: ABBEY, fort: FORT, mounds: MOUNDS, terraces: WALL_Z, roads: ROADS, trenches: TRENCHES, buildings: BUILDINGS, walls: WALLS, props: PROPS, trees: TREES, zones: OBJECTIVES, starts: [SPAWNS, ...Object.values(PHASE_SPAWNS)].flatMap((s) => [...s.poland, ...s.germany]), endings: SCENE.endings, first: SCENE.start.poland });
