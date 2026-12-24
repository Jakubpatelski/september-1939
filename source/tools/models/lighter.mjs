// Simpler versions of the heads for men far away: they keep some of the full head's corners. Needs meshoptimizer (MIT).
import { readFileSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module';
const { MeshoptSimplifier: S } = createRequire(process.cwd() + '/')('meshoptimizer'); await S.ready;
const out = JSON.parse(readFileSync(process.argv[2])).map(({ p, i, kind }) => {
  const P = Float32Array.from(p), parts = [[0, 780], [1, 28]].flatMap(([k, n]) => { const I = Uint32Array.from(i.filter((_, q) => kind[i[q - q % 3]] === k)); return [...S.simplify(I, P, 3, n * 3, 0.2, [])[0]]; });
  const s = [...new Set(parts)], at = new Map(s.map((v, q) => [v, q])); return { s, i: parts.map(v => at.get(v)) };
});
console.log('light heads, triangles:', out.map(o => o.i.length / 3).join(' ')); writeFileSync(process.argv[3], JSON.stringify(out));
