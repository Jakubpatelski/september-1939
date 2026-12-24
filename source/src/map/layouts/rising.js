// The Warsaw Uprising in Ochota, 1 August 1944: the same streets as in warsaw.js, five years later and seen from the other side.
// Now the Poles come from +Z, and the Germans sit in the student house on Narutowicz Square. A grey, wet evening instead of September sun.
import * as city from './warsaw.js';
import { surfaces } from './warsaw-city.js';
import { rng } from '../util.js';
export * from './warsaw.js';

export const NAME = 'Warsaw, August 1944';
export const LOOK = { poland: 'rising' };

// Low cloud after rain. The street shines, and the light goes early.
export const MOOD = {
  sun: [0.62, 0.42, -0.5], haze: 0x7f8b96, fog: 0.0085, sunColor: 0xd9e2ee, sunLight: 1.5, sky: 0x9fb0c4, ground: 0x4f5154, skyLight: 1.35, reflect: 1.25,
  tint: [0.42, 0.47, 0.54], smoke: 0.7, relief: 0.8, photo: 'skyMist', mist: [0.012, 0, 6], glow: 0.2, wet: 1, columns: 1, rays: 0, cloudShadow: 0, exposure: 1.1,
  motes: { count: 260, colour: 0x5a5753, size: 0.03, wind: 0.7, fall: 0.3 }, birds: null,
  weather: { rain: 0.75, wind: [1.4, 0.5] },
};

export const OBJECTIVES = [
  { id: 'outpost', name: 'Opaczewska corner', x: 0, z: 37, radius: 12 },
  { id: 'crossing', name: 'Kopińska crossing', x: 0, z: -7, radius: 12 },
  { id: 'square', name: 'The student house', x: -27, z: -61, radius: 13 },
];

const swap = ({ poland, germany }) => ({ poland: germany, germany: poland });
export const SPAWNS = swap(city.SPAWNS);
export const PHASE_SPAWNS = Object.fromEntries(Object.entries(city.PHASE_SPAWNS).map(([id, s]) => [id, swap(s)]));
// Burnt-out cars and a tank from later in the Uprising stand where tanks stood in 1939.
export const VEHICLES = [['opel', -3.6, 60, 0.5, 3, 2.2, 5.4], ['sdkfz222', 5, -18.5, 2.6, 2.4, 1.8, 4.6]];

export const SCENE = {
  city: true, raiseFlag: true,
  tank: { path: [[20, -139], [20, -84], [6, -76], [1.8, -40], [1.8, 24]] }, // from the city centre, round the church and down Grojecka
  endings: [[-22, -58], [3, 36], [-3, 22], [0, -62]],
  start: { poland: [0.5, 97] },
  fires: [[-31, 14, 25, 2], [44, 9, 26, 1.6], [-66, 17, -7, 3], [44, 10, -70, 1.8], [-3.6, 1.4, 60, 1.3]],
};

const KOTWICA = 'M-34 -70 L-34 40 M-34 -70 Q46 -72 34 -30 Q20 4 -34 -4 M-74 24 Q-66 72 -34 74 Q4 74 12 34 L26 66 L40 34 L56 66 L74 24';
export const SURFACES = (THREE, gfx, std, canvasTexture) => {
  const mats = surfaces(THREE, gfx, std, canvasTexture), paint = (g, x, y, s, colour) => { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = colour; g.lineWidth = 13; g.lineCap = 'round'; g.stroke(new Path2D(KOTWICA)); g.restore(); };
  // Proclamations of the occupier, and the anchor of Fighting Poland painted over them at night.
  mats.posters = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, map: canvasTexture(THREE, 1024, 512, (g) => {
    const page = (i, back, draw) => { g.save(); g.translate(i * 256, 0); g.fillStyle = back; g.fillRect(0, 0, 256, 512); draw(); g.restore(); };
    const text = (t, y, size, colour, face = 'Georgia, serif') => { g.fillStyle = colour; g.font = `bold ${size}px ${face}`; g.fillText(t, 128, y, 226); }, lines = (a, b, colour) => { g.fillStyle = colour; for (let y = a; y < b; y += 14) g.fillRect(22, y, y % 42 ? 212 : 140, 5); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    page(0, '#c25a46', () => { text('BEKANNTMACHUNG', 44, 28, '#1a1210'); text('OBWIESZCZENIE', 82, 28, '#1a1210'); lines(120, 440, '#3a1a15'); text('Warschau, 1944', 474, 22, '#1a1210'); });
    page(1, '#cfc6b0', () => { text('AN DIE BEVÖLKERUNG', 44, 24, '#1f1b17'); lines(80, 450, '#4a443b'); paint(g, 128, 270, 1.45, '#14110f'); });
    page(2, '#8c8778', () => { paint(g, 128, 240, 1.5, '#f0ece0'); });
    page(3, '#d8cfb8', () => { text('NUR FÜR', 130, 52, '#1b1b1b', 'Arial, sans-serif'); text('DEUTSCHE', 200, 52, '#1b1b1b', 'Arial, sans-serif'); g.strokeStyle = '#1b1b1b'; g.lineWidth = 6; g.strokeRect(16, 80, 224, 172); paint(g, 128, 380, 1, '#8f1d18'); });
  }) });
  return mats;
};

export const DRESS = (B, ground, kit) => {
  city.DRESS(B, ground, kit);
  // A concrete post in front of the student house, with sandbags and wire
  const R = rng(1944), { sacks, windows } = kit, x = -30, z = -47.6, y = ground(x, z);
  const block = (a, b, c, d, e, f) => { B.box('plaster', x + a, y + b, z + c, x + d, y + e, z + f, 0x9b9a94, { uv: 3, shade: b <= 0 ? 0.72 : 1 }); B.solid(x + a, y + b, z + c, x + d, y + e, z + f, 'stone'); };
  block(-1.7, -0.1, 0.9, 1.7, 1, 1.4); block(-1.7, 1.5, 0.9, 1.7, 2.1, 1.4); block(-1.7, 1, 0.9, -1.1, 1.5, 1.4); block(1.1, 1, 0.9, 1.7, 1.5, 1.4); block(-1.7, -0.1, -1.3, -1.25, 2.1, 0.9); block(1.25, -0.1, -1.3, 1.7, 2.1, 0.9); block(-1.8, 2.1, -1.4, 1.8, 2.4, 1.5);
  windows.push({ x, z: z + 0.35, dx: 0, dz: 1 });
  for (let i = 0; i < 9; i++) sacks.push([x - 2 + i * 0.5, y + 2.47, z + 1.2, (R() - 0.5) * 0.4, 1]);
  // The flag that goes up when the house is taken
  const fx = -37.4, fy = 12.5, fz = -58; B.at(fx, fy, fz, 0, 0, -0.9).cyl('wood', 0, 0, 0, 0.04, 0.03, 3.4, 0xb09a78, { seg: 6 }).home();
  for (const [t0, t1, hex] of [[0, 0.5, 0xb3202c], [0.5, 1, 0xf1eee6]]) for (let i = 0; i < 5; i++) { const p = (k, t) => [fx + 1 + k * 0.32, fy + 0.7 + k * 0.25 - 2.4 * (1 - t), fz + Math.sin(k * 1.4 + t * 2) * 0.12], q = [p(i, t0), p(i + 1, t0), p(i + 1, t1), p(i, t1)], uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; B.quad('flag', q, uv, hex); B.quad('flag', [q[1], q[0], q[3], q[2]], uv, hex); }
};
