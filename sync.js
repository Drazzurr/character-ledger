/* Character Ledger sync engine.
   Keeps characters, campaigns, the Library and portraits identical on every device you use.
   Everything is encrypted on the device with your passphrase before it leaves, and stored in one private GitHub Gist that only you can open.
   This file has no page code in it: index.html hands it the data and a place to store things, so it can be tested on its own. */
(function(root){
"use strict";
const VER=1, ITER=250000, TOMB_DAYS=180;
const enc=new TextEncoder(), dec=new TextDecoder();

/* ---------- small helpers ---------- */
function b64(buf){const a=new Uint8Array(buf);let s="";for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)}
function unb64(s){const r=atob(s),a=new Uint8Array(r.length);for(let i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a}
function stable(v){
  if(v===null||typeof v!=="object")return JSON.stringify(v===undefined?null:v);
  if(Array.isArray(v))return "["+v.map(stable).join(",")+"]";
  return "{"+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+":"+stable(v[k])).join(",")+"}";
}
function hashStr(s){ // cyrb53: small, fast, plenty for telling two copies apart
  let h1=0xdeadbeef,h2=0x41c6ce57;
  for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
  h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return (4294967296*(2097151&h2)+(h1>>>0)).toString(36);
}
const hashOf=v=>hashStr(stable(v));
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};

/* ---------- encryption (passphrase -> AES-GCM key) ---------- */
const keyCache={};
async function deriveKey(pass,salt,iter){
  const id=pass+"|"+b64(salt)+"|"+iter;
  if(keyCache[id])return keyCache[id];
  const base=await crypto.subtle.importKey("raw",enc.encode(pass),"PBKDF2",false,["deriveKey"]);
  const k=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:iter,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  keyCache[id]=k; return k;
}
async function seal(key,text){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(text));
  return JSON.stringify({v:VER,iv:b64(iv),ct:b64(ct)});
}
async function open(key,blob){
  const o=JSON.parse(blob);
  const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(o.iv)},key,unb64(o.ct));
  return dec.decode(pt);
}

/* ---------- what gets synced ---------- */
const LIBKINDS=["classes","spells","items","sections","dh"];
/* entities(): every syncable thing on this device as {key:{h,shard,data}}. The example character and campaign are never synced. */
function entities(S,LIB,PORT){
  const out={};
  const put=(key,shard,data)=>{out[key]={h:hashOf(data),shard,data}};
  (S.campaigns||[]).forEach(k=>{if(k&&k.id&&k.id!=="example-camp")put("k:"+k.id,"chars",k)});
  const real=new Set();
  (S.characters||[]).forEach(c=>{if(c&&c.id&&!c.example){real.add(c.id);put("c:"+c.id,"chars",c)}});
  LIBKINDS.forEach(kind=>(LIB[kind]||[]).forEach(x=>{if(x&&x.id)put("l:"+kind+":"+x.id,"lib-"+kind,x)}));
  Object.keys(LIB.packs||{}).forEach(n=>put("m:"+n,"lib-packs",{creator:!!(LIB.packs[n]&&LIB.packs[n].creator)}));
  Object.keys(PORT||{}).forEach(id=>{if(real.has(id)&&typeof PORT[id]==="string")put("p:"+id,"port",PORT[id])});
  return out;
}
function shardOf(key){
  const t=key.charAt(0);
  if(t==="c"||t==="k")return "chars";
  if(t==="p")return "port";
  if(t==="m")return "lib-packs";
  return "lib-"+key.split(":")[1];
}

/* ---------- the merge ----------
   local  : entities() of this device
   base   : what this device and the cloud last agreed on, {key:{h,t}}  (h "del" = a remembered deletion)
   remote : the cloud copy, {key:{h,t,d?,data}}
   Returns what to change here (toLocal), what to send (toRemote), the new base, and any characters that lost a conflict. */
function merge(local,base,remote,now){
  const toLocal=[],toRemote={},nb={},conflicts=[];
  const keys=new Set([].concat(Object.keys(local),Object.keys(base),Object.keys(remote)));
  keys.forEach(key=>{
    const L=local[key],B=base[key],R=remote[key];
    const bh=B?B.h:null;
    const lh=L?L.h:(bh?"del":null);
    const rh=R?(R.d?"del":R.h):(bh?"del":null);
    const lc=lh!==bh, rc=rh!==bh;
    const keep=(h,t)=>{if(h&&h!=="del")nb[key]={h,t};else if(h==="del")nb[key]={h:"del",t:t||now}};
    if(lh===rh){keep(lh,(R&&R.t)||(B&&B.t)||now);return}
    const takeRemote=()=>{
      if(rh==="del")toLocal.push({key,del:true});
      else toLocal.push({key,data:R.data});
      keep(rh,R&&R.t);
    };
    const pushLocal=()=>{
      if(lh==="del")toRemote[key]={h:"del",t:now,d:true};
      else toRemote[key]={h:lh,t:now,data:L.data};
      keep(lh,now);
    };
    if(!lc){takeRemote();return}
    if(!rc){pushLocal();return}
    /* both sides changed it since they last agreed */
    if(lh==="del"){takeRemote();return}        // an edit beats a delete, so nothing is lost
    if(rh==="del"){pushLocal();return}
    const tl=num(L.data&&L.data.updated)||now, tr=num(R.data&&R.data.updated)||num(R.t);
    if(tl>tr){
      if(key.charAt(0)==="c"&&R.data)conflicts.push({key,data:R.data});
      pushLocal();
    }else{
      if(key.charAt(0)==="c"&&L.data)conflicts.push({key,data:L.data});
      takeRemote();
    }
  });
  return {toLocal,toRemote,nb,conflicts};
}

/* applyChanges(): writes pulled changes into the live S, LIB and PORT objects in place. */
function applyChanges(changes,ctx){
  const {S,LIB,PORT,normChar}=ctx, touched={chars:false,lib:false,port:false};
  const arr=(list,pred)=>list.findIndex(pred);
  changes.forEach(ch=>{
    const p=ch.key.split(":"), t=p[0];
    if(t==="c"){
      const id=p.slice(1).join(":"), i=arr(S.characters,c=>c.id===id);
      if(ch.del){if(i>=0)S.characters.splice(i,1)}
      else{const c=normChar(ch.data);if(i>=0)S.characters[i]=c;else S.characters.push(c)}
      touched.chars=true;
    }else if(t==="k"){
      const id=p.slice(1).join(":"), i=arr(S.campaigns,k=>k.id===id);
      if(ch.del){if(i>=0)S.campaigns.splice(i,1)}
      else if(i>=0)S.campaigns[i]=ch.data;else S.campaigns.push(ch.data);
      touched.chars=true;
    }else if(t==="l"){
      const kind=p[1], id=p.slice(2).join(":"); LIB[kind]=LIB[kind]||[];
      const i=arr(LIB[kind],x=>x.id===id);
      if(ch.del){if(i>=0)LIB[kind].splice(i,1)}
      else if(i>=0)LIB[kind][i]=ch.data;else LIB[kind].push(ch.data);
      touched.lib=true;
    }else if(t==="m"){
      const n=p.slice(1).join(":"); LIB.packs=LIB.packs||{};
      if(ch.del)delete LIB.packs[n];else LIB.packs[n]={creator:!!(ch.data&&ch.data.creator)};
      touched.lib=true;
    }else if(t==="p"){
      const id=p.slice(1).join(":");
      if(ch.del)delete PORT[id];else PORT[id]=ch.data;
      touched.port=true;
    }
  });
  return touched;
}

/* ---------- the GitHub Gist transport ---------- */
const API="https://api.github.com";
function SyncError(code,message){const e=new Error(message);e.code=code;return e}
function gistTransport(token,gistId,fetchFn){
  const f=fetchFn||((u,o)=>root.fetch(u,o));
  const hdr=extra=>Object.assign({"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},extra||{});
  async function check(r){
    if(r.ok||r.status===304)return r;
    if(r.status===401)throw SyncError("auth","GitHub did not accept that token. Make a new one with the gist permission.");
    if(r.status===404)throw SyncError("missing","That sync store was not found. Check the code, or the token may not belong to the account that made it.");
    if(r.status===403||r.status===429)throw SyncError("limit","GitHub is limiting requests right now. It will retry shortly.");
    throw SyncError("http","GitHub answered "+r.status+".");
  }
  const t={
    get id(){return gistId},
    async create(files){
      const body={description:"Character Ledger sync (encrypted)",public:false,files:{}};
      Object.keys(files).forEach(n=>{body.files[n]={content:files[n]}});
      const r=await check(await f(API+"/gists",{method:"POST",headers:hdr({"Content-Type":"application/json"}),body:JSON.stringify(body)}));
      const j=await r.json(); gistId=j.id; return j.id;
    },
    async read(etag){
      const r=await check(await f(API+"/gists/"+gistId,{headers:hdr(etag?{"If-None-Match":etag}:{}),cache:"no-store"}));
      if(r.status===304)return {notModified:true,etag};
      const j=await r.json(), files={};
      for(const n of Object.keys(j.files||{})){
        const x=j.files[n];
        if(x.truncated&&x.raw_url){const rr=await f(x.raw_url,{cache:"no-store"});if(!rr.ok)throw SyncError("http","Could not read part of the sync store.");files[n]=await rr.text()}
        else files[n]=x.content;
      }
      return {files,etag:r.headers.get("ETag")||""};
    },
    async write(files){
      const body={files:{}};
      Object.keys(files).forEach(n=>{body.files[n]=files[n]===null?null:{content:files[n]}});
      const r=await check(await f(API+"/gists/"+gistId,{method:"PATCH",headers:hdr({"Content-Type":"application/json"}),body:JSON.stringify(body)}));
      return r.headers.get("ETag")||"";
    }
  };
  return t;
}

/* ---------- the engine ----------
   opts: transport, pass, get() -> {S,LIB,PORT}, apply(changes,conflicts) -> void (synchronous), meta {base,etag}, now() */
function engine(opts){
  const now=opts.now||Date.now;
  return {
    async setup(){ // first device: make the store
      const salt=crypto.getRandomValues(new Uint8Array(16));
      const key=await deriveKey(opts.pass,salt,ITER);
      const metaFile=JSON.stringify({ledgerSync:VER,salt:b64(salt),iter:ITER,check:await seal(key,"character-ledger")});
      return opts.transport.create({"ledger-meta.json":metaFile});
    },
    async run(){
      const tr=opts.transport, meta=opts.meta;
      const rd=await tr.read(meta.etag||"");
      let files=rd.files;
      if(rd.notModified){
        const c0=opts.get(), l0=entities(c0.S,c0.LIB,c0.PORT), b0=meta.base||{};
        let dirty=Object.keys(l0).some(k=>!b0[k]||b0[k].h!==l0[k].h)||Object.keys(b0).some(k=>b0[k].h!=="del"&&!l0[k]);
        if(!dirty&&!opts.force)return {changed:false,pulled:0,pushed:0,conflicts:0};
        const r2=await tr.read(""); files=r2.files; rd.etag=r2.etag;
      }
      const mf=files["ledger-meta.json"];
      if(!mf)throw SyncError("missing","That sync store is not a Character Ledger store.");
      const m=JSON.parse(mf), salt=unb64(m.salt), key=await deriveKey(opts.pass,salt,m.iter||ITER);
      try{ if(await open(key,m.check)!=="character-ledger")throw 0 }catch(e){throw SyncError("pass","That passphrase does not match the one used to set this up.")}
      /* read the cloud copy */
      const remote={}, shardsRemote={};
      for(const n of Object.keys(files)){
        if(n==="ledger-meta.json"||n.indexOf("ledger-")!==0)continue;
        const shard=n.slice(7).replace(/\.json$/,"");
        let o; try{o=JSON.parse(await open(key,files[n]))}catch(e){throw SyncError("pass","Could not read part of the sync store. The passphrase may be wrong.")}
        shardsRemote[shard]=o.ents||{};
        Object.keys(shardsRemote[shard]).forEach(k=>{remote[k]=shardsRemote[shard][k]});
      }
      /* snapshot local once, merge, apply; all synchronous so nothing can be edited in between */
      const cur=opts.get();
      const local=entities(cur.S,cur.LIB,cur.PORT);
      const t=now();
      const res=merge(local,meta.base||{},remote,t);
      const conf=res.conflicts.map(c=>c);
      if(res.toLocal.length||conf.length)opts.apply(res.toLocal,conf);
      /* send what changed, only the shards that need it */
      const out={}, touched=new Set(Object.keys(res.toRemote).map(shardOf));
      touched.forEach(sh=>{
        const ents=Object.assign({},shardsRemote[sh]||{});
        Object.keys(res.toRemote).forEach(k=>{if(shardOf(k)===sh)ents[k]=res.toRemote[k]});
        /* old tombstones fall away */
        const cutoff=t-TOMB_DAYS*864e5;
        Object.keys(ents).forEach(k=>{if(ents[k].d&&num(ents[k].t)<cutoff)delete ents[k]});
        out[sh]=ents;
      });
      let etag=rd.etag;
      if(touched.size){
        const w={};
        for(const sh of touched)w["ledger-"+sh+".json"]=await seal(key,JSON.stringify({ents:out[sh]}));
        etag=await tr.write(w)||"";
      }
      /* drop base entries whose tombstone is long gone */
      meta.base=res.nb; meta.etag=etag; meta.last=t;
      return {changed:res.toLocal.length>0||touched.size>0,pulled:res.toLocal.length,pushed:Object.keys(res.toRemote).length,conflicts:conf.length};
    }
  };
}

root.LedgerSync={VER,ITER,stable,hashOf,entities,shardOf,merge,applyChanges,gistTransport,engine,deriveKey,seal,open};
})(typeof window!=="undefined"?window:globalThis);
