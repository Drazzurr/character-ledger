/* Two simulated devices syncing through a fake gist. Run: node tests/sync_engine.js */
require("../sync.js"); const LS=globalThis.LedgerSync;
let pass=0,fail=0; const ok=(c,m)=>{if(c)pass++;else{fail++;console.log("FAIL",m)}};
function fakeGist(){
  const st={files:{},v:0,reads:0,writes:0,id:"g1"};
  return {st,t:{id:"g1",
    async create(f){Object.keys(f).forEach(n=>st.files[n]=f[n]);st.v++;return "g1"},
    async read(etag){st.reads++;if(etag&&etag==='"'+st.v+'"')return {notModified:true,etag};return {files:Object.assign({},st.files),etag:'"'+st.v+'"'}},
    async write(f){st.writes++;Object.keys(f).forEach(n=>{if(f[n]===null)delete st.files[n];else st.files[n]=f[n]});st.v++;return '"'+st.v+'"'}}};
}
const normChar=c=>Object.assign({},c);
function device(g,pass_){
  const d={S:{campaigns:[],characters:[]},LIB:{classes:[],spells:[],items:[],sections:[],dh:[],packs:{}},PORT:{},meta:{base:{},etag:""},pass:pass_,clock:1000,conflicts:[]};
  d.sync=async(force)=>{
    const e=LS.engine({transport:g.t,pass:d.pass,meta:d.meta,force,now:()=>d.clock,get:()=>d,
      apply:(ch,cf)=>{LS.applyChanges(ch,{S:d.S,LIB:d.LIB,PORT:d.PORT,normChar});cf.forEach(c=>d.conflicts.push(c))}});
    return e.run();
  };
  return d;
}
(async()=>{
  const g=fakeGist(), A=device(g,"hunter2"), B=device(g,"hunter2");
  await LS.engine({transport:g.t,pass:"hunter2"}).setup();
  A.S.characters.push({id:"c1",name:"Kane",updated:10,level:3});
  A.S.campaigns.push({id:"k1",name:"Camp"});
  A.LIB.spells.push({id:"s1",name:"Zap",level:1});
  A.LIB.packs.Book1={creator:true};
  A.PORT.c1="data:image/jpeg;base64,AAAA";
  let r=await A.sync(); ok(r.pushed===5,"A pushes 5 "+JSON.stringify(r));
  r=await B.sync(); ok(r.pulled===5,"B pulls 5 "+JSON.stringify(r));
  ok(B.S.characters[0].name==="Kane"&&B.LIB.spells[0].name==="Zap"&&B.LIB.packs.Book1.creator&&B.PORT.c1.startsWith("data:"),"B has data");
  r=await B.sync(); ok(!r.changed,"B idle second time");
  const reads=g.st.reads, wr=g.st.writes; r=await A.sync(); ok(g.st.writes===wr,"A idle no write");
  /* edit on B reaches A */
  B.S.characters[0].name="Kane Fletcher Colt"; B.S.characters[0].updated=20; B.clock=2000;
  r=await B.sync(); ok(r.pushed===1,"B pushes edit");
  r=await A.sync(); ok(A.S.characters[0].name==="Kane Fletcher Colt","A gets edit");
  /* only touched shards rewritten */
  const before=g.st.files["ledger-lib-spells.json"]; B.S.characters[0].level=4;B.S.characters[0].updated=21;await B.sync();
  ok(g.st.files["ledger-lib-spells.json"]===before,"untouched shard not rewritten");
  await A.sync();
  /* delete propagates */
  A.S.characters.length=0; delete A.PORT.c1; A.clock=3000; await A.sync(); await B.sync();
  ok(B.S.characters.length===0&&!B.PORT.c1,"delete propagates incl portrait");
  /* library removal of a whole book (many entries) */
  for(let i=0;i<50;i++)A.LIB.dh.push({id:"d"+i,name:"Card"+i,kind:"card"});
  await A.sync(); await B.sync(); ok(B.LIB.dh.length===50,"50 dh synced");
  A.LIB.dh=A.LIB.dh.filter(x=>+x.id.slice(1)>=25); await A.sync(); await B.sync(); ok(B.LIB.dh.length===25,"book removal propagates "+B.LIB.dh.length);
  /* concurrent edits: newest wins, loser kept as conflict */
  A.S.characters.push({id:"c2",name:"Orig",updated:100}); await A.sync(); await B.sync();
  A.S.characters[0].name="FromA"; A.S.characters[0].updated=200; B.S.characters[0].name="FromB"; B.S.characters[0].updated=300;
  await A.sync(); r=await B.sync(); await A.sync();
  ok(A.S.characters[0].name==="FromB"&&B.S.characters[0].name==="FromB","newest wins");
  ok(B.conflicts.length===1&&B.conflicts[0].data.name==="FromA","loser surfaced as conflict");
  /* edit beats delete */
  A.S.characters[0].name="Edited"; A.S.characters[0].updated=400; B.S.characters.length=0;
  await B.sync(); await A.sync(); await B.sync();
  ok(A.S.characters.length===1&&B.S.characters.length===1&&B.S.characters[0].name==="Edited","edit beats delete");
  /* wrong passphrase */
  const C=device(g,"nope"); try{await C.sync();ok(false,"wrong pass should throw")}catch(e){ok(e.code==="pass","wrong pass code "+e.code)}
  /* stored data is not readable */
  ok(!/Edited|Kane|Zap/.test(JSON.stringify(g.st.files)),"cloud copy is encrypted");
  /* example character never synced */
  A.S.characters.push({id:"example-char",example:true,name:"Mira"}); A.S.campaigns.push({id:"example-camp",name:"Example"});
  await A.sync(); await B.sync(); ok(!B.S.characters.some(c=>c.example),"example not synced");
  /* tombstone expiry */
  A.clock+=200*864e5; A.S.characters.length=0; await A.sync();
  A.clock+=200*864e5; A.LIB.spells.push({id:"s9",name:"New"}); A.S.characters.push({id:"c9",name:"N",updated:1}); await A.sync();
  const ch=JSON.parse(await LS.open(await LS.deriveKey("hunter2",Uint8Array.from(Buffer.from(JSON.parse(g.st.files["ledger-meta.json"]).salt,"base64")),LS.ITER),g.st.files["ledger-chars.json"]));
  ok(Object.values(ch.ents).filter(e=>e.d).length===0,"old tombstones pruned when shard rewritten (none left)");
  console.log(pass+" checks, "+fail+" failed"); process.exit(fail?1:0);
})().catch(e=>{console.log("ERR",e);process.exit(1)});
