var WD=(typeof WD!=="undefined"&&WD)||{}; /* the build defines WD first; bare contexts (Node, the pipeline, Unity) get it here */
(function(){
'use strict';
var PI=Math.PI, TAU=PI*2, G=9.81;
function clamp(v,a,b){return v<a?a:(v>b?b:v);}
function lerp(a,b,t){return a+(b-a)*t;}
function rng(seed){var a=seed|0;return function(){a=(a+0x6D2B79F5)|0;var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
function gauss(r){var u=0,v;while(u===0)u=r();v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(TAU*v);}
function inPoly(x,y,p){var c=false;for(var i=0,j=p.length-1;i<p.length;j=i++){var xi=p[i][0],yi=p[i][1],xj=p[j][0],yj=p[j][1];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c;}return c;}
function segDist(px,py,ax,ay,bx,by){var dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy,t=l?clamp(((px-ax)*dx+(py-ay)*dy)/l,0,1):0;return Math.hypot(px-(ax+dx*t),py-(ay+dy*t));}
function segCross(ax,ay,bx,by,cx,cy,dx,dy){var d=(bx-ax)*(dy-cy)-(by-ay)*(dx-cx);if(!d)return false;var u=((cx-ax)*(dy-cy)-(cy-ay)*(dx-cx))/d,v=((cx-ax)*(by-ay)-(cy-ay)*(bx-ax))/d;return u>=0&&u<=1&&v>=0&&v<=1;}
function polyDist(x,y,pts){var m=1e9;for(var i=0;i<pts.length-1;i++){var d=segDist(x,y,pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1]);if(d<m)m=d;}return m;}

/* ---------- discs ---------- */
var DISCS=[
{id:'pebble',acc:0.28,loftMax:9,windF:0.65,fn:[2,3,0,1],name:'Pebble',cls:'Putter',color:'#eef2f7',rim:'#5f86c4',vmax:19,glide:1.0,liftRef:0.88,drag:0.0046,turn:0.00,fade:0.45,bankK:0.28,price:0,vis:0.75,keep:true,
 blurb:'Dead straight, short, and it always finds its way back to you.'},
{id:'compass',acc:0.75,loftMax:15,windF:0.9,fn:[5,5,-1,1],name:'Compass',cls:'Midrange',color:'#3f7fd8',rim:'#d8e6ff',vmax:25,glide:1.0,liftRef:0.88,drag:0.0040,turn:0.07,fade:0.55,bankK:0.30,price:0,vis:0.7,
 blurb:'Honest and predictable. Holds a line, finishes with a small left hook.'},
{id:'wayfarer',acc:1.15,loftMax:20,windF:1.1,fn:[9,5,-1,2],name:'Wayfarer',cls:'Fairway driver',color:'#e8602c',rim:'#ffd7bf',vmax:31,glide:1.05,liftRef:0.88,drag:0.0034,turn:0.14,fade:0.62,bankK:0.32,price:0,vis:0.85,
 blurb:'Fast and controlled. The workhorse of the bag.'},
{id:'meridian',acc:1.5,loftMax:24,windF:1.25,fn:[12,5,-3,2],name:'Meridian',cls:'Distance driver',color:'#7a35c9',rim:'#e4cbff',vmax:37,glide:1.12,liftRef:0.88,drag:0.0029,turn:0.30,fade:0.78,bankK:0.34,price:90,vis:0.6,
 blurb:'Built to go the distance. Flips right at full power, so tilt it into a hyzer.'},
{id:'tumbleweed',acc:1.0,loftMax:8,windF:0.7,fn:[7,2,0,0],name:'Tumbleweed',cls:'Roller',color:'#c7a55a',rim:'#fff1c4',vmax:27,glide:0.35,liftRef:0.88,drag:0.0030,turn:0.0,fade:0.0,bankK:0.5,price:60,roller:true,vis:0.5,
 blurb:'Launches low and rolls. Great under trees and across open ground; hates water and rough.'},
{id:'returnticket',acc:1.2,loftMax:20,windF:1.0,fn:[8,5,-4,4],name:'Return Ticket',cls:'Boomerang',color:'#d23c2f',rim:'#ffffff',vmax:27,glide:1.08,liftRef:0.88,drag:0.0036,turn:0.46,fade:1.35,bankK:0.30,price:110,vis:0.9,
 blurb:'Sweeps right, then hooks hard back to the left. An S-curve on demand.'},
{id:'firefly',acc:0.8,loftMax:15,windF:0.9,fn:[5,5,-1,1],name:'Firefly',cls:'Glow midrange',color:'#c4ff3a',rim:'#fffbc2',vmax:25,glide:1.0,liftRef:0.88,drag:0.0040,turn:0.07,fade:0.55,bankK:0.30,price:70,glow:true,vis:1.0,
 blurb:'Glows in the dark. Easy to find in the rough after sunset.'},
{id:'skipper',acc:0.9,loftMax:16,windF:0.9,fn:[6,4,0,1],name:'Skipper',cls:'Water skipper',color:'#18b3a6',rim:'#c7fff7',vmax:27,glide:1.0,liftRef:0.88,drag:0.0036,turn:0.05,fade:0.5,bankK:0.30,price:130,skip:true,float:true,vis:0.8,
 blurb:'Skips across water like a stone and never sinks.'}
];
var DISC_BY_ID={};DISCS.forEach(function(d){DISC_BY_ID[d.id]=d;});

var DK=1.6;
var FRICTION={grass:24,hard:24,rough:80,sand:85,mud:70,ice:1.8,snow:16};

/* ---------- terrain ---------- */
function zoneHas(z,x,y){
  var b=z.bb; if(x<b[0]||x>b[2]||y<b[1]||y>b[3])return false;
  return z.band? polyDist(x,y,z.pts)<=z.w/2 : inPoly(x,y,z.pts);
}
function terrainAt(h,x,y){
  if(x<0||y<0||x>h.w||y>h.h)return 'oob';
  for(var i=h.zones.length-1;i>=0;i--){var z=h.zones[i];if(zoneHas(z,x,y))return z.type;}
  return h.base||'grass';
}
var SLOPE_K=22;
function slopeAt(h,x,y){
  var H=h.hills,gx=0,gy=0;if(!H)return {x:0,y:0};
  for(var i=0;i<H.length;i++){var p=H[i],dx=x-p.x,dy=y-p.y,s2=p.s*p.s,d2=dx*dx+dy*dy;if(d2>9*s2)continue;var e=p.a*Math.exp(-d2/(2*s2))/s2;gx-=dx*e;gy-=dy*e;}
  return {x:gx,y:gy};
}
function windAt(h,clock,scale){
  var w=h.wind,g=1+0.5*Math.sin(clock*0.45+(w.ph||0))+0.25*Math.sin(clock*1.3+1.7);
  var sp=w.speed*g*(scale==null?1:scale)*(h.windMul||1);
  return {x:Math.cos(w.dir)*sp,y:Math.sin(w.dir)*sp,sp:sp};
}
/* wind tunnels: a band (a gap between cliffs, a street, a bamboo lane) where the wind is channelled: extra wind of
   speed sp along dir, full strength in the middle, fading at the edges. Scaled like the hole's wind (ws). */
function tunnelAt(h,x,y){
  var T0=h.tunnels;if(!T0)return null;
  for(var i=0;i<T0.length;i++){var t=T0[i];if(x<t.bb[0]||x>t.bb[2]||y<t.bb[1]||y>t.bb[3])continue;var d=polyDist(x,y,t.pts);if(d<=t.w/2)return {t:t,k:clamp(1.4-2*d/t.w,0,1)};}
  return null;
}
function geyserOn(g,clock){var p=((clock+g.phase)%g.period)/g.period;return p>1-g.duty;}
function geyserWarn(g,clock){var p=((clock+g.phase)%g.period)/g.period;return p>1-g.duty-0.12&&p<=1-g.duty;}
function animalPos(a,clock){var u=0.5+0.5*Math.sin(clock*TAU/a.period+a.phase);return {x:a.ax+(a.bx-a.ax)*u,y:a.ay+(a.by-a.ay)*u,u:u,dir:Math.cos(clock*TAU/a.period+a.phase)};}
function gondolaPos(g,clock){var u=0.5+0.5*Math.sin(clock*TAU/g.period+g.phase);return {x:g.x0+(g.x1-g.x0)*u,y:g.y};}
function orbiterPos(o,clock){var a=clock*o.w+o.ph;return {x:o.cx+Math.cos(a)*o.rx,y:o.cy+Math.sin(a)*o.ry,a:a};}
function bladeAngle(m,clock){return clock*m.w+(m.ph||0);}

/* ---------- launch / step ---------- */
function launch(o){
  var d=o.disc,p=Math.pow(clamp(o.power,0,1),0.62);
  var v0=d.vmax*(0.3+0.7*p)*((o.lie&&o.lie.power)||1)*((o.hand||1)<0?0.93:1);
  var ang=(d.roller?(1.5+3.5*o.loft):(3+((d.loftMax||22)-3)*o.loft))*PI/180;
  var hdg=o.heading+(o.errH||0);
  return {x:o.x,y:o.y,z:d.roller?0.35:1.1,
    vx:v0*Math.cos(ang)*Math.cos(hdg),vy:v0*Math.cos(ang)*Math.sin(hdg),vz:v0*Math.sin(ang),
    phase:'air',bank:clamp(o.bank+(o.errB||0),-1,1),hand:o.hand||1,disc:d,t:0,skips:0,bounces:0,
    events:[],result:null,path:[],maxZ:1.1,power:p,ws:(o.ws==null?1:o.ws),stepN:0,inBasket:false,landed:false,landPt:null,rolling:false,hit:0,jit:!!o.jit,rs:(o.seed!=null?o.seed|0:seedOf(o)),det:!!o.det};
}
/* the flight's own dice: a seed in the flight state (s.rs), so a throw replays exactly from its launch values.
   predict() sets s.det, which makes every roll 0 (no noise, and a disc that reaches the cup always drops). */
function rnd(s){if(s.det)return 0;var a=(s.rs+0x6D2B79F5)|0;s.rs=a;var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;}
function seedOf(o){var h=0x811c9dc5,v=[o.x,o.y,o.heading,o.power,o.bank,o.loft,o.hand||1,o.errH||0,o.errB||0];for(var i=0;i<v.length;i++){h^=Math.round(v[i]*1e4)|0;h=Math.imul(h,0x01000193);}return h|0;}
function finish(s,type,extra){s.phase='done';s.result={type:type,x:s.x,y:s.y,ter:extra&&extra.ter};if(extra)for(var k in extra)s.result[k]=extra[k];s.events.push({t:type});}

function collideRound(s,ox,oy,or,oh,bump,kind){
  if(s.z>=oh)return false;
  var dx=s.x-ox,dy=s.y-oy,R=or+0.22,d2=dx*dx+dy*dy;
  if(d2>=R*R)return false;
  var d=Math.sqrt(d2)||0.001,nx=dx/d,ny=dy/d,vn=s.vx*nx+s.vy*ny;
  if(vn<0){
    var e=bump?1.1:0.26;
    s.vx-=(1+e)*vn*nx;s.vy-=(1+e)*vn*ny;
    if(!bump){s.vx*=0.55;s.vy*=0.55;s.vz=Math.min(s.vz,-1.2);}
    else{s.vz=Math.max(s.vz,3)+3;var m=Math.hypot(s.vx,s.vy);if(m<9){s.vx=nx*9;s.vy=ny*9;}}
    s.hit++;s.events.push({t:bump?'bump':'hit',kind:kind,x:s.x,y:s.y});
  }
  s.x=ox+nx*R;s.y=oy+ny*R;
  return true;
}

function obstacles(s,h,clock){
  var O=h.obs,i,o,p;
  for(i=0;i<O.length;i++){
    o=O[i];
    if(Math.abs(s.x-o.x)>o.reach&&o.k!=='mando'&&o.k!=='animal'&&o.k!=='gondola'&&o.k!=='orbiter')continue;
    switch(o.k){
      case 'round': collideRound(s,o.x,o.y,o.r,o.h,o.bump,o.kind); break;
      case 'pyr': collideRound(s,o.x,o.y,o.r,o.h,false,'pyramid'); break;
      case 'animal':
        p=animalPos(o,clock);
        if(collideRound(s,p.x,p.y,o.r,o.h,false,o.kind)){s.events.push({t:'animal',kind:o.kind});}
        break;
      case 'orbiter':
        p=orbiterPos(o,clock);
        if(s.z>o.z0&&s.z<o.z1){var ox=s.x-p.x,oy=s.y-p.y;if(ox*ox+oy*oy<(o.r+0.25)*(o.r+0.25)){var od=Math.hypot(ox,oy)||1;s.vx=ox/od*4+s.vx*0.2;s.vy=oy/od*4+s.vy*0.2;s.vz=-2.5;s.hit++;s.events.push({t:'hit',kind:'guardian',x:s.x,y:s.y});}}
        break;
      case 'gondola':
        p=gondolaPos(o,clock);
        if(s.z>o.z0&&s.z<o.z1){var dx=s.x-p.x,dy=s.y-p.y;if(dx*dx+dy*dy<(o.r+0.2)*(o.r+0.2)){var dd=Math.hypot(dx,dy)||1;s.vx=dx/dd*3;s.vy=dy/dd*3;s.vz=-2;s.hit++;s.events.push({t:'hit',kind:'gondola',x:s.x,y:s.y});}}
        break;
      case 'windmill':
        collideRound(s,o.x,o.y,o.hubR,o.hubH,false,'windmill');
        if(s.z>2.5&&s.z<o.hubH+4&&Math.abs(s.x-o.x)<o.L+1&&Math.abs(s.y-o.y)<o.L+1){
          var a0=bladeAngle(o,clock);
          for(var b=0;b<4;b++){
            var a=a0+b*PI/2,ex=o.x+Math.cos(a)*o.L,ey=o.y+Math.sin(a)*o.L;
            var dd2=segDist(s.x,s.y,o.x,o.y,ex,ey);
            if(dd2<0.9){
              var tx=ex-o.x,ty=ey-o.y,tl=Math.hypot(tx,ty);tx/=tl;ty/=tl;
              var nx=-ty,ny=tx; if((s.x-o.x)*nx+(s.y-o.y)*ny<0){nx=-nx;ny=-ny;}
              var vn=s.vx*nx+s.vy*ny;
              if(vn<0){s.vx-=1.5*vn*nx;s.vy-=1.5*vn*ny;}
              s.vx*=0.5;s.vy*=0.5;s.vz=Math.min(s.vz,-2);s.x+=nx*0.5;s.y+=ny*0.5;s.hit++;
              s.events.push({t:'hit',kind:'windmill',x:s.x,y:s.y});break;
            }
          }
        }
        break;
      case 'mando':
        // a mandatory: pass on the open side of the post. Crossing the miss line (post to post+miss*L) is OB.
        if(s.px!=null){var ex2=o.x+o.mx*o.L,ey2=o.y+o.my*o.L;if(segCross(s.px,s.py,s.x,s.y,o.x,o.y,ex2,ey2)){s.events.push({t:'mando',x:s.x,y:s.y});finish(s,'oob',{ter:'oob',mando:true,dz:o.dz||null});return;}}
        break;
      case 'geyser':
        if(geyserOn(o,clock)&&s.z<34){
          var gx=s.x-o.x,gy=s.y-o.y;
          if(gx*gx+gy*gy<o.r*o.r){s.vz+=o.power*0.016*(s.phase==='air'?1:0);if(s.z<0.3){s.z=0.3;s.phase='air';}s.vx+=(rnd(s)-0.5)*0.4;s.vy+=(rnd(s)-0.5)*0.4;if(!o.hot){s.events.push({t:'geyser',x:s.x,y:s.y});}else{s.events.push({t:'geyser',x:s.x,y:s.y});}}
        }
        break;
    }
  }
}

function checkBasket(s,h){
  var b=h.basket,dx=s.x-b.x,dy=s.y-b.y,dist=Math.hypot(dx,dy);
  if(dist<h.capR&&s.z<1.7){
    if(s.inBasket)return false;
    s.inBasket=true;
    var sp=Math.hypot(s.vx,s.vy);
    var pc=clamp(1.3-(sp-6)/14,0.1,1);
    if(rnd(s)<pc){s.x=b.x;s.y=b.y;finish(s,'holed',{speed:sp});return true;}
    // rattle out
    var nx=dx/(dist||1),ny=dy/(dist||1);
    s.vx=nx*3+(rnd(s)-0.5)*2;s.vy=ny*3+(rnd(s)-0.5)*2;s.vz=Math.max(s.vz,1.5);
    s.x=b.x+nx*(h.capR+0.12);s.y=b.y+ny*(h.capR+0.12);
    s.events.push({t:'rattle',x:s.x,y:s.y});
  } else if(dist>h.capR+0.3)s.inBasket=false;
  return false;
}

function land(s,h,clock){
  var ter=terrainAt(h,s.x,s.y),sp=Math.hypot(s.vx,s.vy),d=s.disc;
  s.z=0;s.landed=true;if(!s.landPt)s.landPt={x:s.x,y:s.y,ter:ter,t:s.t};
  if(ter==='water'){
    if(d.skip&&s.skips<5&&sp>8&&s.vz>-7){
      s.vz=-s.vz*0.4+1.1;s.z=0.05;s.vx*=0.84;s.vy*=0.84;s.skips++;s.events.push({t:'skip',x:s.x,y:s.y});return;
    }
    finish(s,'water',{ter:ter});s.events.push({t:'splash',x:s.x,y:s.y});return;
  }
  if(ter==='lava'){finish(s,'lava',{ter:ter});return;}
  if(ter==='void'){finish(s,'void',{ter:ter});return;}
  if(ter==='oob'){s.vx*=0.4;s.vy*=0.4;}
  s.events.push({t:'land',ter:ter,sp:sp,x:s.x,y:s.y});
  // roll realism: flat, fast landings on firm ground roll; steep ones plug and stop. Forehands (flicks) land flatter.
  var firm=(ter==='grass'||ter==='hard'||ter==='ice'||ter==='snow'),vzA=Math.abs(s.vz),flat=clamp((0.34-vzA/Math.max(sp,1))/0.26,0,1),fast=clamp((sp-6)/9,0,1);
  var rollK=d.roller?1:Math.max(clamp((Math.abs(s.bank)-0.55)/0.35,0,1)*clamp((sp-9)/6,0,1),flat*fast*0.85);
  if(s.hand<0&&!d.roller)rollK=Math.min(1,rollK*1.2);
  rollK=Math.min(1,rollK*(h.rollMul||1));
  if(!firm)rollK=0;
  if(ter==='ice')rollK=Math.max(rollK,0.9);
  if(rollK>0.45){s.phase='slide';s.rolling=true;var kp=0.62+0.26*rollK;s.vx*=kp;s.vy*=kp;s.fr=(ter==='ice')?FRICTION.ice:lerp(FRICTION[ter]||24,3.0,rollK);}
  else{s.phase='slide';s.rolling=false;var keep=(ter==='ice')?0.97:0.62-0.12*clamp(vzA/10,0,1);s.vx*=keep;s.vy*=keep;s.fr=(FRICTION[ter]||24)*((ter==='grass'||ter==='hard')?(h.fricMul||1):1);}
  if(s.jit&&sp>3){var pa=Math.atan2(s.vy,s.vx)+(rnd(s)-0.5)*0.5*(0.4+rollK);var spn=Math.hypot(s.vx,s.vy);s.vx=Math.cos(pa)*spn;s.vy=Math.sin(pa)*spn;}
  s.vz=0;
}

function step(s,h,dt,clock){
  if(s.phase==='done')return;
  s.t+=dt;s.stepN++;
  var W=windAt(h,clock,s.ws);
  if(h.tunnels){var tu=tunnelAt(h,s.x,s.y);if(tu){var tk=tu.t.sp*tu.k*(s.ws==null?1:s.ws)*(h.windMul||1);W={x:W.x+Math.cos(tu.t.dir)*tk,y:W.y+Math.sin(tu.t.dir)*tk,sp:W.sp};if(!s.inTun){s.inTun=1;s.events.push({t:'tunnel',x:s.x,y:s.y});}}}
  s.px=s.x;s.py=s.y;
  if(s.phase==='air'){
    var d=s.disc,k=h.windK,zf=0.35+0.65*Math.min(1,s.z/6),wf=(d.windF||1),wx=W.x*k*zf*wf,wy=W.y*k*zf*wf;
    var rx=s.vx-wx,ry=s.vy-wy,sa=Math.hypot(rx,ry),f=sa/d.vmax;
    var lr=sa/(d.vmax*d.liftRef);
    var rn=h.rain||0;s.vz+=(G*d.glide*(1-0.07*rn)*lr*lr-G)*dt;
    s.vz*=(1-0.35*dt);if(s.vz<-14)s.vz=-14;
    var ba=Math.abs(s.bank);
    var dec=(DK*d.drag*sa*sa*(1+0.8*ba)+0.04*sa)*(1+0.14*rn);
    var sn=Math.max(0,sa-dec*dt),ha=Math.atan2(ry,rx);
    var turnF=clamp((f-0.60)/0.40,0,1.3),fadeF=clamp((0.60-f)/0.60,0,1);
    var w=d.turn*turnF*(1+0.5*Math.max(0,-s.bank))-d.fade*Math.pow(fadeF,1.3)*(1+0.4*Math.max(0,s.bank))-s.bank*d.bankK*(0.35+0.65*f);
    ha+=w*s.hand*dt;
    s.vx=sn*Math.cos(ha)+wx;s.vy=sn*Math.sin(ha)+wy;
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
    if(s.z>s.maxZ)s.maxZ=s.z;
    obstacles(s,h,clock);
    if(s.phase==='done')return;
    if(checkBasket(s,h))return;
    if(s.z<=0&&s.vz<0)land(s,h,clock);
    if(s.t>16&&s.phase==='air'){s.vz=-8;}
  } else {
    // sliding or rolling
    var sl=slopeAt(h,s.x,s.y);s.vx-=sl.x*SLOPE_K*dt;s.vy-=sl.y*SLOPE_K*dt;
    var sp=Math.hypot(s.vx,s.vy);
    var ter=terrainAt(h,s.x,s.y);
    if(ter==='water'){finish(s,'water',{ter:ter});s.events.push({t:'splash',x:s.x,y:s.y});return;}
    if(ter==='lava'){finish(s,'lava',{ter:ter});return;}
    if(ter==='void'){finish(s,'void',{ter:ter});return;}
    var fr=(ter==='ice')?FRICTION.ice:(s.rolling?Math.max(s.fr,FRICTION[ter]>40?FRICTION[ter]:s.fr):FRICTION[ter]||24);
    if(s.rolling){var cw=-s.bank*0.55*s.hand*(sp/s.disc.vmax);var a=Math.atan2(s.vy,s.vx)+cw*dt;s.vx=Math.cos(a)*sp;s.vy=Math.sin(a)*sp;}
    var ns=Math.max(0,sp-fr*dt);
    if(sp>0){s.vx*=ns/sp;s.vy*=ns/sp;}
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.z=0;
    obstacles(s,h,clock);
    if(s.phase==='done')return;
    if(checkBasket(s,h))return;
    if(ns<(s.rolling?1.0:0.45)){
      var t2=terrainAt(h,s.x,s.y);
      s.vx=s.vy=0;
      if(t2==='water'){finish(s,'water',{ter:t2});return;}
      if(t2==='lava'){finish(s,'lava',{ter:t2});return;}
      if(t2==='void'){finish(s,'void',{ter:t2});return;}
      if(t2==='oob'){finish(s,'oob',{ter:t2});return;}
      if(t2==='rough'){finish(s,'rough',{ter:t2});return;}
      finish(s,'ok',{ter:t2});return;
    }
    if(s.t>40){finish(s,'ok',{ter:terrainAt(h,s.x,s.y)});}
  }
  if(s.stepN%4===0&&s.path.length<900)s.path.push([s.x,s.y,s.z]);
}

function runToEnd(s,h,clock,dt){
  dt=dt||1/90;var n=0;
  while(s.phase!=='done'&&n<20000){step(s,h,dt,clock+s.t);n++;}
  return s;
}

/* prediction: same physics, no noise, no randomness in basket */
function predict(o,h,clock,windScale){
  var s=launch({jit:false,det:true,disc:o.disc,power:o.power,heading:o.heading,bank:o.bank,loft:o.loft,hand:o.hand,x:o.x,y:o.y,lie:o.lie,ws:windScale});
  var pts=[[s.x,s.y,s.z]],n=0,landed=null,hit=null,dt=1/45;
  while(s.phase!=='done'&&n<2500){
    step(s,h,dt,clock+s.t);n++;
    if(n%2===0)pts.push([s.x,s.y,s.z]);
    if(!landed&&s.landPt)landed={x:s.landPt.x,y:s.landPt.y};
    if(!hit&&s.hit){hit={x:s.x,y:s.y};}
  }
  pts.push([s.x,s.y,s.z]);
  return {pts:pts,landed:landed||{x:s.x,y:s.y},end:{x:s.x,y:s.y},hit:hit,type:s.result?s.result.type:'ok',ter:s.result&&s.result.ter};
}

WD.Sim={slopeAt:slopeAt,DISCS:DISCS,DISC_BY_ID:DISC_BY_ID,FRICTION:FRICTION,G:G,PI:PI,TAU:TAU,clamp:clamp,lerp:lerp,rng:rng,gauss:gauss,inPoly:inPoly,segDist:segDist,segCross:segCross,tunnelAt:tunnelAt,polyDist:polyDist,
 terrainAt:terrainAt,windAt:windAt,geyserOn:geyserOn,geyserWarn:geyserWarn,animalPos:animalPos,gondolaPos:gondolaPos,orbiterPos:orbiterPos,bladeAngle:bladeAngle,
 launch:launch,step:step,runToEnd:runToEnd,predict:predict,rnd:rnd};
})();
