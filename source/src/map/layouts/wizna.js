// Wizna, 7 to 10 September 1939, compressed to 300 x 300 m. German side at +Z (the river Narew), Polish rear at -Z.
// The river runs along +Z with the bridge the Poles blew up. Behind it lie the flood bank, the meadows with the raised road,
// the hamlet of Kurpiki and the bare hill of Strękowa Góra with its concrete bunkers. The command bunker stands on the crest.
import { fbm, smooth, clamp, ragged, segDist } from '../util.js';
import { dress } from './wizna-dress.js';

export const NAME = 'Wizna, September 1939';
export const SIGNS = ['KURPIKI', 'WIZNA 4 km'];
export const HALF = 150;
export const NORTH = [-0.7, 0.7];
export const WATER = -1.6;

// The sun goes down behind the far bank. September 1939 was hot and dry, with dust and smoke in the air.
export const MOOD = {
  sun: [-0.5, 0.2, 0.84], haze: 0xb39f98, fog: 0.0044, sunColor: 0xffcaa0, sunLight: 4.4, sky: 0x9f9cc0, ground: 0x6b5348, skyLight: 1.1, reflect: 0.95,
  tint: [1.05, 0.88, 0.84], smoke: 0.12, photo: 'sky', mist: [0.012, -1.4, 1.8], glow: 0.8, wet: 0, columns: 1, rays: 1, exposure: 1.15, cloudShadow: 0.2,
  motes: { count: 220, colour: 0xffc890, bright: 1.6, size: 0.012, wind: 0.3, fall: 0.02, shine: 1 }, birds: { count: 18, colour: 0x1c1816, high: 26, size: 0.8 },
};

export const OBJECTIVES = [
  { id: 'causeway', name: 'Narew causeway', x: 0, z: 75, radius: 12 },
  { id: 'kurpiki', name: 'Kurpiki bunker', x: -28, z: 42, radius: 12 },
  { id: 'field', name: 'Hillside bunker', x: 24, z: 2, radius: 12 },
  { id: 'slope', name: 'Upper bunker', x: -18, z: -38, radius: 12 },
  { id: 'command', name: 'Strękowa Góra', x: 0, z: -88, radius: 12 },
];

const MAIN = [[0, 101], [0, 70], [4, 50], [5, 20], [-2, -8], [2, -40], [11, -64], [12, -100], [4, -150], [0, -225]];
const LANDING = [[38, 104], [38, 86], [28, 64], [4, 50]]; // from the floating bridge to the road
export const ROADS = [
  { w: 2.5, pts: MAIN }, { w: 1.7, pts: LANDING },
  { w: 1.5, pts: [[-120, 58], [-86, 54], [-60, 56], [-36, 58], [3, 54]] }, { w: 1.5, pts: [[5, 34], [30, 32], [60, 42], [96, 46], [150, 40], [225, 40]] },
  { w: 1.3, pts: [[-2, -10], [-34, -12], [-70, -4], [-110, -10], [-150, -8], [-225, -8]] }, { w: 1.3, pts: [[3, -42], [36, -44], [66, -46], [110, -52]] }, { w: 1.3, pts: [[11, -78], [-20, -76], [-56, -72]] },
];
export const EMBANKMENT = null, WINDMILL = null, TRAIN = [], ORCHARD = [];

export const TRENCH_SLOPE = 0.8;
export const TRENCHES = [
  // The outposts behind the flood bank
  { r: [-34, 86, -10, 89], d: 1.2 }, { r: [-13, 76, -10, 89], d: 1.2 }, { r: [9, 84, 30, 87], d: 1.2 }, { r: [9, 75, 12, 87], d: 1.2 }, { r: [-78, 84, -60, 87], d: 1.2 }, { r: [58, 85, 78, 88], d: 1.2 },
  // Kurpiki
  { r: [-54, 50, -38, 53], d: 1.2 }, { r: [-22, 49, -8, 52], d: 1.2 }, { r: [-23, 33, -8, 36], d: 1.2 },
  // The middle of the hill
  { r: [8, 11, 27, 14], d: 1.2 }, { r: [33, 9, 47, 12], d: 1.2 }, { r: [-24, 6, -8, 9], d: 1.2 }, { r: [15, -10, 28, -7], d: 1.0 },
  // The upper bunker
  { r: [-44, -31, -28, -28], d: 1.2 }, { r: [-12, -32, -2, -29], d: 1.2 }, { r: [10, -34, 28, -31], d: 1.2 }, { r: [-32, -52, -14, -49], d: 1.0 },
  // The crest
  { r: [-30, -78, -8, -75], d: 1.2 }, { r: [18, -79, 38, -76], d: 1.2 }, { r: [-33, -90, -30, -75], d: 1.2 }, { r: [-26, -103, -10, -100], d: 1.0 }, { r: [18, -104, 32, -101], d: 1.0 },
];
export const CRATERS = [
  [-20, 94, 2.6, .7], [18, 93, 3, .8], [-44, 92, 2.8, .8], [54, 78, 3, .8], [-6, 70, 2.4, .6], [16, 68, 3, .9], [-30, 72, 3.2, .9], [-50, 78, 2.6, .7], [70, 72, 2.8, .7], [-86, 74, 3, .8], [96, 82, 2.8, .7],
  [-42, 62, 2.6, .7], [-14, 42, 2.4, .6], [-46, 40, 3, .9], [-38, 28, 2.6, .7], [34, 22, 3, .9], [16, 18, 2.6, .7], [44, 2, 3, .8], [10, -2, 2.4, .6], [36, -8, 2.8, .8], [-14, 16, 2.6, .7], [-34, 0, 3, .8],
  [-8, -20, 2.8, .8], [18, -22, 3, .9], [-34, -20, 3, .8], [-8, -44, 2.6, .7], [14, -46, 2.8, .8], [-40, -46, 3, .9], [30, -56, 2.6, .7], [-12, -62, 3, .9], [24, -68, 2.8, .8], [-24, -68, 2.6, .7], [-40, -64, 2.8, .8],
  [16, -90, 2.6, .7], [-16, -90, 2.8, .8], [4, -76, 2.2, .6], [28, -92, 2.6, .7], [-90, 30, 3, .8], [92, 10, 3, .8], [-100, -30, 3, .8], [90, -50, 3, .8], [62, -10, 2.8, .7], [-62, -36, 2.8, .7],
];

// The hill without anything dug into it: from the meadows (0.9) up to the crest (17 m), and down again behind it.
const hill = (x, z) => 0.9 + 16 * smooth(88, -82, z) * (1 - 0.42 * smooth(60, 150, Math.abs(x))) - 6 * smooth(-106, -136, z);
const level = (r) => Math.round(hill((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) * 4) / 4;
const on = (list) => list.map((b) => ({ ...b, y: level(b.r) }));

// Bunkers: 10 x 10 m, walls 1.25 m thick, edges on multiples of 5 m so that the banks of earth outside do not show through inside.
// door = [side, centre]. slits = the sides with openings to fire from.
const bunker = (id, x, z, door, slits, o = {}) => ({ id, r: [x, z, x + 10, z + 10], own: true, bunker: true, door, slits, ...o });
export const BUNKERS = on([
  bunker('bunker-kurpiki', -35, 35, ['N', -29.5], 'SEW', { cupola: [-27, 42] }),
  bunker('bunker-field', 20, -5, ['N', 26.5], 'SEW', { cupola: [22.5, 2.5] }),
  bunker('bunker-slope', -25, -45, ['N', -18.5], 'SEW', { cupola: [-22, -38] }),
  bunker('bunker-command', -5, -95, ['N', 1.5], 'SEW', { cupola: [2, -88], flag: true }),
  bunker('bunker-west', -90, 0, ['N', -84.5], 'SE', { cupola: [-83, 7] }),
  bunker('bunker-east', 70, -35, ['N', 75.5], 'SW', { cupola: [73, -28] }),
  bunker('bunker-north-west', -70, -75, ['N', -64.5], 'SE', {}),
]);
export const PIT = { r: [55, 20, 65, 30] }; PIT.y = level(PIT.r); // a bunker that was never finished

const white = 0xe6dfcd, log = 0x8a6d4f, dark = 0x6b5743;
export const BUILDINGS = [
  ...on([
    { id: 'cottage-road', r: [12, 38, 24, 45], wall: 'log', color: log, roof: 'thatch', doors: [['S', 15.5], ['N', 20.5]], part: 18 },
    { id: 'cottage-low', r: [14, 23, 25, 30], wall: 'plaster', color: white, roof: 'thatch', doors: [['N', 18.5], ['E', 26.5]], part: 20 },
    { id: 'cottage-west', r: [-62, 42, -50, 49], wall: 'plaster', color: 0xb9c6cc, roof: 'thatch', doors: [['N', -56.5], ['S', -53.5]], part: -56 },
    { id: 'barn-east', r: [38, 46, 48, 58], wall: 'plank', color: 0x75614a, roof: 'thatch', h: 3.6, barn: true, doors: [['S', 43.5, 3], ['N', 43.5, 3], ['W', 51.5]] },
    { id: 'barn-west', r: [-84, 38, -73, 50], wall: 'plank', color: dark, roof: 'shingle', h: 3.6, barn: true, doors: [['S', -78.5, 3], ['N', -78.5, 3], ['E', 44.5]] },
    { id: 'farm-hill', r: [44, -20, 55, -13], wall: 'log', color: 0x7f6549, roof: 'shingle', doors: [['S', 48.5], ['N', 51.5]], part: 50 },
    { id: 'barn-hill', r: [-60, -24, -50, -13], wall: 'plank', color: 0x6f5c47, roof: 'thatch', h: 3.6, barn: true, doors: [['S', -54.5, 3], ['N', -54.5, 3], ['E', -18.5]] },
    { id: 'hut-east', r: [92, 26, 103, 33], wall: 'plaster', color: white, roof: 'thatch', doors: [['S', 96.5], ['N', 99.5]], part: 98 },
    { id: 'hut-rear', r: [40, -92, 51, -85], wall: 'log', color: log, roof: 'thatch', doors: [['S', 44.5], ['W', -88.5]], part: 46 },
    { id: 'barn-rear', r: [-52, -98, -42, -86], wall: 'plank', color: 0x75614a, roof: 'thatch', h: 3.6, barn: true, doors: [['S', -46.5, 3], ['N', -46.5, 3], ['E', -91.5]] },
    { id: 'cottage-burnt', r: [-18, 20, -6, 28], wall: 'brick', color: 0xb9aca0, ruin: true, doors: [['S', -11.5], ['N', -13.5]] },
  ]),
  ...BUNKERS,
];

export const WALLS = [
  // The outposts
  ['sandbag', -7, 92, -3, 92], ['sandbag', 3, 92, 7, 92], ['sandbag', -6, 78, -3, 78], ['sandbag', 3, 74, 7, 74], ['sandbag', -20, 80, -16, 80], ['sandbag', 16, 79, 20, 79], ['sandbag', 32, 90, 35, 90], ['sandbag', -56, 82, -52, 82], ['sandbag', 50, 84, 54, 84],
  // Kurpiki
  ['sandbag', -39, 48, -35, 48], ['sandbag', -20, 44, -20, 47], ['sandbag', -41, 38, -41, 42], ['sandbag', -30, 57, -26, 57], ['sandbag', 9, 46, 9, 50], ['fence', 26, 38, 26, 44], ['stone', 12, 34, 22, 34], ['fence', 14, 64, 24, 64], ['sandbag', -2, 39, 2, 39],
  // The middle of the hill
  ['sandbag', 14, 4, 14, 8], ['sandbag', 34, 0, 34, 4], ['sandbag', 20, 18, 24, 18], ['sandbag', -7, 3, -3, 3], ['sandbag', 6, -12, 10, -12], ['sandbag', 36, 16, 40, 16], ['stone', 40, -24, 54, -24], ['stone', -46, 6, -34, 6], ['sandbag', 58, 14, 62, 14],
  // The upper bunker
  ['sandbag', -29, -34, -26, -34], ['sandbag', -12, -40, -12, -36], ['sandbag', -31, -44, -31, -40], ['sandbag', 6, -30, 10, -30], ['sandbag', -8, -52, -4, -52], ['stone', -48, -40, -40, -40], ['sandbag', 20, -40, 24, -40], ['stone', 26, -52, 38, -52],
  // The crest
  ['sandbag', -8, -82, -5, -82], ['sandbag', 5, -82, 9, -82], ['sandbag', -11, -92, -11, -88], ['sandbag', 9, -96, 9, -92], ['sandbag', -4, -70, 2, -70], ['sandbag', 16, -86, 16, -82], ['sandbag', -22, -84, -18, -84], ['sandbag', -6, -101, -2, -101], ['stone', 36, -96, 36, -84], ['sandbag', 22, -66, 26, -66],
  // The wings
  ['sandbag', -86, 14, -82, 14], ['sandbag', 70, -20, 74, -20], ['sandbag', -66, -61, -62, -61], ['stone', 104, 24, 104, 34], ['fence', -100, 34, -100, 46],
];

export const PROPS = [
  ['hedgehog', -3, 97, 0], ['hedgehog', 2, 95.5, 0], ['hedgehog', 36, 92, 0], ['hedgehog', 40, 90.5, 0], ['hedgehog', 26, 71, 0], ['hedgehog', 8, 58, 0], ['hedgehog', -4, 60, 0], ['hedgehog', 9, 23, 0], ['hedgehog', 0, 14, 0], ['hedgehog', -6, -26, 0], ['hedgehog', 6, -27, 0],
  ['crates', -16, 74, 0], ['crates', 14, 72, 0], ['crates', -40, 34, 0], ['crates', -22, 31, 0], ['crates', 33, -9, 0], ['crates', 17, -4, 0], ['crates', -35, -47, 0], ['crates', -11, -47, 0], ['crates', 8, -100, 0], ['crates', -9, -98, 0], ['crates', 68, 26, 0], ['crates', 52, 30, 0], ['crates', 67, 21, 0],
  ['haystack', -66, 72, 0], ['haystack', -28, 66, 0], ['haystack', 48, 70, 0], ['haystack', 100, 66, 0], ['haystack', -100, 70, 0], ['haystack', 60, 58, 0], ['haystack', -50, 22, 0], ['haystack', 34, -24, 0], ['haystack', -26, -14, 0], ['haystack', 78, 6, 0], ['haystack', -80, -30, 0], ['haystack', 112, -20, 0],
  ['stook', 42, 30, 0], ['stook', 46, 33, 0], ['stook', 36, 28, 0], ['stook', -64, 16, 0], ['stook', -58, 18, 0], ['stook', -66, 22, 0], ['stook', 24, -28, 0], ['stook', 30, -34, 0], ['stook', 20, -54, 0], ['stook', -36, -58, 0], ['stook', -42, -56, 0], ['stook', -30, -60, 0], ['stook', 44, -62, 0], ['stook', 50, -58, 0],
  ['wagon', 30, 50, 0], ['wagon', -70, 54, 1], ['wagon', 58, -22, 1], ['wagon', -46, -10, 0], ['wagon', 54, -84, 1], ['wagon', 10, 66, 1],
  ['logs', 52, 18, 1], ['logs', 60, 34, 0], ['logs', -46, 66, 0], ['logs', 72, 78, 1], ['logs', -10, -24, 0], ['logs', 18, -60, 0], ['logs', -52, -48, 1], ['logs', 82, -6, 0], ['logs', -108, 12, 1],
  ['shrine', 9, 38, 0], ['well', 29, 44, 0], ['well', -68, 46, 0], ['wreck', -8, 65, 0],
];
export const VEHICLES = [['tks', 9, -20, 2.7, 1.78, 1.33, 2.58], ['panzer2', -7, 12, 0.3, 2.22, 1.99, 4.81]];

const tree = (kind, list) => list.map(([x, z, s = 1]) => [kind, x, z, s]);
export const TREES = [
  // What is left of the avenue along the raised road, then the trees of the hamlet
  ...tree('poplar', [[-5.4, 74, 1], [5.6, 66, .95], [-5, 58, 1.05], [10.5, 30, 1], [-1.5, 32, .95], [10.5, 17, 1], [-8, -14, .95], [13.5, -52, 1]]),
  ...tree('lime', [[28, 47, 1], [10, 41, .9], [-47, 45, 1], [-68, 38, 1.05], [33, 56, .95], [42, -10, 1], [58, -14, .9], [-48, -26, 1], [106, 30, 1], [54, -92, 1], [-40, -98, 1.05], [90, 36, .9]]),
  // The far bank: willow bushes along the water, trees between the houses. The road to the floating bridge stays free.
  ...tree('lime', [[-146, 163, .42], [-131, 165, .36], [-112, 163, .46], [-99, 165, .34], [-79, 163, .42], [-52, 164, .38], [-43, 162, .46], [-16, 164, .4], [-5, 163, .34], [12, 163, .44], [53, 163, .4], [62, 164, .34], [88, 163, .46], [103, 165, .36], [118, 163, .42], [139, 164, .4],
    [-117, 194, .95], [-77, 184, .85], [-57, 194, 1], [-33, 190, .95], [-6, 191, .9], [20, 186, .8], [48, 197, 1], [71, 187, .85], [94, 194, 1], [120, 189, .9], [145, 186, 1]]),
  ...tree('poplar', [[-95, 204, 1], [-90, 206, .95], [-37, 207, 1], [2, 207, .95], [53, 208, 1], [98, 208, .95], [116, 205, 1]]),
  ...tree('birch', [[-98, 88, 1], [-92, 80, .9], [88, 90, 1], [104, 86, .95], [122, 80, 1], [-124, 84, 1], [-60, 66, .9], [66, 64, .9], [-112, 40, 1], [118, 14, 1], [110, -4, 1.1], [-116, -22, 1], [-104, -52, 1], [96, -66, 1], [84, -84, 1], [-88, -92, 1]]),
];
export const WOODS = [
  { r: [-146, -40, -122, 30], n: 26, lime: 0.6 }, { r: [122, -92, 147, -10], n: 30, lime: 0.5 }, { r: [-146, -148, -78, -108], n: 60, lime: 0.35 }, { r: [70, -148, 146, -112], n: 64, lime: 0.35 }, { r: [-70, -148, -20, -138], n: 14, lime: 0.4 }, { r: [24, -148, 66, -138], n: 12, lime: 0.4 },
];
// Beyond the edge: open meadows by the river, leafy trees elsewhere.
export const FRINGE = (x, z, r) => (z > 92 ? (Math.abs(x) > 165 && r < 0.12 ? 'birch' : null) : r < 0.45 ? 'birch' : r < 0.85 ? 'lime' : 'pine');

// Gullies washed out of the hillside: deep enough to hide a standing man. [points, half width, depth]
export const GULLIES = [
  [[[-64, 66], [-66, 34], [-46, 14], [-44, -6], [-62, -40], [-54, -58]], 5.2, 2.5],
  [[[84, 74], [86, 44], [76, 12], [60, -24], [50, -44], [50, -66]], 5.2, 2.5],
  [[[-112, 60], [-106, 20], [-112, -36], [-96, -72]], 5, 2.3], [[[118, 58], [112, 20], [106, -36], [92, -76]], 5, 2.3],
  [[[-2, -128], [-60, -116]], 5, 1.4],
];
export const PLANTS = [
  // Reeds along both sides of the river, with gaps where boats land
  ...[-140, -120, -100, -84, -56, -34, 26, 48, 80, 96, 116, 132].map((x) => ({ kind: 'reed', r: [x, 101, x + 9, 107], density: 0.6 })),
  ...GULLIES.slice(0, 4).flatMap(([pts]) => pts.slice(1, -1).map(([x, z]) => ({ kind: 'bush', r: [x - 6, z - 8, x + 6, z + 8], density: 0.12 }))),
  { kind: 'grain', r: [70, 48, 78, 62], density: 0.9 }, { kind: 'grain', r: [-104, -8, -94, 26], density: 0.9 }, { kind: 'grain', r: [76, -60, 90, -46], density: 0.9 },
];
export const SIGNPOST = [9.5, 53];

const row = (z, xs) => xs.map((x) => [x, z]);
const along = (n, ts) => ts.map((t) => { const p = GULLIES[n][0], i = Math.floor(t), k = t - i; return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k].map((v) => Math.round(v * 2) / 2); });
const BEACH = row(102.8, [-112, -96, -76, -64, -54, -47, -40, 46, 53, 60, 70, 90, 108]);
const REAR = [...row(-124, [-34, -26, -18, -10, 14, 22, 30, 38]), ...row(-130, [-30, -22, -14, 0, 10, 18, 26, 34])];
export const SPAWNS = { poland: [...along(0, [0.6, 1.2, 1.6]), ...along(1, [0.6, 1.1, 1.5]), ...row(30, [-30, 11.5, 29]), ...row(27, [-26, 34])], germany: BEACH };
export const PHASE_SPAWNS = {
  causeway: SPAWNS,
  kurpiki: { germany: [...BEACH.filter(([x]) => Math.abs(x) < 80), ...along(0, [0.1, 0.4]), ...along(1, [0.1, 0.4])], poland: [...row(-9, [-30, -20, 24, 30]), ...along(0, [2.2, 2.6, 2.9]), ...along(1, [2, 2.4]), [-13, 0], [13, -14]] },
  field: { germany: [...along(0, [0.4, 0.8, 1.1]), ...along(1, [0.3, 0.6, 0.9]), [18, 36], [22, 52], [43, 60], [-29, 32], [-14, 56]], poland: [...row(-49, [-26, -20, 30]), ...row(-56, [-6, 12, 24]), ...along(0, [3.6, 3.9]), ...along(1, [3.4, 3.8]), [-18, -56]] },
  slope: { germany: [...along(0, [1.5, 2, 2.3]), ...along(1, [1.6, 1.9, 2.2]), [25, -9], [48, -10], [-15, 18], [22, 16], [-12, 2]], poland: [...row(-99, [-22, -14, 22, 28]), ...row(-106, [-28, -18, 8, 20, 30]), [-46, -84], [45, -94]] },
  command: { germany: [...along(0, [3.2, 3.6, 4]), ...along(1, [2.6, 3, 3.4, 4]), [-20, -48], [-26, -54], [22, -46], [32, -50], [-6, -40]], poland: REAR },
};
// Closed to everyone: the river, from knee-deep water outwards.
export const BLOCKS = [[-154, 107, 154, 154]];

// For scripted events. Boats land at the last point of their path (missions/boats.js). `late` roads are used once the floating bridge stands.
// They set out from behind the lorries on the far bank.
const boat = (x, from) => ({ boat: true, path: [[from, 176], [from, 160], [from * 0.5 + x * 0.5, 134], [x, 106.6]] });
export const SCENE = {
  hideSpawns: true, landings: 3, water: WATER,
  bridge: { x: 38, from: 160, to: 103.5, y: -0.72, w: 1.9 },
  trucks: [boat(-18, -30), boat(18, 22), boat(-44, -60), boat(64, 74), boat(-72, -60),
    { late: true, path: [[38, 215], [38, 94]], near: 91 }, { late: true, path: [[38, 215], [38, 86], [28, 64]], near: 64 }],
  tank: { path: [[38, 215], ...LANDING.slice(0, 3), [4, 50], ...MAIN.slice(3, 7), [11, -76]] },
  roads: { car: [[38, 215], [38, 104], [40.5, 99], [54, 73], [64, 59], [62, 44]] }, // an armoured car turns off to the right behind the flood bank
  start: { germany: [8, 102.8], poland: [-16, 62] },
  endings: [[-2, -64], [-2, 30], [-40, 74], [34, -16]],
  fires: [[-12, 3.2, 24, 1.5], [-96, 5, 196, 3.2], [34, 4, 206, 2.4]],
  // German vehicles waiting on the far bank: [id, x, z, facing]
  far: [['opel', 22, 171, 1.75], ['opel', -30, 171, 1.4], ['opel', -60, 171, 1.6], ['opel', 74, 171, 1.5], ['bmw', 13, 170, 1.9], ['sdkfz222', 48, 172, 1.7]],
};

const boxDist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
const within = (r, x, z) => x > r[0] + 0.01 && x < r[2] - 0.01 && z > r[1] + 0.01 && z < r[3] - 0.01;
const PADS = [...BUILDINGS.map((b) => ({ r: b.r, y: b.y, bank: b.bunker })), { r: PIT.r, y: PIT.y }];
const lineDist = (pts, x, z) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return d; };
for (const g of GULLIES) { const xs = g[0].map((p) => p[0]), zs = g[0].map((p) => p[1]); g[3] = [Math.min(...xs) - g[1], Math.min(...zs) - g[1], Math.max(...xs) + g[1], Math.max(...zs) + g[1]]; } // so that most of the map is ruled out at once
function gully(x, z) {
  let y = 0;
  for (const [pts, w, depth, box] of GULLIES) {
    if (x < box[0] || x > box[2] || z < box[1] || z > box[3]) continue;
    const d = lineDist(pts, x, z); if (d > w) continue;
    const a = pts[0], b = pts.at(-1), end = Math.min(Math.hypot(x - a[0], z - a[1]), Math.hypot(x - b[0], z - b[1])); // runs out gently at both ends
    y = Math.max(y, depth * smooth(w, 1.4, d) * smooth(-2, 9, end));
  }
  return y;
}
const fields = [[-40, -26, 46, 24], [30, 22, 54, 36], [-76, 8, -50, 30], [14, -72, 58, -48], [-50, -70, -24, -52], [64, -14, 100, 22], [-104, -30, -66, -4]];
export const LAND = {
  height(x, z) {
    if (z > 107) { // the river bed, and the far bank rising to the village
      return -1.9 - 2.4 * smooth(107, 116, z) + 7 * smooth(150, 172, z) + 2.5 * smooth(178, 212, z);
    }
    const road = Math.abs(x) < 9 && z > 50 ? lineDist(MAIN, x, z) : 99;
    let y = hill(x, z), near = 99, pad = null;
    for (const p of PADS) { const r = p.r; if (x < r[0] - 9 || x > r[2] + 9 || z < r[1] - 9 || z > r[3] + 9) continue; const d = boxDist(r, x, z); if (d < near) { near = d; pad = p; } }
    y += (fbm(x / 19 + 30, z / 19 + 8) - 0.5) * 1.5 * smooth(92, 60, z) * smooth(2, 9, near) * smooth(2, 6, road);
    y -= gully(x, z) * smooth(2, 7, near);
    y += z < 101 ? 0.7 * smooth(5.4, 2.6, road) * smooth(50, 62, z) : 0;
    if (pad && near < 8) {
      y = pad.y + (y - pad.y) * smooth(1.2, 8, near);
      if (pad.bank && near < 4 && !within(pad.r, x, z)) { // earth thrown up against the walls, but not in front of the door
        y += 0.85 * smooth(4, 1.4, near) * smooth(pad.r[1] - 0.5, pad.r[1] + 1, z); // every door is at the back
      }
    }
    // Flood bank, worn low in front of the outposts so that they see the river, with a gap for the landing, and the strip of beach under it.
    const gap = smooth(2.4, 5, Math.abs(x - 38));
    y = Math.max(y, (1.2 - 0.6 * smooth(7, 10, Math.abs(x)) * smooth(36, 31, Math.abs(x))) * Math.exp(-(((z - 97) / 2.3) ** 2)) * gap);
    if (z > 97) { const beach = Math.abs(x - 38) < 5 ? -0.8 : -1.3; y += (beach - y) * smooth(97.6, 101, z); if (z > 104) y -= 0.6 * smooth(104, 107, z); }
    const out = Math.max(Math.abs(x), -z) - HALF; if (out > 0) y += out * 0.05 * smooth(100, 70, z);
    return y;
  },
  cover(x, z, dirt, burnt, n2) {
    const shore = smooth(98.5, 101, z + (n2 - 0.5) * 1.5) * smooth(158, 150, z), g = gully(x, z);
    const fx = x + ragged(x, z), fz = z + ragged(z + 60, x); let field = 0; for (const [a, b, c, d] of fields) field = Math.max(field, smooth(0, 1.8, Math.min(fx - a, c - fx, fz - b, d - fz) + (n2 - 0.5)));
    for (const { r, bank } of PADS) if (bank && x > r[0] - 6 && x < r[2] + 6 && z > r[1] - 6 && z < r[3] + 6) { const d = boxDist(r, x, z); if (d < 6) dirt = Math.max(dirt, smooth(5.5, 1.5, d + (n2 - 0.5) * 2)); }
    const pit = boxDist(PIT.r, x, z); if (pit < 7) dirt = Math.max(dirt, smooth(7, 3, pit + n2 * 2));
    dirt = Math.max(dirt, g > 1 ? 0.55 * smooth(0.4, 0.6, n2) : 0, shore * 0.95); // mud, with a little sand in it
    const ash = boxDist([-18, 20, -6, 28], x, z); burnt = Math.max(burnt, smooth(7, 0, ash + n2 * 3) * 0.9);
    return [dirt, field * smooth(1.2, 0.3, g) * (1 - shore), burnt, shore * smooth(147, 140, z) * (0.2 + 0.3 * n2), 0];
  },
};
export const DRESS = (B, ground, kit) => dress(B, ground, { ...kit, bunkers: BUNKERS, pit: PIT });
