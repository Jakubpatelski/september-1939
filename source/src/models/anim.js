// Procedural animation. A pose is a flat list of numbers; blending poses and then solving the limbs keeps
// hands on the gun and feet on the ground through every transition.
import * as THREE from 'three';
import { REST, PARENT, DIM } from './soldier.js';

export const F = { px: 0, py: 1, pz: 2, prx: 3, pry: 4, prz: 5, srx: 6, sry: 7, srz: 8, hrx: 9, hry: 10, hrz: 11,
  gx: 12, gy: 13, gz: 14, grx: 15, gry: 16, grz: 17, lon: 18, lx: 19, ly: 20, lz: 21, ron: 22, rx: 23, ry: 24, rz: 25,
  flx: 26, fly: 27, flz: 28, flp: 29, frx: 30, fry: 31, frz: 32, frp: 33, drop: 34, dx: 35, dy: 36, dz: 37, dr: 38, kn: 39, lie: 40 }; // lie: 0 upright, 1 flat on the ground, turns elbows and knees that way
export const NF = 41;
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
export const put = (o, v) => { for (const k in v) o[F[k]] = v[k]; };

// Gun positions are relative to the chest joint. lx.. and rx.. are free hand targets in chest space.
const STAND = { px: 0, py: 0, pz: 0, prx: 0, pry: -0.35, prz: 0, srx: -0.06, sry: -0.1, srz: 0, hrx: 0, hry: 0.4, hrz: 0, lon: 1, lx: -0.25, ly: -0.1, lz: -0.2, ron: 1, rx: 0.3, ry: -0.1, rz: -0.2,
  flx: -0.12, fly: 0.09, flz: -0.16, flp: 0, frx: 0.13, fry: 0.09, frz: 0.13, frp: 0, drop: 0, dx: 0.35, dy: 0.05, dz: -0.3, dr: 0, kn: 0.1, lie: 0 };
const LOW = { gx: 0.13, gy: 0.02, gz: -0.27, grx: -0.42, gry: 0.38, grz: 0.12 };      // low ready
const PORT = { gx: 0.15, gy: -0.02, gz: -0.26, grx: 0.55, gry: 0.85, grz: 0.25 };     // across the chest
const LOWP = { gx: 0.10, gy: -0.02, gz: -0.36, grx: -0.6, gry: 0.1, grz: 0 };

// Flat on the belly, legs a little to the left of the line of fire, up on both elbows. The origin is under the shoulders.
const PRONE = { px: -0.10, py: -0.825, pz: 0.42, prx: -1.44, pry: -0.26, prz: 0, srx: 0.22, sry: -0.06, srz: 0, hrx: 1.10, hry: 0.30, hrz: 0, flx: -0.52, fly: 0.08, flz: 1.19, flp: -1.40, frx: -0.04, fry: 0.08, frz: 1.21, frp: -1.40, kn: 0.5, lie: 1 };
const PRONE_GUN = { gx: 0.11, gy: 0.05, gz: -0.40, grx: 0.02, gry: 0.06, grz: 0.03 }, PRONE_PISTOL = { gx: 0.07, gy: 0.07, gz: -0.50, grx: 0, gry: 0.05, grz: 0 };
const CRAWL_GUN = { gx: 0.06, gy: 0.03, gz: -0.36, grx: 0.08, gry: 1.05, grz: 0.10 }; // across, in both hands, in front of the face
function pronePose(o, S, moving, br) {
  put(o, PRONE); put(o, S.pistol ? PRONE_PISTOL : PRONE_GUN);
  if (!moving) { o[F.srx] += br * 0.006; o[F.gy] += br * 0.002; o[F.hry] += Math.sin(S.t * 0.4 + S.seed * 31) * 0.16; return; }
  // Elbows and knees by turns: the knee on one side comes up while the other leg pushes.
  const v = Math.min(S.speed, 2), freq = strideRate(v) * (S.gait?.pace ?? 1), long = Math.min(0.46, v * 0.5 / freq), p = S.phase, way = S.mz > 0 ? -1 : 1;
  const leg = (q, x, y, z, turn) => {
    q -= Math.floor(q); const push = q < 0.5, u = push ? q * 2 : sm(q * 2 - 1), far = push ? u : 1 - u; // 0 drawn up, 1 stretched out
    o[z] = 1.20 - long * (way > 0 ? 1 - far : far); o[y] = 0.075 + (push ? 0 : Math.sin(Math.PI * u) * 0.05); o[turn] = -1.40 + (1 - far) * 0.25; return 1 - far;
  };
  put(o, { px: 0, pry: 0, hry: 0, srx: 0.22, hrx: 1.10, sry: 0, flx: -0.24, frx: 0.24, kn: 2.6 }); if (!S.pistol) put(o, CRAWL_GUN);
  const l = leg(p, F.flx, F.fly, F.flz, F.flp), r = leg(p + 0.5, F.frx, F.fry, F.frz, F.frp), c = Math.sin(p * Math.PI * 2);
  o[F.flx] -= l * 0.12; o[F.frx] += r * 0.12;
  o[F.pry] = c * 0.14; o[F.prz] = c * 0.10; o[F.sry] = -c * 0.26; o[F.srz] = -c * 0.10; o[F.py] += Math.abs(c) * 0.015; o[F.px] = c * 0.02; o[F.hry] = c * 0.10;
  o[F.gx] += c * 0.05; o[F.gz] -= Math.cos(p * Math.PI * 4) * 0.035; o[F.gry] += c * 0.16; o[F.grz] += c * 0.10; o[F.gy] += Math.abs(c) * 0.015;
}

// Every man has his own way of moving: how far he leans, how high he bounces, how he carries the gun.
const own = (seed, n) => { const x = Math.sin((seed + 1) * 127.1 * n) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }; // -1..1
export const gaitOf = seed => ({ lean: own(seed, 1), bounce: 1 + own(seed, 2) * 0.25, roll: 1 + own(seed, 3) * 0.4, lift: 1 + own(seed, 4) * 0.18, high: own(seed, 5), across: own(seed, 6), head: own(seed, 7), wide: own(seed, 8), pace: 1 + own(seed, 9) * 0.06, port: own(seed, 10) > 0.1 });
export function basePose(o, st, S) { // S: {t, phase, speed, mx, mz, pistol, seed, dieT, dieV}
  put(o, STAND); put(o, S.pistol ? LOWP : LOW);
  const puff = S.puff || 0, br = Math.sin(S.breath ?? S.t * 1.7 + S.seed * 9) * (1 + puff * 2.6), sway = Math.sin(S.t * 0.55 + S.seed * 20), moving = S.speed > 0.25;
  if (st === 'die') return diePose(o, S);
  if (st === 'prone') return pronePose(o, S, moving, br);
  if (st === 'crouch' && !moving) {
    put(o, { py: -0.435, pz: 0.04, srx: -0.16, prx: -0.06, flx: -0.13, flz: -0.36, frx: 0.14, fry: 0.125, frz: 0.40, frp: -1.15, kn: 0.25 });
    o[F.srx] += br * 0.008; o[F.gy] += br * 0.003; return;
  }
  if (moving) {
    const cr = st === 'crouch', v = Math.min(S.speed, 7), k = sm((v - 1.6) / 2.4), p = S.phase, G = S.gait || gaitOf(S.seed || 0), freq = strideRate(v) * G.pace, duty = Math.min(lerp(0.6, 0.36, k), 1.0 * freq / v); // a longer stride than a leg can reach means less time on the ground, never a sliding foot
    put(o, S.pistol ? LOWP : (!cr && (k > 0.4 || G.port) ? PORT : LOW));
    const half = v * duty / freq / 2, dn = cr ? -0.27 : lerp(-0.036, -0.06, k), back = S.mz > 0 ? -1 : 1;
    const foot = (q, x, a) => {
      q -= Math.floor(q); let d, y = 0.09, pt = 0;
      if (q < duty) { const u = q / duty; d = lerp(half, -half, u); pt = u > 0.6 ? -(u - 0.6) * 2.0 * lerp(0.7, 1.2, k) : (1 - u / 0.6) * 0.18 * (1 - k); y += u > 0.6 ? (u - 0.6) ** 2 * 0.7 : 0; }
      else { const u = (q - duty) / (1 - duty); d = lerp(-half, half, sm(u)); y += Math.sin(Math.PI * u ** 0.8) * lerp(0.09, 0.34 * G.lift, k) + 0.11 * (1 - u) ** 3 ; d -= Math.sin(Math.PI * u) * 0.12 * k; pt = lerp(-0.85, 0.2, sm(u * 1.2)) * lerp(0.7, 1.1, k); }
      a[0] = x + S.mx * d; a[1] = y; a[2] = S.mz * d + 0.0; a[3] = pt * back;
    };
    const A = [0, 0, 0, 0];
    const wide = lerp(0.085, 0.066, k) + G.wide * 0.012; foot(p, -wide, A); o[F.flx] = A[0]; o[F.fly] = A[1]; o[F.flz] = A[2]; o[F.flp] = A[3];
    foot(p + 0.5, wide, A); o[F.frx] = A[0]; o[F.fry] = A[1]; o[F.frz] = A[2]; o[F.frp] = A[3];
    const c2 = Math.cos((p + freq * 0.062 - duty / 2) * Math.PI * 4), c1 = Math.sin((p + freq * 0.085 - duty / 2 + 0.25) * Math.PI * 2); // a little early, because the springs in follow() come late
    o[F.py] = dn + c2 * (cr ? 0.010 : lerp(0.024, -0.044 * G.bounce, k)); // a walker is tallest when the feet pass, a runner lowest
    o[F.px] = -c1 * lerp(0.022, 0.012, k); o[F.pz] = -0.03 * k;
    o[F.prx] = (lerp(-0.04, -0.17, k) + G.lean * 0.035 * k) * -S.mz + (cr ? -0.18 : 0); o[F.srx] = lerp(-0.05, -0.14, k) + G.lean * 0.05 + c2 * 0.022 * k + (cr ? -0.3 : 0); o[F.pry] = c1 * lerp(0.09, 0.17, k) * G.roll; o[F.sry] = -c1 * lerp(0.13, 0.36, k) * G.roll - 0.08; o[F.prz] = -S.mx * 0.08 * k + c1 * lerp(0.045, 0.03, k) * G.roll; o[F.srz] = -c1 * lerp(0.045, 0.05, k) * G.roll;
    o[F.hrx] = 0.18 * k - c2 * 0.03 * k + G.head * 0.05 + (cr ? 0.4 : 0); o[F.hry] = 0.08 - o[F.pry] * 0.5 - o[F.sry] * 0.6 + Math.sin(S.t * 0.7 + S.seed * 31) * 0.30 * (1 - k);
    if (!S.pistol) { o[F.gy] += G.high * 0.035; o[F.grx] += G.high * 0.16; o[F.gry] += G.across * 0.16; }
    o[F.gx] += c1 * lerp(0.008, 0.034, k); o[F.gy] += c2 * 0.024 * k; o[F.grz] += c1 * lerp(0.03, 0.15, k); o[F.gry] += -c1 * lerp(0.02, 0.13, k); o[F.grx] += c2 * 0.05 * k; o[F.kn] = 0.05;
    return;
  }
  o[F.srx] += br * 0.010; o[F.gy] += br * 0.004; o[F.px] = sway * 0.012; o[F.srz] = -sway * 0.012; o[F.hry] += Math.sin(S.t * 0.4 + S.seed * 31) * 0.28; o[F.grx] += br * 0.012;
}
// Civilians have no gun: both hands are free. `hands` holds the current weights of the ways to hold them.
const HANDS = { down: [-0.242, -0.322, -0.03], head: [-0.075, 0.40, 0.02], up: [-0.27, 0.42, -0.20], chest: [-0.05, 0.02, -0.24] };
export const NO_HANDS = () => ({ down: 1, head: 0, up: 0, chest: 0 });
export function freeHands(o, st, S, hands) {
  o[F.lon] = o[F.ron] = 0; if (st === 'die') return;
  const at = [0, 0, 0]; let sum = 0; for (const k in HANDS) { sum += hands[k]; for (let i = 0; i < 3; i++) at[i] += HANDS[k][i] * hands[k]; }
  for (let i = 0; i < 3; i++) at[i] /= sum || 1;
  const down = hands.down / (sum || 1), run = sm((S.speed - 1.8) / 1.6), swing = S.speed > 0.25 ? Math.sin((S.phase - 0.25) * Math.PI * 2) * lerp(0.15, 0.24, run) * down : 0, lift = S.speed > 0.25 ? lerp(0.012, 0.20, run) * down : 0, shiver = hands.head * Math.sin(S.t * 23 + S.seed * 9) * 0.004;
  put(o, { lx: at[0], ly: at[1] + lift + Math.abs(swing) * 0.3 + shiver, lz: at[2] - swing - lift * 0.6, rx: -at[0], ry: at[1] + lift + Math.abs(swing) * 0.3 - shiver, rz: at[2] + swing - lift * 0.6 });
  o[F.pry] *= 0.3; o[F.sry] *= 0.4; o[F.hry] *= 0.5;
  o[F.srx] -= hands.head * (st === 'crouch' ? 0.42 : 0.14); o[F.hrx] -= hands.head * 0.34;
}
export const strideRate = v => 0.82 + Math.min(v, 7) * 0.145; // full cycles per second

// Shouldered gun, eye behind the sights
export function aimPose(o, k, S) {
  if (k <= 0) return;
  if (S.prone) return aimProne(o, k, S);
  const g = S.points, sy = g.sight[1], cr = S.crouch, a = {};
  if (S.pistol) Object.assign(a, { gx: 0.05, gy: 0.40 - sy, gz: -0.52, grx: 0, gry: 0, grz: 0, sry: 0.05, srx: 0.02, hrx: -0.02, hrz: 0, hry: 0 });
  else Object.assign(a, { gx: 0.092, gy: 0.352 - sy, gz: S.short ? -0.36 : -0.375, grx: 0, gry: 0, grz: 0.02, sry: -0.38, srx: cr ? -0.02 : -0.10, hrx: -0.05, hrz: -0.26, hry: 0.62 });
  if (!(S.speed > 0.25)) { a.pry = -0.35; } else a.sry -= 0.2;
  a.lon = 1; a.ron = 1;
  for (const f in a) o[F[f]] = lerp(o[F[f]], a[f], k);
  o[F.grx] += S.pitch * k; o[F.srx] += S.pitch * 0.35 * k; o[F.hrx] += S.pitch * 0.45 * k; o[F.gy] += Math.sin(S.pitch) * 0.12 * k; o[F.gz] += (1 - Math.cos(S.pitch)) * 0.2 * k;
}
// Lying: the same picture over the sights, from the elbows. The back lifts him towards a higher target.
function aimProne(o, k, S) {
  const sy = S.points.sight[1], a = { px: -0.10, pry: -0.26, prz: 0, sry: -0.06, srz: 0, srx: 0.22, lon: 1, ron: 1, ...(S.pistol ? { gx: 0.09, gy: 0.185 - sy, gz: -0.60, hrx: 1.10, hry: 0.30, hrz: 0 } : { gx: 0.13, gy: 0.185 - sy, gz: S.short ? -0.39 : -0.40, hrx: 1.06, hry: 0.34, hrz: -0.14 }), grx: 0, gry: 0, grz: 0 };
  for (const f in a) o[F[f]] = lerp(o[F[f]], a[f], k);
  const up = Math.max(-0.25, Math.min(0.6, S.pitch)); o[F.grx] += up * k; o[F.srx] += up * 0.35 * k; o[F.hrx] += up * 0.45 * k; o[F.gy] += Math.sin(up) * 0.12 * k;
}
export function recoil(o, t, S) { // t seconds since the shot
  if (t > 0.5) return; const r = (t < 0.03 ? t / 0.03 : Math.exp(-(t - 0.03) * 11)) * (S.auto ? 0.45 : 1);
  o[F.gz] += 0.034 * r; o[F.grx] += 0.075 * r * (S.pistol ? 2.2 : 1); o[F.srx] += 0.035 * r; o[F.hrx] += 0.03 * r; o[F.gy] += 0.006 * r;
}
const win = (t, a, b, f = 0.12) => sm((t - a) / f) * (1 - sm((t - b) / f));
export function boltCycle(o, t, S) { // right hand works the bolt after a shot, t from 0 to 0.75
  const w = win(t, 0, 0.56, 0.14); if (!w) return; const pull = win(t, 0.16, 0.36, 0.12);
  o[F.ron] = Math.min(o[F.ron], 1 - w); S.rTarget = 'bolt'; S.rPull = pull; o[F.grx] += 0.05 * w; o[F.grz] += -0.12 * w; o[F.hrz] += 0.1 * w;
}
export function reloadPose(o, t, S) { // t from 0 to 1
  const w = win(t, 0, 0.88, 0.10); if (!w) return;
  const tgt = S.pistol ? { gx: 0.06, gy: 0.18, gz: -0.32, grx: 0.35, gry: 0.25, grz: 0.35 } : { gx: 0.13, gy: 0.12, gz: -0.27, grx: 0.22, gry: 0.42, grz: S.boltGun ? -0.05 : 0.45 };
  if (S.prone) Object.assign(tgt, { gy: S.pistol ? 0.12 : 0.09, gz: -0.38, grx: 0.16 });
  for (const f in tgt) o[F[f]] = lerp(o[F[f]], tgt[f], w);
  o[F.hrx] = lerp(o[F.hrx], S.prone ? 0.60 : -0.38, w); o[F.hry] = lerp(o[F.hry], -0.05, w); o[F.hrz] *= 1 - w;
  if (S.boltGun) { // open bolt, clip from the pouch, press, close
    const fetch = win(t, 0.16, 0.34, 0.08), press = win(t, 0.38, 0.62, 0.07), bolt = Math.max(win(t, 0.02, 0.12, 0.06), win(t, 0.70, 0.84, 0.06)), a = Math.max(fetch, press, bolt);
    o[F.ron] = Math.min(o[F.ron], 1 - a); put(o, S.prone ? { rx: 0.20, ry: -0.10, rz: -0.02 } : { rx: 0.15, ry: -0.17, rz: -0.20 }); S.rTarget = 'bolt'; S.rPull = t < 0.45 ? 1 : 1 - win(t, 0.74, 2, 0.1); S.rFree = fetch; S.rPress = press;
  } else { // magazine out, new one from the pouch
    const mag = Math.max(win(t, 0.06, 0.20, 0.07), win(t, 0.50, 0.66, 0.07)), pouch = win(t, 0.26, 0.42, 0.08), a = Math.max(mag, pouch);
    o[F.lon] = Math.min(o[F.lon], 1 - a); put(o, S.prone ? { lx: -0.20, ly: -0.10, lz: -0.02 } : { lx: -0.14, ly: -0.17, lz: -0.20 }); S.lMag = mag / (a || 1); S.magOut = t > 0.2 && t < 0.52 ? 1 : 0;
  }
}
// Things men do after a battle, laid over the stance. t = seconds since it began. Arms stay bent or hold the rifle:
// a straight, open-handed raised arm would read as a party salute.
export const ACTS = ['cheer', 'lift', 'fist', 'talk', 'listen', 'laugh', 'look', 'pat'];
export function actPose(o, name, S, t) {
  const moving = S.speed > 0.25, w = 5.2 + S.seed * 1.6, up = Math.max(0, Math.sin(t * w)), slow = Math.sin(t * 1.3 + S.seed * 11), hop = k => {
    if (moving) return; o[F.py] += up * 0.09 * k - (1 - up) * 0.035 * k; o[F.fly] += up * 0.07 * k; o[F.fry] += up * 0.07 * k; o[F.flp] -= up * 0.5 * k; o[F.frp] -= up * 0.5 * k; };
  const hang = { gx: 0.24, gy: -0.24, gz: -0.14, grx: -0.35, gry: 0.10, grz: 0.15 }; // the gun in one hand, beside the leg
  if (name === 'cheer') { // rifle thrust into the air with one hand
    put(o, { gx: 0.29, gy: 0.44 + up * 0.13, gz: -0.16, grx: 1.05 + up * 0.15, gry: 0.35, grz: 0.1, lon: 0, lx: -0.30, ly: -0.02 + up * 0.10, lz: -0.24, hrx: 0.22, srx: 0.06, hry: 0.15 + slow * 0.25 }); hop(1);
  } else if (name === 'lift') { // rifle over the head in both hands
    put(o, { gx: 0.14, gy: 0.50 + up * 0.10, gz: -0.20, grx: 0.10, gry: 1.45, grz: 0.1, hrx: 0.20, srx: 0.05, sry: 0, pry: 0, hry: slow * 0.3 }); hop(0.7);
  } else if (name === 'fist') {
    put(o, { ...hang, lon: 0, lx: -0.27, ly: 0.24 + up * 0.16, lz: -0.22, hrx: 0.14, hry: 0.1 + slow * 0.3, srx: 0.02 - up * 0.05 }); hop(0.6);
  } else if (name === 'talk') { // one hand explains, the head goes with it
    const a = Math.sin(t * 3.1 + S.seed * 5), b = Math.sin(t * 4.7 + S.seed * 9);
    put(o, { ...hang, lon: 0, lx: -0.20 + b * 0.05, ly: -0.06 + a * 0.07, lz: -0.33 - b * 0.04, hry: 0.1 + slow * 0.10, hrx: 0.02 + a * 0.05, sry: slow * 0.05, pry: -0.1 });
  } else if (name === 'listen') { // weight on one leg, a nod now and then
    put(o, { hrx: -0.04 - Math.max(0, Math.sin(t * 1.9 + S.seed * 7)) ** 6 * 0.16, hry: 0.12 + slow * 0.06, px: 0.03, prz: -0.03, pry: -0.1, sry: 0 });
  } else if (name === 'laugh') {
    const shake = Math.sin(t * 17) * 0.012; put(o, { ...hang, lon: 0, lx: -0.10, ly: -0.16, lz: -0.20, hrx: 0.24 + slow * 0.08, srx: 0.05 + shake * 2, hry: 0.1 }); o[F.py] += shake * 0.5;
  } else if (name === 'look') { // down at somebody on the ground
    put(o, { hrx: -0.52 + slow * 0.03, srx: -0.20, hry: 0.15, pry: -0.15, sry: 0 });
  } else if (name === 'pat') { // a hand on the shoulder of the man to his left
    const tap = Math.max(0, Math.sin(t * 6)) * (Math.sin(t * 0.9) > -0.3 ? 1 : 0); put(o, { ...hang, lon: 0, lx: -0.50, ly: 0.17 + tap * 0.06, lz: -0.14, hry: 0.55, hrx: 0.02, sry: 0.15, pry: 0 });
  }
}
// Ways to come to rest: on the back, on the face, half on the side, curled on the left side.
const ENDS = [
  { py: -0.825, pz: 0.32, prx: 1.50, pry: 0.15, prz: 0.05, srx: 0.04, sry: 0.12, srz: 0.12, hrx: 0.10, hry: 0.5, hrz: 0.1, flx: -0.22, fly: 0.10, flz: -0.44, flp: 0.95, frx: 0.20, fry: 0.12, frz: -0.24, frp: 0.75, lx: -0.52, ly: 0.10, lz: 0.02, rx: 0.46, ry: 0.32, rz: 0.03, dx: 0.62, dy: 0.05, dz: 0.45, dr: 0.7, kn: 0.6 },
  { py: -0.81, pz: -0.30, prx: -1.52, pry: -0.12, prz: 0.04, srx: 0.05, sry: 0.10, srz: -0.10, hrx: 0.12, hry: 0.9, hrz: 0, flx: -0.20, fly: 0.12, flz: 0.55, flp: -1.35, frx: 0.24, fry: 0.12, frz: 0.36, frp: -1.35, lx: -0.36, ly: 0.36, lz: -0.05, rx: 0.42, ry: 0.05, rz: -0.06, dx: 0.35, dy: 0.05, dz: -1.05, dr: 0.3, kn: 2.6 },
  { py: -0.79, px: -0.20, pz: 0.12, prx: 1.35, pry: -0.75, prz: 0.15, srx: -0.06, sry: 0.25, srz: 0.16, hrx: 0.02, hry: -0.4, hrz: 0.2, flx: 0.10, fly: 0.10, flz: -0.42, flp: 0.6, frx: 0.42, fry: 0.12, frz: -0.12, frp: 0.5, lx: -0.44, ly: 0.05, lz: -0.10, rx: 0.10, ry: -0.05, rz: -0.24, dx: 0.45, dy: 0.05, dz: -0.35, dr: -0.8, kn: 0.7 },
  { py: -0.79, px: -0.12, pz: 0.05, prx: -0.05, pry: 0.25, prz: 1.52, srx: -0.38, sry: -0.10, srz: 0.0, hrx: -0.35, hry: 0.2, hrz: 0.10, flx: 0.42, fly: 0.09, flz: -0.30, flp: 0.3, frx: 0.52, fry: 0.20, frz: 0.02, frp: 0.1, lx: -0.12, ly: 0.16, lz: -0.40, rx: 0.02, ry: -0.08, rz: -0.34, dx: -0.55, dy: 0.05, dz: -0.62, dr: 1.3, kn: 0.1 }];
const LATE = { srx: 0.05, sry: 0.05, srz: 0.05, hrx: 0.10, hry: 0.12, hrz: 0.10, lx: 0.10, ly: 0.10, lz: 0.10, rx: 0.14, ry: 0.14, rz: 0.14, flp: 0.06, frp: 0.06 }; // head and arms trail behind the hips
const LOOSE = { pry: 0.35, sry: 0.12, hry: 0.35, lx: 0.12, ly: 0.12, rx: 0.12, ry: 0.12, flx: 0.10, frx: 0.10, flz: 0.10, frz: 0.10, dx: 0.2, dz: 0.2, dr: 0.8 }; // no two men fall alike
export const DIE_TIME = 2.4;
function diePose(o, S) {
  const t = S.dieT, kneel = S.dieV === 4, start = kneel ? 0.62 : 0.16, len = kneel ? 0.52 : 0.62, E = ENDS[kneel ? 1 : S.dieV % 4], a = sm(t / (kneel ? 0.42 : 0.30));
  const A = kneel ? { py: -0.44, pz: -0.05, prx: 0.06, srx: -0.42, hrx: -0.45, flx: -0.12, fly: 0.10, flz: 0.36, flp: -1.25, frx: 0.14, fry: 0.10, frz: 0.40, frp: -1.25, kn: 0.15 } : { py: -0.22, prx: 0.05, srx: -0.35, hrx: -0.3, flz: -0.10, frz: 0.12, kn: 0.2 };
  for (const f in A) o[F[f]] = lerp(o[F[f]], A[f], a);
  // speeds up like a real fall, then a small bounce when the body lands
  const fall = d => { const x = (t - start - d) / len; if (x <= 0) return 0; if (x < 1) return x * x * (1.35 - 0.35 * x); const u = (x - 1) * len; return 1 - 0.05 * Math.exp(-u * 9) * Math.sin(Math.min(Math.PI * 2, u * 17)); };
  let i = 0; for (const f in E) { const r = LOOSE[f] ? (((S.dieR * (7.3 + i * 3.7)) % 1) * 2 - 1) * LOOSE[f] : 0; i++; o[F[f]] = lerp(o[F[f]], E[f] + r, fall(LATE[f] || 0)); }
  // carried on by the speed he had
  const run = (1 - Math.exp(-t * 3.2)) / 3.2, mx = S.dieX * run, mz = S.dieZ * run; o[F.px] += mx; o[F.pz] += mz; const feet = sm(t / 0.5); o[F.flx] += mx * feet; o[F.frx] += mx * feet; o[F.flz] += mz * feet; o[F.frz] += mz * feet; o[F.dx] += mx; o[F.dz] += mz;
  const d = sm((t - 0.12) / 0.25); o[F.lon] = 1 - d; o[F.ron] = 1 - sm((t - 0.2) / 0.25); o[F.drop] = sm((t - 0.2) / 0.45);
}

// Weight: hips, back, head and gun follow the pose like masses on springs, so starts, stops and turns carry through.
const SPRING = new Float32Array(NF); for (const f of ['prx', 'prz', 'srx', 'sry', 'srz', 'pry']) SPRING[F[f]] = 13; for (const f of ['hrx', 'hry', 'hrz']) SPRING[F[f]] = 15; for (const f of ['gx', 'gy', 'gz', 'grx', 'gry', 'grz']) SPRING[F[f]] = 17; SPRING[F.px] = SPRING[F.pz] = 14; SPRING[F.py] = 20;
export function follow(o, sp, dt, tight) { // sp: {x, v}. tight 0..1 = how firmly the gun is held
  const n = Math.max(1, Math.ceil(dt / 0.012)), h = Math.min(dt, 0.1) / n;
  for (let i = 0; i < NF; i++) { const w0 = SPRING[i]; if (!w0) continue; const w = w0 * (1 + tight * 0.8), z = 0.62 + tight * 0.3; let x = sp.x[i], v = sp.v[i]; for (let k = 0; k < n; k++) { v += (w * w * (o[i] - x) - 2 * z * w * v) * h; x += v * h; } sp.x[i] = x; sp.v[i] = v; o[i] = x; }
}
export function settle(o, sp) { sp.x.set(o); sp.v.fill(0); }

// ---- solver ----
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion(), wp = REST.map(V), wq = REST.map(Qn), off = REST.map((r, i) => PARENT[i] < 0 ? new THREE.Vector3(...r) : new THREE.Vector3(r[0] - REST[PARENT[i]][0], r[1] - REST[PARENT[i]][1], r[2] - REST[PARENT[i]][2]));
const e = new THREE.Euler(), q = Qn(), q2 = Qn(), v = V(), v2 = V(), d = V(), pole = V(), hinge = V(), xa = V(), ya = V(), za = V(), m = new THREE.Matrix4(), knee = V(), T = V(), gp = V(), gq = Qn();
const eq = (x, y, z, out) => out.setFromEuler(e.set(x, y, z, 'YXZ'));
function fwd(i, lq) { const p = PARENT[i]; wq[i].multiplyQuaternions(wq[p], lq); wp[i].copy(off[i]).applyQuaternion(wq[p]).add(wp[p]); }
function frame(dir, z, out) { ya.copy(dir).negate(); za.copy(z).addScaledVector(ya, -z.dot(ya)); if (za.lengthSq() < 1e-6) za.set(0, 0, 1).addScaledVector(ya, -ya.z); za.normalize(); xa.crossVectors(ya, za); out.setFromRotationMatrix(m.makeBasis(xa, ya, za)); }
// joints a,b,c; target; pole = direction the joint bends towards; sign: +1 the bend side is the bone's +Z, -1 it is -Z
function limb(a, b, c, L1, L2, target, sign) {
  const p = PARENT[a]; wp[a].copy(off[a]).applyQuaternion(wq[p]).add(wp[p]);
  d.copy(target).sub(wp[a]); let D = d.length(); const max = (L1 + L2) * 0.997; d.divideScalar(D || 1); D = Math.min(max, Math.max(0.12, D));
  const ca = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), A = Math.acos(Math.min(1, Math.max(-1, ca)));
  pole.addScaledVector(d, -pole.dot(d)).normalize();
  knee.copy(wp[a]).addScaledVector(d, Math.cos(A) * L1).addScaledVector(pole, Math.sin(A) * L1);
  hinge.copy(pole).multiplyScalar(sign);
  wp[c].copy(wp[a]).addScaledVector(d, D); wp[b].copy(knee);
  frame(v.copy(knee).sub(wp[a]).normalize(), hinge, wq[a]); frame(v.copy(wp[c]).sub(knee).normalize(), hinge, wq[b]);
}
const HRP = eq(1.35, 0, 0, Qn()), Z = V(), up = V();

export function solve(o, S, bones, gun) {
  wp[0].set(o[0], REST[0][1] + o[1], o[2]); eq(o[3], o[4], o[5], wq[0]);
  eq(o[6] * 0.5, o[7] * 0.5, o[8] * 0.5, q); fwd(1, q); fwd(2, q);
  eq(o[9] * 0.4, o[10] * 0.4, o[11] * 0.3, q); fwd(3, q); eq(o[9] * 0.6, o[10] * 0.6, o[11] * 0.7, q); fwd(4, q);
  // gun
  gp.set(o[12], o[13], o[14]).add(wp[2]); eq(o[15], o[16], o[17], gq);
  if (o[34] > 0) { v.set(o[35], o[36], o[37]); eq(0, o[38], 1.45, q); gp.lerp(v, o[34]); gq.slerp(q, o[34]); }
  gun.position.copy(gp); gun.quaternion.copy(gq);
  const pts = S.points;
  // right hand: wrist sits behind the grip
  const G = S.grip; // where the hands belong on this gun, from grips.js
  if (G) { q2.copy(gq).multiply(q.fromArray(G.R.turn)); T.fromArray(G.R.at).applyQuaternion(gq).add(gp); }
  else { q2.copy(gq).multiply(HRP); T.set(-0.026, -0.082, 0.0).applyQuaternion(q2).negate().add(gp); }
  if (o[22] < 1) {
    if (S.rTarget === 'bolt' && pts.boltHand) { v.fromArray(pts.boltHand); v.z += 0.085 * (S.rPull || 0); if (S.rPress) v.lerp(v2.set(0.01, 0.10, -0.03), S.rPress); v.applyQuaternion(gq).add(gp); v2.set(-0.064, -0.102, -0.024).applyQuaternion(q2); v.sub(v2); // thumb and first finger meet there
      if (S.rFree) { v2.set(o[23], o[24], o[25]).applyQuaternion(wq[2]).add(wp[2]); v.lerp(v2, S.rFree); } }
    else v.set(o[23], o[24], o[25]).applyQuaternion(wq[2]).add(wp[2]);
    T.lerp(v, 1 - o[22]);
  }
  S.free ? pole.set(0.35, -0.2, 1) : pole.set(0.75, -0.75, 0.25); pole.applyQuaternion(wq[2]); if (o[40]) pole.lerp(v2.set(0.55, -1, 0.10), o[40]); limb(8, 9, 10, DIM.ua, DIM.fa, T, 1);
  wq[10].copy(q2).slerp(wq[9], S.dead || S.free ? 1 - o[22] : 0); if (S.free) wq[10].multiply(eq(0, -0.15, 0, q));
  // left hand on the fore-end or the magazine
  q2.copy(gq).multiply(G ? q.fromArray(G.L.turn) : HRP); v2.set(0.028, -0.085, 0).applyQuaternion(q2);
  if (G) T.fromArray(G.L.at).applyQuaternion(gq).add(gp).add(v2); else T.fromArray(pts.support).applyQuaternion(gq).add(gp);
  // slide the hand back along the fore-end if the arm cannot reach
  v.copy(off[5]).applyQuaternion(wq[2]).add(wp[2]); const reach = DIM.ua + DIM.fa - 0.01; Z.set(0, 0, 1).applyQuaternion(gq); for (let i = 0; i < 6 && T.distanceTo(up.copy(v).add(v2)) > reach; i++) T.addScaledVector(Z, 0.03);
  T.sub(v2);
  if (o[18] < 1) { v.set(o[19], o[20], o[21]).applyQuaternion(wq[2]).add(wp[2]); if (S.lMag) { up.set(0, pts.magY ?? -0.10, pts.magZ ?? -0.1).applyQuaternion(gq).add(gp).sub(v2); v.lerp(up, S.lMag); } T.lerp(v, 1 - o[18]); }
  S.free ? pole.set(-0.35, -0.2, 1) : pole.set(-0.55, -0.85, 0.15); pole.applyQuaternion(wq[2]); if (o[40]) pole.lerp(v2.set(-0.40, -1, 0.10), o[40]); limb(5, 6, 7, DIM.ua, DIM.fa, T, 1);
  wq[7].copy(q2).slerp(wq[6], S.dead || S.free ? 1 - o[18] : 0); if (S.free) wq[7].multiply(eq(0, 0.15, 0, q));
  // legs
  for (const [a, x, i] of [[11, -1, 26], [14, 1, 30]]) {
    T.set(o[i], o[i + 1], o[i + 2]); pole.set(x * o[39], S.dead ? (S.dieV === 1 || S.dieV === 4 ? 0.05 : S.dieV === 3 ? 0.15 : 0.9) * o[34] : 0, -1); if (S.dead) pole.normalize(); else pole.applyQuaternion(eq(0, o[4] * 0.6, 0, q)); if (o[40] && !S.dead) pole.lerp(v2.set(x * o[39], -1, 0).normalize(), o[40]); // lying, the knees point down and out
    limb(a, a + 1, a + 2, DIM.th, DIM.sh, T, -1); eq(o[i + 3], -x * 0.14 + o[4] * 0.4 + ((x < 0 ? S.turnL : S.turnR) || 0), 0, wq[a + 2]);
  }
  write(bones);
}
function write(bones) {
  for (let i = 0; i < 17; i++) {
    const b = bones[i], p = PARENT[i];
    if (p < 0) { b.position.copy(wp[0]); b.quaternion.copy(wq[0]); } else b.quaternion.copy(q.copy(wq[p]).invert()).multiply(wq[i]);
  }
}

// Bones from the points of a falling body (ragdoll.js), already in the man's own space.
const HAND = eq(0.25, 0, 0, Qn()), FOOT = eq(-0.42, 0, 0, Qn()), up2 = V(), x2 = V(), qh = Qn(), qc = Qn();
const basisOf = (x, y, out) => { za.crossVectors(x, y).normalize(); ya.crossVectors(za, x).normalize(); return out.setFromRotationMatrix(m.makeBasis(xa.copy(x).normalize(), ya, za)); };
export function bodyFromPoints(P, bones) {
  up2.copy(P[2]).add(P[3]).sub(P[0]).sub(P[1]).normalize();
  basisOf(x2.copy(P[1]).sub(P[0]).normalize(), up2, qh); basisOf(x2.copy(P[3]).sub(P[2]).normalize(), up2, qc);
  wq[0].copy(qh); wp[0].copy(P[0]).add(P[1]).multiplyScalar(0.5).sub(v.set(0, REST[11][1] - REST[0][1], REST[11][2]).applyQuaternion(qh));
  const world = (i, w) => { q.copy(wq[PARENT[i]]).invert().multiply(w); fwd(i, q); };
  world(1, q2.copy(qh).slerp(qc, 0.5)); world(2, qc);
  T.copy(P[5]).sub(P[4]).normalize(); hinge.set(0, 0, 1).applyQuaternion(qc); frame(d.copy(T).negate(), hinge, gq); world(3, q2.copy(qc).slerp(gq, 0.5)); world(4, gq);
  for (const [bone, r, mid, end, sign] of [[5, 2, 6, 7, 1], [8, 3, 8, 9, 1], [11, 0, 10, 11, -1], [14, 1, 12, 13, -1]]) {
    pole.copy(P[r]).add(P[end]).multiplyScalar(-0.5).add(P[mid]); v2.set(0, 0, sign).applyQuaternion(sign > 0 ? qc : qh); pole.addScaledVector(v2, 0.02); T.copy(P[end]);
    limb(bone, bone + 1, bone + 2, sign > 0 ? DIM.ua : DIM.th, sign > 0 ? DIM.fa : DIM.sh, T, sign); wq[bone + 2].copy(wq[bone + 1]).multiply(sign > 0 ? HAND : FOOT);
  }
  write(bones);
}
