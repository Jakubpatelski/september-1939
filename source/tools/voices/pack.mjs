// node pack.mjs <takes folder>: joins the recordings into two mp3s and writes src/fx/voices.js.  Needs ffmpeg.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { LINES, CIVILIANS } = await import('../../src/fx/lines.js');
const dir = process.argv[2], RATE = 22050, GAP = 0.18, files = {}, takes = {};
for (const lang of ['pl', 'de']) {
  const parts = []; let at = GAP;
  const quiet = Buffer.alloc(Math.round(GAP * RATE) * 4);
  parts.push(quiet);
  const said = Object.entries(LINES).map(([id, l]) => [id, l[lang], 3]);
  if (lang === 'pl') for (const [id, l] of Object.entries(CIVILIANS)) said.push([`civ-${id}`, l, 4]);
  for (const [id, lines, people] of said) lines.forEach((_, n) => { for (let man = 0; man < people; man++) {
    const key = `${id}_${lang}_${n}_${man}`, file = `${dir}/${key}.wav`;
    if (!existsSync(file)) { console.warn('no recording:', key); continue; }
    const pcm = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-ac', '1', '-ar', RATE, '-f', 'f32le', '-']), seconds = pcm.length / 4 / RATE;
    takes[key] = [+(at - 0.04).toFixed(3), +(seconds + 0.08).toFixed(3)];
    parts.push(pcm, quiet); at += seconds + GAP;
  } });
  files[lang] = execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'f32le', '-ar', RATE, '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-f', 'mp3', '-'], { input: Buffer.concat(parts), maxBuffer: 1e8 }).toString('base64');
}
writeFileSync(fileURLToPath(new URL('../../src/fx/voices.js', import.meta.url)),
  `// Built by tools/voices from lines.js. Voices: ElevenLabs, Eleven v4, recorded on the FREE plan: not for commercial use, and the game must name elevenlabs.io in its title. Record again on a paid plan before selling.\nexport const VOICES = {\n  takes: ${JSON.stringify(takes)}, // [start, seconds]\n  pl: '${files.pl}',\n  de: '${files.de}',\n};\n`);
console.log(Object.keys(takes).length, 'takes,', Math.round((files.pl.length + files.de.length) / 1024), 'KB');
