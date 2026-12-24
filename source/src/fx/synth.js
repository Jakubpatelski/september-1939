// Every sound in the game is generated here from noise and sine waves, so there are no audio files and no licences.
// Pure functions: each returns mono samples at SAMPLE_RATE.
export const SAMPLE_RATE = 44100;
const SR = SAMPLE_RATE, TAU = Math.PI * 2;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const make = (seconds) => new Float32Array(Math.ceil(seconds * SR));

function noise(seconds, r) {
  const b = make(seconds);
  for (let i = 0; i < b.length; i++) b[i] = r() * 2 - 1;
  return b;
}

// RBJ biquad, in place.
function filter(b, type, freq, q = 0.707) {
  const w = TAU * Math.min(freq, SR * 0.45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; }
  else if (type === 'high') { b1 = -(1 + c); b0 = b2 = -b1 / 2; }
  else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < b.length; i++) {
    const x = b[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y; b[i] = y;
  }
  return b;
}

// Two-pole low-pass whose cutoff falls exponentially from f0 to f1.
function sweepLow(b, f0, f1, tau) {
  let y = 0, z = 0;
  for (let i = 0; i < b.length; i++) {
    const f = f1 + (f0 - f1) * Math.exp(-i / SR / tau), k = 1 - Math.exp(-TAU * f / SR);
    y += k * (b[i] - y); z += k * (y - z); b[i] = z;
  }
  return b;
}

const decay = (b, tau, attack = 0) => {
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] *= Math.exp(-t / tau) * (attack ? Math.min(1, t / attack) : 1);
  }
  return b;
};

function mix(out, src, gain = 1, at = 0) {
  const o = Math.round(at * SR);
  for (let i = 0; i < src.length && i + o < out.length; i++) out[i + o] += src[i] * gain;
  return out;
}

function thump(seconds, f0, f1, tau, amp) {
  const b = make(seconds);
  let ph = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / tau)) / SR;
    b[i] = Math.sin(ph) * Math.exp(-t / amp) * Math.min(1, t / 0.0015);
  }
  return b;
}

// Peak-normalise after soft clipping, and fade the ends so nothing clicks.
function finish(b, drive = 1, peak = 0.95, fadeIn = 0) {
  let m = 1e-9;
  for (const x of b) m = Math.max(m, Math.abs(x));
  const n = Math.tanh(drive), fade = Math.min(b.length >> 2, SR * 0.03);
  for (let i = 0; i < b.length; i++) {
    b[i] = Math.tanh(b[i] / m * drive) / n * peak;
    const left = b.length - 1 - i;
    if (left < fade) b[i] *= left / fade;
    if (i < fadeIn * SR) b[i] *= i / (fadeIn * SR);
  }
  return b;
}

const rms = (b) => { let s = 0; for (const x of b) s += x * x; return Math.sqrt(s / b.length) || 1; };
const level = (b, target) => { const k = target / rms(b); for (let i = 0; i < b.length; i++) b[i] *= k; return b; };

// crack: supersonic snap. body: powder blast. boom: chest thump. tail: how long the field answers.
export function gunshot({ seed = 1, crack = 1, body = 1, boom = 1, bodyTau = 0.05, bright = 7000, boomHz = 62, tail = 0.5, length = 1.1 }) {
  const r = rng(seed), out = make(length);
  mix(out, decay(filter(noise(0.05, r), 'high', 2200), 0.0055), 1.5 * crack);
  mix(out, decay(sweepLow(noise(0.45, r), bright, 380, 0.03), bodyTau, 0.0008), 3.2 * body);
  mix(out, thump(0.4, boomHz * 3.4, boomHz, 0.022, 0.085), 1.15 * boom);
  // Echoes off tree lines and houses: smeared, darker with each return.
  for (let i = 0; i < 6; i++) {
    const at = 0.045 + i * 0.07 + r() * 0.05;
    const e = decay(sweepLow(noise(0.5, r), 2600 / (1 + i * 0.6), 260, 0.12), 0.1 + i * 0.02, 0.012);
    mix(out, e, tail * 1.5 * Math.pow(0.68, i), at);
  }
  return finish(out, 2.6);
}

export function distantShot({ seed = 1, low = 900, length = 1.3 }) {
  const r = rng(seed), out = make(length);
  mix(out, decay(filter(noise(0.08, r), 'band', low * 1.6, 0.8), 0.014, 0.001), 1.6);
  for (let i = 0; i < 7; i++) {
    const at = i * (0.05 + r() * 0.045);
    mix(out, decay(sweepLow(noise(0.6, r), low, 170, 0.18), 0.13, 0.008), Math.pow(0.72, i) * 2, at);
  }
  mix(out, thump(0.5, 130, 55, 0.05, 0.12), 0.6);
  return finish(out, 1.6);
}

export function explosion({ seed = 1, size = 1, length = 3.4 }) {
  const r = rng(seed), out = make(length);
  mix(out, decay(filter(noise(0.09, r), 'high', 1400), 0.012), 1.2);
  mix(out, decay(sweepLow(noise(1.4, r), 5200, 170, 0.09), 0.22 * size, 0.001), 5);
  mix(out, thump(1.6, 120, 29, 0.07, 0.38 * size), 2.1);
  mix(out, decay(sweepLow(noise(length, r), 900, 70, 0.5), 0.75 * size, 0.05), 5.5);
  for (let i = 0; i < 5; i++) mix(out, decay(sweepLow(noise(1, r), 1100 / (i + 1), 120, 0.2), 0.24, 0.03), 0.9 * Math.pow(0.7, i), 0.16 + i * 0.17 + r() * 0.08);
  // Earth and splinters coming back down.
  for (let i = 0; i < 70; i++) {
    const at = 0.45 + Math.pow(r(), 0.8) * (length - 1.2), g = 0.16 * r() * Math.exp(-(at - 0.45) / 0.9);
    mix(out, decay(filter(noise(0.03, r), 'band', 500 + r() * 2600, 1.4), 0.006 + r() * 0.006), g * 2, at);
  }
  return finish(out, 3.2);
}

export function distantExplosion({ seed = 1, length = 3.6 }) {
  const r = rng(seed), out = make(length);
  mix(out, thump(1.6, 62, 31, 0.1, 0.42), 1);
  for (let i = 0; i < 6; i++) mix(out, decay(sweepLow(noise(2.2, r), 340, 60, 0.4), 0.45, 0.04), 5 * Math.pow(0.75, i), i * (0.1 + r() * 0.16));
  return finish(out, 1.4, 0.95, 0.004);
}

// A struck piece of steel: a few inharmonic modes plus contact noise.
function clack(r, { hz = 1900, ring = 0.018, noiseAmt = 1, low = 0.5 }) {
  const out = make(0.16);
  for (const [k, g] of [[1, 1], [1.53, 0.7], [2.31, 0.5], [3.17, 0.35], [4.4, 0.2]]) {
    const f = hz * k * (0.97 + r() * 0.06), tau = ring / Math.sqrt(k), ph = r() * TAU;
    for (let i = 0; i < out.length; i++) out[i] += Math.sin(TAU * f * i / SR + ph) * Math.exp(-i / SR / tau) * g * 0.35;
  }
  mix(out, decay(filter(noise(0.06, r), 'band', hz * 1.3, 0.8), 0.005), 1.8 * noiseAmt);
  mix(out, thump(0.06, 320, 150, 0.01, 0.014), low);
  return out;
}

function slide(r, seconds, hz) {
  const b = filter(noise(seconds, r), 'band', hz, 1.1);
  for (let i = 0; i < b.length; i++) b[i] *= Math.sin(Math.PI * i / b.length) * (0.6 + 0.4 * Math.sin(i / SR * 260));
  return b;
}

// parts: [time, kind, hz, gain]
function mechanism(seed, length, parts, peak = 0.8) {
  const r = rng(seed), out = make(length);
  for (const [at, kind, hz, g] of parts) {
    if (kind === 'slide') mix(out, slide(r, 0.11, hz), g, at);
    else if (kind === 'cloth') mix(out, slide(r, 0.24, hz), g, at);
    else mix(out, clack(r, { hz, ring: kind === 'ring' ? 0.07 : 0.014 }), g, at);
  }
  return finish(out, 1.4, peak);
}

export const bolt = (seed) => mechanism(seed, 0.85, [[0, 'clack', 1700, 0.8], [0.09, 'slide', 2600, 0.8], [0.2, 'clack', 1250, 1], [0.38, 'slide', 2300, 0.7], [0.49, 'clack', 1500, 1], [0.6, 'clack', 2100, 0.9]]);
export const dryClick = (seed) => mechanism(seed, 0.16, [[0, 'clack', 2600, 1]], 0.7);
// Reloading is split into stages so each one lands on the matching hand movement.
export const reloadStart = (seed) => mechanism(seed, 0.45, [[0, 'cloth', 850, 0.6], [0.16, 'clack', 1700, 0.8]], 0.7);
export const magOut = (seed) => mechanism(seed, 0.4, [[0, 'clack', 1900, 0.8], [0.06, 'slide', 1700, 0.9], [0.17, 'cloth', 700, 0.4]]);
export const magIn = (seed) => mechanism(seed, 0.35, [[0, 'slide', 1500, 0.7], [0.1, 'clack', 1050, 1], [0.13, 'clack', 1900, 0.5]]);
export const roundIn = (seed) => mechanism(seed, 0.3, [[0, 'slide', 3200, 0.8], [0.09, 'clack', 1600, 0.8], [0.11, 'ring', 3300, 0.25]], 0.7);
export const beltIn = (seed) => mechanism(seed, 0.8, [[0, 'ring', 2600, 0.4], [0.09, 'ring', 2900, 0.35], [0.18, 'ring', 2500, 0.4], [0.27, 'ring', 2750, 0.35], [0.5, 'clack', 950, 1]]);
export const charge = (seed) => mechanism(seed, 0.45, [[0, 'slide', 2200, 0.9], [0.12, 'clack', 1250, 1], [0.24, 'clack', 1700, 0.8]]);
export const ammoPickup = (seed) => mechanism(seed, 0.55, [[0, 'cloth', 950, 0.7], [0.1, 'ring', 3300, 0.6], [0.16, 'ring', 2850, 0.5], [0.21, 'ring', 3600, 0.45], [0.34, 'clack', 1100, 0.6]], 0.75);
export const gunPickup = (seed) => mechanism(seed, 0.6, [[0, 'cloth', 750, 0.7], [0.12, 'clack', 850, 1], [0.15, 'ring', 1900, 0.3], [0.34, 'clack', 1400, 0.8]]);
export const pin = (seed) => mechanism(seed, 0.3, [[0, 'slide', 3600, 0.5], [0.08, 'ring', 3400, 0.6]], 0.6);
export const bounce = (seed) => mechanism(seed, 0.3, [[0, 'clack', 900, 1], [0.01, 'ring', 1700, 0.4]], 0.8);

export function casing(seed) {
  const r = rng(seed), out = make(0.5);
  let at = 0, g = 1;
  for (let i = 0; i < 4; i++) { mix(out, clack(r, { hz: 4300, ring: 0.03, noiseAmt: 0.3, low: 0 }), g, at); at += 0.11 * Math.pow(0.65, i) + r() * 0.02; g *= 0.5; }
  return finish(out, 1, 0.6);
}

const STEP = {
  dirt: { hz: 420, tau: 0.035, grit: 0.35, gritHz: 2200 }, grass: { hz: 700, tau: 0.05, grit: 0.8, gritHz: 3600 },
  stone: { hz: 1300, tau: 0.014, grit: 0.5, gritHz: 4200 }, wood: { hz: 300, tau: 0.03, grit: 0.15, gritHz: 1800, knock: 170 },
  metal: { hz: 1700, tau: 0.02, grit: 0.2, gritHz: 5000, knock: 420 }, water: { hz: 900, tau: 0.08, grit: 0.9, gritHz: 1700 },
};
export const STEP_SURFACES = Object.keys(STEP);
export function footstep(surface, seed) {
  const s = STEP[surface], r = rng(seed), out = make(0.32);
  const hit = (at, g) => {
    mix(out, decay(sweepLow(noise(0.2, r), s.hz * 2, s.hz * 0.5, 0.03), s.tau, 0.002), 3 * g, at);
    mix(out, thump(0.1, s.knock ? s.knock * 1.5 : 130, s.knock || 60, 0.01, 0.025), 0.9 * g, at);
  };
  hit(0, 1); hit(0.075 + r() * 0.02, 0.5); // heel, then toe
  for (let i = 0; i < 26; i++) mix(out, decay(filter(noise(0.02, r), 'band', s.gritHz * (0.6 + r() * 0.8), 1.2), 0.003 + r() * 0.004), s.grit * r() * 0.8, r() * 0.17);
  return finish(out, 1.2, 0.8);
}

export function impact(surface, seed) {
  const r = rng(seed), out = make(0.6);
  const thud = (f0, f1, g) => mix(out, decay(sweepLow(noise(0.3, r), f0, f1, 0.02), 0.03, 0.0005), g);
  const bits = (n, hz, spread, g) => { for (let i = 0; i < n; i++) mix(out, decay(filter(noise(0.03, r), 'band', hz * (0.6 + r()), 1.6), 0.005), g * r(), 0.02 + r() * spread); };
  if (surface === 'stone') { thud(7000, 900, 3); bits(22, 3200, 0.3, 0.8); }
  else if (surface === 'wood') { thud(3000, 420, 3); mix(out, thump(0.2, 420, 210, 0.01, 0.03), 1); bits(12, 1500, 0.16, 0.7); }
  else if (surface === 'metal') { thud(8000, 1500, 1.6); mix(out, clack(r, { hz: 1250 + r() * 500, ring: 0.09 }), 1.6); }
  else if (surface === 'glass') { bits(60, 5600, 0.4, 1.3); for (let i = 0; i < 9; i++) mix(out, clack(r, { hz: 3200 + r() * 3600, ring: 0.03, noiseAmt: 0.1, low: 0 }), 0.5 * r(), r() * 0.33); }
  else if (surface === 'flesh') { thud(1100, 180, 3); mix(out, thump(0.2, 170, 65, 0.02, 0.05), 1.3); }
  else if (surface === 'water') { mix(out, decay(sweepLow(noise(0.5, r), 5200, 700, 0.1), 0.11, 0.01), 3); mix(out, thump(0.2, 700, 240, 0.05, 0.05), 0.5); }
  else { thud(1900, 240, 3.4); mix(out, thump(0.15, 180, 70, 0.02, 0.03), 0.9); bits(20, 1700, 0.28, 0.5); }
  return finish(out, 1.6, 0.85);
}

export function ricochet(seed) {
  const r = rng(seed), out = make(0.75), f0 = 3300 + r() * 1500, wob = 28 + r() * 20;
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, f = f0 * Math.exp(-t * 1.5) * (1 + 0.02 * Math.sin(TAU * wob * t));
    ph += TAU * f / SR;
    out[i] = (Math.sin(ph) + 0.4 * Math.sin(ph * 2.01)) * Math.exp(-t / 0.19) * Math.min(1, t / 0.012) * (0.75 + 0.25 * Math.sin(TAU * wob * t));
  }
  mix(out, decay(filter(noise(0.7, r), 'band', 4200, 2), 0.14, 0.01), 0.7);
  return finish(out, 1, 0.6);
}

// Bullet passing the listener's head: a snap, then the rip of air behind it.
export function whizz(seed) {
  const r = rng(seed), out = make(0.32);
  mix(out, decay(filter(noise(0.03, r), 'high', 2600), 0.0025), 2.2, 0.02);
  const w = filter(noise(0.3, r), 'band', 3000, 1.6);
  sweepLow(w, 9000, 900, 0.06);
  for (let i = 0; i < w.length; i++) { const t = i / SR; w[i] *= Math.exp(-(((t - 0.035) / (t < 0.035 ? 0.014 : 0.06)) ** 2)); }
  mix(out, w, 3);
  return finish(out, 1.5, 0.85);
}

export function throwWhoosh(seed) {
  const r = rng(seed), out = filter(noise(0.38, r), 'band', 850, 0.9);
  for (let i = 0; i < out.length; i++) out[i] *= Math.sin(Math.PI * i / out.length) ** 2;
  return finish(out, 1, 0.55);
}

export function bodyFall(seed) {
  const r = rng(seed), out = make(0.8);
  for (const [at, g] of [[0, 0.6], [0.17, 1], [0.3, 0.4]]) { mix(out, decay(sweepLow(noise(0.3, r), 900, 130, 0.03), 0.06, 0.004), 3 * g, at); mix(out, thump(0.2, 110, 48, 0.02, 0.05), g, at); }
  mix(out, slide(r, 0.4, 1300), 0.35, 0.1);
  return finish(out, 1.3, 0.75);
}

export function heartbeat() {
  const out = make(0.5);
  mix(out, thump(0.25, 75, 42, 0.03, 0.06), 1); mix(out, thump(0.25, 90, 48, 0.03, 0.045), 0.7, 0.19);
  return finish(out, 1.4, 0.8);
}

export function earRing() {
  const out = make(4);
  for (let i = 0; i < out.length; i++) { const t = i / SR; out[i] = (Math.sin(TAU * 3150 * t) + 0.5 * Math.sin(TAU * 4270 * t)) * Math.exp(-t / 1.1) * Math.min(1, t / 0.05); }
  return finish(out, 1, 0.5);
}

export const uiClick = (seed) => mechanism(seed, 0.12, [[0, 'clack', 1500, 1]], 0.4);
// What the player hears when a shot lands: dry and short, so that it cuts through the battle.
export function hitTick(seed) {
  const r = rng(seed), out = make(0.09);
  mix(out, decay(filter(noise(0.06, r), 'band', 2300, 1.1), 0.011), 2.2); mix(out, thump(0.08, 420, 210, 0.01, 0.014), 0.5);
  return finish(out, 1.3, 0.7);
}
export function headTick(seed) { // the clink of a helmet
  const r = rng(seed), out = make(0.32);
  for (let i = 0; i < out.length; i++) { const t = i / SR; out[i] = (Math.sin(TAU * 2140 * t) + 0.6 * Math.sin(TAU * 3390 * t) + 0.35 * Math.sin(TAU * 5210 * t)) * Math.exp(-t / 0.055) * 0.5; }
  mix(out, decay(filter(noise(0.05, r), 'band', 3200, 0.9), 0.008), 2);
  return finish(out, 1.2, 0.7);
}
export function killThud(seed) {
  const r = rng(seed), out = make(0.3);
  mix(out, thump(0.26, 170, 66, 0.025, 0.07), 1.1); mix(out, decay(filter(noise(0.08, r), 'band', 1300, 0.8), 0.018), 1.5);
  return finish(out, 1.4, 0.8);
}
export function objective() {
  // Two low drum strokes; reads as "ground taken" without a videogame jingle.
  const r = rng(77), out = make(1.3);
  for (const at of [0, 0.24]) { mix(out, thump(0.9, 150, 82, 0.03, 0.22), 1, at); mix(out, decay(sweepLow(noise(0.3, r), 2600, 300, 0.03), 0.05), 1, at); }
  return finish(out, 1.3, 0.7);
}

// Overlap the end onto the start so a loop has no seam.
function seamless(b, overlap = 0.5) {
  const n = Math.round(overlap * SR), len = b.length - n, out = b.slice(0, len);
  for (let i = 0; i < n; i++) { const k = i / n; out[i] = b[i] * Math.sqrt(k) + b[len + i] * Math.sqrt(1 - k); }
  return out;
}

export function windLoop() {
  const r = rng(5), len = 9, a = level(filter(filter(noise(len, r), 'low', 420), 'high', 60), 0.12), b = level(filter(noise(len, r), 'band', 780, 1.4), 0.05);
  for (let i = 0; i < a.length; i++) { const t = i / SR; a[i] = a[i] * (0.7 + 0.3 * Math.sin(t * 0.9)) + b[i] * (0.5 + 0.5 * Math.sin(t * 1.37 + 1)) ** 2; }
  return seamless(a, 1);
}

// Steady rain: a soft hiss, a lower rush on roofs and earth, and single drops close by.
export function rainLoop() {
  const r = rng(41), len = 8, out = level(filter(filter(noise(len, r), 'high', 1100), 'low', 7200), 0.05);
  mix(out, level(filter(noise(len, r), 'band', 520, 0.7), 0.035));
  for (let i = 0; i < 900; i++) mix(out, decay(filter(noise(0.02, r), 'band', 1400 + r() * 4200, 2.2), 0.0015 + r() * 0.003), 0.55 * r() * r(), r() * (len - 0.05));
  for (let i = 0; i < 46; i++) mix(out, thump(0.09, 900 + r() * 700, 500, 0.02, 0.012), 0.07 * r(), r() * (len - 0.1));
  return level(seamless(out, 0.8), 0.11);
}

// A flare going up: a dull pop, then a thin hiss while it climbs.
export function flarePop() {
  const r = rng(43), out = make(2.4);
  mix(out, thump(0.4, 190, 70, 0.03, 0.09), 1.6); mix(out, decay(filter(noise(0.3, r), 'low', 1500), 0.05, 0.002), 1.4);
  const hiss = filter(noise(2, r), 'band', 3400, 1.3); for (let i = 0; i < hiss.length; i++) { const t = i / hiss.length; hiss[i] *= Math.sin(Math.PI * Math.min(1, t * 1.1)) * (1 - t); }
  mix(out, hiss, 0.35, 0.12);
  return level(out, 0.075);
}

// The front beyond the map: overlapping artillery too far off to pick out single guns.
export function frontLoop() {
  const r = rng(9), len = 13, out = level(filter(filter(noise(len, r), 'low', 85), 'low', 85), 0.05);
  for (let i = 0; i < 26; i++) mix(out, decay(sweepLow(noise(1.5, r), 210, 45, 0.3), 0.32, 0.06), 0.5 + r() * 1.6, r() * (len - 1.6));
  return level(seamless(out, 1), 0.12);
}

export function fireLoop() {
  const r = rng(12), len = 5, out = level(filter(noise(len, r), 'low', 260), 0.09);
  for (let i = 0; i < 150; i++) mix(out, decay(filter(noise(0.03, r), 'band', 900 + r() * 3600, 1.5), 0.002 + r() * 0.005), 0.9 * r() * r(), r() * (len - 0.05));
  return seamless(out, 0.5);
}

export function engineLoop({ hz = 27, seed = 21 } = {}) {
  const r = rng(seed), len = 3.2, out = make(len), step = 1 / hz;
  for (let t = 0; t < len; t += step * (0.96 + r() * 0.08)) mix(out, decay(sweepLow(noise(0.09, r), 850, 110, 0.012), 0.016, 0.001), 2.4 + r(), t);
  mix(out, level(filter(noise(len, r), 'band', 1500, 1.2), 0.05), 1);
  for (let t = 0; t < len; t += 0.082) mix(out, clack(r, { hz: 760, ring: 0.02 }), 0.09 + r() * 0.06, t); // track links
  return level(seamless(out, 0.4), 0.16);
}

export function planeLoop() {
  const r = rng(31), len = 4.4, out = make(len);
  for (let i = 0; i < out.length; i++) { const t = i / SR; for (let h = 1; h < 9; h++) out[i] += Math.sin(TAU * 74 * h * t + Math.sin(TAU * (0.5 + h * 0.25) * t) * 0.7) / h * 0.1; }
  mix(out, level(filter(noise(len, r), 'low', 600), 0.05));
  return level(seamless(out, 0.4), 0.16);
}

export function impulseResponse(seconds = 1.9, seed = 3) {
  const r = rng(seed), b = decay(sweepLow(noise(seconds, r), 5200, 500, 0.35), 0.36, 0.02);
  for (let i = 0; i < 7; i++) mix(b, decay(filter(noise(0.04, r), 'low', 2400), 0.01), 1.4 * Math.pow(0.75, i), 0.03 + r() * 0.3);
  return level(b, 0.05);
}
