// Adds light versions of the heads and the hand to src/models/kit.js, with the same picture map. Usage: node lod.mjs kit.js   (needs meshoptimizer)
import { readFileSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { join } from 'node:path';
const { MeshoptSimplifier: S } = await import(createRequire(join(process.cwd(), 'npm/x.js')).resolve('meshoptimizer').replace(/index\.\w+$/, 'index.js')).then(m=>m.MeshoptSimplifier?m:m.default); await S.ready;
const file = process.argv[2], text = readFileSync(file, 'utf8'), at = text.indexOf('{', text.indexOf('MESH=')), end = text.indexOf(';\n', at), kit = JSON.parse(text.slice(at, end));
const get = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, put = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
for (const [n, tris] of [['head0', 1100], ['head1', 1100], ['head2', 1100], ['hand', 420]]) {
  const k = kit[n], p = get(k.p, Int16Array), nn = get(k.n, Int8Array), u = get(k.u, Uint16Array), i = get(k.i, Uint16Array), j = get(k.j, Uint8Array), w = get(k.w, Uint8Array);
  const P = Float32Array.from(p, (v) => v / 16000), N = Float32Array.from(nn, (v) => v / 127), U = Float32Array.from(u, (v) => v / 65535), c = P.length / 3, A = new Float32Array(c * 5);
  for (let v = 0; v < c; v++) A.set([N[v * 3], N[v * 3 + 1], N[v * 3 + 2], U[v * 2], U[v * 2 + 1]], v * 5);
  const [r, err] = S.simplifyWithAttributes(Uint32Array.from(i), P, 3, A, 5, [0.5, 0.5, 0.5, 1, 1], null, tris * 3, 1, []);
  const map = new Map(), idx = Uint16Array.from(r, (v) => { if (!map.has(v)) map.set(v, map.size); return map.get(v); }), old = [...map.keys()], pick = (a, s) => a.constructor.from(old.flatMap((v) => [...a.subarray(v * s, v * s + s)]));
  kit[n + '_lo'] = { p: put(pick(p, 3)), n: put(pick(nn, 3)), u: put(pick(u, 2)), i: put(idx), j: put(pick(j, 4)), w: put(pick(w, 4)) };
  console.log(n, i.length / 3, '->', idx.length / 3, 'vertices', old.length, 'error', err.toFixed(4), Object.keys(k));
}
writeFileSync(file, text.slice(0, at) + JSON.stringify(kit) + text.slice(end));
