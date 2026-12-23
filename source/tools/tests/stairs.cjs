const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:800,height:480}});p.on('pageerror',e=>console.log('PE',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});
await p.goto('file:///root/w/new.html?manual&nolock=1&auto=poland&battle=warsaw');await p.waitForFunction('window.game?.ready',null,{timeout:60000});
const r=await p.evaluate(()=>{const g=game,q=g.player,s=(a,o)=>g.input.simulate(a,o);q.takeDamage=()=>{};g.ai.update=()=>{};g.step(1/60,5);
 const cs=(g.map.colliders).map(c=>c.box||c).filter(c=>c.max&&Math.abs(c.min.y)<.01&&c.max.y>.1&&c.max.y<4.5);const out=[];
 // chains of 13 rising steps
 const wide=c=>Math.max(c.max.x-c.min.x,c.max.z-c.min.z);
 for(const c of cs){const w=c.max.x-c.min.x,d=c.max.z-c.min.z;if(!(Math.abs(wide(c)-1.13)<.03&&Math.min(w,d)<.35))continue;const ax=w<d?'x':'z',ot=ax==='x'?'z':'x';const ch=cs.filter(k=>Math.abs(k.min[ot]-c.min[ot])<.01&&Math.abs(k.max[ot]-c.max[ot])<.01&&Math.abs(k.min[ax]-c.min[ax])<5).sort((a,b)=>a.max.y-b.max.y);if(ch.length!==13||ch[0]!==c)continue;
  const mid=k=>({x:(k.min.x+k.max.x)/2,z:(k.min.z+k.max.z)/2}),A=mid(ch[0]),Z=mid(ch[12]),dir=Math.sign(Z[ax]-A[ax]);const go=(from,to,n)=>{q.yaw=Math.atan2(-(to.x-from.x),-(to.z-from.z));q.pitch=0;s('forward',true);g.step(1/60,n);s('forward',false);g.step(1/60,20)};
  const st={...A};st[ax]-=dir*.6;q.position.set(st.x,.15,st.z);q.velocity.set(0,0,0);g.step(1/60,10);const y0=q.position.y;go(A,Z,130);const y1=q.position.y;const top=q.position.clone();window.tops=(window.tops||[]);tops.push([top.toArray(),q.yaw]);
  go(Z,A,200);out.push({at:[A.x|0,A.z|0],topStep:+ch[12].max.y.toFixed(2),start:+y0.toFixed(2),up:+y1.toFixed(2),down:+q.position.y.toFixed(2)})}
 return out});console.log(JSON.stringify(r));
for(let i=0;i<Math.min(2,r.length);i++){await p.evaluate(i=>{const [t,y]=tops[i],q=game.player;q.position.fromArray(t);q.yaw=y;q.pitch=-.05;game.step(1/60,20);game.render()},i);fs.writeFileSync(`flat${i}.jpg`,await p.screenshot({type:'jpeg',timeout:40000}))}
const s=await p.evaluate(()=>{const g=game,q=g.player;const p0=q.position.clone();g.setLoop(false);q.spawn();g.step(1/60,5);return {spawnY:q.position.y,moved:p0.distanceTo(q.position)|0,alive:q.alive}});console.log(JSON.stringify(s));await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)})
