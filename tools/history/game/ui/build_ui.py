import json
a=json.load(open('/home/claude/game/ui/assets.json'))
s=open('/home/claude/game/ui/index.src.html').read()
for k in ['panel','btn','btngo','btnon','thin','parch','night','wood','icons']:
    s=s.replace('%%'+k.upper()+'%%',a[k])
s=s.replace('%%ICONNAMES%%',json.dumps(a['names']))
assert '%%' not in s
open('/home/claude/game/build/index.html','w').write(s.replace('/*TESTHOOK*/',''))
open('/home/claude/game/build/index_t.html','w').write(s.replace('/*TESTHOOK*/',"window.__T = { get g() { return g; }, get A() { return A; }, render: () => render(), setTab: t => { tab = t; render(); }, stack, go: (s,p) => { stack[tab].push([s,p]); render(); } };"))
print(len(s))
