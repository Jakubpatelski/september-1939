// Westerplatte, Danzig harbour, 1 to 7 September 1939, compressed to 200 x 200 m. Same axes as every map: German side at +Z.
// Here +Z is east (the landward wall), +X is north (the beach) and -X is south (the harbour canal).
import { fbm, smooth, clamp } from '../util.js';
import { dress } from './westerplatte-dress.js';

export const NAME = 'Westerplatte, September 1939';
export const SIGNS = ['WARTOWNIA NR 1', 'WESTERPLATTE'];
export const HALF = 100;
export const NORTH = [1, 0];
export const WATER = -1.75;

export const OBJECTIVES = [
  { id: 'outpost', name: 'Prom outpost', x: 0, z: 38, radius: 12 },
  { id: 'guardhouse', name: 'Guardhouse No. 1', x: 0, z: -6, radius: 12 },
  { id: 'barracks', name: 'New Barracks', x: 0, z: -50, radius: 12 },
];

export const ROADS = [
  { w: 2.4, pts: [[-4, 130], [-4, 76], [2, 50], [4, 20], [9.5, 10], [9.5, -14], [0, -30], [0, -50]] },
  { w: 1.7, pts: [[-64, 18], [-44, 14], [-14, 13], [6, 15], [28, 10], [44, 14], [60, 14], [78, 20]] },
  { w: 1.7, pts: [[-64, -30], [-44, -31], [-20, -33], [0, -32], [24, -34], [46, -34], [70, -28]] },
  { w: 2.1, pts: [[0, -47], [24, -49], [26, -66], [6, -70], [-4, -84], [-4, -130]] },
  { w: 2.1, pts: [[0, -47], [-24, -49], [-26, -66], [6, -70]] },
];
export const EMBANKMENT = null;
export const WINDMILL = null;
export const TRAIN = [];
export const VEHICLES = [];

export const TRENCH_SLOPE = 0.8;
export const TRENCHES = [
  // Prom outpost, across the road and the railway siding.
  { r: [-36, 36, -15, 39], d: 1.2 }, { r: [-36, 28, -33, 39], d: 1.2 },
  { r: [6, 39, 22, 42], d: 1.2 }, { r: [19, 33, 22, 42], d: 1.2 }, { r: [19, 33, 36, 36], d: 1.2 },
  // Beside the guardhouse.
  { r: [-23, 1, -8, 4], d: 1.2 }, { r: [13, 1, 27, 4], d: 1.2 },
  // In front of the barracks.
  { r: [-28, -45, -6, -42], d: 1.2 }, { r: [6, -45, 28, -42], d: 1.2 },
  // Drainage ditches in the woods that cover the attack.
  { r: [-37, 50, -34, 71], d: 1.0 }, { r: [32, 50, 35, 71], d: 1.0 }, { r: [60, 34, 63, 58], d: 1.0 },
];

export const CRATERS = [
  [-26, 62, 3, .9], [14, 60, 3.4, 1], [-48, 58, 3, .8], [47, 60, 3.2, .8], [22, 70, 3, .9], [-20, 50, 2.6, .7], [12, 50, 2.6, .7], [-46, 68, 2.8, .8], [52, 48, 2.6, .7],
  [-6, 30, 2.2, .6], [14, 27, 2.4, .7], [-45, 38, 2.8, .7], [46, 30, 2.6, .7], [-18, 9, 2, .5], [22, 14, 2, .5], [-28, -10, 3.2, .9], [-44, -14, 3.4, 1],
  [20, -14, 2.4, .6], [-14, -22, 2.4, .6], [16, -38, 2.2, .6], [-36, -38, 2.4, .6], [44, -14, 2.6, .7], [36, -44, 2.4, .6], [-34, -58, 2.6, .7], [34, -60, 2.6, .7], [62, 4, 2.6, .7], [-56, 28, 2.4, .6],
];

const plaster = 0xe4dbc4, grey = 0xc9c5b8;
export const BUILDINGS = [
  { id: 'guardhouse-1', r: [-6, -11, 6, -2], wall: 'plaster', color: plaster, flat: true, top: 2.5, h: 3.1, flag: true, doors: [['N', 2.5], ['W', -6.5], ['E', -6.5], ['S', -3.5]], part: -1 },
  { id: 'guardhouse-5', r: [-42, -27, -31, -18], wall: 'plaster', color: 0xb9ae9b, ruin: true, doors: [['S', -36.5], ['N', -34.5]] },
  { id: 'guardhouse-2', r: [30, -30, 41, -21], wall: 'plaster', color: plaster, flat: true, top: 2.5, h: 3.1, doors: [['S', 33.5], ['N', 37.5], ['W', -25.5]], part: 36 },
  { id: 'guardhouse-4', r: [46, 1, 57, 10], wall: 'plaster', color: plaster, flat: true, top: 2.5, h: 3.1, doors: [['S', 53.5], ['N', 49.5], ['W', 5.5]], part: 51 },
  { id: 'barracks', r: [-20, -62, 20, -52], wall: 'plaster', color: grey, flat: true, top: 3.4, h: 3.4, doors: [['S', -8.5], ['S', 8.5], ['N', 4.5], ['N', -14.5], ['E', -56.5], ['W', -56.5]], part: 0 },
  { id: 'power-station', r: [-60, 4, -49, 13], wall: 'brick', color: 0xffffff, roof: 'tile', h: 4, doors: [['E', 8.5], ['N', -54.5], ['S', -52.5]] },
  { id: 'old-barracks', r: [-60, -48, -46, -39], wall: 'brick', color: 0xffffff, roof: 'tile', h: 3.4, doors: [['S', -53.5], ['N', -50.5], ['E', -43.5]], part: -56 },
  { id: 'officers-casino', r: [48, -49, 61, -40], wall: 'plaster', color: 0xe9e2cf, roof: 'tile', h: 3.4, doors: [['S', 54.5], ['N', 51.5], ['W', -44.5]], part: 57 },
  { id: 'quarters', r: [30, 17, 42, 25], wall: 'plaster', color: 0xdccfae, roof: 'tile', doors: [['N', 36.5], ['S', 33.5]], part: 38 },
  { id: 'siding-shed', r: [-30, 19, -19, 28], wall: 'plank', color: 0x75614a, roof: 'shingle', h: 3.4, barn: true, doors: [['S', -24.5, 3], ['N', -24.5, 3], ['E', 23.5]] },
  { id: 'warehouse-1', r: [-79, 24, -68, 44], wall: 'brick', color: 0xffffff, roof: 'tile', h: 4.2, doors: [['E', 29.5], ['E', 38.5], ['S', -73.5]] },
  { id: 'warehouse-2', r: [-79, -20, -68, 0], wall: 'brick', color: 0xffffff, roof: 'tile', h: 4.2, doors: [['E', -14.5], ['E', -5.5], ['N', -73.5]] },
];

export const WALLS = [
  // Prom
  ['sandbag', -8, 43, -3, 43], ['sandbag', -10, 34, -6, 34], ['sandbag', 6, 31, 11, 31], ['sandbag', -4, 27, 0, 27], ['sandbag', 24, 40, 28, 40],
  // Round Guardhouse No. 1
  ['sandbag', -5, 3, -2, 3], ['sandbag', 2, 3, 6, 3], ['sandbag', -11, -4, -11, 0], ['sandbag', -6, -15, -2, -15], ['sandbag', 13, -9, 13, -5], ['sandbag', 3, -19, 7, -19], ['sandbag', -4, 12, 0, 12],
  // Other guardhouses
  ['sandbag', 32, -18, 37, -18], ['sandbag', 48, 13, 52, 13], ['sandbag', -40, -14, -36, -14], ['sandbag', 26, -27, 26, -23],
  // Barracks
  ['sandbag', -12, -49, -7, -49], ['sandbag', 6, -49, 11, -49], ['sandbag', -4, -40, 4, -40], ['sandbag', -10, -66, -6, -66], ['sandbag', 8, -66, 12, -66], ['sandbag', -31, -52, -31, -48], ['sandbag', 31, -52, 31, -48],
  ['fence', -46, -4, -46, 2], ['fence', 28, 28, 40, 28], ['fence', -64, -36, -64, -48], ['fence', 64, -36, 64, -50],
  ['stone', -62, 20, -52, 20], ['stone', 44, -4, 52, -4], ['stone', -22, -28, -16, -28], ['stone', 14, -28, 20, -28],
].map(([t, a, b, c, d]) => [t, Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]);

export const PROPS = [
  ['logs', -24, 54, 0], ['logs', 8, 55, 1], ['logs', -46, 50, 0], ['logs', 24, 54, 0], ['logs', 44, 53, 0], ['logs', -14, 60, 1], ['logs', 38, 62, 0], ['logs', -44, 62, 1], ['logs', 18, 65, 0], ['logs', 56, 66, 0],
  ['logs', 28, -8, 1], ['logs', -26, -4, 0], ['logs', -58, -8, 0], ['logs', 60, -12, 1], ['logs', -40, 24, 1], ['logs', 48, 24, 0],
  ['crates', -16, 24, 0], ['crates', -64, 30, 0], ['crates', -64, 36, 0], ['crates', -64, -12, 0], ['crates', -64, -4, 0], ['crates', -46, 9, 0], ['crates', 12, 12, 0], ['crates', -12, -18, 0], ['crates', 22, -24, 0],
  ['crates', -34, -48, 0], ['crates', 36, -52, 0], ['crates', -20, -70, 0], ['crates', 16, -74, 0], ['crates', -8, -78, 0], ['crates', 44, -20, 0],
  ['sleepers', -17, 46, 0], ['sleepers', -7.6, 20, 0], ['sleepers', -17, 14, 0],
  ['wagon', -38, 10, 0], ['wagon', 25, -58, 1],
];

const lime = (l) => l.map(([x, z, s]) => ['lime', x, z, s]);
export const TREES = [
  ...lime([[-14, -30, 1], [16, -20, 1.1], [26, 8, 1], [-28, 12, .95], [42, -10, 1.15], [-46, -32, 1.05], [44, -32, 1], [-32, 6, 1], [18, 22, 1], [62, -26, 1.1], [-58, -26, 1]]),
  ['birch', 66, 24, 1], ['birch', 68, -4, .9], ['birch', 70, 40, 1], ['birch', -44, 20, 1], ['birch', 12, 20, .9],
];
export const ORCHARD = [];
export const WOODS = [
  { r: [-62, 47, -17, 73], n: 24, lime: 0.25 }, { r: [8, 46, 74, 73], n: 30, lime: 0.25 }, { r: [-64, 80, 78, 98], n: 62, lime: 0.1 },
  { r: [46, 16, 72, 44], n: 13, lime: 0.3 }, { r: [46, -36, 72, -14], n: 10, lime: 0.3 }, { r: [-58, -16, -46, 2], n: 5, lime: 0.3 }, { r: [-60, 30, -40, 46], n: 8, lime: 0.3 },
  { r: [-66, -98, 74, -72], n: 95, lime: 0.15 }, { r: [-64, -72, -32, -52], n: 10, lime: 0.2 }, { r: [34, -72, 72, -54], n: 11, lime: 0.2 },
];

const row = (z, xs) => xs.map((x) => [x, z]);
export const SPAWNS = {
  poland: [...row(-84, [-34, -26, -18, 4, 12, 20, 28, 36]), ...row(-90, [-30, -22, -14, 0, 8, 16, 24, 32])],
  germany: [...row(86, [-46, -38, -28, -18, 6, 18, 28, 40]), ...row(92, [-42, -32, -22, 2, 12, 22, 34, 46])],
};
export const PHASE_SPAWNS = {
  outpost: { germany: SPAWNS.germany, poland: [...row(-16, [-27, -16, 17, 24]), ...row(-25, [-24, -8, 8, 24]), ...row(-36, [-12, 12])] },
  guardhouse: { germany: [...row(48, [-46, -31, -18, 14, 27, 42]), ...row(56, [-30, -4, 28, 46])], poland: [...row(-66, [-30, -16, -2, 16, 30]), ...row(-70, [-34, -12, 0, 12, 34])] },
  barracks: { germany: [...row(-9, [-26, -20, -15, 17, 25]), ...row(-15, [-24, -18, 24, 10, 28])], poland: SPAWNS.poland },
};

// Closed to everyone: the canal and the sea.
export const BLOCKS = [[-104, -104, -84.4, 104], [87.5, -104, 104, 104]];

// For scripted events: the siding (runs along z at this x) and the battleship's two gun turrets.
export const SCENE = { track: { x: -12, from: 128, to: 50 }, guns: [[-111, 8.2, 66], [-111, 8.2, 124]] };

export const LAND = {
  height(x, z) {
    const woods = Math.max(smooth(47, 56, z), smooth(-68, -78, z)), out = Math.max(Math.abs(z) - HALF, 0);
    let y = woods * (fbm(x / 17 + 80, z / 17 + 12) - 0.5) * 1.5 * smooth(-82, -66, x);
    y += 1.7 * Math.exp(-(((x - 73) / 4.5) ** 2)) * (0.65 + 0.35 * Math.sin(z / 9 + Math.sin(z / 23) * 2)); // dunes
    y += out * 0.03;
    if (x > 79) y -= (x - 79) * 0.16;
    if (x < -84) y -= clamp((-84 - x) / 2, 0, 1) * 4.5 - (x < -152 ? clamp((-152 - x) / 8, 0, 1) * 5 : 0);
    return y;
  },
  cover(x, z, dirt, burnt, n2) {
    dirt = Math.max(dirt, smooth(71, 77, x + (n2 - 0.5) * 5), smooth(-62, -66, x + (n2 - 0.5) * 4));
    dirt = Math.max(dirt, smooth(3.4, 1.6, Math.abs(x + 12) + n2) * (z > 12 ? 1 : 0)); // siding
    dirt = Math.max(dirt, Math.max(smooth(47, 54, z), smooth(-68, -76, z)) * smooth(0.42, 0.66, fbm(x / 7, z / 7, 0, 3)) * 0.75); // forest floor
    const g5 = Math.hypot(Math.max(-42 - x, 0, x + 31), Math.max(-27 - z, 0, z + 18)); burnt = Math.max(burnt, smooth(7, 0, g5 + n2 * 3) * 0.85);
    return [dirt, 0, burnt];
  },
};
export const DRESS = dress;
