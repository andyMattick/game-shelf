// =====================================================================
//  Game: player, hands & paper list, hiding, stealing, the night's
//  timeline, scoring, HUD and the main loop
// =====================================================================

// ---------- Game state ----------
const G={state:'menu',clock:0,limit:600,arrival:-1,arrivalEvents:[],tickAcc:0,tock:false,stolen:0,locked:false,lockOK:false,dragLook:false,mouseDown:false,
  flashOn:true,frontBlocked:false,listUp:false,listT:0,debug:false,alert:0,caughtT:0,hbT:0,hidden:null,sawHide:null,hold:null,playerLit:false,
  spotted:0,heard:0,evidenceFound:0,leftBeforeMidnight:false,breathT:0,
  timers:{creak:15,pop:0.3,drip:3,wind:20,owl:40}};
const P={lvl:0,base:0,x:12,z:16.8,yaw:0,pitch:0,eye:1.6,crouch:false,r:0.3,bob:0,stepT:0,stam:1,tired:false,board:-1};
const keys={};
const $=id=>document.getElementById(id);
const ui={hud:$('hud'),prompt:$('prompt'),cross:$('cross'),ring:$('ringArc'),ringWrap:$('ring'),stam:$('stam'),stamFill:$('stamFill'),watch:$('watch'),room:$('room'),toast:$('toast'),hint:$('hint'),vig:$('vig'),mask:$('mask')};
let toastTimer=0;
function toast(msg,secs=3){ui.toast.textContent=msg;ui.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>ui.toast.classList.remove('show'),secs*1000)}
const secondsOfDay=()=>24*3600-G.limit+G.clock;
function fmtClock(){const s=Math.floor(secondsOfDay())%86400;let h=Math.floor(s/3600);const m=Math.floor(s/60)%60,ap=h>=12?'PM':'AM';h=h%12||12;return `${h}:${String(m).padStart(2,'0')} ${ap}`}

// Noise events: anything you do that he might hear
const noiseEvents=[];let noiseId=0;
function makeNoise(x,z,loud,what,lvl=P.lvl){noiseEvents.push({id:++noiseId,x,z,loud,what,lvl});if(noiseEvents.length>60)noiseEvents.shift()}

// ---------- Collision ----------
function collide(p){
  for(let it=0;it<3;it++)for(const c of colliders){if(!c.on||(c.lvl||0)!==(p.lvl||0))continue;
    const cx=clamp(p.x,c.minX,c.maxX),cz=clamp(p.z,c.minZ,c.maxZ),dx=p.x-cx,dz=p.z-cz,d2=dx*dx+dz*dz;
    if(d2>=p.r*p.r)continue;
    if(d2>1e-9){const d=Math.sqrt(d2);p.x+=dx/d*(p.r-d);p.z+=dz/d*(p.r-d)}
    else{const l=p.x-c.minX,rt=c.maxX-p.x,t=p.z-c.minZ,b=c.maxZ-p.z,m=Math.min(l,rt,t,b);
      if(m===l)p.x=c.minX-p.r;else if(m===rt)p.x=c.maxX+p.r;else if(m===t)p.z=c.minZ-p.r;else p.z=c.maxZ+p.r}
  }
}

// ---------- Paper list held in your hands ----------
const paperCan=document.createElement('canvas');paperCan.width=512;paperCan.height=680;
const paperTex=new THREE.CanvasTexture(paperCan);paperTex.encoding=THREE.sRGBEncoding;paperTex.anisotropy=8;
const jit=items.map(()=>({r:(Math.random()-.5)*0.035,dx:Math.random()*12,s:Math.random()}));
const paperGrain=[];for(let i=0;i<1600;i++)paperGrain.push([Math.random()*512,Math.random()*680,Math.random()*0.07]);
function drawList(){
  const g=paperCan.getContext('2d'),W=512,H=680,F='"Caveat","Bradley Hand","Segoe Print",cursive';
  g.fillStyle='#e6dcc2';g.fillRect(0,0,W,H);
  for(const [x,y,a] of paperGrain){g.fillStyle=`rgba(120,100,60,${a})`;g.fillRect(x,y,2,2)}
  g.fillStyle='rgba(90,70,40,.14)';g.fillRect(0,H/2,W,2);g.fillStyle='rgba(255,255,255,.2)';g.fillRect(0,H/2+2,W,2);
  const gr=g.createRadialGradient(W/2,H/2,H*0.3,W/2,H/2,H*0.78);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(80,55,20,.38)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  g.fillStyle='#231a10';g.font=`700 58px ${F}`;g.fillText('To take',44,80);
  g.font=`500 40px ${F}`;
  items.forEach((it,i)=>{const y=145+i*49,j=jit[i];g.save();g.translate(44+j.dx,y);g.rotate(j.r);
    const label=(i+1)+'. '+it.name;g.fillStyle=it.taken?'#7a6e58':'#231a10';g.fillText(label,0,0);
    if(it.taken){const w=g.measureText(label).width;g.strokeStyle='#8e1616';g.lineWidth=4;g.lineCap='round';g.beginPath();g.moveTo(-6,-12);g.quadraticCurveTo(w*0.5,-18+j.s*10,w+8,-9);g.stroke()}
    g.restore()});
  g.font=`500 30px ${F}`;g.fillStyle='#5a3a22';g.fillText('out before midnight',44,H-34);
  paperTex.needsUpdate=true;
}
drawList();
if(document.fonts&&document.fonts.load)document.fonts.load('40px Caveat').then(drawList).catch(()=>{});
const paperGeo=new THREE.PlaneGeometry(0.2,0.266,10,1);
{const pa=paperGeo.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i);pa.setZ(i,-((x/0.1)**2)*0.012)}paperGeo.computeVertexNormals()}
// no glow of its own: you need light (flashlight or a lit room) to read it
const paperMat=new THREE.MeshBasicMaterial({map:paperTex,depthTest:false,side:THREE.DoubleSide,toneMapped:false});
const paperRig=new THREE.Group(),paperMesh=new THREE.Mesh(paperGeo,paperMat);paperMesh.renderOrder=999;paperRig.add(paperMesh);
const gloveMat=new THREE.MeshBasicMaterial({color:0x111113,depthTest:false,toneMapped:false});
for(const s of[-1,1]){const gl=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.035,0.08),gloveMat);gl.position.set(s*0.088,-0.118,0.012);gl.rotation.z=s*0.3;gl.renderOrder=1000;paperRig.add(gl);
  const th=new THREE.Mesh(new THREE.BoxGeometry(0.018,0.045,0.016),gloveMat);th.position.set(s*0.075,-0.095,0.02);th.renderOrder=1000;paperRig.add(th)}
paperRig.visible=false;camera.add(paperRig);
const PAPER_DOWN={p:new THREE.Vector3(0,-0.42,-0.34),r:-1.25},PAPER_UP={p:new THREE.Vector3(0,-0.145,-0.36),r:-0.36};
const FLASH_FWD=new THREE.Vector3(0,-0.1,-1),FLASH_PAPER=new THREE.Vector3(-0.02,-0.2,-0.35);

// ---------- Input ----------
const canvas=renderer.domElement;
function lock(){try{const r=canvas.requestPointerLock&&canvas.requestPointerLock();if(r&&r.catch)r.catch(()=>enableDragLook())}catch(e){enableDragLook()}}
function enableDragLook(){if(G.dragLook)return;G.dragLook=true;ui.hint.textContent='Hold the mouse button and drag to look (or use the arrow keys).'}
document.addEventListener('pointerlockerror',enableDragLook);
document.addEventListener('pointerlockchange',()=>{
  G.locked=document.pointerLockElement===canvas;
  if(G.locked){G.lockOK=true;if(ui.hint.textContent.startsWith('Hold'))ui.hint.textContent=''}
  else if(G.lockOK&&G.state==='play')setPaused(true);
});
canvas.addEventListener('mousedown',()=>{G.mouseDown=true;if(G.state==='play'&&!G.locked&&!G.dragLook)lock()});
addEventListener('mouseup',()=>G.mouseDown=false);
addEventListener('mousemove',e=>{
  if(G.state!=='play')return;
  if(G.locked||(G.dragLook&&G.mouseDown)){P.yaw-=e.movementX*0.0022*SET.sens;P.pitch=clamp(P.pitch-e.movementY*0.0022*SET.sens*(SET.invertY?-1:1),-1.45,1.45)}
});
function toggleList(){G.listUp=!G.listUp;S.paper(G.listUp);if(G.listUp&&ui.hint.textContent.includes('list'))ui.hint.textContent=''}
addEventListener('keydown',e=>{
  if(G.state==='debug')return;
  if(e.code==='Tab'){e.preventDefault();if(G.state==='play'&&!e.repeat&&!G.hidden)toggleList();return}
  keys[e.code]=true;
  if(G.state!=='play'||e.repeat)return;
  if(e.code==='KeyE')pressE();
  if(e.code==='KeyF'){G.flashOn=!G.flashOn;S.click()}
  if(e.code==='KeyR')layersKey('R');
  if(e.code==='KeyC'&&!G.hidden)P.crouch=!P.crouch;
  if(e.code==='Escape'&&!G.locked)setPaused(true);
});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyE')G.hold=null});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;G.hold=null});
function setPaused(on){
  if(G.state==='end'||G.state==='caught')return;
  G.state=on?'paused':'play';$('pause').classList.toggle('hide',!on);
  if(A.ctx){on?A.ctx.suspend():A.ctx.resume()}voicePause(on);
}
function startNight(short){
  G.limit=short?120:600;
  ui.hud.style.display='block';
  if(!A.ready)try{audioInit()}catch(e){}
  G.state='play';lock();
  layersStart();
  setTimeout(()=>toast('Ten things. Before midnight.',4),2600);
  ui.hint.innerHTML='<kbd>Tab</kbd> check your list';
}

// ---------- Looking at things, stealing, doors, hiding ----------
const ray=new THREE.Raycaster();ray.far=2.3;
const center=new THREE.Vector2(0,0),rayTargets=solids.concat(hitboxes);
let focus=null;
function findFocus(){
  ray.setFromCamera(center,camera);
  for(const h of ray.intersectObjects(rayTargets,false)){
    const it=h.object.userData.interact;
    if(it){if(it.kind==='item'&&it.item.taken)continue;return it}
    return null;
  }
  return null;
}
function pressE(){
  if(G.hidden){leaveHide();return}
  if(!focus)return;
  if(layersPressE(focus))return;
  if(focus.kind==='item'){if(focus.item.onList)G.hold={kind:'item',target:focus.item,t:0,dur:HOLD[focus.item.w]};else toast('That\'s not on your list.',1.6)}
  else if(focus.kind==='door'){
    const d=focus.door,closing=d.target!==0;d.target=closing?0:OPEN;
    S.creak(d.x,d.z,0.18);if(closing)setTimeout(()=>S.thud(d.x,d.z,0.35),380);
    makeNoise(d.x,d.z,closing?0.55:0.28,closing?'door shut':'door opened');
  }else if(focus.kind==='exit'){
    if(G.frontBlocked){toast(O.mode==='arriving'||O.mode==='away'?'Headlights in the drive. Not that way.':'He\'s right there.',2.5);return}
    if(O.mode==='away'){G.leftBeforeMidnight=true;endGame('escaped');return}
    G.hold={kind:'exit',t:0,dur:2.2};S.lock(12,18);makeNoise(12,17.6,1.0,'front door');toast('The lock is loud...',2);
  }else if(focus.kind==='hide')enterHide(focus.hide);
}
function finishHold(){
  const h=G.hold;G.hold=null;
  if(h.kind==='item'){
    const it=h.target;it.taken=true;scene.remove(it.group);G.stolen++;drawList();
    evidence.push({x:it.spot.x,y:it.spot.y,z:it.spot.z,lvl:it.spot.lvl||0,seen:false,name:it.name});
    S.rustle();if(it.w==='h'){S.clink();makeNoise(it.spot.x,it.spot.z,0.32,'lifted something heavy')}
    toast(G.stolen===10?'Everything on the list. Get to the front door.':'Took the '+it.name.toLowerCase()+'.',2.5);
  }else if(h.kind==='exit'){S.creak(12,18,0.35);endGame('escaped')}
  else if(h.done)h.done();
}
function enterHide(h){
  G.hidden=h;G.listUp=false;P.crouch=false;
  // did he watch you do it?
  G.sawHide=(O.mode!=='away'&&(O.seesPlayer||(O.mode==='chasing'&&O.lostT<0.8&&Math.hypot(O.x-P.x,O.z-P.z)<9)))?h:null;
  P.lvl=h.lvl||0;P.base=LV(P.lvl);P.yaw=h.yaw;P.pitch=0;S.creak(h.cx,h.cz,0.15);makeNoise(h.cx,h.cz,0.15,'hid');setMuffled(true);
  ui.mask.className='mask '+h.mask;ui.hint.innerHTML='<kbd>E</kbd> come out';
}
function leaveHide(){
  const h=G.hidden;G.hidden=null;G.sawHide=null;P.x=h.ax;P.z=h.az;collide(P);P.yaw=h.faceYaw+Math.PI;
  S.creak(h.cx,h.cz,0.15);makeNoise(h.cx,h.cz,0.2,'came out');setMuffled(false);ui.mask.className='mask';ui.hint.textContent='';
}
function ownerFoundYou(inHide){
  if(G.state!=='play')return;
  G.state='caught';G.caughtT=0;G.listUp=false;G.hold=null;O.anim='lunge';O.moving=false;S.caught();chaseMusicOn(false);if(O.form==='man')setTimeout(()=>sayOne(LINES.caught,{urgent:true,force:true}),350);else screamPeak();
  if(inHide){ui.mask.className='mask';G.alert=1}
}
let lastPrompt=null;
function setPrompt(t){ // "[Hold E]  Steal x" -> keycap + text
  if(t===lastPrompt)return;lastPrompt=t;ui.prompt.textContent='';ui.prompt.classList.toggle('on',!!t);if(!t)return;
  const m=t.match(/^\[(.+?)\]\s*(.*)$/);
  if(m){for(const part of t.split(/\s{3,}(?=\[)/)){const q=part.match(/^\[(.+?)\]\s*(.*)$/);if(!q)continue;const k=document.createElement('kbd');k.textContent=q[1];const sp=document.createElement('span');sp.textContent=q[2]+' ';ui.prompt.append(k,sp)}}
  else{const sp=document.createElement('span');sp.textContent=t;ui.prompt.append(sp)}
}
function promptFor(f){
  if(G.hidden)return'';
  if(!f)return'';
  const lp=layersPrompt(f);if(lp!==null)return lp;
  if(f.kind==='item')return f.item.onList?'[Hold E]  Steal '+f.item.name.toLowerCase():f.item.name+'  (not on your list)';
  if(f.kind==='door')return f.door.target===0?'[E]  Open door':'[E]  Close door';
  if(f.kind==='exit')return G.frontBlocked?'Not now':(O.mode==='away'?`[E]  Leave the house (${G.stolen}/10)`:`[Hold E]  Unlock and leave (${G.stolen}/10). Loud!`);
  if(f.kind==='hide')return'[E]  Hide in '+f.hide.name;
  return'';
}

// ---------- The night: midnight, the car, the owner ----------
function startArrival(){
  G.arrival=0;
  const ev=G.arrivalEvents=[];
  for(let i=0;i<12;i++)ev.push([i*1.7,()=>S.chime()]);
  ev.push([0.2,()=>toast('The clock is striking midnight.',4)]);
  ev.push([5,()=>{car.g.visible=true;car.active=true;setCarLights(true,0);engineStart()}]);
  ev.push([9.5,()=>{G.frontBlocked=true;S.sting();toast('Headlights.',3)}]);
  ev.push([16,()=>engineStop()]);
  ev.push([16.7,()=>{setCarLights(false);S.carOff()}]); // keys out: everything goes dark at once
  ev.push([17.4,()=>{S.thud(car.x,car.z,0.9);ownerArrive()}]);
  ev.push([24.5,()=>S.keys(12,18.6)]);
  ev.push([26,()=>S.lock(12,18.4)]);
  ev.push([27,()=>{frontDoor.target=1.3;S.creak(12,18,0.3);ownerEnter();toast("He's home.",3)}]);
  ev.sort((a,b)=>a[0]-b[0]);
}
function updateArrival(dt){
  if(G.arrival<0)return;
  G.arrival+=dt;
  while(G.arrivalEvents.length&&G.arrivalEvents[0][0]<=G.arrival){try{G.arrivalEvents.shift()[1]()}catch(e){console.error(e)}}
  if(car.active&&G.arrival<16.7){
    const t=clamp((G.arrival-5)/11,0,1),e=1-(1-t)**2.4;placeCar(e);
    const ramp=clamp((G.arrival-5)/2.5,0,1);setCarLights(true,ramp*(0.9+0.1*Math.sin(G.arrival*40)));
    if(engine)setPos(engine.p,car.x,0.6,car.z);
    if(G.arrival<16&&Math.random()<dt*14&&t>0.55)S.gravel(car.x,car.z,0.35);
  }
  updateHeadBeams();
  if(G.frontBlocked&&O.mode!=='away'&&O.mode!=='arriving'&&O.mode!=='enter'&&Math.hypot(O.x-12,O.z-18)>4)G.frontBlocked=false;
}

// ---------- End of night ----------
function endGame(how){
  if(G.state==='end')return;
  G.state='end';ui.hud.style.display='none';
  if(document.exitPointerLock)document.exitPointerLock();
  if(engine)engineStop();for(const k in A.loops)stopLoop(k);chaseMusicOn(false);setMuffled(false);setTimeout(voiceStop,1500);setTimeout(screamStop,1200);
  const t=$('endTitle'),p=$('endText'),st=$('endStats');
  const rows=[];let score=0,rank;
  if(how==='escaped'){
    const left=G.leftBeforeMidnight?Math.max(0,Math.round(G.limit-G.clock)):0;
    const nerve=O.mode!=='away'?150:0,ghost=G.spotted===0?250:0;
    score=G.stolen*100+left+nerve+ghost-G.spotted*75;
    rows.push(['Items taken',`${G.stolen} of 10`,G.stolen*100]);
    if(left)rows.push(['Time to spare',`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`,left]);
    if(nerve)rows.push(['Got out with him home','',nerve]);
    rows.push(['Times he chased you',String(G.spotted),G.spotted?-G.spotted*75:0]);
    if(ghost)rows.push(['Never seen','',ghost]);
    rank=G.stolen===10&&G.spotted===0?'Ghost':score>=1100?'Professional':score>=800?'Burglar':score>=500?'Opportunist':score>=200?'Amateur':'Tourist';
    t.textContent=rank==='Ghost'?'A ghost.':G.stolen===10?'A clean job.':'You slipped out.';
    p.textContent=G.stolen===10?`All ten items, out the door at ${fmtClock()}. ${O.mode==='away'?'He\'ll come home to a house that feels slightly wrong.':(G.spotted?'He knows someone was here.':'He never knew you were there.')}`
      :`You left at ${fmtClock()} with ${G.stolen} of 10 items.`;
  }else if(how==='police'){
    rank='Caught';t.textContent='Blue lights in the drive.';
    p.textContent=`${fmtClock()}. The neighbours called it in. You had ${G.stolen} of 10 items.`;
    rows.push(['Items taken',`${G.stolen} of 10`,'']);rows.push(['Lights the neighbours saw',String(NB.seen),'']);
  }else{
    rank='Caught';t.textContent='He found you.';
    p.textContent=`${fmtClock()}. You had ${G.stolen} of 10 items.`;
    rows.push(['Items taken',`${G.stolen} of 10`,'']);rows.push(['Times he chased you',String(G.spotted),'']);
  }
  let best=0;try{best=+localStorage.getItem('uncThiefBest')||0;if(score>best)localStorage.setItem('uncThiefBest',String(score))}catch(e){}
  st.innerHTML='';
  for(const [a,b,c] of rows){const r=document.createElement('div');r.className='row';const s1=document.createElement('span');s1.textContent=a+(b?' · '+b:'');const s2=document.createElement('b');s2.textContent=c===''?'':(c>0?'+':'')+c;r.append(s1,s2);st.append(r)}
  const tot=document.createElement('div');tot.className='row total';const a1=document.createElement('span');a1.textContent='Rank: '+rank;const a2=document.createElement('b');a2.textContent=how==='escaped'?String(score):'—';tot.append(a1,a2);st.append(tot);
  $('endMeta').textContent=`Night #${SEED} · ${fmtClock()} · ${how==='escaped'?'Suspect left the premises':'Suspect apprehended'}`;
  $('endRank').textContent=rank;$('endRank').className='stamp '+(how==='escaped'?'ok':'bad');
  $('endSeed').textContent=`Night #${SEED}`+(best?` · Best score ${Math.max(best,score)}`:'');
  $('endScr').classList.remove('hide');
  reportResult(how,score);
}
// The shelf's score pad: one result per night (see GAME-CONTRACT.md)
function reportResult(how,score){
  let prof={},cid='';try{prof=JSON.parse(localStorage.getItem('arcade:profile')||'{}');cid=localStorage.getItem('arcade:cid')||''}catch(e){}
  const won=how==='escaped',detail={type:'arcade:result',v:1,game:'unconventional-thief',matchId:'local-'+SEED+'-'+Date.now(),mode:'bots',rounds:1,
    players:[{name:prof.name||'Thief',cid,bot:false,local:true,place:won?1:2,won,score:won?score:0},{name:'The owner',cid:'owner',bot:true,local:false,place:won?2:1,won:!won,score:0}]};
  try{if(window.parent!==window)window.parent.postMessage(detail,'*')}catch(e){}
  try{window.dispatchEvent(new CustomEvent('arcade:result',{detail}))}catch(e){}
}

// ---------- Main loop ----------
let last=performance.now(),tvFlick=0;
// film grain: a few noise frames, shuffled every 50 ms
const grainEl=$('grain'),grainFrames=[];
for(let i=0;i<6;i++){const c=document.createElement('canvas');c.width=c.height=220;const g=c.getContext('2d'),im=g.createImageData(220,220);
  for(let j=0;j<im.data.length;j+=4){const v=Math.random()*255;im.data[j]=im.data[j+1]=im.data[j+2]=v;im.data[j+3]=Math.random()<0.55?Math.random()*70:0}
  g.putImageData(im,0,0);grainFrames.push(`url(${c.toDataURL()})`)}
let grainI=0,grainT=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(0.05,(now-last)/1000);last=now;
  grainT+=dt;if(grainT>0.05){grainT=0;grainI=(grainI+1)%grainFrames.length;grainEl.style.backgroundImage=grainFrames[grainI];grainEl.style.backgroundPosition=`${(Math.random()*220)|0}px ${(Math.random()*220)|0}px`;grainEl.style.opacity=O.mode==='chasing'?0.5:0.32}
  updateSubs(dt);
  if(G.state==='play'&&DBG.speed>1){for(let i=0;i<DBG.speed;i++)step(dt,now/1000)}else step(dt,now/1000);
  if(typeof renderFrame==='function')renderFrame(dt);else renderer.render(scene,camera);
}
function step(dt,ts){
  pend.rotation.x=Math.sin(ts*Math.PI)*0.12;
  swing.rotation.x=Math.sin(ts*0.7)*0.08;swing.rotation.z=Math.sin(ts*0.43)*0.05;
  const cloud=0.62+0.25*Math.sin(ts*0.11)+0.13*Math.sin(ts*0.37+1.3);
  moon.intensity=1.15*cloud;beamMat.uniforms.uI.value=0.07*cloud;dustMat.opacity=0.6*cloud;
  updateDust(ts);
  fireLight.intensity=0.7+Math.sin(ts*7.3)*0.08+Math.sin(ts*13.1)*0.06+(Math.random()-0.5)*0.12;
  if(tvOn){tvFlick-=dt;if(tvFlick<=0){tvFlick=mr(0.08,0.35);const c=new THREE.Color().setHSL(mr(0.52,0.68),mr(0.25,0.6),mr(0.22,0.45));tvMat.emissive.copy(c);tvMat.emissiveIntensity=mr(0.22,0.45);tvLight.color.copy(c);tvLight.intensity=mr(0.5,1.3)}}
  updateRoomLights(dt);

  if(G.state==='play'){
    G.clock+=dt;
    G.tickAcc+=dt;if(G.tickAcc>=1){G.tickAcc-=1;G.tock=!G.tock;S.tick(G.tock)}
    setClockHands(secondsOfDay());
    if(G.clock>=G.limit&&G.arrival<0)startArrival();
    updateArrival(dt);
    if(A.ready){const T=G.timers;for(const k in T)T[k]-=dt;
      if(T.creak<=0){T.creak=mr(12,35);const r=mpick(ROOMS);S.creak(mr(r.x0,r.x1),mr(r.z0,r.z1),0.07)}
      if(T.pop<=0){T.pop=mr(0.06,0.7);S.pop()}
      if(T.drip<=0){T.drip=mr(1.8,4.5);S.drip()}
      if(T.wind<=0){T.wind=mr(18,40);S.wind()}
      if(T.owl<=0){T.owl=mr(40,90);S.owl()}}
    // list in hand
    G.listT=clamp(G.listT+(G.listUp?dt:-dt)*3.2,0,1);const le=ease(G.listT);
    paperRig.visible=G.listT>0.001;
    if(paperRig.visible){paperRig.position.lerpVectors(PAPER_DOWN.p,PAPER_UP.p,le);paperRig.rotation.x=PAPER_DOWN.r+(PAPER_UP.r-PAPER_DOWN.r)*le;paperRig.rotation.z=Math.sin(ts*1.3)*0.012;paperRig.position.y+=Math.sin(P.bob)*0.006}
    const readable=G.flashOn?0.92:(P.lvl===0&&isLitAt(P.x,P.z)?0.75:0.035);paperMat.color.setScalar(readable);gloveMat.color.setScalar(readable>0.5?0.05:0.012);
    flash.target.position.lerpVectors(FLASH_FWD,FLASH_PAPER,le);
    // movement (or peeking out of a hiding place)
    let moving=false,run=false;
    if(G.hidden){
      const h=G.hidden;
      if(keys.ArrowLeft)P.yaw+=dt*1.5;if(keys.ArrowRight)P.yaw-=dt*1.5;
      P.yaw=h.yaw+clamp(angLerp(0,P.yaw-h.yaw,1),-0.7,0.7);P.pitch=clamp(P.pitch,-0.35,0.35);
      P.eye=h.view[1]-P.base;camera.position.set(h.view[0],h.view[1],h.view[2]);P.x=h.view[0];P.z=h.view[2];
      camera.rotation.y=P.yaw;camera.rotation.x=P.pitch;
    }else{
      if(keys.ArrowLeft)P.yaw+=dt*2;if(keys.ArrowRight)P.yaw-=dt*2;
      if(keys.ArrowUp)P.pitch=clamp(P.pitch+dt*1.5,-1.45,1.45);if(keys.ArrowDown)P.pitch=clamp(P.pitch-dt*1.5,-1.45,1.45);
      const f=(keys.KeyW?1:0)-(keys.KeyS?1:0),s=(keys.KeyD?1:0)-(keys.KeyA?1:0);
      moving=!!(f||s);
      run=(keys.ShiftLeft||keys.ShiftRight)&&!P.crouch&&f>0&&!G.listUp&&!P.tired;
      if(run){P.stam=Math.max(0,P.stam-dt/6);if(P.stam<=0){P.tired=true;S.breath()}}else P.stam=Math.min(1,P.stam+dt/9);
      if(P.tired&&P.stam>0.35)P.tired=false;
      const speed=(P.crouch?1.2:run?3.9:2.2)*(1-0.45*le)*(G.hold?0.3:1);
      let mx=0,mz=0;
      if(moving){const fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),rx=Math.cos(P.yaw),rz=-Math.sin(P.yaw);mx=fx*f+rx*s;mz=fz*f+rz*s;const l=Math.hypot(mx,mz);mx/=l;mz/=l}
      P.x+=mx*speed*dt;P.z+=mz*speed*dt;if(!DBG.noclip)collide(P);if(DBG.stamina){P.stam=1;P.tired=false}
      if(moving){P.bob+=dt*speed*3.2;P.stepT-=dt*speed;if(P.stepT<=0){P.stepT=1.25;S.step(run?1:P.crouch?0:0.35);if(run)makeNoise(P.x,P.z,0.55,'running');else if(!P.crouch)makeNoise(P.x,P.z,0.16,'footsteps')}}
      // creaky boards: same spots every night
      let on=-1;if(P.lvl===0)CREAKS.forEach(([cx,cz],i)=>{if(Math.hypot(cx-P.x,cz-P.z)<0.32)on=i});
      if(on>=0&&on!==P.board&&moving){const loud=run?0.9:P.crouch?0.3:0.6;S.board(on,P.x,P.z,0.2+loud*0.35);makeNoise(P.x,P.z,loud,'floorboard')}
      P.board=on;
      P.eye+=((P.crouch?0.72:1.6)-P.eye)*Math.min(1,dt*10);
      camera.position.set(P.x,P.base+P.eye+Math.sin(P.bob)*0.035*(moving?1:0),P.z);
      camera.rotation.y=P.yaw;camera.rotation.x=clamp(P.pitch-0.32*le,-1.5,1.5);
    }
    const fl=G.flashOn&&!G.hidden?(Math.random()<0.004?0.5:1.7):0;flash.intensity=fl;spill.intensity=fl?0.28:0;
    for(const d of doors){d.angle+=(d.target-d.angle)*Math.min(1,dt*7);d.pivot.rotation.y=d.base+d.swing*d.angle;d.col.on=Math.abs(d.angle)<0.35}
    // hold-to-steal / unlock
    if(G.hold){
      if(G.hold.focus){if(focus!==G.hold.focus){G.hold.cancel&&G.hold.cancel();G.hold=null}else{G.hold.t+=dt;G.hold.tick&&G.hold.tick(dt);if(G.hold.t>=G.hold.dur)finishHold()}}
      else if(G.hold.kind==='item'&&(!focus||focus.kind!=='item'||focus.item!==G.hold.target))G.hold=null;
      else if(G.hold.kind==='exit'&&(!focus||focus.kind!=='exit'))G.hold=null;
      else{G.hold.t+=dt;if(G.hold.kind==='exit'&&Math.random()<dt*1.5){S.creak(12,18,0.1);makeNoise(12,17.6,0.6,'door')}if(G.hold.t>=G.hold.dur)finishHold()}
    }
    // the owner
    updateOwner(dt,ts);
    layersStep(dt,ts);
    // heartbeat, breathing, vignette
    const dist=O.mode==='away'?99:Math.hypot(O.x-P.x,O.z-P.z),near=clamp(1-dist/9,0,1);
    const danger=Math.max(G.alert,near*0.6,O.mode==='chasing'?0.8:0);
    ui.vig.style.opacity=Math.max(G.alert*0.95,O.mode==='chasing'?0.55+Math.sin(ts*6)*0.1:0).toFixed(3);
    G.hbT-=dt;if(danger>0.08&&G.hbT<=0){S.heart(0.4+danger*0.8);G.hbT=1.15-0.7*danger}
    if(G.hidden&&dist<6){G.breathT-=dt;if(G.breathT<=0){G.breathT=mr(2.2,3.2);S.breath()}}
    // HUD
    focus=G.hidden?null:findFocus();setPrompt(promptFor(focus));ui.cross.classList.toggle('on',!!focus);
    const hp=G.hold?G.hold.t/G.hold.dur:0;ui.ringWrap.style.opacity=G.hold?1:0;ui.ring.style.strokeDashoffset=(113*(1-hp)).toFixed(1);
    ui.stam.style.opacity=P.stam<0.99?0.8:0;ui.stamFill.style.width=(P.stam*100).toFixed(0)+'%';ui.stamFill.classList.toggle('tired',P.tired);
    ui.watch.style.opacity=le.toFixed(2);ui.watch.textContent=fmtClock()+'  ·  '+G.stolen+' of 10'+(O.mode!=='away'?'  ·  he\'s home':'');
    ui.watch.classList.toggle('late',G.limit-G.clock<60);
    const r=P.lvl?{name:lvlName(P.lvl)}:roomAt(P.x,P.z);ui.room.textContent=G.hidden?'Hiding in '+G.hidden.name:(r?r.name:'');
    updateListener(P.x,P.base+P.eye,P.z,P.yaw);
  }else if(G.state==='caught'){
    G.caughtT+=dt;
    const hx=O.x,hz=O.z,hy=O.eyeY;
    const ty=Math.atan2(-(hx-camera.position.x),-(hz-camera.position.z)),tp=Math.atan2(hy-camera.position.y,Math.hypot(hx-camera.position.x,hz-camera.position.z));
    P.yaw=angLerp(P.yaw,ty,Math.min(1,dt*7));P.pitch+=(tp-P.pitch)*Math.min(1,dt*7);
    camera.rotation.y=P.yaw;camera.rotation.x=P.pitch;
    O.yaw=angLerp(O.yaw,Math.atan2(camera.position.x-O.x,camera.position.z-O.z),Math.min(1,dt*8));
    const dd=Math.hypot(camera.position.x-O.x,camera.position.z-O.z);if(dd>(O.form==='man'?0.9:1.5)){O.x+=(camera.position.x-O.x)/dd*dt*2.5;O.z+=(camera.position.z-O.z)/dd*dt*2.5}
    O.moving=false;O.anim='lunge';if(O.form==='man')animateOwner(dt,ts);updateMonster(dt,ts);
    flash.target.position.copy(FLASH_FWD);paperRig.visible=false;ui.vig.style.opacity=1;
    if(G.caughtT>1.0)$('fade').style.opacity=1;
    if(G.caughtT>2.4)endGame('caught');
  }else if(G.state==='menu'){
    // title screen: a slow, breathing drift through the entry toward the clock and his portrait
    const u=0.5-0.5*Math.cos(ts*0.09);camera.position.set(11.0+1.1*u,1.55+Math.sin(ts*0.6)*0.015,15.8-2.6*u);
    camera.rotation.y=Math.atan2(-(13.4-camera.position.x),-(12.2-camera.position.z))+Math.sin(ts*0.23)*0.12;camera.rotation.x=0.02+Math.sin(ts*0.31)*0.02;
  }else if(G.state==='end'){
    for(const d of doors){d.angle+=(d.target-d.angle)*Math.min(1,dt*3);d.pivot.rotation.y=d.base+d.swing*d.angle}
  }
}
setClockHands(secondsOfDay());
requestAnimationFrame(frame);

// test hooks (harmless in play): lets automated checks drive the game
window.__thief={PLAN,PORTALS,DOG,nb:()=>NB,WIN:()=>BREAK,usePortal:(...a)=>playerPortal(...a),G,O,P,POIS,HIDES,items,decoys,findPath,step,startChase,startSearch,startCurious,ownerArrive,ownerEnter,startIdle,enterHide,leaveHide,makeNoise,skipTo:s=>{G.clock=s}};
