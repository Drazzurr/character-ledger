/* Character Ledger: Portrait Studio (optional).
   1) Prompt builder: reads a character and writes a detailed picture prompt in a style you choose, to paste into any image generator.
   2) Emblem maker: draws a class emblem portrait in the app's own colours, and can set it as the portrait.
   Everything lives in this one file. Turn it off in Settings, or delete art.js, and the app is exactly as it was.
   Its only stored data is the "look notes" you type here (key character-ledger-art-v1). */
(function(){
"use strict";
const A=window.LedgerApp; if(!A||window.LedgerArt)return;
const KEY="character-ledger-art-v1", $=(s,r)=>(r||document).querySelector(s), esc=A.esc;
let D={on:true,look:{},style:"paint",frame:"bust",house:true,backstory:true,emb:{frame:"roundel",accent:"",init:true,seed:0}};
try{const r=JSON.parse(localStorage.getItem(KEY)||"{}");if(r&&typeof r==="object")D=Object.assign(D,r,{emb:Object.assign(D.emb,r.emb||{}),look:r.look||{}})}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){}};
let tab="prompt", cid="", lastFocus=null, dead=false;

/* ---------- reading a character ---------- */
const chars=()=>A.S.characters, byId=id=>chars().find(c=>c.id===id);
const clean=x=>String(x==null?"":x).replace(/\s+/g," ").trim();
function gear(c){
  const list=(c.inventory&&c.inventory.length?c.inventory:(c.pf&&c.pf.inv)||(c.dh&&c.dh.inv)||[]).map(x=>clean(x&&x.name)).filter(Boolean);
  const w=[]; const arm=c.dh&&c.dh.armor&&c.dh.armor.name, pw=c.dh&&c.dh.weapons&&c.dh.weapons.primary&&c.dh.weapons.primary.name;
  if(pw)w.push(clean(pw)); if(arm)w.push(clean(arm));
  const pick=/sword|blade|axe|bow|crossbow|staff|wand|rod|dagger|mace|hammer|spear|lance|shield|armor|mail|plate|leather|robe|cloak|cape|hood|helm|amulet|ring|tome|book|lute|harp|orb|holy symbol|pistol|musket|whip|rapier|scimitar|flail|sling|quiver|lantern|torch|pack|satchel|boots|gloves|gauntlet/i;
  list.forEach(n=>{if(pick.test(n)&&!/arrows?\b|bolts?\b|rations?|rope|potion/i.test(n)&&w.indexOf(n)<0)w.push(n)});
  return w.slice(0,5);
}
function levelTone(n){return n>=17?"a legendary figure whose deeds are known across the land":n>=11?"a renowned hero with hard-won presence":n>=5?"a seasoned adventurer, confident and capable":"a young adventurer, newly tested"}
const ALIGN=[[/lawful good/i,"noble, steady, and principled"],[/neutral good/i,"warm, kind, and open"],[/chaotic good/i,"spirited, free, and compassionate"],[/lawful neutral/i,"disciplined and composed"],[/true neutral|^neutral$/i,"calm and watchful"],[/chaotic neutral/i,"wild, unpredictable, and restless"],[/lawful evil/i,"cold, calculating, and imposing"],[/neutral evil/i,"guarded and cunning"],[/chaotic evil/i,"menacing and feral"]];
const MOTIF=[
  [/barbarian/i,"furs, scars, raw strength, a heavy weapon, war paint"],
  [/bard|skald/i,"expressive and charming, fine travelling clothes, a musical instrument, a flourish of colour"],
  [/cleric|oracle|seraph|priest/i,"holy symbol, vestments, a soft radiant glow, serene authority"],
  [/druid|animist|shaman/i,"natural materials, living leaves and bark, animal totems, earthy colours"],
  [/fighter|warrior|soldier|knight|commander|champion|guardian/i,"battle-worn armour, a ready weapon, a disciplined stance"],
  [/monk/i,"simple wraps and robes, balanced posture, quiet intensity"],
  [/paladin|exemplar/i,"gleaming armour, a sacred oath made visible, a shimmer of divine light"],
  [/ranger|hunter/i,"weathered travelling cloak, a bow or blades, forest-worn gear, sharp eyes"],
  [/rogue|swashbuckler|investigator|gunslinger/i,"hooded or dashing, light armour, hidden blades, a wary smirk"],
  [/sorcerer|kineticist/i,"raw magic crackling around the hands, a touch of the unnatural in the eyes"],
  [/warlock|witch|psychic|thaumaturge/i,"an eerie patron's mark, strange glow, unsettling gaze, arcane trinkets"],
  [/wizard|magus|summoner|alchemist|inventor/i,"scholarly robes, spell components or tools, a book or focus, intelligent eyes"]
];
const RACE=[[/elf|elven|sidhe/i,"long pointed ears, graceful features"],[/dwarf|dwarven/i,"broad and sturdy, a well-kept beard"],[/halfling|gnome|goblin|kobold/i,"small stature, bright expressive face"],[/orc|half-orc/i,"strong jaw, tusks, powerful build"],[/tiefling/i,"curved horns, a tail, unusual skin tone"],[/dragonborn|drakon/i,"scaled draconic head and snout"],[/aasimar/i,"faint celestial radiance, luminous eyes"],[/tabaxi|catfolk|leonin|lizardfolk|fox|rat|bird|avian|tengu|kitsune/i,"animal features rendered naturally"],[/genasi|elemental/i,"hints of their element in skin and hair"]];
const STYLES={
  paint:{n:"Painterly fantasy",t:"rich digital oil painting, visible brushwork, dramatic rim lighting, cinematic depth, high-fantasy character art",neg:"photo, 3d render, plastic skin, extra fingers, text, watermark, blurry"},
  ink:{n:"Ink and parchment",t:"pen-and-ink illustration with a soft watercolour wash on aged parchment, fine cross-hatching, antique gold accents, old grimoire plate",neg:"photo, harsh colour, neon, text, watermark, extra fingers"},
  story:{n:"Storybook watercolour",t:"hand-painted watercolour storybook illustration, soft edges, warm gentle light, charming and slightly whimsical",neg:"photo, gritty, 3d render, text, watermark"},
  grit:{n:"Dark and gritty",t:"dark fantasy oil painting, muted desaturated palette, heavy shadow, rough textured brushstrokes, grim atmosphere",neg:"cartoon, bright pastel, clean plastic look, text, watermark"},
  hero:{n:"Bold heroic comic",t:"bold heroic comic-book illustration, confident line work, flat dynamic colour, strong shape language, dramatic angle",neg:"photo, muddy colours, text, speech bubbles, watermark"},
  token:{n:"Round token",t:"clean fantasy character token art, strong readable silhouette at small sizes, centred subject on a plain dark backdrop, designed for a circular crop",neg:"busy background, text, border, watermark, cropped head"}
};
const FRAMES={bust:"head-and-shoulders portrait, facing slightly off-camera",half:"half-body portrait from the waist up, three-quarter view",full:"full-body character pose, standing, entire figure visible",token:"tight centred bust, looking straight ahead, circular-crop friendly"};
function details(c){
  const o=[], L=D.look[c.id]||{}, pf=c.pf||{}, sk=pf.sk||{};
  [L.age||sk.age&&"age "+sk.age, L.build, L.hair&&L.hair+" hair", L.eyes&&L.eyes+" eyes", L.skin&&L.skin+" skin", L.marks, sk.app, c.dh&&c.dh.look].forEach(x=>{if(x)o.push(clean(x))});
  return o;
}
function buildPrompt(c){
  const st=STYLES[D.style]||STYLES.paint, fr=D.style==="token"?FRAMES.token:(FRAMES[D.frame]||FRAMES.bust);
  const lv=Math.max(1,A.num(c.level,1)), L=D.look[c.id]||{}, name=clean(c.name)||"an adventurer";
  const cls=clean(c.cls)+(c.subclass?" ("+clean(c.subclass)+")":""), race=clean(c.race);
  const who=`${name}, ${race?(/^[aeiou]/i.test(race)?"an ":"a ")+race:"an adventurer"}${cls?" "+cls:""}, ${levelTone(lv)}`;
  const parts=[`${st.t}.`,`A ${fr} of ${who}.`];
  const rh=RACE.filter(r=>r[0].test(race)).map(r=>r[1]); if(rh.length)parts.push("Ancestry cues: "+rh.join("; ")+".");
  const m=MOTIF.find(r=>r[0].test(cls)); if(m)parts.push("Class cues: "+m[1]+".");
  const d=details(c); if(d.length)parts.push("Appearance: "+d.join(", ")+".");
  const al=ALIGN.find(r=>r[0].test(c.alignment||"")); const pers=clean((c.pf&&c.pf.sk&&c.pf.sk.pers)||L.mood);
  if(pers||al)parts.push("Demeanor: "+[pers,al&&al[1]].filter(Boolean).join("; ")+".");
  if(c.background)parts.push("Background: "+clean(c.background)+".");
  const g=gear(c); if(g.length)parts.push("Gear shown: "+g.join(", ")+".");
  if(D.backstory&&clean(c.notes))parts.push("Let this backstory colour the mood and costume (never render any text): "+clean(c.notes).slice(0,520)+(clean(c.notes).length>520?"...":""));
  if(D.house)parts.push("Palette: deep charcoal and slate shadows, violet accent light, touches of antique gold.");
  parts.push("Single subject, detailed face, coherent anatomy, professional character art.");
  return {text:parts.join(" "),neg:st.neg+(D.style==="token"?"":", cropped head")};
}

/* ---------- emblems ---------- */
const SIG={
  sword:"M12 3V17M8 17H16M12 17V21M10 6L12 3L14 6",
  shield:"M12 3L19 6V12C19 17 15 20 12 21C9 20 5 17 5 12V6Z",
  bow:"M7 4C15 8 15 16 7 20M7 4V20M3 12H18M15 10L18 12L15 14",
  star:"M12 3L14 10L21 12L14 14L12 21L10 14L3 12L10 10Z",
  book:"M5 5H12V19H5ZM12 5H19V19H12M7 9H10M7 12H10M14 9H17M14 12H17",
  sun:"M12 2V5M12 19V22M2 12H5M19 12H22M5 5L7 7M17 17L19 19M19 5L17 7M7 17L5 19M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12",
  leaf:"M5 19C5 9 10 4 19 5C19 14 14 19 5 19ZM5 19L14 10",
  axe:"M7 20L15 6M12 4C16 4 19 7 18 11L12 8Z",
  note:"M13 17A3 3 0 1 1 7 17A3 3 0 1 1 13 17M13 17V4L19 6",
  dagger:"M12 3L14 9L12 17L10 9ZM8 17H16M12 17V21",
  flame:"M12 3C14 7 18 9 18 14C18 18 15 21 12 21C9 21 6 18 6 14C6 11 8 10 9 8C10 10 11 10 12 3Z",
  eye:"M3 12C6 6 18 6 21 12C18 18 6 18 3 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12",
  rings:"M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M13 12A1 1 0 1 1 11 12A1 1 0 1 1 13 12",
  gem:"M12 3L20 12L12 21L4 12Z"
};
const SIGMAP=[[/barbarian/i,"axe","#b5483f"],[/bard/i,"note","#c27ba0"],[/cleric|oracle|seraph|priest/i,"sun","#d6b25e"],[/druid|animist|shaman/i,"leaf","#4f9d7a"],[/paladin|champion|exemplar|guardian/i,"shield","#d6b25e"],[/fighter|warrior|soldier|knight|commander/i,"sword","#b5483f"],[/monk/i,"rings","#5b8fa8"],[/ranger|hunter/i,"bow","#4f9d7a"],[/rogue|swashbuckler|gunslinger/i,"dagger","#5b8fa8"],[/investigator/i,"eye","#5b8fa8"],[/sorcerer|kineticist|alchemist/i,"flame","#d9733f"],[/warlock|witch|psychic|thaumaturge/i,"eye","#8b7bff"],[/wizard|magus|summoner|inventor/i,"book","#8b7bff"]];
const ACCENTS=["#8b7bff","#d6b25e","#b5483f","#4f9d7a","#5b8fa8","#c27ba0","#d9733f"];
function hash(s){let h=2166136261;for(const ch of String(s)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function emblemSvg(c,o){
  o=Object.assign({},D.emb,o||{});
  const cls=clean(c.cls), m=SIGMAP.find(r=>r[0].test(cls))||[0,"gem","#8b7bff"], acc=o.accent||m[2], gold="#d6b25e";
  const h=hash(c.id+o.seed), ink="#0d0f15", slate="#1b2030";
  const ini=clean(c.name).split(" ").slice(0,2).map(w=>w[0]||"").join("").toUpperCase()||"?";
  const ticks=8+(h%5)*2, rot=h%360;
  let shape="", ring="";
  if(o.frame==="shield")shape=`<path d="M128 22L222 58V132C222 190 178 230 128 246C78 230 34 190 34 132V58Z" fill="url(#bg)" stroke="${gold}" stroke-width="5"/><path d="M128 36L208 66V132C208 182 170 216 128 230C86 216 48 182 48 132V66Z" fill="none" stroke="${acc}" stroke-opacity=".55" stroke-width="2"/>`;
  else if(o.frame==="badge")shape=`<path d="M128 18L238 128L128 238L18 128Z" fill="url(#bg)" stroke="${gold}" stroke-width="5"/><path d="M128 36L220 128L128 220L36 128Z" fill="none" stroke="${acc}" stroke-opacity=".55" stroke-width="2"/>`;
  else{ // roundel
    let t="";for(let i=0;i<ticks;i++){const a=(i/ticks)*Math.PI*2+rot*Math.PI/180;t+=`<line x1="${(128+Math.cos(a)*106).toFixed(1)}" y1="${(128+Math.sin(a)*106).toFixed(1)}" x2="${(128+Math.cos(a)*118).toFixed(1)}" y2="${(128+Math.sin(a)*118).toFixed(1)}"/>`}
    shape=`<circle cx="128" cy="128" r="116" fill="url(#bg)" stroke="${gold}" stroke-width="5"/><circle cx="128" cy="128" r="98" fill="none" stroke="${acc}" stroke-opacity=".55" stroke-width="2"/><g stroke="${gold}" stroke-opacity=".7" stroke-width="2.5">${t}</g>`;
  }
  const glyph=`<g transform="translate(128 ${o.init?112:128}) scale(${o.init?5.2:6.4}) translate(-12 -12)" fill="none" stroke="${gold}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${SIG[m[1]]}" fill="${acc}" fill-opacity=".22"/></g>`;
  const txt=o.init?`<text x="128" y="205" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-weight="700" font-size="34" letter-spacing="3" fill="#f1f0ed">${esc(ini)}</text>`:"";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256"><defs><radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${acc}" stop-opacity=".55"/><stop offset=".55" stop-color="${slate}"/><stop offset="1" stop-color="${ink}"/></radialGradient></defs><rect width="256" height="256" fill="${ink}"/>${shape}${glyph}${txt}</svg>`;
}
function emblemToJpeg(c){
  return new Promise((ok,no)=>{
    const svg=emblemSvg(c), u=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"})), im=new Image();
    im.onload=()=>{try{const cv=document.createElement("canvas");cv.width=cv.height=256;const g=cv.getContext("2d");g.drawImage(im,0,0,256,256);URL.revokeObjectURL(u);ok(cv.toDataURL("image/jpeg",.9))}catch(e){no(e)}};
    im.onerror=()=>{URL.revokeObjectURL(u);no(new Error("draw"))}; im.src=u;
  });
}

/* ---------- interface ---------- */
function css(){
  if($("#artCss"))return; const s=document.createElement("style"); s.id="artCss";
  s.textContent=`#artOv .sheet{width:min(720px,100%)}#artOv h2{margin:0;font:700 22px/1.1 var(--display,inherit)}
  .art-tabs{display:flex;gap:6px}.art-tabs button{flex:1;min-height:40px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--ink);font:600 14px/1 var(--body,inherit);cursor:pointer}
  .art-tabs button[aria-selected=true]{background:var(--accent-soft,var(--panel2));border-color:var(--accent);color:var(--ink)}
  .art-row{display:flex;flex-wrap:wrap;gap:10px}.art-row>label{display:flex;flex-direction:column;gap:5px;flex:1 1 160px;min-width:0;font-size:12.5px;color:var(--muted)}
  .art-row select,.art-row input[type=text],#artOv textarea{width:100%;box-sizing:border-box;min-height:40px;border:1px solid var(--line);border-radius:10px;background:var(--field,var(--panel));color:var(--ink);padding:8px 10px;font:500 14px/1.4 var(--body,inherit)}
  #artOv textarea{min-height:150px;resize:vertical}.art-chk{display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--ink)}
  .art-note{font-size:12.5px;color:var(--muted);margin:0}.art-emb{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.art-emb svg{width:200px;height:200px;border-radius:14px;flex:none;max-width:100%}
  .art-sw{display:flex;gap:8px;flex-wrap:wrap}.art-sw button{width:30px;height:30px;border-radius:50%;border:2px solid var(--line);cursor:pointer}.art-sw button[aria-pressed=true]{border-color:var(--ink)}
  .art-foot{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.art-foot .sp{flex:1}`;
  document.head.appendChild(s);
}
function ov(){let o=$("#artOv");if(!o){o=document.createElement("div");o.id="artOv";o.className="ov";o.hidden=true;o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-label","Portrait Studio");document.body.appendChild(o)}return o}
const opt=(v,t,cur)=>`<option value="${v}"${cur===v?" selected":""}>${esc(t)}</option>`;
function draw(){
  const c=byId(cid)||chars()[0]; if(!c){close();return} cid=c.id;
  const L=D.look[c.id]||{}, who=`<label>Character<select id="artC">${chars().map(x=>opt(x.id,x.name||"Unnamed",cid)).join("")}</select></label>`;
  let body;
  if(tab==="prompt"){
    const p=buildPrompt(c);
    body=`<div class="art-row">${who}<label>Style<select id="artS">${Object.keys(STYLES).map(k=>opt(k,STYLES[k].n,D.style)).join("")}</select></label>
      <label>Framing<select id="artF"${D.style==="token"?" disabled":""}>${opt("bust","Head and shoulders",D.frame)}${opt("half","Half body",D.frame)}${opt("full","Full body",D.frame)}</select></label></div>
      <div class="art-row"><label>Age<input type="text" id="artL-age" value="${esc(L.age||"")}" placeholder="e.g. mid-thirties"></label><label>Build<input type="text" id="artL-build" value="${esc(L.build||"")}" placeholder="e.g. lean, tall"></label>
      <label>Hair<input type="text" id="artL-hair" value="${esc(L.hair||"")}" placeholder="e.g. silver braids"></label><label>Eyes<input type="text" id="artL-eyes" value="${esc(L.eyes||"")}" placeholder="e.g. amber"></label>
      <label>Skin<input type="text" id="artL-skin" value="${esc(L.skin||"")}" placeholder="e.g. weathered tan"></label><label>Mood<input type="text" id="artL-mood" value="${esc(L.mood||"")}" placeholder="e.g. wry, guarded"></label></div>
      <label class="art-note" style="display:flex;flex-direction:column;gap:5px">Marks, scars, tattoos, anything else<input type="text" id="artL-marks" value="${esc(L.marks||"")}" placeholder="e.g. burn scar across left hand" style="min-height:40px;border:1px solid var(--line);border-radius:10px;background:var(--field,var(--panel));color:var(--ink);padding:8px 10px;font:500 14px var(--body,inherit)"></label>
      <label class="art-chk"><input type="checkbox" id="artH"${D.house?" checked":""}> Match the Character Ledger palette (charcoal, slate, violet, antique gold)</label>
      <label class="art-chk"><input type="checkbox" id="artB"${D.backstory?" checked":""}> Include the character's notes and backstory</label>
      <textarea id="artP" aria-label="Generated prompt" readonly>${esc(p.text)}</textarea>
      <p class="art-note"><b>Avoid:</b> ${esc(p.neg)}</p>
      <div class="art-foot"><button class="btn pri" type="button" data-art="copy">Copy prompt</button><button class="btn" type="button" data-art="copyneg">Copy "avoid" list</button><span class="sp"></span><span class="art-note" id="artMsg" role="status"></span></div>
      <p class="art-note">Paste this into any image generator, then use "Choose a picture" on the Details tab to set the result as the portrait.</p>`;
  }else{
    const e=D.emb;
    body=`<div class="art-row">${who}<label>Frame<select id="artE-frame">${opt("roundel","Roundel",e.frame)}${opt("shield","Shield",e.frame)}${opt("badge","Badge",e.frame)}</select></label></div>
      <div class="art-emb"><div id="artSvg">${emblemSvg(c)}</div><div style="display:flex;flex-direction:column;gap:10px;min-width:0">
        <div class="art-sw" role="group" aria-label="Colour"><button type="button" data-art="acc:" aria-pressed="${!e.accent}" aria-label="Automatic colour" style="background:conic-gradient(#8b7bff,#d6b25e,#b5483f,#4f9d7a,#8b7bff)"></button>${ACCENTS.map(a=>`<button type="button" data-art="acc:${a}" aria-pressed="${e.accent===a}" aria-label="Colour ${a}" style="background:${a}"></button>`).join("")}</div>
        <label class="art-chk"><input type="checkbox" id="artE-init"${e.init?" checked":""}> Show initials</label>
        <div class="art-foot"><button class="btn" type="button" data-art="shuffle">Vary the ornament</button></div></div></div>
      <div class="art-foot"><button class="btn pri" type="button" data-art="use">Use as portrait</button>${A.portrait(c.id)?'<button class="btn danger" type="button" data-art="clear">Remove portrait</button>':""}<span class="sp"></span><span class="art-note" id="artMsg" role="status"></span></div>
      <p class="art-note">Drawn on this device from the character's class. Using it replaces the current portrait.</p>`;
  }
  ov().innerHTML=`<div class="sheet"><div style="display:flex;align-items:center;gap:10px"><h2>Portrait Studio</h2><span style="flex:1"></span><button class="btn" type="button" data-art="close">Close</button></div>
    <div class="art-tabs" role="tablist"><button type="button" role="tab" data-art="tab:prompt" aria-selected="${tab==="prompt"}">Prompt builder</button><button type="button" role="tab" data-art="tab:emblem" aria-selected="${tab==="emblem"}">Emblem maker</button></div>${body}</div>`;
}
function open(id){lastFocus=document.activeElement;cid=id||(A.ui&&A.ui.sel)||(chars()[0]&&chars()[0].id)||"";css();draw();ov().hidden=false;const b=$("#artOv [data-art=close]");if(b)b.focus()}
function close(){const o=$("#artOv");if(o)o.hidden=true;if(lastFocus&&lastFocus.focus)try{lastFocus.focus()}catch(e){}}
function msg(t){const m=$("#artMsg");if(m)m.textContent=t}
function setLook(k,v){const L=D.look[cid]=D.look[cid]||{};L[k]=v;save();const t=$("#artP");if(t)t.value=buildPrompt(byId(cid)).text}
function copy(text,ok){
  const fb=()=>{const t=$("#artP");if(!t){msg("Copy failed");return}const prev=t.value;t.value=text;t.select();let r=false;try{r=document.execCommand("copy")}catch(e){}t.value=prev;msg(r?ok:"Select the text and copy it")};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(()=>msg(ok),fb);else fb();
}
document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest("[data-art]"); if(!b)return;
  const d=b.dataset.art, k=d.split(":")[0], v=d.slice(d.indexOf(":")+1);
  if(dead)return;
  if(k==="open"){e.preventDefault();open(A.ui&&A.ui.sel);return}
  e.preventDefault();
  if(k==="close")close();
  else if(k==="tab"){tab=v;draw()}
  else if(k==="copy")copy(buildPrompt(byId(cid)).text,"Prompt copied");
  else if(k==="copyneg")copy(buildPrompt(byId(cid)).neg,"Avoid list copied");
  else if(k==="acc"){D.emb.accent=v;save();draw()}
  else if(k==="shuffle"){D.emb.seed=(D.emb.seed||0)+1;save();draw()}
  else if(k==="use"){msg("Saving...");emblemToJpeg(byId(cid)).then(j=>{const ok=A.setPortrait(cid,j);draw();msg(ok?"Portrait set":"Could not store the picture on this device")}).catch(()=>msg("Could not draw the emblem"))}
  else if(k==="clear"){A.setPortrait(cid,"");draw()}
});
document.addEventListener("change",e=>{
  const t=e.target; if(!t.closest||!t.closest("#artOv"))return;
  if(t.id==="artC"){cid=t.value;draw()}
  else if(t.id==="artS"){D.style=t.value;save();draw()}
  else if(t.id==="artF"){D.frame=t.value;save();draw()}
  else if(t.id==="artH"){D.house=t.checked;save();draw()}
  else if(t.id==="artB"){D.backstory=t.checked;save();draw()}
  else if(t.id==="artE-frame"){D.emb.frame=t.value;save();draw()}
  else if(t.id==="artE-init"){D.emb.init=t.checked;save();draw()}
});
document.addEventListener("input",e=>{const t=e.target;if(t.id&&t.id.indexOf("artL-")===0)setLook(t.id.slice(5),t.value)});
document.addEventListener("keydown",e=>{const o=$("#artOv");if(e.key==="Escape"&&o&&!o.hidden){e.preventDefault();e.stopPropagation();close()}},true);

/* ---------- where it shows up: a button beside the portrait controls ---------- */
function inject(){
  if(dead)return;
  const row=$(".portrow .btns"); if(!row||$("#artBtn"))return;
  const b=document.createElement("button"); b.type="button"; b.id="artBtn"; b.className="btn"; b.setAttribute("data-art","open"); b.textContent="Portrait Studio"; row.appendChild(b);
}
document.addEventListener("ledger:render",()=>{inject();requestAnimationFrame(inject);setTimeout(inject,120)});

function off(){dead=true;const o=$("#artOv");if(o)o.remove();const b=$("#artBtn");if(b)b.remove();const s=$("#artCss");if(s)s.remove()}
function on(){dead=false;inject()}
window.LedgerArt={open,off,on,inject,buildPrompt,emblemSvg};
inject();
})();
