import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import fs from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [,, port, jobs, n = '3', dir='game'] = process.argv; // jobs: side:diff:skill,...
const SK = { novice: {react:1.1, err:2}, average: {react:.7, err:1}, good: {react:.35, err:.5} };
const srv = spawn('/opt/node22/bin/http-server', ['/tmp/bal/'+dir, '-c-1', '-s', '-p', port]); await new Promise(r => setTimeout(r, 1000));
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } });
p.on('console', m => { if (m.type() === 'error') console.log('ERR', m.text().slice(0,300)); }); p.on('pageerror', e => console.log('PERR', e.message));
await p.goto(`http://localhost:${port}/?manual&nolock=1`); await p.waitForFunction(() => window.game?.ready, null, { timeout: 90000 });
await p.addScriptTag({ path: '/tmp/bal/bot.js' });
for (const j of jobs.split(',')) { const [side, difficulty, sk] = j.split(':');
  for (let i = 0; i < +n; i++) { const r = await p.evaluate(a => window.playOne(a), { side, difficulty, ...SK[sk] }); r.sk = sk;
    fs.appendFileSync('/tmp/bal/out.jsonl', JSON.stringify(r) + '\n'); const { ev, ...s } = r; console.log(JSON.stringify(s)); if (i === 0) console.log('   ', ev.join(' | ')); } }
await b.close(); srv.kill();
