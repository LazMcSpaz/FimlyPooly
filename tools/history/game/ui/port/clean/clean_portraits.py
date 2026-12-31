# Clean the leftovers of the old background out of the portrait atlas (56 px cells, hard alpha).
#   python3 clean_portraits.py            reads orig.png + portraits.json, writes portraits.png
# Every cell is compared with the painting it was cut from (src.py), so what is background and what is a pearl,
# an eye, white hair or steel is read from the painting and not guessed from the pale colour alone.
#  1. BACKGROUND: a pixel whose patch of the painting is mostly background is cleared.
#  2. TAINTED: a pixel whose patch holds some background and that is clearly paler (nearer the background) than the
#     figure in the same patch: recoloured with a colour the portrait already has next to it.
#  3. HOLES: bits of the figure that the first cut took away by mistake are filled again from the painting.
#  4. FLOATERS: loose pieces not joined to the figure are removed.
#  5. HAND: per-portrait lists below.
import sys, json
from src import *
from scipy import ndimage as ND
N8=np.ones((3,3),bool)
HAND_CLEAR={}; HAND_BG={}; HAND_KEEP={}; HAND_SPECK={}; HAND_FILL=()
try: from hand import *
except ImportError: pass
def lum(c): return c.astype(float)@np.array([.3,.59,.11])
def nearest(cell,ok,y,x,want,r=2):
    # the existing colour within r pixels that is closest to the wanted one
    ys,xs=np.mgrid[max(0,y-r):min(S,y+r+1),max(0,x-r):min(S,x+r+1)];m=ok[ys,xs]
    if not m.any(): return None
    c=cell[ys[m],xs[m],:3];return c[np.argmin(np.abs(c.astype(int)-want).sum(1))]
def clean(name,cell,src,log):
    out=cell.copy();op=cell[...,3]>0;grey=name[0]=='U';h=src.shape[0]
    F=field(src,cell[...,3]);d=np.abs(src-F).max(2);f=src.astype(np.float32)
    # background in the painting: near the background colour, in patches bigger than a brush glint
    if grey: bl=d<=7
    else: # cream: pale and warm like this cell's background; silver hair and pale skin are cooler, gaps between locks can be brighter
        Ls=lum(src);wr=f[...,0]-f[...,2];Fw=F[...,0]-F[...,2]
        bl=(Ls>=lum(F)-(24 if name[:2] in('RM','TM','TF','TN') else 38))&(wr>=np.minimum(Fw*.45,12))&(wr<=Fw+14)
    m=ND.binary_opening(bl,np.ones((2,2)));lab,n=ND.label(m,N8);sz=np.bincount(lab.ravel());big=sz>=(60 if grey else 4);big[0]=False
    if grey: # grey skin and steel can match too: only what joins the already cleared outside, plus hand boxes
        z=cv2.resize((~op).astype(np.uint8),(h,h),interpolation=cv2.INTER_NEAREST)>0
        joined=np.zeros(n+1,bool);joined[np.unique(lab[z&m])]=True;joined[0]=False;big&=joined
        m=big[lab]
        m&=ND.uniform_filter(d.astype(np.float32),5)<5
    else: m=big[lab]
    cov=small(m.astype(np.float32))
    for (x0,y0,x1,y1) in HAND_KEEP.get(name,[]): cov[y0:y1+1,x0:x1+1]=0
    # colour of the figure alone inside each patch
    fig=(d>(20 if grey else 60)).astype(np.float32);w=small(fig);fc=np.dstack([small(f[...,c]*fig) for c in range(3)])/np.maximum(w,1e-3)[...,None]
    bg=small(F);L=lum(cell[...,:3]);Lb=lum(bg);Lf=lum(fc)
    db=np.abs(cell[...,:3].astype(int)-bg).max(2)
    clear=op&(cov>=.5);out[clear]=0
    left=out[...,3]>0
    # tainted
    out_n=ND.binary_dilation(~left,N8)
    if grey: ta=left&(cov>=.12)&(db<=14)&(np.abs(fc-bg).max(2)>25)
    else: ta=left&(cov>=.06)&(w>.12)&(L-Lf>.22*(Lb-Lf))&(L-Lf>14)
    if not grey: ta|=left&out_n&(db<=30)&(cov>=.15)
    # pale speck standing out from what surrounds it, with background in or beside its patch
    near=ND.maximum_filter(cov,3);X=np.where(left,L,np.nan)
    med5=ND.generic_filter(X,lambda v:np.nanmedian(v) if np.isfinite(v).any() else 0,size=5,mode='constant',cval=np.nan)
    if not grey: ta|=left&(near>=.1)&(L-med5>32)&(L>.62*Lb)&(np.abs((cell[...,0].astype(int)-cell[...,2])-(bg[...,0]-bg[...,2]))<=32)
    # one step looser for a near-white speck in dark hair: the gap in the painting is thinner than a pixel
    bare=ND.maximum_filter(small(bl.astype(np.float32)),5)
    if not grey: ta|=left&(bare>=.08)&(L>.85*Lb)&(L-med5>70)&(med5<130)
    # washed-out rim round dark hair and collars: half background, half figure
    if name[0] in 'RQ' and name[2:3]!='a': ta|=left&out_n&(near>=.25)&(med5<85)&(L-med5>30)&(L>.4*Lb)
    # only at the outline or inside dark hair, never in the middle of a face or a bright garment
    dist=ND.distance_transform_edt(np.pad(op,((1,0),(1,1)),constant_values=False))[1:,1:-1]
    zone=(dist<=4)|(med5<80)
    if name[2:3]=='a': zone&=(np.arange(S)[:,None]<38)|((dist<=1)&(near>=.3))   # steel shoulders keep their shine
    ta&=zone
    if not grey: cl2=clear&~zone;out[cl2]=cell[cl2];left|=cl2
    for (x0,y0,x1,y1) in HAND_KEEP.get(name,[]): ta[y0:y1+1,x0:x1+1]=False
    ok=left&~ta
    for y,x in zip(*np.nonzero(ta)):
        want=fc[y,x] if w[y,x]>.1 else bg[y,x]*0+60
        c=nearest(cell,ok,y,x,want)
        if c is not None: out[y,x,:3]=c
        else: out[y,x]=0;clear[y,x]=True
    for (x0,y0,x1,y1),t in HAND_BG.get(name,[]):
        g=np.zeros((S,S),bool);g[y0:y1+1,x0:x1+1]=True;g&=(out[...,3]>0)&(db<=t)
        for y,x in zip(*np.nonzero(g)):
            c=nearest(out,(out[...,3]>0)&(db>t),y,x,fc[y,x]) if w[y,x]>=.4 else None
            if c is None: out[y,x]=0
            else: out[y,x,:3]=c
    # holes
    hl,k=ND.label(out[...,3]==0);filled=0
    med=small(src)
    for i in range(1,k+1):
        q=hl==i;e=q[0].any()or q[:,0].any()or q[:,-1].any()
        if e: continue
        bottom=q[-1].any();wasbg=cov[q].mean()
        if name in HAND_FILL or (bottom and q.sum()<=14) or wasbg<.2 or q.sum()==1:
            for y,x in zip(*np.nonzero(q)):
                want=fc[y,x] if (name not in HAND_FILL and not bottom and w[y,x]>.1) else med[y,x]
                c=nearest(out,out[...,3]>0,y,x,want,3)
                if c is not None: out[y,x,:3]=c;out[y,x,3]=255;filled+=1
    for (x0,y0,x1,y1),t in HAND_CLEAR.get(name,[]):
        q=out[y0:y1+1,x0:x1+1];q[lum(q[...,:3])>t]=0
    sp=np.zeros((S,S),bool)
    for x,y in HAND_SPECK.get(name,[]): sp[y,x]=True
    for y,x in zip(*np.nonzero(sp&(out[...,3]>0))):
        g=(out[...,3]>0)&~sp;q=out[max(0,y-2):y+3,max(0,x-2):x+3];want=np.median(q[g[max(0,y-2):y+3,max(0,x-2):x+3]][:,:3],axis=0)
        out[y,x,:3]=nearest(out,g,y,x,want)   # an existing colour, never a blend
    # floaters
    fl,k=ND.label(out[...,3]>0,N8);s=np.bincount(fl.ravel());s[0]=0
    fm=(fl>0)&(fl!=s.argmax());out[fm]=0
    out[out[...,3]==0]=0
    ch=(out!=cell).any(2)&((out[...,3]>0)|op)
    log[name]=(int(ch.sum()),int((op&(out[...,3]==0)).sum()),int((op&(out[...,3]>0)&ch).sum()),int((~op&(out[...,3]>0)).sum()),int(fm.sum()))
    return out
if __name__=='__main__':
    a=np.array(Image.open('orig.png').convert('RGBA'));o=a.copy();log={}
    for i,(n,x) in load().items():
        y,z=i//8*S,i%8*S;o[y:y+S,z:z+S]=clean(n,a[y:y+S,z:z+S],x,log)
    Image.fromarray(o).save('portraits.png');json.dump(log,open('v/log.json','w'))
    print('changed',sum(v[0]>0 for v in log.values()),'of',len(log))
    print('name: changed cleared recoloured filled floaters');print(' '.join(f'{k}:{"/".join(map(str,v))}' for k,v in log.items()))
