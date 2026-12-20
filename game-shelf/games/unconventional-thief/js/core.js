// =====================================================================
//  A VERY UNCONVENTIONAL THIEF — core: RNG, renderer, materials, helpers
//  Files load in order: core → house → items → outside → audio → owner → game
// =====================================================================

// ---------- RNG (seeded so a night can be replayed with ?seed=) ----------
const qs=new URLSearchParams(location.search);
const SEED=qs.has('seed')?(parseInt(qs.get('seed'),10)||1):((Math.random()*1e9)|0);
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rand=mulberry32(SEED);
const rr=(a,b)=>a+rand()*(b-a);
const pick=a=>a[(rand()*a.length)|0];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=(rand()*(i+1))|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const mr=(a,b)=>a+Math.random()*(b-a);          // cosmetic randomness (doesn't touch the seed)
const mpick=a=>a[(Math.random()*a.length)|0];
const ease=t=>t*t*(3-2*t);
const angLerp=(a,b,t)=>{const d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t};

// Test switches (no menu: the automated checks set these)
// player settings (saved in this browser)
const SET={sens:1,vol:0.9,invertY:false};
try{Object.assign(SET,JSON.parse(localStorage.getItem('uncThiefSet')||'{}'))}catch(e){}
const DBG={invisible:false,freeze:false,noclip:false,stamina:false,showItems:false,speed:1};

// ---------- Renderer / scene ----------
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.25;
document.body.prepend(renderer.domElement);

const scene=new THREE.Scene();
scene.background=new THREE.Color(0x03050b);
scene.fog=new THREE.FogExp2(0x03050b,0.045);
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,0.03,400);
camera.rotation.order='YXZ';
scene.add(camera);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});

// Light rig. Lights are never hidden, only dimmed to 0: hiding one recompiles every material (a stutter).
scene.add(new THREE.AmbientLight(0x34405c,0.2));
const MOON_POS=new THREE.Vector3(-2,16,29),HOUSE_C=new THREE.Vector3(12,0,9);
const MOON_DIR=HOUSE_C.clone().sub(MOON_POS).normalize();
const moon=new THREE.DirectionalLight(0x8fa6e0,1.1);
moon.position.copy(MOON_POS);moon.target.position.copy(HOUSE_C);
moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);
Object.assign(moon.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:80});
moon.shadow.bias=-0.0008;
scene.add(moon,moon.target);

const flash=new THREE.SpotLight(0xfff0d0,1.7,20,0.42,0.55,1.4);
flash.position.set(0.18,-0.12,0.05);flash.target.position.set(0,-0.1,-1);
flash.castShadow=true;flash.shadow.mapSize.set(1024,1024);flash.shadow.camera.near=0.1;flash.shadow.bias=-0.0005;
const spill=new THREE.SpotLight(0xffe8c0,0.35,9,0.95,1,1.6);
spill.position.copy(flash.position);spill.target.position.set(0,-0.1,-1);
camera.add(flash,flash.target,spill,spill.target);

function pointLight(color,x,y,z,dist,i=0){const l=new THREE.PointLight(color,i,dist,2);l.position.set(x,y,z);scene.add(l);return l}
const fireLight  =pointLight(0xff6a28,0.95,0.45,11.8,6);
const nightLight =pointLight(0xffb060,11,0.3,7.25,4.5,0.6);
const tvLight    =pointLight(0x6f8cff,5,1.05,17.1,8);
const fridgeLight=pointLight(0xfff4d8,6.35,1.0,1.15,4.5);
const deskLight  =pointLight(0xffc070,19.55,1.15,0.85,4.5);
const streetLight=pointLight(0xffa860,30.6,4.6,44.6,16,1.4);

// ---------- Materials & textures ----------
const matCache={};
function mat(color,rough=0.85,metal=0,extra){
  const k=color+'|'+rough+'|'+metal+'|'+(extra?JSON.stringify(extra):'');
  return matCache[k]||(matCache[k]=new THREE.MeshStandardMaterial(Object.assign({color,roughness:rough,metalness:metal},extra||{})));
}
function canvasTex(draw,w=256,h=256,repeat=true){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t;
}
const TEX={
  wood:canvasTex(g=>{for(let i=0;i<8;i++){const s=60+Math.random()*25;g.fillStyle=`rgb(${s+40},${s+12},${s-18})`;g.fillRect(0,i*32,256,32);g.fillStyle='rgba(20,10,0,.55)';g.fillRect(0,i*32,256,2);g.fillRect((Math.random()*256)|0,i*32,2,32);for(let k=0;k<6;k++){g.fillStyle='rgba(30,15,0,.12)';g.fillRect(0,i*32+4+Math.random()*24,256,1)}}}),
  tile:canvasTex(g=>{g.fillStyle='#8c8a82';g.fillRect(0,0,256,256);for(let x=0;x<4;x++)for(let y=0;y<4;y++){const s=150+Math.random()*30;g.fillStyle=`rgb(${s},${s-2},${s-10})`;g.fillRect(x*64+2,y*64+2,60,60)}}),
  carpet:canvasTex(g=>{g.fillStyle='#4a2e2e';g.fillRect(0,0,256,256);for(let i=0;i<5000;i++){const s=Math.random()*40;g.fillStyle=`rgba(${s},${s/2},${s/2},.35)`;g.fillRect(Math.random()*256,Math.random()*256,2,2)}}),
  wall:canvasTex(g=>{g.fillStyle='#7d7460';g.fillRect(0,0,256,256);for(let x=0;x<256;x+=32){g.fillStyle='rgba(60,50,35,.25)';g.fillRect(x,0,10,256);g.fillStyle='rgba(255,240,200,.05)';g.fillRect(x+14,0,3,256)}}),
  grass:canvasTex(g=>{g.fillStyle='#0f1a0f';g.fillRect(0,0,256,256);for(let i=0;i<9000;i++){const s=Math.random();g.fillStyle=`rgba(${20+s*30},${35+s*45},${15+s*20},.5)`;g.fillRect(Math.random()*256,Math.random()*256,1,2+Math.random()*3)}}),
  gravel:canvasTex(g=>{g.fillStyle='#3a3834';g.fillRect(0,0,256,256);for(let i=0;i<6000;i++){const s=40+Math.random()*60;g.fillStyle=`rgb(${s},${s-3},${s-8})`;g.fillRect(Math.random()*256,Math.random()*256,2,2)}}),
};
const M={
  wall:new THREE.MeshStandardMaterial({map:TEX.wall,roughness:.95}),
  ceil:mat(0x5c574c,1),trim:mat(0x2a1d14,.6),door:mat(0x4a3221,.7),frame:mat(0x2e2016,.7),
  glass:new THREE.MeshStandardMaterial({color:0x9fb8d8,transparent:true,opacity:.13,roughness:.1,depthWrite:false}),
  brass:mat(0xb08d48,.35,.8),gilt:mat(0x8a6a2a,.45,.7),black:mat(0x0c0c0e,.6),
  pot:mat(0x8a4a2a,.9),soil:mat(0x1e140c,1),leaf:mat(0x1f3a1c,.8),leaf2:mat(0x2c4a22,.8),
  steel:mat(0x6a6e72,.4,.7),white:mat(0xd8d6d0,.35),paperball:mat(0xcfcab8,1),
};

// ---------- World registries & builders ----------
const WALL_H=3,WT=0.2;
const colliders=[];   // footprints the player can't enter {minX,maxX,minZ,maxZ,on}
const solids=[];      // meshes that block the interaction ray and the owner's eyes
const spots=[];       // possible hiding spots for items {x,y,z,room}
const doors=[],doorCols=new Set(),windows=[];
// BUILD_LVL / BUILD_PARENT: the cellar and attic are built with the same helpers, one floor down or up
let BUILD_LVL=0,BUILD_PARENT=null;
function addCollider(minX,maxX,minZ,maxZ){const c={minX,maxX,minZ,maxZ,on:true,lvl:BUILD_LVL};colliders.push(c);return c}
function box(w,h,d,material,x,y,z,o={}){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  m.position.set(x,y,z);m.castShadow=o.cast!==false;m.receiveShadow=true;
  (o.parent||BUILD_PARENT||scene).add(m);if(o.solid!==false)solids.push(m);
  if(!o.dyn){m.updateMatrix();m.matrixAutoUpdate=false}
  return m;
}
function mesh(geo,material,x,y,z,o={}){
  const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=o.cast!==false;m.receiveShadow=o.receive!==false;
  if(o.rx)m.rotation.x=o.rx;if(o.ry)m.rotation.y=o.ry;if(o.rz)m.rotation.z=o.rz;
  (o.parent||BUILD_PARENT||scene).add(m);if(o.solid)solids.push(m);
  if(!o.dyn){m.updateMatrix();m.matrixAutoUpdate=false}
  return m;
}
function grp(x,z,rot=0,y=0,parent){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;(parent||BUILD_PARENT||scene).add(g);return g}
// Instanced copies of one mesh: list of {x,y,z,sx,sy,sz,ry}
function instanced(geo,material,list,cast=true){
  const im=new THREE.InstancedMesh(geo,material,list.length),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),s=new THREE.Vector3();
  list.forEach((o,i)=>{e.set(o.rx||0,o.ry||0,o.rz||0);q.setFromEuler(e);p.set(o.x,o.y,o.z);s.set(o.sx||1,o.sy||o.sx||1,o.sz||o.sx||1);m4.compose(p,q,s);im.setMatrixAt(i,m4)});
  im.castShadow=cast;im.receiveShadow=true;scene.add(im);return im;
}
