// node bs.mjs <root> <outprefix> <battle> [quality] [views] : player-height views of any battle
import { createRequire } from 'module';import http from 'http';import fs from 'fs';import path from 'path';
const { chromium } = createRequire('/opt/')('playwright');
const [R,out,battle,quality='high',only='',q='']=process.argv.slice(2),T={'.js':'text/javascript','.html':'text/html'};
const srv=http.createServer((q,s)=>{let u=q.url.split('?')[0];if(u==='/')u='/index.html';fs.readFile(path.join(R,u),(e,b)=>{s.writeHead(e?404:200,{'content-type':T[path.extname(u)]||'text/plain'});s.end(b||'')})}).listen(0);
// x,z,eye, look x,y,z, fov
const V={mokra:{reeds:[-20,62,1.7,-34,-1.2,48,60],bridge:[24,66,2,10,-1,46,60],sky:[0,20,1.7,-20,30,-10,70],sun:[-10,10,1.7,30,7,30,60],mill:[10,80,1.7,-30,7,96,55],stream:[0,-6,1.7,-30,-1,-2,65],church:[14,40,1.7,2,2,0,65],field:[0,70,1.7,0,1.5,20,65],grain:[50,8,1.7,60,1,16,60],start:[0,120,1.7,0,1,60,65],over:[60,90,30,0,0,0,60]},
westerplatte:{birch:[60,24,1.7,68,5,22,60],prom:[2,30,1.7,-6,1,60,65],guard:[10,14,1.7,-2,2,-8,65],beach:[72,20,2,95,-1,-20,65],canal:[-74,14,1.7,-110,2,60,65],wood:[20,62,1.7,8,1.5,40,65],barracks:[6,-34,1.7,-8,2,-58,65]},
warsaw:{barricade:[2,24,1.7,-2,2,60,65],street:[-4,-4,1.7,3,3,40,65],square:[4,-44,1.7,-8,4,-90,65],yard:[30,8,1.7,20,3,28,68],south:[-3,70,1.7,2,3,30,65]}}[battle];
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
try{const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:+(process.env.DPR||1)});p.setDefaultTimeout(170000);
p.on('pageerror',e=>console.log('ERR',e.message));let shown=0;p.on('console',m=>{if(/\[light\]/.test(m.text()))console.log(m.text());if(++shown>6&&m.type()!=='info')return;if(['error','warning'].includes(m.type())&&!/GPU stall/.test(m.text()))console.log(m.type(),m.text().slice(0,700))});
await p.goto(`http://localhost:${srv.address().port}/?manual&nolock=1&nointro&${q}`);await p.waitForFunction(()=>window.game?.ready);
await p.evaluate(([battle,quality])=>{const g=game;g.settings.quality=quality;g.events.emit('settings:changed');g.events.emit('game:start',{side:'poland',difficulty:'normal',battle});g.step?.(1/30,3);g.state='paused';document.getElementById('ui').style.display='none';g.map.update(1.7)},[battle,quality]);
for(const [n,v] of Object.entries(V)){if(only&&!only.split(',').includes(n))continue;const t=Date.now();
 const [d,i]=await p.evaluate(v=>{const g=game,c=g.camera;c.fov=v[6];c.updateProjectionMatrix();c.position.set(v[0],g.map.groundHeight(v[0],v[1])+v[2],v[1]);c.lookAt(v[3],v[4],v[5]);c.children.forEach(k=>k.visible=false);c.updateMatrixWorld();for(let i=0;i<10;i++)g.map.update(0);g.environment.update(0);g.render();const r=g.renderer.info.render,i=[r.calls,r.triangles].join(' ');return [g.renderer.domElement.toDataURL('image/jpeg',.9),i]},v);
 fs.writeFileSync(`${out}-${n}.jpg`,Buffer.from(d.split(',')[1],'base64'));console.log(battle,n,i,Date.now()-t);}
}finally{await b.close();srv.close()}
