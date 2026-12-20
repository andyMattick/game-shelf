// =====================================================================
//  Layers (Andy's Dec 20 additions to Sam's game):
//  the break-in from the yard, lockpick and oil can, the cellar key,
//  getting between floors, the dog in its crate, the neighbours who
//  notice lights, and the police they call.
// =====================================================================

const TOOLS={oil:3,key:false};
const BREAK={inside:false,wasInside:false,wins:[],front:{locked:!PLAN.frontUnlocked,pickT:0},entered:null};
const NB={level:0,seen:0,expose:0,cd:0,stage:0,police:-1,here:false,siren:null};
const outsideHouse=()=>P.lvl===0&&!(P.x>0&&P.x<24&&P.z>0&&P.z<18);
const invis=()=>new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false});

// ---------- Windows you can try from outside (one is unlatched tonight) ----------
{
  const probe=(x,z)=>{const p={x,z,r:0.3,lvl:0};collide(p);return Math.hypot(p.x-x,p.z-z)<0.05};
  for(const w of windows){
    const out=-w.inward,c=(w.a+w.b)/2,wide=w.b-w.a;
    const cx=w.horiz?c:w.fixed,cz=w.horiz?w.fixed:c,nx=w.horiz?0:out,nz=w.horiz?out:0;
    const hb=box(w.horiz?wide:0.06,w.top-w.sill,w.horiz?0.06:wide,invis(),cx+nx*0.14,(w.sill+w.top)/2,cz+nz*0.14,{solid:false,cast:false});
    const W={w,cx,cz,nx,nz,latched:true,tried:false,open:false,
      inn:{x:cx-nx*0.85,z:cz-nz*0.85},out:{x:cx+nx*0.9,z:cz+nz*0.9},ok:wide>=0.8&&w.sill<=1.0};
    W.ok=W.ok&&probe(W.inn.x,W.inn.z)&&probe(W.out.x,W.out.z);
    hb.userData.interact={kind:'window',win:W};rayTargets.push(hb);BREAK.wins.push(W);
  }
  const ok=BREAK.wins.filter(W=>W.ok);
  if(ok.length)ok[Math.floor(PLAN.winPick*ok.length)%ok.length].latched=false;
}

// ---------- The locked inside door, the hides upstairs and down, the cellar key ----------
{
  const inner=doors.filter(d=>!d.front);
  if(PLAN.lockedDoor>=0&&inner.length){const d=inner[PLAN.lockedDoor%inner.length];d.locked=true;d.angle=d.target=0;d.mem=false;d.pickT=0}
  for(const h of HIDES)if(h.lvl)h.mesh.userData.interact={kind:'hide',hide:h};
  for(const p of PORTALS){rayTargets.push(p.hatch);if(p.stairs)rayTargets.push(p.stairs);if(p.rim)rayTargets.push(p.rim)}
}
let cellarKey=null;
if(PLAN.cellar){
  const free=order.filter(s=>!used.has(s)&&!s.lvl&&s.y<1.5);
  const s=free[Math.floor(rand()*free.length)];
  if(s){used.add(s);
    const g=buildModel(g=>{pt(g,IG.T(.014,.003),IM.brass,0,.003,0,Math.PI/2);pt(g,IG.B(.06,.005,.01),IM.brass,.035,.003,0);pt(g,IG.B(.006,.006,.016),IM.brass,.062,.003,.008);
      pt(g,IG.B(.045,.002,.03),mat(0x8a1a14,.9),-.035,.002,.012,0,.4);});
    g.position.set(s.x,s.y,s.z);g.rotation.y=rand()*6;scene.add(g);
    const hb=new THREE.Mesh(new THREE.SphereGeometry(0.15,8,6),invis());hb.position.y=0.07;g.add(hb);
    hb.userData.interact={kind:'ckey'};rayTargets.push(hb);cellarKey={g,hb,spot:s};
  }
}

// ---------- Getting between floors ----------
function openPortal(p,byOwner){
  if(p.open)return;p.open=true;
  if(p.attic){const u=p.attic.userData;u.pivot.rotation.x=1.45;u.ladder.visible=true;u.hole.visible=true;S.creak(6.5,8.5,0.4);
    evidence.push({x:6.5,y:2.4,z:8.8,lvl:0,seen:!!byOwner,name:null})}
  else{p.locked=false;const u=cellarHatch.userData;u.lid.material=new THREE.MeshBasicMaterial({color:0x020203});u.lock.visible=false;
    if(!u.prop){u.prop=box(0.9,0.9,0.04,mat(0x3a2818,.8),8.7,0.45,1.72,{solid:false});}
    S.creak(8.7,2.2,0.3);evidence.push({x:8.7,y:0.05,z:2.2,lvl:0,seen:!!byOwner,name:null})}
}
let portalBusy=false;
function playerPortal(p){
  if(portalBusy)return;portalBusy=true;
  const from=P.lvl,to=from===0?p.lvl:0,s=to===0?p.up:p.down,fade=$('fade');
  makeNoise(P.x,P.z,0.3,'ladder',from);S.creak(P.x,P.z,0.2);
  fade.style.transition='opacity .25s';fade.style.opacity=1;G.hold=null;
  setTimeout(()=>{
    P.lvl=to;P.base=LV(to);P.x=s.x;P.z=s.z;P.yaw=s.yaw;P.pitch=0;P.crouch=false;P.board=-1;collide(P);
    if(O.mode==='chasing'&&(O.seesPlayer||O.lostT<1.5))O.lkp={x:s.x,z:s.z,lvl:to};
    fade.style.opacity=0;setTimeout(()=>{fade.style.transition='';portalBusy=false},300);
  },280);
}

// ---------- Prompts and the E key for the new things ----------
function pickHold(f,target,dur,where,done){
  G.hold={kind:'pick',focus:f,t:target.pickT||0,dur,
    tick:dt=>{target.pickT=G.hold.t;G.hold.tickT=(G.hold.tickT||0)-dt;if(G.hold.tickT<=0){G.hold.tickT=mr(0.25,0.55);S.click(where.x,where.z);if(Math.random()<0.35)makeNoise(where.x,where.z,0.1,'lockpick')}},
    done:()=>{target.pickT=0;S.lock(where.x,where.z);done()}};
}
function layersPrompt(f){
  const out=outsideHouse();
  switch(f.kind){
    case 'window':{const W=f.win;
      if(out)return W.latched?(W.tried?'Latched':'[E]  Try the window'):'[Hold E]  Climb in';
      return W===BREAK.entered||!W.latched?'[Hold E]  Climb out':'';}
    case 'exit':
      if(!out)return null;
      if(BREAK.front.locked)return O.mode==='away'||O.mode==='arriving'?'[Hold E]  Pick the lock':'Locked';
      return frontDoor.target===0?'[E]  Open the door':'';
    case 'door':{const d=f.door;
      if(d.locked)return'[Hold E]  Pick the lock';
      const base=d.target===0?'[E]  Open door':'[E]  Close door';
      return d.oiled?base+' (oiled)':TOOLS.oil>0?base+'   [R]  Oil the hinges':base;}
    case 'portal':{const p=f.p;
      if(p.lvl===-1){if(f.from===-1)return'[E]  Up to the laundry';
        if(p.locked)return TOOLS.key?'[Hold E]  Unlock the padlock':'Padlocked';return'[E]  Down to the cellar'}
      if(f.from===1)return'[E]  Climb down';
      return p.open?'[E]  Climb into the attic':'[E]  Pull down the ladder';}
    case 'ckey':return'[E]  Take the key (cellar)';
  }
  return null;
}
function layersPressE(f){
  const out=outsideHouse();
  switch(f.kind){
    case 'window':{const W=f.win;
      if(out){
        if(W.latched){if(!W.tried){W.tried=true;S.thud(W.cx,W.cz,0.12);noiseHit(panner(W.cx,1.4,W.cz),'bandpass',1400,4,0.25,0.06);makeNoise(W.cx,W.cz,0.18,'window');toast('Latched.',1.5)}return true}
        G.hold={kind:'climb',focus:f,t:0,dur:1.4,done:()=>{S.rustle();P.x=W.inn.x;P.z=W.inn.z;P.yaw=Math.atan2(W.nx,W.nz);P.crouch=true;collide(P);
          if(!W.open){W.open=true;BREAK.entered=W;evidence.push({x:W.inn.x,y:1.2,z:W.inn.z,lvl:0,seen:false,name:null})}makeNoise(W.cx,W.cz,0.2,'window')}};
        return true;
      }
      if(W===BREAK.entered||!W.latched)G.hold={kind:'climb',focus:f,t:0,dur:1.2,done:()=>{G.leftBeforeMidnight=O.mode==='away';endGame('escaped')}};
      return true;}
    case 'exit':
      if(!out)return false;
      if(BREAK.front.locked){if(O.mode==='away'||O.mode==='arriving')pickHold(f,BREAK.front,5,{x:12,z:18.3},()=>{BREAK.front.locked=false;toast('Click. It\'s open.',2)});else toast('Locked.',1.5);return true}
      if(frontDoor.target===0){frontDoor.target=OPEN;S.creak(12,18,0.2);makeNoise(12,18.3,0.28,'front door')}
      return true;
    case 'door':{const d=f.door;
      if(d.locked){pickHold(f,d,3.5,d,()=>{d.locked=false;toast('Unlocked.',1.5)});return true}
      if(!d.oiled)return false;
      const closing=d.target!==0;d.target=closing?0:OPEN;
      makeNoise(d.x,d.z,closing?0.12:0.03,closing?'door shut':'door opened');if(closing)setTimeout(()=>S.thud(d.x,d.z,0.12),380);
      return true;}
    case 'portal':{const p=f.p;
      if(p.lvl===-1&&f.from===0&&p.locked){
        if(!TOOLS.key){toast('A padlock. The key is somewhere in the house.',2.6);S.click(8.7,2.2);return true}
        G.hold={kind:'unlock',focus:f,t:0,dur:1.2,done:()=>{S.lock(8.7,2.2);openPortal(p);makeNoise(8.7,2.2,0.25,'padlock')}};return true}
      if(p.lvl===1&&f.from===0&&!p.open){openPortal(p);makeNoise(6.5,8.5,0.45,'ladder');return true}
      playerPortal(p);return true;}
    case 'ckey':
      TOOLS.key=true;scene.remove(cellarKey.g);{const i=rayTargets.indexOf(cellarKey.hb);if(i>=0)rayTargets.splice(i,1)}S.keys(P.x,P.z);toast('A key on a red tag: CELLAR.',2.6);drawTools();return true;
  }
  return false;
}
function layersKey(k){
  if(k!=='R'||G.state!=='play'||!focus)return;
  if(focus.kind==='door'&&!focus.door.oiled&&!focus.door.locked){
    if(TOOLS.oil<=0){toast('The oil can is empty.',1.6);return}
    TOOLS.oil--;focus.door.oiled=true;
    for(let i=0;i<3;i++)noiseHit(A.master,'highpass',3000,0.7,0.05,0.06,i*0.09);
    toast(TOOLS.oil?`Hinges oiled. ${TOOLS.oil} left.`:'Hinges oiled. That was the last of it.',1.8);drawTools();
  }
}

// ---------- The dog ----------
function sBark(x,z,big){if(!A.ready)return;const p=panner(x,0.5,z,2,1.05);tone(p,big?430:520,0.55,0.14,'sawtooth',0,big?240:300);noiseHit(p,'bandpass',900,1.2,0.45,0.1);tone(p,180,0.3,0.1,'square',0.01,120)}
function updateDog(dt,ts){
  const D=DOG;D.cd-=dt;
  const same=P.lvl===0&&!G.hidden,d=Math.hypot(P.x-D.x,P.z-D.z);
  const lookX=-Math.sin(P.yaw),lookZ=-Math.cos(P.yaw),lit=G.flashOn&&same&&d<5&&((D.x-P.x)*lookX+(D.z-P.z)*lookZ)/(d||1)>0.92;
  const moving=keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD,run=moving&&(keys.ShiftLeft||keys.ShiftRight)&&!P.crouch;
  const R=run?5:P.crouch?1.2:moving?2.6:1.8;
  const triggered=same&&(d<R||lit);
  if(triggered&&D.cd<=0&&D.state!=='bark'){
    D.state='bark';D.bark=0;D.left=3+((Math.random()*3)|0);D.cd=4.5;
    if(O.mode==='away'){NB.level+=0.4;nbStage()}
  }
  if(D.state==='bark'){
    D.bark-=dt;if(D.bark<=0){D.bark=mr(0.32,0.55);D.left--;sBark(D.x,D.z,D.left%2);makeNoise(D.x,D.z,0.7,'dog barking',0);D.jerk=1;
      if(D.left<=0){D.state='alert';D.t=6}}
  }else if(D.state==='alert'){D.t-=dt;if(D.t<=0&&!triggered)D.state='sleep'}
  // pose
  const up=D.state!=='sleep';D.pose=(D.pose||0)+((up?1:0)-(D.pose||0))*Math.min(1,dt*4);
  D.body.position.y=-0.1*(1-D.pose);for(const l of D.legs)l.scale.y=0.3+0.7*D.pose;
  D.jerk=Math.max(0,(D.jerk||0)-dt*6);
  const want=up&&same?Math.atan2(P.x-D.x,P.z-D.z)-D.yaw:0;
  D.head.rotation.y=angLerp(D.head.rotation.y,clamp(angLerp(0,want,1),-0.9,0.9),Math.min(1,dt*5));
  D.head.rotation.x=up?-0.25*D.jerk:0.5;
  D.tail.rotation.z=up?Math.sin(ts*(D.state==='bark'?20:6))*0.4:0;
  D.eyes.color.setHex(lit?0x8a7a40:0x0a0806);
}

// ---------- The neighbours ----------
const nbEl=document.createElement('div');nbEl.id='nbEye';
nbEl.style.cssText='position:absolute;right:22px;top:18px;font:600 15px var(--lcd,monospace);color:#e8dfc8;letter-spacing:.12em;text-shadow:0 1px 6px #000;opacity:0;transition:opacity .6s;pointer-events:none';
const toolsEl=document.createElement('div');toolsEl.id='tools';
toolsEl.style.cssText='position:absolute;left:22px;bottom:52px;font:600 14px var(--lcd,monospace);color:#cfc6ae;letter-spacing:.08em;text-shadow:0 1px 6px #000;pointer-events:none;opacity:.8';
ui.hud.append(nbEl,toolsEl);
function drawTools(){toolsEl.textContent=`LOCKPICK · OIL ${'●'.repeat(TOOLS.oil)}${'○'.repeat(3-TOOLS.oil)}`+(TOOLS.key?' · CELLAR KEY':'')}
drawTools();
function drawNB(){
  if(NB.here){nbEl.style.opacity=1;nbEl.style.color='#ff6a5a';nbEl.textContent='POLICE';return}
  if(NB.police>=0){nbEl.style.opacity=1;nbEl.style.color='#ff6a5a';nbEl.textContent=`POLICE ${Math.ceil(NB.police)}s`;return}
  const n=Math.min(3,Math.floor(NB.level));nbEl.style.opacity=NB.level>0.05?1:0;nbEl.style.color=n>=2?'#ffb070':'#e8dfc8';
  nbEl.textContent='NEIGHBOURS '+'●'.repeat(n)+'○'.repeat(3-n);
}
function nbStage(){
  const s=Math.min(3,Math.floor(NB.level));
  while(NB.stage<s){NB.stage++;
    if(NB.stage===1){if(NBWIN[0])NBWIN[0].color.setHex(0xffb860);toast('A light came on across the road.',3)}
    else if(NB.stage===2){if(NBWIN[1])NBWIN[1].color.setHex(0xffc878);toast('Someone is at a window across the road.',3)}
    else if(NB.stage===3){if(NBWIN[2])NBWIN[2].color.setHex(0xffb860);NB.police=45;toast('They\'re calling the police.',3.5);sirenStart()}
  }
  drawNB();
}
// windows the neighbours can see: front and sides (the back faces the woods), plus the attic gables
const SEEN_WINS=windows.filter(w=>!(w.horiz&&w.inward>0)).map(w=>{const c=(w.a+w.b)/2;return{x:w.horiz?c:w.fixed,z:w.horiz?w.fixed:c,nx:w.horiz?0:-w.inward,nz:w.horiz?-w.inward:0,lvl:0}});
if(PLAN.attic)SEEN_WINS.push({x:0,z:ROOF.ridge,nx:-1,nz:0,lvl:1},{x:24,z:ROOF.ridge,nx:1,nz:0,lvl:1});
function exposure(){
  if(!G.flashOn||G.hidden)return 0;
  if(outsideHouse())return P.z>-1?0.45:0;   // a torch moving about the yard
  const lx=-Math.sin(P.yaw),lz=-Math.cos(P.yaw);let best=0;
  for(const w of SEEN_WINS){if(w.lvl!==P.lvl)continue;const dx=w.x-P.x,dz=w.z-P.z,d=Math.hypot(dx,dz);
    if(d>4.5)continue;const at=(dx*lx+dz*lz)/(d||1),face=(dx*w.nx+dz*w.nz)/(d||1);
    if(at>0.55&&face>0.2)best=Math.max(best,(1.25-d/4.5)*at)}
  return best;
}
function updateNeighbours(dt){
  if(NB.police>=0||NB.here){
    NB.police=Math.max(0,NB.police-dt);sirenUpdate();
    if(NB.police<=0&&!NB.here){NB.here=true;policeArrive();}
    if(NB.here){NB.hereT=(NB.hereT||0)+dt;streetLight.color.setHex(Math.floor(NB.hereT*4)%2?0xff2020:0x2040ff);streetLight.intensity=3;
      if(NB.hereT>1.2)endGame('police')}
    drawNB();return;
  }
  NB.cd-=dt;if(NB.cd>0)return;
  const e=exposure();
  if(e>0){NB.expose+=e*dt;if(NB.expose>=1.8){NB.expose=0;NB.cd=6;NB.seen++;NB.level=Math.floor(NB.level)+1;nbStage()}}
  else NB.expose=Math.max(0,NB.expose-dt*0.15);
}
// ---------- Police: a siren that gets closer, then lights in the drive ----------
function sirenStart(){
  if(!A.ready)return;const c=A.ctx,o=c.createOscillator(),l=c.createOscillator(),lg=c.createGain(),g=c.createGain(),p=c.createPanner();
  o.type='sawtooth';o.frequency.value=700;l.frequency.value=0.45;lg.gain.value=180;l.connect(lg).connect(o.frequency);
  const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=900;f.Q.value=0.8;
  p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=6;p.rolloffFactor=1;setPos(p,180,1,49);
  g.gain.value=0.0001;o.connect(f).connect(g).connect(p).connect(A.master);o.start();l.start();NB.siren={o,l,g,p};
}
function sirenUpdate(){const s=NB.siren;if(!s)return;const k=clamp(1-NB.police/45,0,1);setPos(s.p,180-150*k,1,49);s.g.gain.setTargetAtTime(0.05+0.25*k,A.ctx.currentTime,0.3)}
function policeArrive(){
  const g=grp(29,47,-2.6);
  box(1.8,0.6,4.4,mat(0xd8d8d8,.4,.3),0,0.62,0,{parent:g,solid:false});box(1.62,0.5,2.2,mat(0x141418,.4,.3),0,1.15,-0.2,{parent:g,solid:false});
  for(const [x,c] of[[-0.35,0xff2020],[0.35,0x2040ff]])box(0.6,0.12,0.25,new THREE.MeshBasicMaterial({color:c}),x,1.47,-0.2,{parent:g,solid:false});
  S.slam(29,47);toast('Police.',2);
}

// ---------- Start of the night and per-frame ----------
function layersStart(){
  P.lvl=0;P.base=0;P.x=21.8;P.z=29.4;P.yaw=Math.atan2(21.8-12,29.4-9);P.pitch=0;P.eye=1.6;G.flashOn=false;
  setTimeout(()=>{if(G.state==='play')toast('Find a way in. A window, a door, or the lock.',4)},7500);
  ui.hint.innerHTML='<kbd>F</kbd> flashlight · the neighbours notice lights';
}
function layersStep(dt,ts){
  if(G.state!=='play')return;
  const out=outsideHouse();
  if(out){P.x=clamp(P.x,-8.5,32.5);P.z=clamp(P.z,-8.5,30.6)}
  else{BREAK.inside=true;BREAK.wasInside=true}
  if(out&&BREAK.wasInside&&(P.z>21.5||P.x<-2.5||P.x>26.5||P.z<-2.5)){G.leftBeforeMidnight=O.mode==='away';endGame('escaped');return}
  if(O.mode==='enter'&&!BREAK.lockedBehind){BREAK.lockedBehind=true;BREAK.front.locked=true}
  updateDog(dt,ts);updateNeighbours(dt);
}
