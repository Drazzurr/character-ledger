"""Separate notes boxes: migration of old combined notes, UI boxes in all systems, print. Run from repo root: python3 tests/notes.py"""
import subprocess,time,json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8794'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
fails=[];n=0
def ok(c,m):
    global n;n+=1
    if not c:fails.append(m);print('FAIL',m)
OLD="Backstory: Born in a port.\nRaised by smugglers.\n\nAppearance: Tall, scarred.\n\nPersonality traits: Wry.\n\nBonds: My crew.\n\nAllies and organizations: Harbor Guild\n\nEnemies and rivals: The Syndicate.\n\nAdditional notes: Session 1 loot"
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();pg=b.new_page(viewport={'width':412,'height':915});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8794/index.html');pg.evaluate("localStorage.clear()");pg.goto('http://localhost:8794/index.html');pg.wait_for_timeout(1200)
    for v in ('2024','pf2e','dh'):
        pg.goto('http://localhost:8794/index.html');pg.wait_for_timeout(400)
        pg.click('[data-act="new-char"]');pg.click('[data-act="new-game"][data-v="%s"]'%v);pg.click('[data-act="creator-rand"]');pg.wait_for_timeout(1500)
        pg.click('text=Create character');pg.wait_for_timeout(700)
    st=pg.evaluate("JSON.parse(localStorage.getItem('character-ledger-v1'))")
    for c in st['characters']:
        c.pop('nt',None);c['notes']=OLD
    pg.evaluate("s=>localStorage.setItem('character-ledger-v1',JSON.stringify(s))",st);pg.reload();pg.wait_for_timeout(1200)
    ids=pg.evaluate("LedgerApp.S.characters.map(c=>c.id+'|'+c.system)");print(ids)
    for e in ids:
        i,sy=e.split('|')
        c=pg.evaluate("i=>LedgerApp.S.characters.find(x=>x.id==i)",i)
        nt=c.get('nt',{})
        ok(nt.get('backstory')=='Born in a port.\nRaised by smugglers.',sy+' backstory split')
        ok(nt.get('appearance')=='Tall, scarred.' and nt.get('bonds')=='My crew.' and nt.get('personality')=='Wry.',sy+' other boxes')
        ok(nt.get('allies')=='Harbor Guild' and nt.get('enemies')=='The Syndicate.',sy+' allies/enemies')
        ok(c['notes']=='Session 1 loot',sy+' leftover stays in additional notes: '+repr(c['notes']))
        pg.evaluate("i=>LedgerApp.open(i)",i);pg.wait_for_timeout(500)
        pg.evaluate("()=>LedgerApp.tab('details')");pg.wait_for_timeout(400)
        keys=pg.evaluate("[...document.querySelectorAll('textarea[data-f]')].map(t=>t.dataset.f)")
        ok(all(('nt.'+k) in keys for k in ['backstory','appearance','personality','ideals','bonds','flaws','allies','enemies']) and 'notes' in keys,sy+' boxes shown '+str(keys))
        pg.fill('textarea[data-f="nt.ideals"]','Freedom');pg.dispatch_event('textarea[data-f="nt.ideals"]','input');pg.wait_for_timeout(300)
        ok(pg.evaluate("i=>LedgerApp.S.characters.find(x=>x.id==i).nt.ideals",i)=='Freedom',sy+' editing saves')
        pg.evaluate("()=>LedgerApp.home&&LedgerApp.home()")
    ok(not errs,'no page errors '+str(errs))
finally:
  srv.terminate()
print(n-len(fails),'/',n,'passed');raise SystemExit(1 if fails else 0)
