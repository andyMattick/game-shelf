// =====================================================================
//  The other shape. When he sees you, the man splits open into a
//  spider-legged thing as tall as the hallway and screams until it has
//  you. Lose it and it folds back into the man, who keeps searching.
//  Legs are animated with two-bone IK and a stepping gait; they fold in
//  to squeeze through doorways.
// =====================================================================
O.form='man';O.formT=0;
const SPIDER={enabled:false}; // off: he stays a man (the spider form is kept in the code, switched off)
const MON={g:new THREE.Group(),legGroup:new THREE.Group(),legs:[],spread:1,grow:0,prevX:0,prevZ:0,vx:0,vz:0,clackT:0,lunge:0};
function screamFaceTex(){return canvasTex((g,W,H)=>{
  g.fillStyle='#8a8678';g.fillRect(0,0,W,H);
  for(let i=0;i<600;i++){g.fillStyle=`rgba(${50+Math.random()*40},${30+Math.random()*30},${30+Math.random()*20},.15)`;g.fillRect(Math.random()*W,Math.random()*H,3,3)}
  const cx=W*0.25,cy=50;
  g.fillStyle='#050302';for(const s of[-1,1]){g.beginPath();g.ellipse(cx+s*12,cy,8,12,s*0.2,0,Math.PI*2);g.fill()}
  g.fillStyle='#030101';g.beginPath();g.ellipse(cx,cy+34,12,26,0,0,Math.PI*2);g.fill();          // mouth stretched open
  g.fillStyle='#c8c0a8';for(let i=-4;i<=4;i++){g.fillRect(cx+i*2.6-0.8,cy+10+Math.abs(i)*1.2,1.6,5);g.fillRect(cx+i*2.6-0.8,cy+55-Math.abs(i)*1.6,1.6,5)}
  g.strokeStyle='rgba(60,10,10,.6)';g.lineWidth=1;for(let i=0;i<14;i++){g.beginPath();const x=cx+mr(-26,26),y=cy+mr(-20,50);g.moveTo(x,y);g.lineTo(x+mr(-6,6),y+mr(4,12));g.stroke()}
},128,128,false)}
{
  const dark=mat(0x171210,.35,.1),pale=mat(0x6c685e,.85),rag=new THREE.MeshStandardMaterial({color:0x0c0b0d,roughness:1,side:THREE.DoubleSide}),bone=mat(0x231c19,.4);
  const add=(parent,geo,m,x,y,z,rx=0,ry=0,rz=0,sc)=>{const k=new THREE.Mesh(geo,m);k.position.set(x,y,z);k.rotation.set(rx,ry,rz);if(sc)k.scale.set(sc[0],sc[1],sc[2]);k.castShadow=true;k.receiveShadow=true;parent.add(k);return k};
  const Cy=(a,b,h,n=8)=>new THREE.CylinderGeometry(a,b,h,n),Sp=(r,a=12,b=9)=>new THREE.SphereGeometry(r,a,b),Bx=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
  MON.body=new THREE.Group();MON.g.add(MON.body);
  add(MON.body,Sp(0.5,14,10),dark,0,0,0,0,0,0,[1,0.72,1.15]);                         // thorax
  add(MON.body,Sp(0.62,14,10),dark,0,0.08,-0.95,0,0,0,[1,0.85,1.45]);                 // swollen abdomen
  for(let i=0;i<9;i++)add(MON.body,new THREE.ConeGeometry(0.05,0.3,6),bone,mr(-0.35,0.35),0.5+mr(0,0.2),-0.6-i*0.13,-0.5,0,mr(-0.4,0.4)); // spines
  MON.torso=new THREE.Group();MON.torso.position.set(0,0.28,0.32);MON.body.add(MON.torso);
  add(MON.torso,Cy(0.2,0.14,0.86,10),pale,0,0.43,0,0,0,0,[1,1,0.7]);                   // the man's body, stretched
  for(let i=0;i<5;i++)add(MON.torso,Bx(0.3-i*0.02,0.018,0.04),mat(0x5e5850,.8),0,0.5+i*0.07,0.11);  // ribs
  for(let i=0;i<7;i++)add(MON.torso,Bx(mr(0.06,0.12),mr(0.5,0.9),0.01),rag,mr(-0.2,0.2),mr(0.1,0.4),mr(-0.13,0.13),mr(-0.2,0.2),mr(0,3),mr(-0.2,0.2)); // what's left of the coat
  add(MON.torso,Cy(0.04,0.055,0.32,8),pale,0,0.98,0.03,0.25,0,0);
  MON.head=new THREE.Group();MON.head.rotation.order='YXZ';MON.head.position.set(0,1.14,0.08);MON.torso.add(MON.head);
  add(MON.head,Sp(0.13,18,14),new THREE.MeshStandardMaterial({map:screamFaceTex(),roughness:.8}),0,0.1,0,0,0,0,[0.9,1.35,1]);
  for(const s of[-1,1]){const e=new THREE.Mesh(Sp(0.011,8,6),O.eyeMat);e.position.set(s*0.062,0.135,0.1);MON.head.add(e)}
  add(MON.head,Cy(0.27,0.27,0.014,22),mat(0x070708,.7),0.05,0.3,-0.02,0.35,0,0.5);          // the hat, still on
  add(MON.head,Cy(0.12,0.138,0.17,18),mat(0x070708,.7),0.1,0.38,-0.05,0.35,0,0.5);
  MON.arms=[];
  for(const s of[-1,1]){const sh=new THREE.Group();sh.position.set(s*0.24,0.8,0);MON.torso.add(sh);add(sh,Cy(0.045,0.035,0.62,8),pale,0,-0.31,0);
    const el=new THREE.Group();el.position.y=-0.62;sh.add(el);add(el,Cy(0.035,0.025,0.7,8),pale,0,-0.35,0);
    for(let i=0;i<4;i++)add(el,Bx(0.01,0.2,0.01),pale,-0.018+i*0.012,-0.8,0,0.15,0,0);
    MON.arms.push({sh,el,s})}
  // eight legs: hips around the thorax, knees up near the ceiling, needle-pointed feet
  const segGeo=(a,b)=>{const g=new THREE.CylinderGeometry(a,b,1,7);g.translate(0,0.5,0);return g};
  const femG=segGeo(0.08,0.055),tibG=segGeo(0.05,0.006),jG=Sp(0.075,8,6);
  const angs=[0.42,1.0,1.65,2.35];
  for(const s of[1,-1])for(let i=0;i<4;i++){
    const a=s*angs[i],leg={a,hip:new THREE.Vector3(Math.sin(a)*0.42,0.02,Math.cos(a)*0.46),foot:new THREE.Vector3(),from:new THREE.Vector3(),to:new THREE.Vector3(),t:1,group:(i+(s>0?0:1))%2};
    leg.fem=new THREE.Mesh(femG,dark);leg.tib=new THREE.Mesh(tibG,bone);leg.joint=new THREE.Mesh(jG,dark);
    for(const m of[leg.fem,leg.tib,leg.joint]){m.castShadow=true;MON.legGroup.add(m)}
    MON.legs.push(leg);
  }
  MON.g.visible=false;MON.legGroup.visible=false;scene.add(MON.g,MON.legGroup);
}
const _Y=new THREE.Vector3(0,1,0),_v1=new THREE.Vector3(),_v2=new THREE.Vector3(),_v3=new THREE.Vector3(),_hw=new THREE.Vector3(),_kn=new THREE.Vector3(),_hp=new THREE.Vector3();
function placeSeg(m,a,b,radius){_v1.subVectors(b,a);const len=_v1.length();m.position.copy(a);m.quaternion.setFromUnitVectors(_Y,_v1.normalize());m.scale.set(radius,len,radius)}
function monClearance(){for(const r of[0.45,0.75,1.05,1.35,1.65])for(let k=0;k<8;k++){const a=k/8*Math.PI*2;if(!free(cellOf(O.x+Math.sin(a)*r),cellOf(O.z+Math.cos(a)*r)))return r}return 2}
function idealFoot(leg,k,out){
  const R=(0.7+1.5*MON.spread)*k,a=O.yaw+leg.a;
  return out.set(O.x+Math.sin(a)*R+MON.vx*0.22,0,O.z+Math.cos(a)*R+MON.vz*0.22);
}
function monScale(){return 0.3+0.7*ease(MON.grow)}
function startMorph(){
  if(!SPIDER.enabled)return;
  if(O.form==='toMan'){O.form='toMon';O.formT=0.55+MON.grow*0.7;screamStart(O.x,O.z);return}
  if(O.form!=='man')return;
  O.form='toMon';O.formT=0;O.pause=Math.max(O.pause,1.3);MON.cracks=[0.05,0.15,0.22,0.34,0.41,0.5];
}
function revertMorph(){
  if(O.form==='man'||O.form==='toMan')return;
  if(O.form==='toMon'&&O.formT<0.55){O.form='man';O.g.scale.set(1,1,1);return}
  O.form='toMan';O.formT=0;O.pause=Math.max(O.pause,0.8);screamStop();S.gurgle(O.x,O.z);
}
function monsterReset(){O.form='man';O.formT=0;MON.g.visible=false;MON.legGroup.visible=false;O.g.visible=O.mode!=='away';O.g.scale.set(1,1,1);screamStop()}
function updateMonster(dt,ts){
  const k0=monScale();
  if(O.form==='toMon'){
    O.formT+=dt;
    while(MON.cracks.length&&MON.cracks[0]<=O.formT){MON.cracks.shift();S.crack(O.x,O.z)}
    if(O.formT<0.55){ // the man convulses and stretches
      const t=O.formT/0.55;O.g.scale.set(1-0.12*t,1+0.4*t,1-0.1*t);
      R.head.rotation.x=-0.9*t+mr(-0.25,0.25);R.head.rotation.z=mr(-0.5,0.5);R.torso.rotation.x=mr(-0.4,0.6);
      R.shL.rotation.x=mr(-2.5,0.5);R.shR.rotation.x=mr(-2.5,0.5);
    }else if(!MON.g.visible){
      O.g.visible=false;O.g.scale.set(1,1,1);MON.g.visible=true;MON.legGroup.visible=true;MON.grow=0;MON.spread=0.4;MON.prevX=O.x;MON.prevZ=O.z;
      for(const l of MON.legs){idealFoot(l,0.3,l.foot);l.t=1}
      S.crack(O.x,O.z);S.slam(O.x,O.z);screamStart(O.x,O.z);
    }
    if(O.formT>=0.55)MON.grow=Math.min(1,(O.formT-0.55)/0.7);
    if(O.formT>=1.3)O.form='mon';
  }else if(O.form==='toMan'){
    O.formT+=dt;MON.grow=Math.max(0,1-O.formT/0.6);
    if(O.formT>=0.6){O.form='man';MON.g.visible=false;MON.legGroup.visible=false;O.g.visible=true}
  }
  if(!MON.g.visible)return;
  const k=monScale();
  // velocity (for leading the feet) and how much room there is to spread
  MON.vx=(O.x-MON.prevX)/Math.max(dt,1e-3);MON.vz=(O.z-MON.prevZ)/Math.max(dt,1e-3);MON.prevX=O.x;MON.prevZ=O.z;
  const sp=Math.hypot(MON.vx,MON.vz);if(sp>6){MON.vx=MON.vz=0}
  const want=clamp((monClearance()-0.35)/1.3,0.22,1);MON.spread+=(want-MON.spread)*Math.min(1,dt*5);
  // body
  MON.g.position.set(O.x,LV(O.lvl),O.z);MON.g.rotation.y=O.yaw;MON.g.scale.setScalar(k);
  const bob=Math.sin(ts*13)*0.05*Math.min(1,sp/2);
  MON.body.position.y=1.3+bob-(1-MON.spread)*0.12;MON.body.rotation.x=0.1*Math.min(1,sp/2.5)+(G.state==='caught'?0.25:0);
  const lunging=G.state==='caught';
  MON.torso.rotation.x=lunging?0.85:0.18+Math.sin(ts*7)*0.05;
  MON.head.rotation.set(-0.35+mr(-0.08,0.08),mr(-0.12,0.12),mr(-0.15,0.15));
  for(const a of MON.arms){a.sh.rotation.x=(lunging?-1.7:-1.0)+Math.sin(ts*9+a.s)*0.5;a.sh.rotation.z=a.s*0.25;a.el.rotation.x=-0.5+Math.sin(ts*11+a.s*2)*0.4}
  // legs: plant feet, step when they fall too far behind, solve knees
  MON.g.updateMatrixWorld(true);
  let stepping=0;for(const l of MON.legs)if(l.t<1)stepping++;
  const L1=1.6*k,L2=2.6*k;
  for(const l of MON.legs){
    idealFoot(l,k,_v3);
    if(l.t<1){l.t=Math.min(1,l.t+dt/0.15);const e=ease(l.t);l.foot.lerpVectors(l.from,l.to,e);l.foot.y=Math.sin(e*Math.PI)*0.35*k;if(l.t>=1){l.foot.y=0;MON.clackT-=1;if(MON.clackT<=0){MON.clackT=2;S.clack(l.foot.x,l.foot.z)}}}
    else if(l.foot.distanceTo(_v3)>0.5*k&&stepping<4&&!MON.legs.some(o=>o!==l&&o.t<1&&o.group===l.group&&Math.abs(o.a-l.a)<0.8)){
      l.from.copy(l.foot);l.to.copy(_v3);l.t=0;stepping++;
    }
    MON.body.localToWorld(_hw.copy(l.hip));
    // two-bone IK, knee bent up and outward
    _v1.subVectors(l.foot,_hw);let d=_v1.length();const dir=_v1.normalize();d=Math.min(d,L1+L2-0.01);
    const a=(L1*L1-L2*L2+d*d)/(2*d),h=Math.sqrt(Math.max(0,L1*L1-a*a));
    _v2.set(Math.sin(O.yaw+l.a),0,Math.cos(O.yaw+l.a)).multiplyScalar(0.35).add(_Y).normalize();
    const side=_hp.crossVectors(dir,_v2).normalize(),bend=_v2.crossVectors(side,dir).normalize();if(bend.y<0)bend.negate();
    _kn.copy(_hw).addScaledVector(dir,a).addScaledVector(bend,h);
    if(_kn.y>WALL_H-0.1)_kn.y=WALL_H-0.1;
    placeSeg(l.fem,_hw,_kn,k);placeSeg(l.tib,_kn,l.foot,k);l.joint.position.copy(_kn);l.joint.scale.setScalar(k);
  }
  MON.head.getWorldPosition(_v1);O.eyeY=_v1.y+0.1*k;
  screamUpdate(dt,O.x,O.z,_v1.y);
  ownerCol.minX=O.x-0.45;ownerCol.maxX=O.x+0.45;ownerCol.minZ=O.z-0.45;ownerCol.maxZ=O.z+0.45;
}
