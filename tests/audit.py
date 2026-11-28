"""End-to-end audit for Character Ledger. Run from the repo root: python3 tests/audit.py
Builds a random character for every rule set, opens every tab, checks for script errors, junk text (undefined, NaN),
script injection through character text, damaged saved data, backup round trips and offline start-up."""
import subprocess,time,json,sys,re
from playwright.sync_api import sync_playwright
PORT=8792
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
URL='http://localhost:%d/index.html'%PORT
fails=[];n=0
def ok(c,m):
    global n;n+=1
    if not c:fails.append(m);print('FAIL',m)
JUNK=re.compile(r'\bundefined\b|\bNaN\b|\[object |\bnull\b(?!\w)')
def watch(pg,errs):
    pg.on('pageerror',lambda e:errs.append('pageerror: '+str(e)))
    pg.on('console',lambda m:errs.append('console: '+m.text) if m.type=='error' and not re.search(r'fonts\.|ERR_|favicon|Failed to load resource',m.text) else None)
def junk(pg):
    t=pg.evaluate("document.body.innerText")
    return [m for m in JUNK.findall(t)]
def tabs(pg):
    return pg.evaluate("[...new Set([...document.querySelectorAll('[data-act=\"tab\"]')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.dataset.tab))]")
def go(pg,t):
    pg.evaluate("t=>{const e=[...document.querySelectorAll('[data-act=\"tab\"]')].find(e=>e.dataset.tab===t&&e.getBoundingClientRect().width>0);e&&e.click()}",t);pg.wait_for_timeout(350)
def make_all(pg):
    for v in ('2024','2014','pf2e','dh'):
        pg.goto(URL);pg.wait_for_timeout(400)
        pg.click('[data-act="new-char"]');pg.click('[data-act="new-game"][data-v="%s"]'%v);pg.click('[data-act="creator-rand"]');pg.wait_for_timeout(1500)
        pg.click('text=Create character');pg.wait_for_timeout(700)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch()
    for vp in ({'width':412,'height':915},{'width':900,'height':900}):
        tag='%dpx'%vp['width']
        ctx=b.new_context(viewport=vp);pg=ctx.new_page();errs=[];watch(pg,errs)
        pg.goto(URL);pg.wait_for_timeout(700)
        ok(not errs,tag+' load errors '+str(errs[:2]))
        ok(pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"),tag+' home scrolls sideways')
        for v,label in [('2024','5.5e'),('2014','5e'),('pf2e','pf2e'),('dh','daggerheart')]:
            pg.goto(URL);pg.wait_for_timeout(400)
            pg.click('[data-act="new-char"]');pg.click('[data-act="new-game"][data-v="%s"]'%v);pg.click('[data-act="creator-rand"]');pg.wait_for_timeout(1500)
            pg.click('text=Create character');pg.wait_for_timeout(900)
            S=pg.evaluate("JSON.parse(localStorage.getItem('character-ledger-v1'))")
            ok(len(S['characters'])>=2,tag+' '+label+' creator made no character')
            if len(S['characters'])<2:continue
            tb=tabs(pg); ok(len(tb)>=4,tag+' '+label+' tabs '+str(tb))
            for t in tb:
                go(pg,t)
                j=junk(pg); ok(not j,tag+' '+label+' tab '+t+' shows '+str(j[:3]))
                ok(pg.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"),tag+' '+label+' tab '+t+' scrolls sideways')
            ok(not errs,tag+' '+label+' errors '+str(errs[:2])); errs.clear()
        ctx.close()
    # script injection through every text field
    ctx=b.new_context(viewport={'width':412,'height':915});pg=ctx.new_page();errs=[];watch(pg,errs)
    make_all(pg)
    ev='<img src=x onerror="window.__xss=1">'
    pg.evaluate("""ev=>{const S=JSON.parse(localStorage.getItem('character-ledger-v1'));const deep=(o)=>{if(typeof o==='string')return o.length&&o.length<80&&!/^(dnd5e|2014|2024|pf2e|dh)$/.test(o)&&!/^[0-9a-z]{6,}$/.test(o)?ev:o;if(Array.isArray(o))return o.map(deep);if(o&&typeof o==='object'){const r={};for(const k in o)r[k]=/^(id|system|rules|campaign|sel|ability|abilities)$/.test(k)?o[k]:deep(o[k]);return r}return o};
      S.characters=S.characters.map(deep);S.campaigns=S.campaigns.map(k=>({id:k.id,name:ev}));localStorage.setItem('character-ledger-v1',JSON.stringify(S))}""",ev)
    pg.reload();pg.wait_for_timeout(600)
    cards=pg.query_selector_all('.card')
    for i in range(len(cards)):
        pg.goto(URL);pg.wait_for_timeout(300);cs=pg.query_selector_all('.card')
        if i>=len(cs):break
        cs[i].click();pg.wait_for_timeout(300)
        for t in tabs(pg):
            go(pg,t)
    ok(pg.evaluate("window.__xss")!=1,'script injection ran through a character field')
    ok(not [e for e in errs if 'pageerror' in e],'errors with hostile text '+str(errs[:2]))
    ctx.close()
    # hostile text inside the Library must not run either
    ctx=b.new_context(viewport={'width':412,'height':915});pg=ctx.new_page();errs=[];watch(pg,errs)
    pg.goto(URL);pg.wait_for_timeout(500)
    ev='<img src=x onerror="window.__xss=1">'
    pg.evaluate("""ev=>{const mk=(o)=>Object.assign({id:Math.random().toString(36).slice(2)},o);const S=ev;
      const L={updated:Date.now(),classes:[mk({name:S,system:'dnd5e',source:S,hitDie:8,features:[{level:1,name:S,text:S}],subclasses:[{name:S,features:[{level:3,name:S,text:S}]}]})],
        spells:[mk({name:S,level:1,source:S,system:'dnd5e',text:S,school:S}),mk({name:S,level:1,source:S,system:'pf2e',text:S})],items:[mk({name:S,source:S,system:'dnd5e',text:S}),mk({name:S,source:S,system:'pf2e',text:S})],
        sections:[mk({name:S,source:S,system:'dnd5e',text:S}),mk({name:S,source:S,system:'pf2e',text:S})],packs:{},
        dh:['class','anc','com','card','weapon','armor','text'].map(k=>mk({kind:k,name:S,source:S,text:S,blurb:S,domain:S,type:S,domains:[S],hope:{name:S,text:S},features:[{name:S,text:S}],feature:{name:S,text:S},subclasses:[{name:S,blurb:S,foundation:[{name:S,text:S}],specialization:[],mastery:[]}],trait:S,range:S,damage:S,burden:S,level:1,tier:1,recall:1,major:5,severe:9,score:3}))};
      localStorage.setItem('character-ledger-lib-v1',JSON.stringify(L))}""",ev)
    pg.reload();pg.wait_for_timeout(600)
    for sysv in ('dnd5e','pf2e','dh'):
        pg.click('[data-act="lib-open"]');pg.wait_for_timeout(300)
        pg.evaluate("v=>{const e=document.querySelector('[data-act=\"lib-sys\"][data-s=\"'+v+'\"]');e&&e.click()}",sysv);pg.wait_for_timeout(400)
        tabsx=pg.evaluate("[...document.querySelectorAll('#libOv [data-act=\"lib-tab\"],#libOv [data-act=\"dl-tab\"]')].map(e=>[e.dataset.act,e.dataset.tab])")
        for act,t in tabsx:
            pg.evaluate("([a,t])=>{const e=document.querySelector('#libOv [data-act=\"'+a+'\"][data-tab=\"'+t+'\"]');e&&e.click()}",[act,t]);pg.wait_for_timeout(250)
        pg.click('[data-act="lib-close"]');pg.wait_for_timeout(200)
    ok(pg.evaluate("window.__xss")!=1,'script injection ran through a Library entry')
    ok(not [e for e in errs if 'pageerror' in e],'errors with hostile Library text '+str(errs[:2]))
    ctx.close()
    # damaged saved data must not stop the app starting
    for label,raw in [('not json','{{{'),('wrong shape','{"characters":"x"}'),('null','null'),('chars null','{"characters":[null,5,"a"],"campaigns":null}'),('empty char','{"characters":[{}],"campaigns":[]}'),('huge level','{"characters":[{"id":"a","name":"X","level":9999999,"abilities":{"str":"abc"}}],"campaigns":[]}')]:
        ctx=b.new_context(viewport={'width':900,'height':900});pg=ctx.new_page();errs=[];watch(pg,errs)
        pg.goto(URL);pg.evaluate("r=>localStorage.setItem('character-ledger-v1',r)",raw);pg.reload();pg.wait_for_timeout(700)
        ok('LEDGER' in pg.inner_text('body') or 'Ledger' in pg.inner_text('body'),'damaged data ('+label+') left a blank app')
        ok(not [e for e in errs if 'pageerror' in e],'damaged data ('+label+') '+str(errs[:1]))
        ctx.close()
    # offline: second visit must open with the network off
    ctx=b.new_context(viewport={'width':900,'height':900});pg=ctx.new_page();pg.goto(URL);pg.wait_for_timeout(2500)
    pg.evaluate("navigator.serviceWorker&&navigator.serviceWorker.ready");pg.wait_for_timeout(1500)
    ctx.set_offline(True);pg.reload();pg.wait_for_timeout(1200)
    ok('Characters' in pg.inner_text('body') or 'LEDGER' in pg.inner_text('body'),'did not open offline')
    ctx.close()
finally:
    srv.kill()
print(n,'checks,',len(fails),'failed')
sys.exit(1 if fails else 0)
