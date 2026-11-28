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
  const L=await K.pdfLib(), doc=await L.getDocument({data:await file.arrayBuffer()}).promise, F={}, pageItems=[]; let text="";
  for(let p=1;p<=doc.numPages;p++){
    const pg=await doc.getPage(p);
    (await pg.getAnnotations()).forEach(a=>{
      if(!a.fieldName)return;
      if(a.checkBox||a.radioButton){const on=a.fieldValue&&a.fieldValue!=="Off"&&a.fieldValue!==false;F[a.fieldName]=on?"1":(F[a.fieldName]||"")}
      else if(a.fieldValue!=null&&String(a.fieldValue)!=="")F[a.fieldName]=Array.isArray(a.fieldValue)?a.fieldValue.join(", "):String(a.fieldValue);
    });
    if(p<=8){try{const it=(await pg.getTextContent()).items; if(p<=4)text+=" "+it.map(i=>i.str).join(" "); pageItems.push({items:it,H:pg.getViewport({scale:1}).height})}catch(e){}}
  }
  return {L,doc,F,text:text.toLowerCase(),pageItems};
}
const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
/* the largest picture on the first pages that is not a page background, cropped square and shrunk for the portrait */
async function portrait(R){
  try{
    const OPS=(R.L.raw&&R.L.raw.OPS)||R.L.OPS; if(!OPS)return "";
    let best=null;
    for(let p=1;p<=Math.min(6,R.doc.numPages);p++){
      const pg=await R.doc.getPage(p), vp=pg.getViewport({scale:1}), pageA=vp.width*vp.height, ol=await pg.getOperatorList();
      let ctm=[1,0,0,1,0,0]; const st=[];
      for(let i=0;i<ol.fnArray.length;i++){
        const fn=ol.fnArray[i], a=ol.argsArray[i];
        if(fn===OPS.save)st.push(ctm.slice()); else if(fn===OPS.restore)ctm=st.pop()||[1,0,0,1,0,0];
        else if(fn===OPS.transform)ctm=mul(ctm,a);
        else if(fn===OPS.paintImageXObject||fn===OPS.paintInlineImageXObject||fn===OPS.paintImageMaskXObject){
          const w=Math.hypot(ctm[0],ctm[1]), h=Math.hypot(ctm[2],ctm[3]), area=w*h;
          if(fn===OPS.paintImageMaskXObject||w<50||h<50||area>pageA*0.45||w/h>1.9||h/w>2.4)continue;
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

/* ---------- D&D 5e and 5.5e (D&D Beyond's PDF and the standard fillable sheet share these field names) ---------- */
const TM={"1A":"1 action","1BA":"1 bonus action","1R":"1 reaction","1M":"1 minute","10M":"10 minutes","1H":"1 hour","8H":"8 hours","24H":"24 hours"};
/* 2014 or 2024 rules: D&D Beyond tags every feature with its book ("PHB 95" is 2014, "PHB-2024 51" is 2024) */
function tagRules(F){
  let t=""; Object.keys(F).forEach(k=>{if(/^featurestraits\d*$/.test(nk(k)))t+=" "+F[k]});
  let a=(t.match(/-2024\b/g)||[]).length, b=(t.match(/\u2022\s*(?:PHB|XGtE|TCoE|BR|SCAG|VGtM|MToF|EGtW|DMG|ERLW|GGtR|ToA)\s+\d/g)||[]).length;
  if(a+b===0){let sp=""; Object.keys(F).forEach(k=>{if(/^spellpage\d+$/.test(nk(k)))sp+=" "+F[k]}); a=(sp.match(/-2024\b/g)||[]).length; b=(sp.match(/\b(?:PHB|XGtE|TCoE|BR)\s+\d/g)||[]).length}
  return a+b===0?null:a>b;
}
function featList(K,c,text,notes){
  let src="",cur=null,n=0;
  const push=()=>{if(cur){cur.f.desc=cur.d.join(" ").replace(/\s+/g," ").trim();c.features.push(cur.f);n++;cur=null}};
  String(text||"").split(/\n/).forEach(raw=>{
    const t=raw.trim(); if(!t)return; let m;
    if((m=t.match(/^===\s*(.+?)\s*===$/))){push();src=m[1].replace(/\s*features?$/i,"").toLowerCase().replace(/\b\w/g,x=>x.toUpperCase());return}
    if((m=t.match(/^\*\s*(.+?)(?:\s*\u2022\s*(.+))?$/))){push();const f=K.mkFeat(m[1].slice(0,80));f.source=[src,m[2]].filter(Boolean).join(" \u00b7 ");cur={f:f,d:[]};return}
    if(cur){
      if(/^\|/.test(t)){const tag=t.replace(/^\|\s*/,"").trim(); if(tag)cur.d.push("("+tag+")");
        if(!cur.sub&&/(archetype|subclass|tradition|path|circle|college|domain|patron|oath|origin|conclave|bloodline|way of|school)/i.test(cur.f.name)&&c.classes[0]&&!c.classes[0].sub){const sb=tag.replace(/[:(].*$/,"").trim();if(sb&&!/^\d/.test(sb)){cur.sub=sb;c.classes[0].sub=sb;c.subclass=sb}}}
      else cur.d.push(t);
    }
  });
  push(); return n;
}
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
  const pb=n0(g("ProfBonus","Proficiency Bonus"))||(Math.ceil(Math.max(1,c.level)/4)+1), abm=k=>Math.floor((c.abilities[k]-10)/2);
  c.hpMax=n0(g("HPMax","HP Max","Max HP","MaxHP"))||c.hpMax;
  const hc=n0(g("HPCurrent","HP Current","Current HP","CurrentHP")); c.hp=hc==null?c.hpMax:hc; c.hpTemp=n0(g("HPTemp","HP Temp","Temp HP","TempHP"))||0;
  c.ac=n0(g("AC","Armor Class","ArmorClass"))||c.ac; c.speed=n0(g("Speed","SPEED"))||c.speed;
  const ini=n0(g("Initiative","INIT","Init")); if(ini!=null)c.initExtra=ini-abm("dex");
  /* skills and saves: D&D Beyond marks them (P = proficient, E = expertise); the plain sheet is worked out from the modifiers */
  const rank=(v,ab)=>{if(v==null)return 0;const d=v-abm(ab);return d>=pb*2?2:d>=pb?1:0};
  let sk=0,sv=0;
  K.SKILLS.forEach(([k,label,ab])=>{
    const mk=g(label.replace(/ /g,"")+"Prof",label.split(" ")[0]+"Prof",k+"Prof"), raw=g(label,label.replace(/ /g,""),k,label.split(" ")[0]);
    let r=mk==="E"?2:mk==="P"?1:(mk?1:(N[nk(label.replace(/ /g,"")+"Prof")]!==undefined?0:rank(raw?n0(raw):null,ab))); if(r){c.skills[k]=r;sk++}
  });
  const anyMark=K.ABIL.some(([k])=>g(k.charAt(0).toUpperCase()+k.slice(1)+"Prof"));
  K.ABIL.forEach(([k,full])=>{const mk=g(k.charAt(0).toUpperCase()+k.slice(1)+"Prof"); let on=!!mk;
    if(!anyMark){const raw=g("ST "+full,"ST"+full,full+" save","Save "+full,k.toUpperCase()+" save"),v=raw?n0(raw):null; on=v!=null&&rank(v,k)>0}
    if(on){c.saveProf[k]=1;sv++}});
  if(sk||sv)notes.push(sk+" skill"+(sk===1?"":"s")+" and "+sv+" save"+(sv===1?"":"s")+" proficient");
  ["cp","sp","ep","gp","pp"].forEach(k=>{const v=n0(g(k.toUpperCase(),k));if(v)c.coins[k]=v});
  /* gear: D&D Beyond lists "Eq Name0 / Eq Qty0 ..."; the plain sheet has one Equipment box */
  const inv=new Map();
  for(let i=0;i<80;i++){const nm=g("Eq Name"+i), q=n0(g("Eq Qty"+i))||1; if(!nm)continue; const key=nm.toLowerCase(); if(inv.has(key))inv.get(key).qty+=q; else inv.set(key,{name:nm,qty:q})}
  if(inv.size){c.inventory=[...inv.values()].map(it=>{const x=K.parseEquipText(it.qty>1?it.qty+" "+it.name:it.name)[0]||{}; return Object.assign({id:K.uid(),name:it.name,qty:1,w:0,cost:"",cat:"",equipped:false,attuned:false},x,{name:it.name,qty:it.qty})});
    const att={}; for(let i=1;i<10;i++){const a=g("Attuned Name"+i); if(a)att[a.toLowerCase()]=1}
    c.inventory.forEach(it=>{if(att[it.name.toLowerCase()]){it.attuned=true;it.att=true}}); notes.push(c.inventory.length+" inventory items")}
  else{const eq=g("Equipment","EQUIPMENT"); if(eq){c.inventory=K.parseEquipText(eq);notes.push(c.inventory.length+" items")}}
  /* attacks */
  let na=0; for(let i=1;i<=12;i++){
    const nm=g(i===1?"Wpn Name":"Wpn Name "+i,"Wpn"+i+" Name","Attack "+i+" Name"), bn=g("Wpn"+i+" AtkBonus","Wpn"+i+" Atk Bonus","Attack "+i+" Bonus"), dm=g("Wpn"+i+" Damage","Attack "+i+" Damage"), nt=g("Wpn Notes "+i);
    if(!nm)continue; const b=n0(bn); c.attacks.push({name:nm,bonus:b==null?String(bn||""):sgn(b),damage:dm}); na++;
  }
  if(na)notes.push(na+" attack"+(na===1?"":"s"));
  /* spells: "spellName7" with "spellHeader4 = === 2nd LEVEL ===" lines marking each level; or the plain sheet's "Spells 1014" boxes */
  const list=[]; let lvl=0, any=false;
  Object.keys(R.F).forEach(k=>{
    if(/^spellheader\d+$/.test(nk(k))){const h=R.F[k]; const m=String(h).match(/(\d+)(?:st|nd|rd|th)\s+level/i); lvl=m?parseInt(m[1],10):/cantrip/i.test(h)?0:lvl; return}
    const mm=nk(k).match(/^spellname(\d+)$/); if(!mm||!String(R.F[k]).trim())return; const i=mm[1]; any=true;
    list.push({name:String(R.F[k]).trim(),level:lvl,time:g("spellCastingTime"+i),range:g("spellRange"+i),comp:g("spellComponents"+i),dur:g("spellDuration"+i),notes:g("spellNotes"+i),src:g("spellSource"+i)});
  });
  if(!any)Object.keys(R.F).forEach(k=>{const n=nk(k); if(/^spells?\d*$/.test(n)||/^spell(name)?\d+$/.test(n)||/^spells\d{3,}$/.test(n)){String(R.F[k]).split(/\n|;/).map(s=>s.replace(/^[\s\u2022\-*]+|\s*[\u2022*]\s*$/g,"").replace(/\s*\((?:p|ritual|r|c|concentration)\)\s*$/i,"").trim()).filter(x=>x&&!/^\d+$/.test(x)).forEach(x=>list.push({name:x,level:-1}))}});
  if(list.length){
    let lib=[]; try{lib=(await K.loadSpells(y24?"2024":"2014")).concat(await K.loadSpells(y24?"2014":"2024").catch(()=>[]))}catch(e){}
    const byN={}; lib.forEach(s=>{const k=nk(s.n); if(!(k in byN))byN[k]=s});
    const seen={}; let unk=0;
    list.forEach(it=>{const k=nk(it.name); if(seen[k])return; seen[k]=1; const x=byN[k], s=K.mkSpell(x?x.n:it.name);
      if(x)Object.assign(s,{level:x.l,school:x.s||"",time:x.t||"",range:x.r||"",components:x.c||"",duration:x.d||"",conc:!!x.k,ritual:!!x.ri,desc:x.desc||"",higher:x.hi||""}); else unk++;
      if(it.level>=0)s.level=it.level;
      if(!s.time&&it.time)s.time=TM[it.time]||it.time; if(!s.range&&it.range)s.range=it.range; if(!s.components&&it.comp)s.components=it.comp; if(!s.duration&&it.dur)s.duration=it.dur;
      if(/^Concentration/i.test(it.dur||""))s.conc=true; if(/ritual/i.test(it.notes||""))s.ritual=true;
      s.prepared=true; c.spells.push(s)});
    notes.push(c.spells.length+" spells"+(unk?" ("+unk+" not in the built-in list, so their text is blank)":""));
  }
  const sa=g("spellCastingAbility0","SpellcastingAbility 2","SpellcastingAbility","Spellcasting Ability"); const m=String(sa).toLowerCase().slice(0,3); if(["int","wis","cha"].indexOf(m)>=0){c.spellcasting=c.spellcasting||{}; c.spellcasting.ability=m}
  const ft=Object.keys(R.F).filter(k=>/^featurestraits\d*$/.test(nk(k))).sort((a,b)=>(n0(a)||0)-(n0(b)||0)).map(k=>R.F[k]).join("\n")||[g("Features and Traits","Features & Traits","Feat+Traits"),g("Features and Traits 2"),g("Features and Traits 3")].filter(Boolean).join("\n\n");
  if(ft){const n=/^\s*(===|\*)/m.test(ft)?featList(K,c,ft):0; if(n)notes.push(n+" features, traits and feats"); else {features(K,c,ft);notes.push(c.features.length+" features")}}
  const look=["Gender","Age","Size","Height","Weight","Faith","Skin","Eyes","Hair"].map(k=>g(k)?k+" "+g(k):"").filter(Boolean).join(", ");
  const ex=[["Appearance",look],["Personality",g("PersonalityTraits","Personality Traits")],["Ideals",g("Ideals")],["Bonds",g("Bonds")],["Flaws",g("Flaws")],["Allies and organizations",String(g("AlliesOrganizations","Allies")).replace(/^===\s*Allies\s*===\s*/i,"")],["Proficiencies and training",String(g("ProficienciesLang","Proficiencies and Languages")).replace(/===\s*([A-Z ]+?)\s*===\s*/g,(a,b)=>"\n"+b.charAt(0)+b.slice(1).toLowerCase()+": ").replace(/\s+\n/g,"\n").trim()],["Defenses",g("Defenses")],["Senses",g("AdditionalSenses")],["Backstory",g("Backstory","CharacterBackstory")],["Additional notes",g("AdditionalNotes1")+(g("AdditionalNotes2")?"\n"+g("AdditionalNotes2"):"")],["Experience points",g("EXPERIENCE POINTS","ExperiencePoints","XP")]].filter(x=>x[1]);
  c.notes=ex.map(x=>x[0]+": "+x[1]).join("\n\n"); c.updated=Date.now();
  return {c:K.normChar(c),notes:["Level "+c.level+" "+(c.cls||""),"abilities, hit points, armor class, speed"].concat(notes)};
}

/* ---------- Pathfinder 2e (Paizo's fillable character sheet) ---------- */
function pf2e(R,K,camp){
  const {g}=gfn(R.F), c=K.pfBlank(camp), notes=[];
  c.name=g("character_name","CharacterName","Character Name","Name")||"Imported character";
  c.race=g("ancestry","Ancestry"); c.pf.heritage=g("heritage","Heritage")||c.pf.heritage; c.background=g("background","Background"); c.cls=g("class","Class"); c.alignment=g("alignment");
  const lv=n0(g("level","Level")); if(lv)c.level=Math.max(1,Math.min(20,lv)); const L=c.level;
  c.pf.size=g("size","Size")||c.pf.size; c.pf.deity=g("deity","Deity"); c.pf.langs=g("languages"); c.pf.senses=g("senses_notes");
  ["str","dex","con","int","wis","cha"].forEach((k,i)=>{const full=["strength","dexterity","constitution","intelligence","wisdom","charisma"][i]; const v=n0(g(full,full+"_mod",k+"_mod")); if(v!=null)c.pf.mods[k]=Math.abs(v)>=8?Math.floor((v-10)/2):v});
  c.hpMax=n0(g("hp_max","HP Max","MaxHP"))||c.hpMax; const hc=n0(g("hp_current","HP Current")); c.hp=hc==null?c.hpMax:hc;
  c.speed=n0(g("speed","Speed"))||c.speed;
  /* proficiency bonuses on the sheet already include level: untrained 0, trained level+2, expert +4, master +6, legendary +8 */
  const rk=p=>{const v=n0(p); if(!v||v<=0)return 0; return Math.max(1,Math.min(4,Math.round((v-L)/2)))};
  PFSK.forEach(id=>{const r=rk(g(id+"_prof_bonus")); if(r)c.pf.skills[id]=r});
  c.pf.rank.perception=rk(g("per_proficiency","perception_prof_bonus"))||c.pf.rank.perception; c.pf.rank.fortitude=rk(g("fort_prof_bonus"))||c.pf.rank.fortitude; c.pf.rank.reflex=rk(g("ref_prof_bonus"))||c.pf.rank.reflex; c.pf.rank.will=rk(g("will_prof_bonus"))||c.pf.rank.will; c.pf.rank.classDC=rk(g("class_dc_prof_bonus"))||c.pf.rank.classDC;
  const ka=n0(g("class_dc_key_bonus")); if(ka!=null){const best=["str","dex","con","int","wis","cha"].find(k=>c.pf.mods[k]===ka); if(best)c.pf.keyAbility=best}
  for(let i=1;i<=4;i++){const nm=g("lore_skill_"+i)||(i===1?"":""), r=rk(g("lore_prof_bonus_"+i)); if(nm&&r)c.pf.lores.push({id:K.uid(),name:nm,abl:"int",rank:r,misc:0})}
  /* armor: the first listed item that looks like armor, with the sheet's armor proficiency */
  const itemsList=[]; for(let i=0;i<40;i++){const nm=g("item_"+i); if(nm)itemsList.push({name:nm,b:g("item_"+i+"_bulk")})}
  const arm=itemsList.find(x=>/leather|armor|mail|plate|hide|breastplate|padded|brigandine|gambeson|robe/i.test(x.name)), ar=rk(g("ac_prof_bonus"));
  if(arm){const cat=/plate|full|splint|half|banded|fortress/i.test(arm.name)?"heavy":/chain|breastplate|scale|hide|armored|lamellar/i.test(arm.name)?"medium":"light"; c.pf.armor.name=arm.name; c.pf.armor.cat=cat; c.pf.armor.ac=n0(g("ac_item_bonus"))||0; if(ar)c.pf.rank[cat]=ar}
  const sh=n0(g("shield_bonus")); if(sh)c.pf.shield.ac=sh;
  /* strikes */
  const SIMPLE=/dagger|club|mace|spear|staff|crossbow|sling|javelin|unarmed|fist|shortbow(?!.*comp)/i, mp=[];
  const strike=(pre,i,ranged)=>{
    const nm=g(pre+i); if(!nm)return; const dmg=g(pre.replace("weapon_","weapon_damage_")+i)||g((ranged?"ranged_weapon_damage_":"weapon_damage_")+i);
    const m=String(dmg).match(/(\d*d\d+)\s*([+-]\s*\d+)?/), flat=m&&m[2]?parseInt(m[2].replace(/\s/g,""),10):0, cat=/unarmed|fist/i.test(nm)?"unarmed":SIMPLE.test(nm)?"simple":"martial";
    const pr=rk(g((ranged?"ranged_weapon_prof_mod_":"weapon_prof_mod_")+i)); if(pr)mp.push([cat,pr]);
    const tr=[...new Set(String(g((ranged?"ranged_weapon_traits_notes_":"weapon_traits_notes_")+i)).split(/,\s*/).map(x=>x.trim()).filter(Boolean))].join(", ");
    const fin=/finesse/i.test(tr);
    c.pf.strikes.push({id:K.uid(),name:nm,abl:ranged||fin?"dex":"str",cat:cat,dmg:m?m[1]:"",type:"",pot:n0(g((ranged?"ranged_weapon_item_bonus_":"weapon_item_bonus_")+i))||0,str:0,misc:0,dbonus:flat-(ranged?0:c.pf.mods.str),extra:"",traits:tr,dm:!ranged});
  };
  for(let i=1;i<=6;i++)strike("weapon_",i,false); for(let i=1;i<=4;i++)strike("ranged_weapon_",i,true);
  mp.forEach(([cat,r])=>{if(r>(c.pf.rank[cat]||0))c.pf.rank[cat]=r});
  if(c.pf.strikes.length)notes.push(c.pf.strikes.length+" strikes");
  /* gear */
  c.pf.inv=itemsList.map(x=>({id:K.uid(),name:x.name,qty:1,b:/^[\d.]+$/.test(x.b)?x.b:"",pr:"",lv:"",ty:"equipment",t:"",d:"",src:"",eq:false})); if(c.pf.inv.length)notes.push(c.pf.inv.length+" items");
  /* actions, reactions and feats */
  let nf=0; const addFeat=(name,cat,d,t,ac)=>{if(!name)return; c.pf.feats.push({id:K.uid(),name:name,cat:cat,lvl:"",at:L,t:t||"",pre:"",ac:ac||"",fr:"",d:d||"",src:""});nf++};
  for(let i=1;i<=12;i++){addFeat(g("action_name_"+i),"classfeature",g("action_effects_"+i),g("action_traits_"+i),g("action_actions_"+i)); addFeat(g("action_rxn_name_"+i),"classfeature",[g("action_rxn_trigger_"+i)&&"Trigger: "+g("action_rxn_trigger_"+i),g("action_rxn_effects_"+i)].filter(Boolean).join(" "),g("action_rxn_traits_"+i),"reaction")}
  [["ancestry","ancestry"],["class","class"],["general","general"],["skill","skill"]].forEach(([p,cat])=>{for(let i=1;i<=12;i++){const nm=g(p+"_feat_"+i); if(nm)addFeat(nm,cat,"","","")}});
  if(nf)notes.push(nf+" feats and actions");
  c.notes=[["Pronouns",g("gender_pronouns")],["Traits",g("traits")],["Backstory",g("backstory")],["Appearance",g("appearance")],["Personality",g("personality")],["Notes",g("notes")]].filter(x=>x[1]).map(x=>x[0]+": "+x[1]).join("\n\n"); c.updated=Date.now();
  notes.push("spells are not read from PDFs yet");
  return {c:K.normChar(c),notes:["Level "+c.level+" "+(c.cls||"")].concat(notes)};
}
const PFSK=["acrobatics","arcana","athletics","crafting","deception","diplomacy","intimidation","medicine","nature","occultism","performance","religion","society","stealth","survival","thievery"];

/* ---------- entry point ---------- */
async function run(file,K,camp){
  let R; try{R=await readDoc(file,K)}catch(e){return {err:"That PDF could not be read here."}}
  const d=detect(R), n=Object.keys(R.F).length; 
  if(d.sys==="dh")return {sys:"dh",why:d.why};
  if(d.sys==="unknown"||!n)return {err:n?"This PDF has form fields, but Ledger does not recognise the sheet ("+Object.keys(R.F).slice(0,6).join(", ")+(n>6?", and "+(n-6)+" more":"")+"). Send that PDF so support can be added."
    :"This PDF has no fillable fields (it may be printed or flattened), so Ledger cannot read a character from it. In D&D Beyond use the character link instead, or re-export the fillable PDF."};
  let r; if(d.sys==="pf2e")r=pf2e(R,K,camp); else {const tr=tagRules(R.F);if(tr!=null){d.sys=tr?"dnd24":"dnd5e";d.why=tr?"D&D 5.5e (2024 rules)":"D&D 5e (2014 rules)"} r=await dnd(R,K,camp,d.sys==="dnd24");}
  r.sys=d.sys; r.why=d.why; r.portrait=await portrait(R);
  if(r.portrait)r.notes.push("portrait picture"); return r;
}
window.LedgerSheet={run,detect,readDoc};
})();
