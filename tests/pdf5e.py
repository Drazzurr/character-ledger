"""D&D 5e fillable-PDF import checks. Run from repo root: python3 tests/pdf5e.py (needs reportlab)"""
import subprocess,time,tempfile,os
from reportlab.pdfgen import canvas
from playwright.sync_api import sync_playwright
vals={'CharacterName':'Brannoch Ironvale','CLASS  LEVEL':'Fighter 3 / Rogue 2','RACE':'Dwarf','STR':'16','DEX':'14','CON':'15','INT':'10','WIS':'12','CHA':'8','HPMax':'44','HPCurrent':'30','AC':'17','Speed':'25','Athletics':'+6','Stealth':'+5','Perception':'+1','ST Strength':'+6','Equipment':'Longsword, Shield','GP':'45','Features and Traits':'Second Wind\nRegain HP.\n\nSneak Attack\nExtra damage.'}
f=os.path.join(tempfile.mkdtemp(),'sheet.pdf');c=canvas.Canvas(f);y=800
for k,v in vals.items():
    c.acroForm.textfield(name=k,value=v,x=40,y=y,width=300,height=18,borderWidth=0,fieldFlags='multiline' if '\n' in v else '');y-=24
c.showPage();c.save()
flat=os.path.join(os.path.dirname(f),'flat.pdf');c=canvas.Canvas(flat);c.drawString(50,800,'Just text');c.showPage();c.save()
srv=subprocess.Popen(['python3','-m','http.server','8793'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
fails=[];n=0
def ok(c,m):
    global n;n+=1
    if not c:fails.append(m);print('FAIL',m)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();pg=b.new_page(viewport={'width':1440,'height':900});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8793/index.html');pg.evaluate("localStorage.clear()");pg.goto('http://localhost:8793/index.html');pg.wait_for_timeout(1500)
    pg.evaluate("LedgerApp.openSync()");pg.wait_for_timeout(300)
    pg.set_input_files('#inFile',flat);pg.wait_for_timeout(2500)
    ok('no fillable fields' in pg.inner_text('#syncMsg') and 'Daggerheart' not in pg.inner_text('#syncMsg'),'a flat PDF gets a clear, non-Daggerheart message')
    pg.set_input_files('#inFile',f);pg.wait_for_timeout(3500)
    r=pg.evaluate("(()=>{const c=LedgerApp.S.characters.find(x=>x.name.startsWith('Brannoch'));return c?{cls:c.cls,lvl:c.level,race:c.race,str:c.abilities.str,hp:[c.hp,c.hpMax],ac:c.ac,sp:c.speed,sk:Object.keys(c.skills).sort().join(),sv:Object.keys(c.saveProf).join(),inv:c.inventory.length,gp:c.coins.gp,feat:c.features.length,sys:c.system}:null})()")
    ok(r is not None,'character imported')
    if r:
        ok(r['sys']=='dnd5e' and r['lvl']==5 and r['race']=='Dwarf' and r['str']==16,'name, level, race, scores')
        ok(r['hp']==[30,44] and r['ac']==17 and r['sp']==25,'hit points, AC, speed')
        ok(r['sk']=='athletics,stealth' and r['sv']=='str','proficiencies worked out from modifiers')
        ok(r['inv']==2 and r['gp']==45 and r['feat']==2,'gear, coins, features')
    ok(not errs,'no page errors '+str(errs[:2]))
finally: srv.kill()
print(n,'checks,',len(fails),'failed')
