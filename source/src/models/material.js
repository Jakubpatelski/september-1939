// One shared material. Surface detail (cloth folds, wood grain, camouflage, scratches, mud) is generated in the shader.
import * as THREE from 'three';
import { uniforms, loadPictures } from './pictures.js';

const NOISE = `
varying vec4 vSurf; varying vec3 vOP; varying vec2 vMap;
uniform sampler2D uFolds, uSkin; uniform mediump sampler2DArray uDetail;
uniform float uBurn;
float mh(vec3 p){ p=fract(p*.3183099+vec3(.1,.2,.3)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float mn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
const COLOR = `
bool high=vSurf.z>9.5; int mk=int(vSurf.z+.5)-(high?10:0); vec3 op=vOP; float mdist=length(vViewPosition); float near=1.-smoothstep(6.,22.,mdist);
float mH=0.; float mR=0.; float mAO=1.; float wear=0.; vec3 gN=vec3(0.); vec2 fN=vec2(0.); bool mapped=vMap.x>=0.;
float big=mn(op*3.1+7.), med=mn(op*11.);
// how directions on the surface run on screen
vec3 pX=dFdx(-vViewPosition), pY=dFdy(-vViewPosition), n0=normalize(vNormal); vec3 qx=cross(pY,n0), qy=cross(n0,pX);
#define DIR(c) (qx*dFdx(c)+qy*dFdy(c))
#define NRM(v) ((v)/max(length(v),1e-12))
int layer=mk==1||mk==8?0:mk==4?1:mk==3?2:(mk==0&&vSurf.y>.45)?3:mk==9?4:-1;
if(layer>=0){
  vec4 dt; float amt=layer==0?1.1:layer==1?.9:layer==2?.7:layer==3?.10:1.2;
  if(mapped){ vec2 u=vMap*vec2(10.6,3.6)*1.0; dt=texture(uDetail,vec3(u,float(layer))); vec2 k=(dt.gb-.5)*2.*amt; gN=k.x*NRM(DIR(vMap.x))-k.y*NRM(DIR(vMap.y)); }
  else{
    vec3 gx=DIR(op.x), gy=DIR(op.y), gz=DIR(op.z); vec3 w=vec3(1.)-vec3(dot(gx,gx),dot(gy,gy),dot(gz,gz))/max(max(dot(gx,gx),dot(gy,gy)),max(dot(gz,gz),1e-20)); w=pow(max(w,0.),vec3(3.))+1e-4; w/=w.x+w.y+w.z;
    vec2 sc=layer==2?vec2(1.9,5.5):layer==1?vec2(5.):layer==3?vec2(9.):layer==4?vec2(5.5):vec2(5.);
    vec4 a=texture(uDetail,vec3(vec2(op.z,op.y)*sc,float(layer))), b=texture(uDetail,vec3(vec2(op.z,op.x)*sc+.37,float(layer))), c=texture(uDetail,vec3((layer==2?op.xy*6.:op.xy*sc)+.71,float(layer)));
    dt=a*w.x+b*w.y+c*w.z; vec3 X=NRM(gx),Y=NRM(gy),Z=NRM(gz); vec2 ka=(a.gb-.5)*w.x,kb=(b.gb-.5)*w.y,kc=(c.gb-.5)*w.z;
    gN=2.*amt*((ka.x+kb.x)*Z-ka.y*Y-kb.y*X+kc.x*X-kc.y*Y);
  }
  float l=dt.r*2.; diffuseColor.rgb*=layer==2?pow(l,1.5):l; mR=(1.-l)*(layer==3?.5:layer==1?.45:.2);
}
if(mapped&&mk!=2){ vec4 fo=texture2D(uFolds,vMap); fN=fo.xy*2.-1.; mAO=fo.z; diffuseColor.rgb*=fo.w*2.; }
if(mk==1||mk==8||mk==9){ // cloth
  diffuseColor.rgb*=.94+.10*big+.03*med; 
  if(!mapped){ float f=mn(op*vec3(13.,21.,13.)); mH=f*.004*near; diffuseColor.rgb*=.9+.15*f; }
  // dust from the ground up, earth on knees, elbows and hem, sweat under the straps; dirt = how long this man has been out here
  float dirt=vSurf.y, fine=mn(op*vec3(30.,22.,30.)), patchy=fract(dirt*7.)>.5?med:1.-med;
  float knee=exp(-pow((op.y-.52)/.10,2.))*smoothstep(.02,-.05,op.z), elbow=exp(-pow((op.y-1.22)/.07,2.))*smoothstep(.27,.33,abs(op.x)), hem=exp(-pow((op.y-.80)/.05,2.))*.5;
  float dust=smoothstep(.75,.12,op.y)*.5+.16*smoothstep(.45,.75,patchy); float earth=(knee+elbow+hem)*smoothstep(.30,.65,patchy*.6+fine*.4);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.18,.12),clamp(dust*(.5+.7*fine)*dirt,0.,.7)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.062,.040),clamp(earth*dirt*.9,0.,.75));
  diffuseColor.rgb*=1.-.22*dirt*smoothstep(.5,.72,big)*smoothstep(1.05,1.25,op.y);
}else if(mk==2){ // skin
  if(mapped){ diffuseColor.rgb*=texture2D(uSkin,vec2(vMap.x,1.-vMap.y)).rgb; mR=-.12*smoothstep(.45,.8,mn(op*26.+3.)); }
  else diffuseColor.rgb*=.86+.2*mn(op*34.)+.08*med;
  float grime=smoothstep(.30,.95,mn(op*17.+vSurf.y*50.)*.6+mn(op*90.)*.4); diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.44,.37),grime*vSurf.y*.8);
  mH=(mn(op*900.)*.00010+mn(op*380.)*.00016)*near-(mapped?dot(diffuseColor.rgb,vec3(.0006)):0.)*near;
}else if(mk==3){ // wood: oiled, darker where it is handled
  diffuseColor.rgb*=.72+.45*mn(vec3(op.x*30.,op.y*30.,op.z*5.)+3.); mR+=(med-.5)*.12;
}else if(mk==4){ // leather
  float g=mn(op*45.); diffuseColor.rgb*=.75+.35*g*med+.15*big; float ld=smoothstep(.42,.0,op.y)*(.35+.65*mn(op*vec3(19.,11.,19.)))*(.7+.5*mn(op*90.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.155,.105),clamp(ld*.55,0.,.6)); mR+=ld*.3; mR+=(g-.5)*.2;
}else if(mk==5||mk==6){ // vehicle paint
  if(mk==5){ vec3 q=op*vec3(1.1,1.5,1.0)+.22*vec3(mn(op*2.6),mn(op*2.6+4.),mn(op*2.6+8.));
    float a=mn(q*1.25+11.), b=mn(q*1.3+31.); vec3 sand=vec3(.36,.30,.175),green=vec3(.075,.10,.045),brown=vec3(.135,.075,.04);
    vec3 cc=mix(sand,green,smoothstep(.49,.515,a)); cc=mix(cc,brown,smoothstep(.55,.575,b)); diffuseColor.rgb*=cc; }
  float gr=mn(op*vec3(5.,1.6,5.))*mn(op*23.); diffuseColor.rgb*=.82+.4*gr+.06*med;
  float dust=high?.12*med:smoothstep(1.15,.1,op.y+.35*big)*(.35+.65*med); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.155,.10),dust*.6);
  float ch=smoothstep(.80,.86,mn(op*42.))*smoothstep(.5,.7,med); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.075,.065),ch*.8); mR=dust*.15-.1*gr; mH=mn(op*60.)*.0006*near;
}else if(mk==7){ // track steel caked with soil
  float g=mn(op*40.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.12,.08),smoothstep(.35,.7,g)); mR=.2*g; 
}else{ // gun steel and other hard parts
  mR+=(med-.5)*.16; diffuseColor.rgb*=.9+.2*med; if(layer<0) mH=mn(op*260.)*.00012*near;
}
if(mk==0||mk==3||mk==4){ // bare edges
  float cv=length(dFdx(n0))+length(dFdy(n0)), ps=length(pX)+length(pY), ou=dot(dFdx(n0),pX)+dot(dFdy(n0),pY); cv=ou>0.?cv/max(ps,1e-7):0.;
  wear=smoothstep(90.,420.,cv)*smoothstep(.25,.65,mn(op*70.)*.6+med*.5)*(1.-smoothstep(3.,9.,mdist));
  if(mk==0){ vec3 bare=vSurf.y>.45?vec3(.42,.41,.39):diffuseColor.rgb*1.7; diffuseColor.rgb=mix(diffuseColor.rgb,bare,wear*(vSurf.y>.45?.55:.35)); mR-=wear*.12; }
  else{ diffuseColor.rgb*=1.+wear*(mk==3?.55:.7); mR+=wear*.1; }
}
mAO*=vSurf.w; diffuseColor.rgb=clamp(diffuseColor.rgb*mix(1.,mAO,mk==1?.8:.55),0.,1.);
if(uBurn>0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.016,.015)*(1.+2.*med)+vec3(.09,.035,.012)*smoothstep(.55,.8,big),uBurn*.93);
`;
const NORMAL = `
{ vec3 nn=normal; float fd=faceDirection;
 if(mapped&&mk!=2){ float nz=sqrt(max(.04,1.-dot(fN,fN))); nn=normalize(fN.x*NRM(DIR(vMap.x))+fN.y*NRM(DIR(vMap.y))+nz*n0)*fd; }
 nn=normalize(nn+gN*fd*(1.-smoothstep(4.,14.,mdist)));
 if(near>0.){ vec3 r1=cross(pY,nn), r2=cross(nn,pX); float dt=dot(pX,r1); nn=normalize(abs(dt)*nn-sign(dt)*(dFdx(mH)*r1+dFdy(mH)*r2)); }
 normal=nn;
 if(mk==1||mk==8||mk==9){ float rim=1.-max(0.,dot(nn,normalize(vViewPosition))); diffuseColor.rgb*=1.+.55*rim*rim*rim; }
}
`;

// Light that enters skin comes out a little further on, redder: the edge of a shadow on a face is soft and warm.
const SKIN_LIGHT = `
#if NUM_DIR_LIGHTS > 0
if(mk==2){ float w=dot(normal,directLight.direction), t=max(0.,(w+.42)/1.42)-max(0.,w); reflectedLight.directDiffuse+=directLight.color*RECIPROCAL_PI*diffuseColor.rgb*vec3(1.,.34,.20)*t*.75; }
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
      .replace('#include <metalnessmap_fragment>', 'bool worn=mk==1||mk==8||mk==9||mk==2; float metalnessFactor=worn?0.:vSurf.y*(1.-uBurn);' /* cloth and skin keep their dirt there */)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORMAL)
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n' + SKIN_LIGHT)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mAO; reflectedLight.indirectSpecular*=mAO*mAO; reflectedLight.directDiffuse*=mix(1.,mAO,.35);');
  };
  m.customProgramCacheKey = () => 'ww-models-3';
  // three does not copy shader hooks when a material is cloned, so do it here
  m.clone = () => { const c = makeMaterial({}, pictures); const own = c.userData.burn; THREE.MeshStandardMaterial.prototype.copy.call(c, m); c.userData.burn = own; own.value = burn.value; return c; };
  return m;
}
