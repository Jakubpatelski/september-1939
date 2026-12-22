// Plays whole missions with a bot. Usage: node run.mjs <port> <battle:side:difficulty:skill,...> [games each]
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { dirname, join } from 'node:path';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const here = dirname(fileURLToPath(import.meta.url)), [,, port, jobs, n = '3'] = process.argv;
const SK = { novice: { react: 1.1, err: 2 }, average: { react: .7, err: 1 }, good: { react: .35, err: .5 } };
const srv = spawn('/opt/node22/bin/http-server', [join(here, '../..'), '-c-1', '-s', '-p', port]); await new Promise((r) => setTimeout(r, 1000));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } });
p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 300)); }); p.on('pageerror', (e) => console.log('PERR', e.message));
await p.goto(`http://localhost:${port}/?manual&nolock=1&nointro`); await p.waitForFunction(() => window.game?.ready, null, { timeout: 90000 });
await p.addScriptTag({ path: join(here, 'bot.js') });
for (const j of jobs.split(',')) { const [battle, side, difficulty, sk] = j.split(':');
  for (let i = 0; i < +n; i++) { const { ev, ...s } = await p.evaluate((a) => window.playOne(a), { battle, side, difficulty, ...SK[sk] }); console.log(JSON.stringify({ sk, ...s })); if (i === 0) console.log('   ', ev.join(' | ')); } }
await b.close(); srv.kill();
