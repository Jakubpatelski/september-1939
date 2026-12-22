import fs from 'fs'; import * as T from '../../src/intro/timeline.js';
// Writes sfx.f32 and lines_at.json into the current folder.
const S=await import('../../src/fx/synth.js');
const R=44100,N=Math.ceil(T.LENGTH*R),L=new Float32Array(N),RR=new Float32Array(N);
const put=(b,t,g,pan=0,rate=1)=>{const o=Math.floor(t*R),l=g*Math.cos((pan+1)*Math.PI/4),r=g*Math.sin((pan+1)*Math.PI/4),n=Math.floor(b.length/rate);
 for(let i=0;i<n&&o+i<N;i++){const x=i*rate,j=x|0,f=x-j,v=b[j]*(1-f)+(b[j+1]||0)*f;L[o+i]+=v*l;RR[o+i]+=v*r;}};
const loop=(b,a,z,env,pan=0,rate=1)=>{const o=Math.floor(a*R),n=Math.floor((z-a)*R);for(let i=0;i<n;i++){const x=(i*rate)%b.length,j=x|0,v=b[j]*env(a+i/R);L[o+i]+=v*(pan>0?1-pan:1);RR[o+i]+=v*(pan<0?1+pan:1);}};
const ramp=(pts)=>t=>{for(let i=1;i<pts.length;i++)if(t<pts[i][0]){const[a,x]=pts[i-1],[b,y]=pts[i];return x+(y-x)*Math.max(0,(t-a)/(b-a));}return pts[pts.length-1][1];};
loop(S.windLoop(),0,33,ramp([[0,0],[3,.32],[16,.2],[32,.12],[33,0]]));
loop(S.windLoop(),134,T.LENGTH,ramp([[134,0],[138,.3],[150,.3],[T.LENGTH,0]]));
loop(S.engineLoop(),8.5,32.5,ramp([[8.5,0],[13,.34],[16,.3],[17,.14],[20,.16],[20.6,.42],[25,.42],[25.4,.2],[31,.14],[32.5,0]]),-.2,.9);
loop(S.engineLoop({seed:5,hz:24}),9.5,32.5,ramp([[9.5,0],[14,.26],[17,.12],[20.6,.34],[25,.34],[25.4,.12],[32.5,0]]),.3);
loop(S.planeLoop(),4.5,17,ramp([[4.5,0],[10,.22],[13,.2],[17,0]]),.2);
for(const [t,g] of [[9.2,.35],[11,.4],[14.4,.5],[15.6,.4]]) put(S.distantExplosion({seed:t*10|0}),t,g,(t%2)-1);
for(const [t,x,z,g] of T.SHELLS) put(S.explosion({seed:t*10|0}),t,g*.62,x/45);
put(S.explosion({seed:77,size:.7,length:2.4}),T.TANK_HIT-.12,.6,.2);put(S.explosion({seed:78}),T.TANK_HIT,.6,-.1);
const near={poland:[0,1,2].map(i=>S.gunshot({crack:1.1,body:1,boom:1,bodyTau:.05,bright:8200,boomHz:63,tail:.6,length:1.3,seed:200+i*97}))};
const far=[0,1,2,3].map(i=>S.distantShot({seed:40+i,low:950}));
T.SHOTS.forEach(([t,s,i],k)=>{const close=s==='poland'&&(t<20.5||t>25);put(close?near.poland[k%3]:far[k%4],t+(s==='germany'?.12:0),close?.2+.12*(k%3)/2:.3,((i*37)%19)/9.5-1);});
// Faint fighting far away under the map, then gone.
for(let t=33;t<46;t+=1.7) put(far[(t*7|0)%4],t,.13,Math.sin(t*9)); for(let t=33.5;t<46;t+=3.1) put(S.distantExplosion({seed:t|0}),t,.18,Math.sin(t*5));
const b=Buffer.alloc(N*8);for(let i=0;i<N;i++){b.writeFloatLE(L[i],i*8);b.writeFloatLE(RR[i],i*8+4);}fs.writeFileSync('sfx.f32',b);
fs.writeFileSync('lines_at.json',JSON.stringify(T.LINES.map(l=>[l[0],l[1],l[2]])));console.log('ok');
