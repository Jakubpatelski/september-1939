import numpy as np
def rd(p):
  b=open(p,'rb').read();i=b.index(b'\n\n')+2;j=b.index(b'\n',i);t=b[i:j].split();H,W=int(t[1]),int(t[3]);d=np.frombuffer(b,np.uint8,offset=j+1);o=np.zeros((H,W,4),np.uint8);p=0
  d=d.tobytes()
  for y in range(H):
    p+=4
    for c in range(4):
      x=0;row=bytearray()
      while x<W:
        n=d[p];p+=1
        if n>128: row+=bytes([d[p]])*(n-128);p+=1;x+=n-128
        else: row+=d[p:p+n];p+=n;x+=n
      o[y,:,c]=np.frombuffer(bytes(row),np.uint8)
  return o[...,:3]*np.exp2(o[...,3:].astype(np.float32)-136)
