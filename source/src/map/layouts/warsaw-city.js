// Builds Warsaw: tenements with shops and yards, trams, barricades, the church and the street furniture.
import { rng, noise } from '../util.js';

const T = 0.4, FLOOR = 3.35, GROUND = 4.1, WALL = 0.38;
const TRIM = 0xc9bda4, STONE = 0xaaa294, IRON = 0x34363a, BEAM = 0x4b3a2b, BOARD = 0x7b634a, DARK = 0x14120f, GLASS = 0xffffff, PLASTER = ['facade', 2.1, false, 'plaster'], BRICK = ['brick', 2, false, 'brick'];
const PAINT = [0xd6c394, 0x9fb795, 0xc99f8a, 0x9bb4c4, 0xcfc8b4, 0xb9a2a6, 0xd2ad6c]; // walls of shops and flats
const ROOMS = [0x8fa08c, 0xb99a78, 0x9a7f86, 0x7f93a3, 0xb7a35f, 0xa06a58]; // painted walls inside
const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];

// Shop boards, street names and posters share one picture. Each board is 512 x 64.
const BOARDS = ['PIEKARNIA', 'APTEKA', 'KAWIARNIA', 'KSIĘGARNIA', 'FRYZJER', 'SKŁAD WĘGLA', 'MLECZARNIA', 'SZEWC', 'TOWARY KOLONIALNE', 'KRAWIEC', 'RESTAURACJA', 'TYTOŃ', 'ZEGARMISTRZ', 'GALANTERIA', 'PIWIARNIA', 'STOLARZ', 'RZEŹNIK', 'PRALNIA', 'CUKIERNIA', 'FOTOGRAF',
  'DROGERIA', 'KAPELUSZE', 'MEBLE', 'RADIO', 'KINO OCHOTA', 'KWIATY', 'HERBATA KAWA', 'OBUWIE', 'WĘDLINY', 'DOM AKADEMICKI', 'CZYTELNIA', 'GOSPODA', 'TARGOWISKO', 'ZIELENIAK', 'ul. GRÓJECKA', 'ul. OPACZEWSKA', 'ul. KOPIŃSKA', 'pl. NARUTOWICZA', 'SCHRON', '9    OKĘCIE', 'GAZETY  PAPIEROSY', 'CZEKOLADA', 'MYDŁO DO PRANIA', 'WĘGIEL  DRZEWO'];
const ROWS = Math.ceil(BOARDS.length / 2);
const COLOURS = [['#2d3b33', '#e8dfc4'], ['#5a1f1c', '#f0e4c8'], ['#1f2d45', '#e9e2cf'], ['#e3d9bf', '#2a2420'], ['#3a2a1e', '#dcc27a'], ['#23211f', '#d9d2c2']];

export function surfaces(THREE, gfx, std, canvasTexture) {
  const pic = (w, h, draw, o = {}) => new THREE.MeshStandardMaterial({ map: canvasTexture(THREE, w, h, draw), vertexColors: true, roughness: 0.75, ...o });
  const signs = pic(1024, ROWS * 64, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    BOARDS.forEach((t, i) => {
      const x = (i % 2) * 512, y = (i >> 1) * 64, street = /^(ul|pl)\./.test(t), shelter = t === 'SCHRON', tram = t.startsWith('9');
      const [back, ink] = street ? ['#1d3f78', '#f2f0e6'] : shelter ? ['#efece0', '#a81f1c'] : tram ? ['#15140f', '#f0e7c8'] : COLOURS[(i * 7) % 6];
      g.fillStyle = back; g.fillRect(x, y, 512, 64); g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, 502, 54);
      g.fillStyle = ink; g.font = `${street || shelter ? 'bold 44px "Arial Narrow", Arial, sans-serif' : `bold 42px ${i % 3 ? 'Georgia, serif' : 'Arial, sans-serif'}`}`; g.fillText(t, x + 256, y + 35, 470);
    });
  });
  const posters = pic(1024, 512, (g) => {
    const page = (i, back, draw) => { g.save(); g.translate(i * 256, 0); g.fillStyle = back; g.fillRect(0, 0, 256, 512); draw(); g.restore(); };
    const text = (t, y, size, colour, face = 'Georgia, serif') => { g.fillStyle = colour; g.font = `bold ${size}px ${face}`; g.fillText(t, 128, y, 226); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    page(0, '#e9e2cf', () => { g.fillStyle = '#b3202c'; g.fillRect(0, 256, 256, 256); text('DO', 90, 110, '#b3202c'); text('BRONI!', 195, 72, '#b3202c'); text('WARSZAWA', 340, 42, '#f3eee0'); text('BRONI SIĘ', 400, 42, '#f3eee0'); });
    page(1, '#dcd3ba', () => { text('OBWIESZCZENIE', 46, 32, '#1f1b17'); g.fillStyle = '#4a443b'; for (let y = 90; y < 440; y += 15) g.fillRect(24, y, y % 45 ? 208 : 130, 5); text('PREZYDENT MIASTA', 470, 20, '#1f1b17'); });
    page(2, '#28455c', () => { g.fillStyle = '#d9a441'; g.beginPath(); g.arc(128, 200, 84, 0, 7); g.fill(); g.fillStyle = '#28455c'; g.fillRect(70, 190, 116, 100); text('KINO', 60, 62, '#f0e4c4'); text('DZIŚ', 350, 60, '#f0e4c4'); text('godz. 5, 7, 9', 430, 32, '#f0e4c4'); });
    page(3, '#e8dfc6', () => { text('NA WYPADEK', 60, 34, '#1b1b1b'); text('NALOTU', 110, 54, '#a3241e'); text('gaś światło', 220, 30, '#1b1b1b'); text('zejdź do schronu', 270, 28, '#1b1b1b'); text('zachowaj spokój', 320, 28, '#1b1b1b'); text('O.P.L.', 430, 60, '#a3241e'); });
  });
  // Adverts painted on blank walls years ago, half washed off.
  const mural = pic(1536, 512, (g) => {
    const page = (i, back, draw) => { g.save(); g.translate(i * 512, 0); g.fillStyle = back; g.fillRect(8, 8, 496, 496); draw(); g.restore(); };
    const text = (t, y, size, colour, face = 'Georgia, serif') => { g.fillStyle = colour; g.font = `bold ${size}px ${face}`; g.fillText(t, 256, y, 460); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    page(0, '#e6d3a0', () => { text('HERBATA', 84, 92, '#6d2119'); text('KAWA', 176, 92, '#6d2119'); g.fillStyle = '#f4efe2'; g.beginPath(); g.ellipse(256, 312, 96, 26, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(256, 312, 92, 92, 0, 0, 3.1416); g.fill(); g.strokeStyle = '#f4efe2'; g.lineWidth = 16; g.beginPath(); g.arc(352, 340, 32, -1.6, 1.8); g.stroke(); g.fillStyle = '#5a2c18'; g.beginPath(); g.ellipse(256, 312, 82, 18, 0, 0, 7); g.fill(); g.fillStyle = '#f4efe2'; g.beginPath(); g.ellipse(256, 414, 130, 15, 0, 0, 7); g.fill(); text('codziennie świeżo palona', 466, 36, '#4a3a26'); });
    page(1, '#2f5570', () => { text('MYDŁO', 90, 120, '#f1e7c8'); text('DO PRANIA', 184, 74, '#f1e7c8'); g.fillStyle = '#d9b45a'; g.fillRect(126, 256, 260, 120); g.fillStyle = '#b88f3c'; g.fillRect(126, 352, 260, 24); text('70%', 306, 70, '#5a3c14'); text('bieli  •  nie niszczy', 442, 44, '#f1e7c8'); });
    page(2, '#7a2b22', () => { text('CZEKOLADA', 96, 82, '#f0dfb4'); g.strokeStyle = '#f0dfb4'; g.lineWidth = 6; g.strokeRect(28, 28, 456, 456); g.fillStyle = '#3c2016'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.fillRect(110 + i * 75, 170 + j * 62, 68, 55); text('KAKAO', 424, 84, '#f0dfb4'); });
    let r = 7; const n = () => (r = (r * 16807) % 2147483647) / 2147483647; g.globalCompositeOperation = 'destination-out'; // rain and frost
    for (let i = 0; i < 6000; i++) { const x = n() * 1536, y = n() * 512, s = 0.6 + n() ** 4 * 11; g.fillStyle = `rgba(0,0,0,${0.1 + n() * 0.35})`; g.beginPath(); g.ellipse(x, y, s, s * (0.5 + n()), n() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${0.08 + n() * 0.2})`; g.fillRect(n() * 1536, n() * 300, 2 + n() * 9, 100 + n() * 400); }
  }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 1 });
  const soot = pic(128, 128, (g) => {
    for (let i = 0; i < 90; i++) { const y = 128 - (i / 90) * 120, w = 34 + i * 0.25 + Math.sin(i * 1.7) * 8, a = 0.13 * (1 - i / 95), r = g.createRadialGradient(64, y, 0, 64, y, w); r.addColorStop(0, `rgba(10,9,8,${a})`); r.addColorStop(1, 'rgba(10,9,8,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 1 });
  return {
    glass: new THREE.MeshStandardMaterial({ color: 0x1c2326, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.5, vertexColors: true }),
    facade: std(gfx ? 'facade' : 'plaster'), front: std(gfx ? 'facade' : 'plaster', gfx ? { joints: true } : {}), enamel: std('paint', { roughness: 0.42, envMapIntensity: 1.3 }), granite: std(gfx ? 'granite' : 'stone'), slabs: std(gfx ? 'slabs' : 'stone'), rubble: std(gfx ? 'rubble' : 'dirt'), cobble: std(gfx ? 'cobble' : 'stone'), boards: signs, posters, soot, mural,
  };
}

export function dress(B, ground, { rng: R, flag, windows, wall, wallPiece, rooms, buildings, mounds, spots }) {
  const Q = rng(815), pick2 = (a) => a[(Q() * a.length) | 0]; // for the shop fronts, so that everything else stays as it was
  const pick = (a) => a[(R() * a.length) | 0], shade = (hex, k) => [16, 8, 0].reduce((s, b) => s | (Math.min(255, Math.max(0, ((hex >> b) & 255) * k)) << b), 0);
  // Old lime colours, so that no two houses side by side look alike.
  const COATS = [0xc9bfa6, 0xb3b3a8, 0xbfb0a4, 0xd6d0c2, 0xaeb1b2, 0xb7a797, 0xc4c1b9, 0xc6b899];
  buildings.forEach((b, i) => { if (b.brick || b.coat || !b.color) return; const c = COATS[(i * 5 + 2) % 8]; b.coat = true; b.color = [16, 8, 0].reduce((s, k) => s | (Math.round(((c >> k) & 255) * 0.85 + ((b.color >> k) & 255) * 0.15) << k), 0); });
  const board = (text) => { const i = BOARDS.indexOf(text); if (i < 0) return null; const u = (i % 2) / 2, v = 1 - ((i >> 1) + 1) / ROWS, t = v + 1 / ROWS; return [[u, v], [u + 0.5, v], [u + 0.5, t], [u, t]]; };
  const poster = (i) => [[i / 4, 0], [(i + 1) / 4, 0], [(i + 1) / 4, 1], [i / 4, 1]];
  // Local axes on one side of a rectangle: x runs along the wall as seen from outside, z points outwards.
  const side = (r, s, lift = 0) => {
    const cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2;
    return { S: [cx, lift, r[3], 0], N: [cx, lift, r[1], Math.PI], E: [r[2], lift, cz, Math.PI / 2], W: [r[0], lift, cz, -Math.PI / 2] }[s];
  };
  const alongX = (s) => s === 'S' || s === 'N', length = (r, s) => (alongX(s) ? r[2] - r[0] : r[3] - r[1]);
  const flat = (mat, x0, y0, x1, y1, z, hex, uv = 4, back = 1) => B.quad(mat, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [[x0 / uv, y0 / uv], [x1 / uv, y0 / uv], [x1 / uv, y1 / uv], [x0 / uv, y1 / uv]], hex, back);
  const pictureQuad = (mat, x0, y0, x1, y1, z, uv, hex = 0xffffff) => B.quad(mat, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], uv, hex);

  // ---------- walls with rows of windows ----------
  // bays: how many floors stand in each bay, from the left. fancy: street side with mouldings and balconies.
  function facade(b, s, y0, { fancy = true, bays = null, from = 0, mat = b.brick ? 'brick' : b.sound ? 'plaster' : 'facade' } = {}) {
    const L = length(b.r, s), n = bays ? bays.length : Math.max(1, Math.round(L / 2.6)), w = L / n, uv = b.brick ? 2 : 2.1, hex = fancy ? b.color : shade(b.color, 0.82), trim = b.brick ? 0xb9b1a0 : shade(b.color, 1.22), top = b.floors - 1;
    const at = () => B.at(...side(b.r, s));
    at();
    for (let i = 0; i < n; i++) {
      const x0 = -L / 2 + i * w, x1 = x0 + w, levels = bays ? bays[i] - 1 : top;
      for (let f = from; f < levels; f++) {
        const y = y0 + f * FLOOR, ww = b.plain ? 1.5 : 1.12, wh = f === top - 1 && !b.plain ? 1.6 : 1.95, c = (x0 + x1) / 2, a = c - ww / 2, e = c + ww / 2, sill = y + 0.8, head = sill + wh, open = b.up && f === 0, D = open ? WALL : 0.2;
        const charred = !open && R() < (b.burnt || 0), broken = open || charred || R() < 0.3, hole = !charred && !open && R() < 0.035 && f > 0;
        flat(mat, x0, y, x1, sill, 0, hex, uv); flat(mat, x0, head, x1, y + FLOOR, 0, hex, uv); flat(mat, x0, sill, a, head, 0, hex, uv); flat(mat, e, sill, x1, head, 0, hex, uv);
        // sides of the opening
        const r = shade(trim, 0.8);
        B.quad('plaster', [[a, sill, 0], [a, sill, -D], [a, head, -D], [a, head, 0]], UV, r); B.quad('plaster', [[e, sill, -D], [e, sill, 0], [e, head, 0], [e, head, -D]], UV, r); B.quad('plaster', [[a, sill, 0], [e, sill, 0], [e, sill, -D], [a, sill, -D]], UV, r); B.quad('plaster', [[a, head, -D], [e, head, -D], [e, head, 0], [a, head, 0]], UV, shade(r, 0.7));
        if (open) lining(x0, x1, y, a, e, sill, head); else if (broken) flat('cloth', a, sill, e, head, -D, charred ? 0x060505 : 0x1c1814, 60); else if (b.far) flat('glass', a, sill, e, head, -D, GLASS); else { flat('cloth', a, sill, e, head, -D, 0x191713); for (const [p, q, u, v] of [[a, sill, c, head - 0.6], [c, sill, e, head - 0.6], [a, head - 0.6, e, head]]) B.pane(p, q, u, v, -D + 0.022); }
        if (open || (b.far && !charred)) { /* no frames */ } else if (!charred) {
          const wood = b.plain ? 0x5b5a52 : 0xb7ac95;
          for (const [p, q, u, v] of [[a, sill, a + 0.07, head], [e - 0.07, sill, e, head], [c - 0.04, sill, c + 0.04, head], [a, sill, e, sill + 0.08], [a, head - 0.07, e, head], [a, head - 0.62, e, head - 0.55]]) if (!broken || R() < 0.75) flat('wood', p, q, u, v, -D + 0.03, wood, 2);
          if (!broken && R() < 0.6) { const k = 0.18 + R() * 0.22, col = pick([0xd8d0bc, 0xc6bca4, 0x9f8a74]); flat('cloth', a, sill, a + ww * k, head, -D + 0.012, col); flat('cloth', e - ww * k, sill, e, head, -D + 0.012, col); }
          if (!broken) { // lace across the lower half, or a flower pot on the sill
            const k = Q(); if (k < 0.3) flat('cloth', a + 0.05, sill, e - 0.05, sill + wh * (0.34 + Q() * 0.12), -D + 0.008, 0xe4dfd0);
            else if (k < 0.4 && !b.far) for (const t of [-0.25, 0.22]) { B.box('paint', c + t - 0.08, sill, -0.02, c + t + 0.08, sill + 0.15, 0.12, 0x9c5a3c, { skip: 'NB' }); for (let m = 0; m < 5; m++) { const u = c + t + (Q() - 0.5) * 0.2, v = sill + 0.13, g = 0.12 + Q() * 0.12; B.quad('cloth', [[u - 0.05, v, 0.05], [u + 0.05, v, 0.05], [u + 0.09 * (Q() - 0.5) + 0.06, v + g, 0.1], [u - 0.06, v + g, 0.1]], UV, m === 2 ? pick2([0xb23a34, 0xd98a9a, 0xe9e2cf]) : 0x50683a); } }
          }
          // Paper strips glued across the panes against blast, as all over Warsaw that month.
          if (!broken && R() < 0.65) for (const [p, q] of [[a + 0.07, c - 0.04], [c + 0.04, e - 0.07]]) for (const k of [0, 1]) { const t = 0.035, u0 = k ? q : p, u1 = k ? p : q, y1 = head - 0.62; B.quad('cloth', k ? [[u1, y1, -D + 0.02], [u0 - t, sill + 0.08, -D + 0.02], [u0, sill + 0.08, -D + 0.02], [u1 + t, y1, -D + 0.02]] : [[u0, sill + 0.08, -D + 0.02], [u0 + t, sill + 0.08, -D + 0.02], [u1, y1, -D + 0.02], [u1 - t, y1, -D + 0.02]], UV, 0xcfc7b2); }
        } else { const up = Math.min(2.4, y0 + top * FLOOR - 0.5 - head), v = (up + 0.5) / 2.9; pictureQuad('soot', a - 0.75, head - 0.5, e + 0.75, head + up, 0.025, [[0, 0], [1, 0], [1, v], [0, v]]); }
        B.box('granite', a - 0.12, sill - 0.09, -0.02, e + 0.12, sill, 0.13, trim, { uv: 2, skip: 'NB' });
        if (fancy && !b.brick && !b.plain && !b.far) {
          for (const [p, q, u, v] of [[a - 0.15, sill, a, head], [e, sill, e + 0.15, head]]) B.box('plaster', p, q, 0, u, v, 0.05, trim, { skip: 'NTB' });
          B.box('plaster', a - 0.15, head, -0.01, e + 0.15, head + 0.2, 0.06, trim, { skip: 'N' });
          if (f < 2) B.box('plaster', a - 0.26, head + 0.2, -0.01, e + 0.26, head + 0.31, 0.2, trim, { skip: 'N' });
        }
        if (hole) { for (let k = 0; k < 9; k++) { const q = k * 0.7, z = 0.35 + R() * 0.45; B.quad('brick', [[c + 1 * Math.cos(q) * z, sill + 1.4 + Math.sin(q) * z, 0.012], [c + Math.cos(q + 0.9) * z, sill + 1.4 + Math.sin(q + 0.9) * z, 0.012], [c, sill + 1.4, 0.014]], [[0, 0], [0.5, 0], [0.2, 0.5]], 0x9a7a68, 1, true); } }
        if (fancy && !b.brick && !b.closed && f > 0 && f < top && (i * 5 + f * 3 + (b.r[1] | 0)) % 7 === 0 && !(bays && bays[i] - 1 <= f + 1)) balcony(c, y + 0.05);
      }
      if (bays) ragged(x0, x1, y0 + Math.max(levels, 0) * FLOOR, 0, -0.38);
    }
    if (!bays || !from) for (let f = 0; f < (bays ? 1 : top); f++) if (fancy && f < 2) B.box(b.brick ? 'brick' : 'plaster', -L / 2, y0 + f * FLOOR - 0.12, -0.02, L / 2, y0 + f * FLOOR + 0.12, 0.13, trim, { uv: 3, skip: 'N' });
    if (!bays && !b.far) for (const x of [-L / 2 + 0.14, ...(L > 9 ? [L / 2 - 0.14] : [])]) { B.cyl('metal', x, 0.2, 0.2, 0.065, 0.065, y0 + top * FLOOR - 0.6, 0x5d615f, { seg: 6, caps: false }); for (let y = 1; y < y0 + top * FLOOR - 1; y += 2.4) B.box('metal', x - 0.09, y, 0, x + 0.09, y + 0.05, 0.28, 0x4a4d4c); }
    if (!bays && fancy) { // cornice
      const n1 = ((buildings.indexOf(b) * 4 + 'SENW'.indexOf(s)) % 7) * 0.006, y = y0 + top * FLOOR; // neighbours' cornices overlap at the ends; no two in one plane, or they flicker
      B.box('plaster', -L / 2 - 0.1 - n1, y - 0.5 - n1, -0.02, L / 2 + 0.1 + n1, y - 0.2, 0.18 + n1, trim, { uv: 3, skip: 'N' }).box('granite', -L / 2 - 0.3 - n1, y - 0.2 - n1, -0.3, L / 2 + 0.3 + n1, y + 0.05 + n1, 0.5 + n1, trim, { uv: 3 });
      if (!b.brick && !b.plain && !b.far) for (let x = -L / 2 + 0.4; x < L / 2; x += 0.8) B.box('plaster', x - 0.09, y - 0.45, 0.1, x + 0.09, y - 0.2, 0.42, trim, { skip: 'NT' });
    }
    B.home();
  }
  function balcony(c, y) {
    B.box('granite', c - 1.05, y, -0.02, c + 1.05, y + 0.12, 0.95, STONE, { uv: 2, skip: 'N' });
    for (const x of [-0.8, 0.72]) B.box('metal', c + x, y - 0.4, 0, c + x + 0.08, y, 0.55, IRON);
    B.box('metal', c - 1.05, y + 1, 0.9, c + 1.05, y + 1.05, 0.95, IRON); for (const x of [-1.05, 1]) B.box('metal', c + x, y + 1, 0, c + x + 0.05, y + 1.05, 0.95, IRON);
    for (let k = 0; k <= 12; k++) flat('metal', c - 1.03 + k * 0.17, y + 0.12, c - 1.01 + k * 0.17, y + 1, 0.92, IRON);
  }
  // The inside of an outer wall round one open window, seen from the room.
  function lining(x0, x1, y, a, e, sill, head) {
    const q = (p, u, v, w) => B.quad('plaster', [[v, u, -WALL], [p, u, -WALL], [p, w, -WALL], [v, w, -WALL]], [[v / 3, u / 3], [p / 3, u / 3], [p / 3, w / 3], [v / 3, w / 3]], ROOM);
    q(x0, y, x1, sill); q(x0, head, x1, y + FLOOR); q(x0, sill, a, head); q(e, sill, x1, head);
  }
  const ROOM = 0xa99c7c;
  // Bricks sticking out along a torn edge.
  function ragged(x0, x1, y, z1, z0) {
    for (let x = x0; x < x1; x += 0.34) { const h = R() * R() * 0.95 + 0.06; B.box('brick', x, y - 0.05, z0, Math.min(x1, x + 0.34), y + h, z1, shade(0xb99c8c, 0.7 + R() * 0.45), { uv: 2, skip: 'B' }); }
  }

  // ---------- one tenement ----------
  function tenement(b) {
    const [x0, z0, x1, z1] = b.r, h = b.h || GROUND, top = h + (b.floors - 1) * FLOOR, backSide = { W: 'E', E: 'W', S: 'N', N: 'S' }[b.front], shown = b.front + (b.faces || ''), base = b.brick ? BRICK : PLASTER;
    if (b.closed) closedGround(b, h); else openGround(b, h, base, backSide);
    for (const s of 'NSEW') { // blank party walls
      if (shown.includes(s) || (!b.closed && s === backSide)) continue;
      if (b.cut) continue;
      B.at(...side(b.r, s)); const L = length(b.r, s); flat('brick', -L / 2, b.closed ? 0 : h, L / 2, top, 0, 0x8f8078, 2.4); B.home();
    }
    if (b.cut) return broken(b, h, backSide);
    if (b.floors > 1) { for (const s of new Set([...shown, ...(b.closed ? '' : backSide)])) facade(b, s, h, { fancy: s !== backSide || b.brick }); if (b.up) flat1(b, h, new Set([...shown, backSide])); B.solid(x0, b.up ? h + FLOOR : h, z0, x1, top, z1, base[3]); }
    else { for (const s of shown) { B.at(...side(b.r, s)); const L = length(b.r, s); B.box('granite', -L / 2 - 0.2, h - 0.12, -0.2, L / 2 + 0.2, h + 0.12, 0.25, 0xa39a8a, { uv: 3 }); } B.home(); }
    roof(b, top);
  }
  // The outer walls of a first-floor flat, with holes where the windows are, and its ceiling. The floor and the stairs are in openGround.
  function flat1(b, h, windowed) {
    const [x0, z0, x1, z1] = b.r, up = h + FLOOR;
    for (const s of 'NSEW') {
      const L = length(b.r, s), [ox, , oz, ry] = side(b.r, s), c = Math.cos(ry), k = Math.sin(ry), n = Math.max(1, Math.round(L / 2.6)), w = L / n, half = (b.plain ? 1.5 : 1.12) / 2, sill = h + 0.8, head = sill + (b.floors === 2 && !b.plain ? 1.6 : 1.95);
      const solid = (a, y, e, y2) => { const p = (t, d) => [ox + t * c + d * k, oz - t * k + d * c], m = p(a, 0), q = p(e, -WALL); B.solid(m[0], y, m[1], q[0], y2, q[1], 'plaster'); };
      if (!windowed.has(s)) { solid(-L / 2, h, L / 2, up); B.at(ox, 0, oz, ry); B.quad('plaster', [[L / 2, h, -WALL], [-L / 2, h, -WALL], [-L / 2, up, -WALL], [L / 2, up, -WALL]], [[0, 0], [L / 3, 0], [L / 3, 1], [0, 1]], ROOM); B.home(); continue; }
      solid(-L / 2, h, L / 2, sill); solid(-L / 2, head, L / 2, up); let from = -L / 2;
      for (let i = 0; i < n; i++) { const m = -L / 2 + (i + 0.5) * w; solid(from, sill, m - half, head); from = m + half; } solid(from, sill, L / 2, head);
    }
    B.box('plaster', x0 + 0.3, up - 0.02, z0 + 0.3, x1 - 0.3, up, z1 - 0.3, 0xa39a88, { uv: 3, skip: 'TNSEW' });
  }
  function roof(b, top) {
    const [x0, z0, x1, z1] = b.r;
    if (b.floors < 2) { // low house: hipped tiles
      const y = top + 0.1, rise = 2.3, o = 0.4, k = Math.min(x1 - x0, z1 - z0) / 2, along = x1 - x0 > z1 - z0, c = [[x0 - o, y, z1 + o], [x1 + o, y, z1 + o], [x1 + o, y, z0 - o], [x0 - o, y, z0 - o]], m = (z0 + z1) / 2, n = (x0 + x1) / 2, P = along ? [x0 + k, y + rise, m] : [n, y + rise, z1 - k], Q = along ? [x1 - k, y + rise, m] : [n, y + rise, z0 + k], u = [[0, 0], [4, 0], [3, 2], [1, 2]];
      const f = (...p) => B.quad('tile', p, u, 0xd8c8bd, 1, p.length === 3);
      if (along) { f(c[0], c[1], Q, P); f(c[2], c[3], P, Q); f(c[1], c[2], Q); f(c[3], c[0], P); } else { f(c[1], c[2], Q, P); f(c[3], c[0], P, Q); f(c[0], c[1], P); f(c[2], c[3], Q); }
      B.box('brick', n - 0.4, y + 0.8, m - 0.4, n + 0.4, y + rise + 0.9, m + 0.4, 0xffffff, { uv: 2 }); B.solid(x0, top, z0, x1, top + 0.9, z1, 'brick'); return;
    }
    B.box('metal', x0, top - 0.1, z0, x1, top + 0.06, z1, 0x4d4a46, { uv: 3, skip: 'NSEWB' });
    for (let i = 0; i < 3; i++) { const x = x0 + 1.5 + R() * (x1 - x0 - 3), z = z0 + 1.5 + R() * (z1 - z0 - 3); B.box('brick', x - 0.35, top, z - 0.75, x + 0.35, top + 1.3 + R(), z + 0.75, 0xcbb8ae, { uv: 2, skip: 'B' }); }
  }
  // Ground floor nobody can enter: rolled-down shutters, doors and boards.
  function closedGround(b, h) {
    for (const s of new Set([b.front, ...(b.faces || '')])) {
      B.at(...side(b.r, s)); const L = length(b.r, s), n = Math.max(1, Math.round(L / 3.6)), w = L / n, m = b.brick ? 'brick' : 'front';
      flat(m, -L / 2, 0, L / 2, h, 0, shade(b.color, 0.84), b.brick ? 2 : 2.1, 0.7); B.box('granite', -L / 2, 0, -0.02, L / 2, 0.5, 0.1, STONE, { uv: 2.4, skip: 'NB', shade: 0.7 });
      for (let i = 0; i < n; i++) {
        const c = -L / 2 + (i + 0.5) * w, door = i % 3 === 1, a = c - (door ? 0.75 : 1.05), e = c + (door ? 0.75 : 1.05), y = door ? 0 : 0.85, k = b.h ? 2.4 : 2.9;
        B.box('wood', a - 0.12, y, 0, e + 0.12, k + 0.12, 0.08, shade(TRIM, 0.7), { uv: 2, skip: 'N' }); if (door || R() < 0.6) B.box('wood', a, y, 0.02, e, k, 0.1, door ? 0x4a3527 : pick([0x5e5a4d, 0x47544c, 0x6b5442]), { uv: 0.9, skip: 'N' }); else flat('cloth', a, y, e, k, 0.1, 0x0f0d0b);
        if (!door && !b.h && R() < 0.5) { const t = board(pick(BOARDS.slice(0, 28))); B.box('wood', a - 0.23, k + 0.17, 0, e + 0.23, k + 0.55, 0.112, 0x3d2f24, { uv: 2, skip: 'N' }); pictureQuad('boards', a - 0.2, k + 0.2, e + 0.2, k + 0.52, 0.12, t); }
      }
    }
    B.home(); B.solid(b.r[0], 0, b.r[1], b.r[2], h, b.r[3], b.brick ? 'brick' : 'plaster');
  }

  // What makes a street front more than a flat wall: a stone foot, pilasters, wooden shop windows with glass, awnings.
  function shopfront(b, s, h, list, shops) {
    const L = length(b.r, s), mid = alongX(s) ? (b.r[0] + b.r[2]) / 2 : (b.r[1] + b.r[3]) / 2, k = s === 'S' || s === 'W' ? 1 : -1, trim = shade(b.color, b.brick ? 0.9 : 1.05), mat = b.brick ? 'brick' : 'plaster', paint = Q() < 0.5 ? [0x3f4f43, 0x4a3327, 0x2f3d4a, 0x5b2f28][(Q() * 4) | 0] : 0x4a3a2a;
    const holes = list.map((o) => ({ ...o, a: k * (o.c - mid) - o.w / 2, e: k * (o.c - mid) + o.w / 2 })).sort((m, n) => m.a - n.a); B.at(...side(b.r, s));
    let x = -L / 2 - 0.02; for (const o of holes.filter((m) => m.y0 <= 0).concat([{ a: L / 2 + 0.02 }])) { const e = o.c === undefined ? o.a : o.a - 0.1; if (e > x) B.box('granite', x, 0, 0, e, 0.55, 0.09, STONE, { uv: 2.4, skip: 'NB', shade: 0.7 }); x = (o.e ?? 0) + 0.1; }
    const free = (a, e) => holes.every((o) => o.a - 0.14 > e || o.e + 0.14 < a), posts = [-L / 2, L / 2 - 0.42, ...holes.map((o) => o.e + 0.16), ...holes.map((o) => o.a - 0.58)].filter((a) => a >= -L / 2 && a + 0.42 <= L / 2 + 0.01).sort((m, n) => m - n); let last = -99;
    for (const a of posts) { if (a < last + 0.9 || !free(a, a + 0.42)) continue; last = a; B.box(mat, a, 0.55, 0, a + 0.42, h - 0.12, 0.07, trim, { uv: 3, skip: 'NTB' }).box(mat, a - 0.05, h - 0.42, 0, a + 0.47, h - 0.12, 0.12, trim, { uv: 3, skip: 'NT' }).box('granite', a - 0.05, 0.55, 0, a + 0.47, 0.75, 0.12, STONE, { uv: 2.4, skip: 'NB' }); }
    for (const o of holes) {
      if (o.w > 2.9) { for (const e of [o.a - 0.3, o.e + 0.05]) B.box('granite', e, 0, 0, e + 0.25, o.y1 + 0.2, 0.14, STONE, { uv: 2.2, skip: 'NB' }); B.box('granite', o.a - 0.3, o.y1 + 0.15, 0, o.e + 0.3, o.y1 + 0.42, 0.18, STONE, { uv: 2.2, skip: 'N' }); continue; }
      if (o.y0 <= 0) continue;
      const m = o.w > 1.5 ? 3 : 2, w = o.w / m, z = -0.07, bar = o.y1 - 0.55; // wooden frame with a row of small lights on top
      if (shops) { B.box('wood', o.a, 0.55, 0.0, o.e, o.y0 - 0.1, 0.07, paint, { uv: 1.2, skip: 'NB' }); for (let i = 0; i < m; i++) B.box('wood', o.a + i * w + 0.1, 0.62, 0.07, o.a + (i + 1) * w - 0.1, o.y0 - 0.17, 0.095, shade(paint, 1.25), { uv: 1.2, skip: 'N' }); }
      for (let i = 1; i < m; i++) B.box('wood', o.a + i * w - 0.03, o.y0, z - 0.03, o.a + i * w + 0.03, o.y1, z + 0.03, paint, { uv: 1.4 }); B.box('wood', o.a, bar - 0.025, z - 0.03, o.e, bar + 0.025, z + 0.03, paint, { uv: 1.4, turn: true });
      for (let i = 0; i < m; i++) { B.pane(o.a + i * w + 0.03, o.y0, o.a + (i + 1) * w - 0.03, bar - 0.025, z, Q() < 0.4); B.pane(o.a + i * w + 0.03, bar + 0.025, o.a + (i + 1) * w - 0.03, o.y1, z, Q() < 0.65); }
      if (shops && o.w > 1.6 && Q() < 0.5) { // striped awning, sometimes torn
        const y = o.y1 + 0.06, n = Math.round((o.w + 0.5) / 0.28), sw = (o.w + 0.5) / n, a = o.a - 0.25, c1 = [0x7d2f28, 0x35513f, 0x34475c][(Q() * 3) | 0], out = 1.05, drop = 0.5, torn = Q() < 0.4 ? 1 + ((Q() * (n - 2)) | 0) : -1;
        for (let i = 0; i < n; i++) { if (i === torn) continue; const u0 = a + i * sw, u1 = u0 + sw, hex = i % 2 ? 0xc9bfa6 : c1, sag = Q() * 0.03, q = [[u0, y - drop - sag, out], [u1, y - drop - sag, out], [u1, y, 0.05], [u0, y, 0.05]], v = [[0, 0], [0.2, 0], [0.2, 0.8], [0, 0.8]]; B.quad('cloth', q, v, hex); B.quad('cloth', [q[1], q[0], q[3], q[2]], v, shade(hex, 0.7)); const f = [[u0, y - drop - 0.17, out], [u1, y - drop - 0.17, out], [u1, y - drop - sag, out], [u0, y - drop - sag, out]]; B.quad('cloth', f, v, hex); B.quad('cloth', [f[1], f[0], f[3], f[2]], v, shade(hex, 0.7)); }
        B.box('metal', a, y - drop - 0.03, out - 0.03, a + n * sw, y - drop, out, IRON); for (const e of [a, a + n * sw - 0.03]) B.quad('metal', [[e, y - drop - 0.02, out], [e, y - drop + 0.01, out], [e, y - 0.55, 0.05], [e, y - 0.58, 0.05]], UV, IRON);
      }
    }
    B.home();
  }

  // Ground floor with two shops, back rooms and sometimes a passage to the yard.
  function openGround(b, h, base, backSide) {
    const [x0, z0, x1, z1] = b.r, ax = alongX(b.front), a0 = ax ? x0 : z0, a1 = ax ? x1 : z1, d0 = ax ? z0 : x0, d1 = ax ? z1 : x1, mid = Math.floor((a0 + a1) / 2) + 0.5, gate = b.gate, look = { color: shade(b.color, b.brick ? 1 : 0.86) }, tall = !b.h;
    const cell = (v) => Math.floor(v) + 0.5, left = [a0 + T, gate ? mid - 1.8 : mid - 0.15], right = [gate ? mid + 1.8 : mid + 0.15, a1 - T], units = [left, right];
    const open = { [b.front]: [], [backSide]: [] }, P = (a, d) => (ax ? [a, d] : [d, a]);
    const box = (mat, a, y, d, a2, y2, d2, hex, o) => { const p = P(a, d), q = P(a2, d2); B.box(mat, Math.min(p[0], q[0]), y, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y2, Math.max(p[1], q[1]), hex, o); };
    const solid = (a, y, d, a2, y2, d2, m, low) => { const p = P(a, d), q = P(a2, d2); B.solid(p[0], y, p[1], q[0], y2, q[1], m, low); };
    const piece = (a, d, a2, d2, y, y2, hex) => { const p = P(a, d), q = P(a2, d2); wallPiece(['plaster', 3.4, false, 'plaster'], hex, Math.min(p[0], q[0]), y, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y2, Math.max(p[1], q[1])); };
    const front = open[b.front], back = open[backSide], inner = b.front === 'S' || b.front === 'E' ? -1 : 1, df = inner < 0 ? d1 : d0, db = inner < 0 ? d0 : d1; // df street side, db yard side
    units.forEach(([u0, u1], i) => {
      const door = cell(i ? u1 - 1.2 : u0 + 1.2), win = i ? (u0 + door - 0.8) / 2 : (door + 0.8 + u1) / 2, ww = Math.min(2.4, (i ? door - 0.8 - u0 : u1 - door - 0.8) - 0.5);
      front.push({ c: door, w: 1.6, y0: 0, y1: 2.5 }); if (ww > 0.8) front.push({ c: win, w: ww, y0: 0.95, y1: tall ? 2.9 : 2.2 });
      const exit = cell(i ? u0 + 1.2 : u1 - 1.2); if (!gate || i) back.push({ c: exit, w: 1.6, y0: 0, y1: 2.3 }); back.push({ c: i ? u1 - 1.4 : u0 + 1.4, w: 1.1, y0: 1, y1: 2.2 });
    });
    if (gate) { front.push({ c: mid, w: 3, y0: 0, y1: 3.2 }); back.push({ c: mid, w: 3, y0: 0, y1: 3.2 }); }
    for (const s of 'NSEW') {
      const along = alongX(s), p0 = along ? x0 : z0 + T, p1 = along ? x1 : z1 - T, line = { S: z1, N: z0, E: x1, W: x0 }[s], list = open[s] || [];
      if (!open[s] && (b.faces || '').includes(s)) for (let i = 0, n = Math.floor((p1 - p0) / 3.4); i < n; i++) list.push({ c: p0 + ((i + 0.5) * (p1 - p0)) / n, w: 1.2, y0: 1, y1: tall ? 2.7 : 2.1 });
      wall(look, s !== backSide && (open[s] || (b.faces || '').includes(s)) && !b.brick ? ['front', ...base.slice(1)] : base, s, p0, p1, line, h, list, [0x6d7668, 0x74604c, 0x6a747c, 0x7d5247][Math.abs(Math.round(b.r[0] * 3 + b.r[1])) & 3]);
    }
    for (const s of [b.front, ...(b.faces || '')]) shopfront(b, s, h, open[s] || [], s === b.front);
    const floorBox = (mat, hex, y, y2, o) => B.box(mat, x0 + 0.28, y, z0 + 0.28, x1 - 0.28, y2, z1 - 0.28, hex, { uv: 2.2, ...o }); // reaches under the doorsills
    floorBox('wood', 0x8a7258, -0.05, 0.1, { uv: 1.6, skip: 'B' }); B.solid(x0 + T, -0.5, z0 + T, x1 - T, 0.1, z1 - T, 'wood');
    const well = b.up && { a0: a1 - T - 1.25, a1: a1 - T, d0: db - inner * (T + 0.95), d1: db - inner * (T + 4.85) }; // where the stairs come up
    if (well) upstairs(well); else { floorBox('plaster', 0x8d8474, h - 0.02, h, { skip: 'TNSEW' }); B.solid(x0, h, z0, x1, h + 0.2, z1, 'plaster'); }
    for (let a = a0 + 1.4; a < a1 - 0.8; a += 2.1) if (!well || a + 0.15 < well.a0) box('wood', a - 0.11, h - 0.24, d0 + T, a + 0.11, h, d1 - T, 0x3c2f24, { uv: 2, skip: 'T' });
    // walls inside
    const split = df + inner * 6.5, tint = ROOMS[(b.r[0] + b.r[1] + 200) % 6 | 0] ?? ROOMS[0];
    { // paint, a room each; the flat upstairs too
      const n = Math.abs(b.r[0] + b.r[1] * 3), lo = Math.min(df, db) + T, hi = Math.max(df, db) - T, add = (p, d, q, e, top, k, pattern) => { const m = P(p, d), v = P(q, e); B.rooms.push({ r: [Math.min(m[0], v[0]), Math.min(m[1], v[1]), Math.max(m[0], v[0]), Math.max(m[1], v[1])], top, paint: PAINT[(n + k) % PAINT.length], pattern }); };
      units.forEach(([u0, u1], i) => { const a = inner > 0 ? [lo, split] : [split, hi], c = inner > 0 ? [split, hi] : [lo, split], top = b.up ? h + 0.2 + FLOOR : h; add(u0 - 0.15 * i, a[0], u1 + 0.15 * (1 - i), a[1], top, i * 2, false); add(u0 - 0.15 * i, c[0], u1 + 0.15 * (1 - i), c[1], top, i * 2 + 3, true); });
    }
    if (gate) for (const q of [mid - 1.8, mid + 1.5]) { // passage walls, each with a door into the shop
      const c = cell(df + inner * 3.2), lo = Math.min(df, db) + T, hi = Math.max(df, db) - T, k = cell(db - inner * 2.4);
      const cuts = [c, k].sort((m, n) => m - n); let at = lo; for (const m of cuts) { piece(q, at, q + 0.3, m - 0.8, 0, h, shade(tint, 0.9)); piece(q, m - 0.8, q + 0.3, m + 0.8, 2.3, h, shade(tint, 0.9)); at = m + 0.8; } piece(q, at, q + 0.3, hi, 0, h, shade(tint, 0.9));
    } else { const c = cell(db - inner * 2.6), lo = Math.min(df, db) + T, hi = Math.max(df, db) - T; piece(mid - 0.15, lo, mid + 0.15, c - 0.8, 0, h, tint); piece(mid - 0.15, c - 0.8, mid + 0.15, c + 0.8, 2.3, h, tint); piece(mid - 0.15, c + 0.8, mid + 0.15, hi, 0, h, tint); }
    units.forEach(([u0, u1], i) => {
      const c = cell((u0 + u1) / 2 + (i ? (b.up ? -0.5 : 1) : -0.6)), d = [split - 0.12, split + 0.12]; piece(u0, d[0], c - 0.8, d[1], 0, h, tint); piece(c - 0.8, d[0], c + 0.8, d[1], 2.3, h, tint); piece(c + 0.8, d[0], u1, d[1], 0, h, tint);
      furnish(i ? u1 : u0, i ? -1 : 1, u0, u1, split, i);
      if (rooms) { // what hangs on the party wall, papers on the floor, lamps, a chair
        const shape = (e, g) => { const m = P(u0, Math.min(e, g)), n = P(u1, Math.max(e, g)); return [m[0], m[1], n[0], n[1]]; }, sides = ax ? ['W', 'E'] : ['N', 'S'], shop = shape(df + inner * T, split - inner * 0.12), rear = shape(split + inner * 0.12, db - inner * T);
        for (const q of [shop, rear]) { if (!(well && i && q === rear)) rooms.clutter(q, h, 'home', 0.1); if (!(well && i) && !(b.faces || '').includes(sides[i])) rooms.hangings(q, sides[i], ax ? q[1] : q[0], (ax ? q[3] : q[2]) - (q === rear ? 1.2 : 0)); }
        const v = P(i ? u0 + 0.9 : u1 - 0.9, split - inner * 1.2); rooms.at(v[0], 0.1, v[1], Q() * 6); rooms.chair(0x53392a); B.home();
        const cc = i ? u0 + 1.5 : u1 - 1.5, k = split - inner * 2.5; for (let e = -0.8; e < 0.85; e += 0.22) if (Q() < 0.6) { const m = P(cc + e, k); B.cyl(Q() < 0.5 ? 'plaster' : 'metal', m[0], 1.18, m[1], 0.05, 0.05 + Q() * 0.02, 0.1 + Q() * 0.14, pick2([0xd9d2bf, 0x8a3a2c, 0x46586b, 0xb79a55]), { seg: 5 }); }
      }
    });
    // Tins with a paper band, bottles and cartons, one kind beside the other as in a grocer's
    function goods(a, y, front, tall, hex) {
      const at = (u, d) => P(u, front(d)), kind = (y * 20 + a * 3 | 0) % 3;
      if (kind === 0) for (const u of [0.04, 0.13]) { const p = at(a + u, 0.33), h = 0.1 + tall * 0.05; B.cyl('metal', p[0], y, p[1], 0.04, 0.04, h, 0xb9b8b0, { seg: 7, caps: true }).cyl('paint', p[0], y + 0.015, p[1], 0.0415, 0.0415, h - 0.03, hex, { seg: 7, caps: false }); }
      else if (kind === 1) for (const u of [0.03, 0.11]) { const p = at(a + u, 0.33), h = 0.16 + tall * 0.05, c = tall < 0.5 ? 0x33452f : 0x4a3320; B.cyl('paint', p[0], y, p[1], 0.033, 0.033, h, c, { seg: 7, caps: false }).cyl('paint', p[0], y + h, p[1], 0.033, 0.012, 0.045, c, { seg: 7, caps: false }).cyl('paint', p[0], y + h + 0.045, p[1], 0.012, 0.012, 0.05, 0xb9a98a, { seg: 5 }).cyl('paint', p[0], y + 0.04, p[1], 0.0342, 0.0342, 0.07, 0xd9d0b8, { seg: 7, caps: false }); }
      else { const h = 0.12 + tall * 0.16; box('paint', a, y, front(0.26), a + 0.15, y + h, front(0.38), hex); box('paint', a + 0.02, y + h * 0.35, front(0.375), a + 0.13, y + h * 0.75, front(0.383), 0xe0d8c2); }
    }
    function furnish(wallAt, dir, u0, u1, sp, i) {
      // Counter in the shop, shelves behind it, a table and a stove in the back room. Doorways stay clear.
      const cc = i ? u0 + 1.5 : u1 - 1.5, c0 = cc - 0.95, c1 = cc + 0.95, k = sp - inner * 2.5; box('wood', c0, 0.1, k - 0.3, c1, 1.12, k + 0.3, 0x5f442e, { uv: 1.4, skip: 'B' }); box('wood', c0 - 0.05, 1.12, k - 0.36, c1 + 0.05, 1.18, k + 0.36, 0x83684c, { uv: 1.4 }); solid(c0, 0, k - 0.32, c1, 1.18, k + 0.32, 'wood', true);
      if (u1 - u0 > 5) {
        const s0 = i ? u0 + 0.1 : u1 - 1.7, q = sp - inner * 0.45; box('wood', s0, 0.1, q - 0.22, s0 + 1.6, 2.3, q + 0.22, 0x4c382a, { uv: 1.6 }); solid(s0, 0, q - 0.22, s0 + 1.6, 2.3, q + 0.22, 'wood');
        const front = (d) => q - inner * d; for (let y = 0.43; y < 2.3; y += 0.45) box('wood', s0, y - 0.03, front(0.22), s0 + 1.6, y, front(0.42), 0x6a503c, { uv: 1.6 });
        for (const e of [0, 0.78, 1.56]) box('wood', s0 + e, 0.1, front(0.22), s0 + e + 0.04, 2.3, front(0.42), 0x6a503c, { uv: 1.6 });
        for (let y = 0.43; y < 2.1; y += 0.45) for (let a = s0 + 0.12; a < s0 + 1.45; a += 0.2) { const some = R() < 0.7, tall = some ? R() : 0, hex = some ? pick([0xa33a2c, 0x35506b, 0xc9b98c, 0x5b6b45, 0xd9d2bf]) : 0; if (some) goods(a, y, front, tall, hex); }
      }
      if (b.up && i) return; // the stairs stand here
      const t = i ? u1 - 1.5 : u0 + 1.5, m = db - inner * 2.6; box('wood', t - 0.65, 0.82, m - 0.42, t + 0.65, 0.88, m + 0.42, BOARD, { uv: 1.2 }); for (const [p, q] of [[-0.58, -0.35], [0.5, -0.35], [-0.58, 0.27], [0.5, 0.27]]) box('wood', t + p, 0.1, m + q, t + p + 0.08, 0.82, m + q + 0.08, BEAM); solid(t - 0.65, 0, m - 0.42, t + 0.65, 0.88, m + 0.42, 'wood', true);
      const g = i ? u1 - 0.95 : u0 + 0.05; { const p = P(g, sp + inner * 0.15), q = P(g + 0.9, sp + inner * 1.05); rooms?.stove(Math.min(p[0], q[0]), 0.1, Math.min(p[1], q[1]), Math.max(p[0], q[0]), 2.1, Math.max(p[1], q[1]), backSide); } solid(g, 0, sp + inner * 0.15, g + 0.9, 2.1, sp + inner * 1.05, 'plaster');
    }
    function upstairs({ a0: w0, a1: w1, d0: s0, d1: s1 }) {
      const lo = Math.min(d0, d1), hi = Math.max(d0, d1), g0 = Math.min(s0, s1), g1 = Math.max(s0, s1), y = h + 0.2;
      for (const [p, q, u, v] of [[a0, lo, w0, hi], [w0, lo, a1, g0], [w0, g1, a1, hi]]) { box('plaster', p, h - 0.02, q, u, h, v, 0x8d8474, { uv: 2.2, skip: 'T' }); box('wood', p, h, q, u, y, v, 0x8a7258, { uv: 1.6, skip: 'B' }); solid(p, h, q, u, y, v, 'wood'); }
      const n = 13, run = (s1 - s0) / n; for (let i = 0; i < n; i++) { const t = ((i + 1) * y) / n, e = s0 + run * i; box('wood', w0 + 0.12, t - 0.06, e - run * 0.12, w1, t, e + run, 0x7a5f45, { uv: 1.2 }); box('wood', w0 + 0.16, Math.max(0, t - 0.36), e + run * 0.05, w1, t - 0.06, e + run, 0x54402f, { uv: 1.2 }); solid(w0 + 0.12, 0, e, w1, t, e + run, 'wood'); }
      // banister round the opening, and one inner wall with two wide doorways
      box('wood', w0, y + 0.9, g0, w0 + 0.08, y + 0.98, g1, 0x4b382a); for (let q = g0; q <= g1; q += 0.42) box('wood', w0 + 0.01, y, q, w0 + 0.07, y + 0.9, q + 0.06, 0x5c4736); solid(w0, y, g0, w0 + 0.1, y + 0.98, g1, 'wood');
      const e = s0 - Math.sign(s1 - s0) * 0.04; box('wood', w0, y + 0.9, e - 0.04, w1, y + 0.98, e + 0.04, 0x4b382a); for (let q = w0; q < w1; q += 0.42) box('wood', q, y, e - 0.03, q + 0.06, y + 0.9, e + 0.03, 0x5c4736); solid(w0, y, e - 0.05, w1, y + 0.98, e + 0.05, 'wood');
      const m = a0 + 5.5, wallAt = (p, q, y0, y1) => piece(m - 0.1, p, m + 0.1, q, y0, y1, 0x9b9478), ds = [df + inner * 2.6, db - inner * 2.6].sort((p, q) => p - q); let at = lo + WALL;
      for (const c of ds) { wallAt(at, c - 0.7, y, h + FLOOR); wallAt(c - 0.7, c + 0.7, y + 2.2, h + FLOOR); at = c + 0.7; } wallAt(at, hi - WALL, y, h + FLOOR);
      // a flat left in a hurry
      const f = (mat, a, d, wa, wd, ht, hex, low = true) => { box(mat, a, y, d, a + wa, y + ht, d + wd, hex, { uv: 1.4, skip: 'B' }); solid(a, y, d, a + wa, y + ht, d + wd, 'wood', false); }, back = (v, deep) => (inner > 0 ? v : v - deep);
      f('wood', m + 0.15, back(df + inner * 5, 1.9), 0.95, 1.9, 0.42, 0x5a3f2c); f('cloth', m + 0.18, back(df + inner * 5.03, 1.8), 0.88, 1.8, 0.56, 0xb7ad97); // bed
      f('wood', a0 + 0.42, back(df + inner * 5, 1.5), 0.6, 1.5, 2, 0x4c3526); f('wood', a0 + 2.4, back(df + inner * 4.4, 0.9), 1.4, 0.9, 0.78, 0x6b4f37); f('wood', a1 - 2.6, back(df + inner * 1.9, 0.5), 1.1, 0.5, 0.9, 0x503a2a);
      box('cloth', a0 + 1.6, y, back(df + inner * 2.2, 3), a0 + 4.6, y + 0.015, back(df + inner * 2.2, 3) + 3, 0x7c4238, { skip: 'B' });
    }
    // boards, lamps and posters on the street side
    B.at(...side(b.r, b.front)); const L = a1 - a0, flip = { S: 1, W: 1, N: -1, E: -1 }[b.front], centre = (a0 + a1) / 2;
    units.forEach(([u0, u1], i) => {
      const c = ((u0 + u1) / 2 - centre) * flip, w = Math.min(2.6, (u1 - u0) / 2 - 0.1), y = tall ? 3.12 : 2.62, t = board(b.shops?.[i]);
      if (t) { B.box('wood', c - w - 0.06, y - 0.05, 0, c + w + 0.06, y + 0.63, 0.08, 0x3d2f24, { uv: 2, skip: 'N' }); pictureQuad('boards', c - w, y, c + w, y + 0.58, 0.095, t); }
    });
    B.box('granite', -L / 2, 0, -0.02, L / 2, 0.02, 0.02, STONE, { skip: 'NB' });
    if (tall) for (const x of [-L / 2 + 0.55, L / 2 - 0.55]) if (R() < 0.75) pictureQuad('posters', x - 0.38, 1.1, x + 0.38, 2.5, 0.03, poster((R() * 4) | 0), 0xd8d2c4);
    B.home();
  }

  // Upper floors torn open: each bay keeps its own number of floors at the front and at the back.
  function broken(b, h, backSide) {
    const [x0, z0, x1, z1] = b.r, F = b.front, ax = alongX(F), n = b.cut.length, L = length(b.r, F), w = L / n, depth = ax ? z1 - z0 : x1 - x0;
    facade({ ...b }, F, h, { bays: b.cut }); facade({ ...b }, backSide, h, { bays: [...b.back].reverse(), fancy: false, mat: 'brick' });
    const world = (a, d) => { const [ox, , oz, ry] = side(b.r, F), c = Math.cos(ry), s = Math.sin(ry); return [ox + a * c + d * s, oz - a * s + d * c]; };
    const solid = (a, y, d, a2, y2, d2) => { const p = world(a, d), q = world(a2, d2); B.solid(p[0], y, p[1], q[0], y2, q[1], 'brick'); };
    B.at(...side(b.r, F));
    for (let i = 0; i < n; i++) {
      const a0 = -L / 2 + i * w, a1 = a0 + w, cut = b.cut[i] - 1, full = Math.max(cut, b.back[i] - 1);
      if (cut > 0) solid(a0, h, 0, a1, h + cut * FLOOR, -depth);
      for (let f = 0; f <= full; f++) { // floors and the painted back walls of the rooms, now open to the street
        const y = h + f * FLOOR, reach = f > cut ? depth * (0.45 + noise(i * 3.1 + b.r[0], f * 2.7) * 0.4) : depth, room = ROOMS[(i * 2 + f * 3 + (b.r[1] & 7)) % 6], z = f < cut ? 0 : -depth + (f === cut ? depth : reach);
        if (f < cut) continue;
        B.box('wood', a0, y - 0.16, -depth + 0.02, a1, y + 0.02, z - 0.05, f === cut ? 0x5d4c3c : 0x6f5a45, { uv: 2, turn: true });
        for (let k = a0 + 0.3; k < a1; k += 0.62) B.box('wood', k, y - 0.34, -depth + 0.1, k + 0.14, y - 0.16, z + (R() - 0.35) * 0.9, 0x46382b, { uv: 2, skip: 'T' });
        solid(a0, y - 0.3, -depth, a1, y + 0.02, z - 0.05);
        if (f < full) {
          flat('plaster', a0, y, a1, y + FLOOR - 0.16, -depth + 0.4, room, 3); flat('wood', (a0 + a1) / 2 - 0.45, y + 0.02, (a0 + a1) / 2 + 0.45, y + 2.1, -depth + 0.42, 0x59402d, 1.2);
          solid(a0, y, -depth, a1, y + FLOOR, -depth + 0.4);
          const p = -depth * (0.55 - R() * 0.15); // side wall between flats, seen from both sides
          B.box('plaster', a0 - 0.08, y, -depth + 0.4, a0 + 0.08, y + FLOOR - 0.2 - R() * 0.8, p, shade(room, 0.9), { uv: 3 });
          if (R() < 0.6) B.box('wood', a0 + 0.4, y, -depth + 0.45, a0 + 1.35, y + 1.7, -depth + 0.95, 0x5a3f2c, { uv: 1.2 }); if (R() < 0.5) B.box('cloth', a1 - 1.4, y, -depth + 0.6, a1 - 0.2, y + 0.55, -depth + 2.4, 0xa49a88);
        }
      }
      // party wall towards a taller neighbour
      for (const [m, at] of [[b.cut[i + 1], a1], [b.cut[i - 1], a0]]) if (m > b.cut[i]) for (let f = b.cut[i] - 1; f < m - 1; f++) { const y = h + f * FLOOR; B.box('plaster', at - 0.06, y, -depth * 0.5, at + 0.06, y + FLOOR, -0.05, ROOMS[(i + f * 5) % 6], { uv: 3 }); }
    }
    const end = b.brick ? 'brick' : 'facade', dull = shade(b.color, 0.78);
    for (const s of 'NSEW') if (s !== F && s !== backSide) { // the two ends
      const near = world(-L / 2, 0), sidePos = side(b.r, s), isLeft = Math.hypot(near[0] - sidePos[0], near[1] - sidePos[2]) < depth * 0.6, i = isLeft ? 0 : n - 1, up = Math.max(b.cut[i], 1), rear = b.back[i];
      B.at(...sidePos); const D = depth, toBack = (isLeft ? -1 : 1); // the yard is on this side of the end wall
      flat(end, -D / 2, h, D / 2, h + (up - 1) * FLOOR, 0, dull, 2.1); for (let f = up - 1; f < rear - 1; f++) { const k = D * (0.75 - (f - up + 1) * 0.2), a = toBack > 0 ? D / 2 - k : -D / 2, y = h + f * FLOOR; B.box('brick', a, y, -0.35, a + k, y + FLOOR, 0, 0x8f8078, { uv: 2.4 }); ragged(a, a + k, y + FLOOR, 0, -0.35); }
    }
    B.home();
    for (let i = 0; i < 9; i++) { const [px, pz] = world(-L / 2 + R() * L, -1 - R() * 5), y = h + 0.6 + R() * 1.4; B.at(px, y, pz, R() * 6, (R() - 0.5) * 0.9).box('wood', -0.1, -0.1, -2.2, 0.1, 0.1, 2.2, 0x2f2620); } B.home();
  }

  // ---------- rubble, pavements and tracks ----------
  function rubble() {
    for (const [cx, cz, w, d, h] of mounds) {
      const n = Math.round(w * d * h * 3.2) + 24;
      for (let i = 0; i < n; i++) {
        const a = R() * 6.283, q = Math.sqrt(R()) * 1.15, x = cx + Math.cos(a) * w * q, z = cz + Math.sin(a) * d * q, s = 0.07 + R() * R() * 0.3, y = ground(x, z); if (buildings.some(({ r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3])) continue;
        B.at(x, y + s * 0.25, z, R() * 6, R() - 0.5, R() - 0.5); if (R() < 0.75) B.box('brick', -s, -s * 0.5, -s * 0.6, s, s * 0.5, s * 0.6, shade(0xd6bfb2, 0.7 + R() * 0.5), { uv: 1 }); else B.box('facade', -s * 1.5, -s * 0.4, -s, s * 1.5, s * 0.4, s, 0xb9ab97, { uv: 2 });
      }
      for (let i = 0; i < 5; i++) { const x = cx + (R() - 0.5) * w, z = cz + (R() - 0.5) * d; B.at(x, ground(x, z) + 0.3, z, R() * 6, (R() - 0.5) * 0.9).box('wood', -0.09, -0.09, -1.8, 0.09, 0.09, 1.8, shade(0x584433, 0.6 + R() * 0.6), { uv: 2 }); }
    }
    for (let i = 0; i < 520; i++) { const x = (R() - 0.5) * 118, z = -98 + R() * 196, s = 0.05 + R() * 0.12; if (buildings.some(({ r }) => x > r[0] - 0.2 && x < r[2] + 0.2 && z > r[1] - 0.2 && z < r[3] + 0.2)) continue; B.at(x, onTop(x, z) + s * 0.3, z, R() * 6, R()).box('brick', -s, -s * 0.5, -s * 0.6, s, s * 0.5, s * 0.6, shade(0xcdb6a8, 0.7 + R() * 0.5), { uv: 1 }); }
    B.home();
  }
  // The ground, or the pavement where there is one.
  const onTop = (x, z) => B.colliders.reduce((y, b) => (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y < y + 0.3 && b.max.y > y ? b.max.y : y), ground(x, z));
  function pavement(x0, z0, x1, z1) {
    B.box('slabs', x0, 0, z0, x1, 0.14, z1, 0xffffff, { uv: 6.5, skip: 'BNSEW' });
    for (const [a, b, c, d] of [[x0 - 0.16, z0 - 0.16, x1 + 0.16, z0], [x0 - 0.16, z1, x1 + 0.16, z1 + 0.16], [x0 - 0.16, z0, x0, z1], [x1, z0, x1 + 0.16, z1]]) B.box('granite', a, -0.1, b, c, 0.15, d, 0xc4beb1, { uv: 1.8, skip: 'B' });
    B.solid(x0 - 0.16, -0.5, z0 - 0.16, x1 + 0.16, 0.14, z1 + 0.16, 'stone');
  }
  function tracks() {
    for (const c of [-1.9, 1.9]) for (const s of [-0.76, 0.76]) for (let z = -76; z < 150; z += 1.25) {
      const x = c + s, a = ground(x, z) + 0.02, b = ground(x, z + 1.25) + 0.02; if (Math.abs(a - 0.02) > 0.3 && z < 60) continue;
      B.quad('metal', [[x - 0.035, a, z + 0], [x - 0.035, b, z + 1.25], [x + 0.035, b, z + 1.25], [x + 0.035, a, z]], [[0, 0], [0, 1], [0.1, 1], [0.1, 0]], 0xb9b4ac);
      B.quad('metal', [[x + 0.045, a - 0.008, z], [x + 0.045, b - 0.008, z + 1.25], [x + 0.095, b - 0.008, z + 1.25], [x + 0.095, a - 0.008, z]], [[0, 0], [0, 1], [0.1, 1], [0.1, 0]], 0x1b1917);
    }
    // span wires between the houses and the trolley wire below them, down in places
    const wire = (p, q, sag, seg = 6) => { for (let i = 0; i < seg; i++) { const f = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * sag * t * (1 - t), p[2] + (q[2] - p[2]) * t], a = f(i / seg), b = f((i + 1) / seg), up = (v) => [v[0], v[1] + 0.022, v[2]]; B.quad('metal', [a, b, up(b), up(a)], UV, 0x151515); B.quad('metal', [b, a, up(a), up(b)], UV, 0x151515); } };
    const zs = [27, 13, -17, -31]; for (const z of zs) wire([-11, 7.2, z], [11, 7.2, z], 0.7);
    for (const c of [-1.9, 1.9]) { wire([c, 6.5, 13], [c, 6.5, -17], 0.3, 8); wire([c, 6.5, -17], [c, 6.5, -31], 0.15); } wire([1.9, 6.5, 13], [3.1, 0.3, 24], 1.2, 9); wire([-1.9, 6.5, 13], [-1.9, 6.5, 27], 0.15); wire([-1.9, 6.5, -31], [-5, 0.2, -41], 0.8, 8);
  }

  // Red and cream Warsaw tram, 9.6 m long. o.over lays it on its side.
  function tram(x, z, ry, o = {}) {
    const y = ground(x, z), rz = o.over ? -1.5708 : o.tilt || 0, lift = o.over ? 1.1 : 0, red = o.burnt ? 0x54392b : 0x8e2b22, cream = o.burnt ? 0x5e5046 : 0xd2c39b, roof = o.burnt ? 0x4d4139 : 0x77736a, at = () => B.at(x, y + lift, z, ry, 0, rz), L = 4.8, W = 1.1; at();
    if (o.over) B.m.multiply(new B.THREE.Matrix4().makeTranslation(-0.0, -1.6, 0));
    for (const s of [-1, 1]) B.surface('enamel', [-L + 0.9, 0, L - 0.9].map((q) => [[s * (W - 0.12), 0.5, q], [s * (W - 0.05), 0.66, q], [s * (W - 0.008), 0.95, q], [s * W, 1.25, q], [s * W, 1.55, q]]), red, { from: [0, 1, 0] });
    B.box('paint', -W + 0.1, 0.5, -L + 0.9, W - 0.1, 0.56, L - 0.9, red).box('paint', -W, 2.5, -L + 0.9, W, 2.85, L - 0.9, cream).box('metal', -0.9, 0.35, -L + 0.3, 0.9, 0.55, L - 0.3, 0x22201d);
    // Roof: a low vault that comes down over both platforms, with a raised middle that lets air in
    const arch = (q, w, y0, h, n = 10) => Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * Math.PI, c = Math.cos(a); return [Math.sign(c) * Math.abs(c) ** 0.8 * w, y0 + Math.sin(a) ** 0.8 * h, q]; });
    B.surface('paint', [[-L - 0.14, 0.55, 2.8, 0.03], [-L - 0.08, 0.86, 2.82, 0.1], [-L + 0.12, 1.04, 2.84, 0.19], [-L + 0.6, 1.14, 2.84, 0.25], [L - 0.6, 1.14, 2.84, 0.25], [L - 0.12, 1.04, 2.84, 0.19], [L + 0.08, 0.86, 2.82, 0.1], [L + 0.14, 0.55, 2.8, 0.03]].map(([q, w, y0, h]) => arch(q, w, y0, h)), roof, { from: [0, 2, 0] });
    B.surface('paint', [[-L + 1.0, 0.5, 3.02, 0.02], [-L + 1.15, 0.62, 3.03, 0.2], [-L + 1.5, 0.66, 3.03, 0.27], [L - 1.5, 0.66, 3.03, 0.27], [L - 1.15, 0.62, 3.03, 0.2], [L - 1.0, 0.5, 3.02, 0.02]].map(([q, w, y0, h]) => arch(q, w, y0, h, 8)), shade(roof, 0.92), { from: [0, 2, 0] });
    B.box('paint', -W, 2.82, -L + 0.2, W, 2.845, L - 0.2, shade(cream, 0.7), { skip: 'T' });
    for (const s of [-1, 1]) {
      const n = 6; for (let i = 0; i <= n; i++) { const q = -L + 0.9 + (i * (2 * L - 1.8)) / n; B.box('paint', s * W - 0.05, 1.55, q - 0.07, s * W + 0.05, 2.5, q + 0.07, cream); }
      for (let i = 0; i < n; i++) { const q0 = -L + 0.97 + (i * (2 * L - 1.8)) / n, q1 = q0 + (2 * L - 1.8) / n - 0.14, whole = !o.burnt && R() < 0.35, clear = !o.burnt && !o.over && !o.tilt; const p = [[s * (W - 0.03), 1.55, q1], [s * (W - 0.03), 1.55, q0], [s * (W - 0.03), 2.5, q0], [s * (W - 0.03), 2.5, q1]]; if (s < 0) p.reverse(); if (clear) { B.m.multiply(new B.THREE.Matrix4().makeRotationY(s * 1.5708).setPosition(s * (W - 0.02), 0, (q0 + q1) / 2)); const u = (q1 - q0) / 2; B.pane(-u, 1.55, u, 2.22, 0, whole || Q() < 0.4); B.pane(-u, 2.26, u, 2.5, 0, Q() < 0.8); B.box('wood', -u, 2.21, -0.02, u, 2.27, 0.03, 0x8a6a42, { turn: true, uv: 1 }); at(); } else B.quad(whole ? 'glass' : 'cloth', p, UV, whole ? GLASS : 0x0b0a09); }
      for (let q = -L + 1.3; q < L - 1; q += 1.18) B.box('paint', s * (W + 0.012) - 0.012, 0.6, q - 0.025, s * (W + 0.012) + 0.012, 1.5, q + 0.025, shade(red, 0.85)); for (const [y, t, hex] of [[1.47, 0.08, cream], [0.78, 0.03, o.burnt ? 0x3a332c : 0xb99a55], [2.44, 0.05, shade(cream, 0.8)]]) B.box('paint', s * (W + 0.02) - 0.03, y, -L + 0.9, s * (W + 0.02) + 0.03, y + t, L - 0.9, hex);
      for (const e of [-L + 0.45, L - 0.45]) { B.box('wood', s * (W - 0.02) - 0.16, 0.3, e - 0.42, s * (W - 0.02) + 0.16, 0.34, e + 0.42, 0x4a3b2c); for (const g of [-0.36, 0.02]) B.cyl('metal', s * (W - 0.04), 0.7, e + Math.sign(e) * g, 0.018, 0.018, 1.7, 0xa08a55, { seg: 5, caps: false }); }
      // Rounded front: the dash plate bends round the driver, and so does the board above the windows
      const bow = (y0) => [-1, -0.94, -0.8, -0.5, 0, 0.5, 0.8, 0.94, 1].map((u) => [u * W * 0.98, y0, s * (L + 0.06 - 0.42 * Math.abs(u) ** 3.2)]);
      B.surface('enamel', [bow(0.52).map(([a, b, c]) => [a * 0.94, b, c - s * 0.05]), bow(0.7), bow(1.1), bow(1.46)], red, { from: [0, 1, s * (L - 1)] }).surface('enamel', [bow(1.46).map(([a, b, c]) => [a * 0.95, b, c - s * 0.05]), bow(1.1).map(([a, b, c]) => [a * 0.95, b, c - s * 0.05]), bow(0.6).map(([a, b, c]) => [a * 0.95, b, c - s * 0.05])], shade(cream, 0.7), { from: [0, 1, s * (L + 3)] });
      B.surface('enamel', [bow(1.44).map(([a, b, c]) => [a * 1.012, b, c + s * 0.012]), bow(1.5).map(([a, b, c]) => [a * 1.012, b, c + s * 0.012])], cream, { from: [0, 1.4, s * (L - 1)] }).surface('enamel', [bow(2.48), bow(2.84)], cream, { from: [0, 2.6, s * (L - 1)] }); for (const e of [-W + 0.02, -0.39, 0.31, W - 0.1]) { const d = s * (L + 0.02 - 0.42 * Math.abs((e + 0.04) / W) ** 3.2); B.box('paint', e, 1.45, d - 0.04, e + 0.08, 2.5, d + 0.04, cream); } if (!o.burnt) for (const [e, g] of [[-0.31, 0.31]]) B.quad('glass', s > 0 ? [[e, 1.5, L], [g, 1.5, L], [g, 2.48, L], [e, 2.48, L]] : [[g, 1.5, -L], [e, 1.5, -L], [e, 2.48, -L], [g, 2.48, -L]], UV, GLASS);
      B.box('metal', -W, 0.5, s * (L - 0.45) - 0.5, W, 0.58, s * (L - 0.45) + 0.5, 0x2c2925).cyl('metal', 0, 1.05, s > 0 ? L + 0.04 : -L - 0.12, 0.13, 0.13, 0.08, 0xb9b39a, { axis: 'z', seg: 12 });
      const v = board('9    OKĘCIE'), z1 = s * (L + 0.075), q = [[-0.7 * s, 2.55, z1], [0.7 * s, 2.55, z1], [0.7 * s, 2.82, z1], [-0.7 * s, 2.82, z1]]; if (!o.burnt) B.quad('boards', q, v);
      for (const e of [-1.35, 1.35]) B.cyl('metal', s * 0.76 - 0.05, 0.42, e, 0.42, 0.42, 0.1, 0x2d2a27, { axis: 'x', seg: 14 });
    }
    if (!o.over) { // benches, a floor, straps' rail inside, and the bow that took the current from the wire
      B.box('wood', -W + 0.05, 0.56, -L + 0.3, W - 0.05, 0.6, L - 0.3, 0x6b5138, { uv: 1.2, skip: 'B' }); for (const s of [-1, 1]) { B.box('wood', s * (W - 0.32) - 0.22, 0.98, -L + 1.2, s * (W - 0.32) + 0.22, 1.03, L - 1.2, o.burnt ? 0x1d1916 : 0x9a7446, { uv: 1.1, turn: true }).box('wood', s * (W - 0.1) - 0.03, 1.05, -L + 1.2, s * (W - 0.1) + 0.03, 1.5, L - 1.2, o.burnt ? 0x1d1916 : 0x9a7446, { uv: 1.1, turn: true }); B.cyl('metal', s * 0.45, 2.38, -L + 1, 0.015, 0.015, 2 * L - 2, 0xa08a55, { axis: 'z', seg: 5, caps: false }); }
      for (const s of [-1, 1]) { B.at(x, y + lift, z, ry, 0, rz); B.m.multiply(new B.THREE.Matrix4().makeRotationX(-0.35).setPosition(s * 0.62, 3.2, 0.4)); B.box('metal', -0.025, 0, -0.025, 0.025, 1.35, 0.025, 0x3a3b3a); } B.at(x, y + lift, z, ry, 0, rz); B.box('metal', -0.75, 4.44, -0.11, 0.75, 4.49, -0.05, 0x3a3b3a); at();
      for (const s of [-1, 1]) { B.cyl('metal', 0, 1.05, s > 0 ? L + 0.06 : -L - 0.16, 0.18, 0.16, 0.1, 0x2d2c29, { axis: 'z', seg: 12, caps: false, inside: true }); B.box('metal', -0.75, 0.28, s * (L + 0.12) - 0.04, 0.75, 0.42, s * (L + 0.12) + 0.04, 0x2c2925); B.box('metal', -0.12, 0.5, s * (L + 0.16) - 0.1, 0.12, 0.62, s * (L + 0.16) + 0.1, 0x2c2925); }
    }
    for (const q of [-2.4, 0, 2.4]) for (const g of [-0.16, 0.16]) B.cyl('metal', g, 3.26, q, 0.09, 0.07, 0.1, 0x57524a, { seg: 8 }); // roof ribs and vents
    for (const e of [-3.1, 0, 3.1]) B.box('metal', -0.62, 0.22, e - 0.5, 0.62, 0.5, e + 0.5, 0x383430); for (const x of [-0.8, 0.8]) B.box('metal', x - 0.05, 0.28, -L + 0.4, x + 0.05, 0.42, L - 0.4, 0x4a3c32); for (const e of [-1.35, 1.35]) B.cyl('metal', -0.8, 0.42, e, 0.07, 0.07, 1.6, 0x4a3c32, { axis: 'x', seg: 8 });
    B.home(); const turned = Math.abs(Math.sin(ry)) > 0.7, hx = turned ? L : o.over ? 1.6 : W, hz = turned ? (o.over ? 1.6 : W) : L; B.solid(x - hx, y, z - hz, x + hx, y + (o.over ? 2.2 : 3.1), z + hz, 'metal');
  }

  // A heap of whatever was at hand: paving stones, furniture, barrels and sacks. Runs along x.
  function barricade(x0, x1, z, deep = 1) {
    for (let x = x0; x < x1 - 0.4;) {
      const kind = R(), w = Math.min(x1 - x, 1 + R() * 0.9), m = x + w / 2, y = ground(m, z), h = 1 + R() * 0.25, wood = pick([0x5a4030, 0x6e5138, 0x4b3a30, 0x7d6549]);
      if (kind < 0.42) { for (let l = 0; l < 6; l++) for (let a = 0.12; a < w; a += 0.2) for (let d = -0.62 + l * 0.09; d < 0.62 - l * 0.09; d += 0.21) if (l === 5 || Math.abs(d) > 0.38 - l * 0.09 || a < 0.2 || a > w - 0.2) B.at(x + a + (R() - 0.5) * 0.05, y + 0.09 + l * 0.175, z + d * deep, R() * 3, (R() - 0.5) * 0.5).box('cobble', -0.1, -0.09, -0.1, 0.1, 0.09, 0.1, shade(0xf2ede2, 0.75 + R() * 0.5), { uv: 1.4, skip: 'B' }); }
      else if (kind < 0.6) { B.at(m, y, z, (R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.12).box('wood', -w / 2, 0, -0.4, w / 2, h, 0.4, wood, { uv: 1.3 }).box('wood', -w / 2 - 0.05, h, -0.45, w / 2 + 0.05, h + 0.06, 0.45, shade(wood, 1.2), { uv: 1.3 }); for (const q of [0.3, 0.62]) B.box('wood', -w / 2 + 0.08, h * q - 0.12, 0.4, w / 2 - 0.08, h * q + 0.12, 0.44, shade(wood, 1.25), { uv: 0.8 }); }
      else if (kind < 0.76) { for (const a of w > 1.4 ? [-0.38, 0.38] : [0]) B.at(m + a, y, z + (R() - 0.5) * 0.3).cyl('wood', 0, 0, 0, 0.3, 0.36, 0.5, 0x6b5139, { seg: 12, uv: 0.7 }).cyl('wood', 0, 0.5, 0, 0.36, 0.3, 0.5, 0x6b5139, { seg: 12, uv: 0.7 }).cyl('metal', 0, 0.3, 0, 0.352, 0.352, 0.06, IRON, { seg: 12, caps: false }).cyl('metal', 0, 0.68, 0, 0.352, 0.352, 0.06, IRON, { seg: 12, caps: false }); }
      else { for (let i = 0; i < 5; i++) B.at(m + (R() - 0.5) * 0.3, y + 0.12 + i * 0.2, z + (R() - 0.5) * 0.3, (R() - 0.5) * 0.5, (R() - 0.5) * 0.25, (R() - 0.5) * 0.2).box('wood', -w / 2 - 0.2, -0.07, -0.4, w / 2 + 0.2, 0.07, 0.4, shade(wood, 0.7 + R() * 0.6), { uv: 1.5, turn: true }); }
      if (R() < 0.4) B.at(m, y + 0.5, z - 0.7, (R() - 0.5) * 0.6, 0.5).box('wood', -0.42, -0.6, -0.03, 0.42, 1, 0.03, pick([0x8c8470, 0x5d6b5f, 0x6b4a36]), { uv: 1.2 });
      if (R() < 0.35) B.at(m, y + h, z, R() * 3, 1.1, R()).box('wood', -0.03, -0.1, -0.03, 0.03, 0.9, 0.03, BEAM).box('wood', 0.34, -0.1, -0.03, 0.4, 0.9, 0.03, BEAM).box('wood', -0.03, 0.35, -0.03, 0.4, 0.4, 0.4, BEAM);
      B.home(); B.solid(x, y - 0.2, z - 0.6 * deep, x + w, y + 1.08, z + 0.6 * deep, kind < 0.42 ? 'stone' : 'wood', true); x += w;
    }
  }

  // ---------- street furniture ----------
  function lamp(x, z, dir) {
    const y = ground(x, z); B.cyl('metal', x, y, z, 0.13, 0.1, 0.9, IRON, { seg: 10 }).cyl('metal', x, y + 0.9, z, 0.07, 0.045, 5.2, IRON, { seg: 8 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 3.1416, b = ((i + 1) / 8) * 3.1416, P = (t) => [x + dir * (0.55 - Math.cos(t) * 0.55), y + 6.1 + Math.sin(t) * 0.75, z], p = P(a), q = P(b); B.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z, 0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])).box('metal', -0.17, -0.025, -0.025, 0.17, 0.025, 0.025, IRON); } B.home();
    B.cyl('metal', x + dir * 1.1, y + 5.75, z, 0.24, 0.08, 0.35, IRON, { seg: 10 }).cyl('glass', x + dir * 1.1, y + 5.55, z, 0.12, 0.2, 0.2, GLASS, { seg: 10 }); B.solid(x - 0.13, y, z - 0.13, x + 0.13, y + 6, z + 0.13, 'metal');
  }
  function column(x, z) { // advertising column
    const y = ground(x, z), n = 12, r = 0.62; B.cyl('plaster', x, y, z, r + 0.08, r + 0.08, 0.4, 0x8f8878, { seg: 16 }).cyl('plaster', x, y + 0.4, z, r, r, 2.6, 0xb9b09c, { seg: 16 }).cyl('metal', x, y + 3, z, r + 0.16, r + 0.1, 0.18, 0x46524a, { seg: 16 }).cyl('metal', x, y + 3.18, z, r + 0.05, 0.06, 0.6, 0x46524a, { seg: 16 });
    for (let i = 0; i < 6; i++) { const u = poster(i % 4), y0 = y + (i % 2 ? 0.75 : 1.0); for (let k = 0; k < 2; k++) { const a = ((i * 2 + k) / n) * 6.283, b = ((i * 2 + k + 1) / n) * 6.283, R2 = r + 0.05, m = u[0][0] + k / 8; B.quad('posters', [[x + Math.sin(a) * R2, y0, z + Math.cos(a) * R2], [x + Math.sin(b) * R2, y0, z + Math.cos(b) * R2], [x + Math.sin(b) * R2, y0 + 1.5, z + Math.cos(b) * R2], [x + Math.sin(a) * R2, y0 + 1.5, z + Math.cos(a) * R2]], [[m, 0], [m + 0.125, 0], [m + 0.125, 1], [m, 1]], 0xd8d2c4); } }
    B.solid(x - 0.6, y, z - 0.6, x + 0.6, y + 3.2, z + 0.6, 'plaster');
  }
  function bench(x, z, ry) { const y = ground(x, z); B.at(x, y, z, ry); for (const q of [-0.18, 0, 0.18]) B.box('wood', -0.9, 0.44, q - 0.07, 0.9, 0.49, q + 0.07, 0x5f6b52, { turn: true }); for (const q of [0.62, 0.82]) B.box('wood', -0.9, q, -0.3, 0.9, q + 0.13, -0.26, 0x5f6b52, { turn: true }); for (const e of [-0.75, 0.7]) B.box('metal', e, 0, -0.28, e + 0.06, 0.95, -0.22, IRON).box('metal', e, 0, 0.16, e + 0.06, 0.44, 0.22, IRON); B.home(); const t = Math.abs(Math.sin(ry)) > 0.7; B.solid(x - (t ? 0.3 : 0.9), y, z - (t ? 0.9 : 0.3), x + (t ? 0.3 : 0.9), y + 0.95, z + (t ? 0.9 : 0.3), 'wood', true); }
  function stall(x, z, colour) { // market stall with an awning
    const y = ground(x, z); for (const [a, c] of [[-1.4, -0.9], [1.32, -0.9], [-1.4, 0.82], [1.32, 0.82]]) B.box('wood', x + a, y, z + c, x + a + 0.08, y + 2.3 + (c < 0 ? 0.35 : 0), z + c + 0.08, BEAM);
    B.box('wood', x - 1.4, y, z - 0.45, x + 1.4, y + 0.95, z + 0.45, BOARD, { uv: 1.4 }).box('wood', x - 1.5, y + 0.95, z - 0.6, x + 1.5, y + 1.02, z + 0.6, shade(BOARD, 1.2), { uv: 1.4 }); B.solid(x - 1.45, y - 0.2, z - 0.5, x + 1.45, y + 1.02, z + 0.5, 'wood', true);
    for (let i = 0; i < 6; i++) { const a = x - 1.6 + i * 0.533, q = [[a, y + 2.25, z + 1.15], [a + 0.533, y + 2.25, z + 1.15], [a + 0.533, y + 2.75, z - 1], [a, y + 2.75, z - 1]], c = i % 2 ? 0xc6bda6 : colour; if (R() < 0.12) continue; B.quad('cloth', q, UV, c); B.quad('cloth', [q[1], q[0], q[3], q[2]], UV, shade(c, 0.7)); }
    for (let i = 0; i < 4; i++) { const a = x - 1.1 + i * 0.7, col = pick([0x9b4a2c, 0x7d8c45, 0xb48a3c, 0x8c3b34]); B.box('wood', a - 0.26, y + 1.02, z - 0.3, a + 0.26, y + 1.2, z + 0.3, 0x937650, { uv: 1 }); if (R() < 0.7) for (let k = 0; k < 6; k++) B.box('cloth', a - 0.2 + (k % 3) * 0.14, y + 1.2, z - 0.18 + (k > 2 ? 0.2 : 0), a - 0.09 + (k % 3) * 0.14, y + 1.3, z - 0.06 + (k > 2 ? 0.2 : 0), col); }
  }
  function yardWall(x0, x1, z, gate) { // brick wall between two houses with a carriage gate
    for (const [a, c] of [[x0, gate - 1.6], [gate + 1.6, x1]]) { B.box('brick', a, 0, z - 0.2, c, 2.7, z + 0.2, 0xcdb9ae, { uv: 2, shade: 0.7, skip: 'B' }).box('granite', a, 2.7, z - 0.28, c, 2.82, z + 0.28, STONE, { uv: 2 }); B.solid(a, 0, z - 0.2, c, 2.8, z + 0.2, 'brick'); }
    for (const x of [gate - 1.6, gate + 1.6]) B.box('brick', x - 0.32, 0, z - 0.32, x + 0.32, 3.2, z + 0.32, 0xe0d0c5, { uv: 2, skip: 'B' }).box('granite', x - 0.4, 3.2, z - 0.4, x + 0.4, 3.4, z + 0.4, STONE);
  }
  function shelter(x, z) { // cellar door with the shelter sign, set in the wall at |x| = 38
    const s = x > 0 ? 1 : -1, w = s * 38; B.at(w - s * 0.02, 0, z, -s * Math.PI / 2); flat('cloth', -0.7, 0, 0.7, 1.95, 0.06, 0x040303); B.box('granite', -0.95, 0, 0, -0.7, 2.15, 0.25, STONE).box('granite', 0.7, 0, 0, 0.95, 2.15, 0.25, STONE).box('granite', -0.95, 1.95, 0, 0.95, 2.2, 0.3, STONE); B.box('wood', -1.5, 0.05, 0.05, -0.75, 1.9, 0.11, 0x54463a, { uv: 1 });
    pictureQuad('boards', -1.1, 2.3, 1.1, 2.62, 0.06, board('SCHRON')); B.home();
  }

  // ---------- everyday things left in the streets ----------
  // A small saloon car of the thirties. o.burnt leaves the shell.
  // A small saloon of the thirties, much like the Polish Fiat 508 that most Warsaw taxis were. Its nose points to -z.
  function car(x, z, ry, o = {}) {
    const y = ground(x, z), burnt = o.burnt, col = burnt ? 0x4a352a : o.color || 0x2c3a35, dark = burnt ? 0x211b18 : 0x141414, trim = burnt ? 0x3a302a : 0xa9aaa4, skin = 'enamel', gh = burnt ? 0x0c0a09 : GLASS, glass = burnt ? 'cloth' : 'glass';
    B.at(x, y - (burnt ? 0.13 : 0), z, ry); const both = (row) => [...row, ...row.slice(0, -1).reverse().map(([a, b, c]) => [-a, b, c])];
    // Cabin: [z, half width, waist, edge of the roof, top]
    const cabin = [[-0.64, 0.5, 0.97, 1, 1.02], [-0.6, 0.55, 0.98, 1.04, 1.07], [-0.44, 0.61, 1, 1.39, 1.45], [-0.32, 0.635, 1, 1.46, 1.535], [0.1, 0.655, 1, 1.48, 1.565], [0.6, 0.655, 1, 1.47, 1.56], [1, 0.635, 0.99, 1.42, 1.51], [1.24, 0.61, 0.98, 1.32, 1.41], [1.42, 0.58, 0.96, 1.16, 1.24], [1.58, 0.54, 0.92, 1.0, 1.05], [1.7, 0.5, 0.78, 0.84, 0.87], [1.76, 0.47, 0.6, 0.62, 0.64]];
    const flank = (w, waist, edge, k) => w * (0.985 - 0.115 * Math.min(1, (edge - waist) / 0.45) * k);
    B.surface(skin, cabin.map(([d, w, waist, edge, top]) => both([[w * 0.95, 0.33, d], [w * 0.995, 0.5, d], [w, 0.74, d], [w * 0.985, waist, d], [flank(w, waist, edge, 0.5), (waist + edge) / 2, d], [flank(w, waist, edge, 1), edge, d], [w * 0.76, edge + (top - edge) * 0.55, d], [w * 0.42, top - 0.012, d], [0, top, d]])), col, { from: [0, 0.8, 0.4] });
    // Bonnet, rounded over the engine
    B.surface(skin, [[-1.64, 0.27, 0.95], [-1.58, 0.29, 0.98], [-1.2, 0.36, 1], [-0.85, 0.44, 1.02], [-0.6, 0.53, 1.03]].map(([d, w, top]) => both([[w * 0.98, 0.4, d], [w, 0.62, d], [w * 0.97, top - 0.15, d], [w * 0.84, top - 0.05, d], [w * 0.5, top - 0.01, d], [0, top, d]])), col, { from: [0, 0.6, -1] });
    // Wings that run down to the running boards
    for (const s of [-1, 1]) {
      const ROUND = [[0.44, -0.02], [0.52, 0.02], [0.62, 0.028], [0.71, 0.008], [0.755, -0.04], [0.76, -0.1]];
      for (const [mid, path] of [[-1.25, [[-1.7, 0.4], [-1.655, 0.56], [-1.53, 0.675], [-1.34, 0.725], [-1.14, 0.7], [-0.96, 0.595], [-0.8, 0.45], [-0.64, 0.365], [-0.5, 0.345]]], [1.2, [[0.66, 0.345], [0.78, 0.4], [0.88, 0.54], [1.0, 0.66], [1.16, 0.72], [1.34, 0.7], [1.52, 0.6], [1.66, 0.45], [1.74, 0.34]]]]) {
        B.surface(skin, path.map(([d, h]) => { const out = Math.atan2(h - 0.25, d - mid); return ROUND.map(([u, k]) => [s * u, h + k * Math.max(0.35, Math.sin(out)), d + k * Math.cos(out)]); }), shade(col, 0.72), { from: [s * 0.6, 0.3, mid] });
      }
      B.box('metal', s > 0 ? 0.6 : -0.76, 0.3, -0.56, s > 0 ? 0.76 : -0.6, 0.345, 0.72, dark);
      for (const e of [-1.25, 1.2]) { // tyre with rounded shoulders, pressed steel disc, chromed cap
        const at = s * 0.62, r = burnt ? 0.24 : 0.305; for (const [a, l, r0, r1] of [[-0.065, 0.03, r - 0.04, r], [-0.035, 0.07, r, r], [0.035, 0.03, r, r - 0.04]]) B.cyl('metal', at + a, 0.305, e, r0, r1, l, dark, { axis: 'x', seg: 16, caps: a !== -0.035 });
        B.cyl(skin, at + (s > 0 ? 0.045 : -0.075), 0.305, e, s > 0 ? 0.19 : 0.17, s > 0 ? 0.17 : 0.19, 0.03, burnt ? 0x4a352a : 0xb5ab92, { axis: 'x', seg: 14 }).cyl('metal', at + (s > 0 ? 0.075 : -0.1), 0.305, e, s > 0 ? 0.06 : 0.03, s > 0 ? 0.03 : 0.06, 0.025, trim, { axis: 'x', seg: 10 });
      }
      // Side windows in dark rubber, door seams, handles and the slits in the bonnet
      const side = (a, e, y0, y1, off, mat, hex) => { const X = (v) => s * (0.652 * (0.985 - 0.115 * ((v - 1) / 0.47)) + off), q = s > 0 ? [[X(y0), y0, e], [X(y0), y0, a], [X(y1), y1, a], [X(y1), y1, e]] : [[X(y0), y0, a], [X(y0), y0, e], [X(y1), y1, e], [X(y1), y1, a]]; B.quad(mat, q, UV, hex); };
      for (const [a, e] of [[-0.33, 0.24], [0.33, 0.9]]) { side(a - 0.025, e + 0.025, 1.035, 1.425, 0.008, 'metal', dark); side(a, e, 1.06, 1.4, 0.013, glass, gh); }
      for (const d of [-0.4, 0.285, 0.95]) side(d - 0.006, d + 0.006, 0.45, 1.0, 0.012, 'metal', 0x0c0c0c); for (const d of [0.16, 0.86]) B.box('metal', s > 0 ? 0.655 : -0.69, 0.93, d - 0.06, s > 0 ? 0.69 : -0.655, 0.95, d + 0.05, trim);
      for (let k = 0; k < 9; k++) { const d = -1.36 + k * 0.07, w = 0.302 + (d + 1.6) * 0.165; B.box('metal', s > 0 ? w : -w - 0.012, 0.62, d, s > 0 ? w + 0.012 : -w, 0.8, d + 0.018, 0x0e0e0e); }
      B.cyl('metal', s * 0.46, 0.86, -1.52, 0.1, 0.045, 0.16, trim, { axis: 'z', seg: 12, caps: false }).cyl('metal', s * 0.46, 0.86, -1.535, 0.09, 0.1, 0.015, burnt ? 0x15110f : 0xe9e6da, { axis: 'z', seg: 12 }); B.box('metal', s * 0.46 - 0.015, 0.66, -1.47, s * 0.46 + 0.015, 0.78, -1.44, dark); // headlamps
    }
    // Windscreen in two halves, small rear window
    const flat2 = (w0, y0, d0, w1, y1, d1, mat, hex) => B.quad(mat, d0 < 0 ? [[w0, y0, d0], [-w0, y0, d0], [-w1, y1, d1], [w1, y1, d1]] : [[-w0, y0, d0], [w0, y0, d0], [w1, y1, d1], [-w1, y1, d1]], UV, hex);
    flat2(0.5, 1.07, -0.62, 0.47, 1.4, -0.462, 'metal', dark); flat2(0.475, 1.09, -0.62, 0.45, 1.38, -0.48, glass, gh); B.quad('metal', [[0.012, 1.08, -0.63], [-0.012, 1.08, -0.63], [-0.012, 1.4, -0.478], [0.012, 1.4, -0.478]], UV, dark); flat2(0.27, 1.16, 1.455, 0.23, 1.33, 1.34, glass, gh);
    // Radiator, bumpers, number plates, spare wheel
    B.box('metal', -0.27, 0.4, -1.72, 0.27, 0.97, -1.63, trim).box('metal', -0.225, 0.45, -1.73, 0.225, 0.92, -1.72, 0x0b0b0b); for (let k = -4; k < 5; k++) B.box('metal', k * 0.048 - 0.007, 0.45, -1.74, k * 0.048 + 0.007, 0.92, -1.725, trim); B.cyl('metal', 0, 0.97, -1.68, 0.03, 0.02, 0.05, trim, { seg: 8 });
    for (const d of [-1.9, 1.86]) { B.box('metal', -0.7, 0.36, d, 0.7, 0.43, d + 0.035, trim); for (const u of [-0.32, 0.32]) B.box('metal', u - 0.02, 0.37, Math.min(d, Math.sign(d) * 1.6), u + 0.02, 0.41, Math.max(d, Math.sign(d) * 1.6), dark); }
    B.box('cloth', -0.2, 0.44, -1.905, 0.2, 0.54, -1.9, burnt ? 0x2a2522 : 0xd9d6ca).box('cloth', 0.2, 0.62, 1.79, 0.5, 0.71, 1.8, burnt ? 0x2a2522 : 0xd9d6ca); if (!burnt) B.cyl('metal', -0.08, 0.72, 1.74, 0.27, 0.27, 0.12, dark, { axis: 'z', seg: 16 }).cyl(skin, -0.08, 0.72, 1.86, 0.17, 0.14, 0.015, 0xb5ab92, { axis: 'z', seg: 14 });
    B.home();
    const t = Math.abs(Math.sin(ry)) > 0.7, hx = t ? 1.85 : 0.72, hz = t ? 0.72 : 1.85; B.solid(x - hx, y - 0.2, z - hz, x + hx, y + 1.02, z + hz, 'metal', true); B.solid(x - hx * (t ? 0.55 : 0.85), y + 1.02, z - hz * (t ? 0.85 : 0.55), x + hx * (t ? 0.55 : 0.85), y + 1.52, z + hz * (t ? 0.85 : 0.55), 'metal');
  }
  function kiosk(x, z) { // eight-sided newspaper kiosk
    const y = ground(x, z), P = (i, r, h) => { const a = ((i + 0.5) / 8) * 6.283; return [x + Math.sin(a) * r, y + h, z + Math.cos(a) * r]; };
    for (let i = 0; i < 8; i++) { const j = i + 1, q = (mat, r, a, c, hex, uv = UV) => B.quad(mat, [P(i, r, a), P(j, r, a), P(j, r, c), P(i, r, c)], uv, hex); q('wood', 1.05, 0, 1.05, 0x3f5546); q(i % 2 ? 'glass' : 'cloth', 1.0, 1.05, 2.05, i % 2 ? GLASS : 0x15120f); q('wood', 1.08, 2.05, 2.45, 0x4b6452); B.quad('metal', [P(i, 1.45, 2.42), P(j, 1.45, 2.42), P(j, 0.12, 3.15), P(i, 0.12, 3.15)], UV, 0x4a4f4a); B.quad('metal', [P(j, 1.45, 2.42), P(i, 1.45, 2.42), P(i, 1, 2.42), P(j, 1, 2.42)], UV, 0x2c2f2c); if (!(i % 2)) q('boards', 1.1, 2.12, 2.36, 0xffffff, board('GAZETY  PAPIEROSY')); else q('posters', 1.07, 0.1, 1, 0xd8d2c4, poster((i >> 1) % 4)); }
    B.solid(x - 1, y - 0.2, z - 1, x + 1, y + 2.6, z + 1, 'wood');
  }
  function laundry(x0, x1, z, y) { // a line across a yard
    const f = (t) => [x0 + (x1 - x0) * t, y - 1.2 * t * (1 - t), z]; for (let i = 0; i < 8; i++) { const a = f(i / 8), c = f((i + 1) / 8), up = (v) => [v[0], v[1] + 0.02, v[2]]; B.quad('cloth', [a, c, up(c), up(a)], UV, 0x4a463f); B.quad('cloth', [c, a, up(a), up(c)], UV, 0x4a463f); }
    for (let t = 0.08 + R() * 0.05; t < 0.92;) { const w = 0.05 + R() * 0.06, hgt = 0.6 + R() * 0.9, a = f(t), c = f(t + w), col = pick([0xd8d3c6, 0xcfc8b8, 0x9fb0bd, 0xb98f86, 0xc9bb8e, 0x8a94a0]), s = (R() - 0.5) * 0.3, q = [[a[0], a[1] - hgt, z + s], [c[0], c[1] - hgt, z + s * 0.6], c, a]; B.quad('cloth', q, UV, col); B.quad('cloth', [q[1], q[0], q[3], q[2]], UV, shade(col, 0.8)); t += w + 0.015 + (R() < 0.25 ? 0.08 : 0); }
  }
  // Large letters painted on a blank wall. s is the side of rectangle r.
  function painted(r, s, y, w, text, hex = 0xd8cfbb) { B.at(...side(r, s)); pictureQuad('boards', -w / 2, y, w / 2, y + w / 8, 0.03, board(text), hex); B.home(); }
  function advert(r, s, y, w, i) { B.at(...side(r, s)); pictureQuad('mural', -w / 2, y, w / 2, y + w, 0.03, [[i / 3, 0], [(i + 1) / 3, 0], [(i + 1) / 3, 1], [i / 3, 1]], 0xd8d0c0); B.home(); }
  function hall([x0, z0, x1, z1]) { // open market hall: posts under a tiled roof
    const nx = 3, nz = 3, hgt = 3.5; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (i === 1 && j === 1) continue; const x = x0 + 0.3 + (i * (x1 - x0 - 0.6)) / (nx - 1), z = z0 + 0.3 + (j * (z1 - z0 - 0.6)) / (nz - 1); B.box('granite', x - 0.24, -0.1, z - 0.24, x + 0.24, 0.5, z + 0.24, STONE, { uv: 1.5, skip: 'B' }).box('wood', x - 0.14, 0.5, z - 0.14, x + 0.14, hgt, z + 0.14, 0x4f3f30, { uv: 1.6 }); B.solid(x - 0.22, -0.2, z - 0.22, x + 0.22, hgt, z + 0.22, 'wood'); }
    for (const z of [z0 + 0.3, (z0 + z1) / 2, z1 - 0.3]) B.box('wood', x0, hgt - 0.28, z - 0.12, x1, hgt, z + 0.12, 0x46372a, { uv: 2 }); for (let x = x0 + 0.3; x <= x1; x += (x1 - x0 - 0.6) / 4) B.box('wood', x - 0.1, hgt - 0.2, z0, x + 0.1, hgt, z1, 0x46372a, { uv: 2 });
    const o = 0.9, m = (x0 + x1) / 2, rise = 2.7, y = hgt, L = (z1 - z0) / 5; for (const k of [1, -1]) { const e = k > 0 ? x1 + o : x0 - o, q = [[e, y - 0.3, z1 + o], [e, y - 0.3, z0 - o], [m, y + rise, z0 - o], [m, y + rise, z1 + o]], u = [[0, 0], [L, 0], [L, 1.6], [0, 1.6]]; if (k < 0) q.reverse(), u.reverse(); B.quad('tile', q, u, 0xcdb9ad); B.quad('wood', [...q].reverse(), [...u].reverse(), 0x6a5745); }
    for (const [z, f] of [[z1 + 0.2, 1], [z0 - 0.2, -1]]) { const q = [[x0 - 0.2, y, z], [x1 + 0.2, y, z], [m, y + rise - 0.2, z]]; for (const back of [0, 1]) B.quad('wood', (f > 0) === !back ? q : [q[1], q[0], q[2]], [[0, 0], [5, 0], [2.5, 2]], back ? 0x55463a : 0x7d6a55, 1, true); }
    B.at((x0 + x1) / 2, 0, z0 - 0.24, Math.PI); pictureQuad('boards', -2, y + 0.35, 2, y + 0.85, 0.02, board('ZIELENIAK')); B.home();
    B.solid(x0 - o, y - 0.05, z0 - o, x1 + o, y + 0.3, z1 + o, 'wood');
  }

  // St James's Church: brick, with a broad unfinished tower, as it stood in 1939.
  function church() {
    const wall2 = (x0, z0, x1, z1, y0, y1) => { B.box('brick', x0, y0, z0, x1, y1, z1, 0xd8bfb2, { uv: 2.4, skip: 'B', shade: y0 ? 1 : 0.75 }); B.solid(x0, y0, z0, x1, y1, z1, 'brick'); };
    wall2(-11.5, -104, 11.5, -85, 0, 13); wall2(-5.2, -93, 5.2, -83.2, 0, 31); wall2(-8, -90, -5.2, -84, 0, 19); wall2(5.2, -90, 8, -84, 0, 19);
    for (const [y, o] of [[8.5, 0.18], [17, 0.15], [25, 0.15], [30.4, 0.35]]) B.box('granite', -5.2 - o, y, -93 - o, 5.2 + o, y + 0.35, -83.2 + o, 0xb9ae9d, { uv: 2.4 });
    for (const s of [-1, 1]) for (const x of [4.4]) B.box('brick', s * x - 0.79, 0, -83.3, s * x + 0.79, 24, -82.7, 0xcfb4a6, { uv: 2.4, skip: 'BN' });
    const arch = (c, y, w, h2, z, mat, hex, d = 0.05) => { const r = w / 2, n = 10; B.quad(mat, [[c - r, y, z + d], [c + r, y, z + d], [c + r, y + h2 - r, z + d], [c - r, y + h2 - r, z + d]], UV, hex); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI; B.quad(mat, [[c, y + h2 - r, z + d], [c + Math.cos(a) * r, y + h2 - r + Math.sin(a) * r, z + d], [c + Math.cos(b) * r, y + h2 - r + Math.sin(b) * r, z + d]], [[0.5, 0], [1, 0], [0, 1]], hex, 1, true); } };
    const z = -83.2; arch(0, 0, 4.8, 6.6, z, 'granite', 0xb9ae9d, 0.02); arch(0, 0, 3.9, 6, z, 'brick', 0x8d6f62, 0.04); arch(0, 0, 3, 5.2, z, 'wood', 0x3f2c20, 0.06); B.box('metal', -0.04, 0, z + 0.05, 0.04, 4.6, z + 0.1, 0x191613);
    for (const x of [-2.6, 0, 2.6]) { arch(x, 10, 1.5, 5.6, z, 'granite', 0xb9ae9d, 0.02); arch(x, 10.2, 1.1, 5.1, z, 'cloth', 0x0e0c0b, 0.04); arch(x, 19, 1.5, 4.8, z, 'granite', 0xb9ae9d, 0.02); arch(x, 19.2, 1.1, 4.3, z, 'cloth', 0x0a0908, 0.04); }
    for (const x of [-9.8, 9.8]) arch(x, 3, 1.4, 6, -85, 'glass', GLASS, 0.03);
    // Raised stone round every arch, with bars in the windows
    const hood = (c, y, w, h2, zz, wide, deep, hex) => { const r = w / 2 + wide / 2, n = 9, top = y + h2 - w / 2; for (const s of [-1, 1]) B.box('granite', c + s * r - wide / 2, y, zz, c + s * r + wide / 2, top, zz + deep, hex, { uv: 1.6, skip: 'NB' }); for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI, l = (r * Math.PI) / n / 2 + 0.03; B.at(c + Math.cos(a) * r, top + Math.sin(a) * r, zz, 0, 0, a - Math.PI / 2).box('granite', -l, -wide / 2, 0, l, wide / 2, deep * (i === 4 ? 1.35 : 1), i % 2 ? hex : shade(hex, 0.9), { uv: 1.6, skip: 'N' }); } B.home(); };
    for (const x of [-2.6, 0, 2.6]) for (const [y, h2] of [[10.2, 5.1], [19.2, 4.3]]) { hood(x, y, 1.1, h2, z, 0.24, 0.24, 0xb9ae9d); B.box('granite', x - 0.85, y - 0.25, z, x + 0.85, y, z + 0.36, 0xb9ae9d, { uv: 2, skip: 'N' }); B.box('metal', x - 0.03, y, z + 0.05, x + 0.03, y + h2 - 0.05, z + 0.09, 0x2d2a26); for (let q = y + 0.8; q < y + h2 - 0.6; q += 0.8) y < 15 ? B.box('metal', x - 0.52, q, z + 0.05, x + 0.52, q + 0.04, z + 0.08, 0x2d2a26) : B.box('wood', x - 0.53, q - 0.35, z + 0.06, x + 0.53, q + 0.1, z + 0.14, 0x4a4036); }
    for (const x of [-9.8, 9.8]) { hood(x, 3, 1.4, 6, -85, 0.26, 0.24, 0xb9ae9d); B.box('granite', x - 1, 2.72, -85, x + 1, 3, -84.62, 0xb9ae9d, { uv: 2, skip: 'N' }); B.box('metal', x - 0.03, 3, -84.96, x + 0.03, 8.9, -84.92, 0x2d2a26); for (let q = 3.8; q < 8.4; q += 0.8) B.box('metal', x - 0.68, q, -84.96, x + 0.68, q + 0.04, -84.93, 0x2d2a26); }
    hood(0, 0, 3, 5.2, z, 0.34, 0.3, 0xc4b9a6); hood(0, 0, 3.75, 5.6, z, 0.34, 0.55, 0xb3a895); for (const x of [-1.1, -0.42, 0.25, 0.93]) for (const y of [0.4, 1.7, 3]) B.box('wood', x, y, z + 0.06, x + 0.45, y + 1.05, z + 0.11, 0x4c3626, { uv: 1.2, skip: 'N' });
    // Small brick brackets under the bands, stepped buttresses with stone caps, corner turrets and a copper spire
    for (const [y, w] of [[8.5, 3.4], [17, 5.3], [25, 5.3], [30.4, 5.4]]) for (let x = -w + 0.25; x < w; x += 0.62) B.box('brick', x - 0.14, y - 0.55, z, x + 0.14, y, z + 0.2, 0xc3a698, { uv: 2.4, skip: 'NT' });
    for (const s of [-1, 1]) {
      for (const [x, y1, y2] of [[7.6, 8, 14], [11.2, 6, 10.5]]) { const zz = x > 9 ? -85 : -84; B.box('brick', s * x - 0.5, 0, zz, s * x + 0.5, y1, zz + 0.95, 0xcfb4a6, { uv: 2.4, skip: 'NB', shade: 0.75 }).box('granite', s * x - 0.57, y1, zz, s * x + 0.57, y1 + 0.18, zz + 1.02, 0xb9ae9d, { uv: 2, skip: 'N' }).box('brick', s * x - 0.42, y1 + 0.18, zz, s * x + 0.42, y2, zz + 0.5, 0xcfb4a6, { uv: 2.4, skip: 'N' }).box('granite', s * x - 0.5, y2, zz, s * x + 0.5, y2 + 0.18, zz + 0.58, 0xb9ae9d, { uv: 2, skip: 'N' }); B.solid(s * x - 0.5, 0, zz, s * x + 0.5, y1, zz + 0.95, 'brick'); }
      for (let i = 0; i < 6; i++) { const x = s * (8.3 + i * 0.55), y = 12.7 + (11.5 - Math.abs(x)) * 0.6; B.box('brick', x - 0.13, y - 0.75, -85, x + 0.13, y - 0.1, -84.82, 0xc3a698, { uv: 2.4, skip: 'N' }); }
      B.box('granite', s * 6.6 - 1.6, 19, -90.2, s * 6.6 + 1.6, 19.3, -83.8, 0xb9ae9d, { uv: 2.4 }); { const cx = s * 6.6, e = 1.6, a = [cx, 22.6, -87], c = [[cx - e, 19.3, -83.9], [cx + e, 19.3, -83.9], [cx + e, 19.3, -90.1], [cx - e, 19.3, -90.1]]; for (let i = 0; i < 4; i++) B.quad('metal', [c[i], c[(i + 1) % 4], a], [[0, 0], [2, 0], [1, 2]], 0x5f7d70, 1, true); }
      for (const q of [-83.6, -92.6]) { B.box('brick', s * 4.9 - 0.55, 30.7, q - 0.55, s * 4.9 + 0.55, 33, q + 0.55, 0xcfb4a6, { uv: 2.4, skip: 'B' }); const cx = s * 4.9, e = 0.65, a = [cx, 35.2, q], c = [[cx - e, 33, q + e], [cx + e, 33, q + e], [cx + e, 33, q - e], [cx - e, 33, q - e]]; for (let i = 0; i < 4; i++) B.quad('metal', [c[i], c[(i + 1) % 4], a], [[0, 0], [1, 0], [0.5, 1]], 0x5f7d70, 1, true); }
    }
    { const n = 8, ring = (rr, y) => Array.from({ length: n }, (_, i) => [Math.sin(((i + 0.5) / n) * 6.2832) * rr, y, -88 + Math.cos(((i + 0.5) / n) * 6.2832) * rr]), a = ring(5, 30.8), b = ring(3.1, 34.5), c = ring(0.12, 47); for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.quad('metal', [a[i], a[j], b[j], b[i]], UV, 0x587668); B.quad('metal', [b[i], b[j], c[j], c[i]], [[0, 0], [1, 0], [0.6, 4], [0.4, 4]], 0x628274); } }
    B.box('metal', -0.09, 46.5, -88.1, 0.09, 50, -87.9, 0x2a2825).box('metal', -0.9, 48.4, -88.1, 0.9, 48.6, -87.9, 0x2a2825);
    B.quad('tile', [[-12, 12.6, -84.7], [0, 20, -84.7], [0, 20, -104], [-12, 12.6, -104]].reverse(), [[0, 0], [5, 0], [5, 5], [0, 5]], 0x9a8d86); B.quad('tile', [[12, 12.6, -84.7], [0, 20, -84.7], [0, 20, -104], [12, 12.6, -104]], [[0, 0], [5, 0], [5, 5], [0, 5]], 0x9a8d86); B.quad('brick', [[-11.5, 13, -85], [11.5, 13, -85], [0, 20, -85]], [[0, 0], [9, 0], [4.5, 3]], 0xd8bfb2, 1, true);
    for (let i = 0; i < 4; i++) { const o = 3 - i * 0.6; B.box('granite', -3 - o * 0.5, 0, -83.2, 3 + o * 0.5, 0.15 * (i + 1), -83 + o, 0xb3aa9b, { uv: 2, skip: 'B' }); B.solid(-3 - o * 0.5, -0.2, -83.2, 3 + o * 0.5, 0.15 * (i + 1), -83 + o, 'stone'); }
  }

  // ---------- put it together ----------
  for (const b of buildings) b.church ? church() : tenement(b);
  for (const s of [-1, 1]) {
    const P = (a, b, c, d) => (s > 0 ? pavement(a, b, c, d) : pavement(-c, b, -a, d));
    P(7.6, 0, 11, 31.5); P(7.6, -40.5, 11, -13); P(11.2, 30, 50, 32); P(11.2, -14, 50, -12.2); P(11.2, -1.8, 50, 0); P(50, 0, 51.6, 30); P(50, -40, 51.6, -14); P(58.6, -100, 60, 31); P(36, -78, 38, -45); P(50, -78, 51.6, -45); P(27, -84, 50, -82.2);
    P(7.6, 49, 11, 75); P(7.6, 85, 11, 132); P(11.2, 47.4, s > 0 ? 50 : 23, 49); P(11.2, 75, s > 0 ? 50 : 23, 76.2); P(11.2, 83.8, 50, 85); if (s > 0) P(50, 49, 51.6, 75); P(50, 85, 51.6, 132); P(58.6, 47, 60, 132);
    for (const z of [26, 10, -17, -36]) lamp(s * 8.1, z, -s); for (const z of [-48, -74]) lamp(s * 34, z, -s); for (const z of [20, -25, -60, 56, 90, 112]) lamp(s * 58.9, z, -s); for (const z of [53, 73, 89, 108, 124]) lamp(s * 8.1, z, -s);
    yardWall(s > 0 ? 23 : -38, s > 0 ? 38 : -23, -0.4, s * 32.5); yardWall(s > 0 ? 23 : -38, s > 0 ? 38 : -23, -39.6, s * 28.5); bench(s * 9, -60, s * Math.PI / 2); bench(s * 9, -70, s * Math.PI / 2); bench(s * 20, -47.2, Math.PI);
  }
  yardWall(23, 38, 74.7, 30.5); lamp(-26.5, 56, -1); lamp(-48.5, 58, 1);
  // Where the ground cover ends, a flat layer of paving stones carries the streets on.
  B.box('cobble', -74, -0.1, 99.6, 74, 0.012, 146, 0xa39a8e, { uv: 2.4, skip: 'BNSEW' });
  hall([-38, 53, -27, 63]);
  for (const [x, z, ry, o] of [[-52.6, 62, 0.04, { color: 0x3b2a26 }], [52.9, 65, 3.1, { color: 0x3c4a55 }], [-6.3, 70, 0.1, { burnt: true }], [27, 78, 1.62, { burnt: true }], [-36, 82, 1.5, { color: 0x55503f }], [6.4, 23, 0.06, { burnt: true }], [52.8, -19, 0, { color: 0x2c3a35 }], [-52.8, 21, 3.16, { color: 0x44302b }], [-33.6, -50, 0.05, { color: 0x27303a }], [44, -10.2, 1.55, { burnt: true }], [-57.3, -54, 0.03, { color: 0x4d4a41 }]]) car(x, z, ry, o);
  for (const [x, z] of [[-26, 50.6], [26.5, -44], [-52.8, -38]]) kiosk(x, z);
  for (const [a, c, z, y] of [[23, 38, 5, 6.2], [-38, -23, 8, 6.6], [23, 38, -33, 6.4], [-38, -23, -30, 5.8], [23, 38, 66, 6.3], [23, 38, 97, 6]]) laundry(a, c, z, y);
  painted([38, 49, 50, 62], 'S', 12.4, 9, 'WĘGIEL  DRZEWO'); advert([-23, 15, -11, 30], 'S', 5, 8, 0); advert([11, 49, 23, 62], 'N', 3.3, 4, 1); advert([38, -78, 50, -61], 'N', 6.4, 7, 2);
  tracks(); rubble();
  barricade(-7.8, -3.2, 46.2); barricade(-0.6, 7.6, 46.2); barricade(17, 26, 40.6, 0.9); barricade(-22, -14, 40.8, 0.9); barricade(-58, -56.4, 41.5); barricade(56.4, 58.6, 41.5); // Opaczewska
  tram(-2.6, 2.6, Math.PI / 2 + 0.06, { over: true }); barricade(3, 7.4, 3, 0.9); barricade(12, 19, -11.6, 0.8); barricade(-19, -12, -11.6, 0.8); // Kopinska
  tram(1.9, -26, 0, { burnt: true }); tram(-20, -76.5, Math.PI / 2, {}); tram(-1.9, -53, 0, { tilt: 0.02 }); tram(-1.9, 67, 0.02, { burnt: true, tilt: 0.08 });
  barricade(-7.6, -2.5, -45.4, 0.9); barricade(1, 7, -46.4, 0.9); barricade(-27, -23.6, -81.6, 0.8); barricade(23.4, 27, -81.6, 0.8);
  column(9.4, 33.2); column(-9.4, -12.7); column(-31, -46.5); column(33.5, -58);
  for (const [x, z] of [[-35.4, 56], [-29.8, 56], [-35.4, 60.4], [-29.8, 60.4], [-46, 51.5], [-41.8, 51.5], [-46.6, 56], [-42.4, 56.3], [-46.6, 60.5], [-34, 67.5], [-29, 68], [-34, 71.8], [-28.6, 72.6]]) stall(x, z, pick([0x7d3a30, 0x3f5a4c, 0x4a5a72]));
  for (const [x, z] of spots.filter((p) => p[0] === 'cellar').map((p) => [p[1], p[2]])) shelter(x, z);
  for (const [x, z, ry, t] of [[10.97, 28.6, -Math.PI / 2, 'ul. GRÓJECKA'], [12.6, 30.03, 0, 'ul. OPACZEWSKA'], [-12.6, -13.97, 0, 'ul. KOPIŃSKA'], [10.97, -38.6, -Math.PI / 2, 'ul. GRÓJECKA'], [37.97, -46.5, -Math.PI / 2, 'pl. NARUTOWICZA'], [-37.97, -46.5, Math.PI / 2, 'pl. NARUTOWICZA'], [-10.97, -15.4, Math.PI / 2, 'ul. GRÓJECKA'], [10.97, 50.4, -Math.PI / 2, 'ul. GRÓJECKA'], [-10.97, 50.4, Math.PI / 2, 'ul. GRÓJECKA'], [-12.6, 48.97, Math.PI, 'ul. OPACZEWSKA']]) { B.at(x, 3.85, z, ry); pictureQuad('boards', -0.95, -0.12, 0.95, 0.12, 0.09, board(t)); B.home(); }
  flag(-22.4, 5.6, -13.9); flag(39.5, 5.6, 30.1);
  // A low skyline beyond the last houses, dark against the smoke.
  const far = rng(77); for (let i = 0; i < 46; i++) { const a = -Math.PI + (i / 46) * Math.PI * 2 + far() * 0.1, d = 165 + far() * 60, x = Math.sin(a) * d, z = Math.cos(a) * d, w = 9 + far() * 14, h = 14 + far() * 12; if (z > 30) continue; B.box('facade', x - w / 2, -2, z - 7, x + w / 2, h, z + 7, shade(0x9a8d7e, 0.7 + far() * 0.4), { uv: 5, skip: 'B' }); }
}
