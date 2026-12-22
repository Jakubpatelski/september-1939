import sys;sys.path.insert(0,'/tmp/work')
from PIL import Image,ImageFilter;import numpy as np,io,base64,json
from hdr import rd
R='/tmp/work/raw/';out={};tot=0
def lin(a):return (a/255.)**2.2
def put(k,im,q,**kw):
  global tot
  b=io.BytesIO();im.save(b,'WEBP',quality=q,method=4,**kw);v=b.getvalue();out[k]='data:image/webp;base64,'+base64.b64encode(v).decode();tot+=len(v);print(k,im.size,len(v)//1024,'KB')
# name:(scan, target mean sRGB, saturation, contrast)
M={'plaster':('white_rough_plaster',(208,203,192),.8,.75),'brick':('medieval_red_brick',(136,92,72),1.1,1),'wood':('weathered_planks',(162,153,141),.45,1),'bark':('bark_brown_02',(150,140,126),.45,1),
'thatch':('thatch_roof_angled',(146,127,96),.6,1.1),'tile':('roof_09',(146,92,68),1.0,1),'stone':('stone_wall',(150,140,124),.8,1),'metal':('rusty_metal_02',(170,158,146),.45,.9),'sack':('hessian_230',(168,150,116),.9,1),
'dirt':('dirt_floor',(134,112,86),.75,1.5),'stony':('stony_dirt_path',(120,101,80),.7,.6),'grass':('forrest_ground_01',(98,98,56),1,1.05),'stubble':('withered_grass',(160,136,92),1,1.2),'burnt':('burned_ground_01',(62,55,48),.8,1),'gravel':('gravel_stones',(120,114,106),.8,1.5)}
rep={}
for k,(s,t,sat,con) in M.items():
  a=lin(np.asarray(Image.open(R+s+'_diff.jpg').convert('RGB')).astype(np.float32));m=a.mean((0,1));l=(a@[.3,.6,.1])[...,None];lm=l.mean()
  a=l+(a-l)*sat;m=a.mean((0,1));T=lin(np.array(t,float));a=T*np.clip(a/m,0,None)**con;a*=T/a.mean((0,1))
  put(k,Image.fromarray((np.clip(a,0,1)**(1/2.2)*255+.5).astype(np.uint8)),82)
  if k in('stony','burnt'):continue
  n=Image.open(R+s+'_nor_gl.jpg').convert('RGB');put(k+'N',n,80)
  put(k+'R',Image.open(R+s+'_arm.jpg').convert('RGB').resize((512,512),1),75)
def card(fs,size,gain,mul):
  ims=[]
  for f,g in zip(fs,gain):
    im=Image.open('/tmp/work/cards/'+f+'.png').convert('RGBA').resize(size,1);a=np.asarray(im).astype(np.float32);al=a[...,3:]/255;c=a[...,:3]
    p=im;fill=np.zeros_like(c);w=np.zeros_like(al)
    for r in (2,6,20,60):
      ca=np.asarray(Image.fromarray(np.uint8(c*al)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32);wa=np.asarray(Image.fromarray(np.uint8(al[...,0]*255)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)[...,None]/255
      z=(w<.02)&(wa>.02);fill=np.where(z,ca/np.maximum(wa,.02),fill);w=np.where(z,1,w)
    mean=(c*al).sum((0,1))/al.sum();fill=np.where(w<.02,mean,fill);c=np.where(al>.5,c,fill)
    c=np.clip(lin(c)*g*np.array(mul),0,1)**(1/2.2)*255;ims.append(np.concatenate([c,al*255],2))
  return Image.fromarray(np.uint8(np.clip(np.concatenate(ims,1),0,255)),'RGBA')
put('leaf',card(['leafA','leafB'],(768,768),(1.35,1.35),(1.12,1,.6)),82,exact=True)
put('pine',card(['pineA','pineB'],(768,768),(2.1,2.1),(.82,1.12,.7)),82,exact=True)
put('blades',card(['grassA','grassB'],(768,384),(1.9,.95),(1.1,1,.66)),82,exact=True)
h=rd(R+'cloudy.hdr');H,W=h.shape[:2];y,x=divmod(int(h.sum(2).argmax()),W);el=90-180*(y+.5)/H;print('sun el',el,'max',h.max(),'zenith',h[20].mean(0),'hor',h[H//2-30].mean(0))
h=np.roll(h,W//2-x,1)
# Lower the sun to the game's 28 degrees, then store the upper half only.
want=np.linspace(90,0,512);src=np.interp(want,[0,28.1,90],[0,el,90]);yy=(90-src)/180*H-.5;i=np.clip(yy.astype(int),0,H-2);f=(yy-i)[:,None,None];h=h[i]*(1-f)+h[i+1]*f
S=6.;rng=np.random.default_rng(1);e=np.clip(h/S,0,1)**(1/2.2)*255+rng.uniform(-.7,.7,h.shape)
put('sky',Image.fromarray(np.uint8(np.clip(e,0,255))),99)
import os;os.makedirs('/tmp/work/game/src/gfx',exist_ok=True)
open('/tmp/work/game/src/gfx/pictures.js','w').write('// Photo-scanned surfaces, plants and sky from Poly Haven (CC0). Made by tools/gfx/pack.py; see README.md.\nexport default '+json.dumps(out,indent=0)+';\n');print('total MB',tot/1e6)
