"""Two devices (a phone-sized and a desktop-sized browser) syncing through a pretend GitHub. Run from the repo root: python3 tests/sync_e2e.py"""
import subprocess,time,json,re,sys
from playwright.sync_api import sync_playwright
PORT=8795
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
URL='http://localhost:%d/index.html'%PORT
fails=[];n=0
def ok(c,m):
    global n;n+=1
    if not c:fails.append(m);print('FAIL',m)
G={'files':{},'v':0,'id':'abc123','auth':[], 'raw':{}}
CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS','access-control-expose-headers':'ETag'}
BIG=900  # files longer than this come back "truncated" like real GitHub does for big files, to test the raw_url path
def gist_json():
    fs={}
    for k,v in G['files'].items():
        if len(v)>BIG: fs[k]={'filename':k,'truncated':True,'content':v[:50],'raw_url':'https://gist.githubusercontent.com/raw/%s/%d/%s'%(G['id'],G['v'],k)}
        else: fs[k]={'filename':k,'truncated':False,'content':v}
    return {'id':G['id'],'files':fs}
def handler(route):
    r=route.request;u=r.url
    if r.method=='OPTIONS':route.fulfill(status=204,headers=CORS);return
    G['auth'].append(r.headers.get('authorization'))
    if u.startswith('https://gist.githubusercontent.com/raw/'):
        k=u.rsplit('/',1)[1];route.fulfill(status=200,body=G['files'][k],headers=dict(CORS,**{'content-type':'text/plain'}));return
    if r.headers.get('authorization')!='Bearer ghp_good':route.fulfill(status=401,body='{}',headers=CORS);return
    if u.endswith('/gists') and r.method=='POST':
        b=json.loads(r.post_data);G['files']={k:v['content'] for k,v in b['files'].items()};G['v']+=1
        route.fulfill(status=201,body=json.dumps(gist_json()),headers=dict(CORS,**{'content-type':'application/json','etag':'"%d"'%G['v']}));return
    if '/gists/'+G['id'] in u:
        if r.method=='PATCH':
            b=json.loads(r.post_data)
            for k,v in b['files'].items():
                if v is None:G['files'].pop(k,None)
                else:G['files'][k]=v['content']
            G['v']+=1
            route.fulfill(status=200,body=json.dumps(gist_json()),headers=dict(CORS,**{'content-type':'application/json','etag':'"%d"'%G['v']}));return
        if r.headers.get('if-none-match')=='"%d"'%G['v']:route.fulfill(status=304,headers=CORS);return
        route.fulfill(status=200,body=json.dumps(gist_json()),headers=dict(CORS,**{'content-type':'application/json','etag':'"%d"'%G['v']}));return
    route.fulfill(status=404,body='{}',headers=CORS)
def mk(b,vp,tag):
    ctx=b.new_context(viewport=vp,permissions=['clipboard-read','clipboard-write'],accept_downloads=True)
    ctx.route(re.compile(r'https://(api\.github\.com|gist\.githubusercontent\.com)/.*'),handler)
    pg=ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and not re.search(r'fonts\.|ERR_|favicon|Failed to load|401|404',m.text) else None)
    return ctx,pg,errs
def chars(pg):
    return pg.evaluate("(JSON.parse(localStorage.getItem('character-ledger-v1')||'{}').characters||[]).filter(c=>!c.example).map(c=>c.name+'|'+c.cls)")
def lib(pg):
    return pg.evaluate("(()=>{try{const l=JSON.parse(localStorage.getItem('character-ledger-lib-v1')||'{}');return (l.spells||[]).map(s=>s.name)}catch(e){return []}})()")
def opensync(pg):
    if not pg.evaluate("!!document.querySelector('[data-act=\"sync-open\"]')"):
        pg.goto(URL);pg.wait_for_timeout(900)
    pg.evaluate("document.querySelector('[data-act=\"sync-open\"]').click()");pg.wait_for_timeout(400)
def make_char(pg,v):
    pg.goto(URL);pg.wait_for_timeout(500)
    pg.click('[data-act="new-char"]');pg.click('[data-act="new-game"][data-v="%s"]'%v);pg.click('[data-act="creator-rand"]');pg.wait_for_timeout(1200)
    pg.click('text=Create character');pg.wait_for_timeout(800)
def syncnow(pg):
    pg.evaluate("document.querySelector('[data-act=\"cloud-now\"]').click()");pg.wait_for_timeout(1800)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch()
    ca,A,ea=mk(b,{'width':412,'height':915},'phone'); cb,B,eb=mk(b,{'width':1440,'height':900},'pc')
    A.add_init_script("if(!localStorage.getItem('character-ledger-lib-v1'))localStorage.setItem('character-ledger-lib-v1',JSON.stringify({classes:[],spells:[{id:'hb1',name:'Phone Fireball',level:3,school:'Evocation',desc:'boom'}],items:[],sections:[],dh:[],packs:{},updated:5}))")
    make_char(A,'2024'); make_char(A,'dh')
    ca_chars=chars(A); ok(len(ca_chars)==2,'phone has 2 characters '+str(ca_chars))
    A.goto(URL);A.wait_for_timeout(600);opensync(A)
    ok('Set up sync' in A.inner_text('#cloudBox'),'sync offers setup')
    # bad token first
    A.click('[data-act="cloud-new"]');A.fill('#clTok','ghp_bad');A.fill('#clPass','correct horse');A.fill('#clPass2','correct horse');A.click('[data-act="cloud-create"]');A.wait_for_timeout(1200)
    ok('did not accept' in A.inner_text('#cloudBox'),'bad token message: '+A.inner_text('#cloudBox')[-200:])
    A.fill('#clPass2','different');A.fill('#clTok','ghp_good');A.click('[data-act="cloud-create"]');A.wait_for_timeout(300)
    ok('do not match' in A.inner_text('#cloudBox'),'mismatch message')
    A.fill('#clPass','correct horse');A.fill('#clPass2','correct horse');A.click('[data-act="cloud-create"]');A.wait_for_timeout(3500)
    ok('Sync is on' in A.inner_text('#cloudBox'),'sync turned on: '+A.inner_text('#cloudBox')[:200])
    ok('ledger-chars.json' in G['files'] and 'ledger-lib-spells.json' in G['files'],'cloud has shards '+str(list(G['files'])))
    raw=json.dumps(G['files']);ok('Phone Fireball' not in raw and 'Fletcher' not in raw,'cloud copy is scrambled')
    A.click('[data-act="cloud-copy"]');A.wait_for_timeout(300)
    code=A.evaluate("navigator.clipboard.readText()");ok(code.startswith('CLS1.'),'pairing code copied')
    # second device
    B.goto(URL);B.wait_for_timeout(600);opensync(B)
    B.click('[data-act="cloud-join"]');B.fill('#clCode','nonsense');B.click('[data-act="cloud-connect"]');B.wait_for_timeout(200)
    ok('not a sync code' in B.inner_text('#cloudBox'),'bad code message')
    B.fill('#clCode',code);B.click('[data-act="cloud-connect"]');B.wait_for_timeout(4000)
    ok(sorted(chars(B))==sorted(ca_chars),'pc received characters %s vs %s'%(chars(B),ca_chars))
    ok(lib(B)==['Phone Fireball'],'pc received library '+str(lib(B)))
    ok('Last synced' in B.inner_text('#cloudBox'),'pc says synced')
    # edit on PC (rename first character via details tab)
    B.evaluate("document.querySelector('[data-act=\"sync-close\"]').click()");B.wait_for_timeout(300)
    B.evaluate("[...document.querySelectorAll('[data-act=\"open\"]')].find(e=>/5\\.5e/.test(e.textContent)).click()");B.wait_for_timeout(700)
    B.evaluate("(()=>{const e=[...document.querySelectorAll('[data-act=\"tab\"]')].find(e=>e.dataset.tab==='details'&&e.getBoundingClientRect().width>0);e&&e.click()})()");B.wait_for_timeout(500)
    nm=B.evaluate("(()=>{const i=[...document.querySelectorAll('input[type=text]')].find(i=>i.getBoundingClientRect().width>0&&/name/i.test((i.getAttribute('aria-label')||'')+(i.id||'')+(i.dataset.f||'')));if(!i)return null;i.focus();i.value='Renamed On PC';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));i.blur();return i.id||i.dataset.f})()")
    ok(nm is not None,'found name field')
    B.wait_for_timeout(500)
    opensync(B);syncnow(B)
    ok(any(c.startswith('Renamed On PC') for c in chars(B)),'pc rename saved locally '+str(chars(B)))
    # phone picks it up
    A.goto(URL);A.wait_for_timeout(2500);opensync(A);syncnow(A)
    ok(any(c.startswith('Renamed On PC') for c in chars(A)),'phone received rename '+str(chars(A)))
    # new library entry on PC? use phone->pc deletion instead: delete a character on phone
    A.evaluate("document.querySelector('[data-act=\"sync-close\"]').click()");A.wait_for_timeout(200)
    A.evaluate("[...document.querySelectorAll('[data-act=\"open\"]')].find(e=>/5\\.5e/.test(e.textContent)).click()");A.wait_for_timeout(600)
    n0=len(chars(A))
    A.evaluate("(()=>{const e=[...document.querySelectorAll('[data-act=\"tab\"]')].find(e=>e.dataset.tab==='details'&&e.getBoundingClientRect().width>0);e&&e.click()})()");A.wait_for_timeout(400)
    A.evaluate("(()=>{const e=[...document.querySelectorAll('[data-act=\"del-char\"]')][0];e&&e.click()})()");A.wait_for_timeout(300)
    A.evaluate("(()=>{const e=[...document.querySelectorAll('[data-act=\"del-char\"]')][0];e&&e.click()})()");A.wait_for_timeout(500)
    ok(len(chars(A))==n0-1,'phone deleted one '+str(len(chars(A))))
    opensync(A);syncnow(A);opensync(B);syncnow(B)
    ok(sorted(chars(A))==sorted(chars(B)) and len(chars(B))==n0-1,'delete reached pc %s %s'%(chars(A),chars(B)))
    # wrong passphrase on a third device
    cc,C,ec=mk(b,{'width':800,'height':900},'tablet'); C.goto(URL);C.wait_for_timeout(500);opensync(C)
    import base64
    o=json.loads(base64.b64decode(code[5:]).decode());o['p']='wrong pass'
    bad='CLS1.'+base64.b64encode(json.dumps(o).encode()).decode()
    C.click('[data-act="cloud-join"]');C.fill('#clCode',bad);C.click('[data-act="cloud-connect"]');C.wait_for_timeout(3500)
    ok('passphrase does not match' in C.inner_text('#cloudBox'),'wrong passphrase message: '+C.inner_text('#cloudBox')[:300])
    ok(len(chars(C))==0,'wrong passphrase brought nothing in')
    # turning off keeps local data
    B.click('[data-act="cloud-off"]');B.click('[data-act="cloud-off"]');B.wait_for_timeout(300)
    ok('Set up sync' in B.inner_text('#cloudBox') and len(chars(B))==n0-1,'turn off keeps data')
    # offline: sync fails politely, data kept
    A.context.set_offline(True);A.evaluate("document.querySelector('[data-act=\"cloud-now\"]').click()");A.wait_for_timeout(1500)
    ok(len(chars(A))==n0-1,'offline keeps data')
    for tag,e in (('phone',ea),('pc',eb)):ok(not e,tag+' errors '+str(e[:3]))
    b.close()
finally: srv.kill()
print('%d checks, %d failed'%(n,len(fails)));sys.exit(1 if fails else 0)
