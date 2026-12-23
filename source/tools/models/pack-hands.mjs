// Puts the player's own hands into src/models/kit.js. Usage: node pack-hands.mjs kit.js hands.json hands.webp
import { readFileSync, writeFileSync } from 'node:fs';
const [,, file, hands, skin] = process.argv, text = readFileSync(file, 'utf8'), h = JSON.parse(readFileSync(hands));
const part = (name) => { const at = text.indexOf('{', text.indexOf(name + '=')), end = text.indexOf(';\n', at); return [at, end, JSON.parse(text.slice(at, end))]; };
const [a0, a1, mesh] = part('MESH'), [b0, b1, pic] = part('PIC');
mesh.ownR = { ...h.right, u: h.u, i: h.i }; mesh.ownL = h.left; // the left hand shares corners and map with the right one
pic.hand = 'data:image/webp;base64,' + readFileSync(skin).toString('base64');
writeFileSync(file, text.slice(0, a0) + JSON.stringify(mesh) + text.slice(a1, b0) + JSON.stringify(pic) + text.slice(b1)); console.log('hands packed, KB', (JSON.stringify(h).length + pic.hand.length) >> 10);
