# python3 record.py <part> <parts>: speaks every line in src/fx/lines.js, makes it a shout, keeps the take speech recognition understands best.
import sys,json,re,os,difflib,unicodedata,numpy as np,pyworld as pw,scipy.signal as ss,sherpa_onnx,soundfile as sf
import speak as gen
part,parts=int(sys.argv[1]),int(sys.argv[2])
jobs=[j for j in json.load(open('jobs.json')) if j['lang']==['pl','de'][part]]
if part==0: jobs.sort(key=lambda j:j['style']!='shout');os.makedirs('takes',exist_ok=True)
R=22050
W='wm/sherpa-onnx-whisper-medium/medium-'
asr={l:sherpa_onnx.OfflineRecognizer.from_whisper(encoder=W+'encoder.int8.onnx',decoder=W+'decoder.int8.onnx',tokens=W+'tokens.txt',language=l,num_threads=2) for l in sorted({j['lang'] for j in jobs})}
def hear(x,l):
    s=asr[l].create_stream();y=np.concatenate([np.zeros(6000),x,np.zeros(9000)]).astype(np.float32);s.accept_waveform(R,y);asr[l].decode_stream(s);return s.result.text
norm=lambda t:re.sub(r'[^\w ]','',t.lower()).strip()
def shout(x,r,raise_to,style='shout'):
    x=ss.resample_poly(x.astype(np.float64),R,r)
    e=np.convolve(np.abs(x),np.ones(400)/400,'same');k=np.where(e>e.max()*.03)[0];x=x[max(0,k[0]-300):k[-1]+900]
    f,t=pw.harvest(x,R,f0_floor=65,f0_ceil=420);sp=pw.cheaptrick(x,f,t,R);ap=pw.d4c(x,f,t,R)
    v=f>0
    if v.sum()>5:
        m=np.median(f[v]);g=f.copy();g[v]=np.clip(raise_to*(f[v]/m)**1.25,.6*raise_to,1.75*raise_to);f=g
    if style!='shout':   # a frightened voice shakes
        k=np.arange(len(f))*.005;f=f*(1+.045*np.sin(2*np.pi*5.7*k+2*np.sin(k*3)))
    if style=='whisper': ap=1-(1-ap)*.55
    n=sp.shape[1];ix=np.arange(n)/1.05;lo=ix.astype(int);fr=ix-lo;sp=sp[:,lo]*(1-fr)+sp[:,np.minimum(lo+1,n-1)]*fr   # an open mouth lifts the formants
    y=pw.synthesize(f,np.ascontiguousarray(sp),ap,R)
    y=ss.sosfilt(ss.butter(2,190,'high',fs=R,output='sos'),y)
    y=y+{'shout':1.1,'scared':.7,'whisper':.3}[style]*ss.sosfilt(ss.butter(2,[1300,3800],'band',fs=R,output='sos'),y)      # loud voices are brighter
    env=np.sqrt(ss.sosfiltfilt(ss.butter(1,12,'low',fs=R,output='sos'),y*y).clip(1e-9));y=y/(env+.12*env.max())**{'shout':.6,'scared':.45,'whisper':.3}[style]   # hold every syllable at full voice
    y=np.tanh(y/np.percentile(np.abs(y),98)*(1.5 if style=='shout' else .9));n=int(.012*R);y[:n]*=np.linspace(0,1,n);n=int(.04*R);y[-n:]*=np.linspace(1,0,n)
    return (y/np.abs(y).max()*.89).astype(np.float32)
t=gen.tts()
for j in jobs:
    if os.path.exists('takes/%s.wav'%j['key']): continue
    best=None
    for i in range(3):
        x,r=gen.say(t,j['text'],j['lang'],j['sid'],[.98,.9,1.06][i],12)
        y=shout(x,r,j['pitch'],j['style']);h=hear(y,j['lang']);q=difflib.SequenceMatcher(None,norm(h),norm(j['text'])).ratio()
        if best is None or q>best[0]: best=(q,h,y)
        if q>=.9: break
    sf.write('takes/%s.wav'%j['key'],best[2],R);print(json.dumps(dict(key=j['key'],q=round(best[0],2),text=j['text'],heard=best[1],s=round(len(best[2])/R,2)),ensure_ascii=False),flush=True)
