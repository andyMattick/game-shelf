/* Wanderdisc explains itself (pipeline brief 06). Pure functions over what the player can see: no DOM, no state
   changes, no Math.random. The page (game.js) and the Node tests (tests/explain.js) use the same code.
   - advice(c): the 💡 line, most useful first: [{pri, k, text}]
   - spotCard(h, x, y, clock): the hover/tap card for a point on the course, with the hazard intents (when a geyser
     erupts next, where the guardian bird is heading)
   - discCard(def), windCard(h, clock, heading): cards for the bag and the wind
   - checklists for every locked thing: grand(), career(), course(), upgrade(), disc()
   - levelProgress(xp): the XP bar */
(function(){
'use strict';
var Sim=WD.Sim,PI=Math.PI;
function r0(x){return Math.round(x);}
function fmt1(x){return (Math.round(x*10)/10).toFixed(1);}
function wrap(a){while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a;}
var PEN={water:'Water: +1 stroke, and a disc that sinks is lost for the round.',void:'Ravine: +1 stroke and the disc is gone for the round.',lava:'Lava: +1 stroke and the disc burns up.',oob:'Out of bounds: +1 stroke, throw again from your last spot.'};

/* how far each disc carries at full power, flat, on still air (metres): cached per disc */
var CARRY={};
function carryOf(d){
  if(CARRY[d.id]!=null)return CARRY[d.id];
  var h={w:400,h:400,zones:[],obs:[],basket:{x:-50,y:-50},capR:0.5,wind:{dir:0,speed:0},windK:0.95,base:'grass',hills:null};
  var p=Sim.predict({disc:d,power:1,heading:-PI/2,bank:0,loft:0.35,hand:1,x:200,y:390,lie:null},h,0,0);
  CARRY[d.id]=Math.max(10,390-p.end.y);return CARRY[d.id];
}
// the disc and power a sensible player would start from for this distance (before wind)
function pickDisc(bag,dist){
  var best=null;
  bag.forEach(function(d){var c=carryOf(d),need=dist/c;if(need>1.05)return;var sc=Math.abs(need-0.75)+(d.roller||d.skip?0.4:0);if(!best||sc<best.sc)best={d:d,pw:Math.min(1,Math.max(0.2,need)),sc:sc};});
  if(!best)bag.forEach(function(d){var c=carryOf(d);if(!best||c>best.c)best={d:d,pw:1,c:c,sc:9};});
  return best;
}
// what lies on the straight line from the lie toward the basket: the first hazard, and how far out
function lineHazard(h,from,to,maxD){
  var L=Math.hypot(to.x-from.x,to.y-from.y),n=Math.ceil(Math.min(L,maxD)/2),seen=null;
  for(var i=2;i<=n;i++){var t=i*2/L;if(t>1)break;var x=from.x+(to.x-from.x)*t,y=from.y+(to.y-from.y)*t,ter=Sim.terrainAt(h,x,y);
    if(ter==='water'||ter==='void'||ter==='lava'||ter==='oob'){seen={ter:ter,d:i*2};break;}}
  if(!seen)return null;
  // how far until dry ground again (the carry)
  for(var k=seen.d+2;k<L;k+=2){var t2=k/L,x2=from.x+(to.x-from.x)*t2,y2=from.y+(to.y-from.y)*t2,t3=Sim.terrainAt(h,x2,y2);if(t3!=='water'&&t3!=='void'&&t3!=='lava'&&t3!=='oob'){seen.clear=k;break;}}
  return seen;
}
// the first tall thing standing on the straight line, and the nearest open aim either side (geometry only: the
// caddie upgrade is what solves the whole flight)
function lineBlocker(h,from,to,maxD){
  var bear=Math.atan2(to.y-from.y,to.x-from.x),L=Math.min(maxD,Math.hypot(to.x-from.x,to.y-from.y));
  function firstHit(a,reach){var ux=Math.cos(a),uy=Math.sin(a),best=null;
    (h.obs||[]).forEach(function(o){if((o.k!=='round'&&o.k!=='pyr')||o.h<4)return;var dx=o.x-from.x,dy=o.y-from.y,al=dx*ux+dy*uy;if(al<3||al>reach)return;var lat=Math.abs(-dx*uy+dy*ux);if(lat<o.r+0.7&&(!best||al<best.al))best={o:o,al:al};});return best;}
  var hit=firstHit(bear,L);if(!hit)return null;
  var reach=Math.min(L,hit.al+14);
  for(var k=1;k<=15;k++){var dg=k<=7?k*4:28+(k-7)*5;for(var sd=-1;sd<=1;sd+=2){if(!firstHit(bear+sd*dg*PI/180,reach))return {o:hit.o,d:Math.round(hit.al),deg:dg,side:sd<0?'left':'right'};}}
  return {o:hit.o,d:Math.round(hit.al),deg:0};
}
var TER_NAME={water:'Water',void:'A ravine',lava:'Lava',oob:'Out of bounds'};
/* c: {h, lie:{x,y,ter}, wind:{x,y,sp}, bag:[disc defs], putter:bool, caddie:res|null, strokes, puttRange:16} */
function advice(c){
  var h=c.h,L=c.lie,B=h.basket,d=Math.hypot(B.x-L.x,B.y-L.y),out=[],bear=Math.atan2(B.y-L.y,B.x-L.x);
  var w=c.wind||{x:0,y:0,sp:0},head=-(w.x*Math.cos(bear)+w.y*Math.sin(bear)),cross=w.x*Math.cos(bear+PI/2)+w.y*Math.sin(bear+PI/2);
  if(d<=(c.puttRange||16)&&c.putter){
    out.push({pri:10,k:'putt',text:r0(d)+' m: putt it. Tap PUTT (or P), lock the power, then the aim'+(Math.abs(cross)>1.5?'; the crosswind pushes it '+(cross>0?'right':'left')+', so aim a touch '+(cross>0?'left':'right'):'')+'.'});
    return out;
  }
  var hz=lineHazard(h,L,B,d);
  var windTxt='';
  if(head>1.5)windTxt='Headwind '+fmt1(head);else if(head<-1.5)windTxt='Tailwind '+fmt1(-head);
  if(Math.abs(cross)>1.5)windTxt+=(windTxt?', ':'')+'crosswind '+fmt1(Math.abs(cross))+' pushing '+(cross>0?'right':'left');
  var lieTxt=L.ter==='sand'?'From the sand you lose a fifth of your power. ':L.ter==='mud'?'Plugged in mud: a little less power. ':L.mod&&L.mod.power<0.75?'From the rough: less power and a wobblier release. ':'';

  if(c.caddie&&!c.caddie.putt&&c.bag[c.caddie.i]){
    var cd=c.bag[c.caddie.i];
    out.push({pri:9,k:'caddie',text:(windTxt?windTxt+': ':'')+lieTxt+'the caddie suggests the '+cd.name+' at '+r0(c.caddie.pw*100)+'% power'+(Math.abs(c.caddie.off)>0.03?', aimed '+r0(Math.abs(c.caddie.off)*180/PI)+'° '+(c.caddie.off<0?'left':'right'):'')+'.',caddie:true});
  } else {
    var again=c.last&&c.last.from&&Math.hypot(c.last.from.x-L.x,c.last.from.y-L.y)<1.5&&/water|oob|void|lava/.test(c.last.res)?c.last:null;
    var pk=pickDisc(c.avail||c.bag,d*(head>1.5?1+head*0.035:head<-1.5?1+head*0.025:1)*(L.ter==='sand'?1.25:1));
    if(pk){
      var club='';
      var bl=lineBlocker(h,L,B,Math.min(d,Math.min(110,carryOf(pk.d)*pk.pw*1.1))),aim=0,why='';
      if(bl&&bl.deg){aim=bl.side==='left'?-bl.deg:bl.deg;why=' (a '+(KNAME[bl.o.kind]||'tree').toLowerCase()+' blocks the straight line '+bl.d+' m out)';}
      else if(bl){why=' (a '+(KNAME[bl.o.kind]||'tree').toLowerCase()+' blocks the straight line '+bl.d+' m out: curve it round with Angle, or go over with high Loft)';}
      else if(Math.abs(cross)>2.5){aim=(cross>0?-1:1)*Math.min(12,Math.round(Math.abs(cross)*1.6));why=' (into the crosswind)';}
      var pw=pk.pw,pre='';
      if(again){var sd=again.side==='right'?-1:again.side==='left'?1:0;aim+=sd*6;pw=Math.max(0.3,pw*0.85);pre='Your last throw from here went '+({water:'in the water',oob:'out of bounds',void:'into the ravine',lava:'into the lava'}[again.res])+(again.side?' to the '+again.side:'')+'. This time ';}
      club=head>3?'club up, ':head<-3&&pw<0.97?'it will carry, so ease off: ':'';
      var aimTxt=Math.abs(aim)>=2?', aimed about '+Math.abs(aim)+'° '+(aim<0?'left':'right'):'';
      var reach=carryOf(pk.d)*pw,hzTxt='';
      if(hz&&hz.d<reach+8){var nm={water:'water',void:'a ravine',lava:'lava',oob:'out of bounds'}[hz.ter];hzTxt=hz.clear&&hz.clear<=reach?' It must carry '+nm+' from '+hz.d+' to '+hz.clear+' m.':' Careful: '+nm+' crosses the line '+hz.d+' m out, so lay up short of it or aim for dry ground.';}
      out.push({pri:8,k:'disc',aim:aim,text:(pre?pre:(windTxt?windTxt+': ':''))+lieTxt+(pre?'':club)+'try the '+pk.d.name+' at about '+r0(pw*100)+'% power'+aimTxt+why+(pk.pw>=1&&d>carryOf(pk.d)*1.02?'; it will not reach, so land it on open grass':'')+'.'+hzTxt});
    }
  }
  if(hz){
    var pn={water:'+1 and the disc may sink',void:'+1 and the disc is lost',lava:'+1 and the disc burns',oob:'+1 from your last spot'}[hz.ter];
    out.push({pri:7,k:'hazard',text:TER_NAME[hz.ter]+' on the line '+hz.d+' m out'+(hz.clear?' (dry again at '+hz.clear+' m)':'')+': carry it or play around it ('+pn+').'});
  }
  (h.obs||[]).forEach(function(o){
    if(o.k==='mando'){var dm=Math.hypot(o.x-L.x,o.y-L.y);if(dm<d+4){out.push({pri:7.5,k:'mando',text:'Mando ahead: pass the post on the red arrow’s side. Crossing the dashed red line costs +1 from the drop zone.'});}}
  });
  if(h.tunnels&&h.tunnels.length)out.push({pri:6,k:'tunnel',text:'Wind tunnel: inside the white streaks the wind is much stronger, '+fmt1(h.tunnels[0].sp)+' m/s extra. Throw lower to stay under it, or aim upwind.'});
  if(c.strokes>=h.par+3)out.push({pri:6.5,k:'cap',text:'You pick up at '+(h.par+5)+' strokes. Play safe to the open grass.'});
  out.sort(function(a,b){return b.pri-a.pri;});
  out.forEach(function(x){x.text=x.text.charAt(0).toUpperCase()+x.text.slice(1);});
  return out;
}

/* ---------- cards ---------- */
function discCard(d){
  var c=carryOf(d),lines=[d.cls+' · flight '+d.fn.join(' · ')+' (speed, glide, turn, fade)','Carries about '+r0(c)+' m flat at full power on still air.'];
  if(d.roller)lines.push('Launches low and rolls: good under trees and across open ground; bad in water and rough.');
  else if(d.turn>0.25)lines.push('Turns right at full power (backhand), then fades left. Tilt it into a hyzer to hold a straight line.');
  else if(d.fade>1)lines.push('An S-curve: right first, then a hard hook back left.');
  else if(d.fade>=0.5)lines.push('Holds a line, finishes with a small hook left (backhand).');
  else lines.push('Dead straight: the easiest disc to aim.');
  if(d.skip)lines.push('Skips across water and never sinks.');
  if(d.glow)lines.push('Glows at night: much easier to find in the rough.');
  if(d.keep)lines.push('Never lost: it always comes back to your bag.');
  if(d.windF>1.1)lines.push('Catches the wind more than most.');
  return {title:d.name,lines:lines};
}
function windCard(h,clock,heading){
  var w=Sim.windAt(h,clock,1),from=Math.atan2(-w.y,-w.x),dirs=['east','south-east','south','south-west','west','north-west','north','north-east'];
  var lines=['Blowing at '+fmt1(w.sp)+' m/s from the '+dirs[((Math.round(from/(PI/4))%8)+8)%8]+' (north is up). It gusts: watch the arrow.'];
  if(heading!=null){var hd=-(w.x*Math.cos(heading)+w.y*Math.sin(heading)),cr=w.x*Math.cos(heading+PI/2)+w.y*Math.sin(heading+PI/2);
    lines.push(Math.abs(hd)<1?'Almost no head or tailwind on your line.':(hd>0?'Headwind '+fmt1(hd)+' m/s: shorter, and a fast disc turns more. Club up.':'Tailwind '+fmt1(-hd)+' m/s: longer, and discs fade earlier.'));
    if(Math.abs(cr)>1)lines.push('Crosswind '+fmt1(Math.abs(cr))+' m/s pushes the disc '+(cr>0?'right':'left')+'.');}
  lines.push('Higher throws feel more wind. The dotted preview line already includes it (except in Pro mode).');
  return {title:'Wind',lines:lines};
}
// what moving hazards will do next (the "intents" of the course): pure functions of the clock
function hazardIntents(o,clock){
  if(o.k==='geyser'){var p=((clock+o.phase)%o.period)/o.period,on=p>1-o.duty,next=on?0:(1-o.duty-p)*o.period,left=on?(1-p)*o.period:0;
    return on?'Erupting now for '+fmt1(left)+' s more: anything over it gets thrown up.':'Erupts every '+r0(o.period)+' s for '+fmt1(o.period*o.duty)+' s. Next eruption in '+fmt1(next)+' s.';}
  if(o.k==='orbiter'){var per=2*PI/Math.abs(o.w);return 'Circles the basket once every '+fmt1(per)+' s, low (under 4 m). Time your throw for when it is on the far side.';}
  if(o.k==='windmill'){return 'Four blades turn once every '+fmt1(2*PI/Math.abs(o.w))+' s between 2.5 and '+r0(o.hubH+4)+' m up. Go low under them or time the gap.';}
  if(o.k==='animal'){var u=Sim.animalPos(o,clock);return 'Walks back and forth every '+r0(o.period)+' s. Heading '+(u.dir>0?'toward the far end':'back')+'.';}
  if(o.k==='gondola'){return 'A cable car crossing every '+r0(o.period)+' s at '+r0(o.z0)+' to '+r0(o.z1)+' m up.';}
  return null;
}
var KNAME={pagoda:'Pagoda',taiko:'Drum bumper',lantern:'Stone lantern',cherry:'Cherry tree',bamboo:'Bamboo',pine:'Pine',palm:'Palm',acacia:'Acacia',jungle:'Jungle tree',poplar:'Poplar',cactus:'Cactus',rock:'Rock',basalt:'Basalt column',boulder:'Boulder',kopje:'Rock tower',termite:'Termite mound',sphinx:'Sphinx',mushroom:'Mushroom bumper',tiki:'Tiki bumper',uluru:'Giant rock',volcano:'Volcano',chalet:'Building',pyramid:'Pyramid',gum:'Gum tree'};
function spotCard(h,x,y,clock){
  var best=null,bd=1e9;
  (h.obs||[]).forEach(function(o){var p=o;if(o.k==='animal')p=Sim.animalPos(o,clock);else if(o.k==='gondola')p=Sim.gondolaPos(o,clock);else if(o.k==='orbiter')p=Sim.orbiterPos(o,clock);
    var r=o.k==='windmill'?o.L:(o.r||1),dd=Math.hypot(x-p.x,y-p.y)-r;if(dd<1.2&&dd<bd){bd=dd;best=o;}});
  var B=h.basket;
  if(Math.hypot(x-B.x,y-B.y)<2.2)return {title:'Basket',lines:['Inside 16 m you can putt (the PUTT button). A disc that arrives fast can rattle out of the chains.']};
  if(best){
    var o=best,intents=hazardIntents(o,clock),it=intents,lines=[];
    if(o.k==='mando')return {title:'Mando',lines:['A mandatory: pass the post on the side the red arrow points to.','Crossing the dashed red line is +1 stroke, and you throw next from the drop zone (DZ).']};
    if(o.k==='geyser')return {title:o.hot?'Fire fountain':'Geyser',lines:[it,'Bad timing can launch your disc anywhere.']};
    if(o.k==='orbiter')return {title:'Guardian '+(o.kind==='drone'?'drone':o.kind==='wisp'?'wisp':'bird'),lines:[it,'If it hits your disc, the disc drops where it is.']};
    if(o.k==='windmill')return {title:'Windmill',lines:[it]};
    if(o.k==='animal')return {title:o.kind.charAt(0).toUpperCase()+o.kind.slice(1),lines:[it,'Discs bounce off it.']};
    if(o.k==='gondola')return {title:'Cable car',lines:[it]};
    var nm=KNAME[o.kind]||'Obstacle';
    lines.push((o.bump?'A bumper: it throws your disc back hard and high.':'Solid up to '+r0(o.h)+' m. A disc that hits it drops.')+(o.h<4?' Low enough to throw over.':o.h>12?' Too tall to go over: go around.':''));
    return {title:nm,lines:lines};
  }
  if(h.tunnels){var tu=Sim.tunnelAt(h,x,y);if(tu)return {title:'Wind tunnel',lines:['The gap channels the wind: '+fmt1(tu.t.sp)+' m/s extra toward the white chevrons.','Throw low and fast through it, or aim upwind.']};}
  var ter=Sim.terrainAt(h,x,y);
  var T={water:['Water',PEN.water,'The Skipper skips over it; the Pebble always comes back.'],void:['Ravine',PEN.void],lava:['Lava',PEN.lava],oob:['Out of bounds',PEN.oob],
    sand:['Sand','You can play from here, but throws lose about a fifth of their power.'],mud:['Mud','Discs stop dead. Throws from here lose a little power.'],
    rough:['Rough','Thick grass: discs stop fast, and you may have to search for yours (night makes it harder).'],ice:['Ice','Slick: discs slide a long way. Land short and let it run.'],
    snow:['Snow','Soft: discs stop quickly.'],hard:['Hard ground','Firm and fast: discs keep rolling.'],grass:['Fairway','Good grass. Flat landings roll a little.']}[ter]||['Ground',''];
  var sl=Sim.slopeAt(h,x,y),sm=Math.hypot(sl.x,sl.y),lines=[T[1]];if(T[2])lines.push(T[2]);
  if(sm>0.04)lines.push('Sloped: discs roll downhill here.');
  return {title:T[0],lines:lines.filter(Boolean)};
}

/* ---------- checklists for locked things: [{ok, text}] ---------- */
var CHK={
  grand:function(s){return [{ok:!!s.grand,text:'Finish the World Tour'},{ok:s.level>=3,text:'Reach level 3 (you are level '+s.level+')'}];},
  career:function(ev,i,prev,s){var l=[];if(i>0)l.push({ok:i<=s.un,text:'Top three in the '+prev.name});l.push({ok:s.level>=ev.lvl,text:'Level '+ev.lvl+' (you are level '+s.level+')'});if(ev.fee)l.push({ok:s.coins>=ev.fee,text:ev.fee+' coins to enter (you have '+s.coins+')'});return l;},
  course:function(s){return [{ok:!!s.grand,text:'Finish the World Tour to play every hole on its own'}];},
  upgrade:function(u,lv,s){var need=u.lvl[Math.min(u.max-1,lv)],price=u.price[Math.min(u.max-1,lv)];return [{ok:s.level>=need,text:'Level '+need+' (you are level '+s.level+')'},{ok:s.coins>=price,text:price+' coins (you have '+s.coins+')'}];},
  disc:function(d,s){return [{ok:s.coins>=d.price,text:d.price+' coins (you have '+s.coins+')'}];}
};
function checklistHtml(list){return '<ul class="chk">'+list.map(function(c){return '<li class="'+(c.ok?'ok':'no')+'">'+(c.ok?'✓':'✗')+' '+c.text+'</li>';}).join('')+'</ul>';}
function checklistText(list){return list.map(function(c){return (c.ok?'✓ ':'✗ ')+c.text;}).join('  ');}
function levelProgress(xp){var l=1+Math.floor(Math.sqrt(Math.max(0,xp)/40)),a=Math.round(40*(l-1)*(l-1)),b=Math.round(40*l*l);return {lv:l,into:xp-a,need:b-a,pct:Math.max(0,Math.min(1,(xp-a)/(b-a)))};}

WD.Help={advice:advice,spotCard:spotCard,discCard:discCard,windCard:windCard,hazardIntents:hazardIntents,carryOf:carryOf,pickDisc:pickDisc,lineHazard:lineHazard,lineBlocker:lineBlocker,CHK:CHK,checklistHtml:checklistHtml,checklistText:checklistText,levelProgress:levelProgress};
})();
