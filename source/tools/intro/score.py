# Run after say.py and sfx.mjs in the same folder. Then: ffmpeg -i mix.wav -af loudnorm=I=-17:TP=-1.5:LRA=14 -c:a libmp3lame -b:a 96k intro.mp3, and put it in sound.js as base64.
import numpy as np, json, soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt, resample_poly
R=44100; T=158; N=T*R; rng=np.random.default_rng(39)
dry=np.zeros((N,2),'f4'); wet=np.zeros((N,2),'f4')
hz=lambda m:440*2**((m-69)/12)
def put(x,t,g,pan=0,send=.5):
    o=int(t*R); n=min(len(x),N-o)
    if n<=0:return
    s=np.stack([x[:n]*np.cos((pan+1)*np.pi/4),x[:n]*np.sin((pan+1)*np.pi/4)],1)*g
    dry[o:o+n]+=s; wet[o:o+n]+=s*send
def lp(x,f,o=2): return sosfilt(butter(o,f,fs=R,output='sos'),x)
def strings(m,d,att=1.5,rel=2,bright=900,vib=.004,n=5):
    L=int((d+rel)*R); t=np.arange(L)/R; out=np.zeros(L); f=hz(m)
    for i in range(n):
        v=1+vib*np.sin(2*np.pi*(4.7+.3*i)*t+i)*np.clip(t/2,0,1)+rng.normal(0,.0016)
        ph=np.cumsum(f*v)/R+rng.random()
        for h in range(1,min(14,int(5000/f)+1)): out+=np.sin(2*np.pi*h*ph)/h**1.15*np.exp(-h*f/ (bright*2.2))
    noise=lp(rng.normal(0,1,L),2500)*.03
    e=np.clip(t/att,0,1)**1.5*np.clip((d+rel-t)/rel,0,1)**1.5
    return (out/n+noise)*e*.5
def piano(m,d=6,g=1):
    L=int(d*R); t=np.arange(L)/R; f=hz(m); x=np.zeros(L)
    for h in range(1,9):
        fh=f*h*np.sqrt(1+.0004*h*h)
        if fh>6000:break
        x+=np.sin(2*np.pi*fh*t)*np.exp(-t*(.55+.35*h)*(f/200)**.4)/h**1.6
    k=lp(rng.normal(0,1,L),700)*np.exp(-t*60)*.5
    return (x+k)*np.clip(t/.006,0,1)*g*np.clip((d-t)/.5,0,1)
def drum(d=1.6,f0=75,f1=38):
    t=np.arange(int(d*R))/R; f=f1+(f0-f1)*np.exp(-t*22)
    return np.sin(2*np.pi*np.cumsum(f)/R)*np.exp(-t*3.6)+lp(rng.normal(0,1,len(t)),300)*np.exp(-t*18)*.8
# 1 dawn: bare fifth, a few notes
put(strings(38,15,3,3,400),1,.16); put(strings(45,13,4,3,400),3,.09,.3)
for t,m in [(1.5,62),(3,69),(5.6,65),(8.4,64),(11.4,62)]: put(piano(m),t,.16,.15,.9)
put(strings(39,5,3,1,500),11,.13,-.3)
# 2 battle: pulse
b=60/92; t=16.2; i=0
while t<25.4:
    k=i%8; a=.12+.05*min(1,(t-16)/6)
    m=[38,38,39,38,38,41,39,38][k]
    put(strings(m,.1,.012,.22,1500,0,3),t,a*2.0,-.2,.25)
    if k in(0,3,6): put(drum(),t,.32 if k==0 else .2,0,.35)
    t+=b/2; i+=1
for t,ch in [(16.2,(50,57)),(21.4,(51,58)),(26,(38,50,57)),(29.4,(34,50,53))]:
    for j,m in enumerate(ch): put(strings(m,4.6 if t<25 else 3.2,.8,1.2,1100 if t<25 else 600),t,.13,(-.4,.4,0)[j])
# 3 map
for t,ch in [(32.6,(38,53,57)),(36.4,(34,53,58)),(40,(31,55,58)),(43.2,(33,52,57))]:
    for j,m in enumerate(ch): put(strings(m,3.6,1,1.6,800),t,.12 if j else .17,(0,-.4,.4)[j])
t=33
while t<45: put(drum(1.2,60,36),t,.14); t+=b*2
# 4 Pilecki: a solo line over held chords
for t,d,ch in [(47,6.2,(38,50,57)),(53.4,4,(34,50,53)),(57.6,3.8,(41,48,57)),(61.6,3.2,(33,49,52)),(65,5.6,(38,53,57)),(70.8,3.4,(43,50,58)),(74.2,3,(45,52,57))]:
    for j,m in enumerate(ch): put(strings(m,d,1.2,1.6,600),t,.1 if j else .13,(0,-.5,.5)[j])
for t,d,m in [(47.8,2.6,62),(50.6,1.3,64),(52,2.6,65),(54.8,2.6,62),(57.6,1.9,69),(59.6,1.8,67),(61.6,3,64),(65.2,1.9,65),(67.2,1.9,69),(69.2,1.6,70),(71,3.4,74),(74.4,2,73)]:
    put(strings(m,d,.35,.8,1500,.006,3),t,.12,.1,.9)
# 5 the camps: almost nothing. One low note for each place.
put(strings(38,13,3,3,300),76.8,.07); put(strings(39,8,4,3,300),79,.07,.4)
for k,t in enumerate([83.0,83.9,84.8,85.7,86.6]): put(piano([50,51,50,48,38][k],5),t,.22,(-.3,.2,.3,.1,-.2)[k],1.1)
# 6 the lights: grows with each group, then stops
put(piano(74),89,.15,0,1.2)
for t,d,ch in [(92.4,4.6,(38,57,62)),(97,4.6,(34,58,62)),(101.6,4.4,(31,58,62,67)),(106,4,(36,57,60,64)),(110,3.6,(33,57,61,64)),(113.6,5.4,(38,57,62,65,69))]:
    for j,m in enumerate(ch): put(strings(m,d,1.6,2,700+(t-92)*28),t,(.12 if j else .17)*(1+(t-92)/50),(0,-.5,.5,-.2,.3)[j],.9)
for i,t in enumerate(np.arange(93,117.5,1.3)): put(piano([74,69,65,69,77,74,70,67][i%8]),t,.075+.0015*i,((i*.37)%1)-.5,1.2)
# 7 end of the war
for t,d,ch in [(120.6,5,(38,50,57)),(125.6,4.6,(34,50,57)),(130.4,5,(43,50,55,58))]:
    for j,m in enumerate(ch): put(strings(m,d,1.6,2.6,500),t,.1,(0,-.4,.4,.1)[j],.8)
# 8 dawn again, left open
put(strings(38,18,3,4,350),135.5,.13); put(strings(45,17,4,4,400),137,.08,.3)
for t,m in [(136,62),(137.6,69),(140,65),(142.4,64),(144.6,69),(147.6,76),(150.6,74)]: put(piano(m,7),t,.17,.1,1)
put(strings(64,8,2.5,5,900),145,.05,-.2,1)
# hall
L=int(3.6*R); tt=np.arange(L)/R
ir=np.stack([lp(rng.normal(0,1,L),4200)*np.exp(-tt*1.9)*np.clip(tt/.02,0,1) for _ in range(2)],1); ir/=np.sqrt((ir**2).sum(0))
w=np.stack([fftconvolve(wet[:,c],ir[:,c])[:N] for c in range(2)],1)
music=dry+w*.75
hp=butter(3,46,'high',fs=R,output='sos'); music=sosfilt(hp,music,axis=0)
sfx=np.fromfile('sfx.f32','f4').reshape(-1,2)[:N]
sp=np.stack([fftconvolve(sfx[:,c],ir[:int(1.4*R),c])[:N] for c in range(2)],1); sfx=sfx*.8+sp*.12
# narrator
vo=np.zeros(N); duck=np.zeros(N)
for k,t,d in json.load(open('lines_at.json')):
    x,r=sf.read(f'v_{k}.wav'); assert abs(len(x)/r-d)<.03,(k,len(x)/r,d)
    x=resample_poly(x,R,r); x=sosfilt(butter(2,75,'high',fs=R,output='sos'),x); x*=.105/np.sqrt((x[abs(x)>.01]**2).mean()); o=int(t*R)
    vo[o:o+len(x)]+=x; duck[max(0,o-int(.25*R)):o+len(x)+int(.2*R)]=1
sm=lp(duck,2.2,1); sm=np.clip(sm,0,1)[:,None]
room=fftconvolve(vo,ir[:int(.5*R),0])[:N]*.035
v=np.stack([vo+room]*2,1)
def rms(x,a,b): return 20*np.log10(np.sqrt((x[int(a*R):int(b*R)]**2).mean())+1e-9)
tt=np.arange(N)/R
lev=np.interp(tt,[0,31,34,46,48,75,77,88,90,119,121,134,137,158],[.6,.6,.85,.85,1.15,1.15,.55,.55,.62,.62,1.2,1.2,.7,.7])[:,None]
music=music*lev/.8; sfx*=.72
mix=music*.8*(1-.42*sm)+sfx*(1-.6*sm)+v*1.25
mix[-int(3*R):]*=np.linspace(1,0,int(3*R))[:,None]
mix=np.tanh(mix*1.15)/1.0; mix*=.89/abs(mix).max()
sf.write('mix.wav',mix.astype('f4'),R)
for a,b2 in [(3,16),(16,32),(33,46),(47,75),(77,88),(89,119),(121,134),(136,150)]: print(a,b2,'music %.1f sfx %.1f voice %.1f mix %.1f'%(rms(music*.8,a,b2),rms(sfx,a,b2),rms(v*1.25,a,b2),rms(mix,a,b2)))
