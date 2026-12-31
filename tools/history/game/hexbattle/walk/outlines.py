"""python3 outlines.py [ids...]  -> ../outlines.json : what a walking man bumps into, for every piece of the battle kit at every facing.
Each piece is a 3D shape in the kit, so it is cut level at four heights between knee and chest (5, 8, 11 and 14 units above the floor it stands on);
eaves, awnings and hanging things are above that and do not block, doorsteps and rugs are below it. Nothing is drawn or changed in the kit.
File: { r: gaps narrower than this were filled in, p: { id: { s: [shape..], d: [x, y, nx, ny] door, y: { yaw: [angle, dx, dy] } } } }
  a shape is 3 numbers (circle x, y, r) or 6 and more (polygon x, y, x, y..), in world units round the piece's own middle;
  world = turn by angle (X = x cos + y sin, Y = -x sin + y cos), then add dx, dy, then the piece's hex.
  Pieces that are a different shape at each facing have y: { yaw: { s, d } } instead, already turned."""
import os,sys,json,math,inspect
os.environ.setdefault('NUMBA_CACHE_DIR','/tmp/nbwalk'); sys.dont_write_bytecode=True
K='/home/claude/battlekit/'; sys.path[:0]=[K+'buildings',K+'common',K+'camps',K+'terrain']
import numpy as np, cv2, importlib
from multiprocessing import Pool
F=np.float32; ZS=(5,8,11,14); G=1.; CL=6       # CL: cracks under 12 units are closed; a man (radius 7) could never enter them
BUILD=['common','horaro_set','roduro_set','horaro','horaro_big','roduro','roduro_big','homes','guilds','landmarks','qotiro','qotiro_homes']
SOFT={'grass_tall','reeds','ferns','heath','bedrolls','rubble_small'}      # things a man walks through or over
HALLS={'hor_meeting_hall','hor_weaving_hall','hor_fish_deck','smithy','market_hall'}     # open-sided: nobody walks in under the roof, where the player could not see him
DOORS={'door':0,'qdoor':0,'squat':0,'squatopen':-.4,'arch':0,'archopen':-.4,'open':.3,'tri':.4,'hole':.5,'cart':.4}
BIGR={'rod_guild_mages':'MG_D','rod_guild_fighters':'FG_D','rod_guild_merchants':'MC_D','rod_guild_tenders':'TN_D','rod_library':'LB_D','rod_home_terrace':'TC_D','rod_home_tall':'TL_D','rod_home_hill':'HL_D','rod_home_workshop':'WS_D'}   # these keep their doors in lists of their own, the main one first
def sdf(d,yaw,clip=None):
    """the same shape function the kit's renderer uses"""
    from bk import noise
    f0=d['f']; f=lambda x,y,z:f0(x,y,z) or [(np.full(np.shape(x),99.,F),'')]; rough=d.get('rough',1.2); t=math.radians(yaw); c,s=F(math.cos(t)),F(math.sin(t))
    def g(X,Y,Z):
        X,Y,Z=(np.ascontiguousarray(q,F) for q in(X,Y,Z)); P=f(X*c-Y*s,X*s+Y*c,Z); o=P[0][0]
        for p in P[1:]: o=np.minimum(o,p[0])
        o=np.asarray(o,F).copy(); m=np.abs(o)<4+rough
        if rough and m.any(): o[m]+=(noise(X[m]+50,Y[m]+50,Z[m],7)-.5)*rough
        return o if clip is None else np.maximum(o,clip(X,Y))
    return g
PK={}
def nudge(id,yaw,g,R,T):
    """how far the kit moved the piece to sit well on the hexes (steps of 10 and 8 units): read back from the finished picture's edges"""
    if not PK:
        import glob
        for f in glob.glob(K+'out/buildings_*.json')+[K+'out/nature.json']:
            if 'dev_' in f: continue
            for p in json.load(open(f))['pieces']: L=p['layers']; PK[p['id'],p['yaw']]=[min(l['ox'] for l in L),max(l['ox']+l['w'] for l in L),min(l['oy'] for l in L),max(l['oy']+l['h'] for l in L)] if L else [0,0,0,0]
    a=np.arange(-R-6,R+7,3,dtype=F); X,Y,Z=(q.ravel() for q in np.meshgrid(a,a,np.arange(0,T+8,3,dtype=F))); m=g(X,Y,Z)<.5
    if not m.any(): return 0,0
    X,Y,Z=X[m],Y[m],Z[m]; v=Y*.64-Z*.7684; b=PK[id,yaw]
    ox=((b[0]-X.min())+(b[1]-X.max()))/2; oy=((b[2]-v.min())+(b[3]-v.max()))/2/.64; o=(int(round(ox/10)*10),int(round(oy/8)*8))
    if abs(ox-o[0])>4 or abs(oy-o[1])>4: print('  unsure',id,yaw,round(ox,1),round(oy,1),flush=True)
    return o
def cut(g,R,lift=lambda x,y:0*x,roof=0):
    n=int(R//G)+12; a=np.arange(-n,n+1)*F(G); X,Y=np.meshgrid(a,a); B=np.zeros(X.shape,bool); L=lift(X,Y)
    for z in ZS: B|=g(X.ravel(),Y.ravel(),(L+z).ravel().astype(F)).reshape(X.shape)<0
    if roof:
        T=np.zeros(X.shape,np.uint8)
        for z in range(34,75,5): T|=(g(X.ravel(),Y.ravel(),np.full(X.size,z,F)).reshape(X.shape)<0).astype(np.uint8)
        _,lb,st,_=cv2.connectedComponentsWithStats(T); T=(lb==1+st[1:,4].argmax()).astype(np.uint8)          # the roof itself, not a mast beside it
        T=cv2.morphologyEx(T,cv2.MORPH_CLOSE,np.ones((41,41),np.uint8)); u=np.argwhere(B&(T>0))[:,::-1].astype(np.int32); q=np.zeros(B.shape,np.uint8); cv2.fillConvexPoly(q,cv2.convexHull(u.reshape(-1,1,2)),1); B|=q>0
    m=cv2.copyMakeBorder(B.astype(np.uint8),8,8,8,8,cv2.BORDER_CONSTANT); k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*CL+1,2*CL+1)); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,k)
    out=[]
    for q in cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0]:
        q=q[:,0,:].astype(np.float32); (cx,cy),r=cv2.minEnclosingCircle(q); area=cv2.contourArea(q)+len(q)/2+1
        if area<3: continue
        w=lambda v:v-8-n
        if r<14 and area>.74*math.pi*(r+.5)**2: out.append([round(w(cx)*G,1),round(w(cy)*G,1),round(max(1.5,math.sqrt(area/math.pi)),1)]); continue
        p=cv2.approxPolyDP(q.reshape(-1,1,2),1.6,True)[:,0,:]
        if len(p)<3: (cx,cy),(a_,b_),t=cv2.minAreaRect(q); p=cv2.boxPoints(((cx,cy),(max(a_,2),max(b_,2)),t))
        out.append([int(round(w(v)*G)) for xy in p for v in xy])
    return out
def door(d,id=''):
    if id=='library': return [-39,106,0,1]                 # its door is at the head of a stair: the way in is the foot of it
    if id in BIGR: q=getattr(importlib.import_module('items_roduro_big'),BIGR[id])[0]; return [round(float(q[i]),2) for i in(0,1,3,4)]
    L=[]
    for o in d.get('open',[]) or []:
        (x,y,z),(ax,ay),r,k=o[:4]
        if k not in DOORS: continue
        a,b=r if isinstance(r,tuple) else(r,r); 
        if a<4 or z-b>14: continue                                    # too small or too high up to walk through
        l=math.hypot(ax,ay); L.append((DOORS[k]+(z-b)*.08-min(a,11)*.12-ay/l*1.2-y*.003,[round(x,1),round(y,1),round(ax/l,2),round(ay/l,2)]))
    return min(L)[1] if L else [0,0,0,1]                              # open-fronted: the way in is the front
def turned(v,yaw,ox,oy):
    c,s=math.cos(math.radians(yaw)),math.sin(math.radians(yaw)); return [round(v[0]*c+v[1]*s+ox,1),round(-v[0]*s+v[1]*c+oy,1),round(v[2]*c+v[3]*s,2),round(-v[2]*s+v[3]*c,2)]
def lifted(walk):
    def L(x,y):
        o=np.zeros_like(x)
        for x0,y0,x1,y1,z in walk: o[(x>=x0-3)&(x<=x1+3)&(y>=y0-3)&(y<=y1+3)]=z
        return o
    return L
def b_item(a):
    """a building: one shape for all facings, or (designs that fit the hexes) one for each"""
    mod,i=a; it=importlib.import_module('items_'+mod).ITEMS[i]; o=dict(id=it['id'],y={})
    for yaw in it['yaws']:
        d0=it['design']; d=d0['face'](yaw) if 'face' in d0 else d0; w=d.get('walk',());
        ox,oy=nudge(it['id'],yaw%360,sdf(d,yaw),d['R'],d['T']) if it.get('snap',True) else (0,0)
        if 'face' in d0:
            s=cut(sdf(d,0),d['R'],lifted(w),it['id'].replace('set_','') in HALLS); q=door(d,it['id']); o['y'][yaw%360]=[yaw,ox,oy,s]+([q] if q else [])
        else:
            if 's' not in o: o['s']=cut(sdf(d,0),d['R'],lifted(w),it['id'].replace('set_','') in HALLS); o['d']=door(d,it['id'])
            o['y'][yaw%360]=[yaw,ox,oy]
    if w: o['w']=1                 # has a painted yard or floor of its own: those layers lie under everybody
    return o
def c_item(a):
    """camp kit: props, walls, tents. Wall and fence lines are cut at the hex edge, as in the pictures"""
    import ck
    mod,i=a; it=importlib.import_module(mod).ITEMS[i]; o=dict(id=it['id'],y={}); one='make' not in it
    for yaw in it.get('yaws',[0]):
        n=ck.ddeg(yaw); d=it['design'] if one else it['make'](n); ry=0 if not one else {60:58,120:122,240:238,300:302}.get(yaw,yaw) if 'hexes' in it else yaw; P=d.get('P'); clip=None
        if P is not None and not it.get('whole'):
            def clip(X,Y,P=P): u,v,L,al,c=P.uv(X,Y); return np.where(L<44,al-c-.6,-9.)
        ox=oy=0; W=max(d['W'],d.get('D',d['base']/.64*2))
        if 'hexes' not in it: _,(ox,oy)=ck.footprint(sdf(d,ry),d['W'],d.get('D',d['base']/.64*2),d.get('walk',()),ry,it.get('snap',False))
        wz=it.get('wz',0); lf=lambda x,y:0*x+wz
        if one and P is None:
            if 's' not in o: o['s']=cut(sdf(d,0),W/2+10,lf)
            o['y'][yaw]=[ry,ox,oy]
        else: o['y'][yaw]=[ry,ox,oy,cut(sdf(d,ry,clip),W/2+10,lf)]
    o['alias']=[(q[0],q[1],q[2]) for q in it.get('alias',[])]; return o
def n_item(i):
    import nature as N, export as E
    it=N.ITEMS[i]; o=dict(id=it['id'],y={}); seen={}
    for lab,d,yaw in it['views']:
        ox=oy=0
        if it['hexes']=='auto': ox,oy=nudge(it['id'],lab,sdf(d,yaw),d['W']/2,d['H'])
        if id(d['f']) not in seen: seen[id(d['f'])]=cut(sdf(d,0),max(d['W']/2,d['base']/.64)+6,lambda x,y:0*x+(it.get('lift',0) if it['hexes']=='open' else 0))
        o['y'][lab]=[yaw,ox,oy,seen[id(d['f'])]]
    if len(seen)==1: o['s']=list(seen.values())[0]; o['y']={k:v[:3] for k,v in o['y'].items()}
    return o
def run(j):
    try: return {'b':b_item,'c':c_item,'n':n_item}[j[0]](j[1])
    except Exception as e: return dict(id=str(j),err=repr(e))
if __name__=='__main__':
    ids=set(sys.argv[1:]); J=[]; ok=lambda it:not ids or it['id'] in ids
    for m in BUILD: J+=[('b',(m,i)) for i,it in enumerate(importlib.import_module('items_'+m).ITEMS) if ok(it)]
    for m in('props','tents','campkit','walls','ruins','shore','stalls','bridges','yards'): J+=[('c',(m,i)) for i,it in enumerate(importlib.import_module(m).ITEMS) if ok(it)]
    import nature; J+=[('n',i) for i,it in enumerate(nature.ITEMS) if ok(it)]
    R={}; al=[]
    with Pool(2) as p:
        for o in p.imap(run,J):
            if 'err' in o: print('FAILED',o); continue
            i=o.pop('id'); al+=o.pop('alias',[]); 
            if i in SOFT: o={'y':{k:v[:3] for k,v in o['y'].items()},'s':[]}
            
            if i in R: o['y']={k:[*v[:3],v[3] if len(v)>3 else o['s']] for k,v in o['y'].items()}; o['y'].update(R[i]['y']); o={**R[i],'y':o['y']}    # two kits share an id
            R[i]=o; print(i,len(R),'/',len(J),flush=True)
    for i,y,(si,sy) in al:
        if si in R: R.setdefault(i,{'y':{}})['y'][y]=[*R[si]['y'][sy][:3],R[si]['y'][sy][3] if len(R[si]['y'][sy])>3 else R[si]['s']]
    # the same building with and without a dock or turf under it: kept once, under the plain name (walk.js knows)
    for i in [i for i in R if i.startswith('set_')]: R[i[4:]]=R.pop(i)
    f=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','outlines.json') if not ids else '/tmp/outlines_dev.json'
    json.dump({'r':CL,'p':R},open(f,'w'),separators=(',',':')); print(f,os.path.getsize(f)//1024,'KB')
