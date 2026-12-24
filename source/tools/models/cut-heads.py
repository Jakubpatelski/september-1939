# Keeps what belongs to the head of each avatar. Usage: python3 cut-heads.py <folder> <avatar names...>; reads js/<name>.full.json, writes js/<name>.npz
import json, sys
import numpy as np
W = sys.argv[1] + '/'
for n in sys.argv[2:]:
  d=json.load(open(W+f'js/{n}.full.json'))
  m=max(d,key=lambda m:len(m['p']))
  hi=[i for i,x in enumerate(m['mats']) if 'head' in x][0]
  sel=np.concatenate([np.arange(g['start'],g['start']+g['count']) for g in m['groups'] if g['materialIndex']==hi])
  p=np.array(m['p']).reshape(-1,3)[sel];u=np.array(m['u']).reshape(-1,2)[sel]
  M=np.array(m['world']).reshape(4,4).T; R=M[:3,:3]
  mo={k.split('.')[-1]:(np.array(v).reshape(-1,3)[sel]@R.T).round(4).astype('f4') for k,v in m['morphs'].items() if any(s in k for s in ['AK_25','AK_09_','AK_10_','AU_43','AK_15','AU_04_','AK_24','AK_27','AU_07','AU_10','AU_12_Lip','AU_20','AU_26','AU_27','AU_09','AU_44_Sq','AK_17','AK_18'])}
  p=p@R.T+M[:3,3]
  np.savez(W+f'js/{n}.npz',p=p.astype('f4'),u=u.astype('f4'),**mo)
  print(n,len(p)//3,p.min(0).round(1),p.max(0).round(1),len(np.unique(np.c_[p.round(3),u.round(5)],axis=0)),len(mo))
