// Tuning for computer-controlled soldiers. Everything a designer may want to change is here.

// How the AI handles each weapon. Rate of fire, magazine and reload time come from weapons.DEFS when present;
// interval, mag and reload here are the fallback.
// burst = shots per trigger pull, pause = seconds between pulls, spread = multiplier on aim error.
export const HANDLING = {
  kar98k: { role: 'rifle',  interval: 1.9,  mag: 5,  reload: 3.4, burst: [1, 1],  pause: [0.2, 0.9], range: 140, spread: 1.0 },
  wz29:   { role: 'rifle',  interval: 1.9,  mag: 5,  reload: 3.4, burst: [1, 1],  pause: [0.2, 0.9], range: 140, spread: 1.0 },
  mp38:   { role: 'smg',    interval: 0.13, mag: 32, reload: 3.0, burst: [3, 6],  pause: [0.5, 1.2], range: 50,  spread: 2.0 },
  mors:   { role: 'smg',    interval: 0.13, mag: 24, reload: 3.0, burst: [3, 6],  pause: [0.5, 1.2], range: 50,  spread: 2.0 },
  mg34:   { role: 'mg',     interval: 0.08, mag: 50, reload: 5.5, burst: [5, 12], pause: [0.9, 1.8], range: 140, spread: 1.7 },
  wz28:   { role: 'mg',     interval: 0.11, mag: 20, reload: 3.6, burst: [3, 7],  pause: [0.7, 1.4], range: 130, spread: 1.4 },
  p08:    { role: 'pistol', interval: 0.45, mag: 8,  reload: 2.2, burst: [1, 3],  pause: [0.4, 0.9], range: 35,  spread: 1.8 },
  vis35:  { role: 'pistol', interval: 0.45, mag: 8,  reload: 2.2, burst: [1, 3],  pause: [0.4, 0.9], range: 35,  spread: 1.8 },
};

export const SIDES = {
  poland:  { grenade: 'wz33',             squad: ['wz29', 'wz29', 'wz28', 'wz29', 'mors', 'wz29'] },
  germany: { grenade: 'stielhandgranate', squad: ['kar98k', 'kar98k', 'mg34', 'kar98k', 'mp38', 'kar98k'] },
};

// aimError: degrees, once settled. settle: seconds for aim to steady. playerError: extra error when shooting the player.
// playerSlots: how many soldiers may aim properly at the player at once. grenadeGap: seconds between throws, per side.
export const SKILL = {
  easy:   { aimError: 1.15, settle: 1.8, reaction: [0.8, 1.5],   duck: [1.8, 3.4], peek: [1.8, 3.2], advance: [9, 16], playerError: 1.9,  playerSlots: 2, grenadeGap: 26, dodge: 0.45, sight: 85 },
  normal: { aimError: 0.8,  settle: 1.2, reaction: [0.45, 0.95], duck: [1.2, 2.5], peek: [2.0, 3.8], advance: [6, 12], playerError: 1.5,  playerSlots: 3, grenadeGap: 16, dodge: 0.75, sight: 110 },
  hard:   { aimError: 0.55, settle: 0.8, reaction: [0.22, 0.5],  duck: [0.8, 1.7], peek: [2.4, 4.5], advance: [4, 8],  playerError: 1.3,  playerSlots: 5, grenadeGap: 10, dodge: 0.95, sight: 130 },
};

export const BODY = {
  radius: 0.35, step: 0.45,
  eye: { stand: 1.6, crouch: 1.05, prone: 0.42 }, chest: { stand: 1.2, crouch: 0.7, prone: 0.22 }, height: { stand: 1.75, crouch: 1.2, prone: 0.6 },
  speed: { sprint: 5.4, run: 4.4, walk: 2.2, crouch: 1.7, crawl: 0.95 },
};

export const MEMORY_SECONDS = 12;     // how long a lost enemy is remembered
export const DEFEND_RADIUS = 9;       // defenders stay this close to what they hold
export const ATTACK_RADIUS = 5;       // attackers push on until this close to their point
export const FLANK_SECONDS = 45;      // after this a man who goes round the side attacks from wherever he is
export const FOLLOW = { near: 7, leash: 11, far: 16 }; // the squad: starts to follow, fights within, drops everything to catch up
export const PEEKS = [3, 6];          // looks round the same cover this often, then changes place
// Lying down. from: metres to the enemy, nearer he stays on his knees. change: seconds to get down or up. crawl: seconds of one crawl forward.
// drop, dropMg: how often a man caught in the open lies down and fires before he looks for cover, for stay seconds. creep: how often he crawls to the next cover though nobody pins him, if it is within reach metres.
// pinned: under this much fire he crawls instead of running. error, noticed: how lying changes his aim and how fast he is seen.
export const LYING = { from: 18, change: 0.65, crawl: [5, 9], pinned: 0.35, drop: 0.6, dropMg: 0.85, stay: [6, 13], creep: 0.35, reach: 13, error: 0.85, noticed: 0.35 };
export const WOUNDED = 45;            // below this health a man falls back once
// Choosing a way. look, range: metres. The costs are extra metres of detour a man accepts per metre of bad ground.
export const DANGER = { look: 38, range: 90, cellsPerSecond: 260, seenSeconds: 14, seenCost: 2, lossSeconds: 30, lossCost: 1.2, usedSeconds: 9, usedCost: 0.35 };
export const GRENADE = { min: 9, max: 28, safe: 8 };
export const CORPSES = { seconds: 40, max: 16 };

export const between = ([a, b]) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function gauss() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283185307 * Math.random());
}
export const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
