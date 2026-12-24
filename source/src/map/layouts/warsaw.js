// Warsaw, Ochota district, 8 and 9 September 1939, compressed to 200 x 200 m. German side at +Z (south-west), city centre at -Z.
// Grojecka Street runs up the middle. Opaczewska and Kopinska streets cross it, and Narutowicz Square closes the north end.
// South of the Opaczewska barricade the city goes on: tenements, the Zieleniak market and a side street where German trucks unload.
import { fbm, noise, smooth, clamp, rng } from '../util.js';
import { dress, surfaces } from './warsaw-city.js';

export const NAME = 'Warsaw, September 1939';
export const SIGNS = ['UL. GRÓJECKA', 'PL. NARUTOWICZA'];
export const HALF = 100;
export const NORTH = [0, -1];
export const CITY = true;
export const SURFACES = surfaces;

// Low sun in the south-west behind the smoke of burning suburbs.
export const MOOD = {
  sun: [-0.40, 0.55, 0.73], haze: 0xa7abae, fog: 0.0062, sunColor: 0xfff0de, sunLight: 4.8, sky: 0xb4bfcc, ground: 0x66645f, skyLight: 1.15, reflect: 0.85,
  tint: [0.72, 0.73, 0.74], smoke: 0.5, relief: 0.8, photo: 'skySmoke', mist: [0.006, 0, 5], glow: 0.3, wet: 0.6, cloudShadow: 0,
  motes: { count: 320, colour: 0x6f6a64, size: 0.035, wind: 0.5, fall: 0.35 }, birds: null, // ash
};

export const OBJECTIVES = [
  { id: 'outpost', name: 'Opaczewska barricade', x: 0, z: 37, radius: 12 },
  { id: 'crossing', name: 'Kopińska crossing', x: 0, z: -7, radius: 12 },
  { id: 'square', name: 'Narutowicz Square', x: 0, z: -56, radius: 13 },
];

// Streets, for the maps in the menu and the ground cover. w is half the width of the roadway.
export const ROADS = [
  { w: 7.5, pts: [[0, 145], [0, -44]] },
  { w: 4, pts: [[-60, 37], [60, 37]] },
  { w: 4, pts: [[-60, -7], [60, -7]] },
  { w: 4, pts: [[-60, 80], [60, 80]] },
  { w: 3, pts: [[-55, 139], [-55, -100]] },
  { w: 3, pts: [[55, 139], [55, -100]] },
  { w: 3, pts: [[-55, -42], [55, -42]] },
  { w: 3.5, pts: [[-32, -44], [-32, -78], [32, -78], [32, -44]] },
  { w: 3.5, pts: [[-20, -78], [-20, -130]] }, { w: 3.5, pts: [[20, -78], [20, -130]] },
  { w: 5, pts: [[0, -44], [0, -78]] },
];
export const EMBANKMENT = null, WINDMILL = null, TRAIN = [];

export const TRENCH_SLOPE = 0.8;
export const TRENCHES = [
  { r: [-24, -52, -9, -49], d: 1.2 }, { r: [9, -52, 24, -49], d: 1.2 }, // across the lawns of the square
];
export const CRATERS = [
  [4.5, 52, 2.6, 0.9], [-5, 63, 3, 1], [3, 74, 2.6, 0.8], [-4, 25, 2.4, 0.7], [4.6, 13, 2.2, 0.6], [-4.4, -21, 2.4, 0.7], [3.4, -34, 2.2, 0.6], [30, 37, 2.4, 0.7], [-34, -7, 2.4, 0.7], [54, 14, 2.4, 0.7],
  [-55, 8, 2.2, 0.6], [-18, -62, 3, 0.9], [15, -66, 2.8, 0.8], [-54, 66, 2.2, 0.6], [31, 67, 2.6, 0.7], [-25, 80, 2.6, 0.7], [34, 81, 2.4, 0.6], [55, 57, 2.2, 0.6], [-55, -30, 2.2, 0.6], [55, -56, 2.4, 0.6],
];

// Heaps of fallen masonry: x, z, half-width, half-depth, height. They are ground, so everyone can climb them.
export const MOUNDS = [
  [-10.5, 26, 5, 5.5, 2.1], [-25, 32.5, 6, 3.2, 1.7], [10, -36, 4.5, 4.5, 1.7], [-49.5, -20, 4, 5.5, 1.7], [36.5, -66, 4, 6, 1.9], [30, 46, 5, 2.2, 1], [9.5, 56, 3.6, 4.6, 1.6], [-14, 83.5, 3.5, 2.6, 1], [51, 24, 3.4, 4.6, 1.5], [-3, -30, 3, 2.4, 0.7], [27, 8, 3, 3, 1],
];

// Tenements. front = the street side. faces = other sides with windows. gate = a passage through to the yard. cut = floors left standing, bay by bay.
// up = stairs to a first-floor flat whose windows can be fired from.
const T = (id, r, front, o = {}) => ({ id, r, front, own: true, floors: 4, color: 0xb9a78a, ...o });
export const BUILDINGS = [
  // Opaczewska to Kopinska
  T('corner-east', [11, 15, 23, 30], 'W', { up: true, sound: true, floors: 4, color: 0xc2ad86, faces: 'SE', gate: true, shops: ['PIEKARNIA', 'APTEKA'] }),
  T('house-east', [11, 0, 23, 15], 'W', { floors: 5, color: 0x9c8f86, faces: 'NE', shops: ['KAWIARNIA', 'KSIĘGARNIA'], burnt: 0.2 }),
  T('wing-east', [23, 20, 38, 30], 'S', { sound: true, floors: 3, color: 0xa98a72, faces: 'N', gate: true, shops: ['FRYZJER', 'SKŁAD WĘGLA'] }),
  T('back-east-1', [38, 15, 50, 30], 'E', { sound: true, floors: 4, color: 0xb5a893, faces: 'SW', shops: ['MLECZARNIA', 'SZEWC'], cut: [4, 4, 3, 1, 2], back: [4, 4, 4, 3, 2] }),
  T('back-east-2', [38, 0, 50, 15], 'E', { floors: 4, color: 0x8d8478, faces: 'NW', gate: true, shops: ['TOWARY KOLONIALNE', 'KRAWIEC'] }),
  T('corner-west', [-23, 15, -11, 30], 'E', { floors: 5, color: 0xb79c7c, faces: 'SW', shops: ['RESTAURACJA', 'TYTOŃ'], cut: [5, 4, 2, 1, 1], back: [5, 5, 4, 3, 2] }),
  T('house-west', [-23, 0, -11, 15], 'E', { up: true, sound: true, floors: 5, color: 0xa7a08e, faces: 'NW', gate: true, shops: ['ZEGARMISTRZ', 'GALANTERIA'], burnt: 0.1 }),
  T('wing-west', [-38, 20, -23, 30], 'S', { floors: 4, color: 0x9a7864, faces: 'N', shops: ['PIWIARNIA', 'STOLARZ'], burnt: 0.75 }),
  T('back-west-1', [-50, 15, -38, 30], 'W', { sound: true, floors: 4, color: 0xb1a27f, faces: 'SE', gate: true, shops: ['PIEKARNIA', 'RZEŹNIK'] }),
  T('back-west-2', [-50, 0, -38, 15], 'W', { floors: 3, color: 0x95897c, faces: 'NE', shops: ['PRALNIA', 'SZEWC'] }),
  // Kopinska to the square
  T('mid-east-1', [11, -27, 23, -14], 'W', { floors: 4, color: 0xa58f74, faces: 'SE', shops: ['CUKIERNIA', 'FOTOGRAF'], burnt: 0.15 }),
  T('mid-east-2', [11, -40, 23, -27], 'W', { sound: true, floors: 5, color: 0xbba992, faces: 'NE', gate: true, shops: ['DROGERIA', 'KAPELUSZE'], cut: [1, 3, 4, 5], back: [3, 4, 5, 5] }),
  T('mid-wing-east', [23, -24, 38, -14], 'S', { floors: 4, color: 0x8e7d70, faces: 'N', gate: true, shops: ['MEBLE', 'RADIO'] }),
  T('mid-back-east-1', [38, -27, 50, -14], 'E', { floors: 4, color: 0xb6a78c, faces: 'SW', shops: ['PIEKARNIA', 'APTEKA'] }),
  T('mid-back-east-2', [38, -40, 50, -27], 'E', { sound: true, floors: 3, color: 0x9d9384, faces: 'NW', gate: true, shops: ['KSIĘGARNIA', 'KRAWIEC'] }),
  T('mid-west-1', [-23, -27, -11, -14], 'E', { up: true, sound: true, floors: 5, color: 0xae9a80, faces: 'SW', gate: true, shops: ['KINO OCHOTA', 'KWIATY'] }),
  T('mid-west-2', [-23, -40, -11, -27], 'E', { floors: 4, color: 0x9a8a7c, faces: 'NW', shops: ['HERBATA KAWA', 'OBUWIE'], burnt: 0.5 }),
  T('mid-wing-west', [-38, -24, -23, -14], 'S', { sound: true, floors: 3, color: 0xb8a98f, faces: 'N', gate: true, shops: ['SZEWC', 'WĘDLINY'] }),
  T('mid-back-west-1', [-50, -27, -38, -14], 'W', { floors: 4, color: 0xa79a86, faces: 'SE', shops: ['PIWIARNIA', 'TYTOŃ'], cut: [4, 2, 1, 2], back: [4, 4, 3, 2] }),
  T('mid-back-west-2', [-50, -40, -38, -27], 'W', { sound: true, floors: 4, color: 0x8f8375, faces: 'NE', gate: true, shops: ['MLECZARNIA', 'FRYZJER'] }),
  // Narutowicz Square
  T('student-house', [-50, -78, -38, -45], 'E', { sound: true, floors: 6, color: 0xc4bcab, faces: 'SNW', gate: true, plain: true, shops: ['DOM AKADEMICKI', 'CZYTELNIA'] }),
  T('square-east-1', [38, -61, 50, -45], 'W', { up: true, sound: true, floors: 4, color: 0xb59f7f, faces: 'SE', gate: true, shops: ['KAWIARNIA', 'APTEKA'] }),
  T('square-east-2', [38, -78, 50, -61], 'W', { floors: 5, color: 0xa3927f, faces: 'NE', shops: ['RESTAURACJA', 'KSIĘGARNIA'], cut: [5, 5, 2, 1, 3, 4], back: [5, 5, 4, 3, 4, 4] }),
  // South of the barricade: the houses the attack comes through
  T('south-east-1', [11, 49, 23, 62], 'W', { sound: true, floors: 4, color: 0xb39b7a, faces: 'NE', gate: true, shops: ['GOSPODA', 'TYTOŃ'], cut: [2, 1, 1, 3, 4], back: [3, 2, 3, 4, 4] }),
  T('south-east-2', [11, 62, 23, 75], 'W', { up: true, sound: true, floors: 5, color: 0x9d9080, faces: 'SE', gate: true, shops: ['PIEKARNIA', 'OBUWIE'] }),
  T('south-wing-east', [23, 49, 38, 59], 'N', { floors: 3, color: 0xa58a70, faces: 'S', gate: true, shops: ['WĘDLINY', 'KRAWIEC'], burnt: 0.4 }),
  T('south-back-east-1', [38, 49, 50, 62], 'E', { floors: 4, color: 0xb3a68e, faces: 'NW', gate: true, shops: ['MEBLE', 'FRYZJER'] }),
  T('south-back-east-2', [38, 62, 50, 75], 'E', { sound: true, floors: 3, color: 0x93887b, faces: 'SW', shops: ['PRALNIA', 'KWIATY'], burnt: 0.15 }),
  T('south-west-1', [-23, 49, -11, 62], 'E', { up: true, floors: 4, color: 0xa8957b, faces: 'NW', gate: true, shops: ['HERBATA KAWA', 'APTEKA'], burnt: 0.1 }),
  T('south-west-2', [-23, 62, -11, 75], 'E', { floors: 5, color: 0xb5a285, faces: 'SW', gate: true, shops: ['RADIO', 'SZEWC'], burnt: 0.45 }),
  T('market-office', [-50, 64, -39, 73], 'E', { sound: true, floors: 1, color: 0xc0b08f, faces: 'SWN', shops: ['TARGOWISKO', 'ZIELENIAK'], h: 3.4 }),
  // The next side street
  T('far-south-east', [11, 85, 23, 98], 'W', { floors: 4, color: 0xa79780, faces: 'NE', gate: true, shops: ['MLECZARNIA', 'GALANTERIA'] }),
  T('far-south-west', [-23, 85, -11, 98], 'E', { floors: 5, color: 0x978976, faces: 'NW', gate: true, shops: ['PIWIARNIA', 'ZEGARMISTRZ'], burnt: 0.2 }),
  T('far-wing-east', [23, 85, 38, 90], 'N', { closed: true, floors: 4, color: 0xae9d84 }), T('far-wing-west', [-38, 85, -23, 90], 'N', { closed: true, floors: 3, color: 0x9b8b7a, burnt: 0.3 }),
  T('far-back-east', [38, 85, 50, 104], 'E', { closed: true, floors: 4, color: 0x958a7c, faces: 'N' }), T('far-back-west', [-50, 85, -38, 104], 'W', { closed: true, floors: 4, color: 0xb0a088, faces: 'N' }),
  // Beyond the playable edge: Grojecka runs on out of town, and the trucks turn in from a street nobody can see into
  ...[[98, 115, 4], [115, 133, 5]].flatMap(([a, b, n], i) => [T(`road-east-${i}`, [11, a, 24, b], 'W', { closed: true, far: true, floors: n, color: [0x9f9180, 0xb1a088][i], faces: i ? 'S' : '' }), T(`road-west-${i}`, [-24, a, -11, b], 'E', { closed: true, far: true, floors: 9 - n, color: [0xb0a187, 0x90857a][i], burnt: 0.3 * i })]),
  T('side-east', [37, 104, 50, 133], 'E', { closed: true, far: true, floors: 4, color: 0xa39480 }), T('side-west', [-50, 104, -37, 133], 'W', { closed: true, far: true, floors: 4, color: 0x988c7d }),
  ...[[-73, -47], [-47, -17], [-17, 13], [13, 45], [45, 73]].map(([a, c], i) => T(`end-south-${i}`, [a, 145, c, 158], 'N', { closed: true, far: true, floors: 4 + (i % 2), color: [0xa69883, 0x8f8478, 0xb1a188][i % 3] })),
  // Closed blocks that end the playable streets
  ...[[-100, -80, 4], [-79, -61, 5], [-60, -45, 4], [-39, -14, 4], [0, 16, 5], [17, 31, 4], [47, 60, 4], [60, 76, 5], [76, 88, 4], [88, 104, 5], [104, 145, 4]].flatMap(([a, b, n], i) => [
    T(`row-east-${i}`, [60, a, 73, b], 'W', { closed: true, floors: n, color: [0xa89a86, 0x93877a, 0xb3a184][i % 3], far: a > 99, burnt: i % 2 ? 0.3 : 0.05 }),
    T(`row-west-${i}`, [-73, a, -60, b], 'E', { closed: true, floors: 9 - n, color: [0x9c907f, 0xb09c7e, 0x8b8076][i % 3], far: a > 99, burnt: i % 3 ? 0.05 : 0.4 })]),
  T('end-kopinska-east', [60, -14, 73, 0], 'W', { closed: true, floors: 4, color: 0x9a8e80 }), T('end-kopinska-west', [-73, -14, -60, 0], 'E', { closed: true, floors: 4, color: 0xa89474, burnt: 0.8 }),
  T('end-square-east', [60, -45, 73, -39], 'W', { closed: true, floors: 4, color: 0x9f9281 }), T('end-square-west', [-73, -45, -60, -39], 'E', { closed: true, floors: 5, color: 0xb2a38d }),
  T('north-west', [-50, -103, -27, -84], 'S', { closed: true, floors: 5, color: 0xa99b87, faces: 'E' }), T('north-east', [27, -103, 50, -84], 'S', { closed: true, floors: 4, color: 0x9b8c7c, faces: 'W', burnt: 0.4 }),
  T('far-west', [-27, -125, -9, -112], 'S', { closed: true, floors: 5, color: 0x8f8579 }), T('far-east', [9, -125, 27, -112], 'S', { closed: true, floors: 5, color: 0x988b79 }),
  T('end-opaczewska-east', [84, 28, 97, 47], 'W', { closed: true, floors: 4, color: 0xa3937c }), T('end-opaczewska-west', [-97, 28, -84, 47], 'E', { closed: true, floors: 5, color: 0x978a7b }),
  { id: 'church', r: [-12, -104, 12, -83], own: true, church: true },
];

const S = (list) => list.map(([t, a, b, c, d]) => [t, Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]);
export const WALLS = S([
  // Opaczewska barricade: sandbags beside the main heap, and a second line behind it
  ['sandbag', -11, 46.5, -8, 46.5], ['sandbag', 13, 45, 13, 42], ['sandbag', -13, 42, -13, 45], ['sandbag', -5, 32, -1, 32], ['sandbag', 3, 30, 7, 30], ['sandbag', -30, 41, -26, 41], ['sandbag', 26, 42, 30, 42],
  ['sandbag', 51, 42, 55, 42], ['sandbag', -55, 42, -51, 42], ['sandbag', -56, 28, -53, 28], ['sandbag', 54, 29, 57, 29],
  // Kopinska crossing
  ['sandbag', 9, -2, 9, -5], ['sandbag', -9, -2, -9, -5], ['sandbag', -4, -14, 1, -14], ['sandbag', 30, -3, 34, -3], ['sandbag', -30, -3, -26, -3], ['sandbag', 53, -1, 57, -1], ['sandbag', -57, -1, -53, -1],
  ['sandbag', -7, 14, -3, 14], ['sandbag', 1, 20, 5, 20], ['sandbag', -7, -24, -3, -24], ['sandbag', 2, -29, 6, -29],
  // Square
  ['sandbag', -6, -43, -2, -43], ['sandbag', 3, -44, 7, -44], ['sandbag', -4, -65, 4, -65], ['sandbag', -26, -57, -22, -57], ['sandbag', 22, -57, 26, -57], ['sandbag', -23, -80, -18, -80], ['sandbag', 18, -80, 23, -80], ['sandbag', -54, -43, -51, -43], ['sandbag', 51, -43, 54, -43],
  ['sandbag', -33, -70, -33, -66], ['sandbag', 30, -74, 34, -74],
  // South of the barricade
  ['sandbag', -9.5, 71, -9.5, 74], ['sandbag', -26, 76.5, -22, 76.5],
]);

export const PROPS = [
  ['hedgehog', 3, 49.5, 0], ['hedgehog', -4.4, 50.5, 0], ['hedgehog', 6.3, 54, 0], ['hedgehog', -1, 55, 0], ['hedgehog', -27, 46, 0], ['hedgehog', 55, 46, 0], ['hedgehog', -55, 46.5, 0],
  ['crates', 30, 17, 0], ['crates', -34, 4, 0], ['crates', 27, -30, 0], ['crates', -28, -36, 0], ['wagon', 32, 11, 0], ['wagon', -30, 12, 1], ['wagon', -31, -31, 0], ['sleepers', 6, -39, 0], ['sleepers', -5.6, 8, 0], ['crates', 16, -47, 0], ['crates', -28, -46, 0],
  ['crates', 28, 64, 0], ['wagon', 33, 71, 1], ['crates', 25, 71, 0], ['crates', -8.9, 65, 0], ['wagon', 5, 77.5, 0], ['crates', -40.5, 75, 0], ['wagon', -46, 47.5, 1], ['crates', 55, 71, 0], ['crates', -56, 73, 0], ['wagon', 44, 79, 1], ['crates', 9, 87, 0], ['sleepers', -6.4, 80, 0],
];
export const VEHICLES = [
  ['panzer2', -3.4, 58.5, 0.35, 2.6, 2, 4.8], ['panzer2', 5.4, 67.5, -0.4, 2.8, 2, 4.8], ['sdkfz222', -53.8, 53.5, 0.15, 2, 1.8, 4.8], ['tks', 5, -18.5, 2.6, 2.2, 1.3, 2.6],
];

const lime = (l) => l.map(([x, z, s]) => ['lime', x, z, s]);
export const TREES = [
  ...lime([[-27, -47, 0.85], [-13, -58, 0.9], [-26, -66, 0.8], [-10, -72, 0.85], [27, -47, 0.8], [12, -58, 0.9], [26, -66, 0.9], [10, -72, 0.8], [30, 4, 0.7], [-32, 7, 0.75], [33, -34, 0.7], [-27, -29, 0.65]]),
  ...lime([[-48, 60, 0.75], [-25.5, 65, 0.7], [-37, 74, 0.7], [27, 61.5, 0.65], [36, 72, 0.7]]),
];
export const ORCHARD = [];
export const WOODS = [];

const row = (z, xs) => xs.map((x) => [x, z]);
// Places to come from, behind walls: rooms, passages and yards. The mission also checks that the player cannot see the one it picks.
const both = (list) => list.flatMap(([x, z]) => [[x, z], [-x, z]]);
const deepSouth = [...both([[20.5, 88.5], [20.5, 95.5], [27, 97], [31, 97], [35, 97], [55, 96], [53, 92], [9.4, 97]]), [27, 69], [35, 63]];
const southYards = [[26, 61], [30, 62], [35, 65], [27, 73], [20, 52.5], [20.5, 66], [20.5, 72], [41, 52.5], [41, 65.5], [41, 72], [-20, 52.5], [-20.5, 59], [-20.5, 65.5], [-20.5, 72], [-46, 70], [55, 66], [-55, 68]];
const frontYards = [[25, 3], [29, 6], [35, 7], [27, 16], [35, 16.5], [20.5, 3.5], [20.5, 11.5], [20, 18.5], [41, 3.5], [41, 11.5], [41, 26], [-25, 3], [-29, 7], [-35, 5], [-27, 15], [-35, 16], [-20.5, 3.5], [-20.5, 11.5], [-41, 4], [-41, 11.5], [-41, 18.5]];
const backYards = [[25, -26], [29, -28], [35, -31], [27, -36], [20.5, -17.5], [20.5, -23.5], [20.5, -30.5], [20.5, -36.5], [41, -17.5], [41, -36.5], [-25, -26], [-30, -28], [-35, -33], [-26, -36], [-20.5, -17.5], [-20.5, -23.5], [-20.5, -30.5], [-20.5, -36.5], [-41, -30.5], [-41, -36.5]];
const north = [...row(-86, [-24, -21, -17, 17, 21, 24]), ...row(-91, [-23, -19, -15, 15, 19, 23]), ...row(-96, [-21, -17, 17, 21])];
// Not under a tree, where leaves would fill the player's first view.
const open = (list) => list.filter(([x, z]) => TREES.every(([, a, b]) => Math.hypot(x - a, z - b) > 4.5));
export const SPAWNS = { poland: open(north), germany: open(deepSouth) };
export const PHASE_SPAWNS = {
  outpost: { germany: open(deepSouth), poland: open([...frontYards, ...backYards.slice(4, 10)]) },
  crossing: { germany: open(southYards), poland: open(backYards) },
  square: { germany: open(frontYards), poland: open(north) },
};
export const BLOCKS = [[-104, -104, -60, 104], [60, -104, 104, 104], [-104, -104, 104, -99]];

// Doorways, yards and cellars where people hide. kind: 'crouch' in cover, 'stand' in a doorway, 'cellar' = a shelter door they vanish through.
export const CIVILIANS = {
  spots: [
    ['crouch', 25, 18.6], ['crouch', 36.4, 13], ['stand', 24, 7.5], ['crouch', 28.5, 1.6], ['cellar', 37.2, 3.5], ['crouch', -24.4, 12], ['crouch', -36.5, 17.5], ['stand', -24, 4.5], ['cellar', -37.2, 9.5], ['crouch', -31, 18.7],
    ['crouch', 24.6, -36], ['crouch', 36.4, -29], ['cellar', 37.2, -33.5], ['stand', 24, -29.5], ['crouch', -24.5, -31], ['crouch', -36.4, -37], ['cellar', -37.2, -30.5], ['crouch', -33, -25.5], ['stand', -24.4, -22.4],
    ['crouch', 18, 17.5], ['crouch', 13.5, 11], ['crouch', -20.4, 3.2], ['crouch', 20.4, -17.2], ['crouch', -20.4, -23.8], ['crouch', 44, 2.4], ['crouch', -44, 17.4], ['crouch', 36.8, -52], ['crouch', -36.8, -57], ['crouch', -13.5, -84], ['crouch', 13.6, -90],
    ['crouch', 24.6, 63], ['crouch', -21.5, 56.3], ['crouch', 36.6, 68], ['crouch', -24.6, 60], ['crouch', -48.5, 74.3], ['crouch', 20, 27.5], ['crouch', -20.6, 26.8], ['crouch', 34.5, 27.5], ['stand', 13, 1.8],
  ],
};

export const SCENE = {
  city: true,
  tank: { path: [[30, 139], [1.8, 139], [1.8, 49.8]] }, // the road a tank takes to the barricade
  // Where trucks drive in and unload. near = how far they come once the barricade has fallen.
  trucks: [{ path: [[-30, 139], [-5, 139], [-5, 88]] }, { path: [[30, 139], [5.6, 139], [5.6, 94]] }, { path: [[28, 139], [54, 139], [54, 88]], near: 72 }, { path: [[-28, 139], [-54, 139], [-54, 88]], near: 76 }],
  // Roads for missions/vehicles.js: German armoured car; Polish tanks up a side street and through the gap in the Kopinska barricade, or into the square.
  roads: {
    car: [[30, 139], [1.8, 139], [1.8, 49.8]],
    counter: [[55, -97], [55.5, -50], [56, -14], [45, -6], [6, -7], [8, 0], [9, 2], [9, 6], [3, 11], [2, 17]],
    square: [[55, -97], [51, -81], [30, -79], [18, -63]],
  },
  standby: [-24, -7, -Math.PI / 2], // an empty Polish tank: x, z, heading
  endings: [[0, -36], [3, 36], [-3, 22], [0, -62]], // open, level places for the scene after the battle
  start: { germany: [0.5, 97] }, // where the player begins, behind the trucks
  fires: [[-16, 9.5, 27, 2.2], [-31, 14, 25, 2], [44, 9, 26, 1.6], [17, 12, -38, 1.6], [-66, 17, -7, 3], [44, 10, -70, 1.8], [-3.2, 1.6, 58.5, 1.2], [-17, 14.5, -34, 1.6]],
};

const inside = (x, z) => BUILDINGS.some(({ r }) => x > r[0] - 0.05 && x < r[2] + 0.05 && z > r[1] - 0.05 && z < r[3] + 0.05);
const heap = (x, z) => MOUNDS.reduce((m, [cx, cz, w, d, h]) => { const q = ((x - cx) / w) ** 2 + ((z - cz) / d) ** 2; return q < 1 ? Math.max(m, h * (1 - q) ** 1.3 * (0.72 + 0.56 * noise(x * 0.9 + 7, z * 0.9))) : m; }, 0);
const paved = (x, z) => z > -140 && Math.abs(x) < 80;
// Lawns of the square, and the yards behind the houses.
const lawn = (x, z) => smooth(0.4, -0.4, Math.max(5.6 - Math.abs(x), Math.abs(x) - 28, z + 45.5, -75 - z));
const yard = (x, z) => Math.abs(x) > 22 && Math.abs(x) < 39 && ((z > -0.5 && z < 21) || (z > -41 && z < -23) || (x > 0 && z > 58 && z < 75) || z > 90);

export const LAND = {
  height(x, z) {
    return inside(x, z) ? 0 : heap(x, z);
  },
  // dirt, rubble, scorched, cobbles
  cover(x, z, dirt, burnt, n2) {
    const h = heap(x, z), rubble = Math.max(smooth(0.05, 0.35, h + (n2 - 0.5) * 0.25), smooth(0.7, 0.86, fbm(x / 4 + 60, z / 4, 0, 3)) * 0.9);
    const main = smooth(0.4, -0.4, Math.abs(x) - 7.6);
    let cobble = Math.max(main, paved(x, z) ? 1 : 0);
    cobble *= 1 - lawn(x, z); if (yard(x, z)) cobble = smooth(0.52, 0.42, fbm(x / 5 + 11, z / 5, 0, 3));
    for (const [cx, cz, r] of CRATERS) cobble = Math.min(cobble, smooth(0.8, 1.25, Math.hypot(x - cx, z - cz) / r + (n2 - 0.5) * 0.3));
    const soil = yard(x, z) ? 0.8 : lawn(x, z) > 0.5 ? dirt : 1;
    return [clamp(Math.max(soil, rubble, cobble), 0, 1), rubble, burnt * 0.55, clamp(cobble * (1 - rubble), 0, 1)];
  },
  mounds: MOUNDS,
};
export const DRESS = (B, ground, kit) => dress(B, ground, { ...kit, buildings: BUILDINGS, mounds: MOUNDS, spots: CIVILIANS.spots, seed: rng(1939) });
