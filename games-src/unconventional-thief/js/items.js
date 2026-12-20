// =====================================================================
//  Items: detailed models for everything stealable, placed each night.
//  Tonight's 10 go on the list; others from the same pool are decoys,
//  and ordinary household things fill other spots.
// =====================================================================
const IG={B:(w,h,d)=>new THREE.BoxGeometry(w,h,d),C:(a,b,h,s=18)=>new THREE.CylinderGeometry(a,b,h,s),S:(r,a=14,b=10)=>new THREE.SphereGeometry(r,a,b),T:(R,r,s=22)=>new THREE.TorusGeometry(R,r,8,s)};
function pt(g,geo,m,x,y,z,rx=0,ry=0,rz=0,sc){const k=new THREE.Mesh(geo,m);k.position.set(x,y,z);k.rotation.set(rx,ry,rz);if(sc)k.scale.set(sc[0],sc[1],sc[2]);k.castShadow=true;k.receiveShadow=true;g.add(k);return k}
const IM={
  gold:mat(0xc9a24a,.3,.85),silver:mat(0xc4c4cc,.22,.9),brass:mat(0xb08d48,.35,.8),bronze:mat(0x9a6a3a,.4,.75),
  ivory:mat(0xe8e0cc,.45),white:mat(0xeeeae0,.5),cream:mat(0xd8cba8,.8),black:mat(0x141416,.45),dark:mat(0x0a0a0c,.3),
  wood:mat(0x6a4022,.55),dwood:mat(0x3a2414,.6),leather:mat(0x4a2814,.75),red:mat(0x7a1418,.6),velvet:mat(0x4a0c14,1),
  green:mat(0x1f5a3a,.6),teal:mat(0x2a5a5a,.45,.5),tan:mat(0xb8a070,.9),cash:mat(0x6a8a5a,.9),
  glass:new THREE.MeshStandardMaterial({color:0xcfe0ee,transparent:true,opacity:.32,roughness:.05,metalness:.1,depthWrite:false}),
  bottle:mat(0x0c2414,.12,.1),mirror:mat(0xa8b4c0,.04,1),ruby:mat(0xa0101c,.1,.3),jade:mat(0x3a8a5a,.25,.1),pink:new THREE.MeshStandardMaterial({color:0xe8a0b0,transparent:true,opacity:.6,roughness:.05}),
};
// weight: l = quick, m = medium, h = slow and makes a sound when lifted
const ITEMS=[
 {name:'Pocket watch',w:'l',b:g=>{pt(g,IG.C(.035,.035,.012),IM.gold,0,.006,0);pt(g,IG.C(.03,.03,.002),IM.white,0,.0125,0);pt(g,IG.B(.002,.002,.022),IM.black,0,.014,-.008);pt(g,IG.C(.006,.006,.012),IM.gold,0,.006,.04,Math.PI/2);pt(g,IG.T(.01,.002),IM.gold,0,.006,.054)}},
 {name:'Silver locket',w:'l',b:g=>{pt(g,IG.S(.026),IM.silver,0,.009,0,0,0,0,[1,.35,1.15]);pt(g,IG.T(.04,.0015,30),IM.silver,0,.002,.06,Math.PI/2)}},
 {name:'Car keys',w:'l',b:g=>{pt(g,IG.T(.015,.0025),IM.silver,0,.003,0,Math.PI/2);pt(g,IG.B(.055,.004,.012),IM.silver,.04,.003,.004);pt(g,IG.B(.02,.008,.022),IM.black,.016,.005,.004);pt(g,IG.B(.035,.014,.05),IM.black,-.035,.007,0)}},
 {name:'Wedding ring',w:'l',b:g=>{pt(g,IG.B(.05,.03,.05),IM.velvet,0,.015,0);pt(g,IG.B(.05,.03,.006),IM.velvet,0,.045,-.028,-.5);pt(g,IG.T(.011,.0028),IM.gold,0,.036,0)}},
 {name:'Old photograph',w:'l',b:g=>{pt(g,IG.B(.1,.003,.14),IM.cream,0,.0015,0);pt(g,IG.B(.084,.004,.11),mat(0x5a4632,.9),0,.002,-.006);pt(g,IG.S(.012),mat(0x2a2016,.9),0,.004,-.02,0,0,0,[1,.1,1.2])}},
 {name:'Envelope of cash',w:'l',b:g=>{pt(g,IG.B(.18,.01,.09),IM.tan,0,.005,0);pt(g,IG.B(.15,.008,.072),IM.cash,.035,.009,0);pt(g,IG.B(.18,.002,.04),mat(0xa89060,.9),0,.011,-.02,.25)}},
 {name:'Passport',w:'l',b:g=>{pt(g,IG.B(.09,.012,.125),mat(0x4a1014,.8),0,.006,0);pt(g,IG.C(.018,.018,.001),IM.gold,0,.0125,-.01);pt(g,IG.B(.088,.01,.003),IM.cream,.0,.006,.062)}},
 {name:'Bottle of wine',w:'h',b:g=>{pt(g,IG.C(.037,.037,.21),IM.bottle,0,.105,0);pt(g,IG.C(.013,.037,.045),IM.bottle,0,.232,0);pt(g,IG.C(.013,.013,.07),IM.bottle,0,.29,0);pt(g,IG.C(.0145,.0145,.03),IM.red,0,.33,0);pt(g,IG.C(.0375,.0375,.075),IM.cream,0,.1,0)}},
 {name:'Antique coin',w:'l',b:g=>{pt(g,IG.B(.07,.014,.07),IM.dwood,0,.007,0);pt(g,IG.B(.058,.004,.058),IM.velvet,0,.015,0);pt(g,IG.C(.019,.019,.004),IM.bronze,0,.019,0);pt(g,IG.C(.013,.013,.0045),mat(0x6a4a2a,.5,.6),0,.019,0)}},
 {name:'Music box',w:'h',b:g=>{pt(g,IG.B(.15,.075,.1),IM.wood,0,.0375,0);pt(g,IG.B(.15,.012,.1),IM.wood,0,.11,-.04,-.65);pt(g,IG.B(.152,.008,.102),IM.gold,0,.02,0);pt(g,IG.C(.016,.016,.004),IM.gold,0,.077,0);pt(g,IG.C(.004,.004,.03),IM.brass,.09,.04,0,0,0,Math.PI/2);pt(g,IG.B(.006,.02,.006),IM.brass,.105,.05,0)}},
 {name:'Letter opener',w:'l',b:g=>{pt(g,IG.B(.15,.003,.016),IM.silver,.03,.0025,0);pt(g,IG.C(.008,.008,.07),IM.dwood,-.08,.008,0,0,0,Math.PI/2);pt(g,IG.B(.008,.01,.03),IM.brass,-.043,.008,0)}},
 {name:'Leather diary',w:'m',b:g=>{pt(g,IG.B(.14,.03,.19),IM.leather,0,.015,0);pt(g,IG.B(.13,.024,.18),IM.cream,.006,.015,0);pt(g,IG.B(.146,.032,.014),mat(0x2a1408,.8),0,.016,.03);pt(g,IG.C(.006,.006,.004),IM.brass,.073,.016,.03,0,0,Math.PI/2)}},
 {name:'Pearl necklace',w:'l',b:g=>{for(let i=0;i<22;i++){const a=i/22*Math.PI*2;pt(g,IG.S(.0065,8,6),IM.white,Math.cos(a)*.05,.0065,Math.sin(a)*.038)}pt(g,IG.S(.009,8,6),IM.gold,.05,.008,0)}},
 {name:'Cufflinks',w:'l',b:g=>{pt(g,IG.B(.065,.025,.045),IM.black,0,.0125,0);pt(g,IG.B(.06,.004,.04),IM.velvet,0,.027,0);for(const x of[-.015,.015])pt(g,IG.C(.009,.009,.006),IM.gold,x,.032,0)}},
 {name:'Harmonica',w:'l',b:g=>{pt(g,IG.B(.1,.008,.026),IM.silver,0,.004,0);pt(g,IG.B(.1,.008,.026),IM.silver,0,.02,0);pt(g,IG.B(.096,.01,.024),mat(0x3a1a10,.6),0,.012,0);for(let i=0;i<10;i++)pt(g,IG.B(.005,.004,.002),IM.black,-.042+i*.0093,.012,.013)}},
 {name:'Cassette tape',w:'l',b:g=>{pt(g,IG.B(.1,.015,.064),IM.dark,0,.0075,0);pt(g,IG.B(.084,.016,.03),IM.white,0,.0082,-.008);for(const x of[-.02,.02])pt(g,IG.C(.009,.009,.017),mat(0x5a4a3a,.6),x,.0085,-.008)}},
 {name:'Brass key',w:'l',b:g=>{pt(g,IG.B(.065,.006,.009),IM.brass,.01,.003,0);pt(g,IG.T(.013,.0035),IM.brass,-.032,.0035,0,Math.PI/2);for(const x of[.03,.038])pt(g,IG.B(.005,.006,.014),IM.brass,x,.003,.009)}},
 {name:'Porcelain doll',w:'h',b:g=>{pt(g,IG.C(.022,.055,.12),mat(0x8aa0c0,.8),0,.06,0);pt(g,IG.C(.018,.022,.04),IM.white,0,.14,0);pt(g,IG.S(.03),IM.ivory,0,.185,0);pt(g,IG.S(.032),mat(0x5a3a1a,.9),0,.195,-.006,0,0,0,[1,.8,1]);for(const s of[-1,1])pt(g,IG.C(.007,.007,.06),IM.ivory,s*.028,.13,0,0,0,s*.3);for(const s of[-1,1])pt(g,IG.S(.004,6,4),IM.dark,s*.01,.19,.027)}},
 {name:'Fountain pen',w:'l',b:g=>{pt(g,IG.C(.006,.006,.13),IM.black,0,.006,0,0,0,Math.PI/2);pt(g,IG.C(.0065,.0065,.01),IM.gold,.03,.006,0,0,0,Math.PI/2);pt(g,IG.B(.04,.002,.003),IM.gold,.04,.012,0);pt(g,IG.C(.001,.005,.014,8),IM.gold,-.072,.006,0,0,0,Math.PI/2)}},
 {name:'War medal',w:'l',b:g=>{pt(g,IG.B(.034,.003,.045),IM.red,0,.0015,-.02);pt(g,IG.B(.008,.004,.045),IM.white,0,.002,-.02);pt(g,IG.C(.022,.022,.004),IM.bronze,0,.002,.025);pt(g,IG.B(.014,.003,.014),IM.bronze,0,.004,.025,0,Math.PI/4)}},
 {name:'Snow globe',w:'h',b:g=>{pt(g,IG.C(.045,.052,.035),IM.dwood,0,.0175,0);pt(g,IG.C(.044,.044,.006),IM.white,0,.038,0);pt(g,IG.B(.022,.02,.022),mat(0x7a2a1a,.7),0,.051,0);pt(g,IG.C(.001,.018,.016,4),mat(0x3a1a10,.7),0,.069,0,0,Math.PI/4);pt(g,IG.C(.004,.012,.035,8),mat(0x1a4a2a,.7),.022,.055,.01);pt(g,IG.S(.05,20,14),IM.glass,0,.08,0)}},
 {name:'Film camera',w:'h',b:g=>{pt(g,IG.B(.13,.075,.05),IM.black,0,.0375,0);pt(g,IG.B(.132,.014,.052),IM.silver,0,.082,0);pt(g,IG.C(.026,.026,.045),IM.black,0,.04,.045,Math.PI/2);pt(g,IG.C(.019,.019,.002),mat(0x203040,.05,.5),0,.04,.068,Math.PI/2);pt(g,IG.B(.025,.016,.02),IM.black,0,.097,0);pt(g,IG.C(.007,.007,.008),IM.silver,.045,.093,0)}},
 {name:'Vinyl record',w:'m',b:g=>{pt(g,IG.B(.31,.004,.31),mat(0x7a3a2a,.8),0,.002,0);pt(g,IG.B(.2,.0045,.2),mat(0xc8a050,.8),-.02,.0022,-.02);pt(g,IG.C(.15,.15,.003,40),IM.dark,.07,.006,.02);pt(g,IG.C(.05,.05,.0035,24),IM.red,.07,.0062,.02)}},
 {name:'Ivory chess king',w:'l',b:g=>{pt(g,IG.C(.02,.024,.014),IM.ivory,0,.007,0);pt(g,IG.C(.011,.018,.065),IM.ivory,0,.046,0);pt(g,IG.C(.016,.012,.01),IM.ivory,0,.083,0);pt(g,IG.C(.01,.014,.016),IM.ivory,0,.096,0);pt(g,IG.B(.004,.022,.004),IM.ivory,0,.114,0);pt(g,IG.B(.014,.004,.004),IM.ivory,0,.118,0)}},
 {name:'Hand mirror',w:'m',b:g=>{pt(g,IG.C(.065,.065,.012,28),IM.silver,0,.006,0);pt(g,IG.C(.056,.056,.002,28),IM.mirror,0,.013,0);pt(g,IG.B(.09,.012,.02),IM.silver,.1,.006,0);pt(g,IG.S(.012,8,6),IM.silver,.15,.008,0)}},
 {name:'Silver spoon',w:'l',b:g=>{pt(g,IG.S(.021),IM.silver,-.06,.006,0,0,0,0,[1.35,.28,1]);pt(g,IG.B(.12,.004,.012),IM.silver,.025,.003,0);pt(g,IG.S(.01,8,6),IM.silver,.088,.004,0,0,0,0,[1.4,.4,1])}},
 {name:'Reading glasses',w:'l',b:g=>{for(const s of[-1,1]){pt(g,IG.T(.022,.0028),IM.black,s*.028,.024,0);pt(g,IG.C(.02,.02,.001),IM.glass,s*.028,.024,0,Math.PI/2);pt(g,IG.B(.003,.003,.12),IM.black,s*.05,.024,-.06)}pt(g,IG.B(.012,.003,.003),IM.black,0,.032,0)}},
 {name:'Tin of letters',w:'h',b:g=>{pt(g,IG.B(.16,.06,.11),IM.teal,0,.03,0);pt(g,IG.B(.166,.014,.116),IM.teal,0,.065,0);pt(g,IG.B(.08,.001,.05),IM.cream,0,.0725,0);pt(g,IG.B(.12,.004,.002),IM.gold,0,.065,.058)}},
 {name:'Gold watch',w:'l',b:g=>{pt(g,IG.T(.028,.006),IM.gold,0,.006,0,Math.PI/2,0,0,[1,1,.7]);pt(g,IG.C(.019,.019,.009),IM.gold,0,.012,.026);pt(g,IG.C(.016,.016,.0015),IM.white,0,.017,.026)}},
 {name:'Ruby brooch',w:'l',b:g=>{pt(g,IG.C(.022,.022,.005,20),IM.gold,0,.0025,0);for(let i=0;i<10;i++){const a=i/10*Math.PI*2;pt(g,IG.S(.004,6,4),IM.white,Math.cos(a)*.017,.006,Math.sin(a)*.017)}pt(g,IG.S(.011),IM.ruby,0,.008,0,0,0,0,[1,.7,1])}},
 {name:'Silver candlestick',w:'h',b:g=>{pt(g,IG.C(.04,.05,.012),IM.silver,0,.006,0);pt(g,IG.C(.01,.016,.16),IM.silver,0,.092,0);pt(g,IG.C(.022,.012,.02),IM.silver,0,.18,0);pt(g,IG.C(.01,.01,.1),IM.white,0,.24,0)}},
 {name:'Perfume bottle',w:'m',b:g=>{pt(g,IG.B(.05,.07,.03),IM.pink,0,.035,0);pt(g,IG.C(.01,.01,.012),IM.gold,0,.076,0);pt(g,IG.S(.014),IM.gold,0,.09,0,0,0,0,[1,.8,1])}},
 {name:'Tobacco pipe',w:'l',b:g=>{pt(g,IG.C(.02,.016,.045),IM.dwood,.04,.0225,0);pt(g,IG.C(.014,.014,.003),IM.dark,.04,.045,0);pt(g,IG.C(.005,.006,.12),IM.black,-.02,.012,0,0,0,Math.PI/2-.15)}},
 {name:'Brass compass',w:'l',b:g=>{pt(g,IG.C(.035,.035,.016,24),IM.brass,0,.008,0);pt(g,IG.C(.03,.03,.002,24),IM.cream,0,.0165,0);pt(g,IG.B(.004,.002,.045),IM.red,0,.018,0,0,.6);pt(g,IG.T(.008,.002),IM.brass,0,.008,.04)}},
 {name:'Silver lighter',w:'l',b:g=>{pt(g,IG.B(.038,.055,.014),IM.silver,0,.0275,0);pt(g,IG.B(.038,.006,.015),mat(0x8a8a90,.3,.9),0,.05,0)}},
 {name:'Jade figurine',w:'m',b:g=>{pt(g,IG.C(.03,.035,.02),IM.dwood,0,.01,0);pt(g,IG.C(.02,.026,.05),IM.jade,0,.045,0);pt(g,IG.S(.019),IM.jade,0,.082,0);pt(g,IG.S(.011),IM.jade,.014,.098,0)}},
 {name:'Pair of dice',w:'l',b:g=>{pt(g,IG.B(.016,.016,.016),IM.ivory,0,.008,0,0,.3);pt(g,IG.B(.016,.016,.016),IM.ivory,.024,.008,.01,0,1.1)}},
 {name:'Porcelain teacup',w:'m',b:g=>{pt(g,IG.C(.06,.045,.008,24),IM.white,0,.004,0);pt(g,IG.C(.04,.028,.05,20,),IM.white,0,.033,0);pt(g,IG.T(.014,.0035),IM.white,.044,.035,0,0,0,0);pt(g,IG.C(.041,.041,.003,20),IM.gold,0,.057,0)}},
];
const HOLD={l:0.9,m:1.3,h:1.8};
// ordinary things in the house, at the same level of detail
const DECOR=[
 g=>{pt(g,IG.C(.04,.035,.09),mat(mpick([0xd8d0c0,0x2a4a6a,0x7a2a1a,0x3a5a3a]),.5),0,.045,0);pt(g,IG.T(.022,.006),mat(0xd8d0c0,.5),.045,.05,0,0,0,0)}, // mug
 g=>{let y=0;for(let i=0;i<2+((Math.random()*3)|0);i++){const h=mr(.025,.045);pt(g,IG.B(mr(.13,.2),h,mr(.18,.25)),mat(mpick([0x5a1e1a,0x1e3a2a,0x2a2a4a,0x6a5a3a]),.85),mr(-.01,.01),y+h/2,0,0,mr(-.2,.2));y+=h}}, // books
 g=>{pt(g,IG.C(.03,.035,.02),IM.brass,0,.01,0);pt(g,IG.C(.018,.018,mr(.08,.16)),IM.white,0,.08,0)}, // candle
 g=>{pt(g,IG.C(.03,.05,.22,16),mat(mpick([0x3a5a7a,0x8a3a2a,0xc8c0b0,0x2a2a2a]),.3),0,.11,0);pt(g,IG.C(.035,.03,.03,16),mat(0x3a5a7a,.3),0,.235,0)}, // vase
 g=>{pt(g,IG.C(.09,.05,.06,24),mat(mpick([0xd8d0c0,0x6a4a2a]),.5),0,.03,0);for(let i=0;i<3;i++)pt(g,IG.S(.028),mat(mpick([0x8a1a1a,0xc8a02a,0x3a7a2a]),.6),mr(-.03,.03),.07,mr(-.03,.03))}, // fruit bowl
 g=>{for(let i=0;i<4;i++)pt(g,IG.C(.11,.08,.012,24),IM.white,0,.006+i*.013,0)}, // plates
 g=>{pt(g,IG.B(.12,.17,.015),M.gilt,0,.085,0,-.2);pt(g,IG.B(.1,.14,.002),mat(0x4a3a2a,.8),0,.085,.009,-.2)}, // photo frame
 g=>{pt(g,IG.C(.035,.03,.1,14),IM.glass,0,.05,0);pt(g,IG.C(.03,.03,.05,14),mat(0x6a2a1a,.2),0,.03,0)}, // glass
 g=>{pt(g,IG.B(.14,.08,.1),mat(mpick([0x5a4a3a,0x2a2a2a,0x7a6a5a]),.8),0,.04,0);pt(g,IG.B(.145,.015,.105),mat(0x3a2a1a,.8),0,.085,0)}, // small box
 g=>{pt(g,IG.C(.05,.06,.07,14),M.pot,0,.035,0);for(let i=0;i<5;i++)pt(g,IG.S(.025),M.leaf,mr(-.03,.03),.09+mr(0,.04),mr(-.03,.03),0,0,0,[1,1.6,.5])}, // little plant
 g=>{pt(g,IG.C(.06,.05,.02,20),mat(0x8a8a80,.3,.6),0,.01,0);pt(g,IG.C(.004,.004,.05,6),mat(0xe8e0d0,.8),.03,.02,0,0,0,1.4)}, // ashtray
 g=>{pt(g,IG.B(.21,.004,.28),mat(0xe8e0cc,.9),0,.002,0,0,mr(-.4,.4));pt(g,IG.B(.21,.004,.28),mat(0xe0d8c0,.9),.02,.006,.01,0,mr(-.4,.4))}, // papers
 g=>{pt(g,IG.C(.025,.03,.12,12),mat(0x2a4a2a,.2),0,.06,0);pt(g,IG.C(.01,.01,.04,8),mat(0x2a4a2a,.2),0,.14,0)}, // bottle
];
function buildModel(fn){const g=new THREE.Group();fn(g);return g}

// ---------- Tonight's placement ----------
const items=[],hitboxes=[];
const pool=shuffle(ITEMS.slice());
const listDefs=pool.slice(0,10),decoyDefs=pool.slice(10,22);
const order=shuffle(spots.slice()),roomCount={},used=new Set();
function placeItem(def,s,onList){
  const g=buildModel(def.b);g.position.set(s.x,s.y,s.z);g.rotation.y=rand()*Math.PI*2;
  const hb=new THREE.Mesh(new THREE.SphereGeometry(0.15,8,6),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
  hb.position.y=0.07;g.add(hb);
  const it={name:def.name,w:def.w,group:g,taken:false,room:s.room,onList,spot:s};
  hb.userData.interact={kind:'item',item:it};
  scene.add(g);hitboxes.push(hb);if(onList)items.push(it);
  return it;
}
// the cellar and attic each get one thing from the list, so the night sends you there
let extraN=0;
for(const L of[-1,1]){const s=order.find(p=>p.lvl===L&&!used.has(p));if(!s)continue;used.add(s);roomCount[s.room]=(roomCount[s.room]||0)+1;placeItem(listDefs[extraN++],s,true)}
for(const def of listDefs.slice(extraN)){
  const s=order.find(p=>!used.has(p)&&(roomCount[p.room]||0)<2)||order.find(p=>!used.has(p));
  used.add(s);roomCount[s.room]=(roomCount[s.room]||0)+1;placeItem(def,s,true);
}
const decoys=[];
for(const def of decoyDefs){const s=order.find(p=>!used.has(p));if(!s)break;used.add(s);decoys.push(placeItem(def,s,false))}
for(const s of order){if(used.has(s)||rand()<0.5)continue;
  const g=buildModel(mpick(DECOR));g.position.set(s.x,s.y,s.z);g.rotation.y=Math.random()*6;
  g.traverse(o=>{if(o.isMesh)o.castShadow=false});scene.add(g);
}
