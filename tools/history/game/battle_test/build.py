import json, os
D='/home/claude/battle_proto'
a=json.load(open('/home/claude/game/ui/assets.json'))
s=open(D+'/ui.src.html').read()
s=s.replace('%%FONTS%%',open(D+'/fonts.css').read())
for k in ['panel','btn','btngo','parch','night']: s=s.replace('%%'+k.upper()+'%%',a[k])
s=s.replace('%%SIM%%',open(D+'/sim.js').read()).replace('%%UI%%',open(D+'/ui.js').read())
assert '%%' not in s, [s[i-20:i+30] for i in [s.index('%%')]]
os.makedirs(D+'/build',exist_ok=True)
open(D+'/build/index.html','w').write(s.replace('/*TESTHOOK*/',''))
open(D+'/build/index_t.html','w').write(s.replace('/*TESTHOOK*/',"window.__B = { get S() { return S; }, get snaps() { return snaps; }, cfg, begin, setSpeed: v => { speed = v; }, result };"))
print(len(s))
