"""python3 page.py NAME out.html : one self-contained page to walk about a sample town. Ground and shadows come from sample/render2.py as it is (its last step, the buildings, is left to the page)."""
import sys,os,json,base64,io,subprocess,hashlib
H=os.path.dirname(os.path.abspath(__file__)); GAME=os.path.join(H,'..'); N,OUTF=sys.argv[1],sys.argv[2]; KIT='/home/claude/battlekit/out/'
src=open(GAME+'/sample/render2.py').read(); cut=src.index("for _,i,(x,y),b in sorted(D"); src=src[:cut]
a="for l in a['layers']:D.append("; assert a in src; src=src.replace(a,"for l in a['layers']:TAG.append((pid,l['sy']));D.append(").replace("for p in M['pieces']:\n    if p['id'] in SKIP: continue\n    id=","for pid,p in enumerate(M['pieces']):\n    if p['id'] in SKIP: continue\n    id=")
sys.argv=['render2.py',N]; g=dict(TAG=[]); exec(compile(src,'render2','exec'),g)
import numpy as np
from PIL import Image
from scipy.ndimage import label
im,D,TAG,ox,oy,P,w,h=[g[k] for k in('im','D','TAG','ox','oy','P','w','h')]; assert len(D)==len(TAG)
M=json.load(open(f'/home/claude/townmap/{N}.json'))
# things the walker takes away because they shut people in: out of the picture too
js="const fs=require('fs'),K=require(process.argv[1]+'/walk.js'),O=JSON.parse(fs.readFileSync(process.argv[1]+'/outlines.json')),W=K.build({map:JSON.parse(fs.readFileSync(process.argv[2])),outlines:O});console.log(JSON.stringify(W.leftOut.map(l=>({...l,up:W.height((l.box[0]+l.box[2])/2,(l.box[1]+l.box[3])/2)}))))"
gone=0; left=json.loads(subprocess.check_output(['node','-e',js,GAME,f'/home/claude/townmap/{N}.json'])); D=[list(d) for d in D]
for L in left:
    ids=[i for i,t in enumerate(TAG) if t[0]==L['piece']]; x0=min(D[i][2][0] for i in ids); y0=min(D[i][2][1] for i in ids); x1=max(D[i][2][0]+D[i][1].width for i in ids); y1=max(D[i][2][1]+D[i][1].height for i in ids); A=np.zeros((y1-y0,x1-x0),bool)
    for i in ids: q=np.array(D[i][1])[...,3]>0; X,Y=D[i][2]; A[Y-y0:Y-y0+q.shape[0],X-x0:X-x0+q.shape[1]]|=q
    B,n=label(A,np.ones((3,3))); b=L['box']; bx0,bx1=int(b[0]-ox-x0),int(b[2]-ox-x0)+1; by0,by1=int(b[1]*.64-oy-y0-L['up']-6),int(b[3]*.64-oy-y0-L['up'])+1; s=B[max(0,by0):by1,max(0,bx0):bx1]; s=s[s>0]
    if not s.size: continue
    k=np.bincount(s).argmax(); m=B==k
    if m.sum()>3500: print('kept, too big to be loose',L); continue
    gone+=1
    for i in ids: X,Y=D[i][2]; q=np.array(D[i][1]); q[m[Y-y0:Y-y0+q.shape[0],X-x0:X-x0+q.shape[1]]]=0; D[i][1]=Image.fromarray(q,'RGBA')
# one sheet of all pictures
ent=[]; un={}
for (sy,i,(x,y),b),(pid,_) in zip(D,TAG):
    bb=i.getbbox()
    if not bb: continue
    i=i.crop(bb); k=hashlib.md5(i.tobytes()+bytes(str(i.size),'ascii')).hexdigest(); un.setdefault(k,i); ent.append([k,int(x+bb[0]+ox),int(y+bb[1]+oy),round(float(sy+oy),2)])
pos={}; X=Y=R=0; WW=1536
for k,i in sorted(un.items(),key=lambda t:-t[1].height):
    if X+i.width+1>WW: X=0; Y+=R+1; R=0
    pos[k]=(X,Y,i.width,i.height); X+=i.width+1; R=max(R,i.height)
at=Image.new('RGBA',(WW,Y+R))
for k,i in un.items(): at.paste(i,pos[k][:2])
def b64(i,**k): f=io.BytesIO(); i.save(f,'WEBP',**k); return 'data:image/webp;base64,'+base64.b64encode(f.getvalue()).decode()
c=(P-4,P-20,w+P+4,h+P+16); gr=im.convert('RGB').crop(c)
ids={(p['id'],p['yaw']) for p in M['pieces']}; pk={}
for f in sorted(os.listdir(KIT)):
    if f.startswith(('buildings_','props','nature')) and f.endswith('.json') and 'dev_' not in f:
        for p in json.load(open(KIT+f))['pieces']:
            if (p['id'].replace('set_',''),p['yaw']) in ids: pk.setdefault(f"{p['id']}|{p['yaw']}",dict(layers=[{k:l[k] for k in('ox','oy','w','h','sy')} for l in p['layers']]))
O=json.load(open(GAME+'/outlines.json')); O['p']={k:v for k,v in O['p'].items() if k in {i for i,_ in ids}}
data=dict(map={k:M[k] for k in('w','h','cells','pieces','ways')},outlines=O,pieces=pk,ent=[[*pos[k],x,y,sy] for k,x,y,sy in ent],gx=c[0]+ox,gy=c[1]+oy,name=N)
rd=lambda f:open(f).read().replace('</script','<\\/script'); t=open(H+'/page.html').read()
for k,v in dict(UNITS=rd(KIT+'units.js'),FOLK=rd(KIT+'villagers.js'),WALK=rd(GAME+'/walk.js'),DATA=json.dumps(data,separators=(',',':')),GROUND=b64(gr,quality=88,method=6),ATLAS=b64(at,lossless=True,method=6)).items(): t=t.replace('/*%s*/'%k,v)
open(OUTF,'w').write(t); print(OUTF,os.path.getsize(OUTF)//1024,'KB; sheet',at.size,len(un),'pictures; loose things left out',gone,'of',len(left))
