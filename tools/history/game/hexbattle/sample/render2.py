"""python3 render2.py NAME -> NAME.png. One painted floor for a stilt town: boards and stone share a height, pale walkways mark the streets."""
import sys,json,subprocess,math,os
import numpy as np, cv2
from PIL import Image
from scipy.ndimage import gaussian_filter,gaussian_filter1d
sys.path.insert(0,'/home/claude/battlekit/buildings'); from bk import *; from bk import noise,cells
OUT='/home/claude/battlekit/out';N=sys.argv[1];M=json.load(open(f'/home/claude/townmap/{N}.json'));FL=13;SQ=.512
DIRS=[(1,0),(0,1),(-1,1),(-1,0),(0,-1),(1,-1)]
IM={};PC={}
for n in ['buildings_horaro','buildings_horaro_big','buildings_common','buildings_roduro','buildings_roduro_big','buildings_homes','buildings_guilds','buildings_landmarks','props','nature','buildings_horaro_set','buildings_roduro_set']:
    if not os.path.exists(f'{OUT}/{n}.json'): print('no',n); continue
    J=json.load(open(f'{OUT}/{n}.json'));IM[n]=Image.open(f'{OUT}/{n}.png').convert('RGBA')
    for p in J['pieces']:PC.setdefault((p['id'],p['yaw']),(n,p))
cellz={k:dict(c) for k,c in M['cells'].items()}
for c in cellz.values():
    if c['t']=='road': c['t']='sand'
    if c['t']=='dirt': c['t']='grass'
json.dump(cellz,open('/tmp/cells.json','w'))
js="const G=require(process.argv[1]);const o=G.paint({cells:JSON.parse(require('fs').readFileSync('/tmp/cells.json'))},{seed:7});require('fs').writeFileSync('/tmp/g.raw',Buffer.from(o.data.buffer));console.log(JSON.stringify([o.w,o.h,o.ox,o.oy]))"
w,h,ox,oy=json.loads(subprocess.check_output(['node','-e',js,f'{OUT}/ground.js']).decode().strip().split('\n')[-1])
g=np.frombuffer(open('/tmp/g.raw','rb').read(),np.uint8)[:w*h*4].reshape(h,w,4);P=150
W,H=w+2*P,h+2*P;ox-=P;oy-=P;base=np.zeros((H,W,3),np.float32);base[:]=(24,26,30);base[P:P+h,P:P+w]=g[...,:3];ins=np.zeros((H,W),bool);ins[P:P+h,P:P+w]=True
bd=lambda q,r:(80*(q+r/2)-ox,r*64*.64-oy)
YY,XX=np.mgrid[0:H,0:W].astype(np.float32);wx=XX+ox;wy=(YY+oy)/.64
def hexpoly(q,r,g_=1.): x,y=bd(q,r);return np.array([(x+a*g_,y+b*g_*.64) for a,b in((0,-42.7),(40,-21.35),(40,21.35),(0,42.7),(-40,21.35),(-40,-21.35))])
def fill(ks):
    m=np.zeros((H,W),np.uint8)
    for k in ks: cv2.fillPoly(m,[np.round(hexpoly(*map(int,k.split(',')),1.03)).astype(np.int32)],255)
    return m
F={k:f for k,_,_,_,f in M['ways'] if f};lay=[]
sm=lambda m,s: gaussian_filter(m.astype(np.float32)/255,(s*.64,s))>.5
floor=sm(fill(F),9);rock=sm(fill([k for k in F if F[k]=='rock']),7)&floor
ht=np.where(floor,float(FL),0.)
ramps=[p for p in M['pieces'] if p['id']=='hor_ramp'];rampm=np.zeros((H,W),bool);ru=np.zeros((H,W),np.float32);rv=np.zeros((H,W),np.float32)
for p in ramps:
    s=(6-p['yaw']//60)%6;x,y=bd(p['q'],p['r']);dx,dy=80*(DIRS[s][0]+DIRS[s][1]/2),64*DIRS[s][1];L=math.hypot(dx,dy);dx/=L;dy/=L
    X=XX-x;Y=(YY-y)/.64;u=X*dx+Y*dy;v=-X*dy+Y*dx;m=(np.abs(v)<30)&(u>-46)&(u<50);t=np.clip((u+44)/84,0,1)*FL;m&=~floor|(t>FL-1);ht[m]=np.maximum(ht[m]*floor[m],t[m]);rampm|=m;ru[m]=u[m];rv[m]=v[m]
# ---- colours of the floor
A3=lambda a:np.array(a,np.float32)
def planks(u,v,col,wd=9.,seed=0):
    i=np.floor((u+4000)/wd).astype(int);r=np.abs(np.sin(i*91.7+seed));c=col*(.88+.16*r)[...,None]*(.94+.12*noise(v*.2,u,u*0,3))[...,None];f=((u+4000)%wd);c[f<1.1]*=.7;e=((v+4000+i*37)%118)<1.2;c[e]*=.75;return c
z0=wx*0
yard=planks(wy,wx,A3((150,136,112)),10.)
t,d=cells(wx.ravel()*.9,wy.ravel(),np.zeros(wx.size,np.float32),34,3);t=t.reshape(wx.shape);d=d.reshape(wx.shape)
stone=A3((124,126,128))*(.86+.2*t)[...,None]*(.88+.24*noise(wx,wy,z0,9))[...,None];stone[d<1.7]*=.66;mo=noise(wx,wy,z0+9,26)>.66;stone[mo]=stone[mo]*.55+A3((92,104,62))*.45
top=np.where(rock[...,None],stone,yard)
# walkways: along each street from hex to hex, so men stand on them
way=np.zeros((H,W),np.float32);UX=np.zeros((H,W),np.float32);UY=np.zeros((H,W),np.float32);R0={}
ok=set(F)|{f"{p['q']},{p['r']}" for p in ramps};full={k for k,_,f,_,x in M['ways'] if x and f is None};ok-=full;seg=[]
def adj(a,b): (q,r),(q2,r2)=[tuple(map(int,k.split(','))) for k in(a,b)];return (q2-q,r2-r) in DIRS
for s in M['streets']:
    run=[]
    for k in s['hexes']+[None]:
        if k in ok and (not run or adj(run[-1],k)): run.append(k)
        else:
            if len(run)>1: seg.append((s['kind'],run))
            run=[k] if k in ok else []
# one network: the busiest street first, then a branch from every door to the nearest walkway, along the streets where it can
import heapq
wayof={k:w_ for k,w_,_,_,_ in M['ways']};nbk=lambda k:[f"{int(k.split(',')[0])+a},{int(k.split(',')[1])+b}" for a,b in DIRS]
def path(src,goal):
    Q=[(0,src,None)];seen={}
    while Q:
        c,k,f=heapq.heappop(Q)
        if k in seen: continue
        seen[k]=f
        if goal(k) and f is not None:
            o=[k]
            while seen[o[-1]]: o.append(seen[o[-1]])
            return o[::-1]
        for n in nbk(k):
            if n in ok and n not in seen: heapq.heappush(Q,(c+(1 if wayof[n]>1 else 1.35 if wayof[n] else 2.1),n,k))
runs=sorted([r for kd,r in seg if kd!='lane'] or [r for _,r in seg],key=len);net=set();chains=[]
if F and runs: chains.append(('main',runs[-1]));net|=set(runs[-1])
starts=[f"{p['q']},{p['r']}" for p in ramps]
for p in M['pieces']:
    if not p['id'].startswith('hor_') or p['id'] in('hor_deck','hor_rock','hor_ramp'): continue
    hx=PC[p['id'],p['yaw']][1]['hexes'];op=[f"{p['q']+c['q']},{p['r']+c['r']}" for c in hx if c['fill']!='full'];op=[k for k in op if k in ok] or [n for c in hx for n in nbk(f"{p['q']+c['q']},{p['r']+c['r']}") if n in ok]
    if op: starts.append(max(op,key=lambda k:(wayof[k],int(k.split(',')[1]))))
if net:
    for k in starts:
        if k in net or k not in ok: continue
        q_=path(k,lambda n:n in net)
        if q_: chains.append(('way' if k in starts[:len(ramps)] else 'lane',q_[::-1]));net|=set(q_)
curves=[]
for kind,run in chains:
    pts=np.array([bd(*map(int,k.split(','))) for k in run],np.float32);n=[];[n.extend([a+(b-a)*t for t in np.linspace(0,1,12,endpoint=False)]) for a,b in zip(pts,pts[1:])];n.append(pts[-1]);n=np.array(n)
    if len(n)>12: a,b=n[0].copy(),n[-1].copy();n=gaussian_filter1d(n,6,axis=0,mode='nearest');n=np.vstack([a[None],n,b[None]])
    curves.append((kind,n))
hw={'main':25,'way':21,'lane':16}
for kind,n in sorted(curves,key=lambda c:-hw[c[0]]):
    for a,b in zip(n,n[1:]):
        dx,dy=b[0]-a[0],(b[1]-a[1])/.64;L=math.hypot(dx,dy)
        if L<.01: continue
        x0,x1=int(min(a[0],b[0])-32),int(max(a[0],b[0])+32);y0,y1=int(min(a[1],b[1])-24),int(max(a[1],b[1])+24);x0=max(0,x0);y0=max(0,y0)
        X=XX[y0:y1,x0:x1]-a[0];Y=(YY[y0:y1,x0:x1]-a[1])/.64
        if not X.size: continue
        t_=np.clip((X*dx+Y*dy)/L/L,0,1);q=hw.get(kind,17)-np.hypot(X-t_*dx,Y-t_*dy);w_=way[y0:y1,x0:x1];m=q>w_;w_[m]=q[m];UX[y0:y1,x0:x1][m]=dx/L;UY[y0:y1,x0:x1][m]=dy/L
# wear: the same boards, trodden darker down the middle of a way and fading out with no edge (Laz)
ww=np.clip((way-0)/20,0,1);ww=gaussian_filter(np.where(way>0,.35+.65*ww,0).astype(np.float32),(6,9.5));sq=sm(fill([k for k,wy_,f,_,x in M['ways'] if wy_==4 and x]),9)
sw=gaussian_filter(sq.astype(np.float32),(13,20))*(.5+.5*noise(wx,wy,z0+3,70));wear=np.clip(np.maximum(ww*1.15,sw*.8)*(.72+.56*noise(wx*.5,wy,z0+5,13)),0,1)
wear=wear*(.82+.3*noise(wx*.12,wy,z0+7,5))
top=top*(1-np.where(rock,.2,.42)*wear)[...,None];top=top*(1-wear[...,None]*.12)+A3((84,60,38))*wear[...,None]*.12
if rampm.any(): c=planks(ru,rv,A3((128,112,88)),8.,1);c[np.abs(rv)>27]*=.7;top[rampm]=c[rampm]
rim=floor&(cv2.erode(floor.astype(np.uint8),np.ones((3,5),np.uint8))==0);top[rim&~rock]*=.72;top[rim&rock]*=1.12
join=rock&(cv2.erode(rock.astype(np.uint8),np.ones((3,5),np.uint8))==0)&~rim;top[join]=A3((98,84,64))
# ---- ground: calmer, paler ways on land; the sea darker, so the floor stands out
sea=np.zeros((H,W),bool);seam=gaussian_filter(fill([k for k,c in M['cells'].items() if c['t'] in('deep','shallows')]).astype(np.float32)/255,6)
im=base.copy();gb=np.stack([gaussian_filter(base[...,i],1.2) for i in range(3)],-1);landm=(1-seam)*ins
im=im*(1-landm[...,None]*.5)+gb*landm[...,None]*.5;im=im*(1+landm[...,None]*.1);im=im*(1-.22*(seam*ins)[...,None])
sh=np.roll(np.roll(floor|rampm,12,1),9,0)&~floor;shs=gaussian_filter(sh.astype(np.float32),1.5);im*=(1-.42*shs)[...,None]
# posts and the face of the floor, far to near
res=im.copy();face=np.zeros((H,W),bool);hi=np.round(ht).astype(int)
for y in range(H):
    n=hi[y];b=hi[y+1] if y+1<H else n*0;m=n>0
    if not m.any(): continue
    xs=np.nonzero(m)[0];yy=y-n[xs];gd=yy>=0;res[yy[gd],xs[gd]]=top[y,xs[gd]]
    drop=xs[(n[xs]-b[xs]>1)|((n[xs]>0)&(b[xs]==0))]
    for x in drop:
        r_=rock[y,x];a=y-n[x]+1
        for q in range(a,min(H,y+1)):
            k=q-a
            if r_: res[q,x]=A3((78,80,84))*(1-.035*k)*(.85+.3*((x*7+q*3)%11)/11)
            elif k<4: res[q,x]=A3((92,72,48))*(1 if k<3 else .6)
            elif (x+int(8*math.sin(y*.13)))%26<5: res[q,x]=A3((84,70,54))*(1.1 if x%26<2 else .8)
            else: res[q,x]=res[q,x]*.55
im=Image.fromarray(np.clip(res,0,255).astype(np.uint8)).convert('RGBA')
# ---- what stands on it
D=[];SKIP={'hor_deck','hor_rock','hor_ramp'}
def on_floor(p):
    k=f"{p['q']},{p['r']}";return k in F and p['id']!='boat'
shl=np.zeros((H,W),np.float32)
for p in M['pieces']:
    if p['id'] in SKIP: continue
    id='set_'+p['id'] if ('set_'+p['id'],p['yaw']) in PC else p['id']
    n,a=PC[id,p['yaw']]
    if id==p['id'] and p['id'].startswith('hor_') and p['id']!='hor_rock_home': print('old art',p['id'],p['yaw'])
    x,y=bd(p['q'],p['r']);up=FL if on_floor(p) or any(f"{p['q']+c['q']},{p['r']+c['r']}" in F for c in a['hexes'] if c['fill']!='open') else 0
    if p['id']=='boat': up=0
    big=any(c['fill']=='full' for c in PC[p['id'],p['yaw']][1]['hexes']);c=lambda l:IM[n].crop((l['x'],l['y'],l['x']+l['w'],l['y']+l['h']))
    s=a.get('shadow')
    if s:
        al=np.array(c(s))[...,3]/255;X,Y=round(x+s['ox']),round(y+s['oy']-up);x0,y0=max(0,X),max(0,Y);x1,y1=min(W,X+al.shape[1]),min(H,Y+al.shape[0]);shl[y0:y1,x0:x1]=np.maximum(shl[y0:y1,x0:x1],al[y0-Y:y1-Y,x0-X:x1-X])
    for l in a['layers']:D.append((y+l['sy'],c(l),(round(x+l['ox']),round(y+l['oy']-up)),big))
# contact shade: a soft dark skirt round every building, so it never melts into the ground
ct=np.zeros((H,W),np.float32)
from scipy.ndimage import label
def trim(d):
    """loose things (jars, racks) that fall wholly off the map go"""
    sy,i,(x,y),b=d
    if P<=x and x+i.width<=P+w: return d
    a=np.array(i);L,n=label(a[...,3]>0,np.ones((3,3)))
    for k in range(1,n+1):
        c=np.nonzero((L==k).any(0))[0]
        if x+c.max()<P+3 or x+c.min()>P+w-3: a[L==k]=0
    return sy,Image.fromarray(a,'RGBA'),(x,y),b
D=[trim(d) for d in D]
for sy,i,(x,y),b in D:
    if not b: continue
    a=np.array(i)[...,3]>0;hh=a.shape[0];lo=np.where(a.any(0),hh-1-a[::-1].argmax(0),-1)
    for cx in range(a.shape[1]):
        if lo[cx]>=0 and lo[cx]>hh*.4:
            Y=y+lo[cx];X=x+cx
            if 0<=X<W and 0<=Y<H-2: ct[max(0,Y-10):Y+2,X]=1
ct=np.clip(gaussian_filter(ct,(3.4,5))*1.5,0,1)
q=np.array(im).astype(np.float32);sh=np.clip(gaussian_filter(shl,.7),0,1);sh[~ins&~floor]=0;q[...,:3]*=(1-np.clip(.36*(sh>0.3)+.5*ct,0,.66)*1.)[...,None];im=Image.fromarray(q.astype(np.uint8),'RGBA')
for _,i,(x,y),b in sorted(D,key=lambda t:t[0]):
    if x<0 or y<0:i=i.crop((max(0,-x),max(0,-y),i.width,i.height));x=max(0,x);y=max(0,y)
    im.alpha_composite(i,(x,y))
im.convert('RGB').crop((P-45,P-115,w+P+45,h+P+25)).save(f'/home/claude/townmap/{N}.png');print(N,im.size)
