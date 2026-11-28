/* Character Ledger: character sheet PDF reader.
   Works out which game a PDF is for (D&D 5e, D&D 5.5e/2024, Pathfinder 2e, Daggerheart), then reads the character from its form fields:
   details, abilities, hit points, skills, attacks, spells, features, gear, notes, and the portrait picture.
   Loaded only when a PDF is chosen. It gets the app's own helpers through LedgerApp.kit(). */
(function(){
"use strict";
const nk=k=>String(k||"").toLowerCase().replace(/[^a-z0-9]/g,"");
const n0=v=>{const m=String(v==null?"":v).match(/-?\d+/);return m?parseInt(m[0],10):null};
const sgn=n=>(n>=0?"+":"")+n;

/* ---------- reading the PDF: form fields, text, picture ---------- */
async function readDoc(file,K){
  const L=await K.pdfLib(), doc=await L.getDocument({data:await file.arrayBuffer()}).promise, F={}; let text="";
  for(let p=1;p<=doc.numPages;p++){
    const pg=await doc.getPage(p);
    (await pg.getAnnotations()).forEach(a=>{
      if(!a.fieldName)return;
      if(a.checkBox||a.radioButton){const on=a.fieldValue&&a.fieldValue!=="Off"&&a.fieldValue!==false;F[a.fieldName]=on?"1":(F[a.fieldName]||"")}
      else if(a.fieldValue!=null&&String(a.fieldValue)!=="")F[a.fieldName]=Array.isArray(a.fieldValue)?a.fieldValue.join(", "):String(a.fieldValue);
    });
    if(p<=4){try{text+=" "+(await pg.getTextContent()).items.map(i=>i.str).join(" ")}catch(e){}}
  }
  return {L,doc,F,text:text.toLowerCase()};
}
const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
/* the largest picture on the first pages that is not a page background, cropped square and shrunk for the portrait */
async function portrait(R){
  try{
    const OPS=(R.L.raw&&R.L.raw.OPS)||R.L.OPS; if(!OPS)return "";
    let best=null;
    for(let p=1;p<=Math.min(3,R.doc.numPages);p++){
      const pg=await R.doc.getPage(p), vp=pg.getViewport({scale:1}), pageA=vp.width*vp.height, ol=await pg.getOperatorList();
      let ctm=[1,0,0,1,0,0]; const st=[];
      for(let i=0;i<ol.fnArray.length;i++){
        const fn=ol.fnArray[i], a=ol.argsArray[i];
        if(fn===OPS.save)st.push(ctm.slice()); else if(fn===OPS.restore)ctm=st.pop()||[1,0,0,1,0,0];
        else if(fn===OPS.transform)ctm=mul(ctm,a);
        else if(fn===OPS.paintImageXObject||fn===OPS.paintInlineImageXObject||fn===OPS.paintImageMaskXObject){
          const w=Math.hypot(ctm[0],ctm[1]), h=Math.hypot(ctm[2],ctm[3]), area=w*h;
          if(fn===OPS.paintImageMaskXObject||w<50||h<50||area>pageA*0.45||w/h>2.4||h/w>2.4)continue;
          if(best&&area<=best.area)continue;
          let img=null;
          if(fn===OPS.paintInlineImageXObject)img=a[0];
          else img=await new Promise(ok=>{let done=false;const t=setTimeout(()=>{if(!done)ok(null)},2500);try{pg.objs.get(a[0],o=>{done=true;clearTimeout(t);ok(o)})}catch(e){clearTimeout(t);ok(null)}});
          if(img&&(img.bitmap||img.data))best={img,area};
        }
      }
    }
    if(!best)return "";
    const im=best.img, W=im.width, H=im.height, src=document.createElement("canvas"); src.width=W; src.height=H; const g=src.getContext("2d");
    if(im.bitmap)g.drawImage(im.bitmap,0,0);
    else{
      const id=g.createImageData(W,H), d=id.data, s=im.data, k=im.kind;
      if(k===3||s.length===W*H*4)d.set(s.subarray?s.subarray(0,d.length):s);
      else if(k===2||s.length===W*H*3)for(let i=0,j=0;i<W*H;i++,j+=3){d[i*4]=s[j];d[i*4+1]=s[j+1];d[i*4+2]=s[j+2];d[i*4+3]=255}
      else if(k===1||s.length<=W*H/8+H){const rb=Math.ceil(W/8);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=(s[y*rb+(x>>3)]>>(7-(x&7)))&1?255:0,o=(y*W+x)*4;d[o]=d[o+1]=d[o+2]=v;d[o+3]=255}}
      else return "";
      g.putImageData(id,0,0);
    }
    const N=256, out=document.createElement("canvas"); out.width=out.height=N; const o=out.getContext("2d"), side=Math.min(W,H);
    o.fillStyle="#000"; o.fillRect(0,0,N,N); o.drawImage(src,(W-side)/2,Math.max(0,(H-side)/3),side,side,0,0,N,N);
    return out.toDataURL("image/jpeg",.86);
  }catch(e){return ""}
}

/* ---------- which game is this? ---------- */
function detect(R){
  const keys=Object.keys(R.F).map(nk), has=k=>keys.indexOf(k)>=0, hasP=p=>keys.some(k=>k.indexOf(p)===0), t=R.text, tc=re=>(t.match(re)||[]).length;
  if(has("agility")||has("heritage")&&has("class")&&!has("ancestry")||/daggerheart/.test(t)&&/evasion|hope/.test(t))return {sys:"dh",why:"Daggerheart"};
  const pf=(/pathfinder/.test(t)?3:0)+tc(/class dc|ancestry|heritage|hero points?|focus points?|\btrained\b|\bexpert\b/g)+(has("ancestry")||has("classdc")||has("heritage")?2:0);
  const dd=(/dungeons|d&d/.test(t)?2:0)+tc(/armor class|hit dice|proficiency bonus|inspiration|passive wisdom|saving throws|death saves/g)+(has("charactername")||has("profbonus")||has("hdtotal")||has("experiencepoints")?3:0);
  if(pf>=4&&pf>dd)return {sys:"pf2e",why:"Pathfinder 2e"};
  if(dd>=2||has("classlevel")||has("charactername")){
    const y24=has("species")||has("heroicinspiration")||has("weaponmastery")||/\bspecies\b|weapon mastery|heroic inspiration|origin feat|2024/.test(t)&&!/\brace\b/.test(t)||/\bspecies\b|heroic inspiration/.test(t);
    return y24?{sys:"dnd24",why:"D&D 5.5e (2024 rules)"}:{sys:"dnd5e",why:"D&D 5e (2014 rules)"};
  }
  return {sys:"unknown",why:""};
}

/* ---------- shared helpers ---------- */
function gfn(F){const N={};Object.keys(F).forEach(k=>{const n=nk(k);if(n&&!(n in N))N[n]=F[k]});return {N,g:(...names)=>{for(const x of names){const v=N[nk(x)];if(v!=null&&String(v).trim()!=="")return String(v).trim()}return ""}}}
function classRows(K,cl){
  const rows=[]; String(cl).split(/\s*(?:\/|,|&|\+| and )\s*/i).forEach(part=>{const m=part.trim().match(/^(.*?)[\s(]*?(\d{1,2})\)?$/); if(m&&m[1].trim())rows.push(K.mkClassRow(m[1].trim().replace(/\s+/g," "),"",parseInt(m[2],10)))});
  return rows;
}
function features(K,c,txt,max){
  String(txt||"").split(/\n\s*\n+/).map(x=>x.trim()).filter(Boolean).slice(0,max||60).forEach(blk=>{const ln=blk.split("\n"),f=K.mkFeat(ln[0].replace(/[:.•\-\s]+$/,"").slice(0,70)); f.desc=ln.slice(1).join("\n").trim(); c.features.push(f)});
}

/* ---------- D&D 5e and 5.5e ---------- */
async function dnd(R,K,camp,y24){
  const {g,N}=gfn(R.F), c=K.blankChar(camp,y24?"2024":"2014"), notes=[];
  c.rules=y24?"2024":"2014";
  c.name=g("CharacterName","CharName","Name")||"Imported character";
  c.race=g("Race","Species","RACE","SPECIES"); c.background=g("Background","BACKGROUND"); c.alignment=g("Alignment");
  const cl=g("ClassLevel","CLASS  LEVEL","Class and Level","Class","CLASS");
  const rows=classRows(K,cl);
  if(rows.length){c.classes=rows;c.cls=rows[0].name;c.level=rows.reduce((a,r)=>a+r.level,0)}
  else{if(cl){c.cls=cl;c.classes=[K.mkClassRow(cl,"",1)];notes.push("check class and level")} const lv=n0(g("Level"));if(lv)c.level=lv}
  const sub=g("Subclass","SUBCLASS"); if(sub&&c.classes[0])c.classes[0].sub=sub,c.subclass=sub;
  K.ABIL.forEach(([k,full])=>{const v=n0(g(k.toUpperCase(),full,k+" score",full+" score")); if(v!=null&&v>0&&v<=30)c.abilities[k]=v});
  const pb=Math.ceil(Math.max(1,c.level)/4)+1, abm=k=>Math.floor((c.abilities[k]-10)/2);
  c.hpMax=n0(g("HPMax","HP Max","Max HP","MaxHP"))||c.hpMax;
  const hc=n0(g("HPCurrent","HP Current","Current HP","CurrentHP")); c.hp=hc==null?c.hpMax:hc; c.hpTemp=n0(g("HPTemp","HP Temp","Temp HP"))||0;
  c.ac=n0(g("AC","Armor Class","ArmorClass"))||c.ac; c.speed=n0(g("Speed","SPEED"))||c.speed;
  const ini=n0(g("Initiative","INIT")); if(ini!=null)c.initExtra=ini-abm("dex");
  const rank=(v,ab)=>{if(v==null)return 0;const d=v-abm(ab);return d>=pb*2?2:d>=pb?1:0};
  let sk=0,sv=0;
  K.SKILLS.forEach(([k,label,ab])=>{const raw=g(label,label.replace(/ /g,""),k,label.split(" ")[0]),r=rank(raw?n0(raw):null,ab); if(r){c.skills[k]=r;sk++}});
  K.ABIL.forEach(([k,full])=>{const raw=g("ST "+full,"ST"+full,full+" save","Save "+full,k.toUpperCase()+" save"),v=raw?n0(raw):null; if(v!=null&&rank(v,k)){c.saveProf[k]=1;sv++}});
  if(sk||sv)notes.push(sk+" skill"+(sk===1?"":"s")+" and "+sv+" save"+(sv===1?"":"s")+" proficient");
  ["cp","sp","ep","gp","pp"].forEach(k=>{const v=n0(g(k.toUpperCase(),k));if(v)c.coins[k]=v});
  const eq=g("Equipment","EQUIPMENT"); if(eq){c.inventory=K.parseEquipText(eq);notes.push(c.inventory.length+" items")}
  /* attacks */
  let na=0; for(let i=1;i<=10;i++){
    const nm=g(i===1?"Wpn Name":"Wpn Name "+i,"Wpn"+i+" Name","Attack "+i+" Name"), bn=g("Wpn"+i+" AtkBonus","Wpn"+i+" Atk Bonus","Attack "+i+" Bonus"), dm=g("Wpn"+i+" Damage","Attack "+i+" Damage");
    if(!nm)continue; const b=n0(bn); c.attacks.push({name:nm,bonus:b==null?String(bn||""):sgn(b),damage:dm}); na++;
  }
  if(na)notes.push(na+" attack"+(na===1?"":"s"));
  /* spells: every "Spells ..." field is a name; levels come from the SRD list when the name is known */
  const names=[]; Object.keys(R.F).forEach(k=>{const n=nk(k); if(/^spells?\d*$/.test(n)||/^spell(name)?\d+$/.test(n)||/^spells\d{3,}$/.test(n)){String(R.F[k]).split(/\n|;/).map(s=>s.replace(/^[\s•\-*]+|\s*[•*]\s*$/g,"").replace(/\s*\((?:p|ritual|r|c|concentration)\)\s*$/i,"").trim()).filter(x=>x&&!/^\d+$/.test(x)).forEach(x=>names.push(x))}});
  if(names.length){
    let lib=[]; try{lib=(await K.loadSpells(y24?"2024":"2014")).concat(await K.loadSpells(y24?"2014":"2024").catch(()=>[]))}catch(e){}
    const byN={}; lib.forEach(s=>{const k=nk(s.n); if(!(k in byN))byN[k]=s});
    const seen={}; let unk=0;
    names.forEach(nm=>{const k=nk(nm); if(seen[k])return; seen[k]=1; const x=byN[k], s=K.mkSpell(x?x.n:nm);
      if(x)Object.assign(s,{level:x.l,school:x.s||"",time:x.t||"",range:x.r||"",components:x.c||"",duration:x.d||"",conc:!!x.k,ritual:!!x.ri,desc:x.desc||"",higher:x.hi||""}); else unk++;
      s.prepared=true; c.spells.push(s)});
    notes.push(c.spells.length+" spells"+(unk?" ("+unk+" not in the built-in list, so check their level)":""));
    const sa=g("SpellcastingAbility 2","SpellcastingAbility","Spellcasting Ability"); const m=String(sa).toLowerCase().slice(0,3); if(["int","wis","cha"].indexOf(m)>=0){c.spellcasting=c.spellcasting||{}; c.spellcasting.ability=m}
  }
  const ft=[g("Features and Traits","Features & Traits","Feat+Traits","FeaturesTraits"),g("Features and Traits 2"),g("Features and Traits 3")].filter(Boolean).join("\n\n");
  if(ft){features(K,c,ft);notes.push(c.features.length+" features")}
  const ex=[["Personality",g("PersonalityTraits","Personality Traits")],["Ideals",g("Ideals")],["Bonds",g("Bonds")],["Flaws",g("Flaws")],["Proficiencies and languages",g("ProficienciesLang","Proficiencies and Languages")],["Backstory",g("Backstory","CharacterBackstory")],["Allies and organizations",g("Allies")],["Appearance",g("Appearance")]].filter(x=>x[1]);
  c.notes=ex.map(x=>x[0]+": "+x[1]).join("\n\n"); c.updated=Date.now();
  return {c:K.normChar(c),notes:["Level "+c.level+" "+(c.cls||""),"abilities, hit points, armor class, speed"].concat(notes)};
}

/* ---------- Pathfinder 2e ---------- */
function pf2e(R,K,camp){
  const {g}=gfn(R.F), c=K.pfBlank(camp), notes=[];
  c.name=g("CharacterName","Character Name","Name")||"Imported character";
  c.race=g("Ancestry","ANCESTRY"); c.pf.heritage=g("Heritage","Ancestry and Heritage")||c.pf.heritage; c.background=g("Background"); c.cls=g("Class","CLASS"); c.alignment=g("Alignment");
  const lv=n0(g("Level","CharacterLevel")); if(lv)c.level=Math.max(1,Math.min(20,lv));
  c.pf.deity=g("Deity"); c.pf.size=g("Size")||c.pf.size;
  ["str","dex","con","int","wis","cha"].forEach((k,i)=>{const full=["Strength","Dexterity","Constitution","Intelligence","Wisdom","Charisma"][i]; const raw=g(k.toUpperCase()+" Mod",full+" Mod",k.toUpperCase(),full), v=n0(raw); if(v==null)return; c.pf.mods[k]=Math.abs(v)>=8?Math.floor((v-10)/2):v});
  c.hpMax=n0(g("HP Max","MaxHP","Max HP","HP"))||c.hpMax; const hc=n0(g("HP Current","Current HP")); c.hp=hc==null?c.hpMax:hc;
  c.ac=n0(g("AC","Armor Class"))||c.ac; c.speed=n0(g("Speed"))||c.speed;
  const ft=g("Feats","Feats and Abilities","Ancestry Feats","Class Feats"); if(ft){features(K,c,ft);notes.push("feats and abilities as notes on features")}
  const inv=g("Equipment","Gear","Inventory"); if(inv){c.pf.inv=inv.split(/\n|,/).map(s=>s.trim()).filter(Boolean).map(n=>({id:K.uid(),name:n,qty:1,bulk:""}))}
  c.notes=[["Backstory",g("Backstory")],["Appearance",g("Appearance")],["Personality",g("Personality")]].filter(x=>x[1]).map(x=>x[0]+": "+x[1]).join("\n\n"); c.updated=Date.now();
  notes.push("Pathfinder skills, strikes and spells are not read from PDFs yet, so fill those in on the sheet");
  return {c:K.normChar(c),notes:["Level "+c.level+" "+(c.cls||"")].concat(notes)};
}

/* ---------- entry point ---------- */
async function run(file,K,camp){
  let R; try{R=await readDoc(file,K)}catch(e){return {err:"That PDF could not be read here."}}
  const d=detect(R), n=Object.keys(R.F).length;
  if(d.sys==="dh")return {sys:"dh",why:d.why};
  if(d.sys==="unknown"||!n)return {err:n?"This PDF has form fields, but Ledger does not recognise the sheet ("+Object.keys(R.F).slice(0,6).join(", ")+(n>6?", and "+(n-6)+" more":"")+"). Send that PDF so support can be added."
    :"This PDF has no fillable fields (it may be printed or flattened), so Ledger cannot read a character from it. In D&D Beyond use the character link instead, or re-export the fillable PDF."};
  let r; if(d.sys==="pf2e")r=pf2e(R,K,camp); else r=await dnd(R,K,camp,d.sys==="dnd24");
  r.sys=d.sys; r.why=d.why; r.portrait=await portrait(R);
  if(r.portrait)r.notes.push("portrait picture"); return r;
}
window.LedgerSheet={run,detect,readDoc};
})();
