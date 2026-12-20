// =====================================================================
//  The owner: body + animation rig, navigation, routine, senses, and
//  the Idle → Curious → Searching → Chasing behaviour
//  (once he reaches Searching he never goes back to Curious or Idle)
// =====================================================================

// ---------- Body & rig ----------
const O={g:grp(15.6,23.6),x:15.6,z:23.6,yaw:Math.PI,mode:'away',seq:[],stepInit:false,path:[],pi:0,poi:null,poiActive:false,atPoi:false,recent:[],
  anim:'stand',phase:0,lastStepK:0,moving:false,curSpeed:0,pause:0,lkp:null,lostT:0,repath:0,seesPlayer:false,curiousCD:0,pendingChase:false,
  lvl:0,zone:null,headLook:0,glanceT:2,glance:0,lastNoise:0,onBoard:-1,eyeY:1.75};
const R={};
// His face: pale, hollow-eyed, a thin line of a mouth. Painted onto the head (front of a sphere is u=0.25).
function faceTex(){return canvasTex((g,W,H)=>{
  g.fillStyle='#8e8b7e';g.fillRect(0,0,W,H);
  for(let i=0;i<500;i++){g.fillStyle=`rgba(${60+Math.random()*40},${50+Math.random()*40},${40+Math.random()*30},.12)`;g.fillRect(Math.random()*W,Math.random()*H,3,3)}
  const cx=W*0.25,cy=58;
  for(const s of[-1,1]){const gr=g.createRadialGradient(cx+s*13,cy+14,2,cx+s*13,cy+14,16);gr.addColorStop(0,'rgba(40,34,28,.55)');gr.addColorStop(1,'rgba(40,34,28,0)');g.fillStyle=gr;g.fillRect(cx+s*13-16,cy-2,32,32)}
  const br=g.createLinearGradient(0,cy-18,0,cy-4);br.addColorStop(0,'rgba(30,24,20,0)');br.addColorStop(1,'rgba(30,24,20,.6)');g.fillStyle=br;g.fillRect(cx-26,cy-18,52,14);
  g.fillStyle='#080605';for(const s of[-1,1]){g.beginPath();g.ellipse(cx+s*12,cy,7,9.5,s*0.15,0,Math.PI*2);g.fill()}
  g.fillStyle='rgba(30,22,18,.7)';g.fillRect(cx-2,cy+4,4,10);
  g.strokeStyle='#160d0a';g.lineWidth=2.2;g.beginPath();g.moveTo(cx-17,cy+20);g.quadraticCurveTo(cx,cy+25,cx+17,cy+19);g.stroke();
  g.strokeStyle='rgba(22,13,10,.6)';g.lineWidth=1;for(let i=-3;i<=3;i++){g.beginPath();g.moveTo(cx+i*4.5,cy+20.5);g.lineTo(cx+i*4.5,cy+23.5);g.stroke()}
},128,128,false)}
{
  const coat=mat(0x0c0b0d,1),coatDS=new THREE.MeshStandardMaterial({color:0x0c0b0d,roughness:1,side:THREE.DoubleSide}),cloth=mat(0x15131a,1);
  const skin=mat(0x9c998b,.85),face=new THREE.MeshStandardMaterial({map:faceTex(),roughness:.85}),hatM=mat(0x070708,.7);
  const add=(parent,geo,m,x,y,z,rx=0,ry=0,rz=0,sc)=>{const k=new THREE.Mesh(geo,m);k.position.set(x,y,z);k.rotation.set(rx,ry,rz);if(sc)k.scale.set(sc[0],sc[1],sc[2]);k.castShadow=true;k.receiveShadow=true;parent.add(k);return k};
  const Cy=(a,b,h,n=10)=>new THREE.CylinderGeometry(a,b,h,n),Bx=(w,h,d)=>new THREE.BoxGeometry(w,h,d),Sp=(r,a=12,b=9)=>new THREE.SphereGeometry(r,a,b);
  R.hips=new THREE.Group();R.hips.position.y=0.98;O.g.add(R.hips);
  // long coat skirt, flared, with a ragged hem
  const prof=[];for(let i=0;i<=8;i++){const t=i/8;prof.push(new THREE.Vector2(0.19+t*0.15+t*t*0.04,-t*0.74))}
  const sk=new THREE.LatheGeometry(prof,18),sp=sk.attributes.position;
  for(let i=0;i<sp.count;i++)if(sp.getY(i)<-0.72)sp.setY(i,sp.getY(i)-Math.random()*0.09);
  sk.computeVertexNormals();add(R.hips,sk,coatDS,0,0.06,0,0,0,0,[1,1,0.72]);
  R.torso=new THREE.Group();R.hips.add(R.torso);
  add(R.torso,Cy(0.2,0.165,0.7,12),coat,0,0.35,0,0,0,0,[1,1,0.62]);
  add(R.torso,Bx(0.1,0.46,0.02),cloth,0,0.4,0.108);
  for(const s of[-1,1]){add(R.torso,Sp(0.085),coat,s*0.19,0.63,0,0,0,0,[1,0.8,0.9]);add(R.torso,Bx(0.07,0.4,0.015),coat,s*0.075,0.42,0.112,0,0,s*0.12)} // hunched shoulders, lapels
  add(R.torso,Cy(0.042,0.05,0.17,8),skin,0,0.75,0.01);
  R.head=new THREE.Group();R.head.rotation.order='YXZ';R.head.position.set(0,0.8,0.02);R.torso.add(R.head);
  add(R.head,Sp(0.115,18,14),face,0,0.11,0,0,0,0,[0.9,1.22,1.0]);
  O.eyeMat=new THREE.MeshBasicMaterial({color:0x5e5a4e});
  for(const s of[-1,1]){const e=new THREE.Mesh(Sp(0.008,8,6),O.eyeMat);e.position.set(s*0.058,0.138,0.088);R.head.add(e)}
  add(R.head,Cy(0.27,0.27,0.014,22),hatM,0,0.235,0,0.06,0,0.03);
  add(R.head,Cy(0.12,0.138,0.17,18),hatM,0,0.32,0,0.06,0,0.03);
  add(R.head,Cy(0.14,0.14,0.03,18),mat(0x241010,1),0,0.255,0,0.06,0,0.03);
  for(const s of[-1,1]){
    const k=s<0?'L':'R';
    const sh=new THREE.Group();sh.position.set(s*0.235,0.62,0);R.torso.add(sh);add(sh,Cy(0.05,0.044,0.4,8),coat,0,-0.2,0);
    const el=new THREE.Group();el.position.y=-0.4;sh.add(el);add(el,Cy(0.046,0.036,0.38,8),coat,0,-0.19,0);add(el,Cy(0.05,0.05,0.04,8),cloth,0,-0.37,0);
    const hd=new THREE.Group();hd.position.y=-0.4;el.add(hd);add(hd,Bx(0.055,0.08,0.028),skin,0,-0.03,0);
    for(let i=0;i<4;i++)add(hd,Bx(0.011,0.13,0.011),skin,-0.02+i*0.0135,-0.13,0.004,0.12+i*0.03,0,0); // long fingers
    add(hd,Bx(0.011,0.07,0.011),skin,s*-0.032,-0.06,0.012,0.3,0,s*0.4);
    const th=new THREE.Group();th.position.set(s*0.09,0,0);R.hips.add(th);add(th,Cy(0.068,0.055,0.48,8),cloth,0,-0.24,0);
    const kn=new THREE.Group();kn.position.y=-0.48;th.add(kn);add(kn,Cy(0.054,0.042,0.44,8),cloth,0,-0.22,0);add(kn,Bx(0.085,0.05,0.27),M.black,0,-0.465,0.06);
    R['sh'+k]=sh;R['el'+k]=el;R['th'+k]=th;R['kn'+k]=kn;R['hd'+k]=hd;
  }
  O.g.visible=false;
}
const ownerCol=addCollider(0,0,0,0);ownerCol.on=false;
const Jc={hipsY:.98,torso:.14,headY:0,headX:-.1,headZ:0,thL:0,thR:0,knL:0,knR:0,shL:0,shR:0,elL:-.15,elR:-.15};
function animateOwner(dt,ts){
  const T={hipsY:.98,torso:.14,headY:0,headX:-.1,headZ:0,thL:0,thR:0,knL:0,knR:0,shL:0,shR:0,elL:-.15,elR:-.15};
  const run=O.curSpeed>2.5;
  if(O.moving){
    const amp=run?0.85:0.42;O.phase+=dt*O.curSpeed*(run?2.9:4.6);
    const s=Math.sin(O.phase);
    T.thL=-s*amp;T.thR=s*amp;
    T.knL=Math.max(0,Math.sin(O.phase-1.2))*amp*1.8;T.knR=Math.max(0,Math.sin(O.phase+Math.PI-1.2))*amp*1.8;
    T.shL=-T.thR*0.9;T.shR=-T.thL*0.9;
    T.hipsY=.98-Math.abs(Math.cos(O.phase))*(run?0.05:0.02);
    if(run){T.torso=0.42;T.elL=T.elR=-1.35;T.headX=-0.15}
    const k=Math.floor(O.phase/Math.PI);
    if(k!==O.lastStepK){O.lastStepK=k;S.ostep(O.x,O.z,run);if(O.z>18.4)S.gravel(O.x,O.z,0.18)}
  }else switch(O.anim){
    case 'sit':T.hipsY=.57;T.thL=T.thR=-1.5;T.knL=T.knR=1.5;T.torso=-0.08;T.shL=T.shR=-0.45;T.elL=T.elR=-0.75;T.headX=0.05;break;
    case 'reach':T.shL=-1.1+Math.sin(ts*2.1)*0.14;T.shR=-1.0+Math.sin(ts*1.7+1)*0.14;T.elL=T.elR=-0.5;T.torso=0.14;T.headX=0.18;break;
    case 'scan':T.headY=Math.sin(ts*1.25)*1.05;T.torso=0.06;T.shL=-0.1;T.shR=-0.1;break;
    case 'look':T.headX=-0.04;T.torso=0.02;break;
    case 'check':T.torso=0.45;T.shL=T.shR=-1.45;T.elL=T.elR=-0.2;T.headX=0.2;break;
    case 'crouch':T.hipsY=.5;T.thL=T.thR=-1.25;T.knL=T.knR=2.2;T.torso=0.75;T.headX=-0.45;T.shL=T.shR=-1.0;T.elL=T.elR=-0.3;break;
    case 'phone':T.shR=-2.3;T.elR=-2.3;T.shL=-0.25;T.elL=-0.9;T.headX=0.1;T.torso=0.06+Math.sin(ts*0.9)*0.02;break;
    case 'lunge':T.torso=0.35;T.shL=T.shR=-1.75;T.elL=T.elR=-0.1;T.headX=0.1;break;
    default:T.torso=0.14+Math.sin(ts*1.6)*0.015;T.shL=Math.sin(ts*1.6)*0.02;T.shR=-T.shL;
  }
  // idle glances while walking or standing around
  if((O.moving&&!run)||O.anim==='stand'){O.glanceT-=dt;if(O.glanceT<=0){O.glanceT=mr(1.5,4.5);O.glance=Math.random()<0.45?0:mr(-0.85,0.85)}T.headY+=O.glance}
  // when something catches his eye, his head turns to it
  if(O.headLook!==null&&(O.seesPlayer||O.mode==='curious')&&G.alert>0.15){T.headY=clamp(angLerp(0,O.headLook-O.yaw,1),-1.25,1.25)}
  // unsettling little head tilts once something is wrong
  if(O.mode==='curious'||O.mode==='searching'||O.mode==='chasing'){O.twitchT=(O.twitchT||0)-dt;if(O.twitchT<=0){O.twitchT=mr(0.4,2.4);O.tilt=Math.random()<0.4?0:mr(-0.45,0.45)}T.headZ=O.tilt||0}
  O.eyeMat.color.setHex(O.mode==='chasing'?0xfff0c0:O.mode==='searching'?0xa8a08a:0x5e5a4e);
  const k=1-Math.exp(-dt*(run?14:8));
  for(const key in T)Jc[key]+=(T[key]-Jc[key])*(key==='headZ'?Math.min(1,dt*18):k);
  R.hips.position.y=Jc.hipsY;R.torso.rotation.x=Jc.torso;R.head.rotation.set(Jc.headX,Jc.headY,Jc.headZ);
  R.thL.rotation.x=Jc.thL;R.thR.rotation.x=Jc.thR;R.knL.rotation.x=Jc.knL;R.knR.rotation.x=Jc.knR;
  R.shL.rotation.set(Jc.shL,0,-0.06);R.shR.rotation.set(Jc.shR,0,0.06);R.elL.rotation.x=Jc.elL;R.elR.rotation.x=Jc.elR;
  O.eyeY=LV(O.lvl)+Jc.hipsY+0.92-Jc.torso*0.25;
  O.g.position.set(O.x,LV(O.lvl),O.z);O.g.rotation.y=O.yaw;
}

// ---------- Navigation grid + A* ----------
const CS=0.25,GW=96,GH=84,INF=0.24;
// one walkable grid per floor; NG is the grid the next search runs on
const GRIDS={};let NG=null;
for(const L of[0,-1,1]){if(L!==0&&!PORTALS.find(p=>p.lvl===L))continue;
const grid=GRIDS[L]=new Uint8Array(GW*GH);
for(const c of colliders){
  if(doorCols.has(c)||c===ownerCol||(c.lvl||0)!==L)continue;
  const x0=Math.max(0,Math.floor((c.minX-INF)/CS)),x1=Math.min(GW-1,Math.floor((c.maxX+INF)/CS));
  const z0=Math.max(0,Math.floor((c.minZ-INF)/CS)),z1=Math.min(GH-1,Math.floor((c.maxZ+INF)/CS));
  for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++){
    const ax=ix*CS,az=iz*CS;
    if(ax<c.maxX+INF-1e-4&&ax+CS>c.minX-INF+1e-4&&az<c.maxZ+INF-1e-4&&az+CS>c.minZ-INF+1e-4)grid[iz*GW+ix]=1;
  }
}}
NG=GRIDS[0];
const useGrid=l=>{NG=GRIDS[l]||GRIDS[0]};
const free=(ix,iz)=>ix>=0&&iz>=0&&ix<GW&&iz<GH&&!NG[iz*GW+ix];
const cellOf=v=>Math.floor(v/CS);
function nearestFree(x,z){
  const cx=cellOf(x),cz=cellOf(z);if(free(cx,cz))return[cx,cz];
  for(let r=1;r<16;r++){let best=null,bd=1e9;
    for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dz))!==r||!free(cx+dx,cz+dz))continue;const d=dx*dx+dz*dz;if(d<bd){bd=d;best=[cx+dx,cz+dz]}}
    if(best)return best}
  return[cx,cz];
}
const nearestFreeXY=(x,z,l=O.lvl)=>{useGrid(l);const [a,b]=nearestFree(x,z);return[(a+0.5)*CS,(b+0.5)*CS]};
function lineFree(x0,z0,x1,z1){const d=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(d/0.1));for(let i=0;i<=n;i++){const t=i/n;if(!free(cellOf(x0+(x1-x0)*t),cellOf(z0+(z1-z0)*t)))return false}return true}
function findPath(x0,z0,x1,z1,l=O.lvl){
  useGrid(l);
  const [sx,sz]=nearestFree(x0,z0),[tx,tz]=nearestFree(x1,z1),N=GW*GH,s=sz*GW+sx,t=tz*GW+tx;
  const g=new Float32Array(N).fill(1e9),par=new Int32Array(N).fill(-1),closed=new Uint8Array(N),heap=[];
  const H=i=>{const dx=Math.abs(i%GW-tx),dz=Math.abs((i/GW|0)-tz);return Math.max(dx,dz)+0.414*Math.min(dx,dz)};
  const push=(f,i)=>{heap.push([f,i]);let k=heap.length-1;while(k>0){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){const l=2*k+1,r=l+1;let m=k;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m}}return top};
  g[s]=0;push(H(s),s);
  while(heap.length){
    const [,i]=pop();if(closed[i])continue;closed[i]=1;if(i===t)break;
    const ix=i%GW,iz=i/GW|0;
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dz)continue;const nx=ix+dx,nz=iz+dz;if(!free(nx,nz))continue;
      if(dx&&dz&&(!free(ix+dx,iz)||!free(ix,iz+dz)))continue;
      const n=nz*GW+nx,ng=g[i]+(dx&&dz?1.414:1);
      if(ng<g[n]){g[n]=ng;par[n]=i;push(ng+H(n),n)}
    }
  }
  if(s!==t&&par[t]<0)return[];
  const cells=[];for(let i=t;i!==-1;i=par[i])cells.push(i);cells.reverse();
  const pts=cells.map(i=>({x:(i%GW+0.5)*CS,z:((i/GW|0)+0.5)*CS}));
  const out=[];let i=0;
  while(i<pts.length-1){let j=pts.length-1;while(j>i+1&&!lineFree(pts[i].x,pts[i].z,pts[j].x,pts[j].z))j--;out.push(pts[j]);i=j}
  return out;
}

// ---------- His routine ----------
let tvOn=false;
const POIS=[
  {id:'tv',say:['Nothing on.','Same old rubbish.','Hm. Reruns.'],pos:[5,14.4],app:[5,15.15],look:[5,17.6],sit:true,dur:[35,60],start:()=>{tvOn=true;startLoop('tv',5,1,17.4)},end:()=>{tvOn=false;tvMat.emissive.setHex(0);tvLight.intensity=0;stopLoop('tv')}},
  {id:'window',say:['Fog\'s coming in.','Who\'s out there at this hour...','Car\'s still warm.'],pos:[3,17.3],look:[3,19],dur:[8,14],anim:'look'},
  {id:'fridge',say:['Where\'s the milk...','Should go shopping.'],pos:[6.35,1.5],look:[6.35,0],dur:[6,12],anim:'reach',start:()=>{fridgeLight.intensity=1.4;S.thud(6.35,0.9,0.12)},end:()=>{fridgeLight.intensity=0;S.thud(6.35,0.9,0.25)}},
  {id:'sink',hum:true,pos:[3.5,1.25],look:[3.5,0],dur:[8,16],anim:'reach',start:()=>startLoop('water',3.5,1,0.4),end:()=>stopLoop('water')},
  {id:'laundry',hum:true,say:['Always one sock.'],pos:[8.5,1.5],look:[8.5,0],dur:[15,25],anim:'reach',start:()=>startLoop('washer',8.5,0.5,0.5),end:()=>stopLoop('washer')},
  {id:'dining',say:['Two chairs. Always two chairs.'],pos:[13,5.0],look:[13,3.3],dur:[6,12],anim:'look'},
  {id:'desk',say:['Bills. More bills.','Where did I put my pen...'],pos:[20.9,1.95],look:[20.2,0.8],dur:[18,35],anim:'reach',start:()=>{deskLight.intensity=1.2;deskShade.material.emissiveIntensity=0.9;S.click(19.4,0.85)},end:()=>{deskLight.intensity=0;deskShade.material.emissiveIntensity=0;S.click(19.4,0.85)}},
  {id:'dresser',say:['Where did I put it...'],pos:[15.2,11.25],look:[15.2,10],dur:[8,14],anim:'reach'},
  {id:'bed',say:['Long day.','Not tired. Never tired anymore.'],pos:[17.3,14.5],look:[19,14.5],dur:[10,18],anim:'look'},
  {id:'bath',hum:true,pos:[23.3,11.3],look:[23.3,10],dur:[8,15],anim:'reach',start:()=>startLoop('water',23.3,1,10.4),end:()=>stopLoop('water')},
  {id:'clock',say:['There we go. Right on time.','Tick, tock.'],pos:[13.0,11.2],look:[13.6,11.2],dur:[6,10],anim:'reach'},
  {id:'fireplace',say:['Cold tonight.','Should have lit it earlier.'],pos:[1.4,11.8],look:[0,11.8],dur:[10,18],anim:'reach'},
  {id:'shelf',say:['She loved this one.'],pos:[16.8,8.1],look:[16.8,7],dur:[6,12],anim:'reach'},
];
for(const p of POIS){[p.ax,p.az]=nearestFreeXY(...(p.app||p.pos),0);p.yaw=Math.atan2(p.look[0]-p.pos[0],p.look[1]-p.pos[1]);const z=zoneAt(p.pos[0],p.pos[1]);p.zone=z&&z.id}
for(const h of HIDES){h.lvl=h.lvl||0;[h.ax,h.az]=nearestFreeXY(h.app[0],h.app[1],h.lvl);const c=h.mesh.position;h.cx=c.x;h.cz=c.z;h.faceYaw=Math.atan2(c.x-h.ax,c.z-h.az)}

// ---------- Step runner: he works through a list of small steps ----------
function setSeq(steps){O.seq=steps;O.stepInit=false;O.path=[];O.pi=0}
function followPath(dt,sp){
  const tgt=O.path[O.pi];if(!tgt)return true;
  const dx=tgt.x-O.x,dz=tgt.z-O.z,d=Math.hypot(dx,dz),st=sp*dt;
  if(d<=st){O.x=tgt.x;O.z=tgt.z;O.pi++}else{O.x+=dx/d*st;O.z+=dz/d*st}
  if(d>0.01)O.yaw=angLerp(O.yaw,Math.atan2(dx,dz),Math.min(1,dt*(sp>2.5?10:6)));
  O.moving=true;O.curSpeed=sp;
  if(O.lvl===0)for(const dr of doors){if(dr.front||dr.target!==0)continue;
    if(Math.hypot(dr.x-O.x,dr.z-O.z)<0.95){if(dr.locked){dr.locked=false;S.keys(dr.x,dr.z)}dr.target=OPEN;dr.byOwner=true;dr.mem=true;if(sp>2.5){O.pause=0.2;S.slam(dr.x,dr.z)}else{O.pause=0.6;S.creak(dr.x,dr.z,0.2)}}}
  return O.pi>=O.path.length;
}
function moveDirect(dt,x,z,sp){const dx=x-O.x,dz=z-O.z,d=Math.hypot(dx,dz),s=sp*dt;if(d<=s){O.x=x;O.z=z;return true}O.x+=dx/d*s;O.z+=dz/d*s;O.yaw=angLerp(O.yaw,Math.atan2(dx,dz),Math.min(1,dt*6));O.moving=true;O.curSpeed=sp;return false}
function runSeq(dt){
  const seq=O.seq,st=seq[0];if(!st)return;
  if(!O.stepInit){O.stepInit=true;
    if(st.k==='go'){const L=st.lvl??0;
      if(L!==O.lvl&&portalTo(O.lvl,L)){O.stepInit=false;seq.unshift(...portalSteps(O.lvl,L,st.sp));return}
      O.path=findPath(O.x,O.z,st.x,st.z,O.lvl);O.pi=0}
    else if(st.k==='portal'){st.t=1.3;O.anim='stand';ownerUsePortal(st.p,true)}
    else if(st.k==='move'){st.t=0;st.x0=O.x;st.z0=O.z;if(st.sit!==undefined)O.anim=st.sit?'sit':'stand'}
    else if(st.k==='check'){st.t=1.9;if(Math.random()<0.5)sayOne(LINES.check,{cat:'check',cd:6});O.anim=st.hide.low?'crouch':'check';S.creak(st.hide.cx,st.hide.cz,0.22);if(G.hidden===st.hide){ownerFoundYou(true);return}}
    else if(st.k==='wait'){O.anim=st.anim||'stand'}
  }
  let done=false;
  switch(st.k){
    case 'go':done=followPath(dt,st.sp);if(done)O.anim='stand';break;
    case 'walk':done=moveDirect(dt,st.x,st.z,st.sp);break;
    case 'move':{st.t=Math.min(1,st.t+dt/st.dur);const e=ease(st.t);O.x=st.x0+(st.x-st.x0)*e;O.z=st.z0+(st.z-st.z0)*e;if(st.yaw!==undefined)O.yaw=angLerp(O.yaw,st.yaw,Math.min(1,dt*5));done=st.t>=1;break}
    case 'wait':st.t-=dt;if(st.yaw!==undefined)O.yaw=angLerp(O.yaw,st.yaw,Math.min(1,dt*4));done=st.t<=0;break;
    case 'check':st.t-=dt;O.yaw=angLerp(O.yaw,st.hide.faceYaw,Math.min(1,dt*6));done=st.t<=0;break;
    case 'call':st.fn();done=true;break;
    case 'portal':st.t-=dt;done=st.t<=0;if(done)ownerUsePortal(st.p,false);break;
  }
  if(done&&O.seq===seq){seq.shift();O.stepInit=false}
}
// getting between floors: walk to the hatch, climb, come out on the other floor
function portalSteps(from,to,sp){const p=portalTo(from,to);if(!p)return[];const s=from===0?p.up:p.down;return[{k:'go',x:s.x,z:s.z,lvl:from,sp},{k:'portal',p}]}
function ownerUsePortal(p,start){
  if(start){O.climbing=true;S.creak(O.x,O.z,0.3);if(typeof openPortal==='function')openPortal(p,true);return}
  O.climbing=false;const to=O.lvl===0?p.lvl:0,s=to===0?p.up:p.down;
  O.lvl=to;O.x=s.x;O.z=s.z;O.yaw=s.yaw;O.path=[];O.pi=0;S.thud(O.x,O.z,0.3);
}
function interruptPoi(steps){
  if(O.poiActive){O.poiActive=false;O.poi.end&&O.poi.end()}
  if(O.atPoi){O.atPoi=false;steps.push({k:'move',x:O.poi.ax,z:O.poi.az,dur:0.6,sit:0})}
  O.anim='stand';
}

// ---------- Modes ----------
function startIdle(force){O.mode='idle';nextPoi(force)}
function nextPoi(force){
  const opts=POIS.filter(p=>!O.recent.includes(p.id));
  const p=force?POIS.find(q=>q.id===force):opts[(Math.random()*opts.length)|0];
  O.poi=p;O.recent.push(p.id);if(O.recent.length>3)O.recent.shift();
  setSeq([
    {k:'go',x:p.ax,z:p.az,sp:1.25},
    {k:'move',x:p.pos[0],z:p.pos[1],dur:0.8,sit:p.sit?1:0,yaw:p.yaw},
    {k:'call',fn:()=>{O.atPoi=true;O.poiActive=true;if(p.zone)lightOn(p.zone);p.start&&p.start();setTimeout(()=>{if(O.mode!=='idle'||O.poi!==p)return;if(p.hum&&Math.random()<0.5)S.hum(O.x,O.z);else if(p.say&&(p.id==='clock'||Math.random()<0.45))sayOne(p.say,{cat:'idle',cd:8})},900)}},
    {k:'wait',t:rr(p.dur[0],p.dur[1]),anim:p.sit?'sit':(p.anim||'stand'),yaw:p.yaw},
    {k:'call',fn:()=>{O.poiActive=false;p.end&&p.end()}},
    {k:'move',x:p.ax,z:p.az,dur:0.8,sit:0},
    {k:'call',fn:()=>{O.atPoi=false;if(p.zone&&Math.random()<0.65)lightOff(p.zone)}},
    {k:'call',fn:()=>nextPoi()}]);
}
function startCurious(tx,tz,why,lvl=O.lvl){
  if(O.mode!=='idle'&&O.mode!=='curious')return;
  const steps=[];interruptPoi(steps);
  O.mode='curious';O.curiousCD=1.4;O.headLook=Math.atan2(tx-O.x,tz-O.z);
  const [cx,cz]=nearestFreeXY(tx,tz,lvl);
  if(O.onPhone){O.onPhone=false;say(LINES.hangup[0],{phone:true});S.thud(PHONE.x,PHONE.z,0.15)}
  const line=why&&why.item?mpick(LINES.item(why.item.toLowerCase())):why&&why.door?mpick(LINES.door):why&&why.saw?mpick(LINES.saw):mpick(LINES.heard);
  steps.push({k:'wait',t:0.8,anim:'look',yaw:Math.atan2(tx-O.x,tz-O.z)},{k:'call',fn:()=>{if(!say(line,{cat:'curious',cd:5}))S.hm(O.x,O.z)}},
    {k:'go',x:cx,z:cz,lvl,sp:1.55},{k:'wait',t:mr(3.5,5.5),anim:'scan'});
  if(why&&why.door)steps.push({k:'call',fn:()=>{if(Math.random()<0.6){why.door.target=why.prev?OPEN:0;why.door.mem=why.prev;S.creak(why.door.x,why.door.z,0.2)}}});
  steps.push({k:'call',fn:()=>{O.headLook=null;if(Math.random()<0.6)sayOne(LINES.calm,{cat:'calm',cd:10});startIdle()}});
  setSeq(steps);
}
function startSearch(lx,lz,lvl=O.lvl){
  const steps=[];interruptPoi(steps);
  revertMorph();
  O.mode='searching';O.lkp={x:lx,z:lz,lvl};O.headLook=null;O.searchLineT=mr(10,16);O.onPhone=false;
  sayOne(LINES.search,{cat:'search',cd:6});
  searchPlan(steps);
}
function checkSteps(h,sp=1.8){return[{k:'go',x:h.ax,z:h.az,lvl:h.lvl,sp},{k:'check',hide:h}]}
function searchPlan(pre=[]){
  const steps=pre;
  if(O.lkp){const {x,z}=O.lkp,L=O.lkp.lvl??0;O.lkp=null;const [cx,cz]=nearestFreeXY(x,z,L);
    steps.push({k:'go',x:cx,z:cz,lvl:L,sp:1.75},{k:'wait',t:2.4,anim:'scan'});
    const room=L===0?roomAt(x,z):null,hs=HIDES.filter(h=>h.lvl===L&&(L!==0||(room&&h.room===room.id))).sort(()=>Math.random()-0.5);
    for(const h of hs)if(Math.random()<0.8)steps.push(...checkSteps(h));
  }else{
    const r=Math.random();
    const other=PORTALS.filter(p=>p.open||Math.random()<0.3);
    if(r<0.18&&other.length){const p=mpick(other),L=O.lvl===p.lvl?0:p.lvl,a=AREAS[L];
      if(a){const [cx,cz]=nearestFreeXY(mr(a.x0+1,a.x1-1),mr(a.z0+1,a.z1-1),L);steps.push({k:'go',x:cx,z:cz,lvl:L,sp:1.7},{k:'wait',t:mr(3,5),anim:'scan'})}
      else steps.push({k:'go',x:12,z:12.5,lvl:0,sp:1.7},{k:'wait',t:mr(2,4),anim:'scan'})}
    else if(r<0.3){const opts=HIDES.filter(h=>h!==O.lastChecked&&(h.lvl===O.lvl||Math.random()<0.25));const h=mpick(opts);O.lastChecked=h;steps.push(...checkSteps(h))}
    else if(r<0.75){const rm=O.lvl===0?mpick(ROOMS):AREAS[O.lvl],L=O.lvl,[cx,cz]=nearestFreeXY(mr(rm.x0+1,rm.x1-1),mr(rm.z0+1,rm.z1-1),L);steps.push({k:'go',x:cx,z:cz,lvl:L,sp:1.7},{k:'wait',t:mr(2,3.5),anim:'scan'})}
    else steps.push({k:'go',x:12,z:15.6,sp:1.7},{k:'wait',t:mr(5,9),anim:'scan',yaw:Math.PI}); // stands guard by the front door
  }
  steps.push({k:'call',fn:()=>searchPlan()});
  setSeq(steps);
}
function startChase(){
  if(O.mode==='chasing')return;
  const steps=[];interruptPoi(steps);
  O.mode='chasing';O.seq=[];O.lkp={x:P.x,z:P.z,lvl:P.lvl};O.lostT=0;O.repath=0;G.spotted++;O.onPhone=false;O.chaseLineT=mr(5,8);
  sayOne(LINES.chase,{urgent:true});
  S.spotted();chaseMusicOn(true);startMorph();
}
function updateChase(dt){
  if(G.hidden&&G.sawHide===G.hidden){ // he watched you hide: he goes straight there
    if(!O.seq.length||O.seq[O.seq.length-1].hide!==G.hidden)setSeq(checkSteps(G.hidden,3.2));
    runSeq(dt);return;
  }
  if(O.seesPlayer){O.lkp={x:P.x,z:P.z,lvl:P.lvl};O.lostT=0}else O.lostT+=dt;
  if(O.climbT>0){O.climbT-=dt;if(O.climbT<=0)ownerUsePortal(O.climbP,false);return}
  const L=O.lkp.lvl??0,via=L!==O.lvl?portalTo(O.lvl,L):null,vs=via&&(O.lvl===0?via.up:via.down);
  O.repath-=dt;if(O.repath<=0){O.repath=0.3;O.path=via?findPath(O.x,O.z,vs.x,vs.z,O.lvl):findPath(O.x,O.z,O.lkp.x,O.lkp.z,O.lvl);O.pi=0}
  const arrived=followPath(dt,2.95);
  if(via&&Math.hypot(vs.x-O.x,vs.z-O.z)<0.45){O.climbT=0.9;O.climbP=via;ownerUsePortal(via,true);O.repath=0;return}
  if(!G.hidden&&P.lvl===O.lvl&&Math.hypot(P.x-O.x,P.z-O.z)<(O.form==='mon'?1.3:0.85)){ownerFoundYou(false);return}
  if(!O.seesPlayer&&!via&&((arrived&&O.lostT>1.0)||O.lostT>7)){chaseMusicOn(false);startSearch(O.lkp.x,O.lkp.z,L)}
}
// arrival: walks up from the car, waits at the door, comes in
function ownerArrive(){
  O.g.visible=true;O.mode='arriving';O.x=15.4;O.z=23.4;O.yaw=-2.4;ownerCol.on=true;
  setSeq([{k:'walk',x:14.4,z:22.3,sp:1.15},{k:'walk',x:12.7,z:20.7,sp:1.15},{k:'walk',x:12,z:19.7,sp:1.0},{k:'call',fn:()=>say('Freezing out here.',{cat:'arrive'})},{k:'wait',t:999,anim:'look',yaw:Math.PI}]);
}
function ownerEnter(){
  O.mode='enter';
  setSeq([{k:'walk',x:12,z:18.4,sp:1.1},{k:'walk',x:12,z:16.3,sp:1.2},
    {k:'call',fn:()=>{frontDoor.target=0;S.creak(12,18,0.2);setTimeout(()=>S.thud(12,18,0.6),350);lightOn('entry');setTimeout(()=>say('Home sweet home.',{cat:'home'}),700)}},
    {k:'call',fn:()=>{if(O.pendingChase)startChase();else startIdle('clock')}}]);
}

// ---------- Senses ----------
const eyeRay=new THREE.Raycaster(),_o=new THREE.Vector3(),_t=new THREE.Vector3(),_d=new THREE.Vector3();
function clearLine(x0,y0,z0,x1,y1,z1,tol=0.15){
  _o.set(x0,y0,z0);_t.set(x1,y1,z1);_d.subVectors(_t,_o);const d=_d.length();if(d<0.05)return true;_d.normalize();
  eyeRay.set(_o,_d);eyeRay.far=Math.max(0.01,d-tol);return eyeRay.intersectObjects(solids,false).length===0;
}
const ownerCanSee=()=>P.lvl===O.lvl&&clearLine(O.x,O.eyeY,O.z,P.x,P.base+P.eye,P.z);
const evidence=[]; // spots where you took something
function sightTick(step){
  if(DBG.invisible){O.seesPlayer=false;G.alert=Math.max(0,G.alert-0.5*step);return}
  if(G.hidden||P.lvl!==O.lvl){O.seesPlayer=false;G.alert=Math.max(0,G.alert-0.25*step);return}
  const dx=P.x-O.x,dz=P.z-O.z,d=Math.hypot(dx,dz)||0.001;
  const hy=O.yaw+Jc.headY,facing=(dx*Math.sin(hy)+dz*Math.cos(hy))/d;
  const lit=P.lvl===0&&isLitAt(P.x,P.z);G.playerLit=lit;
  let range=P.crouch?3:5.5;if(G.flashOn)range=Math.max(range,9.5);if(lit)range=Math.max(range,P.crouch?7:11);
  const mul={idle:1,curious:1.35,searching:1.8,chasing:3,arriving:0.8,enter:1}[O.mode]||1;
  const cone={idle:.45,curious:.3,searching:.2,chasing:-.3}[O.mode]??.45;
  if(O.mode==='chasing')range*=1.5;
  const lookX=-Math.sin(P.yaw),lookZ=-Math.cos(P.yaw);
  const beam=G.flashOn&&d<13&&(-dx*lookX-dz*lookZ)/d>0.93&&facing>-0.3;
  const cand=(facing>cone&&d<range)||beam||d<1.3;
  O.seesPlayer=cand&&ownerCanSee();
  if(O.seesPlayer){O.headLook=Math.atan2(dx,dz);let rate=(0.25+1.1*(1-Math.min(d,range)/range))*mul+(beam?1.3:0);if(d<1.3)rate=10;G.alert=Math.min(1,G.alert+rate*step)}
  else G.alert=Math.max(0,G.alert-(O.mode==='searching'?0.12:0.22)*step);
  if(G.alert>=1&&O.mode!=='chasing'){if(O.mode==='arriving'||O.mode==='enter')O.pendingChase=true;else startChase()}
  else if(O.seesPlayer&&G.alert>0.35&&O.curiousCD<=0){
    if(O.mode==='idle'||O.mode==='curious')startCurious(P.x,P.z,{saw:true},P.lvl);
    else if(O.mode==='searching'){O.curiousCD=2;O.lkp={x:P.x,z:P.z,lvl:P.lvl};searchPlan()}
  }
}
function hearTick(){
  if(DBG.invisible){O.lastNoise=noiseId;return}
  for(const n of noiseEvents){
    if(n.id<=O.lastNoise)continue;O.lastNoise=n.id;
    if(O.mode==='arriving'||O.mode==='enter')continue;
    const d=Math.hypot(n.x-O.x,n.z-O.z);let Rr=n.loud*14;
    if(d>Rr)continue;
    const nl=n.lvl||0;
    if(nl!==O.lvl)Rr*=0.45;else if(!clearLine(O.x,LV(O.lvl)+1.6,O.z,n.x,LV(nl)+1.0,n.z,0.6))Rr*=0.55;
    if(d>Rr)continue;
    G.heard++;
    if(O.mode==='idle')startCurious(n.x,n.z,n.why,nl);
    else if(O.mode==='curious'){if(O.curiousCD<=0)startCurious(n.x,n.z,n.why,nl)}
    else if(O.mode==='searching'){O.lkp={x:n.x,z:n.z,lvl:nl};searchPlan()}
    else if(O.mode==='chasing'&&!O.seesPlayer)O.lkp={x:n.x,z:n.z,lvl:nl};
  }
}
function evidenceTick(){
  if(!(O.mode==='idle'||O.mode==='curious'||O.mode==='searching'))return;
  const hy=O.yaw+Jc.headY,fx=Math.sin(hy),fz=Math.cos(hy);
  const notice=(x,z,why,lvl=O.lvl)=>{G.evidenceFound++;if(O.mode==='searching'){O.lkp={x,z,lvl};searchPlan()}else{O.curiousCD=0;startCurious(x,z,why,lvl)}};
  for(const e of evidence){
    if(e.seen||(e.lvl||0)!==O.lvl)continue;const dx=e.x-O.x,dz=e.z-O.z,d=Math.hypot(dx,dz);
    if(d>4.5||(dx*fx+dz*fz)/d<0.35||Math.random()>0.3)continue;
    if(!clearLine(O.x,O.eyeY,O.z,e.x,e.y+0.06,e.z,0.2))continue;
    e.seen=true;notice(e.x,e.z,e.name?{item:e.name}:null);return;
  }
  if(O.lvl===0)for(const dr of doors){
    if(dr.front)continue;const open=dr.target!==0;if(open===dr.mem)continue;
    const dx=dr.x-O.x,dz=dr.z-O.z,d=Math.hypot(dx,dz);
    if(d>5.5||d<0.6||(dx*fx+dz*fz)/d<0.3||Math.random()>0.3)continue;
    if(!clearLine(O.x,O.eyeY,O.z,dr.x,1.2,dr.z,0.7))continue;
    const prev=dr.mem;dr.mem=open;notice(dr.x,dr.z,{door:dr,prev});return;
  }
}

// ---------- Per-frame update ----------
let sightAcc=0;
function updateOwner(dt,ts){
  if(O.mode==='away')return;
  O.moving=false;O.curSpeed=0;O.curiousCD-=dt;
  sightAcc+=dt;if(sightAcc>=0.1){const s=sightAcc;sightAcc=0;sightTick(s);hearTick();evidenceTick()}
  if(G.state!=='play')return;
  if(DBG.freeze){animateOwner(dt,ts);updateMonster(dt,ts);return}
  if(O.mode==='searching'){O.searchLineT-=dt;if(O.searchLineT<=0){O.searchLineT=mr(12,22);sayOne(LINES.searching,{cat:'searching'})}}
  if(O.mode==='chasing'&&O.form==='man'){O.chaseLineT-=dt;if(O.chaseLineT<=0){O.chaseLineT=mr(5,9);if(O.seesPlayer)sayOne(LINES.chasing,{cat:'chasing'})}}
  updatePhone(dt);
  if(O.pause>0)O.pause-=dt;
  else if(O.mode==='chasing')updateChase(dt);
  else runSeq(dt);
  // doors he opened: sometimes he shuts them behind him
  for(const dr of doors)if(O.lvl===0&&dr.byOwner&&Math.hypot(dr.x-O.x,dr.z-O.z)>2.2){dr.byOwner=false;if(O.mode!=='chasing'&&Math.random()<0.35){dr.target=0;dr.mem=false;S.creak(dr.x,dr.z,0.15);setTimeout(()=>S.thud(dr.x,dr.z,0.4),350)}}
  // lights: while searching he switches on every room he walks into
  const z=O.lvl===0?zoneAt(O.x,O.z):null;
  if(z!==O.zone){O.zone=z;if(z&&((O.mode==='searching'&&Math.random()<0.85)||(O.mode==='curious'&&Math.random()<0.5)))lightOn(z.id)}
  // creaky boards under his feet too
  let on=-1;if(O.lvl===0)CREAKS.forEach(([cx,cz],i)=>{if(Math.hypot(cx-O.x,cz-O.z)<0.35)on=i});
  if(on>=0&&on!==O.onBoard)S.board(on,O.x,O.z,0.22);O.onBoard=on;
  if(O.form!=='toMon')animateOwner(dt,ts);
  ownerCol.lvl=O.lvl;ownerCol.minX=O.x-0.25;ownerCol.maxX=O.x+0.25;ownerCol.minZ=O.z-0.25;ownerCol.maxZ=O.z+0.25;
  updateMonster(dt,ts);
}

// ---------- The phone rings ----------
function updatePhone(dt){
  if(O.phoneDone)return;
  if(O.phoneAt===undefined){if(O.mode==='idle')O.phoneAt=G.clock+mr(35,80);return}
  if(!O.ringing){if(G.clock>=O.phoneAt&&O.mode==='idle'){O.ringing=true;O.rings=0;O.ringT=0}return}
  O.ringT-=dt;
  if(O.ringT<=0){O.ringT=3.6;O.rings++;S.ring(PHONE.x,PHONE.z);
    if(O.rings===1&&O.mode==='idle')answerPhone();
    if(O.rings>5||(O.mode!=='idle'&&O.rings>3)){O.ringing=false;O.phoneDone=true}}
}
function answerPhone(){
  const steps=[];interruptPoi(steps);
  const lines=mpick(CALLS),yaw=Math.atan2(PHONE.x-phoneApp[0],PHONE.z-phoneApp[1]);
  steps.push({k:'go',x:phoneApp[0],z:phoneApp[1],sp:1.4},{k:'call',fn:()=>{O.ringing=false;O.phoneDone=true;O.onPhone=true;S.thud(PHONE.x,PHONE.z,0.12)}});
  for(const l of lines)steps.push({k:'call',fn:()=>{if(O.onPhone)say(l,{phone:true,cat:'phone'+l})}},{k:'wait',t:l==='...'?3:1.6+l.length*0.075,anim:'phone',yaw});
  steps.push({k:'call',fn:()=>{O.onPhone=false;S.thud(PHONE.x,PHONE.z,0.25)}},{k:'call',fn:()=>nextPoi()});
  setSeq(steps);
}
