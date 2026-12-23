// Warsaw, Ochota district, 8 and 9 September 1939, compressed to 200 x 200 m. German side at +Z (south-west), city centre at -Z.
// Grojecka Street runs up the middle. Opaczewska and Kopinska streets cross it, and Narutowicz Square closes the north end.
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
  sun: [-0.40, 0.55, 0.73], haze: 0xa3958a, fog: 0.0068, sunColor: 0xffc898, sunLight: 3.4, sky: 0xaeb6c2, ground: 0x6a625a, skyLight: 1.45, reflect: 1,
  tint: [0.84, 0.74, 0.68], smoke: 0.85,
};

export const OBJECTIVES = [
  { id: 'outpost', name: 'Opaczewska barricade', x: 0, z: 37, radius: 12 },
  { id: 'crossing', name: 'Kopińska crossing', x: 0, z: -7, radius: 12 },
  { id: 'square', name: 'Narutowicz Square', x: 0, z: -56, radius: 13 },
];

// Streets, for the maps in the menu and the ground cover. w is half the width of the roadway.
export const ROADS = [
  { w: 7.5, pts: [[0, 130], [0, -44]] },
  { w: 4, pts: [[-60, 37], [60, 37]] },
  { w: 4, pts: [[-60, -7], [60, -7]] },
  { w: 3, pts: [[-55, 100], [-55, -100]] },
  { w: 3, pts: [[55, 100], [55, -100]] },
  { w: 3, pts: [[-55, -42], [55, -42]] },
  { w: 3.5, pts: [[-32, -44], [-32, -78], [32, -78], [32, -44]] },
  { w: 3.5, pts: [[-20, -78], [-20, -130]] }, { w: 3.5, pts: [[20, -78], [20, -130]] },
  { w: 5, pts: [[0, -44], [0, -78]] },
];
export const EMBANKMENT = null, WINDMILL = null, TRAIN = [];

export const TRENCH_SLOPE = 0.8;
export const TRENCHES = [
  { r: [-24, -52, -9, -49], d: 1.2 }, { r: [9, -52, 24, -49], d: 1.2 }, // across the lawns of the square
  { r: [-44, 77, -30, 80], d: 1.0 }, { r: [30, 82, 46, 85], d: 1.0 }, { r: [-26, 62, -23, 74], d: 1.0 }, // ditches that cover the attack
];
export const CRATERS = [
  [4.5, 52, 2.6, 0.9], [-5, 63, 3, 1], [3, 74, 2.6, 0.8], [-4, 25, 2.4, 0.7], [4.6, 13, 2.2, 0.6], [-4.4, -21, 2.4, 0.7], [3.4, -34, 2.2, 0.6], [30, 37, 2.4, 0.7], [-34, -7, 2.4, 0.7], [54, 14, 2.4, 0.7],
  [-55, 8, 2.2, 0.6], [-18, -62, 3, 0.9], [15, -66, 2.8, 0.8], [22, 56, 2.6, 0.7], [-40, 66, 2.8, 0.8], [30, 72, 3, 0.9], [-18, 90, 2.8, 0.8], [8, 90, 2.4, 0.7], [-55, -30, 2.2, 0.6], [55, -56, 2.4, 0.6],
];

// Heaps of fallen masonry: x, z, half-width, half-depth, height. They are ground, so everyone can climb them.
export const MOUNDS = [
  [-10.5, 26, 5, 5.5, 2.1], [-25, 32.5, 6, 3.2, 1.7], [10, -36, 4.5, 4.5, 1.7], [-49.5, -20, 4, 5.5, 1.7], [36.5, -66, 4, 6, 1.9], [30, 47, 6, 3, 1.1], [51, 24, 3.4, 4.6, 1.5], [-3, -30, 3, 2.4, 0.7], [27, 8, 3, 3, 1],
];

// Tenements. front = the street side. faces = other sides with windows. gate = a passage through to the yard. cut = floors left standing, bay by bay.
const T = (id, r, front, o = {}) => ({ id, r, front, own: true, floors: 4, color: 0xb9a78a, ...o });
export const BUILDINGS = [
  // Opaczewska to Kopinska
  T('corner-east', [11, 15, 23, 30], 'W', { sound: true, floors: 4, color: 0xc2ad86, faces: 'SE', gate: true, shops: ['PIEKARNIA', 'APTEKA'] }),
  T('house-east', [11, 0, 23, 15], 'W', { floors: 5, color: 0x9c8f86, faces: 'NE', shops: ['KAWIARNIA', 'KSIĘGARNIA'], burnt: 0.2 }),
  T('wing-east', [23, 20, 38, 30], 'S', { sound: true, floors: 3, color: 0xa98a72, faces: 'N', gate: true, shops: ['FRYZJER', 'SKŁAD WĘGLA'] }),
  T('back-east-1', [38, 15, 50, 30], 'E', { sound: true, floors: 4, color: 0xb5a893, faces: 'SW', shops: ['MLECZARNIA', 'SZEWC'], cut: [4, 4, 3, 1, 2], back: [4, 4, 4, 3, 2] }),
  T('back-east-2', [38, 0, 50, 15], 'E', { floors: 4, color: 0x8d8478, faces: 'NW', gate: true, shops: ['TOWARY KOLONIALNE', 'KRAWIEC'] }),
  T('corner-west', [-23, 15, -11, 30], 'E', { floors: 5, color: 0xb79c7c, faces: 'SW', shops: ['RESTAURACJA', 'TYTOŃ'], cut: [5, 4, 2, 1, 1], back: [5, 5, 4, 3, 2] }),
  T('house-west', [-23, 0, -11, 15], 'E', { sound: true, floors: 5, color: 0xa7a08e, faces: 'NW', gate: true, shops: ['ZEGARMISTRZ', 'GALANTERIA'], burnt: 0.1 }),
  T('wing-west', [-38, 20, -23, 30], 'S', { floors: 4, color: 0x9a7864, faces: 'N', shops: ['PIWIARNIA', 'STOLARZ'], burnt: 0.75 }),
  T('back-west-1', [-50, 15, -38, 30], 'W', { sound: true, floors: 4, color: 0xb1a27f, faces: 'SE', gate: true, shops: ['PIEKARNIA', 'RZEŹNIK'] }),
  T('back-west-2', [-50, 0, -38, 15], 'W', { floors: 3, color: 0x95897c, faces: 'NE', shops: ['PRALNIA', 'SZEWC'] }),
  // Kopinska to the square
  T('mid-east-1', [11, -27, 23, -14], 'W', { floors: 4, color: 0xa58f74, faces: 'SE', shops: ['CUKIERNIA', 'FOTOGRAF'], burnt: 0.15 }),
  T('mid-east-2', [11, -40, 23, -27], 'W', { sound: true, floors: 5, color: 0xbba992, faces: 'NE', gate: true, shops: ['DROGERIA', 'KAPELUSZE'], cut: [1, 3, 4, 5], back: [3, 4, 5, 5] }),
  T('mid-wing-east', [23, -24, 38, -14], 'S', { floors: 4, color: 0x8e7d70, faces: 'N', gate: true, shops: ['MEBLE', 'RADIO'] }),
  T('mid-back-east-1', [38, -27, 50, -14], 'E', { floors: 4, color: 0xb6a78c, faces: 'SW', shops: ['PIEKARNIA', 'APTEKA'] }),
  T('mid-back-east-2', [38, -40, 50, -27], 'E', { sound: true, floors: 3, color: 0x9d9384, faces: 'NW', gate: true, shops: ['KSIĘGARNIA', 'KRAWIEC'] }),
  T('mid-west-1', [-23, -27, -11, -14], 'E', { sound: true, floors: 5, color: 0xae9a80, faces: 'SW', gate: true, shops: ['KINO OCHOTA', 'KWIATY'] }),
  T('mid-west-2', [-23, -40, -11, -27], 'E', { floors: 4, color: 0x9a8a7c, faces: 'NW', shops: ['HERBATA KAWA', 'OBUWIE'], burnt: 0.5 }),
  T('mid-wing-west', [-38, -24, -23, -14], 'S', { sound: true, floors: 3, color: 0xb8a98f, faces: 'N', gate: true, shops: ['SZEWC', 'WĘDLINY'] }),
  T('mid-back-west-1', [-50, -27, -38, -14], 'W', { floors: 4, color: 0xa79a86, faces: 'SE', shops: ['PIWIARNIA', 'TYTOŃ'], cut: [4, 2, 1, 2], back: [4, 4, 3, 2] }),
  T('mid-back-west-2', [-50, -40, -38, -27], 'W', { sound: true, floors: 4, color: 0x8f8375, faces: 'NE', gate: true, shops: ['MLECZARNIA', 'FRYZJER'] }),
  // Narutowicz Square
  T('student-house', [-50, -78, -38, -45], 'E', { sound: true, floors: 6, color: 0xc4bcab, faces: 'SNW', gate: true, plain: true, shops: ['DOM AKADEMICKI', 'CZYTELNIA'] }),
  T('square-east-1', [38, -61, 50, -45], 'W', { sound: true, floors: 4, color: 0xb59f7f, faces: 'SE', gate: true, shops: ['KAWIARNIA', 'APTEKA'] }),
  T('square-east-2', [38, -78, 50, -61], 'W', { floors: 5, color: 0xa3927f, faces: 'NE', shops: ['RESTAURACJA', 'KSIĘGARNIA'], cut: [5, 5, 2, 1, 3, 4], back: [5, 5, 4, 3, 4, 4] }),
  // Outside the barricade: a brick house and the Zieleniak market office
  T('suburb-house', [14, 52, 26, 63], 'W', { floors: 1, color: 0xffffff, brick: true, faces: 'SEN', shops: ['GOSPODA', ''], h: 3.4 }),
  T('market-office', [-24, 50, -13, 58], 'E', { sound: true, floors: 1, color: 0xc0b08f, faces: 'SWN', shops: ['TARGOWISKO', 'ZIELENIAK'], h: 3.4 }),
  // Closed blocks that end the playable streets
  ...[[-100, -80, 4], [-79, -61, 5], [-60, -45, 4], [-39, -14, 4], [0, 16, 5], [17, 31, 4]].flatMap(([a, b, n], i) => [
    T(`row-east-${i}`, [60, a, 73, b], 'W', { closed: true, floors: n, color: [0xa89a86, 0x93877a, 0xb3a184][i % 3], burnt: i % 2 ? 0.3 : 0.05 }),
    T(`row-west-${i}`, [-73, a, -60, b], 'E', { closed: true, floors: 9 - n, color: [0x9c907f, 0xb09c7e, 0x8b8076][i % 3], burnt: i % 3 ? 0.05 : 0.4 })]),
  T('end-kopinska-east', [60, -14, 73, 0], 'W', { closed: true, floors: 4, color: 0x9a8e80 }), T('end-kopinska-west', [-73, -14, -60, 0], 'E', { closed: true, floors: 4, color: 0xa89474, burnt: 0.8 }),
  T('end-square-east', [60, -45, 73, -39], 'W', { closed: true, floors: 4, color: 0x9f9281 }), T('end-square-west', [-73, -45, -60, -39], 'E', { closed: true, floors: 5, color: 0xb2a38d }),
  T('north-west', [-50, -103, -27, -84], 'S', { closed: true, floors: 5, color: 0xa99b87, faces: 'E' }), T('north-east', [27, -103, 50, -84], 'S', { closed: true, floors: 4, color: 0x9b8c7c, faces: 'W', burnt: 0.4 }),
  T('far-west', [-27, -125, -9, -112], 'S', { closed: true, floors: 5, color: 0x8f8579 }), T('far-east', [9, -125, 27, -112], 'S', { closed: true, floors: 5, color: 0x988b79 }),
  T('low-east-1', [14, 72, 27, 80], 'S', { closed: true, floors: 1, h: 3.2, color: 0xffffff, brick: true, faces: 'NEW' }), T('low-west-1', [-28, 80, -14, 87], 'S', { closed: true, floors: 1, h: 3.2, color: 0xb7a68a, faces: 'NEW' }),
  T('low-east-2', [36, 88, 48, 97], 'S', { closed: true, floors: 1, h: 3.2, color: 0xa9997f, faces: 'NEW' }), T('low-west-2', [-48, 86, -36, 94], 'S', { closed: true, floors: 1, h: 3.2, color: 0xffffff, brick: true, faces: 'NEW' }),
  // Beyond the playable edge: the ends of Opaczewska Street and the houses of the suburb
  T('end-opaczewska-east', [84, 28, 97, 47], 'W', { closed: true, floors: 4, color: 0xa3937c, faces: 'S' }), T('end-opaczewska-west', [-97, 28, -84, 47], 'E', { closed: true, floors: 5, color: 0x978a7b, faces: 'S' }),
  ...[[62, 50, 74, 59, 0], [66, 66, 76, 77, 1], [62, 86, 73, 95, 0], [80, 56, 91, 66, 1], [83, 76, 95, 86, 0]].flatMap(([a, b, c, d, brick], i) => [
    T(`edge-east-${i}`, [a, b, c, d], 'W', { closed: true, floors: 1, h: 3.2, color: brick ? 0xffffff : 0xb4a48a, brick: !!brick, faces: 'NES' }), T(`edge-west-${i}`, [-c, b + 2, -a, d + 2], 'E', { closed: true, floors: 1, h: 3.2, color: brick ? 0xad9d85 : 0xffffff, brick: !brick, faces: 'NWS' })]),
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
  // Market and suburb
  ['fence', 28, 66, 44, 66], ['fence', 44, 66, 44, 76], ['stone', 14, 48, 26, 48], ['stone', 34, 48, 48, 48], ['stone', -24, 76, -12, 76], ['fence', 50, 50, 50, 62], ['stone', 30, 80, 38, 80],
]);

export const PROPS = [
  ['crates', -18, 63, 0], ['crates', 28, 60, 0], ['wagon', -9.5, 70, 0], ['hedgehog', 3, 49.5, 0], ['hedgehog', -4.4, 50.5, 0], ['hedgehog', 6.3, 54, 0], ['hedgehog', -1, 55, 0], ['hedgehog', -27, 46, 0], ['hedgehog', 55, 46, 0], ['hedgehog', -55, 46.5, 0],
  ['crates', 30, 17, 0], ['crates', -34, 4, 0], ['crates', 27, -30, 0], ['crates', -28, -36, 0], ['wagon', 32, 11, 0], ['wagon', -30, 12, 1], ['wagon', -31, -31, 0], ['sleepers', 6, -39, 0], ['sleepers', -5.6, 8, 0], ['crates', 16, -47, 0], ['crates', -28, -46, 0],
  ['logs', 38, 58, 0], ['logs', 40, 71, 1], ['crates', 24, 84, 0], ['crates', -34, 83, 0], ['wagon', 10, 82, 0], ['logs', -12, 94, 1], ['crates', 55, 60, 0], ['crates', -55, 58, 0], ['logs', 56, 74, 0], ['wagon', -56, 72, 0],
];
export const VEHICLES = [
  ['panzer2', -3.2, 58.5, 0.35, 2.6, 2, 4.8], ['panzer2', 5.2, 68, -0.5, 2.9, 2, 4.8], ['sdkfz222', -53.8, 51.5, 0.15, 2, 1.8, 4.8], ['tks', 5, -18.5, 2.6, 2.2, 1.3, 2.6],
];

const lime = (l) => l.map(([x, z, s]) => ['lime', x, z, s]);
export const TREES = [
  ...lime([[-27, -47, 0.85], [-13, -58, 0.9], [-26, -66, 0.8], [-10, -72, 0.85], [27, -47, 0.8], [12, -58, 0.9], [26, -66, 0.9], [10, -72, 0.8], [30, 4, 0.7], [-32, 7, 0.75], [33, -34, 0.7], [-27, -29, 0.65], [32, 90, 1], [-8, 98, 1], [48, 82, 0.9], [-52, 80, 1],
    [64, 62, 1], [78, 70, 1.1], [68, 81, 0.9], [80, 92, 1.1], [92, 70, 1], [62, 101, 1], [75, 104, 1.1], [44, 108, 1], [22, 112, 1.1], [-64, 63, 1], [-79, 71, 1.1], [-66, 83, 1], [-82, 94, 1], [-93, 68, 1], [-62, 103, 1.1], [-76, 107, 1], [-42, 110, 1], [-20, 114, 1.1]]),
  ['birch', 30, 56, 0.9], ['birch', 58, 66, 1], ['birch', -58, 66, 0.9],
];
export const ORCHARD = [[40, 80], [46, 84], [34, 76], [-34, 74], [-40, 84]];
export const WOODS = [];

const row = (z, xs) => xs.map((x) => [x, z]);
const deepSouth = [...row(90, [-32, -24, -18, 16, 22, 29]), ...row(84, [18, 24, -32]), ...row(95, [-30, -20, 20, 28]), [-55, 88], [55, 88], [-54, 94], [54, 94]];
const north = [...row(-86, [-24, -21, -17, 17, 21, 24]), ...row(-91, [-23, -19, -15, 15, 19, 23]), ...row(-96, [-21, -17, 17, 21])];
export const SPAWNS = { poland: north, germany: deepSouth };
export const PHASE_SPAWNS = {
  outpost: { germany: deepSouth, poland: [...row(-4, [-28, -18, 18, 28]), ...row(-10, [-22, -14, 14, 22]), [-30, 10], [30, 14], [-55, -8], [55, -8]] },
  crossing: { germany: [...row(37, [-46, -34, -17, 18, 34, 46]), ...row(50, [-46, -30, 40, 46]), [-55, 40], [55, 40]], poland: [...row(-43, [-46, -30, -18, 18, 30, 46]), ...row(-60, [-30, -20, 20, 30])] },
  square: { germany: [...row(-7, [-46, -30, -18, 18, 32, 46]), ...row(-10, [-26, 26]), [-30, 6], [30, 10], [-55, -8], [55, -8]], poland: north },
};
export const BLOCKS = [[-104, -104, -60, 104], [60, -104, 104, 104], [-104, -104, 104, -99]];

// Doorways, yards and cellars where people hide. kind: 'crouch' in cover, 'stand' in a doorway, 'cellar' = a shelter door they vanish through.
export const CIVILIANS = {
  spots: [
    ['crouch', 25, 18.6], ['crouch', 36.4, 13], ['stand', 24, 7.5], ['crouch', 28.5, 1.6], ['cellar', 37.2, 3.5], ['crouch', -24.4, 12], ['crouch', -36.5, 17.5], ['stand', -24, 4.5], ['cellar', -37.2, 9.5], ['crouch', -31, 18.7],
    ['crouch', 24.6, -36], ['crouch', 36.4, -29], ['cellar', 37.2, -33.5], ['stand', 24, -29.5], ['crouch', -24.5, -31], ['crouch', -36.4, -37], ['cellar', -37.2, -30.5], ['crouch', -33, -25.5], ['stand', -24, -21.5],
    ['crouch', 18, 17.5], ['crouch', 13.5, 11], ['crouch', -20.5, 2.6], ['crouch', 20.5, -16.6], ['crouch', -20.6, -24.6], ['crouch', 44, 2.4], ['crouch', -44, 17.4], ['crouch', 36.8, -52], ['crouch', -36.8, -57], ['crouch', -13.5, -84], ['crouch', 13.6, -90],
    ['crouch', 23.5, 60.5], ['crouch', -21.5, 56], ['crouch', 20, 27.5], ['crouch', -20.5, 27.5], ['crouch', 34.5, 27.5], ['stand', 13, 1.8],
  ],
};

export const SCENE = {
  city: true,
  tank: { x: 1.8, from: 104, to: 49.8 }, // the road a tank takes to the barricade
  fires: [[-16, 9.5, 27, 2.2], [-31, 14, 25, 2], [44, 9, 26, 1.6], [17, 12, -38, 1.6], [-66, 17, -7, 3], [44, 10, -70, 1.8], [-3.2, 1.6, 58.5, 1.2], [-17, 14.5, -34, 1.6]],
};

const inside = (x, z) => BUILDINGS.some(({ r }) => x > r[0] - 0.05 && x < r[2] + 0.05 && z > r[1] - 0.05 && z < r[3] + 0.05);
const heap = (x, z) => MOUNDS.reduce((m, [cx, cz, w, d, h]) => { const q = ((x - cx) / w) ** 2 + ((z - cz) / d) ** 2; return q < 1 ? Math.max(m, h * (1 - q) ** 1.3 * (0.72 + 0.56 * noise(x * 0.9 + 7, z * 0.9))) : m; }, 0);
const paved = (x, z) => z < 47 && z > -140 && Math.abs(x) < 80;
// Lawns of the square, and the yards behind the houses.
const lawn = (x, z) => smooth(0.4, -0.4, Math.max(5.6 - Math.abs(x), Math.abs(x) - 28, z + 45.5, -75 - z));
const yard = (x, z) => Math.abs(x) > 22 && Math.abs(x) < 39 && ((z > -0.5 && z < 21) || (z > -41 && z < -23));

export const LAND = {
  height(x, z) {
    const out = Math.max(Math.abs(z) - HALF, 0);
    let y = z > 60 ? (fbm(x / 15 + 30, z / 15) - 0.5) * 0.9 * smooth(62, 80, z) * smooth(8, 13, Math.abs(x)) : 0;
    if (!inside(x, z)) y += heap(x, z);
    return y + (z > 0 ? out * 0.02 : 0);
  },
  // dirt, rubble, scorched, cobbles
  cover(x, z, dirt, burnt, n2) {
    const h = heap(x, z), rubble = Math.max(smooth(0.05, 0.35, h + (n2 - 0.5) * 0.25), smooth(0.7, 0.86, fbm(x / 4 + 60, z / 4, 0, 3)) * (z < 50 ? 0.9 : 0.4));
    const main = smooth(0.4, -0.4, Math.abs(x) - 7.6 + (z > 60 ? (n2 - 0.5) * 1.5 : 0));
    let cobble = Math.max(main, paved(x, z) ? 1 : 0);
    if (z <= 47) { cobble *= 1 - lawn(x, z); if (yard(x, z)) cobble = smooth(0.52, 0.42, fbm(x / 5 + 11, z / 5, 0, 3)); }
    for (const [cx, cz, r] of CRATERS) cobble = Math.min(cobble, smooth(0.8, 1.25, Math.hypot(x - cx, z - cz) / r + (n2 - 0.5) * 0.3));
    const soil = z > 47 ? dirt : yard(x, z) ? 0.8 : lawn(x, z) > 0.5 ? dirt : 1;
    return [clamp(Math.max(soil, rubble, cobble), 0, 1), rubble, burnt * (z < 47 ? 0.55 : 0.8), clamp(cobble * (1 - rubble), 0, 1)];
  },
  mounds: MOUNDS,
};
export const DRESS = (B, ground, kit) => dress(B, ground, { ...kit, buildings: BUILDINGS, mounds: MOUNDS, spots: CIVILIANS.spots, seed: rng(1939) });
