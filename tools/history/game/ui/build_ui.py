import json, os, re, shutil, glob
G=os.environ.get('GAME_DIR') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # the folder that holds game.js
a=json.load(open(G+'/ui/assets.json'))
s=open(G+'/ui/index.src.html').read()
s=s.replace('%%PEOPLEJS%%',open(G+'/ui/words.js').read()+open(G+'/ui/people_pages.js').read())  # who's-who cards, story pages, words of the island
for k in ['panel','btn','btngo','btnon','thin','parch','night','wood','icons']:
    s=s.replace('%%'+k.upper()+'%%',a[k])
s=s.replace('%%ZME%%','<i class="ic" aria-hidden="true" style="width:32px;height:32px;background-size:'+str(len(a['names'])*32)+'px 32px;background-position:-'+str(a['names'].index('company')*32)+'px 0"></i>')
s=s.replace('%%ICONNAMES%%',json.dumps(a['names']))
import base64
s=s.replace('%%PORTRAITS%%','data:image/png;base64,'+base64.b64encode(open(G+'/ui/port/portraits.png','rb').read()).decode())
s=s.replace('%%PORTIDX%%',open(G+'/ui/port/portraits.json').read())
s=s.replace('%%BATTLEART%%',json.dumps({k:'data:image/png;base64,'+base64.b64encode(open(G+'/ui/battleart/px_'+k+'.png','rb').read()).decode() for k in ['start','skirmish','victory','defeat','retreat','b_pack','b_great','b_kill','b_defeat','b_escape','d_start','d_victory','d_defeat','d_retreat','b_single']}))
assert '%%' not in s
open(G+'/build/index.html','w').write(s.replace('/*TESTHOOK*/',''))
open(G+'/build/index_t.html','w').write(s.replace('{ ...o, theme:', '{ ...o, test: 1, theme:').replace('/*TESTHOOK*/',"window.__T = { get g() { return g; }, get A() { return A; }, render: () => render(), setTab: t => { tab = t; render(); }, stack, go: (s,p) => { stack[tab].push([s,p]); render(); } };"))
print(len(s))
shutil.copy(G+'/game.js', G+'/build/game.js')
os.makedirs(G+'/build/battle',exist_ok=True)   # hex battles: rules load with the page, pictures with the first fight
for f in ['maps.js','engine.js','place.js','bodies.js','ai.js','pieces.js','screen.js','pieces_town.js','townplan.js','townmap.js','townrec.js','townwork.js','floor.js','cover.js','walk.js','stroll.js','outlines.json']: shutil.copy(G+'/hexbattle/'+f, G+'/build/battle/'+f)
for f in glob.glob(G+'/hexbattle/art/*')+glob.glob(G+'/hexbattle/art_town/*'): shutil.copy(f, G+'/build/battle/')
# the page loads build/game.js: keep it the same as the source

# guard: refuse to finish if the page script does not parse (a stray quote once blanked the start screen)
import subprocess, sys
for _f in ['build/index.html', 'build/index_t.html']:
    _r = subprocess.run(['node', '-e', "const s=require('fs').readFileSync(process.argv[1],'utf8');for(const m of s.matchAll(/<script>([\\s\\S]*?)<\\/script>/g))new Function(m[1]);", _f], cwd=G, capture_output=True, text=True)
    if _r.returncode: sys.exit('PAGE SCRIPT DOES NOT PARSE in ' + _f + ':\n' + _r.stderr[-400:])
