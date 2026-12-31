"""python3 sheet.py out.png pack [id,id..|-] [n views]  : the kit's own pictures with the walking outlines (red) and doors (green) drawn on the ground"""
import sys,json,math,os
from PIL import Image,ImageDraw
O='/home/claude/battlekit/out/'; J=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','outlines.json')))['p']
def shapes(id,yaw):
    p=J[id.replace('set_','')]; v=p['y'][str(yaw)]; a,dx,dy=v[:3]; own=len(v)>3 ; s=v[3] if own else p['s']; d=v[4] if len(v)>4 else p.get('d')
    c,n=math.cos(math.radians(a)),math.sin(math.radians(a)); face=len(v)>4
    if own and 'd' not in p and not face: pass
    T=lambda x,y:(x*c+y*n+dx,-x*n+y*c+dy)
    out=[]
    for q in s: out.append((*T(q[0],q[1]),q[2]) if len(q)==3 else [T(q[i],q[i+1]) for i in range(0,len(q),2)])
    return out,(d and (*T(d[0],d[1]),d[2]*c+d[3]*n,-d[2]*n+d[3]*c))
if __name__=='__main__':
    pk=json.load(open(O+sys.argv[2]+'.json')); im=Image.open(O+pk['image']).convert('RGBA'); ids=None if len(sys.argv)<4 or sys.argv[3]=='-' else sys.argv[3].split(','); n=int(sys.argv[4]) if len(sys.argv)>4 else 2; cnt={}; C=[]
    for p in pk['pieces']:
        if ids and p['id'] not in ids: continue
        cnt[p['id']]=cnt.get(p['id'],0)+1
        if cnt[p['id']]>n: continue
        L=p['layers']; x0=min(l['ox'] for l in L)-14; y0=min(l['oy'] for l in L)-4; x1=max(l['ox']+l['w'] for l in L)+14; y1=max(l['oy']+l['h'] for l in L)+20
        c=Image.new('RGBA',(int(x1-x0),int(y1-y0)),(92,104,80,255))
        for l in sorted(L,key=lambda l:l['sy']): c.alpha_composite(im.crop((l['x'],l['y'],l['x']+l['w'],l['y']+l['h'])),(int(l['ox']-x0),int(l['oy']-y0)))
        d=ImageDraw.Draw(c); S,D=shapes(p['id'],p['yaw']); B=lambda x,y:(x-x0,y*.64-y0)
        for q in S:
            if isinstance(q,tuple): x,y=B(q[0],q[1]); d.ellipse((x-q[2],y-q[2]*.64,x+q[2],y+q[2]*.64),outline=(255,40,40,255),width=2)
            else: d.line([B(*a) for a in q+[q[0]]],fill=(255,40,40,255),width=2)
        if D: a=B(D[0],D[1]); b=B(D[0]+D[2]*22,D[1]+D[3]*22); d.line([a,b],fill=(60,255,60,255),width=3)
        d.text((2,0),f"{p['id']} {p['yaw']}",fill=(255,255,255,255)); C.append(c)
    W=1900; x=y=h=0; pos=[]
    for c in C:
        if x+c.width>W: x=0; y+=h+4; h=0
        pos.append((x,y)); x+=c.width+4; h=max(h,c.height)
    s=Image.new('RGB',(W,y+h),(30,30,30)); [s.paste(c.convert('RGB'),q) for c,q in zip(C,pos)]; s.save(sys.argv[1]); print(s.size,len(C))
