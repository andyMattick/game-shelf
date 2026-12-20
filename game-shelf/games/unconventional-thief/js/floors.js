// =====================================================================
//  More house: a roof, a cellar (padlocked; the key is somewhere in the
//  house) and an attic (pull-down ladder in the hall), plus the dog's
//  crate. Which of these a house has depends on the night (?seed=).
//  Floors are levels: 0 is the ground floor, -1 the cellar, 1 the attic.
//  Collision is 2D, so every collider carries the level it belongs to.
// =====================================================================

// ---------- Tonight's house ----------
const PLAN=(()=>{
  const r=rand();
  const p={cellar:r<0.67,attic:r>=0.33};          // a third each: cellar only, attic only, both
  p.dogRoom=(rand()*5)|0;                         // which crate spot
  p.frontUnlocked=rand()<0.25;                    // sometimes he just forgets
  p.lockedDoor=rand()<0.6?((rand()*6)|0):-1;      // an inside door he keeps locked
  p.winPick=rand();                               // which window was left unlatched
  return p;
})();
const LEVELS={0:{base:0,name:''},'-1':{base:-3.2,name:'Cellar'},1:{base:3.12,name:'Attic'}};
const LV=l=>LEVELS[l]?LEVELS[l].base:0;
const lvlName=l=>LEVELS[l]?LEVELS[l].name:'';
// walkable boxes of the extra floors (for his searches)
const AREAS={'-1':{x0:0.4,x1:9.6,z0:0.4,z1:6.6},1:{x0:0.6,x1:23.4,z0:4.9,z1:13.1}};
const PORTALS=[];   // {lvl, up:{x,z,yaw} on floor 0, down:{x,z,yaw} on the other floor, open}
function portalTo(from,to){const other=from===0?to:from;return PORTALS.find(p=>p.lvl===other)}
function buildOn(lvl,fn){
  const g=new THREE.Group();g.position.y=LV(lvl);scene.add(g);
  const n0=spots.length;BUILD_LVL=lvl;BUILD_PARENT=g;
  try{fn(g)}finally{BUILD_LVL=0;BUILD_PARENT=null}
  for(let i=n0;i<spots.length;i++){spots[i].y+=LV(lvl);spots[i].lvl=lvl}
  g.updateMatrixWorld(true);
  return g;
}
const stoneTex=canvasTex(g=>{g.fillStyle='#45433e';g.fillRect(0,0,256,256);
  for(let y=0;y<256;y+=32)for(let x=(y/32%2)*24;x<256;x+=48){const s=55+Math.random()*25;g.fillStyle=`rgb(${s},${s-2},${s-6})`;g.fillRect(x+2,y+2,44,28)}});
const plankTex=canvasTex(g=>{for(let i=0;i<8;i++){const s=48+Math.random()*20;g.fillStyle=`rgb(${s+30},${s+12},${s-10})`;g.fillRect(i*32,0,32,256);g.fillStyle='rgba(15,8,0,.6)';g.fillRect(i*32,0,2,256)}});
function plainWall(x1,z1,x2,z2,h,m){ // a wall on the current build level
  const horiz=Math.abs(z1-z2)<1e-6,L=horiz?Math.abs(x2-x1):Math.abs(z2-z1),cx=(x1+x2)/2,cz=(z1+z2)/2;
  if(horiz){box(L,h,WT,m,cx,h/2,cz);addCollider(Math.min(x1,x2),Math.max(x1,x2),cz-WT/2,cz+WT/2)}
  else{box(WT,h,L,m,cx,h/2,cz);addCollider(cx-WT/2,cx+WT/2,Math.min(z1,z2),Math.max(z1,z2))}
}

// ---------- Roof (every house has one; it was flat before) ----------
const ROOF={eave:-0.45,ridge:9,rise:3.3,ang:0};
{
  const run=ROOF.ridge-ROOF.eave,len=Math.hypot(run,ROOF.rise);ROOF.ang=Math.atan2(ROOF.rise,run);
  const rm=new THREE.MeshStandardMaterial({color:0x1c1916,roughness:.95}),T=LV(1);
  for(const s of[-1,1]){ // north slab rises toward +z, south slab toward -z
    const m=box(24.9,0.16,len+0.1,rm,12,T+ROOF.rise/2-0.06,ROOF.ridge+s*run/2,{solid:true,dyn:true});
    m.rotation.x=s<0?-ROOF.ang:ROOF.ang;m.updateMatrix();m.matrixAutoUpdate=false;
  }
  box(25,0.14,0.22,mat(0x141210,.9),12,T+ROOF.rise+0.08,ROOF.ridge,{solid:false});
  // gable ends, each with a small dusty window
  const sh=new THREE.Shape();sh.moveTo(ROOF.eave,0);sh.lineTo(18-ROOF.eave,0);sh.lineTo(ROOF.ridge,ROOF.rise);sh.lineTo(ROOF.eave,0);
  const gm=new THREE.MeshStandardMaterial({map:TEX.wall,roughness:.95,side:THREE.DoubleSide});
  for(const x of[0,24]){
    const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),gm);m.rotation.y=-Math.PI/2;m.position.set(x,T,0);m.castShadow=true;m.receiveShadow=true;scene.add(m);solids.push(m);
    const s=x?1:-1;
    box(0.06,0.75,0.75,M.frame,x+s*0.04,T+1.55,ROOF.ridge,{solid:false,cast:false});
    box(0.07,0.62,0.62,new THREE.MeshStandardMaterial({color:0x0a0d14,roughness:.2,metalness:.3}),x+s*0.045,T+1.55,ROOF.ridge,{solid:false,cast:false});
    box(0.08,0.04,0.62,M.frame,x+s*0.05,T+1.55,ROOF.ridge,{solid:false,cast:false});box(0.08,0.62,0.04,M.frame,x+s*0.05,T+1.55,ROOF.ridge,{solid:false,cast:false});
  }
}
// height of the roof's underside above the attic floor at a given z
const roofH=z=>Math.max(0,(z<ROOF.ridge?z-ROOF.eave:18-ROOF.eave-z+0)*Math.tan(ROOF.ang)) ;

// ---------- Cellar: under the kitchen and laundry ----------
let cellarHatch=null,cellarStairs=null;
if(PLAN.cellar)buildOn(-1,()=>{
  const H=2.95,cm=new THREE.MeshStandardMaterial({map:stoneTex,roughness:1});
  const ft=TEX.gravel.clone();ft.needsUpdate=true;ft.repeat.set(5,4);
  mesh(new THREE.PlaneGeometry(10,7),new THREE.MeshStandardMaterial({map:ft,roughness:1}),5,0,3.5,{rx:-Math.PI/2,cast:false});
  box(10.2,0.2,7.2,mat(0x2a2620,1),5,H+0.1,3.5); // its ceiling is under the kitchen floor
  for(let x=1;x<10;x+=1.5)box(0.14,0.2,7,mat(0x2e2418,1),x,H-0.1,3.5,{solid:false,cast:false}); // joists
  plainWall(0,0,10,0,H,cm);plainWall(0,7,10,7,H,cm);plainWall(0,0,0,7,H,cm);plainWall(10,0,10,7,H,cm);
  // steep stairs up to the trapdoor in the laundry floor
  const st=new THREE.Group();st.position.set(8.7,0,2.2);BUILD_PARENT.add(st);
  const sm=mat(0x3a2a1a,.85);
  for(let i=0;i<9;i++)box(0.85,0.05,0.26,sm,0,0.3+i*0.31,0.85-i*0.19,{parent:st,solid:true});
  for(const s of[-1,1]){const k=box(0.05,0.2,3.2,sm,s*0.45,1.5,0.1,{parent:st,solid:false,dyn:true});k.rotation.x=1.0}
  addCollider(8.25,9.15,1.25,2.9);
  cellarStairs=box(0.9,0.5,0.3,new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),8.7,0.9,3.2,{solid:true,cast:false});
  // furnace, with a glow behind its grate
  F_box('cellar',1.3,1.0,1.3,1.1,1.7,0x2a2a2c,[[0,'top',0]],{rough:.5,metal:.6});
  box(0.5,0.25,0.02,new THREE.MeshBasicMaterial({color:0xff5a18}),1.3,0.45,1.56,{solid:false,cast:false});
  mesh(new THREE.CylinderGeometry(0.15,0.15,1.3,12),mat(0x3a3a3c,.5,.6),1.3,2.3,0.8,{});
  F_shelf('cellar',3.6,0.3,1.8,0.4,2.0,0x3a2c1c,1);
  F_shelf('cellar',6.0,0.3,1.6,0.4,2.0,0x3a2c1c,1);
  F_table('cellar',4.6,6.45,2.2,0.7,0.9,0x4a3824,[[-0.7,'top',0],[0.6,'top',0.1],[0,'under',0]]);
  for(let i=0;i<5;i++)box(0.03,mr(0.15,0.3),0.03,M.steel,3.7+i*0.12,1.25,6.78,{solid:false,cast:false}); // tools on the wall
  F_box('cellar',1.0,5.9,0.9,0.9,0.7,0x5a4a32,[[0,'top',0]]);box(0.7,0.5,0.7,mat(0x6a5636,.8),1.0,0.95,5.88);
  F_box('cellar',2.3,6.2,0.7,0.7,0.55,0x5a4a32,[[0,'top',0]]);
  mesh(new THREE.CylinderGeometry(0.32,0.32,1.6,18),mat(0x6a6a64,.5,.5),9.35,0.8,6.3,{solid:true});addCollider(9.0,9.7,5.95,6.65); // water heater
  F_table('cellar',7.0,4.6,1.2,0.6,0.75,0x3a2c1c,[[0,'top',0]]);
  // the coal bin: a place to hide
  const bin=F_cabinet('cellar',0.45,3.6,0.7,1.3,1.8,0x2a2018,'+x',[[0,'top',0]]);
  HIDES.push({id:'coalbin',room:'cellar',lvl:-1,name:'the coal bin',mesh:bin,view:[0.45,LV(-1)+1.3,3.6],yaw:-Math.PI/2,app:[1.2,3.6],mask:'slats'});
  // a dead bulb on a cord
  box(0.01,0.5,0.01,M.black,5,H-0.25,3.5,{solid:false,cast:false});mesh(new THREE.SphereGeometry(0.05,10,8),new THREE.MeshBasicMaterial({color:0x221e18}),5,H-0.55,3.5,{cast:false});
});
if(PLAN.cellar){
  // the trapdoor in the laundry floor, padlocked
  const g=grp(8.7,2.2);cellarHatch=g;
  const lid=box(0.9,0.04,0.9,mat(0x3a2818,.8),0,0.02,0,{parent:g});
  for(const z of[-0.3,0,0.3])box(0.9,0.045,0.04,mat(0x2a1c10,.8),0,0.022,z,{parent:g,solid:false,cast:false});
  const lock=box(0.07,0.09,0.05,M.brass,0,0.06,0.42,{parent:g,solid:false});
  g.userData={lid,lock};
  PORTALS.push({lvl:-1,up:{x:9.45,z:2.6,yaw:-Math.PI/2},down:{x:8.7,z:3.6,yaw:Math.PI},open:false,locked:true,hatch:lid,stairs:cellarStairs});
  lid.userData.interact={kind:'portal',p:PORTALS[PORTALS.length-1],from:0};
  cellarStairs.userData.interact={kind:'portal',p:PORTALS[PORTALS.length-1],from:-1};
}

// ---------- Attic: under the new roof ----------
let atticHatch=null;
if(PLAN.attic){
  const A0=4.6,A1=13.4; // knee walls
  buildOn(1,()=>{
    const pt=plankTex.clone();pt.needsUpdate=true;pt.repeat.set(12,5);
    mesh(new THREE.PlaneGeometry(24,18),new THREE.MeshStandardMaterial({map:pt,roughness:1}),12,0.005,9,{rx:-Math.PI/2,cast:false});
    const km=mat(0x3a2e22,1);
    for(const z of[A0,A1]){const h=roofH(z);box(24,h,0.08,km,12,h/2,z);addCollider(0,24,z-0.1,z+0.1)}
    addCollider(-0.2,0.1,0,18);addCollider(23.9,24.2,0,18);
    for(let x=1;x<24;x+=1.6)for(const z of[A0-0.05,A1+0.05]){ // rafters
      const L=Math.hypot(ROOF.ridge-z,ROOF.rise-roofH(z)),m=box(0.1,0.14,L,mat(0x2e2216,1),x,(roofH(z)+ROOF.rise)/2-0.12,(z+ROOF.ridge)/2,{solid:false,cast:false,dyn:true});
      m.rotation.x=z<ROOF.ridge?-ROOF.ang:ROOF.ang;m.updateMatrix();m.matrixAutoUpdate=false}
    // clutter: trunks, boxes, sheet-covered chairs, a dress form, an old crib
    const trunk=F_box('attic',4.2,12.6,1.1,0.6,0.6,0x3a2414,[[0,'top',0]]);
    box(1.12,0.06,0.62,M.brass,4.2,0.45,12.6,{solid:false,cast:false});
    HIDES.push({id:'trunk',room:'attic',lvl:1,name:'the steamer trunk',mesh:trunk,view:[4.2,LV(1)+0.35,12.6],yaw:0,app:[4.2,11.7],mask:'crack',low:true});
    F_box('attic',2.0,6.0,0.8,0.8,0.6,0x6a5636,[[0,'top',0]]);F_box('attic',2.9,5.6,0.6,0.6,0.45,0x5a4a32,[[0,'top',0]]);
    F_box('attic',9.5,5.6,1.0,0.7,0.7,0x6a5636,[[-0.2,'top',0]]);F_box('attic',10.6,5.4,0.6,0.5,0.4,0x5a4a32,[[0,'top',0]]);
    F_table('attic',15.5,12.5,1.4,0.7,0.75,0x4a3420,[[-0.4,'top',0],[0.4,'top',0]]);
    F_box('attic',20.5,12.5,1.2,0.7,0.8,0x3a2414,[[0,'top',0]]);
    F_box('attic',21.8,6.0,0.8,0.8,0.8,0x6a5636,[[0,'top',0]]);F_box('attic',20.9,5.5,0.6,0.6,0.5,0x5a4a32,[[0,'top',0]]);
    for(const [x,z] of[[13,6.2],[17.5,6.3]]){const g=grp(x,z,mr(-0.5,0.5));box(0.5,0.9,0.5,mat(0xb8b2a4,1),0,0.45,0,{parent:g});box(0.55,0.55,0.12,mat(0xb8b2a4,1),0,1.1,0.22,{parent:g});addCollider(x-0.3,x+0.3,z-0.3,z+0.3);spots.push({room:'attic',x,y:0.905,z})}
    {const g=grp(7.5,12.6);mesh(new THREE.CylinderGeometry(0.16,0.12,0.55,14),mat(0x5a4a3a,1),0,1.25,0,{parent:g});mesh(new THREE.CylinderGeometry(0.02,0.02,0.95,6),M.black,0,0.5,0,{parent:g});mesh(new THREE.CylinderGeometry(0.2,0.2,0.03,12),M.black,0,0.02,0,{parent:g});addCollider(7.3,7.7,12.4,12.8)}
    {const m=mat(0x5a4632,.8);const g=grp(18.2,12.4);for(const x of[-0.5,0.5])for(const z of[-0.3,0.3])box(0.04,0.8,0.04,m,x,0.4,z,{parent:g});for(let i=0;i<9;i++)box(0.02,0.5,0.02,m,-0.45+i*0.11,0.55,0.3,{parent:g,solid:false});box(1.04,0.04,0.64,m,0,0.3,0,{parent:g});addCollider(17.65,18.75,12.05,12.75);spots.push({room:'attic',x:18.2,y:0.33,z:12.4})}
    portrait(6,A0,'+z',0.5,0.65,1.0,'single');portrait(19,A1,'-z',0.8,0.55,1.0,'family');
    rug(12,9,3.0,1.6,'#2a1e1a','#5a4a3a');
  });
  // pull-down ladder in the hall ceiling, and the opening in the attic floor
  const g=grp(6.5,8.5);atticHatch=g;
  const pivot=new THREE.Group();pivot.position.set(0,WALL_H-0.01,-0.45);g.add(pivot);
  const lid=box(0.7,0.04,0.9,mat(0x4e4436,.9),0,0,0.45,{parent:pivot,dyn:true});
  const cord=box(0.01,0.45,0.01,mat(0xc8c0a8,1),0,-0.24,0.85,{parent:pivot,solid:false,cast:false,dyn:true});
  const ladder=new THREE.Group();ladder.position.set(0,WALL_H,-0.35);ladder.visible=false;g.add(ladder);
  const lm=mat(0x6a5236,.8);
  for(const s of[-1,1])box(0.05,3.3,0.05,lm,s*0.26,-1.6,0,{parent:ladder,solid:false});
  for(let i=0;i<10;i++)box(0.52,0.03,0.05,lm,0,-0.3-i*0.31,0,{parent:ladder,solid:false});
  ladder.rotation.x=-0.42;
  const hole=box(0.75,0.02,0.95,new THREE.MeshBasicMaterial({color:0x020203}),6.5,LV(1)+0.012,8.5,{solid:false,cast:false});hole.visible=false;
  const rim=box(0.75,0.02,0.95,mat(0x3a2e22,1),6.5,LV(1)+0.013,8.5,{solid:true,cast:false});
  g.userData={pivot,lid,cord,ladder,hole};
  PORTALS.push({lvl:1,up:{x:6.5,z:9.4,yaw:Math.PI},down:{x:6.5,z:9.4,yaw:Math.PI},open:false,locked:false,hatch:lid,attic:g,rim});
  const P_=PORTALS[PORTALS.length-1];
  lid.userData.interact={kind:'portal',p:P_,from:0};cord.userData.interact=lid.userData.interact;rim.userData.interact={kind:'portal',p:P_,from:1};
}

// ---------- The dog's crate ----------
const DOG_SPOTS=[ // x,z, yaw the crate's open end faces
  {x:7.65,z:1.6,yaw:Math.PI/2,room:'laundry'},{x:23.35,z:2.2,yaw:-Math.PI/2,room:'study'},{x:19.4,z:17.3,yaw:Math.PI,room:'bedroom'},
  {x:1.5,z:17.15,yaw:Math.PI,room:'living'},{x:15.35,z:5.0,yaw:-Math.PI/2,room:'dining'}];
const DOG=Object.assign({},DOG_SPOTS[PLAN.dogRoom%DOG_SPOTS.length],{state:'sleep',t:0,bark:0,cd:0});
{
  const along=Math.abs(Math.sin(DOG.yaw))>0.5,W=along?1.0:0.7,D=along?0.7:1.0; // crate footprint
  const g=grp(DOG.x,DOG.z,DOG.yaw);DOG.g=g;
  const wm=mat(0x2a2a2c,.5,.7);
  for(let i=0;i<=8;i++){const x=-0.35+i*0.0875;box(0.012,0.7,0.012,wm,x,0.35,-0.5,{parent:g,solid:false,cast:false});box(0.012,0.7,0.012,wm,x,0.35,0.5,{parent:g,solid:false,cast:false})}
  for(let i=0;i<=11;i++){const z=-0.5+i*0.0909;for(const x of[-0.35,0.35])box(0.012,0.7,0.012,wm,x,0.35,z,{parent:g,solid:false,cast:false})}
  for(const y of[0.02,0.7])for(const x of[-0.35,0.35])box(0.02,0.02,1.0,wm,x,y,0,{parent:g,solid:false,cast:false});
  box(0.7,0.02,1.0,wm,0,0.7,0,{parent:g,solid:false,cast:false});
  box(0.66,0.04,0.96,mat(0x4a3a2a,1),0,0.02,0,{parent:g,solid:false,cast:false});
  box(0.5,0.06,0.6,mat(0x6a2a2a,1),0,0.06,-0.1,{parent:g,solid:false,cast:false}); // blanket
  addCollider(DOG.x-W/2,DOG.x+W/2,DOG.z-D/2,DOG.z+D/2);
  // the dog: dark, short-haired, sleeping curled until something wakes it
  const fur=mat(0x6a4a2c,.95),dg=new THREE.Group();dg.position.set(0,0,-0.05);g.add(dg);DOG.body=dg;
  const torso=new THREE.Mesh(new THREE.SphereGeometry(0.17,12,9),fur);torso.scale.set(1,0.9,1.7);torso.position.y=0.2;dg.add(torso);
  const head=new THREE.Group();head.position.set(0,0.3,0.3);dg.add(head);DOG.head=head;
  const sk=new THREE.Mesh(new THREE.SphereGeometry(0.1,12,9),fur);head.add(sk);
  const snout=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.07,0.12),fur);snout.position.set(0,-0.02,0.1);head.add(snout);
  const nose=new THREE.Mesh(new THREE.SphereGeometry(0.02,8,6),M.black);nose.position.set(0,0,0.16);head.add(nose);
  for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.09,0.02),fur);e.position.set(s*0.06,0.08,-0.01);e.rotation.z=s*0.4;head.add(e)}
  DOG.eyes=new THREE.MeshBasicMaterial({color:0x0a0806});
  for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(0.013,6,4),DOG.eyes);e.position.set(s*0.04,0.03,0.08);head.add(e)}
  DOG.legs=[];for(const [x,z] of[[-0.08,0.18],[0.08,0.18],[-0.08,-0.18],[0.08,-0.18]]){const l=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.022,0.2,6),fur);l.position.set(x,0.1,z);dg.add(l);DOG.legs.push(l)}
  const tail=new THREE.Mesh(new THREE.CylinderGeometry(0.015,0.01,0.2,6),fur);tail.position.set(0,0.27,-0.33);tail.rotation.x=-0.9;dg.add(tail);DOG.tail=tail;
  dg.traverse(o=>{if(o.isMesh)o.castShadow=true});
}
