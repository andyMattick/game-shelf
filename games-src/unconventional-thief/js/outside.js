// =====================================================================
//  Outside: sky, yard, road, neighbours, the car and its headlights,
//  and the light that comes in through the windows (moon + headlights)
// =====================================================================

// ---------- Sky, stars, moon ----------
{
  const sky=new THREE.Mesh(new THREE.SphereGeometry(300,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new THREE.Color(0x010207)},hor:{value:new THREE.Color(0x0d1428)}},
    vertexShader:'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform vec3 top;uniform vec3 hor;varying float h;void main(){gl_FragColor=vec4(mix(hor,top,clamp(h*2.2,0.0,1.0)),1.0);}'}));
  sky.position.copy(HOUSE_C);scene.add(sky);
  const sp=[];for(let i=0;i<1800;i++){const u=Math.random(),v=Math.random()*0.9+0.08,th=u*Math.PI*2,ph=Math.acos(1-v);sp.push(Math.sin(ph)*Math.cos(th)*280+12,Math.cos(ph)*280,Math.sin(ph)*Math.sin(th)*280+9)}
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
  scene.add(new THREE.Points(sg,new THREE.PointsMaterial({color:0xcfd6ff,size:1.4,sizeAttenuation:false,fog:false,transparent:true,opacity:.8})));
  const glow=canvasTex((g,W,H)=>{const gr=g.createRadialGradient(W/2,H/2,0,W/2,H/2,W/2);gr.addColorStop(0,'rgba(240,244,255,1)');gr.addColorStop(0.18,'rgba(225,232,255,1)');gr.addColorStop(0.22,'rgba(160,180,230,.35)');gr.addColorStop(1,'rgba(60,80,140,0)');g.fillStyle=gr;g.fillRect(0,0,W,H)},256,256,false);
  const ms=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,fog:false,depthWrite:false,transparent:true}));
  ms.position.copy(HOUSE_C).addScaledVector(MOON_DIR,-250);ms.scale.set(70,70,1);scene.add(ms);
}

// ---------- Ground, drive, road ----------
{
  const gt=TEX.grass.clone();gt.needsUpdate=true;gt.repeat.set(80,80);
  mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({map:gt,roughness:1}),12,-0.02,9,{rx:-Math.PI/2,cast:false});
  // driveway from the road to the front of the house
  const a=new THREE.Vector2(34,47),b=new THREE.Vector2(16.5,22.5),len=a.distanceTo(b)+3,ang=Math.atan2(b.x-a.x,b.y-a.y);
  const dt=TEX.gravel.clone();dt.needsUpdate=true;dt.repeat.set(2,len/2);
  mesh(new THREE.PlaneGeometry(4.2,len),new THREE.MeshStandardMaterial({map:dt,roughness:1}),(a.x+b.x)/2,-0.01,(a.y+b.y)/2,{rx:-Math.PI/2,rz:ang,cast:false});
  const pt2=TEX.gravel.clone();pt2.needsUpdate=true;pt2.repeat.set(4,3);
  mesh(new THREE.PlaneGeometry(9,6),new THREE.MeshStandardMaterial({map:pt2,roughness:1}),17,-0.012,23,{rx:-Math.PI/2,cast:false});
  mesh(new THREE.PlaneGeometry(400,7),mat(0x1a1a1c,.95),12,-0.005,49,{rx:-Math.PI/2,cast:false});
  for(let x=-180;x<200;x+=6)box(2.5,0.01,0.15,mat(0x8a8060,.8),x,0.0,49,{solid:false,cast:false});
  // porch: step, posts, roof, dead porch light
  box(3.2,0.12,2.2,mat(0x3a3530,.9),12,0.04,19.1,{solid:false});box(3.2,0.12,0.4,mat(0x3a3530,.9),12,-0.02,20.4,{solid:false});
  for(const x of[10.6,13.4])box(0.12,2.6,0.12,mat(0x2a2420,.8),x,1.3,20.0,{solid:false});
  box(3.4,0.1,2.4,mat(0x2a2420,.8),12,2.65,19.1,{solid:false});
  mesh(new THREE.SphereGeometry(0.08,10,8),new THREE.MeshStandardMaterial({color:0x4a4436,roughness:.4}),12.9,2.3,18.2,{});
  // stepping stones from the porch to the drive
  for(let i=0;i<6;i++)mesh(new THREE.CylinderGeometry(0.28,0.3,0.05,10),mat(0x4a4844,.95),12.6+i*0.75,0.005,20.9+i*0.35,{cast:false});
}

// ---------- Trees, bushes, fence ----------
{
  const pines=[],oaks=[],bush=[];
  const inYard=(x,z)=>x>-9&&x<33&&z>-9&&z<31;
  const onDrive=(x,z)=>{const t=clamp((z-22.5)/(47-22.5),0,1),dx=16.5+(34-16.5)*t;return z>19&&z<52&&Math.abs(x-dx)<5};
  let tries=0;
  while(pines.length+oaks.length<120&&tries++<4000){
    const a=Math.random()*Math.PI*2,R=16+Math.random()*90,x=12+Math.cos(a)*R,z=9+Math.sin(a)*R;
    if(x>-2&&x<26&&z>-3&&z<22)continue;if(onDrive(x,z)||(z>44&&z<54))continue;if(inYard(x,z)&&Math.random()<0.7)continue;
    (Math.random()<0.55?pines:oaks).push({x,z,h:mr(6,13)});
  }
  oaks.push({x:4.5,z:25.5,h:8},{x:-5,z:4,h:9},{x:28,z:-4,h:10});
  instanced(IG.C(.18,.28,1,7),mat(0x1e140c,1),pines.map(p=>({x:p.x,y:p.h*0.2,z:p.z,sx:1,sy:p.h*0.4,sz:1})));
  const cone=new THREE.ConeGeometry(1,1,8),tl=[];
  for(const p of pines)for(let k=0;k<3;k++){const s=p.h*(0.32-k*0.07);tl.push({x:p.x,y:p.h*(0.38+k*0.2),z:p.z,sx:s,sy:p.h*0.38,sz:s,ry:Math.random()*3})}
  instanced(cone,mat(0x0b160d,1),tl);
  instanced(IG.C(.22,.35,1,7),mat(0x22170e,1),oaks.map(p=>({x:p.x,y:p.h*0.25,z:p.z,sx:1,sy:p.h*0.5,sz:1})));
  const bl=[];for(const p of oaks)for(let k=0;k<5;k++){const s=p.h*mr(0.18,0.28);bl.push({x:p.x+mr(-1.5,1.5),y:p.h*mr(0.55,0.85),z:p.z+mr(-1.5,1.5),sx:s,sy:s*0.8,sz:s})}
  instanced(IG.S(1,10,8),mat(0x101c10,1),bl);
  for(let x=0.6;x<24;x+=0.9){if(x>10.3&&x<13.7)continue;bush.push({x:x+mr(-0.2,0.2),y:0.35,z:18.75+mr(-0.1,0.2),sx:mr(0.45,0.65),sy:mr(0.35,0.55),sz:mr(0.4,0.55)})}
  for(let z=1;z<18;z+=1.4){bush.push({x:-0.75,y:0.35,z,sx:0.55,sy:0.45,sz:0.6});bush.push({x:24.75,y:0.35,z,sx:0.55,sy:0.45,sz:0.6})}
  instanced(IG.S(1,10,8),mat(0x13220f,1),bush);
  // picket fence around the yard, with a gap for the drive
  const posts=[],rails=[];
  const edge=(x0,z0,x1,z1)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.round(L/0.35),ang=Math.atan2(x1-x0,z1-z0);
    for(let i=0;i<=n;i++){const t=i/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;if(z>29&&x>19.5&&x<24.5)continue;posts.push({x,y:0.5,z,ry:ang})}
    for(const y of[0.35,0.8]){const segs=[[0,1]];for(const [a,b] of segs){const cx=x0+(x1-x0)*(a+b)/2,cz=z0+(z1-z0)*(a+b)/2;rails.push({x:cx,y,z:cz,sx:1,sy:1,sz:L,ry:ang})}}};
  edge(-9,-9,33,-9);edge(-9,-9,-9,31);edge(33,-9,33,31);edge(-9,31,19.5,31);edge(24.5,31,33,31);
  instanced(IG.B(0.07,1,0.03),mat(0x6a645a,.9),posts);
  instanced(IG.B(0.03,0.06,1),mat(0x5a544a,.9),rails.filter(r=>!(r.z>30&&r.x>8&&r.x<30)));
  // front rails split around the gap
  for(const [x0,x1] of[[-9,19.5],[24.5,33]])for(const y of[0.35,0.8])box(x1-x0,0.06,0.03,mat(0x5a544a,.9),(x0+x1)/2,y,31,{solid:false});
}
// tire swing on the oak out front (it sways)
const swing=grp(4.0,25.4,0,4.2);
box(0.025,3.0,0.025,mat(0x6a5a3a,1),0,-1.5,0,{parent:swing,solid:false});
mesh(new THREE.TorusGeometry(0.32,0.11,10,20),mat(0x111111,.8),0,-3.1,0,{parent:swing,rx:Math.PI/2.4,dyn:true});

// ---------- Neighbours, shed, mailbox, streetlamp, power lines ----------
const NBWIN=[]; // dark neighbour windows: they light up when someone across the road notices you
{
  const house=(x,z,ry,w,d,lit)=>{const g=grp(x,z,ry);box(w,4,d,mat(0x2a2622,.95),0,2,0,{parent:g,solid:false});
    const roof=new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w,d)/2*1.02,2.4,4),mat(0x1a1612,.95));roof.position.y=5.2;roof.rotation.y=Math.PI/4;roof.scale.set(w/Math.hypot(w,d)*1.41,1,d/Math.hypot(w,d)*1.41);g.add(roof);
    for(const [wx,wy,on] of lit){const m=new THREE.MeshBasicMaterial({color:on?0xffb860:0x0a0c10,fog:!on});box(1.1,1.2,0.05,m,wx,wy,d/2+0.03,{parent:g,solid:false,cast:false});if(!on)NBWIN.push(m)}};
  house(-34,58,0.2,10,8,[[-2.5,2,true],[2.5,2,false],[0,3.2,false]]);
  house(64,66,-0.4,9,7,[[-2,2,false],[2,3,true]]);
  house(-70,20,1.2,8,8,[[0,2.2,true]]);
  // shed
  const sh=grp(-5.5,-4.5,0.3);box(3,2.2,2.4,mat(0x2e2a24,.95),0,1.1,0,{parent:sh,solid:false});box(3.4,0.12,2.8,mat(0x1a1714,.9),0,2.3,0,{parent:sh,solid:false});box(0.9,1.8,0.04,mat(0x1e1a16,.9),0.6,0.9,1.21,{parent:sh,solid:false});
  // mailbox
  box(0.08,1.1,0.08,mat(0x3a2e22),32.4,0.55,45.6,{solid:false});box(0.25,0.25,0.45,mat(0x2a2a2e,.5,.5),32.4,1.2,45.6,{solid:false});
  // streetlamp at the end of the drive
  box(0.14,5,0.14,mat(0x2a2a2c,.5,.5),30,2.5,45,{solid:false});box(0.1,0.1,1.2,mat(0x2a2a2c,.5,.5),30,4.95,44.5,{solid:false});
  mesh(new THREE.CylinderGeometry(0.15,0.3,0.25,12,1,true),new THREE.MeshStandardMaterial({color:0x222224,side:THREE.DoubleSide}),30,4.8,44,{});
  mesh(new THREE.SphereGeometry(0.12,10,8),new THREE.MeshBasicMaterial({color:0xffc88a,fog:false}),30,4.68,44,{cast:false});
  streetLight.position.set(30,4.4,44);
  // power poles + sagging wires along the road
  const wm=new THREE.LineBasicMaterial({color:0x1a1a1c});
  for(let x=-160;x<=180;x+=32){box(0.25,8,0.25,mat(0x2a1e14,1),x,4,52.5,{solid:false,cast:false});box(1.8,0.12,0.12,mat(0x2a1e14,1),x,7.6,52.5,{solid:false,cast:false});
    if(x<180)for(const o of[-0.7,0.7]){const pts=[];for(let i=0;i<=10;i++){const t=i/10;pts.push(new THREE.Vector3(x+32*t,7.7-Math.sin(t*Math.PI)*0.9,52.5+o))}scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),wm))}}
  // dark hills on the horizon
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2,R=230;const h=new THREE.Mesh(IG.S(1,12,8),new THREE.MeshBasicMaterial({color:0x04060a,fog:false}));h.position.set(12+Math.cos(a)*R,-5,9+Math.sin(a)*R);h.scale.set(mr(50,90),mr(18,38),mr(40,70));scene.add(h)}
}

// ---------- The car ----------
const car={g:grp(70,48),x:70,z:48,yaw:0,active:false,lights:false};
{
  const g=car.g,body=mat(0x2a1214,.35,.4);
  box(1.8,0.55,4.4,body,0,0.6,0,{parent:g,solid:false});
  box(1.62,0.5,2.2,body,0,1.12,-0.25,{parent:g,solid:false});
  box(1.56,0.42,0.05,mat(0x0a0d12,.05,.5),0,1.12,0.86,{parent:g,solid:false,cast:false});
  for(const [x,z] of[[-0.85,1.35],[0.85,1.35],[-0.85,-1.35],[0.85,-1.35]])mesh(new THREE.CylinderGeometry(0.33,0.33,0.22,16),M.black,x,0.33,z,{parent:g,rz:Math.PI/2});
  car.headMat=new THREE.MeshBasicMaterial({color:0x1a1814});
  for(const x of[-0.62,0.62])box(0.32,0.14,0.04,car.headMat,x,0.68,2.21,{parent:g,solid:false,cast:false});
  car.tailMat=new THREE.MeshBasicMaterial({color:0x200404});
  for(const x of[-0.65,0.65])box(0.3,0.12,0.04,car.tailMat,x,0.7,-2.21,{parent:g,solid:false,cast:false});
  g.visible=false;
}
// the route: along the road, up the drive, nose pointed at the house
const CAR_PATH=[new THREE.Vector3(95,0,49),new THREE.Vector3(40,0,49),new THREE.Vector3(27,0,37),new THREE.Vector3(16.8,0,24.2)];
function carAt(t){
  const [p0,p1,p2,p3]=CAR_PATH,u=1-t;
  const p=p0.clone().multiplyScalar(u*u*u).addScaledVector(p1,3*u*u*t).addScaledVector(p2,3*u*t*t).addScaledVector(p3,t*t*t);
  const d=p1.clone().sub(p0).multiplyScalar(3*u*u).addScaledVector(p2.clone().sub(p1),6*u*t).addScaledVector(p3.clone().sub(p2),3*t*t);
  return{p,yaw:Math.atan2(d.x,d.z)};
}
const head=new THREE.SpotLight(0xfff3dc,0,95,0.62,0.35,0.9);
head.castShadow=true;head.shadow.mapSize.set(2048,2048);head.shadow.camera.near=0.5;head.shadow.camera.far=95;head.shadow.bias=-0.0006;
scene.add(head,head.target);
// visible headlight cones in the night air
const coneMat=new THREE.ShaderMaterial({uniforms:{uI:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:'varying float v;void main(){v=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform float uI;varying float v;void main(){float f=clamp(-v/28.0,0.0,1.0);gl_FragColor=vec4(vec3(1.0,0.95,0.85)*uI*pow(1.0-f,1.6)*smoothstep(0.0,0.05,f),1.0);}'});
const cones=[-0.62,0.62].map(x=>{const geo=new THREE.ConeGeometry(5.5,28,24,1,true);geo.translate(0,-14,0);const m=new THREE.Mesh(geo,coneMat);m.renderOrder=6;scene.add(m);return{m,x}});
function placeCar(t){
  const {p,yaw}=carAt(t);car.x=p.x;car.z=p.z;car.yaw=yaw;car.g.position.set(p.x,0,p.z);car.g.rotation.y=yaw;
  const fx=Math.sin(yaw),fz=Math.cos(yaw);
  head.position.set(p.x+fx*2.3,0.75,p.z+fz*2.3);head.target.position.set(p.x+fx*18,0.3,p.z+fz*18);
  for(const c of cones){const ox=Math.cos(yaw)*c.x,oz=-Math.sin(yaw)*c.x;c.m.position.set(p.x+fx*2.25+ox,0.68,p.z+fz*2.25+oz);c.m.lookAt(c.m.position.x+fx,0.6,c.m.position.z+fz);c.m.rotateX(-Math.PI/2)}
}
function setCarLights(on,intensity=1){car.lights=on;head.intensity=on?10*intensity:0;coneMat.uniforms.uI.value=on?0.05*intensity:0;car.headMat.color.setHex(on?0xfff4d8:0x1a1814);car.tailMat.color.setHex(on?0xff1a10:0x200404)}

// ---------- Light through the windows ----------
// Moon: fixed shafts through each curtain gap, with drifting dust
const beamMat=new THREE.ShaderMaterial({
  uniforms:{uC:{value:new THREE.Color(0x9fb4e8)},uI:{value:0.06}},
  vertexShader:'attribute float k;varying float vK;void main(){vK=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform vec3 uC;uniform float uI;varying float vK;void main(){gl_FragColor=vec4(uC*uI*mix(0.3,1.0,vK),1.0);}',
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide
});
function prismGeo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(72),3));const k=[];for(let q=0;q<4;q++)for(const i of[0,1,2,0,2,3])k.push([1,1,0,0][i]);g.setAttribute('k',new THREE.Float32BufferAttribute(k,1));return g}
function writePrism(geo,n,f){ // n/f: near and far corners [00,10,11,01]
  const quads=[[n[0],n[1],f[1],f[0]],[n[3],n[2],f[2],f[3]],[n[0],n[3],f[3],f[0]],[n[1],n[2],f[2],f[1]]],a=geo.attributes.position.array;let j=0;
  for(const q of quads)for(const i of[0,1,2,0,2,3]){a[j++]=q[i].x;a[j++]=q[i].y;a[j++]=q[i].z}
  geo.attributes.position.needsUpdate=true;geo.computeBoundingSphere();
}
const winCorner=(w,u,y,off)=>w.horiz?new THREE.Vector3(u,y,w.fixed+off):new THREE.Vector3(w.fixed+off,y,u);
const dustBase=[];
for(const w of windows){
  const n=w.horiz?new THREE.Vector3(0,0,w.inward):new THREE.Vector3(w.inward,0,0);
  if(MOON_DIR.dot(n)<=0.05||w.gapB-w.gapA<0.15)continue;
  const off=w.inward*(WT/2+0.02),near=[winCorner(w,w.gapA,w.sill,off),winCorner(w,w.gapB,w.sill,off),winCorner(w,w.gapB,w.top,off),winCorner(w,w.gapA,w.top,off)];
  const far=near.map(p=>p.clone().addScaledVector(MOON_DIR,p.y/-MOON_DIR.y));
  const geo=prismGeo();writePrism(geo,near,far);const bm=new THREE.Mesh(geo,beamMat);bm.renderOrder=5;scene.add(bm);
  for(let i=0;i<55;i++){const u=mr(w.gapA,w.gapB),y=mr(w.sill,w.top),t=Math.random();const p=winCorner(w,u,y,off).addScaledVector(MOON_DIR,t*y/-MOON_DIR.y);dustBase.push(p.x,p.y,p.z,Math.random()*6.28)}
}
const dustGeo=new THREE.BufferGeometry(),dustArr=new Float32Array(dustBase.length/4*3);dustGeo.setAttribute('position',new THREE.BufferAttribute(dustArr,3));
const dotTex=canvasTex((g,W,H)=>{const gr=g.createRadialGradient(W/2,H/2,0,W/2,H/2,W/2);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,W,H)},32,32,false);
const dustMat=new THREE.PointsMaterial({size:0.022,map:dotTex,transparent:true,opacity:0.55,depthWrite:false,blending:THREE.AdditiveBlending,color:0xcfd8ff});
scene.add(new THREE.Points(dustGeo,dustMat));
function updateDust(ts){for(let i=0,j=0;i<dustBase.length;i+=4,j+=3){const ph=dustBase[i+3];dustArr[j]=dustBase[i]+Math.sin(ts*0.21+ph)*0.08;dustArr[j+1]=dustBase[i+1]+Math.sin(ts*0.13+ph*2)*0.06;dustArr[j+2]=dustBase[i+2]+Math.cos(ts*0.17+ph)*0.08}dustGeo.attributes.position.needsUpdate=true}

// Headlights: shafts through every window the car can see, rebuilt each frame as it turns into the drive
const headBeams=windows.map(w=>{const m=new THREE.ShaderMaterial({uniforms:{uC:{value:new THREE.Color(0xfff0d8)},uI:{value:0}},vertexShader:beamMat.vertexShader,fragmentShader:beamMat.fragmentShader,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
  const geo=prismGeo(),me=new THREE.Mesh(geo,m);me.renderOrder=5;me.visible=false;me.frustumCulled=false;scene.add(me);return{w,geo,m,me}});
const _s=new THREE.Vector3(),_hd=new THREE.Vector3();
function updateHeadBeams(){
  const on=car.lights&&head.intensity>0.05;
  _s.copy(head.position);_hd.subVectors(head.target.position,head.position).normalize();
  for(const b of headBeams){
    if(!on){b.me.visible=false;continue}
    const w=b.w,n=w.horiz?new THREE.Vector3(0,0,w.inward):new THREE.Vector3(w.inward,0,0);
    const mid=winCorner(w,(w.gapA+w.gapB)/2,(w.sill+w.top)/2,0),toW=mid.clone().sub(_s),dist=toW.length();toW.normalize();
    const inside=toW.dot(n);const aim=toW.dot(_hd);
    const k=inside>0.05?clamp((aim-Math.cos(0.72))/(Math.cos(0.3)-Math.cos(0.72)),0,1):0;
    if(k<=0.01||w.gapB-w.gapA<0.1){b.me.visible=false;continue}
    const off=w.inward*(WT/2+0.02),near=[winCorner(w,w.gapA,w.sill,off),winCorner(w,w.gapB,w.sill,off),winCorner(w,w.gapB,w.top,off),winCorner(w,w.gapA,w.top,off)];
    const far=near.map(p=>{const d=p.clone().sub(_s).normalize();let t=9;if(d.y<-1e-4)t=Math.min(t,p.y/-d.y);if(d.y>1e-4)t=Math.min(t,(WALL_H-p.y)/d.y);return p.clone().addScaledVector(d,t)});
    writePrism(b.geo,near,far);b.m.uniforms.uI.value=0.1*k*(head.intensity/10)*clamp(30/dist,0.4,1.4);b.me.visible=true;
  }
}
