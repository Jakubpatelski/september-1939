const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const [,,side,battle]=process.argv,tag=side+' '+battle;const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1000,height:600}});
await p.addInitScript(()=>{const A=window.AudioContext;window.AudioContext=class extends A{constructor(o){super({...o,sampleRate:48000});window.AC=this}}});
p.on('pageerror',e=>console.log(tag,'PE',e.message));p.on('console',m=>{if(/error|warn/.test(m.type())&&!/GPU stall|pointer lock|focus-without/.test(m.text()))console.log(tag,m.type(),m.text().slice(0,200))});
await p.setContent('<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh"></iframe>');await p.evaluate(h=>{document.querySelector('iframe').srcdoc=h},fs.readFileSync('new.html','utf8'));await p.waitForTimeout(1000);const f=p.frames()[1];
await f.waitForFunction('window.game?.ready',null,{timeout:50000});await f.evaluate(()=>game.setLoop(false));
await f.getByText('Go to the menu',{exact:true}).first().click({timeout:10000});
await f.locator('.m-battle',{hasText:new RegExp(battle,'i')}).click({timeout:10000});await f.locator(`.m-side.${side}`).click({timeout:10000});await f.getByText('Start battle',{exact:true}).first().click({timeout:10000});
await f.evaluate(()=>{game.player.takeDamage=()=>{};window.E=[];for(const n of ['weapon:ammo','weapon:pickup'])game.events.on(n,d=>E.push(n+' '+JSON.stringify(d)));game.step(1/60,60)});
const S=async l=>console.log(tag,l,await f.evaluate(()=>{const w=game.weapons.playerState;return JSON.stringify({st:game.state,id:w.id,ammo:w.ammo,res:w.reserve,prompt:w.prompt,E:E.splice(0)})}));
await S('start');for(let i=0;i<2;i++){await p.keyboard.press('KeyF');await f.evaluate(()=>game.step(1/60,100))}await p.keyboard.press('KeyR');await f.evaluate(()=>game.step(1/60,300));await S('after 2 shots and reload');
await f.evaluate(()=>{const g=game,q=g.player,foe=q.side==='poland'?'germany':'poland';const at=q.position.clone();at.x-=Math.sin(q.yaw)*4;at.z-=Math.cos(q.yaw)*4;at.y=g.map.groundHeight(at.x,at.z);window.body=g.ai.spawn(foe,at,{weaponId:foe==='germany'?'mp38':'mors'});g.step(1/60,1);body.takeDamage(500,{from:q});g.step(1/60,120)});await S('soldier shot 4 m ahead');
await f.evaluate(()=>{const q=game.player;q.pitch=-.35;game.step(1/60,3);game.render()});fs.writeFileSync('pick-'+side+'.jpg',await p.screenshot({type:'jpeg',timeout:30000}));
console.log(tag,await f.evaluate(()=>{const g=game,q=g.player;let m;g.scene.traverse(o=>{if(o.name==='ammo-pouches')m=o});const v=new g.THREE.Vector3(),M=new g.THREE.Matrix4();let best=null,bd=99;for(let i=0;i<m.count;i++){m.getMatrixAt(i,M);if(Math.abs(M.determinant())<1e-6)continue;v.setFromMatrixPosition(M);const d=v.distanceTo(q.position);if(d<bd){bd=d;best=v.clone()}}
 if(!best)return 'no pouch';q.yaw=Math.atan2(-(best.x-q.position.x),-(best.z-q.position.z));return 'pouch at '+bd.toFixed(1)+' m'}));
await p.keyboard.down('KeyW');await f.evaluate(()=>game.step(1/60,75));await p.keyboard.up('KeyW');await S('walked over the pouch');await f.evaluate(()=>game.render());fs.writeFileSync('pouch-'+side+'.jpg',await p.screenshot({type:'jpeg',timeout:30000}));
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)})
