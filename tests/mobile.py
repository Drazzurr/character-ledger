"""Phone layout checks. Run from repo root: python3 tests/mobile.py"""
import subprocess,time,sys
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8798'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
U='http://localhost:8798/index.html';fails=[];n=0
def ok(c,m):
    global n;n+=1
    if not c:fails.append(m);print('FAIL',m)
def vis(pg,sel):return pg.evaluate("s=>[...document.querySelectorAll(s)].some(e=>e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=='hidden')",sel)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,is_mobile=True);pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(U);pg.evaluate("localStorage.clear()");pg.goto(U);pg.wait_for_timeout(900)
    ok(pg.evaluate("document.body.classList.contains('mob')"),'phone extras on')
    ok(not vis(pg,'#dtop'),'no computer shell on a phone')
    ok(vis(pg,'.mhero') and 'Mira' in pg.inner_text('.mhero'),'continue card shows')
    ok('On this device' in pg.inner_text('#mchip'),'sync chip is honest when sync is off')
    ok(pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),'no sideways scroll')
    hp0=pg.evaluate("LedgerApp.S.characters[0].hp")
    pg.click('[data-m$=":-5"]');pg.wait_for_timeout(400)
    ok(pg.evaluate("LedgerApp.S.characters[0].hp")==hp0-5,'quick -5 lowers HP')
    pg.click('[data-m$=":1000000"]') if False else pg.click('[data-m$=":5"]');pg.click('[data-m$=":5"]');pg.wait_for_timeout(300)
    ok(pg.evaluate("LedgerApp.S.characters[0].hp<=LedgerApp.S.characters[0].hpMax"),'HP never goes above max')
    # duplicate through the press-and-hold menu
    pg.evaluate("document.querySelector('#app .card').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))");pg.wait_for_timeout(250)
    ok(vis(pg,'#mmenu .msheet'),'press-and-hold opens options')
    pg.click('[data-m="mdup"]');pg.wait_for_timeout(400)
    ok(pg.evaluate("document.querySelectorAll('#app .card').length")==2,'duplicate works from the menu')
    pg.evaluate("document.querySelector('#app .card').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))");pg.wait_for_timeout(200)
    pg.click('[data-m="mfav"]');pg.wait_for_timeout(300)
    ok(vis(pg,'.mfavs'),'favorites strip appears')
    # list / grid
    pg.click('[data-m="v:list"]');pg.wait_for_timeout(300)
    ok(pg.evaluate("!!document.querySelector('.cards-list')"),'list view')
    pg.click('[data-m="v:grid"]');pg.wait_for_timeout(300)
    ok(pg.evaluate("!document.querySelector('.cards-list')"),'card view')
    # sort and filter
    pg.select_option('#msys','PF2e');pg.wait_for_timeout(300)
    ok(pg.evaluate("document.querySelectorAll('#app .card').length")==0,'system filter hides other games')
    pg.select_option('#msys','all');pg.wait_for_timeout(300)
    # tapping a card still opens the sheet
    pg.click('#app .card >> nth=0');pg.wait_for_timeout(600)
    ok(pg.evaluate("LedgerApp.ui.view")=='sheet','tap opens the sheet')
    pg.click('[data-act="back"]');pg.wait_for_timeout(400)
    # delete through the menu, with a confirm
    pg.evaluate("document.querySelector('#app .card').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))");pg.wait_for_timeout(200)
    pg.click('[data-m="mdel"]');pg.wait_for_timeout(200)
    ok('Keep' in pg.inner_text('#mmenu'),'delete asks first')
    pg.click('[data-m="delgo"]');pg.wait_for_timeout(500)
    ok(pg.evaluate("document.querySelectorAll('#app .card').length")==1,'delete removes it')
    # resizing up switches to the computer layout and back
    pg.set_viewport_size({'width':1400,'height':900});pg.wait_for_timeout(1200)
    ok(not pg.evaluate("document.body.classList.contains('mob')") and vis(pg,'#dtop'),'wide window leaves the phone layout')
    pg.set_viewport_size({'width':412,'height':900});pg.wait_for_timeout(1000)
    ok(pg.evaluate("document.body.classList.contains('mob')") and not vis(pg,'#dtop'),'narrow window comes back')
    ok(not errs,'errors %s'%errs[:2])
except Exception as e:
    fails.append('EXC %s'%e);print('EXC',e)
finally:srv.kill()
print(n,'checks,',len(fails),'failed')
sys.exit(1 if fails else 0)
