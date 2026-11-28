/* Character Ledger: phone layout extras. The same ideas as the computer version, shaped for a thumb:
   a Continue card with quick hit points, favorites, sort and filter, portrait cards, a sync status chip,
   and press-and-hold options on any character. Loaded only below 1000px. */
(function(){
"use strict";
const A=window.LedgerApp; if(!A)return;
const mq=matchMedia("(min-width:1000px)");
const KEY="character-ledger-mob-v1";
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=A.esc, body=document.body;
const P={view:"grid",sort:"name",sys:"all",fav:false,favs:[],recents:[]};
try{Object.assign(P,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(P))}catch(e){}};
let active=false, menuId="", delAsk=false;

const chars=()=>A.S.characters, byId=id=>chars().find(c=>c.id===id);
const isFav=id=>P.favs.indexOf(id)>=0;
const ini=c=>String(c.name||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]||"").join("").toUpperCase()||"?";
function avStyle(c){const img=A.portrait(c.id);if(img)return `--av:url('${img}')`;return "--av:"+A.AVC[[...String(c.id)].reduce((a,ch)=>a+ch.charCodeAt(0),0)%A.AVC.length]}
const av=(c,cls)=>`<span class="${cls}" style="${esc(avStyle(c))}">${A.portrait(c.id)?"":esc(ini(c))}</span>`;
const sub=c=>A.subOf(c)||"No class yet";

/* ---------- sync chip ---------- */
function syncInfo(){
  const c=A.cloud();
  if(!c.on)return {t:"On this device",k:""};
  if(!c.online)return {t:"Offline",k:"warn"};
  if(c.busy)return {t:"Syncing...",k:"busy"};
  if(c.err)return {t:"Sync problem",k:"bad"};
  return {t:"Synced",k:"ok"};
}
function chip(){
  if(!active)return;
  const row=$("#top .top-row"); if(!row||document.documentElement.dataset.view!=="home")return;
  let b=$("#mchip",row);
  if(!b){b=document.createElement("button");b.id="mchip";b.type="button";b.className="mchip";b.setAttribute("data-act","sync-open");
    const s=$(".status",row), h=$('[data-act="hsearch"]',row);
    if(h)row.insertBefore(b,h);else row.appendChild(b)}
  const i=syncInfo(); b.innerHTML=`<i class="ddot ${i.k}"></i><span>${esc(i.t)}</span>`;
  b.setAttribute("aria-label","Sync status: "+i.t+". Open Import and Sync");
}

/* ---------- Continue card, favorites, controls ---------- */
function lead(){
  const r=P.recents.map(byId).filter(Boolean)[0];
  return r||chars().slice().sort((a,b)=>(b.updated||0)-(a.updated||0))[0];
}
function toolbar(count){
  const all=chars(); if(!all.length)return "";
  const c=lead(), pct=A.hpPct(c);
  const hero=`<section class="mhero" aria-label="Continue playing">
    <button class="mhero-open" type="button" data-act="open" data-id="${esc(c.id)}">${av(c,"mart")}
      <span class="mht"><span class="mlabel">Continue playing</span><b>${esc(c.name||"Unnamed")}</b><small>${esc(sub(c))}</small></span></button>
    <div class="mhp"><span class="hpbar${pct<34?" low":""}" aria-hidden="true"><i style="width:${pct}%"></i></span><b>${A.num(c.hp)} / ${A.num(c.hpMax)}</b></div>
    <div class="mbtns" role="group" aria-label="Quick hit points">${[["-5",-5],["-1",-1],["+1",1],["+5",5]].map(x=>`<button type="button" data-m="hp:${esc(c.id)}:${x[1]}" aria-label="${x[1]<0?"Damage":"Heal"} ${Math.abs(x[1])}">${x[0]}</button>`).join("")}</div></section>`;
  const f=P.favs.map(byId).filter(Boolean);
  const favs=f.length?`<div class="mfavs" role="group" aria-label="Favorites">${f.map(x=>`<button type="button" data-act="open" data-id="${esc(x.id)}">${av(x,"mfa")}<span>${esc((x.name||"Unnamed").split(" ")[0])}</span></button>`).join("")}</div>`:"";
  const opt=(v,t,cur)=>`<option value="${v}"${cur===v?" selected":""}>${t}</option>`;
  const ctl=`<div class="mctl"><select id="msys" aria-label="Game system">${opt("all","All games",P.sys)}${opt("D&D 5.5e","D&D 5.5e",P.sys)}${opt("D&D 5e","D&D 5e",P.sys)}${opt("PF2e","Pathfinder 2e",P.sys)}${opt("Daggerheart","Daggerheart",P.sys)}</select>
    <select id="msort" aria-label="Sort">${opt("name","Name",P.sort)}${opt("recent","Recent",P.sort)}${opt("level","Level",P.sort)}</select>
    <button type="button" class="mfv" data-m="fav" aria-pressed="${P.fav}" aria-label="Favorites only">★</button>
    <span class="mseg" role="group" aria-label="View"><button type="button" data-m="v:grid" aria-pressed="${P.view!=="list"}" aria-label="Cards">${A.ico("grid")}</button><button type="button" data-m="v:list" aria-pressed="${P.view==="list"}" aria-label="List"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4.5" cy="6" r=".8"/><circle cx="4.5" cy="12" r=".8"/><circle cx="4.5" cy="18" r=".8"/></svg></button></span></div>`;
  return hero+favs+ctl+`<p class="mhint">Press and hold a character for more options.</p>`;
}
function arrange(list){
  let l=list.slice();
  if(P.sys!=="all")l=l.filter(c=>A.sys(c)===P.sys);
  if(P.fav)l=l.filter(c=>isFav(c.id));
  const cmp={name:(a,b)=>String(a.name||"").localeCompare(String(b.name||"")),recent:(a,b)=>(b.updated||0)-(a.updated||0),
    level:(a,b)=>A.num(b.level,1)-A.num(a.level,1)||String(a.name||"").localeCompare(String(b.name||""))}[P.sort]||(()=>0);
  return l.sort(cmp);
}
window.LedgerMobile={
  on:()=>active&&!mq.matches, prefs:P, toolbar, arrange, isFav,
  cardAttrs:c=>` data-cid="${esc(c.id)}"`,
  start,
};

/* ---------- press-and-hold menu ---------- */
function menu(){
  let m=$("#mmenu"); if(!m){m=document.createElement("div");m.id="mmenu";m.hidden=true;body.appendChild(m)} return m;
}
function openMenu(id){
  const c=byId(id); if(!c)return; menuId=id; delAsk=false; drawMenu(); menu().hidden=false;
  const f=$("#mmenu button.first"); if(f)f.focus();
}
function closeMenu(){const m=$("#mmenu");if(m)m.hidden=true;menuId="";delAsk=false}
function drawMenu(){
  const c=byId(menuId); if(!c){closeMenu();return}
  menu().innerHTML=`<div class="mscrim" data-m="close"></div><div class="msheet" role="dialog" aria-modal="true" aria-label="${esc(c.name||"Character")} options">
    <div class="mhead">${av(c,"mfa")}<span><b>${esc(c.name||"Unnamed")}</b><small>${esc(sub(c))}</small></span></div>
    ${delAsk?`<p class="mwarn">Delete ${esc(c.name||"this character")}? It is removed from this device${A.cloud().on?" and your synced devices":""}. Export it first if you want a copy.</p>
      <button type="button" class="mdanger first" data-m="delgo">Delete</button><button type="button" data-m="close">Keep</button>`
    :`<button type="button" class="first" data-m="mopen">Open sheet</button>
      <button type="button" data-m="mfav">${isFav(c.id)?"Remove from favorites":"Add to favorites"}</button>
      <button type="button" data-m="mdup">Duplicate</button>
      <button type="button" data-m="mexp">Save as a file</button>
      <button type="button" class="mdanger" data-m="mdel">Delete...</button>
      <button type="button" data-m="close">Close</button>`}</div>`;
}

/* ---------- events ---------- */
document.addEventListener("click",e=>{
  if(!active)return;
  const t=e.target.closest&&e.target.closest("[data-m]"); if(!t)return;
  e.preventDefault(); e.stopPropagation();
  const d=t.dataset.m, k=d.split(":")[0], v=d.slice(d.indexOf(":")+1);
  switch(k){
    case "hp":{const i=v.lastIndexOf(":");A.hp(v.slice(0,i),+v.slice(i+1));break}
    case "fav":P.fav=!P.fav;save();A.render();break;
    case "v":P.view=v;save();A.render();break;
    case "close":closeMenu();break;
    case "mopen":{const id=menuId;closeMenu();A.open(id);break}
    case "mfav":{const i=P.favs.indexOf(menuId);if(i>=0)P.favs.splice(i,1);else P.favs.push(menuId);save();closeMenu();A.render();break}
    case "mdup":{const id=menuId;closeMenu();A.duplicate(id);break}
    case "mexp":{const id=menuId;closeMenu();try{A.exportChar(id)}catch(x){}break}
    case "mdel":delAsk=true;drawMenu();{const f=$("#mmenu .first");if(f)f.focus()}break;
    case "delgo":{const id=menuId;P.favs=P.favs.filter(x=>x!==id);P.recents=P.recents.filter(x=>x!==id);save();closeMenu();A.remove(id);break}
  }
},true);
document.addEventListener("change",e=>{
  if(!active)return;
  if(e.target.id==="msys"){P.sys=e.target.value;save();A.render()}
  else if(e.target.id==="msort"){P.sort=e.target.value;save();A.render()}
});
document.addEventListener("contextmenu",e=>{
  if(!active)return;
  const card=e.target.closest&&e.target.closest("#app .cards .card");
  if(card&&card.dataset.cid){e.preventDefault();openMenu(card.dataset.cid)}
});
document.addEventListener("keydown",e=>{if(active&&e.key==="Escape"&&$("#mmenu")&&!$("#mmenu").hidden){e.preventDefault();e.stopPropagation();closeMenu()}},true);
document.addEventListener("ledger:render",()=>{
  if(!active)return;
  if(A.ui.view==="sheet"&&A.ui.sel&&byId(A.ui.sel)&&P.recents[0]!==A.ui.sel){P.recents=[A.ui.sel].concat(P.recents.filter(x=>x!==A.ui.sel)).slice(0,6);save()}
  chip();
});
document.addEventListener("ledger:state",()=>{if(active)chip()});
setInterval(()=>{if(active&&!document.hidden)chip()},30000);

function start(){
  if(mq.matches){active=false;body.classList.remove("mob");return}
  active=true; body.classList.add("mob"); A.render(); chip();
}
mq.addEventListener&&mq.addEventListener("change",()=>{if(mq.matches){active=false;body.classList.remove("mob")}else start()});
start();
})();
