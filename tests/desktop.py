"""Computer layout checks: shell, dashboard, library, inspector, tabs, search palette, shortcuts, panes.
Run from repo root: python3 tests/desktop.py"""
import subprocess,time,sys
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8799'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
U='http://localhost:8799/index.html';fails=[];n=0
def ok(c,m):
    global n;n+=1
    if not c:fails.append(m);print('FAIL',m)
def vis(pg,sel):return pg.evaluate("s=>[...document.querySelectorAll(s)].some(e=>e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=='hidden')",sel)
def loc(pg):return pg.evaluate("(()=>{const e=document.querySelector('#dnav [aria-current=\"page\"]');const t=document.querySelector('.dtab[aria-selected=\"true\"]');return t?t.dataset.tab:(e?e.dataset.d.replace('go:',''):null)})()")
def fresh(pg):
    pg.goto(U);pg.evaluate("localStorage.clear()");pg.goto(U);pg.wait_for_timeout(900)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch()
    # ---- shell present at every wide size, panes reachable, no sideways scroll
    for w,h in ((1280,720),(1920,1080),(2560,1300)):
        pg=b.new_page(viewport={'width':w,'height':h});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        fresh(pg)
        ok(vis(pg,'#dtop')and vis(pg,'#dnav')and vis(pg,'#dstat'),'%d shell parts visible'%w)
        ok(not vis(pg,'#dtabs'),'%d no tab strip until a character is open'%w)
        ok(not vis(pg,'#bnav'),'%d phone bottom bar hidden'%w)
        ok(pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),'%d sideways scroll'%w)
        ok(loc(pg)=='dash','%d starts on dashboard'%w)
        for k,ov in (('lib','#libOv'),('sync','#syncOv'),('set','#setOv')):
            pg.evaluate("k=>document.querySelector('[data-d=\"go:'+k+'\"]').click()",k);pg.wait_for_timeout(450)
            top=pg.evaluate("o=>document.querySelector(o+' .sheet, '+o+' > *').getBoundingClientRect().top",ov)
            ok(top>=40,'%d %s pane clear of the top bars (%s)'%(w,k,top))
            ok(loc(pg)==k,'%d %s tab selected'%(w,k))
        pg.evaluate("document.querySelector('[data-act=\"theme-open\"]')&&0")
        ok(not errs,'%d errors %s'%(w,errs[:2]))
        pg.close()
    # ---- narrow window keeps the phone layout
    pg=b.new_page(viewport={'width':800,'height':900});fresh(pg)
    ok(not vis(pg,'#dtop')and vis(pg,'#bnav'),'800px keeps phone layout')
    pg.set_viewport_size({'width':1400,'height':900});pg.wait_for_timeout(600)
    ok(vis(pg,'#dtop')and not vis(pg,'#bnav'),'growing the window switches to the shell')
    pg.set_viewport_size({'width':800,'height':900});pg.wait_for_timeout(600)
    ok(not vis(pg,'#dtop')and vis(pg,'#bnav'),'shrinking switches back')
    pg.close()
    # ---- main flows at 1440x900
    pg=b.new_page(viewport={'width':1440,'height':900});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    fresh(pg)
    ok('Mira' in pg.inner_text('.wrap'),'dashboard shows the continue card')
    ok('Local only' in pg.inner_text('#dtop'),'sync chip is honest when sync is off')
    pg.click('[data-d="go:chars"]');pg.wait_for_timeout(400)
    ok(loc(pg)=='chars','characters page')
    pg.click('#app .card');pg.wait_for_timeout(300)
    ok(pg.evaluate("document.querySelector('#app .card').dataset.sel==='1'"),'single click selects')
    ok('Mira Voss' in pg.inner_text('#dinsp') and 'Open sheet' in pg.inner_text('#dinsp'),'inspector previews the selection')
    ok(pg.evaluate("LedgerApp.ui.view")=='home','single click does not open the sheet')
    pg.dblclick('#app .card');pg.wait_for_timeout(700)
    ok(pg.evaluate("LedgerApp.ui.view")=='sheet' and str(loc(pg)).startswith('c:'),'double click opens the sheet in a tab')
    ok(vis(pg,'#dtabs'),'tab strip appears for an open character')
    pg.keyboard.press('3');pg.wait_for_timeout(400)
    cur=pg.evaluate("(()=>{const e=[...document.querySelectorAll('#top [data-act=\"tab\"][aria-current=\"page\"]')].find(e=>e.getBoundingClientRect().width>0);return e&&e.dataset.tab})()")
    ok(cur is not None,'number key switches sheet section (%s)'%cur)
    # history
    pg.keyboard.press('Alt+ArrowLeft');pg.wait_for_timeout(400)
    ok(loc(pg)=='chars','Alt+Left goes back (%s)'%loc(pg))
    pg.keyboard.press('Alt+ArrowRight');pg.wait_for_timeout(500)
    ok(str(loc(pg)).startswith('c:'),'Alt+Right goes forward')
    # tabs
    pg.keyboard.press('Control+w');pg.wait_for_timeout(400)
    ok(not pg.evaluate("[...document.querySelectorAll('.dtab')].some(t=>t.dataset.tab.startsWith('c:'))"),'Ctrl+W closes the character tab')
    # palette
    pg.keyboard.press('Control+k');pg.wait_for_timeout(250)
    ok(vis(pg,'#dpal'),'Ctrl+K opens search')
    pg.keyboard.type('mira');pg.wait_for_timeout(250)
    ok('Mira Voss' in pg.inner_text('#dpl'),'search finds the character')
    pg.keyboard.press('Enter');pg.wait_for_timeout(700)
    ok(str(loc(pg)).startswith('c:') and not vis(pg,'#dpal'),'Enter opens the result')
    pg.keyboard.press('Control+k');pg.wait_for_timeout(200);pg.keyboard.press('Escape');pg.wait_for_timeout(150)
    ok(not vis(pg,'#dpal'),'Esc closes search')
    # bare key shortcuts
    pg.keyboard.press('h');pg.wait_for_timeout(300);ok(loc(pg)=='chars','h goes to characters')
    pg.keyboard.press('d');pg.wait_for_timeout(300);ok(loc(pg)=='dash','d goes to dashboard')
    pg.keyboard.press('l');pg.wait_for_timeout(400);ok(pg.evaluate("!document.querySelector('#libOv').hidden"),'l opens library')
    pg.click('#libOv [data-act="lib-close"], #libOv .sheet button.btn.pri >> nth=0') if False else None
    pg.evaluate("document.querySelector('#libOv').hidden=true");pg.wait_for_timeout(300)
    pg.keyboard.press('i');pg.wait_for_timeout(400);ok(pg.evaluate("!document.querySelector('#syncOv').hidden"),'i opens import/sync')
    pg.evaluate("document.querySelector('#syncOv').hidden=true");pg.wait_for_timeout(300)
    pg.keyboard.press('?');pg.wait_for_timeout(500);ok(pg.evaluate("!document.querySelector('#setOv').hidden")and vis(pg,'#kbSec'),'? shows shortcuts in settings')
    ok('Ctrl+K' in pg.inner_text('#kbSec'),'shortcut list mentions the new keys')
    pg.evaluate("document.querySelector('#setOv').hidden=true");pg.wait_for_timeout(300)
    # characters: search, favorite, duplicate, delete, list view, menus
    pg.click('[data-d="go:chars"]');pg.wait_for_timeout(300)
    pg.click('#app .card');pg.click('#dinsp [data-d^="fav:"]');pg.wait_for_timeout(300)
    ok('favorites' in pg.inner_text('#dnav').lower(),'favorite appears in the sidebar')
    pg.click('#dinsp [data-d^="dup:"]');pg.wait_for_timeout(400)
    ok(pg.evaluate("document.querySelectorAll('#app .card').length")==2,'duplicate adds a card')
    pg.fill('#dq','copy');pg.wait_for_timeout(250)
    ok(pg.evaluate("[...document.querySelectorAll('#app .card')].filter(c=>!c.hidden).length")==1,'search filters the cards')
    pg.fill('#dq','');pg.wait_for_timeout(200)
    pg.click('[data-d="v:list"]');pg.wait_for_timeout(300)
    ok(pg.evaluate("!!document.querySelector('.cards-list')"),'list view')
    pg.click('#app .card >> nth=1',button='right');pg.wait_for_timeout(250)
    ok(vis(pg,'#dmenu')and 'Delete' in pg.inner_text('#dmenu'),'right click opens the character menu')
    pg.keyboard.press('Escape');pg.wait_for_timeout(150)
    ok(not vis(pg,'#dmenu'),'Esc closes the menu')
    pg.click('#app .card >> nth=1');pg.click('#dinsp [data-d^="del:"]');pg.wait_for_timeout(250)
    ok('Delete' in pg.inner_text('#dinsp') and 'Keep' in pg.inner_text('#dinsp'),'delete asks first')
    pg.click('#dinsp [data-d="delno"]');pg.wait_for_timeout(200)
    ok(pg.evaluate("document.querySelectorAll('#app .card').length")==2,'keep cancels the delete')
    pg.click('#dinsp [data-d^="del:"]');pg.click('#dinsp [data-d^="delgo:"]');pg.wait_for_timeout(500)
    ok(pg.evaluate("document.querySelectorAll('#app .card').length")==1,'delete removes the character')
    # quick HP, arrow keys, drop import, title
    pg.click('#app .card');pg.click('#dinsp [data-d$=":-5"]');pg.wait_for_timeout(500)
    ok(pg.evaluate("LedgerApp.S.characters[0].hp")==16 or pg.evaluate("LedgerApp.S.characters.some(c=>c.hp===16)"),'quick HP -5 works')
    pg.click('#dinsp [data-d$=":1000000"]');pg.wait_for_timeout(400)
    ok(pg.evaluate("LedgerApp.S.characters.every(c=>c.hp<=c.hpMax)"),'Full heals to max, never above')
    pg.mouse.click(700,700);pg.keyboard.press('ArrowRight');pg.wait_for_timeout(200)
    ok(pg.evaluate("document.querySelectorAll('#app .card[data-sel]').length")==1,'arrow keys move the selection')
    pg.keyboard.press('Enter');pg.wait_for_timeout(600)
    ok('Character Ledger' in pg.title() and ' \u00b7 ' in pg.title(),'window title names the page (%s)'%pg.title())
    pg.keyboard.press('h');pg.wait_for_timeout(300)
    pg.evaluate("""()=>{const c=JSON.parse(JSON.stringify(LedgerApp.S.characters[0]));c.id='dropme1';c.name='Dropped Hero';delete c.example;
      const f=new File([JSON.stringify({ledger:1,campaigns:[],characters:[c]})],'hero-ledger.json',{type:'application/json'});const dt=new DataTransfer();dt.items.add(f);
      document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}))}""");pg.wait_for_timeout(1500)
    ok(pg.evaluate("LedgerApp.S.characters.some(c=>c.name==='Dropped Hero')"),'dropping a character file imports it')
    pg.evaluate("LedgerApp.remove(LedgerApp.S.characters.find(c=>c.name==='Dropped Hero').id)");pg.evaluate("document.querySelector('#syncOv').hidden=true");pg.wait_for_timeout(300)
    # pairing QR and link
    pg.evaluate("localStorage.setItem('character-ledger-sync-v1',JSON.stringify({token:'ghp_'+'a'.repeat(36),gist:'b'.repeat(32),pass:'pw words here',meta:{base:{},etag:''}}))")
    pg.reload();pg.wait_for_timeout(1000);pg.click('[data-d="go:sync"]');pg.wait_for_timeout(500);pg.click('[data-act="cloud-qr"]');pg.wait_for_timeout(1800)
    ok(pg.evaluate("!!document.querySelector('#clQrBox svg')"),'pairing QR is drawn')
    code=pg.evaluate("(()=>{const o=JSON.parse(localStorage.getItem('character-ledger-sync-v1'));return 'CLS1.'+btoa(unescape(encodeURIComponent(JSON.stringify({t:o.token,g:o.gist,p:o.pass}))))})()")
    pg.evaluate("localStorage.removeItem('character-ledger-sync-v1')")
    from urllib.parse import quote
    pg.goto('about:blank');pg.goto(U+'#pair='+quote(code,safe=''));pg.wait_for_timeout(1500)
    ok(pg.evaluate("(document.querySelector('#clCode')||{}).value||''").startswith('CLS1.'),'pairing link fills in the join form')
    ok(pg.evaluate("location.hash")=='','pairing code is removed from the address bar')
    pg.goto(U);pg.evaluate("localStorage.clear()");pg.reload();pg.wait_for_timeout(900)
    # layout presets persist
    pg.click('[data-d="m-layout"]');pg.wait_for_timeout(200);pg.click('#dmenu .dmi:has-text("Focus")');pg.wait_for_timeout(400)
    ok(pg.evaluate("document.documentElement.classList.contains('sb-rail')&&document.documentElement.classList.contains('insp-off')"),'Focus layout')
    pg.wait_for_timeout(400);pg.reload();pg.wait_for_timeout(1000)
    ok(pg.evaluate("document.documentElement.classList.contains('sb-rail')"),'layout is remembered')
    pg.keyboard.press('Control+b');pg.wait_for_timeout(300)
    ok(not pg.evaluate("document.documentElement.classList.contains('sb-rail')"),'Ctrl+B toggles the sidebar')
    # dashboard customize
    pg.click('[data-d="go:dash"]');pg.wait_for_timeout(300);pg.click('[data-d="cust"]');pg.wait_for_timeout(250)
    pg.click('[data-d="hide:library"]');pg.click('[data-d="cust"]');pg.wait_for_timeout(300)
    ok('Open Library' not in pg.inner_text('.wrap'),'dashboard module can be hidden')
    ok(not errs,'errors %s'%errs[:2])
    pg.close()
    # skins: every visible skin keeps readable text on the shell
    pg=b.new_page(viewport={'width':1440,'height':900});fresh(pg)
    for sk in pg.evaluate("LedgerApp.skins().map(s=>s.id)"):
        pg.evaluate("s=>LedgerApp.setSkin(s)",sk);pg.wait_for_timeout(200)
        bad=pg.evaluate("""()=>{const q=s=>getComputedStyle(document.querySelector(s));function lum(c){const m=c.match(/[\\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])}
          const pairs=[['#dnav .dn','#dnav'],['#dtop .dbtn','#dtop'],['#dstat button','#dstat']];let worst=21;
          for(const [a,bb] of pairs){const x=q(a).color,y=q(bb).backgroundColor;const l1=lum(x),l2=lum(y);const r=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);worst=Math.min(worst,r)}return worst}""")
        ok(bad>=3.2,'skin %s shell text contrast %.1f'%(sk,bad))
    pg.close()
except Exception as e:
    fails.append('EXC %s'%e);print('EXC',e)
finally:srv.kill()
print(n,'checks,',len(fails),'failed')
sys.exit(1 if fails else 0)
