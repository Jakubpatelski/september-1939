// The battlefield as plain data: Mokra, 1 September 1939, compressed to 300 x 300 m.
// Metres, Y up. German side at +Z, Polish side at -Z. Rectangles are [x0, z0, x1, z1].
// Building edges sit on whole metres and door centres on half metres so the 1 m path grid lines up.
// From the German woods to the Polish rear: ripe fields and the mill hill, a stream with a stone bridge,
// the forward trench, the village, the railway. A manor farm lies in the east, the station behind the railway.
import { fbm, smooth, ragged } from '../util.js';
import { dress } from './mokra-dress.js';

export const NAME = 'Mokra, 1 September 1939';
export const SIGNS = ['SZKOŁA', 'MOKRA'];
export const HALF = 150;
export const WATER = -1.75;
export const FOREST = true;

export const OBJECTIVES = [
  { id: 'mill', name: 'Windmill hill', x: -30, z: 96, radius: 13 },
  { id: 'bridge', name: 'Stream bridge', x: 24, z: 54, radius: 13 },
  { id: 'outpost', name: 'Forward trench', x: 0, z: 4, radius: 12 },
  { id: 'village', name: 'Mokra school', x: 0, z: -40, radius: 12 },
  { id: 'railway', name: 'Railway crossing', x: 0, z: -86, radius: 12 },
];

// Dirt roads as polylines with a half width.
export const ROADS = [
  { w: 2.6, pts: [[18, 220], [12, 150], [12, 92], [24, 68], [24, 42], [12, 24], [1, 8], [2, -8], [2, -20]] },
  { w: 2.3, pts: [[2, -20], [-10, -25], [-13, -39], [-10, -52], [0, -58]] },
  { w: 2.3, pts: [[2, -20], [11, -26], [13, -40], [10, -52], [0, -58]] },
  { w: 2.6, pts: [[0, -58], [0, -74], [0, -96], [-5, -112], [-9, -134], [-10, -220]] },
  { w: 1.9, pts: [[-140, -16], [-88, -20], [-62, -16], [-46, -20], [-22, -21], [2, -20], [24, -21], [44, -20], [66, -22], [90, -16], [90, 17]] },
  { w: 1.9, pts: [[-80, -60], [-48, -58], [-22, -58], [0, -58], [22, -59], [46, -58], [64, -65], [84, -68]] },
  // Field tracks: west to the ford, east over the culvert to the manor farm.
  { w: 1.8, pts: [[-78, 220], [-78, 66], [-72, 30], [-80, -18]] },
  { w: 2.0, pts: [[86, 220], [86, 34], [90, 17], [110, 17], [122, 17]] },
  // Along the back of the railway to the station.
  { w: 1.9, pts: [[-2, -104], [40, -108], [88, -109], [116, -108]] },
];

// The stream: middle of the bed for each x. The two causeways carry the road and the eastern track over it.
export const streamAt = (x) => 50 + 6 * Math.sin(x / 28) + 3 * Math.sin(x / 13 + 1);
export const CAUSEWAYS = [24, 86];
export const STREAM = { w: 3, pts: Array.from({ length: 31 }, (_, i) => [i * 10 - 150, streamAt(i * 10 - 150)]) };
const HILL = { x: -30, z: 96, y: 3 };

export const EMBANKMENT = { z: -86, crest: 2.2, toe: 6.5, height: 2 };

// Trenches and ditches. Sides slope over 0.8 m so anyone can climb out.
export const TRENCH_SLOPE = 0.8;
export const TRENCHES = [
  // Beside the mill hill.
  { r: [-9, 98, 5, 101], d: 1.2 }, { r: [-68, 97, -53, 100], d: 1.2 },
  // South bank of the stream, either side of the bridge.
  { r: [2, 36, 16, 39], d: 1.2 }, { r: [32, 37, 47, 40], d: 1.2 },
  // Forward line, broken by the road; communication trenches; second line before the railway; field ditches.
  { r: [-42, 3, -27, 6], d: 1.2 }, { r: [-30, 3, -27, 10], d: 1.2 }, { r: [-30, 7, -16, 10], d: 1.2 }, { r: [-19, 3, -16, 10], d: 1.2 },
  { r: [-19, 3, -5, 6], d: 1.2 }, { r: [6, 3, 19, 6], d: 1.2 }, { r: [16, 3, 19, 10], d: 1.2 }, { r: [16, 7, 30, 10], d: 1.2 },
  { r: [27, 3, 30, 10], d: 1.2 }, { r: [27, 3, 42, 6], d: 1.2 }, { r: [-30, -6, -27, 6], d: 1.2 }, { r: [26, -6, 29, 6], d: 1.2 },
  { r: [-27, -77, -10, -74], d: 1.2 }, { r: [10, -77, 27, -74], d: 1.2 }, { r: [-34, 16, -31, 36], d: 1.0 }, { r: [30, 17, 33, 36], d: 1.0 },
  { r: [-72, 10, -69, 36], d: 1.0 }, { r: [72, 14, 75, 36], d: 1.0 },
  { r: [-22, 116, -19, 132], d: 1.0 }, { r: [30, 110, 33, 128], d: 1.0 }, { r: [-52, 112, -49, 128], d: 1.0 }, { r: [54, 66, 57, 86], d: 1.0 }, { r: [-34, 62, -31, 78], d: 1.0 },
];

// Shell craters: x, z, radius, depth.
export const CRATERS = [
  [-18, 22, 3, .8], [12, 20, 2.8, .7], [-46, 24, 3, .8], [47, 28, 3.2, .8], [6, 36, 2.6, .7], [20, 32, 2.6, .7],
  [-56, 36, 2.8, .7], [58, 18, 2.6, .7], [-8, 15, 2.4, .7], [40, 16, 2.4, .7], [-52, 13, 2.4, .6], [-8, -4.5, 1.8, .5], [47, -4, 2, .5],
  [-19, -60, 1.8, .4], [29, -60, 2, .5], [-55, -66, 2.4, .6],
  [-12, 110, 3, .8], [4, 118, 2.8, .7], [72, 104, 3, .8], [-64, 110, 2.8, .7], [44, 88, 3, .8], [-4, 88, 2.6, .7], [36, 72, 2.6, .7], [10, 74, 2.8, .7], [-20, 68, 2.6, .6],
  [60, 76, 2.6, .7], [-50, 74, 2.8, .7], [104, 60, 2.8, .7], [92, 14, 2.4, .6], [-104, 40, 2.8, .7], [-110, 4, 2.6, .6], [70, 118, 3, .8], [30, -114, 2.6, .6], [84, -98, 2.4, .5],
];

const cream = 0xe6dcc3, white = 0xe9e6dc, blue = 0xb9cbd6, ochre = 0xd8bd86, log = 0x9a7a58, dark = 0x6d5540;
// doors: [side, centre along that side]; side S faces the German end (+Z), N the Polish end. y = height of the hill it stands on.
export const BUILDINGS = [
  { id: 'cottage-sw', r: [-46, -16, -34, -9], wall: 'plaster', color: white, roof: 'thatch', doors: [['N', -40.5], ['E', -12.5]], part: -38 },
  { id: 'cottage-s1', r: [-25, -16, -13, -9], wall: 'log', color: log, roof: 'thatch', doors: [['N', -19.5], ['S', -15.5]], part: -18 },
  { id: 'cottage-s2', r: [12, -16, 24, -9], wall: 'plaster', color: blue, roof: 'thatch', doors: [['N', 17.5], ['S', 14.5]], part: 19 },
  { id: 'cottage-se', r: [33, -16, 45, -9], wall: 'brick', color: 0xffffff, roof: 'tile', doors: [['N', 39.5], ['W', -12.5]], part: 38 },
  { id: 'farm-w', r: [-40, -39, -32, -27], wall: 'plaster', color: ochre, roof: 'tile', doors: [['E', -32.5], ['W', -36.5]] },
  { id: 'barn-w', r: [-62, -38, -51, -23], wall: 'plank', color: dark, roof: 'thatch', h: 3.6, barn: true, doors: [['S', -56.5, 3], ['N', -56.5, 3], ['E', -30.5]] },
  { id: 'farm-e', r: [31, -39, 39, -27], wall: 'plaster', color: cream, roof: 'tile', doors: [['W', -32.5], ['E', -36.5]] },
  { id: 'barn-e', r: [50, -40, 61, -25], wall: 'plank', color: 0x7a5f45, roof: 'shingle', h: 3.6, barn: true, doors: [['S', 55.5, 3], ['N', 55.5, 3], ['W', -32.5]] },
  { id: 'school', r: [-8, -45, 8, -36], wall: 'brick', color: 0xffffff, roof: 'tile', h: 3.4, doors: [['S', -.5], ['N', 3.5], ['W', -40.5], ['E', -40.5]], part: 2, sign: 'SZKOŁA' },
  { id: 'cottage-w', r: [-37, -54, -25, -47], wall: 'log', color: 0x8b6e50, roof: 'shingle', doors: [['S', -30.5], ['N', -33.5]], part: -31 },
  { id: 'cottage-e', r: [24, -54, 36, -47], wall: 'plaster', color: white, roof: 'thatch', doors: [['S', 29.5], ['N', 33.5]], part: 31 },
  { id: 'cottage-nw', r: [-46, -70, -34, -63], wall: 'plaster', color: cream, roof: 'thatch', doors: [['S', -40.5], ['N', -37.5]], part: -40 },
  { id: 'cottage-n1', r: [-23, -70, -11, -63], wall: 'plaster', color: blue, roof: 'shingle', doors: [['S', -17.5], ['N', -14.5]], part: -16 },
  { id: 'cottage-n2', r: [11, -70, 23, -63], wall: 'log', color: log, roof: 'thatch', doors: [['S', 17.5], ['N', 14.5]], part: 16 },
  { id: 'ruin', r: [34, -70, 46, -63], wall: 'brick', color: 0xb8a79c, ruin: true, doors: [['S', 39.5], ['N', 42.5]] },
  { id: 'chapel', r: [70, -60, 80, -44], wall: 'plaster', color: 0xf0ebdf, roof: 'tile', h: 5, chapel: true, doors: [['S', 75.5], ['N', 72.5], ['W', -54.5]] },
  { id: 'barn-front', r: [54, -2, 65, 8], wall: 'plank', color: 0x75593f, roof: 'shingle', h: 3.4, barn: true, doors: [['S', 59.5, 3], ['N', 59.5, 3], ['W', 3.5]] },
  { id: 'shed-front', r: [-65, -1, -55, 7], wall: 'plank', color: 0x80664a, roof: 'thatch', h: 3, barn: true, doors: [['S', -60.5, 3], ['N', -60.5, 3], ['E', 2.5]] },
  { id: 'signal-hut', r: [12, -101, 19, -95], wall: 'brick', color: 0xffffff, roof: 'tile', doors: [['N', 15.5], ['W', -97.5]] },
  { id: 'miller', r: [-29, 87, -19, 94], y: HILL.y, wall: 'log', color: 0x8b6e50, roof: 'thatch', doors: [['S', -25.5], ['N', -22.5], ['W', 90.5]], part: -24 },
  { id: 'barn-road', r: [26, 88, 37, 98], wall: 'plank', color: 0x75593f, roof: 'shingle', h: 3.4, barn: true, doors: [['S', 31.5, 3], ['N', 31.5, 3], ['W', 93.5]] },
  { id: 'fisher', r: [-14, 30, -4, 37], wall: 'log', color: 0x86694c, roof: 'thatch', doors: [['N', -10.5], ['E', 33.5]], part: -8 },
  // The manor farm: house, three great barns round a yard.
  { id: 'manor', r: [100, 0, 118, 11], wall: 'plaster', color: 0xe3cf9f, roof: 'tile', h: 3.8, doors: [['S', 109.5], ['N', 105.5], ['E', 5.5], ['W', 4.5]], part: 106 },
  { id: 'manor-barn-e', r: [126, 2, 138, 26], wall: 'brick', color: 0xffffff, roof: 'tile', h: 4.4, barn: true, doors: [['W', 8.5, 3], ['W', 20.5, 3], ['S', 132.5, 3], ['N', 132.5, 3]] },
  { id: 'manor-barn-s', r: [98, 25, 120, 34], wall: 'plank', color: 0x6d5540, roof: 'shingle', h: 4, barn: true, doors: [['N', 103.5, 3], ['N', 114.5, 3], ['S', 109.5, 3]] },
  // West: a forester's house at the edge of the trees.
  { id: 'forester', r: [-128, -8, -117, 0], wall: 'log', color: 0x7f6247, roof: 'shingle', doors: [['S', -122.5], ['N', -120.5], ['E', -3.5]], part: -121 },
  { id: 'west-barn', r: [-112, 16, -101, 27], wall: 'plank', color: dark, roof: 'thatch', h: 3.6, barn: true, doors: [['S', -106.5, 3], ['N', -106.5, 3], ['E', 21.5]] },
  // Mokra station, behind the track.
  { id: 'station', r: [94, -104, 112, -96], wall: 'brick', color: 0xffffff, roof: 'tile', h: 3.8, doors: [['S', 97.5], ['S', 108.5], ['N', 102.5], ['E', -99.5]], part: 100, sign: 'MOKRA' },
  { id: 'goods-shed', r: [66, -105, 80, -97], wall: 'plank', color: 0x80664a, roof: 'shingle', h: 3.6, barn: true, doors: [['S', 73.5, 3], ['N', 73.5, 3], ['E', -100.5]] },
];

// Waist-high runs: [type, x0, z0, x1, z1]. Runs are straight along x or z.
export const WALLS = [
  ['stone', -52, -8, -47, -8], ['stone', 46, -7, 54, -7], ['stone', -34, -23, -26, -23], ['stone', 26, -23.4, 33, -23.4], ['stone', 66, -64, 66, -56],
  ['stone', 66, -51, 66, -40], ['stone', 66, -40, 72, -40], ['stone', 79, -40, 86, -40], ['fence', -48, -25, -42, -25], ['fence', -44, -56, -39, -56],
  ['fence', 40, -45, 48, -45], ['fence', 45, -22, 50, -22], ['fence', -72, -8, -58, -8], ['fence', 68, -4, 84, -4], ['fence', -30, -72, -26, -72],
  ['fence', 26, -73, 32, -73], ['fence', -80, -40, -80, -26], ['fence', -66, -58, -52, -58], ['sandbag', -5, -6, 0, -6], ['sandbag', 4.5, -4, 9, -4],
  ['sandbag', -4, 2, -1, 2], ['sandbag', -11, -34, -11, -30.5], ['sandbag', 9.2, -34, 9.2, -30.5], ['sandbag', -5, -31, -2, -31], ['sandbag', 3, -31, 6, -31],
  ['sandbag', -6, -49, -2, -49], ['sandbag', 0.5, -51, 4, -51], ['sandbag', -8, -80.5, -4, -80.5], ['sandbag', 4, -80.5, 8, -80.5], ['sandbag', -10, -91.5, -6, -91.5],
  ['sandbag', 5, -91.5, 9, -91.5], ['sandbag', -20, -94, -16, -94], ['sandbag', 26, -94, 30, -94], ['stone', -58, 19, -50, 19], ['stone', 48, 22, 56, 22],
  ['stone', -28, 29, -21, 29], ['stone', -14, 24, -8, 24], ['stone', -40, 27, -36, 27], ['stone', 50, 30, 57, 30], ['stone', -62, 30, -56, 30],
  ['stone', 13, 18, 17, 18], ['sandbag', -8, -55, -5, -55], ['sandbag', -7, -70, -4, -70], ['sandbag', 4, -67, 7, -67],
  // Mill hill
  ['sandbag', -38, 106, -33, 106], ['sandbag', -28, 107, -23, 107], ['sandbag', -43, 97, -43, 101], ['sandbag', -17, 97, -17, 101], ['fence', -30, 84, -20, 84],
  ['stone', -46, 112, -38, 112], ['stone', -14, 111, -6, 111], ['sandbag', 5, 90, 9, 90], ['sandbag', 16, 90, 20, 90],
  // Field walls that cover the attack
  ['stone', -64, 120, -56, 120], ['stone', -12, 122, -4, 122], ['stone', 18, 119, 26, 119], ['stone', 44, 116, 52, 116], ['stone', -36, 124, -28, 124], ['stone', 2, 110, 8, 110],
  ['stone', -60, 86, -52, 86], ['stone', -8, 78, 0, 78], ['stone', 40, 80, 48, 80], ['stone', 2, 70, 10, 70], ['stone', 34, 66, 41, 66], ['stone', -26, 72, -18, 72], ['stone', 62, 70, 70, 70], ['stone', -44, 64, -37, 64],
  ['stone', 80, 100, 80, 108], ['stone', 92, 84, 92, 92], ['stone', -84, 96, -84, 104], ['stone', -72, 82, -72, 90],
  // Bridge parapets, culvert, and the south bank
  ['stone', 21.3, 47, 21.3, 63], ['stone', 26.7, 47, 26.7, 63], ['stone', 83.6, 48, 83.6, 60], ['stone', 88.4, 48, 88.4, 60],
  ['sandbag', 14, 43, 19, 43], ['sandbag', 29, 43, 34, 43], ['sandbag', 40, 45, 45, 45], ['sandbag', 6, 44, 11, 44], ['sandbag', -30, 36, -25, 36], ['fence', -16, 27, -4, 27],
  // Manor farm
  ['stone', 95, -4, 95, 14], ['stone', 95, 20, 95, 34], ['stone', 124, 29, 124, 34], ['stone', 128, 31, 140, 31], ['sandbag', 104, 21, 108, 21], ['sandbag', 121, 12, 121, 16],
  // West and rear
  ['fence', -130, 4, -114, 4], ['fence', -114, 12, -114, 28], ['stone', -98, 6, -98, 14], ['fence', -96, 44, -84, 44], ['stone', -104, 34, -96, 34],
  ['sandbag', -54, -108, -49, -108], ['sandbag', -40, -108, -35, -108], ['sandbag', 20, -110, 24, -110], ['fence', 116, -104, 116, -94],
];

// Single props: [type, x, z, turn in quarter turns]
const rows = (type, x0, z0, x1, z1, dx, dz) => { const out = []; for (let z = z0, k = 0; z <= z1; z += dz, k++) for (let x = x0 + (k % 2) * dx * 0.5; x <= x1; x += dx) out.push([type, x, z, 0]); return out; };
export const PROPS = [
  ['wagon', -3, -10, 1], ['wagon', 20, -25, 0], ['wagon', -22, -30, 1], ['wagon', -44, 29, 0], ['wagon', 8, 27, 1], ['wagon', -6, -65, 0], ['wagon', 58, -16, 1],
  ['wagon', -70, -50, 0], ['crates', 10, -18, 0], ['crates', -15, -19, 0], ['crates', 22, -42, 0], ['crates', -21, -43, 0], ['crates', 5, -62, 0], ['crates', -29, -60, 0],
  ['crates', 47, -32, 0], ['crates', -47, -36, 0], ['crates', -3, -104, 0], ['crates', 24, -106, 0], ['crates', -26, -108, 0], ['crates', 8, -114, 0], ['haystack', -24, 29, 0],
  ['haystack', 22, 23, 0], ['haystack', -40, 18, 0], ['haystack', 42, 23, 0], ['haystack', -62, 26, 0], ['haystack', 64, 30, 0], ['haystack', -70, -32, 0], ['haystack', 68, -32, 0],
  ['haystack', 84, 6, 0], ['haystack', -84, 8, 0], ['haystack', 60, -76, 0], ['haystack', -62, -74, 0], ['stook', -4, 21, 0], ['stook', -7, 15, 0], ['stook', -24, 18, 0],
  ['stook', 16, 16, 0], ['stook', 37, 30, 0], ['stook', -52, 30, 0], ['stook', -78, 22, 0], ['stook', 80, 26, 0], ['well', 16, -33, 0], ['shrine', -18, -25, 0],
  ['logs', -48, -48, 0], ['logs', 44, -56, 0], ['logs', -14, -55, 1], ['logs', 60, -54, 1], ['logs', -40, -96, 0], ['logs', 38, -98, 0], ['logs', -12, -110, 0],
  ['logs', -72, -96, 0], ['logs', 60, -100, 0], ['hedgehog', -8, 11, 0], ['hedgehog', 10, 10, 0], ['hedgehog', -1.6, -1, 0], ['hedgehog', -4, -74, 0], ['hedgehog', 5, -73, 0],
  ['sleepers', -13, -84.6, 0], ['sleepers', 14, -87.4, 0], ['sleepers', -5, -87.4, 0], ['sleepers', 6, -84.6, 0],
  // Harvested fields: sheaves in rows, ricks and carts.
  ...rows('stook', 36, 104, 74, 122, 12, 9), ...rows('stook', -128, 88, -92, 116, 12, 9), ...rows('stook', 98, 70, 134, 106, 12, 12), ...rows('stook', -62, 66, -40, 80, 11, 7), ...rows('stook', 60, 64, 78, 68, 8, 4), ...rows('stook', -130, 66, -100, 74, 12, 8),
  ['haystack', -8, 116, 0], ['haystack', 22, 110, 0], ['haystack', -42, 118, 0], ['haystack', 46, 92, 0], ['haystack', -58, 104, 0], ['haystack', -12, 70, 0], ['haystack', 66, 90, 0], ['haystack', -90, 78, 0], ['haystack', 104, 88, 0], ['haystack', 126, 64, 0],
  ['haystack', -120, 40, 0], ['haystack', -132, 24, 0], ['haystack', 60, 20, 0], ['haystack', 78, 24, 0], ['haystack', 122, -20, 0], ['haystack', -108, -40, 0],
  ['wagon', 16.6, 106, 0], ['wagon', -14, 84, 1], ['wagon', 50, 72, 0], ['wagon', 114, 20, 1], ['wagon', -98, 30, 0], ['wagon', 86, -106, 1],
  ['logs', -46, 90, 1], ['logs', 38, 100, 0], ['logs', -114, -14, 0], ['logs', -132, -12, 1], ['logs', 56, -116, 0], ['logs', -84, -112, 0], ['logs', 16, -120, 0], ['logs', -30, -124, 0],
  ['crates', -34, 91, 0], ['crates', 40, 91, 0], ['crates', 123, 22, 0], ['crates', 102, 14, 0], ['crates', 84, -95, 0], ['crates', 90, -100, 0], ['crates', -58, -112, 0], ['crates', -32, -112, 0], ['crates', 62, -96, 0],
  ['hedgehog', 16, 73, 0], ['hedgehog', 26, 74, 0], ['hedgehog', 16.4, 102, 0], ['hedgehog', 28.5, 45, 0],
  ['well', -40, 91, 0], ['well', 112, 14.5, 0], ['shrine', 9, 82, 0], ['shrine', -86, -12, 0], ['sleepers', 60, -92.5, 0], ['sleepers', 118, -92.5, 0],
];

// Knocked-out vehicles: [model id, x, z, facing (0 = towards the Polish side), width, height, length]
export const VEHICLES = [
  ['panzer2', 15, 13, 0.0, 2.22, 1.99, 4.81], ['sdkfz222', 17, -0.5, 0.0, 1.95, 2.0, 4.8],
  ['tks', -9, -14.5, Math.PI, 1.78, 1.33, 2.58], ['7tp', 33, -76.5, Math.PI, 2.43, 2.3, 4.6],
  ['panzer2', 34, 84, 0.0, 2.22, 1.99, 4.81], ['sdkfz222', -4, 105, 0.0, 1.95, 2.0, 4.8],
];

// Rolling stock on the embankment: [type, x0, x1]
export const TRAIN = [['armoured', 24, 34], ['loco', 35, 45], ['armoured', 46, 56], ['freight', -34, -26], ['freight', -46, -38], ['freight', -70, -62], ['freight', 104, 112], ['freight', 114, 122], ['freight', -112, -104]];

// Trees: [kind, x, z, scale]. Woods are scattered by foliage.js from WOODS.
const avenue = (x, z0, z1, dz, off) => { const out = []; for (let z = z0; z <= z1; z += dz) for (const s of [-off, off]) out.push(['poplar', x + s, z, 0.95 + 0.1 * Math.sin(z)]); return out; };
export const TREES = [
  ['lime', -17, -35, 1.25], ['lime', 18, -47, 1.1], ['lime', -28, -19, 1], ['lime', 28, -19, .95], ['birch', -48, -13, 1], ['birch', 48, -13, 1], ['lime', 45, -41, 1],
  ['birch', -45, -44, 1.05], ['birch', -28, -59, 1], ['lime', 29, -66, .9], ['lime', 64, -46, 1.2], ['lime', 84, -48, 1.15], ['lime', 84, -62, 1.1], ['birch', -68, -4, 1],
  ['birch', 70, 2, 1], ['birch', -76, -48, 1], ['lime', -66, -64, 1.1], ['birch', 56, -66, 1], ['birch', -86, -6, 1.1], ['birch', 88, -10, 1.1], ['lime', -82, -68, 1],
  ['birch', 78, -76, 1],
  ...avenue(12, 95, 143, 8, 5.6), ['poplar', 30, 66, 1], ['poplar', 18, 66, 1], ['poplar', 18, 38, 1.05], ['poplar', 30.5, 34, 1],
  // Along the stream
  ...[-140, -122, -108, -94, -64, -46, -20, 4, 46, 62, 74, 100, 124, 138].map((x, i) => [i % 3 ? 'birch' : 'lime', x, streamAt(x) + (i % 2 ? 9.5 : -9), i % 3 ? 1 : 0.85]),
  ['lime', 121, -3, 1.2], ['lime', 97, -7, 1.1], ['lime', 109, -6, 1.15], ['birch', -132, 8, 1], ['lime', -44, 84, .9], ['birch', 88, -112, 1], ['lime', 118, -110, 1.1],
];
export const ORCHARD = [[-74, -42], [-74, -36], [-74, -18], [-68, -42], [70, -20], [76, -20], [82, -20], [70, -14], [76, -14], [82, -14], [82, -32], ...rows('', 126, 58, 138, 62, 6, 4).map(([, x, z]) => [x, z]), ...rows('', -138, -36, -120, -24, 6, 6).map(([, x, z]) => [x, z])];
export const WOODS = [
  { r: [-147, 129, 147, 148], n: 150, lime: 0.15 }, { r: [-147, -148, 147, -112], n: 215, lime: 0.05 },
  { r: [-147, -104, -124, -44], n: 38 }, { r: [122, -78, 147, -30], n: 32 }, { r: [-147, -20, -134, 54], n: 20 },
  { r: [40, 94, 76, 112], n: 14, lime: 0.6 }, { r: [-100, 104, -84, 126], n: 9, lime: 0.6 }, { r: [92, 110, 146, 130], n: 22, lime: 0.3 },
];
export const WINDMILL = { x: -37, z: 100, y: HILL.y };
export const SIGNPOST = [5.4, -6.6];

// Standing plants: ripe rye that was not cut yet, and reeds along the water.
export const PLANTS = [
  { kind: 'grain', r: [-144, 76, -132, 124], density: 1 }, { kind: 'grain', r: [96, 60, 144, 68], density: 1 }, { kind: 'grain', r: [-68, 34, -44, 42], density: 1 }, { kind: 'grain', r: [44, 12, 82, 32], density: 0.9 }, { kind: 'grain', r: [-132, 30, -114, 42], density: 0.9 },
  // Bushes only along the edges of the woods: soldiers see through them, so they must not stand between the lines.
  { kind: 'bush', r: [-140, -112, 140, -107], density: 0.7 }, { kind: 'bush', r: [-125, -104, -119, -44], density: 0.8 }, { kind: 'bush', r: [117, -78, 123, -30], density: 0.8 }, { kind: 'bush', r: [-136, -20, -130, 54], density: 0.7 }, { kind: 'bush', r: [-147, 143, 147, 149], density: 0.8 },
  ...STREAM.pts.slice(0, -1).filter(([x]) => !CAUSEWAYS.some((c) => c > x - 5 && c < x + 15)).map(([x]) => { const z = streamAt(x + 5); return { kind: 'reed', r: [x, z - 5, x + 10, z + 5], density: 0.5 }; }),
];

const row = (z, xs) => xs.map((x) => [x, z]);
const bed = (xs) => xs.map((x) => [x, Math.round((streamAt(x) + 3) * 2) / 2]); // under the bank, out of sight
const REAR = [...row(-119, [-26, -20, -14, 2, 10, 20, 27, 34]), ...row(-125, [-26, -18, 0, 6, 14, 22, 28, 36])];
// Where the battle begins: the Poles under the bank of the stream, the Germans behind the swell at the edge of the woods.
export const SPAWNS = {
  poland: bed([-66, -56, -48, -38, -30, -22, -12, -2, 8, 36]),
  germany: [...row(136, [-64, -48, -38, -30, -22, -8, 2, 24, 34, 46]), ...row(142, [-56, -42, -26, -14, 4, 22, 30, 40])],
};
// Where each side enters while a given objective is contested, about the same distance away for both.
export const PHASE_SPAWNS = {
  mill: SPAWNS,
  bridge: { germany: [...row(109, [48, 58, 66, -12, -24]), ...row(104, [44, 54, 62, 70]), ...row(86, [-26, -34])], poland: [...row(4.5, [-34, -11, 10, 24, 36]), ...row(8.5, [-22, 24]), ...row(-7, [-42, 42]), ...row(-13, [-28, 28])] },
  outpost: { germany: [...bed([-60, -50, -42, -34, -24, -14, -4, 36, 46, 56])], poland: [...row(-43, [-42, -24, -17, 14, 18, 42]), ...row(-58, [-24, -20, 12, 20])] },
  village: { germany: [...row(13, [-46, -38, -22, -12, 20, 26, 36, 46]), [-32.5, 19], [31.5, 20]], poland: [...row(-95.5, [-30, -24, -12, -2, 8, 22]), ...row(-100, [-20, -8, 4, 30])] },
  railway: { germany: [...row(-44, [-43, -24, -16, 17, 26, 43]), ...row(-36, [-26, 24]), [-14, -47], [20, -51]], poland: REAR },
};

// For scripted events (missions/events.js). A truck stops at the last point of its road, or at z = near once the first zone has fallen.
export const SCENE = {
  hideSpawns: true,
  tank: { path: [[18, 215], [12, 150], [12, 92], [24, 68], [24, 42], [12, 24], [1, 8], [2, -8], [2, -20], [11, -26], [13, -40], [10, -52], [0, -58], [0, -76]] }, // the whole road; it stops short of the zone being fought over
  trucks: [
    { path: [[18, 215], [12, 150], [12, 133]], near: 110 },
    { path: [[-78, 215], [-78, 134]], near: 108 },
    { path: [[86, 215], [86, 134]], near: 106 },
  ],
  // Roads for missions/vehicles.js: German armoured car, the two Polish tankettes, and motorcycles, which stop at the last point.
  roads: {
    car: [[-78, 215], [-78, 100], [-77, 66]],
    tksA: [[-9, -140], [1, -99], [2, -58], [11, -43], [11, -25], [6, -17], [2, 0], [18, 34]],
    tksB: [[-9, -140], [1, -99], [2, -58], [11, -43], [11, -25], [6, -17], [0, 5], [-11, 10], [-14, 14]],
    village: [[-9, -140], [1, -99], [2, -58], [11, -43], [11, -25]],
  },
  bikes: [{ path: [[18, 215], [16, 140], [7, 115], [4, 113]] }, { path: [[-78, 215], [-78, 140], [-64, 116], [-62, 114]] }, { path: [[86, 215], [86, 140], [84, 116]] }],
  endings: [[6, -64], [-58, 20], [50, 20], [-20, 74]],
};

const flat = (x, z) => { let d = 9; for (const { r } of BUILDINGS) d = Math.min(d, Math.max(r[0] - x, x - r[2], r[1] - z, z - r[3])); return smooth(2, 8, d); };
const wood = (x, z) => { let d = -1; for (const { r } of WOODS) if (x > r[0] - 1 && x < r[2] + 1 && z > r[1] - 1 && z < r[3] + 1) d = Math.max(d, Math.min(x - r[0], r[2] - x, z - r[1], r[3] - z)); return d > -1 ? smooth(-1, 5, d) : 0; };
const inside = (x, z, a, b, c, d) => smooth(0, 2, Math.min(x - a, c - x, z - b, d - z));

// The shape of the ground (without railway, craters and trenches) and what covers it: [bare earth, stubble field, scorched, sand, forest floor].
export const LAND = {
  height(x, z) {
    // Rolling fields in front of the village and at its sides, rougher ground in the rear woods.
    const field = Math.max(smooth(10, 22, z), smooth(92, 104, Math.abs(x)) * smooth(-76, -70, z)), rear = smooth(-103, -112, z);
    let y = (field + rear) * (fbm(x / 17 + 40, z / 17 + 40) - 0.5) * 1.1 * flat(x, z);
    y += 2.1 * Math.exp(-(((z - 126) / 5) ** 2)) * (0.72 + 0.28 * Math.sin(x / 11)); // a swell that hides the attackers' start
    const top = smooth(36, 16, Math.hypot(x - HILL.x, z - HILL.z)); y += (HILL.y - y) * top;
    const d = Math.abs(z - streamAt(x)); if (d < 9) {
      const over = Math.min(...CAUSEWAYS.map((c) => Math.abs(x - c)));
      y *= smooth(4, 9, d); y -= 2.45 * smooth(6.5, 1.4, d) * smooth(2.9, 3.7, over);
    }
    const out = Math.max(Math.abs(x), Math.abs(z)) - HALF;
    if (out > 0 && d > 9) y += out * 0.07 * smooth(9, 24, d) + (fbm(x / 23, z / 23) - 0.5) * Math.min(out * 0.1, 3) * smooth(9, 24, d);
    return y;
  },
  cover(x, z, dirt, burnt, n2) {
    const ruin = Math.hypot(Math.max(34 - x, 0, x - 46), Math.max(-70 - z, 0, z + 63)); burnt = Math.max(burnt, smooth(4, 0, ruin + n2 * 2) * 0.8);
    const d = Math.abs(z - streamAt(x)), hill = Math.hypot(x - HILL.x, z - HILL.z), over = Math.min(...CAUSEWAYS.map((c) => Math.abs(x - c)));
    const fx = x + ragged(x, z), fz = z + ragged(z + 60, x);
    const field = Math.max(
      inside(fx, fz, -140, 62, 146, 122) * smooth(9, 11, d) * smooth(22, 25, hill), inside(fx, fz, -92, 11, 92, 44) * smooth(9, 11, d),
      inside(fx, fz, -89, -80, -63, 1), inside(fx, fz, 63, -80, 89, 1), inside(fx, fz, -132, 28, -92, 44) * smooth(9, 11, d), inside(fx, fz, 94, -60, 120, -12),
    );
    const bed = smooth(4.2, 2.6, d + (n2 - 0.5)) * smooth(2.9, 3.7, over);
    return [Math.max(dirt, bed * 0.7), field, burnt, bed, wood(x, z)];
  },
};
export const DRESS = dress;
