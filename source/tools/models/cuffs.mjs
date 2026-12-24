// Draws the end of the sleeves closer round the wrist, once. Usage: node cuffs.mjs kit.js
import { readFileSync, writeFileSync } from 'node:fs';
const file = process.argv[2], text = readFileSync(file, 'utf8'), a0 = text.indexOf('{', text.indexOf('MESH=')), a1 = text.indexOf(';\n', a0), M = JSON.parse(text.slice(a0, a1));
const dec = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const wr = M.J.wr, el = M.J.el, L = Math.hypot(...sub(el, wr)), ax = sub(el, wr).map(v => v / L), sm = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x));
const own = dec(M.own.p, Int16Array), c = [0, 0, 0]; let n = 0, r = 0; const near = []; for (let i = 0; i < own.length; i += 3) { const p = [own[i] / 16000, own[i + 1] / 16000, own[i + 2] / 16000], t = dot(sub(p, wr), ax); if (t > 0.0 && t < 0.03) { near.push(sub(p, wr).map((v, k) => v - ax[k] * t)); n++; } }
for (const p of near) p.forEach((v, k) => c[k] += v / n); for (const p of near) r = Math.max(r, Math.hypot(...sub(p, c))); console.log('wrist centre off the bone, mm', c.map(v => (v * 1000).toFixed(1)).join(), 'radius', (r * 1000).toFixed(1));
if (M.cuffs) { console.log('done before'); process.exit(); }
for (const name of ['sleeve', 'sleeve_lo']) { const P = dec(M[name].p, Int16Array); let a = [9, 0], b = [9, 0];
  for (let i = 0; i < P.length; i += 3) { const p = [P[i] / 16000, P[i + 1] / 16000, P[i + 2] / 16000], d = sub(p, wr), t = dot(d, ax); if (t > 0.10) continue;
    const q = d.map((v, k) => v - ax[k] * t), k0 = 1 - sm((t - 0.012) / 0.085), R = Math.hypot(...sub(q, c)); // towards the wrist: closer round it, and rounder
    const want = R + (0.0355 - R) * 0.9 * k0, g = q.map((v, k) => { const m = c[k] * k0; return m + (v - m) * (want / Math.hypot(...sub(q, c.map(x => x * k0)))); });
    if (t < 0.02) { a = [Math.min(a[0], R), Math.max(a[1], R)]; const e = Math.hypot(...sub(g, c)); b = [Math.min(b[0], e), Math.max(b[1], e)]; }
    g.forEach((v, k) => P[i + k] = Math.round((wr[k] + ax[k] * t + v) * 16000)); }
  M[name].p = Buffer.from(P.buffer).toString('base64'); console.log(name, 'rim radius before', a, 'after', b); }
M.cuffs = 1; writeFileSync(file, text.slice(0, a0) + JSON.stringify(M) + text.slice(a1));
