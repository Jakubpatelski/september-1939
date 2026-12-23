# python3 split.py <recording> <block> <voice 0-3> [out]: cuts one long recording into the lines of order.json by listening to it.
# The recording may miss lines or hold a line twice (the clearer one wins). Needs wm/ (Whisper, see README), ffmpeg and soundfile.
import sys,json,re,os,difflib,subprocess,numpy as np,sherpa_onnx,soundfile as sf
src,block,voice=sys.argv[1:4];out=sys.argv[4] if len(sys.argv)>4 else 'takes2';os.makedirs(out,exist_ok=True)
R=22050;lines=json.load(open('order.json'))[block];lang=lines[0]['lang'];W='wm/sherpa-onnx-whisper-small/small-'
x=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',src,'-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32)
asr=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=W+'encoder.int8.onnx',decoder=W+'decoder.int8.onnx',tokens=W+'tokens.txt',language=lang,num_threads=2)
norm=lambda t:re.sub(r'[^\w ]','',t.lower()).strip()
def hear(a,b):
    s=asr.create_stream();s.accept_waveform(R,np.concatenate([np.zeros(6000,np.float32),x[a:b],np.zeros(9000,np.float32)]));asr.decode_stream(s);return norm(s.result.text)
h=R//100;e=np.sqrt(np.convolve(x*x,np.ones(h*3)/(h*3),'same')[::h]);on=e>np.percentile(e,95)*.1
seg=[];i=0
while i<len(on):
    if on[i]:
        j=i;q=0
        while j<len(on) and q<8: q=0 if on[j] else q+1;j+=1     # 0.08 s of quiet ends a piece
        if j-q-i>8: seg.append((i*h,(j-q)*h))
        i=j
    else: i+=1
# A cut may reach into the quiet around it, but never into its neighbours.
def room(a,b,before=3300,after=3300):
    lo=seg[a-1][1] if a else 0;hi=seg[b+1][0] if b+1<len(seg) else len(x)
    return max(seg[a][0]-before,(seg[a][0]+lo)//2),min(seg[b][1]+after,(seg[b][1]+hi)//2 if b+1<len(seg) else hi)
# Each piece is heard once, by two workers; joined pieces join their text.
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(2) as pool: text=list(pool.map(lambda i:hear(*room(i,i)),range(len(seg))))
heard=lambda a,b:' '.join(text[a:b+1])
squash=lambda t:t.replace(' ','')
def score(a,b,k):
    if seg[b][1]-seg[a][0]>6*R: return 0
    return difflib.SequenceMatcher(None,squash(heard(a,b)),squash(norm(lines[k]['text']))).ratio()
# Lines come in order: best path through pieces and lines, up to 3 pieces a line, either side may be skipped.
n,m=len(seg),len(lines);best=[[0]*(m+1) for _ in range(n+1)];how={}
slack=6+abs(n-m)
for a in range(n-1,-1,-1):
    for k in range(m,-1,-1):
        c=[(best[a+1][k],None)]
        if k<m:
            c.append((best[a][k+1],'skip'))
            if a>=k-6 and a<=k*3+slack:
                for b in range(a,min(n,a+4)):
                    q=score(a,b,k)
                    if q>.42: c.append((q-.3+best[b+1][k+1],(b,q)))
        best[a][k],how[a,k]=max(c,key=lambda v:v[0])
a=k=0;cuts=[]
while a<n and k<m:
    w=how[a,k]
    if w is None: a+=1
    elif w=='skip': print('MISSING',lines[k]['key'],lines[k]['text']);k+=1
    else: cuts.append((a,w[0],k));a=w[0]+1;k+=1
for l in lines[k:]: print('MISSING',l['key'],l['text'])
# Pieces nobody claimed belong to a line next to them: try each neighbour with and without, and keep what sounds most like the line.
def like(a,b,k): t=hear(*room(a,b));return difflib.SequenceMatcher(None,squash(t),squash(norm(lines[k]['text']))).ratio(),t
def best_cut(i):
    a,b,k=cuts[i];lo=cuts[i-1][1]+1 if i else 0;hi=cuts[i+1][0]-1 if i+1<len(cuts) else n-1
    tries=[(a,b)]+[c for c in ((lo,b),(a,hi),(lo,hi)) if c!=(a,b) and seg[c[1]][1]-seg[c[0]][0]<6*R and c[1]-c[0]<6]
    first=like(a,b,k)
    if first[0]>=.95: return (*first,a,b,k)
    return max([(*first,a,b,k)]+[(*like(*c,k),*c,k) for c in dict.fromkeys(tries[1:])],key=lambda r:r[0])
with ThreadPoolExecutor(2) as pool: final=list(pool.map(best_cut,range(len(cuts))))
scores={}
for q,t,a,b,k in final:
    lo,hi=room(a,b);y=x[lo:hi].copy()
    loud=np.flatnonzero(np.abs(y)>np.abs(y).max()*.02);y=y[max(0,loud[0]-200):loud[-1]+900];f=min(300,len(y)//8);g=min(1500,len(y)//6)
    y[:f]*=np.linspace(0,1,f);y[-g:]*=np.linspace(1,0,g)
    sf.write(f"{out}/{lines[k]['key']}_{voice}.wav",y/np.abs(y).max()*.89,R);scores[lines[k]['key']]=round(q,3)
    if q<.85: print('CHECK',lines[k]['key'],lines[k]['text'],'->',t,f'({len(y)/R:.1f} s)')
json.dump(scores,open(f'{out}/scores.json','w'))   # how well each cut was understood, 0 to 1: to choose between two recordings
print(len(cuts),'of',m,'lines cut from',n,'pieces')
