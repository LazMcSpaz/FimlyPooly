import json
a=json.load(open('/home/claude/game/ui/assets.json'))
s=open('/home/claude/game/ui/index.src.html').read()
for k in ['panel','btn','btngo','btnon','thin','parch','night','wood','icons']:
    s=s.replace('%%'+k.upper()+'%%',a[k])
s=s.replace('%%ZME%%','<i class="ic" aria-hidden="true" style="width:32px;height:32px;background-size:'+str(len(a['names'])*32)+'px 32px;background-position:-'+str(a['names'].index('company')*32)+'px 0"></i>')
s=s.replace('%%ICONNAMES%%',json.dumps(a['names']))
import base64
s=s.replace('%%PORTRAITS%%','data:image/png;base64,'+base64.b64encode(open('/home/claude/game/ui/port/portraits.png','rb').read()).decode())
s=s.replace('%%PORTIDX%%',open('/home/claude/game/ui/port/portraits.json').read())
s=s.replace('%%BATTLEART%%',json.dumps({k:'data:image/png;base64,'+base64.b64encode(open('/home/claude/game/ui/battleart/px_'+k+'.png','rb').read()).decode() for k in ['start','skirmish','victory','defeat','retreat','b_pack','b_great','b_kill','b_defeat','b_escape','d_start','d_victory','d_defeat','d_retreat','b_single']}))
assert '%%' not in s
open('/home/claude/game/build/index.html','w').write(s.replace('/*TESTHOOK*/',''))
open('/home/claude/game/build/index_t.html','w').write(s.replace('{ ...o, theme:', '{ ...o, test: 1, theme:').replace('/*TESTHOOK*/',"window.__T = { get g() { return g; }, get A() { return A; }, render: () => render(), setTab: t => { tab = t; render(); }, stack, go: (s,p) => { stack[tab].push([s,p]); render(); } };"))
print(len(s))
import shutil; shutil.copy('/home/claude/game/game.js', '/home/claude/game/build/game.js')  # the page loads build/game.js: keep it the same as the source

# guard: refuse to finish if the page script does not parse (a stray quote once blanked the start screen)
import subprocess, sys
for _f in ['build/index.html', 'build/index_t.html']:
    _r = subprocess.run(['node', '-e', "const s=require('fs').readFileSync(process.argv[1],'utf8');for(const m of s.matchAll(/<script>([\\s\\S]*?)<\\/script>/g))new Function(m[1]);", _f], cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))) if 'os' in dir() else None, capture_output=True, text=True)
    if _r.returncode: sys.exit('PAGE SCRIPT DOES NOT PARSE in ' + _f + ':\n' + _r.stderr[-400:])
