// Mokra, drawn: the village at dawn, the village under attack, and a sketch map of the battle.
// What it shows is on record (see README.md): dive bombers, burning cottages, the armoured train Śmiały, the retreat to the south-east at night.
// Everything depends only on the time, so the film can be stopped, stepped or replayed. The frame is 1600 x 900.
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k, noise = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const LEFT = -700, RIGHT = 2300, GROUND = 640;

const CALM = { sky: ['#33475a', '#6f7f86', '#c99f77', '#efc48b'], sun: 1, far: '#66706f', wood: '#48524f', village: '#232b29', field: '#2c332c', near: '#121614' };
const WAR = { sky: ['#1b2329', '#3b4245', '#7d5a45', '#c27a45'], sun: 0.35, far: '#4b4f4d', wood: '#343a38', village: '#161b1a', field: '#1d221e', near: '#0a0d0c' };

// [seconds, x, y, size]: where bombs land.
const BOMBS = [[17.55, 520, 652, 0.8], [17.85, 610, 650, 0.9], [19.75, 1010, 646, 1.1], [20.4, 1090, 650, 1.2], [21.9, 300, 662, 1.0], [23.3, 760, 655, 1.35], [24.3, 1240, 655, 1.0]];
// [seconds at the bottom of the dive, x and y there, size]: the dive bombers.
const PLANES = [[16.9, 500, 330, 1], [19.0, 960, 300, 1.15], [22.5, 700, 320, 1.3]];
const FIRES = [[18.2, 640, 640, 1], [20.6, 1062, 642, 1.25], [23.5, 800, 642, 1.2]];

export function createMokra({ text, pencil }) {
  const sprite = (stops, size = 64) => { const s = document.createElement('canvas'); s.width = s.height = size; const g = s.getContext('2d'), q = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([o, c]) => q.addColorStop(o, c)); g.fillStyle = q; g.fillRect(0, 0, size, size); return s; };
  const smoke = sprite([[0, 'rgba(22,24,24,.62)'], [0.5, 'rgba(26,28,28,.34)'], [1, 'rgba(26,28,28,0)']]), haze = sprite([[0, 'rgba(226,205,176,.5)'], [0.5, 'rgba(226,205,176,.2)'], [1, 'rgba(226,205,176,0)']]);
  const fire = sprite([[0, 'rgba(255,240,190,1)'], [0.22, 'rgba(255,178,74,.85)'], [0.55, 'rgba(226,88,24,.3)'], [1, 'rgba(200,60,10,0)']]);
  const puff = (c, s, x, y, r, a) => { if (a <= 0.004 || r <= 0) return; c.globalAlpha = Math.min(1, a); c.drawImage(s, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
  const poly = (c, x, y, s, points) => { c.beginPath(); points.forEach(([a, b], i) => (i ? c.lineTo(x + a * s, y + b * s) : c.moveTo(x + a * s, y + b * s))); c.closePath(); c.fill(); };

  function hills(c, y, height, seed, color, shift) {
    c.fillStyle = color; c.beginPath(); c.moveTo(LEFT, 900);
    for (let x = LEFT; x <= RIGHT; x += 20) c.lineTo(x, y - height * (0.5 + 0.3 * Math.sin((x + shift) / 210 + seed) + 0.2 * Math.sin((x + shift) / 83 + seed * 2)));
    c.lineTo(RIGHT, 900); c.fill();
  }
  function forest(c, y, height, seed, color, step) { // a wood of pines and round trees, seen from far away
    c.fillStyle = color; c.beginPath(); c.moveTo(LEFT, 900);
    for (let x = LEFT, i = 0; x <= RIGHT; x += step, i++) {
      const h = height * (0.55 + 0.45 * noise(i + seed)) * (0.72 + 0.28 * Math.sin(x / 260 + seed)), pine = noise(i * 3 + seed) > 0.45;
      c.lineTo(x, y - h * 0.62); if (pine) c.lineTo(x + step * 0.5, y - h); else c.quadraticCurveTo(x + step * 0.5, y - h * 1.12, x + step * 0.96, y - h * 0.66);
    }
    c.lineTo(RIGHT, 900); c.fill();
  }
  // A thatched cottage: a low wall under a steep, heavy roof.
  function cottage(c, x, y, s, color, { lit = 0, burnt = 0, chimney = 1 } = {}) {
    c.fillStyle = color; c.fillRect(x - 58 * s, y - 34 * s, 116 * s, 40 * s);
    if (burnt < 1) poly(c, x, y, s, [[-72, -30], [-46, -86 + 34 * burnt], [-8, -90 + 50 * burnt], [44, -87 + 12 * burnt], [72, -30]]);
    if (burnt > 0) { c.lineWidth = 4 * s; c.strokeStyle = color; c.beginPath(); for (const r of [-46, -16, 16, 46]) { c.moveTo(x + (r - 18) * s, y - 32 * s); c.lineTo(x + r * s, y - 84 * s); c.lineTo(x + (r + 18) * s, y - 32 * s); } c.stroke(); }
    if (chimney) c.fillRect(x + 12 * s, y - 106 * s, 12 * s, 26 * s);
    if (lit > 0) { c.fillStyle = `rgba(255,190,104,${0.85 * lit})`; for (const u of [-34, 20]) { c.fillRect(x + u * s, y - 24 * s, 14 * s, 14 * s); } c.fillStyle = color; for (const u of [-34, 20]) { c.fillRect(x + (u + 6) * s, y - 24 * s, 2 * s, 14 * s); c.fillRect(x + u * s, y - 18 * s, 14 * s, 2 * s); } }
  }
  function poplar(c, x, y, h, color, sway) { c.fillStyle = color; c.fillRect(x - 2, y - h * 0.3, 4, h * 0.3); c.beginPath(); c.moveTo(x, y - h * 0.08); c.bezierCurveTo(x - h * 0.17, y - h * 0.3, x - h * 0.1 + sway * 0.5, y - h * 0.8, x + sway, y - h); c.bezierCurveTo(x + h * 0.11 + sway * 0.5, y - h * 0.78, x + h * 0.16, y - h * 0.3, x, y - h * 0.08); c.fill(); }
  function tree(c, x, y, h, color, seed, sway) {
    c.fillStyle = color; c.beginPath(); c.moveTo(x - h * 0.045, y); c.quadraticCurveTo(x - h * 0.02, y - h * 0.3, x - h * 0.1, y - h * 0.62); c.lineTo(x + h * 0.1, y - h * 0.62); c.quadraticCurveTo(x + h * 0.02, y - h * 0.3, x + h * 0.045, y); c.fill();
    for (let i = 0; i < 34; i++) { const q = i * 2.4, r = Math.sqrt((i + 0.5) / 34), up = Math.sin(q) * r; c.beginPath(); c.arc(x + Math.cos(q) * r * h * (0.3 + 0.05 * noise(seed)) + sway * (0.4 + 0.6 * noise(i)), y - h * (0.62 + 0.27 * up), h * (0.06 + 0.055 * noise(seed + i)), 0, 7); c.fill(); }
  }
  function well(c, x, y, s, color, dip) { // a well sweep, once found in every farmyard here
    c.strokeStyle = color; c.lineCap = 'round'; c.lineWidth = 7 * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 82 * s); c.moveTo(x, y - 60 * s); c.lineTo(x - 9 * s, y - 88 * s); c.stroke();
    const a = -0.42 + dip * 0.12, bx = x + Math.cos(a) * 96 * s, by = y - 80 * s + Math.sin(a) * 96 * s; c.lineWidth = 5 * s; c.beginPath(); c.moveTo(x - Math.cos(a) * 62 * s, y - 80 * s - Math.sin(a) * 62 * s); c.lineTo(bx, by); c.stroke(); c.lineWidth = 1.6 * s; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, y - 24 * s); c.stroke();
    c.fillStyle = color; c.fillRect(bx - 16 * s, y - 22 * s, 32 * s, 26 * s);
  }
  function cross(c, x, y, s, color) { c.fillStyle = color; c.fillRect(x - 4 * s, y - 120 * s, 8 * s, 122 * s); c.fillRect(x - 27 * s, y - 94 * s, 54 * s, 7 * s); poly(c, x, y, s, [[-34, -108], [0, -134], [34, -108], [29, -104], [0, -126], [-29, -104]]); }
  function fence(c, from, to, y, s, color) { c.strokeStyle = color; c.lineWidth = 3 * s; c.lineCap = 'butt'; c.beginPath(); for (let x = from, i = 0; x < to; x += 13 * s, i++) { c.moveTo(x, y + 4); c.lineTo(x + (noise(i + from) - 0.5) * 3, y - (21 + 6 * noise(i * 2 + from)) * s); } c.moveTo(from, y - 14 * s); c.lineTo(to, y - 13 * s); c.stroke(); }

  function dive(c, x, y, angle, s, color) { // Ju 87 from the side: bent wing, fixed wheels
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(s, s); c.fillStyle = color;
    c.beginPath(); c.moveTo(47, 1); c.quadraticCurveTo(44, -8, 27, -9); c.lineTo(15, -10); c.lineTo(9, -17); c.lineTo(-12, -16); c.lineTo(-22, -9); c.lineTo(-50, -5); c.lineTo(-58, -22); c.lineTo(-68, -22); c.lineTo(-66, 0); c.lineTo(-40, 5); c.lineTo(20, 10); c.quadraticCurveTo(43, 10, 47, 1); c.fill();
    poly(c, 0, 0, 1, [[18, 3], [-14, 3], [-22, 12], [-4, 13], [16, 10]]);
    c.beginPath(); c.ellipse(8, 22, 11, 6, 0, 0, 7); c.fill(); c.fillRect(4, 8, 7, 12); c.beginPath(); c.arc(9, 26, 5, 0, 7); c.fill();
    c.fillRect(-70, -4, 20, 3); c.globalAlpha *= 0.35; c.fillRect(47, -21, 2.5, 44); c.restore();
  }
  function plane(c, t, [at, x, y, s], color) {
    const u = (t - at) / 2.1; if (u < -1 || u > 1.25) return;
    const pos = (q) => (q < 0 ? [x + q * 330 - q * q * 60, y + q * 430 + q * q * 60 * 0.4] : [x + q * 640 + q * q * 260, y + 60 * q - 420 * q * q]);
    const [px, py] = pos(u), [qx, qy] = pos(u + 0.02); dive(c, px, py, Math.atan2(qy - py, qx - px), s, color);
  }
  function bomb(c, t, [at, x, y, s], color) {
    const k = (t - (at - 0.75)) / 0.75; if (k < 0 || k >= 1) return;
    const fx = x - (1 - k) * 120, fy = mix(350, y - 10, k * k * 0.55 + k * 0.45), a = Math.atan2(260 * (k + 0.5), 120); c.save(); c.translate(fx, fy); c.rotate(a); c.fillStyle = color; c.beginPath(); c.ellipse(0, 0, 13 * s, 4.6 * s, 0, 0, 7); c.fill(); poly(c, -13 * s, 0, s, [[2, -2], [-7, -7], [-7, 7], [2, 2]]); c.restore();
  }
  function burst(c, t, [at, x, y, s], color) {
    const a = t - at; if (a < 0 || a > 7) return;
    for (let i = 0; i < 16; i++) { const r = noise(i + at * 9), k = 1 - Math.exp(-a * 2.4), up = (90 + 210 * r) * s * k; puff(c, smoke, x + (noise(i * 5 + at) - 0.5) * (70 + 170 * k) * s + a * 9, y - up * (0.35 + 0.65 * noise(i * 7)) - a * 7, (24 + 62 * k * (0.5 + r)) * s, 0.95 * clamp(1.25 - a / 5.6)); }
    c.fillStyle = color; for (let i = 0; i < 34; i++) { const v = 170 + 330 * noise(i + at), q = -Math.PI / 2 + (noise(i * 3 + at) - 0.5) * 1.5, dx = Math.cos(q) * v * a * s, dy = Math.sin(q) * v * a * s + 330 * a * a * s; if (dy < 14) { const z = (2 + 5 * noise(i * 11)) * s; c.fillRect(x + dx, y + dy, z, z); } }
    const f = Math.exp(-a * 7); puff(c, fire, x, y - 26 * s, (70 + 190 * Math.min(1, a * 6)) * s, f * 1.4); puff(c, fire, x, y - 60 * s, 420 * s, f * 0.5);
  }
  function blaze(c, t, [at, x, y, s]) {
    const k = ease((t - at) / 2.2); if (k <= 0) return;
    for (let i = 0; i < 20; i++) { const life = (t * 0.24 + i / 20) % 1; puff(c, smoke, x + life * 150 + Math.sin(t * 0.9 + i * 2) * 14 * life, y - 60 * s - life * 460 * s, (18 + 105 * life) * s, 0.9 * k * Math.sin(Math.PI * Math.min(1, life * 1.15))); }
    puff(c, fire, x, y - 34 * s, (150 + 16 * Math.sin(t * 13 + i0(at))) * s, 0.75 * k);
    for (let i = 0; i < 20; i++) { const life = (t * (1.1 + 0.5 * noise(i)) + noise(i * 9)) % 1, w = (noise(i * 4 + 1) - 0.5) * 104 * s; puff(c, fire, x + w * (1 - life * 0.45), y - (30 + 104 * life) * s, (42 - 30 * life) * s, 1.3 * k * (1 - life)); }
  }
  const i0 = (x) => x * 7;

  function train(c, x, y, s, color, t) { // the armoured train on its embankment
    c.fillStyle = color; const car = (o, w, h) => c.fillRect(x + o * s, y - h * s, w * s, (h - 6) * s), wheels = (o, n) => { for (let i = 0; i < n; i++) { c.beginPath(); c.arc(x + (o + i * 17) * s, y - 6 * s, 6 * s, 0, 7); c.fill(); } };
    car(0, 92, 30); wheels(12, 5); poly(c, x + 20 * s, y - 30 * s, s, [[-6, 0], [0, -17], [30, -17], [36, 0]]); c.fillRect(x - 12 * s, y - 43 * s, 36 * s, 4 * s);
    car(98, 96, 38); wheels(110, 5); car(200, 74, 40); wheels(210, 4); c.fillRect(x + 214 * s, y - 52 * s, 12 * s, 14 * s); car(280, 96, 38); wheels(292, 5); car(382, 92, 30); wheels(394, 5); poly(c, x + 420 * s, y - 30 * s, s, [[-6, 0], [0, -17], [30, -17], [36, 0]]); c.fillRect(x + 448 * s, y - 43 * s, 34 * s, 4 * s); c.fillRect(x, y - 14 * s, 470 * s, 5 * s);
    for (let i = 0; i < 12; i++) { const life = (t * 0.55 + i / 12) % 1; puff(c, smoke, x + (220 + life * 190) * s, y - (56 + life * 88) * s, (9 + 40 * life) * s, 0.8 * (1 - life)); }
    for (const at of [21.2, 23.0, 24.6]) { const f = Math.exp(-(t - at) * 9); if (t > at) { puff(c, fire, x - 18 * s, y - 41 * s, 62 * s, f * 1.3); puff(c, smoke, x - 34 * s, y - 46 * s, (18 + 40 * (t - at)) * s, clamp(1 - (t - at) / 1.6) * 0.7); } }
  }
  function soldier(c, x, y, s, color, kick) { // helmet, shoulders and rifle above the edge of a trench
    c.fillStyle = color; c.beginPath(); c.ellipse(x, y - 34 * s, 17 * s, 14 * s, 0, Math.PI, 0); c.fill(); c.fillRect(x - 20 * s, y - 35 * s, 40 * s, 4 * s); c.beginPath(); c.arc(x + 1 * s, y - 27 * s, 11 * s, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 34 * s, y + 20 * s); c.quadraticCurveTo(x - 30 * s, y - 17 * s, x - 2 * s, y - 18 * s); c.quadraticCurveTo(x + 24 * s, y - 16 * s, x + 28 * s, y + 20 * s); c.fill();
    c.save(); c.translate(x - 10 * s + kick * 5, y - 24 * s); c.rotate(Math.PI + 0.05); c.fillRect(-26 * s, -3 * s, 40 * s, 7 * s); c.fillRect(10 * s, -2 * s, 62 * s, 3.4 * s); c.restore(); if (kick > 0.02) puff(c, fire, x - 86 * s, y - 28 * s, 34 * s, kick);
  }

  // The village. war: 0 is the quiet morning, 1 the attack.
  function village(c, t, start, length, war) {
    const p = war ? WAR : CALM, k = clamp((t - start) / length), pan = mix(-38, 38, war ? k : ease(k)), shake = war ? BOMBS.reduce((s, b) => (t > b[0] ? s + Math.exp(-(t - b[0]) * 5) * Math.sin((t - b[0]) * 62) * 5 * b[3] : s), 0) : 0;
    c.save(); c.translate(0, shake); const layer = (depth, fn) => { c.save(); c.translate(-pan * depth, 0); fn(); c.restore(); };
    const g = c.createLinearGradient(0, 60, 0, 640); p.sky.forEach((s, i) => g.addColorStop([0, 0.42, 0.8, 1][i], s)); c.fillStyle = g; c.fillRect(LEFT, -100, RIGHT - LEFT, 1100);
    const sunY = war ? 560 : mix(598, 545, k); puff(c, fire, 330, sunY, 560, 0.34 * p.sun); puff(c, fire, 330, sunY, 200, 0.75 * p.sun); if (!war) { c.fillStyle = '#ffe9bd'; c.beginPath(); c.arc(330, sunY, 26, 0, 7); c.fill(); }
    c.fillStyle = war ? 'rgba(30,32,33,.35)' : 'rgba(255,226,190,.16)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(LEFT + 330 * i + noise(i) * 200 + t * 3, 190 + 210 * noise(i + 5), 230 + 150 * noise(i + 9), 7 + 9 * noise(i + 3), 0, 0, 7); c.fill(); }
    layer(0.3, () => hills(c, 600, 60, 1.4, p.far, 0));
    layer(0.5, () => forest(c, 612, 74, 11, p.wood, 17));
    for (let i = 0; i < 12; i++) puff(c, haze, LEFT + 260 * i + ((t * 7) % 260), 612, 250, war ? 0.2 : 0.5);
    layer(0.7, () => { // railway embankment behind the village
      c.fillStyle = p.wood; poly(c, 0, 0, 1, [[760, 640], [860, 596], [RIGHT, 590], [RIGHT, 660], [760, 660]]); c.strokeStyle = p.wood; c.lineWidth = 3; c.beginPath(); for (let x = 900; x < RIGHT; x += 150) { c.moveTo(x, 596); c.lineTo(x, 520); c.moveTo(x - 13, 530); c.lineTo(x + 13, 530); } c.stroke();
      if (war) train(c, mix(1780, 1150, ease((t - 18.6) / 4.6)), 595, 0.86, p.village, t);
    });
    if (war) for (const pl of PLANES) plane(c, t, pl, '#0e1213');
    layer(1, () => {
      const sway = Math.sin(t * 0.8) * 3, houses = [[190, 648, 0.92], [402, 652, 1.05], [640, 648, 0.95], [800, 654, 1.12], [1062, 650, 1.02], [1296, 656, 1.14], [1490, 650, 0.95], [-60, 652, 1], [-330, 650, 0.9], [1770, 654, 1.05], [2020, 650, 0.9]];
      for (const [x, h, s] of [[90, 210, 1], [300, 170, 2], [905, 230, 3], [945, 200, 4], [1170, 180, 5], [1395, 240, 6], [1600, 190, 7], [-200, 220, 8], [1900, 220, 9]]) (s % 2 ? tree : poplar)(c, x, 655, h, p.village, s % 2 ? s * 7 : sway, sway);
      for (const [x, y, s] of houses) { const f = FIRES.find((q) => q[1] === x); cottage(c, x, y, s, p.village, { lit: war ? 0 : 0.9, burnt: war && f ? ease((t - f[0] - 0.4) / 3) : 0 }); }
      if (!war) for (const [x, y, s] of houses.filter((_, i) => i % 2 === 0)) for (let i = 0; i < 10; i++) { const life = (t * 0.09 + i / 10 + noise(x)) % 1; puff(c, haze, x + 18 * s + life * 52 + Math.sin(life * 7 + t * 0.4) * 7, y - (106 + life * 170) * s, 6 + 27 * life, 0.75 * (1 - life)); }
      well(c, 520, 660, 0.95, p.village, Math.sin(t * 0.7)); fence(c, 700, 990, 664, 1, p.village); fence(c, 60, 360, 666, 1, p.village); fence(c, 1130, 1470, 668, 1.05, p.village);
      c.fillStyle = p.field; c.beginPath(); c.moveTo(LEFT, 900); for (let x = LEFT; x <= RIGHT; x += 40) c.lineTo(x, 654 + 8 * Math.sin(x / 190) + (x - 800) ** 2 / 90000); c.lineTo(RIGHT, 900); c.fill();
      if (war) { for (const f of FIRES) blaze(c, t, f); for (const b of BOMBS) { bomb(c, t, b, '#0e1213'); burst(c, t, b, p.near); } }
    });
    layer(1.7, () => { // stubble, stooks of cut rye and the edge of the field
      c.fillStyle = p.near; c.beginPath(); c.moveTo(LEFT, 900); for (let x = LEFT; x <= RIGHT; x += 30) c.lineTo(x, 742 + 13 * Math.sin(x / 260 + 1)); c.lineTo(RIGHT, 900); c.fill();
      c.strokeStyle = p.near; c.lineWidth = 2; c.beginPath(); for (let x = LEFT, i = 0; x < RIGHT; x += 7, i++) { const y = 746 + 13 * Math.sin(x / 260 + 1); c.moveTo(x, y); c.lineTo(x + (noise(i) - 0.5) * 9 + Math.sin(t * 1.3 + x / 90) * 2.4, y - 9 - 15 * noise(i * 2)); } c.stroke();
      if (!war) for (const [x, s] of [[880, 1], [1010, 0.8], [1330, 1.15], [1560, 0.9], [-120, 1], [1840, 1]]) { c.fillStyle = p.near; poly(c, x, 752, s, [[-40, 0], [-13, -62], [-24, -92], [-8, -78], [0, -98], [9, -78], [23, -90], [13, -62], [40, 0]]); }
      if (war) { [[1010, 1.25, 0], [1150, 1.35, 1], [1310, 1.3, 2], [1480, 1.4, 3], [1700, 1.3, 4]].forEach(([x, s, i]) => { const q = (t + i * 0.77) % 2.3; soldier(c, x, 752, s, p.near, q < 0.4 && t > 17.4 ? Math.exp(-q * 16) : 0); }); }
      cross(c, 700, 756, 1.35, p.near);
    });
    if (!war) { c.strokeStyle = '#1b2221'; c.lineWidth = 2.4; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const x = 560 + i * 34 + (t - start) * 16 + (i % 2) * 20, y = 300 - i * 13 + Math.sin(t + i) * 6 + (i % 3) * 22, f = Math.sin(t * 6 + i * 1.7) * 6; c.beginPath(); c.moveTo(x - 12, y - f); c.quadraticCurveTo(x - 5, y - 4, x, y); c.quadraticCurveTo(x + 5, y - 4, x + 12, y - f); c.stroke(); } }
    if (war) { const flash = BOMBS.reduce((s, b) => (t > b[0] ? s + Math.exp(-(t - b[0]) * 10) * 0.16 * b[3] : s), 0); if (flash > 0.01) { c.fillStyle = `rgba(255,196,120,${Math.min(0.3, flash)})`; c.fillRect(LEFT, -100, RIGHT - LEFT, 1100); } }
    c.restore();
  }

  // The battle as a map: the day, then the night.
  const INK = '#1f2622', RED = '#b5231c', BLUE = '#1f4fa3', HALO = '#eceee1';
  const RAIL = 'M1052 40C1004 220 996 420 984 560S1010 760 996 900';
  const DAY = [['M250 330C420 330 560 350 716 392', 25.5], ['M262 520C430 540 560 500 712 462', 25.8], ['M560 246C640 222 740 232 806 292', 26.5], ['M420 700C560 690 680 620 764 540', 26.9]];
  const WOODS = [[850, 250, 92, 70], [905, 345, 70, 62], [842, 560, 96, 66], [905, 640, 66, 48], [640, 250, 60, 34], [1190, 260, 120, 62], [1160, 600, 80, 44], [420, 420, 66, 34], [1370, 420, 90, 54], [330, 640, 88, 42]];
  function battle(c, t, w) {
    const night = ease((t - 28.4) / 1.4), z = mix(1.06, 1, ease((t - 24.4) / 7)); c.save(); c.translate(870, 440); c.scale(z, z); c.translate(-870, -440);
    c.fillStyle = '#e4e6d7'; c.fillRect(LEFT, -200, RIGHT - LEFT, 1300);
    c.strokeStyle = 'rgba(31,38,34,.13)'; c.lineWidth = 1; c.beginPath(); for (let x = LEFT; x < RIGHT; x += 100) { c.moveTo(x, -200); c.lineTo(x, 1100); } for (let y = -100; y < 1100; y += 100) { c.moveTo(LEFT, y); c.lineTo(RIGHT, y); } c.stroke();
    for (const [x, y, a, b] of WOODS) { c.fillStyle = '#b9c4a6'; c.beginPath(); for (let i = 0; i <= 24; i++) { const q = (i / 24) * 6.283, r = 1 + 0.13 * Math.sin(q * 5 + x) + 0.07 * Math.sin(q * 9 + y); c.lineTo(x + Math.cos(q) * a * r, y + Math.sin(q) * b * r); } c.fill(); c.strokeStyle = 'rgba(70,90,62,.7)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < (a * b) / 330; i++) { const q = noise(i + x) * 6.283, r = Math.sqrt(noise(i * 3 + y)) * 0.86, px = x + Math.cos(q) * a * r, py = y + Math.sin(q) * b * r; c.moveTo(px - 5, py + 4); c.lineTo(px, py - 6); c.lineTo(px + 5, py + 4); } c.stroke(); }
    const rail = new Path2D(RAIL); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(rail); c.strokeStyle = '#e4e6d7'; c.lineWidth = 3.4; c.setLineDash([15, 13]); c.stroke(rail); c.setLineDash([]);
    c.fillStyle = INK; for (let i = 0; i < 22; i++) c.fillRect(806 + (i % 2) * 26 + Math.sin(i) * 9, 372 + i * 8.4, 11, 7);
    // The Polish line, west of the village.
    const back = ease((t - 29) / 2.2); c.save(); c.globalAlpha = 1 - back; c.strokeStyle = BLUE; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(822, 262); c.bezierCurveTo(752, 330, 742, 480, 792, 590); c.stroke(); c.lineWidth = 4; c.beginPath(); for (let i = 0; i <= 9; i++) { const u = i / 9, v = 1 - u, x = v ** 3 * 822 + 3 * v * v * u * 752 + 3 * v * u * u * 742 + u ** 3 * 792, y = v ** 3 * 262 + 3 * v * v * u * 330 + 3 * v * u * u * 480 + u ** 3 * 590; c.moveTo(x, y); c.lineTo(x - 15, y); } c.stroke(); c.restore();
    for (const [d, at] of DAY) pencil(c, d, RED, (t - at) / 1.1, 11, { alpha: 0.92 * (1 - 0.6 * night) });
    for (let i = 0; i < 7; i++) { const at = 26.5 + i * 0.32, a = t - at; if (a > 0 && a < 1.5) { const x = 716 + 60 * noise(i + 2), y = 300 + 270 * noise(i * 3 + 1), r = 9 + 24 * ease(a * 2.5); c.globalAlpha = clamp(1.5 - a); c.strokeStyle = RED; c.lineWidth = 4; c.beginPath(); for (let j = 0; j < 8; j++) { const q = j * 0.785 + i; c.moveTo(x + Math.cos(q) * r * 0.45, y + Math.sin(q) * r * 0.45); c.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); } c.stroke(); c.globalAlpha = 1; } }
    const run = ease((t - 25.6) / 2.4), ty = mix(170, 330, run); c.save(); c.translate(mix(1018, 1001, run), ty); c.rotate(0.12); c.fillStyle = BLUE; for (let i = -2; i < 3; i++) c.fillRect(-8, i * 23 - 9.5, 16, 19); c.restore();
    if (night > 0) { c.globalAlpha = 0.68 * night; c.fillStyle = '#16233a'; c.fillRect(LEFT, -200, RIGHT - LEFT, 1300); c.globalAlpha = 1; }
    const pale = '#9fc0ff'; for (const [d, at] of [['M880 330C1010 340 1130 440 1236 600', 28.9], ['M880 520C990 540 1100 590 1206 668', 29.2]]) pencil(c, d, night > 0.5 ? pale : BLUE, (t - at) / 1.6, 10, { alpha: 0.95 });
    const ink = night > 0.5 ? '#eef0e6' : INK, halo = night > 0.5 ? '#1c2a40' : HALO, town = (x, y, s, dx, align, size = 34) => { c.fillStyle = ink; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); text(c, s, x + dx, y + 11, size, { color: ink, weight: 600, align, halo }); };
    text(c, 'Mokra', 864, 462, 52, { color: ink, halo }); town(1262, 700, 'Łobodno', 16, 'left'); town(1190, 440, 'Miedźno', 16, 'left'); town(948, 764, 'Kłobuck', -16, 'right');
    text(c, 'Armoured train', 1036, 262, 26, { font: '"Sofia Semi", "Arial Narrow", sans-serif', color: night > 0.5 ? pale : BLUE, halo, alpha: ease((t - 26) / 0.6) });
    c.restore();
    const label = (a, b, title, sub, col, hal) => { const k = Math.min(ease((t - a) / 0.5), ease((b - t) / 0.4)); text(c, title, 84, 158, 58, { color: col, alpha: k, halo: hal }); text(c, sub, 86, 196, 26, { font: '"Sofia Semi", "Arial Narrow", sans-serif', color: col, alpha: k, halo: hal }); };
    label(24.7, 28.7, 'Mokra, 1 September 1939', 'German tanks attack all day', INK, HALO); label(28.9, 34, 'That night', 'The Polish brigade falls back', '#eef0e6', '#1c2a40');
    text(c, 'Sketch map', 800 + w / 2 - 60, 794, 20, { font: '"Sofia Semi", "Arial Narrow", sans-serif', weight: 400, color: night > 0.5 ? '#c9d2df' : '#59615a', align: 'right' });
  }
  return { village, battle };
}
