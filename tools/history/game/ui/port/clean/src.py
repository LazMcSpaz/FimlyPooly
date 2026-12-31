# For every portrait: the matching crop of the source painting, and how much of each 56 px pixel is background there.
import numpy as np, json, cv2
from PIL import Image
D='/home/claude/game/portraits/';O='/mnt/user-data/outputs/';N='/home/claude/noble/';Q='/home/claude/uniq/'
SH={'RM':[(O+'roduro_men_sheet_01.jpg',4,4),(O+'roduro_men_husky_01.jpg',4,4)],'RF':[(D+'roduro_women_8_04.jpg',4,2)],'QM':[(D+'qotiro_men_8_03_cool.jpg',4,2)],'QF':[(D+'qotiro_women_8_02.jpg',4,2)],'QP':[(D+'qotiro_priestesses_4_02.jpg',2,2)],'HM':[(D+'horaro_men_8_03.jpg',4,2)],'HF':[(D+'horaro_women_8.jpg',4,2)],'TM':[(D+'tadoro_men_8.jpg',4,2)],'TF':[(D+'tadoro_women_8.jpg',4,2)],'QMa':[(D+'qotiro_men_8_armor_cool.jpg',4,2)],'HMa':[(D+'horaro_men_8_armor_final.jpg',4,2)],'TMa':[(D+'tadoro_men_8_armor.jpg',4,2)],'RN':[(N+'roduro_nobles_01.jpg',4,2)],'QN':[(N+'qotiro_nobles_01.jpg',4,2)],'HN':[(N+'horaro_nobles_01.jpg',4,2)],'TN':[(N+'tadoro_nobles_01.jpg',4,2)],'U':[(Q+'roduro_uniques_01.jpg',2,2),(Q+'qotiro_uniques_01.jpg',2,2),(Q+'horaro_uniques_01.jpg',2,2),(Q+'tadoro_uniques_02.jpg',2,2),('R',4,2)]}
S=56
def crops(f,c,r):
    im=np.asarray(Image.open(f).convert('RGB'));H,W,_=im.shape;cw,ch=W/c,H/r;s=round(min(cw,ch)*.94)
    return [im[round(j*ch+(ch-s)/2):,round(i*cw+(cw-s)/2):][:s,:s] for j in range(r) for i in range(c)]
def load():
    g=json.load(open('portraits.json'))['groups'];out={}
    for k,l in SH.items():
        a=[]
        for f,c,r in l:
            if f=='R':
                q=crops(Q+'unique_recruits_01.jpg',4,2);x=crops(Q+'fix_automaton_knight_02.jpg',2,1);a+=[x[0],q[1],q[2],q[3],q[4],x[1],q[6],q[7]]
            else: a+=crops(f,c,r)
        for i,x in enumerate(a[:g[k][1]]): out[g[k][0]*8+i]=(f'{k}{i}',x)
    return out
def small(x,interp=cv2.INTER_AREA): return cv2.resize(x,(S,S),interpolation=interp)
def field(src,alpha):
    # local background colour, spread from the source pixels already cut away
    h=src.shape[0];m=cv2.resize(cv2.erode((alpha==0).astype(np.uint8),np.ones((3,3))),(h,h),interpolation=cv2.INTER_NEAREST).astype(np.float32)
    f=src.astype(np.float32);k=h/6
    w=cv2.GaussianBlur(m,(0,0),k)+1e-6;loc=np.dstack([cv2.GaussianBlur(f[...,c]*m,(0,0),k)/w for c in range(3)])
    return loc
def frac(src,alpha,t):
    d=np.abs(src-field(src,alpha)).max(2);return small((d<=t).astype(np.float32))
