// A new player who follows the game's advice for six seasons, on many farms (predators kept out: this measures room and
// trade). It returns, per game: birds, places and crowded homes each season; chicks and birds sold; what the farm is worth.
//   plan 'advice': hatch when a hen is broody or the incubator has room, keep what fits, sell the rest
//   plan 'chicks': an egg-and-chick farm: hatch, and sell every chick          plan 'eggs': never hatch
//   node tests/new-player.js [games=40]          GAME=<folder> plays another copy of the game
const load = require('./load');
module.exports = function play(N, plan) {
const { CM, Bot } = load();
const NEW=!!CM.offers;
const tot={}; const add=(k,v)=>tot[k]=(tot[k]||0)+v;
const per=[]; for(let i=0;i<6;i++) per.push({birds:0,units:0,room:0,crowd:0,over:0});
for(let g=0;g<N;g++){
  let st=CM.newGame(5000+g,{years:3,farms:4,name:'Me'}); const seen={t:-1}; let lastEv=0;
  const me=()=>st.farms[0], ok=a=>CM.check(st,0,a)===null, go=a=>{ if(!ok(a)) return false; st=CM.apply(st,0,a); return true; };
  const hist={};
  const scan=()=>{ for(const e of st.ev) if(e.n>lastEv||(e.id||0)>lastEv){} };
  let guard=0;
  while(st.t<6&&!st.over&&guard++<4000){
    const p=CM.actor(st);
    if(p!==0){ st=CM.apply(st,p,Bot.act(st,p)); continue; }
    st.farms[0].next=null; st.farms[0].dens=[]; let F=me(); const t=st.t; // predators kept out: this measures room and trade
    // collect, visit, contracts
    if(CM.nestN(F)) go({t:'collect',how:'all'});
    for(const b of me().birds.slice()) if(me().pets<CM.PETS) go({t:'pet',id:b.id});
    // incubator + brooder in the first year when affordable
    const place=(k)=>{ for(let r=0;r<me().H-1;r++)for(let c=CM.W-1;c>=0;c--) if(go({t:'build',k,at:CM.key(r,c)})) return true; return false; };
    const bill=()=>(CM.feedNeed(me(),st.t)+1)*CM.bagPrice(st)+8;
    if(plan!=='eggs'&&t>=1&&!CM.tilesOf(me(),'brooder').length&&me().cash>bill()+CM.BUILD.brooder.p+CM.BUILD.incubator.p) place('brooder');
    if(plan!=='eggs'&&CM.tilesOf(me(),'brooder').length&&!CM.tilesOf(me(),'incubator').length&&me().cash>bill()+CM.BUILD.incubator.p) place('incubator');
    // the advice: broody hens get eggs, the incubator is filled (Spring to Fall)
    if(plan!=='eggs') for(const b of me().birds.filter(b=>b.br&&!b.sit)) for(let n=CM.SIT_MAX;n>0;n--) if(go({t:'sit',id:b.id,n})) break;
    if(plan!=='eggs'&&t%4<3) for(const k of CM.tilesOf(me(),'incubator')) for(let n=8;n>1;n--) if(go({t:'inc',at:k,n})) break;
    if(plan==='eggs'&&NEW) for(const b of me().birds.filter(b=>b.br&&!b.sit)) go({t:'unbrood',id:b.id});
    // crowded: build a run if it can, else sell
    const crowded=()=>CM.homes(me()).filter(H=>H.crowded);
    let tries=0;
    while(crowded().length&&tries++<6){ const H=crowded()[0]; let did=false;
      const to=CM.homes(me()).find(x=>x.key!==H.key&&x.free>=1); if(to){ const b=H.birds.find(b=>b.s!=='c'&&!b.br); if(b&&go({t:'move',ids:[b.id],to:to.key})) did=true; }
      if(!did&&me().cash>bill()+CM.BUILD.run.p) for(const k of [H.key].concat(H.runs)) for(const n of CM.near(k)) if(!did&&go({t:'build',k:'run',at:n,own:H.key})) did=true;
      if(!did&&H.runs.length>=CM.MAX_RUNS&&me().cash>bill()+CM.BUILD.coop.p+10&&place('coop')) did=true;
      if(!did) break; }
    // what is spare: extra roosters, old hens, then the young over the room
    const spare=[]; for(const H of CM.homes(me())){ const roo=H.birds.filter(b=>b.s==='r'); roo.slice(1).forEach(b=>spare.push(b.id)); H.birds.filter(b=>CM.stageOf(b)==='old').forEach(b=>spare.push(b.id));
      if(H.crowded) H.birds.filter(b=>b.s==='h'&&!b.br&&CM.stageOf(b)!=='old').sort((a,b)=>a.a-b.a).slice(0,H.over).forEach(b=>spare.push(b.id)); }
    if(!NEW) for(const id of spare){ const b=me().birds.find(x=>x.id===id); if(b&&!b.fs&&go({t:'mark',ids:[id],on:true})) add('listed',1); }
    if(go({t:'go'})){
      if(NEW&&spare.length){ const ids=spare.filter(id=>me().birds.some(b=>b.id===id)); const o=CM.offers(st,0,ids); if(ids.length&&go({t:'sellBest',ids})){ add('quick',ids.length); add('quick$',o.total); add('toFarms',o.list.filter(x=>typeof x.to==='number').length);} }
      const chicks=me().birds.filter(b=>b.s==='c'&&(NEW||!b.m)); const room=CM.freeRoom(me());
      const extra=plan==='chicks'?chicks.length:Math.max(0,chicks.length-Math.max(0,room));
      if(extra){ const ids=chicks.slice(0,extra).map(b=>b.id); const c0=me().cash; if(NEW?go({t:'sellBest',ids}):go({t:'sellBirds',ids})){ add('chicksSold',ids.length); add('chick$',me().cash-c0);} }
      const c1=me().cash;
      for(const k of CM.hatchKinds(me())) for(let d=2;d>0;d--) if(k.price>CM.eggPrice(st)&&go({t:'sellHatch',kind:k.kind,dz:d})) break;
      for(let dz=Math.floor(CM.eggTotal(me())/12);dz>0;dz--) if(go({t:'sellEggs',dz})) break;
      add('egg$',me().cash-c1);
      for(let n=8;n>0;n--) if(me().feed+n<=CM.feedNeed(me(),st.t)+1&&go({t:'buy',item:'feed',n})) break;
      go({t:'back'});
    }
    F=me(); const P=per[t]; P.birds+=F.birds.length; P.units+=CM.homes(F).reduce((s,H)=>s+H.units,0); P.room+=CM.homes(F).reduce((s,H)=>s+H.room,0);
    const H=CM.homes(F).filter(H=>H.crowded); P.crowd+=H.length?1:0; P.over+=H.reduce((s,x)=>s+x.over,0);
    const s0=JSON.parse(JSON.stringify(F.stats)), n0=F.birds.filter(b=>b.fs).length;
    const e=Bot.act&&{t:'end',skip:[]}; let skip=[]; while(CM.billTotal(st,F,skip)>F.cash){ const x=CM.bills(st,F).filter(x=>skip.indexOf(x.id)<0).pop(); if(!x) break; skip.push(x.id); }
    st=CM.apply(st,0,{t:'end',skip});
  }
  const f=st.farms[0].stats; add('hatched',f.hatched); add('processed',f.processed); add('statSold',f.sold); add('lost',f.lost); add('worth',CM.worthParts(st.farms[0],st).total); add('cash',st.farms[0].cash); add('birdsEnd',st.farms[0].birds.length);
  // the race: is this farm worth more than every rival's when its six seasons are up?
  { const mine=CM.worthParts(st.farms[0],st).total, best=Math.max(...st.farms.slice(1).map(F=>CM.worthParts(F,st).total)); add('bestRival',best); add('first',mine>best?1:0); }
}
for (const k in tot) tot[k] = +(tot[k] / N).toFixed(2);
return { seasons: per.map(p => ({ birds: p.birds / N, units: p.units / N, places: p.room / N, crowded: Math.round(100 * p.crowd / N) })), tot };
};
if (require.main === module) for (const plan of ['advice', 'chicks', 'eggs']) {
  const r = module.exports(+process.argv[2] || 40, plan);
  console.log(`\n${plan}: birds/places by season ${r.seasons.map(s => `${s.birds.toFixed(1)}/${s.places.toFixed(1)}`).join(', ')}; crowded ${r.seasons.map(s => s.crowded + '%').join(' ')}`);
  console.log(Object.entries(r.tot).map(([k, v]) => k + ' ' + v).join(', '));
}
