# The view round a real battlefield, drawn from public height data, for src/gfx/pictures-far.js.
# 1. python3 panorama.py fetch            loads the heights (Terrain Tiles on AWS) into the current folder
# 2. python3 panorama.py ankenes ankenes  draws one place: ankenes.png, and ankenes-look.jpg to judge it by
# 3. python3 panorama.py pack <file.js>   packs the pictures of all places. Needs numpy, scipy and Pillow.
# Heights: Norway (c) Kartverket, CC BY 4.0. Italy: SRTM (U.S. Geological Survey) and EU-DEM (Copernicus).
import os,base64,urllib.request
from io import BytesIO
from concurrent.futures import ThreadPoolExecutor
import sys,math,numpy as np,time
from scipy.ndimage import map_coordinates,gaussian_filter,zoom
from PIL import Image
def get(name,la,lo,z,n):
    k=2**z; cx=(lo+180)/360*k; cy=(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*k
    x0=int(cx)-n; y0=int(cy)-n; w=2*n+1; out=np.zeros((w*256,w*256),np.float32)
    def one(a):
        i,j=a
        for t in range(4):
            try: b=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x0+i}/{y0+j}.png',timeout=30).read(); break
            except Exception as e: err=e
        else: print('miss',i,j,err); return
        p=np.asarray(Image.open(BytesIO(b)).convert('RGB')).astype(np.float32); out[j*256:j*256+256,i*256:i*256+256]=p[...,0]*256+p[...,1]+p[...,2]/256-32768
    with ThreadPoolExecutor(24) as e: list(e.map(one,[(i,j) for i in range(w) for j in range(w)]))
    m=40075016.7*math.cos(math.radians(la))/k/256
    np.savez(f'{name}{z}.npz',h=out,c=np.array([(cx-x0)*256,(cy-y0)*256]),m=m); print(name,z,out.shape,m,out.min(),out.max())
if sys.argv[1]=='fetch':
    for name,la,lo in (('ank',68.4215,17.372),('cas',41.4935,13.807)):
        get(name,la,lo,12,3 if name=='ank' else 2); get(name,la,lo,10,4 if name=='ank' else 2)
    sys.exit()
if sys.argv[1]=='pack':
    o="// The mountains round two real battlefields, drawn by tools/gfx/panorama.py from public height data.\n// Norway terrain data (c) Kartverket (CC BY 4.0). Italy: SRTM, U.S. Geological Survey (public domain), and EU-DEM, produced using Copernicus data and information funded by the European Union.\nexport default {\n"
    for k in ('ankenes','cassino'):
        b=BytesIO(); Image.open(k+'.png').save(b,'webp',quality=92,method=6); o+=f'"far-{k}": "data:image/webp;base64,{base64.b64encode(b.getvalue()).decode()}",\n'
    open(sys.argv[2],'w').write(o+'};\n'); sys.exit()
S={
'ankenes':dict(d='ank',eye=350,north=(.2,-.98),sun=(.8,.27,-.34),lo=-1.5,hi=17,near=700,stretch=1.5,sunc=(.80,.63,.47),sky=(.27,.33,.46),haze=(.58,.59,.66),far=26000,kind='snow'),
'cassino':dict(d='cas',eye=610,north=(.35,.94),sun=(.52,.62,.42),lo=-3,hi=12,near=700,stretch=1.25,sunc=(1.0,.93,.80),sky=(.36,.44,.56),haze=(.55,.60,.64),far=17000,kind='spring'),
}
name,out=sys.argv[1:3]; o=S[name]; W,H,SS=4096,256,2; t0=time.time()
rng=np.random.default_rng(3)
def fractal(n,o0,oct,fall=.5):
    a=np.zeros((n,n),np.float32); w=1
    for k in range(oct):
        s=o0*2**k
        if s>n: break
        g=rng.random((s,s)).astype(np.float32); g=np.pad(g,3,mode='wrap'); f=n/s; b=zoom(g,f,order=3)[int(3*f):int(3*f)+n,int(3*f):int(3*f)+n]
        a+=(1-abs(b*2-1)*1.0)*w if k<9 else b*w; w*=fall
    return a/a.std()
def load(z):
    q=np.load(f"{o['d']}{z}.npz"); h=q['h']
    if z==12: # two sources of heights meet at the edges of some tiles, a metre or more apart
        n=h.shape[0]; e=np.abs((np.arange(n)+128)%256-128); k=np.exp(-(np.minimum(e[:,None],e[None])/7.)**2).astype(np.float32); h=h*(1-k)+gaussian_filter(h,9)*k
    return h,q['c'],float(q['m'])
sv=np.array(o['sun'],float); sv/=np.linalg.norm(sv); N=np.array(o['north'],float); N/=np.linalg.norm(N); E=np.array([-N[1],N[0]])
se,sn,su=sv[0]*E[0]+sv[2]*E[1],sv[0]*N[0]+sv[2]*N[1],sv[1]
def shade(h,m):
    # the ground in light and shadow, seen from above: colour for every point of the height map
    gy,gx=np.gradient(h,m); up=1/np.sqrt(1+gx*gx+gy*gy); lam=np.clip((-gx*se+gy*sn+su)*up,0,None)
    # shadow: walk towards the sun
    n=h.shape[0]; ii,jj=np.mgrid[0:n,0:n].astype(np.float32); sh=np.ones_like(h); L=math.hypot(se,sn)
    for d in [2,4,7,11,16,23,32,44,60,80,105,135]:
        p=map_coordinates(h,[ii-sn/L*d,jj+se/L*d],order=1,mode='nearest'); sh=np.minimum(sh,np.clip(1-(p-h-d*m*su/L)/(m*1.5+d*m*.03),0,1))
    ao=np.clip(1+(h-gaussian_filter(h,300/m))/420,.55,1.15)
    return up,lam*sh,ao
lay=[]
for z in (12,10):
    h,c,m=load(z); n=h.shape[0]; det=fractal(n,int(n*m/420),8,.72); fine=fractal(n,int(n*m/130),6,.8)
    g=np.hypot(*np.gradient(gaussian_filter(h,60/m if m<60 else 1),m)); st=np.clip(g*1.6,0.03,1.1)*(h>2); h=h+st*(det*13+fine*5) if z==12 else h+st*(det*22+fine*12); h2=h*o['stretch']
    up,lam,ao=shade(h2,m); lay.append(dict(h=h2,raw=h,c=c,m=m,up=up,lam=lam,ao=ao,det=fine*.7+det*.5))
print('light',time.time()-t0)
w=W*SS; a=(np.arange(w)+.5)/w*2*math.pi; dx,dz=np.cos(a),np.sin(a); de=dx*E[0]+dz*E[1]; dn=dx*N[0]+dz*N[1]
R=[o['near']]
while R[-1]<62000: R.append(R[-1]+max(7,R[-1]*.0026))
R=np.array(R); lim=[lay[0]['m']*(min(lay[0]['c'][0],lay[0]['c'][1],lay[0]['h'].shape[0]-lay[0]['c'][0],lay[0]['h'].shape[0]-lay[0]['c'][1])-3),lay[1]['m']*(min(lay[1]['c'][0],lay[1]['c'][1],lay[1]['h'].shape[0]-lay[1]['c'][0],lay[1]['h'].shape[0]-lay[1]['c'][1])-3)]; R=R[R<lim[1]]
F={k:np.empty((len(R),w),np.float32) for k in('h','raw','up','lam','ao','det')}
for i,r in enumerate(R):
    l=lay[0] if r<lim[0] else lay[1]; y=l['c'][1]-dn*r/l['m']; x=l['c'][0]+de*r/l['m']
    for k in F: F[k][i]=map_coordinates(l[k],[y,x],order=1)
print('sample',len(R),lim,time.time()-t0)
eye=o['eye']*o['stretch']; T=(F['h']-eye-(R[:,None]**2)/(2*6371000*1.16))/R[:,None]; C=np.maximum.accumulate(T,0)
hh=H*SS; tl,th=math.tan(math.radians(o['lo'])),math.tan(math.radians(o['hi'])); v=th-(np.arange(hh)+.5)/hh*(th-tl)
idx=np.stack([np.searchsorted(C[:,j],v) for j in range(w)],1); hit=idx<len(R); ix=np.minimum(idx,len(R)-1); col=np.arange(w)[None]
G={k:F[k][ix,col] for k in F}; dist=R[ix]
print('see',time.time()-t0, 'top angle',math.degrees(math.atan(C[-1].max())))
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mix(a,b,t): return a*(1-t[...,None])+b*t[...,None]
c3=lambda *q:np.array(q,np.float32)
raw,up,det=G['raw'],G['up'],G['det']; px=rng.normal(size=raw.shape).astype(np.float32); px=gaussian_filter(px,.8)*2.2
rock=mix(c3(.115,.115,.125),c3(.20,.19,.185),np.clip(.5+det*.25+px*.12,0,1))
if o['kind']=='snow':
    wood=c3(.055,.062,.05)*(1+.25*px[...,None]); heath=mix(c3(.13,.115,.08),c3(.17,.15,.11),np.clip(.5+px*.2,0,1))
    base=mix(wood,heath,sm(230,420,raw+det*60)); base=mix(base,rock,sm(.80,.70,up))
    snow=sm(-90,130,raw-430+det*120+px*30)*sm(.66,.80,up+det*.035+px*.02); base=mix(base,c3(.86,.88,.92),snow)
    base=mix(base,c3(.20,.25,.31),((raw<3)).astype(np.float32))
else:
    green=mix(c3(.075,.095,.04),c3(.16,.17,.085),np.clip(.5+det*.3+px*.12,0,1)); field=mix(c3(.17,.18,.08),c3(.27,.24,.14),np.clip(.5+px*.3,0,1))
    base=mix(field,green,np.maximum(sm(120,260,raw),sm(.985,.95,up))); lime=mix(c3(.30,.29,.265),c3(.40,.385,.35),np.clip(.5+px*.2,0,1))
    base=mix(base,lime,np.clip(sm(.88,.74,up+det*.03)+sm(900,1500,raw+det*120)*.6,0,.92)); base=mix(base,c3(.8,.82,.86),sm(1750,2000,raw+det*80)*sm(.6,.75,up)*.8)
lit=base*(G['lam'][...,None]*c3(*o['sunc'])*1.5+c3(*o['sky'])*G['ao'][...,None]*(.55+.45*up[...,None]))
fog=1-np.exp(-(np.maximum(dist-1000,0)/o['far'])**.9*np.exp(-np.maximum(G['h'],0)/2600)); low=np.exp(-np.maximum(G['h'],0)/170)*sm(1500,9000,dist)*.55
fog=1-(1-fog)*(1-low); im=lit*(1-fog[...,None])+c3(*o['haze'])*fog[...,None]
im=np.where(im<=.0031308,im*12.92,1.055*np.clip(im,1e-5,1)**(1/2.4)-.055); foot=sm(.90,1,(np.arange(hh)/hh))[:,None]; hz=c3(*o['haze']); hz=1.055*hz**(1/2.4)-.055; im=im*(1-foot[...,None])+hz*foot[...,None]; A=hit.astype(np.float32)
im=np.concatenate([np.clip(im,0,1)*A[...,None],A[...,None]],-1).reshape(H,SS,W,SS,4).mean((1,3)); al=np.maximum(im[...,3:],1e-4); rgb=im[...,:3]/al
# carry the colour of the crest up into the sky, so that no dark line shows at the edge
for y in range(H-2,-1,-1): k=(im[y,:,3]<.02)[:,None]; rgb[y]=np.where(k,rgb[y+1],rgb[y])
Image.fromarray((np.concatenate([rgb,im[...,3:]],-1)*255+.5).astype(np.uint8)).save(out+'.png'); print('done',time.time()-t0)
bg=np.array([.72,.78,.86]); p=(rgb*im[...,3:]+bg*(1-im[...,3:]))*255; p=p.astype(np.uint8); Image.fromarray(np.concatenate([p[:,i*1365:(i+1)*1365] for i in range(3)])).save(out+'-look.jpg',quality=90)
