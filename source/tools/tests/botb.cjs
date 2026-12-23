const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const side=process.argv[2],diff=process.argv[3]||'normal',page=process.argv[4]||'',limit=+(process.argv[5]||50)*1000,tag=side+'-'+diff+'-'+(process.env.BATTLE||'mokra');
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:960,height:540}});const seen={};
 p.on('console',m=>{const t=m.text();if(m.type()!=='log'&&!/GPU stall/.test(t)&&!seen[t]){seen[t]=1;console.log(tag,m.type(),t.slice(0,400))}});p.on('pageerror',e=>console.log(tag,'PE',e.message));
 const t0=Date.now();
 await p.goto('file:///root/w/new.html'+'?manual&nolock=1&auto='+side+'&battle='+(process.env.BATTLE||'mokra')+'&difficulty='+diff);await p.waitForFunction('window.game?.ready',null,{timeout:90000});
 console.log(tag,'load',Date.now()-t0);
 await p.evaluate(()=>{const g=game,q=g.player,T=g.THREE;window.E={};window.sim=0;
  for(const n of ['actor:killed','weapon:fired','grenade:exploded','player:respawn'])g.events.on(n,d=>{E[n]=(E[n]||0)+1;if(n=='actor:killed'){if(d.by===q)E.myKills=(E.myKills||0)+1;if(d.actor===q)E.myDeaths=(E.myDeaths||0)+1}if(n=='weapon:fired'&&d.shooter===q)E.myShots=(E.myShots||0)+1});
  g.events.on('game:end',d=>{E.end=JSON.stringify(d).slice(0,300);E.endAt=sim|0});
  let path=null,pi=0,re=0,stuck=0,lp=new T.Vector3();
  const s=(a,o)=>g.input.simulate(a,o);
  window.bot=(dt)=>{sim+=dt;if(!q.alive||g.state!='playing'){path=null;return}
   let foe=null,fd=70;for(const a of g.ai.actors){if(!a.alive||a.side===q.side)continue;const d=a.position.distanceTo(q.position);if(d<fd){const c=a.position.clone();c.y+=1.1;const dir=c.clone().sub(q.eye);const l=dir.length();if(!g.map.raycast(q.eye,dir.normalize(),l-.5)){foe=c;fd=d}}}
   s('fire',false);
   if(foe){const d=foe.sub(q.eye);const y=Math.atan2(-d.x,-d.z),pt=Math.atan2(d.y,Math.hypot(d.x,d.z));let e=((y-q.yaw+Math.PI*3)%(Math.PI*2))-Math.PI;q.yaw+=Math.max(-3*dt,Math.min(3*dt,e));q.pitch+=(pt-q.pitch)*.15;s('forward',false);s('sprint',false);s('aim',true);if(Math.abs(e)<.03&&Math.random()<.12)s('fire',true);return}
   s('aim',false);re-=dt;
   if(!path||re<=0){re=6;const zs=g.missions.current?.zones||[];const z=zs.find(z=>z.owner!=='germany')||zs.at(-1);path=z?g.map.findPath(q.position,z.position):null;pi=0}
   if(path&&path[pi]){const d=path[pi].clone().sub(q.position);d.y=0;if(d.length()<.4)pi++;else{q.yaw=Math.atan2(-d.x,-d.z);q.pitch*=.9;s('forward',true);s('sprint',true)}}else s('forward',false);
   if(q.position.distanceTo(lp)<.01&&path&&path[pi])stuck+=dt;lp.copy(q.position);window.stuck=stuck;
   if(g.weapons.playerState.ammo===0)s('reload',true),s('reload',false)}});
 let i=0,done=false;
 while(!done&&Date.now()-t0<limit){
  const r=await p.evaluate(()=>{const t=performance.now();let n=0;while(performance.now()-t<4000&&game.state==='playing'){bot(1/30);game.step(1/30);n++}const ms=(performance.now()-t)/n;const c=game.missions?.current;game.render();const f=game.renderer.info;
   return {ms:+ms.toFixed(2),calls:f.render.calls,tris:f.render.triangles,geo:f.memory.geometries,tex:f.memory.textures,sim:sim|0,E,hp:game.player.health|0,st:game.state,pos:game.player.position.toArray().map(Math.round),live:game.ai.actors.filter(a=>a.alive).length,tick:c?.tickets,time:c?.timeLeft|0,z:c?.zones?.map(z=>z.owner[0]).join(''),stuck:+(window.stuck||0).toFixed(1)}});
  if(i%2==0||r.st!=='playing')console.log(tag,JSON.stringify(r));
  if(i==1||i==4||r.st!=='playing')fs.writeFileSync('/root/w/'+tag+i+'.jpg',await p.screenshot({type:'jpeg',quality:80,timeout:60000}));
  done=r.st!=='playing';i++}
 await b.close();})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
