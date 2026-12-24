// Picks some corners of the fine hand for the soldiers' hands: near and light. Usage: node thin-hands.mjs hands.json <path of meshoptimizer's index.js>
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [,, file, lib] = process.argv, { MeshoptSimplifier: M } = await import(pathToFileURL(lib)), h = JSON.parse(readFileSync(file)); await M.ready;
const raw = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, enc = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const p = Float32Array.from(raw(h.p, Int16Array), v => v / 16000), i = Uint32Array.from(raw(h.i, Uint16Array)), j = raw(h.j, Uint8Array), w = raw(h.w, Uint8Array), n = p.length / 3;
// corners at one place are one here: the seams of the picture don't matter
const first = new Map(), to = Uint32Array.from({ length: n }, (_, q) => { const k = [p[q * 3], p[q * 3 + 1], p[q * 3 + 2]].join(); if (!first.has(k)) first.set(k, q); return first.get(k); }), weld = i.map(q => to[q]);
const own = new Float32Array(n * 12); for (let q = 0; q < n; q++) for (let c = 0; c < 4; c++) own[q * 12 + j[q * 4 + c]] += w[q * 4 + c] / 255;
for (const [name, tris] of [['near', 1150], ['lo', 300]]) {
  const [idx, err] = M.simplifyWithAttributes(weld, p, 3, own, 12, new Array(12).fill(name === 'near' ? 0.25 : 0.05), null, tris * 3, 1, []);
  const used = [...new Set(idx)].sort((a, b) => a - b), at = new Map(used.map((v, k) => [v, k])); h[name] = { s: enc(Uint16Array.from(used)), i: enc(Uint16Array.from(idx, v => at.get(v))) }; console.log(name, used.length, 'corners', idx.length / 3, 'triangles', err);
}
writeFileSync(file, JSON.stringify(h));
