const {chromium}=require('/opt/node-tools/node_modules/playwright');const [,,battle='warsaw',mode='steal',side='poland']=process.argv;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:960,height:540}});p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,400))});p.on('pageerror',e=>console.log('PE',e.stack.slice(0,500)));
await p.goto(`file:///root/w/new.html?manual&nolock=1&nointro`);await p.evaluate(()=>{localStorage.setItem('ww-battles',JSON.stringify({steps:{'mokra|poland|normal':{battle:'mokra',side:'poland',step:2,label:'x',tickets:40}},records:{}}));localStorage.setItem('ww-tips',JSON.stringify({move:1,turn:1,sprint:1,aim:1,fire:1,crouch:1,melee:1}))});await p.reload();await p.waitForFunction('window.game?.ready',null,{timeout:1100000});
await p.addStyleTag({content:'#mouse-note{display:none!important}'});
const shot=async(n)=>{await p.evaluate(()=>game.render());await p.screenshot({timeout:110000,path:`/root/w/tmp/${battle}-${n}.jpg`,type:'jpeg',quality:80})};
console.log(await p.evaluate(([battle,mode,side])=>{const g=game,q=g.player,T=g.THREE;window.LOG=[];window.t=0;window.L=(...a)=>LOG.push(t.toFixed(1)+' '+a.join(' '));window.run=(s)=>{const e=t+s;while(t<e){g.step(1/30);t+=1/30}};window.S=(a,o)=>g.input.simulate(a,o);window.tap=(a)=>{S(a,true);S(a,false)};
 g.events.on('mission:message',d=>L('MSG',d.title));g.events.on('actor:killed',d=>{if(d.by===q||d.by?.id==='captured')L('KILL',d.by.id,d.weaponId,d.actor.id)});
 window.G=()=>g.bystanders.find(x=>x.id==='captured');
 if(battle==='mokra')g.missions.resume('mokra','poland','normal');g.events.emit('game:start',{side,difficulty:'normal',battle});
 const own=q.takeDamage;q.takeDamage=()=>{};
 run(8);const men=g.ai.actors.filter(a=>a.missionRole==='squad');L('squad',men.map(a=>a.position.distanceTo(q.position)|0));
 while(t<(side==='germany'?12:27))run(1);
 L('squad now',g.ai.actors.filter(a=>a.missionRole==='squad'&&a.alive).map(a=>a.position.distanceTo(q.position)|0));
 tap('squad');g.step(1/30);t+=1/30;run(1);
 const tk=g.bystanders.find(x=>x.id==='tank');if(!tk){L('NO TANK');return LOG.splice(0).join('\n')}
 for(let i=0;i<2;i++)g.weapons.explode(tk.position.clone().add(new T.Vector3(1.6,.2,0)),{radius:g.weapons.DEFS.wz33.radius,damage:g.weapons.DEFS.wz33.damage,shooter:side==='poland'?q:g.ai.actors.find(a=>a.side==='poland')});
 run(1);L('captured',!!G(),'orders',g.missions.current.objectives.filter(o=>o.kind).map(o=>o.kind),'crew',g.ai.actors.filter(a=>a.missionRole==='retreat').length);
 return LOG.splice(0).join('\n')},[battle,mode,side]));
if(mode==='steal'){
console.log(await p.evaluate(()=>{const g=game,q=g.player,c=G();q.position.set(c.hitBox.max.x+1,c.position.y,c.position.z);q.velocity.set(0,0,0);q.yaw=Math.PI/2;run(.2);L('prompt',document.querySelector('.ui-hint').textContent);return LOG.splice(0).join('\n')}));await shot('board');
console.log(await p.evaluate(()=>{const g=game,q=g.player,c=G();tap('use');run(.3);L('in',!!q.vehicle,JSON.stringify(q.vehicle?.hud));const a=c.position.clone();S('forward',true);run(4);L('drove',a.distanceTo(c.position).toFixed(1));S('left',true);run(1);S('left',false);run(2);S('forward',false);L('drove',a.distanceTo(c.position).toFixed(1));run(1);
 const foe=()=>g.ai.actors.filter(a=>a.alive&&a.side==='germany').map(a=>[a.position.distanceTo(q.eye),a]).sort((x,y)=>x[0]-y[0]).find(([d,a])=>{const v=a.position.clone();v.y+=1.1;v.sub(q.eye);const l=v.length();return !g.map.raycast(q.eye,v.normalize(),l-.5)})?.[1];
 window.fight=(s)=>{const e=t+s;while(t<e&&q.vehicle){const f=foe();if(f){const x=f.position.x-q.eye.x,y=f.position.y+1-q.eye.y,z=f.position.z-q.eye.z;q.yaw=Math.atan2(-x,-z);q.pitch=Math.atan2(y,Math.hypot(x,z));S('fire',true)}else S('fire',false);run(1/30)}S('fire',false)};
 fight(8);return LOG.splice(0).join('\n')}));await shot('drive');
console.log(await p.evaluate(()=>{const g=game,q=g.player,c=G();tap('slot2');fight(5);L('hud',JSON.stringify(q.vehicle?.hud));tap('use');run(.2);L('out',!q.vehicle,'dist',c.hitBox.distanceToPoint(q.position).toFixed(2),'y',(q.position.y-c.position.y).toFixed(2));run(1);tap('use');run(.6);L('in again',!!q.vehicle);
 const f=g.ai.actors.find(a=>a.side==='germany')||{side:'germany',position:q.position};for(let i=0;i<4&&c.alive;i++)g.weapons.explode(c.position.clone().add(new g.THREE.Vector3(1.8,.2,0)),{radius:7,damage:150,shooter:f});run(1);L('wreck, in',!!q.vehicle,'captured',!!G());run(5);g.events.emit('game:quit');L('state',g.state);return LOG.splice(0).join('\n')}));
}else console.log(await p.evaluate(()=>{for(let i=0;i<8;i++){run(10);L('captured',!!G(),G()?.health|0,G()?.hud&&'')}return LOG.splice(0).join('\n')}));
await b.close()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
