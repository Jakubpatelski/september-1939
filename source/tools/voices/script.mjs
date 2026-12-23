// node script.mjs <out folder>: the lines as text to paste into ElevenLabs, and order.json for split.py.
import { mkdirSync, writeFileSync } from 'node:fs';
const { LINES, CIVILIANS } = await import('../../src/fx/lines.js');
// Short directions: every character costs a credit.
const HOW = { grenade: 'screams', bombers: 'screams', barrage: 'screams', tank: 'screams', wounded: 'screams in pain', scream: 'screams', run: 'panicked', hide: 'whispers, afraid', plane: 'screams', soldier: 'worried', plead: 'crying', death: 'gasps', victory: 'cheering', fallen: 'coldly' };
const out = process.argv[2] || '.'; mkdirSync(out, { recursive: true });
const order = {}, blocks = {};
const add = (name, set, lang, prefix = '') => {
  order[name] = []; blocks[name] = [];
  for (const [id, l] of Object.entries(set)) (l[lang] || l).forEach(([text, english], n) => { order[name].push({ key: `${prefix}${id}_${lang}_${n}`, text, lang }); blocks[name].push([`[${HOW[id] || 'shouts'}] ${text}`, english]); });
  writeFileSync(`${out}/${name}.txt`, blocks[name].map(([t]) => t).join('\n\n') + '\n');
};
add('polish-soldiers', LINES, 'pl'); add('german-soldiers', LINES, 'de'); add('civilians', CIVILIANS, 'pl', 'civ-');
writeFileSync(`${out}/order.json`, JSON.stringify(order, null, 1));
for (const [name, b] of Object.entries(blocks)) console.log(name, b.length, 'lines', b.reduce((s, [t]) => s + t.length + 2, 0), 'characters');
