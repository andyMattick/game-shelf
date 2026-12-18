/* ================= LANTERNMOOR WORLD: what the reskin adds on top of the old systems =================
   - landmarks: the castle, the cathedral and its crypt, the manor, orc strongholds, the town gate
   - quest steps built on the old mission engine: camp objects to smash (wreck + vt), quiet grabs (guards with sight cones,
     night, "don't be seen"), hunts (a beast with big health), dragon fights (destroy + vt:'dragon')
   - monster factions: unit types, melee fighters close in and swing, vampires mostly come out at night
   - dragons: boss fights in phases (orbit, fire breath, fireball volleys, minions), and a fly-over at 6 shields
   - drawing hooks: monsters, the Watch, beasts, knocked-down folk, quest bells, the gatehouse
   - touch controls for phones: a stick and four buttons */
(()=>{
const G=window.G,TC=G.TC,D=G.D,{TS,N,W,T,VT,PER}=TC,{R,clamp,hyp,pick,angD}=G,ui=G.ui,LM=TC.LM;
const $=id=>document.getElementById(id);
/* ---------- landmarks ---------- */
const area=b=>b.w*b.h;
function markMap(M){if(!M||M.lmMarked)return;M.lmMarked=1;const DZ=M.DZ||[];const inZ=(b,z)=>TC.zoneOf(Math.floor(b.cx/TS),Math.floor(b.cy/TS))===z;
  const zc=z=>({x:((z%3)+.5)*W/3,y:((z/3|0)+.5)*W/2});
  DZ.forEach((d,z)=>{if(!d)return;
    if(d.castle){const L=M.bld.filter(b=>inZ(b,z)&&(b.kind==='tower'||b.kind==='shop')).sort((a,b)=>area(b)-area(a)||hyp(a.cx-zc(z).x,a.cy-zc(z).y)-hyp(b.cx-zc(z).x,b.cy-zc(z).y));if(L[0]){L[0].castle=1;M.castle=L[0]}}
    if(d.cathedral){const c0=zc(z);const L=M.bld.filter(b=>inZ(b,z)&&!b.castle&&(b.kind==='tower'||b.kind==='shop')&&b.w>=TS*3).sort((a,b)=>hyp(a.cx-c0.x,a.cy-c0.y)-hyp(b.cx-c0.x,b.cy-c0.y));if(L[0]){L[0].cathedral=1;M.cathedral=L[0]}}
    if(d.stronghold)for(const b of M.bld)if(inZ(b,z)&&b.kind!=='special'){b.roof=['#5a4630','#4a3a28','#6a4a2a'][(b.seed*3)|0];b.wall='#6a5038';b.orc=1}});
  if(!M.cathedral){const L=M.bld.filter(b=>!b.castle&&b.kind==='tower').sort((a,b)=>hyp(a.cx-W/2,a.cy-W/2)-hyp(b.cx-W/2,b.cy-W/2));if(L[0]){L[0].cathedral=1;M.cathedral=L[0]}}
  const cat=M.cathedral;if(cat){const L=M.bld.filter(b=>!b.castle&&!b.cathedral&&!b.sign&&!b.hall&&b.kind!=='special'&&hyp(b.cx-cat.cx,b.cy-cat.cy)>150).sort((a,b)=>hyp(a.cx-cat.cx,a.cy-cat.cy)-hyp(b.cx-cat.cx,b.cy-cat.cy));if(L[0]){L[0].crypt=1;L[0].roof='#4a4a58';M.crypt=L[0]}}
  const mz=1,L2=M.bld.filter(b=>inZ(b,mz)&&!b.castle&&!b.cathedral&&!b.crypt&&b.kind!=='special').sort((a,b)=>area(b)-area(a));if(L2[0]){L2[0].manor=1;L2[0].roof='#4a3050';M.manor=L2[0]}}
const _ec=G.enterCity;G.enterCity=(...a)=>{_ec(...a);markMap(G.M);G.gateAt=null;G.dragonT=0;lastDragonPass=0};
if(G.M)markMap(G.M);
const front=b=>G.free(b.cx,b.y+b.h+30,'car');
G.gate=()=>{if(G.gateAt)return G.gateAt;const r=G.nearestRoad(W/2,TS*4,0,500);G.gateAt={x:r.x,y:r.y,ang:r.ang};return G.gateAt};
const _res=G.resolve;G.resolve=to=>{const M=G.M,p=G.P[0];
  if(to==='crypt'&&M.crypt)return front(M.crypt);if(to==='manor'&&(M.manor||M.castle))return front(M.manor||M.castle);if(to==='cathedral'&&M.cathedral)return front(M.cathedral);
  if(to==='gate'){const g=G.gate();return{x:g.x,y:g.y}}if(to==='far')return G.nearestRoad(p.x,p.y,2400,3600);
  if(to==='crypt'||to==='manor')return _res('warehouse');if(to==='cathedral')return _res('tower');return _res(to)};

/* ---------- monster factions ---------- */
const kindOf=g=>D.GANGS[g]&&D.GANGS[g].kind;
G.unitOf=g=>{const u=(D.GANGS[g]||{}).units||[0,1];const k=kindOf(g);if(k==='vampire'){const r=R();return r<.45?0:r<.8?1:2}return R()<.55?0:1};
const MELEE={troll:1,wolf:1,orc:1};
const isMelee=a=>a.beast||a.gang&&(MELEE[kindOf(a.gang)]||kindOf(a.gang)==='vampire'||(kindOf(a.gang)==='goblin'&&a.uv===0)||(kindOf(a.gang)==='skeleton'&&a.uv===1));
const HP={goblin:.8,kobold:.8,skeleton:1,wolf:1.2,troll:2,orc:1.6,vampire:1.4};
const _mka=G.mkActor;G.mkActor=(role,x,y,o)=>{const a=_mka(role,x,y,o);if(a.gang){a.uv=G.unitOf(a.gang);a.hp=Math.round(a.hp*(HP[kindOf(a.gang)]||1)*(kindOf(a.gang)==='vampire'&&a.uv===2?.6:1));a.maxhp=a.hp}return a};
const _mkc=G.mkCiv;G.mkCiv=(x,y,o)=>{const q=_mkc(x,y,o);if(q.gang&&q.uv==null)q.uv=G.unitOf(q.gang);return q};
/* vampires keep mostly to the night */
const _sg=G.spawnGang;G.spawnGang=(g,n,near)=>{if(D.GANGS[g]&&D.GANGS[g].night&&G.night()<.5&&R()<.75)return;return _sg(g,n,near)};
/* melee monsters and beasts close in and swing instead of keeping their distance */
const hostileTo=(a,p,d)=>a.role==='target'||a.role==='ambush'||a.role==='rampage'||a.aggro||a.beast||G.clanHostile(a,d);
const _sa=G.stepActors;G.stepActors=dt=>{for(const a of G.actors)if(!a.dead&&isMelee(a))a.cd=Math.max(a.cd,.6);_sa(dt);
  for(const a of G.actors){if(a.dead||a.stun>0||!isMelee(a))continue;const p=G.nearestP(a);if(!p)continue;const tg=p.veh||p,d=hyp(tg.x-a.x,tg.y-a.y);if(!hostileTo(a,p,d)||d>520)continue;
    a.mcd=(a.mcd||0)-dt;a.swing=Math.max(0,(a.swing||0)-dt);const reach=p.veh?VT[p.veh.t].len/2+10:22;
    if(d>reach){const sp=(a.beast?150:kindOf(a.gang)==='wolf'?140:kindOf(a.gang)==='troll'?95:115)*dt,an=Math.atan2(tg.y-a.y,tg.x-a.x),nx=a.x+Math.cos(an)*sp,ny=a.y+Math.sin(an)*sp;a.ang=an;a.step+=dt*12;if(!G.solid(nx,ny,'foot')){a.x=nx;a.y=ny}else if(!G.solid(nx,a.y,'foot'))a.x=nx;else if(!G.solid(a.x,ny,'foot'))a.y=ny}
    else if(a.mcd<=0){a.mcd=a.beast?1.1:.95;a.swing=.25;const dmg=a.beast?16:kindOf(a.gang)==='troll'?14:9;if(p.veh)G.dmgVeh(p.veh,dmg*.8,null);else G.hurtPlayer(p,dmg,'fist');G.sfx.punch();G.text(p.veh||p,pick(['WHACK!','THUD!','OOF!']),'#e0533d')}}};

/* ---------- quest steps: camps to smash, quiet grabs, hunts, dragons ---------- */
const PROPCOL={barricade:'#8a5d34',obelisk:'#3d3a48',altar:'#7a7468',tent:'#8a3a1e',catapult:'#5a3a1e'};
const _ns=G.nextStep;G.nextStep=()=>{const m0=G.mission;if(m0&&m0.st&&m0.st.guards){for(const a of m0.st.guards)a.dead=2}_ns();const m=G.mission;if(!m||!m.step||m!==m0)return;const s=m.step,p=G.P[0],st=m.st;
  if(s.k==='wreck'&&s.vt&&VT[s.vt]){for(const v of st.list){const i=G.vehs.indexOf(v);if(i>=0)G.vehs.splice(i,1)}st.list=[];const c=G.walkSpot(p.x,p.y,450,800);
    for(let i=0;i<s.n;i++){let o=null;for(let k=0;k<30&&!o;k++){const a=i/s.n*Math.PI*2+k*.7,r=60+k*6,q=G.free(c.x+Math.cos(a)*r,c.y+Math.sin(a)*r,'car');const v0={t:s.vt};if(G.fitsVeh(v0,q.x,q.y,a))o={x:q.x,y:q.y,a}}if(!o)o=G.free(c.x,c.y,'car');
      const v=G.mkVeh(s.vt,o.x,o.y,o.a||0,{col:s.vt==='tent'&&D.GANGS[m.def.camp||m.g]?D.GANGS[m.def.camp||m.g].col:PROPCOL[s.vt],mark:1,ai:'park'});st.list.push(v)}
    {const cg=m.def.camp||m.g;if(cg&&D.GANGS[cg])for(let i=0;i<3;i++)G.mkActor('target',c.x+(R()-.5)*120,c.y+(R()-.5)*120,{gang:cg})}m.at=st.list[0];G.msg('The camp is marked. Smash every '+VT[s.vt].n.toLowerCase()+'!','#f0c040',3)}
  if(s.k==='kill'&&s.beast){for(const a of st.list){a.beast=s.beast;a.gang=null;a.hp=a.maxhp=s.hp||400;a.wpn='claws'}G.big('THE HUNT',s.txt,'#c9a24a',2.6)}
  if(s.k==='destroy'&&s.vt==='dragon'){const old=m.mv;if(old){const i=G.vehs.indexOf(old);if(i>=0)G.vehs.splice(i,1)}m.mv=G.spawnDragon(D.CITIES[G.S.city].dragon,'boss');m.at=m.mv}
  if((s.k==='go'||s.k==='wait')&&s.quiet)startQuiet(m)};
const _sm=G.stepMission;G.stepMission=dt=>{_sm(dt);const m=G.mission;if(m&&m.step&&m.step.quiet&&m.st.guards)stepQuiet(m,dt)};
const _fm=G.failMission;G.failMission=why=>{const m=G.mission;if(m&&m.st&&m.st.guards)for(const a of m.st.guards)a.dead=2;for(const v of G.vehs)if(v.t==='dragon'&&v.ai==='dragon'){v.ai='dragonFlee'}_fm(why)};
const _cm=G.completeMission;G.completeMission=()=>{const m=G.mission;if(m&&m.st&&m.st.guards)for(const a of m.st.guards)a.dead=2;_cm()};
/* quiet grab: night falls, four guards with lanterns watch the spot. Seen, hurt or noisy = the alarm */
function startQuiet(m){const s=m.step,c=m.at,g=m.g&&D.GANGS[m.g]?m.g:pick(G.gangsHere());G.S.tod=22.5;m.st.guards=[];m.st.quiet=1;
  for(let i=0;i<4;i++){const a=i/4*Math.PI*2+.4,r=95+(i%2)*45,q=G.free(c.x+Math.cos(a)*r,c.y+Math.sin(a)*r,'foot');const gd=G.mkActor('guard',q.x,q.y,{gang:g,aggro:0});gd.post={x:gd.x,y:gd.y};gd.ang0=a;gd.ang=gd.ang0;gd.sweep=R()*6;gd.guard=1;m.st.guards.push(gd)}
  G.big('QUIET GRAB','Night. Stay out of the lantern light. If a guard sees you, it\'s over.','#a77bd8',3.2)}
function stepQuiet(m,dt){const p=G.P[0];if(!p||p.dead)return;const tg=p.veh||p;
  for(const a of m.st.guards){if(a.dead)continue;a.sweep+=dt*.7;a.ang=a.ang0+Math.sin(a.sweep)*1.15;a.x=a.post.x;a.y=a.post.y;
    const d=hyp(tg.x-a.x,tg.y-a.y),da=Math.abs(angD(a.ang,Math.atan2(tg.y-a.y,tg.x-a.x)));const seen=d<40||d<125&&da<.62&&G.los(a,tg);
    if(seen||a.hit>0||a.aggro){a.aggro=1;G.failMission('A guard spotted you! The alarm is up');return}}
  if(G.heat>=1){G.failMission('Too much noise: the alarm is up');return}}
/* ---------- dragons ---------- */
let lastDragonPass=0;
G.spawnDragon=(key,mode)=>{const DR=D.DRAGONS[key]||D.DRAGONS.ashgrin,p=G.P[0],a=R()*Math.PI*2;const v=G.mkVeh('dragon',p.x+Math.cos(a)*700,p.y+Math.sin(a)*700,a+Math.PI,{ai:mode==='pass'?'dragonPass':'dragon',col:DR.col,dk:key,keep:1,mark:mode!=='pass'?1:0,z:0});
  v.hp=v.maxhp=DR.hp;v.atk=2.5;v.phase=1;v.orb=a;G.tone('sawtooth',70,0,1.2,.08,40);G.noise(1.2,.25,400);
  if(mode!=='pass'){G.big(DR.n.toUpperCase(),'Use bows, bolts, wands and bombs. Fight it on foot!','#e0533d',3.6);const P0=p;if(!(P0.w.pistol>0)&&!(P0.w.smg>0)&&!(P0.w.revolver>0)&&!(P0.w.rifle>0)){P0.w.pistol=(P0.w.pistol||0)+40;G.msg('Sir Orla tosses you a light crossbow (+40 bolts)','#f0c040',3.5)}else if((P0.w.pistol||0)<30){P0.w.pistol=(P0.w.pistol||0)+30;G.msg('Sir Orla tosses you 30 more bolts','#f0c040',3)}P0.w.grenade=Math.max(P0.w.grenade||0,3)}
  else G.big(DR.n.toUpperCase()+' FLIES OVER!','Too much notoriety woke a dragon. Take cover!','#e0533d',3);return v};
const breath=(v,ang,n)=>{for(let k=0;k<n;k++){const j=(R()-.5)*.5,sp=330+R()*120,x=v.x+Math.cos(v.ang)*60,y=v.y+Math.sin(v.ang)*60;G.shots.push({x,y,vx:Math.cos(ang+j)*sp,vy:Math.sin(ang+j)*sp,life:.7,dmg:5,by:'e',k:'flame'});G.parts.push({x,y,vx:Math.cos(ang+j)*sp*.8,vy:Math.sin(ang+j)*sp*.8,life:.6,max:.6,col:pick(['#ffcf6a','#ff8a2a','#e0533d']),sz:10+R()*8,glow:1})}};
const fireball=(v,tx,ty)=>{const a=Math.atan2(ty-v.y,tx-v.x);G.shots.push({x:v.x+Math.cos(a)*50,y:v.y+Math.sin(a)*50,vx:Math.cos(a)*320,vy:Math.sin(a)*320,life:Math.min(1.6,hyp(tx-v.x,ty-v.y)/320),dmg:38,by:'e',k:'rocket',fb:1});G.noise(.4,.15,700)};
function stepDragon(v,dt){const p=G.nearestP(v)||G.P[0];if(!p)return;const tg=p.veh||p,DR=D.DRAGONS[v.dk]||{};
  if(v.ai==='dragonFlee'||v.ai==='dragonPass'&&v.passT>14){const a=v.fleeA!=null?v.fleeA:(v.fleeA=Math.atan2(v.y-p.y,v.x-p.x));v.ang+=angD(v.ang,a)*Math.min(1,dt*2);v.x+=Math.cos(v.ang)*320*dt;v.y+=Math.sin(v.ang)*320*dt;v.vx=Math.cos(v.ang)*320;v.vy=Math.sin(v.ang)*320;if(G.P.every(q=>hyp(q.x-v.x,q.y-v.y)>2200))v.gone=1;return}
  if(v.ai==='dragonPass'){v.passT=(v.passT||0)+dt;const a=Math.atan2(tg.y-v.y,tg.x-v.x);v.ang+=angD(v.ang,a)*Math.min(1,dt*.9);v.x+=Math.cos(v.ang)*240*dt;v.y+=Math.sin(v.ang)*240*dt;v.vx=Math.cos(v.ang)*240;v.vy=Math.sin(v.ang)*240;v.atk-=dt;
    if(v.atk<=0&&hyp(tg.x-v.x,tg.y-v.y)<380){v.atk=.12;breath(v,v.ang+Math.PI/2*.0,2);for(const a2 of G.actors)if(!a2.dead&&(a2.role==='cop'||a2.role==='swat'||a2.role==='army')&&hyp(a2.x-v.x,a2.y-v.y)<160)a2.stun=Math.max(a2.stun||0,2)}if(v.passT>10&&R()<.01)G.msg(DR.n+' climbs away into the clouds','#f0c040',2);return}
  /* boss: phases at 50% and 25% */const f=v.hp/v.maxhp;if(v.phase===1&&f<.5){v.phase=2;G.big((DR.n||'The dragon').split(' ')[0].toUpperCase()+' IS FURIOUS!','Faster, and fireballs rain down','#e0533d',2.6);G.noise(1,.3,300)}
  if(v.phase===2&&f<.25){v.phase=3;G.big('MINIONS!','The dragon calls its servants','#e0533d',2.4);const g=G.gangsHere()[0];for(let i=0;i<3;i++){const a=R()*7;G.mkActor('ambush',tg.x+Math.cos(a)*260,tg.y+Math.sin(a)*260,{gang:g,aggro:1})}}
  v.orb+=dt*(v.phase>1?.75:.5);const r=v.phase>1?200:240,ox=tg.x+Math.cos(v.orb)*r,oy=tg.y+Math.sin(v.orb)*r,a=Math.atan2(oy-v.y,ox-v.x),d=hyp(ox-v.x,oy-v.y),sp=Math.min(v.phase>1?300:240,d*2.2);
  v.x+=Math.cos(a)*sp*dt;v.y+=Math.sin(a)*sp*dt;v.vx=Math.cos(a)*sp;v.vy=Math.sin(a)*sp;const face=Math.atan2(tg.y-v.y,tg.x-v.x);v.ang+=angD(v.ang,v.breathT>0?face:a)*Math.min(1,dt*3);
  if(v.breathT>0){v.breathT-=dt;v.bt=(v.bt||0)-dt;if(v.bt<=0){v.bt=.05;breath(v,v.ang,2)}if(R()<.3)G.noise(.08,.05,600);return}
  v.atk-=dt;if(v.atk<=0){v.atk=v.phase>1?2.2:3.2;v.n=(v.n||0)+1;if(v.n%2||v.phase===1&&v.n%3){v.breathT=1.1;G.text(v,'ROAR!','#f0c040');G.tone('sawtooth',90,0,.6,.06,50)}else{const k=v.phase>1?3:1;for(let i=0;i<k;i++)fireball(v,tg.x+(R()-.5)*90*i,tg.y+(R()-.5)*90*i)}}}
const _dv=G.dmgVeh;G.dmgVeh=(v,d,by)=>{if(v.t==='dragon'&&(v.ai!=='dragon'||v.out))return;_dv(v,d,by);if(v.t==='dragon'&&v.hp<=0&&!v.defeated){v.defeated=1;v.out=1;v.fire=0;v.ai='dragonFlee';v.mark=0;const DR=D.DRAGONS[v.dk]||{n:'The dragon'};
    G.big('DRAGON DEFEATED!',DR.n+' flees, roaring, and drops part of its hoard','#f0c040',4.5);G.sfx.good();for(let i=0;i<6;i++){const f=G.free(v.x+(R()-.5)*220,v.y+(R()-.5)*220,'foot');G.addPick('cash',f.x,f.y,{v:1500})}G.S.dragons=(G.S.dragons||0)+1}};
/* a dragon flies over the town after 40 s at 6 shields */
const _up=G.update;G.update=dt=>{_up(dt);for(const v of G.vehs)if(v.t==='dragon')stepDragon(v,dt);for(let i=G.vehs.length-1;i>=0;i--)if(G.vehs[i].gone&&G.vehs[i].t==='dragon')G.vehs.splice(i,1);
  if(Math.floor(G.heat)>=6&&!G.vehs.some(v=>v.t==='dragon')){G.dragonT=(G.dragonT||0)+dt;if(G.dragonT>40&&G.time-lastDragonPass>90){lastDragonPass=G.time;G.dragonT=0;G.spawnDragon(D.CITIES[G.S.city].dragon,'pass')}}else if(G.heat<6)G.dragonT=0};
/* the dragon's health bar */
const _hud=G.drawHud;G.drawHud=(vp,p)=>{_hud(vp,p);const v=G.vehs.find(v=>v.t==='dragon'&&v.ai==='dragon');if(!v||p.id)return;const c=G.c,w=Math.min(vp.w-40,420),x=vp.x+vp.w/2-w/2,y=G.touchUI&&!G.two?(G.stackB=(G.objB||G.hudB||60)+44)-18:vp.y+vp.h-(vp.w<500?150:118),DR=D.DRAGONS[v.dk]||{n:'Dragon'};
  c.save();c.fillStyle='rgba(30,16,10,.88)';c.beginPath();c.roundRect(x-8,y-20,w+16,36,8);c.fill();c.strokeStyle='#8a3a1e';c.lineWidth=2;c.stroke();c.font='bold 12px Cinzel,Georgia,serif';c.fillStyle='#f6e7b8';c.textAlign='center';c.fillText('🐉 '+DR.n+(v.phase>1?'  ·  phase '+v.phase:''),x+w/2,y-5);
  c.fillStyle='#3a2014';c.fillRect(x,y+2,w,8);const g=c.createLinearGradient(x,0,x+w,0);g.addColorStop(0,'#e0533d');g.addColorStop(1,'#f0c040');c.fillStyle=g;c.fillRect(x,y+2,w*Math.max(0,v.hp)/v.maxhp,8);c.restore()};

/* phones: when a dragon is behind the buttons or off screen, an arrow at the edge of the open view points to it */
const _dm2=G.drawMsgs;G.drawMsgs=()=>{_dm2();const vp=G.views&&G.views()[0],p=G.P[0];if(!vp||!p||!G.touchUI||G.two||p.room||p.cut||G.mode!=='play')return;const v=G.vehs.find(v=>v.t==='dragon');if(!v)return;
  const c=G.c;c.save();const Z=G.zoomOf(vp),cam=p.cam,cr=Math.cos(cam.rot||0),sr=Math.sin(cam.rot||0),wx=(v.x-cam.x),wy=(v.y-cam.y),cx=vp.x+vp.w/2,cy=vp.y+vp.h/2-G.camLift(vp);
  const sx=cx+(wx*cr-wy*sr)*Z,sy=cy+(wx*sr+wy*cr)*Z,port=vp.h>vp.w,top=(G.stackB||G.hudB||60)+(port?48:96),bot=port?vp.h-290:vp.h-150,lft=14,rgt=vp.w-14;
  if(sx>lft+30&&sx<rgt-30&&sy>top+30&&sy<bot-30){c.restore();return}
  const px=cx+((p.x-cam.x)*cr-(p.y-cam.y)*sr)*Z,py=cy+((p.x-cam.x)*sr+(p.y-cam.y)*cr)*Z,a=Math.atan2(sy-py,sx-px);
  let t=1e9;const dx=Math.cos(a),dy=Math.sin(a);if(dx>0)t=Math.min(t,(rgt-28-px)/dx);if(dx<0)t=Math.min(t,(lft+28-px)/dx);if(dy>0)t=Math.min(t,(bot-28-py)/dy);if(dy<0)t=Math.min(t,(top+28-py)/dy);t=Math.max(40,t);
  const ax=px+dx*t,ay=py+dy*t,pul=1+Math.sin(G.time*7)*.1;c.save();c.translate(ax,ay);c.fillStyle='rgba(30,16,10,.85)';c.beginPath();c.arc(0,0,20,0,7);c.fill();c.strokeStyle='#e0533d';c.lineWidth=2.5;c.stroke();
  c.font='18px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('🐉',0,1);c.rotate(a);c.scale(pul,pul);c.fillStyle='#e0533d';c.beginPath();c.moveTo(34,0);c.lineTo(22,-9);c.lineTo(22,9);c.closePath();c.fill();c.restore();c.restore()};

/* ---------- drawing hooks ---------- */
const LAW={cop:{shirt:'#2f4a8a',tabard:'#2f4a8a',hat:'helm'},swat:{shirt:'#9aa2ad',hat:'helm',plume:'#c83a3a',cape:'#2f4a8a'},army:{shirt:'#a8323a',tabard:'#a8323a',hat:'helm',plume:'#f0c040',cape:'#7a1f24'}};
G.drawActor=(c,a,t)=>{if(a.beast){TC.drawBeast(c,a.x,a.y,a.ang,a.step,a.beast,{sc:1.45});hitFlash(c,a,26);return true}
  if(a.gang&&D.GANGS[a.gang]){const g=D.GANGS[a.gang];TC.drawMonster(c,a.x,a.y,a.ang,a.step,g.kind,g.col,{v:a.uv||0,sc:1.05});if(a.swing>0)swingArc(c,a);hitFlash(c,a,g.kind==='troll'?20:13);
    if(a.guard&&!a.dead){c.save();c.globalAlpha=.7;c.fillStyle='#ffcf6a';c.beginPath();c.arc(a.x+Math.cos(a.ang+1.2)*9,a.y+Math.sin(a.ang+1.2)*9,3,0,7);c.fill();c.restore()}return true}
  const L=LAW[a.role];if(L){TC.drawPerson(c,a.x,a.y,a.ang,a.step,Object.assign({skin:a.skin,sc:1.18},L,{shirt:a.hit>0?'#fff':L.shirt}));TC.drawHeld(c,a.x,a.y,a.ang,a.wpn==='smg'||a.wpn==='rifle'?'smg':'pistol');return true}
  return false};
const hitFlash=(c,a,r)=>{if(a.hit>0){c.save();c.globalAlpha=.55;c.fillStyle='#fff';c.beginPath();c.arc(a.x,a.y,r,0,7);c.fill();c.restore()}};
const swingArc=(c,a)=>{c.save();c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=2.5;c.beginPath();c.arc(a.x,a.y,20,a.ang-.7,a.ang+.7);c.stroke();c.restore()};
TC.drawBody=(c,b)=>{c.save();c.globalAlpha=Math.min(1,b.life/2);c.translate(b.x,b.y);c.rotate(b.ang);c.scale(1.15,.92);
  if(b.beast)TC.drawBeast(c,0,0,0,0,b.beast,{sc:1.3});else if(b.gang&&D.GANGS[b.gang])TC.drawMonster(c,0,0,0,0,D.GANGS[b.gang].kind,D.GANGS[b.gang].col,{v:b.uv||0});
  else{const L=LAW[b.role];TC.drawPerson(c,0,0,0,0,L?Object.assign({},L,{skin:b.skin}):{shirt:b.burnt?'#4a4a4a':b.shirt,hair:b.hair,skin:b.skin})}c.restore()};
/* quest bells: a carved post with a bell under a little roof */
G.drawBellPost=(c,x,y,col,t,ring)=>{const sw=ring?Math.sin(t*14)*.45:0;c.save();c.translate(x,y);c.fillStyle='rgba(0,0,0,.3)';c.beginPath();c.ellipse(4,6,10,6,0,0,7);c.fill();
  c.fillStyle='#5a3a1e';c.fillRect(-2,-4,4,14);c.fillStyle='#7a5232';c.fillRect(-11,-14,22,5);c.strokeStyle='#2a1a0c';c.lineWidth=1;c.strokeRect(-11,-14,22,5);c.fillStyle=col;c.beginPath();c.moveTo(-13,-14);c.lineTo(0,-21);c.lineTo(13,-14);c.closePath();c.fill();c.stroke();
  c.save();c.translate(0,-9);c.rotate(sw);c.fillStyle='#d8a83a';c.beginPath();c.moveTo(-5,6);c.quadraticCurveTo(-5,-2,0,-2);c.quadraticCurveTo(5,-2,5,6);c.closePath();c.fill();c.strokeStyle='#6a4a10';c.stroke();c.fillStyle='#6a4a10';c.beginPath();c.arc(0,7,1.6,0,7);c.fill();c.restore();c.restore()};
/* sight cones of quiet-grab guards, the gatehouse */
const _ov=G.drawOver;G.drawOver=(c,vis,t,cam,night)=>{_ov&&_ov(c,vis,t,cam,night);const m=G.mission;if(m&&m.st&&m.st.guards)for(const a of m.st.guards){if(a.dead||!vis(a,140))continue;const g=c.createRadialGradient(a.x,a.y,4,a.x,a.y,125);g.addColorStop(0,'rgba(255,214,120,.38)');g.addColorStop(1,'rgba(255,214,120,0)');c.fillStyle=g;c.beginPath();c.moveTo(a.x,a.y);c.arc(a.x,a.y,125,a.ang-.62,a.ang+.62);c.closePath();c.fill();c.strokeStyle='rgba(255,214,120,.5)';c.lineWidth=1.2;c.stroke();c.beginPath();c.arc(a.x,a.y,40,0,7);c.stroke()}
  const g=G.gate&&G.M?G.gate():null;if(g&&vis(g,200)){const vert=Math.abs(Math.sin(g.ang))>.5;for(const s of[-1,1]){const x=g.x+(vert?s*58:0),y=g.y+(vert?0:s*58);c.fillStyle='rgba(0,0,0,.3)';c.beginPath();c.arc(x+8,y+10,22,0,7);c.fill();c.beginPath();c.arc(x,y,20,0,7);c.fillStyle=LM.shadeFill(c,x,y,20,'#b4ad9f');c.fill();c.strokeStyle='rgba(30,22,14,.6)';c.lineWidth=1.5;c.stroke();c.fillStyle='#5a6a8a';c.beginPath();for(let k=0;k<8;k++)c.lineTo(x+Math.cos(k/8*6.283)*13,y+Math.sin(k/8*6.283)*13);c.closePath();c.fill();c.stroke()}}};
/* fireballs: the dragon's rockets look like fire */
const _ds=TC.drawShot;TC.drawShot=(c,s)=>{if(s.fb){_ds(c,Object.assign({},s,{k:'fireball'}));return}_ds(c,s)};
/* camp objects and dragons: never mounted, and the player is told why */
const _en=G.enterVeh;G.enterVeh=(p,v)=>{if(v&&(VT[v.t].prop||VT[v.t].boss)){G.msg(VT[v.t].boss?'Nobody rides a dragon. Fight it!':VT[v.t].n+' is a camp object, not a mount. Smash it!','#f08a24',2);return}
  /* the carriage you are escorting: your client's coachman keeps the reins */
  if(v&&v.ai==='escort'){G.msg('That is your client\'s carriage. Its coachman keeps the reins: ride beside it and guard it','#4cc4b4',2.6);return}
  /* someone else's hired coach */
  if(v&&v.ai==='cab'&&G.cab&&G.cab.v===v&&G.cab.p!==p){G.msg('That coach is hired by the other player','#aaa',2);return}
  return _en(p,v)};
/* camp objects and dragons: say why ✋ did nothing when one is right there */
const _tu=G.tryUse;G.tryUse=p=>{const n0=p.veh;_tu(p);if(p.veh||n0||p.room)return;for(const v of G.vehs){const V=VT[v.t];if(!(V.prop||V.boss)||v.wreck)continue;if(hyp(v.x-p.x,v.y-p.y)-V.len/2<(V.boss?50:30)){G.enterVeh(p,v);return}}};
/* the Watch griffin lands at the Watch House when it gives up the chase, so it can be borrowed */
const _upd=G.update;G.update=dt=>{_upd(dt);if(G.mode!=='play')return;
  for(const v of G.vehs){if(v.t!=='heli')continue;
    if(v.ai==='heli'&&v.leave&&!v.landing&&!G.vehs.some(o=>o.t==='heli'&&o.wasCop&&o.ai==='park')){const pl=(G.places||[]).find(q=>q.k==='police'),P=G.P[0];if(pl||P){const f=pl?G.free(pl.out.x+130,pl.out.y+30,"foot"):G.walkSpot(P.x,P.y,400,700);v.ai='heliLand';v.landing={x:f.x,y:f.y};v.wasCop=1;v.leave=0}}
    if(v.ai==='heliLand'){const L=v.landing,d=hyp(L.x-v.x,L.y-v.y),a=Math.atan2(L.y-v.y,L.x-v.x);v.ang+=angD(v.ang,a)*Math.min(1,dt*2);const sp=Math.min(240,d*1.6);v.x+=Math.cos(a)*sp*dt;v.y+=Math.sin(a)*sp*dt;v.spd=sp;v.vx=v.vy=0;
      if(d<6){v.ai='park';v.landed=1;v.spd=0;v.landing=0;v.x=L.x;v.y=L.y}}}};
/* fists can crack camp objects too */
const _fire=G.fire;G.fire=(p,dt)=>{if(p.cur==='fist'&&!p.veh&&p.cd<=0){const hx=p.x+Math.cos(p.ang)*20,hy=p.y+Math.sin(p.ang)*20;for(const v of G.vehs)if(VT[v.t].prop&&!v.wreck&&hyp(v.x-hx,v.y-hy)<VT[v.t].len/2+8){G.dmgVeh(v,12,'p');G.text(v,'THUMP','#fff')}}_fire(p,dt)};

/* ---------- touch controls (phones and tablets) ---------- */
const touch=('ontouchstart' in window)||(navigator.maxTouchPoints>0)||matchMedia('(pointer:coarse)').matches;
if(touch){const st=document.createElement('style');st.textContent=`
#tc{position:fixed;inset:0;pointer-events:none;z-index:7;display:none}
#tcStick{position:absolute;left:18px;bottom:146px;width:128px;height:128px;border-radius:50%;background:radial-gradient(circle,rgba(60,44,28,.35),rgba(30,22,14,.55));border:2px solid rgba(240,192,64,.55);pointer-events:auto;touch-action:none}
#tcKnob{position:absolute;left:39px;top:39px;width:50px;height:50px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#f6dc8a,#b8782a);border:2px solid #3a2410;box-shadow:0 3px 8px rgba(0,0,0,.5)}
.tcb{position:absolute;width:62px;height:62px;border-radius:50%;pointer-events:auto;touch-action:none;display:grid;place-items:center;font-size:26px;background:radial-gradient(circle at 35% 30%,rgba(90,66,40,.92),rgba(34,25,17,.92));border:2px solid rgba(240,192,64,.7);color:#f6eedc;box-shadow:0 3px 10px rgba(0,0,0,.45);user-select:none;-webkit-user-select:none}
.tcb small{position:absolute;bottom:-15px;font:800 10px Inter,sans-serif;color:#f6e7b8;text-shadow:0 1px 2px #000;white-space:nowrap}
.tcb.on{filter:brightness(1.5);transform:scale(.94)}
#tcA{right:16px;bottom:118px;width:68px;height:68px;font-size:28px}#tcE{right:96px;bottom:100px;width:58px;height:58px}#tcF{right:24px;bottom:206px;width:54px;height:54px;font-size:22px}#tcJ{right:96px;bottom:178px;width:46px;height:46px;font-size:18px}
@media (orientation:landscape) and (max-height:500px){#tcStick{bottom:16px;left:258px}#tcA{bottom:28px;right:196px}#tcE{bottom:22px;right:276px}#tcF{bottom:110px;right:202px}#tcJ{bottom:104px;right:282px}}`;document.head.appendChild(st);
  const tc=document.createElement('div');tc.id='tc';tc.innerHTML='<div id="tcStick"><div id="tcKnob"></div></div><div class="tcb" id="tcA">⚔️<small>ATTACK</small></div><div class="tcb" id="tcE">✋<small>MOUNT / USE</small></div><div class="tcb" id="tcF">★<small>ACTION</small></div><div class="tcb" id="tcJ">📜<small>JOBS</small></div>';document.body.appendChild(tc);
  const V=G.virt[0],stick=$('tcStick'),knob=$('tcKnob');let sid=null;
  const setStick=(dx,dy)=>{const m=Math.hypot(dx,dy),r=46,k=m>r?r/m:1;knob.style.transform=`translate(${dx*k}px,${dy*k}px)`;const nx=dx/r,ny=dy/r;V.lf=nx<-.32;V.rt=nx>.32;V.up=ny<-.32;V.dn=ny>.36;V.ax=dx*k/r;V.ay=dy*k/r;V.stick=m>0?1:0};
  stick.addEventListener('pointerdown',e=>{e.preventDefault();G.audio();sid=e.pointerId;stick.setPointerCapture(sid);const r=stick.getBoundingClientRect();setStick(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)});
  stick.addEventListener('pointermove',e=>{if(e.pointerId!==sid)return;const r=stick.getBoundingClientRect();setStick(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)});
  const off=e=>{if(e.pointerId!==sid)return;sid=null;setStick(0,0)};stick.addEventListener('pointerup',off);stick.addEventListener('pointercancel',off);
  const btn=(id,down,up)=>{const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();G.audio();b.classList.add('on');down()});const u=e=>{b.classList.remove('on');up&&up()};b.addEventListener('pointerup',u);b.addEventListener('pointercancel',u);b.addEventListener('pointerleave',u)};
  btn('tcA',()=>{V.fire=1;V.hb=1},()=>{V.fire=0;V.hb=0});btn('tcE',()=>{V.use=1});btn('tcF',()=>{V.act=1});btn('tcJ',()=>{G.onKey&&G.onKey('KeyJ',{preventDefault(){}})});
  setInterval(()=>{const show=G.mode==='play'&&!ui.isOpen()&&G.P[0]&&!G.P[0].dead&&!G.two;tc.style.display=show?'block':'none';const p=G.P[0];if(show&&p){$('tcA').firstChild.textContent=p.veh?'🛑':'⚔️';$('tcA').querySelector('small').textContent=p.veh?'REIN IN':'ATTACK';$('tcE').querySelector('small').textContent=p.veh?'GET OFF':p.room?'USE':'MOUNT / USE'}},150);
  G.touchUI=1;
  /* every canvas label shows the touch control, not a keyboard letter (G.keysToTouch) */
  const C2=CanvasRenderingContext2D.prototype;if(G.c)for(const f of['fillText','strokeText','measureText']){const o=C2[f];G.c[f]=function(t,...a){return o.call(this,G.keysToTouch(t),...a)}}
  /* the ✋/★/📜 pill: short and close to the rider. Portrait: just under the rider (the space above is for the quest
     line and one message). Landscape: under the top bar, above the rider; messages go in the left column */
  G.placePrompt=()=>{const pr=$('prompt');if(!pr||!G.touchUI||G.two)return;pr.style.bottom='auto';const port=innerHeight>innerWidth,vp=G.views&&G.views()[0];
    /* the quest arrow has right of way: if it points down (portrait) the pill goes just above the rider; if it points
       up (landscape) the pill goes to the left column, above the message card */
    const nd=G.navDir,shown=pr.style.display!=='none'&&pr.innerHTML;G.pillTop=0;
    if(port){const ry=vp?vp.y+vp.h/2-G.camLift(vp):innerHeight/2,down=nd!=null&&Math.sin(nd)>.45;pr.style.left='50%';pr.style.transform='translateX(-50%)';pr.style.maxWidth='calc(100vw - 48px)';G.promptB=0;
      if(down){const ph=shown?pr.offsetHeight||32:32;pr.style.top=Math.round(ry-36-ph)+'px';if(shown)G.pillTop=ry-36-ph}else pr.style.top=Math.round(ry+34)+'px'}
    else{const up=nd!=null&&Math.sin(nd)<-.45;pr.style.top=((G.stackB||G.hudB||60)+6)+'px';if(up){pr.style.left='12px';pr.style.transform='none';pr.style.maxWidth=Math.min(250,innerWidth/2-80)+'px'}else{pr.style.left='50%';pr.style.transform='translateX(-50%)';pr.style.maxWidth='56vw'}
      G.promptB=shown?pr.getBoundingClientRect().bottom:0}};
  /* last word on the pill (after every other prompt hook has run): touch icons, and hide it if nothing is left */
  addEventListener('load',()=>{const _uh=ui.hud;ui.hud=()=>{_uh();const pr=$('prompt');if(!pr||!G.touchUI||G.two)return;if(pr.style.display!=='none'){const h=pr.innerHTML,k=G.keysToTouch(h);if(k!==h)pr.innerHTML=k;if(!pr.textContent.trim())pr.style.display='none'}G.placePrompt()}})}
/* keep the objective bar, banners and prompts below the top bar on every screen size */
setInterval(()=>{const h=$('hud');if(!h||h.style.display==='none')return;const b=h.getBoundingClientRect().bottom;G.hudB=b;const ban=$('distBanner');if(ban){if(G.touchUI&&!G.two){ban.style.visibility='hidden';if(ban.style.opacity==='1'&&ban.innerHTML!==G._lastBan){G._lastBan=ban.innerHTML;const d=ban.children;if(d[0])G.msg('📍 '+d[0].textContent+(d[1]&&d[1].textContent?' · '+d[1].textContent:''),'#f6e7b8',2.6)}}else{ban.style.visibility='';ban.style.left='';if(ban.style.transform==='none')ban.style.transform='translate(-50%,0)';ban.style.top=((G.objB||b+46)+8)+'px'}}
  const pr=$('prompt');if(pr&&G.touchUI){G.placePrompt();pr.style.whiteSpace='nowrap';pr.style.overflow='hidden';pr.style.textOverflow='ellipsis';pr.style.fontSize='14px';pr.style.padding='7px 14px';pr.style.textAlign='center'}},200);
})();
G.startTour=()=>G.offerTutorial&&G.offerTutorial(); /* the first-game guided tour is the 3-step tutorial */
/* ---------- riding: land mounts go where you point (Andy, Dec 10, 2026: "Riding the horses is really weird") ----------
   Justin's car physics (tank steering, reversing, drift, spin-outs, bouncing off walls) stays for the computer riders and
   for jumps; the player's land mounts use this instead. Push the stick (or WASD / arrows) toward where you want to go on
   the screen, allowing for the camera's turn: the mount turns smoothly to face it and goes. How far you push sets walk,
   trot or canter; a full push reaches the same top speed as before, so races and timers stay fair (★ is still the gallop
   burst on mounts that have one). Let go and it slows to a stop. Point behind it and it wheels round at a walk; carts and
   coaches swing round in a wider arc. It never backs up more than a step, never slides sideways and stops at walls. */
(()=>{
const G=window.G,TC=G.TC,{VT}=TC,{R,clamp,hyp,angD}=G;
const CART=new Set(['sled','taxi','kart','van','truck','bus','ice','fire','ambulance','tow','garbage','sweeper','mixer','dump','tractor','swat','armored','tank','limo','pickup','hauler','bulldog','siege']);
G.isCart=v=>CART.has(v.t);
G.ride=(v,I,dt,top,acc)=>{const V=VT[v.t],p=G.P.find(q=>q.veh===v),cart=CART.has(v.t);
  let ax=I.ax,ay=I.ay;if(ax==null){ax=(I.rt?1:0)-(I.lf?1:0);ay=(I.dn?1:0)-(I.up?1:0);const m=hyp(ax,ay);if(m){ax/=m;ay/=m}}
  const mag=Math.min(1,hyp(ax,ay));v.spin=0;
  /* a bump never sends it backwards: drop any backward push left by a collision */
  if(!(v.jamT%1.6<.6&&v.jamT>0)){if(v.spd<0)v.spd=0;const fv=v.vx*Math.cos(v.ang)+v.vy*Math.sin(v.ang);if(fv<0){v.vx-=fv*Math.cos(v.ang);v.vy-=fv*Math.sin(v.ang)}}
  /* where to go and how fast: the stick's screen direction turned by the camera, and how far it is pushed */
  let want=v.ang,target=0;
  if(mag>.18&&!(v.cut>0)){want=Math.atan2(ay,ax)-(p&&p.cam&&p.cam.rot||0);const f=clamp((mag-.18)/.72,0,1);target=top*(.2+.8*Math.pow(f,1.3))}
  /* horse sense: if a wall, a prop or another mount is right ahead, step round it on the freer side */
  if(target>0){const L=V.len/2+8+Math.min(Math.abs(v.spd),250)*.22,hit=a=>{const x=v.x+Math.cos(a)*L,y=v.y+Math.sin(a)*L;if(G.solid(x,y,'car'))return 1;for(const o of G.vehs){if(o===v||o.z>.3||VT[o.t].air||VT[o.t].water||Math.abs(o.x-x)>40||Math.abs(o.y-y)>40)continue;if(hyp(o.x-x,o.y-y)<VT[o.t].wid*.5+VT[o.t].len*.25+V.wid*.3)return 1}return 0};
    const h0=angD(v.ang,want);if(Math.abs(h0)<.5&&hit(v.ang))for(const s of[.55,1.1]){const l=hit(v.ang-s),r=hit(v.ang+s);if(!(l&&r)){want=v.ang+(l?1:r?-1:h0>=0?1:-1)*(s+.15);break}}}
  const err=angD(v.ang,want),ae=Math.abs(err);
  if(ae>1.9)target=Math.min(target,top*(cart?.2:.1));else if(ae>.6)target*=1-.55*(ae-.6);/* wheel round at a walk; ease off into sharp turns */
  if(I.hb)target=0;
  /* turning: a horse pivots on its haunches even when standing; a cart has to roll to turn */
  const sp=Math.abs(v.spd),r=Math.min(1,sp/(top||1));let rate=V.turn*(cart?1.1-.3*r:1.75-.6*r);if(cart&&sp<14)rate*=.3+.7*sp/14;
  const w=clamp(err*6,-rate,rate),na=v.ang+w*dt;
  let jam=0;if(G.fitsVeh(v,v.x,v.y,na))v.ang=na;else if(G.fitsVeh(v,v.x,v.y,v.ang+w*dt*.3))v.ang+=w*dt*.3;
  else{/* near a wall: shuffle a hoof's width while pivoting (a horse turns on its haunches, not round its middle) */let done=0;for(let k=0;k<8&&!done;k++){const a2=k*Math.PI/4;for(const d of[3,6]){const x=v.x+Math.cos(a2)*d,y=v.y+Math.sin(a2)*d;if(G.fitsVeh(v,x,y,na)){v.x=x;v.y=y;v.ang=na;done=1;break}}}if(!done)jam=ae>.4}
  if(jam){v.jamT=(v.jamT||0)+dt;target=v.jamT%1.6<.6?-top*.08:Math.max(target*.5,top*.12)}else if(v.jamT)v.jamT=Math.max(0,v.jamT-dt*.5);/* wedged with no room to turn: a step back, then try again */
  v.lean=(v.lean||0)+(clamp(w/(V.turn*1.75),-1,1)*Math.min(1,sp/60)-(v.lean||0))*Math.min(1,dt*8);
  /* speed toward the gait */
  const a=acc*(.6+.4*G.grip(v));
  if(v.spd<target)v.spd=Math.min(target,v.spd+a*dt*(v.spd<0?3:1));else v.spd=Math.max(target,v.spd-a*(I.hb?3.2:target>0?1:.75)*dt);
  v.spd=clamp(v.spd,-top*.08,top);
  /* no drift: it goes the way it faces (a bump from a cart fades in a moment) */
  const k=Math.min(1,dt*20);v.vx+=(Math.cos(v.ang)*v.spd-v.vx)*k;v.vy+=(Math.sin(v.ang)*v.spd-v.vy)*k;
  const s0=v.spd,x0=v.x,y0=v.y;G.moveVeh(v,dt);if(s0>15&&v.spd<0){v.spd=0;v.vx=v.vy=0}/* a wall stops it: no ricochet */
  else if(v.spd>20&&dt>0){const fw=((v.x-x0)*Math.cos(v.ang)+(v.y-y0)*Math.sin(v.ang))/dt;if(fw<v.spd*.5)v.spd=Math.max(0,fw)}/* pressed against a wall: no running on the spot */
  /* hooves: clip-clop in time with the gait, and dust at a canter or gallop */
  if(sp>8&&!v.wreck&&v.hp>0){v.hoof=(v.hoof||0)-dt*(1.6+sp/38);if(v.hoof<=0){v.hoof=1;if(p&&p.id===0||G.two){const pit=cart?260:420;G.tone('triangle',pit+R()*60,0,.035,.022,pit*.6);G.noise(.025,.025,1500);if(r>.55)G.tone('triangle',pit*.9+R()*40,.06,.03,.018,pit*.5)}}
    if(r>.6&&R()<dt*(cart?8:16)){const bx=v.x-Math.cos(v.ang)*V.len*.45,by=v.y-Math.sin(v.ang)*V.len*.45;G.parts.push({x:bx+(R()-.5)*V.wid*.6,y:by+(R()-.5)*V.wid*.6,vx:-Math.cos(v.ang)*30+(R()-.5)*20,vy:-Math.sin(v.ang)*30+(R()-.5)*20,life:.55,max:.55,col:'rgba(196,172,128,.55)',sz:4+R()*3,smoke:1})}}};
})();
/* ---------- where to go (Andy, Dec 10, 2026: "I can't see where to go in the missions. Maybe put the arrow on the mini map")
   - the quest target's colour: gold = story quest, teal = side job or mount job, a group's colour = that group's job
   - minimap: a bright pulsing marker when the target is on it, else an arrow pinned to its edge with the distance;
     a dotted line along the roads from you to the target. No quest: a smaller arrow to the nearest ringing bell
   - big map: the same line
   - game screen: a big arrow just in front of the rider, kept clear of the controls, the pill and the message card,
     and a chevron at the screen edge when the target is off screen ---------- */
(()=>{
const G=window.G,TC=G.TC,D=G.D,{TS,N,W,VT}=TC,{clamp,hyp}=G;
const TEALC='#4cc4b4',GOLDC='#f0c040';
const _gt=G.gpsTarget;G.gpsTarget=()=>{const g=_gt();if(!g)return g;const m=G.mission;
  if(m&&m.at&&g.x===m.at.x&&g.y===m.at.y){const f=m.g==='fac'&&m.def.fac&&D.FACTIONS[m.def.fac];g.col=f?f.col:m.g==='side'?TEALC:GOLDC;g.kind=m.g==='fac'?'group':m.g==='side'?'side':'story'}
  else if(G.job&&G.job.at&&g.x===G.job.at.x)g.col=TEALC;return g};
/* the target to show: the quest's, else (minimap only) the nearest ringing bell or teal side-job bell */
G.navTarget=p=>{p=p||G.P[0];const g=G.gpsTarget();if(g)return Object.assign({hint:0},g);const o=G.objInfo&&G.objInfo(p);if(o&&o.g)return{x:o.g.x,y:o.g.y,col:o.col||TEALC,hint:1,label:o.txt};return null};
/* road route: the flow field toward the target (the same one the computer riders use), walked from the player */
let RC={k:'',f:null,t:-9,pts:null,pt:-9};
G.navRoute=(p,g)=>{if(!g||!G.field)return null;const tx=Math.floor(g.x/TS),ty=Math.floor(g.y/TS),k=G.S.city+':'+tx+','+ty;
  if(RC.k!==k||G.time-RC.t>3){RC.k=k;RC.t=G.time;try{RC.f=G.field(g.x,g.y)}catch(e){RC.f=null}RC.pt=-9}
  if(!RC.f)return null;if(G.time-RC.pt<.25&&RC.pts)return RC.pts;RC.pt=G.time;
  let x=p.x,y=p.y;const pts=[{x,y}];const i0=clamp(Math.floor(y/TS),0,N-1)*N+clamp(Math.floor(x/TS),0,N-1);if(RC.f[i0]<0){RC.pts=null;return null}
  for(let s=0;s<400;s++){const q=G.flowStep(RC.f,x,y,1);if(Math.abs(q.x-x)<1&&Math.abs(q.y-y)<1)break;x=q.x;y=q.y;pts.push({x,y});if(hyp(x-g.x,y-g.y)<TS*1.5)break}
  pts.push({x:g.x,y:g.y});RC.pts=pts;return pts};
const M5=d=>Math.round(d/TS*5);
/* minimap, inside its own clip and transform (world tiles x2) */
const _mini=G.miniExtra;G.miniExtra=(c,dot,t,sc,p)=>{_mini&&_mini(c,dot,t,sc,p);p=p||G.P[0];const g=G.navTarget(p);if(!g)return;const k=sc/2;
  if(!g.hint){const r=G.navRoute(p,g)||[{x:p.x,y:p.y},g];c.save();c.strokeStyle=g.col;c.globalAlpha=.85;c.lineWidth=2.2/k;c.setLineDash([3/k,3/k]);c.lineDashOffset=-(t*12)/k;c.beginPath();r.forEach((q,i)=>i?c.lineTo(q.x/TS*2,q.y/TS*2):c.moveTo(q.x/TS*2,q.y/TS*2));c.stroke();c.restore()}
  const x=g.x/TS*2,y=g.y/TS*2,pu=(t*1.6)%1;c.save();c.translate(x,y);c.scale(1/k,1/k);
  if(!g.hint){c.globalAlpha=1-pu;c.strokeStyle=g.col;c.lineWidth=3;c.beginPath();c.arc(0,0,6+pu*12,0,7);c.stroke();c.globalAlpha=1;c.fillStyle=g.col;c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(0,0,5.5,0,7);c.fill();c.stroke()}
  else{c.globalAlpha=.9-pu*.6;c.strokeStyle=g.col;c.lineWidth=2;c.beginPath();c.arc(0,0,4+pu*7,0,7);c.stroke();c.globalAlpha=1;c.fillStyle=g.col;c.strokeStyle='#111';c.lineWidth=1.2;c.beginPath();c.arc(0,0,3.6,0,7);c.fill();c.stroke()}
  c.restore()};
/* minimap edge arrow + distance, in screen space after the HUD */
const _hud=G.drawHud;G.drawHud=(vp,p)=>{_hud(vp,p);if(!G.M||p.room||p.cut||G.mode!=='play')return;const g=G.navTarget(p);if(!g)return;const c=G.c,x0=vp.x,y0=vp.y,w=vp.w,h=vp.h;
  const mr=Math.min(86,w*.11),mx=x0+w-mr-18,my=y0+h-mr-18,sc=G.miniScale?(p.mmz?2.6/p.mmz:2.6):2.6,k=sc/2,r=p.cam.rot||0,dx=(g.x-p.x)/TS*2*k,dy=(g.y-p.y)/TS*2*k,ox=dx*Math.cos(r)-dy*Math.sin(r),oy=dx*Math.sin(r)+dy*Math.cos(r),od=hyp(ox,oy),d=hyp(g.x-p.x,g.y-p.y);
  if(od<mr-9)return;/* on the minimap: the marker shows it */
  const a=Math.atan2(oy,ox),big=!g.hint,R=mr-(big?11:9),ax=mx+Math.cos(a)*R,ay=my+Math.sin(a)*R,pul=big?1+Math.sin(G.time*6)*.12:1;
  c.save();c.translate(ax,ay);c.rotate(a);c.scale(pul,pul);const s=big?1:.7;c.fillStyle=g.col;c.strokeStyle='#111';c.lineWidth=2.2;c.translate(-3*s,0);c.beginPath();c.moveTo(12*s,0);c.lineTo(3*s,-7.5*s);c.lineTo(3*s,-2.8*s);c.lineTo(-8*s,-2.8*s);c.lineTo(-8*s,2.8*s);c.lineTo(3*s,2.8*s);c.lineTo(3*s,7.5*s);c.closePath();c.fill();c.stroke();c.restore();
  if(big){/* the distance sits just outside the rim by the arrow, or inside when that would leave the screen */let lx=mx+Math.cos(a)*(mr+16),ly=my+Math.sin(a)*(mr+12);if(lx<x0+24||lx>x0+w-24||ly<y0+10||ly>y0+h-10){lx=mx+Math.cos(a)*(R-22);ly=my+Math.sin(a)*(R-22)+1}c.save();c.font='bold 10px Inter,sans-serif';c.textAlign='center';c.textBaseline='middle';const tx=M5(d)+' m',tw=c.measureText(tx).width+8;c.fillStyle='rgba(10,11,16,.85)';c.beginPath();c.roundRect(lx-tw/2,ly-7,tw,14,6);c.fill();c.fillStyle='#fff';c.fillText(tx,lx,ly);c.restore()}};
/* big map: the line from you to the target */
G.drawRouteBig=(c,sc)=>{const p=G.P[0],g=G.navTarget?G.navTarget(p):G.gpsTarget();if(!p||!g)return;const r=G.navRoute(p,g)||[{x:p.x,y:p.y},g];c.save();c.strokeStyle='rgba(0,0,0,.7)';c.lineWidth=13;c.lineCap='round';c.lineJoin='round';c.beginPath();r.forEach((q,i)=>i?c.lineTo(q.x*sc,q.y*sc):c.moveTo(q.x*sc,q.y*sc));c.stroke();
  c.strokeStyle=g.col||GOLDC;c.lineWidth=7;c.setLineDash([16,10]);c.stroke();c.restore()};
/* rects the arrow must not sit under: the touch controls, the pill, the message card, the top bar, the minimap */
let RECTS=[],rT=0;const ids=['tcStick','tcA','tcE','tcF','tcJ','prompt','bWpn','hud'];
const rects=vp=>{if(performance.now()-rT>30){rT=performance.now();RECTS=[];for(const id of ids){const e=document.getElementById(id);if(!e||e.offsetParent===null&&getComputedStyle(e).position!=='fixed')continue;if(getComputedStyle(e).display==='none'||e.closest('#tc')&&getComputedStyle(document.getElementById('tc')).display==='none')continue;const b=e.getBoundingClientRect();if(b.width&&b.height)RECTS.push({x:b.left,y:b.top,w:b.width,h:b.height})}}
  const L=RECTS.slice();if(G.cardRect)L.push(G.cardRect);const mr=Math.min(86,vp.w*.11);L.push({x:vp.x+vp.w-2*mr-18,y:vp.y+vp.h-2*mr-18,w:2*mr,h:2*mr});L.push({x:vp.x,y:vp.y,w:vp.w,h:(G.stackB||G.hudB||60)-vp.y});return L};
const hits=(L,x,y,r)=>L.some(q=>x+r>q.x&&x-r<q.x+q.w&&y+r>q.y&&y-r<q.y+q.h);
G.navArrow=1;
const drawNav=(vp,p)=>{if(!p.id)G.navDir=null;if(!G.M||p.room||p.cut||p.dead||G.mode!=='play'||G.ui&&G.ui.isOpen&&G.ui.isOpen())return;const g=G.navTarget?G.navTarget(p):G.gpsTarget();if(!g)return;/* Stage 1: between quests it points at the next goal too (lm-quests.js) */const c=G.c,t=G.time,Z=G.zoomOf(vp),cam=p.cam,r=cam.rot||0;
  const scr=(wx,wy)=>{const dx=wx-cam.x,dy=wy-cam.y;return{x:vp.x+vp.w/2+(dx*Math.cos(r)-dy*Math.sin(r))*Z,y:vp.y+vp.h/2-G.camLift(vp)+(dx*Math.sin(r)+dy*Math.cos(r))*Z}};
  const P0=scr(p.x,p.y),T=scr(g.x,g.y),d=hyp(g.x-p.x,g.y-p.y);if(d<110)return;const a=Math.atan2(T.y-P0.y,T.x-P0.x),touch=G.touchUI&&!G.two;if(!p.id){G.navDir=a;G.placePrompt&&G.placePrompt()}const L=rects(vp);
  /* the big arrow in front of the rider */
  /* the first distance from the rider where nothing covers it; if every spot is covered, the least covered one */
  const ov=(x,y,r)=>L.reduce((s,q)=>s+Math.max(0,Math.min(x+r,q.x+q.w)-Math.max(x-r,q.x))*Math.max(0,Math.min(y+r,q.y+q.h)-Math.max(y-r,q.y)),0);
  let best=null,bo=1e9,clear=0;for(const R of[76,62,92,48,108,126,146]){const x=P0.x+Math.cos(a)*R,y=P0.y+Math.sin(a)*R;if(x<vp.x+24||x>vp.x+vp.w-24||y<vp.y+24||y>vp.y+vp.h-24)continue;const o=ov(x,y,touch?24:20);if(o===0){best={x,y};clear=1;break}if(o<bo){bo=o;best={x,y}}}
  /* everything in front is covered (a Done card or the quest line): put it just behind the rider, still pointing the way */
  if(!clear)for(const R of[56,72,90]){const x=P0.x-Math.cos(a)*R,y=P0.y-Math.sin(a)*R;if(x<vp.x+24||x>vp.x+vp.w-24||y<vp.y+24||y>vp.y+vp.h-24)continue;if(ov(x,y,touch?24:20)===0){best={x,y};break}}
  /* Dec 18, 2026: still covered (a Done card above, the pill below): try beside the rider before giving up */
  if(!clear&&ov(best.x,best.y,touch?24:20)>0)for(const R of[64,84])for(const sd of[1,-1]){const x=P0.x+Math.cos(a+sd*1.57)*R,y=P0.y+Math.sin(a+sd*1.57)*R;if(x<vp.x+24||x>vp.x+vp.w-24||y<vp.y+24||y>vp.y+vp.h-24)continue;if(ov(x,y,touch?24:20)===0){best={x,y};clear=1;break}}
  if(!best)best={x:P0.x+Math.cos(a)*76,y:P0.y+Math.sin(a)*76};
  const sz=touch?1.25:1,pul=1+Math.sin(t*6)*.07;c.save();c.translate(best.x,best.y);c.rotate(a);c.scale(sz*pul,sz*pul);
  c.shadowColor='rgba(0,0,0,.55)';c.shadowBlur=6;c.fillStyle=g.col||GOLDC;c.strokeStyle='#120c06';c.lineWidth=4;c.lineJoin='round';/* a plain arrow (head and shaft) reads the right way at any angle; a dart shape looked like it pointed sideways */c.beginPath();c.moveTo(27,0);c.lineTo(4,-17);c.lineTo(4,-6.5);c.lineTo(-20,-6.5);c.lineTo(-20,6.5);c.lineTo(4,6.5);c.lineTo(4,17);c.closePath();c.stroke();c.shadowBlur=0;c.fill();
  c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=1.6;c.stroke();c.restore();
  /* distance under the arrow, in a small dark pill */
  {const lx=best.x-Math.cos(a)*0+0,ly=best.y+(Math.sin(a)>.3?-30:30)*sz,tx=M5(d)+' m';c.save();c.font='bold 12px Inter,sans-serif';c.textAlign='center';c.textBaseline='middle';const tw=c.measureText(tx).width+12;c.fillStyle='rgba(10,11,16,.85)';c.beginPath();c.roundRect(lx-tw/2,ly-9,tw,18,8);c.fill();c.fillStyle='#fff';c.fillText(tx,lx,ly+.5);c.restore()}
  /* off screen: a chevron at the edge where it lies, clear of the top bar and the controls */
  const top=(G.stackB||G.hudB||60)+(touch?14:10),port=vp.h>vp.w,bot=vp.y+vp.h-(touch?(port?286:150):40),lft=vp.x+18,rgt=vp.x+vp.w-18;
  if(T.x>lft&&T.x<rgt&&T.y>top&&T.y<bot)return;
  let s=1e9;const ux=Math.cos(a),uy=Math.sin(a);if(ux>0)s=Math.min(s,(rgt-22-P0.x)/ux);if(ux<0)s=Math.min(s,(lft+22-P0.x)/ux);if(uy>0)s=Math.min(s,(bot-22-P0.y)/uy);if(uy<0)s=Math.min(s,(top+22-P0.y)/uy);if(s<150||hyp(T.x-P0.x,T.y-P0.y)<s*1.4)return;/* just past the edge or close to the rider: the big arrow says it */
  let cx=P0.x+ux*s,cy=P0.y+uy*s;if(G.cardRect&&hits([G.cardRect],cx,cy,22))cy=G.cardRect.y+G.cardRect.h+26;
  c.save();c.translate(cx,cy);c.fillStyle='rgba(16,11,6,.88)';c.strokeStyle=g.col||GOLDC;c.lineWidth=2.5;c.beginPath();c.arc(0,0,19,0,7);c.fill();c.stroke();c.rotate(a);c.fillStyle=g.col||GOLDC;c.beginPath();c.moveTo(12,0);c.lineTo(1,-9);c.lineTo(1,-3.5);c.lineTo(-10,-3.5);c.lineTo(-10,3.5);c.lineTo(1,3.5);c.lineTo(1,9);c.closePath();c.fill();c.restore();
  c.save();c.font='bold 11px Inter,sans-serif';c.textAlign='center';c.textBaseline='middle';const tx=M5(d)+' m',ty=cy+(uy<-.5?30:-30);c.lineWidth=3;c.strokeStyle='#000';c.strokeText(tx,cx,ty);c.fillStyle='#fff';c.fillText(tx,cx,ty);c.restore()};
const _dm=G.drawMsgs;G.drawMsgs=()=>{_dm();if(!G.views)return;for(const vp of G.views())if(vp.p)drawNav(vp,vp.p)};
})();
