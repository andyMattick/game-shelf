// =====================================================================
//  House: shell, doors, room lights, decor, furniture, hiding places,
//  grandfather clock, creaky floorboards
// =====================================================================

const ROOMS=[
  {id:'kitchen',name:'Kitchen',    x0:0, x1:7, z0:0, z1:7, floor:'tile'},
  {id:'laundry',name:'Laundry',    x0:7, x1:10,z0:0, z1:7, floor:'tile'},
  {id:'dining', name:'Dining room',x0:10,x1:16,z0:0, z1:7, floor:'wood'},
  {id:'study',  name:'Study',      x0:16,x1:24,z0:0, z1:7, floor:'wood'},
  {id:'hall',   name:'Hallway',    x0:0, x1:24,z0:7, z1:10,floor:'wood'},
  {id:'living', name:'Living room',x0:0, x1:10,z0:10,z1:18,floor:'carpet'},
  {id:'entry',  name:'Entry',      x0:10,x1:14,z0:10,z1:18,floor:'wood'},
  {id:'bedroom',name:'Bedroom',    x0:14,x1:20,z0:10,z1:18,floor:'carpet'},
  {id:'bath',   name:'Bathroom',   x0:20,x1:24,z0:10,z1:18,floor:'tile'},
];
const roomAt=(x,z)=>ROOMS.find(r=>x>=r.x0&&x<r.x1&&z>=r.z0&&z<r.z1);
for(const r of ROOMS){
  const w=r.x1-r.x0,d=r.z1-r.z0,t=TEX[r.floor].clone();t.needsUpdate=true;
  const s=r.floor==='tile'?1.2:2;t.repeat.set(w/s,d/s);
  mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({map:t,roughness:r.floor==='tile'?.5:.9}),(r.x0+r.x1)/2,0,(r.z0+r.z1)/2,{rx:-Math.PI/2,cast:false});
}
box(24.4,0.12,18.4,M.ceil,12,WALL_H+0.06,9);

// ---------- Walls, windows, curtains, doors ----------
function wall(x1,z1,x2,z2,openings=[]){
  const horiz=Math.abs(z1-z2)<1e-6,s0=horiz?x1:z1,s1=horiz?x2:z2,fixed=horiz?z1:x1;
  const inward=Math.sign(horiz?9-fixed:12-fixed);
  const col=(a,b)=>horiz?addCollider(a,b,fixed-WT/2,fixed+WT/2):addCollider(fixed-WT/2,fixed+WT/2,a,b);
  const put=(L,h,T,mt,along,y,off,o)=>horiz?box(L,h,T,mt,along,y,fixed+off,o):box(T,h,L,mt,fixed+off,y,along,o);
  const seg=(a,b,y0,y1,collide)=>{
    if(b-a<0.01||y1-y0<0.01)return;
    put(b-a,y1-y0,WT,M.wall,(a+b)/2,(y0+y1)/2,0);
    if(y0===0)put(b-a,0.12,WT+0.03,M.trim,(a+b)/2,0.06,0,{solid:false,cast:false});
    if(collide)col(a,b);
  };
  openings.sort((p,q)=>p.at-q.at);
  let cur=s0;
  for(const o of openings){
    const a=o.at-o.w/2,b=o.at+o.w/2;
    seg(cur,a,0,WALL_H,true);
    if(o.type==='window'){
      seg(a,b,0,o.sill,false);seg(a,b,o.top,WALL_H,false);col(a,b);
      const gw=b-a,gh=o.top-o.sill,gy=(o.sill+o.top)/2;
      put(gw,gh,0.02,M.glass,o.at,gy,0,{cast:false,solid:false});
      put(0.05,gh,0.08,M.frame,o.at,gy,0,{solid:false});put(gw,0.05,0.08,M.frame,o.at,gy,0,{solid:false});
      put(gw+0.16,0.05,0.16,M.trim,o.at,o.sill,inward*0.06,{solid:false});
      let gapA=a,gapB=b;
      if(gw>0.6){ // curtains, drawn a random amount; the gap is where moon and headlights get in
        const cl=Math.random()<0.3?mr(0.25,0.42):mr(0.04,0.14),cr=Math.random()<0.3?mr(0.25,0.42):mr(0.04,0.14);
        gapA=a+cl*gw;gapB=b-cr*gw;const cc=mpick([0x4a1c1c,0x3a3a24,0x23283a,0x40322a]),off=inward*(WT/2+0.1);
        put(gw+0.5,0.025,0.025,M.brass,o.at,o.top+0.18,off,{solid:false,cast:false});
        for(const [p0,p1] of [[a-0.2,gapA],[gapB,b+0.2]]){
          const k=Math.max(2,Math.round((p1-p0)/0.11)),sw=(p1-p0)/k,ch=o.top+0.16-0.22;
          for(let i=0;i<k;i++)put(sw+0.01,ch,0.035,mat(cc,1),p0+sw*(i+0.5),0.22+ch/2,off+(i%2?0.018:-0.018),{solid:false});
        }
      }
      windows.push({horiz,fixed,inward,a,b,gapA,gapB,sill:o.sill,top:o.top});
    }else{
      const h=o.h||2.2;
      seg(a,b,h,WALL_H,false);
      for(const e of[a,b])put(0.07,h,WT+0.05,M.trim,e,h/2,0,{solid:false,cast:false});
      put(o.w+0.14,0.07,WT+0.05,M.trim,o.at,h+0.035,0,{solid:false,cast:false});
      if(o.type==='door')addDoor(horiz,fixed,o.at,o.w,o.swing,o.front);
    }
    cur=b;
  }
  seg(cur,s1,0,WALL_H,true);
}
const OPEN=1.45;
let frontDoor=null;
function addDoor(horiz,fixed,at,w,swing,front){
  const pivot=new THREE.Group();
  pivot.position.set(horiz?at-w/2:fixed,0,horiz?fixed:at-w/2);
  const base=horiz?0:-Math.PI/2;pivot.rotation.y=base;
  const pw=w-0.04;
  const panel=box(pw,2.15,0.05,front?mat(0x3a1e14,.6):M.door,pw/2+0.02,1.075,0,{parent:pivot});
  for(const y of[0.55,1.6])box(pw-0.2,0.5,0.06,front?mat(0x341a10,.6):mat(0x3e2a1b,.7),pw/2+0.02,y,0,{parent:pivot,solid:false,cast:false});
  for(const s of[-1,1])mesh(new THREE.SphereGeometry(0.035,10,8),M.brass,pw-0.06,1.0,s*0.05,{parent:pivot,cast:false});
  scene.add(pivot);
  const col=horiz?addCollider(at-w/2,at+w/2,fixed-0.08,fixed+0.08):addCollider(fixed-0.08,fixed+0.08,at-w/2,at+w/2);
  doorCols.add(col);
  const d={pivot,base,swing,angle:0,target:0,col,front:!!front,x:horiz?at:fixed,z:horiz?fixed:at,byOwner:false,mem:false};
  panel.userData.interact=front?{kind:'exit'}:{kind:'door',door:d};
  if(!front&&rand()<0.55)d.angle=d.target=OPEN*rr(0.6,1);
  d.mem=d.target!==0; // how he left it: he'll notice if you change it
  doors.push(d);if(front)frontDoor=d;
  return d;
}
const win=(at,w=1.5,sill=0.9,top=2.2)=>({type:'window',at,w,sill,top});
wall(-0.1,0,24.1,0,[win(3.5),win(13),win(20)]);
wall(-0.1,18,24.1,18,[win(3),win(7),win(10.85,0.4,0.3,2.1),{type:'door',at:12,w:1.1,swing:1,front:true},win(13.15,0.4,0.3,2.1),win(17),win(22.4,0.8,1.4,2.1)]);
wall(0,0,0,18,[win(3.5),win(14)]);
wall(24,0,24,18,[win(3.5),win(14,1.2)]);
wall(0,7,24,7,[{type:'door',at:3.5,w:1,swing:-1},{type:'door',at:8.5,w:1,swing:-1},{type:'arch',at:13,w:2},{type:'door',at:20,w:1,swing:-1}]);
wall(0,10,24,10,[{type:'arch',at:5,w:2},{type:'arch',at:12,w:3.2,h:2.5},{type:'door',at:17,w:1,swing:-1},{type:'door',at:22,w:1,swing:-1}]);
wall(7,0,7,7,[{type:'door',at:3.5,w:1,swing:1}]);
wall(10,0,10,7,[{type:'door',at:2,w:1,swing:1}]);
wall(16,0,16,7,[{type:'door',at:2,w:1,swing:1}]);
wall(10,10,10,18,[{type:'arch',at:14,w:1.6}]);
wall(14,10,14,18);
wall(20,10,20,18,[{type:'door',at:12,w:1,swing:1}]);

// ---------- Room lights: he switches them on as he goes ----------
// A pool of 4 lights moves between rooms, so the number of lights (and shaders) never changes.
const ZONES=ROOMS.filter(r=>r.id!=='hall').map(r=>({id:r.id,x0:r.x0,x1:r.x1,z0:r.z0,z1:r.z1,lx:(r.x0+r.x1)/2,lz:(r.z0+r.z1)/2}));
ZONES.push({id:'hallW',x0:0,x1:8,z0:7,z1:10,lx:4,lz:8.5},{id:'hallC',x0:8,x1:16,z0:7,z1:10,lx:12,lz:8.5},{id:'hallE',x0:16,x1:24,z0:7,z1:10,lx:20,lz:8.5});
for(const z of ZONES){
  z.dist=Math.hypot(z.x1-z.x0,z.z1-z.z0)*0.62+1.2;z.on=false;
  box(0.012,0.5,0.012,M.black,z.lx,WALL_H-0.25,z.lz,{solid:false,cast:false});
  z.shade=mesh(new THREE.CylinderGeometry(0.05,0.22,0.18,16,1,true),new THREE.MeshStandardMaterial({color:0x3a3a36,roughness:.6,metalness:.3,side:THREE.DoubleSide,emissive:0xffcf8a,emissiveIntensity:0}),z.lx,WALL_H-0.55,z.lz,{cast:false});
  z.bulb=mesh(new THREE.SphereGeometry(0.05,10,8),new THREE.MeshBasicMaterial({color:0x221e18}),z.lx,WALL_H-0.6,z.lz,{cast:false});
}
const zoneAt=(x,z)=>ZONES.find(q=>x>=q.x0&&x<q.x1&&z>=q.z0&&z<q.z1);
const roomLights=[0,1,2,3].map(()=>{const l=new THREE.PointLight(0xffd59a,0,8,2);scene.add(l);return{l,zone:null,t:0,target:0,flick:0}});
function lightOn(zid){
  const z=ZONES.find(q=>q.id===zid);if(!z||z.on)return;
  let s=roomLights.find(q=>!q.zone);
  if(!s){s=roomLights.reduce((a,b)=>a.t<b.t?a:b);lightOff(s.zone.id)}
  s.zone=z;s.t=performance.now();s.l.position.set(z.lx,2.4,z.lz);s.l.distance=z.dist;s.target=1.2;s.flick=0.25;
  z.on=true;z.bulb.material.color.setHex(0xffe6b8);z.shade.material.emissiveIntensity=0.7;S.lightswitch(z.lx,z.lz);
}
function lightOff(zid){
  const z=ZONES.find(q=>q.id===zid);if(!z||!z.on)return;
  const s=roomLights.find(q=>q.zone===z);if(s){s.zone=null;s.target=0;s.l.intensity=0}
  z.on=false;z.bulb.material.color.setHex(0x221e18);z.shade.material.emissiveIntensity=0;S.lightswitch(z.lx,z.lz);
}
function updateRoomLights(dt){for(const s of roomLights){if(!s.zone)continue;if(s.flick>0){s.flick-=dt;s.l.intensity=Math.random()<0.5?0.2:s.target}else s.l.intensity=s.target}}
const isLitAt=(x,z)=>{const q=zoneAt(x,z);return !!(q&&q.on)};

// ---------- Decor helpers ----------
const WALLN={'+z':[0,1,0],'-z':[0,-1,Math.PI],'+x':[1,0,Math.PI/2],'-x':[-1,0,-Math.PI/2]};
function paintPortrait(kind){
  return canvasTex((g,W,H)=>{
    const bgs=[['#2a2016','#0e0a06'],['#1e2620','#080c09'],['#262230','#0b0a10'],['#30221a','#100a06']];
    const [c0,c1]=kind==='owner'?['#221a14','#060403']:mpick(bgs);
    let gr=g.createRadialGradient(W/2,H*0.35,10,W/2,H/2,H*0.8);gr.addColorStop(0,c0);gr.addColorStop(1,c1);g.fillStyle=gr;g.fillRect(0,0,W,H);
    const person=(x,y,s,cloth,skin,hat,eyes)=>{
      g.fillStyle=cloth;g.beginPath();g.moveTo(x-60*s,H);g.quadraticCurveTo(x-58*s,y+48*s,x,y+40*s);g.quadraticCurveTo(x+58*s,y+48*s,x+60*s,H);g.fill();
      g.fillStyle=skin;g.beginPath();g.ellipse(x,y,22*s,29*s,0,0,Math.PI*2);g.fill();
      g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.ellipse(x+7*s,y+3*s,16*s,26*s,0,0,Math.PI*2);g.fill();
      if(hat){g.fillStyle='#070707';g.fillRect(x-24*s,y-58*s,48*s,34*s);g.beginPath();g.ellipse(x,y-24*s,44*s,9*s,0,0,Math.PI*2);g.fill()}
      if(eyes){g.fillStyle='#0a0806';g.fillRect(x-10*s,y-4*s,6*s,3*s);g.fillRect(x+4*s,y-4*s,6*s,3*s)}
    };
    if(kind==='landscape'){
      gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#0e1626');gr.addColorStop(1,'#2a3040');g.fillStyle=gr;g.fillRect(0,0,W,H);
      g.fillStyle='#cfd2c0';g.beginPath();g.arc(W*0.7,H*0.25,16,0,7);g.fill();
      ['#1a2418','#121a10','#0a0e08'].forEach((c,i)=>{g.fillStyle=c;g.beginPath();g.moveTo(0,H);for(let x=0;x<=W;x+=16)g.lineTo(x,H*(0.55+i*0.12)+Math.sin(x*0.03+i*2)*14);g.lineTo(W,H);g.fill()});
    }else if(kind==='map'){
      g.fillStyle='#b8a27a';g.fillRect(0,0,W,H);g.fillStyle='#8a7250';for(let i=0;i<6;i++){g.beginPath();g.ellipse(mr(30,W-30),mr(30,H-30),mr(20,60),mr(15,40),mr(0,3),0,7);g.fill()}
      g.strokeStyle='rgba(60,40,20,.5)';for(let i=0;i<8;i++){g.beginPath();g.moveTo(0,i*H/8);g.lineTo(W,i*H/8);g.stroke();g.beginPath();g.moveTo(i*W/8,0);g.lineTo(i*W/8,H);g.stroke()}
    }else if(kind==='owner'){
      person(W/2,H*0.42,1.5,'#141418','#8a7a68',true,true);
    }else{
      const n=kind==='family'?2+((Math.random()*3)|0):1;
      for(let i=0;i<n;i++){const x=W*(i+1)/(n+1),child=n>2&&i===n-1,s=child?0.75:(n>1?0.95:1.4);
        person(x,H*(child?0.58:0.42)+(i%2)*8,s,mpick(['#2a1c14','#1c2430','#30241c','#241c28']),mpick(['#a08c74','#8e7a66','#b09a80']),false,false)}
    }
    gr=g.createRadialGradient(W/2,H/2,H*0.2,W/2,H/2,H*0.7);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.6)');g.fillStyle=gr;g.fillRect(0,0,W,H);
    g.strokeStyle='rgba(255,230,180,.05)';for(let i=0;i<40;i++){g.beginPath();const x=Math.random()*W,y=Math.random()*H;g.moveTo(x,y);g.lineTo(x+mr(-20,20),y+mr(-20,20));g.stroke()}
  },256,320,false);
}
function portrait(x,z,face,w,h,y,kind){
  const [nx,nz,rot]=WALLN[face],g=grp(x+nx*(WT/2+0.02),z+nz*(WT/2+0.02),rot);
  box(w+0.12,h+0.12,0.04,M.gilt,0,y,0,{parent:g,solid:false});
  mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:paintPortrait(kind),roughness:.7}),0,y,0.022,{parent:g,cast:false});
}
function wallMirror(x,z,face,w,h,y){
  const [nx,nz,rot]=WALLN[face],g=grp(x+nx*(WT/2+0.02),z+nz*(WT/2+0.02),rot);
  box(w+0.08,h+0.08,0.03,M.gilt,0,y,0,{parent:g,solid:false});
  mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({color:0x8a98a8,roughness:.05,metalness:1}),0,y,0.017,{parent:g,cast:false});
}
function sconce(x,z,face){const [nx,nz,rot]=WALLN[face],g=grp(x+nx*(WT/2),z+nz*(WT/2),rot);box(0.08,0.14,0.04,M.brass,0,1.9,0.02,{parent:g,solid:false,cast:false});mesh(new THREE.CylinderGeometry(0.05,0.08,0.12,12,1,true),new THREE.MeshStandardMaterial({color:0xcfc2a0,roughness:1,side:THREE.DoubleSide}),0,2.0,0.1,{parent:g,cast:false})}
function rug(x,z,w,d,c1,c2){
  // painted at the rug's own proportions, with the motif repeated along long rugs, so nothing stretches
  const alongX=w>=d,r=Math.max(w,d)/Math.min(w,d),S_=128,Lp=Math.min(2048,Math.round(S_*r)),W=alongX?Lp:S_,H=alongX?S_:Lp;
  const t=canvasTex(g=>{
    g.fillStyle=c1;g.fillRect(0,0,W,H);g.strokeStyle=c2;g.lineWidth=7;g.strokeRect(8,8,W-16,H-16);g.lineWidth=2;g.strokeRect(17,17,W-34,H-34);
    const n=Math.max(1,Math.round(r));
    for(let i=0;i<n;i++){const cx=alongX?(i+0.5)*W/n:W/2,cy=alongX?H/2:(i+0.5)*H/n;
      for(let k=0;k<4;k++){g.save();g.translate(cx,cy);g.rotate(Math.PI/4);g.globalAlpha=0.25+k*0.12;g.fillStyle=c2;const s=S_*0.42-k*10;g.fillRect(-s/2,-s/2,s,s);g.restore()}}
    g.globalAlpha=1;for(let i=0;i<W*H/12;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*0.15})`;g.fillRect(Math.random()*W,Math.random()*H,2,2)}
  },W,H,false);
  mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({map:t,roughness:1,polygonOffset:true,polygonOffsetFactor:-2}),x,0.004,z,{rx:-Math.PI/2,cast:false});
}
const leafGeo=new THREE.SphereGeometry(0.07,8,6);
function F_plant(room,x,z,s=1){
  mesh(new THREE.CylinderGeometry(0.17*s,0.12*s,0.3*s,14),M.pot,x,0.15*s,z,{solid:true});
  mesh(new THREE.CylinderGeometry(0.155*s,0.155*s,0.02,14),M.soil,x,0.3*s,z,{cast:false});
  const n=7+((Math.random()*4)|0);
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2+Math.random(),tilt=mr(0.3,0.9),len=mr(0.35,0.6)*s;
    const l=new THREE.Mesh(leafGeo,Math.random()<0.5?M.leaf:M.leaf2);l.scale.set(0.9*s,len/0.07/2,0.25*s);
    l.position.set(x+Math.sin(a)*Math.sin(tilt)*len*0.5,0.3*s+Math.cos(tilt)*len*0.5,z+Math.cos(a)*Math.sin(tilt)*len*0.5);
    l.rotation.set(Math.cos(a)*tilt,0,-Math.sin(a)*tilt);l.castShadow=true;scene.add(l);l.updateMatrix();l.matrixAutoUpdate=false}
  addCollider(x-0.17*s,x+0.17*s,z-0.17*s,z+0.17*s);
  if(s>=1)spots.push({room,x:x+0.32,y:0.003,z});
}
function F_trash(room,x,z){
  mesh(new THREE.CylinderGeometry(0.16,0.13,0.36,16,1,true),new THREE.MeshStandardMaterial({color:0x3a3d40,roughness:.5,metalness:.5,side:THREE.DoubleSide}),x,0.18,z,{solid:true});
  mesh(new THREE.CircleGeometry(0.13,16),M.steel,x,0.01,z,{rx:-Math.PI/2,cast:false});
  for(let i=0;i<3;i++)mesh(new THREE.IcosahedronGeometry(0.045,0),M.paperball,x+mr(-0.06,0.06),0.05+i*0.03,z+mr(-0.06,0.06),{cast:false});
  addCollider(x-0.16,x+0.16,z-0.16,z+0.16);
  spots.push({room,x,y:0.02,z});
}
function floorLamp(x,z){
  mesh(new THREE.CylinderGeometry(0.15,0.15,0.03,16),M.brass,x,0.015,z,{});
  mesh(new THREE.CylinderGeometry(0.015,0.015,1.55,8),M.brass,x,0.8,z,{});
  mesh(new THREE.CylinderGeometry(0.14,0.22,0.26,16,1,true),new THREE.MeshStandardMaterial({color:0x8a7a5a,roughness:1,side:THREE.DoubleSide}),x,1.6,z,{});
  addCollider(x-0.15,x+0.15,z-0.15,z+0.15);
}
function tableLamp(x,y,z){
  mesh(new THREE.CylinderGeometry(0.06,0.08,0.22,12),mat(0x4a3a2a,.5),x,y+0.11,z,{cast:false});
  return mesh(new THREE.CylinderGeometry(0.09,0.15,0.18,14,1,true),new THREE.MeshStandardMaterial({color:0x9a8a6a,roughness:1,side:THREE.DoubleSide,emissive:0xffb050,emissiveIntensity:0}),x,y+0.3,z,{});
}
function radiator(x,z,alongX,len){
  const m=mat(0x5a5650,.5,.6);
  for(let i=0;i<Math.round(len/0.07);i++){const o=-len/2+0.035+i*0.07;alongX?box(0.04,0.6,0.16,m,x+o,0.42,z,{solid:false,cast:false}):box(0.16,0.6,0.04,m,x,0.42,z+o,{solid:false,cast:false})}
  alongX?box(len,0.04,0.12,m,x,0.1,z,{solid:false,cast:false}):box(0.12,0.04,len,m,x,0.1,z,{solid:false,cast:false});
  alongX?addCollider(x-len/2,x+len/2,z-0.1,z+0.1):addCollider(x-0.1,x+0.1,z-len/2,z+len/2);
}

// ---------- Furniture (each piece registers its hiding spots) ----------
function addSpots(room,x,z,h,defs){
  for(const [dx,y,dz] of defs){const yy=y==='top'?h+0.003:(y==='floor'||y==='under')?0.003:y;spots.push({room,x:x+dx,y:yy,z:z+dz})}
}
function F_box(room,x,z,w,d,h,color,sp=[],o={}){
  const m=box(w,h,d,mat(color,o.rough??.8,o.metal??0),x,h/2,z);addCollider(x-w/2,x+w/2,z-d/2,z+d/2);addSpots(room,x,z,h,sp);return m;
}
function F_table(room,x,z,w,d,h,color,sp=[]){
  const m=mat(color,.6);
  box(w,0.05,d,m,x,h-0.025,z);
  for(const sx of[-1,1])for(const sz of[-1,1])box(0.06,h-0.05,0.06,m,x+sx*(w/2-0.06),(h-0.05)/2,z+sz*(d/2-0.06));
  addCollider(x-w/2,x+w/2,z-d/2,z+d/2);addSpots(room,x,z,h,sp);
}
function F_chair(room,x,z,face,color=0x3b2718){
  const g=grp(x,z,face),m=mat(color,.7);
  box(0.44,0.05,0.44,m,0,0.45,0,{parent:g});
  for(const sx of[-1,1])for(const sz of[-1,1])box(0.04,0.45,0.04,m,sx*0.19,0.225,sz*0.19,{parent:g});
  box(0.44,0.5,0.04,m,0,0.72,0.2,{parent:g});
  addCollider(x-0.22,x+0.22,z-0.22,z+0.22);
  spots.push({room,x,y:0.476,z});
}
function F_shelf(room,x,z,w,d,h,color,face){
  const m=mat(color,.7),bz=z-face*(d/2-0.015);
  box(w,h,0.03,m,x,h/2,bz);
  for(const s of[-1,1])box(0.03,h,d,m,x+s*(w/2-0.015),h/2,z);
  const levels=[0.06,h*0.36,h*0.68,h];
  for(const y of levels)box(w,0.03,d,m,x,y-0.015,z);
  addCollider(x-w/2,x+w/2,z-d/2,z+d/2);
  for(let li=0;li<3;li++){
    const y=levels[li]+0.003;
    for(const dx of[-w/4,w/4])spots.push({room,x:x+dx,y,z:z+face*0.04});
    for(let bx=x-w/2+0.06;bx<x+w/2-0.06;){
      const bw=0.035+Math.random()*0.04;
      if(Math.abs(bx-(x-w/4))>0.16&&Math.abs(bx-(x+w/4))>0.16&&Math.random()<0.85){
        const bh=0.16+Math.random()*0.12;
        box(bw,bh,d*0.7,mat([0x5a1e1a,0x1e3a2a,0x2a2a4a,0x6a5a3a,0x3a2a1a][(Math.random()*5)|0],.9),bx,y+bh/2,z,{cast:false,solid:false});
      }
      bx+=bw+0.005;
    }
  }
}
// tall cabinet with doors; doorDir is the side the doors face ('+x','-x','+z','-z'). Used for hiding.
function F_cabinet(room,x,z,w,d,h,color,doorDir,sp=[]){
  const m=box(w,h,d,mat(color,.7),x,h/2,z);addCollider(x-w/2,x+w/2,z-d/2,z+d/2);addSpots(room,x,z,h,sp);
  const ax=doorDir[1]==='x',s=doorDir[0]==='+'?1:-1,len=ax?d:w,fx=ax?x+s*(w/2+0.005):x,fz=ax?z:z+s*(d/2+0.005);
  const line=mat(0x140c08,.8);
  if(ax)box(0.01,h-0.1,0.012,line,fx,h/2,fz,{solid:false,cast:false});else box(0.012,h-0.1,0.01,line,fx,h/2,fz,{solid:false,cast:false});
  for(const k of[-1,1]){const kx=ax?fx+s*0.02:fx+k*0.06,kz=ax?fz+k*0.06:fz+s*0.02;mesh(new THREE.SphereGeometry(0.02,8,6),M.brass,kx,h*0.5,kz,{cast:false})}
  return m;
}
function F_bed(room,x,z,w,d){ // head toward +x
  const base=box(w,0.4,d,mat(0x3b2718,.7),x,0.2,z);
  box(w-0.1,0.2,d-0.1,mat(0x9a9488,1),x,0.5,z);
  box(w*0.55,0.05,d-0.06,mat(0x5a2a2a,1),x-w*0.2,0.62,z);
  box(w*0.55+0.02,0.3,0.03,mat(0x5a2a2a,1),x-w*0.2,0.47,z-d/2+0.0,{solid:false});box(w*0.55+0.02,0.3,0.03,mat(0x5a2a2a,1),x-w*0.2,0.47,z+d/2,{solid:false});
  box(0.4,0.12,d*0.7,mat(0xb8b2a6,1),x+w/2-0.3,0.66,z);
  box(0.08,1.1,d,mat(0x2e1d12,.7),x+w/2-0.04,0.55,z);
  addCollider(x-w/2,x+w/2,z-d/2,z+d/2);
  addSpots(room,x,z,0,[[-0.3,0.65,-0.4],[-0.6,0.65,0.35],[-w/2-0.25,'floor',-d/2+0.2]]);
  return base;
}
function F_couch(room,x,z,len,dep,color,back){
  const m=mat(color,1),alongZ=back[0]==='x',s=back[1]==='+'?1:-1,W=alongZ?dep:len,D=alongZ?len:dep;
  box(W,0.45,D,m,x,0.225,z);
  if(alongZ){box(0.25,0.45,D,m,x+s*(W/2-0.125),0.675,z);for(const k of[-1,1])box(W,0.25,0.18,m,x,0.575,z+k*(D/2-0.09))}
  else{box(W,0.45,0.25,m,x,0.675,z+s*(D/2-0.125));for(const k of[-1,1])box(0.18,0.25,D,m,x+k*(W/2-0.09),0.575,z);
    for(const k of[-1,1])box(len/2-0.2,0.1,dep-0.3,mat(color+0x050505,1),x+k*len/4,0.5,z-s*0.08,{solid:false})}
  addCollider(x-W/2,x+W/2,z-D/2,z+D/2);
  if(alongZ)addSpots(room,x,z,0,[[-s*0.12,0.453,len/4],[-s*0.12,0.453,-len/4],[s*(W/2+0.22),'floor',0]]);
  else addSpots(room,x,z,0,[[len/4,0.553,-s*0.12],[-len/4,0.553,-s*0.12],[0,'floor',s*(D/2+0.22)]]);
}

// ---------- Rooms ----------
// Kitchen
F_box('kitchen',2.9,0.4,5.4,0.6,0.95,0x4a3a2a,[[-2.2,'top',0],[-0.7,'top',0],[0.9,'top',0.05],[2.3,'top',0]]);
box(5.4,0.04,0.62,mat(0x6b6a66,.4),2.9,0.97,0.4,{cast:false});
for(const bx of[1.0,1.45])for(const bz of[0.27,0.53])mesh(new THREE.CylinderGeometry(0.08,0.08,0.012,16),M.black,bx,0.995,bz,{cast:false});
box(0.62,0.02,0.4,M.steel,3.5,0.992,0.4,{solid:false,cast:false});
mesh(new THREE.CylinderGeometry(0.015,0.015,0.3,8),M.steel,3.5,1.14,0.16,{});box(0.02,0.02,0.16,M.steel,3.5,1.28,0.23,{solid:false});
for(const [cx,cw] of[[1.4,2.4],[5.0,1.2]])box(cw,0.7,0.34,mat(0x3e3022,.7),cx,1.95,0.27);
for(let i=0;i<4;i++)box(0.02,0.25,0.2,mat(0x2a2620,.6),0.55+i*0.09,1.13,0.55,{solid:false,cast:false}); // knife block / boards
F_box('kitchen',6.35,0.5,0.9,0.8,1.9,0xb9b6ad,[[0,'top',0]],{rough:.4});
box(0.02,0.5,0.03,M.steel,6.0,1.3,0.92,{solid:false});
F_table('kitchen',3.5,4.2,1.6,1.0,0.76,0x5a3e28,[[-0.45,'top',0.1],[0.4,'top',-0.15],[0,'under',0]]);
F_chair('kitchen',3.0,3.3,Math.PI);F_chair('kitchen',4.0,5.1,0);
F_box('kitchen',0.45,4.2,0.6,2.4,0.95,0x4a3a2a,[[0,'top',0],[0,'top',0.8]]);
box(0.42,0.28,0.5,mat(0x2a2a2c,.4,.3),0.45,1.11,3.4);
box(0.005,0.04,0.1,new THREE.MeshBasicMaterial({color:0x2aff66}),0.663,1.2,3.5,{solid:false,cast:false});
mesh(new THREE.CylinderGeometry(0.17,0.17,0.03,24),mat(0xd8cfb4,.6),6.88,2.1,5.5,{rz:Math.PI/2,cast:false});
const pantry=F_cabinet('kitchen',0.45,6.0,0.7,0.9,2.1,0x3e3022,'+x',[[0,'top',0]]);
F_trash('kitchen',6.55,6.55);
F_plant('kitchen',6.6,5.5,0.8);
rug(3.5,4.2,2.6,2.0,'#3a2a22','#7a5a3a');
// Laundry
F_box('laundry',7.95,0.5,0.75,0.7,0.9,0xc8c6bf,[[0,'top',0]],{rough:.4});
F_box('laundry',9.1,0.5,0.75,0.7,0.9,0xc8c6bf,[[0,'top',0]],{rough:.4});
for(const x of[7.95,9.1])mesh(new THREE.CylinderGeometry(0.2,0.2,0.02,20),mat(0x222428,.2,.5),x,0.5,0.86,{rx:Math.PI/2,cast:false});
box(2.2,0.04,0.3,mat(0x5a4a3a,.7),8.55,1.6,0.25);
for(const [bx,c] of[[7.7,0x3a6ab0],[7.85,0xd0d0c0],[8.6,0xb04a2a],[9.4,0x2a8a6a]])mesh(new THREE.CylinderGeometry(0.05,0.05,0.24,10),mat(c,.5),bx,1.74,0.25,{cast:false});
spots.push({room:'laundry',x:8.2,y:1.623,z:0.25},{room:'laundry',x:9.05,y:1.623,z:0.25});
F_table('laundry',8.4,3.9,0.5,1.4,0.85,0x6d6a60,[[0,'top',0.3],[0,'under',0]]);
mesh(new THREE.BoxGeometry(0.16,0.1,0.26),mat(0x8a8a90,.3,.6),8.4,0.9,3.5,{}); // iron
F_box('laundry',9.5,6.0,0.55,0.45,0.5,0x6b5a3a,[[0,'top',0]]);
const laundryCab=F_cabinet('laundry',9.55,4.6,0.6,1.0,2.0,0x6a6050,'-x',[[0,'top',0]]);
mesh(new THREE.CylinderGeometry(0.15,0.13,0.3,14,1,true),new THREE.MeshStandardMaterial({color:0x4a6a8a,side:THREE.DoubleSide,roughness:.5}),7.4,0.15,6.55,{});
mesh(new THREE.CylinderGeometry(0.012,0.012,1.3,6),mat(0x8a6a4a),7.45,0.75,6.5,{rz:0.12});addCollider(7.25,7.55,6.4,6.7);
// Dining
F_table('dining',13,3.3,2.4,1.2,0.76,0x3b2718,[[-0.8,'top',0.1],[0,'top',-0.2],[0.85,'top',0.15],[0.3,'under',0]]);
for(const x of[12.3,13.7]){F_chair('dining',x,2.35,Math.PI,0x2e1d12);F_chair('dining',x,4.25,0,0x2e1d12)}
F_chair('dining',11.45,3.3,-Math.PI/2,0x2e1d12);F_chair('dining',14.55,3.3,Math.PI/2,0x2e1d12);
for(const x of[12.6,13.4]){mesh(new THREE.CylinderGeometry(0.03,0.04,0.25,10),M.brass,x,0.885,3.3,{});mesh(new THREE.CylinderGeometry(0.012,0.012,0.08,8),M.white,x,1.05,3.3,{cast:false})}
F_box('dining',13,0.35,2.2,0.5,0.9,0x2e1d12,[[-0.6,'top',0],[0.6,'top',0]]);
F_shelf('dining',11,6.65,1.4,0.4,1.9,0x2e1d12,-1);
F_plant('dining',15.5,6.5);
rug(13,3.3,3.6,2.4,'#2a1c22','#6a4a3a');
// Study
F_table('study',20,1.0,1.8,0.8,0.76,0x2e1d12,[[-0.1,'top',0.15],[0.6,'top',0.1],[0,'under',0]]);
F_chair('study',20,1.75,0,0x4a2a22);
const deskShade=tableLamp(19.4,0.76,0.75);
box(0.36,0.14,0.3,mat(0x1a1a1c,.4,.4),20.55,0.83,0.85);
F_shelf('study',17.4,0.3,1.6,0.4,2.1,0x3b2718,1);
F_shelf('study',18,6.65,1.6,0.4,2.1,0x3b2718,-1);
F_box('study',22.5,4.5,0.9,0.9,0.8,0x4a2a22,[[0,'top',0],[0.65,'floor',0]]);
F_table('study',23.5,5.5,0.45,0.45,0.6,0x2e1d12,[[0,'top',0]]);
mesh(new THREE.CylinderGeometry(0.04,0.06,0.2,10),new THREE.MeshStandardMaterial({color:0x6a3a1a,transparent:true,opacity:.7,roughness:.1}),23.6,0.7,5.6,{}); // decanter
F_box('study',23.6,1.2,0.5,0.6,1.3,0x5c5f60,[[0,'top',0]],{rough:.5,metal:.5});
const armoire=F_cabinet('study',16.45,3.9,0.7,1.2,2.0,0x2a1a10,'+x',[[0,'top',0]]);
mesh(new THREE.CylinderGeometry(0.02,0.2,0.75,12),mat(0x2e1d12,.6),21.6,0.375,6.3,{});
mesh(new THREE.SphereGeometry(0.22,20,14),mat(0x5a6a4a,.6),21.6,1.0,6.3,{});addCollider(21.4,21.8,6.1,6.5);
F_trash('study',21.25,0.45);
F_plant('study',23.5,6.5);
floorLamp(17.0,6.15);
radiator(20,0.2,true,1.2);radiator(23.8,3.5,false,1.0);
rug(20.3,3.6,3.2,2.2,'#22283a','#6a5a3a');
// Hallway
F_table('hall',2,7.35,1.2,0.4,0.8,0x3b2718,[[-0.3,'top',0]]);
{const g=grp(2.35,7.35,0.3,0.8);box(0.2,0.08,0.2,mat(0x101012,.4),0,0.04,0,{parent:g,solid:false});box(0.22,0.04,0.05,mat(0x101012,.4),0,0.11,0,{parent:g,solid:false});mesh(new THREE.CylinderGeometry(0.06,0.06,0.01,16),mat(0x8a8a80,.4,.6),0,0.085,0.03,{parent:g,rx:-0.6,cast:false})} // rotary phone
F_table('hall',9,9.72,1.2,0.35,0.8,0x3b2718,[[0,'top',0]]);
F_shelf('hall',16.8,7.3,1.4,0.35,2.0,0x2e1d12,1);
const hallCloset=F_cabinet('hall',7.6,9.65,1.0,0.5,2.1,0x3a2618,'-z',[[0,'top',0]]);
F_plant('hall',0.5,8.5);F_plant('hall',23.5,8.5);
rug(12,8.5,18,0.9,'#3a1c1c','#7a5a3a');
box(0.06,0.08,0.03,new THREE.MeshBasicMaterial({color:0xffc070}),11,0.3,7.12,{solid:false,cast:false});
for(const x of[6,14,18.3])sconce(x,10,'-z');
// Living room
F_box('living',5,17.65,1.6,0.5,0.55,0x2a1c12,[[0.65,'top',0]]);
const tvMat=new THREE.MeshStandardMaterial({color:0x050608,roughness:.25,metalness:.2,emissive:0x000000});
box(1.25,0.72,0.06,tvMat,5,0.95,17.55);
mesh(new THREE.SphereGeometry(0.008,6,4),new THREE.MeshBasicMaterial({color:0xff2020}),5.55,0.6,17.5,{cast:false});
F_couch('living',5,14.3,2.4,0.9,0x3d3f4a,'z-');
F_table('living',5,15.9,1.2,0.6,0.45,0x3b2718,[[-0.3,'top',0],[0.3,'top',0]]);
F_box('living',8.3,15.2,0.9,0.9,0.8,0x4a2a22,[[0,'top',0]]);
F_box('living',0.375,11.8,0.55,1.7,1.1,0x3a3633,[],{rough:1});
box(0.02,0.55,0.9,M.black,0.66,0.38,11.8,{solid:false,cast:false});
for(let i=0;i<5;i++)box(0.08,0.04,0.12,new THREE.MeshBasicMaterial({color:i%2?0xff4a10:0xb02a08}),0.5+Math.random()*0.1,0.13,11.5+i*0.15,{solid:false,cast:false});
box(0.7,0.08,1.95,mat(0x2a1d14,.6),0.4,1.14,11.8);
spots.push({room:'living',x:0.45,y:1.183,z:11.2},{room:'living',x:0.45,y:1.183,z:12.4});
// upright piano + bench
F_box('living',9.62,11.8,0.6,1.5,1.25,0x140c08,[[0,'top',-0.45],[0,'top',0.4]],{rough:.3});
box(0.2,0.06,1.4,M.white,9.25,0.78,11.8,{solid:false});box(0.21,0.02,1.4,M.black,9.25,0.815,11.8,{solid:false,cast:false});
F_box('living',8.75,11.8,0.35,0.9,0.48,0x140c08,[[0,'top',0.2]],{rough:.4});
F_shelf('living',8.0,10.3,1.2,0.4,1.9,0x3b2718,1);
F_shelf('living',1.6,10.3,1.4,0.4,1.9,0x3b2718,1);
F_table('living',6.8,10.45,0.5,0.5,0.6,0x2e1d12,[[0,'top',0]]);
floorLamp(0.5,16.9);
F_plant('living',9.5,17.5,1.2);
radiator(0.2,14,false,1.2);radiator(3,17.8,true,1.2);radiator(7,17.8,true,1.2);
rug(5,15.2,3.6,3.0,'#2a2230','#7a6a4a');
// Entry
const clockPos={x:13.62,z:11.2};
F_box('entry',10.35,16.5,0.45,1.2,0.45,0x3b2718,[[0,'top',0.3]]);
F_box('entry',13.65,15,0.4,1.0,0.9,0x2e1d12,[[0,'top',0.25]]);
mesh(new THREE.CylinderGeometry(0.1,0.06,0.05,16),mat(0x6a4a2a,.5),13.65,0.925,14.7,{}); // key bowl
mesh(new THREE.CylinderGeometry(0.2,0.2,0.04,16),M.black,10.4,0.02,15.2,{});
mesh(new THREE.CylinderGeometry(0.02,0.02,1.8,8),mat(0x2a1d14,.6),10.4,0.9,15.2,{});
box(0.42,0.95,0.2,mat(0x2a2a30,1),10.4,1.2,15.2,{solid:false});addCollider(10.2,10.6,15.0,15.4);
mesh(new THREE.CylinderGeometry(0.12,0.12,0.45,12,1,true),new THREE.MeshStandardMaterial({color:0x3a3028,side:THREE.DoubleSide}),10.4,0.225,17.55,{});
mesh(new THREE.CylinderGeometry(0.012,0.012,0.9,6),M.black,10.43,0.45,17.53,{rz:0.1});addCollider(10.28,10.52,17.43,17.67);
box(1.0,0.01,0.6,mat(0x3a2a1a,1),12,0.006,17.45,{solid:false,cast:false});
F_plant('entry',13.6,17.5);
// Bedroom
const bedBase=F_bed('bedroom',18.9,14.5,2.1,1.6);
for(const z of[13.4,15.6]){F_box('bedroom',19.7,z,0.5,0.45,0.6,0x2e1d12,[[-0.1,'top',0]])}
tableLamp(19.78,0.6,15.68);tableLamp(19.78,0.6,13.32);
F_box('bedroom',15.2,10.35,1.6,0.5,1.1,0x3b2718,[[-0.5,'top',0],[0.5,'top',0]]);
box(0.14,0.18,0.02,M.gilt,15.2,1.19,10.3);
const wardrobe=F_cabinet('bedroom',14.4,16,0.6,1.4,2.0,0x2a1c12,'+x',[[0,'top',0]]);
spots.push({room:'bedroom',x:14.9,y:0.003,z:16.45});
F_table('bedroom',17,17.65,1.2,0.5,0.76,0x3b2718,[[-0.3,'top',0],[0.35,'top',0]]);
F_chair('bedroom',17,16.95,Math.PI);
F_trash('bedroom',14.35,11.2);
for(let i=0;i<4;i++)box(mr(0.3,0.5),0.05,mr(0.25,0.4),mat(mpick([0x3a3a4a,0x5a3a2a,0x2a3a2a]),1),15.4+mr(-0.2,0.2),0.03+i*0.04,13.9+mr(-0.2,0.2),{solid:false,cast:false}); // clothes pile
wallMirror(14,14.3,'+x',0.45,1.4,1.1);
rug(17.6,14.5,2.8,2.4,'#3a2a2a','#8a6a4a');
// Bathroom
const tub=F_box('bath',23.3,15.4,1.2,2.4,0.55,0xd8d6d0,[[-0.45,'top',0.6],[-0.45,'top',-0.7]],{rough:.3});
box(0.02,0.02,2.5,M.steel,22.66,2.05,15.4,{solid:false,cast:false});
for(let i=0;i<14;i++){const z=14.25+i*0.17;if(z>15.0&&z<15.5)continue;box(0.03,1.75,0.17,mat(0x8a9aa0,1),22.66+(i%2?0.02:-0.02),1.16,z,{solid:false})} // shower curtain
F_box('bath',23.3,10.35,1.2,0.5,0.85,0x6b6a66,[[-0.35,'top',0],[0.35,'top',0]]);
wallMirror(23.3,10,'+z',0.9,0.7,1.65);
mesh(new THREE.CylinderGeometry(0.03,0.025,0.1,10),mat(0x5a8a8a,.4),23.65,0.9,10.3,{cast:false});
F_box('bath',20.4,15,0.5,0.7,0.45,0xd8d6d0,[[0,'top',0.15]],{rough:.3});
F_box('bath',21,17.5,0.5,0.5,0.6,0x7a6a4a,[[0,'top',0]]);
box(0.04,0.04,0.6,M.steel,23.86,1.3,12.6,{solid:false});box(0.02,0.5,0.5,mat(0x5a7a8a,1),23.84,1.08,12.6,{solid:false});
box(0.6,0.01,0.9,mat(0x4a6a6a,1),22.2,0.006,15.4,{solid:false,cast:false});
F_trash('bath',20.35,16.2);
// Wall art
portrait(6,7,'+z',0.5,0.65,1.65,'single');portrait(10.8,7,'+z',0.9,0.6,1.6,'family');portrait(15.3,7,'+z',0.6,0.45,1.7,'landscape');portrait(22.5,7,'+z',0.5,0.65,1.65,'single');
portrait(2,10,'-z',0.9,0.6,1.6,'family');portrait(9,10,'-z',0.5,0.65,1.7,'single');portrait(15,10,'-z',0.7,0.5,1.65,'landscape');portrait(19.5,10,'-z',0.5,0.65,1.65,'single');portrait(23.3,10,'-z',0.5,0.65,1.65,'family');
portrait(0,11.8,'+x',0.8,0.6,1.85,'family');portrait(10,16.6,'-x',0.8,0.55,1.65,'landscape');
portrait(10,11.6,'+x',0.5,0.65,1.65,'family');portrait(14,13.3,'-x',0.6,0.8,1.65,'owner');
portrait(11.2,0,'+z',0.5,0.65,1.7,'single');portrait(14.8,0,'+z',0.5,0.65,1.7,'single');
portrait(24,5.6,'-x',0.8,0.6,1.7,'landscape');portrait(16,5.6,'+x',0.7,0.5,1.75,'map');
portrait(20,14.5,'-x',0.9,0.6,1.8,'family');portrait(14,12.5,'+x',0.5,0.65,1.65,'single');
portrait(7,1.8,'-x',0.5,0.4,1.8,'landscape');

// ---------- Hiding places ----------
// view: where your eyes go; app: where you step out (and where he stands to check); yaw: which way you look out
const HIDES=[
  {id:'wardrobe',room:'bedroom',name:'the wardrobe',mesh:wardrobe,view:[14.45,1.5,16],yaw:-Math.PI/2,app:[15.15,16],mask:'slats'},
  {id:'bed',room:'bedroom',name:'under the bed',mesh:bedBase,view:[18.5,0.2,14.5],yaw:Math.PI/2,app:[17.35,14.5],mask:'bed',low:true},
  {id:'tub',room:'bath',name:'the bathtub',mesh:tub,view:[23.35,0.55,15.4],yaw:Math.PI/2,app:[22.2,15.4],mask:'curtain',low:true},
  {id:'pantry',room:'kitchen',name:'the pantry',mesh:pantry,view:[0.45,1.5,6.0],yaw:-Math.PI/2,app:[1.2,6.0],mask:'crack'},
  {id:'closet',room:'hall',name:'the linen closet',mesh:hallCloset,view:[7.6,1.5,9.68],yaw:0,app:[7.6,8.8],mask:'crack'},
  {id:'laundrycab',room:'laundry',name:'the cabinet',mesh:laundryCab,view:[9.55,1.5,4.6],yaw:Math.PI/2,app:[8.85,4.6],mask:'crack'},
  {id:'armoire',room:'study',name:'the armoire',mesh:armoire,view:[16.45,1.5,3.9],yaw:-Math.PI/2,app:[17.2,3.9],mask:'slats'},
];
for(const h of HIDES)h.mesh.userData.interact={kind:'hide',hide:h};

// ---------- Grandfather clock: hands show the real in-game time ----------
const gClock=grp(clockPos.x,clockPos.z);
box(0.5,2.25,0.45,mat(0x2a170c,.5),0,1.125,0,{parent:gClock});
box(0.6,0.15,0.55,mat(0x2a170c,.5),0,2.3,0,{parent:gClock});
const face=mesh(new THREE.CylinderGeometry(0.18,0.18,0.02,28),mat(0xd8cba4,.6),-0.25,1.9,0,{parent:gClock,rz:Math.PI/2,cast:false});
for(let i=0;i<12;i++){const a=i/12*Math.PI*2;box(0.004,i%3?0.018:0.03,0.008,mat(0x1a1410),-0.262,1.9+Math.cos(a)*0.15,Math.sin(a)*0.15,{parent:gClock,cast:false,solid:false})}
const hPiv=new THREE.Group();hPiv.position.set(-0.264,1.9,0);gClock.add(hPiv);box(0.006,0.095,0.016,mat(0x111111),0,0.042,0,{parent:hPiv,cast:false,solid:false});
const mPiv=new THREE.Group();mPiv.position.set(-0.268,1.9,0);gClock.add(mPiv);box(0.006,0.14,0.009,mat(0x111111),0,0.062,0,{parent:mPiv,cast:false,solid:false});
mesh(new THREE.SphereGeometry(0.008,8,6),M.brass,-0.27,1.9,0,{parent:gClock,cast:false});
const pend=new THREE.Group();pend.position.set(-0.24,1.6,0);gClock.add(pend);
box(0.01,0.8,0.01,M.brass,0,-0.4,0,{parent:pend,cast:false,solid:false});
mesh(new THREE.CylinderGeometry(0.08,0.08,0.015,20),M.brass,0,-0.82,0,{parent:pend,rz:Math.PI/2,cast:false});
box(0.02,1.05,0.36,M.glass,-0.235,1.12,0,{parent:gClock,cast:false,solid:false});
addCollider(clockPos.x-0.3,clockPos.x+0.3,clockPos.z-0.3,clockPos.z+0.3);
function setClockHands(secondsOfDay){
  const m=(secondsOfDay/60)%60,h=(secondsOfDay/3600)%12;
  mPiv.rotation.x=m/60*Math.PI*2;hPiv.rotation.x=h/12*Math.PI*2;
}

// ---------- Creaky floorboards: the same places every night ----------
const CREAKS=[[3.5,7.7],[8.5,7.7],[6.5,8.8],[12.6,8.9],[17,9.4],[20,7.7],[22,9.4],[12,12.6],[11.3,15.6],[12.7,17.0],[13,5.9],[11.2,1.6],[18.8,3.2],[21.5,2.6],[16.2,13.4],[2.6,13.0],[4.2,2.4]];
CREAKS.forEach(([x,z],i)=>{
  const r=roomAt(x,z);if(r&&r.floor==='wood')mesh(new THREE.PlaneGeometry(0.95,0.16),new THREE.MeshStandardMaterial({color:0x1a0e06,transparent:true,opacity:0.28,roughness:.9,polygonOffset:true,polygonOffsetFactor:-3}),x,0.005,z,{rx:-Math.PI/2,rz:(i%2)*Math.PI/2,cast:false});
});
