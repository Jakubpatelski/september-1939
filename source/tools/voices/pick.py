# python3 pick.py <out> <cut folder>...: for every line and voice, keeps the cut that was understood best (scores.json of split.py).
import sys,json,shutil,os,glob
out,*dirs=sys.argv[1:];os.makedirs(out,exist_ok=True);best={}
for d in dirs:
    s=json.load(open(d+'/scores.json'))
    for f in glob.glob(d+'/*.wav'):
        n=os.path.basename(f)[:-4];q=s[n.rsplit('_',1)[0]]
        if q>best.get(n,(-1,))[0]: best[n]=(q,f)
for n,(q,f) in sorted(best.items()):
    shutil.copy(f,f'{out}/{n}.wav')
    if q<.75: print('UNCLEAR',n,q)
print(len(best),'takes')
