/* Character Ledger offline helper. Bump VERSION when the app files change. */
const VERSION="ledger-v61";
/* Third-party files in vendor/ never change for a given version, so they get their own cache that survives app updates. */
const VENDOR="ledger-vendor-pdfjs-6.4.299";
const SHELL=["./", "index.html", "sync.js", "desktop.js", "mobile.js", "mobile.css", "qr.js", "desktop.css", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "classes-2014.json", "classes-2024.json", "items-2014.json", "items-2024.json", "magic-2014.json", "magic-2024.json", "spells-2014.json", "spells-2024.json", "origins-5e.json", "creator-5e.json"];
const PF=["art.js","sheetpdf.js","daggerheart-srd.json","pf2e-classes.json","pf2e-origins.json","pf2e-rules.json","pf2e-spells.json","pf2e-feats.json","pf2e-items.json"];
const IMP=["importer/importer.js","importer/core.js","importer/db.js","importer/extract.js","importer/vocab.js","importer/worker.js","importer/layout.js","importer/styles.js"];
const VENDOR_FILES=["vendor/pdfjs/pdf.mjs","vendor/pdfjs/pdf.worker.mjs"];
self.addEventListener("install",e=>{e.waitUntil(
  caches.open(VERSION).then(c=>c.addAll(SHELL).then(()=>Promise.all(PF.concat(IMP).map(f=>c.add(f).catch(()=>{})))))
  .then(()=>caches.open(VENDOR)).then(v=>Promise.all(VENDOR_FILES.map(f=>v.match(f).then(m=>m||v.add(f)).catch(()=>{}))))
  .then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION&&k!==VENDOR&&k.indexOf("ledger-")===0&&k!=="ledger-ext").map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request; if(r.method!=="GET")return;
  const u=new URL(r.url);
  if(u.origin===location.origin){
    if(u.pathname.indexOf("/vendor/")>=0){
      // pdf.js and its fonts and maps: saved copy first, network the first time
      e.respondWith(caches.open(VENDOR).then(c=>c.match(r,{ignoreSearch:true}).then(m=>m||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}))));
      return;
    }
    // Windows app (Electron): show the saved copy at once and refresh it in the background, so start-up is instant; updates arrive on the next open
    if(u.searchParams.has("chk"))return;
    if(/Electron/.test(self.navigator.userAgent)){
      e.respondWith(caches.open(VERSION).then(c=>c.match(r,{ignoreSearch:true}).then(m=>{
        const net=fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}).catch(()=>m||(r.mode==="navigate"?c.match("index.html"):Response.error()));
        return m||net;
      })));
      return;
    }
    // app files: try the network first so updates arrive, fall back to the saved copy offline
    // the page itself: network first but only for a moment, so a slow connection never holds up opening the app
    if(r.mode==="navigate"){
      const cached=()=>caches.match("index.html",{ignoreSearch:true});
      e.respondWith(new Promise(ok=>{
        let done=false;const fin=v=>{if(!done&&v){done=true;ok(v)}};
        const t=setTimeout(()=>cached().then(fin),1200);
        fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put("index.html",cp))}clearTimeout(t);fin(res)}).catch(()=>cached().then(m=>fin(m||Response.error())));
      }));
      return;
    }
    // other app files never change within a version: use the saved copy at once and refresh it in the background
    e.respondWith(caches.open(VERSION).then(c=>c.match(r,{ignoreSearch:true}).then(m=>{
      const net=fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}).catch(()=>m||Response.error());
      return m||net;
    })));
    return;
  }
  // fonts and the old CDN PDF reader: saved after first use so they work offline later
  if(/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com/.test(u.host)){
    e.respondWith(caches.open("ledger-ext").then(c=>c.match(r).then(m=>{
      const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==="opaque"))c.put(r,res.clone());return res}).catch(()=>m);
      return m||net;
    })));
  }
});
