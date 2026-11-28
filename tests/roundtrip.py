"""Backup round trip: export from one device, import on another, characters and library must match. python3 tests/roundtrip.py"""
import subprocess,time,json,sys
from playwright.sync_api import sync_playwright
PORT=8794
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
URL='http://localhost:%d/index.html'%PORT
fails=[];n=0
def ok(c,m):
    global n;n+=1
    if not c:fails.append(m);print('FAIL',m)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch()
    a=b.new_context(viewport={'width':412,'height':915}).new_page();errs=[];a.on('pageerror',lambda e:errs.append(str(e)))
    for v in ('2024','2014','pf2e','dh'):
        a.goto(URL);a.wait_for_timeout(400)
        a.click('[data-act="new-char"]');a.click('[data-act="new-game"][data-v="%s"]'%v);a.click('[data-act="creator-rand"]');a.wait_for_timeout(1500)
        a.click('text=Create character');a.wait_for_timeout(700)
    # a library entry of every kind
    a.evaluate("""()=>{const k='character-ledger-lib-v1';const L=JSON.parse(localStorage.getItem(k)||'{"classes":[],"spells":[],"items":[],"sections":[],"packs":{},"dh":[]}');
      L.dh=[{id:'d1',kind:'card',name:'Zed',domain:'Blade',level:1,type:'Ability',recall:1,text:'x',source:'B'}];
      L.spells=[{id:'s1',name:'Zap',level:1,source:'B',system:'dnd5e'}];localStorage.setItem(k,JSON.stringify(L))}""")
    a.reload();a.wait_for_timeout(600)
    A=a.evaluate("JSON.parse(localStorage.getItem('character-ledger-v1'))")
    a.click('[data-act="sync-open"]');a.wait_for_timeout(200)
    a.evaluate("document.querySelector('[data-act=\"copy-backup\"]').click()");a.wait_for_timeout(400)
    text=a.input_value('#outBox'); ok(len(text)>1000,'backup text empty')
    D=json.loads(text); ok(len(D['characters'])==len(A['characters']),'backup character count')
    ok(any(x.get('kind')=='card' for x in D['library'].get('dh',[])),'backup is missing Daggerheart library entries')
    bpg=b.new_context(viewport={'width':412,'height':915}).new_page();e2=[];bpg.on('pageerror',lambda e:e2.append(str(e)))
    bpg.goto(URL);bpg.wait_for_timeout(500)
    bpg.click('[data-act="sync-open"]');bpg.fill('#inBox',text);bpg.click('[data-act="import"]');bpg.wait_for_timeout(600)
    B=bpg.evaluate("JSON.parse(localStorage.getItem('character-ledger-v1'))")
    L=bpg.evaluate("JSON.parse(localStorage.getItem('character-ledger-lib-v1')||'null')")
    ids=lambda S:{c['id']:c for c in S['characters']}
    ia,ib=ids(A),ids(B)
    ok(all(i in ib for i in ia),'characters missing after import: %s'%[ia[i]['name'] for i in ia if i not in ib])
    for i in ia:
        if i in ib:
            ca=dict(ia[i]);cb=dict(ib[i]);ca.pop('updated',None);cb.pop('updated',None)
            ok(ca==cb,'character changed in round trip: '+ia[i]['name']+' '+str([k for k in ca if ca.get(k)!=cb.get(k)][:4]))
    ok(bool(L) and any(x.get('name')=='Zap' for x in L.get('spells',[])),'library spell lost')
    ok(bool(L) and any(x.get('name')=='Zed' for x in L.get('dh',[])),'Daggerheart library entry lost')
    ok(not e2,'errors '+str(e2[:1]))
finally: srv.kill()
print(n,'checks,',len(fails),'failed');sys.exit(1 if fails else 0)
