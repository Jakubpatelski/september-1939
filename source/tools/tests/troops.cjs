const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const side=process.argv[2];const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1200,height:675}});p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('file:///root/w/new.html?manual&nolock=1&auto='+side);await p.waitForFunction('window.game?.ready',null,{timeout:45000});
await p.evaluate(()=>{const g=game,q=g.player;q.takeDamage=()=>{};g.step(1/60,900);const V=g.THREE.Vector3;q.position.set(2,g.map.groundHeight(2,30)+.05,30);q.yaw=Math.PI/2;q.pitch=-.03;q.velocity.set(0,0,0);
 ['poland','germany','poland','germany'].forEach((s,i)=>{const x=-3-(i>1?5:0),z=30+(i%2?1.3:-1.3);const a=g.ai.spawn(s,new V(x,g.map.groundHeight(x,z),z),{});a.takeDamage=()=>{};});g.step(1/60,20);g.render()});
fs.writeFileSync('/root/w/troops-'+side+'.jpg',await p.screenshot({type:'jpeg',timeout:30000}));await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,300));process.exit(1)})
