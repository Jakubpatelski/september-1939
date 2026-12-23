// Puts the heads and the painted skin into src/models/kit.js. Usage: node pack-heads.mjs kit.js heads.json faces.webp
import { readFileSync, writeFileSync } from 'node:fs';
const [,, file, heads, skin] = process.argv, text = readFileSync(file, 'utf8'), h = JSON.parse(readFileSync(heads));
const part = (name) => { const at = text.indexOf('{', text.indexOf(name + '=')), end = text.indexOf(';\n', at); return [at, end, JSON.parse(text.slice(at, end))]; };
const [a0, a1, mesh] = part('MESH'), [b0, b1, pic] = part('PIC');
for (const i in h.heads) if (i > 2) mesh['head' + i] = h.heads[i]; // the rest (corners, weights, map) is shared with head0
for (let i = 0; i < 9; i++) delete mesh[`head${i}_lo`]; mesh.headLo = h.lo; mesh.eyes = h.eyes; delete mesh.eye;
for (const i of [1, 2]) for (const k of 'uijw') if (mesh['head' + i][k] === mesh.head0[k]) delete mesh['head' + i][k];
pic.skin = 'data:image/webp;base64,' + readFileSync(skin).toString('base64');
writeFileSync(file, text.slice(0, a0) + JSON.stringify(mesh) + text.slice(a1, b0) + JSON.stringify(pic) + text.slice(b1)); console.log('heads packed, skin KB', readFileSync(skin).length >> 10);
