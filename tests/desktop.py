"""Desktop checks: wide screens, keyboard shortcuts, tall dialogs reachable. Run from repo root: python3 tests/desktop.py"""
import subprocess,time,sys,re
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8799'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
U='http://localhost:8799/index.html';fails=[];n=0
def ok(c,m):
    global n;n+=1
    if not c:fails.append(m);print('FAIL',m)
def vis(pg,sel):return pg.evaluate("s=>[...document.querySelectorAll(s)].some(e=>e.getBoundingClientRect().width>0)",sel)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch()
    for w,h in ((1280,720),(1920,1080),(2560,1300)):
        pg=b.new_page(viewport={'width':w,'height':h});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(U);pg.wait_for_timeout(500)
        ok(pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),'%d home sideways scroll'%w)
        # every dialog's top must be reachable
        for act,ov in (('sync-open','#syncOv'),('lib-open','#libOv'),('theme-open','#themeOv')):
            pg.goto(U);pg.wait_for_timeout(400);pg.evaluate("a=>document.querySelector('[data-act=\"'+a+'\"]').click()",act);pg.wait_for_timeout(500)
            top=pg.evaluate("o=>document.querySelector(o+' .sheet, '+o+' > *').getBoundingClientRect().top",ov)
            ok(top>=-1,'%d %s top cut off (%s)'%(w,act,top))
        ok(not errs,'%d errors %s'%(w,errs[:2]))
        pg.close()
    pg=b.new_page(viewport={'width':1440,'height':900});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(U);pg.wait_for_timeout(500)
    pg.keyboard.press('/');pg.wait_for_timeout(200);ok(pg.evaluate("document.activeElement&&document.activeElement.id==='hq'"),'/ focuses search')
    pg.keyboard.type('mira');pg.wait_for_timeout(300);ok('Mira' in pg.inner_text('body'),'search typing works (letters not hijacked)')
    pg.keyboard.press('Escape');pg.goto(U);pg.wait_for_timeout(400)
    pg.keyboard.press('n');pg.wait_for_timeout(300);ok(vis(pg,'[data-act="new-game"]'),'n opens new character')
    pg.goto(U);pg.wait_for_timeout(400);pg.keyboard.press('l');pg.wait_for_timeout(400);ok(pg.evaluate("!document.querySelector('#libOv').hidden"),'l opens library')
    pg.keyboard.press('Escape');pg.wait_for_timeout(200);ok(pg.evaluate("document.querySelector('#libOv').hidden"),'esc closes library')
    pg.keyboard.press('i');pg.wait_for_timeout(300);ok(pg.evaluate("!document.querySelector('#syncOv').hidden"),'i opens sync')
    pg.keyboard.press('Escape');pg.wait_for_timeout(200)
    pg.keyboard.press('?');pg.wait_for_timeout(400);ok(pg.evaluate("!document.querySelector('#setOv').hidden")and vis(pg,'#kbSec'),'? shows shortcuts in settings')
    pg.keyboard.press('Escape');pg.wait_for_timeout(200)
    # sheet tabs
    pg.evaluate("document.querySelector('[data-act=\"open\"]').click()");pg.wait_for_timeout(700)
    pg.keyboard.press('3');pg.wait_for_timeout(400)
    cur=pg.evaluate("(()=>{const e=[...document.querySelectorAll('[data-act=\"tab\"][aria-current=\"page\"], [data-act=\"tab\"][aria-pressed=\"true\"]')].find(e=>e.getBoundingClientRect().width>0);return e&&e.dataset.tab})()")
    ok(cur is not None,'number key switches tab (%s)'%cur)
    pg.keyboard.press('h');pg.wait_for_timeout(400);ok(vis(pg,'[data-act="new-char"]'),'h goes home')
    # side panel and updates
    pg.goto(U);pg.wait_for_timeout(500)
    ok(vis(pg,'.dside .dnew'),'side panel shows at 1440');ok(not vis(pg,'#bnav .nb'),'bottom bar hidden on desktop')
    pg.evaluate("document.querySelector('[data-act=\"set-open\"]').click()");pg.wait_for_timeout(300)
    pg.click('#updCheck');pg.wait_for_timeout(1200)
    ok('up to date' in pg.inner_text('#updInfo'),'update check says up to date: '+pg.inner_text('#updInfo'))
    pg.route('**/sw.js?chk=*',lambda r:r.fulfill(status=200,body='const VERSION="ledger-v999";'))
    pg.click('#updCheck');pg.wait_for_timeout(1200)
    ok(vis(pg,'#updApply') and 'newer version' in pg.inner_text('#updInfo'),'newer version offers install')
    pg.evaluate("document.querySelector('[data-act=\"theme-open\"]').click()");pg.wait_for_timeout(400)
    ok(pg.evaluate("!document.querySelector('#themeOv').hidden"),'themes open from settings')
    pg.keyboard.press('Escape');pg.wait_for_timeout(200)
    pg.select_option('#setFs','19');pg.wait_for_timeout(200)
    ok(pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--fs').trim()")=='19px','text size applies')
    pg.select_option('#setFs','15')
    pg.evaluate("document.querySelector('#setOv [data-act=\"sync-open\"]').click()");pg.wait_for_timeout(300)
    ok(pg.evaluate("document.querySelector('#setOv').hidden&&!document.querySelector('#syncOv').hidden"),'import/sync opens on top of settings')
    pg.keyboard.press('Escape')
    pm=b.new_page(viewport={'width':412,'height':900});pm.goto(U);pm.wait_for_timeout(500)
    ok(not vis(pm,'.dside'),'no side panel on phone');ok(vis(pm,'#bnav .nb'),'bottom bar on phone');pm.close()
    ok(not errs,'errors '+str(errs[:2]))
finally: srv.kill()
print('%d checks, %d failed'%(n,len(fails)));sys.exit(1 if fails else 0)
