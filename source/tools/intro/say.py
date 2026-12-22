# python3 say.py bm_george 0.9   needs kokoro-onnx with kokoro-v1.0.onnx (k1.onnx) and voices-v1.0.bin (v1.bin) from its GitHub releases.
from kokoro_onnx import Kokoro
import soundfile as sf,numpy as np,sys,json
k=Kokoro('k1.onnx','v1.bin'); L=json.load(open('lines.json')); out={}
only=sys.argv[3:]
try: out=json.load(open('dur.json'))
except: pass
for n,s in L.items():
    if only and n not in only: continue
    x,r=k.create(s,voice=sys.argv[1],speed=float(sys.argv[2]),lang='en-gb',trim=False)
    i=np.where(abs(x)>.01)[0]; x=x[max(0,i[0]-600):i[-1]+2400]
    sf.write(f'v_{n}.wav',x,r); out[n]=round(len(x)/r,2)
json.dump(out,open('dur.json','w')); print(out,sum(out.values()))
