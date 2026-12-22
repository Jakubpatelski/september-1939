// One shared material. Surface detail (cloth folds, wood grain, camouflage, scratches, mud) is generated in the shader.
import * as THREE from 'three';

const NOISE = `
varying vec4 vSurf; varying vec3 vOP;
uniform float uBurn;
float mh(vec3 p){ p=fract(p*.3183099+vec3(.1,.2,.3)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float mn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
const COLOR = `
bool high=vSurf.z>9.5; int mk=int(vSurf.z+.5)-(high?10:0); vec3 op=vOP; float mdist=length(vViewPosition); float near=1.-smoothstep(6.,22.,mdist);
float mH=0.; float mR=0.;
float big=mn(op*3.1+7.), med=mn(op*11.);
if(mk==1){ // cloth
  vec3 q=op+.05*vec3(med,mn(op*9.+3.),big);
  float f=mn(q*vec3(13.,21.,13.)), f2=mn(q*vec3(30.,52.,30.)+5.); f=mix(f,1.-abs(f*2.-1.),.35);
  mH=(f*.0085+f2*.0026)*near; diffuseColor.rgb*=.80+.2*f+.08*f2+.12*big;
  if(mdist<5.){ float w=sin(op.x*1500.+op.z*900.)*sin(op.y*1700.); diffuseColor.rgb*=1.+.05*w*(1.-smoothstep(1.5,5.,mdist)); }
  float mud=smoothstep(.62,.0,op.y)*smoothstep(.35,.75,mn(op*14.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.095,.06),mud*.55);
}else if(mk==2){ // skin
  diffuseColor.rgb*=.9+.2*mn(op*34.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.075,.05),smoothstep(.58,.85,mn(op*20.+9.))*.35); mH=mn(op*220.)*.0004*near;
}else if(mk==3){ // wood
  float g=mn(vec3(op.x*160.+med*5.,op.y*110.+big*6.,op.z*7.)); float g2=mn(vec3(op.x*620.+g*3.,op.y*430.+g*3.,op.z*16.)), kn=mn(vec3(op.x*30.,op.y*30.,op.z*5.)+3.);
  diffuseColor.rgb*=(.55+.6*g)*(.72+.42*g2)*(.75+.5*kn); mR=(g-.5)*.16; mH=g*.0003*near;
}else if(mk==4){ // leather
  float g=mn(op*70.); diffuseColor.rgb*=.78+.4*g*med+.1; mR=(g-.5)*.25; mH=(g*.0012+med*.002)*near;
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
  float s=mn(op*vec3(240.,240.,36.)); mR=(s-.5)*.16+(med-.5)*.14; diffuseColor.rgb*=.9+.2*med;
}
diffuseColor.rgb*=mix(1.,vSurf.w,.55);
if(uBurn>0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.016,.015)*(1.+2.*med)+vec3(.09,.035,.012)*smoothstep(.55,.8,big),uBurn*.93);
`;
const NORMAL = `
if(near>0.){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1);
 vec3 gd=sign(dt)*(dFdx(mH)*r1+dFdy(mH)*r2); normal=normalize(abs(dt)*normal-gd); }
`;

export function makeMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...opts });
  const burn = { value: 0 };
  m.userData.burn = burn;
  m.onBeforeCompile = s => {
    s.uniforms.uBurn = burn;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surf; varying vec4 vSurf; varying vec3 vOP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=surf; vOP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vSurf.x+mR+uBurn*.3,.08,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y*(1.-uBurn);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORMAL)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=vSurf.w; reflectedLight.indirectSpecular*=vSurf.w*vSurf.w;');
  };
  m.customProgramCacheKey = () => 'ww-models-1';
  // three does not copy shader hooks when a material is cloned, so do it here
  m.clone = () => { const c = makeMaterial(); const own = c.userData.burn; THREE.MeshStandardMaterial.prototype.copy.call(c, m); c.userData.burn = own; own.value = burn.value; return c; };
  return m;
}
