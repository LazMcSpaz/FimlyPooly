import json
from playwright.sync_api import sync_playwright as P
from PIL import Image,ImageDraw,ImageFont
f=lambda s,b='':ImageFont.truetype(f'/usr/share/fonts/truetype/dejavu/DejaVuSans{b}.ttf',s)
J=[('Lulolo','Dock quarter.png','Lulolo, a Horaro stilt town'),('Pemewe','Shore quarter.png','Pemewe, where the docks meet the land'),('Eldermead','Market square.png','Eldermead, a Roduro market square')]
with P() as p:
    b=p.chromium.launch()
    for n,o,t in J:
        M=json.load(open(n+'.json'));F=M['F'];g=b.new_page(viewport={'width':1400,'height':1500},device_scale_factor=5);g.goto(f'file:///home/claude/townmap/{n}.html');k=1400/(2*F);W,H=136*k,121.6*k
        X=(M['x']+F)*k-W/2;Y=70+(M['y']+F)*k-H/2;g.screenshot(path='c.png',clip={'x':X,'y':Y,'width':W,'height':H})
        a=Image.open('c.png').convert('RGB');m=Image.open(n+'.png');w=m.width;a=a.resize((w,round(w*a.height/a.width)),Image.LANCZOS)
        S=Image.new('RGB',(w,a.height+m.height+170),(24,26,30));d=ImageDraw.Draw(S);d.text((24,14),t,fill=(240,230,210),font=f(38,'-Bold'));d.text((24,66),"The generator's plan",fill=(200,195,180),font=f(24));S.paste(a,(0,104));d.text((24,a.height+120),'The same ground as a battle map',fill=(200,195,180),font=f(24));S.paste(m,(0,a.height+158));S.save('/mnt/user-data/outputs/'+o);print(S.size)
