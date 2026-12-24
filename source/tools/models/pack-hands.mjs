// Puts the player's own hands into src/models/kit.js. Usage: node pack-hands.mjs kit.js hands.json hands.webp
import { readFileSync, writeFileSync } from 'node:fs';
const [,, file, hands, skin] = process.argv, text = readFileSync(file, 'utf8'), h = JSON.parse(readFileSync(hands));
const part = (name) => { const at = text.indexOf('{', text.indexOf(name + '=')), end = text.indexOf(';\n', at); return [at, end, JSON.parse(text.slice(at, end))]; };
const [a0, a1, mesh] = part('MESH'), [b0, b1, pic] = part('PIC');
const all = (t, T, n) => { const b = Buffer.from(t, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, pick = all(h.near.s, Uint16Array), c = all(h.c, Uint8Array);
for (const n of ['hand', 'ownR', 'ownL']) delete mesh[n];
mesh.own = { p: h.p, n: h.n, u: h.u, i: h.i, j: h.j, w: h.w, joints: h.joints, axes: h.axes, near: { s: h.near.s, i: h.near.i, c: Buffer.from(Uint8Array.from({ length: pick.length * 3 }, (_, q) => c[pick[q / 3 | 0] * 3 + q % 3])).toString('base64') } }; // one left hand, mirrored for the right
pic.hand = 'data:image/webp;base64,' + readFileSync(skin).toString('base64');
writeFileSync(file, text.slice(0, a0) + JSON.stringify(mesh) + text.slice(a1, b0) + JSON.stringify(pic) + text.slice(b1)); console.log('hands packed, KB', (JSON.stringify(h).length + pic.hand.length) >> 10);
