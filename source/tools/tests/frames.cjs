const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});const p=await b.newPage({viewport:{width:640,height:360}});p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('file:///root/w/new.html');await p.waitForFunction('window.game?.ready',null,{timeout:45000});await p.evaluate(()=>{game.setLoop(false);game.intro.play()});
for(const t of process.argv.slice(2).map(Number)){await p.evaluate(t=>{game.intro.time=t;game.step(1/30,1)},t);await p.waitForTimeout(900);await p.evaluate(()=>game.step(1/30,1));fs.writeFileSync('/root/w/i'+t+'.jpg',await p.screenshot({type:'jpeg',quality:70,timeout:20000}))}
console.log('frames ok');await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,200));process.exit(1)})
