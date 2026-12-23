const {chromium}=require('playwright');const [,,battle,side,port,secs='110']=process.argv;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:320,height:180}});
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,400))});p.on('pageerror',e=>console.log('PE',e.stack.slice(0,500)));
await p.goto(`http://localhost:${port}/?manual&nolock=1&nointro`);await p.waitForFunction('window.game?.ready',null,{timeout:90000});
console.log(battle,side,await p.evaluate(([battle,side,secs])=>{const g=game,q=g.player;g.events.emit('game:start',{side,difficulty:'normal',battle});q.takeDamage=()=>{};
 const seen=new Map(),c={fire:0,flank:0,storm:0},arr={fire:0,flank:0},cpu=[];let shots={fire:0,flank:0,storm:0};
 g.events.on('weapon:fired',d=>{const k=d.shooter?.missionPart?.kind;if(k)shots[k]++});
 for(let t=0;t<secs;t+=1/30){const a0=performance.now();g.ai.update(0);g.step(1/30);cpu.push(performance.now()-a0);for(const a of g.ai.actors){const k=a.missionPart;if(!k||a.missionRole!=='line')continue;let r=seen.get(a);if(!r){seen.set(a,r={kind:k.kind});c[k.kind]++}if(!r.ok&&k.at&&r.kind!=='storm'&&Math.hypot(a.position.x-k.at.x,a.position.z-k.at.z)<(r.kind==='fire'?9:7)){r.ok=1;arr[r.kind]++}}}
 cpu.sort((a,b)=>a-b);return JSON.stringify({c,arr,shots,ms:cpu[cpu.length>>1].toFixed(1),sum:cpu.reduce((a,b)=>a+b,0)|0,p99:cpu[cpu.length*.99|0].toFixed(1)})},[battle,side,+secs]));await b.close()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
