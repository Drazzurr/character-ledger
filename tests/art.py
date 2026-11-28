"""Portrait Studio checks. Run from repo root: python3 tests/art.py"""
import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8797'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
U='http://localhost:8797/index.html';fails=[];n=0
def ok(c,m):
    global n;n+=1
    if not c:fails.append(m);print('FAIL',m)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch()
    for vw,vh,mob in ((1440,900,False),(412,915,True)):
      ctx=b.new_context(viewport={'width':vw,'height':vh},has_touch=mob,is_mobile=mob);pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
      pg.goto(U);pg.evaluate("localStorage.clear()");pg.goto(U);pg.wait_for_function("document.body.classList.contains('shell-ready')");pg.wait_for_timeout(600)
      pg.evaluate("LedgerApp.open(LedgerApp.S.characters[0].id);LedgerApp.tab('details')");pg.wait_for_timeout(500)
      tag='%dpx '%vw
      pg.wait_for_selector('#artBtn',timeout=6000)
      ok(pg.query_selector('#artBtn') is not None,tag+'Studio button sits beside the portrait controls')
      pg.click('#artBtn');pg.wait_for_selector('#artOv:not([hidden])')
      p=pg.input_value('#artP')
      nm=pg.evaluate("LedgerApp.S.characters[0].name");cl=pg.evaluate("LedgerApp.S.characters[0].cls||''")
      ok(nm in p,tag+'prompt names the character')
      ok(len(p)>250,tag+'prompt is detailed')
      ok('charcoal' in p,tag+'house palette is included')
      pg.select_option('#artS','ink');ok('parchment' in pg.input_value('#artP'),tag+'style changes the prompt')
      pg.fill('#artL-hair','silver braids');ok('silver braids hair' in pg.input_value('#artP'),tag+'look notes flow into the prompt')
      pg.uncheck('#artH');ok('charcoal' not in pg.input_value('#artP'),tag+'palette can be turned off')
      pg.select_option('#artS','token');ok(pg.is_disabled('#artF'),tag+'token style fixes the framing')
      ok(pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),tag+'no sideways scroll')
      pg.click('[data-art="tab:emblem"]');ok(pg.query_selector('#artSvg svg') is not None,tag+'emblem is drawn')
      a=pg.inner_html('#artSvg');pg.click('[data-art="shuffle"]');ok(pg.inner_html('#artSvg')!=a,tag+'ornament varies')
      pg.click('[data-art="use"]');pg.wait_for_function("LedgerApp.portrait(LedgerApp.S.characters[0].id).startsWith('data:image/jpeg')",timeout=5000)
      ok(True,tag+'emblem becomes the portrait')
      pg.click('[data-art="clear"]');ok(pg.evaluate("LedgerApp.portrait(LedgerApp.S.characters[0].id)")=="",tag+'portrait can be removed')
      pg.keyboard.press('Escape');ok(pg.evaluate("document.getElementById('artOv').hidden"),tag+'Escape closes')
      # every character, every system, builds without error
      ok(pg.evaluate("LedgerApp.S.characters.every(c=>LedgerArt.buildPrompt(c).text.length>100&&LedgerArt.emblemSvg(c).indexOf('<svg')===0)"),tag+'works for every character and system')
      # turning it off removes it, turning on brings it back
      pg.evaluate("LedgerApp.openSettings()");pg.click('#artTog');pg.wait_for_timeout(200)
      ok(pg.query_selector('#artBtn') is None and pg.query_selector('#artOv') is None,tag+'off removes the button and window')
      ok('Turn on' in pg.inner_text('#artTog'),tag+'toggle label flips')
      pg.reload();pg.wait_for_timeout(1500);pg.evaluate("LedgerApp.open(LedgerApp.S.characters[0].id);LedgerApp.tab('details')");pg.wait_for_timeout(500)
      ok(pg.evaluate("!window.LedgerArt")and pg.query_selector('#artBtn') is None,tag+'stays off after reload and art.js is not even loaded')
      pg.evaluate("LedgerApp.openSettings()");pg.click('#artTog');pg.wait_for_selector('#artBtn',timeout=6000)
      ok(True,tag+'turning on again loads it')
      ok(not errs,tag+'no page errors '+str(errs[:2]))
      ctx.close()
    # deleting the file entirely leaves the app untouched
    ctx=b.new_context(viewport={'width':1440,'height':900});pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.route('**/art.js',lambda r:r.fulfill(status=404,body=''))
    pg.goto(U);pg.evaluate("localStorage.clear()");pg.goto(U);pg.wait_for_timeout(1500)
    pg.evaluate("LedgerApp.open(LedgerApp.S.characters[0].id);LedgerApp.tab('details')");pg.wait_for_timeout(500)
    ok(pg.query_selector('#artBtn') is None and pg.query_selector('.portrow') is not None and not errs,'app is fine when art.js is missing')
finally: srv.kill()
print(n,'checks,',len(fails),'failed')
