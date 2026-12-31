"""python3 hexbattle/yard_walls.py [battlekit folder]   writes hexbattle/yard_walls.json
Which edges between two hexes have a building's own wall across them (an inn yard, a drill yard): worked out from the 3D
designs the art is drawn from. {"id|yaw": [[q, r, dir], ..]}  dir 0-5 = E SE SW W NW NE. make_pieces.js folds it into pieces.js."""
import sys,os,json,math,importlib,numpy as np
K=sys.argv[1] if len(sys.argv)>1 else '/home/claude/battlekit'; HERE=os.path.dirname(os.path.abspath(__file__))
sys.path[:0]=[K+'/common',K+'/buildings',K+'/camps']; os.chdir(K+'/buildings')
from build import footprint,yardprint,render; from export import hexc,in_hex
DIR=[(1,0),(0,1),(-1,1),(-1,0),(0,-1),(1,-1)]; out={}; G=4
for mod in ['items_common','items_qotiro','items_roduro']:
    M=importlib.import_module(mod); pack={}
    for p in json.load(open(f'{K}/out/buildings_{mod.split("_")[1]}.json'))['pieces']: pack[p['id'],p['yaw']]=p
    for it in M.ITEMS:
        d=it['design']; f=d['f']; D=2*d['R']; walk=d.get('walk',())
        for yaw in it.get('yaws',[0]):
            P=pack.get((it['id'],yaw))
            if not P or len(P['hexes'])<3 or sum(h['fill']!='full' for h in P['hexes'])<2: continue
            th=math.radians(yaw); c,s=math.cos(th),math.sin(th)
            def solid(X,Y,Z):
                X,Y,Z=[np.asarray(v,np.float32) for v in(X,Y,Z)]; parts=f(X*c-Y*s,X*s+Y*c,Z); m=parts[0][0]
                for q in parts[1:]: m=np.minimum(m,q[0])
                return m
            hx,(ox,oy)=(yardprint if walk else footprint)(solid,D,D,walk,yaw,it.get('snap',True)); H={(h['q'],h['r']):h for h in P['hexes']}
            if {(h['q'],h['r']) for h in hx}!=set(H):          # the quick shape lacks the surface noise: use the drawn one
                solid=render(d,yaw)['solid']; hx,(ox,oy)=(yardprint if walk else footprint)(solid,D,D,walk,yaw,it.get('snap',True))
                if {(h['q'],h['r']) for h in hx}!=set(H): print('footprint differs, skipped',it['id'],yaw); continue
            W=[]
            for (q,r),h in H.items():
                if h['fill']=='full': continue
                for n,(a,b) in enumerate(DIR):
                    o=H.get((q+a,r+b))
                    if o and o['fill']=='full': continue
                    if o is not None and n>2: continue          # each inner edge once
                    ax,ay=hexc(q,r); bx,by=hexc(q+a,r+b); xs=np.arange(min(ax,bx)-44,max(ax,bx)+45,G); ys=np.arange(min(ay,by)-46,max(ay,by)+47,G); X,Y=np.meshgrid(xs,ys)
                    inA=in_hex(X-ax,Y-ay); inB=in_hex(X-bx,Y-by); lift=max(h.get('lift') or 0,(o or {}).get('lift') or 0)
                    free=(inA|inB)&(solid((X-ox).ravel(),(Y-oy).ravel(),np.full(X.size,lift+9.)).reshape(X.shape)>4.5)
                    lab=np.zeros(X.shape,int); k=0
                    for j,i in zip(*np.nonzero(free)):
                        if lab[j,i]: continue
                        k+=1; st=[(j,i)]; lab[j,i]=k
                        while st:
                            y,x=st.pop()
                            for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
                                v,u=y+dy,x+dx
                                if 0<=v<X.shape[0] and 0<=u<X.shape[1] and free[v,u] and not lab[v,u]: lab[v,u]=k; st.append((v,u))
                    def comps(cx,cy,hh,inside):
                        S=[(cx+u,cy+v/.64) for u,v in (hh or {}).get('spots',[])]; R=set()
                        for u,v in S:
                            j,i=np.unravel_index(np.argmin((X-u)**2+(Y-v)**2+1e6*~free),X.shape); R.add(int(lab[j,i]))
                        if not S:                                # a whole hex: its largest free part
                            L=lab[inside&free]; R={int(np.bincount(L).argmax())} if L.size else set()
                        return R-{0}
                    if not comps(ax,ay,h,inA)&comps(bx,by,o,inB): W.append([q,r,n])
            if W: out[f"{it['id']}|{yaw}"]=W
json.dump(out,open(HERE+'/yard_walls.json','w'),separators=(',',':')); 
for k in out: print(k,len(out[k]))
