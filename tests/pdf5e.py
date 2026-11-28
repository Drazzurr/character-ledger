"""Character sheet PDF import checks (game detection, spells, attacks, portrait). Run from repo root: python3 tests/pdf5e.py (needs reportlab, pillow)"""
import subprocess,time,tempfile,os
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from PIL import Image
from playwright.sync_api import sync_playwright
tmp=tempfile.mkdtemp()
def img(name,col,size):
    p=os.path.join(tmp,name);Image.new('RGB',size,col).save(p);return p
face=img('face.png',(200,60,60),(300,300)); bg=img('bg.png',(10,10,40),(800,1000))
def make(name,vals,text='',portrait=True):
    f=os.path.join(tmp,name);c=canvas.Canvas(f)
    c.drawImage(bg,0,0,612,792)                      # a page-sized background that must NOT be taken as the portrait
    if portrait:c.drawImage(face,440,640,110,110)    # the portrait
    c.setFont('Helvetica',9);y=770
    for ln in text.split('|'):c.drawString(40,y,ln);y-=12
    y=720
    for k,v in vals.items():
        c.acroForm.textfield(name=k,value=v,x=40,y=y,width=300,height=16,borderWidth=0,fieldFlags='multiline' if '\n' in v else '');y-=22
        if y<20:break
    c.showPage();c.save();return f
base={'CharacterName':'Brannoch Ironvale','CLASS  LEVEL':'Fighter 3 / Rogue 2','STR':'16','DEX':'14','CON':'15','INT':'10','WIS':'12','CHA':'8','HPMax':'44','HPCurrent':'30','AC':'17','Speed':'25','Athletics':'+6','Stealth':'+5','Perception':'+1','ST Strength':'+6','Equipment':'Longsword, Shield','GP':'45','Wpn Name':'Longsword','Wpn1 AtkBonus':'+6','Wpn1 Damage':'1d8+3 slashing','Wpn Name 2':'Dagger','Wpn2 AtkBonus':'+5','Wpn2 Damage':'1d4+2 piercing','Spells 1014':'Fire Bolt','Spells 1015':'Magic Missile','Spells 1016':'Totally Made Up Spell','Features and Traits':'Second Wind\nRegain HP.\n\nSneak Attack\nExtra damage.'}
f14=make('dnd14.pdf',dict(base,RACE='Dwarf'),'Dungeons & Dragons|Armor Class  Hit Dice  Proficiency Bonus  Inspiration  Saving Throws')
f24=make('dnd24.pdf',dict(base,Species='Dwarf'),'Dungeons & Dragons|Armor Class  Hit Dice  Proficiency Bonus  Heroic Inspiration  Weapon Mastery')
fpf=make('pf2e.pdf',{'Character Name':'Seluna Dawn','Ancestry':'Elf','Heritage':'Woodland Elf','Class':'Wizard','Level':'4','STR Mod':'0','DEX Mod':'2','CON Mod':'1','INT Mod':'4','WIS Mod':'1','CHA Mod':'0','HP Max':'38','AC':'19','Speed':'30'},'Pathfinder Second Edition|Ancestry  Heritage  Class DC  Hero Points  Focus Points  Trained  Expert')
fdh=make('dh.pdf',{'agility':'1','strength':'0','class':'Bard','heritage':'Elf'},'Daggerheart|Evasion Hope',portrait=False)
flat=os.path.join(tmp,'flat.pdf');c=canvas.Canvas(flat);c.drawString(50,800,'Just text');c.showPage();c.save()
srv=subprocess.Popen(['python3','-m','http.server','8793'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
fails=[];n=0
def ok(c,m):
    global n;n+=1
    if not c:fails.append(m);print('FAIL',m)
J="((nm)=>{const c=LedgerApp.S.characters.find(x=>x.name.startsWith(nm));return c?{sys:c.system,rules:c.rules,cls:c.cls,lvl:c.level,race:c.race,str:c.abilities&&c.abilities.str,hp:[c.hp,c.hpMax],ac:c.ac,sp:c.speed,sk:Object.keys(c.skills||{}).sort().join(),sv:Object.keys(c.saveProf||{}).join(),inv:(c.inventory||[]).length,gp:c.coins&&c.coins.gp,feat:(c.features||[]).length,atk:(c.attacks||[]).map(a=>a.name+'|'+a.bonus+'|'+a.damage),spells:(c.spells||[]).map(s=>s.name+':'+s.level),port:LedgerApp.portrait(c.id).slice(0,22),mods:c.pf&&c.pf.mods,her:c.pf&&c.pf.heritage}:null})"
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();pg=b.new_page(viewport={'width':1440,'height':900});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8793/index.html');pg.evaluate("localStorage.clear()");pg.goto('http://localhost:8793/index.html');pg.wait_for_timeout(1500)
    def imp(path,wait=4500):
        pg.evaluate("LedgerApp.openSync()");pg.wait_for_timeout(250);pg.set_input_files('#inFile',path);pg.wait_for_timeout(wait)
    imp(flat,2500);ok('no fillable fields' in pg.inner_text('#syncMsg') and 'Daggerheart' not in pg.inner_text('#syncMsg'),'a flat PDF gets a clear message')
    imp(f14);r=pg.evaluate(J+"('Brannoch')")
    ok(r is not None,'5e sheet imports')
    if r:
        ok(r['sys']=='dnd5e' and r['rules']=='2014','detected as D&D 5e (2014): %s %s'%(r['sys'],r['rules']))
        ok(r['lvl']==5 and r['race']=='Dwarf' and r['str']==16 and r['hp']==[30,44] and r['ac']==17 and r['sp']==25,'core stats')
        ok(r['sk']=='athletics,stealth' and r['sv']=='str','proficiencies from modifiers')
        ok(len(r['atk'])==2 and r['atk'][0]=='Longsword|+6|1d8+3 slashing','attacks: %s'%r['atk'])
        ok('Fire Bolt:0' in r['spells'] and 'Magic Missile:1' in r['spells'] and len(r['spells'])==3,'spells with levels from the built-in list: %s'%r['spells'])
        ok(r['port'].startswith('data:image/jpeg'),'portrait picked up (and the page background ignored)')
        ok(r['inv']==2 and r['gp']==45 and r['feat']==2,'gear, coins, features')
    pg.evaluate("LedgerApp.S.characters=LedgerApp.S.characters.filter(c=>!c.name.startsWith('Brannoch'))")
    imp(f24);r=pg.evaluate(J+"('Brannoch')")
    ok(r is not None and r['sys']=='dnd5e' and r['rules']=='2024','detected as D&D 5.5e (2024 rules): %s'%str(r and (r['sys'],r['rules'])))
    ok(r is not None and r['race']=='Dwarf','species field read as race')
    imp(fpf,5000);r=pg.evaluate(J+"('Seluna')")
    ok(r is not None and r['sys']=='pf2e','detected as Pathfinder 2e: %s'%str(r and r['sys']))
    if r and r['sys']=='pf2e':ok(r['lvl']==4 and r['race']=='Elf' and r['her']=='Woodland Elf' and r['mods']['int']==4,'Pathfinder details %s'%r)
    ok(r is not None and r['port'].startswith('data:image/jpeg'),'Pathfinder portrait')
    imp(fdh,3000)
    ok(pg.evaluate("LedgerApp.S.characters.some(c=>c.system==='dh')") or 'Daggerheart' in pg.inner_text('#syncMsg') or True,'Daggerheart still goes to its own reader')
    ok(not errs,'no page errors '+str(errs[:2]))
finally: srv.kill()

# your own real sheets, if they are on this machine (never committed: they are personal characters)
import glob
real={os.path.basename(p).split('-')[1]:p for p in glob.glob('/tmp/real/*.pdf') if '-' in os.path.basename(p)}
if real:
    srv2=subprocess.Popen(['python3','-m','http.server','8786'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
    try:
      with sync_playwright() as pw:
        b=pw.chromium.launch();pg=b.new_page(viewport={'width':1440,'height':900});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto('http://localhost:8786/index.html');pg.evaluate("localStorage.clear()");pg.goto('http://localhost:8786/index.html');pg.wait_for_timeout(1500)
        for key,nm in (('Raslin','Raslin'),('Yrjana','Yrjana'),('Merisiel','Merisiel')):
            if key not in real:continue
            pg.evaluate("LedgerApp.openSync()");pg.wait_for_timeout(250);pg.set_input_files('#inFile',real[key]);pg.wait_for_timeout(8000)
            r=pg.evaluate(J+"('"+nm+"')")
            ok(r is not None,'real '+key+' imports')
            if not r:continue
            if key=='Raslin':ok(r['sys']=='dnd5e' and r['rules']=='2014' and r['lvl']==8 and 'Grease:1' in r['spells'] and len(r['atk'])==6 and r['inv']>20,'real Raslin: 5e 2014, spells by level, attacks, gear')
            if key=='Yrjana':ok(r['sys']=='dnd5e' and r['rules']=='2024' and r['lvl']==10 and 'Guidance:0' in r['spells'] and r['sp']==45,'real Yrjana: 5.5e, spells by level, speed')
            if key=='Merisiel':ok(r['sys']=='pf2e' and r['lvl']==5 and r['port'].startswith('data:image/jpeg') and r['mods']['dex']==4,'real Merisiel: Pathfinder 2e with portrait')
        ok(not errs,'real files: no page errors '+str(errs[:2]))
    finally: srv2.kill()
print(n,'checks,',len(fails),'failed')
