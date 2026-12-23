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
const L=await p.evaluate(()=>{const g=game,V=g.player.position.constructor,o=[];for(let x=-70;x<=70;x+=3)for(let z=-90;z<=90;z+=3){const y=g.map.groundHeight(x,z)+1.6,at=new V(x,y,z);if(!g.map.isWalkable(x,z))continue;const u=g.map.raycast(at,new V(0,1,0),6);if(!u)continue;let best=0,a=0;for(let k=0;k<12;k++){const h=g.map.raycast(at,new V(Math.sin(k*.5236),0,Math.cos(k*.5236)),20),d=h?(h.distance??at.distanceTo(h.point)):20;if(d>best&&d<12){best=d;a=k*.5236}}if(best>3&&!o.some(q=>Math.hypot(q[0]-x,q[2]-z)<16))o.push([x,y,z,a])}return o});console.log(battle,'rooms',L.length);
const pick=[.1,.35,.6,.85].map(f=>L[Math.floor(f*L.length)]).filter(Boolean);let j=0;
for(const [x,y,z,a] of pick){const d=await p.evaluate(([x,y,z,a])=>{const g=game,c=g.camera;c.fov=75;c.updateProjectionMatrix();c.position.set(x,y,z);c.lookAt(x+Math.sin(a)*5,y-.4,z+Math.cos(a)*5);c.children.forEach(k=>k.visible=false);c.updateMatrixWorld();g.map.update(0);g.environment.update(0);g.render();return g.renderer.domElement.toDataURL('image/jpeg',.9)},[x,y,z,a]);fs.writeFileSync(`${out}-${j++}.jpg`,Buffer.from(d.split(',')[1],'base64'))}
}finally{await b.close();srv.close()}
