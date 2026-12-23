import numpy as np, json, os
D=os.environ.get('MH','/root/w/mh')+'/makehuman/data/'
def load():
    v=[];vt=[];f=[];ft=[];g=[];cur='';groups={}
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': v.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': vt.append([float(x) for x in p[1:3]])
        elif p[0]=='g': cur=p[1]
        elif p[0]=='f':
            q=[x.split('/') for x in p[1:]]; groups.setdefault(cur,[]).append(len(f)); f.append([int(x[0])-1 for x in q]); ft.append([int(x[1])-1 for x in q])
    return np.array(v),np.array(vt),f,ft,groups
def target(V,name,w=1.):
    a=np.loadtxt(D+'targets/'+name+'.target',comments=['#','"'],ndmin=2)
    if a.size==0: return
    i=a[:,0].astype(int); V[i]+=a[:,1:4]*w
def joint(V,f,groups,n):
    s=set(); [s.update(f[i]) for i in groups['joint-'+n]]; return V[list(s)].mean(0)
def soldier(V,extra=()):
    V=V.copy()
    target(V,'macrodetails/caucasian-male-young')
    target(V,'macrodetails/height/male-young-averagemuscle-averageweight-minheight',.15)
    target(V,'macrodetails/universal-male-young-maxmuscle-averageweight',.25)
    for n,w in extra: target(V,n,w)
    return V
if __name__=='__main__':
    V,vt,f,ft,g=load(); V=soldier(V); b=[i for q in g['body'] for i in f[q]]; B=V[sorted(set(b))]; print(len(B),len(g['body']),B.min(0),B.max(0))
    for n in ['ground','pelvis','spine-4','spine-3','spine-2','spine-1','neck','head','head-2','l-eye','l-shoulder','l-elbow','l-hand','l-finger-3-1','l-finger-3-4','l-upper-leg','l-knee','l-ankle','l-foot-1','l-clavicle']: print(n,joint(V,f,g,n).round(3))
