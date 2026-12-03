(function(){
'use strict';
var S=WD.Sim,clamp=S.clamp,lerp=S.lerp,TAU=S.TAU,PI=S.PI,rng=S.rng;
var T=0.55;            // screen lift per metre of height
var PPM=6,MARGIN=26;   // ground texture resolution, out-of-bounds margin
var OOB={kyoto:'forest',giza:'dune',iceland:'rock',serengeti:'dune',amazon:'forest',alps:'rock',outback:'dune',kinderdijk:'forest',hawaii:'ocean'};
var FIREFLY={kyoto:1,amazon:1,kinderdijk:1,serengeti:1,alps:0,bali:1};

/* ---------- colour helpers ---------- */
function hex(c){c=c.replace('#','');if(c.length===3)c=c[0]+c[0]+c[1]+c[1]+c[2]+c[2];return [parseInt(c.substr(0,2),16),parseInt(c.substr(2,2),16),parseInt(c.substr(4,2),16)];}
function rgb(a,al){if(typeof a==='string')a=hex(a);return al==null?'rgb('+(a[0]|0)+','+(a[1]|0)+','+(a[2]|0)+')':'rgba('+(a[0]|0)+','+(a[1]|0)+','+(a[2]|0)+','+al+')';}
function mixc(a,b,t){a=typeof a==='string'?hex(a):a;b=typeof b==='string'?hex(b):b;return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];}
function shade(c,f){c=typeof c==='string'?hex(c):c;return f<0?mixc(c,[0,0,0],-f):mixc(c,[255,255,255],f);}
function newCanvas(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c;}

/* ---------- time of day ---------- */
var KEYS=[[0,.76,[70,90,170],0],[4.6,.72,[70,90,170],0],[5.6,.5,[170,120,170],.5],[6.4,.2,[255,160,110],.65],[7.6,.04,[255,215,170],.4],[9.5,0,[255,255,255],0],[15.5,0,[255,255,255],0],[17,.05,[255,222,160],.4],[18.2,.2,[255,140,80],.7],[19.1,.48,[150,90,140],.5],[20,.68,[80,90,170],0],[24,.76,[70,90,170],0]];
function light(t){
  t=((t%24)+24)%24;
  var i=0;while(i<KEYS.length-2&&KEYS[i+1][0]<=t)i++;
  var a=KEYS[i],b=KEYS[i+1],u=clamp((t-a[0])/(b[0]-a[0]),0,1);
  var u2=u*u*(3-2*u);
  var uu=(t-6)/12,e=Math.sin(clamp(uu,0,1)*PI);if(uu<0||uu>1)e=0;
  var sl=e>0.04?clamp(0.5/e,0.5,3.6):0.9;
  return {D:lerp(a[1],b[1],u2),tint:mixc(a[2],b[2],u2),amt:lerp(a[3],b[3],u2),sunE:e,sdx:-Math.cos(clamp(uu,0,1)*PI),sdy:-0.3,slen:sl,
    night:lerp(a[1],b[1],u2),day:1-clamp(lerp(a[1],b[1],u2)*1.5,0,1)};
}

/* ---------- sprites ---------- */
var KIND={
 cherry:{s:1.3,trunk:1,lift:.55},pine:{s:1.2,trunk:1,lift:.5},palm:{s:1.9,trunk:1,lift:.62},acacia:{s:1.45,trunk:1,lift:.58},jungle:{s:1.3,trunk:1,lift:.55},gum:{s:1.3,trunk:1,lift:.55},bamboo:{s:1.5,trunk:1,lift:.5},poplar:{s:1.3,trunk:1,lift:.55},
 rock:{s:1.15,lift:.22},basalt:{s:1.15,lift:.22},boulder:{s:1.15,lift:.25},kopje:{s:1.05,lift:.3},termite:{s:1.15,lift:.3},lantern:{s:1.3,lift:.4},sphinx:{s:1.15,lift:.3},cactus:{s:1.6,lift:.4},
 pagoda:{s:1.15,lift:.5},taiko:{s:1.15,lift:.4},mushroom:{s:1.25,lift:.45},tiki:{s:1.3,lift:.45},uluru:{s:1.05,lift:.18},volcano:{s:1.05,lift:.12},chalet:{s:1.0,lift:.45},pyramid:{s:1,lift:.3}
};
function rr(seed){return rng(seed);}
function sprite(kind,v,pal){
  var N=128,c=newCanvas(N,N),g=c.getContext('2d'),r=rr(kind.length*131+v*17+7),cx=64,cy=64,i,a;
  function circ(x,y,rad,fill){g.beginPath();g.arc(x,y,rad,0,TAU);g.fillStyle=fill;g.fill();}
  function rg(x,y,r0,r1,c0,c1){var gr=g.createRadialGradient(x,y,r0,cx,cy,r1);gr.addColorStop(0,c0);gr.addColorStop(1,c1);return gr;}
  function poly(n,rad,jit){g.beginPath();for(var k=0;k<n;k++){var an=k/n*TAU,rd=rad*(1-jit+r()*jit*2);g[k?'lineTo':'moveTo'](cx+Math.cos(an)*rd,cy+Math.sin(an)*rd);}g.closePath();}
  function r(){return rrn();}var rrn=rr(kind.length*131+v*17+7);
  var cA=pal.treeA,cB=pal.treeB,cc;
  switch(kind){
   case 'cherry':case 'jungle':case 'gum':{
     var base=kind==='cherry'?(pal.cherryA||'#f3a9c0'):(kind==='gum'?pal.treeB:pal.treeA),hi=kind==='cherry'?(pal.cherryB||'#ffd9e5'):(kind==='gum'?'#cfe0a8':pal.treeB);
     circ(cx,cy,58,rg(46,42,4,62,rgb(shade(base,.18)),rgb(shade(base,-.35))));
     for(i=0;i<(kind==='jungle'?12:9);i++){a=r()*TAU;var d=r()*34;circ(cx+Math.cos(a)*d,cy+Math.sin(a)*d,12+r()*14,rgb(mixc(base,hi,.35+r()*.5),.55));}
     for(i=0;i<8;i++){a=r()*TAU;var d2=r()*40;circ(cx+Math.cos(a)*d2-6,cy+Math.sin(a)*d2-8,5+r()*7,rgb(shade(hi,.15),.5));}
     if(kind==='jungle'){g.strokeStyle=rgb(shade(base,-.4),.5);g.lineWidth=3;for(i=0;i<6;i++){a=r()*TAU;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*54,cy+Math.sin(a)*54);g.stroke();}}
     break;}
   case 'pine':{
     for(var ring=0;ring<3;ring++){var rad=58-ring*14,cl=shade(cA,-.3+ring*.18);g.beginPath();for(i=0;i<20;i++){a=i/20*TAU+ring*.2;var rd=(i%2?rad*.55:rad);g[i?'lineTo':'moveTo'](cx+Math.cos(a)*rd,cy+Math.sin(a)*rd);}g.closePath();g.fillStyle=rgb(cl);g.fill();}
     circ(cx-4,cy-4,8,rgb(shade(cB,.2),.8));
     g.fillStyle='rgba(255,255,255,.55)';for(i=0;i<9;i++){a=r()*TAU;var q=r()*40;circ(cx+Math.cos(a)*q,cy+Math.sin(a)*q,3+r()*3,'rgba(255,255,255,.5)');}
     break;}
   case 'palm':{
     for(i=0;i<9;i++){a=i/9*TAU+r()*.2;g.save();g.translate(cx,cy);g.rotate(a);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(26,-16,60,0);g.quadraticCurveTo(26,16,0,0);g.fillStyle=rgb(i%2?cA:cB);g.fill();g.strokeStyle=rgb(shade(cA,-.35));g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(56,0);g.stroke();g.restore();}
     circ(cx,cy,7,'#6b4a2a');circ(cx-3,cy-2,4,'#8a6238');
     break;}
   case 'acacia':{
     g.save();g.translate(cx,cy);g.scale(1,.78);
     for(i=0;i<3;i++){circ(0,0,60-i*10,rgb(shade(cA,-.25+i*.18)));}
     for(i=0;i<10;i++){a=r()*TAU;var q2=r()*34;circ(Math.cos(a)*q2,Math.sin(a)*q2,9+r()*9,rgb(mixc(cA,cB,r()),.5));}
     g.restore();break;}
   case 'bamboo':{
     for(i=0;i<9;i++){a=r()*TAU;var q3=r()*30;var px=cx+Math.cos(a)*q3,py=cy+Math.sin(a)*q3;circ(px,py,17,rgb(shade(cA,-.1+r()*.2),.9));circ(px-3,py-3,8,rgb(shade(cB,.2),.8));}
     break;}
   case 'poplar':{circ(cx,cy,48,rg(50,46,3,52,rgb(shade(cB,.1)),rgb(shade(cA,-.45))));g.strokeStyle=rgb(shade(cA,-.5),.6);g.lineWidth=2;for(i=0;i<5;i++){g.beginPath();g.moveTo(cx+(i-2)*14,cy-40);g.lineTo(cx+(i-2)*8,cy+40);g.stroke();}break;}
   case 'cactus':{
     var gcol=rgb([88,140,76]),gd=rgb([54,98,52]);
     function cap(x0,y0,x1,y1,w){g.lineCap='round';g.strokeStyle=gd;g.lineWidth=w+6;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();g.strokeStyle=gcol;g.lineWidth=w;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();}
     cap(cx,cy-50,cx,cy+50,26);cap(cx-40,cy-4,cx-8,cy-4,16);cap(cx-40,cy-4,cx-40,cy-30,16);cap(cx+8,cy+10,cx+40,cy+10,16);cap(cx+40,cy+10,cx+40,cy-22,16);
     break;}
   case 'rock':case 'basalt':case 'boulder':case 'kopje':{
     var rc=kind==='basalt'?pal.rock:kind==='kopje'?[132,110,88]:(pal.rock||'#8d8d88'),rcol=typeof rc==='string'?hex(rc):rc;
     if(kind==='boulder')rcol=[150,152,158];
     poly(9,54,0.22);g.fillStyle=rg(46,40,4,64,rgb(shade(rcol,.3)),rgb(shade(rcol,-.4)));g.fill();
     g.strokeStyle=rgb(shade(rcol,-.5),.6);g.lineWidth=2;g.stroke();
     g.strokeStyle=rgb(shade(rcol,.4),.55);g.lineWidth=3;for(i=0;i<4;i++){a=r()*TAU;g.beginPath();g.moveTo(cx+Math.cos(a)*10,cy+Math.sin(a)*10);g.lineTo(cx+Math.cos(a)*40,cy+Math.sin(a)*40);g.stroke();}
     if(kind==='kopje'||kind==='boulder'){circ(cx+12,cy+14,16,'rgba(70,120,60,.55)');}
     break;}
   case 'termite':{circ(cx,cy,52,rg(46,40,3,60,'#d98a58','#7a3a22'));circ(cx-6,cy-6,26,rgb([200,110,70],.7));circ(cx-8,cy-8,10,rgb([230,150,100],.8));break;}
   case 'lantern':{circ(cx,cy,50,rg(50,46,3,56,'#b9b9b2','#5e5e5a'));circ(cx,cy,26,'#3d3a36');circ(cx,cy,19,'#ffd27a');circ(cx-4,cy-4,9,'#fff3c4');break;}
   case 'sphinx':{g.save();g.translate(cx,cy);g.beginPath();g.moveTo(-52,-24);g.lineTo(30,-24);g.quadraticCurveTo(52,-24,52,0);g.quadraticCurveTo(52,24,30,24);g.lineTo(-52,24);g.closePath();g.fillStyle=rg(-20,-10,3,70,'#e6cf98','#a98f58');g.fill();circ(36,0,17,'#d9c086');circ(34,-2,8,'#c7ac70');g.restore();break;}
   case 'pagoda':{
     var cols=['#7b2a20','#b3382a','#d9a840'];
     for(i=0;i<3;i++){var sz=58-i*16;g.save();g.translate(cx,cy);g.rotate(PI/4*(i%2?0:0));g.fillStyle=cols[i%3];g.fillRect(-sz,-sz,sz*2,sz*2);g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.moveTo(-sz,-sz);g.lineTo(sz,sz);g.lineTo(-sz,sz);g.closePath();g.fill();g.strokeStyle='rgba(255,226,170,.7)';g.lineWidth=3;g.strokeRect(-sz,-sz,sz*2,sz*2);g.restore();}
     circ(cx,cy,7,'#f4d36a');break;}
   case 'taiko':{circ(cx,cy,54,'#a62b22');circ(cx,cy,44,rg(44,40,3,50,'#f1dcae','#c9a470'));g.fillStyle='#4a2a1a';for(i=0;i<12;i++){a=i/12*TAU;circ(cx+Math.cos(a)*48,cy+Math.sin(a)*48,3.2,'#4a2a1a');}circ(cx,cy,10,'#a62b22');break;}
   case 'mushroom':{circ(cx,cy,56,rg(44,40,3,62,'#e8503f','#8d1f1a'));var sp=[[-22,-10,10],[18,-24,8],[20,14,11],[-8,24,7],[0,-4,6]];sp.forEach(function(q){circ(cx+q[0],cy+q[1],q[2],'#fff6e6');});break;}
   case 'tiki':{circ(cx,cy,50,rg(46,42,3,56,'#8a5a34','#3d2414'));circ(cx,cy,26,'#2a1a10');circ(cx,cy,19,'#ff9a2a');circ(cx-2,cy-3,10,'#ffe27a');break;}
   case 'uluru':{poly(14,58,0.1);g.fillStyle=rg(40,36,4,70,'#d9703c','#7a2a14');g.fill();g.strokeStyle='rgba(60,15,5,.5)';g.lineWidth=3;for(i=0;i<9;i++){a=-0.9+i*0.22;g.beginPath();g.moveTo(cx-50*Math.cos(a)*.3-30,cy-50);g.quadraticCurveTo(cx+r()*30-15,cy,cx+r()*40-20+i*3-15,cy+52);g.stroke();}g.strokeStyle='rgba(255,190,130,.4)';g.lineWidth=2;for(i=0;i<5;i++){g.beginPath();g.moveTo(cx-40+r()*80,cy-44);g.quadraticCurveTo(cx-20+r()*40,cy,cx-40+r()*80,cy+44);g.stroke();}break;}
   case 'volcano':{circ(cx,cy,58,rg(44,40,3,66,'#6a6460','#2c2826'));circ(cx,cy,24,'#2a1a14');circ(cx,cy,18,rg(cx,cy,1,18,'#ffd25a','#ff4a14'));g.strokeStyle='rgba(255,100,30,.5)';g.lineWidth=3;for(i=0;i<7;i++){a=r()*TAU;g.beginPath();g.moveTo(cx+Math.cos(a)*20,cy+Math.sin(a)*20);g.lineTo(cx+Math.cos(a+.2)*52,cy+Math.sin(a+.2)*52);g.stroke();}break;}
   case 'chalet':{g.fillStyle='#6a4430';g.fillRect(8,24,112,80);g.fillStyle='#8a5a3a';g.fillRect(8,24,112,40);g.strokeStyle='rgba(0,0,0,.3)';g.lineWidth=2;for(i=1;i<8;i++){g.beginPath();g.moveTo(8+i*14,24);g.lineTo(8+i*14,104);g.stroke();}g.fillStyle='#3a2a22';g.fillRect(60,24,8,80);g.fillStyle='#b9a99a';g.fillRect(92,34,14,14);break;}
   case 'pyramid':{var h2=64;g.fillStyle='#e0c07a';g.fillRect(0,0,N,N);g.fillStyle='#f0d594';g.beginPath();g.moveTo(0,0);g.lineTo(N,0);g.lineTo(h2,h2);g.fill();g.fillStyle='#b78f50';g.beginPath();g.moveTo(N,0);g.lineTo(N,N);g.lineTo(h2,h2);g.fill();g.fillStyle='#caa563';g.beginPath();g.moveTo(0,N);g.lineTo(N,N);g.lineTo(h2,h2);g.fill();g.fillStyle='#9a7a40';g.beginPath();g.moveTo(0,0);g.lineTo(0,N);g.lineTo(h2,h2);g.fill();g.strokeStyle='rgba(80,50,20,.35)';g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(N,N);g.moveTo(N,0);g.lineTo(0,N);g.stroke();break;}
   default:circ(cx,cy,50,'#777');
  }
  return c;
}

/* ---------- ground ---------- */
function pathPoly(g,pts){g.beginPath();for(var i=0;i<pts.length;i++)g[i?'lineTo':'moveTo'](pts[i][0],pts[i][1]);g.closePath();}
function pathLine(g,pts){g.beginPath();for(var i=0;i<pts.length;i++)g[i?'lineTo':'moveTo'](pts[i][0],pts[i][1]);}
function zonePath(g,z){if(z.band){pathLine(g,z.pts);}else{pathPoly(g,z.pts);}}

function buildGround(h){
  var pal=h.pal,W=Math.ceil((h.w+MARGIN*2)*PPM),Ht=Math.ceil((h.h+MARGIN*2)*PPM);
  var c=newCanvas(W,Ht),g=c.getContext('2d'),r=rr(500+h.index*13),i,x,y;
  g.scale(PPM,PPM);g.translate(MARGIN,MARGIN);
  g.lineJoin='round';g.lineCap='round';
  // out-of-bounds
  var os=OOB[h.id]||'forest',ob=pal.oob;
  g.fillStyle=ob;g.fillRect(-MARGIN,-MARGIN,h.w+2*MARGIN,h.h+2*MARGIN);
  if(os==='forest'){for(i=0;i<1100;i++){x=-MARGIN+r()*(h.w+2*MARGIN);y=-MARGIN+r()*(h.h+2*MARGIN);g.fillStyle=rgb(shade(ob,r()*.5-.25),.8);g.beginPath();g.arc(x,y,1.4+r()*2.2,0,TAU);g.fill();}}
  else if(os==='dune'){for(i=0;i<260;i++){x=-MARGIN+r()*(h.w+2*MARGIN);y=-MARGIN+r()*(h.h+2*MARGIN);g.strokeStyle=rgb(shade(ob,r()*.4-.2),.55);g.lineWidth=0.4+r()*0.7;g.beginPath();g.arc(x,y,3+r()*10,PI*(.1+r()*.3),PI*(.7+r()*.3));g.stroke();}}
  else if(os==='rock'){for(i=0;i<420;i++){x=-MARGIN+r()*(h.w+2*MARGIN);y=-MARGIN+r()*(h.h+2*MARGIN);g.fillStyle=rgb(shade(ob,r()*.7-.25),.85);g.beginPath();g.arc(x,y,1+r()*2.6,0,TAU);g.fill();}}
  else if(os==='ocean'){for(i=0;i<300;i++){x=-MARGIN+r()*(h.w+2*MARGIN);y=-MARGIN+r()*(h.h+2*MARGIN);g.strokeStyle='rgba(255,255,255,'+(0.08+r()*0.12)+')';g.lineWidth=0.25;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+2,y-0.8,x+4,y);g.stroke();}}
  // in-bounds base
  var base=h.base==='rough'?pal.rough:pal.ground;
  g.fillStyle=base;g.fillRect(0,0,h.w,h.h);
  for(i=0;i<Math.round(h.w*h.h/14);i++){x=r()*h.w;y=r()*h.h;g.fillStyle=rgb(h.base==='rough'?shade(pal.rough,r()*.3-.15):mixc(pal.ground,pal.ground2,r()),.5);g.beginPath();g.arc(x,y,0.6+r()*2.4,0,TAU);g.fill();}
  if(h.base!=='rough'){for(i=0;i<Math.floor(h.h/6);i++){if(i%2){g.fillStyle='rgba(255,255,255,.045)';g.fillRect(0,i*6,h.w,6);}}}
  g.strokeStyle=rgb(shade(base,-.25),.4);g.lineWidth=0.12;
  for(i=0;i<Math.round(h.w*h.h/7);i++){x=r()*h.w;y=r()*h.h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*.5,y-0.35-r()*.4);g.stroke();}
  // hills and dips: soft shading, contour rings, downhill chevrons
  if(h.hills&&h.hills.length){h.hills.forEach(function(p){
    var R3=p.s*2,up=p.a>0,m=Math.min(1,Math.abs(p.a)/2);
    var gr=g.createRadialGradient(p.x-R3*0.22,p.y-R3*0.22,0,p.x,p.y,R3);
    if(up){gr.addColorStop(0,'rgba(255,255,215,'+(0.42*m+0.12).toFixed(3)+')');gr.addColorStop(1,'rgba(255,255,220,0)');}else{gr.addColorStop(0,'rgba(8,24,16,'+(0.38*m+0.12).toFixed(3)+')');gr.addColorStop(1,'rgba(10,30,20,0)');}
    g.fillStyle=gr;g.fillRect(p.x-R3,p.y-R3,R3*2,R3*2);
    g.strokeStyle='rgba(20,40,20,.26)';g.lineWidth=0.26;[0.4,0.8,1.2].forEach(function(k){g.beginPath();g.arc(p.x,p.y,p.s*k,0,TAU);g.stroke();});
    g.strokeStyle='rgba(20,40,20,.5)';g.lineWidth=0.3;
    for(var q=0;q<6;q++){var an=q/6*TAU+0.3,rr0=p.s*1.15,cx0=p.x+Math.cos(an)*rr0,cy0=p.y+Math.sin(an)*rr0,dir=up?an:an+PI,ux=Math.cos(dir),uy=Math.sin(dir);
      g.beginPath();g.moveTo(cx0-uy*0.7-ux*0.5,cy0+ux*0.7-uy*0.5);g.lineTo(cx0+ux*0.6,cy0+uy*0.6);g.lineTo(cx0+uy*0.7-ux*0.5,cy0-ux*0.7-uy*0.5);g.stroke();}
  });}
  // zones
  h.zones.forEach(function(z,zi){
    var st=z.style,ty=z.type,pts=z.pts;
    g.save();
    if(ty==='water'){
      var deep=pal.deep,sh=pal.water;
      if(z.band){g.strokeStyle=rgb(shade(pal.shore,-.1));g.lineWidth=z.w+1.6;zonePath(g,z);g.stroke();g.strokeStyle=deep;g.lineWidth=z.w;zonePath(g,z);g.stroke();g.strokeStyle=sh;g.lineWidth=z.w*0.55;zonePath(g,z);g.stroke();g.strokeStyle=rgb(shade(sh,.2),.45);g.lineWidth=z.w*0.2;zonePath(g,z);g.stroke();}
      else{zonePath(g,z);g.fillStyle=rgb(shade(pal.shore,-.1));g.strokeStyle=rgb(shade(pal.shore,-.1));g.lineWidth=1.6;g.stroke();g.fillStyle=deep;g.fill();g.save();g.clip();g.strokeStyle=sh;g.lineWidth=5.5;zonePath(g,z);g.stroke();g.strokeStyle=rgb(shade(sh,.25),.5);g.lineWidth=2;zonePath(g,z);g.stroke();g.restore();
        if(st==='frozen'||st==='lagoon'){}
      }
    } else if(ty==='lava'){
      g.strokeStyle='#1b1214';g.lineWidth=z.w+2.4;zonePath(g,z);g.stroke();g.strokeStyle='#4a2418';g.lineWidth=z.w+0.8;zonePath(g,z);g.stroke();
      g.strokeStyle='#ff5a1f';g.lineWidth=z.w*0.8;zonePath(g,z);g.stroke();g.strokeStyle='#ffa03a';g.lineWidth=z.w*0.4;zonePath(g,z);g.stroke();g.strokeStyle='#ffe27a';g.lineWidth=z.w*0.12;zonePath(g,z);g.stroke();
    } else if(ty==='void'){
      g.strokeStyle='#6b7078';g.lineWidth=z.w+2.4;zonePath(g,z);g.stroke();g.strokeStyle='#3a3f48';g.lineWidth=z.w+0.6;zonePath(g,z);g.stroke();g.strokeStyle='#14171c';g.lineWidth=z.w*0.8;zonePath(g,z);g.stroke();g.strokeStyle='#05070a';g.lineWidth=z.w*0.4;zonePath(g,z);g.stroke();
      g.strokeStyle='rgba(180,190,200,.35)';g.lineWidth=0.25;for(i=0;i<40;i++){var k=Math.floor(r()*(pts.length-1)),t=r();var px=lerp(pts[k][0],pts[k+1][0],t),py=lerp(pts[k][1],pts[k+1][1],t),sd=r()<.5?-1:1;g.beginPath();g.moveTo(px,py+sd*z.w*.5);g.lineTo(px+(r()-.5)*2,py+sd*(z.w*.5+0.8+r()*.8));g.stroke();}
    } else if(ty==='ice'){
      zonePath(g,z);g.fillStyle=pal.ice;g.fill();g.save();g.clip();g.strokeStyle='rgba(120,180,215,.5)';g.lineWidth=2.5;zonePath(g,z);g.stroke();
      g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=.14;for(i=0;i<26;i++){var bx=z.bb[0]+r()*(z.bb[2]-z.bb[0]),by=z.bb[1]+r()*(z.bb[3]-z.bb[1]);g.beginPath();g.moveTo(bx,by);for(var q=0;q<4;q++){bx+=(r()-.5)*4;by+=(r()-.5)*4;g.lineTo(bx,by);}g.stroke();}
      g.restore();g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=.3;zonePath(g,z);g.stroke();
    } else if(ty==='sand'){
      var sc=st==='beach'?'#f0e2b4':pal.sand;
      if(z.band){g.strokeStyle=rgb(shade(sc,-.12),.8);g.lineWidth=z.w+.6;zonePath(g,z);g.stroke();g.strokeStyle=sc;g.lineWidth=z.w;zonePath(g,z);g.stroke();}
      else{zonePath(g,z);g.fillStyle=sc;g.fill();g.strokeStyle=rgb(shade(sc,-.15),.6);g.lineWidth=.5;g.stroke();g.save();g.clip();
        g.strokeStyle=rgb(shade(sc,-.18),.5);g.lineWidth=.15;for(i=0;i<22;i++){var sx=z.bb[0]+r()*(z.bb[2]-z.bb[0]),sy=z.bb[1]+r()*(z.bb[3]-z.bb[1]);g.beginPath();g.arc(sx,sy,2+r()*3,PI*.1,PI*.9);g.stroke();}
        for(i=0;i<80;i++){g.fillStyle=rgb(shade(sc,r()*.3-.15),.7);g.fillRect(z.bb[0]+r()*(z.bb[2]-z.bb[0]),z.bb[1]+r()*(z.bb[3]-z.bb[1]),.2,.2);}g.restore();}
    } else if(ty==='rough'){
      zonePath(g,z);
      if(st==='tulip'){
        g.fillStyle=pal.rough;g.fill();g.save();g.clip();var cols=['#e8403a','#f6c933','#f08ab4','#9a4ac8','#ffffff','#f4852a'];var ci=0;
        for(x=z.bb[0];x<z.bb[2];x+=1.1){g.fillStyle=cols[(ci++)%cols.length];g.globalAlpha=.9;g.fillRect(x,z.bb[1],0.7,z.bb[3]-z.bb[1]);}
        g.globalAlpha=1;g.fillStyle='rgba(60,140,50,.35)';for(x=z.bb[0];x<z.bb[2];x+=1.1)g.fillRect(x+.7,z.bb[1],0.4,z.bb[3]-z.bb[1]);g.restore();
        zonePath(g,z);g.strokeStyle='rgba(40,90,30,.7)';g.lineWidth=.5;g.stroke();
      } else {
        var rc=h.base==='rough'?shade(pal.rough,-.15):pal.rough;g.fillStyle=rgb(rc);g.fill();g.strokeStyle=rgb(shade(rc,-.2),.6);g.lineWidth=.6;g.stroke();g.save();g.clip();
        g.strokeStyle=rgb(shade(rc,.28),.6);g.lineWidth=.14;for(i=0;i<Math.round((z.bb[2]-z.bb[0])*(z.bb[3]-z.bb[1])/1.6);i++){var tx=z.bb[0]+r()*(z.bb[2]-z.bb[0]),ty2=z.bb[1]+r()*(z.bb[3]-z.bb[1]);g.beginPath();g.moveTo(tx,ty2);g.lineTo(tx+(r()-.5)*.7,ty2-.5-r()*.6);g.stroke();}
        if(st==='scrub'||st==='moss'){for(i=0;i<Math.round((z.bb[2]-z.bb[0])*(z.bb[3]-z.bb[1])/18);i++){g.fillStyle=rgb(shade(rc,r()*.4-.1),.9);g.beginPath();g.arc(z.bb[0]+r()*(z.bb[2]-z.bb[0]),z.bb[1]+r()*(z.bb[3]-z.bb[1]),.4+r()*.8,0,TAU);g.fill();}}
        g.restore();}
    } else if(ty==='mud'){
      zonePath(g,z);g.fillStyle=pal.mud;g.fill();g.strokeStyle=rgb(shade(pal.mud,-.25),.6);g.lineWidth=.6;g.stroke();g.save();g.clip();for(i=0;i<30;i++){g.fillStyle=rgb(shade(pal.mud,r()*.5-.3),.6);g.beginPath();g.arc(z.bb[0]+r()*(z.bb[2]-z.bb[0]),z.bb[1]+r()*(z.bb[3]-z.bb[1]),.5+r()*1.4,0,TAU);g.fill();}g.restore();
    } else if(ty==='oob'){
      // out-of-bounds ground: darker, hatched, edged by a dashed white line with stakes (like the hole's own boundary)
      zonePath(g,z);
      if(z.band){g.strokeStyle=rgb(shade(pal.oob,-.1),.85);g.lineWidth=z.w;g.stroke();}
      else{g.fillStyle=rgb(shade(pal.oob,-.05),.9);g.fill();g.save();g.clip();g.strokeStyle='rgba(255,255,255,.12)';g.lineWidth=.35;for(x=z.bb[0]-40;x<z.bb[2]+40;x+=2.2){g.beginPath();g.moveTo(x,z.bb[1]);g.lineTo(x+(z.bb[3]-z.bb[1]),z.bb[3]);g.stroke();}g.restore();
        g.setLineDash([1.2,0.8]);g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=.26;zonePath(g,z);g.stroke();g.setLineDash([]);
        g.fillStyle='#fff';for(var oi=0;oi<pts.length;oi+=3){g.beginPath();g.arc(pts[oi][0],pts[oi][1],.32,0,TAU);g.fill();}}
    } else if(ty==='grass'){
      if(st==='bridge'){
        g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=z.w+.5;zonePath(g,z);g.stroke();
        var bc=h.id==='hawaii'?'#3a3a40':(h.id==='alps'?'#8a6a48':'#9a7a50');g.strokeStyle=bc;g.lineWidth=z.w;zonePath(g,z);g.stroke();
        g.strokeStyle=rgb(shade(bc,-.4),.7);g.lineWidth=.14;
        for(var s2=0;s2<pts.length-1;s2++){var ax=pts[s2][0],ay=pts[s2][1],bx2=pts[s2+1][0],by2=pts[s2+1][1],L=Math.hypot(bx2-ax,by2-ay),nx=-(by2-ay)/L,ny=(bx2-ax)/L;for(var d=0;d<L;d+=.85){var cx2=ax+(bx2-ax)*d/L,cy2=ay+(by2-ay)*d/L;g.beginPath();g.moveTo(cx2-nx*z.w/2,cy2-ny*z.w/2);g.lineTo(cx2+nx*z.w/2,cy2+ny*z.w/2);g.stroke();}}
        g.strokeStyle='rgba(255,255,255,.25)';g.lineWidth=.18;for(var s3=0;s3<pts.length-1;s3++){var ax3=pts[s3][0],ay3=pts[s3][1],bx3=pts[s3+1][0],by3=pts[s3+1][1],L3=Math.hypot(bx3-ax3,by3-ay3),nx3=-(by3-ay3)/L3,ny3=(bx3-ax3)/L3;[-1,1].forEach(function(sd){g.beginPath();g.moveTo(ax3+nx3*sd*z.w/2,ay3+ny3*sd*z.w/2);g.lineTo(bx3+nx3*sd*z.w/2,by3+ny3*sd*z.w/2);g.stroke();});}
      } else if(st==='trail'){
        g.strokeStyle=rgb(shade(pal.path,-.3),.8);g.lineWidth=z.w+.8;zonePath(g,z);g.stroke();g.strokeStyle=pal.path;g.lineWidth=z.w;zonePath(g,z);g.stroke();
        g.strokeStyle=rgb(shade(pal.path,.18),.5);g.lineWidth=z.w*.55;zonePath(g,z);g.stroke();
        g.strokeStyle=rgb(shade(pal.path,-.2),.4);g.lineWidth=.12;for(i=0;i<500;i++){var k2=Math.floor(r()*(pts.length-1)),t2=r(),ppx=lerp(pts[k2][0],pts[k2+1][0],t2)+(r()-.5)*z.w*.9,ppy=lerp(pts[k2][1],pts[k2+1][1],t2)+(r()-.5)*z.w*.9;g.beginPath();g.moveTo(ppx,ppy);g.lineTo(ppx+(r()-.5)*.6,ppy-.35-r()*.3);g.stroke();}
      } else {
        zonePath(g,z);g.fillStyle='rgba(0,0,0,.3)';g.fill();g.save();g.translate(0,0);zonePath(g,z);g.fillStyle=pal.island;g.fill();g.strokeStyle=rgb(shade(pal.island,-.3),.8);g.lineWidth=.3;g.stroke();g.restore();
        if(st==='lily'){g.strokeStyle='rgba(20,60,20,.6)';g.lineWidth=.15;var cxl=(z.bb[0]+z.bb[2])/2,cyl=(z.bb[1]+z.bb[3])/2;g.beginPath();g.moveTo(cxl,cyl);g.lineTo(z.bb[2],cyl-.4);g.stroke();g.fillStyle='#f6a0c4';g.beginPath();g.arc(cxl+.5,cyl-.3,.35,0,TAU);g.fill();}
      }
    }
    g.restore();
  });
  // wind tunnels: a pale band with chevrons pointing the way the wind is channelled
  (h.tunnels||[]).forEach(function(t){
    g.save();g.strokeStyle='rgba(225,240,255,.12)';g.lineWidth=t.w;g.lineCap='round';g.beginPath();t.pts.forEach(function(p,j){if(j)g.lineTo(p[0],p[1]);else g.moveTo(p[0],p[1]);});g.stroke();
    var ux=Math.cos(t.dir),uy=Math.sin(t.dir);g.strokeStyle='rgba(235,245,255,.42)';g.lineWidth=.3;
    for(var j=0;j<t.pts.length-1;j++){var a=t.pts[j],b=t.pts[j+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(var d=3;d<L;d+=7){var cx=a[0]+(b[0]-a[0])*d/L,cy=a[1]+(b[1]-a[1])*d/L;
      for(var k=-1;k<=1;k+=2){var ox=cx+(-uy)*k*t.w*0.22,oy=cy+ux*k*t.w*0.22;g.beginPath();g.moveTo(ox-ux*.9-uy*.8,oy-uy*.9+ux*.8);g.lineTo(ox+ux*.5,oy+uy*.5);g.lineTo(ox-ux*.9+uy*.8,oy-uy*.9-ux*.8);g.stroke();}}}
    g.restore();});
  // mando miss lines: dashed red from the post across the side you may not pass
  h.obs.forEach(function(o){if(o.k!=='mando')return;g.save();g.setLineDash([1,0.7]);g.strokeStyle='rgba(220,40,40,.8)';g.lineWidth=.3;g.beginPath();g.moveTo(o.x,o.y);g.lineTo(o.x+o.mx*o.L,o.y+o.my*o.L);g.stroke();g.setLineDash([]);
    if(o.dz){g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=.2;g.strokeRect(o.dz[0]-1.5,o.dz[1]-1,3,2);g.fillStyle='#fff';g.font='bold 0.8px sans-serif';g.textAlign='center';g.fillText('DZ',o.dz[0],o.dz[1]+0.3);}
    g.restore();});
  // tee pad and basket pad
  g.save();g.translate(h.tee.x,h.tee.y);g.fillStyle='rgba(0,0,0,.28)';g.fillRect(-1.9,-0.75,3.8,1.9);g.fillStyle='#32363d';g.fillRect(-1.8,-0.9,3.6,1.8);g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=.12;g.strokeRect(-1.8,-0.9,3.6,1.8);
  g.fillStyle='#fff';g.font='bold 0.9px sans-serif';g.textAlign='center';g.fillText('TEE',0,0.3);g.restore();
  g.beginPath();g.arc(h.basket.x,h.basket.y,1.6,0,TAU);g.fillStyle='rgba(255,255,255,.28)';g.fill();g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=.12;g.stroke();
  // OB boundary
  g.setLineDash([1.2,0.8]);g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=.22;g.strokeRect(0,0,h.w,h.h);g.setLineDash([]);
  g.fillStyle='#fff';for(x=0;x<=h.w;x+=10){[0,h.h].forEach(function(yy){g.beginPath();g.arc(x,yy,.32,0,TAU);g.fill();});}for(y=0;y<=h.h;y+=10){[0,h.w].forEach(function(xx){g.beginPath();g.arc(xx,y,.32,0,TAU);g.fill();});}
  return c;
}

/* ---------- prepare ---------- */
function prepare(h){
  if(h.cache)return h.cache;
  var c={ground:buildGround(h),sprites:{},lights:[]};
  h.obs.forEach(function(o){if(o.k==='round'||o.k==='pyr'){var key=o.kind+'_'+(o.v%4);if(!c.sprites[key])c.sprites[key]=sprite(o.kind,o.v%4,h.pal);}});
  // lights
  h.obs.forEach(function(o){
    if(o.light)c.lights.push({x:o.x,y:o.y,r:o.light[0],col:o.light[1],a:.9,flick:1});
    if(o.k==='windmill')c.lights.push({x:o.x,y:o.y,r:10,col:'#ffd27a',a:.55});
    if(o.k==='orbiter'&&(o.kind==='wisp'||o.kind==='drone'))c.lights.push({x:o.x,y:o.y,r:6,col:o.kind==='wisp'?'#ff9a3a':'#8fe0ff',a:.6,orb:o});
    if(o.k==='geyser'&&o.hot)c.lights.push({x:o.x,y:o.y,r:11,col:'#ff7a2a',a:.9,geyser:o});
  });
  h.zones.forEach(function(z){if(z.type==='lava'){for(var i=0;i<z.pts.length-1;i++){var a=z.pts[i],b=z.pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/9));for(var k=0;k<n;k++){var t=(k+.5)/n;c.lights.push({x:lerp(a[0],b[0],t),y:lerp(a[1],b[1],t),r:z.w*1.5+4,col:'#ff5a1f',a:.75,flick:1});}}}});
  c.fireflies=[];if(FIREFLY[h.id]){var r=rr(900+h.index);for(var i2=0;i2<34;i2++)c.fireflies.push({x:r()*h.w,y:r()*h.h,ph:r()*TAU,sp:.3+r()*.6,rad:2+r()*5});}
  h.cache=c;return c;
}

/* ---------- particles ---------- */
function initParticles(h,V){
  var n={petals:44,dust:34,snow:110,rain:150,pollen:40,leaves:30,embers:60,none:0}[h.weather]||0,P=[];
  for(var i=0;i<n;i++)P.push({x:Math.random()*V.w,y:Math.random()*V.h,z:Math.random(),ph:Math.random()*TAU});
  return P;
}
function updateParticles(P,h,V,dt,wind,tm){
  var type=h.weather,wx=wind.x*7,wy=wind.y*7;
  for(var i=0;i<P.length;i++){
    var p=P[i],k=0.5+p.z;
    switch(type){
      case 'snow':p.x+=(wx*0.5+Math.sin(tm+p.ph)*12)*k*dt;p.y+=(26+30*k)*dt;break;
      case 'rain':p.x+=(wx*0.4-40)*dt;p.y+=(560+p.z*200)*dt;break;
      case 'petals':p.x+=(wx*1.3+18)*k*dt;p.y+=(16+Math.sin(tm*1.6+p.ph)*10)*k*dt;break;
      case 'dust':p.x+=(wx*5)*k*dt;p.y+=(wy*3+Math.sin(tm+p.ph)*6)*dt;break;
      case 'pollen':p.x+=(wx*.8+Math.sin(tm*.7+p.ph)*10)*dt;p.y+=Math.cos(tm*.5+p.ph)*7*dt;break;
      case 'leaves':p.x+=(wx*1.6+10)*k*dt;p.y+=(12+Math.sin(tm*2+p.ph)*14)*k*dt;break;
      case 'embers':p.x+=(wx*.8+Math.sin(tm+p.ph)*14)*k*dt;p.y-=(22+24*k)*dt;break;
    }
    if(p.x>V.w+30)p.x=-20;if(p.x<-30)p.x=V.w+20;if(p.y>V.h+30)p.y=-20;if(p.y<-30)p.y=V.h+20;
  }
}

function drawWindStreaks(ctx,V,wind,tm){
  var sp=wind.sp;if(sp<0.6)return;
  var n=Math.min(46,Math.round(10+sp*6)),ang=Math.atan2(wind.y*.6,wind.x),ca=Math.cos(ang),sa=Math.sin(ang),len=26+sp*11,vel=(80+sp*70);
  ctx.save();ctx.lineCap='round';
  for(var i=0;i<n;i++){
    var s1=(i*0.6180339)%1,s2=(i*0.7548776+.3)%1,s3=(i*0.5698403)%1;
    var span=V.w+V.h+200,u=((tm*vel*(0.7+s3*.6)/span)+s1)%1;
    var x=-100+u*span*ca+(ca<0?V.w+200:0)+s2*V.h*-sa*1.0,y=s2*V.h+u*span*sa*0.6;
    var cxp=((x%(V.w+200))+(V.w+200))%(V.w+200)-100,cyp=((y%V.h)+V.h)%V.h;
    var a=0.10+0.22*Math.min(1,sp/6)*(0.4+s3*.6);
    ctx.strokeStyle='rgba(255,255,255,'+a.toFixed(2)+')';ctx.lineWidth=1+s3*1.2;
    ctx.beginPath();ctx.moveTo(cxp,cyp);ctx.quadraticCurveTo(cxp+ca*len*.5,cyp+sa*len*.5+Math.sin(tm*2+i)*3,cxp+ca*len,cyp+sa*len*.6);ctx.stroke();
  }
  ctx.restore();
}
function drawParticles(ctx,P,h,V,tm,L){
  var type=h.weather,i,p;
  ctx.save();
  for(i=0;i<P.length;i++){
    p=P[i];var k=0.5+p.z;
    switch(type){
      case 'snow':ctx.fillStyle='rgba(255,255,255,'+(0.5+p.z*.4)+')';ctx.beginPath();ctx.arc(p.x,p.y,1.1+p.z*2,0,TAU);ctx.fill();break;
      case 'rain':ctx.strokeStyle='rgba(190,215,235,'+(0.25+p.z*.2)+')';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+3,p.y+14*k);ctx.stroke();break;
      case 'petals':ctx.fillStyle='rgba(255,196,214,.9)';ctx.beginPath();ctx.ellipse(p.x,p.y,3.2*k,1.8*k,Math.sin(tm+p.ph),0,TAU);ctx.fill();break;
      case 'dust':ctx.strokeStyle='rgba(240,220,170,'+(0.1+p.z*.14)+')';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-24*k,p.y-3);ctx.stroke();break;
      case 'pollen':ctx.fillStyle='rgba(255,236,150,.55)';ctx.beginPath();ctx.arc(p.x,p.y,1.4+p.z,0,TAU);ctx.fill();break;
      case 'leaves':ctx.fillStyle=p.z>.5?'rgba(190,140,60,.85)':'rgba(120,160,60,.85)';ctx.beginPath();ctx.ellipse(p.x,p.y,3.6*k,1.8*k,tm*2+p.ph,0,TAU);ctx.fill();break;
      case 'embers':ctx.fillStyle='rgba(255,'+(120+p.z*100|0)+',40,'+(0.45+p.z*.45)+')';ctx.beginPath();ctx.arc(p.x,p.y,1+p.z*1.8,0,TAU);ctx.fill();break;
    }
  }
  ctx.restore();
}

/* ---------- animals ---------- */
var ANI={camel:{col:'#c9a165',len:2.4,wid:1.0,head:.7,hump:1},elephant:{col:'#8f8f98',len:3.6,wid:2.3,head:1.1,ear:1,trunk:1},zebra:{col:'#f4f4f0',len:1.7,wid:.7,head:.5,stripe:1},kangaroo:{col:'#b27c4c',len:1.5,wid:.7,head:.45,hop:1},cow:{col:'#f2f2ee',len:2.0,wid:.9,head:.6,spots:1}};
function drawAnimal(ctx,o,p,clock){
  var a=ANI[o.kind]||ANI.cow,dir=Math.sign(o.bx-o.ax||1)*Math.sign(p.dir||1),hop=0;
  if(a.hop){hop=Math.abs(Math.sin(clock*TAU/ (o.period/5)+o.phase))*1.5;}
  var cx=p.x,cy=p.y-hop*T;
  var ang=Math.atan2(o.by-o.ay,o.bx-o.ax);if(dir<0)ang+=PI;
  ctx.save();ctx.translate(cx,cy-0.5*T*(o.h||1.5));ctx.rotate(ang);
  var sw=Math.sin(clock*TAU/ (o.period/ (o.kind==='elephant'?10:14)) + o.phase)*0.35;
  ctx.fillStyle='rgba(0,0,0,.2)';
  // legs
  ctx.fillStyle=rgb(shade(a.col,-.35));[[-.3,-1],[-.3,1],[.3,-1],[.3,1]].forEach(function(l,i){ctx.fillRect(l[0]*a.len-0.1+(i%2?sw:-sw)*0.5,l[1]*a.wid*.45-.12,.28,.24);});
  if(a.ear){ctx.fillStyle=rgb(shade(a.col,-.15));ctx.beginPath();ctx.ellipse(a.len*.28,-a.wid*.62,.7,.9,0,0,TAU);ctx.ellipse(a.len*.28,a.wid*.62,.7,.9,0,0,TAU);ctx.fill();}
  ctx.fillStyle=a.col;ctx.beginPath();ctx.ellipse(0,0,a.len/2,a.wid/2,0,0,TAU);ctx.fill();
  if(a.hump){ctx.fillStyle=rgb(shade(a.col,-.12));ctx.beginPath();ctx.ellipse(-.1,0,.45,.42,0,0,TAU);ctx.fill();}
  if(a.stripe){ctx.strokeStyle='#222';ctx.lineWidth=.1;for(var i=-3;i<=3;i++){ctx.beginPath();ctx.moveTo(i*.2,-.35);ctx.lineTo(i*.2,.35);ctx.stroke();}}
  if(a.spots){ctx.fillStyle='#222';ctx.beginPath();ctx.arc(-.3,.1,.22,0,TAU);ctx.arc(.25,-.15,.2,0,TAU);ctx.fill();}
  ctx.fillStyle=rgb(shade(a.col,-.1));ctx.beginPath();ctx.ellipse(a.len/2+a.head*.35,0,a.head*.5,a.head*.38,0,0,TAU);ctx.fill();
  if(a.trunk){ctx.strokeStyle=rgb(shade(a.col,-.1));ctx.lineWidth=.45;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(a.len/2+.8,0);ctx.quadraticCurveTo(a.len/2+1.7,.5+sw,a.len/2+2.1,.2);ctx.stroke();}
  if(a.hop){ctx.strokeStyle=rgb(shade(a.col,-.2));ctx.lineWidth=.22;ctx.beginPath();ctx.moveTo(-a.len/2,0);ctx.quadraticCurveTo(-a.len/2-.8,.3,-a.len/2-1.3,-.2);ctx.stroke();}
  ctx.restore();
}

/* ---------- main frame ---------- */
function drawDisc(ctx,x,y,z,bank,heading,disc,tm,scale,alpha){
  var rd=Math.max(0.55,5.5/scale),yy=y-z*T;
  ctx.save();ctx.globalAlpha=alpha==null?1:alpha;ctx.translate(x,yy);ctx.rotate(heading||0);
  var ry=rd*Math.max(0.35,Math.cos((bank||0)*0.85));
  ctx.fillStyle=disc.color;ctx.beginPath();ctx.ellipse(0,0,rd,ry,0,0,TAU);ctx.fill();
  ctx.strokeStyle=disc.rim;ctx.lineWidth=rd*.28;ctx.beginPath();ctx.ellipse(0,0,rd*.85,ry*.85,0,0,TAU);ctx.stroke();
  ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=rd*.1;ctx.beginPath();ctx.ellipse(0,0,rd,ry,0,0,TAU);ctx.stroke();
  var a=tm*26;ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=rd*.14;for(var i=0;i<3;i++){var an=a+i*TAU/3;ctx.beginPath();ctx.moveTo(Math.cos(an)*rd*.25,Math.sin(an)*ry*.25);ctx.lineTo(Math.cos(an)*rd*.75,Math.sin(an)*ry*.75);ctx.stroke();}
  ctx.restore();
}

function drawPlayer(ctx,pl,tm,scale,night,disc){
  var x=pl.x,y=pl.y,f=pl.face,sw=pl.swing||0,mv=pl.moving?Math.sin(tm*14)*.25:0;
  ctx.save();ctx.translate(x,y-0.2);
  ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(0.1,0.35,.75,.38,0,0,TAU);ctx.fill();
  ctx.rotate(f);
  // legs
  ctx.fillStyle='#2b3550';ctx.fillRect(-.28+mv,-.5,.55,.3);ctx.fillRect(-.28-mv,.2,.55,.3);
  // arms
  var arm=sw>0?(-1.8+sw*3.6):0;
  ctx.fillStyle='#e9b98f';
  ctx.save();ctx.rotate(arm*0.4);ctx.fillRect(0,.28,.75,.2);ctx.restore();
  ctx.fillRect(0,-.5,.5,.2);
  // torso
  ctx.fillStyle='#d23c2f';ctx.beginPath();ctx.ellipse(0,0,.34,.62,0,0,TAU);ctx.fill();
  ctx.fillStyle='#f4f6f8';ctx.fillRect(-.12,-.62,.1,1.24);
  // head and cap
  ctx.fillStyle='#e9b98f';ctx.beginPath();ctx.arc(.05,0,.27,0,TAU);ctx.fill();
  ctx.fillStyle='#2a5db0';ctx.beginPath();ctx.arc(.02,0,.28,PI*.55,PI*1.45,true);ctx.fill();ctx.fillRect(.18,-.24,.3,.48);
  if(night>0.3){ctx.fillStyle='#fff6c0';ctx.beginPath();ctx.arc(.36,0,.1,0,TAU);ctx.fill();}
  ctx.restore();
  if(!pl.holding&&disc&&pl.showDisc){drawDisc(ctx,x+Math.cos(f)*.6,y+Math.sin(f)*.2-0.4,0.5,0,f,disc,tm,scale);}
}

function drawBasket(ctx,b,tm,windAng,scale,L){
  var x=b.x,y=b.y;
  // flag pole
  ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=.1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-12*T);ctx.stroke();
  var wv=windAng||{x:1,y:0,sp:1},wsp=wv.sp||0,wa=Math.atan2(wv.y,wv.x),wl=Math.min(5,0.9+wsp*0.6),fl=Math.sin(tm*(5+wsp))*(.12+wsp*.07),ytop=y-12*T;
  var tx=x+Math.cos(wa)*wl,ty=ytop+Math.sin(wa)*wl*.55+Math.max(0,1.4-wsp*.25);
  ctx.fillStyle='#ffc400';ctx.beginPath();ctx.moveTo(x,ytop);ctx.quadraticCurveTo((x+tx)/2,(ytop+ty)/2+fl*2,tx,ty+fl);ctx.lineTo(x+Math.cos(wa)*wl*.12,ytop+1.9);ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(x+.3,y+.3,.9,.45,0,0,TAU);ctx.fill();
  // pole + tray
  ctx.strokeStyle='#b9bfc9';ctx.lineWidth=.16;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-1.45*T);ctx.stroke();
  ctx.fillStyle='#9aa3b2';ctx.beginPath();ctx.ellipse(x,y-.2*T,.78,.78*.55,0,0,TAU);ctx.fill();
  // chains
  ctx.strokeStyle='rgba(230,235,245,.9)';ctx.lineWidth=.07;
  for(var i=0;i<12;i++){var a=i/12*TAU;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*.78,y-1.4*T+Math.sin(a)*.78*.55);ctx.lineTo(x+Math.cos(a)*.22,y-.5*T+Math.sin(a)*.22*.55);ctx.stroke();}
  // top ring
  ctx.strokeStyle='#e8503f';ctx.lineWidth=.2;ctx.beginPath();ctx.ellipse(x,y-1.45*T,.82,.82*.55,0,0,TAU);ctx.stroke();
  ctx.strokeStyle='#ffc400';ctx.lineWidth=.1;ctx.beginPath();ctx.ellipse(x,y-1.3*T,.76,.76*.55,0,0,TAU);ctx.stroke();
}

function drawObstacle(ctx,o,H,clock,tm,Lt){
  var kd=KIND[o.kind]||{s:2,lift:.4},sp,size,cx,cy;
  if(o.k==='round'||o.k==='pyr'){
    sp=H.sprites[o.kind+'_'+(o.v%4)];if(!sp)return;
    size=o.k==='pyr'?o.a*2:2*o.r*kd.s*1.1;
    cx=o.x;cy=o.y-o.h*T*kd.lift;
    if(kd.trunk){ctx.strokeStyle='#4a3524';ctx.lineWidth=Math.max(.3,o.r*.3);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(cx,cy);ctx.stroke();}
    ctx.drawImage(sp,cx-size/2,cy-size/2,size,size);
  }
}

function drawShadow(ctx,o,Lt){
  var h=o.h||2,len=Lt.slen*h*0.36,dx=Lt.sdx*len,dy=Lt.sdy*len,al=Lt.sunE>0.04?0.26:0.14;
  var r=o.r||o.a||1.5;
  if(o.k==='round'||o.k==='pyr'){
    var kd=KIND[o.kind]||{s:2},sz=r*(kd.trunk?0.95:0.9);
    ctx.fillStyle='rgba(10,20,10,'+al+')';
    ctx.beginPath();ctx.ellipse(o.x+dx*0.55,o.y+dy*0.55+0.2,sz+Math.abs(dx)*0.35,sz*0.8+Math.abs(dy)*.3,Math.atan2(dy,dx)*0.4,0,TAU);ctx.fill();
  }
}

/* world map for title and travel */
var CONT=[
 [[-168,66],[-140,70],[-120,72],[-95,72],[-80,68],[-62,60],[-55,50],[-67,44],[-76,35],[-81,25],[-97,22],[-105,20],[-118,32],[-125,42],[-125,50],[-135,58],[-150,60],[-165,60]],
 [[-55,60],[-45,60],[-20,70],[-20,82],[-60,82],[-70,76]],
 [[-80,10],[-60,11],[-50,0],[-35,-6],[-40,-22],[-58,-38],[-66,-55],[-74,-50],[-72,-30],[-80,-5]],
 [[-10,36],[-9,43],[-2,48],[8,54],[10,58],[20,60],[30,70],[60,70],[100,76],[140,72],[170,66],[160,58],[140,50],[142,40],[128,35],[122,30],[120,22],[108,18],[104,10],[100,4],[98,16],[90,22],[80,10],[72,20],[66,25],[58,24],[48,30],[44,38],[36,36],[28,40],[22,38],[16,40],[12,44],[3,43]],
 [[34,30],[43,13],[52,16],[58,22],[56,26],[48,30]],
 [[-17,21],[-10,35],[10,37],[32,31],[43,12],[51,11],[40,-12],[35,-25],[20,-35],[12,-17],[9,4],[-8,5],[-17,14]],
 [[114,-22],[122,-18],[136,-12],[142,-11],[153,-26],[148,-38],[134,-34],[115,-34]],
 [[-24,64],[-14,64],[-14,66.5],[-24,66.5]],
 [[-6,50],[2,51],[0,58],[-6,58]],
 [[130,31],[142,38],[145,44],[140,41],[135,34]],
 [[95,5],[105,-6],[120,-8],[140,-4],[130,2],[110,2]],
 [[166,-46],[178,-38],[174,-41]]
];
var mapCache=null;
function worldMap(w,h){
  if(mapCache&&mapCache.w===w&&mapCache.h===h)return mapCache.c;
  var c=newCanvas(w,h),g=c.getContext('2d'),step=3,k,i;
  var rad=Math.max(1.1,w/360*1.25);
  for(var lon=-180;lon<180;lon+=step)for(var lat=80;lat>-60;lat-=step){
    var inside=false;
    for(k=0;k<CONT.length&&!inside;k++)inside=S.inPoly(lon,lat,CONT[k]);
    var x=(lon+180)/360*w,y=(80-lat)/140*h;
    g.fillStyle=inside?'rgba(214,226,244,.78)':'rgba(214,226,244,.1)';
    g.beginPath();g.arc(x,y,inside?rad:rad*.55,0,TAU);g.fill();
  }
  mapCache={w:w,h:h,c:c};return c;
}
function project(lon,lat,w,h){return [(lon+180)/360*w,(80-lat)/140*h];}

/* ---------- frame ---------- */
function frame(ctx,V,G){
  var h=G.hole,H=prepare(h),cam0=G.cam,shk=G.shake>0.01?G.shake:0,cam={x:cam0.x+(shk?(Math.random()-.5)*shk:0),y:cam0.y+(shk?(Math.random()-.5)*shk:0),sc:cam0.sc},sc=cam.sc,W=V.w,Hh=V.h,dpr=V.dpr,tm=G.tm,clock=G.clock,Lt=light(G.time);
  var wind=S.windAt(h,clock,1);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle=h.pal.oob;ctx.fillRect(0,0,W,Hh);
  ctx.save();
  ctx.translate(W/2-cam.x*sc,Hh/2-cam.y*sc);ctx.scale(sc,sc);
  var vx0=cam.x-W/2/sc-4,vx1=cam.x+W/2/sc+4,vy0=cam.y-Hh/2/sc-4,vy1=cam.y+Hh/2/sc+34;
  ctx.imageSmoothingEnabled=true;
  ctx.drawImage(H.ground,-MARGIN,-MARGIN,h.w+MARGIN*2,h.h+MARGIN*2);
  // animated surfaces
  var i,o;
  for(i=0;i<h.sparks.length;i++){var sp=h.sparks[i];if(sp.x<vx0||sp.x>vx1||sp.y<vy0||sp.y>vy1)continue;
    var a=0.5+0.5*Math.sin(tm*sp.sp+sp.ph);
    if(sp.type==='water'){ctx.strokeStyle='rgba(255,255,255,'+(a*0.45).toFixed(2)+')';ctx.lineWidth=.12;ctx.beginPath();ctx.moveTo(sp.x-sp.len,sp.y);ctx.quadraticCurveTo(sp.x,sp.y-.35*a,sp.x+sp.len,sp.y);ctx.stroke();}
    else if(sp.type==='lava'){ctx.fillStyle='rgba(255,'+(170+a*70|0)+',60,'+(a*0.8).toFixed(2)+')';ctx.beginPath();ctx.arc(sp.x,sp.y,.18+a*.22,0,TAU);ctx.fill();}
    else{ctx.fillStyle='rgba(255,255,255,'+(a*0.35).toFixed(2)+')';ctx.fillRect(sp.x,sp.y,sp.len*.5,.1);}
  }
  // wind tunnel streaks, moving with the channelled wind
  if(h.tunnels){ctx.save();ctx.lineCap='round';h.tunnels.forEach(function(t,ti){var ux=Math.cos(t.dir),uy=Math.sin(t.dir),bb=t.bb,n=Math.round((bb[2]-bb[0])*(bb[3]-bb[1])/60);
    for(var q=0;q<n;q++){var fx=((q*0.6180339)%1),fy=((q*0.7548776)%1),ph=(tm*t.sp*0.08+q*0.37)%1;
      var x=bb[0]+fx*(bb[2]-bb[0])+ux*ph*14,y=bb[1]+fy*(bb[3]-bb[1])+uy*ph*14;if(S.polyDist(x,y,t.pts)>t.w/2)continue;
      ctx.strokeStyle='rgba(255,255,255,'+(0.35*Math.sin(ph*PI)).toFixed(2)+')';ctx.lineWidth=.18;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+ux*2.4,y+uy*2.4);ctx.stroke();}});ctx.restore();}
  // geyser bases and plumes (ground part)
  for(i=0;i<h.obs.length;i++){o=h.obs[i];if(o.k==='geyser'){var on=S.geyserOn(o,clock),wn=S.geyserWarn(o,clock);
    ctx.fillStyle=o.hot?'#2a1a14':'#c9d3d8';ctx.beginPath();ctx.ellipse(o.x,o.y,o.r*.6,o.r*.4,0,0,TAU);ctx.fill();
    ctx.fillStyle=o.hot?(on?'#ffb23a':'#ff5a1f'):'#6a7a80';ctx.beginPath();ctx.ellipse(o.x,o.y,o.r*.32,o.r*.22,0,0,TAU);ctx.fill();
    if(wn||on){ctx.fillStyle=o.hot?'rgba(255,120,40,.35)':'rgba(255,255,255,.35)';for(var q=0;q<5;q++){var pp=((tm*1.4+q*.2)%1);ctx.beginPath();ctx.arc(o.x+Math.sin(q*3+tm*3)*o.r*.5,o.y-pp*3*T,.6+pp*1.1,0,TAU);ctx.fill();}}}}
  // shadows
  for(i=0;i<h.obs.length;i++){o=h.obs[i];if(o.k==='round'||o.k==='pyr'){if(o.x<vx0-6||o.x>vx1+6||o.y<vy0-10||o.y>vy1+6)continue;drawShadow(ctx,o,Lt);}
    else if(o.k==='animal'){var ap=S.animalPos(o,clock);ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();ctx.ellipse(ap.x+.3,ap.y+.3,(ANI[o.kind]||ANI.cow).len*.5,(ANI[o.kind]||ANI.cow).wid*.5,0,0,TAU);ctx.fill();}
    else if(o.k==='gondola'){var gp=S.gondolaPos(o,clock);ctx.fillStyle='rgba(0,0,0,.2)';ctx.beginPath();ctx.ellipse(gp.x+3*Lt.sdx,gp.y+1,2.2,1.4,0,0,TAU);ctx.fill();}
    else if(o.k==='orbiter'){var ogp=S.orbiterPos(o,clock);ctx.strokeStyle='rgba(255,255,255,.4)';ctx.lineWidth=.14;ctx.setLineDash([.6,.7]);ctx.beginPath();ctx.ellipse(o.cx,o.cy,o.rx,o.ry,0,0,TAU);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(ogp.x+Lt.sdx*1.2,ogp.y+.4,1.1,.5,0,0,TAU);ctx.fill();}
    else if(o.k==='windmill'){ctx.fillStyle='rgba(10,20,10,.22)';ctx.beginPath();ctx.ellipse(o.x+Lt.sdx*3,o.y+1,2.8,2,0,0,TAU);ctx.fill();}}
  // aim helper line on ground (under objects)
  if(G.aimDraw)G.aimDraw(ctx,'under',sc);
  // previous throws
  if(G.trails){G.trails.forEach(function(tr){ctx.strokeStyle=tr.col;ctx.globalAlpha=.4;ctx.lineWidth=Math.max(.14,1.6/sc);ctx.setLineDash([.8,.8]);ctx.beginPath();tr.pts.forEach(function(p,j){var yy=p[1]-p[2]*T;if(j)ctx.lineTo(p[0],yy);else ctx.moveTo(p[0],yy);});ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
    if(tr.end){ctx.fillStyle=tr.col;ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(tr.end.x,tr.end.y,Math.max(.3,3/sc),0,TAU);ctx.fill();ctx.globalAlpha=1;}});}
  // rival ghosts (Career): faint dashed trails of every rival throw on this hole, and a ghost disc replaying them
  if(G.ghosts)drawGhosts(ctx,G.ghosts,tm,sc,G.phase==='aim'||G.phase==='intro');
  // drawables
  var list=[];
  for(i=0;i<h.obs.length;i++){o=h.obs[i];
    if(o.k==='animal'){var q=S.animalPos(o,clock);list.push({y:q.y,fn:(function(o,q){return function(){drawAnimal(ctx,o,q,clock);};})(o,q)});continue;}
    if(o.k==='gondola'){var gp2=S.gondolaPos(o,clock);list.push({y:gp2.y+60,fn:(function(o,gp){return function(){drawGondola(ctx,o,gp,Lt);};})(o,gp2)});continue;}
    if(o.k==='orbiter'){var og=S.orbiterPos(o,clock);list.push({y:og.y+70,fn:(function(o,og){return function(){drawGuardian(ctx,o,og,tm,Lt);};})(o,og)});continue;}
    if(o.k==='windmill'){if(o.x<vx0-14||o.x>vx1+14||o.y<vy0-24||o.y>vy1+10)continue;list.push({y:o.y,fn:(function(o){return function(){drawWindmill(ctx,o,clock,Lt);};})(o)});continue;}
    if(o.k==='mando'){list.push({y:o.y,fn:(function(o){return function(){drawMando(ctx,o,tm,Lt);};})(o)});continue;}
    if(o.k==='geyser'){if(S.geyserOn(o,clock)){list.push({y:o.y+40,fn:(function(o){return function(){drawPlume(ctx,o,tm);};})(o)});}continue;}
    if(o.x<vx0-12||o.x>vx1+12||o.y<vy0-28||o.y>vy1+10)continue;
    list.push({y:o.y,fn:(function(o){return function(){drawObstacle(ctx,o,H,clock,tm,Lt);};})(o)});
  }
  list.push({y:h.basket.y,fn:function(){drawBasket(ctx,h.basket,tm,wind,sc,Lt);}});
  h.strays.forEach(function(s){if(!s.taken)list.push({y:s.y,fn:function(){drawStray(ctx,s,tm,Lt);}});});
  h.coins.forEach(function(c){if(!c.taken)list.push({y:c.y+c.z,fn:function(){drawCoin(ctx,c,tm);}});});
  if(G.player)list.push({y:G.player.y,fn:function(){drawPlayer(ctx,G.player,tm,sc,Lt.night,G.discDef);}});
  var fl=G.flight;
  if(fl&&fl.phase!=='done'||G.flightEnd){var f=fl||G.flightEnd;list.push({y:f.y+(f.z>3?200:0),fn:function(){drawDisc(ctx,f.x,f.y,f.z,f.bank,Math.atan2(f.vy,f.vx),f.disc,tm,sc);}});}
  else if(G.restDisc){list.push({y:G.restDisc.y,fn:function(){drawDisc(ctx,G.restDisc.x,G.restDisc.y,0.05,0,0.6,G.restDisc.disc,tm*0.0,sc);}});}
  list.sort(function(a,b){return a.y-b.y;});
  for(i=0;i<list.length;i++)list[i].fn();
  // flight trail (live)
  if(fl&&fl.path.length>1){
    var np=fl.path.length,t0=Math.max(1,np-40);ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(i=t0;i<np;i++){var pa=fl.path[i-1],pb=fl.path[i],ag=(i-t0)/(np-t0);ctx.strokeStyle=fl.disc.color;ctx.globalAlpha=0.05+0.4*ag*ag;ctx.lineWidth=Math.max(.3,(1.2+3*ag)/sc*1.6);ctx.beginPath();ctx.moveTo(pa[0],pa[1]-pa[2]*T);ctx.lineTo(pb[0],pb[1]-pb[2]*T);ctx.stroke();}
    ctx.restore();ctx.strokeStyle=fl.disc.color;ctx.globalAlpha=.65;ctx.lineWidth=Math.max(.16,2/sc);ctx.beginPath();for(i=0;i<fl.path.length;i++){var p=fl.path[i],yy2=p[1]-p[2]*T;if(i)ctx.lineTo(p[0],yy2);else ctx.moveTo(p[0],yy2);}ctx.lineTo(fl.x,fl.y-fl.z*T);ctx.stroke();ctx.globalAlpha=1;
    // ground shadow of the disc
    ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(fl.x,fl.y,.7,.4,0,0,TAU);ctx.fill();}
  // effects
  if(G.effects)G.effects.forEach(function(e){drawEffect(ctx,e,sc);});
  // search animation
  if(G.search){var se=G.search;ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=.18;var rr2=2.2+Math.sin(se.t*6)*.4;ctx.beginPath();ctx.arc(se.x+Math.cos(se.t*4)*2.2,se.y+Math.sin(se.t*4)*1.4,rr2*.45,0,TAU);ctx.stroke();ctx.beginPath();ctx.moveTo(se.x+Math.cos(se.t*4)*2.2+rr2*.32,se.y+Math.sin(se.t*4)*1.4+rr2*.32);ctx.lineTo(se.x+Math.cos(se.t*4)*2.2+rr2*.75,se.y+Math.sin(se.t*4)*1.4+rr2*.75);ctx.stroke();}
  // fireflies (additive, only when dark)
  ctx.restore();
  // weather
  if(G.particles){drawParticles(ctx,G.particles,h,V,tm,Lt);}
  drawWindStreaks(ctx,V,wind,tm);
  // light overlay
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  if(Lt.amt>0.01){ctx.globalCompositeOperation='multiply';ctx.fillStyle=rgb(mixc([255,255,255],Lt.tint,Lt.amt));ctx.fillRect(0,0,V.pw,V.ph);ctx.globalCompositeOperation='source-over';}
  var D=Lt.D;
  var toX=function(x){return (W/2+(x-cam.x)*sc)*dpr;},toY=function(y){return (Hh/2+(y-cam.y)*sc)*dpr;},pr=sc*dpr;
  var glows=[];
  if(D>0.03){
    var dk=V.dark;if(!dk||dk.width!==V.pw||dk.height!==V.ph){dk=V.dark=newCanvas(V.pw,V.ph);}
    var d=dk.getContext('2d');d.setTransform(1,0,0,1,0,0);d.globalCompositeOperation='source-over';d.clearRect(0,0,dk.width,dk.height);
    d.fillStyle='rgba(6,12,38,'+D.toFixed(3)+')';d.fillRect(0,0,dk.width,dk.height);
    d.globalCompositeOperation='destination-out';
    var cut=function(x,y,r,a,col){var px=toX(x),py=toY(y),rr3=r*pr;if(px<-rr3||px>dk.width+rr3||py<-rr3||py>dk.height+rr3)return;var gr=d.createRadialGradient(px,py,rr3*0.08,px,py,rr3);gr.addColorStop(0,'rgba(0,0,0,'+a+')');gr.addColorStop(0.55,'rgba(0,0,0,'+(a*0.55)+')');gr.addColorStop(1,'rgba(0,0,0,0)');d.fillStyle=gr;d.fillRect(px-rr3,py-rr3,rr3*2,rr3*2);if(col)glows.push([px,py,rr3,col,a]);};
    // player headlamp
    if(G.player&&G.lampOn!==false){
      if(G.flash){
        cut(G.player.x,G.player.y-0.8,2.6,0.6,null);
        var ax=toX(G.player.x),ay=toY(G.player.y-0.8),FL=G.flash.len*pr,fa=G.flash.a,hw=G.flash.hw;
        d.save();d.beginPath();d.moveTo(ax,ay);d.arc(ax,ay,FL,fa-hw,fa+hw);d.closePath();d.clip();
        var fg=d.createRadialGradient(ax,ay,0,ax,ay,FL);fg.addColorStop(0,'rgba(0,0,0,1)');fg.addColorStop(0.75,'rgba(0,0,0,0.92)');fg.addColorStop(1,'rgba(0,0,0,0)');d.fillStyle=fg;d.fillRect(ax-FL,ay-FL,FL*2,FL*2);d.restore();
        glows.push([ax+Math.cos(fa)*FL*0.45,ay+Math.sin(fa)*FL*0.45,FL*0.5,'#fff4cf',0.55]);
      }else cut(G.player.x,G.player.y-0.8,G.flashAfter?6:17,0.96,'#fff4cf');
    }
    if(fl&&fl.phase!=='done'){cut(fl.x,fl.y-fl.z*T,fl.disc.glow?15:5.5,fl.disc.glow?1:0.55,fl.disc.glow?'#d6ff5a':null);}
    else if(G.restDisc&&G.restDisc.disc.glow)cut(G.restDisc.x,G.restDisc.y,10,.95,'#d6ff5a');
    cut(h.basket.x,h.basket.y-1,11,0.95,'#bfe8ff');
    var fx=Math.sin(tm*13)*.06;
    H.lights.forEach(function(l){var rm=l.r*(1+fx*(l.flick?1:0));var a2=l.a;if(l.geyser&&!S.geyserOn(l.geyser,clock)&&!S.geyserWarn(l.geyser,clock))a2*=.35;var lx=l.x,ly=l.y-(l.geyser?3:1);if(l.orb){var oq=S.orbiterPos(l.orb,clock);lx=oq.x;ly=oq.y-2.3*T;}cut(lx,ly,rm,a2,l.col);});
    if(G.effects)G.effects.forEach(function(e){if(e.light)cut(e.x,e.y,e.light*(1-e.t/e.life),0.9,e.col);});
    if(G.search)cut(G.search.x,G.search.y,9,.8,null);
    ctx.globalCompositeOperation='source-over';ctx.drawImage(dk,0,0);
    // additive glows
    ctx.globalCompositeOperation='lighter';
    var gk=clamp(D*1.4,0,1);
    glows.forEach(function(g2){var gr=ctx.createRadialGradient(g2[0],g2[1],0,g2[0],g2[1],g2[2]*0.9);var c3=hex(g2[3]);gr.addColorStop(0,'rgba('+c3[0]+','+c3[1]+','+c3[2]+','+(0.38*gk*g2[4]).toFixed(3)+')');gr.addColorStop(1,'rgba('+c3[0]+','+c3[1]+','+c3[2]+',0)');ctx.fillStyle=gr;ctx.fillRect(g2[0]-g2[2],g2[1]-g2[2],g2[2]*2,g2[2]*2);});
    // fireflies
    if(H.fireflies.length&&D>0.3){H.fireflies.forEach(function(ff){var fx2=ff.x+Math.sin(tm*ff.sp+ff.ph)*ff.rad,fy2=ff.y+Math.cos(tm*ff.sp*.8+ff.ph)*ff.rad*.7,bl=0.5+0.5*Math.sin(tm*2.2+ff.ph*3);var px=toX(fx2),py=toY(fy2),rr4=(0.55+bl*.5)*pr*1.6;var gr=ctx.createRadialGradient(px,py,0,px,py,rr4*3);gr.addColorStop(0,'rgba(220,255,120,'+(0.85*bl).toFixed(2)+')');gr.addColorStop(1,'rgba(220,255,120,0)');ctx.fillStyle=gr;ctx.fillRect(px-rr4*3,py-rr4*3,rr4*6,rr4*6);});}
    // basket beacon
    var bx=toX(h.basket.x),by=toY(h.basket.y-12*T);var gr2=ctx.createRadialGradient(bx,by,0,bx,by,pr*3.2);gr2.addColorStop(0,'rgba(255,200,40,'+(0.7*gk).toFixed(2)+')');gr2.addColorStop(1,'rgba(255,200,40,0)');ctx.fillStyle=gr2;ctx.fillRect(bx-pr*3.2,by-pr*3.2,pr*6.4,pr*6.4);
  }
  ctx.restore();
  // vignette
  (function(){var vg=ctx.createRadialGradient(W/2,Hh/2,Math.min(W,Hh)*0.35,W/2,Hh/2,Math.max(W,Hh)*0.75);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(4,10,24,'+(0.30+0.25*Lt.D).toFixed(2)+')');ctx.fillStyle=vg;ctx.fillRect(0,0,W,Hh);})();
  // UI overlay in world space
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.save();ctx.translate(W/2-cam.x*sc,Hh/2-cam.y*sc);ctx.scale(sc,sc);
  if(G.aimDraw)G.aimDraw(ctx,'over',sc);
  ctx.restore();
  ctx.setTransform(1,0,0,1,0,0);
  return Lt;
}

function drawGhosts(ctx,gs,tm,sc,anim){
  ctx.save();ctx.lineCap='round';
  // the ghost discs replay one rival at a time, so their name tags never pile up
  var durs=gs.map(function(g){var n=0;g.log.forEach(function(t){n+=t.path&&t.path.length?t.path.length:2;});return n/14+1.2;}),cyc=durs.reduce(function(a,b){return a+b;},0),tt=tm%Math.max(1,cyc),who=0;
  while(who<gs.length-1&&tt>durs[who]){tt-=durs[who];who++;}
  gs.forEach(function(g,gi){
    var pts=[];g.log.forEach(function(t){if(t.path&&t.path.length)t.path.forEach(function(p){pts.push(p);});else if(t.from&&t.to){pts.push([t.from.x,t.from.y,0]);pts.push([t.to.x,t.to.y,0]);}});
    ctx.strokeStyle=g.col;ctx.globalAlpha=.32;ctx.lineWidth=Math.max(.12,1.3/sc);ctx.setLineDash([.5,.9]);
    g.log.forEach(function(t){var P=t.path&&t.path.length?t.path:(t.from&&t.to?[[t.from.x,t.from.y,0],[t.to.x,t.to.y,0]]:[]);ctx.beginPath();P.forEach(function(p,j){var yy=p[1]-p[2]*T;if(j)ctx.lineTo(p[0],yy);else ctx.moveTo(p[0],yy);});ctx.stroke();
      if(P.length){var e=P[P.length-1];ctx.setLineDash([]);ctx.globalAlpha=.4;ctx.fillStyle=g.col;ctx.beginPath();ctx.arc(e[0],e[1],Math.max(.25,2.2/sc),0,TAU);ctx.fill();ctx.setLineDash([.5,.9]);ctx.globalAlpha=.32;}});
    ctx.setLineDash([]);
    if(anim&&pts.length>1&&gi===who){
      var u=Math.min(pts.length-1,tt*14),k=Math.min(pts.length-1,Math.floor(u)),f=Math.min(1,u-k),a=pts[k],b=pts[Math.min(pts.length-1,k+1)];
      var x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f,z=a[2]+(b[2]-a[2])*f;
      ctx.globalAlpha=.25;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(x,y,.6,.3,0,0,TAU);ctx.fill();
      ctx.globalAlpha=.6;ctx.fillStyle=g.col;ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(.08,1/sc);ctx.beginPath();ctx.ellipse(x,y-z*T,.75,.42,0,0,TAU);ctx.fill();ctx.stroke();
      var fs=Math.max(1.1,12/sc);ctx.globalAlpha=.85;ctx.font='700 '+fs+'px "Barlow Condensed", sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';
      var lab=g.name+' · '+g.strokes,tw=ctx.measureText(lab).width;ctx.fillStyle='rgba(16,32,58,.7)';ctx.fillRect(x-tw/2-fs*.3,y-z*T-1.1-fs*1.1,tw+fs*.6,fs*1.1);ctx.fillStyle=g.col;ctx.fillText(lab,x,y-z*T-1.1-fs*.05);
    }
  });
  ctx.restore();ctx.globalAlpha=1;
}
function drawMando(ctx,o,tm,Lt){
  // a white post with a red arrow sign pointing to the open side
  var px=o.x,py=o.y,top=py-4.2*T;
  ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(px+Lt.sdx*1.4,py+.3,.9,.4,0,0,TAU);ctx.fill();
  ctx.fillStyle='#f4f1ea';ctx.fillRect(px-.18,top,.36,py-top);ctx.fillStyle='#2b2b2b';ctx.fillRect(px-.18,py-.5,.36,.5);
  var ax=-o.mx,ay=-o.my,len=2.6;// arrow points away from the miss line (the open side)
  ctx.save();ctx.translate(px,top+.6);ctx.fillStyle='#d8322a';ctx.strokeStyle='#fff';ctx.lineWidth=.14;
  ctx.beginPath();ctx.moveTo(ax*len,ay*len*0.6);ctx.lineTo(-ay*0.75,ax*0.45);ctx.lineTo(ay*0.75,-ax*0.45);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.arc(0,0,.5,0,TAU);ctx.fill();ctx.stroke();ctx.restore();
}
function drawStray(ctx,s,tm,Lt){
  var b=Math.sin(tm*3+s.x)*.15;
  ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(s.x,s.y+.2,.6,.3,0,0,TAU);ctx.fill();
  ctx.fillStyle='#ff9ad0';ctx.beginPath();ctx.ellipse(s.x,s.y-.5*T+b,.62,.4,0,0,TAU);ctx.fill();
  ctx.strokeStyle='#fff';ctx.lineWidth=.1;ctx.beginPath();ctx.ellipse(s.x,s.y-.5*T+b,.45,.28,0,0,TAU);ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,'+(0.4+0.4*Math.sin(tm*4)).toFixed(2)+')';ctx.beginPath();ctx.arc(s.x+.5,s.y-.9*T+b,.12,0,TAU);ctx.fill();
}
function drawCoin(ctx,c,tm){
  var yy=c.y-c.z*T+Math.sin(tm*2+c.ph)*.25,w=Math.abs(Math.cos(tm*2.4+c.ph));
  ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();ctx.ellipse(c.x,c.y+.1,.55,.28,0,0,TAU);ctx.fill();
  ctx.fillStyle='#ffc400';ctx.beginPath();ctx.ellipse(c.x,yy,.2+w*.55,.75,0,0,TAU);ctx.fill();
  ctx.strokeStyle='#a87800';ctx.lineWidth=.12;ctx.stroke();
  ctx.fillStyle='#fff3b0';ctx.beginPath();ctx.ellipse(c.x-.08,yy-.2,.08+w*.12,.22,0,0,TAU);ctx.fill();
}
function drawPlume(ctx,o,tm){
  var top=o.hot?24:28,x=o.x,y=o.y;
  var gr=ctx.createLinearGradient(x,y,x,y-top*T);
  if(o.hot){gr.addColorStop(0,'rgba(255,200,70,.95)');gr.addColorStop(.6,'rgba(255,90,30,.8)');gr.addColorStop(1,'rgba(255,60,20,0)');}
  else{gr.addColorStop(0,'rgba(255,255,255,.9)');gr.addColorStop(.7,'rgba(220,240,250,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');}
  ctx.fillStyle=gr;ctx.beginPath();ctx.moveTo(x-o.r*.5,y);ctx.quadraticCurveTo(x-o.r*.9+Math.sin(tm*8)*.3,y-top*T*.6,x-o.r*.3,y-top*T);ctx.lineTo(x+o.r*.3,y-top*T);ctx.quadraticCurveTo(x+o.r*.9+Math.sin(tm*8+1)*.3,y-top*T*.6,x+o.r*.5,y);ctx.closePath();ctx.fill();
  ctx.fillStyle=o.hot?'rgba(255,150,50,.5)':'rgba(255,255,255,.5)';for(var i=0;i<6;i++){var p=((tm*1.8+i/6)%1);ctx.beginPath();ctx.arc(x+Math.sin(i*5+tm*4)*o.r*.8,y-top*T*(.7+p*.4),.5+p*.9,0,TAU);ctx.fill();}
}
function drawWindmill(ctx,o,clock,Lt){
  var cx=o.x,cy=o.y-o.hubH*T*0.45;
  // tower (tapered)
  ctx.fillStyle='#6a4a3a';ctx.beginPath();ctx.moveTo(o.x-2.6,o.y+.6);ctx.lineTo(o.x-1.3,cy);ctx.lineTo(o.x+1.3,cy);ctx.lineTo(o.x+2.6,o.y+.6);ctx.closePath();ctx.fill();
  ctx.fillStyle='#8a6a52';ctx.beginPath();ctx.moveTo(o.x-2.6,o.y+.6);ctx.lineTo(o.x-1.3,cy);ctx.lineTo(o.x,cy);ctx.lineTo(o.x,o.y+.6);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d9d2c4';ctx.fillRect(o.x-2.6,o.y-.2,5.2,.8);
  var a0=S.bladeAngle(o,clock);
  for(var b=0;b<4;b++){
    var a=a0+b*PI/2,ex=cx+Math.cos(a)*o.L,ey=cy+Math.sin(a)*o.L;
    ctx.strokeStyle='#4a3a30';ctx.lineWidth=.35;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(ex,ey);ctx.stroke();
    var nx=-Math.sin(a),ny=Math.cos(a);ctx.fillStyle='rgba(245,240,228,.92)';ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*1.8,cy+Math.sin(a)*1.8);ctx.lineTo(ex,ey);ctx.lineTo(ex+nx*1.9,ey+ny*1.9);ctx.lineTo(cx+Math.cos(a)*1.8+nx*1.9,cy+Math.sin(a)*1.8+ny*1.9);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(90,70,50,.6)';ctx.lineWidth=.1;for(var k=1;k<5;k++){var t=k/5;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*o.L*t,cy+Math.sin(a)*o.L*t);ctx.lineTo(cx+Math.cos(a)*o.L*t+nx*1.9,cy+Math.sin(a)*o.L*t+ny*1.9);ctx.stroke();}
  }
  ctx.fillStyle='#b3382a';ctx.beginPath();ctx.arc(cx,cy,1.5,0,TAU);ctx.fill();ctx.fillStyle='#e8d9b0';ctx.beginPath();ctx.arc(cx,cy,.7,0,TAU);ctx.fill();
}

var GUARD={crane:{c:'#f4f4f0',w:'#222',l:1.5},vulture:{c:'#3a3028',w:'#5a4a3a',l:1.5},puffin:{c:'#1c2230',w:'#e8e8ee',l:1.1},eagle:{c:'#7a5a34',w:'#e8d8b0',l:1.6},macaw:{c:'#d8302a',w:'#2a68d8',l:1.3},drone:{c:'#2a2f38',w:'#8fe0ff',l:1.2},cockatoo:{c:'#fff',w:'#ffd84a',l:1.3},stork:{c:'#f6f6f2',w:'#18181c',l:1.5},wisp:{c:'#ffb040',w:'#ff5a1f',l:1.0},condor:{c:'#2a2a30',w:'#e8e8e8',l:2.0},gull:{c:'#f4f6f8',w:'#9aa3b0',l:1.4},kingfisher:{c:'#2a9ad8',w:'#f08a2a',l:1.1}};
function drawGuardian(ctx,o,gp,tm,Lt){
  var g=GUARD[o.kind]||GUARD.crane,a=gp.a,dir=o.w>0?1:-1,hd=Math.atan2(Math.cos(a)*o.ry*dir,-Math.sin(a)*o.rx*dir),zc=2.3+Math.sin(tm*3+o.ph)*.35;
  var px=gp.x,py=gp.y-zc*T;
  ctx.save();ctx.translate(px,py);ctx.rotate(hd);ctx.scale(1.5,1.5);
  var flap=Math.sin(tm*(o.kind==='drone'?40:13)+o.ph),L=g.l;
  if(o.kind==='drone'){
    ctx.fillStyle=g.c;ctx.fillRect(-.45,-.3,.9,.6);
    [[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]].forEach(function(q){ctx.strokeStyle='rgba(20,24,30,.9)';ctx.lineWidth=.1;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(q[0],q[1]);ctx.stroke();ctx.fillStyle='rgba(143,224,255,'+(0.35+.2*Math.abs(flap)).toFixed(2)+')';ctx.beginPath();ctx.ellipse(q[0],q[1],.55,.55*Math.abs(.4+.6*flap),0,0,TAU);ctx.fill();});
    ctx.fillStyle='#ff3b3b';ctx.beginPath();ctx.arc(.5,0,.12,0,TAU);ctx.fill();
  }else if(o.kind==='wisp'){
    var gr=ctx.createRadialGradient(0,0,0,0,0,1.5);gr.addColorStop(0,'rgba(255,230,140,.95)');gr.addColorStop(.35,'rgba(255,140,40,.7)');gr.addColorStop(1,'rgba(255,60,0,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,1.5,0,TAU);ctx.fill();
    ctx.fillStyle='rgba(255,120,30,.5)';ctx.beginPath();ctx.moveTo(-.4,-.3);ctx.lineTo(-2.4-flap*.4,0);ctx.lineTo(-.4,.3);ctx.closePath();ctx.fill();
  }else{
    var ws=L*(.35+.65*Math.abs(flap));
    ctx.fillStyle=g.w;ctx.beginPath();ctx.moveTo(.35,0);ctx.quadraticCurveTo(-.1,-ws*.9,-.7,-ws);ctx.lineTo(-.5,0);ctx.lineTo(-.7,ws);ctx.quadraticCurveTo(-.1,ws*.9,.35,0);ctx.fill();
    ctx.fillStyle=g.c;ctx.beginPath();ctx.ellipse(0,0,.78,.32,0,0,TAU);ctx.fill();
    ctx.beginPath();ctx.arc(.78,0,.24,0,TAU);ctx.fill();
    ctx.fillStyle=o.kind==='puffin'?'#ff7a1c':'#f0a020';ctx.beginPath();ctx.moveTo(.98,-.1);ctx.lineTo(1.4,0);ctx.lineTo(.98,.1);ctx.closePath();ctx.fill();
  }
  ctx.restore();
}
function drawGondola(ctx,o,gp,Lt){
  var zc=(o.z0+o.z1)/2,yy=o.y-zc*T;
  ctx.strokeStyle='rgba(40,44,52,.85)';ctx.lineWidth=.14;ctx.beginPath();ctx.moveTo(o.x0-3,o.y-zc*T-1);ctx.lineTo(o.x1+3,o.y-zc*T-1);ctx.stroke();
  [o.x0-3,o.x1+3].forEach(function(px){ctx.fillStyle='#5a606a';ctx.fillRect(px-.5,o.y-zc*T-1,1,zc*T+1.6);});
  ctx.strokeStyle='#2a2e36';ctx.lineWidth=.12;ctx.beginPath();ctx.moveTo(gp.x,yy-1);ctx.lineTo(gp.x,yy-.1);ctx.stroke();
  ctx.fillStyle='#d23c2f';ctx.beginPath();ctx.roundRect?ctx.roundRect(gp.x-2,yy-.1,4,2.4,.5):ctx.rect(gp.x-2,yy-.1,4,2.4);ctx.fill();
  ctx.fillStyle='#bfe0f2';ctx.fillRect(gp.x-1.5,yy+.3,3,1);ctx.fillStyle='#fff';ctx.fillRect(gp.x-2,yy+1.7,4,.25);
}
function drawEffect(ctx,e,sc){
  var u=e.t/e.life,i;
  switch(e.type){
    case 'splash':ctx.strokeStyle='rgba(255,255,255,'+(1-u).toFixed(2)+')';ctx.lineWidth=.2;ctx.beginPath();ctx.arc(e.x,e.y,.6+u*3.2,0,TAU);ctx.stroke();ctx.beginPath();ctx.arc(e.x,e.y,.3+u*1.8,0,TAU);ctx.stroke();for(i=0;i<8;i++){var a=i/8*TAU,d=u*2.2;ctx.fillStyle='rgba(255,255,255,'+(1-u).toFixed(2)+')';ctx.beginPath();ctx.arc(e.x+Math.cos(a)*d,e.y+Math.sin(a)*d*.6-Math.sin(u*PI)*1.6,.18,0,TAU);ctx.fill();}break;
    case 'spark':for(i=0;i<8;i++){var a2=i/8*TAU+e.seed,d2=u*2.6;ctx.fillStyle='rgba('+(e.rgb||'255,220,120')+','+(1-u).toFixed(2)+')';ctx.beginPath();ctx.arc(e.x+Math.cos(a2)*d2,e.y+Math.sin(a2)*d2*.7,.14,0,TAU);ctx.fill();}break;
    case 'chains':ctx.strokeStyle='rgba(255,230,120,'+(1-u).toFixed(2)+')';ctx.lineWidth=.22;ctx.beginPath();ctx.arc(e.x,e.y-1*T,1+u*4.5,0,TAU);ctx.stroke();ctx.beginPath();ctx.arc(e.x,e.y-1*T,.6+u*2.4,0,TAU);ctx.stroke();break;
    case 'coin':ctx.fillStyle='rgba(255,196,0,'+(1-u).toFixed(2)+')';ctx.beginPath();ctx.arc(e.x,e.y-e.z*T-u*3,.5*(1-u*.5),0,TAU);ctx.fill();break;
    case 'puff':{var PC={sand:'230,205,150',grass:'110,170,80',rough:'90,130,60',mud:'110,80,50',ice:'235,248,255',snow:'245,250,255',hard:'200,190,170'}[e.ter]||'200,190,160',n=e.ter==='sand'?12:8;
      for(i=0;i<n;i++){var a3=i/n*TAU+e.seed,sp3=(e.ter==='sand'?1.6:2.4)*(0.5+((i*37)%10)/14),dx3=Math.cos(a3)*sp3*u*2.2,dz3=Math.sin(u*Math.PI)*(e.ter==='ice'?0.4:1.1)*sp3*0.5;
        ctx.fillStyle='rgba('+PC+','+((1-u)*(e.ter==='ice'?0.95:0.7)).toFixed(2)+')';ctx.beginPath();ctx.arc(e.x+dx3,e.y+Math.sin(a3)*sp3*u*1.2-dz3*T,(e.ter==='sand'?0.34:0.2)*(1-u*0.4),0,TAU);ctx.fill();}
      break;}
    case 'confetti':{var CC=['#ffc400','#e8503f','#4ad68c','#5fb0ff','#ff9ad0','#fff'];for(i=0;i<46;i++){var a4=((i*97)%100)/100*TAU+e.seed,sp4=2+((i*53)%10)*0.7,t4=u,x4=e.x+Math.cos(a4)*sp4*t4*3,y4=e.y-1.5*T-(Math.sin(a4*0.5+1)*6+5)*t4*T+14*t4*t4*T;ctx.fillStyle=CC[i%6];ctx.globalAlpha=Math.max(0,1-u*u);ctx.save();ctx.translate(x4,y4);ctx.rotate(t4*8+i);ctx.fillRect(-.22,-.12,.44,.24);ctx.restore();}ctx.globalAlpha=1;break;}
    case 'ripple':ctx.strokeStyle='rgba(255,255,255,'+(0.7*(1-u)).toFixed(2)+')';ctx.lineWidth=.14;ctx.beginPath();ctx.ellipse(e.x,e.y,.4+u*4.2,(.4+u*4.2)*.55,0,0,TAU);ctx.stroke();break;
    case 'dust':ctx.fillStyle='rgba(220,200,160,'+(0.5*(1-u)).toFixed(2)+')';ctx.beginPath();ctx.arc(e.x,e.y,.4+u*1.6,0,TAU);ctx.fill();break;
    case 'burn':ctx.fillStyle='rgba(255,'+(100+u*100|0)+',30,'+(1-u).toFixed(2)+')';ctx.beginPath();ctx.arc(e.x,e.y-u*3*T,.8+u*1.2,0,TAU);ctx.fill();break;
  }
}

WD.Render={T:T,KIND:KIND,prepare:prepare,frame:frame,light:light,initParticles:initParticles,updateParticles:updateParticles,worldMap:worldMap,project:project,CONT:CONT,hex:hex,rgb:rgb,mixc:mixc,shade:shade};
})();
