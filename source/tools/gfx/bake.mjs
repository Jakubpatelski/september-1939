import { createRequire } from 'module';import http from 'http';import fs from 'fs';import path from 'path';
const { chromium } = createRequire('/opt/')('playwright');const R='/tmp/work';
const srv=http.createServer((q,s)=>{let u=decodeURI(q.url.split('?')[0]);fs.readFile(path.join(R,u),(e,b)=>{s.writeHead(e?404:200,{'content-type':{'.js':'text/javascript','.html':'text/html','.jpg':'image/jpeg'}[path.extname(u)]||'application/octet-stream'});s.end(b||'')})}).listen(0);
const jobs=JSON.parse(fs.readFileSync(process.argv[2])),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
await Promise.all(jobs.map(async j=>{const p=await b.newPage();p.setDefaultTimeout(200000);p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.log(m.text().slice(0,500)));
await p.goto(`http://localhost:${srv.address().port}/bake.html`);await p.waitForFunction(()=>window.ok);
const i=await p.evaluate(u=>load(u),`/models/${j.m}/1k/${j.m}_1k.gltf`);if(j.info)console.log(j.m,JSON.stringify(i));
for(const v of j.views)fs.writeFileSync(`${R}/cards/${v.out}.png`,Buffer.from((await p.evaluate(v=>bake(v),v)).split(',')[1],'base64'));await p.close()}));
await b.close();srv.close();
