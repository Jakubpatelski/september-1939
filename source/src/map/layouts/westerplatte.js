// Westerplatte, Danzig harbour, 1 to 7 September 1939, compressed to 210 x 300 m. Same axes as every map: German side at +Z.
// Here +Z is east (the landward wall), +X is north (the beach) and -X is south (the harbour canal).
// From the wall to the rear: Prom outpost, Guardhouse No. 1, the munitions magazines between their earth banks,
// the bombed Guardhouse No. 5 and the New Barracks.
import { fbm, smooth, clamp } from '../util.js';
import { dress } from './westerplatte-dress.js';

export const NAME = 'Westerplatte, September 1939';
export const SIGNS = ['WARTOWNIA NR 1', 'WESTERPLATTE'];
export const HALF = 150;
export const NORTH = [1, 0];
export const WATER = -1.75;

// A cold, misty dawn by the sea.
export const MOOD = {
  photo: 'skyMist', sun: [0.62, 0.25, 0.74], haze: 0x8f9cab, fog: 0.0048, sunColor: 0xf0dcc4, sunLight: 2.9, sky: 0xa9bad0, ground: 0x4d5250, skyLight: 1.05, reflect: 0.9, relief: 0.8,
  mist: [0.02, -1.5, 1.6], glow: 0.35, wet: 0.8, columns: 0.7, rays: 0.6, exposure: 1.1, cloudShadow: 0,
  motes: null, birds: { count: 16, colour: 0xe4e8ea, high: 17, size: 1.25 }, // gulls
};

export const OBJECTIVES = [
  { id: 'outpost', name: 'Prom outpost', x: 0, z: 86, radius: 12 },
  { id: 'guardhouse', name: 'Guardhouse No. 1', x: 0, z: 42, radius: 12 },
  { id: 'magazines', name: 'Munitions magazines', x: 20, z: -2, radius: 13 },
  { id: 'guardhouse5', name: 'Guardhouse No. 5', x: -21, z: -46, radius: 12 },
  { id: 'barracks', name: 'New Barracks', x: 0, z: -90, radius: 12 },
];

export const ROADS = [
  { w: 2.4, pts: [[-4, 220], [-4, 124], [2, 98], [4, 68], [9.5, 58], [9.5, 34], [4, 16], [2, -2], [-2, -20], [-6, -46], [0, -70], [0, -90]] },
  { w: 1.7, pts: [[-64, 66], [-44, 62], [-14, 61], [6, 63], [28, 58], [44, 62], [60, 62], [78, 68], [104, 70]] },
  { w: 1.8, pts: [[-66, 2], [-50, 4], [-36, 0], [-12, -1], [2, -2], [28, -3], [52, 0], [84, 2], [104, 10]] },
  { w: 1.7, pts: [[-64, -70], [-44, -71], [-20, -73], [0, -72], [24, -74], [46, -74], [70, -68], [96, -60]] },
  { w: 2.1, pts: [[0, -87], [24, -89], [26, -106], [6, -110], [-4, -124], [-4, -220]] },
  { w: 2.1, pts: [[0, -87], [-24, -89], [-26, -106], [6, -110]] },
  { w: 1.6, pts: [[84, 2], [80, -30], [70, -68]] }, // the path behind the dunes
];
export const EMBANKMENT = null;
export const WINDMILL = null;
export const TRAIN = [];
export const VEHICLES = [];

export const TRENCH_SLOPE = 0.8;
export const TRENCHES = [
  // Prom outpost, across the road and the railway siding.
  { r: [-36, 84, -15, 87], d: 1.2 }, { r: [-36, 76, -33, 87], d: 1.2 },
  { r: [6, 87, 22, 90], d: 1.2 }, { r: [19, 81, 22, 90], d: 1.2 }, { r: [19, 81, 36, 84], d: 1.2 },
  // Beside the guardhouse.
  { r: [-23, 49, -8, 52], d: 1.2 }, { r: [13, 49, 27, 52], d: 1.2 },
  // In front of the barracks.
  { r: [-28, -85, -6, -82], d: 1.2 }, { r: [6, -85, 28, -82], d: 1.2 },
  // Drainage ditches in the woods that cover the attack.
  { r: [-37, 98, -34, 119], d: 1.0 }, { r: [32, 98, 35, 119], d: 1.0 }, { r: [60, 82, 63, 106], d: 1.0 },
  // Among the magazines, beside Guardhouse No. 5, and by the dunes.
  { r: [-10, 16, -1, 19], d: 1.2 }, { r: [10, 11, 24, 14], d: 1.2 }, { r: [-14, -30, -4, -27], d: 1.2 }, { r: [-26, -37, -12, -34], d: 1.2 }, { r: [4, -40, 20, -37], d: 1.2 },
  { r: [84, 56, 87, 82], d: 1.0 }, { r: [74, 26, 90, 29], d: 1.2 }, { r: [84, -48, 98, -45], d: 1.2 }, { r: [54, -58, 66, -55], d: 1.0 },
];

export const CRATERS = [
  [-26, 110, 3, .9], [14, 108, 3.4, 1], [-48, 106, 3, .8], [47, 108, 3.2, .8], [22, 118, 3, .9], [-20, 98, 2.6, .7], [12, 98, 2.6, .7], [-46, 116, 2.8, .8], [52, 96, 2.6, .7],
  [-6, 78, 2.2, .6], [14, 75, 2.4, .7], [-45, 86, 2.8, .7], [46, 78, 2.6, .7], [-18, 57, 2, .5], [22, 62, 2, .5], [-28, 38, 3.2, .9], [-44, 34, 3.4, 1],
  [20, 34, 2.4, .6], [-14, -62, 2.4, .6], [16, -78, 2.2, .6], [-36, -78, 2.4, .6], [44, 34, 2.6, .7], [36, -84, 2.4, .6], [-34, -98, 2.6, .7], [34, -100, 2.6, .7], [62, 52, 2.6, .7], [-56, 76, 2.4, .6],
  [-6, 26, 2.6, .7], [30, 22, 3, .9], [-40, 22, 2.8, .8], [14, 3, 2.4, .6], [-14, 8, 2.6, .7], [8, -14, 2.8, .8], [-40, -34, 3.4, 1], [-22, -56, 3.2, .9], [-44, -56, 3, .9], [6, -54, 2.6, .7],
  [30, -46, 2.8, .8], [54, -24, 2.8, .8], [70, 40, 3, .8], [92, 18, 2.6, .7], [84, -14, 2.6, .7], [78, 100, 3, .9], [98, 88, 2.8, .7], [74, -88, 2.8, .7], [-10, -62, 2.6, .7],
];

// Storehouses for shells, each behind banks of earth that would throw a blast upwards. open = the side without a bank.
const store = (id, r, open, doors) => ({ id, r, open, wall: 'brick', color: 0xffffff, roof: 'tile', h: 3.2, barn: true, store: true, doors });
const MAGAZINES = [
  store('magazine-1', [32, 6, 46, 14], 'W', [['W', 10.5, 3], ['E', 10.5], ['S', 39.5]]),
  store('magazine-2', [32, -20, 46, -12], 'W', [['W', -15.5, 3], ['E', -15.5], ['N', 39.5]]),
  store('magazine-3', [-32, 8, -18, 16], 'E', [['E', 12.5, 3], ['W', 12.5], ['S', -24.5]]),
  store('magazine-4', [-34, -22, -20, -14], 'E', [['E', -17.5, 3], ['W', -17.5], ['N', -26.5]]),
  store('magazine-5', [60, -18, 74, -10], 'W', [['W', -13.5, 3], ['E', -13.5], ['S', 67.5]]),
  store('magazine-6', [62, 10, 76, 18], 'W', [['W', 14.5, 3], ['E', 14.5], ['N', 69.5]]),
];

const plaster = 0xe4dbc4, grey = 0xc9c5b8;
export const BUILDINGS = [
  { id: 'guardhouse-1', r: [-6, 37, 6, 46], wall: 'plaster', color: plaster, flat: true, top: 2.5, h: 3.1, flag: true, doors: [['N', 2.5], ['W', 41.5], ['E', 41.5], ['S', -3.5]], part: -1 },
  { id: 'guardhouse-5', r: [-39, -51, -28, -42], wall: 'plaster', color: 0xb9ae9b, ruin: true, doors: [['S', -33.5], ['N', -31.5]] },
  { id: 'guardhouse-2', r: [30, -70, 41, -61], wall: 'plaster', color: plaster, flat: true, top: 2.5, h: 3.1, doors: [['S', 33.5], ['N', 37.5], ['W', -65.5]], part: 36 },
  { id: 'guardhouse-4', r: [46, 49, 57, 58], wall: 'plaster', color: plaster, flat: true, top: 2.5, h: 3.1, doors: [['S', 53.5], ['N', 49.5], ['W', 53.5]], part: 51 },
  { id: 'barracks', r: [-20, -102, 20, -92], wall: 'plaster', color: grey, flat: true, top: 3.4, h: 3.4, doors: [['S', -8.5], ['S', 8.5], ['N', 4.5], ['N', -14.5], ['E', -96.5], ['W', -96.5]], part: 0 },
  { id: 'power-station', r: [-60, 52, -49, 61], wall: 'brick', color: 0xffffff, roof: 'tile', h: 4, doors: [['E', 56.5], ['N', -54.5], ['S', -52.5]] },
  { id: 'old-barracks', r: [-60, -88, -46, -79], wall: 'brick', color: 0xffffff, roof: 'tile', h: 3.4, doors: [['S', -53.5], ['N', -50.5], ['E', -83.5]], part: -56 },
  { id: 'officers-casino', r: [48, -89, 61, -80], wall: 'plaster', color: 0xe9e2cf, roof: 'tile', h: 3.4, doors: [['S', 54.5], ['N', 51.5], ['W', -84.5]], part: 57 },
  { id: 'quarters', r: [30, 65, 42, 73], wall: 'plaster', color: 0xdccfae, roof: 'tile', doors: [['N', 36.5], ['S', 33.5]], part: 38 },
  { id: 'siding-shed', r: [-30, 67, -19, 76], wall: 'plank', color: 0x75614a, roof: 'shingle', h: 3.4, barn: true, doors: [['S', -24.5, 3], ['N', -24.5, 3], ['E', 71.5]] },
  { id: 'warehouse-1', r: [-79, 72, -68, 92], wall: 'brick', color: 0xffffff, roof: 'tile', h: 4.2, doors: [['E', 77.5], ['E', 86.5], ['S', -73.5]] },
  { id: 'warehouse-2', r: [-79, 28, -68, 48], wall: 'brick', color: 0xffffff, roof: 'tile', h: 4.2, doors: [['E', 33.5], ['E', 42.5], ['N', -73.5]] },
  ...MAGAZINES,
  // The old coastal battery on the beach.
  { id: 'fort', r: [86, -34, 99, -25], wall: 'plaster', color: 0x9d9b92, flat: true, top: 0.9, h: 2.9, doors: [['W', -29.5], ['S', 89.5], ['N', 95.5]], part: 93 },
  { id: 'villa', r: [84, 34, 96, 43], wall: 'plaster', color: 0xe0d3b4, roof: 'tile', h: 3.4, doors: [['S', 87.5], ['N', 92.5], ['W', 38.5]], part: 90 },
  { id: 'warehouse-3', r: [-79, -60, -68, -40], wall: 'brick', color: 0xffffff, roof: 'tile', h: 4.2, doors: [['E', -54.5], ['E', -45.5], ['N', -73.5]] },
  { id: 'warehouse-4', r: [-79, 4, -68, 24], wall: 'brick', color: 0xffffff, roof: 'tile', h: 4.2, doors: [['E', 9.5], ['E', 18.5], ['S', -73.5]] },
];

export const WALLS = [
  // Prom
  ['sandbag', -8, 91, -3, 91], ['sandbag', -10, 82, -6, 82], ['sandbag', 6, 79, 11, 79], ['sandbag', -4, 75, 0, 75], ['sandbag', 24, 88, 28, 88],
  // Round Guardhouse No. 1
  ['sandbag', -5, 51, -2, 51], ['sandbag', 2, 51, 6, 51], ['sandbag', -11, 44, -11, 48], ['sandbag', -6, 33, -2, 33], ['sandbag', 13, 39, 13, 43], ['sandbag', 3, -59, 7, -59], ['sandbag', -4, 60, 0, 60],
  // Other guardhouses
  ['sandbag', 32, -58, 37, -58], ['sandbag', 48, 61, 52, 61], ['sandbag', -40, 34, -36, 34], ['sandbag', 26, -67, 26, -63],
  // Barracks
  ['sandbag', -12, -89, -7, -89], ['sandbag', 6, -89, 11, -89], ['sandbag', -4, -80, 4, -80], ['sandbag', -10, -106, -6, -106], ['sandbag', 8, -106, 12, -106], ['sandbag', -31, -92, -31, -88], ['sandbag', 31, -92, 31, -88],
  ['fence', -46, 44, -46, 50], ['fence', 28, 76, 40, 76], ['fence', -64, -76, -64, -88], ['fence', 64, -76, 64, -90],
  ['stone', -62, 68, -52, 68], ['stone', 44, 44, 52, 44], ['stone', -22, -68, -16, -68], ['stone', 14, -68, 20, -68],
  // More cover close to the places that are fought over
  ['sandbag', -10, 92, -6, 92], ['sandbag', 7, 96, 12, 96], ['sandbag', -1, 78, 3, 78], ['sandbag', -14, -79, -10, -79], ['sandbag', 10, -79, 14, -79], ['sandbag', 23, -98, 23, -94.5], ['sandbag', 18, -6, 22, -6], ['sandbag', 9, 0, 9, 3],
  // Magazines
  ['sandbag', 12, 7, 17, 7], ['sandbag', 25, 3, 25, 7], ['sandbag', 12, -10, 17, -10], ['sandbag', 26, -11, 26, -7], ['sandbag', -8, 6, -4, 6], ['sandbag', -10, -8, -6, -8], ['sandbag', 5, 24, 9, 24], ['stone', 50, 4, 56, 4],
  // Guardhouse No. 5
  ['sandbag', -25, -41, -25, -37.5], ['sandbag', -16, -50, -11, -50], ['sandbag', -28, -54, -23, -54], ['sandbag', -44, -44, -44, -40], ['sandbag', 6, -47, 10, -47],
  // Towards the beach and the canal
  ['sandbag', 86, 31, 91, 31], ['sandbag', 88, -22, 93, -22], ['sandbag', 78, 88, 83, 88], ['stone', 98, 32, 98, 44], ['stone', -62, 30, -62, 40], ['fence', -64, -28, -64, -18], ['stone', -58, -30, -50, -30],
].map(([t, a, b, c, d]) => [t, Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]);

export const PROPS = [
  ['logs', -24, 102, 0], ['logs', 8, 103, 1], ['logs', -46, 98, 0], ['logs', 24, 102, 0], ['logs', 44, 101, 0], ['logs', -14, 108, 1], ['logs', 38, 110, 0], ['logs', -44, 110, 1], ['logs', 18, 113, 0], ['logs', 56, 114, 0],
  ['logs', 28, 40, 1], ['logs', -26, 44, 0], ['logs', -58, 40, 0], ['logs', 60, 36, 1], ['logs', -40, 72, 1], ['logs', 48, 72, 0],
  ['crates', -16, 72, 0], ['crates', -64, 78, 0], ['crates', -64, 84, 0], ['crates', -64, 36, 0], ['crates', -64, 44, 0], ['crates', -46, 57, 0], ['crates', 12, 60, 0], ['crates', -12, -58, 0], ['crates', 22, -64, 0],
  ['crates', -34, -88, 0], ['crates', 36, -92, 0], ['crates', -20, -110, 0], ['crates', 16, -114, 0], ['crates', -8, -118, 0], ['crates', 44, -60, 0],
  ['sleepers', -17, 94, 0], ['sleepers', -7.6, 68, 0], ['sleepers', -17, 62, 0],
  ['wagon', -38, 58, 0], ['wagon', 25, -98, 1],
  ['logs', 20, 26, 0], ['logs', -48, 34, 1], ['logs', 48, 32, 0], ['logs', 26, -30, 1], ['logs', -48, -12, 0], ['logs', 40, -54, 0], ['logs', 72, 84, 1], ['logs', 88, 98, 0], ['logs', 74, 50, 0], ['logs', 96, -8, 1], ['logs', 72, -42, 0], ['logs', -58, 24, 1], ['logs', 82, -76, 1],
  ['crates', 28, 0, 0], ['crates', 18, 3, 0], ['logs', 8, 82, 1], ['logs', -9, 84, 0], ['crates', 25, -86, 0], ['crates', -4, -84, 0], ['crates', 28, -17, 0], ['crates', -14, 14, 0], ['crates', -16, -19, 0], ['crates', 10, 2, 0], ['crates', 56, -12, 0], ['crates', 58, 13, 0], ['crates', -64, -44, 0], ['crates', -64, 14, 0], ['crates', -6, -34, 0], ['crates', 82, 40, 0], ['crates', 81, -28, 0], ['crates', -42, -48, 0],
  ['wagon', 8, -24, 0], ['wagon', -44, 6, 1], ['wagon', 54, -4, 1],
  ['sleepers', -18, 28, 0], ['sleepers', 12, -57, 0],
];

const lime = (l) => l.map(([x, z, s]) => ['lime', x, z, s]);
export const TREES = [
  ...lime([[-14, -70, 1], [16, -60, 1.1], [26, 56, 1], [-28, 60, .95], [42, 38, 1.15], [-46, -72, 1.05], [44, -72, 1], [-32, 54, 1], [18, 70, 1], [62, -66, 1.1], [-58, -66, 1]]),
  ['birch', 66, 72, 1], ['birch', 68, 44, .9], ['birch', 70, 88, 1], ['birch', -44, 68, 1], ['birch', 12, 68, .9],
  ...lime([[-10, 28, 1], [22, 32, 1.1], [54, -28, 1], [-8, -60, 1.05], [16, -30, 1], [100, 50, 1], [-54, -34, 1.1], [30, -58, 1]]),
  ['pine', 106, 24, .8], ['pine', 107, -12, .75], ['pine', 106, 60, .8], ['pine', 107, -48, .75], ['pine', 106, 96, .8], ['birch', 104, -74, 1],
];
export const ORCHARD = [];
export const WOODS = [
  { r: [-62, 95, -17, 121], n: 35, lime: 0.15 }, { r: [8, 94, 106, 121], n: 65, lime: 0.12 }, 
  // Gaps for the siding and the two truck roads.
  { r: [-64, 128, -15, 148], n: 30, lime: 0.05 }, { r: [-1.5, 128, 78, 148], n: 46, lime: 0.05 }, { r: [84, 128, 112, 148], n: 17, lime: 0.05 },
  { r: [46, 70, 106, 92], n: 32, lime: 0.15 }, { r: [58, 24, 82, 60], n: 27, lime: 0.1 }, { r: [-58, 18, -36, 46], n: 19, lime: 0.2 }, { r: [12, 20, 54, 34], n: 16, lime: 0.2 }, { r: [-60, 78, -40, 94], n: 11, lime: 0.2 },
  { r: [50, -60, 106, -36], n: 40, lime: 0.1 }, { r: [6, -66, 50, -26], n: 30, lime: 0.15 }, { r: [-62, -66, -42, -8], n: 22, lime: 0.2 }, { r: [78, -24, 106, 0], n: 11 }, { r: [46, -92, 106, -62], n: 30, lime: 0.2 },
  { r: [-66, -148, 108, -112], n: 216, lime: 0.05 }, { r: [-64, -112, -32, -92], n: 14, lime: 0.2 }, { r: [34, -112, 106, -94], n: 32, lime: 0.1 },
];

// Undergrowth in the woods and grass on the dunes.
export const PLANTS = [
  ...WOODS.map(({ r }, i) => ({ kind: i % 3 === 1 ? 'bush' : 'fern', r, density: i % 3 === 1 ? 0.25 : 0.5 })),
  { kind: 'dune', r: [96, -146, 116, 146] },
];

const row = (z, xs) => xs.map((x) => [x, z]);
const REAR = [...row(-124, [-34, -26, -18, 4, 12, 20, 28, 36]), ...row(-130, [-30, -22, -14, 0, 8, 16, 24, 32])];
// Where the battle begins: the Germans behind the boundary wall, the Poles behind Guardhouse No. 1.
export const SPAWNS = {
  poland: [...row(32, [-27, -16, 17, 24]), ...row(23, [-24, -10, 14, 26]), ...row(28, [-44, 52])],
  germany: [...row(133, [-58, -40, -28, -20, 6, 30, 58, 72, 100]), ...row(139, [-50, -34, -22, 10, 22, 36, 66, 90])],
};
export const PHASE_SPAWNS = {
  outpost: SPAWNS,
  guardhouse: { germany: [...row(96, [-46, -31, -18, 14, 27, 42, 64]), ...row(104, [-30, 28, 46, 76])], poland: [[-38, -4], [-10, -5], [-12, -14], [9, -18], [24, -23], [48, -4], [54, 8], [-46, 14]] },
  magazines: { germany: [...row(50.5, [-20, -12, 16, 24]), ...row(56, [-40, -30, 36, 42]), [66, 44], [78, 52]], poland: [[-10, -52], [8, -50], [20, -52], [34, -52], [48, -46], [60, -40], [-16, -56], [76, -44]] },
  guardhouse5: { germany: [[-48, 8], [-37, 4], [-12, 4], [6, 4], [20, 5], [54, 8], [-56, -6], [54, -8]], poland: [[-44, -90], [-30, -96], [-28, -86], [28, -92], [-10, -108], [6, -108], [40, -84], [-52, -84]] },
  barracks: { germany: [[-46, -46], [-22, -35.5], [-8, -36], [12, -38.5], [30, -40], [46, -40], [-40, -54], [62, -50]], poland: REAR },
};

// Closed to everyone: the canal and the sea.
export const BLOCKS = [[-154, -154, -84.4, 154], [123.5, -154, 154, 154]];

// For scripted events: the siding (runs along z at this x), the battleship's two gun turrets, and the roads by which lorries bring men up to the wall.
export const SCENE = {
  hideSpawns: true,
  track: { x: -12, from: 176, to: 98 }, guns: [[-111, 8.2, 31], [-111, 8.2, 89]],
  trucks: [{ path: [[-4, 215], [-4, 140]], near: 118 }, { path: [[81, 215], [81, 140]] }],
  endings: [[2, 66], [2, -28], [40, -2], [-14, -78]],
};

const flat = (x, z) => { let d = 9; for (const { r } of BUILDINGS) d = Math.min(d, Math.max(r[0] - x, x - r[2], r[1] - z, z - r[3])); return smooth(2, 8, d); };
const wood = (x, z) => { let d = -3; for (const { r } of WOODS) if (x > r[0] - 3 && x < r[2] + 3 && z > r[1] - 3 && z < r[3] + 3) d = Math.max(d, Math.min(x - r[0], r[2] - x, z - r[1], r[3] - z)); return d > -3 ? smooth(-3, 4, d) : 0; };
// Earth banks round the magazines, on every side but the open one.
function banks(x, z) {
  let y = 0;
  for (const { r, open } of MAGAZINES) {
    const d = Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3])); if (d > 9) continue;
    const s = open === 'W' ? smooth(r[0] - 1, r[0] + 2, x) : smooth(r[2] + 1, r[2] - 2, x);
    const side = z > r[1] - 1 && z < r[3] + 1 ? 1 - smooth(2.2, 1.2, Math.abs(z - (r[1] + r[3]) / 2)) : 1; // a gap opposite the back door
    y = Math.max(y, 2.5 * smooth(2.4, 5, d) * smooth(8.6, 6, d) * s * side);
  }
  return y;
}

export const LAND = {
  height(x, z) {
    const out = Math.max(Math.abs(z) - HALF, 0), west = smooth(-82, -66, x);
    let y = (0.35 + 0.65 * wood(x, z)) * (fbm(x / 17 + 80, z / 17 + 12) - 0.5) * 1.3 * west * flat(x, z) * smooth(112, 104, x);
    y = Math.max(y, banks(x, z));
    y += 2.0 * Math.exp(-(((x - 109) / 4.5) ** 2)) * (0.65 + 0.35 * Math.sin(z / 9 + Math.sin(z / 23) * 2)); // dunes
    y += out * 0.03;
    if (x > 115) y -= (x - 115) * 0.16;
    if (x < -84) y -= clamp((-84 - x) / 2, 0, 1) * 4.5 - (x < -152 ? clamp((-152 - x) / 8, 0, 1) * 5 : 0);
    return y;
  },
  cover(x, z, dirt, burnt, n2) {
    const sand = smooth(103, 110, x + (n2 - 0.5) * 6), needles = wood(x, z);
    dirt = Math.max(dirt, sand, smooth(-62, -66, x + (n2 - 0.5) * 4));
    dirt = Math.max(dirt, smooth(3.4, 1.6, Math.abs(x + 12) + n2) * (z > 60 ? 1 : 0)); // siding
    dirt = Math.max(dirt, needles * smooth(0.42, 0.66, fbm(x / 7, z / 7, 0, 3)) * 0.75);
    const g5 = Math.hypot(Math.max(-39 - x, 0, x + 28), Math.max(-51 - z, 0, z + 42)); burnt = Math.max(burnt, smooth(9, 0, g5 + n2 * 3) * 0.85);
    return [dirt, 0, burnt, sand, needles];
  },
};
export const DRESS = dress;
