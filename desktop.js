/* Character Ledger: computer layout (command bar, sidebar, tabs, inspector, status bar, search palette,
   dashboard, library toolbar). Loaded only on wide screens. It talks to the app through window.LedgerApp
   and never touches character data except through that bridge. */
(function(){
"use strict";
const A=window.LedgerApp;
const ready=()=>document.body.classList.add("shell-ready");
if(!A){ready();return}
const mq=matchMedia("(min-width:1000px)");
const KEY="character-ledger-desk-v1";
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=A.esc, root=document.documentElement, body=document.body;

/* ---------- saved layout ---------- */
const P={view:"grid",sort:"name",sys:"all",fav:false,cw:232,dens:"comfortable",sb:"full",sbw:236,insp:true,favs:[],recents:[],tabs:null,mods:null,hide:[],tabTab:{}};
try{Object.assign(P,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
P.q="";P.dashEdit=false;
const DEFMODS=["hero","recent","sync","actions","campaigns","favs","library"];
if(!Array.isArray(P.mods)||DEFMODS.some(m=>P.mods.indexOf(m)<0))P.mods=DEFMODS.slice();
let saveT=0;
function savePrefs(){clearTimeout(saveT);saveT=setTimeout(()=>{try{const o=Object.assign({},P);delete o.q;delete o.dashEdit;localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}},200)}

/* ---------- icons ---------- */
const IC={
 home:'<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
 users:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.2c2.3.2 3.7 1.7 4.2 4.3"/>',
 book:'<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
 swap:'<path d="M5 8h13l-3-3M19 16H6l3 3"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
 star:'<path d="M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.8 6.9 19.5l1-5.7-4.1-4 5.7-.8z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 fwd:'<path d="M9 5l7 7-7 7"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',
 panel:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M15 4.5v15"/>',
 side:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9 4.5v15"/>',
 palette:'<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-.9 2-1.8 0-1.4-1.2-1.6-1.2-2.9 0-1 .8-1.8 1.9-1.8H17a3.5 3.5 0 0 0 3.5-3.5C20.5 6.7 16.7 3.5 12 3.5z"/><circle cx="7.8" cy="11" r=".9"/><circle cx="10.5" cy="7.5" r=".9"/><circle cx="14.5" cy="7.6" r=".9"/>',
 layout:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M9.5 9.5v10"/>',
 d20:'<path d="M12 3l7.5 4.3v9.4L12 21l-7.5-4.3V7.3z"/><path d="M12 3v18M4.5 7.3l15 9.4M19.5 7.3l-15 9.4"/>',
 cloud:'<path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5 3.8 3.8 0 0 1 17.5 18z"/>',
 pin:'<path d="M9 4h6l-1 5 3 3H7l3-3z"/><path d="M12 12v8"/>',
 copy:'<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
 down:'<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/>',
 trash:'<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
 grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
 list:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4.5" cy="6" r=".8"/><circle cx="4.5" cy="12" r=".8"/><circle cx="4.5" cy="18" r=".8"/>',
 up:'<path d="M7 14l5-5 5 5"/>',
 dn:'<path d="M7 10l5 5 5-5"/>',
 eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
 edit:'<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
 spark:'<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"/>',
 refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>'
};
const svg=(k,c)=>`<svg class="dsvg${c?" "+c:""}" viewBox="0 0 24 24" aria-hidden="true">${IC[k]||""}</svg>`;

/* ---------- small helpers ---------- */
const chars=()=>A.S.characters;
const byId=id=>chars().find(c=>c.id===id);
const ini=c=>String(c.name||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]||"").join("").toUpperCase()||"?";
function avStyle(c){
  const img=A.portrait(c.id);
  if(img)return `--av:url('${img}')`;
  return "--av:"+A.AVC[[...String(c.id)].reduce((a,ch)=>a+ch.charCodeAt(0),0)%A.AVC.length];
}
const hasImg=c=>!!A.portrait(c.id);
const av=(c,cls)=>`<span class="${cls||"dav"}" style="${esc(avStyle(c))}">${hasImg(c)?"":esc(ini(c))}</span>`;
function ago(t){
  t=+t||0; if(!t)return "";
  const d=Math.max(0,Date.now()-t);
  if(d<45e3)return "just now"; if(d<36e5)return Math.round(d/6e4)+" min ago";
  if(d<864e5)return Math.round(d/36e5)+" h ago"; if(d<6048e5)return Math.round(d/864e5)+" d ago";
  return new Date(t).toLocaleDateString(undefined,{month:"short",day:"numeric"});
}
const isFav=id=>P.favs.indexOf(id)>=0;
function toggleFav(id){const i=P.favs.indexOf(id);if(i>=0)P.favs.splice(i,1);else P.favs.push(id);savePrefs();refresh(true)}
function subline(c){return A.subOf(c)||"No class yet"}
function acText(c){try{return String((A.isPf(c)||A.isDh(c))?A.num(c.ac):A.acOf(c))}catch(e){return "-"}}
let toastT=0;
function toast(t){const el=$("#dtoast");if(!el)return;el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{el.hidden=true},2600)}

/* ---------- location, history, tabs ---------- */
const PAGES={dash:["Dashboard","home"],chars:["Characters","users"],lib:["Library","book"],sync:["Import/Sync","swap"],set:["Settings","gear"]};
let loc="", hist=[], hi=-1, qn=false;
const ovId={lib:"libOv",sync:"syncOv",set:"setOv"};
function overlayLoc(){for(const k of ["set","sync","lib"]){const o=$("#"+ovId[k]);if(o&&!o.hidden)return k}return null}
function curLoc(){
  const o=overlayLoc(); if(o)return o;
  if(A.ui.view==="sheet"&&byId(A.ui.sel))return "c:"+A.ui.sel;
  return A.ui.dash?"dash":"chars";
}
function closeOv(){Object.values(ovId).forEach(i=>{const o=$("#"+i);if(o&&!o.hidden)o.hidden=true})}
function go(l,quiet){
  if(!l)return;
  qn=!!quiet;
  try{goTo(l)}finally{qn=false}
  settle(quiet);
}
function goTo(l){
  if(l.indexOf("c:")===0){
    const id=l.slice(2); if(!byId(id)){closeTab(l);return}
    closeOv(); A.open(id);
    const t=P.tabTab[id]; if(t&&t!=="sheet"){try{A.tab(t)}catch(e){}}
  }
  else if(l==="dash"){closeOv();A.dash()}
  else if(l==="chars"){closeOv();A.home()}
  else if(l==="lib"){closeOv();A.openLib()}
  else if(l==="sync"){closeOv();A.openSync()}
  else if(l==="set"){closeOv();A.openSettings()}
}
function settle(quiet){
  const l=curLoc();
  if(l!==loc){
    loc=l;
    if(!quiet&&!qn){hist=hist.slice(0,hi+1);if(hist[hist.length-1]!==l)hist.push(l);if(hist.length>80)hist.shift();hi=hist.length-1}
    if(l.indexOf("c:")===0){
      const id=l.slice(2); P.recents=[id].concat(P.recents.filter(x=>x!==id)).slice(0,8); savePrefs();
    }
    ensureTab(l);
  }
  if(loc.indexOf("c:")===0&&A.ui.tab)P.tabTab[loc.slice(2)]=A.ui.tab;
  refresh();
}
function nav(d){const n=hi+d;if(n<0||n>=hist.length)return;hi=n;go(hist[hi],true)}
function ensureTab(l){if(l.indexOf("c:")!==0)return;if(!P.tabs.some(t=>t.k===l))P.tabs.push({k:l});sortTabs();savePrefs()}
function sortTabs(){P.tabs=P.tabs.filter((t,i,a)=>t.k.indexOf("c:")===0&&a.findIndex(u=>u.k===t.k)===i);P.tabs=P.tabs.filter(t=>t.k.indexOf("c:")!==0||byId(t.k.slice(2)));P.tabs=P.tabs.filter(t=>t.pin).concat(P.tabs.filter(t=>!t.pin))}
function closeTab(k){
  const i=P.tabs.findIndex(t=>t.k===k); if(i<0)return;
  P.tabs.splice(i,1);
  savePrefs();
  if(k===loc){const n=P.tabs[Math.min(i,P.tabs.length-1)];go(n?n.k:"chars")}else refresh();
}
function tabTitle(k){
  if(k.indexOf("c:")===0){const c=byId(k.slice(2));return c?(c.name||"Unnamed"):"Character"}
  return (PAGES[k]||["Page"])[0];
}
function tabsHTML(){
  return P.tabs.map(t=>{
    const sel=t.k===loc, isC=t.k.indexOf("c:")===0, ic=isC?"d20":(PAGES[t.k]||["","home"])[1];
    return `<div class="dtab" role="tab" tabindex="${sel?0:-1}" aria-selected="${sel}" draggable="true" data-tab="${esc(t.k)}">
      ${svg(ic,"sm")}<span class="dt">${esc(tabTitle(t.k))}</span>
      ${t.pin?`<span class="dpin" title="Pinned">${svg("pin","sm")}</span>`:`<button class="dx" type="button" tabindex="-1" data-close="${esc(t.k)}" aria-label="Close ${esc(tabTitle(t.k))}">${svg("x","sm")}</button>`}</div>`;
  }).join("")+(P.tabs.length?`<button class="dbtn icon dtabadd" type="button" data-d="newtab" title="Open another character (Ctrl+K)" aria-label="Open another character">${svg("plus","sm")}</button>`:"");
}

/* ---------- sync chip ---------- */
function syncInfo(){
  const c=A.cloud();
  if(!c.on)return {t:"Local only",k:"",tip:"Characters are saved on this device only. Open Import/Sync to link your other devices."};
  if(!c.online)return {t:"Offline",k:"warn",tip:"No connection. Changes sync when you are back online."};
  if(c.busy)return {t:"Syncing...",k:"busy",tip:"Syncing with your other devices."};
  if(c.err)return {t:"Sync problem",k:"bad",tip:c.err};
  return {t:c.last?"Synced "+ago(c.last):"Sync on",k:"ok",tip:"Encrypted sync is on. Click to open sync settings."};
}

/* ---------- inspector ---------- */
let selId=null, delConfirm="";
function sheetChar(){return loc.indexOf("c:")===0?byId(loc.slice(2)):null}
function previewHTML(c){
  const pct=A.hpPct(c), camp=c.campaign?A.campName(c.campaign):"None";
  let speed="";try{speed=A.speedOf?A.speedOf(c):""}catch(e){}
  const rows=[["System",A.sys(c)],["Campaign",camp],["Level",A.num(c.level,1)],["Hit points",`${A.num(c.hp)} / ${A.num(c.hpMax)}`],[A.isDh(c)?"Evasion":"Armor class",acText(c)]];
  if(speed)rows.push(["Speed",String(speed)]);
  if(c.updated)rows.push(["Last edited",ago(c.updated)]);
  const sheet=sheetChar()&&sheetChar().id===c.id;
  return `<div class="dihero"><span class="dart" style="${esc(avStyle(c))}">${hasImg(c)?"":esc(ini(c))}</span>
    <div><h3>${esc(c.name||"Unnamed")}</h3><p>${esc(subline(c))}</p></div></div>
    <span class="hpbar${pct<34?" low":""}" aria-hidden="true"><i style="width:${pct}%"></i></span>
    <div class="dkv">${rows.map(r=>`<div><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join("")}</div>
    <div class="dbtns dhp" role="group" aria-label="Quick hit points">${[["-5",-5],["-1",-1],["+1",1],["+5",5],["Full",1e6]].map(x=>`<button class="btn sm" type="button" data-d="hp:${esc(c.id)}:${x[1]}">${x[0]}</button>`).join("")}</div>
    ${delConfirm===c.id?`<p class="dhint"><b>Delete ${esc(c.name||"this character")}?</b> It is removed from this device${A.cloud().on?" and from your synced devices":""}. Export it first if you want a copy.</p>
      <div class="dbtns"><button class="btn danger" type="button" data-d="delgo:${esc(c.id)}">Delete</button><button class="btn" type="button" data-d="delno">Keep</button></div>`
    :`<div class="dbtns">${sheet?"":`<button class="btn pri" type="button" data-d="open:${esc(c.id)}">Open sheet</button>`}
      <button class="btn" type="button" data-d="fav:${esc(c.id)}">${isFav(c.id)?"Unfavorite":"Favorite"}</button>
      <button class="btn" type="button" data-d="dup:${esc(c.id)}">Duplicate</button>
      <button class="btn" type="button" data-d="exp:${esc(c.id)}">Export file</button>
      <button class="btn danger" type="button" data-d="del:${esc(c.id)}">Delete</button></div>`}`;
}
function inspHTML(){
  const sc=sheetChar();
  if(sc)return previewHTML(sc);
  if(loc==="chars"||loc==="dash"){
    const c=byId(selId);
    if(c)return previewHTML(c);
    const n=chars().length;
    return `<p class="dhint">${n?"Select a character to preview it here. Double-click or press Enter to open the sheet.":"No characters yet. Use New character, or bring one in from Import/Sync."}</p>
      ${n?`<div class="dkv">${["D&D 5.5e","D&D 5e","PF2e","Daggerheart"].map(s=>[s,chars().filter(c=>A.sys(c)===s).length]).filter(r=>r[1]).map(r=>`<div><span>${esc(r[0])}</span><b>${r[1]}</b></div>`).join("")}</div>`:""}`;
  }
  if(loc==="lib"){
    const n=A.libCounts();
    return `<p class="dhint">Your own classes, spells, items, rules text and imported books. Everything here is available to your characters in the creator and on their sheets.</p>
      <div class="dkv">${[["Classes",n.classes],["Spells",n.spells],["Items",n.items],["Rules text",n.text],["Books",n.books]].map(r=>`<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join("")}</div>`;
  }
  if(loc==="sync"){
    const s=syncInfo();
    return `<p class="dhint">Import characters from Roll20, D&amp;D Beyond or a saved file, back up everything, and sync between your devices with end-to-end encryption.</p>
      <div class="dkv"><div><span>Sync</span><b>${esc(s.t)}</b></div></div>`;
  }
  if(loc==="set"){
    return `<p class="dhint">Themes, text size, updates, shortcuts and storage. Layout choices (sidebar, inspector, density) are in the Layout menu on the top bar.</p>
      <div class="dkv"><div><span>App version</span><b>${esc(String(A.APPV))}</b></div><div><span>Theme</span><b>${esc((A.skins().find(s=>s.id===A.TH.skin)||{name:"Custom"}).name)}</b></div></div>`;
  }
  return "";
}
function inspTitle(){
  if(sheetChar()||byId(selId)&&(loc==="chars"||loc==="dash"))return "Character";
  return loc==="lib"?"Library":loc==="sync"?"Import and sync":loc==="set"?"Settings":"Details";
}

/* ---------- chrome ---------- */
let built=false;
function build(){
  if(built)return; built=true;
  body.classList.add("desk");
  const mk=(tag,id,html,attrs)=>{const e=document.createElement(tag);e.id=id;if(attrs)for(const k in attrs)e.setAttribute(k,attrs[k]);e.innerHTML=html||"";body.appendChild(e);return e};
  mk("header","dtop","","");
  mk("nav","dnav","",{"aria-label":"Navigation"});
  mk("div","dsplit","",{"aria-hidden":"true"});
  mk("div","dtabs","",{role:"tablist","aria-label":"Open workspaces"});
  mk("aside","dinsp","",{"aria-label":"Details"});
  mk("footer","dstat","");
  mk("div","dtoast","",{role:"status",hidden:""});
  const pal=mk("div","dpal",`<div class="dpbox" role="dialog" aria-modal="true" aria-label="Search and commands"><label class="dpin">${svg("search")}<input id="dpq" type="text" autocomplete="off" spellcheck="false" placeholder="Search characters, pages, library and commands" aria-label="Search"><span class="dkbd">Esc</span></label><div class="dplist" id="dpl" role="listbox"></div></div>`,{hidden:""});
  const mn=mk("div","dmenu","",{role:"menu",hidden:""}); mn.className="dmenu";
  root.classList.toggle("sb-rail",P.sb==="rail");
  root.classList.toggle("insp-off",!P.insp);
  root.classList.toggle("dens-compact",P.dens==="compact");
  root.style.setProperty("--sbw-user",P.sbw+"px");
  applySbw();
}
function applySbw(){if(P.sb!=="rail")body.style.setProperty("--sbw",Math.max(180,Math.min(320,P.sbw))+"px");else body.style.removeProperty("--sbw")}

function hex(c){c=String(c||"").trim();const m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);if(!m)return "";let h=m[1];if(h.length===3)h=h.replace(/./g,x=>x+x);return "#"+h.toLowerCase()}
let tbKey="";
function titleBar(){
  if(!window.ledgerDesktop||!window.ledgerDesktop.setTitleBar)return;
  const cs=getComputedStyle(body), c=hex(cs.getPropertyValue("--bg2")), s=hex(cs.getPropertyValue("--ink"));
  if(!c||!s||c+s===tbKey)return; tbKey=c+s;
  try{window.ledgerDesktop.setTitleBar({color:c,symbolColor:s,height:48})}catch(e){}
}
function renderTop(){
  const sy=syncInfo(), canB=hi>0, canF=hi<hist.length-1;
  put($("#dtop"),`<span class="dbrand">${svg("d20")}<span>Ledger</span></span>
    <button class="dbtn icon" type="button" data-d="back" ${canB?"":"disabled"} title="Back (Alt+Left)" aria-label="Back">${svg("back")}</button>
    <button class="dbtn icon" type="button" data-d="fwd" ${canF?"":"disabled"} title="Forward (Alt+Right)" aria-label="Forward">${svg("fwd")}</button>
    <button class="dsearch" type="button" data-d="pal" aria-label="Search and commands">${svg("search","sm")}<span>Search characters, library, commands</span><span class="dkbd">Ctrl K</span></button>
    <span class="dspace"></span>
    <button class="dbtn" type="button" data-d="m-theme" aria-haspopup="menu" title="Theme">${svg("palette")}<span>Theme</span></button>
    <button class="dbtn" type="button" data-d="m-layout" aria-haspopup="menu" title="Layout and density">${svg("layout")}<span>Layout</span></button>
    <button class="dsync" type="button" data-d="sync" title="${esc(sy.tip)}"><i class="ddot ${sy.k}"></i><span>${esc(sy.t)}</span></button>
    <button class="dbtn icon" type="button" data-d="set" title="Settings (S)" aria-label="Settings">${svg("gear")}</button>`);
}
function navItem(k,label,ic,extra){
  const on=loc===k;
  return `<button class="dn" type="button" data-d="go:${k}" ${on?'aria-current="page"':""} title="${esc(label)}">${svg(ic)}<span>${esc(label)}</span>${extra||""}</button>`;
}
function renderNav(){
  const cs=A.S.campaigns||[], f=P.favs.map(byId).filter(Boolean), r=P.recents.map(byId).filter(Boolean).filter(c=>!isFav(c.id)).slice(0,6);
  const row=c=>`<button class="dc" type="button" data-d="open:${esc(c.id)}" data-cid="${esc(c.id)}" ${loc==="c:"+c.id?'aria-current="true"':""} title="${esc(c.name||"Unnamed")}">${av(c)}<span class="dtx"><b>${esc(c.name||"Unnamed")}</b><small>${esc(subline(c))}</small></span></button>`;
  const camp=cs.length?`<div class="dgl"><span>Campaigns</span></div>`+cs.map(k=>`<button class="dn" type="button" data-d="camp:${esc(k.id)}" title="${esc(k.name)}">${svg("book")}<span>${esc(k.name)}</span><span class="dcount">${chars().filter(c=>c.campaign===k.id).length}</span></button>`).join(""):"";
  put($("#dnav"),`<div class="dscroll">
    ${navItem("dash","Dashboard","home")}${navItem("chars","Characters","users",`<span class="dcount">${chars().length}</span>`)}${navItem("lib","Library","book")}${navItem("sync","Import/Sync","swap")}${navItem("set","Settings","gear")}
    ${camp}
    ${f.length?`<div class="dgl"><span>Favorites</span></div>${f.map(row).join("")}`:""}
    ${r.length?`<div class="dgl"><span>Recent</span></div>${r.map(row).join("")}`:""}
  </div>
  <div class="dfoot"><button class="dbtn icon" type="button" data-d="sbtoggle" title="${P.sb==="rail"?"Expand":"Collapse"} sidebar (Ctrl+B)" aria-label="${P.sb==="rail"?"Expand":"Collapse"} sidebar">${svg("side")}</button></div>`);
}
function renderInsp(){
  if(!P.insp)return;
  put($("#dinsp"),`<div class="dih"><span>${esc(inspTitle())}</span><button class="dbtn icon" type="button" data-d="insptoggle" title="Hide inspector (Ctrl+.)" aria-label="Hide inspector">${svg("x","sm")}</button></div><div class="dib">${inspHTML()}</div>`);
}
function renderStat(){
  const sc=sheetChar(), st=($("#status")||{}).textContent||"";
  const n=chars().length;
  put($("#dstat"),`<button type="button" data-d="sync" title="Storage and sync"><i class="ddot ${syncInfo().k}"></i>${esc(st||"Saved on this device")}</button>
    <span class="dsep"></span><span style="padding:0 8px">${n} character${n===1?"":"s"}</span>
    ${sc?`<span class="dsep"></span><span style="padding:0 8px">${esc(sc.name||"Unnamed")} · ${esc(A.sys(sc))}</span>`:""}
    <span class="sp"></span>
    <button type="button" data-d="pal">Ctrl K Search</button><span class="dsep"></span>
    <button type="button" data-d="upd" title="Check for updates">Version ${esc(String(A.APPV))}</button>`);
}
let lastTabSeen="";
const put=(el,h)=>{if(el&&el._h!==h){el._h=h;el.innerHTML=h}};
let rq=0;
function refresh(now){
  if(!built)return;
  if(now){draw();return}
  if(rq)return; rq=requestAnimationFrame(()=>{rq=0;draw()});
}
function draw(){
  rq=0;
  if(!built)return;
  const keep=document.activeElement&&document.activeElement.closest&&document.activeElement.closest("#dtabs")?1:0;
  put($("#dtabs"),tabsHTML());
  renderTop();renderNav();renderInsp();renderStat();
  const wrap=$(".wrap"); if(wrap)wrap.dataset.loc=loc;
  body.dataset.view=loc;
  body.classList.toggle("notabs",!P.tabs.length);
  {const sc=sheetChar();document.title=(sc?(sc.name||"Unnamed")+" \u00b7 ":(PAGES[loc]?PAGES[loc][0]+" \u00b7 ":""))+"Character Ledger"}
  titleBar();
  {const ptr=$('.dtab[aria-selected="true"]'); if(ptr&&!keep&&ptr.dataset.tab!==lastTabSeen){lastTabSeen=ptr.dataset.tab;ptr.scrollIntoView({block:"nearest",inline:"nearest"})}}
}

/* ---------- menus ---------- */
let menuRet=null;
function closeMenu(){const m=$("#dmenu");if(m&&!m.hidden){m.hidden=true;m.innerHTML="";if(menuRet&&menuRet.isConnected)try{menuRet.focus()}catch(e){}}menuRet=null}
function openMenu(x,y,items,anchor){
  const m=$("#dmenu"); if(!m)return;
  menuRet=anchor||null;
  m.innerHTML=items.map((it,i)=>it.sep?'<div class="dmsep"></div>':it.label?`<div class="dml">${esc(it.label)}</div>`:`<button class="dmi${it.bad?" bad":""}" type="button" role="${it.chk!=null?"menuitemradio":"menuitem"}" ${it.chk!=null?`aria-checked="${!!it.chk}"`:""} data-mi="${i}">${esc(it.t)}${it.hint?`<small>${esc(it.hint)}</small>`:""}</button>`).join("");
  m.hidden=false; m._items=items;
  const w=m.offsetWidth,h=m.offsetHeight;
  m.style.left=Math.max(8,Math.min(x,innerWidth-w-8))+"px";
  m.style.top=Math.max(8,Math.min(y,innerHeight-h-8))+"px";
  const f=$(".dmi",m); if(f)f.focus();
}
function menuAt(btn,items){const r=btn.getBoundingClientRect();openMenu(r.left,r.bottom+6,items,btn)}
function themeItems(){
  const cur=A.TH.skin;
  return [{label:"Theme"}].concat(A.skins().map(s=>({t:s.name,chk:s.id===cur,fn:()=>{A.setSkin(s.id);refresh()}})),[{sep:1},{t:"More theme options...",fn:()=>A.openTheme()}]);
}
function setPreset(sb,insp,dens){P.sb=sb;P.insp=insp;P.dens=dens;applyLayout();savePrefs()}
function applyLayout(){
  root.classList.toggle("sb-rail",P.sb==="rail");
  root.classList.toggle("insp-off",!P.insp);
  root.classList.toggle("dens-compact",P.dens==="compact");
  applySbw(); refresh(true);
}
function layoutItems(){
  return [{label:"Presets"},
    {t:"Standard",hint:"Sidebar and inspector",fn:()=>setPreset("full",true,"comfortable")},
    {t:"Focus",hint:"Icon rail, no inspector",fn:()=>setPreset("rail",false,"comfortable")},
    {t:"Compact",hint:"Tighter spacing",fn:()=>setPreset("full",true,"compact")},
    {sep:1},{label:"Panels"},
    {t:"Sidebar",chk:P.sb!=="rail",hint:"Ctrl+B",fn:toggleSb},
    {t:"Inspector",chk:P.insp,hint:"Ctrl+.",fn:toggleInsp},
    {sep:1},{label:"Density"},
    {t:"Comfortable",chk:P.dens!=="compact",fn:()=>{P.dens="comfortable";applyLayout();savePrefs()}},
    {t:"Compact",chk:P.dens==="compact",fn:()=>{P.dens="compact";applyLayout();savePrefs()}},
    {sep:1},{label:"Character view"},
    {t:"Cards",chk:P.view!=="list",fn:()=>setView("grid")},
    {t:"List",chk:P.view==="list",fn:()=>setView("list")}];
}
function toggleSb(){P.sb=P.sb==="rail"?"full":"rail";applyLayout();savePrefs()}
function toggleInsp(){P.insp=!P.insp;applyLayout();savePrefs()}
function setView(v){P.view=v;savePrefs();if(loc==="chars")A.render()}
function charMenu(c){
  return [{t:"Open",fn:()=>go("c:"+c.id)},
    {t:isFav(c.id)?"Remove from favorites":"Add to favorites",fn:()=>toggleFav(c.id)},
    {t:"Duplicate",fn:()=>dup(c.id)},{t:"Export as file",fn:()=>exportChar(c.id)},{sep:1},
    {t:"Delete...",bad:1,fn:()=>{selId=c.id;delConfirm=c.id;P.insp=true;applyLayout();refresh(true)}}];
}
function tabMenu(k){
  const t=P.tabs.find(x=>x.k===k); if(!t)return [];
  return [{t:t.pin?"Unpin tab":"Pin tab",fn:()=>{t.pin=!t.pin;sortTabs();savePrefs();refresh(true)}},
    {t:"Close tab",fn:()=>closeTab(k)},
    {t:"Close other tabs",fn:()=>{P.tabs=P.tabs.filter(x=>x.k===k||x.pin);savePrefs();if(!P.tabs.some(x=>x.k===loc))go(k);else refresh(true)}}];
}
function dup(id){const n=A.duplicate(id);if(n){selId=n;toast("Duplicated");settle(true)}}
function exportChar(id){try{A.exportChar(id);toast("Saved a file for this character")}catch(e){toast("Could not export this character")}}
function delChar(id){
  const c=byId(id); if(!c)return;
  P.favs=P.favs.filter(x=>x!==id);P.recents=P.recents.filter(x=>x!==id);P.tabs=P.tabs.filter(t=>t.k!=="c:"+id);
  const wasHere=loc==="c:"+id; delConfirm=""; if(selId===id)selId=null;
  A.remove(id); savePrefs();
  loc="";settle(true); if(wasHere)go("chars",true);
  toast((c.name||"Character")+" deleted");
}

/* ---------- search palette ---------- */
let palItems=[], palSel=0;
function paletteSource(q){
  const out=[], push=(g,t,s,ic,fn)=>out.push({g,t,s:s||"",ic,fn});
  const acts=[
    ["Go to Dashboard","",()=>go("dash"),"home"],["Go to Characters","",()=>go("chars"),"users"],["Open Library","L",()=>go("lib"),"book"],
    ["Import / Sync","I",()=>go("sync"),"swap"],["Open Settings","S",()=>go("set"),"gear"],
    ["New character","N",()=>{go("chars");A.newChar()},"plus"],
    ["Change theme","",()=>{closePal();const b=$('[data-d="m-theme"]');if(b)menuAt(b,themeItems())},"palette"],
    ["Toggle sidebar","Ctrl+B",toggleSb,"side"],["Toggle inspector","Ctrl+.",toggleInsp,"panel"],
    ["Layout: Standard","",()=>setPreset("full",true,"comfortable"),"layout"],["Layout: Focus","",()=>setPreset("rail",false,"comfortable"),"layout"],["Layout: Compact","",()=>setPreset("full",true,"compact"),"layout"],
    ["Characters as cards","",()=>setView("grid"),"grid"],["Characters as list","",()=>setView("list"),"list"],
    ["Check for updates","",()=>A.checkUpdates(),"refresh"],["Sync now","",()=>{A.cloudNow();toast("Syncing...")},"cloud"]
  ];
  const sc=sheetChar(); if(sc)acts.push(["Export this character as a file","",()=>exportChar(sc.id),"down"],["Duplicate this character","",()=>dup(sc.id),"copy"]);
  const lq=q.toLowerCase();
  const score=s=>{s=String(s).toLowerCase();if(!lq)return 1;const i=s.indexOf(lq);if(i===0)return 4;if(i>0)return 3;let j=0;for(const ch of s){if(ch===lq[j])j++;if(j===lq.length)return 1}return 0};
  const chs=chars().map(c=>({c,sc:Math.max(score(c.name||""),score(subline(c))*.8)})).filter(x=>x.sc>0).sort((a,b)=>b.sc-a.sc||(b.c.updated||0)-(a.c.updated||0));
  chs.slice(0,lq?8:6).forEach(x=>push("Characters",x.c.name||"Unnamed",subline(x.c),"d20",()=>go("c:"+x.c.id)));
  const as=acts.map(a=>({a,sc:score(a[0])})).filter(x=>x.sc>0).sort((a,b)=>b.sc-a.sc);
  as.slice(0,lq?8:9).forEach(x=>push("Pages and commands",x.a[0],x.a[1],x.a[3],x.a[2]));
  if(lq){
    (A.S.campaigns||[]).filter(k=>score(k.name)>0).slice(0,3).forEach(k=>push("Campaigns",k.name,"",  "book",()=>{go("chars");A.filter(k.id)}));
    let n=0; for(const e of A.libEntries()){if(n>=8)break;if(score(e.name)>0){push("Library",e.name,e.kind,"book",()=>go("lib"));n++}}
  }
  return out;
}
function palRender(){
  const q=$("#dpq").value.trim(); palItems=paletteSource(q); palSel=Math.min(palSel,Math.max(0,palItems.length-1));
  let h="",g="";
  palItems.forEach((it,i)=>{if(it.g!==g){g=it.g;h+=`<div class="dpg">${esc(g)}</div>`}
    h+=`<button class="dpi" type="button" role="option" id="dpo${i}" aria-selected="${i===palSel}" data-pi="${i}">${svg(it.ic,"sm")}<span>${esc(it.t)}</span>${it.s?`<small>${esc(it.s)}</small>`:""}</button>`});
  $("#dpl").innerHTML=h||`<div class="dpe">Nothing matches "${esc(q)}".</div>`;
  const s=$("#dpo"+palSel); if(s)s.scrollIntoView({block:"nearest"});
}
function openPal(){const p=$("#dpal");if(!p)return;closeMenu();p.hidden=false;const i=$("#dpq");i.value="";palSel=0;palRender();i.focus()}
function closePal(){const p=$("#dpal");if(p&&!p.hidden){p.hidden=true}}
function palRun(i){const it=palItems[i];if(!it)return;closePal();setTimeout(()=>it.fn(),0)}

/* ---------- dashboard ---------- */
function relList(list,showWhen){
  return list.map(c=>`<button class="drow" type="button" data-d="open:${esc(c.id)}">${av(c)}<span class="dtx"><b>${esc(c.name||"Unnamed")}</b><small>${esc(subline(c))}</small></span>${showWhen?`<span class="when">${esc(ago(c.updated))}</span>`:`<span class="when">HP ${A.num(c.hp)}/${A.num(c.hpMax)}</span>`}</button>`).join("");
}
function recentChars(){
  const seen=new Set(), out=[];
  P.recents.map(byId).filter(Boolean).forEach(c=>{if(!seen.has(c.id)){seen.add(c.id);out.push(c)}});
  chars().slice().sort((a,b)=>(b.updated||0)-(a.updated||0)).forEach(c=>{if(!seen.has(c.id)){seen.add(c.id);out.push(c)}});
  return out;
}
const MODS={
  hero:{w:12,t:"",h(){
    const c=recentChars()[0];
    if(!c)return `<div class="dhero"><div class="dbanner"></div><div class="dhi"><div><div class="dlabel">Welcome</div><h2>Your table, in one place</h2><p class="dsub">Create a character, or bring one in from Roll20, D&amp;D Beyond or a saved file.</p>
      <div class="dhbtns"><button class="btn pri" type="button" data-d="new">New character</button><button class="btn" type="button" data-d="sync">Import</button></div></div></div></div>`;
    const pct=A.hpPct(c), img=A.portrait(c.id);
    return `<div class="dhero"><div class="dbanner" ${img?`style="--art:url('${img}')"`:""}></div><div class="dhi">
      <div class="dportrait" style="${esc(avStyle(c))}">${img?"":esc(ini(c))}</div>
      <div style="flex:1;min-width:0"><div class="dlabel">Continue playing</div><h2>${esc(c.name||"Unnamed")}</h2><p class="dsub">${esc(subline(c))}${c.campaign?" · "+esc(A.campName(c.campaign)):""}</p>
      <div class="dstats"><div class="dst"><span>Hit points</span><b>${A.num(c.hp)} / ${A.num(c.hpMax)}</b><span class="hpbar${pct<34?" low":""}" style="margin-top:8px"><i style="width:${pct}%"></i></span></div>
      <div class="dst"><span>${A.isDh(c)?"Evasion":"Armor class"}</span><b>${esc(acText(c))}</b></div><div class="dst"><span>Level</span><b>${A.num(c.level,1)}</b></div><div class="dst"><span>Edited</span><b style="font-size:17px">${esc(ago(c.updated)||"–")}</b></div></div>
      <div class="dhbtns"><button class="btn pri" type="button" data-d="open:${esc(c.id)}">Open sheet</button>${[["-5",-5],["-1",-1],["+1",1],["+5",5]].map(x=>`<button class="btn" type="button" data-d="hp:${esc(c.id)}:${x[1]}" aria-label="${x[1]<0?"Damage":"Heal"} ${Math.abs(x[1])}">HP ${x[0]}</button>`).join("")}<button class="btn" type="button" data-d="selchars:${esc(c.id)}">Show in Characters</button></div></div></div></div>`;
  }},
  recent:{w:8,t:"Recent characters",h(){
    const l=recentChars().slice(0,6);
    return l.length?relList(l,true):`<p class="dempty">Characters you open will show up here.</p>`;
  }},
  sync:{w:4,t:"Sync",h(){
    const s=syncInfo(), c=A.cloud();
    return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px"><i class="ddot ${s.k}"></i><b style="font-size:15px">${esc(s.t)}</b></div>
      <p class="dempty" style="padding:0 0 12px">${c.on?"Your characters, campaigns and library are encrypted on this device before they are sent.":"Characters are saved on this device. Link your devices to keep them in step, end-to-end encrypted."}</p>
      <div class="dbtns">${c.on?`<button class="btn" type="button" data-d="syncnow">Sync now</button>`:""}<button class="btn${c.on?"":" pri"}" type="button" data-d="sync">${c.on?"Sync settings":"Set up sync"}</button></div>`;
  }},
  actions:{w:12,t:"Quick actions",h(){
    return `<div class="dtools">
      <button class="dtool" type="button" data-d="new">${svg("plus")}New character<small>Guided creator, random, or blank</small></button>
      <button class="dtool" type="button" data-d="sync">${svg("swap")}Import / Sync<small>Roll20, D&amp;D Beyond, files</small></button>
      <button class="dtool" type="button" data-d="go:lib">${svg("book")}Library<small>Classes, spells, items, books</small></button>
      <button class="dtool" type="button" data-d="theme">${svg("palette")}Themes<small>Colors and look</small></button>
      <button class="dtool" type="button" data-d="pal">${svg("search")}Search<small>Ctrl+K for anything</small></button></div>`;
  }},
  campaigns:{w:4,t:"Campaigns",h(){
    const cs=A.S.campaigns||[], un=chars().filter(c=>!c.campaign).length;
    const row=(id,n,k)=>`<button class="drow" type="button" data-d="camp:${esc(id)}"><span class="dtx"><b>${esc(n)}</b></span><span class="when">${k} character${k===1?"":"s"}</span></button>`;
    if(!cs.length)return `<p class="dempty">No campaigns yet. Group characters by campaign from the Characters page.</p>`;
    return cs.map(k=>row(k.id,k.name,chars().filter(c=>c.campaign===k.id).length)).join("")+(un?row("none","Unassigned",un):"");
  }},
  favs:{w:4,t:"Favorites",h(){
    const f=P.favs.map(byId).filter(Boolean);
    return f.length?relList(f,false):`<p class="dempty">Star a character from its menu or the inspector to pin it here and in the sidebar.</p>`;
  }},
  library:{w:4,t:"Library",h(){
    const n=A.libCounts();
    return `<div class="dnums">${[["Classes",n.classes],["Spells",n.spells],["Items",n.items],["Rules text",n.text],["Books",n.books]].map(r=>`<div class="dnum"><b>${r[1]}</b><span>${r[0]}</span></div>`).join("")}</div>
      <div class="dbtns" style="margin-top:12px"><button class="btn" type="button" data-d="go:lib">Open Library</button></div>`;
  }}
};
function dashHTML(){
  const ed=P.dashEdit, n=chars().length;
  const mods=P.mods.filter(m=>ed||P.hide.indexOf(m)<0);
  const mod=(m,i)=>{
    const d=MODS[m], hid=P.hide.indexOf(m)>=0;
    const head=m==="hero"&&!ed?"":`<div class="dmh"><span>${esc(d.t||"Continue")}</span><span class="sp"></span>
      <span class="dcust"><button class="dbtn icon" type="button" data-d="up:${m}" aria-label="Move up">${svg("up","sm")}</button><button class="dbtn icon" type="button" data-d="down:${m}" aria-label="Move down">${svg("dn","sm")}</button><button class="dbtn" type="button" data-d="hide:${m}">${hid?"Show":"Hide"}</button></span></div>`;
    const inner=d.h();
    if(m==="hero"&&!ed)return `<section class="dmod w12 dhero-wrap" style="padding:0;border:0;background:none">${inner}</section>`;
    return `<section class="dmod w${d.w}${hid?" dim":""}" aria-label="${esc(d.t||"Continue")}">${head}${m==="hero"?`<div class="dmod" style="padding:0;border:0">${inner}</div>`:inner}</section>`;
  };
  return `<div class="dd${ed?" dedit":""}"><div class="ddh"><div><h1>Dashboard</h1><p>${n?`${n} character${n===1?"":"s"} · ${new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}`:"Welcome to Character Ledger"}</p></div><span class="sp"></span>
    ${ed?`<button class="btn" type="button" data-d="resetmods">Reset layout</button>`:""}<button class="btn${ed?" pri":""}" type="button" data-d="cust">${ed?"Done":"Customize"}</button></div>
    <div class="dgrid">${mods.map(mod).join("")}</div></div>`;
}

/* ---------- character library toolbar ---------- */
function arrange(list){
  let l=list.slice();
  if(P.sys!=="all")l=l.filter(c=>A.sys(c)===P.sys);
  if(P.fav)l=l.filter(c=>isFav(c.id));
  const cmp={name:(a,b)=>String(a.name||"").localeCompare(String(b.name||"")),
    recent:(a,b)=>(b.updated||0)-(a.updated||0),
    level:(a,b)=>A.num(b.level,1)-A.num(a.level,1)||String(a.name||"").localeCompare(String(b.name||"")),
    system:(a,b)=>A.sys(a).localeCompare(A.sys(b))||String(a.name||"").localeCompare(String(b.name||""))}[P.sort]||((a,b)=>0);
  return l.sort(cmp);
}
function toolbarHTML(count){
  const opt=(v,t,cur)=>`<option value="${v}"${cur===v?" selected":""}>${t}</option>`;
  return `<div class="dtb"><div class="dtr"><h1>Characters</h1><span class="dspace"></span>
    ${P.view==="list"?"":`<input id="dcw" type="range" min="190" max="340" step="10" value="${P.cw}" aria-label="Card size" style="width:90px;accent-color:var(--accent)">`}
    <div class="dseg" role="group" aria-label="View"><button type="button" data-d="v:grid" aria-pressed="${P.view!=="list"}" aria-label="Cards" title="Cards">${svg("grid","sm")}</button><button type="button" data-d="v:list" aria-pressed="${P.view==="list"}" aria-label="List" title="List">${svg("list","sm")}</button></div>
    <button class="btn" type="button" data-d="sync">Import</button><button class="btn pri" type="button" data-d="new">New character</button></div>
    <div class="dtr"><label class="dsrch">${svg("search","sm")}<input id="dq" type="search" placeholder="Search characters" value="${esc(P.q)}" aria-label="Search characters"></label>
    <select id="dsys" aria-label="Filter by game system">${opt("all","All systems",P.sys)}${opt("D&D 5.5e","D&D 5.5e",P.sys)}${opt("D&D 5e","D&D 5e",P.sys)}${opt("PF2e","Pathfinder 2e",P.sys)}${opt("Daggerheart","Daggerheart",P.sys)}</select>
    <select id="dsort" aria-label="Sort characters">${opt("name","Sort: Name",P.sort)}${opt("recent","Sort: Recently edited",P.sort)}${opt("level","Sort: Level",P.sort)}${opt("system","Sort: Game system",P.sort)}</select>
    <button class="dbtn" type="button" data-d="favf" aria-pressed="${P.fav}">${svg("star","sm")}Favorites</button></div></div>`;
}
function applyFilter(){
  const q=P.q.trim().toLowerCase();
  const cards=$$("#app .cards .card"); if(!cards.length)return;
  let n=0;
  cards.forEach(c=>{const hit=!q||String(c.dataset.q||"").indexOf(q)>=0;c.hidden=!hit;if(hit)n++});
  const sh=$("#app .sec-h"); if(sh){if(!sh.dataset.base)sh.dataset.base=sh.textContent.replace(/\s*·\s*\d+$/,"");sh.textContent=sh.dataset.base+" · "+n}
  const cw=$("#app .cards"); if(cw)cw.style.setProperty("--cw",P.cw+"px");
}
function markSel(){$$("#app .cards .card").forEach(c=>{if(c.dataset.cid===selId)c.setAttribute("data-sel","1");else c.removeAttribute("data-sel")})}

/* ---------- shell interface used by the app ---------- */
window.LedgerShell={
  on:()=>built&&mq.matches,
  dash:dashHTML,
  afterDash(){},
  arrange,
  cardAttrs:c=>` data-cid="${esc(c.id)}"${selId===c.id?' data-sel="1"':""}`,
  isFav,
  toolbar:toolbarHTML,
  prefs:P
};

/* ---------- events ---------- */
function act(d,el,ev){
  const [k,v]=[d.split(":")[0],d.slice(d.indexOf(":")+1)];
  switch(k){
    case "go":go(v);break;
    case "open":go("c:"+v);break;
    case "new":go("chars");A.newChar();break;
    case "sync":go("sync");break;
    case "set":go("set");break;
    case "theme":A.openTheme();break;
    case "pal":openPal();break;
    case "newtab":openPal();break;
    case "back":nav(-1);break;
    case "fwd":nav(1);break;
    case "m-theme":menuAt(el,themeItems());break;
    case "m-layout":menuAt(el,layoutItems());break;
    case "sbtoggle":toggleSb();break;
    case "insptoggle":toggleInsp();break;
    case "upd":A.checkUpdates();break;
    case "syncnow":A.cloudNow();toast("Syncing...");break;
    case "camp":go("chars");A.filter(v);break;
    case "selchars":selId=v;go("chars");break;
    case "fav":toggleFav(v);break;
    case "hp":{const i=v.lastIndexOf(":");A.hp(v.slice(0,i),+v.slice(i+1));break}
    case "dup":dup(v);break;
    case "exp":exportChar(v);break;
    case "del":delConfirm=v;refresh(true);break;
    case "delno":delConfirm="";refresh(true);break;
    case "delgo":delChar(v);break;
    case "favf":P.fav=!P.fav;savePrefs();A.render();break;
    case "v":setView(v);break;
    case "cust":P.dashEdit=!P.dashEdit;A.dash();break;
    case "resetmods":P.mods=DEFMODS.slice();P.hide=[];savePrefs();A.dash();break;
    case "up":case "down":{const i=P.mods.indexOf(v),j=i+(k==="up"?-1:1);if(i>=0&&j>=0&&j<P.mods.length){P.mods.splice(j,0,P.mods.splice(i,1)[0]);savePrefs();A.dash()}break}
    case "hide":{const i=P.hide.indexOf(v);if(i>=0)P.hide.splice(i,1);else P.hide.push(v);savePrefs();A.dash();break}
  }
}
document.addEventListener("click",e=>{
  if(!built)return;
  const t=e.target;
  const mi=t.closest&&t.closest("#dmenu .dmi");
  if(mi){const m=$("#dmenu"),it=m._items&&m._items[+mi.dataset.mi];closeMenu();if(it&&it.fn)it.fn();return}
  if(!(t.closest&&t.closest("#dmenu")))closeMenu();
  const pi=t.closest&&t.closest("#dpl [data-pi]"); if(pi){palRun(+pi.dataset.pi);return}
  if(t.id==="dpal"){closePal();return}
  const cl=t.closest&&t.closest("[data-close]"); if(cl){e.stopPropagation();closeTab(cl.dataset.close);return}
  const tab=t.closest&&t.closest(".dtab"); if(tab){go(tab.dataset.tab);return}
  const d=t.closest&&t.closest("[data-d]");
  if(d&&(d.closest("#dtop,#dnav,#dinsp,#dstat,#dtabs,#app")||d.closest("#dpal"))){e.preventDefault();e.stopPropagation();act(d.dataset.d,d,e);return}
  /* cards: one click selects, double-click or Enter opens */
  const card=t.closest&&t.closest("#app .cards .card");
  if(card&&mq.matches){
    e.stopImmediatePropagation();e.preventDefault();
    const id=card.dataset.cid||card.dataset.id;
    if(e.detail===0){go("c:"+id);return}
    selId=id;delConfirm="";markSel();refresh();
  }
},true);
document.addEventListener("dblclick",e=>{
  const card=e.target.closest&&e.target.closest("#app .cards .card");
  if(card&&built)go("c:"+(card.dataset.cid||card.dataset.id));
});
document.addEventListener("contextmenu",e=>{
  if(!built)return;
  const t=e.target, card=t.closest&&t.closest("#app .cards .card, #dnav .dc, #dinsp .dihero");
  const tab=t.closest&&t.closest(".dtab");
  if(tab){e.preventDefault();openMenu(e.clientX,e.clientY,tabMenu(tab.dataset.tab));return}
  if(card){
    const id=card.dataset.cid||card.dataset.id||selId, c=byId(id); if(!c)return;
    e.preventDefault();selId=id;delConfirm="";markSel();refresh(true);openMenu(e.clientX,e.clientY,charMenu(c));
  }
});
document.addEventListener("input",e=>{
  if(!built)return;
  const t=e.target;
  if(t.id==="dpq"){palSel=0;palRender()}
  else if(t.id==="dq"){P.q=t.value;applyFilter()}
  else if(t.id==="dcw"){P.cw=+t.value;const c=$("#app .cards");if(c)c.style.setProperty("--cw",P.cw+"px");savePrefs()}
});
document.addEventListener("change",e=>{
  const t=e.target;
  if(t.id==="dsys"){P.sys=t.value;savePrefs();A.render()}
  else if(t.id==="dsort"){P.sort=t.value;savePrefs();A.render()}
});
/* tab drag to reorder */
let dragK=null;
document.addEventListener("dragstart",e=>{const t=e.target.closest&&e.target.closest(".dtab");if(t){dragK=t.dataset.tab;t.classList.add("drag");try{e.dataTransfer.setData("text/plain",dragK);e.dataTransfer.effectAllowed="move"}catch(x){}}});
document.addEventListener("dragover",e=>{const t=e.target.closest&&e.target.closest(".dtab");if(t&&dragK){e.preventDefault();$$(".dtab.over").forEach(x=>x.classList.remove("over"));t.classList.add("over")}});
document.addEventListener("drop",e=>{
  const t=e.target.closest&&e.target.closest(".dtab"); if(!t||!dragK)return; e.preventDefault();
  const from=P.tabs.findIndex(x=>x.k===dragK), to=P.tabs.findIndex(x=>x.k===t.dataset.tab);
  if(from>=0&&to>=0&&from!==to){P.tabs.splice(to,0,P.tabs.splice(from,1)[0]);sortTabs();savePrefs()}
  dragK=null;refresh(true);
});
document.addEventListener("dragend",()=>{dragK=null;$$(".dtab.drag,.dtab.over").forEach(x=>x.classList.remove("drag","over"))});
/* drop a character file anywhere to import it */
(function(){
  const hasFiles=e=>e.dataTransfer&&[...(e.dataTransfer.types||[])].indexOf("Files")>=0;
  let hint=null;
  const off=()=>{if(hint){hint.remove();hint=null}};
  document.addEventListener("dragenter",e=>{if(!built||!hasFiles(e)||dragK)return;if(!hint){hint=document.createElement("div");hint.id="ddrop";hint.innerHTML="Drop a character file to import it";body.appendChild(hint)}});
  let dt=0;
  document.addEventListener("dragover",e=>{if(built&&hasFiles(e)){e.preventDefault();clearTimeout(dt);dt=setTimeout(off,400)}});
  document.addEventListener("drop",e=>{
    if(!built||!hasFiles(e))return; e.preventDefault(); off();
    const f=e.dataTransfer.files&&e.dataTransfer.files[0]; if(!f)return;
    go("sync");
    setTimeout(()=>{const i=$("#inFile");if(!i){toast("Open Import/Sync and choose the file there");return}
      try{const dt=new DataTransfer();dt.items.add(f);i.files=dt.files;i.dispatchEvent(new Event("change",{bubbles:true}));toast("Importing "+f.name)}catch(x){toast("Choose the file in Import/Sync instead")}},350);
  });
})();
/* sidebar resize */
(function(){
  let on=false;
  document.addEventListener("pointerdown",e=>{if(e.target.id==="dsplit"){on=true;e.target.classList.add("on");e.target.setPointerCapture(e.pointerId);e.preventDefault()}});
  document.addEventListener("pointermove",e=>{if(!on)return;P.sbw=Math.max(180,Math.min(320,Math.round(e.clientX)));applySbw()});
  document.addEventListener("pointerup",e=>{if(!on)return;on=false;const s=$("#dsplit");if(s)s.classList.remove("on");savePrefs()});
  document.addEventListener("dblclick",e=>{if(e.target.id==="dsplit"){P.sbw=236;applySbw();savePrefs()}});
})();

/* keyboard */
function overlayOpen(){return $$(".ov").some(o=>!o.hidden&&!/^(libOv|setOv|syncOv)$/.test(o.id)&&getComputedStyle(o).display!=="none")}
function typing(){const a=document.activeElement;return a&&(/INPUT|TEXTAREA|SELECT/.test(a.tagName)||a.isContentEditable)}
document.addEventListener("keydown",e=>{
  if(!built||!mq.matches)return;
  const k=e.key, ctrl=e.ctrlKey||e.metaKey;
  const pal=$("#dpal"), palOpen=pal&&!pal.hidden;
  if(ctrl&&!e.altKey&&(k==="k"||k==="K")){e.preventDefault();palOpen?closePal():openPal();return}
  if(palOpen){
    if(k==="Escape"){e.preventDefault();e.stopPropagation();closePal()}
    else if(k==="ArrowDown"){e.preventDefault();palSel=Math.min(palItems.length-1,palSel+1);palRender()}
    else if(k==="ArrowUp"){e.preventDefault();palSel=Math.max(0,palSel-1);palRender()}
    else if(k==="Enter"){e.preventDefault();palRun(palSel)}
    else if(k==="Tab"){e.preventDefault()}
    return;
  }
  const mn=$("#dmenu");
  if(mn&&!mn.hidden){
    if(k==="Escape"){e.preventDefault();e.stopPropagation();closeMenu()}
    else if(k==="ArrowDown"||k==="ArrowUp"){e.preventDefault();const it=$$(".dmi",mn),i=it.indexOf(document.activeElement);it[(i+(k==="ArrowDown"?1:-1)+it.length)%it.length].focus()}
    return;
  }
  if(ctrl&&!e.altKey&&!e.shiftKey&&(k==="b"||k==="B")){e.preventDefault();toggleSb();return}
  if(ctrl&&k==="."){e.preventDefault();toggleInsp();return}
  if(e.altKey&&k==="ArrowLeft"){e.preventDefault();nav(-1);return}
  if(e.altKey&&k==="ArrowRight"){e.preventDefault();nav(1);return}
  if(ctrl&&(k==="w"||k==="W")&&!e.shiftKey){e.preventDefault();closeTab(loc);return}
  if(ctrl&&(k==="PageDown"||k==="PageUp")){
    e.preventDefault();const i=P.tabs.findIndex(t=>t.k===loc), n=P.tabs.length;if(n>1)go(P.tabs[(i+(k==="PageDown"?1:-1)+n)%n].k);return;
  }
  if(k==="Escape"&&delConfirm){delConfirm="";refresh(true);return}
  if(loc==="chars"&&!typing()&&!overlayOpen()&&!ctrl&&!e.altKey){
    const cards=$$("#app .cards .card").filter(c=>!c.hidden);
    if(cards.length&&/^(Arrow(Left|Right|Up|Down)|Enter|Delete)$/.test(k)){
      let i=cards.findIndex(c=>c.dataset.cid===selId);
      if(k==="Delete"){if(i>=0){e.preventDefault();delConfirm=selId;P.insp=true;applyLayout()}return}
      if(k==="Enter"){if(i>=0&&document.activeElement.tagName!=="BUTTON"){e.preventDefault();go("c:"+selId)}return}
      if(document.activeElement&&/BUTTON|A/.test(document.activeElement.tagName)&&!document.activeElement.classList.contains("card"))return;
      e.preventDefault();
      const cols=cards.filter(c=>c.offsetTop===cards[0].offsetTop).length||1;
      const step=k==="ArrowLeft"?-1:k==="ArrowRight"?1:k==="ArrowUp"?-cols:cols;
      i=i<0?0:Math.max(0,Math.min(cards.length-1,i+step));
      selId=cards[i].dataset.cid;delConfirm="";markSel();cards[i].scrollIntoView({block:"nearest"});refresh();return;
    }
  }
  if(ctrl||e.altKey||e.defaultPrevented||typing()||overlayOpen())return;
  const sheet=A.ui.view==="sheet", page=!overlayLoc();
  if(k==="/"){e.preventDefault();const q=$("#dq");if(q&&loc==="chars"){q.focus();q.select()}else openPal()}
  else if(k==="n"||k==="N"){if(!sheet&&page){e.preventDefault();go("chars");A.newChar()}}
  else if(k==="h"||k==="H"){e.preventDefault();go("chars")}
  else if(k==="d"||k==="D"){e.preventDefault();go("dash")}
  else if(k==="l"||k==="L"){e.preventDefault();go("lib")}
  else if(k==="i"||k==="I"){e.preventDefault();go("sync")}
  else if(k==="s"||k==="S"){e.preventDefault();go("set")}
  else if(k==="?"){e.preventDefault();go("set");setTimeout(()=>{const x=$("#kbSec");if(x)x.scrollIntoView({block:"center"})},80)}
  else if(/^[1-5]$/.test(k)&&sheet){
    const seen=new Set(),tabs=$$('#top [data-act="tab"]').filter(x=>x.getBoundingClientRect().width>0&&!seen.has(x.dataset.tab)&&seen.add(x.dataset.tab));
    const t=tabs[+k-1]; if(t){e.preventDefault();t.click()}
  }
},true);
document.addEventListener("focusout",()=>{});
window.addEventListener("resize",()=>{closeMenu()});
window.addEventListener("blur",closeMenu);

/* keep in step with the app */
document.addEventListener("ledger:render",()=>{if(!built)return;if(!(A.ui.view==="home"&&!A.ui.dash)){}settle(false);const w=$(".wrap");if(w&&w._lastLoc!==loc){w.scrollTop=0;w._lastLoc=loc}applyFilter();markSel()});
let stT=0;document.addEventListener("ledger:state",()=>{if(!built)return;clearTimeout(stT);stT=setTimeout(refresh,350)});
new MutationObserver(rs=>{if(built&&rs.some(r=>/^(libOv|setOv|syncOv)$/.test(r.target.id)))settle(false)}).observe(document.body,{subtree:true,attributes:true,attributeFilter:["hidden"],attributeOldValue:false,childList:false});
setInterval(()=>{if(built&&!document.hidden){renderTop();renderStat()}},30000);

/* ---------- start ---------- */
function init(){
  if(built)return;
  build();
  if(!Array.isArray(P.tabs))P.tabs=[];
  sortTabs();
  const kb=$("#kbSec p");
  if(kb)kb.innerHTML="Press these when you are not typing in a box. <b>Ctrl+K</b> search anything, <b>/</b> search characters, <b>N</b> new character, <b>D</b> dashboard, <b>H</b> characters, <b>L</b> Library, <b>I</b> import and sync, <b>S</b> settings, <b>Ctrl+B</b> sidebar, <b>Ctrl+.</b> inspector, <b>Alt+Left/Right</b> back and forward, <b>Ctrl+W</b> close tab, <b>Ctrl+PageUp/PageDown</b> switch tab, <b>1</b> to <b>5</b> sheet sections, <b>?</b> this list.";
  loc="";hist=[];hi=-1;
  const start=(A.ui.view==="sheet"&&byId(A.ui.sel))?curLoc():"dash";
  if(start==="dash")A.dash();
  settle(false);
  ready();
}
function teardown(){
  if(!built)return;
  ["dtop","dnav","dsplit","dtabs","dinsp","dstat","dtoast","dpal","dmenu"].forEach(i=>{const e=$("#"+i);if(e)e.remove()});
  built=false;body.classList.remove("desk");root.classList.remove("sb-rail","insp-off","dens-compact");
  body.style.removeProperty("--sbw");
  ready(); A.ui.dash=false; A.render();
}
mq.addEventListener&&mq.addEventListener("change",()=>{if(mq.matches)init();else teardown()});
init();
})();
