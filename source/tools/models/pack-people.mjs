// Puts the heads and their pictures into src/models/kit.js. Usage: node pack-people.mjs kit.js <folder with heads.json, faces.webp, facenx.webp, faceny.webp>
import { readFileSync, writeFileSync } from 'node:fs';
const [,, file, dir] = process.argv, text = readFileSync(file, 'utf8');
const part = (name) => { const at = text.indexOf('{', text.indexOf(name + '=')), end = text.indexOf(';\n', at); return [at, end, JSON.parse(text.slice(at, end))]; };
const [a0, a1, mesh] = part('MESH'), [b0, b1, pic] = part('PIC');
for (const k of Object.keys(mesh)) if (/^(head\d+(_lo)?|headLo|eyes|eye)$/.test(k)) delete mesh[k]; // the painted heads before these
delete pic.skin; mesh.people = JSON.parse(readFileSync(dir + '/heads.json'));
for (const k of ['faces', 'facenx', 'faceny']) pic[k] = 'data:image/webp;base64,' + readFileSync(`${dir}/${k}.webp`).toString('base64');
const out = text.slice(0, a0) + JSON.stringify(mesh) + text.slice(a1, b0) + JSON.stringify(pic) + text.slice(b1);
writeFileSync(file, out.replace('Heads and hands come from the MakeHuman', 'Heads come from the Microsoft Rocketbox avatars (MIT, licence in tools/models/ROCKETBOX-LICENSE.txt), hands from the MakeHuman')); console.log('people packed, KB', (JSON.stringify(mesh.people).length + pic.faces.length + pic.facenx.length + pic.faceny.length) >> 10);
