// The battlefield as plain data: Mokra, 1 September 1939, compressed to 200 x 200 m.
// Metres, Y up. German side at +Z, Polish side at -Z. Rectangles are [x0, z0, x1, z1].
// Building edges sit on whole metres and door centres on half metres so the 1 m path grid lines up.
export const NAME = 'Mokra, 1 September 1939';
export const SIGNS = ['SZKOŁA', 'MOKRA'];
export const HALF = 100;

export const OBJECTIVES = [
  { id: 'outpost', name: 'Forward trench', x: 0, z: 38, radius: 12 },
  { id: 'village', name: 'Mokra school', x: 0, z: -6, radius: 12 },
  { id: 'railway', name: 'Railway crossing', x: 0, z: -52, radius: 12 },
];

// Dirt roads as polylines with a half width.
export const ROADS = [
  { w: 2.6, pts: [[-12, 130], [-10, 100], [-7, 80], [0, 62], [1, 42], [2, 26], [2, 14]] },
  { w: 2.3, pts: [[2, 14], [-10, 9], [-13, -5], [-10, -18], [0, -24]] },
  { w: 2.3, pts: [[2, 14], [11, 8], [13, -6], [10, -18], [0, -24]] },
  { w: 2.6, pts: [[0, -24], [0, -40], [0, -62], [-5, -78], [-9, -100], [-10, -130]] },
  { w: 1.9, pts: [[-88, 14], [-62, 18], [-46, 14], [-22, 13], [2, 14], [24, 13], [44, 14], [66, 12], [90, 16]] },
  { w: 1.9, pts: [[-80, -26], [-48, -24], [-22, -24], [0, -24], [22, -25], [46, -24], [64, -31], [84, -34]] },
];

export const EMBANKMENT = { z: -52, crest: 2.2, toe: 6.5, height: 2 };

// Trenches and ditches. Sides slope over 0.8 m so anyone can climb out.
export const TRENCH_SLOPE = 0.8;
export const TRENCHES = [
  // Forward line, broken by the road.
  { r: [-42, 37, -27, 40], d: 1.2 }, { r: [-30, 37, -27, 44], d: 1.2 }, { r: [-30, 41, -16, 44], d: 1.2 },
  { r: [-19, 37, -16, 44], d: 1.2 }, { r: [-19, 37, -5, 40], d: 1.2 },
  { r: [6, 37, 19, 40], d: 1.2 }, { r: [16, 37, 19, 44], d: 1.2 }, { r: [16, 41, 30, 44], d: 1.2 },
  { r: [27, 37, 30, 44], d: 1.2 }, { r: [27, 37, 42, 40], d: 1.2 },
  // Communication trenches back to the cottages.
  { r: [-30, 28, -27, 40], d: 1.2 }, { r: [26, 28, 29, 40], d: 1.2 },
  // Second line in front of the railway.
  { r: [-27, -43, -10, -40], d: 1.2 }, { r: [10, -43, 27, -40], d: 1.2 },
  // Field ditches that cover the attack.
  { r: [-34, 50, -31, 77], d: 1.0 }, { r: [30, 51, 33, 78], d: 1.0 },
  { r: [-72, 44, -69, 70], d: 1.0 }, { r: [72, 48, 75, 72], d: 1.0 },
];

// Shell craters: x, z, radius, depth.
export const CRATERS = [
  [-18, 56, 3, .8], [12, 54, 2.8, .7], [-46, 58, 3, .8], [47, 62, 3.2, .8], [6, 70, 2.6, .7], [-16, 70, 2.6, .7],
  [20, 66, 2.6, .7], [-56, 70, 2.8, .7], [58, 52, 2.6, .7], [-8, 49, 2.4, .7], [40, 50, 2.4, .7],
  [-52, 47, 2.4, .6], [-8, 29.5, 1.8, .5], [47, 30, 2, .5], [-19, -26, 1.8, .4], [29, -26, 2, .5], [-55, -32, 2.4, .6],
];

const cream = 0xe6dcc3, white = 0xe9e6dc, blue = 0xb9cbd6, ochre = 0xd8bd86, log = 0x9a7a58, dark = 0x6d5540;
// doors: [side, centre along that side]; side S faces the German end (+Z), N the Polish end.
export const BUILDINGS = [
  { id: 'cottage-sw', r: [-46, 18, -34, 25], wall: 'plaster', color: white, roof: 'thatch', doors: [['N', -40.5], ['E', 21.5]], part: -38 },
  { id: 'cottage-s1', r: [-25, 18, -13, 25], wall: 'log', color: log, roof: 'thatch', doors: [['N', -19.5], ['S', -15.5]], part: -18 },
  { id: 'cottage-s2', r: [12, 18, 24, 25], wall: 'plaster', color: blue, roof: 'thatch', doors: [['N', 17.5], ['S', 14.5]], part: 19 },
  { id: 'cottage-se', r: [33, 18, 45, 25], wall: 'brick', color: 0xffffff, roof: 'tile', doors: [['N', 39.5], ['W', 21.5]], part: 38 },
  { id: 'farm-w', r: [-40, -5, -32, 7], wall: 'plaster', color: ochre, roof: 'tile', doors: [['E', 1.5], ['W', -2.5]] },
  { id: 'barn-w', r: [-62, -4, -51, 11], wall: 'plank', color: dark, roof: 'thatch', h: 3.6, barn: true, doors: [['S', -56.5, 3], ['N', -56.5, 3], ['E', 3.5]] },
  { id: 'farm-e', r: [31, -5, 39, 7], wall: 'plaster', color: cream, roof: 'tile', doors: [['W', 1.5], ['E', -2.5]] },
  { id: 'barn-e', r: [50, -6, 61, 9], wall: 'plank', color: 0x7a5f45, roof: 'shingle', h: 3.6, barn: true, doors: [['S', 55.5, 3], ['N', 55.5, 3], ['W', 1.5]] },
  { id: 'school', r: [-8, -11, 8, -2], wall: 'brick', color: 0xffffff, roof: 'tile', h: 3.4, doors: [['S', -.5], ['N', 3.5], ['W', -6.5], ['E', -6.5]], part: 2, sign: 'SZKOŁA' },
  { id: 'cottage-w', r: [-37, -20, -25, -13], wall: 'log', color: 0x8b6e50, roof: 'shingle', doors: [['S', -30.5], ['N', -33.5]], part: -31 },
  { id: 'cottage-e', r: [24, -20, 36, -13], wall: 'plaster', color: white, roof: 'thatch', doors: [['S', 29.5], ['N', 33.5]], part: 31 },
  { id: 'cottage-nw', r: [-46, -36, -34, -29], wall: 'plaster', color: cream, roof: 'thatch', doors: [['S', -40.5], ['N', -37.5]], part: -40 },
  { id: 'cottage-n1', r: [-23, -36, -11, -29], wall: 'plaster', color: blue, roof: 'shingle', doors: [['S', -17.5], ['N', -14.5]], part: -16 },
  { id: 'cottage-n2', r: [11, -36, 23, -29], wall: 'log', color: log, roof: 'thatch', doors: [['S', 17.5], ['N', 14.5]], part: 16 },
  { id: 'ruin', r: [34, -36, 46, -29], wall: 'brick', color: 0xb8a79c, ruin: true, doors: [['S', 39.5], ['N', 42.5]] },
  { id: 'chapel', r: [70, -26, 80, -10], wall: 'plaster', color: 0xf0ebdf, roof: 'tile', h: 5, chapel: true, doors: [['S', 75.5], ['N', 72.5], ['W', -20.5]] },
  { id: 'barn-front', r: [54, 32, 65, 42], wall: 'plank', color: 0x75593f, roof: 'shingle', h: 3.4, barn: true, doors: [['S', 59.5, 3], ['N', 59.5, 3], ['W', 37.5]] },
  { id: 'shed-front', r: [-65, 33, -55, 41], wall: 'plank', color: 0x80664a, roof: 'thatch', h: 3, barn: true, doors: [['S', -60.5, 3], ['N', -60.5, 3], ['E', 36.5]] },
  { id: 'signal-hut', r: [12, -67, 19, -61], wall: 'brick', color: 0xffffff, roof: 'tile', doors: [['N', 15.5], ['W', -63.5]] },
];

// Waist-high runs: [type, x0, z0, x1, z1]. Runs are straight along x or z.
export const WALLS = [
  ['stone', -52, 26, -47, 26], ['stone', 46, 27, 54, 27], ['stone', -34, 11, -26, 11], ['stone', 26, 10.6, 33, 10.6],
  ['stone', 66, -30, 66, -22], ['stone', 66, -17, 66, -6], ['stone', 66, -6, 72, -6], ['stone', 79, -6, 86, -6],
  ['fence', -48, 9, -42, 9], ['fence', -44, -22, -39, -22], ['fence', 40, -11, 48, -11], ['fence', 45, 12, 50, 12],
  ['fence', -72, 26, -58, 26], ['fence', 68, 30, 84, 30], ['fence', -30, -38, -26, -38], ['fence', 26, -39, 32, -39],
  ['fence', -80, -6, -80, 8], ['fence', -66, -24, -52, -24],
  ['sandbag', -5, 28, 0, 28], ['sandbag', 4.5, 30, 9, 30], ['sandbag', -4, 36, -1, 36], ['sandbag', -11, 0, -11, 3.5],
  ['sandbag', 11, 0, 11, 3.5], ['sandbag', -5, 3, -2, 3], ['sandbag', 3, 3, 6, 3], ['sandbag', -6, -15, -2, -15],
  ['sandbag', 3, -17, 7, -17], ['sandbag', -8, -46.5, -4, -46.5], ['sandbag', 4, -46.5, 8, -46.5],
  ['sandbag', -10, -57.5, -6, -57.5], ['sandbag', 5, -57.5, 9, -57.5], ['sandbag', -20, -60, -16, -60], ['sandbag', 26, -60, 30, -60],
  ['stone', -58, 53, -50, 53], ['stone', 48, 56, 56, 56], ['stone', -28, 63, -21, 63], ['stone', 36, 70, 43, 70],
  ['stone', -14, 58, -8, 58], ['stone', 22, 72, 28, 72], ['stone', -40, 61, -36, 61], ['stone', 50, 64, 57, 64], ['stone', -62, 64, -56, 64], ['stone', 9, 52, 13, 52],
  ['sandbag', 3, -21, 6, -21], ['sandbag', -7, -36, -4, -36], ['sandbag', 4, -33, 7, -33],
  ['stone', -48, 75, -41, 75], ['stone', 12, 76, 18, 76],
];

// Single props: [type, x, z, turn in quarter turns]
export const PROPS = [
  ['wagon', -3, 24, 1], ['wagon', 20, 9, 0], ['wagon', -22, 4, 1], ['wagon', -44, 63, 0], ['wagon', 8, 61, 1], ['wagon', -6, -31, 0],
  ['wagon', 58, 18, 1], ['wagon', -70, -16, 0],
  ['crates', 9, 13, 0], ['crates', -15, 15, 0], ['crates', 22, -8, 0], ['crates', -21, -9, 0], ['crates', 5, -28, 0], ['crates', -29, -26, 0],
  ['crates', 47, 2, 0], ['crates', -47, -2, 0], ['crates', -3, -70, 0], ['crates', 24, -72, 0], ['crates', -26, -74, 0], ['crates', 8, -80, 0],
  ['haystack', -12, 63, 0], ['haystack', 22, 57, 0], ['haystack', -40, 52, 0], ['haystack', 42, 57, 0], ['haystack', -62, 60, 0],
  ['haystack', 64, 64, 0], ['haystack', -24, 78, 0], ['haystack', 24, 79, 0], ['haystack', -70, 2, 0], ['haystack', 68, 2, 0], ['haystack', 84, 40, 0],
  ['haystack', -84, 42, 0], ['haystack', 60, -42, 0], ['haystack', -62, -40, 0],
  ['stook', -4, 55, 0], ['stook', 4, 50, 0], ['stook', -24, 52, 0], ['stook', 16, 50, 0], ['stook', 37, 64, 0], ['stook', -38, 69, 0],
  ['stook', -52, 64, 0], ['stook', 52, 69, 0], ['stook', -8, 73, 0], ['stook', 0, 78, 0], ['stook', 14, 70, 0], ['stook', -78, 56, 0],
  ['stook', 80, 60, 0], ['stook', 62, 74, 0], ['stook', -64, 78, 0], ['stook', -26, 70, 0],
  ['well', 16, 1, 0], ['shrine', -18, 9, 0], ['logs', -48, -14, 0], ['logs', 44, -22, 0], ['logs', -14, -21, 1], ['logs', 60, -20, 1],
  ['logs', -40, -62, 0], ['logs', 38, -64, 0], ['logs', -12, -76, 0], ['logs', -72, -62, 0], ['logs', 66, -66, 0],
  ['hedgehog', -8, 45, 0], ['hedgehog', 6, 46, 0], ['hedgehog', 2, 33, 0], ['hedgehog', -4, -40, 0], ['hedgehog', 5, -39, 0],
  ['sleepers', -13, -50.6, 0], ['sleepers', 14, -53.4, 0], ['sleepers', -5, -53.4, 0], ['sleepers', 6, -50.6, 0],
  ['wreck', -14, 82, 0],
];

// Knocked-out vehicles: [model id, x, z, facing (0 = towards the Polish side), width, height, length]
export const VEHICLES = [
  ['panzer2', 10, 48, 0.0, 2.22, 1.99, 4.81], ['sdkfz222', 17, 33.5, 0.0, 1.95, 2.0, 4.8],
  ['tks', -9, 19.5, Math.PI, 1.78, 1.33, 2.58], ['7tp', 33, -42.5, Math.PI, 2.43, 2.3, 4.6],
];

// Rolling stock on the embankment: [type, x0, x1]
export const TRAIN = [['armoured', 24, 34], ['loco', 35, 45], ['armoured', 46, 56], ['freight', -34, -26], ['freight', -46, -38], ['freight', -70, -62]];

// Trees: [kind, x, z, scale]. Woods are scattered by index.js from WOODS.
export const TREES = [
  ['lime', -17, -1, 1.25], ['lime', 18, -13, 1.1], ['lime', -28, 15, 1], ['lime', 28, 15, .95], ['birch', -48, 21, 1], ['birch', 48, 21, 1],
  ['lime', 45, -7, 1], ['birch', -45, -10, 1.05], ['birch', -28, -25, 1], ['lime', 29, -32, .9], ['lime', 64, -12, 1.2], ['lime', 84, -14, 1.15],
  ['lime', 84, -28, 1.1], ['birch', -68, 30, 1], ['birch', 70, 36, 1], ['birch', -76, -14, 1], ['lime', -66, -30, 1.1], ['birch', 56, -32, 1],
  ['birch', -13, 88, 1], ['birch', -86, 28, 1.1], ['birch', 88, 24, 1.1], ['lime', -82, -34, 1], ['birch', 78, -42, 1], ['birch', -50, 82, 1], ['birch', 50, 80, 1],
];
export const ORCHARD = [[-74, -8], [-74, -2], [-74, 16], [-68, -8], [70, 14], [76, 14], [82, 14], [70, 20], [76, 20], [82, 20], [82, 2]];
export const WOODS = [
  { r: [-97, 81, 97, 98], n: 95 }, { r: [-97, -98, 97, -66], n: 130 },
  { r: [-97, -60, -84, 60], n: 26 }, { r: [88, -60, 97, 70], n: 22 },
];
export const WINDMILL = { x: -76, z: 22 };

const row = (z, xs) => xs.map((x) => [x, z]);
export const SPAWNS = {
  poland: [...row(-86, [-30, -22, -16, 2, 10, 17, 24, 32]), ...row(-91, [-26, -18, 0, 6, 14, 22, 28, 36])],
  germany: [...row(87, [-34, -26, -20, 0, 8, 15, 22, 30]), ...row(92, [-30, -22, 4, 11, 18, 26, 34, 40])],
};
// Where each side enters while a given objective is contested, about the same distance away for both.
export const PHASE_SPAWNS = {
  outpost: { germany: SPAWNS.germany, poland: [...row(-9, [-42, -24, -17, 14, 18, 42]), ...row(-24, [-24, -20, 12, 20])] },
  village: { germany: [...row(47, [-46, -38, -22, -12, 14, 24, 36, 46]), [-32.5, 53], [31.5, 54]], poland: [...row(-61.5, [-30, -24, -12, -2, 8, 22]), ...row(-66, [-20, -8, 4, 30])] },
  railway: { germany: [...row(-10, [-43, -24, -16, 17, 26, 43]), ...row(-2, [-26, 24]), [-14, -13], [20, -17]], poland: SPAWNS.poland },
};
