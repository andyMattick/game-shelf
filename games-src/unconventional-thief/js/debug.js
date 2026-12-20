// =====================================================================
//  Debug menu: type "ghoul" while playing to open it.
//  (Letters chosen so typing them doesn't move you or grab anything.)
// =====================================================================
{
const CODE='ghoul';
let typed='',open=false,prevState='play',markers=[];
const css=document.createElement('style');
css.textContent=`
#dbgMenu{position:fixed;inset:0;z-index:30;display:none;align-items:flex-start;justify-content:center;padding:28px 16px;background:rgba(0,0,0,.55);overflow:auto;font:14px/1.4 ui-monospace,Menlo,Consolas,monospace;color:#d8f0d0}
#dbgMenu.on{display:flex}
#dbgMenu .box{width:min(760px,100%);background:#0d130d;border:1px solid #3a5a3a;box-shadow:0 10px 40px #000;padding:16px 18px 18px}
#dbgMenu h2{margin:0 0 2px;font-size:18px;color:#9fdc9f;font-weight:600}
#dbgMenu .sub{color:#6a8a6a;font-size:12px;margin-bottom:10px}
#dbgMenu .stat{background:#071007;border:1px solid #1e301e;padding:8px 10px;margin:8px 0 12px;white-space:pre-wrap;color:#bfe8bf}
#dbgMenu .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
#dbgMenu fieldset{border:1px solid #2a402a;padding:8px 10px 10px;margin:0}
#dbgMenu legend{color:#9fdc9f;padding:0 4px}
#dbgMenu button,#dbgMenu select{font:inherit;font-size:13px;min-height:34px;margin:3px 4px 3px 0;padding:5px 9px;background:#162416;color:#d8f0d0;border:1px solid #3a5a3a;cursor:pointer}
#dbgMenu button:hover,#dbgMenu button:focus-visible,#dbgMenu select:focus-visible{background:#22381f;outline:1px solid #9fdc9f}
#dbgMenu button.on{background:#2f5a2a;border-color:#9fdc9f;color:#fff}
#dbgMenu .close{float:right}`;
document.head.append(css);
const el=document.createElement('div');el.id='dbgMenu';
el.innerHTML=`<div class="box"><button class="close" data-a="close">Close (Esc)</button><h2>Debug menu</h2><div class="sub">Type "ghoul" to open or close. The game is paused while this is open.</div>
<div class="stat" id="dbgStat"></div>
<div class="grid">
 <fieldset><legend>Time</legend>
  <button data-a="midnight">Skip to midnight</button><button data-a="arrive">Skip the arrival (he's inside)</button>
  <button data-a="t60">1 min left</button><button data-a="t180">3 min left</button><button data-a="t600">Reset to 10 min</button>
  <button data-t="speed">Fast-forward ×4</button></fieldset>
 <fieldset><legend>Owner</legend>
  <button data-a="idle">Idle</button><button data-a="curious">Curious (at you)</button><button data-a="search">Searching (from here)</button><button data-a="chase">Chase me</button>
  <button data-a="bring">Bring him to me</button><button data-a="send">Send him far away</button>
  <button data-t="freeze">Freeze him</button><button data-t="invisible">He can't see or hear me</button></fieldset>
 <fieldset><legend>Me</legend>
  <button data-t="noclip">Walk through walls</button><button data-t="stamina">Infinite stamina</button>
  <select id="dbgRoom" aria-label="Teleport to room"><option value="">Teleport to room…</option></select>
  <button data-a="nextItem">Teleport to next list item</button></fieldset>
 <fieldset><legend>Items</legend>
  <button data-t="showItems">Show list items through walls</button><button data-a="stealOne">Steal one</button><button data-a="stealAll">Steal all</button></fieldset>
 <fieldset><legend>House</legend>
  <button data-a="lightsOn">Lights on near me</button><button data-a="lightsOff">All lights off</button>
  <button data-a="doorsOpen">Open all doors</button><button data-a="doorsShut">Close all doors</button></fieldset>
 <fieldset><legend>Night</legend>
  <button data-a="win">End: escape now</button><button data-a="caught">End: get caught</button>
  <button data-a="replay">Replay this night</button><button data-a="newNight">New night</button>
  <button data-a="hud">Toggle info overlay</button><button data-a="grain">Toggle film grain</button></fieldset>
 <fieldset><legend>Look</legend><button data-a="lookRetro">Retro 240p</button><button data-a="lookSharp">Retro 360p</button><button data-a="lookLow">Crunchy 180p</button><button data-a="lookClean">Clean</button><button data-a="wobble">Toggle vertex wobble</button><button data-a="dither">Toggle dithering</button></fieldset>
 <fieldset><legend>Voice</legend><button data-a="phone">Make the phone ring</button><button data-a="talk">Say something</button></fieldset>
 <fieldset><legend>Secret</legend><button data-a="spider" id="spiderBtn">Spider form: off</button></fieldset>
</div></div>`;
document.body.append(el);
const sel=el.querySelector('#dbgRoom');
for(const r of ROOMS){const o=document.createElement('option');o.value=r.id;o.textContent=r.name;sel.append(o)}

function stat(){
  el.querySelector('#dbgStat').textContent=
    `Night #${SEED}   time ${fmtClock()}   ${G.arrival<0?Math.max(0,Math.ceil(G.limit-G.clock))+'s until midnight':'after midnight'}\n`+
    `Owner: ${O.mode}${O.mode==='idle'&&O.poi?' ('+O.poi.id+')':''}   alert ${G.alert.toFixed(2)}   heard ${G.heard}   noticed ${G.evidenceFound}   chases ${G.spotted}\n`+
    `You: ${roomAt(P.x,P.z)?.name||'outside'} (${P.x.toFixed(1)}, ${P.z.toFixed(1)})   items ${G.stolen}/10`+(G.hidden?'   hiding in '+G.hidden.name:'');
  el.querySelectorAll('[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t==='speed'?DBG.speed>1:!!DBG[b.dataset.t]));
}
function openMenu(){
  if(open||(G.state!=='play'&&G.state!=='paused'))return;
  open=true;prevState=G.state==='paused'?'play':G.state;G.state='debug';G.hold=null;for(const k in keys)keys[k]=false;
  $('pause').classList.add('hide');if(A.ctx)A.ctx.suspend();
  if(document.exitPointerLock)document.exitPointerLock();
  stat();el.classList.add('on');el.querySelector('button[data-a="midnight"]').focus();
}
function closeMenu(){
  if(!open)return;open=false;el.classList.remove('on');
  if(G.state==='debug'){G.state=prevState;if(A.ctx)A.ctx.resume();if(G.state==='play'&&!G.dragLook)lock()}
}

// --- actions ---
const freeSpot=(x,z)=>nearestFreeXY(x,z);
function placeMe(x,z,lookX,lookZ){if(G.hidden)leaveHide();const [fx,fz]=freeSpot(x,z);P.x=fx;P.z=fz;if(lookX!==undefined)P.yaw=Math.atan2(-(lookX-fx),-(lookZ-fz));P.pitch=-0.2;P.crouch=false}
function ensureHome(){if(O.mode==='away'||O.mode==='arriving'||O.mode==='enter')finishArrival()}
function finishArrival(){
  monsterReset();
  if(G.clock<G.limit)G.clock=G.limit;
  G.arrival=40;G.arrivalEvents=[];G.frontBlocked=false;
  engineStop();car.active=false;car.g.visible=true;placeCar(1);setCarLights(false);updateHeadBeams();
  O.g.visible=true;ownerCol.on=true;O.pendingChase=false;O.x=12;O.z=16.3;O.yaw=Math.PI;
  frontDoor.target=0;frontDoor.angle=0;lightOn('entry');O.mode='idle';startIdle('clock');
}
function takeItem(it){it.taken=true;scene.remove(it.group);G.stolen++;evidence.push({x:it.spot.x,y:it.spot.y,z:it.spot.z,seen:false,name:it.name})}
function refreshMarkers(){
  for(const m of markers)scene.remove(m);markers=[];
  if(!DBG.showItems)return;
  for(const it of items){if(it.taken)continue;const p=it.group.position;
    const m=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,3,8),new THREE.MeshBasicMaterial({color:0x66ff88,transparent:true,opacity:.55,depthTest:false,fog:false}));
    m.position.set(p.x,p.y+1.5,p.z);m.renderOrder=2000;scene.add(m);markers.push(m)}
}
const ACT={
  close:closeMenu,
  midnight:()=>{if(G.arrival<0)G.clock=G.limit-0.5},
  arrive:()=>{if(G.arrival<0||O.mode!=='idle')finishArrival()},
  t60:()=>{if(G.arrival<0)G.clock=G.limit-60},t180:()=>{if(G.arrival<0)G.clock=G.limit-180},t600:()=>{if(G.arrival<0)G.clock=0},
  idle:()=>{ensureHome();monsterReset();chaseMusicOn(false);G.alert=0;O.mode='idle';O.headLook=null;startIdle()},
  curious:()=>{ensureHome();monsterReset();chaseMusicOn(false);O.mode='idle';O.curiousCD=0;startCurious(P.x,P.z)},
  search:()=>{ensureHome();chaseMusicOn(false);startSearch(P.x,P.z)},
  chase:()=>{ensureHome();O.mode='idle';G.alert=1;startChase()},
  bring:()=>{ensureHome();const a=P.yaw;const [x,z]=freeSpot(P.x-Math.sin(a)*3.5,P.z-Math.cos(a)*3.5);O.x=x;O.z=z;O.yaw=Math.atan2(P.x-x,P.z-z);O.seq=[];O.path=[];if(O.mode==='idle')startIdle()},
  send:()=>{ensureHome();monsterReset();const far=POIS.reduce((a,b)=>Math.hypot(b.ax-P.x,b.az-P.z)>Math.hypot(a.ax-P.x,a.az-P.z)?b:a);O.x=far.ax;O.z=far.az;G.alert=0;chaseMusicOn(false);O.mode='idle';startIdle(far.id)},
  nextItem:()=>{const it=items.find(i=>!i.taken);if(!it)return;const s=it.spot;const r=roomAt(s.x,s.z);const cx=r?(r.x0+r.x1)/2:s.x,cz=r?(r.z0+r.z1)/2:s.z;const d=Math.hypot(cx-s.x,cz-s.z)||1;placeMe(s.x+(cx-s.x)/d*0.9,s.z+(cz-s.z)/d*0.9,s.x,s.z)},
  stealOne:()=>{const it=items.find(i=>!i.taken);if(it){takeItem(it);drawList();refreshMarkers()}},
  stealAll:()=>{items.filter(i=>!i.taken).forEach(takeItem);drawList();refreshMarkers()},
  lightsOn:()=>{ZONES.slice().sort((a,b)=>Math.hypot(a.lx-P.x,a.lz-P.z)-Math.hypot(b.lx-P.x,b.lz-P.z)).slice(0,4).reverse().forEach(z=>lightOn(z.id))}, // 4 light slots: the rooms nearest you
  lightsOff:()=>{ZONES.forEach(z=>lightOff(z.id))},
  doorsOpen:()=>{doors.forEach(d=>{if(!d.front)d.target=OPEN})},
  doorsShut:()=>{doors.forEach(d=>{if(!d.front)d.target=0})},
  win:()=>{closeMenu();G.state='play';endGame('escaped')},
  caught:()=>{ensureHome();closeMenu();G.state='play';O.x=P.x+Math.sin(P.yaw)*-1;O.z=P.z+Math.cos(P.yaw)*-1;ownerFoundYou(false)},
  replay:()=>{location.search='?seed='+SEED},
  newNight:()=>{location.search=''},
  hud:()=>{G.debug=!G.debug;ui.dbg.textContent=''},
  spider:()=>{SPIDER.enabled=!SPIDER.enabled;if(!SPIDER.enabled)monsterReset();el.querySelector('#spiderBtn').textContent='Spider form: '+(SPIDER.enabled?'on':'off');el.querySelector('#spiderBtn').classList.toggle('on',SPIDER.enabled)},
  grain:()=>{if(FX.on)fxMat.uniforms.grain.value=fxMat.uniforms.grain.value?0:0.075;else $('grain').classList.toggle('off')},
  lookRetro:()=>setLook('retro'),lookSharp:()=>setLook('sharp'),lookClean:()=>setLook('clean'),lookLow:()=>{setLook('retro');FX.h=180;fxResize()},
  wobble:()=>{FX.jitter=!FX.jitter;fxResize()},dither:()=>{FX.dither=FX.dither?0:1},
  phone:()=>{ensureHome();if(O.mode!=='idle'){chaseMusicOn(false);G.alert=0;O.mode='idle';startIdle()}O.phoneDone=false;O.ringing=true;O.rings=0;O.ringT=0;O.phoneAt=0},
  talk:()=>{ensureHome();sayOne(LINES.searching,{force:true,urgent:true})},
};
el.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.a){ACT[b.dataset.a]();}
  else if(b.dataset.t){const t=b.dataset.t;if(t==='speed')DBG.speed=DBG.speed>1?1:4;else DBG[t]=!DBG[t];if(t==='showItems')refreshMarkers();if(t==='noclip'&&!DBG.noclip)collide(P)}
  if(open)stat();
});
sel.addEventListener('change',()=>{const r=ROOMS.find(q=>q.id===sel.value);if(r)placeMe((r.x0+r.x1)/2,(r.z0+r.z1)/2);sel.value='';stat()});

// --- the secret word ---
addEventListener('keydown',e=>{
  if(open&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeMenu();return}
  if(e.key&&e.key.length===1&&/[a-z]/i.test(e.key)){
    typed=(typed+e.key.toLowerCase()).slice(-CODE.length);
    if(typed===CODE){typed='';open?closeMenu():openMenu()}
  }
},true);
// keep markers in step with stolen items
setInterval(()=>{if(DBG.showItems&&markers.length!==items.filter(i=>!i.taken).length)refreshMarkers()},500);
}
