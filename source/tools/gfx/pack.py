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
'dirt':('dirt_floor',(134,112,86),.75,1.5),'grass':('forrest_ground_01',(98,98,56),1,1.05),'stubble':('withered_grass',(160,136,92),1,1.2),'burnt':('burned_ground_01',(62,55,48),.8,1),'gravel':('gravel_stones',(120,114,106),.8,1.5)}
rep={}
for k,(s,t,sat,con) in M.items():
  a=lin(np.asarray(Image.open(R+s+'_diff.jpg').convert('RGB')).astype(np.float32));m=a.mean((0,1));l=(a@[.3,.6,.1])[...,None];lm=l.mean()
  a=l+(a-l)*sat;m=a.mean((0,1));T=lin(np.array(t,float));a=T*np.clip(a/m,0,None)**con;a*=T/a.mean((0,1))
  put(k,Image.fromarray((np.clip(a,0,1)**(1/2.2)*255+.5).astype(np.uint8)),82)
  if k=='burnt':continue
  n=Image.open(R+s+'_nor_gl.jpg').convert('RGB');put(k+'N',n,80)
  put(k+'R',Image.open(R+s+'_arm.jpg').convert('RGB').resize((512,512),1),75)
# Plants and skies are made by pack-plants.py, the ground by pack-ground.py.
import os;os.makedirs('/tmp/work/game/src/gfx',exist_ok=True)
open('/tmp/work/game/src/gfx/pictures.js','w').write('// Photo-scanned surfaces from Poly Haven (CC0). Made by tools/gfx/pack.py; see README.md.\nexport default '+json.dumps(out,indent=0)+';\n');print('total MB',tot/1e6)
