"""python3 hexbattle/make_town_pieces.py [art folder]   copies the town art into hexbattle/art/town and writes pieces_town.js: what each piece blocks.
The 'set_' packs are pictures only; their hexes come from the old pack with the same id, laid flat (one floor, see townmap.js)."""
import json,os,re,shutil,sys
H=os.path.dirname(os.path.abspath(__file__));A=sys.argv[1] if len(sys.argv)>1 else '/home/claude/battlekit/out';T=H+'/art_town';os.makedirs(T,exist_ok=True)
old={};L=[];cat={(p['id'],p['yaw']) for n in['buildings_horaro','buildings_roduro','buildings_common','buildings_qotiro'] for p in json.load(open(f'{H}/art/{n}.json'))['pieces']}
for n in['buildings_horaro','buildings_horaro_big','buildings_roduro','buildings_roduro_big']:
    for p in json.load(open(f'{A}/{n}.json'))['pieces']: old[p['id'],p['yaw']]=p
packs=['buildings_horaro_set','buildings_roduro_set','buildings_roduro_big','buildings_homes','buildings_guilds','buildings_library','buildings_qotiro_homes'];of={}
J=json.load(open(f'{A}/buildings_landmarks.json'))
for n in packs[:5]+packs[6:]:
    shutil.copy(f'{A}/{n}.png',T);shutil.copy(f'{A}/{n}.json',T)
from PIL import Image    # of the landmarks only the library is used: cut it out
lib=[p for p in J['pieces'] if p['id']=='library'];im=Image.open(f'{A}/buildings_landmarks.png');R=[l for p in lib for l in p['layers']+[p['shadow']] if l];W=1024;x=y=h=0
R.sort(key=lambda l:-l['h']);pos=[]
for l in R:
    if x+l['w']+1>W: x=0;y+=h+1;h=0
    pos.append((l['x'],l['y'],x,y));l['x'],l['y']=x,y;x+=l['w']+1;h=max(h,l['h'])
import numpy as np
a=np.array(im);tr=im.info.get('transparency');o=np.full((y+h,W),255,np.uint8)
for l,(sx,sy,dx,dy) in zip(R,pos): o[dy:dy+l['h'],dx:dx+l['w']]=a[sy:sy+l['h'],sx:sx+l['w']]
q=Image.fromarray(o,'P');q.putpalette(im.getpalette());q.save(T+'/buildings_library.png',transparency=tr,optimize=True);json.dump(dict(image='buildings_library.png',pieces=lib),open(T+'/buildings_library.json','w'),separators=(',',':'))
for n in packs:
    for p in json.load(open(f'{T}/{n}.json'))['pieces']:
        b=old.get((p['id'].replace('set_',''),p['yaw']),p);S=p['id'].startswith('set_')
        hx=[{k:v for k,v in dict(q=h['q'],r=h['r'],fill=h['fill'],frac=h.get('frac'),spots=h.get('spots') if h['fill']=='part' else None,rock=1 if S and h.get('lift')==14 else None).items() if v is not None} for h in b['hexes']]
        L.append(dict(id=p['id'],yaw=p['yaw'],name=p.get('name'),culture=p.get('culture'),pack=n,tags=[t for t in p['tags'] if t not in('water','deck','bridge','rock_landing')],hexes=hx))
for n in('stalls','bridges','yards'):
    for e in('png','json'): shutil.copy(f'{A}/{n}.{e}',T)
for n in('stalls','bridges','yards'):
  for p in json.load(open(f'{A}/{n}.json'))['pieces']: L.append(dict(id=p['id'],yaw=p['yaw'],name=p.get('name'),culture=p.get('culture'),pack=n,tags=p['tags'],hexes=[{k:v for k,v in h.items() if k in('q','r','fill','frac','spots','lift')} for h in p['hexes']]))
# fights saved on 2026-12-31 with the first stalls must replay the same: their hexes are kept as they were, and the six old stalls borrow a new one's picture
J=json.load(open(T+'/stalls.json'));PIC={p['id']:p for p in J['pieces']};BY={(p['id'],p['yaw']):p for p in L}
for o in json.load(open(H+'/first_stalls.json')):
    if 'as' in o: J['pieces'].append({**PIC[o['as']],'id':o['id'],'yaw':o['yaw'],'hexes':o['hexes']});L.append(dict(id=o['id'],yaw=o['yaw'],name=o['name'],culture=o['culture'],pack='stalls',tags=o['tags'],hexes=o['hexes']))
    else: BY[o['id'],o['yaw']]['hexes']=o['hexes']
json.dump(J,open(T+'/stalls.json','w'),separators=(',',':'))
# where each building's door is, in map pixels from its own hex, and which way it looks: x, y, nx, ny (from the walking outlines, as walk.js reads them)
import math
O=json.load(open(H+'/outlines.json'))['p'];DOORS={};LAND=r'rod_|qot_|guild_|hovel|turf_c|beehive|keel_|boat_hull|inn_|log_hall|smithy|library|healers|storehouse'
for i,e in O.items():
    if i.startswith('hor_') or not re.match(LAND,i): continue
    for y,v in e['y'].items():
        d=v[4] if len(v)>4 else e.get('d')
        if not d: continue
        a=math.radians(v[0]);c,s=math.cos(a),math.sin(a);DOORS[f'{i}|{int(y)%360}']=[round(d[0]*c+d[1]*s+v[1]),round(-d[0]*s+d[1]*c+v[2]),round(d[2]*c+d[3]*s,2),round(-d[2]*s+d[3]*c,2)]
# the ground each land building's walls really stand on, in squares of 8 units from its own hex: rows of y, first x, last x. Two buildings may not share it
def inside(S,x,y):
    if len(S)==3: return (x-S[0])**2+(y-S[1])**2<S[2]**2
    o=False;j=len(S)-2
    for i in range(0,len(S),2):
        if (S[i+1]>y)!=(S[j+1]>y) and x<(S[j]-S[i])*(y-S[i+1])/(S[j+1]-S[i+1])+S[i]: o=not o
        j=i
    return o
def turnto(S,a,dx,dy):
    c,s=math.cos(a),math.sin(a);n=[]
    for k in range(0,2 if len(S)==3 else len(S),2): n+=[S[k]*c+S[k+1]*s+dx,-S[k]*s+S[k+1]*c+dy]
    return n+list(S[2:]) if len(S)==3 else n
BODY={};POSTS={}    # POSTS: racks, rails and jars beside a stilt home, too small to be walls: only the painted boards go by them (floor.js)
for i,e in O.items():
    if not re.match(LAND+'|hor_(?!deck|rock$|rock_\\d|ramp)',i): continue
    for y,v in e['y'].items():
        W=[turnto(S,math.radians(v[0]),v[1],v[2]) for S in (v[3] if len(v)>3 else e.get('s',[]))];rows=[]
        if i.startswith('hor_'):
            Q=[round(t) for S in W if len(S)==3 and S[2]<=8 for t in S[:2]]
            if Q: POSTS[f'{i}|{int(y)%360}']=Q
        W=[S for S in W if len(S)>3 or S[2]>8]
        if not W: continue
        for r in range(-24,25):
            g=[c for c in range(-24,25) if any(inside(S,c*8+4,r*8+4) for S in W)]
            while g:
                n=1
                while n<len(g) and g[n]==g[0]+n: n+=1
                rows+=[r,g[0],g[n-1]];g=g[n:]
        if rows: BODY[f'{i}|{int(y)%360}']=rows
for p in json.load(open(f'{A}/props.json'))['pieces']:    # a moored boat: the same picture, but no place to stand
    if p['id']=='boat': L.append(dict(id='boat_afloat',yaw=p['yaw'],name='Moored boat',culture='generic',tags=['prop','seethrough','boat','water'],hexes=[dict(q=0,r=0,fill='full',frac=.9)]))
open(H+'/pieces_town.js','w').write('/* made by make_town_pieces.py - do not edit */\n(function (root) { const L = '+json.dumps(L,separators=(',',':'))+', D = '+json.dumps(DOORS,separators=(',',':'))+', B = '+json.dumps(BODY,separators=(',',':'))+', S = '+json.dumps(POSTS,separators=(',',':'))+';\nL.doors = D; L.body = B; L.posts = S; if (root) root.BKTownPieces = L; if (typeof module !== "undefined") module.exports = L; })(typeof window !== "undefined" ? window : null);\n')
print(len(L),'pieces',os.path.getsize(H+'/pieces_town.js')//1024,'KB; art',sum(os.path.getsize(T+'/'+f) for f in os.listdir(T))//1024,'KB')
