// The battle of Mokra as a sketch map: the day, then the night. What it shows is on record (see README.md).
// Everything depends only on the time, so the film can be stopped, stepped or replayed. The frame is 1600 x 900.
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k, noise = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const LEFT = -700, RIGHT = 2300;

export function createMokra({ text, pencil }) {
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
  return { battle };
}
