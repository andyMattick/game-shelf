/* Wanderdisc rival bots and the bot-round engine. Pure JavaScript: no window, document, timers or Math.random, so the
   same code runs in the page, in Node tests, in the pipeline's bare context and (through api.js) in a Unity port.
   - WD.Bots.choose(h, lie, mod, rv, R, clock, lost): the throw a rival picks (it tries N lines with Sim.predict and
     keeps the best). R is the bot's own random stream; it never reads the game's dice.
   - WD.Bots.resolve(h, lie, rv, pick, D, clock): plays that throw for real with the game's dice D (release noise and
     the flight's own seed), and says where it ended, with the flight path for ghost throws.
   - WD.Bots.playHole(h, rv, clock, R, D): a whole hole, as the career uses it.
   - WD.Round: a deterministic round of bot players over hand-built holes (JSON state, JSON actions), for api.js. */
(function(){
'use strict';
var Sim=WD.Sim,Data=WD.Data,clamp=Sim.clamp;
var BASE=['pebble','compass','wayfarer'];
function bagOf(rv){return Sim.DISCS.filter(function(d){return BASE.indexOf(d.id)>=0||(rv.extra||[]).indexOf(d.id)>=0;});}
function lieModOf(ter){return ter==='sand'?{power:.8,noise:1.5}:ter==='mud'?{power:.85,noise:1.2}:null;}
function score(h,pr){
  var d=Math.hypot(pr.end.x-h.basket.x,pr.end.y-h.basket.y);
  switch(pr.type){case 'holed':return -100;case 'ok':return d;case 'rough':return d+8;case 'oob':return d+35;default:return d+70;}
}
function puttChance(h,d0,rv){return clamp((0.97-0.045*d0)*(0.55+0.45*rv.skill)*(1+0.15*(rv.pro||0))*(h.rain?0.93:1),0.05,0.97);}

function choose(h,lie,mod,rv,R,clock,lost){
  var d0=Math.hypot(h.basket.x-lie.x,h.basket.y-lie.y);
  if(d0<=16)return {putt:true,d:d0};
  var av=bagOf(rv).filter(function(d){return !(lost&&lost[d.id]);});if(!av.length)return null;
  var N=22+Math.round(rv.skill*70+(rv.pro||0)*80),bear=Math.atan2(h.basket.y-lie.y,h.basket.x-lie.x),best=null,bs=1e9;
  for(var i=0;i<N;i++){
    var disc=av[Math.floor(R()*av.length)];
    var p={disc:disc,power:Math.min(1,0.05+R()*(d0<30?0.6:1.0)),heading:bear+(R()-.5)*(d0<30?0.3:1.6),bank:R()*2-1,loft:R(),hand:R()<0.75?1:-1};
    var sc=score(h,Sim.predict({disc:disc,power:p.power,heading:p.heading,bank:p.bank,loft:p.loft,hand:p.hand,x:lie.x,y:lie.y,lie:mod},h,clock,1));
    if(sc<bs){bs=sc;best=p;}
  }
  return best;
}
// what the throw does on the ground; D is the game's dice. Returns {res, path, strokes (penalty strokes), lostId, lie, mod}
function resolve(h,lie,mod,rv,pick,D,clock){
  var m=(1.9-1.2*rv.skill)*(1-0.4*(rv.pro||0));
  if(pick.putt){
    var d0=Math.hypot(h.basket.x-lie.x,h.basket.y-lie.y);
    if(D()<puttChance(h,d0,rv))return {res:'holed',putt:true,from:{x:lie.x,y:lie.y},to:{x:h.basket.x,y:h.basket.y},pen:0};
    var nl={x:h.basket.x+(D()-.5)*3,y:h.basket.y+(D()-.5)*3};
    var tap=Math.hypot(nl.x-h.basket.x,nl.y-h.basket.y)<1.2;
    return {res:tap?'tapin':'missed',putt:true,from:{x:lie.x,y:lie.y},to:nl,lie:nl,mod:null,pen:0};
  }
  var sig=(0.4+2.2*pick.power*pick.power)*Math.PI/180*(mod?mod.noise:1)*m;
  var s=Sim.launch({disc:pick.disc,power:pick.power,heading:pick.heading,bank:pick.bank,loft:pick.loft,hand:pick.hand,x:lie.x,y:lie.y,lie:mod,
    errH:Sim.gauss(D)*sig,errB:Sim.gauss(D)*0.04*pick.power*m,ws:1,seed:Math.floor(D()*2147483647)});
  Sim.runToEnd(s,h,clock);
  var r=s.result,out={res:r.type,from:{x:lie.x,y:lie.y},to:{x:r.x,y:r.y},disc:pick.disc.id,path:s.path.filter(function(_,i){return i%3===0;}).map(function(p){return [Math.round(p[0]*10)/10,Math.round(p[1]*10)/10,Math.round(p[2]*10)/10];}),pen:0,lie:{x:lie.x,y:lie.y},mod:mod};
  out.path.push([Math.round(r.x*10)/10,Math.round(r.y*10)/10,0]);
  if(r.type==='ok'){out.lie={x:r.x,y:r.y};out.mod=lieModOf(r.ter);}
  else if(r.type==='rough'){if(D()<.7){out.lie={x:r.x,y:r.y};out.mod={power:.7,noise:2};}else{out.pen=1;out.lostId=pick.disc.id;}}
  else if(r.type==='water'){out.pen=1;if(D()<.3&&!pick.disc.float&&!pick.disc.keep)out.lostId=pick.disc.id;}
  else if(r.type==='oob'){out.pen=1;if(r.mando&&r.dz){out.lie={x:r.dz[0],y:r.dz[1]};out.mod=null;}}
  else if(r.type!=='holed'){out.pen=1;if(!pick.disc.keep)out.lostId=pick.disc.id;}
  return out;
}
function playHole(h,rv,clock,R,D){
  D=D||R;
  var lie={x:h.tee.x,y:h.tee.y},mod=null,strokes=0,lost={},cap=h.par+5,log=[],guard=0;
  while(strokes<cap&&guard++<30){
    var pick=choose(h,lie,mod,rv,R,clock,lost);if(!pick)break;
    var o=resolve(h,lie,mod,rv,pick,D,clock);
    strokes++;strokes+=o.pen;log.push(o);
    if(o.res==='holed')return {strokes:Math.min(cap,strokes),log:log,holed:true};
    if(o.res==='tapin'){strokes++;return {strokes:Math.min(cap,strokes),log:log,holed:true};}
    if(o.lostId)lost[o.lostId]=1;
    lie=o.lie;mod=o.mod;
  }
  return {strokes:cap,log:log,holed:false};
}

/* ---------- a round of bot players (the engine behind api.js) ---------- */
var cache={};
function holeAt(i){if(!cache[i])cache[i]=Data.compile(Data.defs[i],i);return cache[i];}
function holeIndex(id){for(var i=0;i<Data.defs.length;i++)if(Data.defs[i].id===id)return i;return -1;}
function dice(st){return function(){var a=(st.seed+0x6D2B79F5)|0;st.seed=a;var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
function hashStr(s){var h=0x811c9dc5;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}return h|0;}
var Round={
  // opts: {holes:[ids], players:[{name, skill, extra}]}; everything else comes from the seed
  newGame:function(seed,opts){
    opts=opts||{};var r=Sim.rng((seed|0)*7919+17),ids=opts.holes;
    if(!ids){ids=[];var pool=Data.defs.map(function(d){return d.id;});for(var k=0;k<3;k++)ids.push(pool.splice(Math.floor(r()*pool.length),1)[0]);}
    var ps=opts.players||[0,1,2].map(function(i){return {name:'Bot '+(i+1),skill:Math.round((0.3+r()*0.65)*100)/100,extra:[]};});
    var st={v:1,seed:(seed|0)^0x5bd1e995,holes:ids,hi:0,clock:5,players:ps.map(function(p){return {name:p.name,skill:p.skill,extra:(p.extra||[]).slice(),strokes:[],n:0,lie:null,mod:null,lost:{},done:false};}),last:null,over:false};
    Round.startHole(st);return st;
  },
  startHole:function(st){var h=holeAt(holeIndex(st.holes[st.hi]));st.players.forEach(function(p){p.n=0;p.lie={x:h.tee.x,y:h.tee.y};p.mod=null;p.lost={};p.done=false;});},
  hole:function(st){return holeAt(holeIndex(st.holes[st.hi]));},
  // farthest from the basket throws next (disc golf's rule); ties go to the lower seat
  actor:function(st){if(st.over)return null;var h=Round.hole(st),best=-1,bd=-1;st.players.forEach(function(p,i){if(p.done)return;var d=Math.hypot(p.lie.x-h.basket.x,p.lie.y-h.basket.y);if(d>bd+1e-9){bd=d;best=i;}});return best<0?null:best;},
  // the bot's own stream: a hash of what it can see (its lie, its stroke count, the hole), never st.seed
  botAction:function(st,pid){
    var p=st.players[pid],h=Round.hole(st);
    var R=Sim.rng(hashStr([st.holes[st.hi],pid,p.n,Math.round(p.lie.x*100),Math.round(p.lie.y*100)].join(':')));
    var pick=choose(h,p.lie,p.mod,p,R,st.clock,p.lost);
    if(!pick)return {t:'giveup'};
    if(pick.putt)return {t:'putt'};
    return {t:'throw',disc:pick.disc.id,power:pick.power,heading:pick.heading,bank:pick.bank,loft:pick.loft,hand:pick.hand};
  },
  apply:function(st,pid,a){
    var p=st.players[pid],h=Round.hole(st),D=dice(st),cap=h.par+5;
    if(!p||p.done)throw new Error('not this seat’s turn');
    if(a.t==='giveup'){p.n=cap;}
    else{
      var pick=a.t==='putt'?{putt:true}:{disc:Sim.DISC_BY_ID[a.disc],power:a.power,heading:a.heading,bank:a.bank,loft:a.loft,hand:a.hand};
      if(!pick.putt&&!pick.disc)throw new Error('unknown disc '+a.disc);
      var o=resolve(h,p.lie,p.mod,p,pick,D,st.clock);
      p.n+=1+o.pen;
      st.last={pid:pid,res:o.res,from:o.from,to:o.to};
      if(o.res==='holed')p.done=true;
      else if(o.res==='tapin'){p.n++;p.done=true;}
      else{if(o.lostId)p.lost[o.lostId]=1;p.lie=o.lie;p.mod=o.mod;}
      st.clock=Math.round((st.clock+0.2)*1000)/1000;
    }
    if(p.n>=cap){p.n=cap;p.done=true;}
    if(p.done&&p.strokes.length===st.hi)p.strokes.push(p.n);
    if(st.players.every(function(q){return q.done;})){st.hi++;if(st.hi>=st.holes.length)st.over=true;else Round.startHole(st);}
    return st;
  },
  isOver:function(st){return !!st.over;},
  result:function(st){var t=st.players.map(function(p,i){var s=0;p.strokes.forEach(function(x){s+=x;});return {seat:i,name:p.name,total:s};});t.sort(function(a,b){return a.total-b.total||a.seat-b.seat;});return {standings:t,par:st.holes.reduce(function(a,id){return a+Data.defs[holeIndex(id)].par;},0)};}
};
/* ---------- career events and their rival fields ---------- */
var ALL=Data.defs.map(function(d){return d.id;});
var CAREER=[
 {id:'local',name:'Local Open',ids:['kinderdijk','kyoto','santorini'],fee:0,lvl:1,purse:[45,25,12],field:[0.15,0.5],pro:0,blurb:'A friendly three-hole weekend event. No entry fee.'},
 {id:'regional',name:'Regional Cup',ids:['alps','giza','bali','links','nz','lofoten'],fee:25,lvl:3,purse:[160,90,50],field:[0.3,0.65],pro:0.15,blurb:'Six holes. Better players, real prize money.'},
 {id:'pro',name:'Pro Tour',ids:['kyoto','fjord','canyon','links','bled','halong','petra','hawaii','tuscany'],fee:70,lvl:5,purse:[450,250,130],field:[0.5,0.8],pro:0.35,blurb:'The nine-hole world circuit with a professional field.'},
 {id:'worlds',name:'World Championship',ids:['patagonia','santorini','moher','andes','banff','reef','guilin','cappadocia','faroe','okavango','iceland','vicfalls'],fee:160,lvl:8,purse:[1400,700,350],field:[0.65,0.92],pro:0.6,blurb:'Twelve holes against the best in the world.'},
 {id:'odyssey',name:'The Odyssey',ids:ALL,fee:300,lvl:10,purse:[3200,1600,800],field:[0.75,0.97],pro:0.65,blurb:'All '+ALL.length+' courses back to back. The longest event in the game.'}
];
// five rivals for an event: a name, a hidden skill in the event's range, spare discs for the good ones, and the
// event's "pro" edge (more lines tried, steadier hands, better putting) that makes the top tiers hard
function careerField(ev,seed,names){
  var r=Sim.rng(seed),pool=names.slice(),field=[],GCOL=['#ff7ab6','#7ad7ff','#ffd166','#b48cff','#8cffb0'];
  for(var k=0;k<5;k++){var j=Math.floor(r()*pool.length);var nm=pool.splice(j,1)[0];var s=ev.field[0]+r()*(ev.field[1]-ev.field[0]);field.push({name:nm,skill:s,pro:ev.pro||0,diffs:[],strokes:[],logs:[],col:GCOL[k],busy:{},extra:[]});}
  field.forEach(function(f){var ex=Sim.DISCS.filter(function(d){return BASE.indexOf(d.id)<0;});if(f.skill>0.5){for(var q=0;q<2&&ex.length;q++)f.extra.push(ex.splice(Math.floor(r()*ex.length),1)[0].id);}});
  return field;
}
WD.Bots={CAREER:CAREER,careerField:careerField,choose:choose,resolve:resolve,playHole:playHole,puttChance:puttChance,bagOf:bagOf,Round:Round};
})();
