// Weapon data. Real 1939 figures where the game can use them (magazine, rate of fire);
// damage, spread and recoil are tuned for a fast, Call of Duty style feel.
// Angles in radians, distances in metres, times in seconds.
// geo describes the gun's size: distances back from the muzzle, and the height of the sight line over the bore.

const gun = (d) => ({
  kind: 'gun', auto: false, bolt: false, pellets: 1,
  headMult: 2, legMult: 0.75,
  hipSpread: 0.03, adsSpread: 0.0012, bloom: 0.004, moveSpread: 0.6,
  adsTime: 0.24, aimFov: 50, raiseTime: 0.5,
  magDir: [0, -1, 0], ...d,
});

export const DEFS = {
  // ---------------- Germany
  kar98k: gun({
    name: 'Karabiner 98k', side: 'germany', type: 'rifle', slot: 'primary',
    bolt: true, mag: 5, reserve: 45, rpm: 50,
    damage: 105, minDamage: 85, range: [70, 160],
    hipSpread: 0.03, adsSpread: 0.0004, recoil: [0.05, 0.012], kick: 0.075, adsTime: 0.2, aimFov: 42,
    reloadTime: 2.6, roundTime: 0.62,
    geo: { len: 1.11, sightBack: 0.62, sightUp: 0.045, gripBack: 0.84, foreBack: 0.48 },
  }),
  mp38: gun({
    name: 'MP 38', side: 'germany', type: 'smg', slot: 'primary',
    auto: true, mag: 32, reserve: 128, rpm: 500,
    damage: 36, minDamage: 20, range: [18, 60], headMult: 1.6,
    hipSpread: 0.026, adsSpread: 0.004, bloom: 0.0035, recoil: [0.0095, 0.005], kick: 0.022, adsTime: 0.2, aimFov: 55,
    reloadTime: 2.3, emptyTime: 2.9,
    geo: { len: 0.83, sightBack: 0.4, sightUp: 0.05, gripBack: 0.47, foreBack: 0.27 },
  }),
  mg34: gun({
    name: 'MG 34', side: 'germany', type: 'mg', slot: 'primary',
    auto: true, mag: 50, reserve: 150, rpm: 800,
    damage: 44, minDamage: 32, range: [60, 150], headMult: 1.8,
    hipSpread: 0.055, adsSpread: 0.004, bloom: 0.003, recoil: [0.0105, 0.007], kick: 0.02, adsTime: 0.42, aimFov: 52,
    reloadTime: 4.6, emptyTime: 5.4, raiseTime: 0.8, magDir: [-1, -0.3, 0],
    geo: { len: 1.22, sightBack: 0.7, sightUp: 0.07, gripBack: 0.86, foreBack: 0.55 },
  }),
  p08: gun({
    name: 'Luger P08', side: 'germany', type: 'pistol', slot: 'secondary',
    mag: 8, reserve: 32, rpm: 380,
    damage: 40, minDamage: 22, range: [14, 45],
    hipSpread: 0.022, adsSpread: 0.003, bloom: 0.007, recoil: [0.017, 0.006], kick: 0.035, adsTime: 0.15, aimFov: 60,
    reloadTime: 1.6, emptyTime: 2.0, raiseTime: 0.32, magDir: [0, -0.86, 0.5],
    geo: { len: 0.22, sightBack: 0.2, sightUp: 0.025, gripBack: 0.18, foreBack: 0.17 },
  }),
  stielhandgranate: {
    kind: 'grenade', name: 'Stielhandgranate 24', side: 'germany', slot: 'grenade',
    count: 3, fuse: 4.5, radius: 8, damage: 150, throwSpeed: 18, spin: 9, bounce: 0.3,
  },

  // ---------------- Poland
  wz29: gun({
    name: 'Karabinek wz. 29', side: 'poland', type: 'rifle', slot: 'primary',
    bolt: true, mag: 5, reserve: 45, rpm: 52,
    damage: 105, minDamage: 85, range: [70, 160],
    hipSpread: 0.03, adsSpread: 0.0004, recoil: [0.052, 0.013], kick: 0.075, adsTime: 0.2, aimFov: 42,
    reloadTime: 2.6, roundTime: 0.62,
    geo: { len: 1.1, sightBack: 0.61, sightUp: 0.045, gripBack: 0.83, foreBack: 0.47 },
  }),
  mors: gun({
    name: 'Mors wz. 39', side: 'poland', type: 'smg', slot: 'primary',
    auto: true, mag: 24, reserve: 120, rpm: 525,
    damage: 38, minDamage: 22, range: [22, 65], headMult: 1.6,
    hipSpread: 0.027, adsSpread: 0.0032, bloom: 0.0032, recoil: [0.0088, 0.0045], kick: 0.02, adsTime: 0.22, aimFov: 55,
    reloadTime: 2.2, emptyTime: 2.8,
    geo: { len: 0.97, sightBack: 0.5, sightUp: 0.045, gripBack: 0.66, foreBack: 0.3 },
  }),
  wz28: gun({
    name: 'Browning wz. 28', side: 'poland', type: 'mg', slot: 'primary',
    auto: true, mag: 20, reserve: 160, rpm: 600,
    damage: 50, minDamage: 38, range: [60, 150], headMult: 1.8,
    hipSpread: 0.046, adsSpread: 0.0026, bloom: 0.0035, recoil: [0.0145, 0.006], kick: 0.026, adsTime: 0.36, aimFov: 50,
    reloadTime: 2.9, emptyTime: 3.6, raiseTime: 0.7,
    geo: { len: 1.11, sightBack: 0.72, sightUp: 0.06, gripBack: 0.8, foreBack: 0.52 },
  }),
  vis35: gun({
    name: 'Vis wz. 35', side: 'poland', type: 'pistol', slot: 'secondary',
    mag: 8, reserve: 32, rpm: 380,
    damage: 40, minDamage: 22, range: [14, 45],
    hipSpread: 0.022, adsSpread: 0.003, bloom: 0.0075, recoil: [0.018, 0.006], kick: 0.035, adsTime: 0.15, aimFov: 60,
    reloadTime: 1.5, emptyTime: 1.9, raiseTime: 0.32,
    geo: { len: 0.21, sightBack: 0.18, sightUp: 0.022, gripBack: 0.16, foreBack: 0.15 },
  }),
  wz33: {
    kind: 'grenade', name: 'Granat obronny wz. 33', side: 'poland', slot: 'grenade',
    count: 3, fuse: 4.5, radius: 9, damage: 150, throwSpeed: 17, spin: 5, bounce: 0.35,
  },
};
// Sniper rifles: the same rifles with a telescopic sight, zoomed a little more than the real 4x for play. The scope sits over the magazine, so rounds go in one by one.
const sniper = (base, name) => ({
  ...DEFS[base], name, scope: true, damage: 140, minDamage: 140,
  hipSpread: 0.06, adsSpread: 0.0001, adsTime: 0.3, aimFov: 14, reserve: 40, recoil: [0.035, 0.006],
});
DEFS.kar98k_scope = sniper('kar98k', 'Karabiner 98k with scope');
DEFS.wz29_scope = sniper('wz29', 'Karabinek wz. 29 with scope');
for (const id in DEFS) DEFS[id].id = id;

export const KITS = {
  germany: [
    { id: 'rifleman', name: 'Rifleman', weapons: ['kar98k', 'p08', 'stielhandgranate'] },
    { id: 'assault', name: 'Assault', weapons: ['mp38', 'p08', 'stielhandgranate'] },
    { id: 'support', name: 'Machine gunner', weapons: ['mg34', 'p08', 'stielhandgranate'] },
    { id: 'sniper', name: 'Sniper', weapons: ['kar98k_scope', 'p08', 'stielhandgranate'] },
  ],
  poland: [
    { id: 'rifleman', name: 'Rifleman', weapons: ['wz29', 'vis35', 'wz33'] },
    { id: 'assault', name: 'Assault', weapons: ['mors', 'vis35', 'wz33'] },
    { id: 'support', name: 'Machine gunner', weapons: ['wz28', 'vis35', 'wz33'] },
    { id: 'sniper', name: 'Sniper', weapons: ['wz29_scope', 'vis35', 'wz33'] },
  ],
};
