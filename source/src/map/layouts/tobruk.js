// Ras el Medauar near Tobruk, the night of 9 to 10 December 1941, compressed to 300 x 300 m. The Poles come out of the fortress at +Z, the hill is at -Z.
// Stony desert with hardly a wall: the wire first, then the White Knoll, the old tank ditch, a strongpoint of the lost perimeter, and Medauar itself.
import { fbm, noise, smooth, clamp, rng, segDist } from '../util.js';
import { dress, surfaces } from './tobruk-dress.js';

export const NAME = 'Tobruk, December 1941';
export const SIGNS = ['TOBRUK', 'ACROMA'];
export const HALF = 150;
export const NORTH = [0.95, -0.3];
export const SURFACES = surfaces;
export const GROUND = 'desert';
export const LOOK = { poland: 'desert', germany: 'italy' };

// The attack begins by moonlight and the day breaks once two places are taken. Then the sun comes up behind the Poles, red with dust, and the sky over the hill is still violet.
export const MOOD = {
  sun: [0.42, 0.17, 0.86], haze: 0xa09aa6, fog: 0.0046, sunColor: 0xffcfa4, sunLight: 3.7, sky: 0x8c9ac4, ground: 0x6f6863, skyLight: 1.0, reflect: 0.75,
  tint: [0.86, 0.84, 1.0], smoke: 0.14, photo: 'sky', mist: [0.012, 0, 6], glow: 0.6, wet: 0, columns: 1, rays: 0.6, exposure: 0.95, cloudShadow: 0.1,
  night: { until: 2, flares: { every: [8, 20] }, fires: [[36, 60, 3], [24, -40, 3]] },
  motes: { count: 260, colour: 0xe8cfae, bright: 1.1, size: 0.012, wind: 1.1, fall: 0.02, shine: 1 }, birds: null,
};

export const OBJECTIVES = [
  { id: 'wire', name: 'The wire', x: 4, z: 86, radius: 13 },
  { id: 'knoll', name: 'The White Knoll', x: -32, z: 44, radius: 13 },
  { id: 'ditch', name: 'The tank ditch', x: 26, z: 4, radius: 13 },
  { id: 'strongpoint', name: 'The old strongpoint', x: -12, z: -40, radius: 13 },
  { id: 'medauar', name: 'Ras el Medauar', x: 4, z: -92, radius: 14 },
];

const TRACK = [[16, 225], [16, 150], [10, 116], [14, 88], [6, 62], [10, 40], [18, 16], [14, -10], [2, -30], [6, -56], [14, -74], [8, -92], [10, -130], [0, -225]];
export const ROADS = [
  { w: 1.7, pts: TRACK }, { w: 1.1, pts: [[6, 62], [-14, 52], [-30, 46]] }, { w: 1.2, pts: [[2, -30], [-40, -26], [-90, -34], [-150, -30], [-225, -30]] }, { w: 1.1, pts: [[18, 16], [54, 10], [100, 18], [150, 12], [225, 12]] },
];
export const EMBANKMENT = null, WINDMILL = null, TRAIN = [], ORCHARD = [];

// The ground is rock under a hand of sand: shallow pits with stones and sandbags round them.
export const TRENCH_SLOPE = 0.8;
export const TRENCHES = [
  { r: [-20, 78, -4, 81], d: 1 }, { r: [20, 80, 34, 83], d: 1 }, { r: [-60, 76, -48, 79], d: 0.9 }, { r: [52, 76, 64, 79], d: 0.9 }, { r: [-7, 70, -4, 81], d: 1 },
  { r: [-46, 48, -36, 51], d: 0.9 }, { r: [-28, 49, -18, 52], d: 0.9 }, { r: [-46, 36, -43, 46], d: 0.9 },
  { r: [32, -10, 44, -7], d: 1 }, { r: [4, -8, 16, -5], d: 1 },
  { r: [-26, -33, -16, -30], d: 1.2 }, { r: [-8, -33, 0, -30], d: 1.2 }, { r: [-26, -46, -23, -33], d: 1.2 }, { r: [-19, -52, -5, -49], d: 1.2 }, { r: [30, -36, 42, -33], d: 1 },
  { r: [-20, -82, -6, -79], d: 1.1 }, { r: [18, -80, 32, -77], d: 1.1 }, { r: [-22, -96, -19, -82], d: 1.1 }, { r: [26, -100, 29, -84], d: 1.1 }, { r: [-8, -108, 8, -105], d: 1 },
];
export const CRATERS = [
  [-6, 98, 2.8, .7], [24, 96, 3, .8], [-30, 92, 2.6, .7], [44, 90, 3, .8], [-2, 66, 2.6, .7], [28, 66, 3, .8], [-18, 64, 2.8, .7], [-46, 62, 2.6, .7], [62, 92, 3, .8], [-74, 88, 2.8, .7],
  [-24, 36, 2.4, .6], [-40, 30, 2.8, .7], [-8, 34, 3, .8], [30, 44, 2.6, .7], [44, 32, 3, .8], [58, 40, 2.8, .7], [-62, 32, 3, .8], [28, 26, 2.6, .6], [46, -20, 2.8, .7], [24, -18, 3, .8], [6, -18, 2.6, .7], [-28, -8, 3, .8], [-46, 0, 2.6, .7],
  [58, -24, 3, .8], [-36, -44, 2.8, .7], [-8, -58, 3, .8], [30, -50, 2.8, .7], [-24, -64, 2.8, .7], [22, -66, 3, .8], [-50, -66, 3, .8], [52, -64, 3, .8], [-8, -76, 2.4, .6], [16, -98, 2.4, .6], [-14, -100, 2.4, .6], [-80, 10, 3, .8], [86, 30, 3, .8], [80, -70, 3, .8], [-84, -80, 3, .8],
];

const lime = 0xe2d6c0;
export const BUILDINGS = [
  { id: 'road-house', core: 'stone', r: [44, -46, 56, -36], wall: 'plaster', color: lime, ruin: true, y: 6, doors: [['S', 48.5], ['N', 51.5], ['W', -40.5]] },
  { id: 'cistern-house', core: 'stone', r: [-84, -22, -75, -13], wall: 'plaster', color: 0xd6c8b0, ruin: true, y: 5, doors: [['S', -79.5], ['E', -17.5]] },
];

const S = (kind, list) => list.map((r) => [kind, ...r]);
// A sangar: stones heaped up in a square open to the back
const sangar = (x, z, a = 2.2) => [[x - a, z + a, x + a, z + a], [x - a, z - a * 0.6, x - a, z + a], [x + a, z - a * 0.6, x + a, z + a]];
export const WALLS = [
  ...S('stone', [...sangar(-28, 84), ...sangar(42, 82), ...sangar(-72, 74), ...sangar(74, 74), ...sangar(-14, 40), ...sangar(-52, 34), ...sangar(30, 48), ...sangar(56, 30), ...sangar(-22, 12), ...sangar(-44, 14), ...sangar(50, -12), ...sangar(-34, -20), ...sangar(18, -26), ...sangar(-48, -46), ...sangar(26, -58), ...sangar(-36, -74), ...sangar(44, -78), ...sangar(-32, -96), ...sangar(38, -96)]),
  ...S('sandbag', [[2, 79, 7, 79], [10, 90, 10, 94], [-38, 39, -33, 39], [-26, 42, -26, 46], [18, -2, 22, -2], [36, 0, 40, 0], [-19, -37, -14, -37], [-6, -44, -6, -40], [-18, -44, -14, -44], [4, -48, 8, -48], [-2, -84, 3, -84], [10, -86, 14, -86], [-8, -94, -8, -90], [17, -94, 17, -90], [0, -100, 5, -100], [-14, -88, -11, -88]]),
];
export const PROPS = [
  ['crates', -16, 75, 0], ['crates', 26, 77, 0], ['crates', -38, 34, 0], ['crates', -22, 38, 0], ['crates', 38, -14, 0], ['crates', 10, -12, 0], ['crates', -30, -38, 0], ['crates', -2, -52, 0], ['crates', -12, -104, 0], ['crates', 22, -104, 1], ['crates', 30, 130, 0], ['crates', 6, 134, 1], ['crates', -22, 128, 0], ['crates', 50, -41, 0],
];
export const VEHICLES = [['panzer2', 36, 60, 0.7, 2.22, 1.99, 4.81], ['sdkfz222', -8, 22, 2.3, 1.95, 1.8, 4.8], ['opel', 24, -40, 1.9, 2.3, 2.2, 6], ['panzer2', -54, -56, 2.6, 2.22, 1.99, 4.81], ['opel', 60, 100, 0.4, 2.3, 2.2, 6]];
export const TREES = [['apple', -22, 108, 1.05]]; // the one fig tree
export const WOODS = [];
export const FRINGE = () => null;

// Two wadis: deep enough to hide a standing man. [points, half width, depth]
export const GULLIES = [
  [[[-84, 106], [-88, 72], [-74, 44], [-82, 14], [-60, 0], [-64, -36], [-56, -58]], 5.4, 2.6],
  [[[80, 106], [74, 70], [82, 42], [66, 16], [74, -14], [62, -40], [62, -60]], 5.4, 2.6],
];
export const DITCH = { z: 18, half: 4.4, depth: 2.3, gaps: [[14, 23], [-38, -30]] }; // dug by the Italians before the war, and filled in for the track
export const PLANTS = [];
export const SIGNPOST = [19.5, 112];

const row = (z, xs) => xs.map((x) => [x, z]);
const along = (n, ts) => ts.map((t) => { const p = GULLIES[n][0], i = Math.min(p.length - 2, Math.floor(t)), k = t - i; return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k].map((v) => Math.round(v * 2) / 2); });
const BASE = [...row(124, [-30, -14, -6, 2, 22, 34, 46]), ...row(134, [-36, -24, -12, 0, 22, 40, 50])];
const REAR = [...row(-122, [-34, -24, -14, 18, 28, 36]), ...row(-130, [-30, -20, -10, 0, 20, 32])];
const DUG = [-24, -12, 0, 32, 42, 54].map((x) => [x, 18]); // down in the tank ditch
export const SPAWNS = { poland: BASE, germany: [...DUG, ...row(26, [-52, -34, 6]), [4, 46], [20, 52], ...along(0, [2.4, 2.8]), ...along(1, [2.2, 2.6])] };
export const PHASE_SPAWNS = {
  wire: SPAWNS,
  knoll: { poland: [...row(98, [-38, -20, -12, 2, 30, 52]), ...row(107, [-30, -12, 0, 28, 38]), ...along(0, [0.3, 0.7, 1]), ...along(1, [0.3, 0.7])], germany: [...row(-2, [-40, -14, 0]), ...row(-14, [-36, -20, 18, 32]), [10, 8], ...along(0, [3.2, 3.6]), [52, 2]] },
  ditch: { poland: [...row(58, [-10, 0, 20, 44]), ...row(68, [-34, 12, 40, 52]), ...along(0, [1.2, 1.6, 2]), ...along(1, [1.1, 1.5, 2])], germany: [...row(-38, [6, 20, 34]), ...row(-46, [-32, 14, 28]), [40, -26], [-40, -30], ...along(1, [4.4, 4.8]), ...along(0, [4.6, 5])] },
  strongpoint: { poland: [...DUG, ...row(10, [-34, -10, 6]), [54, 2], ...along(0, [2.8, 3.4]), ...along(1, [2.9, 3.4])], germany: [...row(-70, [-34, -14, 4, 32]), ...row(-86, [-30, -14, 22, 34]), [-52, -76], [54, -78]] },
  medauar: { poland: [...row(-44, [-34, 14, 36]), ...row(-56, [-30, -16, 12, 38]), [-12, -46], ...along(0, [4.8, 5.4]), ...along(1, [4.8, 5.4])], germany: REAR },
};
export const BLOCKS = [];
export const WIRE = [[-36, -6, 95], [6, 9, 95], [22, 44, 95], [-82, -52, 93], [54, 78, 93], [-56, -40, 57], [-22, -12, 57], [30, 46, 34], [-30, -8, -22], [22, 40, -24], [-34, -14, -74], [20, 38, -74]];

export const SCENE = {
  hideSpawns: true, raiseFlag: true,
  start: { poland: [10, 130] },
  endings: [[8, -84], [0, 58], [24, 28], [2, -62]],
  fires: [[36, 6, 60, 1.6], [24, 6, -40, 1.8], [-120, 4, -190, 3], [90, 4, -200, 2.4]],
};
export const SHEET = { paper: '#ecdcb6', contour: '#b58a55', words: [['Zasieki', 4, 86, 19], ['Biały Pagórek', -32, 44, 22], ['Rów przeciwczołgowy', 26, 4, 17], ['Stary schron', -12, -40, 18], ['Medauar', 4, -92, 28], ['Tobruk', 24, 128, 20]] };

const boxDist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
const PADS = BUILDINGS.map((b) => ({ r: b.r, y: b.y, reach: 8 }));
const lineDist = (pts, x, z) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return d; };
function gully(x, z) {
  let y = 0;
  for (const [pts, w, depth] of GULLIES) {
    if (Math.abs(x - pts[2][0]) > 34) continue; const d = lineDist(pts, x, z); if (d > w) continue;
    const a = pts[0], b = pts.at(-1), end = Math.min(Math.hypot(x - a[0], z - a[1]), Math.hypot(x - b[0], z - b[1])); y = Math.max(y, depth * smooth(w, 1.6, d) * smooth(-2, 9, end));
  }
  return y;
}
function ditch(x, z) {
  const d = Math.abs(z - DITCH.z - Math.sin(x / 26) * 1.2); if (d > DITCH.half) return 0; let open = 1; for (const [a, b] of DITCH.gaps) open = Math.min(open, smooth(0, 3, Math.max(a - x, x - b)));
  return DITCH.depth * smooth(DITCH.half, 1.5, d) * open * smooth(72, 60, Math.abs(x + 1));
}
// Tobruk's own ground, no man's land, and the long rise to the hill: [z, height].
const LINE = [[225, 5], [150, 5], [118, 4.5], [96, 3.2], [70, 3.4], [44, 4.2], [18, 4.4], [-10, 4.8], [-40, 6], [-64, 7.6], [-90, 10.5], [-112, 10], [-150, 6], [-225, 3]];
function line(z) { let i = 1; while (i < LINE.length - 1 && LINE[i][0] > z) i++; const [a, p] = LINE[i - 1], [b, q] = LINE[i], t = clamp((a - z) / (a - b), 0, 1); return p + (q - p) * t; }
export const LAND = {
  height(x, z) {
    let near = 99, pad = null; for (const p of PADS) { const d = boxDist(p.r, x, z) / p.reach; if (d < near) { near = d; pad = p; } }
    let y = (line(z + 6) + line(z - 6)) / 2 - 3 * smooth(60, 140, Math.abs(x)) * smooth(-50, -90, z);
    y += 5.2 * smooth(27, 4, Math.hypot(x + 32, (z - 43) * 1.1)); // the White Knoll
    y += 3 * smooth(30, 5, Math.hypot(x - 4, z + 94));            // the top of Medauar
    // Low waves of ground, just high enough to lie behind, and ledges of rock
    const rough = smooth(0.1, 1, near) * smooth(3, 9, Math.abs(z - DITCH.z)), ledge = fbm(x / 17 + 64, z / 11 + 20, 0, 3) * 4;
    y += rough * ((fbm(x / 21 + 71, z / 21 + 33) - 0.5) * 4 + (Math.floor(ledge) + smooth(0.6, 1, ledge - Math.floor(ledge)) - ledge) * 0.9);
    y -= Math.max(gully(x, z), ditch(x, z)) * smooth(0.2, 1, near);
    if (pad && near < 1) y = pad.y + (y - pad.y) * smooth(0.12, 1, near);
    return y;
  },
  cover(x, z, dirt, burnt, n2) {
    return [clamp(dirt * 0.8, 0, 1), 0, burnt * 0.55, clamp(1 - 0.55 * smooth(0.5, 0.9, dirt), 0, 1), 0];
  },
};
export const DRESS = (B, ground, kit) => dress(B, ground, { ...kit, rng: rng(1941), roads: ROADS, trenches: TRENCHES, buildings: BUILDINGS, walls: WALLS, props: PROPS, trees: TREES, vehicles: VEHICLES, wires: WIRE, ditch: DITCH, zones: OBJECTIVES, starts: [SPAWNS, ...Object.values(PHASE_SPAWNS)].flatMap((s) => [...s.poland, ...s.germany]), endings: SCENE.endings, first: SCENE.start.poland });
