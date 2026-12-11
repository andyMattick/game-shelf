/* every outlined word gets round corners on its outline (no spiky letter tips) */
(()=>{const P=CanvasRenderingContext2D.prototype,st=P.strokeText;P.strokeText=function(...a){const j=this.lineJoin,m=this.miterLimit;this.lineJoin='round';this.miterLimit=2;const r=st.apply(this,a);this.lineJoin=j;this.miterLimit=m;return r}})();
/* ================= LANTERNMOOR ART: every picture in the game, drawn in code (canvas 2D) =================
   Loaded last. Replaces the old city art in TOYCITY without touching the rules:
   - mounts, carts, boats, flyers and siege engines, each a cached sprite with 4 gait frames (legs and wheels move)
     or 6 wing frames (flyers), riders drawn live on top so parked mounts stand empty
   - cobbled streets, flagstones, market squares, farms, a stone bridge, lantern posts, wells, barrels
   - timber-framed houses with thatch or tile roofs, stone towers, barns, the castle and the cathedral
   - townsfolk, the Watch, knights, the hero, and seven monster kinds (goblin, kobold, skeleton, wolf-folk, troll, orc, vampire)
   - pickups, projectiles (bolts, arrows, fireballs, bombs, boulders) and the ramps
   Sprites are drawn once at 2x and cached, so a phone only blits images each frame. */
(()=>{
const TC=window.TOYCITY,{TS,N,W,B,PER,T,DX,DY,VT,rng,pick,shade,rr}=TC;
const TAU=Math.PI*2;
const ell=(c,x,y,rx,ry,a)=>{c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),a||0,0,TAU)};
const circ=(c,x,y,r)=>{c.beginPath();c.arc(x,y,Math.max(.1,r),0,TAU)};
const fillE=(c,x,y,rx,ry,col,a)=>{ell(c,x,y,rx,ry,a);c.fillStyle=col;c.fill()};
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const OUT='rgba(28,18,10,.85)';
const stroke=(c,w,col)=>{c.lineWidth=w||1;c.strokeStyle=col||OUT;c.stroke()};
/* soft body shading: a light spot up-left (sun from the north-west, as the building shadows) */
const shadeFill=(c,x,y,r,col)=>{const g=c.createRadialGradient(x-r*.35,y-r*.45,r*.1,x,y,r*1.15);g.addColorStop(0,shade(col,1.22));g.addColorStop(.55,col);g.addColorStop(1,shade(col,.68));return g};
TC.LM={ell,circ,fillE,hash,shadeFill};

/* ---------------- animals ---------------- */
const COATS={bay:['#7b4a2b','#2c1d14'],chestnut:['#9c5a2e','#5e2f15'],black:['#2e2621','#141010'],grey:['#9c978f','#5d5852'],white:['#e9e3d6','#b9ad98'],palomino:['#d6aa5c','#f1e2c0'],dun:['#ab8a5c','#3b2a1c'],gold:['#e9b93a','#fff1b8'],
  donkey:['#8d8378','#4a423b'],camel:['#c9a26a','#8a6a3c'],reindeer:['#8a6a4a','#efe6d2'],mule:['#6e5a48','#2e241c'],ox:['#7a5236','#e8dccb'],goat:['#e7e0d2','#8a7a66'],ram:['#d9cdb6','#6b5a44'],pony:['#a5703f','#e6d2a8']};
/* gait: 4 frames; legs swing in diagonal pairs (trot) */
const GAIT=[[1,-1],[.35,-.35],[-1,1],[-.35,.35]];
/* a four-legged animal seen from above, centred at (x,0), nose toward +x. len = nose to rump; wid caps the width.
   Built from overlapping shaded masses (rump, barrel, shoulders, neck, head) so it reads as an animal at 30 px. */
function animal(c,x,len,wid,kind,f,o){o=o||{};const coat=o.coat||COATS.bay,col=coat[0],mane=coat[1],L=len;
  const K={horse:[1,.165,.09,1],pony:[1,.2,.1,.9],donkey:[1,.17,.1,.9],ox:[1,.23,.11,.85],goat:[1,.17,.09,.85],ram:[1,.25,.11,.9],camel:[1,.16,.08,1],reindeer:[1,.15,.085,.95],mule:[1,.17,.1,.9]}[kind]||[1,.13,.085,1];
  const bw=Math.min(L*K[1],wid*.62),hr=L*K[2],g=GAIT[f%4],dk=shade(col,.62),legc=shade(col,.72),lt=shade(col,1.22);
  const X=v=>x+v*L;c.lineCap='round';
  /* legs (only the parts reaching past the body show) */
  const leg=(lx,ly,s)=>{const ex=X(lx)+s*L*.15,w=Math.max(1.3,L*.05);c.strokeStyle=legc;c.lineWidth=w;c.beginPath();c.moveTo(X(lx),ly*.8);c.lineTo(ex,ly);c.stroke();fillE(c,ex+s*.4,ly,w*.62,w*.58,'#2a1a10')};
  leg(.17,-bw*.78,g[0]);leg(.17,bw*.78,g[1]);leg(-.25,-bw*.84,g[1]);leg(-.25,bw*.84,g[0]);
  /* tail */
  const sw=[1,.4,-1,-.4][f%4]*bw*.22;
  if(kind==='horse'||kind==='pony'){c.strokeStyle=mane;c.lineWidth=L*.075;c.beginPath();c.moveTo(X(-.36),0);c.quadraticCurveTo(X(-.48),sw,X(-.58),sw*1.6);c.stroke();c.strokeStyle=shade(mane,1.35);c.lineWidth=L*.02;c.stroke()}
  else{c.strokeStyle=dk;c.lineWidth=L*.03;c.beginPath();c.moveTo(X(-.36),0);c.lineTo(X(-.46),sw*.5);c.stroke();fillE(c,X(-.47),sw*.5,L*.03,L*.025,mane)}
  c.lineCap='butt';
  /* body masses */
  const mass=(cx,rx,ry)=>{ell(c,X(cx),0,L*rx,ry);c.fillStyle=shadeFill(c,X(cx),0,L*rx,col);c.fill()};
  ell(c,X(-.05),0,L*.33,bw*1.02);c.fillStyle=OUT;c.fill();/* outline under */
  mass(-.22,.15,bw*.98);mass(-.03,.2,bw*.9);mass(.13,.12,bw*.86);
  ell(c,X(-.05),0,L*.33,bw);c.strokeStyle=OUT;c.lineWidth=1;c.stroke();
  /* spine highlight */c.strokeStyle='rgba(255,250,230,.22)';c.lineWidth=Math.max(1,bw*.25);c.lineCap='round';c.beginPath();c.moveTo(X(-.3),-bw*.12);c.lineTo(X(.12),-bw*.12);c.stroke();c.lineCap='butt';
  /* Stage 2 animals: a camel's humps, a reindeer's pale rump */
  if(kind==='camel'){for(const hx0 of[-.2,.04]){ell(c,X(hx0),0,L*.085,bw*.7);c.fillStyle=shadeFill(c,X(hx0),0,L*.075,shade(col,1.12));c.fill();stroke(c,.9)}}
  if(kind==='reindeer'){fillE(c,X(-.3),0,L*.06,bw*.55,'rgba(245,238,224,.8)')}
  if(kind==='ram'){c.fillStyle='rgba(255,255,255,.35)';for(let i=0;i<10;i++){circ(c,X(-.3+(i%5)*.11),(i<5?-1:1)*bw*.42,bw*.3);c.fill()}}
  if(kind==='ox'){fillE(c,X(-.12),-bw*.2,L*.08,bw*.35,mane,.4);fillE(c,X(.06),bw*.3,L*.06,bw*.25,mane,-.3)}
  if(o.spots){for(let i=0;i<4;i++)fillE(c,X(-.25+i*.12),((i*37)%3-1)*bw*.4,L*.035,bw*.22,'rgba(255,255,255,.55)')}
  /* blanket, barding, saddle */
  if(o.blanket){rr(c,X(-.17),-bw*1.08,L*.3,bw*2.16,3);const gB=c.createLinearGradient(0,-bw,0,bw);gB.addColorStop(0,shade(o.blanket,1.2));gB.addColorStop(1,shade(o.blanket,.75));c.fillStyle=gB;c.fill();c.strokeStyle=shade(o.blanket,.45);c.lineWidth=1;c.stroke();
    c.fillStyle=o.trim||'#e8c35a';c.fillRect(X(-.17),-bw*1.08,L*.3,1.2);c.fillRect(X(-.17),bw*1.08-1.2,L*.3,1.2);c.fillRect(X(-.17),-bw*1.08,1.2,bw*2.16);
    if(o.crest){c.fillStyle=o.crest;for(const s of[-1,1]){c.beginPath();c.moveTo(X(-.03),s*bw*.95);c.lineTo(X(.02),s*bw*.55);c.lineTo(X(-.08),s*bw*.55);c.closePath();c.fill()}}}
  if(o.armor){rr(c,X(.12),-bw*.82,L*.12,bw*1.64,3);c.fillStyle=shadeFill(c,X(.18),0,L*.1,'#b8bec8');c.fill();stroke(c,.9,'#4a5058');rr(c,X(-.36),-bw*.9,L*.12,bw*1.8,3);c.fillStyle=shadeFill(c,X(-.3),0,L*.1,'#b8bec8');c.fill();stroke(c,.9,'#4a5058')}
  if(o.bags){for(const s of[-1,1]){rr(c,X(-.12),s>0?bw*.55:-bw*.55-bw*.7,L*.2,bw*.7,2);c.fillStyle=shadeFill(c,X(-.02),s*bw*.9,L*.1,'#9a7444');c.fill();stroke(c,.8)}}
  if(o.saddle!==false){ell(c,X(-.01),0,L*.085,bw*.62);c.fillStyle=shadeFill(c,X(-.01),0,L*.085,'#6a3c1c');c.fill();stroke(c,.8,'#2a160a');fillE(c,X(.05),0,L*.025,bw*.32,'#8a5228')}
  /* neck: tapered, mane along the top */
  const nx0=X(.16),nx1=X(.37),nw0=bw*.62,nw1=bw*.4;c.beginPath();c.moveTo(nx0,-nw0);c.quadraticCurveTo(X(.28),-nw0*.85,nx1,-nw1);c.lineTo(nx1,nw1);c.quadraticCurveTo(X(.28),nw0*.85,nx0,nw0);c.closePath();c.fillStyle=shadeFill(c,X(.27),0,L*.12,col);c.fill();stroke(c,1);
  if(kind==='horse'||kind==='pony'||kind==='donkey'||kind==='mule'){c.strokeStyle=kind==='donkey'||kind==='mule'?shade(col,.55):mane;c.lineWidth=Math.max(1.4,bw*(kind==='pony'?.5:.36));c.lineCap='round';c.beginPath();c.moveTo(X(.12),0);c.lineTo(X(.38),0);c.stroke();c.lineCap='butt'}
  /* head */
  const hx=X(.45),hy=bw*(kind==='ox'?.62:.5);ell(c,hx,0,hr*1.15,hy);c.fillStyle=shadeFill(c,hx,0,hr*1.1,col);c.fill();stroke(c,1);
  fillE(c,hx+hr*.85,0,hr*.5,hy*.78,kind==='donkey'||kind==='pony'||kind==='goat'?'#e6dcc8':shade(col,.7));fillE(c,hx+hr*1.15,-hy*.32,.7,.7,'#1a100a');fillE(c,hx+hr*1.15,hy*.32,.7,.7,'#1a100a');
  if(o.blaze)fillE(c,hx+hr*.2,0,hr*.75,hy*.17,'#f4efe6');
  if(kind==='horse'||kind==='pony'){fillE(c,hx-hr*.7,0,hr*.45,hy*.42,mane)}/* forelock */
  /* ears / horns */
  if(kind==='donkey'||kind==='mule'){for(const s of[-1,1])fillE(c,hx-hr*1.05,s*hy*.75,hr*(kind==='mule'?.9:1.05),hr*.26,shade(col,.85),s*.5)}
  else if(kind==='reindeer'){c.strokeStyle='#d8c8a4';c.lineWidth=Math.max(1.3,L*.03);c.lineCap='round';for(const s of[-1,1]){c.beginPath();c.moveTo(hx-hr*.5,s*hy*.5);c.quadraticCurveTo(hx-hr*1.4,s*hy*1.9,hx-hr*2.3,s*hy*1.5);c.moveTo(hx-hr*1.1,s*hy*1.45);c.lineTo(hx-hr*.7,s*hy*2.2);c.moveTo(hx-hr*1.8,s*hy*1.75);c.lineTo(hx-hr*1.7,s*hy*2.4);c.stroke()}c.lineCap='butt'}
  else if(kind==='ox'){c.strokeStyle='#efe6d2';c.lineWidth=Math.max(1.6,L*.035);c.lineCap='round';for(const s of[-1,1]){c.beginPath();c.moveTo(hx-hr*.5,s*hy*.6);c.quadraticCurveTo(hx-hr*.2,s*hy*1.8,hx+hr*.6,s*hy*1.7);c.stroke()}c.lineCap='butt'}
  else if(kind==='ram'||kind==='goat'){c.strokeStyle=kind==='ram'?'#8a7556':'#6d5f4c';c.lineWidth=kind==='ram'?Math.max(2,L*.06):1.6;for(const s of[-1,1]){c.beginPath();c.arc(hx-hr*.5,s*hy*1.05,hr*(kind==='ram'?.7:.4),s>0?-1.2:1.2,s>0?2.2:-2.2,s<0);c.stroke()}}
  else{c.fillStyle=shade(col,.8);for(const s of[-1,1]){c.beginPath();c.moveTo(hx-hr*.55,s*hy*.35);c.lineTo(hx-hr*1.25,s*hy*.75);c.lineTo(hx-hr*.45,s*hy*.8);c.closePath();c.fill();stroke(c,.6)}}
  c.fillStyle='#120c08';for(const s of[-1,1]){circ(c,hx+hr*.2,s*hy*.8,Math.max(.7,hr*.14));c.fill()}
}
/* harness line from the cart to the animal */
const traces=(c,x0,x1,y)=>{c.strokeStyle='#3a2414';c.lineWidth=1.1;c.beginPath();c.moveTo(x0,-y);c.lineTo(x1,-y*.6);c.moveTo(x0,y);c.lineTo(x1,y*.6);c.stroke()};
/* cart wheels seen from above: a dark rim with spokes that roll by frame */
function wheel(c,x,y,len,thick,f){rr(c,x-len/2,y-thick/2,len,thick,thick*.45);c.fillStyle='#4a301a';c.fill();stroke(c,.9,'#1e120a');
  c.strokeStyle='#c49a5c';c.lineWidth=.9;const off=(f%4)/4*len/3;for(let i=-1;i<4;i++){const sx=x-len/2+off+i*len/3;if(sx<=x-len/2+.5||sx>=x+len/2-.5)continue;c.beginPath();c.moveTo(sx,y-thick*.4);c.lineTo(sx,y+thick*.4);c.stroke()}
  c.fillStyle='#8a8f96';c.fillRect(x-.8,y-thick/2,1.6,thick)}
/* planked deck / box */
function planks(c,x,y,w,h,col,n,dir){rr(c,x,y,w,h,2);c.fillStyle=shadeFill(c,x+w/2,y+h/2,Math.max(w,h)/2,col);c.fill();stroke(c,1.1);c.strokeStyle='rgba(40,22,10,.35)';c.lineWidth=.8;n=n||4;
  for(let i=1;i<n;i++){c.beginPath();if(dir==='x'){c.moveTo(x+i*w/n,y+1);c.lineTo(x+i*w/n,y+h-1)}else{c.moveTo(x+1,y+i*h/n);c.lineTo(x+w-1,y+i*h/n)}c.stroke()}}
/* canvas cover with ribs */
function canvasTop(c,x,y,w,h,col,ribs){rr(c,x,y,w,h,h*.45);const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,shade(col,.8));g.addColorStop(.35,shade(col,1.12));g.addColorStop(1,shade(col,.7));c.fillStyle=g;c.fill();stroke(c,1.1);
  c.strokeStyle='rgba(60,40,20,.35)';c.lineWidth=1;for(let i=1;i<(ribs||4);i++){const rx=x+i*w/(ribs||4);c.beginPath();c.moveTo(rx,y+1);c.lineTo(rx,y+h-1);c.stroke()}}
/* team of animals in front of a cart: n=1 centred, n=2 side by side, n=4 two pairs */
function team(c,x,len,wid,kind,f,o,n){if(n===1){animal(c,x,len,wid,kind,f,o);return}
  const pairs=n===4?2:1;for(let p=0;p<pairs;p++){const px=x-p*len*.88;for(const s of[-1,1]){c.save();c.translate(0,s*wid*.25);animal(c,px,len,wid*.5,kind,(f+(s>0?1:0)+p)%4,o);c.restore()}}}

/* ---------------- the type table: what each vehicle key is in Lanternmoor ---------------- */
const coatOf=(col,list)=>{const L=list||['bay','chestnut','black','grey','white','dun','palomino'];return COATS[L[hash(col)%L.length]]};
const P={};
/* mounts */
const mount=(kind,o)=>(c,h)=>{const{L,Wd,f,col}=h;o=o||{};animal(c,0,L,Wd*1.3,kind,f,Object.assign({},o,{coat:o.coat?COATS[o.coat]:coatOf(col,o.coats),blanket:o.noBlanket?null:col}))};
P.car=mount('horse');P.helper=mount('horse',{coats:['grey','black'],trim:'#d0d4da'});
P.sports=mount('horse',{coats:['chestnut','bay','black'],blaze:1});P.jeep=mount('horse',{coats:['bay','black'],armor:1,trim:'#c9a84a',crest:'#e8c35a'});
P.muscle=mount('horse',{coats:['black','bay'],armor:1,trim:'#d8b04a'});P.super=mount('horse',{coats:['white','grey'],blaze:1,trim:'#f0d36a',crest:'#f6e7a8'});
P.gold=mount('horse',{coat:'gold',trim:'#fff6c8',crest:'#fff'});P.police=mount('horse',{coats:['grey','bay','black'],trim:'#f0c84a',crest:'#f0c84a'});
P.moto=mount('pony',{coat:'pony'});P.scooter=(c,h)=>animal(c,0,h.L,h.Wd*1.1,'donkey',h.f,{coat:COATS.donkey,blanket:null,bags:1,saddle:false});
P.monster=mount('ram',{coat:'ram',noBlanket:1,saddle:true});
/* Stage 2: each realm's own mounts (camels in Sandreach, reindeer and sleds in Frosthollow, mules in Emberforge and Saltmere) */
P.camel=(c,h)=>{animal(c,0,h.L,h.Wd*1.2,'camel',h.f,{coat:COATS.camel,blanket:null,saddle:false});const L=h.L,w=Math.min(L*.16,h.Wd*1.2*.62);rr(c,-L*.105,-w*.75,L*.08,w*1.5,2);c.fillStyle=h.col;c.fill();stroke(c,.8,'#2a160a');c.fillStyle='#e8c35a';c.fillRect(-L*.105,-w*.75,L*.08,1.2);c.fillRect(-L*.105,w*.75-1.2,L*.08,1.2)};
P.reindeer=(c,h)=>animal(c,0,h.L,h.Wd*1.25,'reindeer',h.f,{coat:COATS.reindeer,blanket:h.col,trim:'#f2f2f2'});
P.mule=(c,h)=>animal(c,0,h.L,h.Wd*1.15,'mule',h.f,{coat:COATS.mule,blanket:h.col,bags:1});
/* carts */
const cart=(kind,n,body)=>(c,h)=>{const{L,Wd,f,col}=h,aL=n>=2?L*.34:L*.42,cx=-L*.18;
  const ax=L/2-aL*.5;traces(c,cx+L*.18,ax-aL*.18,Wd*.28);team(c,ax,aL,Wd*(n>=2?1:.9),kind,f,{coat:kind==='horse'?coatOf(col):COATS[kind],blanket:null,saddle:false},n);
  body(c,h,cx)};
const wheels=(c,h,x,span,w)=>{const{Wd,f}=h;for(const s of[-1,1])wheel(c,x,s*(Wd/2-1.2),span,w||3.2,f)};
P.van=cart('donkey',1,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx,L*.2);planks(c,cx-L*.2,-Wd*.4,L*.44,Wd*.8,col,4,'x');fillE(c,cx-L*.05,-Wd*.12,L*.06,Wd*.12,'#b8945a');fillE(c,cx+L*.08,Wd*.1,L*.06,Wd*.12,'#cfae6c')});
P.pickup=cart('horse',1,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx,L*.2);planks(c,cx-L*.22,-Wd*.42,L*.46,Wd*.84,col,4,'x');for(let i=0;i<3;i++)fillE(c,cx-L*.12+i*L*.1,(i%2?1:-1)*Wd*.12,L*.07,Wd*.16,['#d8c08a','#c4a870','#e2cc98'][i])});
P.truck=cart('horse',2,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx-L*.06,L*.16);wheels(c,h,cx+L*.16,L*.16);planks(c,cx-L*.3,-Wd*.45,L*.56,Wd*.9,'#8a5d34',3,'x');canvasTop(c,cx-L*.28,-Wd*.42,L*.52,Wd*.84,'#efe4c8',5);c.fillStyle=col;c.fillRect(cx-L*.28,-1.5,L*.52,3)});
P.bus=cart('horse',4,(c,h,cx)=>{const{L,Wd,col}=h,x0=cx-L*.25;wheels(c,h,x0,L*.1);wheels(c,h,x0+L*.3,L*.1);rr(c,x0-L*.12,-Wd*.47,L*.5,Wd*.94,4);c.fillStyle=shadeFill(c,x0+L*.13,0,L*.25,col);c.fill();stroke(c,1.2);
  rr(c,x0-L*.09,-Wd*.36,L*.44,Wd*.72,3);c.fillStyle=shade(col,.78);c.fill();c.strokeStyle='#e8c35a';c.lineWidth=1;c.stroke();for(let i=0;i<3;i++){c.fillStyle='#8a5d34';c.fillRect(x0-L*.05+i*L*.13,-Wd*.3,L*.08,Wd*.6)}c.strokeStyle='#5a3a1e';c.lineWidth=.6;for(let i=0;i<3;i++)c.strokeRect(x0-L*.05+i*L*.13,-Wd*.3,L*.08,Wd*.6)});
P.taxi=cart('horse',1,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx,L*.22);rr(c,cx-L*.2,-Wd*.44,L*.42,Wd*.88,5);c.fillStyle=shadeFill(c,cx,0,L*.22,col);c.fill();stroke(c,1.2);rr(c,cx-L*.15,-Wd*.3,L*.32,Wd*.6,4);c.fillStyle=shade(col,.75);c.fill();c.fillStyle='#e8c35a';circ(c,cx+L*.18,-Wd*.34,1.8);c.fill();circ(c,cx+L*.18,Wd*.34,1.8);c.fill()});
P.limo=cart('horse',2,(c,h,cx)=>{const{L,Wd,col}=h,x0=cx-L*.06;wheels(c,h,x0-L*.2,L*.12);wheels(c,h,x0+L*.15,L*.12);rr(c,x0-L*.28,-Wd*.46,L*.56,Wd*.92,6);c.fillStyle=shadeFill(c,x0,0,L*.3,col);c.fill();stroke(c,1.2);
  c.strokeStyle='#e8c35a';c.lineWidth=1.4;rr(c,x0-L*.24,-Wd*.36,L*.48,Wd*.72,5);c.stroke();rr(c,x0-L*.16,-Wd*.26,L*.32,Wd*.52,4);c.fillStyle=shade(col,.72);c.fill();fillE(c,x0,0,L*.04,Wd*.1,'#f0d36a')});
P.armored=cart('horse',2,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx-L*.12,L*.14);wheels(c,h,cx+L*.12,L*.14);planks(c,cx-L*.28,-Wd*.46,L*.54,Wd*.92,'#6a4426',4,'x');c.fillStyle='#59606a';for(let i=0;i<4;i++)c.fillRect(cx-L*.27+i*L*.14,-Wd*.46,2.2,Wd*.92);
  rr(c,cx-L*.1,-Wd*.2,L*.18,Wd*.4,2);c.fillStyle='#e0b23a';c.fill();stroke(c,1,'#7a5a14');c.fillStyle='#7a5a14';c.fillRect(cx-L*.02,-2,3,4)});
P.swat=cart('horse',2,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx-L*.12,L*.14);wheels(c,h,cx+L*.12,L*.14);rr(c,cx-L*.28,-Wd*.46,L*.54,Wd*.92,3);c.fillStyle=shadeFill(c,cx,0,L*.27,'#7d858f');c.fill();stroke(c,1.2);
  c.fillStyle=col;c.fillRect(cx-L*.27,-Wd*.12,L*.52,Wd*.24);c.fillStyle='#e8c35a';c.beginPath();c.moveTo(cx,-Wd*.3);c.lineTo(cx+Wd*.18,0);c.lineTo(cx,Wd*.3);c.lineTo(cx-Wd*.18,0);c.closePath();c.fill();stroke(c,.8)});
P.ambulance=cart('horse',1,(c,h,cx)=>{const{L,Wd}=h;wheels(c,h,cx,L*.2);planks(c,cx-L*.22,-Wd*.44,L*.46,Wd*.88,'#8a5d34',3,'x');canvasTop(c,cx-L*.2,-Wd*.4,L*.42,Wd*.8,'#f2eee2',4);
  c.fillStyle='#3f8f4a';c.beginPath();c.ellipse(cx,0,Wd*.2,Wd*.11,.6,0,TAU);c.fill();c.beginPath();c.ellipse(cx,0,Wd*.2,Wd*.11,-.6,0,TAU);c.fill();c.fillStyle='#2b6a34';c.fillRect(cx-.6,-Wd*.2,1.2,Wd*.4)});
P.fire=cart('horse',2,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx-L*.12,L*.14);wheels(c,h,cx+L*.12,L*.14);planks(c,cx-L*.28,-Wd*.45,L*.54,Wd*.9,col,4,'x');for(let i=0;i<3;i++){const bx=cx-L*.18+i*L*.15;circ(c,bx,0,Wd*.26);c.fillStyle=shadeFill(c,bx,0,Wd*.26,'#8a5a30');c.fill();stroke(c,1);c.strokeStyle='#4a4f58';c.lineWidth=1.2;circ(c,bx,0,Wd*.2);c.stroke();fillE(c,bx,0,Wd*.12,Wd*.12,'#5aa0c8')}
  c.fillStyle='#b8bec6';c.fillRect(cx+L*.16,-1.5,L*.1,3)});
P.ice=cart('pony',1,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx,L*.2);planks(c,cx-L*.2,-Wd*.42,L*.42,Wd*.84,'#9a6a3c',3,'x');rr(c,cx-L*.22,-Wd*.47,L*.46,Wd*.94,6);c.save();c.clip();for(let i=0;i<6;i++){c.fillStyle=i%2?col:'#fff6ea';c.fillRect(cx-L*.22+i*L*.077,-Wd*.5,L*.077,Wd)}c.restore();stroke(c,1.1);fillE(c,cx,0,Wd*.13,Wd*.13,'#e8c35a')});
P.tow=cart('ox',1,(c,h,cx)=>{const{L,Wd}=h;planks(c,cx-L*.2,-Wd*.36,L*.38,Wd*.72,'#7a5232',3,'y');c.strokeStyle='#c9a46a';c.lineWidth=1.6;circ(c,cx-L*.26,0,3.4);c.stroke();c.beginPath();c.moveTo(cx-L*.2,0);c.lineTo(cx-L*.24,0);c.stroke()});
P.garbage=cart('ox',1,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx,L*.2);planks(c,cx-L*.24,-Wd*.44,L*.48,Wd*.88,col,4,'x');fillE(c,cx,0,L*.18,Wd*.32,'#5a4a2a');for(let i=0;i<5;i++)fillE(c,cx-L*.12+i*L*.06,((i*7)%5-2)*Wd*.06,2.4,1.8,'#7a6a3a')});
P.sweeper=cart('donkey',1,(c,h,cx)=>{const{L,Wd,col,f}=h;wheels(c,h,cx+L*.04,L*.16);planks(c,cx-L*.14,-Wd*.4,L*.32,Wd*.8,col,3,'x');rr(c,cx-L*.26,-Wd*.48,L*.1,Wd*.96,3);c.fillStyle='#c9a24a';c.fill();stroke(c,1);c.strokeStyle='#7a5a24';c.lineWidth=.7;for(let i=0;i<8;i++){const y=-Wd*.44+i*Wd*.12+(f%2)*1.5;c.beginPath();c.moveTo(cx-L*.26,y);c.lineTo(cx-L*.17,y);c.stroke()}});
P.mixer=cart('ox',1,(c,h,cx)=>{const{L,Wd}=h;wheels(c,h,cx,L*.2);planks(c,cx-L*.24,-Wd*.44,L*.48,Wd*.88,'#7a5232',4,'x');for(let i=0;i<4;i++){rr(c,cx-L*.2+(i%2)*L*.2,(i<2?-1:1)*Wd*.2-Wd*.15,L*.16,Wd*.3,1.5);c.fillStyle=['#a9a297','#bdb6aa','#9a9387','#b2ab9f'][i];c.fill();stroke(c,.8)}});
P.dump=cart('horse',1,(c,h,cx)=>{const{L,Wd}=h;wheels(c,h,cx,L*.2);planks(c,cx-L*.24,-Wd*.46,L*.48,Wd*.92,'#8a5d34',4,'x');ell(c,cx,0,L*.22,Wd*.42);c.fillStyle=shadeFill(c,cx,0,L*.22,'#e0bf5a');c.fill();stroke(c,1,'#8a6a20');c.strokeStyle='rgba(140,100,30,.6)';c.lineWidth=.7;for(let i=0;i<14;i++){const a=i*2.4,r=(i%5)/5*L*.18;c.beginPath();c.moveTo(cx+Math.cos(a)*r,Math.sin(a)*r*.6);c.lineTo(cx+Math.cos(a)*r+4,Math.sin(a)*r*.6+1);c.stroke()}});
P.tractor=cart('ox',1,(c,h,cx)=>{const{L,Wd}=h;wheels(c,h,cx-L*.06,L*.14);wheels(c,h,cx+L*.12,L*.14);rr(c,cx-L*.26,-Wd*.44,L*.48,Wd*.88,4);c.fillStyle=shadeFill(c,cx,0,L*.25,'#6a4a2a');c.fill();stroke(c,1.2);c.strokeStyle='#4a3018';for(let i=1;i<5;i++){c.beginPath();c.moveTo(cx-L*.26+i*L*.096,-Wd*.44);c.lineTo(cx-L*.26+i*L*.096,Wd*.44);c.stroke()}
  rr(c,cx-L*.3,-Wd*.1,L*.66,Wd*.2,3);c.fillStyle='#8a6038';c.fill();stroke(c,1);rr(c,cx+L*.3,-Wd*.16,L*.07,Wd*.32,2);c.fillStyle='#6b7078';c.fill();stroke(c,1)});
P.sled=cart('reindeer',2,(c,h,cx)=>{const{L,Wd,col}=h;c.strokeStyle='#5a3a1e';c.lineWidth=2;for(const s of[-1,1]){c.beginPath();c.moveTo(cx-L*.3,s*Wd*.44);c.lineTo(cx+L*.16,s*Wd*.44);c.quadraticCurveTo(cx+L*.24,s*Wd*.44,cx+L*.24,s*Wd*.3);c.stroke()}
  planks(c,cx-L*.28,-Wd*.38,L*.42,Wd*.76,col,3,'x');fillE(c,cx-L*.12,0,L*.09,Wd*.24,'#efe6d2');fillE(c,cx+L*.02,0,L*.05,Wd*.2,'#c83a3a')});
P.kart=cart('goat',1,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx,L*.24,3);planks(c,cx-L*.2,-Wd*.4,L*.4,Wd*.8,col,3,'x')});
/* the ox train: cab of two oxen + a small front cart, trailer = the long freight wagon behind */
P.hauler=cart('ox',2,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx,L*.18);planks(c,cx-L*.22,-Wd*.44,L*.4,Wd*.88,col,3,'x');fillE(c,cx-L*.02,0,L*.06,Wd*.2,'#3a2414')});
P.trailer=(c,h)=>{const{L,Wd,col,f}=h;for(const x of[-L*.3,L*.25])for(const s of[-1,1])wheel(c,x,s*(Wd/2-1.2),L*.1,3.2,f);planks(c,-L/2+2,-Wd*.45,L-4,Wd*.9,'#7a5232',6,'x');canvasTop(c,-L/2+4,-Wd*.42,L-8,Wd*.84,col,8);c.strokeStyle='#3a2414';c.lineWidth=1.4;c.beginPath();c.moveTo(L/2-2,0);c.lineTo(L/2+4,0);c.stroke()};
/* siege + watch engines */
P.tank=(c,h)=>{const{L,Wd,f}=h;for(const x of[-L*.28,0,L*.28])for(const s of[-1,1])wheel(c,x,s*(Wd/2-2),L*.15,4,f);
  c.beginPath();c.moveTo(L*.48,0);c.quadraticCurveTo(L*.42,-Wd*.46,0,-Wd*.47);c.quadraticCurveTo(-L*.5,-Wd*.46,-L*.5,0);c.quadraticCurveTo(-L*.5,Wd*.46,0,Wd*.47);c.quadraticCurveTo(L*.42,Wd*.46,L*.48,0);c.closePath();
  c.fillStyle=shadeFill(c,0,0,L*.45,'#6b5a3e');c.fill();stroke(c,1.4);c.save();c.clip();c.strokeStyle='rgba(30,24,14,.55)';c.lineWidth=1.2;for(let y=-Wd;y<Wd;y+=7)for(let x=-L/2;x<L/2;x+=9){c.beginPath();c.moveTo(x+(y/7%2?4.5:0),y);c.lineTo(x+4.5+(y/7%2?4.5:0),y+3.5);c.stroke()}c.restore();
  fillE(c,0,0,Wd*.2,Wd*.2,'#8a8f96');stroke(c,1);fillE(c,-2,-2,Wd*.08,Wd*.08,'#b8bec6')};
P.bulldog=cart('horse',2,(c,h,cx)=>{const{L,Wd,col}=h;wheels(c,h,cx-L*.1,L*.14);wheels(c,h,cx+L*.14,L*.14);rr(c,cx-L*.28,-Wd*.44,L*.52,Wd*.88,4);c.fillStyle=shadeFill(c,cx,0,L*.26,col);c.fill();stroke(c,1.2);rr(c,cx-L*.34,-Wd*.12,L*.76,Wd*.24,4);c.fillStyle='#7a5232';c.fill();stroke(c,1);fillE(c,cx+L*.42,0,Wd*.16,Wd*.16,'#6b7078');stroke(c,1);c.fillStyle='#e8c35a';c.fillRect(cx-L*.27,-Wd*.44,L*.5,1.5)});
P.siege=(c,h)=>{const{L,Wd,f,col}=h;for(const x of[-L*.25,L*.25])for(const s of[-1,1])wheel(c,x,s*(Wd/2-2),L*.16,4.4,f);planks(c,-L*.44,-Wd*.42,L*.88,Wd*.84,'#6a4426',5,'x');
  c.fillStyle='#4a2e18';c.fillRect(-L*.1,-Wd*.38,6,Wd*.76);rr(c,-L*.06,-3,L*.42,6,2);c.fillStyle='#8a6038';c.fill();stroke(c,1);circ(c,L*.38,0,6);c.fillStyle='#5a3a1e';c.fill();stroke(c,1);fillE(c,L*.38,0,3.5,3.5,'#8a6a4a');c.fillStyle=col;c.fillRect(-L*.42,-Wd*.42,4,Wd*.84)};
/* boats */
function hull(c,L,Wd,col,deck){c.beginPath();c.moveTo(L/2,0);c.quadraticCurveTo(L*.28,-Wd/2,-L*.3,-Wd/2+1);c.quadraticCurveTo(-L/2,-Wd*.42,-L/2,0);c.quadraticCurveTo(-L/2,Wd*.42,-L*.3,Wd/2-1);c.quadraticCurveTo(L*.28,Wd/2,L/2,0);c.closePath();
  c.fillStyle=shadeFill(c,0,0,L*.4,col);c.fill();stroke(c,1.3);if(deck){c.save();c.clip();c.strokeStyle='rgba(50,28,12,.35)';c.lineWidth=.8;for(let y=-Wd/2;y<Wd/2;y+=3.2){c.beginPath();c.moveTo(-L/2,y);c.lineTo(L/2,y);c.stroke()}c.restore()}}
const oars=(c,L,Wd,f,n)=>{const a=[.5,.15,-.35,.15][f%4];c.strokeStyle='#c9a46a';c.lineWidth=1.6;for(let i=0;i<(n||1);i++){const x=-L*.05-i*L*.18;for(const s of[-1,1]){c.beginPath();c.moveTo(x,s*Wd*.3);c.lineTo(x-Math.sin(a)*Wd*.9,s*Wd*(.3+Math.cos(a)*.75));c.stroke();fillE(c,x-Math.sin(a)*Wd*.9,s*Wd*(.3+Math.cos(a)*.75),2.4,1.2,'#a07a44',a)}}};
P.boat=(c,h)=>{const{L,Wd,f,col}=h;oars(c,L,Wd,f,1);hull(c,L,Wd,'#9a6a3a',1);ell(c,0,0,L*.38,Wd*.32);c.fillStyle='#6a4426';c.fill();for(const x of[-L*.2,L*.08])c.fillStyle='#b88a52',c.fillRect(x,-Wd*.3,3,Wd*.6);c.fillStyle=col;c.fillRect(-L*.48,-1.2,L*.25,2.4)};
P.jetski=(c,h)=>{const{L,Wd,f,col}=h;const a=[.6,0,-.6,0][f%4];c.strokeStyle='#c9a46a';c.lineWidth=1.6;c.beginPath();c.moveTo(-Math.sin(a)*6,-Wd*.9);c.lineTo(Math.sin(a)*6,Wd*.9);c.stroke();fillE(c,-Math.sin(a)*6,-Wd*.9,2,3.2,'#a07a44');fillE(c,Math.sin(a)*6,Wd*.9,2,3.2,'#a07a44');
  c.beginPath();c.moveTo(L/2,0);c.quadraticCurveTo(0,-Wd*.6,-L/2,0);c.quadraticCurveTo(0,Wd*.6,L/2,0);c.fillStyle=shadeFill(c,0,0,L*.4,col);c.fill();stroke(c,1.2);fillE(c,0,0,L*.3,Wd*.2,'#5a3a1e')};
P.polboat=(c,h)=>{const{L,Wd,f,col}=h;oars(c,L,Wd,f,2);hull(c,L,Wd,'#5a6a7a',1);c.fillStyle=col;c.fillRect(-L*.35,-Wd*.3,L*.6,Wd*.6);c.fillStyle='#e8c35a';c.fillRect(-L*.35,-1.5,L*.6,3);fillE(c,L*.32,0,3,3,'#ffd57a')};
P.trawler=(c,h)=>{const{L,Wd,col}=h;hull(c,L,Wd,'#7a5232',1);c.fillStyle='#4a3018';circ(c,0,0,3);c.fill();c.save();c.translate(0,0);c.beginPath();c.moveTo(-3,-Wd*.85);c.quadraticCurveTo(7,0,-3,Wd*.85);c.lineTo(-6,Wd*.85);c.quadraticCurveTo(3,0,-6,-Wd*.85);c.closePath();c.fillStyle='#efe4c8';c.fill();stroke(c,1);c.fillStyle=col;c.fillRect(-5.5,-Wd*.2,3,Wd*.4);c.restore();c.strokeStyle='#d8cdb8';c.lineWidth=.7;c.beginPath();c.moveTo(-L*.4,0);c.lineTo(-L*.6,-Wd*.4);c.moveTo(-L*.4,0);c.lineTo(-L*.6,Wd*.4);c.stroke()};
/* Stage 3: the island ferry (benches, a cabin, a pennant) and the sea barge (crates under a canvas) */
P.ferry=(c,h)=>{const{L,Wd,col}=h;hull(c,L,Wd,'#7a5232',1);rr(c,-L*.36,-Wd*.32,L*.62,Wd*.64,3);c.fillStyle='#c9a46a';c.fill();stroke(c,1);c.fillStyle='#6a4426';for(let i=0;i<4;i++)c.fillRect(-L*.32+i*L*.15,-Wd*.27,L*.04,Wd*.54);rr(c,L*.08,-Wd*.22,L*.16,Wd*.44,2);c.fillStyle=col;c.fill();stroke(c,1);c.fillStyle='#f2ead6';c.beginPath();c.moveTo(-L*.44,0);c.lineTo(-L*.56,-Wd*.12);c.lineTo(-L*.56,Wd*.12);c.closePath();c.fill()};
P.barge=(c,h)=>{const{L,Wd,col}=h;rr(c,-L/2,-Wd/2,L,Wd,Wd*.35);c.fillStyle=shadeFill(c,0,0,L*.4,'#6a4426');c.fill();stroke(c,1.3);const cr=['#b8945a','#8a5d34','#c9a46a',col];for(let i=0;i<5;i++){rr(c,-L*.4+i*L*.16,-Wd*.32,L*.13,Wd*.64,2);c.fillStyle=cr[i%4];c.fill();stroke(c,.8)}canvasTop(c,-L*.1,-Wd*.3,L*.3,Wd*.6,'#e8dcc0',3)};
P.yacht=(c,h)=>{const{L,Wd,col}=h;hull(c,L,Wd,'#6a4426',1);rr(c,-L*.46,-Wd*.38,L*.2,Wd*.76,3);c.fillStyle='#8a5d34';c.fill();stroke(c,1);for(const x of[L*.15,-L*.1]){c.beginPath();c.moveTo(x-2,-Wd*.9);c.quadraticCurveTo(x+9,0,x-2,Wd*.9);c.lineTo(x-5,Wd*.9);c.quadraticCurveTo(x+5,0,x-5,-Wd*.9);c.closePath();c.fillStyle='#f2ead6';c.fill();stroke(c,1);c.fillStyle=col;circ(c,x+1,0,Wd*.14);c.fill()}};
P.hover=(c,h)=>{const{L,Wd,col}=h;hull(c,L,Wd,'#f4f1ea',0);c.fillStyle='#ffffff';for(const s of[-1,1])fillE(c,-L*.08,s*Wd*.3,L*.28,Wd*.2,'#f8f6f0',s*.2);c.strokeStyle='#cfc8b8';c.lineWidth=.6;for(const s of[-1,1])for(let i=0;i<4;i++){c.beginPath();c.moveTo(-L*.3+i*L*.09,s*Wd*.18);c.lineTo(-L*.36+i*L*.09,s*Wd*.42);c.stroke()}
  c.strokeStyle='#f4f1ea';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(L*.2,0);c.quadraticCurveTo(L*.42,-Wd*.15,L*.36,-Wd*.02);c.stroke();c.lineWidth=1;c.strokeStyle=OUT;c.stroke();c.lineCap='butt';fillE(c,L*.4,-Wd*.02,3,2.4,'#f4f1ea');fillE(c,L*.46,-Wd*.02,2.6,1.4,'#e8902a');fillE(c,-L*.05,0,L*.12,Wd*.12,col)};
/* flyers: 6 wing frames */
const FLAP=[1,.86,.62,.42,.62,.86];
function wings(c,L,Wd,f,col,kind){const k=FLAP[f%6],span=Wd/2*k;for(const s of[-1,1]){c.beginPath();
  if(kind==='bat'){c.moveTo(L*.1,s*2);c.quadraticCurveTo(L*.2,s*span*.7,L*.02,s*span);c.lineTo(-L*.08,s*span*.72);c.lineTo(-L*.12,s*span*.92);c.lineTo(-L*.2,s*span*.62);c.lineTo(-L*.26,s*span*.76);c.quadraticCurveTo(-L*.2,s*span*.3,-L*.1,s*2)}
  else{c.moveTo(L*.12,s*2);c.quadraticCurveTo(L*.12,s*span*.8,-L*.02,s*span);c.quadraticCurveTo(-L*.2,s*span*.9,-L*.24,s*span*.5);c.quadraticCurveTo(-L*.18,s*span*.2,-L*.08,s*2)}
  c.closePath();const g=c.createLinearGradient(0,0,0,s*span);g.addColorStop(0,shade(col,.85));g.addColorStop(1,shade(col,1.25));c.fillStyle=g;c.fill();stroke(c,1.1);
  c.strokeStyle=kind==='bat'?shade(col,.55):'rgba(60,36,16,.5)';c.lineWidth=.8;for(let i=1;i<5;i++){c.beginPath();c.moveTo(L*.02,s*2);c.lineTo(L*.02-i*L*.06,s*span*(.98-i*.08));c.stroke()}}}
P.heli=(c,h)=>{const{L,Wd,f,col}=h;wings(c,L,Wd,f,'#8a6a42');c.strokeStyle='#a07a44';c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(-L*.2,0);c.quadraticCurveTo(-L*.38,(f%2?3:-3),-L*.44,0);c.stroke();c.lineCap='butt';fillE(c,-L*.46,0,3,2.4,'#5a3a1e');
  ell(c,-L*.06,0,L*.2,Wd*.12);c.fillStyle=shadeFill(c,-L*.06,0,L*.2,'#c8a060');c.fill();stroke(c,1.1);ell(c,L*.17,0,L*.1,Wd*.1);c.fillStyle=shadeFill(c,L*.17,0,L*.1,'#f2eee6');c.fill();stroke(c,1);c.fillStyle='#e8b23a';c.beginPath();c.moveTo(L*.26,-2.4);c.lineTo(L*.34,0);c.lineTo(L*.26,2.4);c.closePath();c.fill();stroke(c,.7);c.fillStyle='#120c08';circ(c,L*.2,-2.4,1);c.fill();circ(c,L*.2,2.4,1);c.fill();
  c.fillStyle=col;c.fillRect(-L*.1,-Wd*.06,L*.12,Wd*.12)};
P.drone=(c,h0)=>{c.scale(1.35,1.35);const h=Object.assign({},h0);const{L,Wd,f}=h;wings(c,L,Wd,f,'#8a6a46');ell(c,0,0,L*.28,Wd*.22);c.fillStyle=shadeFill(c,0,0,L*.28,'#9a7a52');c.fill();stroke(c,1);fillE(c,L*.12,0,L*.16,Wd*.18,'#b89a70');for(const s of[-1,1]){fillE(c,L*.16,s*Wd*.08,3,3,'#f0d36a');fillE(c,L*.17,s*Wd*.08,1.3,1.3,'#120c08')}rr(c,-L*.12,-3,8,6,1);c.fillStyle='#c9a46a';c.fill();stroke(c,.7)};
P.plane=(c,h)=>{const{L,Wd,f,col}=h;wings(c,L,Wd,f,'#4f8a46','bat');c.strokeStyle='#3d6e36';c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(-L*.15,0);c.quadraticCurveTo(-L*.35,(f%3-1)*4,-L*.5,0);c.stroke();c.lineCap='butt';ell(c,0,0,L*.2,Wd*.08);c.fillStyle=shadeFill(c,0,0,L*.2,'#5ea052');c.fill();stroke(c,1);ell(c,L*.26,0,L*.1,Wd*.06);c.fillStyle='#5ea052';c.fill();stroke(c,1);for(const s of[-1,1]){c.fillStyle='#e8d6a0';c.beginPath();c.moveTo(L*.22,s*3);c.lineTo(L*.16,s*7);c.lineTo(L*.24,s*4);c.fill()}fillE(c,L*.28,-2,1,1,'#f0d36a');fillE(c,L*.28,2,1,1,'#f0d36a');c.fillStyle=col;c.fillRect(-L*.06,-2,L*.1,4)};
P.jetpack=(c,h)=>{const{L,Wd}=h;c.strokeStyle='#7a5232';c.lineWidth=2.4;c.beginPath();c.moveTo(-L*.45,0);c.lineTo(L*.5,0);c.stroke();c.fillStyle='#c9a24a';c.beginPath();c.moveTo(-L*.3,0);c.lineTo(-L*.62,-Wd*.3);c.lineTo(-L*.66,0);c.lineTo(-L*.62,Wd*.3);c.closePath();c.fill();stroke(c,1);c.strokeStyle='#7a5a24';c.lineWidth=.6;for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(-L*.33,0);c.lineTo(-L*.64,i*Wd*.12);c.stroke()}c.fillStyle='#8a5d34';c.fillRect(-L*.32,-2.2,3,4.4)};
/* props for smash quests (they sit still; you smash them) */
P.barricade=(c,h)=>{const{L,Wd}=h;for(let i=0;i<5;i++){const y=-Wd*.4+i*Wd*.2;rr(c,-L*.48,y-2.4,L*.96,4.8,2.4);c.fillStyle=shadeFill(c,0,y,L*.4,'#8a5d34');c.fill();stroke(c,.9)}c.fillStyle='#d8d0c0';for(let i=0;i<6;i++){c.beginPath();c.moveTo(-L*.4+i*L*.16,-Wd*.5);c.lineTo(-L*.36+i*L*.16,-Wd*.72);c.lineTo(-L*.32+i*L*.16,-Wd*.5);c.fill()}};
P.obelisk=(c,h)=>{const{L,Wd,f}=h;c.beginPath();c.moveTo(L*.5,0);c.lineTo(0,-Wd*.5);c.lineTo(-L*.5,0);c.lineTo(0,Wd*.5);c.closePath();c.fillStyle=shadeFill(c,0,0,L*.45,'#3d3a48');c.fill();stroke(c,1.3);c.fillStyle=['#b38cff','#d0b4ff','#9f7aee','#c6a8ff'][f%4];c.font='bold 9px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillText('ᛟ',0,0);c.textBaseline='alphabetic'};
P.altar=(c,h)=>{const{L,Wd}=h;rr(c,-L*.48,-Wd*.45,L*.96,Wd*.9,3);c.fillStyle=shadeFill(c,0,0,L*.45,'#7a7468');c.fill();stroke(c,1.2);c.fillStyle='#8a2a3a';c.beginPath();c.arc(0,0,Wd*.26,0,TAU);c.fill();c.fillStyle='#7a7468';c.beginPath();c.arc(Wd*.1,-Wd*.06,Wd*.22,0,TAU);c.fill();for(const s of[-1,1])fillE(c,s*L*.32,s*Wd*.2,2.4,2.4,'#ffcf6a')};
P.tent=(c,h)=>{const{L,Wd,col}=h;c.beginPath();c.moveTo(0,-Wd*.5);c.lineTo(L*.5,0);c.lineTo(0,Wd*.5);c.lineTo(-L*.5,0);c.closePath();c.fillStyle=shadeFill(c,0,0,L*.45,'#9a7a52');c.fill();stroke(c,1.2);c.strokeStyle='rgba(60,36,16,.5)';c.beginPath();c.moveTo(-L*.5,0);c.lineTo(L*.5,0);c.moveTo(0,-Wd*.5);c.lineTo(0,Wd*.5);c.stroke();c.fillStyle=col;c.fillRect(-1,-Wd*.6,2,Wd*.2);c.fillRect(1,-Wd*.6,7,5)};
P.catapult=(c,h)=>{const{L,Wd,f}=h;for(const s of[-1,1])wheel(c,0,s*(Wd/2-2),L*.3,4,f);planks(c,-L*.42,-Wd*.34,L*.84,Wd*.68,'#5a3a1e',4,'x');rr(c,-L*.3,-2.5,L*.66,5,2);c.fillStyle='#7a5232';c.fill();stroke(c,1);circ(c,L*.34,0,5);c.fillStyle='#3a2a1a';c.fill();fillE(c,L*.34,0,3,3,'#8a8f96')};
const PROPS={barricade:1,obelisk:1,altar:1,tent:1,catapult:1};
TC.PROPS=PROPS;
/* dragon: big sprite, drawn by its own painter (wings by frame) */
P.dragon=(c,h)=>{const{L,Wd,f,col}=h,k=FLAP[f%6];const belly=h.belly||shade(col,1.45);
  /* wings */for(const s of[-1,1]){const span=Wd/2*k;c.beginPath();c.moveTo(L*.08,s*L*.05);c.lineTo(L*.02,s*span);c.quadraticCurveTo(-L*.08,s*span*.86,-L*.12,s*span*.98);c.quadraticCurveTo(-L*.18,s*span*.7,-L*.24,s*span*.84);c.quadraticCurveTo(-L*.26,s*span*.5,-L*.32,s*span*.6);c.quadraticCurveTo(-L*.22,s*L*.12,-L*.12,s*L*.06);c.closePath();
    const g=c.createLinearGradient(0,0,0,s*span);g.addColorStop(0,shade(col,.7));g.addColorStop(1,shade(col,1.25));c.fillStyle=g;c.fill();stroke(c,1.6);c.strokeStyle=shade(col,.45);c.lineWidth=1.4;
    for(const[ex,ey]of[[.02,1],[-.12,.98],[-.24,.84],[-.32,.6]]){c.beginPath();c.moveTo(L*.06,s*L*.05);c.lineTo(L*ex,s*span*ey);c.stroke()}}
  /* tail */c.lineCap='round';c.strokeStyle=shade(col,.8);c.lineWidth=L*.07;const tw=[1,.5,-.5,-1,-.5,.5][f%6]*L*.05;c.beginPath();c.moveTo(-L*.15,0);c.quadraticCurveTo(-L*.32,tw,-L*.48,-tw*.6);c.stroke();c.strokeStyle=belly;c.lineWidth=L*.025;c.stroke();c.lineCap='butt';
  c.fillStyle=shade(col,.6);c.beginPath();c.moveTo(-L*.47,-tw*.6-L*.04);c.lineTo(-L*.56,-tw*.6);c.lineTo(-L*.47,-tw*.6+L*.04);c.closePath();c.fill();
  /* body */ell(c,0,0,L*.2,L*.1);c.fillStyle=shadeFill(c,0,0,L*.2,col);c.fill();stroke(c,1.6);c.fillStyle=shade(col,.55);for(let i=0;i<6;i++){c.beginPath();c.moveTo(-L*.16+i*L*.06,-L*.012);c.lineTo(-L*.13+i*L*.06,0);c.lineTo(-L*.16+i*L*.06,L*.012);c.fill()}
  /* legs */for(const[x,s]of[[L*.1,-1],[L*.1,1],[-L*.1,-1],[-L*.1,1]]){fillE(c,x,s*L*.1,L*.04,L*.025,shade(col,.75));stroke(c,1)}
  /* neck + head */c.strokeStyle=col;c.lineWidth=L*.07;c.lineCap='round';c.beginPath();c.moveTo(L*.15,0);c.quadraticCurveTo(L*.26,[0,1,0,-1,0,1][f%6]*L*.02,L*.34,0);c.stroke();c.lineCap='butt';
  ell(c,L*.38,0,L*.075,L*.05);c.fillStyle=shadeFill(c,L*.38,0,L*.07,col);c.fill();stroke(c,1.4);ell(c,L*.45,0,L*.045,L*.032);c.fillStyle=shade(col,.85);c.fill();stroke(c,1.1);
  for(const s of[-1,1]){c.fillStyle=h.horn||'#efe2c0';c.beginPath();c.moveTo(L*.36,s*L*.03);c.lineTo(L*.27,s*L*.075);c.lineTo(L*.34,s*L*.045);c.closePath();c.fill();stroke(c,.8);fillE(c,L*.4,s*L*.028,L*.012,L*.008,'#ffd34a');fillE(c,L*.475,s*L*.014,L*.006,L*.005,'#2a1408')}};

/* the full spec: what each key is called + how it is drawn */
TC.MED={painters:P,COATS};
/* ---------------- sprite cache with frames ---------------- */
const VS=TC.VS,FR=t=>{const V=VT[t];return V&&(V.air||t==='dragon')?6:4};
const sprite=(t,col,f)=>{const k=t+col+'#'+f;let s=VS.get(k);if(s)return s;const V=VT[t],big=V.air||t==='dragon',P0=t==='dragon'?24:big?8:10;
  const cv=document.createElement('canvas'),sc=t==='dragon'?1.4:2;cv.width=Math.ceil((V.len+P0*2)*sc);cv.height=Math.ceil((Math.max(V.wid,V.len*.45)+P0*2)*sc);const c=cv.getContext('2d');c.scale(sc,sc);c.translate(V.len/2+P0,cv.height/sc/2);c.lineJoin='round';
  const DR=t==='dragon'&&window.NA_DATA?Object.values(window.NA_DATA.DRAGONS).find(d=>d.col===col):null;const fn=P[t]||P.car;try{fn(c,{V,L:V.len,Wd:V.wid,f,col,belly:DR&&DR.belly,horn:DR&&DR.horn})}catch(e){(TC.artErrors=TC.artErrors||[]).push(t+": "+e.message)}const sh=document.createElement('canvas');sh.width=cv.width;sh.height=cv.height;const x2=sh.getContext('2d');x2.drawImage(cv,0,0);x2.globalCompositeOperation='source-in';x2.fillStyle='#000';x2.fillRect(0,0,sh.width,sh.height);s={cv,sh,P:P0,sc,h:cv.height/sc};VS.set(k,s);return s};
TC.vehSprite=(t,col)=>sprite(t,col,0);
/* riders, live on top of the sprite */
const RIDER={police:'watch',helper:'captain',jeep:'cav',swat:'knight',bulldog:'knight',siege:'knight',polboat:'watch'};
const SEAT={ferry:.12,barge:.3,camel:.04,reindeer:.02,mule:.02,sled:-.08,car:.02,sports:.02,muscle:.02,super:.02,gold:.02,police:.02,helper:.02,jeep:.02,moto:.02,scooter:.02,monster:-.04,
  van:-.02,pickup:0,truck:-.02,bus:.1,taxi:.12,limo:.14,armored:.1,swat:.1,ambulance:.04,fire:.1,ice:.04,tow:-.04,garbage:.02,sweeper:.02,mixer:.02,dump:.02,tractor:0,kart:0,hauler:.04,bulldog:.1,siege:-.3,tank:0,
  boat:-.18,jetski:-.05,polboat:-.12,trawler:-.3,yacht:-.32,hover:-.12,heli:-.04,drone:-.06,plane:-.04,jetpack:0};
function drawRider(c,v,L,time){const role=RIDER[v.t]||(v.ai==='player'?'hero':'folk'),seat=SEAT[v.t];if(seat==null)return;const x=L*seat,sc=VT[v.t].wid<12?.8:1;c.save();c.translate(x,0);c.scale(sc,sc);
  const G=window.G,P0=G&&G.P&&G.P.find(p=>p.veh===v),tunic=P0?(P0.jacket||'#2f4f7a'):role==='watch'?'#2f4a8a':role==='knight'||role==='cav'?'#9aa2ad':role==='captain'?'#7a2a2a':['#6a4a8a','#3f6a3a','#8a5a2a','#2f5a7a','#7a3a2a'][(v.id|0)%5];
  fillE(c,-1,0,4,5.8,'rgba(0,0,0,.22)');ell(c,0,0,3.7,5.4);c.fillStyle=shadeFill(c,0,0,5,tunic);c.fill();stroke(c,.9);
  if(P0||role==='captain'){c.fillStyle=P0?'#7a1f24':'#2a2a2a';c.beginPath();c.moveTo(-1,-5.6);c.quadraticCurveTo(-9,-5,-9,0);c.quadraticCurveTo(-9,5,-1,5.6);c.closePath();c.fill();stroke(c,.7)}
  c.strokeStyle=tunic;c.lineWidth=2.2;c.lineCap='round';c.beginPath();c.moveTo(1,-4.6);c.lineTo(5,-2);c.moveTo(1,4.6);c.lineTo(5,2);c.stroke();c.lineCap='butt';fillE(c,5.4,-1.8,1.2,1.2,'#d9a37a');fillE(c,5.4,1.8,1.2,1.2,'#d9a37a');
  const hc=role==='watch'?'#9aa2ad':role==='knight'||role==='cav'?'#c7ccd4':P0?(P0.cap||'#3a2414'):['#2b1d14','#5a3a20','#a0522d','#d8b45a'][(v.id|0)%4];fillE(c,.6,0,3.3,3.3,hc);stroke(c,.8);
  if(role==='knight'||role==='cav'){c.fillStyle=role==='cav'?'#c83a3a':'#e8c35a';fillE(c,-1.6,0,2.2,1,c.fillStyle)}if(role==='watch'){c.fillStyle='#e8c35a';c.fillRect(-.4,-3.3,1,6.6)}
  c.restore()}
/* legs move with speed: 4 gait frames; flyers flap */
TC.drawVeh=(c,v,time,o)=>{const V=VT[v.t];if(!V)return;o=o||{};const z=v.z||0,air=V.air?1:0,dragon=v.t==='dragon',sp=Math.abs(v.spd||0)+Math.hypot(v.vx||0,v.vy||0)*.3;
  let f=0;if(air||dragon)f=Math.floor(time*(dragon?7:10)+(v.id||0)*.7)%6;else if(sp>6&&!v.wreck&&!(v.hp<=0)){f=Math.floor(time*(2.5+sp/28)+(v.id||0)*.37)%4}
  const s=sprite(v.t,v.col,f);c.save();c.translate(v.x,v.y);
  /* shadow: the sprite's own silhouette, offset by height */const so=dragon?70:air?26:2.5+z*30;c.save();c.translate(so,so*1.3);c.rotate(v.ang);c.globalAlpha=air||dragon?.22:.32;c.drawImage(s.sh,-(V.len/2+s.P),-s.h/2,V.len+s.P*2,s.h);c.restore();
  if(air||dragon)c.translate(-6,-8);const sc=1+z*.55+(air?.08:0);c.scale(sc,sc);c.rotate(v.ang);
  if(!air&&!dragon&&!V.water&&sp>12&&!v.wreck&&!(v.hp<=0)){/* gait: a walk barely rocks, a trot bobs, a gallop surges forward; the body leans into turns */
    const ph=time*(5+sp/16)+(v.id||0),amp=sp<70?.35:sp<150?.8:1.4,ln=v.lean||0;c.rotate(ln*.14);c.translate(Math.sin(ph)*amp,ln*1.6);const k=1+Math.abs(Math.sin(ph))*.022*amp;c.scale(k,1+(k-1)*.5)}
  if(v.wheelie){c.translate(-3,0);c.scale(.92,1)}
  if(v.wreck||v.hp<=0&&!air&&!dragon){c.rotate(.25);c.globalAlpha=.9}
  c.drawImage(s.cv,-(V.len/2+s.P),-s.h/2,V.len+s.P*2,s.h);
  if(!v.wreck&&!(v.hp<=0)&&v.ai!=='park'&&v.ai!=='trailer'&&!TC.PROPS[v.t]&&!dragon&&v.t!=='trailer'&&!(V.air&&v.ai==='heli'&&false))drawRider(c,v,V.len,time);
  else if(v.t==='jetpack'&&!v.wreck&&v.ai!=='park')drawRider(c,v,V.len,time);
  if(V.siren&&(o.siren||v.t==='helper')){const on=(time*5|0)%2;c.fillStyle=on?'#ffcf6a':'#fff3c4';circ(c,0,0,2.6);c.fill();c.globalAlpha=.3;c.fillStyle='#ffcf6a';circ(c,0,0,V.wid*.9*(on?1:.8));c.fill();c.globalAlpha=1}
  if(o.night&&!V.water&&!air&&!TC.PROPS[v.t]){c.globalCompositeOperation='lighter';const g=c.createRadialGradient(V.len/2+6,0,1,V.len/2+6,0,30);g.addColorStop(0,'rgba(255,210,120,.45)');g.addColorStop(1,'rgba(255,210,120,0)');c.fillStyle=g;circ(c,V.len/2+6,0,30);c.fill();c.globalCompositeOperation='source-over'}
  c.restore()};

/* ---------------- people ---------------- */
const HATS={none:0};
/* top-down person: shoulders, arms swinging, legs stepping, head with hair or a hat/helmet. o.role picks the outfit */
function person(c,x,y,ang,step,o){o=o||{};const sw=Math.sin(step||0),z=o.z||0,s=(o.sc||1);c.save();c.translate(x,y);c.scale(s,s);
  fillE(c,2+z*.5,3+z*.6,8,6,'rgba(0,0,0,.26)');if(o.ring){c.strokeStyle='rgba(240,192,64,.9)';c.lineWidth=2;ell(c,0,1,13,10);c.stroke()}
  c.translate(0,-z);c.rotate(ang);const tun=o.shirt||'#7a4a2a',sk=o.skin||'#e0b48a';
  /* legs */c.lineCap='round';c.strokeStyle=o.legs||'#3a2a1e';c.lineWidth=3.2;c.beginPath();c.moveTo(-1,-2.6);c.lineTo(-1+sw*5,-2.8);c.moveTo(-1,2.6);c.lineTo(-1-sw*5,2.8);c.stroke();
  fillE(c,-1+sw*5.5,-2.8,1.8,1.5,'#2a1a10');fillE(c,-1-sw*5.5,2.8,1.8,1.5,'#2a1a10');
  /* cape */if(o.cape){c.fillStyle=o.cape;c.beginPath();c.moveTo(1,-5.4);c.quadraticCurveTo(-10-Math.abs(sw)*2,-6,-11,0);c.quadraticCurveTo(-10-Math.abs(sw)*2,6,1,5.4);c.closePath();c.fill();stroke(c,.7)}
  /* arms */c.strokeStyle=tun;c.lineWidth=2.8;c.beginPath();c.moveTo(0,-5);c.lineTo(-sw*4+1,-7.2);c.moveTo(0,5);c.lineTo(sw*4+1,7.2);c.stroke();fillE(c,-sw*4+1.5,-7.4,1.5,1.5,sk);fillE(c,sw*4+1.5,7.4,1.5,1.5,sk);c.lineCap='butt';
  /* body */ell(c,0,0,4,6.2);c.fillStyle=shadeFill(c,0,0,6,tun);c.fill();stroke(c,.9);
  if(o.belt!==false){c.fillStyle='rgba(40,24,12,.7)';c.fillRect(-.6,-5.6,1.2,11.2)}
  if(o.tabard){c.fillStyle=o.tabard;c.fillRect(-2.6,-3.4,5.2,6.8);c.fillStyle='#e8c35a';c.fillRect(-.5,-2.4,1,4.8)}
  /* head */const hr=3.6;fillE(c,1,0,hr,hr,sk);stroke(c,.8);
  const hat=o.hat;if(hat==='helm'){fillE(c,.6,0,hr+.6,hr+.6,'#a9b0ba');stroke(c,.8,'#4a5058');c.fillStyle='#d8dde4';fillE(c,-.4,-1.2,1.4,1.2,'#e4e8ee');if(o.plume){fillE(c,-2.4,0,3,1.2,o.plume)}}
  else if(hat==='hood'){c.fillStyle=o.hood||tun;ell(c,0,0,hr+1.2,hr+1.1);c.fill();stroke(c,.8);fillE(c,2,0,2,2.4,sk)}
  else if(hat==='cap'){fillE(c,.4,0,hr+.4,hr+.4,o.capCol||'#7a2a2a');c.fillStyle='#f0e6c8';c.beginPath();c.moveTo(-1,-hr);c.lineTo(-6,-hr-1.5);c.lineTo(-1.5,-hr+1.5);c.fill()}
  else if(hat==='straw'){fillE(c,.6,0,hr+2.6,hr+2.6,'#d8b86a');stroke(c,.7,'#8a6a2a');fillE(c,.6,0,hr,hr,'#c8a050')}
  else if(hat==='wimple'){fillE(c,.4,0,hr+1,hr+1,'#f2efe8');stroke(c,.7)}
  else if(hat==='witch'){fillE(c,.6,0,hr+2.4,hr+2.4,'#2a2440');fillE(c,.6,0,hr*.9,hr*.9,'#3a3458')}
  else{c.fillStyle=o.hair||'#5a3a20';c.beginPath();c.arc(.4,0,hr+.2,Math.PI*.5,Math.PI*1.5);c.fill()}
  c.restore()}
TC.drawPerson=person;
/* old drawKid callers (critters, the title) get the villager */
TC.drawKid=(c,x,y,ang,step,o)=>person(c,x,y,ang,step,Object.assign({},o,{hat:o&&o.cap?'cap':undefined,capCol:o&&o.cap}));
const VILL_HATS=['none','none','hood','cap','straw','wimple','none'];
TC.villager=(c,q,ang,o)=>{const h=VILL_HATS[(q.vid||(q.vid=1+(Math.random()*997|0)))%VILL_HATS.length];person(c,q.x,q.y-(q.hz||0),ang,q.ph,Object.assign({shirt:q.shirt,hair:q.hair,skin:q.skin,hat:q.slow==='old'&&h==='none'?'hood':h,hood:shade(q.shirt||'#7a4a2a',.7),sc:1.12},o||{}))};

/* ---------------- monsters ---------------- */
/* kind: goblin, kobold, skeleton, wolf, troll, orc, vampire, beast(boar/wolf/bear); v = variant (unit type) */
const MK={goblin:{sc:.95,skin:'#7fa84a'},kobold:{sc:.9,skin:'#b0643a'},skeleton:{sc:1.05,skin:'#ece4cf'},wolf:{sc:1.15,skin:'#7d7468'},troll:{sc:1.6,skin:'#7f95a0'},orc:{sc:1.35,skin:'#5e8a3a'},vampire:{sc:1.08,skin:'#e8e0e8'}};
function monster(c,x,y,ang,step,kind,col,o){o=o||{};const M=MK[kind]||MK.goblin,sc=(o.sc||1)*M.sc*1.3,sw=Math.sin(step||0),sk=M.skin,v=o.v||0;c.save();c.translate(x,y);
  if(kind==='vampire'&&v===2){/* bat swarm */c.rotate(ang);for(let i=0;i<4;i++){const a=step*.6+i*1.7,bx=Math.cos(a)*7,by=Math.sin(a*1.3)*7,fl=Math.sin(step*3+i)*.5+.5;c.save();c.translate(bx,by);fillE(c,3,4,4,2.4,'rgba(0,0,0,.2)');c.fillStyle='#2a2230';c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-3,-4-fl*3,-7,-5*fl-1);c.lineTo(-4,-1);c.quadraticCurveTo(-5,0,-4,1);c.lineTo(-7,5*fl+1);c.quadraticCurveTo(-3,4+fl*3,0,0);c.fill();fillE(c,0,0,2.2,1.8,'#3a3040');fillE(c,1.2,-.7,.5,.5,'#ff8a8a');fillE(c,1.2,.7,.5,.5,'#ff8a8a');c.restore()}c.restore();return}
  c.scale(sc,sc);fillE(c,2,3,9,6.5,'rgba(0,0,0,.28)');c.rotate(ang);
  /* legs */c.lineCap='round';c.strokeStyle=kind==='skeleton'?sk:shade(sk,.7);c.lineWidth=kind==='skeleton'?1.8:kind==='troll'?4:3.2;c.beginPath();c.moveTo(-1,-2.6);c.lineTo(-1+sw*5,-3);c.moveTo(-1,2.6);c.lineTo(-1-sw*5,3);c.stroke();
  /* tail */if(kind==='wolf'||kind==='kobold'){c.strokeStyle=kind==='wolf'?shade(sk,.8):sk;c.lineWidth=kind==='wolf'?3.6:2.4;c.beginPath();c.moveTo(-4,0);c.quadraticCurveTo(-9,sw*3,-12,sw*4);c.stroke()}
  /* cape */if(kind==='vampire'&&v!==0){c.fillStyle='#1c1622';c.beginPath();c.moveTo(1,-6);c.quadraticCurveTo(-12,-7,-12,0);c.quadraticCurveTo(-12,7,1,6);c.closePath();c.fill();c.strokeStyle='#8a2234';c.lineWidth=1;c.stroke()}
  /* arms + weapon */const arm=kind==='skeleton'?sk:kind==='orc'&&v===1?'#8a9098':sk;c.strokeStyle=arm;c.lineWidth=kind==='skeleton'?1.8:kind==='troll'?4.2:2.8;c.beginPath();c.moveTo(0,-5.4);c.lineTo(-sw*3+2,-7.6);c.moveTo(0,5.4);c.lineTo(4,6.4);c.stroke();c.lineCap='butt';
  const wpn=o.wpn||{goblin:'dagger',kobold:'spear',skeleton:'bow',wolf:'claws',troll:'club',orc:'axe',vampire:v===1?'sword':'none'}[kind];
  c.save();c.translate(4.5,6.6);if(wpn==='club'){c.fillStyle='#6a4a2a';rr(c,0,-1.6,11,3.2,1.5);c.fill();stroke(c,.8);fillE(c,10,0,3,2.6,'#5a3a1e')}else if(wpn==='axe'){c.fillStyle='#6a4a2a';c.fillRect(0,-.8,10,1.6);c.fillStyle='#b8bec6';c.beginPath();c.moveTo(8,-.8);c.quadraticCurveTo(10,-5,13,-4);c.lineTo(11,-.8);c.fill();stroke(c,.6)}
  else if(wpn==='spear'){c.strokeStyle='#8a6a3a';c.lineWidth=1.2;c.beginPath();c.moveTo(-4,0);c.lineTo(11,0);c.stroke();c.fillStyle='#c8ccd2';c.beginPath();c.moveTo(11,-1.6);c.lineTo(15,0);c.lineTo(11,1.6);c.fill()}else if(wpn==='bow'){c.strokeStyle='#8a6a3a';c.lineWidth=1.3;c.beginPath();c.arc(2,0,5,-1.2,1.2);c.stroke();c.strokeStyle='#ddd';c.lineWidth=.5;c.beginPath();c.moveTo(2+5*Math.cos(1.2),-5*Math.sin(1.2));c.lineTo(2+5*Math.cos(1.2),5*Math.sin(1.2));c.stroke()}
  else if(wpn==='dagger'||wpn==='sword'){c.fillStyle='#c8ccd2';c.fillRect(0,-.7,wpn==='sword'?10:5,1.4);c.fillStyle='#6a4a2a';c.fillRect(-1,-1.6,1.4,3.2)}c.restore();
  /* body */const tor=kind==='skeleton'?'#d8d0bc':kind==='orc'&&v===1?'#8a9098':col;ell(c,0,0,kind==='troll'?5.2:4.3,kind==='troll'?7.4:6.2);c.fillStyle=kind==='skeleton'?'rgba(0,0,0,0)':shadeFill(c,0,0,6,kind==='wolf'?sk:tor);c.fill();
  if(kind==='skeleton'){c.strokeStyle=sk;c.lineWidth=1.3;for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(-2.5,i*2.1);c.lineTo(2.5,i*2.1);c.stroke()}c.beginPath();c.moveTo(-3,0);c.lineTo(3,0);c.stroke();if(v===1){c.fillStyle=col;c.fillRect(-3,-5.5,2,11)}}
  else{stroke(c,.9);if(kind==='wolf'){c.fillStyle=col;c.fillRect(-3,-5.6,2.4,11.2)}if(kind==='orc'||kind==='troll'){c.fillStyle=kind==='orc'?(v===1?col:'#6a5038'):col;rr(c,-3,-6.6,6,3.4,1.5);c.fill();stroke(c,.7);rr(c,-3,3.2,6,3.4,1.5);c.fill();stroke(c,.7)}
    if(kind==='goblin'||kind==='kobold'){c.fillStyle=shade(col,.8);c.fillRect(-1,-5.2,2,10.4)}if(kind==='vampire'){c.fillStyle=v===0?'#5a5060':'#2a2230';c.fillRect(-2.6,-4,5.2,8);c.fillStyle='#f2eef4';c.fillRect(1.4,-1.6,2.2,3.2);c.fillStyle='#8a2234';c.fillRect(-2.6,-4,1,8)}}
  /* head */const hr=kind==='troll'?4.4:kind==='goblin'||kind==='kobold'?3.4:3.7;
  if(kind==='goblin'){for(const s of[-1,1]){c.fillStyle=sk;c.beginPath();c.moveTo(0,s*2);c.lineTo(-2.4,s*8.5);c.lineTo(2,s*3);c.closePath();c.fill();stroke(c,.7)}}
  if(kind==='wolf'){for(const s of[-1,1]){c.fillStyle=shade(sk,.8);c.beginPath();c.moveTo(-1,s*1.5);c.lineTo(-3,s*4.8);c.lineTo(1,s*3.4);c.fill()}}
  fillE(c,1,0,hr,hr*(kind==='troll'?1.05:1),kind==='wolf'?shade(sk,1.05):sk);stroke(c,.8);
  if(kind==='wolf'||kind==='kobold'){fillE(c,hr+1.6,0,hr*.7,hr*.48,kind==='wolf'?shade(sk,.95):shade(sk,1.1));stroke(c,.7);fillE(c,hr+2.6,0,1,1,'#1a100a')}
  if(kind==='orc'||kind==='troll'){c.fillStyle='#f2ead6';for(const s of[-1,1]){c.beginPath();c.moveTo(hr,s*1.4);c.lineTo(hr+2.6,s*2.6);c.lineTo(hr+.6,s*2.4);c.fill()}if(kind==='orc'&&v===1){c.fillStyle='#8a9098';c.beginPath();c.arc(.6,0,hr+.5,Math.PI*.55,Math.PI*1.45);c.fill();stroke(c,.7)}}
  if(kind==='skeleton'){c.fillStyle='#2a221a';fillE(c,2,-1.3,.9,1,'#2a221a');fillE(c,2,1.3,.9,1,'#2a221a');if(v===1){c.fillStyle='#8a7a5a';c.beginPath();c.arc(.4,0,hr+.4,Math.PI*.5,Math.PI*1.5);c.fill()}}
  if(kind==='vampire'){c.fillStyle='#1c1622';c.beginPath();c.arc(.2,0,hr+.3,Math.PI*.55,Math.PI*1.45);c.fill();c.beginPath();c.moveTo(-.5,-hr*.9);c.lineTo(3,0);c.lineTo(-.5,hr*.9);c.fill();if(v===1){fillE(c,.4,0,hr+.6,hr+.6,'#3a3440');c.fillStyle='#8a2234';fillE(c,-2.6,0,2.4,1,'#8a2234')}}
  /* eyes */const ec=kind==='skeleton'?'#ffcf6a':kind==='vampire'?'#d23c50':kind==='goblin'||kind==='kobold'?'#f0e040':'#e85a2a';if(kind!=='skeleton'){fillE(c,hr*.7,-hr*.38,.8,.8,ec);fillE(c,hr*.7,hr*.38,.8,.8,ec)}else{fillE(c,2,-1.3,.45,.45,ec);fillE(c,2,1.3,.45,.45,ec)}
  if(kind==='kobold'){c.fillStyle='#e8d0a0';for(const s of[-1,1]){c.beginPath();c.moveTo(-1,s*2);c.lineTo(-4,s*3.4);c.lineTo(-1,s*3.2);c.fill()}}
  c.restore()}
TC.drawMonster=monster;
/* beasts for hunt quests */
function beast(c,x,y,ang,step,kind,o){o=o||{};const s=o.sc||1;c.save();c.translate(x,y);c.scale(s,s);fillE(c,3,4,15,9,'rgba(0,0,0,.28)');c.rotate(ang);const f=Math.floor(step/1.6)%4;
  if(kind==='boar'){animal(c,0,34,20,'ox',f,{coat:['#5a4030','#2a1a10'],saddle:false});c.fillStyle='#f2ead6';for(const s2 of[-1,1]){c.beginPath();c.moveTo(14,s2*3);c.lineTo(19,s2*6);c.lineTo(15,s2*5);c.fill()}fillE(c,13,-2.6,1,1,'#ff6a2a');fillE(c,13,2.6,1,1,'#ff6a2a');c.fillStyle='#e85a2a';for(let i=0;i<4;i++)fillE(c,-6+i*4,0,1.6,3,'rgba(255,120,40,.7)')}
  else if(kind==='bear'){animal(c,0,34,24,'ox',f,{coat:['#e8eef2','#9aa8b2'],saddle:false});fillE(c,13,0,5,4.4,'#e8eef2');fillE(c,16,0,1.6,1.4,'#1a1410');fillE(c,13,-2.6,.9,.9,'#1a1410');fillE(c,13,2.6,.9,.9,'#1a1410')}
  else{animal(c,0,32,16,'pony',f,{coat:['#8a7a62','#4a4034'],saddle:false});fillE(c,14,0,3.4,2.4,'#6a5a46');fillE(c,13,-2.4,.9,.9,'#ffcf3a');fillE(c,13,2.4,.9,.9,'#ffcf3a')}
  c.restore()}
TC.drawBeast=beast;

/* ---------------- held weapons ---------------- */
TC.drawHeld=(c,x,y,ang,w)=>{if(!w||w==='fist')return;c.save();c.translate(x,y);c.rotate(ang);
  if(w==='pistol'||w==='revolver'){c.fillStyle='#6a4a2a';c.fillRect(4,3,10,2.4);c.strokeStyle='#4a3018';c.lineWidth=1.6;c.beginPath();c.moveTo(12,-1);c.quadraticCurveTo(10,4,12,9);c.stroke();c.strokeStyle='#ddd';c.lineWidth=.5;c.beginPath();c.moveTo(12,-1);c.lineTo(12,9);c.stroke()}
  else if(w==='smg'||w==='drum'||w==='rifle'){c.strokeStyle='#7a5232';c.lineWidth=1.8;c.beginPath();c.arc(6,4,w==='rifle'?9:7,-1.3,1.3);c.stroke();c.strokeStyle='#eee';c.lineWidth=.5;c.beginPath();c.moveTo(6+7*Math.cos(1.3)*(w==='rifle'?1.28:1),4-7*Math.sin(1.3)*(w==='rifle'?1.28:1));c.lineTo(6+7*Math.cos(1.3)*(w==='rifle'?1.28:1),4+7*Math.sin(1.3)*(w==='rifle'?1.28:1));c.stroke()}
  else if(w==='flame'||w==='rocket'){c.fillStyle='#6a4a2a';c.fillRect(2,3,16,2);fillE(c,18,4,2.6,2.6,w==='flame'?'#ff8a2a':'#8ad0ff')}
  else if(w==='shotgun'){c.strokeStyle='#6a4a2a';c.lineWidth=1.6;c.beginPath();c.moveTo(4,4);c.lineTo(10,4);c.stroke();c.strokeStyle='#8a6a3a';c.beginPath();c.arc(12,4,3,-1.5,1.5);c.stroke()}
  else if(w==='taser'){c.fillStyle='#8a6a3a';c.fillRect(4,3,12,1.8)}
  else if(w==='net'){c.strokeStyle='#d8d0c0';c.lineWidth=.8;c.strokeRect(6,1,7,7)}
  else if(w==='bat'){}else if(w==='crowbar'){}
  else{fillE(c,8,4,2.6,2.6,'#2a2a2e')}
  c.restore()};
/* the hero on foot: cloak, tunic, a little gold */
TC.drawHero=(c,q,o)=>person(c,q.x,q.y,q.ang,q.moving?q.step:0,Object.assign({shirt:q.hurt>0?'#e0533d':(q.jacket||'#2f4f7a'),cape:q.id?'#8a5a1a':'#7a1f24',hair:'#3a2414',skin:'#d9a37a',hat:q.cap==='#c2b280'?'straw':q.cap?'cap':undefined,capCol:q.cap||undefined,sc:1.22,belt:true},o||{}));

/* ---------------- pickups, ramps, shots ---------------- */
TC.drawPickup=(c,k,t)=>{
  if(k.k==='weapon'){c.rotate(Math.sin(t*2)*.2);rr(c,-10,-8,20,16,3);c.fillStyle=shadeFill(c,0,0,10,'#8a5d34');c.fill();stroke(c,1);c.fillStyle='#e8c35a';c.fillRect(-10,-1,20,2);c.font='11px serif';c.textAlign='center';c.textBaseline='middle';c.fillText({pistol:'🏹',smg:'🏹',rocket:'🪄',flame:'🔥',grenade:'💣'}[k.w]||'⚔️',0,0);c.textBaseline='alphabetic'}
  else if(k.k==='armor'){c.beginPath();c.moveTo(0,-10);c.lineTo(8,-6);c.lineTo(7,4);c.lineTo(0,10);c.lineTo(-7,4);c.lineTo(-8,-6);c.closePath();c.fillStyle=shadeFill(c,0,0,9,'#8a96a6');c.fill();stroke(c,1.2);c.fillStyle='#e8c35a';c.fillRect(-1,-7,2,14);c.fillRect(-5,-2,10,2)}
  else if(k.k==='health'){ell(c,0,2,6.5,7);c.fillStyle=shadeFill(c,0,2,7,'#d8455a');c.fill();stroke(c,1);c.fillStyle='#e8dcc8';c.fillRect(-2,-9,4,5);c.fillStyle='#8a5d34';c.fillRect(-2.6,-10.5,5.2,2);c.fillStyle='rgba(255,255,255,.55)';fillE(c,-2.4,0,1.6,2.6,'rgba(255,255,255,.55)')}
  else if(k.k==='token'){c.scale(Math.cos(t*3),1);c.strokeStyle='#c9a24a';c.lineWidth=3.4;c.beginPath();c.arc(0,1,7,Math.PI*.15,Math.PI*1.85,true);c.stroke();c.strokeStyle='#fff3c4';c.lineWidth=1;c.stroke();c.fillStyle='#5a4630';for(const a of[.5,1.2,1.9,2.6]){circ(c,Math.cos(a+Math.PI)*7,1+Math.sin(a+Math.PI)*7,.9);c.fill()}}
  else if(k.k==='reel'){c.rotate(Math.sin(t)*.2);rr(c,-8,-10,16,20,2);c.fillStyle=shadeFill(c,0,0,10,'#e8dcb8');c.fill();stroke(c,1);c.strokeStyle='#8a7a5a';c.lineWidth=.7;for(let i=0;i<5;i++){c.beginPath();c.moveTo(-5,-6+i*3);c.lineTo(5,-6+i*3);c.stroke()}fillE(c,0,8,3,3,'#a23a3a')}
  else if(k.k==='rampage'){circ(c,0,0,11);c.fillStyle=shadeFill(c,0,0,11,'#8a2a2a');c.fill();stroke(c,1.2);c.font='13px serif';c.textAlign='center';c.textBaseline='middle';c.fillText('⚔️',0,1);c.textBaseline='alphabetic'}
  else if(k.k==='cash'){fillE(c,0,2,8,7,'#8a6a3a');stroke(c,1);fillE(c,0,-5,4,2.4,'#6a4a2a');c.fillStyle='#f0c040';for(const[x,y]of[[-4,-6],[2,-7],[5,-4]]){circ(c,x,y,2.2);c.fill();stroke(c,.5,'#8a6a10')}}
  else{circ(c,0,0,8);c.fillStyle='#f0c040';c.fill()}};
TC.drawRamp=(c,r)=>{c.save();c.translate(r.x,r.y);c.rotate(r.ang);c.fillStyle='rgba(0,0,0,.25)';c.fillRect(-16,-14,40,36);
  c.beginPath();c.moveTo(-20,-18);c.lineTo(20,-18);c.lineTo(20,18);c.lineTo(-20,18);c.closePath();const g=c.createLinearGradient(-20,0,20,0);g.addColorStop(0,'#7a5232');g.addColorStop(1,'#c49a5c');c.fillStyle=g;c.fill();stroke(c,1.4);
  c.strokeStyle='rgba(50,28,12,.5)';c.lineWidth=1;for(let i=1;i<6;i++){c.beginPath();c.moveTo(-20+i*6.6,-18);c.lineTo(-20+i*6.6,18);c.stroke()}
  for(const s of[-1,1]){rr(c,-22,s*18-4,14,8,3);c.fillStyle='#e0bf5a';c.fill();stroke(c,.8,'#8a6a20')}c.fillStyle='#f6efd8';c.beginPath();c.moveTo(6,-7);c.lineTo(15,0);c.lineTo(6,7);c.fill();c.restore()};
TC.drawShot=(c,s)=>{const a=Math.atan2(s.vy,s.vx);
  if(s.k==='rocket'){c.save();c.translate(s.x,s.y);c.globalCompositeOperation='lighter';for(let i=0;i<3;i++){fillE(c,-i*5,0,7-i*1.6,6-i*1.4,['rgba(140,200,255,.9)','rgba(120,160,255,.6)','rgba(90,110,255,.35)'][i])}c.restore();return}
  if(s.k==='shell'){fillE(c,s.x+4,s.y+5,6,5,'rgba(0,0,0,.25)');circ(c,s.x,s.y,6);c.fillStyle=shadeFill(c,s.x,s.y,6,'#8a8478');c.fill();stroke(c,1);return}
  if(s.k==='grenade'){fillE(c,s.x+s.z*.3,s.y+s.z*.4,4,3,'rgba(0,0,0,.3)');const y=s.y-s.z*.3;circ(c,s.x,y,4.4+s.z*.03);c.fillStyle=shadeFill(c,s.x,y,5,'#2a2a30');c.fill();stroke(c,.8,'#000');c.strokeStyle='#c9a46a';c.lineWidth=1;c.beginPath();c.moveTo(s.x+2,y-3);c.lineTo(s.x+4,y-6);c.stroke();fillE(c,s.x+4,y-6.5,1.4,1.4,(Date.now()/80|0)%2?'#ffcf3a':'#ff6a2a');return}
  if(s.k==='fireball'){c.save();c.translate(s.x,s.y);c.globalCompositeOperation='lighter';for(let i=0;i<3;i++){fillE(c,-Math.cos(a)*i*6,-Math.sin(a)*i*6,9-i*2,9-i*2,['rgba(255,220,120,.95)','rgba(255,140,40,.7)','rgba(220,60,20,.4)'][i])}c.restore();return}
  if(s.k==='pistol'||s.k==='smg'||s.k==='shotgun'||s.k==='rifle'){c.save();c.translate(s.x,s.y);c.rotate(a);const L=s.k==='smg'?10:s.k==='rifle'?16:12;c.strokeStyle='#5a3a1e';c.lineWidth=1.4;c.beginPath();c.moveTo(-L,0);c.lineTo(0,0);c.stroke();c.fillStyle='#c8ccd2';c.beginPath();c.moveTo(0,-2);c.lineTo(4,0);c.lineTo(0,2);c.fill();c.fillStyle=s.by==='e'?'#c8402e':'#f2ead6';c.beginPath();c.moveTo(-L,0);c.lineTo(-L-3,-2.6);c.lineTo(-L+2,0);c.lineTo(-L-3,2.6);c.fill();c.restore();return}};

/* ---------------- trees ---------------- */
TC.drawTrees=(c,M,v,time)=>{const snow=M.D&&M.D.snow;for(const t of M.trees){if(t.x<v.x0-30||t.x>v.x1+30||t.y<v.y0-30||t.y>v.y1+30)continue;const sw=Math.sin(time*1.3+t.ph)*1.2,r=t.r;
  fillE(c,t.x+r*.5,t.y+r*.65,r,r*.9,'rgba(0,0,0,.24)');
  if(t.pine||snow&&t.ph>2){for(let i=0;i<3;i++){const rr2=r*(1-i*.28);c.beginPath();for(let k=0;k<8;k++){const a=k/8*TAU,rad=k%2?rr2*.7:rr2;c.lineTo(t.x+sw*(i+1)*.3+Math.cos(a)*rad,t.y-i*2+Math.sin(a)*rad)}c.closePath();c.fillStyle=shade(t.c,.75+i*.18);c.fill();if(!i)stroke(c,1,'rgba(20,30,20,.5)')}if(snow){fillE(c,t.x-r*.2,t.y-r*.3-4,r*.3,r*.2,'rgba(255,255,255,.85)')}continue}
  const g=c.createRadialGradient(t.x-r*.35+sw,t.y-r*.4,r*.1,t.x+sw,t.y,r*1.05);g.addColorStop(0,shade(t.c,1.3));g.addColorStop(.6,t.c);g.addColorStop(1,shade(t.c,.62));
  c.fillStyle=g;c.beginPath();for(let k=0;k<11;k++){const a=k/11*TAU,rad=r*(.88+((k*7+((t.ph*10)|0))%3)*.07);c.lineTo(t.x+sw+Math.cos(a)*rad,t.y+Math.sin(a)*rad)}c.closePath();c.fill();stroke(c,1,'rgba(20,40,16,.45)');
  fillE(c,t.x-r*.32+sw,t.y-r*.35,r*.32,r*.26,'rgba(255,255,220,.16)');if(t.fruit){c.fillStyle=t.fruit;for(let k=0;k<5;k++){circ(c,t.x+sw+Math.cos(k*1.3+t.ph)*r*.55,t.y+Math.sin(k*1.3+t.ph)*r*.55,1.8);c.fill()}}
  if(snow){fillE(c,t.x-r*.2+sw,t.y-r*.3,r*.45,r*.3,'rgba(255,255,255,.8)')}}};

/* ---------------- buildings ---------------- */
function quad(c,a,b,d,e,col){c.fillStyle=col;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(d[0],d[1]);c.lineTo(e[0],e[1]);c.closePath();c.fill()}
const roofTex=(c,x,y,w,h,col,kind,ridgeH,seed)=>{/* thatch, tile or slate texture on a roof face */
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();if(kind==='thatch'){c.strokeStyle='rgba(90,60,20,.35)';c.lineWidth=1;for(let i=0;i<(ridgeH?w:h)/3;i++){c.beginPath();if(ridgeH){c.moveTo(x+i*3+((i*7)%3),y);c.lineTo(x+i*3+1,y+h)}else{c.moveTo(x,y+i*3+((i*7)%3));c.lineTo(x+w,y+i*3+1)}c.stroke()}}
  else{c.strokeStyle='rgba(0,0,0,.18)';c.lineWidth=1;const step=kind==='slate'?5:6;if(ridgeH){for(let yy=y;yy<y+h;yy+=step){c.beginPath();c.moveTo(x,yy);c.lineTo(x+w,yy);c.stroke();for(let xx=x+((yy/step|0)%2)*4;xx<x+w;xx+=8){c.beginPath();c.moveTo(xx,yy);c.lineTo(xx,yy+step);c.stroke()}}}
    else{for(let xx=x;xx<x+w;xx+=step){c.beginPath();c.moveTo(xx,y);c.lineTo(xx,y+h);c.stroke();for(let yy=y+((xx/step|0)%2)*4;yy<y+h;yy+=8){c.beginPath();c.moveTo(xx,yy);c.lineTo(xx+step,yy);c.stroke()}}}}
  c.restore()};
const ROOFK=col=>{const n=parseInt(col.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;return r>g&&g>b&&r-b>40&&g>120?'thatch':Math.abs(r-b)<25&&Math.abs(g-b)<25?'slate':'tile'};
TC.drawBuildings=(c,M,v,cam,time,night)=>{const L=[];for(const b of M.bld){if(b.x+b.w<v.x0-180||b.x>v.x1+180||b.y+b.h<v.y0-180||b.y>v.y1+180)continue;L.push(b)}
  c.fillStyle='rgba(20,14,8,.26)';for(const b of L){const k=b.castle||b.cathedral?1.6:1,sx=b.hgt*260*k,sy=b.hgt*340*k,{x,y,w,h}=b;c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(x+w+sx,y+sy);c.lineTo(x+w+sx,y+h+sy);c.lineTo(x+sx,y+h+sy);c.lineTo(x,y+h);c.fill()}
  L.sort((a,b)=>Math.hypot(b.cx-cam.x,b.cy-cam.y)-Math.hypot(a.cx-cam.x,a.cy-cam.y));
  for(const b of L){const H=b.castle||b.cathedral?Math.max(b.hgt,.16):b.hgt,k=Math.min(.26,H),ox=(b.cx-cam.x)*k,oy=(b.cy-cam.y)*k,{x,y,w,h}=b,wl=b.wall,fl=Math.max(1,Math.round(H*40)),stone=b.kind==='tower'||b.castle||b.cathedral||b.kind==='special'&&b.sp==='police';
    const walls=[];if(ox>0)walls.push([[x,y],[x,y+h],.7]);if(ox<0)walls.push([[x+w,y],[x+w,y+h],.7]);if(oy>0)walls.push([[x,y],[x+w,y],.86]);if(oy<0)walls.push([[x,y+h],[x+w,y+h],.86]);
    for(const[p,q,f]of walls){const base=stone?'#9a9488':wl;quad(c,p,q,[q[0]+ox,q[1]+oy],[p[0]+ox,p[1]+oy],shade(base,f*(night?.5:1)));
      const lx=q[0]-p[0],ly=q[1]-p[1],len=Math.hypot(lx,ly);
      if(stone){c.strokeStyle='rgba(40,30,20,.22)';c.lineWidth=.8;for(let i=1;i<fl*2;i++){const t0=i/(fl*2);c.beginPath();c.moveTo(p[0]+ox*t0,p[1]+oy*t0);c.lineTo(q[0]+ox*t0,q[1]+oy*t0);c.stroke()}}
      else{/* timber frame: posts + a mid beam */c.strokeStyle=night?'#2a1a10':'#4a2e18';c.lineWidth=1.6;const n=Math.max(2,Math.round(len/38));for(let i=0;i<=n;i++){const a=[p[0]+lx*i/n,p[1]+ly*i/n];c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(a[0]+ox,a[1]+oy);c.stroke()}
        for(let j=1;j<=Math.min(fl,2);j++){const t0=j/(Math.min(fl,2)+1);c.beginPath();c.moveTo(p[0]+ox*t0,p[1]+oy*t0);c.lineTo(q[0]+ox*t0,q[1]+oy*t0);c.stroke()}}
      /* windows */const lit=night,FL=Math.min(fl,3);for(let j=0;j<FL;j++){const t0=(j+.4)/FL,t1=Math.min(1,(j+.68)/FL);const n=Math.max(1,Math.round(len/44));for(let i=0;i<n;i++){const a0=(i+.35)/n,a1=(i+.65)/n;const A=[p[0]+lx*a0,p[1]+ly*a0],E=[p[0]+lx*a1,p[1]+ly*a1];
        quad(c,[A[0]+ox*t0,A[1]+oy*t0],[E[0]+ox*t0,E[1]+oy*t0],[E[0]+ox*t1,E[1]+oy*t1],[A[0]+ox*t1,A[1]+oy*t1],lit&&((i+j+b.seed*10|0)%3)?'#ffcf6a':'#3a2a1e')}}}
    const rx=x+ox,ry=y+oy,rc=night?shade(b.roof,.55):b.roof,rk=b.rk||(b.rk=ROOFK(b.roof));
    if(b.castle){drawCastleRoof(c,b,rx,ry,w,h,night,time);continue}
    if(b.cathedral){drawCathedralRoof(c,b,rx,ry,w,h,night);continue}
    if(b.kind==='tower'||b.kind==='special'&&b.sp==='police'){c.fillStyle=night?'#6a665e':'#a8a296';c.fillRect(rx,ry,w,h);c.fillStyle=shade(b.roof,night?.5:.95);c.fillRect(rx+6,ry+6,w-12,h-12);roofTex(c,rx+6,ry+6,w-12,h-12,b.roof,'slate',1);
      c.fillStyle=night?'#57534c':'#8f897d';const m=7;for(let i=0;i<w;i+=m*2){c.fillRect(rx+i,ry,m,4);c.fillRect(rx+i,ry+h-4,m,4)}for(let i=0;i<h;i+=m*2){c.fillRect(rx,ry+i,4,m);c.fillRect(rx+w-4,ry+i,4,m)}c.strokeStyle='rgba(30,22,14,.5)';c.lineWidth=1.2;c.strokeRect(rx,ry,w,h);
      if(b.seed>.55){c.strokeStyle='#5a3a1e';c.lineWidth=1.4;c.beginPath();c.moveTo(rx+w/2,ry+h/2);c.lineTo(rx+w/2,ry+h/2-16);c.stroke();const fl2=Math.sin(time*3+b.seed*9)*2;c.fillStyle=b.awn||'#a8323a';c.beginPath();c.moveTo(rx+w/2,ry+h/2-16);c.lineTo(rx+w/2+12,ry+h/2-13+fl2);c.lineTo(rx+w/2,ry+h/2-9);c.fill()}}
    else{/* pitched roof: two faces split by a ridge, eaves overhang */const ov=3,ridgeH=b.ridge!=null?b.ridge:w>=h,X=rx-ov,Y=ry-ov,Wr=w+ov*2,Hr=h+ov*2;
      if(ridgeH){c.fillStyle=shade(rc,1.12);c.fillRect(X,Y,Wr,Hr/2);c.fillStyle=shade(rc,.82);c.fillRect(X,Y+Hr/2,Wr,Hr/2);roofTex(c,X,Y,Wr,Hr,rc,rk,1,b.seed)}
      else{c.fillStyle=shade(rc,1.12);c.fillRect(X,Y,Wr/2,Hr);c.fillStyle=shade(rc,.82);c.fillRect(X+Wr/2,Y,Wr/2,Hr);roofTex(c,X,Y,Wr,Hr,rc,rk,0,b.seed)}
      c.strokeStyle=shade(rc,.55);c.lineWidth=2.2;c.beginPath();if(ridgeH){c.moveTo(X+2,Y+Hr/2);c.lineTo(X+Wr-2,Y+Hr/2)}else{c.moveTo(X+Wr/2,Y+2);c.lineTo(X+Wr/2,Y+Hr-2)}c.stroke();c.strokeStyle='rgba(20,12,6,.55)';c.lineWidth=1.2;c.strokeRect(X,Y,Wr,Hr);
      /* chimney */if(b.kind==='house'||b.kind==='shop'){const cx=rx+w*(.2+b.seed*.6),cy=ry+h*(ridgeH?.3:.5)-(ridgeH?0:0);c.fillStyle=night?'#4a3a30':'#7a5a48';c.fillRect(cx-4,cy-4,8,8);c.strokeStyle='rgba(20,12,6,.6)';c.lineWidth=1;c.strokeRect(cx-4,cy-4,8,8);c.fillStyle='#2a1a12';c.fillRect(cx-2,cy-2,4,4);
        if(((time*.8+b.seed*7)%3)<2.4){c.fillStyle='rgba(220,220,220,.22)';circ(c,cx+3+Math.sin(time+b.seed)*2,cy-7-((time*6+b.seed*20)%10),3.4);c.fill()}}
      if(b.kind==='warehouse'){c.fillStyle='rgba(255,240,200,.25)';c.fillRect(rx+w/2-6,ry+2,12,h-4)}}
    if(b.awn){const stall=6;for(let i=0;i<stall;i++){c.fillStyle=i%2?b.awn:'#f2ead6';c.fillRect(rx+i*w/stall,ry+h-6,w/stall,6)}c.strokeStyle='rgba(20,12,6,.4)';c.lineWidth=1;c.strokeRect(rx,ry+h-6,w,6)}
    if(night&&b.kind!=='house'&&!b.castle){c.globalCompositeOperation='lighter';c.fillStyle='rgba(255,190,90,.08)';c.fillRect(rx,ry,w,h);c.globalCompositeOperation='source-over'}
    if(b.sign){drawSign(c,b,rx,ry,w,h)}}};
function drawSign(c,b,rx,ry,w,h){const tw=Math.max(78,b.sign[1].length*9+46),sx=rx+w/2-tw/2,sy=ry+h/2-15;c.fillStyle='rgba(0,0,0,.35)';rr(c,sx+3,sy+4,tw,30,5);c.fill();
  rr(c,sx,sy,tw,30,5);const g=c.createLinearGradient(0,sy,0,sy+30);g.addColorStop(0,'#8a5d34');g.addColorStop(1,'#5a3a1e');c.fillStyle=g;c.fill();c.strokeStyle='#2a1a0c';c.lineWidth=2;c.stroke();c.strokeStyle='#c9a24a';c.lineWidth=1;rr(c,sx+3,sy+3,tw-6,24,4);c.stroke();
  c.font='18px "Segoe UI Emoji","Noto Color Emoji",serif';c.textAlign='center';c.textBaseline='middle';c.fillText(b.sign[0],sx+17,sy+15.5);c.fillStyle='#f6e7b8';c.font='bold 12px Cinzel,Georgia,serif';c.textAlign='left';c.fillText(b.sign[1],sx+31,sy+16);c.textBaseline='alphabetic'}
function drawCastleRoof(c,b,rx,ry,w,h,night,time){const st=night?'#6a665e':'#b4ad9f',dk=night?'#4e4a44':'#8f887a';c.fillStyle=st;c.fillRect(rx,ry,w,h);
  /* inner courtyard + keep */c.fillStyle=night?'#4a4a40':'#7d8a5a';c.fillRect(rx+12,ry+12,w-24,h-24);const kx=rx+w*.3,ky=ry+h*.28,kw=w*.4,kh=h*.44;c.fillStyle=dk;c.fillRect(kx+5,ky+6,kw,kh);c.fillStyle=st;c.fillRect(kx,ky,kw,kh);c.strokeStyle='rgba(30,22,14,.6)';c.lineWidth=1.4;c.strokeRect(kx,ky,kw,kh);
  roofTex(c,kx+5,ky+5,kw-10,kh-10,'#888','slate',1);const m=6;c.fillStyle=dk;for(let i=0;i<w;i+=m*2){c.fillRect(rx+i,ry,m,5);c.fillRect(rx+i,ry+h-5,m,5)}for(let i=0;i<h;i+=m*2){c.fillRect(rx,ry+i,5,m);c.fillRect(rx+w-5,ry+i,5,m)}
  for(const[tx,ty]of[[rx,ry],[rx+w,ry],[rx,ry+h],[rx+w,ry+h]]){circ(c,tx,ty,13);c.fillStyle=shadeFill(c,tx,ty,13,night?'#7a7468':'#c8c0b0');c.fill();stroke(c,1.4);c.beginPath();c.moveTo(tx,ty-10);for(let a=0;a<8;a++)c.lineTo(tx+Math.cos(a/8*TAU-Math.PI/2)*9,ty+Math.sin(a/8*TAU-Math.PI/2)*9);c.closePath();c.fillStyle=night?'#4a3a5a':'#5a6a8a';c.fill();stroke(c,1)}
  for(const[tx,ty]of[[kx+kw/2,ky+kh/2]]){c.strokeStyle='#3a2414';c.lineWidth=1.6;c.beginPath();c.moveTo(tx,ty);c.lineTo(tx,ty-26);c.stroke();const f=Math.sin(time*3)*3;c.fillStyle='#b8323a';c.beginPath();c.moveTo(tx,ty-26);c.quadraticCurveTo(tx+10,ty-24+f,tx+20,ty-22+f*1.5);c.lineTo(tx,ty-14);c.fill();stroke(c,.8);c.fillStyle='#f0c040';circ(c,tx+8,ty-21+f*.6,2.2);c.fill()}
  c.strokeStyle='rgba(30,22,14,.6)';c.lineWidth=1.6;c.strokeRect(rx,ry,w,h)}
function drawCathedralRoof(c,b,rx,ry,w,h,night){const rc=night?'#3a4250':'#5a6878';c.fillStyle=night?'#6a665e':'#c0b8a8';c.fillRect(rx,ry,w,h);
  /* cross plan: nave + transept */const nw=w*.36,nh=h*.32;c.fillStyle=shade(rc,1.1);c.fillRect(rx+w/2-nw/2,ry+4,nw/2,h-8);c.fillStyle=shade(rc,.85);c.fillRect(rx+w/2,ry+4,nw/2,h-8);c.fillStyle=shade(rc,1.15);c.fillRect(rx+4,ry+h*.32,w-8,nh/2);c.fillStyle=shade(rc,.8);c.fillRect(rx+4,ry+h*.32+nh/2,w-8,nh/2);
  roofTex(c,rx+4,ry+4,w-8,h-8,rc,'slate',1);c.strokeStyle='rgba(20,12,6,.5)';c.lineWidth=1.4;c.strokeRect(rx+w/2-nw/2,ry+4,nw,h-8);c.strokeRect(rx+4,ry+h*.32,w-8,nh);
  /* rose window + spire */const sx=rx+w/2,sy=ry+h*.32+nh/2;circ(c,sx,sy,nw*.34);c.fillStyle=night?'#ffcf6a':'#6a8ab8';c.fill();stroke(c,1.2);for(let i=0;i<8;i++){c.strokeStyle='rgba(30,22,14,.6)';c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+Math.cos(i/8*TAU)*nw*.34,sy+Math.sin(i/8*TAU)*nw*.34);c.stroke()}
  const tx=sx,ty=ry+h-14;c.beginPath();for(let a=0;a<8;a++)c.lineTo(tx+Math.cos(a/8*TAU)*11,ty+Math.sin(a/8*TAU)*11);c.closePath();c.fillStyle=shade(rc,.9);c.fill();stroke(c,1.2);c.strokeStyle='#e8c35a';c.lineWidth=1.6;c.beginPath();c.moveTo(tx-4,ty);c.lineTo(tx+4,ty);c.moveTo(tx,ty-4);c.lineTo(tx,ty+4);c.stroke()}

/* ---------------- ground: cobbles, flagstones, squares, farms ---------------- */
const{GR,ROAD,WALK,WATER,BRIDGE,PARK,BLD,SAND,PLAZA,DOCK,YARD,DIRT}=T;
const isRoadV=TC.isRoadV;
TC.groundRect=(M,c,tx0,ty0,tx1,ty1)=>{const t=M.t,R=rng((M.D.seed|0)*31+tx0*7919+ty0*104729),at=(x,y)=>x<0||y<0||x>=N||y>=N?-1:t[y*N+x],zp=x=>M.zpal[TC.zoneOf(x[0],x[1])];
  for(let y=ty0;y<ty1;y++)for(let x=tx0;x<tx1;x++){const v=t[y*N+x],X=x*TS,Y=y*TS,z=TC.zoneOf(x,y),P=M.zpal[z],DZ=M.DZ&&M.DZ[z]||{};
    if(v===GR||v===PARK){c.fillStyle=v===PARK?P.park:((x*3+y*5)%7<3?P.grass:P.grass2);c.fillRect(X,Y,TS,TS);for(let k=0;k<7;k++){c.fillStyle=R()<.5?'rgba(255,255,200,.07)':'rgba(0,30,0,.09)';c.fillRect(X+R()*TS,Y+R()*TS,2,3)}
      if(R()<.25){c.strokeStyle='rgba(40,80,20,.35)';c.lineWidth=1;const gx=X+R()*TS,gy=Y+R()*TS;c.beginPath();c.moveTo(gx,gy);c.lineTo(gx-1,gy-4);c.moveTo(gx+2,gy);c.lineTo(gx+3,gy-4);c.stroke()}
      if(v===PARK&&R()<.3){c.fillStyle=pick(R,['#f0d050','#e87aa8','#fff','#b8a0ff']);for(let k=0;k<4;k++){circ(c,X+R()*TS,Y+R()*TS,1.6);c.fill()}}}
    else if(v===YARD){if(DZ.farm){/* crop rows */const crop=pick(rng(x*31+y*17),['#c8b04a','#7aa84a','#a8c05a','#d8a848']);c.fillStyle=shade(P.dirt||'#9a7450',1.05);c.fillRect(X,Y,TS,TS);c.fillStyle=crop;const hor=((x/3|0)+(y/3|0))%2;for(let i=0;i<5;i++){if(hor)c.fillRect(X,Y+3+i*8,TS,4);else c.fillRect(X+3+i*8,Y,4,TS)}}
      else{c.fillStyle=P.yard;c.fillRect(X,Y,TS,TS);c.fillStyle='rgba(255,255,255,.06)';c.fillRect(X,Y,TS/2,TS);if(R()<.2){c.fillStyle=pick(R,['#d8455a','#f0d050','#fff']);for(let k=0;k<3;k++){circ(c,X+R()*TS,Y+R()*TS,1.5);c.fill()}}}}
    else if(v===ROAD||v===BRIDGE){if(v===BRIDGE){c.fillStyle=P.water;c.fillRect(X,Y,TS,TS)}const base=v===BRIDGE?'#b0a898':P.road;c.fillStyle=shade(base,.62);c.fillRect(X,Y,TS,TS);
      /* cobbles: staggered rounded stones in three warm tones, dark mortar, a worn middle */const tones=[base,'#b4a68e','#a8866c'];
      for(let j=0;j<4;j++)for(let i=-1;i<4;i++){const w=8.6+R()*2.4,cx=X+i*10.2+(j%2?5:0)+(R()-.5)*.8,cy=Y+j*10+(R()-.5)*.8;const x0=Math.max(X+.6,cx),x1=Math.min(X+TS-.6,cx+w);if(x1-x0<2)continue;
        rr(c,x0,cy+.8,x1-x0,8.4,3.2);const g=c.createLinearGradient(0,cy,0,cy+9);const tc=tones[(R()*10|0)%3===0?2:R()<.5?0:1];g.addColorStop(0,shade(tc,1.12));g.addColorStop(1,shade(tc,.86));c.fillStyle=g;c.fill()}
      c.fillStyle='rgba(255,255,255,.06)';for(let k=0;k<4;k++)c.fillRect(X+R()*TS,Y+R()*TS,3,2);if(R()<.07){c.fillStyle='rgba(70,50,30,.25)';ell(c,X+8+R()*24,Y+8+R()*24,5+R()*6,3+R()*4,R()*3);c.fill()}}
    else if(v===WALK){c.fillStyle=shade(P.walk,.86);c.fillRect(X,Y,TS,TS);/* flagstones */const s=R()<.5;for(let a=0;a<2;a++)for(let b=0;b<2;b++){const w=s&&a===0?24:20,xx=X+(a?(s?24:20):0),ww=a?TS-(s?24:20):w;rr(c,xx+.8,Y+b*20+.8,ww-1.6,18.4,2);c.fillStyle=shade(P.walk,.97+R()*.08);c.fill()}
      if(R()<.06){c.fillStyle='rgba(60,90,40,.35)';c.fillRect(X+R()*TS,Y+R()*TS,3,2)}}
    else if(v===WATER){c.fillStyle=P.water;c.fillRect(X,Y,TS,TS);c.fillStyle='rgba(255,255,255,.05)';c.fillRect(X+R()*TS,Y+R()*TS,8,2)}
    else if(v===SAND){c.fillStyle=P.sand;c.fillRect(X,Y,TS,TS);c.fillStyle='rgba(120,90,40,.08)';for(let k=0;k<8;k++)c.fillRect(X+R()*TS,Y+R()*TS,2,2)}
    else if(v===PLAZA){c.fillStyle=shade(P.plaza,.7);c.fillRect(X,Y,TS,TS);/* market square: big irregular paving stones */const off=(x*7+y*3)%3;for(let j=0;j<3;j++){let xx=X;const hh=13.3;while(xx<X+TS-1){const w=Math.min(X+TS-xx,9+((xx*31+j*17+off)%9));rr(c,xx+.7,Y+j*hh+.7,w-1.4,hh-1.4,2.4);c.fillStyle=shade(P.plaza,.92+R()*.16);c.fill();xx+=w}}}
    else if(v===DOCK){if(at(x,y-1)===WATER||at(x,y+1)===WATER||at(x-1,y)===WATER||at(x+1,y)===WATER){c.fillStyle=P.water;c.fillRect(X,Y,TS,TS)}c.fillStyle='#8a6038';c.fillRect(X+2,Y+2,TS-4,TS-4);for(let k=0;k<5;k++){c.fillStyle=k%2?'#9a6e44':'#a87a4a';c.fillRect(X+2,Y+2+k*7.2,TS-4,6.4)}c.fillStyle='#3a2a1a';c.fillRect(X+4,Y+4,2,2);c.fillRect(X+TS-6,Y+TS-6,2,2)}
    else if(v===DIRT){c.fillStyle=P.dirt;c.fillRect(X,Y,TS,TS);c.fillStyle='rgba(60,30,0,.15)';for(let k=0;k<6;k++)c.fillRect(X+R()*TS,Y+R()*TS,4,2);c.fillStyle='rgba(255,240,200,.08)';for(let k=0;k<3;k++)c.fillRect(X+R()*TS,Y+R()*TS,3,2)}
    else{c.fillStyle=P.lot;c.fillRect(X,Y,TS,TS)}}
  /* shores, curbs, bridge parapets, hedges */
  for(let y=ty0;y<ty1;y++)for(let x=tx0;x<tx1;x++){const v=t[y*N+x],X=x*TS,Y=y*TS;
    for(let d=0;d<4;d++){const n=at(x+DX[d],y+DY[d]),hor=d%2===1;
      if(v===WATER&&n>=0&&n!==WATER&&n!==BRIDGE){c.fillStyle='rgba(120,100,70,.55)';if(hor)c.fillRect(X,d===1?Y+TS-5:Y,TS,5);else c.fillRect(d===0?X+TS-5:X,Y,5,TS);c.fillStyle='rgba(255,255,255,.35)';if(hor)c.fillRect(X,d===1?Y+TS-7:Y+5,TS,2);else c.fillRect(d===0?X+TS-7:X+5,Y,2,TS)}
      if(v===BRIDGE&&n===WATER){c.fillStyle='#8a8274';if(hor)c.fillRect(X,d===1?Y+TS-6:Y,TS,6);else c.fillRect(d===0?X+TS-6:X,Y,6,TS);c.fillStyle='#b8b0a0';for(let k=0;k<4;k++)if(hor)c.fillRect(X+k*10+1,d===1?Y+TS-6:Y,8,3);else c.fillRect(d===0?X+TS-6:X,Y+k*10+1,3,8)}
      if(v===WALK&&isRoadV(n)){c.fillStyle='#8a8070';if(hor)c.fillRect(X,d===1?Y+TS-3:Y,TS,3);else c.fillRect(d===0?X+TS-3:X,Y,3,TS)}
      if(v===YARD&&n===WALK){c.fillStyle='#4a7a34';if(hor)c.fillRect(X,d===1?Y+TS-6:Y,TS,6);else c.fillRect(d===0?X+TS-6:X,Y,6,TS);c.fillStyle='#5f9444';for(let k=0;k<5;k++){if(hor)circ(c,X+4+k*8,d===1?Y+TS-3:Y+3,3);else circ(c,d===0?X+TS-3:X+3,Y+4+k*8,3);c.fill()}}}}
  /* deco */
  M.deco.forEach(d=>{if(d.x+6*TS+40<tx0*TS||d.x-40>tx1*TS||d.y+6*TS+40<ty0*TS||d.y-40>ty1*TS)return;
    if(d.k==='pool'){fillE(c,d.x+20,d.y+20,15,12,'#7a6a50');fillE(c,d.x+20,d.y+20,12,9,'#4a8aa8');fillE(c,d.x+16,d.y+18,2.4,1.2,'#f08a24');fillE(c,d.x+24,d.y+22,2.4,1.2,'#f0f0f0')}
    if(d.k==='lot'){for(let k=0;k<5;k++){const sx=d.x+8+k*46,sy=d.y+10;rr(c,sx,sy,34,22,2);c.fillStyle=['#a8323a','#2f5a8a','#3f7a3a','#c9a24a','#7a3a8a'][k];c.fill();stroke(c,1);c.fillStyle='#f2ead6';for(let i=0;i<4;i++)c.fillRect(sx+i*8.5,sy,4.2,22);c.fillStyle='#8a5d34';c.fillRect(sx+2,sy+26,30,8);c.fillStyle=['#e0b23a','#c8402e','#7aa84a'][k%3];for(let i=0;i<4;i++){circ(c,sx+6+i*7,sy+30,2.4);c.fill()}}}
    if(d.k==='fountain'){circ(c,d.x,d.y,34);c.fillStyle=shadeFill(c,d.x,d.y,34,'#b8b0a0');c.fill();stroke(c,1.4);circ(c,d.x,d.y,27);c.fillStyle='#4a8aa8';c.fill();circ(c,d.x,d.y,9);c.fillStyle='#c8c0b0';c.fill();stroke(c,1);c.fillStyle='rgba(255,255,255,.5)';for(let k=0;k<6;k++){circ(c,d.x+Math.cos(k)*16,d.y+Math.sin(k)*16,2);c.fill()}}
    if(d.k==='path'){c.fillStyle='rgba(200,175,130,.85)';c.fillRect(d.x,d.y+2.6*TS,6*TS,TS*.8);c.fillRect(d.x+2.6*TS,d.y,TS*.8,6*TS)}
    if(d.k==='pit'){rr(c,d.x,d.y,90,70,14);c.fillStyle='#7a6a58';c.fill();rr(c,d.x+12,d.y+12,66,46,10);c.fillStyle='#5a4a3a';c.fill();for(let k=0;k<6;k++){rr(c,d.x+16+k*10,d.y+20+(k%2)*14,9,8,2);c.fillStyle='#a8a090';c.fill()}}
    if(d.k==='crane'){c.fillStyle='#6a4426';c.fillRect(d.x-7,d.y-7,14,14);c.strokeStyle='#4a2e18';c.lineWidth=3;c.beginPath();c.moveTo(d.x,d.y);c.lineTo(d.x+40,d.y+20);c.stroke()}});
  /* street props: water barrels, crates of apples, benches, lantern posts */
  for(const q of M.sprops){const X=q.x,Y=q.y,k=q.k,rd=q.rd;if(X<tx0*TS-24||X>tx1*TS+24||Y<ty0*TS-24||Y>ty1*TS+24)continue;fillE(c,X+2,Y+3,6.5,5.5,'rgba(0,0,0,.3)');
    if(k<.3){circ(c,X,Y,5.4);c.fillStyle=shadeFill(c,X,Y,5.4,'#8a5d34');c.fill();stroke(c,1);c.strokeStyle='#4a4f58';c.lineWidth=1;circ(c,X,Y,4);c.stroke();fillE(c,X,Y,2.6,2.6,'#4a7a98')}
    else if(k<.55){rr(c,X-6,Y-6,12,12,1.5);c.fillStyle='#9a6e44';c.fill();stroke(c,1);c.fillStyle=k<.42?'#c8402e':'#7aa84a';for(let i=0;i<4;i++){circ(c,X-2.6+(i%2)*5,Y-2.6+(i>>1)*5,2.2);c.fill()}}
    else if(k<.8){c.save();c.translate(X,Y);c.rotate(rd%2?0:Math.PI/2);rr(c,-11,-4,22,8,1.5);c.fillStyle='#7a5232';c.fill();stroke(c,1);c.fillStyle='#9a6e44';for(let i=0;i<3;i++)c.fillRect(-10,-3+i*2.6,20,1.4);c.restore()}
    else{circ(c,X,Y,3.2);c.fillStyle='#3a2a1e';c.fill();c.strokeStyle='#3a2a1e';c.lineWidth=2;c.beginPath();c.moveTo(X,Y);c.lineTo(X-DX[rd]*10,Y-DY[rd]*10);c.stroke();rr(c,X-DX[rd]*10-3,Y-DY[rd]*10-3,6,6,1.5);c.fillStyle='#ffcf6a';c.fill();stroke(c,.8)}}};
/* minimap colours: warm, earthy */
TC.miniCol={road:'#8a8070',walk:'#b9ae98',bld:'#c4876a',plaza:'#b8a888',bridge:'#9a9284',dock:'#8a6038'};
/* the per-frame ground: chunks + water shimmer + crossing lanterns */
const drawGround0=TC.drawGround;
TC.drawGround=(c,M,v,time)=>{const off=M.off;M.off=1;drawGround0(c,M,v,time);M.off=off;if(off)return;
  for(const[ix,iy]of M.ints){const X=ix*B,Y=iy*B;if(X<v.x0-80||X>v.x1+10||Y<v.y0-80||Y>v.y1+10)continue;if(M.t[(iy*PER)*N+ix*PER]===T.BRIDGE)continue;const L=TC.light(ix,iy,time);
    [[-8,-8,'EW'],[2*TS+8,2*TS+8,'EW'],[2*TS+8,-8,'NS'],[-8,2*TS+8,'NS']].forEach(([dx,dy,ax])=>{const g=L===ax,yl=L===ax.toLowerCase(),x=X+dx,y=Y+dy;fillE(c,x+2,y+3,4,3,'rgba(0,0,0,.3)');circ(c,x,y,3.4);c.fillStyle='#3a2a1e';c.fill();
      rr(c,x-3.6,y-3.6,7.2,7.2,2);c.fillStyle=g?'#8ad06a':yl?'#f0c040':'#d0583a';c.fill();c.strokeStyle='#2a1a0c';c.lineWidth=1.2;c.stroke();c.globalAlpha=.25;c.fillStyle=g?'#8ad06a':yl?'#f0c040':'#d0583a';circ(c,x,y,8);c.fill();c.globalAlpha=1})}};
/* Stage 2 mounts: numbers in line with the horses they stand beside */
Object.assign(VT,{camel:{n:'Camel',emo:'🐪',len:38,wid:18,top:240,acc:200,turn:2.5,cols:['#a8323a','#2f5a8a','#d8a83a','#3f7a3a'],act:'horn',m:1.6},
  reindeer:{n:'Reindeer',emo:'🦌',len:34,wid:17,top:265,acc:250,turn:2.9,cols:['#a8323a','#2f5a8a','#3f7a3a','#efe6d2'],act:'horn',m:1.3},
  mule:{n:'Mule',emo:'🫏',len:30,wid:15,top:225,acc:260,turn:3.1,cols:['#8a5d34','#2f5a8a','#a8323a'],act:'horn',m:1.2},
  sled:{n:'Reindeer Sled',emo:'🛷',len:52,wid:22,top:240,acc:190,turn:2.2,cols:['#a8323a','#2f5a8a','#3f7a3a'],act:'horn',m:3}});
Object.assign(VT,{ferry:{n:'Island Ferry',emo:'⛴️',len:72,wid:26,top:150,acc:90,turn:1.4,cols:['#a8323a','#2f5a8a'],act:'horn',water:1,m:8},
  barge:{n:'Sea Barge',emo:'🛶',len:80,wid:22,top:120,acc:80,turn:1.2,cols:['#a8323a','#2f5a8a','#3f7a3a'],act:'horn',water:1,m:9}});
for(const k of['camel','reindeer','mule','sled','ferry','barge'])VT[k].hp=Math.round(80+Math.sqrt(VT[k].m)*55);
if(VS&&VS.clear)VS.clear();
})();
