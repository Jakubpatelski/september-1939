// One shared material. Surface detail (cloth folds, wood grain, camouflage, scratches, mud) is generated in the shader.
import * as THREE from 'three';
import { uniforms, loadPictures } from './pictures.js';

const NOISE = `
varying vec4 vSurf; varying vec3 vOP; varying vec2 vMap;
uniform sampler2D uFolds, uSkin, uRelief; uniform mediump sampler2DArray uDetail;
uniform float uBurn;
float mh(vec3 p){ p=fract(p*.3183099+vec3(.1,.2,.3)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float mn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
const COLOR = `
#ifdef CLOSE
#define FOLDS .00045
#else
#define FOLDS .0010
#endif
bool high=vSurf.z>9.5; int mk=int(vSurf.z+.5)-(high?10:0); vec3 op=vOP; float kindly=fract(vSurf.z+.5); if(kindly<.4||kindly>.8) op=op.xzy; float mdist=length(vViewPosition); float near=1.-smoothstep(6.,22.,mdist);
float mH=0.; float mR=0.; float mAO=1.; float wear=0.; vec3 gN=vec3(0.); vec2 fN=vec2(0.); bool mapped=vMap.x>=0.;
float big=mn(op*3.1+7.), med=mn(op*11.);
// how directions on the surface run on screen
vec3 pX=dFdx(-vViewPosition), pY=dFdy(-vViewPosition), n0=normalize(vNormal); vec3 qx=cross(pY,n0), qy=cross(n0,pX);
#define DIR(c) (qx*dFdx(c)+qy*dFdy(c))
#define NRM(v) ((v)/max(length(v),1e-12))
int layer=mk==1||mk==8?0:mk==4?1:mk==3?2:(mk==0&&vSurf.y>.45)?3:mk==9?4:-1;
if(layer>=0){
  vec4 dt; float amt=mk==8?.8:layer==0?1.7:layer==1?.9:layer==2?.7:layer==3?.10:1.9;
  if(mapped){ vec2 u=vMap*vec2(10.6,3.6)*1.0; dt=texture(uDetail,vec3(u,float(layer))); vec2 k=(dt.gb-.5)*2.*amt; gN=k.x*NRM(DIR(vMap.x))-k.y*NRM(DIR(vMap.y)); }
  else{
    vec3 gx=DIR(op.x), gy=DIR(op.y), gz=DIR(op.z); vec3 w=vec3(1.)-vec3(dot(gx,gx),dot(gy,gy),dot(gz,gz))/max(max(dot(gx,gx),dot(gy,gy)),max(dot(gz,gz),1e-20)); w=pow(max(w,0.),vec3(3.))+1e-4; w/=w.x+w.y+w.z;
    vec2 sc=layer==2?vec2(1.9,5.5):layer==1?vec2(5.):layer==3?vec2(9.):layer==4?vec2(5.5):vec2(5.);
    vec4 a=texture(uDetail,vec3(vec2(op.z,op.y)*sc,float(layer))), b=texture(uDetail,vec3(vec2(op.z,op.x)*sc+.37,float(layer))), c=texture(uDetail,vec3((layer==2?op.xy*6.:op.xy*sc)+.71,float(layer)));
    dt=a*w.x+b*w.y+c*w.z; vec3 X=NRM(gx),Y=NRM(gy),Z=NRM(gz); vec2 ka=(a.gb-.5)*w.x,kb=(b.gb-.5)*w.y,kc=(c.gb-.5)*w.z;
    gN=2.*amt*((ka.x+kb.x)*Z-ka.y*Y-kb.y*X+kc.x*X-kc.y*Y);
  }
  float l=dt.r*2.; diffuseColor.rgb*=layer==2?pow(l,1.5):layer==0||layer==4?pow(l,1.7):l; mR=(1.-l)*(layer==3?.5:layer==1?.45:.2);
}
if(mapped&&mk!=2){ vec4 fo=texture2D(uFolds,vMap); fN=(fo.xy*2.-1.)*1.85; mAO=max(pow(fo.z,1.2),.4); diffuseColor.rgb*=max(pow(fo.w*2.,1.2),.55); }
if(mk==1||mk==8||mk==9){ // cloth
  diffuseColor.rgb*=.94+.10*big+.03*med; 
  if(near>0.){ // creases: across the limb at elbow and knee, over the belt and where the trousers meet the boots, long loose folds elsewhere
    float ax=abs(op.x), sleeve=smoothstep(.20,.24,ax)*step(.95,op.y), leg=1.-smoothstep(.84,.90,op.y);
    if(mk==8){ sleeve=0.; leg=0.; } float along=sleeve>.5?dot(vec3(ax,op.y,op.z)-vec3(.36,1.225,.0),op.z<-.02?vec3(.52,-.49,-.70):vec3(.66,-.75,0.)):op.y-.53;
    float joint=mk>7?0.:sleeve>.5?exp(-along*along/.0060)+.55*smoothstep(.10,.17,along):leg>.5?exp(-along*along/.0085)+.8*exp(-pow((op.y-.40)/.035,2.))+.5*smoothstep(.72,.82,op.y):exp(-pow((op.y-1.09)/.045,2.))+.25;
    vec3 bend=vec3(med,big,mn(op*9.+20.))*.9; vec2 round=sleeve>.5?vec2(op.z*9.,(ax+op.y)*6.):op.xz*8.;
    float a=mn(vec3(along*62.+bend.z*3.+round.x*.8,round)+3.), b=mn(op*vec3(34.,7.,34.)+bend*2.); a=1.-abs(2.*a-1.); b=1.-abs(2.*b-1.);
    float crease=mix(b*b*.30,a*a,clamp(joint,0.,1.)); if(mk==9) crease=mn(op*vec3(16.,22.,16.))*.7+.3*a;
    mH=crease*(mk==9?.0035:.0030+.0022*clamp(joint,0.,1.))*near; diffuseColor.rgb*=mix(1.,.62+.62*crease,(.25+.6*clamp(joint,0.,1.))*near*(mk==9?.6:.8));
    float nap=mn(op*vec3(420.,520.,420.)); diffuseColor.rgb*=1.+(nap-.5)*.34*(mk==8?.45:1.)*(1.-smoothstep(1.5,5.,mdist)); // the nap of the wool
  }
  // dust from the ground up, earth on knees, elbows and hem, sweat under the straps; dirt = how long this man has been out here
  float dirt=vSurf.y, fine=mn(op*vec3(30.,22.,30.)), patchy=fract(dirt*7.)>.5?med:1.-med;
  float knee=exp(-pow((op.y-.52)/.10,2.))*smoothstep(.02,-.05,op.z), elbow=exp(-pow((op.y-1.22)/.07,2.))*smoothstep(.27,.33,abs(op.x)), hem=exp(-pow((op.y-.80)/.05,2.))*.5;
  float dust=smoothstep(.85,.12,op.y)*.62+.24*smoothstep(.45,.75,patchy); if(mk==8) knee=elbow=0.; float earth=(knee*1.25+elbow+hem)*smoothstep(.26,.58,patchy*.6+fine*.4); earth+=smoothstep(.62,.25,op.y)*smoothstep(.55,.85,mn(op*vec3(95.,80.,95.))*.6+fine*.4)*(mk==8?.3:.8); // splashes from the road
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.18,.12),clamp(dust*(.5+.7*fine)*(.25+.85*dirt),0.,.75)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.062,.040),clamp(earth*(.3+.7*dirt),0.,.82));
  diffuseColor.rgb*=1.-.22*dirt*smoothstep(.5,.72,big)*smoothstep(1.05,1.25,op.y);
}else if(mk==2&&vSurf.x<.2){ // a wet eye
  if(mapped) diffuseColor.rgb*=texture2D(uSkin,vec2(vMap.x,1.-vMap.y)).rgb;
}else if(mk==2){ // skin
  if(vMap.x>1.5){ vec3 hc=texture(uDetail,vec3(vMap.x-2.,1.-vMap.y,5.)).rgb; hc=pow(hc,vec3(2.2))/vec3(.49,.284,.187); diffuseColor.rgb*=mix(vec3(1.),hc,1.15); }
  else if(mapped){ vec2 sk=vec2(vMap.x,1.-vMap.y); diffuseColor.rgb*=texture2D(uSkin,sk).rgb; fN=(texture2D(uRelief,sk).xy*2.-1.); 
    vec3 fp=vec3(op.x,op.y-1.6625,op.z); float mid=exp(-fp.x*fp.x/.0011), warm=mn(op*31.+vSurf.w*3.), blot=mn(op*95.); // blood under the skin: warmer nose, cheeks and ears, cooler jaw, never one even colour
    float flush=smoothstep(.40,.75,warm)*.6+exp(-dot(fp.xy-vec2(0.,-.035),fp.xy-vec2(0.,-.035))/.00035)*.7+exp(-pow((abs(fp.x)-.043)/.018,2.)-pow((fp.y+.032)/.020,2.))*.6;
    if(vSurf.x>.52) diffuseColor.rgb*=mix(vec3(.965,.99,1.01),vec3(1.07,.935,.90),clamp(flush,0.,1.))*(.95+.10*blot);
    mR=.10-.15*mid*smoothstep(-.02,.03,fp.y)*smoothstep(.075,.05,fp.y)-.14*exp(-pow(fp.x/.012,2.)-pow((fp.y+.03)/.022,2.))-.10*smoothstep(.45,.8,mn(op*26.+3.))+.10*(blot-.5); } // oil on forehead and nose, dull cheeks
  else diffuseColor.rgb*=.86+.2*mn(op*34.)+.08*med;
  float grime=smoothstep(.30,.95,mn(op*17.+vSurf.y*50.)*.6+mn(op*90.)*.4); diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.44,.37),grime*vSurf.y*.8);
  mH=(mn(op*900.)*.00013+mn(op*380.)*.00019)*near-(mapped?dot(diffuseColor.rgb,vec3(FOLDS)):0.)*near;
}else if(mk==3){ // wood: oiled, darker where it is handled
  diffuseColor.rgb*=.72+.45*mn(vec3(op.x*30.,op.y*30.,op.z*5.)+3.); mR+=(med-.5)*.12;
}else if(mk==4){ // leather
  float g=mn(op*45.); diffuseColor.rgb*=.75+.35*g*med+.15*big; float ld=(smoothstep(.085,.02,op.y)*.42+smoothstep(.46,.0,op.y)*.20)*smoothstep(.20,.85,mn(op*vec3(23.,17.,23.))*.45+mn(op*120.)*.55); /* dried mud above the sole, a film of dust higher up; the leather keeps its own colour */ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.085,.055),clamp(ld,0.,.6)); mR+=ld*.3; mR+=(g-.5)*.2;
}else if(mk==17){ // a helmet: dull paint over steel, chipped at the edge, scratched, dented, dusty. vSurf.y dirt, vMap.y closeness to the edge, coarse the grainy Polish paint
  float coarse=step(.9,vSurf.x), rim=vMap.y; vec3 hp=op+vSurf.y*3.7; float lie=smoothstep(1.70,1.80,op.y), grain=mn(op*mix(1500.,620.,coarse)), spots=mn(hp*24.), fine=mn(hp*140.);
  diffuseColor.rgb*=(.84+.18*mn(hp*15.)+.12*fine)*mix(1.,.62+.76*grain,(.35+.65*coarse)*near);
  float run=smoothstep(.55,.9,mn(vec3(hp.x*75.,hp.y*5.,hp.z*75.)))*(1.-lie); diffuseColor.rgb*=1.-.22*run;
  float scr=0.; for(int i=0;i<3;i++){ float a=float(i)*1.9+.4+vSurf.y*5.; vec2 q=vec2(hp.x*cos(a)+hp.y*sin(a)+hp.z*.35,hp.y*cos(a)-hp.x*sin(a)+hp.z*.6); // short straight scratches
    q.x=q.x*62.+(fine-.5)*.10; float id=floor(q.x), h=mh(vec3(id,float(i)*7.,3.)), h2=mh(vec3(id,float(i)*7.,9.)), y=fract(q.y*7.+h2); scr+=step(h,.42)*smoothstep(.055,.015,abs(fract(q.x)-.5))*smoothstep(.0,.06,y)*smoothstep(.10+.30*h2,.04+.2*h2,y); } scr=min(1.,scr)*near;
  float c=fine*.42+mn(hp*300.)*.33+mn(hp*42.)*.25, bare=smoothstep(.775,.795,c+rim*(.05+.21*smoothstep(.35,.7,mn(hp*26.+2.)))), rust=smoothstep(.70,.79,c+rim*.12)*smoothstep(.35,.7,vSurf.y);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.060,.032),rust*.45); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.35+.008,scr*.55); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.080,.074,.068),bare*.9);
  float dust=clamp((.10+.62*vSurf.y)*(.25+.75*lie)*smoothstep(.20,.85,mn(hp*13.)*.65+fine*.35)+rim*.16,0.,.7); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.225,.185,.125),dust*(1.-.6*bare));
  mR=dust*.12-bare*.26-scr*.08+(spots-.5)*.16; mH=(mn(hp*31.)*.0013+mn(hp*70.)*.00025+grain*mix(.00003,.00028,coarse)-bare*.00007-scr*.00005)*near;
}else if(mk==5||mk==6){ // vehicle paint
  if(mk==5){ vec3 q=op*vec3(1.1,1.5,1.0)+.22*vec3(mn(op*2.6),mn(op*2.6+4.),mn(op*2.6+8.));
    float a=mn(q*1.25+11.), b=mn(q*1.3+31.); vec3 sand=vec3(.36,.30,.175),green=vec3(.075,.10,.045),brown=vec3(.135,.075,.04);
    vec3 cc=mix(sand,green,smoothstep(.49,.515,a)); cc=mix(cc,brown,smoothstep(.55,.575,b)); diffuseColor.rgb*=cc; }
  // faded paint, dust lying on flat parts, rain streaks down the walls, mud thrown up by the tracks, chips with rust round them
  float lie=max(0.,dot(n0,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)), fine=mn(op*23.), gr=mn(op*vec3(5.,1.6,5.))*fine; diffuseColor.rgb*=(.95+.5*gr+.12*big)*mix(1.,1.14,lie);
  float streak=smoothstep(.55,.85,mn(vec3(op.x*17.,op.y*.9,op.z*17.)))*(1.-lie)*(.4+.6*med); diffuseColor.rgb*=1.-.28*streak; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.19,.13),streak*.12);
  float dust=high?.34*lie*(.4+.8*big)+.1*med:max(smoothstep(1.2,.15,op.y+.35*big)*(.45+.6*med),.5*lie*(.4+.8*big));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.215,.145),clamp(dust*.75,0.,.85));
  float mud=high?0.:smoothstep(.62,.72,mn(op*vec3(9.,9.,9.))*.55+mn(op*37.)*.35+smoothstep(.95,.25,op.y)*.28)*step(op.y,1.12); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.078,.05)*(.8+.4*fine),mud*.85);
  float spot=mn(op*42.), much=smoothstep(.5,.7,med), ch=smoothstep(.80,.84,spot)*much; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.075,.03),smoothstep(.72,.80,spot)*much*.55); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.06,.052),ch*.9);
  mR=dust*.2+mud*.15-.1*gr; mH=(mn(op*60.)*.0006+mud*.004-ch*.0006)*near;
}else if(mk==7){ // track steel caked with soil
  float g=mn(op*40.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.12,.08),smoothstep(.35,.7,g)); mR=.2*g; 
}else{ // gun steel and other hard parts
  mR+=(med-.5)*.16; diffuseColor.rgb*=.9+.2*med; if(layer<0) mH=mn(op*260.)*.00012*near;
}
if(mk==0||mk==3||mk==4){ // bare edges
  float cv=length(dFdx(n0))+length(dFdy(n0)), ps=length(pX)+length(pY), ou=dot(dFdx(n0),pX)+dot(dFdy(n0),pY); cv=ou>0.?cv/max(ps,1e-7):0.;
  float ew=cv*ps; wear=mix(1.,.3,smoothstep(.5,1.4,ew))*smoothstep(90.,420.,cv)*smoothstep(.25,.65,mn(op*70.)*.6+med*.5)*(1.-smoothstep(3.,9.,mdist));
  if(mk==0){ vec3 bare=vSurf.y>.45?vec3(.42,.41,.39):diffuseColor.rgb*1.7; diffuseColor.rgb=mix(diffuseColor.rgb,bare,wear*(vSurf.y>.45?.55:.35)); mR-=wear*.12; }
  else{ diffuseColor.rgb*=1.+wear*(mk==3?.55:.7); mR+=wear*.1; }
}
#ifdef CLOSE
float px=length(pX)+length(pY); vec3 sk=vec3(op.x*.8+op.y*.6,op.y*.8-op.x*.6,op.z+op.x*.13); // size of a pixel on the gun; no detail finer than that, or it sparkles
#define FINER(w) (1.-smoothstep(.3,.9,px/(w)))
bool check=fract(vSurf.z+.5)>.6; if(check){ // checkering and knurling: small pyramids between crossing cuts
  vec2 q=vec2(op.z*.83+op.y*.56,op.z*.83-op.y*.56)/.00125; vec2 t=1.-abs(fract(q)-.5)*2.; float pyr=min(t.x,t.y), f=FINER(.0012);
  diffuseColor.rgb*=mix(.80,.42+.75*smoothstep(0.,.55,pyr),f); mH+=smoothstep(0.,.8,pyr)*.00022*f*near; mR+=.10; }
if(mk==0&&vSurf.y>.3){ // the player's own gun: blued steel, machined lengthwise, rubbed thin where hands and cloth touch it, with a film of oil
  bool blued=vSurf.y<.93; float mill=(mn(sk*vec3(1400.,1400.,45.))-.5)*FINER(.0012), film=mn(sk*vec3(38.,38.,15.)+5.)*.6+mn(sk*vec3(90.,90.,40.)+1.)*.4, touch=smoothstep(.46,.74,mn(sk*vec3(22.,22.,9.)+9.)*.6+mn(sk*vec3(55.,55.,24.)+2.)*.4);
  diffuseColor.rgb*=1.+.20*mill; if(blued) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.200,.190,.180),touch*.30);
  float hair=0.; for(int i=0;i<2;i++){ float f=float(i); vec2 u=i==0?vec2((sk.x+sk.y)*330.+sk.z*24.,sk.z*26.):vec2((sk.y-sk.x)*170.-sk.z*150.,sk.z*40.+sk.x*60.); u.x+=mn(sk*14.+f*5.)*.9; float id=floor(u.x), h=mh(vec3(id,floor(u.y+f*.37),f+3.)), d=abs(fract(u.x)-.5), wd=max(fwidth(u.x)*.7,.02), y=fract(u.y+f*.37); hair=max(hair,(1.-smoothstep(0.,wd,d))*min(1.,.03/wd)*step(h,i==0?.10:.05)*smoothstep(0.,.2,y)*smoothstep(.9,.5,y)); }
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.44,.41),hair*.34);
  float rust=smoothstep(.72,.86,mn(sk*150.)*.4+mn(sk*430.)*.6)*smoothstep(.5,.8,mn(sk*31.+8.))*FINER(.003); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.064,.038),rust*.35);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.485,.46),wear*.55*smoothstep(.2,.6,mn(sk*vec3(80.,80.,30.)+13.)));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.040,.034,.027),smoothstep(.62,.25,vSurf.w)*.45); mR+=smoothstep(.62,.25,vSurf.w)*.22; // old oil and dust in the corners
  mR+=(film-.5)*.30+touch*(blued?.06:0.)+rust*.35-hair*.08-wear*.05; mH+=(mill*.000022-hair*.00003)*near;
}else if(mk==0){ // plastic: a dull shine, fingermarks
  float mark=mn(sk*vec3(60.,60.,40.)); mR+=(mark-.5)*.18; diffuseColor.rgb*=.92+.16*mn(sk*vec3(170.,170.,60.));
}else if(mk==3){ // walnut and beech: open pores along the grain, a few scratches, hand grease
  float pore=mn(sk*vec3(620.,620.,24.)), line=mn(sk*vec3(150.,150.,6.)+4.)*.6+mn(sk*vec3(330.,330.,11.)+4.)*.4, fig=mn(vec3(sk.xy*46.,sk.z*3.)+mn(sk*vec3(18.,18.,5.))*1.6), grease=smoothstep(.36,.74,mn(sk*vec3(15.,15.,6.)+3.)*.6+mn(sk*vec3(37.,37.,16.)+7.)*.4), pf=FINER(.0016);
  diffuseColor.rgb*=(.80+.36*line)*(.84+.30*fig)*(1.-.40*pf*smoothstep(.60,.80,pore)); diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.71,.66),grease*.6);
  vec2 u=vec2(sk.y*120.+sk.z*46.+mn(sk*17.)*1.2,sk.z*30.); float h=mh(vec3(floor(u),2.)), d=abs(fract(u.x)-.5), wd=max(fwidth(u.x)*.7,.02), cut=(1.-smoothstep(0.,wd,d))*min(1.,.035/wd)*step(h,.07)*smoothstep(0.,.25,fract(u.y))*smoothstep(1.,.6,fract(u.y));
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.6+vec3(.012,.008,.005),cut*.6); diffuseColor.rgb*=mix(.62,1.,smoothstep(.2,.7,vSurf.w));
  mR+=-.12*grease+.14*pf*smoothstep(.6,.8,pore)+.1*cut+(fig-.5)*.10; mH-=(pf*smoothstep(.6,.8,pore)*.00005+cut*.00008)*near;
}else if(mk==4){ // the sling: worn pale along its edges, cracked where it bends
  float crack=smoothstep(.66,.76,mn(op*vec3(210.,210.,520.))); diffuseColor.rgb*=1.-.22*crack; mH-=crack*.00005*near; mR+=(mn(op*70.)-.5)*.2;
}else if(mk==2&&mapped){ // earth and gun oil worked into the lines of the hands
  float fine=mn(op*150.), smear=mn(op*32.+6.); float dirt=smoothstep(.50,.78,smear*.65+fine*.35)*.5; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.44,.36,.30),dirt);
  float lum=dot(diffuseColor.rgb,vec3(.4,.4,.2)); diffuseColor.rgb*=mix(1.,.72,smoothstep(.20,.07,lum)); mR+=(smear-.5)*.12;
}
#endif
mAO*=vSurf.w; diffuseColor.rgb=clamp(diffuseColor.rgb*mix(1.,mAO,mk==1?.8:.55),0.,1.);
if(uBurn>0.){ // burnt out: paint gone, rust, soot rising from below, pale ash where it was hottest
  float fire=mn(op*1.7+21.), grain=mn(op*31.); vec3 rust=mix(vec3(.105,.05,.026),vec3(.21,.095,.04),grain*.6+med*.4);
  vec3 dead=mix(rust,vec3(.024,.022,.021)*(1.+1.5*med),smoothstep(.38,.62,fire*.75+big*.3)); dead=mix(dead,vec3(.25,.235,.215)*(.6+.5*grain),smoothstep(.64,.8,mn(op*2.3+5.)*.8+med*.2)*.7);
  diffuseColor.rgb=mix(diffuseColor.rgb,dead*mix(1.,mAO,.5),uBurn*.94); }
`;
const NORMAL = `
{ vec3 nn=normal; float fd=faceDirection;
 if(mapped){ float nz=sqrt(max(.04,1.-dot(fN,fN))); nn=normalize(fN.x*NRM(DIR(vMap.x))+fN.y*NRM(DIR(vMap.y))+nz*n0)*fd; }
 nn=normalize(nn+gN*fd*(1.-smoothstep(4.,14.,mdist)));
 if(near>0.){ vec3 r1=cross(pY,nn), r2=cross(nn,pX); float dt=dot(pX,r1); nn=normalize(abs(dt)*nn-sign(dt)*(dFdx(mH)*r1+dFdy(mH)*r2)); }
 normal=nn;
 if(mk==1||mk==8||mk==9){ float rim=1.-max(0.,dot(nn,normalize(vViewPosition))); diffuseColor.rgb*=1.+.18*rim*rim*rim; }
}
`;

// Light that enters skin comes out a little further on, redder: the edge of a shadow on a face is soft and warm.
const SKIN_LIGHT = `
#if NUM_DIR_LIGHTS > 0
if(mk==2&&(mapped||vSurf.x>.2)){ float w=dot(normal,directLight.direction), t=max(0.,(w+.42)/1.42)-max(0.,w); reflectedLight.directDiffuse+=directLight.color*RECIPROCAL_PI*diffuseColor.rgb*vec3(1.,.42,.28)*t*.42; }
#endif
`;

export function makeMaterial(opts = {}, pictures = uniforms) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...opts });
  const burn = { value: 0 }; loadPictures();
  m.userData.burn = burn;
  m.onBeforeCompile = s => {
    s.uniforms.uBurn = burn; Object.assign(s.uniforms, pictures);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surf; attribute vec2 amap; varying vec4 vSurf; varying vec3 vOP; varying vec2 vMap;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=surf; vOP=position; vMap=amap;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,40.);') // at the rim of a triangle colours can run below zero, which glows green and pink
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vSurf.x+mR+uBurn*.3,.08,1.);')
      .replace('#include <metalnessmap_fragment>', 'bool worn=mk==1||mk==8||mk==9||mk==2||mk==17; float metalnessFactor=worn?0.:vSurf.y*(1.-uBurn);' /* cloth and skin keep their dirt there */)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORMAL)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif(mk==1||mk==8||mk==9) material.specularColor*=.22;' /* wool and canvas do not shine */)
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n' + SKIN_LIGHT)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mAO; reflectedLight.indirectSpecular*=mAO*mAO; reflectedLight.directDiffuse*=mix(1.,mAO,.35);');
  };
  m.customProgramCacheKey = () => 'ww-models-12';
  // three does not copy shader hooks when a material is cloned, so do it here
  m.clone = () => { const c = makeMaterial({}, pictures); const own = c.userData.burn; THREE.MeshStandardMaterial.prototype.copy.call(c, m); c.userData.burn = own; own.value = burn.value; return c; };
  return m;
}
