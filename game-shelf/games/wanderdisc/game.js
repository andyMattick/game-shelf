(function(){
'use strict';
var Sim=WD.Sim,Data=WD.Data,R=WD.Render,clamp=Sim.clamp,lerp=Sim.lerp,TAU=Sim.TAU,PI=Sim.PI,T=R.T;
function $(id){return document.getElementById(id);}
var allHoles=Data.defs.map(function(d,i){return Data.compile(d,i);});
var holes=allHoles.slice(0,9);

/* ---------- save ---------- */
/* On the Game Shelf every game shares one site's storage, so saves there go under the shelf prefix ('wd:save.v1'),
   copied once from the standalone key. Standalone and the Steam build keep 'wanderdisc.v1'. */
var SHELF_PREFIX=(window.GAME_CONFIG&&window.GAME_CONFIG.prefix)||window.GAME_PREFIX||'';
var SAVE_KEY=SHELF_PREFIX?SHELF_PREFIX+':save.v1':'wanderdisc.v1';
try{if(SHELF_PREFIX&&!localStorage.getItem(SAVE_KEY)&&localStorage.getItem('wanderdisc.v1'))localStorage.setItem(SAVE_KEY,localStorage.getItem('wanderdisc.v1'));}catch(e){}
var save={coins:0,owned:['pebble','compass','wayfarer'],best:null,tours:0,muted:false,scope:0,radar:0,skill:{},xp:0,up:{},spares:[],daily:{},replay:true,music:0.6,vol:0.55,uis:1,tut:0,career:{un:0,best:{},titles:0},custom:[],board:{},ghosts:true,advice:true,pname:'You',holeBest:{},ach:{},stats:{aces:0,coins:0,holes:0,lost:0,streak:0},grand:false};
var SCOPE=[0.45,0.62,0.8,1],SCOPE_PRICE=[0,90,180,320];
var raw=null;try{raw=(window.WDFile&&window.WDFile.load&&window.WDFile.load())||localStorage.getItem(SAVE_KEY);}catch(e){}
try{if(raw){var o=JSON.parse(raw);if(o&&o.owned){save.coins=o.coins|0;save.owned=o.owned;save.best=o.best;save.tours=o.tours|0;save.muted=!!o.muted;save.scope=Math.max(0,Math.min(3,o.scope|0));if(typeof o.vol==='number')save.vol=o.vol;save.holeBest=o.holeBest||{};save.ach=o.ach||{};save.stats=Object.assign(save.stats,o.stats||{});save.grand=!!o.grand;save.skill=o.skill||{};save.xp=o.xp|0;save.up=o.up||{};save.spares=Array.isArray(o.spares)?o.spares.slice(0,3):[];save.daily=o.daily||{};save.replay=o.replay!==false;save.music=typeof o.music==='number'?o.music:0.6;save.uis=(o.uis===1.15||o.uis===1.3)?o.uis:1;save.tut=o.tut|0;save.board=(o.board&&typeof o.board==='object')?o.board:{};save.pname=typeof o.pname==='string'&&o.pname?o.pname.replace(/[<>&"]/g,'').slice(0,14):'You';save.custom=Array.isArray(o.custom)?o.custom.filter(function(c){return c&&typeof c.code==='string'&&typeof c.n==='string';}).slice(0,24):[];save.ghosts=o.ghosts!==false;save.advice=o.advice!==false;save.career=(o.career&&typeof o.career==='object')?{un:o.career.un|0,best:o.career.best||{},titles:o.career.titles|0}:{un:0,best:{},titles:0};}}}catch(e){}
(function(){try{var pr=JSON.parse(localStorage.getItem('arcade:profile')||'null');if(pr&&pr.name&&(!save.pname||save.pname==='You'))save.pname=String(pr.name).replace(/[<>&"]/g,'').slice(0,14);}catch(e){}})();
function persist(){var s=JSON.stringify(save);try{localStorage.setItem(SAVE_KEY,s);}catch(e){}try{if(window.WDFile&&window.WDFile.save)window.WDFile.save(s);}catch(e){}}

/* ---------- audio ---------- */
var AC=null,master=null,nbuf=null;
function audio(){
  if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=save.muted?0:save.vol;master.connect(AC.destination);
    nbuf=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);var d=nbuf.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;}catch(e){AC=null;}}
  if(AC&&AC.state==='suspended'){try{AC.resume();}catch(e){}}
  if(AC&&!mus.bus)try{musInit();}catch(e){}
  return AC;
}
function tone(f0,f1,dur,type,vol,delay){var a=audio();if(!a)return;var t=a.currentTime+(delay||0),o=a.createOscillator(),g=a.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);if(f1)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol||0.2,t+0.012);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+0.05);}
function noise(dur,vol,f0,f1,q,delay,type){var a=audio();if(!a)return;var t=a.currentTime+(delay||0),s=a.createBufferSource(),fl=a.createBiquadFilter(),g=a.createGain();s.buffer=nbuf;s.loop=true;fl.type=type||'bandpass';fl.Q.value=q||1;fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(Math.max(40,f1),t+dur);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+Math.min(0.05,dur*0.3));g.gain.exponentialRampToValueAtTime(0.0001,t+dur);s.connect(fl);fl.connect(g);g.connect(master);s.start(t);s.stop(t+dur+0.05);}
var sfx={
 whoosh:function(p){noise(0.5+p*0.4,0.35,500,2400+p*1500,1.2);},
 hit:function(){tone(220,90,0.14,'square',0.16);noise(0.08,0.3,1800,900,2);},
 bump:function(){tone(180,520,0.22,'sine',0.3);tone(360,900,0.18,'triangle',0.12,0.02);},
 splash:function(){noise(0.5,0.4,1400,300,0.8);tone(300,120,0.2,'sine',0.1);},
 land:function(ter){
  if(ter==='sand'){noise(0.22,0.16,2000,600,0.6);}
  else if(ter==='ice'){tone(2600,2300,0.14,'triangle',0.09);noise(0.05,0.1,4500,3000,3);}
  else if(ter==='rough'||ter==='mud'){noise(0.16,0.2,700,250,1.2);}
  else{tone(120,55,0.12,'sine',0.26);noise(0.08,0.16,1000,320,1.5);}
 },
 ping:function(){tone(1250,1250,0.18,'sine',0.07);tone(1250,1250,0.3,'sine',0.025,0.12);},
 lock:function(){tone(520,780,0.05,'square',0.09);tone(1040,1040,0.08,'triangle',0.08,0.04);},
 step:function(){noise(0.05,0.07,500+Math.random()*300,250,1.2);},
 levelup:function(){[392,523,659,784,1046].forEach(function(f,i){tone(f,f,0.3,'triangle',0.14,i*0.09);tone(f*2,f*2,0.2,'sine',0.04,i*0.09+0.02);});},
 achv:function(){tone(784,784,0.12,'triangle',0.12);tone(1175,1175,0.3,'triangle',0.12,0.1);},
 ace:function(){[523,659,784,1046,1319,1568].forEach(function(f,i){tone(f,f,0.4,'triangle',0.15,i*0.08);});noise(0.9,0.15,3000,6000,0.7,0.3);},
 chains:function(){for(var i=0;i<14;i++)tone(2400+Math.random()*2400,1900,0.08,'triangle',0.09,i*0.03);tone(520,300,0.3,'sine',0.14);tone(160,70,0.25,'sine',0.22);noise(0.3,0.12,5000,2500,1.5);},
 rattle:function(){for(var i=0;i<4;i++)tone(2000+Math.random()*1500,1600,0.05,'triangle',0.09,i*0.06);},
 coin:function(){tone(988,988,0.08,'square',0.1);tone(1319,1319,0.18,'square',0.1,0.07);},
 ui:function(){tone(660,880,0.06,'triangle',0.12);},
 lose:function(){tone(330,150,0.5,'sawtooth',0.12);},
 win:function(){[523,659,784,1046].forEach(function(f,i){tone(f,f,0.22,'triangle',0.16,i*0.1);});},
 geyser:function(){noise(0.8,0.2,600,2000,0.7);},
 boing:function(){tone(150,420,0.25,'sine',0.25);}
};

/* ---------- music: a small generative band, one sound per place ---------- */
var THEMES={
 title:{root:57,scale:[0,2,4,7,9],bpm:88,prog:[0,3,4,2],arp:'triangle',pad:'sine',dens:0.55,bass:1,perc:'soft'},
 kyoto:{root:50,scale:[0,2,3,7,8],bpm:66,prog:[0,2,1,3],arp:'triangle',pad:'sine',dens:0.42,bass:0,perc:'none',pluck:1},
 giza:{root:52,scale:[0,1,4,5,7,8,10],bpm:84,prog:[0,0,1,0],arp:'sawtooth',pad:'triangle',dens:0.5,bass:1,perc:'drum'},
 iceland:{root:55,scale:[0,2,4,6,7,9,11],bpm:58,prog:[0,4,1,5],arp:'sine',pad:'sine',dens:0.35,bass:0,perc:'none',bell:1},
 serengeti:{root:53,scale:[0,2,4,7,9],bpm:100,prog:[0,3,0,4],arp:'triangle',pad:'triangle',dens:0.6,bass:1,perc:'drum'},
 amazon:{root:50,scale:[0,3,5,7,10],bpm:76,prog:[0,2,3,1],arp:'sine',pad:'sine',dens:0.5,bass:1,perc:'soft'},
 alps:{root:55,scale:[0,2,4,5,7,9,11],bpm:80,prog:[0,3,4,0],arp:'triangle',pad:'triangle',dens:0.45,bass:1,perc:'none'},
 outback:{root:45,scale:[0,2,4,5,7,9,10],bpm:78,prog:[0,0,3,0],arp:'triangle',pad:'sawtooth',dens:0.4,bass:1,perc:'drum',drone:1},
 kinderdijk:{root:53,scale:[0,2,4,5,7,9,11],bpm:92,prog:[0,4,5,3],arp:'triangle',pad:'sine',dens:0.55,bass:1,perc:'soft'},
 hawaii:{root:55,scale:[0,2,4,7,9],bpm:96,prog:[0,4,3,4],arp:'triangle',pad:'sine',dens:0.62,bass:1,perc:'soft',pluck:1},
 patagonia:{root:52,scale:[0,2,3,5,7,8,10],bpm:70,prog:[0,5,3,4],arp:'triangle',pad:'triangle',dens:0.4,bass:1,perc:'none'},
 aegean:{root:57,scale:[0,2,3,5,7,9,10],bpm:90,prog:[0,3,1,4],arp:'triangle',pad:'sine',dens:0.55,bass:1,perc:'soft',pluck:1},
 bali:{root:53,scale:[0,1,3,7,8],bpm:82,prog:[0,2,0,3],arp:'sine',pad:'sine',dens:0.6,bass:0,perc:'soft',bell:1}
};
THEMES.fjord=THEMES.alps;THEMES.links=THEMES.kinderdijk;THEMES.andes=THEMES.alps;THEMES.medina=THEMES.giza;THEMES.halong=THEMES.bali;THEMES.nz=THEMES.patagonia;THEMES.banff=THEMES.iceland;THEMES.greenland=THEMES.iceland;THEMES.tuscany=THEMES.aegean;THEMES.yucatan=THEMES.amazon;THEMES.reef=THEMES.hawaii;THEMES.cappadocia=THEMES.outback;THEMES.tut1=THEMES.kinderdijk;THEMES.tut2=THEMES.kinderdijk;
var mus={theme:null,id:null,bus:null,send:null,step:0,bar:0,next:0,timer:0,idx:2,windBed:null,rainBed:null};
function mtof(m){return 440*Math.pow(2,(m-69)/12);}
function musInit(){
  if(mus.bus||!AC)return;
  mus.bus=AC.createGain();mus.bus.gain.value=0.0001;
  var dl=AC.createDelay(1.0);dl.delayTime.value=0.34;var fb=AC.createGain();fb.gain.value=0.38;var wet=AC.createGain();wet.gain.value=0.3;
  var lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2600;
  mus.bus.connect(master);mus.bus.connect(dl);dl.connect(lp);lp.connect(fb);fb.connect(dl);lp.connect(wet);wet.connect(master);
  mus.timer=setInterval(musTick,110);
  // wind and rain beds
  function bed(type,f,q){var s=AC.createBufferSource();s.buffer=nbuf;s.loop=true;var fl=AC.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;var gn=AC.createGain();gn.gain.value=0.0001;s.connect(fl);fl.connect(gn);gn.connect(master);s.start();return {g:gn,f:fl};}
  mus.windBed=bed('lowpass',420,0.8);mus.rainBed=bed('highpass',3200,0.5);
  if(!mus.id)musTheme('title');
}
function musTheme(id){
  var th=THEMES[id]||THEMES.title;if(mus.id===id)return;mus.id=id;mus.theme=th;mus.step=0;mus.bar=0;mus.idx=2;if(AC)mus.next=AC.currentTime+0.15;
}
function note(freq,t,dur,type,vol,att){
  var o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=freq;
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+(att||0.01));g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g);g.connect(mus.bus);o.start(t);o.stop(t+dur+0.05);
}
function musStep(t){
  var th=mus.theme,sc=th.scale,n=sc.length,L=R.light(G.time),night=L.D>0.55;
  var chordRoot=th.prog[mus.bar%th.prog.length],st=mus.step%8;
  function deg(d,oct){var o=Math.floor(d/n);return th.root+sc[((d%n)+n)%n]+12*(o+(oct||0));}
  if(st===0){
    var dur=60/(th.bpm*(night?0.85:1))*4;
    [0,2,4].forEach(function(k,i){var f=mtof(deg(chordRoot+k,0));note(f,t,dur*1.05,th.pad,0.05,dur*0.35);note(f*1.004,t,dur*1.05,th.pad,0.03,dur*0.35);});
    if(th.bass)note(mtof(deg(chordRoot,-1)),t,dur*0.5,'sine',0.13,0.02);
    if(th.drone)note(mtof(th.root-12),t,dur*1.05,'sawtooth',0.035,0.4);
  }
  if(th.bass&&st===4)note(mtof(deg(chordRoot,-1)+(n>5?7:0)),t,0.5,'sine',0.09,0.02);
  var dens=th.dens*(night?0.6:1)*(G.phase==='flight'?0.5:1);
  if(Math.random()<dens&&(st%2===0||Math.random()<0.4)){
    mus.idx+=Math.floor(Math.random()*5)-2;if(mus.idx<0)mus.idx=2;if(mus.idx>n*2+1)mus.idx=n+1;
    var f2=mtof(deg(chordRoot+mus.idx,1)),dur2=th.bell?1.6:(th.pluck?0.55:0.4);
    note(f2,t,dur2,th.arp,th.bell?0.045:0.06,0.008);if(th.bell)note(f2*2.76,t,0.5,'sine',0.012,0.005);
  }
  if(th.perc==='drum'){if(st===0||st===5){var o=AC.createOscillator(),g=AC.createGain();o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(45,t+0.18);g.gain.setValueAtTime(0.16,t);g.gain.exponentialRampToValueAtTime(0.0001,t+0.2);o.connect(g);g.connect(mus.bus);o.start(t);o.stop(t+0.25);}}
  else if(th.perc==='soft'&&(st===2||st===6)){var s=AC.createBufferSource();s.buffer=nbuf;var fl=AC.createBiquadFilter();fl.type='highpass';fl.frequency.value=6500;var g2=AC.createGain();g2.gain.setValueAtTime(0.05,t);g2.gain.exponentialRampToValueAtTime(0.0001,t+0.05);s.connect(fl);fl.connect(g2);g2.connect(mus.bus);s.start(t);s.stop(t+0.08);}
  mus.step++;if(mus.step%8===0)mus.bar++;
}
function musTick(){
  if(!AC||!mus.bus||!mus.theme)return;
  var on=!save.muted&&save.music>0.01&&document.visibilityState!=='hidden';
  var duck=(G.phase==='flight'||putt)?0.7:1,target=on?save.music*0.55*duck:0.0001;
  mus.bus.gain.setTargetAtTime(Math.max(0.0001,target),AC.currentTime,0.4);
  // ambience beds follow the wind and rain
  if(mus.windBed){var h=G.hole,sp=(h&&G.mode==='play')?Sim.windAt(h,G.clock,1).sp:0,wg=Math.min(0.5,sp/16)*0.2*(on||!save.muted?1:0);
    mus.windBed.g.gain.setTargetAtTime(Math.max(0.0001,save.muted?0.0001:wg),AC.currentTime,0.6);mus.windBed.f.frequency.setTargetAtTime(280+sp*60,AC.currentTime,0.6);
    mus.rainBed.g.gain.setTargetAtTime(Math.max(0.0001,(save.muted||!h||G.mode!=='play'||!h.rain)?0.0001:0.07),AC.currentTime,0.8);}
  if(!on){mus.next=Math.max(mus.next,AC.currentTime);return;}
  var spb=60/(mus.theme.bpm*(R.light(G.time).D>0.55?0.85:1))/2;
  if(mus.next<AC.currentTime-0.2)mus.next=AC.currentTime+0.05;
  while(mus.next<AC.currentTime+0.35){musStep(mus.next);mus.next+=spb;}
}

var ambTimer=0;
function ambient(){
  clearTimeout(ambTimer);
  ambTimer=setTimeout(ambient,1400+Math.random()*2600);
  if(save.muted||!AC||G.mode!=='play')return;
  var L=R.light(G.time);
  if(L.D<0.25){var f=2600+Math.random()*1400;tone(f,f*1.4,0.08,'sine',0.025);tone(f*1.2,f*0.9,0.1,'sine',0.02,0.1);}
  else if(L.D>0.5){for(var i=0;i<4;i++)tone(4300,4300,0.03,'sine',0.018,i*0.06);}
}

/* ---------- game state ---------- */
var G={mode:'title',phase:'idle',hole:null,holeIdx:0,cam:{x:35,y:60,sc:4},tm:0,clock:0,time:7,timeTarget:7,
 options:{start:-1,mode:'casual',wind:1,speed:0},tourId:'world',strokes:0,scores:[],coinsRun:0,earned:[],bag:[],sel:0,bank:0,loft:0.4,hand:1,
 lie:null,throwFrom:null,player:{x:0,y:0,face:-PI/2,swing:0,moving:false,showDisc:true},flight:null,flightEnd:null,restDisc:null,
 trails:[],effects:[],particles:[],search:null,pred:null,introT:0,walk:null,timers:[],lastThrowDisc:null,modal:false,lostThisHole:[],thrown:0};
var aim={heading:-PI/2,power:0.6,visible:false,dirty:true};
var V={w:800,h:500,dpr:1,pw:800,ph:500,dark:null};
var cv=$('cv'),ctx=cv.getContext('2d');
var DISC=Sim.DISCS;
function curDisc(){return G.bag[G.sel];}
function discAvail(){return G.bag.filter(function(b){return !b.lost;});}
function fmtTime(t){t=((t%24)+24)%24;var h=Math.floor(t),m=Math.floor((t-h)*60/5)*5;return (h<10?'0':'')+h+':'+(m<10?'0':'')+m;}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function after(sec,fn){G.timers.push({t:sec,fn:fn});}
function windText(h,clock){var w=Sim.windAt(h,clock,1);return w;}

/* ---------- UI helpers ---------- */
var toastEl=$('toast'),toastT=0;
function toast(msg,kind,sec){toastEl.className='toast show '+(kind||'info');toastEl.textContent=msg;toastT=sec||2.6;}
function show(el,on){el.hidden=!on;}
function setModal(on){G.modal=on;}

function buildBag(){
  G.bag=(G.hot?['pebble','compass','wayfarer']:save.owned).map(function(id){return {def:Sim.DISC_BY_ID[id],lost:false};}).filter(function(b){return b.def;});
  if(!G.hot)save.spares.forEach(function(r){var d=Sim.DISC_BY_ID[r.id];if(d)G.bag.push({def:d,lost:false,wear:r.wear,spare:true,rec:r});});
  DISC.forEach(function(d){});
  G.bag.sort(function(a,b){return (DISC.indexOf(a.def)-DISC.indexOf(b.def))||((a.wear||0)-(b.wear||0));});
  G.sel=Math.min(G.sel,G.bag.length-1);if(G.sel<0)G.sel=0;
}
function renderBag(){
  var el=$('bag');el.innerHTML='';
  G.bag.forEach(function(b,i){
    var btn=document.createElement('button');btn.type='button';btn.className='chip'+(i===G.sel?' on':'')+(b.lost?' lost':'');
    btn.disabled=!!b.lost;btn.setAttribute('aria-pressed',i===G.sel);
    btn.innerHTML='<i class="dsc" style="--c:'+b.def.color+';--r:'+b.def.rim+'"></i><span><b>'+b.def.name+(b.spare?' (used)':'')+'</b><small>'+(b.lost?'Lost':(b.spare?'Worn '+Math.round(b.wear*100)+'% · '+b.def.cls:b.def.cls))+'</small></span>';
    btn.addEventListener('click',function(){var dk=document.querySelector('.deck');if(dk&&dk.classList.contains('compact')&&!dk.classList.contains('bagopen')&&i===G.sel){dk.classList.add('bagopen');sfx.ui();return;}G.sel=i;if(dk)dk.classList.remove('bagopen');sfx.ui();renderBag();aim.dirty=true;updateReadout();});
    btn.addEventListener('mouseenter',function(){var r=btn.getBoundingClientRect();showCard(Help.discCard(b.def),r.left-14,r.top,true);});btn.addEventListener('mouseleave',hideTip);
    (function(){var lp=0;btn.addEventListener('pointerdown',function(e){if(e.pointerType==='mouse')return;lp=setTimeout(function(){var r=btn.getBoundingClientRect();showCard(Help.discCard(b.def),r.left-14,r.top,true,3.5);},450);});['pointerup','pointercancel','pointerleave'].forEach(function(t){btn.addEventListener(t,function(){clearTimeout(lp);});});})();
    el.appendChild(btn);
  });
  var cur=curDisc();if(cur)$('discnote').textContent=cur.def.blurb+(cur.def.fn?'  Flight '+cur.def.fn.join(' · ')+' (speed · glide · turn · fade)':'');
}
function updateReadout(){
  var d=curDisc();if(!d)return;
  var p=aim.power,pw=Math.round(p*100);
  var est=G.pred?Math.round(dist(G.lie||{x:0,y:0},G.pred.landed)):0;
  $('ro-pow').textContent=pw+'%';
  $('ro-est').textContent=aim.visible&&G.pred?(save.scope>=3?est+' m':'?'):'—';
  var pb=G.phase==='aim'&&canPutt()&&isPutterSel()&&!(aim.visible&&aim.power>0.05);$('throw').textContent=pb?'Putt':'Throw';
  updatePad();
  $('hyz-note').textContent=(G.hand>0?'hyzer curves left':'hyzer curves right')+slopeNote()+' · '+(G.hand>0?'backhand ':'forehand ')+Math.round(skillOf(d.def.id,G.hand)*100)+'%';
}
function updateHUD(){
  var h=G.hole;if(!h)return;
  $('h-hole').textContent=(G.holeIdx+1)+'/'+holes.length;
  $('h-city').textContent=h.city;$('h-city').style.fontSize=h.city.length>8?'18px':(h.city.length>6?'22px':(h.city.length>5?'26px':''));$('h-code').textContent=h.code;$('h-country').textContent=h.country;
  $('h-par').textContent=h.par;$('h-stroke').textContent=G.strokes;
  $('h-coins').textContent=save.coins+G.coinsRun;var lc=$('h-lvl');if(lc)lc.textContent='Lv '+curLevel();
  var xpb=$('h-xp');if(xpb)xpb.style.width=Math.round(WD.Help.levelProgress(save.xp|0).pct*100)+'%';coinFlow();
  var tot=0;for(var i=0;i<G.scores.length;i++)tot+=G.scores[i].diff;
  $('h-tour').textContent=G.scores.length?(tot>0?'+'+tot:tot===0?'E':tot):'E';
  $('h-time').textContent=fmtTime(G.time);
}
var skyc=$('sky').getContext('2d');
function drawSky(){
  var c=skyc,w=88,hh=44,L=R.light(G.time),t=((G.time%24)+24)%24;
  c.clearRect(0,0,w,hh);
  var dayc=[120,190,245],nightc=[14,24,60],mid=R.mixc(nightc,dayc,L.day);
  var gr=c.createLinearGradient(0,0,0,hh);gr.addColorStop(0,R.rgb(R.shade(mid,-.25)));gr.addColorStop(1,R.rgb(R.mixc(mid,L.sunE<0.5?[255,150,90]:[220,235,250],L.amt*.7+.1)));
  c.fillStyle=gr;c.fillRect(0,0,w,hh);
  if(L.D>0.4){c.fillStyle='rgba(255,255,255,.8)';[[10,8],[24,18],[40,6],[58,14],[72,8],[80,20]].forEach(function(s){c.fillRect(s[0],s[1],1.3,1.3);});}
  var u=(t-6)/12,sun=u>=0&&u<=1,a=(sun?u:((t>=18?(t-18):(t+6))/12))*PI,px=w/2-Math.cos(a)*(w/2-10),py=hh-6-Math.sin(a)*(hh-14);
  if(sun){c.fillStyle='#ffd45a';c.beginPath();c.arc(px,py,5,0,TAU);c.fill();c.fillStyle='rgba(255,212,90,.3)';c.beginPath();c.arc(px,py,9,0,TAU);c.fill();}
  else{c.fillStyle='#e8eef9';c.beginPath();c.arc(px,py,4.6,0,TAU);c.fill();c.fillStyle=R.rgb(mid);c.beginPath();c.arc(px+2.2,py-1,4,0,TAU);c.fill();}
  c.fillStyle='rgba(8,16,34,.85)';c.fillRect(0,hh-5,w,5);
}
function hazards(h){
  var s={};
  h.zones.forEach(function(z){if(z.type==='water')s['Water']=1;if(z.type==='ice')s['Ice']=1;if(z.type==='lava')s['Lava']=1;if(z.type==='void')s['Ravine']=1;if(z.type==='sand')s['Sand']=1;if(z.type==='mud')s['Mud']=1;if(z.type==='rough')s['Rough']=1;if(z.type==='oob')s['OB line']=1;});
  if(h.base==='rough')s['Rough']=1;if(h.base==='hard')s['Hard, rolling ground']=1;if(h.tunnels)s['Wind tunnel']=1;if(h.hills&&h.hills.some(function(p){return Math.abs(p.a)>=2.2;}))s['Big slopes']=1;
  h.obs.forEach(function(o){if(o.k==='windmill')s['Windmills']=1;if(o.k==='animal')s['Wildlife']=1;if(o.k==='geyser')s[o.hot?'Fire fountains':'Geysers']=1;if(o.k==='gondola')s['Cable car']=1;if(o.k==='mando')s['Mando']=1;if(o.k==='orbiter')s[o.kind==='drone'?'Guardian drone':o.kind==='wisp'?'Fire wisp':'Guardian bird']=1;if(o.bump)s['Bumpers']=1;if(o.k==='pyr'||o.kind==='uluru')s['Giant landmark']=1;});
  return Object.keys(s);
}

/* ---------- canvas sizing ---------- */
function resize(){
  var st=$('stage'),r=st.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
  V.w=Math.max(200,r.width);V.h=Math.max(200,r.height);V.dpr=dpr;V.pw=Math.round(V.w*dpr);V.ph=Math.round(V.h*dpr);
  cv.width=V.pw;cv.height=V.ph;cv.style.width=V.w+'px';cv.style.height=V.h+'px';V.dark=null;
  if(G.hole&&G.particles.length===0)G.particles=R.initParticles(G.hole,V);
  tcv.width=Math.round(V.w*dpr);tcv.height=Math.round(V.h*dpr);
}

/* ---------- camera ---------- */
function fit(ax,ay,bx,by,px,pt,pb,min,max){
  var x0=Math.min(ax,bx)-px,x1=Math.max(ax,bx)+px,y0=Math.min(ay,by)-pt,y1=Math.max(ay,by)+pb;
  var sc=clamp(Math.min(V.w/(x1-x0),V.h/(y1-y0)),min||2.4,max||15);
  return {x:(x0+x1)/2,y:(y0+y1)/2,sc:sc};
}
function camTarget(){
  var h=G.hole,t,c;
  switch(G.phase){
    case 'intro':{var u=clamp(G.introT/3.0,0,1),e=u*u*(3-2*u);var sc=clamp(V.h/78,3,7);
      t={x:lerp(h.basket.x,h.tee.x,e),y:lerp(h.basket.y+10,h.tee.y-20,e),sc:sc};break;}
    case 'aim':case 'windup':{
      if(putt){var Lp=G.lie,Dp=dist(Lp,h.basket),scp=clamp(V.h*0.46/(Dp+9),4.5,12);t={x:(Lp.x+h.basket.x)/2,y:(Lp.y+h.basket.y)/2+((0.5-0.27)*V.h)/scp,sc:scp};break;}
      var L=G.lie;c=fit(L.x,L.y,h.basket.x,h.basket.y,Math.max(12,dist(L,h.basket)*0.12),24,20,2.4,15);t=c;
      if(aim.visible&&G.pred&&dist(G.pred.landed,L)>dist(L,h.basket)*1.05){t=fit(L.x,L.y,G.pred.landed.x,G.pred.landed.y,14,12,10,2.4,15);}
      break;}
    case 'flight':{var f=G.flight||G.flightEnd;if(f&&f.scripted){var Dq=Math.hypot(f.from.x-h.basket.x,f.from.y-h.basket.y),scq=clamp(V.h*0.46/(Dq+9),4.5,12);t={x:(f.from.x+h.basket.x)/2,y:(f.from.y+h.basket.y)/2+((0.5-0.27)*V.h)/scq,sc:scq};break;}var dB=Math.hypot(f.x-h.basket.x,f.y-h.basket.y);
      var tx=f.x+(f.vx||0)*0.55,ty=f.y-f.z*T*0.7+(f.vy||0)*0.55;
      if(dB<24){c=fit(f.x,f.y,h.basket.x,h.basket.y,8,14,6,5,14);t=c;}else t={x:tx,y:ty,sc:clamp(V.h/46,5,9)};break;}
    case 'search':case 'penalty':{var p=G.search||G.flightEnd||G.lie;t={x:p.x,y:p.y,sc:clamp(V.h/40,6,10)};break;}
    case 'trek':{var pt2=G.player;t={x:pt2.x,y:pt2.y,sc:clamp(V.h/46,5,10)};break;}
    case 'walk':{var pl=G.player;t={x:pl.x,y:pl.y,sc:clamp(V.h/55,4.5,8)};break;}
    case 'holeEnd':t={x:h.basket.x,y:h.basket.y-3,sc:clamp(V.h/34,8,12)};break;
    default:t={x:G.cam.x,y:G.cam.y,sc:G.cam.sc};
  }
  return t;
}
function updateCam(dt){
  var t=camTarget(),c=G.cam,k=1-Math.pow(0.0008,dt*(G.phase==='flight'?1:1));
  if(G.phase==='intro'){k=1-Math.pow(0.00002,dt);}
  c.x+=(t.x-c.x)*k;c.y+=(t.y-c.y)*k;c.sc+=(t.sc-c.sc)*k;
}

/* ---------- aim / prediction ---------- */
function windScaleForPrediction(){return G.options.mode==='pro'?0:1;}
function updatePred(){
  if(!aim.dirty)return;aim.dirty=false;
  if(G.phase!=='aim'||!aim.visible){G.pred=null;G.pinfo=null;return;}
  var d=curDisc();if(!d||!G.lie)return;
  G.pred=Sim.predict({disc:wornDef(d),power:aim.power,heading:aim.heading,bank:G.bank,loft:G.loft,hand:G.hand,x:G.lie.x,y:G.lie.y,lie:slopeLie(G.lie.mod,aim.heading)},G.hole,G.clock+0.18,windScaleForPrediction());
  analyzePath();updateReadout();
}

/* ---------- height profile (side view of the throw) ---------- */
var prof=$('prof'),pctx=prof.getContext('2d');


/* ---------- progression: XP, levels, upgrades, worn spares ---------- */
var UPG=[
 {id:'acc',name:'Arm Coach',max:3,price:[60,140,260],lvl:[1,3,6],desc:'A smoother release. Your aim error shrinks 8% per level.'},
 {id:'coach',name:'Skill Coaching',max:3,price:[80,170,300],lvl:[2,4,7],desc:'You learn faster. Every disc and hand gains skill 25% quicker per level.'},
 {id:'putt',name:'Putting Green',max:3,price:[50,120,220],lvl:[1,2,5],desc:'A wider putting zone on every putt.'},
 {id:'stam',name:'Trail Legs',max:3,price:[50,110,200],lvl:[1,3,5],desc:'Speed golf: a bigger stamina bar that refills faster.'},
 {id:'radar',name:'Disc Radar',max:3,price:[70,150,280],lvl:[2,4,7],desc:'Finds lost discs from farther away. Range 20, 30, 42, 60 m.'},
 {id:'cad',name:'Caddie',max:3,price:[90,200,360],lvl:[2,4,6],desc:'A caddie reads the hole for you. 1: suggests a disc and which way to aim. 2: adds angle, hand, loft, power and where it should leave you. 3: one tap sets up the whole throw (C key, or Back on a controller).'},
 {id:'ctrl',name:'Glide Control',max:3,price:[120,240,420],lvl:[3,5,8],desc:'Steer the disc in flight. 1: left and right (A/D). 2: add lift and dive (W/S). 3: a much bigger control meter.'}
];
function upLv(id){if(G.hot)return 0;return (save.up&&save.up[id])|0;}
function xpLevel(xp){return 1+Math.floor(Math.sqrt(Math.max(0,xp)/40));}
function xpForLevel(l){return Math.round(40*(l-1)*(l-1));}
function curLevel(){return xpLevel(save.xp|0);}
function holeXp(diff,ace,holed){if(!holed)return 2;var x=ace?120:diff<=-2?70:diff===-1?40:diff===0?20:diff===1?8:3;if(G.options.speed)x=Math.round(x*1.25);return x;}
function giveXp(n){if(n>0)floater('+'+n+' XP','xp');var l0=curLevel();save.xp=(save.xp|0)+n;var l1=curLevel();if(l1>l0){var bonus=25*l1;save.coins+=bonus;persist();return {up:l1,bonus:bonus};}persist();return null;}
function wornDef(e){
  if(!e||!e.wear)return e.def;var w=e.wear,d=e.def;if(e._wd&&e._ww===w)return e._wd;
  var o={};for(var k in d)o[k]=d[k];
  o.vmax=d.vmax*(1-0.08*w);o.turn=d.turn*(1+0.9*w);o.fade=d.fade*(1+0.5*w);o.acc=(d.acc||1)*(1+0.55*w);
  e._wd=o;e._ww=w;return o;
}
function spareCount(){return save.spares.length;}
function spareCost(d){return Math.max(10,Math.round(d.price*0.25)||15);}
function addSpare(id,wear){if(save.spares.length>=3)return false;save.spares.push({id:id,wear:wear});persist();return true;}

/* ---------- skill: every disc, every hand, learns from results ---------- */
function skKey(id,hand){return id+':'+(hand>0?'b':'f');}
function skillOf(id,hand){if(G.hot)return hand>0?0.4:0.28;var v=save.skill&&save.skill[skKey(id,hand)];return v==null?(hand>0?0.25:0.12):v;}
function skillAdd(id,hand,dv){if(G.hot)return;if(!save.skill)save.skill={};if(dv>0)dv*=1+0.25*upLv('coach');var k=skKey(id,hand);save.skill[k]=clamp(skillOf(id,hand)+dv,0,1);}
function handNoise(hand,power){return hand<0?(power<0.7?0.82:1.2):1;}
function scopeFrac(){var sl0=G.hot?0:(save.scope|0),base=SCOPE[sl0];if(sl0>=3)return 1;var d=curDisc();var sk=d?skillOf(d.def.id,G.hand):0.2;return Math.min(0.97,base+0.3*sk);}
function skillTally(f,r){
  var d=G.lastThrowDisc;if(!d||!G.throwFrom||!G.hole)return;var h=G.hole,hand=f.hand,dv=0;
  var before=dist(G.throwFrom,h.basket),after=dist(r,h.basket);
  if(r.type==='holed')dv=G.strokes===1?0.12:0.08;
  else if(r.type==='ok'){dv=after<before-2?0.03:0.01;if(after<4)dv+=0.02;}
  else if(r.type==='rough')dv=-0.005;
  else dv=-0.04;
  skillAdd(d.def.id,hand,dv);
  var nm=(hand>0?'backhand':'forehand'),sk=Math.round(skillOf(d.def.id,hand)*100);
  if(dv>=0.03||dv<=-0.04)toast(d.def.name+' '+nm+' '+(dv>0?'+':'')+Math.round(dv*100)+'  ('+sk+'% skill)','info',1.8);
  persist();
}
function revealN(P){var li=P.length,q0;for(q0=4;q0<P.length;q0++){if(P[q0][2]<=0.06){li=q0;break;}}return {n:Math.max(3,Math.floor(li*scopeFrac())),full:SCOPE[save.scope|0]>=1};}
function analyzePath(){
  var pr=G.pred,h=G.hole;G.pinfo=null;if(!pr||!h)return;
  var P=pr.pts,rv=revealN(P),n=Math.min(rv.n,P.length),s=[0],i,maxZ=1;
  for(i=1;i<n;i++){s.push(s[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));if(P[i][2]>maxZ)maxZ=P[i][2];}
  var bars=[];
  h.obs.forEach(function(o){
    var oh,or;
    if(o.k==='round'){oh=o.h;or=o.r;}else if(o.k==='pyr'){oh=o.h;or=o.r*0.8;}else if(o.k==='windmill'){oh=o.hubH+o.L*0.4;or=o.L*0.5;}else return;
    if(oh<1.5)return;
    var best=1e9,bi=-1;
    for(i=0;i<n;i++){var dd=Math.hypot(P[i][0]-o.x,P[i][1]-o.y);if(dd<best){best=dd;bi=i;}}
    if(bi<2||best>or+0.9)return;
    var z=P[bi][2];
    bars.push({o:o,s:s[bi],h:oh,r:or,z:z,clear:z>oh+0.3});
  });
  var bk=null,bb=h.basket,bd=1e9,bi2=-1;
  for(i=2;i<n;i++){var dq=Math.hypot(P[i][0]-bb.x,P[i][1]-bb.y);if(dq<bd){bd=dq;bi2=i;}}
  if(bi2>=2&&bd<10){var zq=P[bi2][2],cap=h.capR;bk={s:s[bi2],z:zq,d:bd,over:zq>=1.7,hit:bd<cap&&zq<1.7,near:bd<cap+0.9,x:P[bi2][0],y:P[bi2][1]};
    var dl0=Math.hypot(P[bi2][0]-P[0][0],P[bi2][1]-P[0][1]),db0=Math.hypot(bb.x-P[0][0],bb.y-P[0][1]);
    bk.label=bd>cap+0.9?((zq<0.4?(dl0<db0?'SHORT ':'LONG '):'WIDE ')+bd.toFixed(1)+' m'):(zq>=1.7?'OVER +'+(zq-1.7).toFixed(1)+' m':(bd<cap?'IN THE CAGE':'RIM'));
    bk.col=bk.hit?'#4ad68c':(zq>=1.7&&bd<cap+0.9?'#ff9a4a':'#ffc400');}
  G.pinfo={P:P,n:n,s:s,maxZ:maxZ,bars:bars,full:rv.full,bk:bk};
}
function drawProf(){
  var pi=G.pinfo,show=G.mode==='play'&&G.phase==='aim'&&aim.visible&&pi&&!G.modal;
  prof.style.display=show?'block':'none';if(!show)return;
  $('hint').classList.remove('show');
  var c=pctx,W=prof.width,H=prof.height;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);
  c.font='700 20px "IBM Plex Mono", monospace';c.textBaseline='alphabetic';
  var lw=232;
  // ---- release panel
  var d=curDisc(),def=d&&d.def,roller=def&&def.roller,bank=G.bank,lof=G.loft;
  var ang=(roller?(1.5+3.5*lof):(3+(((def&&def.loftMax)||22)-3)*lof));
  c.fillStyle='#a9b9d4';c.font='700 20px "Barlow Condensed", sans-serif';c.textAlign='left';c.fillText('RELEASE',14,28);
  c.font='800 30px "Barlow Condensed", sans-serif';c.textAlign='center';c.fillStyle='#ffc400';
  var bl=Math.abs(bank)<0.08?'FLAT':(bank>0?'HYZER ':'ANHYZER ')+Math.round(Math.abs(bank)*100)+'%';
  c.fillText(bl,lw/2+10,62);
  c.save();c.translate(lw/2,98);c.rotate(-bank*0.6);
  c.fillStyle=def?def.color:'#fff';c.beginPath();c.ellipse(0,0,64,13,0,0,Math.PI*2);c.fill();c.strokeStyle=def?def.rim:'#fff';c.lineWidth=5;c.stroke();
  c.restore();
  c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=2;c.setLineDash([6,6]);c.beginPath();c.moveTo(24,98);c.lineTo(lw-24,98);c.stroke();c.setLineDash([]);
  c.font='800 26px "Barlow Condensed", sans-serif';c.textAlign='left';c.fillStyle='#fff';c.fillText('POWER '+Math.round(aim.power*100)+'%',14,146);
  c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.moveTo(24,214);c.lineTo(lw-20,214);c.stroke();
  c.strokeStyle='#ffc400';c.beginPath();c.moveTo(24,214);c.lineTo(24+120*Math.cos(ang*Math.PI/180*1.9),214-120*Math.sin(ang*Math.PI/180*1.9));c.stroke();
  c.fillStyle='#ffc400';c.textAlign='right';c.fillText('LOFT '+Math.round(ang)+'°',lw-20,178);
  // ---- altitude panel
  c.strokeStyle='rgba(255,255,255,.18)';c.lineWidth=2;c.beginPath();c.moveTo(lw,12);c.lineTo(lw,H-12);c.stroke();
  var x0=lw+44,x1=W-18,gy=H-40,top=44,maxH=Math.max(6,pi.maxZ+1.5);
  pi.bars.forEach(function(b){if(b.h+1>maxH)maxH=Math.min(34,b.h+2);});
  var sMax=Math.max(8,pi.s[pi.s.length-1]*1.02),sx=function(v){return x0+(v/sMax)*(x1-x0);},sy=function(z){return gy-(z/maxH)*(gy-top);};
  if(pi.bk)sMax=Math.max(sMax,pi.bk.s+Math.max(3,sMax*0.14));
  c.fillStyle='#a9b9d4';c.font='700 20px "Barlow Condensed", sans-serif';c.textAlign='left';c.fillText('SIDE VIEW · HEIGHT IN METRES',lw+14,28);
  c.strokeStyle='rgba(255,255,255,.14)';c.lineWidth=1.5;c.fillStyle='#8ea2c4';c.font='600 18px "IBM Plex Mono", monospace';c.textAlign='right';
  var tick=maxH>22?10:5;for(var z=0;z<=maxH;z+=tick){c.beginPath();c.moveTo(x0-6,sy(z));c.lineTo(x1,sy(z));c.stroke();c.fillText(z,x0-10,sy(z)+5);}
  c.fillStyle='rgba(120,160,110,.55)';c.fillRect(x0-6,gy,x1-x0+6,6);
  pi.bars.forEach(function(b){
    var w=Math.max(14,2*b.r/sMax*(x1-x0)),bx=sx(b.s)-w/2,bh=(b.h/maxH)*(gy-top);
    c.fillStyle=b.clear?'rgba(74,214,140,.78)':'rgba(255,90,74,.85)';c.fillRect(bx,gy-bh,w,bh);
    c.strokeStyle='rgba(0,0,0,.4)';c.lineWidth=1.5;c.strokeRect(bx,gy-bh,w,bh);
    c.fillStyle='#fff';c.font='700 19px "IBM Plex Mono", monospace';c.textAlign='center';c.fillText(Math.round(b.h)+'m',sx(b.s),Math.max(top-6,gy-bh-6));
  });
  // the basket, drawn to scale: pole, cage and the height band that catches a disc
  if(pi.bk){var bk=pi.bk,bxp=sx(bk.s),bw=Math.max(26,1.6/sMax*(x1-x0));
    c.fillStyle='rgba(255,196,0,.16)';c.fillRect(bxp-bw/2,sy(1.7),bw,gy-sy(1.7));
    c.strokeStyle='rgba(255,196,0,.7)';c.lineWidth=2;c.setLineDash([5,4]);c.beginPath();c.moveTo(bxp-bw/2-10,sy(1.7));c.lineTo(bxp+bw/2+10,sy(1.7));c.stroke();c.setLineDash([]);
    c.strokeStyle='#cfd5df';c.lineWidth=4;c.beginPath();c.moveTo(bxp,gy);c.lineTo(bxp,sy(1.45));c.stroke();
    c.strokeStyle='#e8503f';c.lineWidth=4;c.beginPath();c.ellipse(bxp,sy(1.45),bw/2,5,0,0,Math.PI*2);c.stroke();
    c.strokeStyle='rgba(235,240,250,.85)';c.lineWidth=1.5;for(var q=-3;q<=3;q++){c.beginPath();c.moveTo(bxp+q*bw/7,sy(1.45));c.lineTo(bxp+q*bw/20,sy(0.75));c.stroke();}
    c.fillStyle='#9aa3b2';c.beginPath();c.ellipse(bxp,sy(0.7),bw/4,4,0,0,Math.PI*2);c.fill();
    var dy2=sy(Math.min(maxH,bk.z));c.fillStyle=bk.col;c.beginPath();c.arc(bxp,dy2,7,0,Math.PI*2);c.fill();c.strokeStyle='#0b1730';c.lineWidth=2;c.stroke();
    c.font='800 24px "Barlow Condensed", sans-serif';c.textAlign='center';c.fillStyle=bk.col;var lx2=Math.min(bxp,x1-46);c.fillText(bk.label,lx2,Math.max(top+6,Math.min(dy2,sy(1.7))-22));
    c.font='700 16px "IBM Plex Mono", monospace';c.fillStyle='#bcd0f0';c.fillText('goal · catch 0–1.7 m',Math.min(bxp,x1-70),gy+22);}
  // path
  var n=pi.n,P=pi.P;
  for(var ch=0;ch<10;ch++){
    var a0=Math.floor(ch*n/10),a1=Math.min(n,Math.floor((ch+1)*n/10)+1);if(a1-a0<2)continue;
    c.globalAlpha=pi.full?1:Math.max(0.1,1-Math.max(0,(ch/10-0.55)/0.45));
    c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();for(var i=a0;i<a1;i++){var px=sx(pi.s[i]),py=sy(Math.min(P[i][2],maxH));if(i>a0)c.lineTo(px,py);else c.moveTo(px,py);}c.stroke();
  }
  c.globalAlpha=1;
  c.fillStyle='#ffc400';c.beginPath();c.arc(x0,sy(P[0][2]),6,0,Math.PI*2);c.fill();
}

function aimDraw(c,pass,sc){
  if(pass!=='over')return;
  var h=G.hole,lw=function(px){return px/sc;};
  if(G.phase==='aim'&&aim.visible&&G.pinfo&&G.pinfo.bk&&G.pinfo.bk.near){var bk2=G.pinfo.bk,bb2=h.basket;c.save();c.font='800 '+(17/sc)+'px "Barlow Condensed", sans-serif';c.textAlign='center';
    var txt=bk2.label+(bk2.over?'':''),tw2=c.measureText(txt).width+lw(14);c.fillStyle='rgba(8,16,34,.86)';c.fillRect(bb2.x-tw2/2,bb2.y-12*T-lw(58),tw2,lw(22));c.fillStyle=bk2.col;c.fillText(txt,bb2.x,bb2.y-12*T-lw(42));c.restore();}
  if(G.phase==='trek'&&G.trek){
    var T0=G.trek,pp=0.5+0.5*Math.sin(G.tm*5);c.save();c.lineCap='round';
    c.strokeStyle='rgba(255,196,0,.55)';c.lineWidth=lw(2);c.setLineDash([lw(6),lw(6)]);c.beginPath();c.arc(T0.land.x,T0.land.y,T0.zone,0,TAU);c.stroke();c.setLineDash([]);
    c.strokeStyle='#ffc400';c.lineWidth=lw(3.4);var xr=0.9+pp*0.25;c.beginPath();c.moveTo(T0.land.x-xr,T0.land.y-xr);c.lineTo(T0.land.x+xr,T0.land.y+xr);c.moveTo(T0.land.x+xr,T0.land.y-xr);c.lineTo(T0.land.x-xr,T0.land.y+xr);c.stroke();
    c.font='800 '+(15/sc)+'px "Barlow Condensed", sans-serif';c.textAlign='center';c.fillStyle='#fff';c.fillText('LANDED',T0.land.x,T0.land.y-xr-lw(8));
    if(T0.revealed){c.strokeStyle='rgba(255,255,255,'+(0.4+pp*0.5).toFixed(2)+')';c.lineWidth=lw(2.4);c.beginPath();c.arc(T0.nl.x,T0.nl.y,1.6+pp*0.5,0,TAU);c.stroke();}
    c.restore();return;
  }
  c.save();c.lineCap='round';c.lineJoin='round';
  if(G.phase==='aim'||G.phase==='windup'){
    var L=G.lie;
    // distance flag
    var dB=Math.round(dist(L,h.basket));
    c.font='700 '+(13/sc)+'px "Barlow Condensed", sans-serif';c.textAlign='center';
    c.fillStyle='rgba(8,16,34,.78)';var tw=c.measureText(dB+' m').width+lw(14);c.fillRect(h.basket.x-tw/2,h.basket.y-12*T-lw(30),tw,lw(18));
    c.fillStyle='#ffc400';c.fillText(dB+' m',h.basket.x,h.basket.y-12*T-lw(16));
    if(aim.visible&&G.pred){
      var P=G.pred.pts,rv=scopeFrac(),li=P.length,q0;
      for(q0=4;q0<P.length;q0++){if(P[q0][2]<=0.06){li=q0;break;}}
      var n=Math.max(3,Math.floor(li*rv)),CH=14,full=rv>=1;
      for(var ch=0;ch<CH;ch++){
        var a0=Math.floor(ch*n/CH),a1=Math.min(n,Math.floor((ch+1)*n/CH)+1);if(a1-a0<2)continue;
        var al=full?1:Math.max(0.08,1-Math.max(0,(ch/CH-0.55)/0.45));
        c.globalAlpha=al;
        c.strokeStyle='rgba(8,16,34,.5)';c.lineWidth=lw(5.5);c.setLineDash([]);c.beginPath();for(var i2=a0;i2<a1;i2++){var p=P[i2],yy=p[1]-p[2]*T;if(i2>a0)c.lineTo(p[0],yy);else c.moveTo(p[0],yy);}c.stroke();
        c.strokeStyle='#fff';c.lineWidth=lw(2.6);c.setLineDash([lw(7),lw(6)]);c.beginPath();for(var i3=a0;i3<a1;i3++){var p2=P[i3],y2=p2[1]-p2[2]*T;if(i3>a0)c.lineTo(p2[0],y2);else c.moveTo(p2[0],y2);}c.stroke();c.setLineDash([]);
      }
      c.globalAlpha=1;
      if(G.pinfo)G.pinfo.bars.forEach(function(b){
        var lbl=Math.round(b.h)+' m',bx=b.o.x,by=b.o.y-Math.min(b.h*T*0.5,10)-b.r*1.3;
        c.font='700 '+(12/sc)+'px "IBM Plex Mono", monospace';c.textAlign='center';var wd=c.measureText(lbl).width+lw(12);
        c.fillStyle=b.clear?'rgba(24,120,76,.92)':'rgba(200,50,40,.94)';c.fillRect(bx-wd/2,by-lw(14),wd,lw(18));
        c.fillStyle='#fff';c.fillText(lbl,bx,by);
      });
      var ld=G.pred.landed,ty=G.pred.type;
      if(full){
      c.lineWidth=lw(2.6);c.strokeStyle=(ty==='water'||ty==='lava'||ty==='void')?'#ff5a4a':'#ffc400';
      c.beginPath();c.arc(ld.x,ld.y,lw(9),0,TAU);c.stroke();c.beginPath();c.moveTo(ld.x-lw(5),ld.y-lw(5));c.lineTo(ld.x+lw(5),ld.y+lw(5));c.moveTo(ld.x+lw(5),ld.y-lw(5));c.lineTo(ld.x-lw(5),ld.y+lw(5));c.stroke();
      if(dist(G.pred.end,ld)>2){c.fillStyle='rgba(255,196,0,.9)';c.beginPath();c.arc(G.pred.end.x,G.pred.end.y,lw(4),0,TAU);c.fill();c.strokeStyle='rgba(255,196,0,.5)';c.setLineDash([lw(3),lw(4)]);c.lineWidth=lw(1.6);c.beginPath();c.moveTo(ld.x,ld.y);c.lineTo(G.pred.end.x,G.pred.end.y);c.stroke();c.setLineDash([]);}
      if(G.pred.hit){var q=G.pred.hit;c.strokeStyle='#ff5a4a';c.lineWidth=lw(3);c.beginPath();c.moveTo(q.x-lw(6),q.y-lw(6)-0);c.lineTo(q.x+lw(6),q.y+lw(6));c.moveTo(q.x+lw(6),q.y-lw(6));c.lineTo(q.x-lw(6),q.y+lw(6));c.stroke();}
      var dd=Math.round(dist(L,ld));if(full){c.font='700 '+(12/sc)+'px "IBM Plex Mono", monospace';c.fillStyle='rgba(8,16,34,.8)';var t2=dd+' m',w2=c.measureText(t2).width+lw(10);c.fillRect(ld.x-w2/2,ld.y+lw(12),w2,lw(17));c.fillStyle='#fff';c.fillText(t2,ld.x,ld.y+lw(25));}}
    } else if(G.phase==='aim'){
      var a=G.tm*2,ox=L.x,oy=L.y;c.strokeStyle='rgba(255,255,255,'+(0.5+0.3*Math.sin(a)).toFixed(2)+')';c.lineWidth=lw(2.4);c.setLineDash([lw(6),lw(6)]);
      c.beginPath();c.arc(ox,oy,lw(26)+Math.sin(a)*lw(3),0,TAU);c.stroke();c.setLineDash([]);
    }
  }
  c.restore();
}
G.aimDraw=aimDraw;

/* ---------- input ---------- */
var drag=null;
function pt(e){var r=cv.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
function maxDrag(){return clamp(V.h*0.42,120,230);}
function applyDrag(p){
  var dx=p.x-drag.sx,dy=p.y-drag.sy,L=Math.hypot(dx,dy);
  var pw=Math.round(clamp((L-8)/(maxDrag()-8),0,1)*20)/20;
  drag.len=L;drag.px=p.x;drag.py=p.y;
  if(L>10){aim.heading=Math.atan2(-dy,-dx)+(aim.trim||0);aim.power=pw;aim.visible=pw>0.02;aim.dirty=true;}
  else aim.visible=false;
}
cv.addEventListener('pointerdown',function(e){
  audio();
  if(G.phase!=='aim'||G.modal||G.mode!=='play')return;
  try{cv.setPointerCapture(e.pointerId);}catch(_){}
  aim.trim=0;var p=pt(e);drag={sx:p.x,sy:p.y,id:e.pointerId,len:0,px:p.x,py:p.y,ptype:e.pointerType,t0:performance.now(),cx:e.clientX,cy:e.clientY};applyDrag(p);$('hint').classList.remove('show');
});
cv.addEventListener('pointermove',function(e){if(!drag||e.pointerId!==drag.id)return;applyDrag(pt(e));});
function endDrag(e,cancel){
  if(!drag||(e&&e.pointerId!==drag.id))return;
  var go=!cancel&&drag.len>34&&aim.power>0.06,tap=!cancel&&drag.len<10&&drag.ptype!=='mouse'&&performance.now()-drag.t0<350,tc=[drag.cx,drag.cy];drag=null;
  if(tap&&G.hole){showCard(cardAtScreen(tc[0],tc[1]),tc[0],tc[1],false,3.5);}
  if(go)doThrow();else{aim.visible=aim.power>0.06&&aim.visible;aim.dirty=true;}
}
cv.addEventListener('pointerup',function(e){endDrag(e,false);});
cv.addEventListener('pointercancel',function(e){endDrag(e,true);});
cv.addEventListener('contextmenu',function(e){e.preventDefault();});
var held={a:false,d:false,w:false,s:false,q:false,e:false};
window.addEventListener('keyup',function(e){var k=(e.key||'').toLowerCase();if(k in held)held[k]=false;});
window.addEventListener('blur',function(){held.a=held.d=held.w=held.s=held.q=held.e=false;});
function applyHeld(dt){
  if(G.mode!=='play'||G.phase!=='aim'||G.modal){return;}
  var dx=(held.d?1:0)-(held.a?1:0),dl=(held.w?1:0)-(held.s?1:0);
  if(dx){var step=dx*0.55*dt;if(drag){aim.trim=clamp((aim.trim||0)+step,-0.9,0.9);applyDrag({x:drag.px,y:drag.py});}else{aim.heading+=step;aim.visible=aim.visible||aim.power>0.05;aim.dirty=true;}}
  if(dl){setLoft(G.loft+dl*0.5*dt);if(!aim.visible&&drag)aim.visible=true;}
  var db=(held.q?1:0)-(held.e?1:0);if(db){setBank(G.bank+db*0.8*dt);if(!aim.visible&&drag)aim.visible=true;}
}
window.addEventListener('keydown',function(e){
  var tg=e.target&&e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT'){if(e.key==='Escape'&&e.target.blur)e.target.blur();return;}
  if(putt){puttKey(e);return;}
  var k=e.key;
  if(k==='Escape'){if(backOut()){e.preventDefault();return;}if(G.mode==='play'&&!G.modal&&G.phase!=='holeEnd'){togglePause();e.preventDefault();}return;}
  if(k==='f'||k==='F'){toggleFs();return;}
  if((k==='c'||k==='C')&&G.mode==='play'&&G.phase==='aim'&&!G.modal){cadApply();return;}
  if((k==='g'||k==='G')&&G.career&&G.mode==='play'&&!G.modal){toggleGhosts();return;}
  if(G.modal)return;
  if(k==='m'||k==='M'){toggleMute();return;}
  if(/^[adwsADWS]$/.test(k)&&G.mode==='play'&&G.phase==='flight'&&upLv('ctrl')>0){held[k.toLowerCase()]=true;e.preventDefault();return;}
  if(/^[adwsqeADWSQE]$/.test(k)&&G.mode==='play'&&G.phase==='aim'){held[k.toLowerCase()]=true;aim.visible=aim.visible||!!drag;e.preventDefault();return;}
  if(G.mode!=='play'||G.phase!=='aim')return;
  var shift=e.shiftKey?3:1,used=true;
  if(k==='ArrowLeft'){aim.heading-=0.012*shift;}
  else if(k==='ArrowRight'){aim.heading+=0.012*shift;}
  else if(k==='ArrowUp'){aim.power=clamp(aim.power+0.015*shift,0,1);}
  else if(k==='ArrowDown'){aim.power=clamp(aim.power-0.015*shift,0,1);}
  else if(k==='p'||k==='P'){if(canPutt())startPutt();}
  else if(k===' '||k==='Enter'){if(canPutt()&&isPutterSel()&&!(aim.visible&&aim.power>0.05))startPutt();else if(aim.visible&&aim.power>0.05)doThrow();else{aim.visible=true;aim.dirty=true;}}
  else if(k==='h'||k==='H'){setHand(-G.hand);}
  else if(/^[1-9]$/.test(k)){var i=+k-1;if(G.bag[i]&&!G.bag[i].lost){G.sel=i;renderBag();}}
  else used=false;
  if(used){aim.visible=true;aim.dirty=true;e.preventDefault();}
});
// ---- compact deck: curve ◀ ▶ (hyzer/anhyzer, whichever bends that way for this hand) and loft ▲ ▼
function curveSide(){var c=G.bank*G.hand;return Math.abs(c)<0.08?0:(c>0?-1:1);}
function updatePad(){
  var pr=$('pad-curve');if(!pr)return;var c=G.bank*G.hand,n=Math.round(Math.abs(c)/0.25);
  pr.textContent=n===0?'Straight':(c>0?'◀ Curve left':'Curve right ▶')+(n>1?' ×'+n:'');
  $('pad-loft').textContent=(G.loft<0.27?'Low':G.loft>0.6?'High':'Mid')+' loft';
  $('pad-pow').textContent=Math.round(aim.power*100)+'%';
  $('pad-throw').textContent=$('throw').textContent;$('pad-throw').disabled=$('throw').disabled;
}
function setDeckCompact(on){var dk=document.querySelector('.deck');if(!dk)return;dk.classList.toggle('compact',on);dk.classList.remove('bagopen');$('pad-more').setAttribute('aria-expanded',on?'false':'true');$('pad-more').textContent='⋯';save.deckFull=!on;persist();}
function setBank(v){G.bank=clamp(v,-1,1);$('bank').value=-G.bank;aim.dirty=true;}
function setLoft(v){G.loft=clamp(v,0,1);$('loft').value=G.loft;aim.dirty=true;}
function setHand(v){G.hand=v;$('hand-b').classList.toggle('on',v>0);$('hand-f').classList.toggle('on',v<0);$('hand-b').setAttribute('aria-pressed',v>0);$('hand-f').setAttribute('aria-pressed',v<0);aim.dirty=true;updateReadout();}
$('bank').addEventListener('input',function(){G.bank=-parseFloat(this.value);aim.dirty=true;if(!aim.visible&&G.phase==='aim'){aim.visible=aim.power>0.05;}});
$('loft').addEventListener('input',function(){G.loft=parseFloat(this.value);aim.dirty=true;if(!aim.visible&&G.phase==='aim'){aim.visible=aim.power>0.05;}});
$('hand-b').addEventListener('click',function(){setHand(1);sfx.ui();});
(function(){
  function nudge(fn){return function(){fn();aim.visible=aim.visible||aim.power>0.05;sfx.ui();updatePad();};}
  $('pad-l').addEventListener('click',nudge(function(){setBank(G.bank+0.25*G.hand);}));
  $('pad-r').addEventListener('click',nudge(function(){setBank(G.bank-0.25*G.hand);}));
  $('pad-u').addEventListener('click',nudge(function(){setLoft(G.loft+0.2);}));
  $('pad-d').addEventListener('click',nudge(function(){setLoft(G.loft-0.2);}));
  $('pad-throw').addEventListener('click',function(){$('throw').click();});
  $('pad-more').addEventListener('click',function(){sfx.ui();setDeckCompact(false);});
  // in the full deck, a "Fewer controls" button goes back to the one-row deck
  var fire=document.querySelector('.deck .fire');if(fire){var lb=document.createElement('button');lb.type='button';lb.id='deck-less';lb.className='deck-less';lb.textContent='Fewer controls';lb.title='Back to the one-row controls';lb.addEventListener('click',function(){sfx.ui();setDeckCompact(true);});fire.appendChild(lb);}
  setDeckCompact(!save.deckFull);
  setInterval(function(){if(document.querySelector('.deck.compact'))updatePad();},150);
})();
$('hand-f').addEventListener('click',function(){setHand(-1);sfx.ui();});
$('throw').addEventListener('click',function(){audio();if(G.phase!=='aim'||G.modal)return;if(canPutt()&&isPutterSel()&&!(aim.visible&&aim.power>0.05)){startPutt();return;}if(!aim.visible){aim.visible=true;aim.power=Math.max(aim.power,0.5);aim.dirty=true;toast('Aim set. Press Throw again, or drag back from the course.','info',2.2);return;}doThrow();});
document.querySelectorAll('[data-bank]').forEach(function(b){b.addEventListener('click',function(){setBank(parseFloat(b.dataset.bank));aim.visible=aim.visible||aim.power>0.05;sfx.ui();});});
document.querySelectorAll('[data-loft]').forEach(function(b){b.addEventListener('click',function(){setLoft(parseFloat(b.dataset.loft));aim.visible=aim.visible||aim.power>0.05;sfx.ui();});});
cv.addEventListener('wheel',function(e){if(G.mode!=='play'||G.phase!=='aim'||G.modal)return;e.preventDefault();var d=e.deltaY<0?1:-1;if(e.shiftKey)setBank(G.bank+d*0.1);else setLoft(G.loft+d*0.05);if(drag&&!aim.visible)aim.visible=true;},{passive:false});
function toggleMute(){save.muted=!save.muted;if(master)master.gain.value=save.muted?0:save.vol;$('mute').setAttribute('aria-pressed',!save.muted);$('mute').classList.toggle('off',save.muted);persist();}
$('mute').addEventListener('click',function(){audio();toggleMute();});

/* ---------- throwing ---------- */
function noiseK(){return G.options.mode==='pro'?1:0.45;}
function doThrow(){
  if(G.phase!=='aim')return;
  var d=curDisc();if(!d||d.lost)return;
  G.phase='windup';G.windT=0;G.player.face=aim.heading;G.player.swing=0.001;G.player.showDisc=false;
  G.pending={disc:d,power:aim.power,heading:aim.heading,bank:G.bank,loft:G.loft,hand:G.hand};
  sfx.whoosh(aim.power);$('hint').classList.remove('show');
}
function release(){
  var p=G.pending,lie=G.lie,mod=slopeLie(lie.mod,p.heading);
  var ed=wornDef(p.disc),sig=(0.32+2.3*p.power*p.power)*PI/180*noiseK()*mod.noise*(ed.acc||1)*(1.6-0.75*skillOf(p.disc.def.id,p.hand))*handNoise(p.hand,p.power)*(1-0.08*upLv('acc'))*(1+0.25*Math.max(0,1-(curLevel()-1)/5))*wetK();
  var f=Sim.launch({disc:ed,power:p.power,heading:p.heading,bank:p.bank,loft:p.loft,hand:p.hand,x:lie.x,y:lie.y,lie:mod,errH:Sim.gauss(Math.random)*sig,errB:Sim.gauss(Math.random)*0.03*p.power*noiseK(),ws:1,jit:true,seed:Math.floor(Math.random()*2147483647)});
  G.throwFrom={x:lie.x,y:lie.y,ter:lie.ter,mod:lie.mod};G.lastThrowDisc=p.disc;
  G.flight=f;G.flightEnd=null;G.restDisc=null;G.strokes++;G.thrown++;G.phase='flight';G.acc=0;aim.visible=false;G.pred=null;
  if(p.disc.spare&&p.disc.rec){p.disc.wear=p.disc.rec.wear=Math.min(0.95,p.disc.rec.wear+0.03);persist();renderBag();}
  G.ctrlM=ctrlBudget(ed);G.ctrlMax=G.ctrlM;
  G.timeTarget+=0.14;updateHUD();
}
function fx(type,x,y,o){var e={type:type,x:x,y:y,t:0,life:o&&o.life||0.7,seed:Math.random()*6};if(o)for(var k in o)e[k]=o[k];G.effects.push(e);return e;}

function handleEvents(f){
  var ev=f.events;if(!ev.length)return;
  for(var i=0;i<ev.length;i++){
    var e=ev[i];
    switch(e.t){
      case 'hit':if(e.kind==='guardian'&&!f.gtoast){f.gtoast=1;ach('swat');toast('Swatted by the guardian! Time it.','info',1.6);}sfx.hit();fx('spark',e.x,e.y-f.z*T,{life:.5});break;
      case 'bump':sfx.bump();fx('spark',e.x,e.y-f.z*T,{life:.6,rgb:'255,120,200',light:6,col:'#ff9ad0'});break;
      case 'animal':sfx.boing();break;
      case 'splash':sfx.splash();fx('splash',e.x,e.y,{life:1.1});break;
      case 'skip':ach('skip');sfx.splash();fx('splash',e.x,e.y,{life:.7});break;
      case 'land':sfx.land(e.ter);if(e.ter!=='water')fx('puff',e.x,e.y,{life:.7,ter:e.ter});else fx('ripple',e.x,e.y,{life:.9});break;
      case 'rattle':sfx.rattle();break;
      case 'holed':sfx.chains();fx('chains',G.hole.basket.x,G.hole.basket.y,{life:1.2,light:12,col:'#ffe27a'});G.shake=Math.max(G.shake||0,0.5);if(f.strokes===1||G.strokes<=1){fx('confetti',G.hole.basket.x,G.hole.basket.y,{life:2.4});G.shake=1.1;sfx.ace();}break;
      case 'lava':sfx.lose();fx('burn',f.x,f.y,{life:1.0,light:10,col:'#ff7a2a'});break;
      case 'tunnel':if(!f.scripted&&!G.tunToast){G.tunToast=1;toast('Wind tunnel: the gap channels the wind. Watch the white streaks.','info',2.2);}break;
      case 'mando':sfx.hit();break;
      case 'geyser':if(!f.gsound||f.t-f.gsound>0.7){f.gsound=f.t;sfx.geyser();}break;
    }
  }
  f.events.length=0;
}

/* ---------- flow ---------- */
function lieMod(ter){
  switch(ter){case 'sand':return {power:0.8,noise:1.6};case 'mud':return {power:0.85,noise:1.3};case 'ice':return {power:1,noise:1.2};default:return null;}
}
function capStrokes(){return G.hole.par+5;}
function resolveFlight(){
  var f=G.flight,r=f.result,h=G.hole,d=G.lastThrowDisc;
  (function(){var F=G.throwFrom,B=h.basket;if(!F)return;var cr=(B.x-F.x)*(r.y-F.y)-(B.y-F.y)*(r.x-F.x);G.lastOut={res:r.type,from:{x:F.x,y:F.y},side:Math.abs(cr)<20?'':(cr>0?'right':'left')};})();
  if(!f.scripted)skillTally(f,r);
  G.flightEnd={x:f.x,y:f.y,z:f.z,vx:0,vy:0,disc:f.disc,bank:0,phase:'done',path:f.path};G.flight=null;
  if(!f.scripted)startReplay(f);
  G.trails.push({pts:f.path,col:f.disc.color,end:{x:r.x,y:r.y}});
  for(var i=0;i<h.strays.length;i++){var s=h.strays[i];if(!s.taken&&Math.hypot(s.x-r.x,s.y-r.y)<2.6)pickStray(s);}
  switch(r.type){
    case 'holed':holeDone(true);return;
    case 'ok':{
      G.restDisc={x:r.x,y:r.y,disc:f.disc};G.flightEnd=null;
      var nl={x:r.x,y:r.y,ter:r.ter,mod:lieMod(r.ter)};
      if(G.strokes>=capStrokes()){holeDone(false);return;}
      if(G.options.speed){startTrek(jitterRest(nl),'ok',f.landPt||r,r);return;}
      if(r.ter==='sand')toast('In the sand. Shots from here lose some power.','info',2.2);else if(r.ter==='mud')toast('Plugged in the mud.','info',2);
      walkTo(nl);return;}
    case 'rough':if(G.options.speed&&G.strokes<capStrokes()){startTrek({x:r.x,y:r.y,ter:'rough',mod:null},'rough',f.landPt||r,r);return;}beginSearch(r);return;
    case 'oob':if(r.mando&&r.dz){G.throwFrom={x:r.dz[0],y:r.dz[1],ter:'grass',mod:null};penalty('Missed the mando: the red arrow shows the side to pass. +1 stroke, next throw from the drop zone.',null,false);return;}if(G.options.speed&&G.strokes<capStrokes()){var oq={x:clamp(r.x,-18,h.w+18),y:clamp(r.y,-18,h.h+18)};startTrek({x:oq.x,y:oq.y,ter:'oob',mod:null},'oob',oq,oq);return;}penalty('Out of bounds. +1 stroke, throw again from your last lie.',null,false);return;
    case 'water':{
      G.splashes=(G.splashes||0)+1;if(G.splashes>1){G.strokes++;toast('Second splash this hole: +1 extra stroke.','bad',2.4);}
      if(G.options.speed){G.speedT=(G.speedT||0)+15;toast('Fishing it out costs 15 s on the clock.','bad',2.4);}
      var sink=!(f.disc.float||f.disc.keep)&&Math.random()<0.4;
      if(sink){penalty('Splash. The '+f.disc.name+' sank. Lost for the round. +1 stroke.',d,true);}
      else penalty('Splash. The '+f.disc.name+' floated back to shore. +1 stroke.',null,false);
      return;}
    case 'lava':penalty('The '+f.disc.name+' was toasted by lava. Lost for the round. +1 stroke.',d,true);return;
    case 'void':penalty('Down the ravine. The '+f.disc.name+' is gone. +1 stroke.',d,true);return;
  }
}
function markLost(d){
  if(!d||d.def.keep)return;
  d.lost=true;G.lostThisHole.push(d.def.name);
  if(d.spare&&d.rec){var ix=save.spares.indexOf(d.rec);if(ix>=0){save.spares.splice(ix,1);persist();}}
  if(curDisc()===d){var k=0;for(var i=0;i<G.bag.length;i++){if(!G.bag[i].lost){k=i;break;}}G.sel=k;}
  renderBag();
}
function penalty(msg,lostDisc,lost){
  G.phase='penalty';G.strokes++;
  toast(msg,'bad',3.2);
  if(lost){markLost(lostDisc);ach('lost');}
  updateHUD();
  after(1.7,function(){
    if(G.strokes>=capStrokes()){holeDone(false);return;}
    G.flightEnd=null;G.restDisc=null;
    walkTo({x:G.throwFrom.x,y:G.throwFrom.y,ter:G.throwFrom.ter,mod:G.throwFrom.mod});
  });
}
function beginSearch(r){
  G.phase='search';G.search={x:r.x,y:r.y,t:0,dur:1.8,res:r};
  toast('Landed in the rough. Searching…','info',2.2);
}
function finishSearch(){
  var s=G.search,r=s.res,d=G.lastThrowDisc,L=R.light(G.time);
  var pf=clamp(0.3+0.62*L.day*d.def.vis+(d.def.glow?0.32:0)-(G.hole.id==='amazon'?0.04:0),0.1,0.97);
  G.search=null;
  if(Math.random()<pf){
    toast(d.def.glow&&L.D>0.3?'The glow gives it away. Found it!':'Found it, tucked in the weeds.','good',2.4);
    sfx.coin();
    G.restDisc={x:r.x,y:r.y,disc:d.def};G.flightEnd=null;
    if(G.strokes>=capStrokes()){holeDone(false);return;}
    walkTo({x:r.x,y:r.y,ter:'rough',mod:{power:0.72,noise:1.8}});
  }else{
    var pct=Math.round(pf*100);
    G.phase='penalty';G.strokes++;
    toast('Not found ('+pct+'% chance to spot it right now). The '+d.def.name+' is lost for the round. +1 stroke.','bad',3.6);
    sfx.lose();markLost(d);updateHUD();
    after(2.0,function(){if(G.strokes>=capStrokes()){holeDone(false);return;}G.flightEnd=null;G.restDisc=null;walkTo({x:G.throwFrom.x,y:G.throwFrom.y,ter:G.throwFrom.ter,mod:G.throwFrom.mod});});
  }
}
function pickStray(s){
  s.taken=true;sfx.coin();fx('spark',s.x,s.y,{life:.8,rgb:'255,154,208',light:8,col:'#ff9ad0'});
  var lost=G.bag.filter(function(b){return b.lost;});
  if(lost.length){var b=lost[lost.length-1];b.lost=false;if(b.spare&&b.rec&&save.spares.indexOf(b.rec)<0)save.spares.push(b.rec);ach('found');renderBag();toast('A stray disc. It was your '+b.def.name+'! Back in the bag.','good',3);}
  else{
    var rr=Math.random(),unowned=Sim.DISCS.filter(function(x){return save.owned.indexOf(x.id)<0;});
    if(s.rand&&rr<0.12&&unowned.length){var nd=unowned[Math.floor(Math.random()*unowned.length)];save.owned.push(nd.id);persist();toast('Whoa, a '+nd.name+' in the weeds! It is yours now (in your bag next hole).','good',3.6);}
    else if(s.rand&&rr<0.32&&save.spares.length<3){var od=save.owned[Math.floor(Math.random()*save.owned.length)],dd=Sim.DISC_BY_ID[od];if(dd){addSpare(od,0.4+Math.random()*0.4);buildBag();renderBag();toast('A beat-up '+dd.name+' in the weeds. A spare for the sacrifice shots (see your bag).','good',3.6);}}
    else{var cn=s.rand?10+Math.floor(Math.random()*5)*6:15;G.coinsRun+=cn;toast('A stray disc. You sold it for '+cn+' coins.','good',2.4);updateHUD();}
  }
}
function walkTo(nl){
  G.phase='walk';var from={x:G.player.x,y:G.player.y},to=nl;
  var L=Math.hypot(to.x-from.x,to.y-from.y);
  G.walk={from:from,to:to,t:0,dur:clamp(L/24,0.5,1.7)};G.player.moving=true;G.player.showDisc=false;G.player.swing=0;
  G.timeTarget+=0.03;
}
function startAim(){
  G.phase='aim';G.player.moving=false;G.player.showDisc=true;G.player.swing=0;G.restDisc=null;
  var h=G.hole,L=G.lie;
  G.player.x=L.x;G.player.y=L.y;
  aim.heading=Math.atan2(h.basket.y-L.y,h.basket.x-L.x);aim.visible=false;aim.dirty=true;
  var d=dist(L,h.basket);aim.power=d<30?0.18:clamp(d/130,0.35,0.95);
  G.player.face=aim.heading;
  if(G.sel>=G.bag.length||G.bag[G.sel].lost){for(var i=0;i<G.bag.length;i++)if(!G.bag[i].lost){G.sel=i;break;}}
  // smart default disc
  renderBag();updateHUD();updateReadout();$('throw').disabled=false;
  if(G.thrown<2)$('hint').classList.add('show');
  cadRequest();adviceUpdate();
}
function holeDone(holed){
  G.phase='holeEnd';G.holeStrokes=G.strokes;
  if(TUT.on){TUT.res={strokes:G.strokes,par:G.hole.par,holed:holed};if(holed){sfx.win();toast('In the basket.','good',2);}else{sfx.lose();toast('Pick up. Max strokes reached.','bad',2.4);}after(1.4,tutHoleEnd);return;}
  var h=G.hole,diff=G.strokes-h.par,ace=holed&&G.strokes===1;
  var names={'-4':'ALBATROSS','-3':'ALBATROSS','-2':'EAGLE','-1':'BIRDIE','0':'PAR','1':'BOGEY','2':'DOUBLE BOGEY'};
  var label=ace?'ACE':(names[String(diff)]||(diff>=3?'TRIPLE BOGEY+':'ALBATROSS'));
  if(!holed&&diff>=3)label='PICKED UP';
  var reward=8+clamp(-diff,0,5)*10+(ace?50:0)+(diff===0?4:0);if(!holed)reward=4;reward=Math.round(reward*(G.options.wind>1?1.5:G.options.wind<1?0.7:1));if(G.tourId==='custom'||G.hot)reward=0;else recordHole(h,G.strokes,holed,ace,diff);
  G.lastHole={idx:G.holeIdx,strokes:G.strokes,par:h.par,diff:diff,label:label,ace:ace,reward:reward,lost:G.lostThisHole.slice(),holed:holed};
  G.scores.push({secs:Math.round(G.speedT||0),diff:diff,strokes:G.strokes,label:label,ace:ace,city:h.city,code:h.code,par:h.par});
  var xpg=(G.tourId==='custom'||G.hot)?0:holeXp(diff,ace,holed),lu=xpg?giveXp(xpg):null;if(lu)after(1.5,function(){sfx.levelup();});G.lastHole.xp=xpg;G.lastHole.lvlUp=lu;
  G.coinsRun+=reward;
  if(holed){G.restDisc=null;if(ace||diff<0)sfx.win();toast(ace?'ACE! Nothing but chains.':(diff<0?label+'. Chains rattle.':'In the basket.'),'good',2.4);}
  else{toast('Pick up. Max strokes reached.','bad',2.4);sfx.lose();}
  updateHUD();
  after(holed?1.4:0.8,showResult);
}


/* ---------- achievements & medals ---------- */
var ACH=[
 {id:'first',name:'First Chains',desc:'Hole out for the first time.'},
 {id:'birdie',name:'Early Bird',desc:'Make a birdie.'},
 {id:'eagle',name:'Eagle Eye',desc:'Make an eagle or better.'},
 {id:'ace',name:'Nothing But Chains',desc:'Hole in one.'},
 {id:'clean',name:'Clean Card',desc:'Finish a tour without going worse than bogey on any hole.'},
 {id:'under',name:'Under Par',desc:'Finish a tour under par.'},
 {id:'world',name:'Frequent Flyer',desc:'Finish the World Tour.'},
 {id:'grand',name:'Grand Tourist',desc:'Finish the Grand Tour.'},
 {id:'lost',name:'Gone Fishing',desc:'Lose a disc.'},
 {id:'found',name:'Lost and Found',desc:'Get a lost disc back from a stray.'},
 {id:'skip',name:'Skipper',desc:'Skip a disc across water.'},
 {id:'swat',name:'Bird Strike',desc:'Get swatted by a guardian.'},
 {id:'podium',name:'On the Podium',desc:'Finish top three in a career event.'},
 {id:'champ',name:'World Champion',desc:'Win the World Championship.'},
 {id:'night',name:'Night Owl',desc:'Make par or better in the dark.'},
 {id:'gale',name:'Into the Gale',desc:'Make par or better on Gale wind.'},
 {id:'pro',name:'No Training Wheels',desc:'Make a birdie in Pro mode.'},
 {id:'bag',name:'Full Bag',desc:'Own every disc.'},
 {id:'scope',name:'Eagle-Scope',desc:'Fully upgrade your Flight Scope.'},
 {id:'coins',name:'Frequent Spender',desc:'Collect 400 coins in total.'},
 {id:'ten',name:'Ten Holes Deep',desc:'Hole out 30 times in total.'},
 {id:'putt',name:'Sink It',desc:'Make a putt with the putt meter.'},
 {id:'streak',name:'Chain Gang',desc:'Make three putts in a row.'},
 {id:'longputt',name:'Downtown',desc:'Make a putt from 11 m or more.'},
 {id:'perfect',name:'Dead Centre',desc:'Lock a perfect putt on both meters.'}
];
function achCount(){return ACH.filter(function(a){return save.ach[a.id];}).length;}
function ach(id){
  if(save.ach[id])return;var a=ACH.filter(function(x){return x.id===id;})[0];if(!a)return;
  save.ach[id]=Date.now();persist();sfx.achv();
  achQueue.push(a.name);if(achQueue.length===1)showAchToast();
  if(window.steam&&window.steam.achievement)try{window.steam.achievement(id);}catch(e){}
  var n=$('ach-n');if(n)n.textContent=achCount();
}
var achQueue=[];
function showAchToast(){var nm=achQueue[0];toast('Achievement: '+nm,'good',3.2);sfx.win();setTimeout(function(){achQueue.shift();if(achQueue.length)showAchToast();},3400);}
function medalOf(strokes,par){if(strokes<=par-1)return 'gold';if(strokes===par)return 'silver';if(strokes===par+1)return 'bronze';return 'none';}
function isNight(t){t=((t%24)+24)%24;return t>=20.5||t<5;}
function recordHole(h,strokes,holed,ace,diff){
  if(!holed)return;
  save.stats.holes++;
  if(!h.gen){var b=save.holeBest[h.id];if(b==null||strokes<b)save.holeBest[h.id]=strokes;}
  ach('first');if(diff<=-1)ach('birdie');if(diff<=-2)ach('eagle');if(ace){ach('ace');save.stats.aces++;}
  if(isNight(G.time)&&diff<=0)ach('night');
  if(G.options.wind>1&&diff<=0)ach('gale');
  if(G.options.mode==='pro'&&diff<=-1)ach('pro');
  if(save.stats.holes>=30)ach('ten');
  persist();
}

/* ---------- stamps ---------- */
function stampColor(diff,ace){return ace?'#b8860b':(diff<0?'#1f4e9c':(diff===0?'#1e7a52':(diff===1?'#c2372b':'#7a2f8c')));}
function stampSVG(city,code,label,diff,ace,n){
  var col=stampColor(diff,ace),id='st'+n+Math.floor(Math.random()*1e5),rot=((n*37)%15)-7;
  var lab=label.length>9?label.replace('DOUBLE BOGEY','DOUBLE').replace('TRIPLE BOGEY+','TRIPLE+'):label;
  var fs=lab.length<=5?30:(lab.length<=7?24:17);
  return '<svg viewBox="0 0 160 160" class="stamp" style="--rot:'+rot+'deg" aria-hidden="true"><defs><path id="'+id+'t" d="M80,80 m-58,0 a58,58 0 1,1 116,0"/><path id="'+id+'b" d="M80,80 m-64,0 a64,64 0 0,0 128,0"/></defs>'+
   '<g fill="none" stroke="'+col+'" filter="url(#ink)"><circle cx="80" cy="80" r="74" stroke-width="3.2"/><circle cx="80" cy="80" r="68" stroke-width="1"/><circle cx="80" cy="80" r="44" stroke-width="1.4"/></g>'+
   '<g fill="'+col+'" filter="url(#ink)"><text font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="15" letter-spacing="2.6" text-anchor="middle"><textPath href="#'+id+'t" startOffset="50%">'+city.toUpperCase()+'</textPath></text>'+
   '<text font-family="IBM Plex Mono, monospace" font-weight="600" font-size="9.5" letter-spacing="2" text-anchor="middle"><textPath href="#'+id+'b" startOffset="50%">'+code+' · '+(diff>0?'+'+diff:(diff===0?'E':diff))+'</textPath></text>'+
   '<text x="80" y="'+(80+fs*0.34)+'" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="'+fs+'">'+lab+'</text></g></svg>';
}
function fmtT(s){s=Math.round(s||0);return Math.floor(s/60)+':'+(s%60<10?'0':'')+(s%60);}
function showResult(){
  if(TUT.on)return;
  if(G.hot){hotAfter();return;}
  var r=G.lastHole,h=G.hole;
  var mm=r.holed?medalOf(r.strokes,r.par):'none';
  $('r-stamp').innerHTML=stampSVG(h.city,h.code,r.label,r.diff,r.ace,G.holeIdx);
  $('r-title').textContent=r.ace?'Ace.':(r.holed?r.label.charAt(0)+r.label.slice(1).toLowerCase():'Picked up');
  $('r-sub').textContent=h.city+', '+h.country+' · '+r.strokes+' '+(r.strokes===1?'stroke':'strokes')+' on a par '+r.par+(mm!=='none'?' · '+mm.charAt(0).toUpperCase()+mm.slice(1)+' medal':'');
  var li=(G.options.speed?'<li><span>Time</span><b>'+fmtT(G.speedT)+'</b></li>':'')+'<li><span>Coins earned</span><b>+'+r.reward+'</b></li><li><span>XP · level '+curLevel()+'</span><b>+'+(r.xp||0)+(r.lvlUp?' · LEVEL UP! +'+r.lvlUp.bonus+' coins':'')+'</b></li>';
  if(G.coinsRun>0)li+='<li><span>Tour purse</span><b>'+G.coinsRun+'</b></li>';
  li+='<li><span>Lost on this hole</span><b>'+(r.lost.length?r.lost.join(', '):'nothing')+'</b></li>';
  var lostAll=G.bag.filter(function(b){return b.lost;}).map(function(b){return b.def.name;});
  if(lostAll.length)li+='<li class="warn"><span>Still missing from the bag</span><b>'+lostAll.join(', ')+'</b></li>';
  $('r-list').innerHTML=li;
  var strip='';for(var i=0;i<holes.length;i++){var s=G.scores[i];strip+='<li class="'+(s?'done':(i===G.holeIdx?'cur':''))+'">'+(s?'<b style="color:'+stampColor(s.diff,s.ace)+'">'+(s.diff>0?'+'+s.diff:s.diff===0?'E':s.diff)+'</b>':'<b>·</b>')+'<small>'+holes[i].code+'</small></li>';}
  $('r-strip').innerHTML=strip;
  var st=$('r-stand');if(G.career){var rows=careerStandings(G.scores.length);st.innerHTML='<li class="hd">'+G.career.ev.name+' · after hole '+G.scores.length+'</li>'+standHtml(rows);st.hidden=false;}else{st.hidden=true;}
  var last=G.holeIdx>=holes.length-1;$('r-next').textContent=last?'Finish tour':'Next flight';if(!last)tourSave(G.holeIdx+1);
  show($('result'),true);setModal(true);
  var st=$('r-stamp').firstChild;if(st){st.classList.remove('hit');void st.getBoundingClientRect();st.classList.add('hit');}
  setTimeout(function(){if(!$('result').hidden){tone(110,60,0.18,'sine',0.25);noise(0.12,0.2,500,200,1);}},380);
  renderShopCoins();
}
$('r-next').addEventListener('click',function(){
  audio();sfx.ui();show($('result'),false);setModal(false);
  if(G.holeIdx>=holes.length-1)finishTour();else{G.holeIdx++;travelTo(G.holeIdx);}
});



/* ---------- slopes under your feet ---------- */
function slopeLie(mod,heading){
  var h=G.hole,L=G.lie;if(!h||!L)return mod;var sl=Sim.slopeAt(h,L.x,L.y),hx=Math.cos(heading),hy=Math.sin(heading);
  var along=sl.x*hx+sl.y*hy,cross=-sl.x*hy+sl.y*hx;
  var pw=clamp(1-along*1.6,0.82,1.08),nz=1+Math.min(0.4,Math.abs(cross)*2.2);
  var m=mod||{power:1,noise:1};return {power:(m.power||1)*pw,noise:(m.noise||1)*nz};
}
function slopeNote(){
  var h=G.hole,L=G.lie;if(!h||!L||G.phase!=='aim')return '';var sl=Sim.slopeAt(h,L.x,L.y),hx=Math.cos(aim.heading),hy=Math.sin(aim.heading);
  var along=sl.x*hx+sl.y*hy,cross=Math.abs(-sl.x*hy+sl.y*hx);
  if(Math.hypot(sl.x,sl.y)<0.04)return '';
  if(along>0.05)return ' · uphill lie';if(along<-0.05)return ' · downhill lie';if(cross>0.05)return ' · sidehill lie';return '';
}

/* ---------- conditions: time of day and rain change how the hole plays ---------- */
function randHour(){var pick=[6.2,8.5,11.5,14.5,17.5,19.5,21.5,23.5,2.5,4.5];return (pick[Math.floor(Math.random()*pick.length)]+(Math.random()-0.5)*1.2+24)%24;}
function dailySeed(){var d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();}
function applyConditions(h){
  var rnd=(G.tourId==='daily')?Sim.rng(G.seed*13+G.holeIdx*101+7):Math.random.bind(Math);
  if(G.tourId==='daily'&&h.wind0){h.wind={dir:h.wind0.dir,speed:h.wind0.speed,ph:h.wind0.ph};}
  if(h.weather0==null)h.weather0=h.weather;
  var t=((G.time%24)+24)%24,night=(t<5.3||t>=20.3),morning=(t>=5.3&&t<10),midday=(t>=10&&t<17);
  if(!h.wind0)h.wind0={dir:h.wind.dir,speed:h.wind.speed,ph:h.wind.ph};
  var wr=rnd();h.wind={dir:rnd()*TAU,speed:Math.max(1.5,h.wind0.speed*(0.55+rnd()*0.95)),ph:rnd()*TAU};
  var rr0=rnd();h.rain=(h.weather0==='rain'?rr0<0.7:rr0<0.22)?1:0;
  h.weather=h.rain?'rain':(rnd()<0.18?'none':h.weather0);
  h.windMul=G.options.wind*(night?1.45:1);
  h.rollMul=(morning?0.55:midday?1.2:1)*(h.rain?0.7:1);
  h.fricMul=(morning?1.35:midday?0.9:1)*(h.rain?1.2:1);
  var tags=[];
  if(night)tags.push('Night: gusty winds, flashlight only');else if(morning)tags.push('Morning dew: less roll');else if(midday)tags.push('Dry and firm: more roll');
  if(h.rain)tags.push('Rain: shorter flights, wetter grip');
  G.condTxt=tags.join(' · ');
  if(h.tut){h.rain=0;h.weather=h.weather0;h.wind={dir:h.wind0.dir,speed:h.wind0.speed,ph:h.wind0.ph};h.windMul=0.8;h.rollMul=1;h.fricMul=1;G.condTxt='Practice conditions: dry and calm';}
  var el=$('cond');if(el){el.textContent=G.condTxt;el.hidden=!G.condTxt;}
}
function wetK(){return G.hole&&G.hole.rain?1.12:1;}

/* ---------- hole setup / travel ---------- */
function setupHole(i){
  G.puttToast=false;G.speedT=0;G.trek=null;show($('trek'),false);var h=holes[i];G.hole=h;G.holeIdx=i;G.strokes=0;G.thrown=G.thrown;G.lostThisHole=[];G.tunToast=0;
  h.coins.forEach(function(c){c.taken=false;});h.strays=h.strays.filter(function(s){return !s.rand;});h.strays.forEach(function(s){s.taken=false;});
  G.splashes=0;applyConditions(h);if(AC)musTheme(h.id);
  (function(){if(h.tut||G.hot)return;var n=Math.random()<0.7?(Math.random()<0.4?2:1):0,tries=0;
    while(n>0&&tries++<60){
      var out=G.options.speed&&Math.random()<0.4,x,y;
      if(out){x=Math.random()<0.5?-2-Math.random()*5:h.w+2+Math.random()*5;y=4+Math.random()*(h.h-8);}
      else{x=3+Math.random()*(h.w-6);y=3+Math.random()*(h.h-6);}
      var tt=Sim.terrainAt(h,x,y);if(tt==='water'||tt==='lava'||tt==='void')continue;
      if(Math.hypot(x-h.tee.x,y-h.tee.y)<10||Math.hypot(x-h.basket.x,y-h.basket.y)<6)continue;
      h.strays.push({x:x,y:y,taken:false,rand:true});n--;}})();
  G.lie={x:h.tee.x,y:h.tee.y,ter:'grass',mod:null};G.throwFrom={x:h.tee.x,y:h.tee.y,ter:'grass',mod:null};
  G.player.x=h.tee.x;G.player.y=h.tee.y;G.player.face=Math.atan2(h.basket.y-h.tee.y,h.basket.x-h.tee.x);G.player.moving=false;G.player.showDisc=false;
  G.trails=[];G.effects=[];G.flight=null;G.flightEnd=null;G.restDisc=null;G.search=null;G.pred=null;G.walk=null;
  R.prepare(h);G.particles=R.initParticles(h,V);
  if(G.career)setTimeout(function(){careerBots(i);},120);
  G.phase='intro';G.introT=0;G.cam.x=h.basket.x;G.cam.y=h.basket.y+6;G.cam.sc=clamp(V.h/78,3,7);
  // intro card
  var from=i===0?'HOME':holes[i-1].code;
  $('i-from').textContent=from;$('i-to').textContent=h.code;$('i-city').textContent=h.city;$('i-country').textContent=h.country;$('i-tag').textContent=h.tag;
  $('i-par').textContent=h.par;$('i-len').textContent=Math.round(h.length)+' m';$('i-time').textContent=fmtTime(G.time);
  var w=Sim.windAt(h,0,1);$('i-wind').textContent=(w.sp<2.5?'Light':w.sp<5?'Breezy':'Strong')+' · '+w.sp.toFixed(1)+' m/s';
  $('i-no').textContent=(i+1)+' / '+holes.length;
  presence((G.tourId==='career'?'Career':G.tourId==='hot'?'Hot-seat':'Touring')+' · hole '+(i+1)+' of '+holes.length+' · '+h.city);
  if(G.hot){var H=G.hot;if(H.snapHole===i&&H.snap){var s0=H.snap;h.wind=s0.wind;h.weather=s0.weather;h.rain=s0.rain;h.windMul=s0.windMul;h.rollMul=s0.rollMul;h.fricMul=s0.fricMul;G.time=G.timeTarget=s0.time;G.condTxt=s0.cond;var el=$('cond');if(el){el.textContent=G.condTxt;el.hidden=!G.condTxt;}}else{H.snapHole=i;H.snap={wind:{dir:h.wind.dir,speed:h.wind.speed,ph:h.wind.ph},weather:h.weather,rain:h.rain,windMul:h.windMul,rollMul:h.rollMul,fricMul:h.fricMul,time:G.time,cond:G.condTxt};}
    $('i-no').textContent=(i+1)+' / '+holes.length+' · '+H.players[H.cur].name;}
  $('i-first').hidden=!(save.tut===0&&G.tourId==='world'&&i===0);
  tourSave(i);
  $('i-chips').innerHTML=hazards(h).map(function(t){return '<li>'+t+'</li>';}).join('');
  show($('intro'),true);setModal(true);
  updateHUD();renderBag();
  $('hud').classList.remove('wait');
}
$('i-go').addEventListener('click',function(){audio();sfx.ui();show($('intro'),false);setModal(false);startAim();});

var tcv=$('tcv'),tctx=tcv.getContext('2d'),travel=null;
function travelTo(i){
  G.mode='travel';G.phase='idle';
  var h=holes[i],from=i===0?{lon:-98,lat:39,code:'HOME'}:holes[i-1];
  travel={t:0,dur:3.4,i:i,from:from,to:h};
  $('t-from').textContent=from.code;$('t-to').textContent=h.code;$('t-city').textContent=h.city+', '+h.country;
  var hrs=i===0?'':(G.options.start<0?'New time zone, new conditions':'+1h 12m on the clock');$('t-note').textContent=hrs;
  if(i>0){if(G.tourId==='daily'){G.time=G.timeTarget=holes[i].dTime;}else if(G.options.start<0){G.time=G.timeTarget=randHour();}else G.timeTarget=G.time+1.2;}
  show($('travel'),true);show($('title'),false);
  $('hud').classList.add('wait');
  if(G.tourId==='custom')travel.t=travel.dur;
}
$('t-skip').addEventListener('click',function(){if(travel)travel.t=travel.dur;});
function drawTravel(dt){
  if(!travel)return;
  travel.t+=dt;
  var w=V.w,h=V.h,c=tctx,dpr=V.dpr;
  c.setTransform(dpr,0,0,dpr,0,0);
  c.fillStyle='#0f1d36';c.fillRect(0,0,w,h);
  var mw=Math.round(w),mh=Math.round(w/360*140);var oy=(h-mh)/2-6;
  var m=R.worldMap(mw*2,mh*2);c.drawImage(m,0,oy,mw,mh);
  var P=function(o){var p=R.project(o.lon,o.lat,mw,mh);return [p[0],p[1]+oy];};
  // past route
  c.strokeStyle='rgba(255,196,0,.28)';c.lineWidth=1.2;
  for(var k=0;k<travel.i;k++){var a=k===0?{lon:-98,lat:39}:holes[k-1],b=holes[k];arc(c,P(a),P(b),1);c.stroke();}
  holes.forEach(function(hh,idx){var p=P(hh);c.fillStyle=idx<travel.i?'#ffc400':(idx===travel.i?'#fff':'rgba(255,255,255,.45)');c.beginPath();c.arc(p[0],p[1],idx===travel.i?3.4:2.4,0,TAU);c.fill();});
  var A=P(travel.from),B=P(travel.to),u=clamp(travel.t/(travel.dur-0.5),0,1),e=u*u*(3-2*u);
  c.setLineDash([4,5]);c.strokeStyle='#ffc400';c.lineWidth=2;arc(c,A,B,e);c.stroke();c.setLineDash([]);
  var q=arcPt(A,B,e),q2=arcPt(A,B,Math.min(1,e+0.01)),ang=Math.atan2(q2[1]-q[1],q2[0]-q[0]);
  c.save();c.translate(q[0],q[1]);c.rotate(ang);c.fillStyle='#fff';c.beginPath();c.moveTo(11,0);c.lineTo(-3,-3);c.lineTo(-5,-10);c.lineTo(-8,-10);c.lineTo(-6,-2.5);c.lineTo(-10,-1.8);c.lineTo(-11,-4);c.lineTo(-13,-4);c.lineTo(-13,4);c.lineTo(-11,4);c.lineTo(-10,1.8);c.lineTo(-6,2.5);c.lineTo(-8,10);c.lineTo(-5,10);c.lineTo(-3,3);c.closePath();c.fill();c.restore();
  var pul=0.5+0.5*Math.sin(travel.t*5);c.strokeStyle='rgba(255,196,0,'+(0.4+pul*.5)+')';c.lineWidth=1.6;c.beginPath();c.arc(B[0],B[1],7+pul*5,0,TAU);c.stroke();
  c.fillStyle='#ffc400';c.font='700 15px "IBM Plex Mono", monospace';c.textAlign='left';c.fillText(travel.to.code,B[0]+14,B[1]-10);
  if(travel.t>=travel.dur){var i=travel.i;travel=null;show($('travel'),false);G.mode='play';setupHole(i);}
}
function arcCtrl(A,B){var mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2,d=Math.hypot(B[0]-A[0],B[1]-A[1]);return [mx,my-d*0.28];}
function arcPt(A,B,u){var C=arcCtrl(A,B),a=1-u;return [a*a*A[0]+2*a*u*C[0]+u*u*B[0],a*a*A[1]+2*a*u*C[1]+u*u*B[1]];}
function arc(c,A,B,e){c.beginPath();c.moveTo(A[0],A[1]);var n=Math.max(2,Math.round(40*e));for(var i=1;i<=n;i++){var p=arcPt(A,B,e*i/n);c.lineTo(p[0],p[1]);}}

/* ---------- tour ---------- */
function startTour(id,single){
  audio();sfx.ui();$('app').classList.remove('is-title');
  id=(typeof id==='string')?id:'world';G.tourId=id;if(id!=='career')G.career=null;holes.length=0;
  if(id==='daily'||id==='random'){G.seed=id==='daily'?dailySeed():Math.floor(Math.random()*1e9);Data.gen(G.seed,3).forEach(function(h){holes.push(h);});}
  else if(id==='single'){holes.push(allHoles[single|0]);}
  else if(id==='custom'){holes.push(Data.compile(G.customDef,300));}
  else if(id==='career'){var ev=CAREER[single|0];G.career=careerSetup(ev,single|0);ev.ids.forEach(function(hid){var hh=holeById(hid);if(hh)holes.push(hh);});}else{allHoles.slice(0,id==='grand'?12:9).forEach(function(h){holes.push(h);});}
  allHoles.forEach(function(h){h.windMul=G.options.wind;});
  buildBag();G.scores=[];G.coinsRun=0;G.thrown=0;G.time=id==='daily'?holes[0].dTime:(G.options.start<0?randHour():G.options.start);G.timeTarget=G.time;G.sel=0;
  setBank(0);setLoft(0.4);setHand(1);
  show($('title'),false);show($('shop'),false);show($('final'),false);setModal(false);$('hud').classList.remove('title');
  travelTo(0);
}
function finishTour(){
  G.mode='final';G.phase='idle';tourClear();
  var tot=0;G.scores.forEach(function(s){tot+=s.diff;});
  save.coins+=G.coinsRun;G.coinsRun=0;if(G.tourId!=='single'&&G.tourId!=='custom')save.tours++;
  var dailyNote='';if(G.tourId==='daily'){var dk=String(G.seed),pb2=save.daily[dk];var nb2=pb2==null||tot<pb2;Online.submit(dk,{n:save.pname||'You',d:tot,s:G.scores.reduce(function(a,s){return a+s.strokes;},0)});if(nb2)save.daily[dk]=tot;dailyNote=nb2?' · new daily best':' · daily best '+(pb2>0?'+'+pb2:pb2===0?'E':pb2);}
  var newBest=G.tourId==='world'?(save.best==null||tot<save.best):false;if(newBest)save.best=tot;
  if(G.tourId==='world'){save.grand=true;ach('world');}if(G.tourId==='grand')ach('grand');
  if(G.tourId!=='single'&&G.tourId!=='custom'){if(tot<0)ach('under');if(G.scores.every(function(s){return s.diff<=1;}))ach('clean');}
  persist();
  var ranks=[[-6,'Cartographer of Chains'],[-3,'Globetrotter'],[1,'Frequent Flyer'],[6,'Window Seat'],[99,'Lost Luggage']],rk='';
  for(var i=0;i<ranks.length;i++){if(tot<=ranks[i][0]){rk=ranks[i][1];break;}}
  $('f-rank').textContent=rk;$('f-total').textContent=(tot>0?'+'+tot:tot===0?'E':tot);
  var strokes=0;G.scores.forEach(function(s){strokes+=s.strokes;});
  $('f-sub').textContent=strokes+' strokes across '+holes.length+(holes.length===1?' country':' countries')+(G.tourId==='daily'||G.tourId==='random'?dailyNote:(newBest?' · new personal best':' · best '+(save.best>0?'+'+save.best:save.best===0?'E':save.best)));
  var fst=$('f-stand');fst.hidden=true;
  if(G.career){var C=G.career,place=careerPlace(),rows=careerStandings(holes.length),pu=place<=3?C.ev.purse[place-1]:0;
    save.coins+=pu;var bp=save.career.best[C.ev.id];if(bp==null||place<bp)save.career.best[C.ev.id]=place;
    var note='';if(place<=3){ach('podium');if(C.ti>=save.career.un&&C.ti<CAREER.length-1){save.career.un=C.ti+1;note=' · '+CAREER[C.ti+1].name+' unlocked';}}
    if(place===1){save.career.titles++;if(C.ti===CAREER.length-1)ach('champ');}
    persist();
    $('f-rank').textContent=place===1?C.ev.name+' champion':place===2?'Runner-up':place===3?'Third place':'Finished '+ordinal(place);
    $('f-sub').textContent=ordinal(place)+' of '+rows.length+' · '+(pu?'purse '+pu+' coins':'no purse')+note;
    fst.innerHTML=standHtml(rows);fst.hidden=false;reportResult('bots',rows);
  }
  var html='';G.scores.forEach(function(s,i){html+='<li>'+stampSVG(s.city,s.code,s.label,s.diff,s.ace,i)+'</li>';});
  if(G.options.speed){var secs=0;G.scores.forEach(function(s){secs+=s.secs||0;});var sg=Math.round((strokes+secs/60)*10)/10;
    var pb=save.bestSpeed&&save.bestSpeed[G.tourId];var nb=pb==null||sg<pb;if(nb){save.bestSpeed=save.bestSpeed||{};save.bestSpeed[G.tourId]=sg;persist();}
    $('f-sub').textContent+=' · Speed golf: '+fmtT(secs)+' on the clock = '+sg+' speed score'+(nb?' (new best)':' (best '+pb+')');}
  $('f-grid').innerHTML=html;
  show($('final'),true);setModal(true);sfx.win();
  $('hud').classList.add('wait');
}
$('f-again').addEventListener('click',function(){show($('final'),false);if(G.tourId==='custom'&&G.fromEditor){G.fromEditor=false;openTitle();openEditor();return;}openTitle();});
(function(){var q=$('app-quit');if(q&&window.WDApp&&window.WDApp.quit){q.hidden=false;q.addEventListener('click',function(){window.WDApp.quit();});}})();
function setupSum(){var p=[];['start','mode','wind','speed'].forEach(function(k){var b=document.querySelector('#title [data-'+k+'].on');if(b)p.push(b.textContent);});var el=$('setup-sum');if(el)el.textContent='· '+p.join(' · ');}
document.querySelectorAll('#title .opts button').forEach(function(b){b.addEventListener('click',function(){setTimeout(setupSum,0);});});setupSum();
function presence(t){try{if(window.steam&&window.steam.presence)window.steam.presence(t);}catch(e){}}
function openTitle(){presence('In the menus');G.hot=null;setTimeout(renderContinue,0);(function(){var c=$('cond');if(c)c.hidden=true;hideTip();var a=$('advice');if(a)a.hidden=true;})();setupSum();if(AC)musTheme('title');$('app').classList.add('is-title');G.mode='title';G.phase='idle';$('hud').classList.add('title');show($('title'),true);setModal(false);$('hud').classList.add('wait');$('title-best').textContent=save.best==null?'No tour finished yet':'Best tour: '+(save.best>0?'+'+save.best:save.best===0?'E':save.best)+' · '+save.tours+(save.tours===1?' tour':' tours')+' flown';renderShopCoins();$('go-tut').textContent=save.tut?'Tutorial':'★ Start here: Tutorial';$('go-tut').classList.toggle('pulse',!save.tut);$('go-grand').disabled=!Help.CHK.grand(lockChecklistState()).every(function(c){return c.ok;});(function(){var lk=$('go-grand').disabled,n=$('grand-note');$('go-grand').textContent=lk?'Locked · Grand Tour':'Grand Tour · 12';n.hidden=!lk;n.textContent='Grand Tour unlocks when:  '+Help.checklistText(Help.CHK.grand(lockChecklistState()));})();$('go-grand').title=save.grand?(curLevel()>=3?'':'Reach level 3 to unlock'):'Finish the World Tour to unlock';$('ach-n').textContent=achCount();var dd=save.daily[String(dailySeed())];$('go-daily').textContent='Daily Course · 3'+(dd==null?'':'  ('+(dd>0?'+'+dd:dd===0?'E':dd)+')');}
document.querySelectorAll('[data-start]').forEach(function(b){b.addEventListener('click',function(){G.options.start=parseFloat(b.dataset.start);document.querySelectorAll('[data-start]').forEach(function(x){x.setAttribute('aria-pressed',x===b);x.classList.toggle('on',x===b);});sfx.ui();});});
document.querySelectorAll('[data-mode]').forEach(function(b){b.addEventListener('click',function(){G.options.mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(function(x){x.setAttribute('aria-pressed',x===b);x.classList.toggle('on',x===b);});sfx.ui();});});
$('go').addEventListener('click',function(){startTour('world');});


/* ---------- speed golf: run to your disc ---------- */
var RADAR=[20,30,42,60];
var mv={u:0,d:0,l:0,r:0,px:0,py:0,sprint:0},trekPtr=null;
function jitterRest(nl){
  var h=G.hole,mag={ice:4,grass:1,hard:1,sand:0.2,mud:0.2,snow:0.6}[nl.ter]; if(mag==null)mag=1;
  var a=Math.random()*TAU,m=1.2*Math.pow(Math.random(),0.7)*mag*(1+(G.lastThrowDisc&&G.lastThrowDisc.def.roller?2:0));
  var x=nl.x+Math.cos(a)*m,y=nl.y+Math.sin(a)*m,t=Sim.terrainAt(h,x,y);
  if(t==='water'||t==='lava'||t==='void'||t==='oob')return nl;
  return {x:x,y:y,ter:t,mod:lieMod(t)};
}
function startTrek(nl,kind,land,r){
  G.phase='trek';G.trek={nl:nl,kind:kind,r:r,land:{x:land.x,y:land.y},revealed:false,t:0,zone:Math.hypot(nl.x-land.x,nl.y-land.y)+1.6};
  G.restDisc=null;G.flightEnd=null;if(G.stam==null)G.stam=100;G.stamMax=100+30*upLv('stam');
  G.player.moving=false;G.player.showDisc=false;G.player.swing=0;
  show($('trek'),true);$('trek-msg').textContent='Run to where it landed and find your disc';
  if(TUT.on){}else if(kind==='oob')toast('Out of bounds! Find the disc, then you replay from your last lie. The radar picks it up when you are close.','bad',4);else toast(G.thrown<3?'Run to the X, then look around it. WASD or hold on the course to move. Shift to sprint.':'Find your disc. The clock is running.','info',3);
}
function endTrek(){show($('trek'),false);show($('giveup'),false);G.trek=null;mv.u=mv.d=mv.l=mv.r=0;trekPtr=null;}
function trekUpdate(dt){
  var T0=G.trek,pl=G.player,h=G.hole;if(!T0)return;
  var dx=0,dy=0;
  if(trekPtr){var wx=(trekPtr.x-V.w/2)/G.cam.sc+G.cam.x,wy=(trekPtr.y-V.h/2)/G.cam.sc+G.cam.y,ddx=wx-pl.x,ddy=wy-pl.y,dd=Math.hypot(ddx,ddy);if(dd>0.6){dx=ddx/dd;dy=ddy/dd;}}
  else if(mv.px||mv.py){dx=mv.px;dy=mv.py;var l0=Math.hypot(dx,dy);if(l0>1){dx/=l0;dy/=l0;}}
  else{dx=mv.r-mv.l;dy=mv.d-mv.u;var l=Math.hypot(dx,dy);if(l>0){dx/=l;dy/=l;}}
  var moving=dx!==0||dy!==0,sprint=(mv.sprint||false)&&G.stam>0&&moving;
  var ter=Sim.terrainAt(h,pl.x,pl.y),slow=(ter==='rough'||ter==='mud'||ter==='sand'||ter==='snow')?0.68:(ter==='ice'?0.85:1);
  var spd=(sprint?8.6:5.4)*slow;
  var sm=100+30*upLv('stam'),sr=1+0.3*upLv('stam');if(sprint)G.stam=Math.max(0,G.stam-26*dt);else G.stam=Math.min(sm,G.stam+(moving?9:20)*sr*dt);
  if(moving){
    var nx=pl.x+dx*spd*dt,ny=pl.y+dy*spd*dt;
    function blocked(x,y){
      var t=Sim.terrainAt(h,x,y);if(t==='water'||t==='lava'||t==='void'||x<-22||x>h.w+22||y<-22||y>h.h+22)return true;
      for(var i=0;i<h.obs.length;i++){var o=h.obs[i];if((o.k==='round'||o.k==='pyr')&&o.h>1.5){var rr=(o.k==='pyr'?o.r*0.9:o.r*0.7)+0.4;if(Math.hypot(x-o.x,y-o.y)<rr)return true;}}
      return false;}
    if(!blocked(nx,ny)){pl.x=nx;pl.y=ny;}else if(!blocked(nx,pl.y)){pl.x=nx;}else if(!blocked(pl.x,ny)){pl.y=ny;}
    pl.face=Math.atan2(dy,dx);
  }
  pl.moving=moving;if(moving){T0.stepT=(T0.stepT||0)-dt;if(T0.stepT<=0){sfx.step();T0.stepT=sprint?0.2:0.32;}}
  $('stam-i').style.width=(G.stam/sm*100)+'%';$('stam-i').style.background=G.stam<sm*0.25?'#ff7a4a':'#4ad68c';
  T0.t+=dt;
  if(T0.kind==='oob'&&!T0.revealed&&T0.t>20&&$('giveup').hidden)show($('giveup'),true);
  for(var si=0;si<h.strays.length;si++){var sy=h.strays[si];if(!sy.taken&&Math.hypot(sy.x-pl.x,sy.y-pl.y)<1.8)pickStray(sy);}
  var rg=RADAR[upLv('radar')]||RADAR[0],dR=Math.hypot(T0.nl.x-pl.x,T0.nl.y-pl.y);
  if(!T0.revealed&&dR<=rg){T0.ping=(T0.ping||0)-dt;if(T0.ping<=0){sfx.ping();T0.ping=clamp(dR/rg*1.3,0.2,1.3);T0.pulse=1;}}
  if(T0.pulse)T0.pulse=Math.max(0,T0.pulse-dt*1.6);
  // reveal and pick up
  var d=G.lastThrowDisc,L=R.light(G.time),dd2=Math.hypot(T0.nl.x-pl.x,T0.nl.y-pl.y);
  var rr2=4+9*L.day*(d?d.def.vis:0.7)+((d&&d.def.glow)?6:0);
  if(!T0.revealed&&dd2<=rr2){T0.revealed=true;G.restDisc={x:T0.nl.x,y:T0.nl.y,disc:d.def};sfx.coin();toast('Spotted your '+d.def.name+'!','good',1.6);$('trek-msg').textContent='Got eyes on it. Run to it';}
  if(T0.revealed&&dd2<=1.7){
    var nl=T0.nl,kind=T0.kind,r=T0.r;endTrek();sfx.coin();
    if(kind==='oob'){G.restDisc=null;penalty('Found it out of bounds. +1 stroke, play from your last lie.',null,false);return;}
    if(kind==='rough'){G.restDisc=null;beginSearch(r);return;}
    G.lie={x:nl.x,y:nl.y,ter:nl.ter,mod:nl.mod};startAim();
  }
}
function trekKeys(e,down){
  if(G.mode!=='play'||G.phase!=='trek')return false;
  var k=e.key,v=down?1:0,hit=true;
  if(k==='w'||k==='W'||k==='ArrowUp')mv.u=v;else if(k==='s'||k==='S'||k==='ArrowDown')mv.d=v;else if(k==='a'||k==='A'||k==='ArrowLeft')mv.l=v;else if(k==='d'||k==='D'||k==='ArrowRight')mv.r=v;else if(k==='Shift')mv.sprint=!!v;else hit=false;
  if(hit)e.preventDefault();return hit;
}
window.addEventListener('keydown',function(e){trekKeys(e,true);});
window.addEventListener('keyup',function(e){trekKeys(e,false);});
cv.addEventListener('pointerdown',function(e){if(G.phase!=='trek'||G.modal)return;try{cv.setPointerCapture(e.pointerId);}catch(_){}trekPtr=pt(e);});
cv.addEventListener('pointermove',function(e){if(trekPtr&&G.phase==='trek')trekPtr=pt(e);});
cv.addEventListener('pointerup',function(){trekPtr=null;});
cv.addEventListener('pointercancel',function(){trekPtr=null;});
$('giveup').addEventListener('click',function(){var T0=G.trek;if(!T0)return;var d=G.lastThrowDisc;endTrek();G.restDisc=null;penalty('You gave up. The '+d.def.name+' is lost for the round. +1 stroke.',d,true);});
$('sprint').addEventListener('pointerdown',function(e){e.preventDefault();mv.sprint=!mv.sprint;this.classList.toggle('on',mv.sprint);});
function drawRadar(c,T0){
  var rg=RADAR[upLv('radar')]||RADAR[0],pl=G.player,R0=52,cx=V.w-R0-26,cy=V.h-R0-16-(V.h<500?0:44);
  var dx=T0.nl.x-pl.x,dy=T0.nl.y-pl.y,d=Math.hypot(dx,dy),inr=d<=rg&&!T0.revealed;
  c.save();c.translate(cx,cy);
  c.fillStyle='rgba(6,22,16,.82)';c.beginPath();c.arc(0,0,R0,0,TAU);c.fill();
  c.strokeStyle=inr?'#4ad68c':'#2e6a52';c.lineWidth=2;c.beginPath();c.arc(0,0,R0,0,TAU);c.stroke();
  c.lineWidth=1;c.strokeStyle='rgba(74,214,140,.35)';c.beginPath();c.arc(0,0,R0*0.66,0,TAU);c.stroke();c.beginPath();c.arc(0,0,R0*0.33,0,TAU);c.stroke();
  c.beginPath();c.moveTo(-R0,0);c.lineTo(R0,0);c.moveTo(0,-R0);c.lineTo(0,R0);c.stroke();
  var sw=G.tm*3;c.fillStyle='rgba(74,214,140,.22)';c.beginPath();c.moveTo(0,0);c.arc(0,0,R0-2,sw-0.6,sw);c.closePath();c.fill();
  if(T0.pulse){c.strokeStyle='rgba(255,196,0,'+(T0.pulse*0.8).toFixed(2)+')';c.lineWidth=2;c.beginPath();c.arc(0,0,R0*(1-T0.pulse),0,TAU);c.stroke();}
  if(inr){var bx=dx/rg*(R0-6),by=dy/rg*(R0-6);c.fillStyle='#ffc400';c.beginPath();c.arc(bx,by,4+3*(T0.pulse||0),0,TAU);c.fill();}
  c.fillStyle='#fff';c.beginPath();c.arc(0,0,3,0,TAU);c.fill();
  c.font='800 14px "Barlow Condensed", sans-serif';c.textAlign='center';c.fillStyle='#bfffdc';
  c.fillText(T0.revealed?'LOCKED':(inr?Math.round(d)+' m':'NO SIGNAL'),0,R0+14);
  c.restore();
}
function drawTrekHud(){
  if(G.phase!=='trek'||!G.trek)return;var T0=G.trek,c=ctx,sc=G.cam.sc;
  c.setTransform(V.dpr,0,0,V.dpr,0,0);
  drawRadar(c,T0);
  var sx=(T0.land.x-G.cam.x)*sc+V.w/2,sy=(T0.land.y-G.cam.y)*sc+V.h/2;
  var m=34,off=sx<m||sx>V.w-m||sy<m||sy>V.h-m;
  if(off){
    var cx=V.w/2,cy=V.h/2,ang=Math.atan2(sy-cy,sx-cx),ex=clamp(cx+Math.cos(ang)*1e4,m,V.w-m),ey=clamp(cy+Math.sin(ang)*1e4,m+40,V.h-m-60);
    var kx=(ex-cx)/(Math.cos(ang)||1e-6),ky=(ey-cy)/(Math.sin(ang)||1e-6),kk=Math.min(Math.abs(kx),Math.abs(ky));ex=cx+Math.cos(ang)*kk;ey=cy+Math.sin(ang)*kk;
    ex=clamp(ex,m,V.w-m);ey=clamp(ey,m+30,V.h-m-60);
    c.save();c.translate(ex,ey);c.rotate(ang);c.fillStyle='#ffc400';c.strokeStyle='#10203a';c.lineWidth=3;c.beginPath();c.moveTo(18,0);c.lineTo(-10,-14);c.lineTo(-4,0);c.lineTo(-10,14);c.closePath();c.fill();c.stroke();c.restore();
    var dm=Math.round(Math.hypot(T0.land.x-G.player.x,T0.land.y-G.player.y));c.font='800 20px "Barlow Condensed", sans-serif';c.textAlign='center';c.fillStyle='#fff';c.strokeStyle='#10203a';c.lineWidth=4;c.strokeText(dm+' m',ex,ey-22);c.fillText(dm+' m',ex,ey-22);
  }
}


/* ---------- flight control (upgrade) ---------- */
function ctrlBudget(d){var t=upLv('ctrl');return t<1?0:[0,0.9,1.5,2.8][t]*(d&&d.cls==='Putter'?0.5:1);}
var steerKeys={l:0,r:0,u:0,d:0};
function ctrlSteer(f,dt){
  var t=upLv('ctrl');if(t<1||f.phase!=='air'||f.scripted||!(G.ctrlM>0))return;
  var dx=(held.d||steerKeys.r?1:0)-(held.a||steerKeys.l?1:0),dl=t>=2?((held.w||steerKeys.u?1:0)-(held.s||steerKeys.d?1:0)):0;
  if(!dx&&!dl)return;
  if(dx){var a=dx*0.62*dt,c=Math.cos(a),s=Math.sin(a),vx=f.vx,vy=f.vy;f.vx=vx*c-vy*s;f.vy=vx*s+vy*c;}
  if(dl)f.vz+=dl*5.5*dt;
  G.ctrlM=Math.max(0,G.ctrlM-dt*(Math.abs(dx)>0&&dl?1.5:1));
}
function steerUi(){
  var el=$('steer');if(!el)return;var on=G.phase==='flight'&&upLv('ctrl')>0&&G.ctrlMax>0;
  if(el.hidden===on)el.hidden=!on;
  if(on){$('steer-i').style.width=(G.ctrlM/G.ctrlMax*100)+'%';$('steer-ud').hidden=upLv('ctrl')<2;}
}
['l','r','u','d'].forEach(function(k){var b=$('steer-'+k);if(!b)return;
  var on=function(e){e.preventDefault();steerKeys[k]=1;},off=function(){steerKeys[k]=0;};
  b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointerleave',off);b.addEventListener('pointercancel',off);});


/* ---------- chase-cam flight replay ---------- */
var rpEl=$('replay'),rpCv=$('replay-cv'),rpCtx=rpCv.getContext('2d'),rpLo=document.createElement('canvas'),replay=null;
rpLo.width=144;rpLo.height=81;var rpLoX=rpLo.getContext('2d'),rpImg=rpLoX.createImageData(144,81);
function hexRgb(s){var m=/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(s||'#888888');return m?[parseInt(m[1],16),parseInt(m[2],16),parseInt(m[3],16)]:[128,128,128];}
function startReplay(f){
  if(!save.replay||!f||!f.path||f.path.length<6)return;
  var h=G.hole;replay={path:f.path.slice(),t:0,h:h,col:f.disc.color,rim:f.disc.rim,yaw:null,res:f.result||{},pal:h.pal,H:R.prepare(h),
    c:{g:hexRgb(h.pal.ground),g2:hexRgb(h.pal.ground2),w:hexRgb(h.pal.water),s:hexRgb(h.pal.sand),r:hexRgb(h.pal.rough),o:hexRgb(h.pal.oob),i:hexRgb(h.pal.ice),m:hexRgb(h.pal.mud),sky:hexRgb(h.pal.sky||'#cfe6ff')}};
  show(rpEl,true);
}
function endReplay(){replay=null;show(rpEl,false);}
function replayUpdate(dt){if(!replay)return;replay.t+=dt*1.4;if(replay.t>replay.path.length/30+1.6)endReplay();}
function rpPoint(R0,i){var P=R0.path,k=Math.max(0,Math.min(P.length-1,i)),a=Math.floor(k),b=Math.min(P.length-1,a+1),u=k-a;return [P[a][0]+(P[b][0]-P[a][0])*u,P[a][1]+(P[b][1]-P[a][1])*u,P[a][2]+(P[b][2]-P[a][2])*u];}
function drawReplay(){
  var Rp=replay;if(!Rp)return;var W=rpCv.width,Hh=rpCv.height,c=rpCtx,h=Rp.h,Lt=R.light(G.time);
  var idx=Rp.t*30,p=rpPoint(Rp,idx),q0=rpPoint(Rp,idx-4),q1=rpPoint(Rp,idx+4);
  var ta=Math.atan2(q1[1]-q0[1],q1[0]-q0[0]);if(!isFinite(ta))ta=0;
  if(Rp.yaw==null)Rp.yaw=ta;else{var dA=Math.atan2(Math.sin(ta-Rp.yaw),Math.cos(ta-Rp.yaw));Rp.yaw+=dA*0.12;}
  var yaw=Rp.yaw,cy=Math.cos(yaw),sy=Math.sin(yaw),cz=Math.max(3.4,p[2]+3.2),cxw=p[0]-cy*9,cyw=p[1]-sy*9;
  var psi=Math.max(0.1,Math.min(0.55,Math.atan2(cz-p[2],20)+0.04)),cp=Math.cos(psi),sp=Math.sin(psi);
  var Fx=[cy*cp,sy*cp,-sp],Rx=[-sy,cy,0],Ux=[cy*sp,sy*sp,cp],F0=W*0.95;
  // ground raycast at low res
  var LW=rpLo.width,LH=rpLo.height,data=rpImg.data,s2=LW/W,pal=Rp.c,K=F0*s2;
  for(var py=0;py<LH;py++){
    var bb=-(py+0.5-LH/2)/K;
    for(var px=0;px<LW;px++){
      var aa=(px+0.5-LW/2)/K,dz=Fx[2]+aa*Rx[2]+bb*Ux[2],o=(py*LW+px)*4;
      if(dz>=-0.002){data[o+3]=0;continue;}
      var tt=-cz/dz,dx=Fx[0]+aa*Rx[0]+bb*Ux[0],dy=Fx[1]+aa*Rx[1]+bb*Ux[1],gx=cxw+tt*dx,gy=cyw+tt*dy;
      var ter=Sim.terrainAt(h,gx,gy),col;
      switch(ter){case 'water':col=pal.w;break;case 'sand':col=pal.s;break;case 'rough':col=pal.r;break;case 'oob':col=pal.o;break;case 'ice':col=pal.i;break;case 'mud':col=pal.m;break;case 'lava':col=[255,100,30];break;case 'void':col=[20,24,30];break;default:col=((Math.floor(gx/5)+Math.floor(gy/5))&1)?pal.g:pal.g2;}
      var sl=Sim.slopeAt(h,gx,gy),sh=1+Math.max(-0.35,Math.min(0.35,-(sl.x*0.7+sl.y*0.7)*1.2)),fog=Math.min(1,tt/160);
      data[o]=(col[0]*sh)*(1-fog)+pal.sky[0]*fog;data[o+1]=(col[1]*sh)*(1-fog)+pal.sky[1]*fog;data[o+2]=(col[2]*sh)*(1-fog)+pal.sky[2]*fog;data[o+3]=255;
    }
  }
  rpLoX.putImageData(rpImg,0,0);
  var sg=c.createLinearGradient(0,0,0,Hh*0.55);sg.addColorStop(0,'#5f9fe0');sg.addColorStop(1,'rgb('+pal.sky[0]+','+pal.sky[1]+','+pal.sky[2]+')');c.fillStyle=sg;c.fillRect(0,0,W,Hh);
  c.imageSmoothingEnabled=true;c.drawImage(rpLo,0,0,W,Hh);
  function proj(x,y,z){var dx=x-cxw,dy=y-cyw,dz=z-cz,f=dx*Fx[0]+dy*Fx[1]+dz*Fx[2];if(f<0.6)return null;return [W/2+F0*(dx*Rx[0]+dy*Rx[1])/f,Hh/2-F0*(dx*Ux[0]+dy*Ux[1]+dz*Ux[2])/f,f];}
  // billboards: trees and rocks, far to near
  var list=[];h.obs.forEach(function(o){if(o.k!=='round'&&o.k!=='pyr')return;var pr=proj(o.x,o.y,0);if(pr&&pr[2]<95)list.push([pr,o]);});
  var b=h.basket,pb=proj(b.x,b.y,0);if(pb)list.push([pb,'basket']);
  list.sort(function(a,b2){return b2[0][2]-a[0][2];});
  list.forEach(function(it){var pr=it[0],o=it[1];
    if(o==='basket'){var pt=proj(b.x,b.y,1.45),pf=proj(b.x,b.y,12),sc=F0/pr[2];if(!pt||!pf)return;c.strokeStyle='#fff';c.lineWidth=Math.max(1,0.05*sc);c.beginPath();c.moveTo(pr[0],pr[1]);c.lineTo(pf[0],pf[1]);c.stroke();c.fillStyle='#ffc400';c.beginPath();c.moveTo(pf[0],pf[1]);c.lineTo(pf[0]+0.9*sc,pf[1]+0.4*sc);c.lineTo(pf[0],pf[1]+0.8*sc);c.fill();c.strokeStyle='#e8503f';c.lineWidth=Math.max(1.5,0.1*sc);c.beginPath();c.ellipse(pt[0],pt[1],0.8*sc,0.8*sc*0.35,0,0,TAU);c.stroke();return;}
    var kd=R.KIND[o.kind]||{s:2},sprite=Rp.H.sprites[o.kind+'_'+(o.v%4)];if(!sprite)return;
    var wpx=(o.k==='pyr'?o.a*2:2*o.r*kd.s*1.1)*F0/pr[2]*1.15,hpx=wpx*sprite.height/sprite.width*(o.k==='pyr'?0.9:1.25);
    c.drawImage(sprite,pr[0]-wpx/2,pr[1]-hpx*0.92,wpx,hpx);});
  // trail so far
  c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=2;c.beginPath();var st=false,n=Math.min(Rp.path.length-1,Math.floor(idx));
  for(var i=Math.max(0,n-60);i<=n;i++){var pp=proj(Rp.path[i][0],Rp.path[i][1],Rp.path[i][2]);if(!pp){st=false;continue;}if(!st){c.moveTo(pp[0],pp[1]);st=true;}else c.lineTo(pp[0],pp[1]);}c.stroke();
  // the disc and its shadow
  var dp=proj(p[0],p[1],p[2]),ds=proj(p[0],p[1],0);
  if(ds){var rs=Math.max(3,0.15*F0/ds[2]);c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(ds[0],ds[1],rs*1.2,rs*0.4,0,0,TAU);c.fill();}
  if(dp){var rd=Math.max(4,0.16*F0/dp[2]);c.fillStyle=Rp.col;c.strokeStyle=Rp.rim;c.lineWidth=2;c.beginPath();c.ellipse(dp[0],dp[1],rd,rd*0.38,0,0,TAU);c.fill();c.stroke();}
  if(Lt.D>0.1){c.fillStyle='rgba(6,12,38,'+(Lt.D*0.7).toFixed(2)+')';c.fillRect(0,0,W,Hh);}
  c.fillStyle='rgba(10,20,40,.7)';c.fillRect(0,0,92,22);c.fillStyle='#ffc400';c.font='800 15px "Barlow Condensed", sans-serif';c.textAlign='left';c.fillText('REPLAY · tap to skip',6,16);
}
rpEl.addEventListener('pointerdown',function(e){e.preventDefault();endReplay();});

/* ---------- putting mini game ---------- */
var putt=null,puttEl=$('putt'),puttCv=$('putt-cv'),puttCtx=puttCv.getContext('2d');
function puttDist(){return dist(G.lie,G.hole.basket);}
function putterIdx(){for(var i=0;i<G.bag.length;i++){if(G.bag[i].def.cls==='Putter'&&!G.bag[i].lost)return i;}return -1;}
function inPuttRange(){return G.mode==='play'&&G.phase==='aim'&&!G.modal&&!drag&&G.lie&&G.hole&&putterIdx()>=0&&puttDist()<=16;}
function isPutterSel(){var d=curDisc();return !!(d&&!d.lost&&d.def.cls==='Putter');}
function canPutt(){return inPuttRange();}
function windRel(){
  var h=G.hole,w=Sim.windAt(h,G.clock,G.options.mode==='pro'?1:1),dx=h.basket.x-G.lie.x,dy=h.basket.y-G.lie.y,L=Math.hypot(dx,dy)||1,fx=dx/L,fy=dy/L;
  return {f:{x:fx,y:fy},r:{x:-fy,y:fx},cross:w.x*(-fy)+w.y*fx,head:w.x*fx+w.y*fy,sp:w.sp};
}
function startPutt(){
  if(!canPutt())return;
  audio();sfx.ui();
  var pi2=putterIdx();if(pi2>=0&&G.sel!==pi2){G.sel=pi2;renderBag();}
  var D=puttDist(),mk=G.options.mode==='pro'?0.7:1.45,wind=Sim.windAt(G.hole,G.clock,1),wr=windRel();
  var tolM=(1.15/(1+D*0.09))*mk*(G.options.wind>1?0.85:1)*[0.78,0.92,1.06,1.2][upLv('putt')]/wetK();
  var span=Math.max(5,D*1.5+1),drift=wr.cross*0.085*D*G.hole.windK*(curDisc().def.windF||1);
  putt={stage:0,t:0,D:D,span:span,tolM:tolM,uT:D/span,aimSpan:7,drift:drift,wr:wr,
    period:[Math.max(1.25,1.9-D*0.04),Math.max(1.05,1.55-wr.sp*0.03)],
    locks:[null,null],res:null,fade:0};
  puttCv.height=V.h>=400?560:330;puttFx=null;$('putt-x').hidden=false;
  show(puttEl,true);G.modal=true;$('hint').classList.remove('show');toastEl.classList.remove('show');toastT=0;hideTip();
}
var puttFx=null;
function fpP(F0,W,y0,lat,fwd,hgt){var z=Math.max(0.3,fwd);return [W/2+lat*F0/z,y0+(1.25-hgt)*F0/z];}
function drawPuttFP(c,W,Hf,P,F){
  var h=G.hole,pal=h.pal,y0=Hf*0.4,F0=Math.min(430,Hf*1.5),D=P?P.D:F.D,Lt=R.light(G.time);
  c.save();c.beginPath();c.rect(0,0,W,Hf);c.clip();
  var sg=c.createLinearGradient(0,0,0,y0);sg.addColorStop(0,'#6fa8e0');sg.addColorStop(1,pal.sky||'#cfe6ff');c.fillStyle=sg;c.fillRect(0,0,W,y0+1);
  var rr=Sim.rng(G.holeIdx*17+(h.index|0)+3);c.fillStyle=pal.treeA;
  for(var i=0;i<22;i++){var tx=rr()*W,tw=18+rr()*44,th=10+rr()*24;c.beginPath();c.ellipse(tx,y0+2,tw,th,0,PI,TAU);c.fill();}
  var lt=G.lie&&G.lie.ter,gcol=lt==='sand'?pal.sand:(lt==='rough'?pal.rough:(lt==='ice'?pal.ice:pal.ground));
  c.fillStyle=gcol;c.fillRect(0,y0,W,Hf-y0);
  c.fillStyle='rgba(255,255,255,.07)';for(var z=0.6,k=0;z<80;z*=1.3,k++){if(k%2)continue;var ya=y0+1.25*F0/z,yb=y0+1.25*F0/(z*1.3);c.fillRect(0,yb,W,ya-yb);}
  // line from your hand to the basket
  c.strokeStyle='rgba(255,255,255,.25)';c.lineWidth=2;c.setLineDash([8,8]);var a0=fpP(F0,W,y0,0,0.5,0),a1=fpP(F0,W,y0,0,D,0);c.beginPath();c.moveTo(a0[0],a0[1]);c.lineTo(a1[0],a1[1]);c.stroke();c.setLineDash([]);
  function ring(lat,fwd,r,fill,stroke,lw){var p=fpP(F0,W,y0,lat,fwd,0),rx=r*F0/Math.max(0.4,fwd);c.beginPath();c.ellipse(p[0],p[1],rx,rx*0.28,0,0,TAU);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||2;c.stroke();}}
  var span=P?P.span:0;
  if(P){
    var zoneU=G.options.mode==='pro'?0.5:(0.5-P.drift/P.aimSpan);
    // green zone around the basket on the ground
    if(P.stage<2)ring(0,D,P.tolM,'rgba(74,214,140,.22)','rgba(186,255,216,.8)',2);
    if(P.stage===0){var dm=puttPos(0,P.t)*span;var a=fpP(F0,W,y0,-3,Math.max(0.5,dm),0),b2=fpP(F0,W,y0,3,Math.max(0.5,dm),0);c.strokeStyle='#ffc400';c.lineWidth=5;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b2[0],b2[1]);c.stroke();}
    if(P.stage===1){var ey2=(P.locks[0]-P.uT)*span,lat2=(puttPos(1,P.t)-zoneU)*P.aimSpan;var pp=fpP(F0,W,y0,lat2,D+ey2,0);c.strokeStyle='#ffc400';c.lineWidth=4;c.beginPath();c.moveTo(pp[0]-12,pp[1]-5);c.lineTo(pp[0]+12,pp[1]+5);c.moveTo(pp[0]+12,pp[1]-5);c.lineTo(pp[0]-12,pp[1]+5);c.stroke();}
  }
  // basket
  var bs=fpP(F0,W,y0,0,D,0),bt=fpP(F0,W,y0,0,D,1.45),sc=F0/Math.max(0.5,D);
  c.strokeStyle='#cfd5df';c.lineWidth=Math.max(2,0.05*sc);c.beginPath();c.moveTo(bs[0],bs[1]);c.lineTo(bt[0],bt[1]);c.stroke();
  var tray=fpP(F0,W,y0,0,D,0.7);c.fillStyle='#8f98a8';c.beginPath();c.ellipse(tray[0],tray[1],0.33*sc,0.33*sc*0.3,0,0,TAU);c.fill();
  c.strokeStyle='rgba(235,240,250,.9)';c.lineWidth=Math.max(1,0.012*sc);
  for(var q=0;q<12;q++){var an=q/12*TAU,t1=fpP(F0,W,y0,Math.cos(an)*0.33,D+Math.sin(an)*0.33*0.3,1.4),t2=fpP(F0,W,y0,Math.cos(an)*0.1,D+Math.sin(an)*0.1*0.3,0.75);c.beginPath();c.moveTo(t1[0],t1[1]);c.lineTo(t2[0],t2[1]);c.stroke();}
  c.strokeStyle='#e8503f';c.lineWidth=Math.max(2,0.03*sc);c.beginPath();c.ellipse(bt[0],bt[1]+0.05*sc,0.34*sc,0.34*sc*0.3,0,0,TAU);c.stroke();
  // wind pennant on the pole
  var w=Sim.windAt(h,G.clock,1),wl=P?P.wr.cross:F.cross||0,pl=Math.max(-1,Math.min(1,wl/6))*0.55;
  c.fillStyle='#ffc400';c.beginPath();c.moveTo(bt[0],bt[1]-0.45*sc);c.lineTo(bt[0]+pl*sc+Math.sin(G.tm*8)*0.03*sc,bt[1]-0.38*sc);c.lineTo(bt[0],bt[1]-0.3*sc);c.closePath();c.fill();
  c.strokeStyle='#cfd5df';c.lineWidth=Math.max(1.5,0.03*sc);c.beginPath();c.moveTo(bt[0],bt[1]);c.lineTo(bt[0],bt[1]-0.5*sc);c.stroke();
  // the disc
  var disc=curDisc(),col=(F&&F.col)||(disc&&disc.def.color)||'#fff',rim=(F&&F.rim)||(disc&&disc.def.rim)||'#ddd';
  if(F){
    var u=Math.min(1,F.t/F.T),fw=0.5+(D+F.lon-0.5)*u,lat=F.lat*u,hh=1.0+(F.endH-1.0)*u*u+F.peak*4*u*(1-u),dp=fpP(F0,W,y0,lat,fw,hh),sp2=fpP(F0,W,y0,lat,fw,0),dr=0.13*F0/Math.max(0.5,fw);
    c.fillStyle='rgba(0,0,0,.3)';c.beginPath();c.ellipse(sp2[0],sp2[1],dr,dr*0.3,0,0,TAU);c.fill();
    c.fillStyle=col;c.strokeStyle=rim;c.lineWidth=2;c.beginPath();c.ellipse(dp[0],dp[1],Math.max(3,dr),Math.max(1.5,dr*0.4),0,0,TAU);c.fill();c.stroke();
    if(F.holed&&u>0.96){c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=2;for(var q2=0;q2<8;q2++){var an2=q2/8*TAU+F.t*30;c.beginPath();c.moveTo(bt[0]+Math.cos(an2)*0.2*sc,bt[1]+0.2*sc);c.lineTo(bt[0]+Math.cos(an2)*0.42*sc,bt[1]+0.5*sc+Math.sin(an2)*4);c.stroke();}}
  }else{
    c.fillStyle=col;c.strokeStyle=rim;c.lineWidth=3;c.beginPath();c.ellipse(W/2,Hf-22,46,15,0,0,TAU);c.fill();c.stroke();
  }
  if(Lt.D>0.2){c.fillStyle='rgba(6,12,38,'+(Lt.D*0.6).toFixed(2)+')';c.fillRect(0,0,W,Hf);}
  c.restore();
}
function puttPos(st,t){var p=putt.period[st];return 0.5-0.5*Math.cos(t/p*TAU);}
function puttLock(){
  if(!putt||putt.stage>1)return;
  var st=putt.stage,u=puttPos(st,putt.t);putt.locks[st]=u;sfx.lock();
  if(st===0){putt.stage=1;putt.t=0;}
  else puttResolve();
}
function puttResolve(){
  var P=putt,h=G.hole,wr=P.wr;
  var ey=(P.locks[0]-P.uT)*P.span;                       // + = long
  var centerU=0.5-P.drift/P.aimSpan;                     // aim zone shifted against the drift
  var ex=(P.locks[1]-centerU)*P.aimSpan;                 // + = right of line
  var jit=(G.options.mode==='pro'?0.18:0.08);ex+=Sim.gauss(Math.random)*jit;ey+=Sim.gauss(Math.random)*jit;
  var err=Math.hypot(ex,ey),capR=h.capR;
  var perfect=Math.abs(P.locks[0]-P.uT)*P.span<P.tolM*0.25&&Math.abs(P.locks[1]-centerU)*P.aimSpan<P.tolM*0.25;
  var b=h.basket,end,type,label,events=[],holed=false;
  if(err<=capR*0.85)holed=true;
  else if(err<=capR*1.7&&Math.random()<0.45){holed=true;events.push({t:'rattle'});}
  if(holed){end={x:b.x,y:b.y};type='holed';label=perfect?'PERFECT':(err<capR*0.4?'CENTRE CHAINS':'CHAINS');}
  else{
    var m=Math.min(7,Math.max(0.5,err));var ux=(wr.r.x*ex+wr.f.x*ey)/(err||1),uy=(wr.r.y*ex+wr.f.y*ey)/(err||1);
    end={x:b.x+ux*m,y:b.y+uy*m};
    var tr=Sim.terrainAt(h,end.x,end.y);type=(tr==='water'||tr==='lava'||tr==='void')?tr:(tr==='oob'?'oob':'ok');
    label=err<=capR*1.7?'LIP OUT':(Math.abs(ey)>Math.abs(ex)?(ey<0?'SHORT':'LONG'):(ex<0?'LEFT':'RIGHT'));
    events.push({t:'rattle'});
  }
  P.res={label:label,holed:holed,err:err,perfect:perfect};P.stage=2;P.t=0;
  save.stats.streak=holed?(save.stats.streak|0)+1:0;
  if(holed){ach('putt');if(P.D>=11)ach('longputt');if(save.stats.streak>=3)ach('streak');if(perfect)ach('perfect');}
  persist();
  var d=curDisc();
  // scripted flight from the lie to the basket
  var from={x:G.lie.x,y:G.lie.y};G.lastThrowDisc=d;G.strokes++;G.thrown++;G.timeTarget+=0.1;
  G.flight={scripted:true,x:from.x,y:from.y,z:1,vx:wr.f.x*6,vy:wr.f.y*6,bank:0,disc:d.def,phase:'air',t:0,T:0.55+P.D*0.055,from:from,to:end,peak:0.9+Math.min(2.4,P.D*0.14),
    events:events,path:[],maxZ:1,hit:0,result:holed?{type:'holed',x:end.x,y:end.y}:{type:type,x:end.x,y:end.y,ter:Sim.terrainAt(h,end.x,end.y)}};
  G.flightEnd=null;G.restDisc=null;G.phase='flight';aim.visible=false;G.pred=null;G.pinfo=null;G.acc=0;
  G.player.swing=0.001;sfx.whoosh(0.3);updateHUD();
  var mm=Math.min(7,Math.max(0.5,err)),latE=holed?0:ex*mm/(err||1),lonE=holed?0:ey*mm/(err||1);
  puttFx={D:P.D,t:0,T:G.flight.T,lat:latE,lon:lonE,endH:holed?1.0:0.08,peak:0.5+Math.min(1,P.D*0.07),holed:holed,res:P.res,cross:wr.cross,col:d.def.color,rim:d.def.rim,fade:0,tall:puttCv.height>400};
  $('putt-x').hidden=true;G.modal=false;putt=null;
  toast(label+(holed?'':' · '+err.toFixed(1)+' m off'),holed?'good':'info',2.2);
}
function stepScripted(f,dt){
  f.t+=dt;var u=Math.min(1,f.t/f.T),e=u;
  f.x=f.from.x+(f.to.x-f.from.x)*e;f.y=f.from.y+(f.to.y-f.from.y)*e;
  f.z=1+f.peak*4*u*(1-u)*(1-0.35*u)-(u>0.9?(u-0.9)*8:0);if(f.z<0.2)f.z=0.2;
  f.bank=0.1;f.path.push([f.x,f.y,f.z]);if(f.path.length>80)f.path.shift();
  if(u>=1){f.phase='done';f.z=f.result.type==='holed'?1:0;if(f.result.type==='holed'){f.events.push({t:'holed'});}else{f.events.push({t:'land',ter:f.result.ter,x:f.x,y:f.y});}f.result.speed=0;}
}
function puttUpdate(dt){
  if(puttFx){puttFx.t+=dt;if(puttFx.t>=puttFx.T)puttFx.fade+=dt;if(puttFx.fade>1.1||!puttFx.tall&&puttFx.t>0.2){show(puttEl,false);puttFx=null;}}
  if(!putt)return;putt.t+=dt;if(putt.stage===2)putt.fade+=dt;
  if(putt.stage===0&&putt.t>6){putt.t=0;}
}
function puttCancel(){if(!putt||putt.stage>1)return;show(puttEl,false);G.modal=false;putt=null;sfx.ui();}
function puttKey(e){
  if(e.key==='Escape'){puttCancel();e.preventDefault();return true;}
  if(e.key===' '||e.key==='Enter'){puttLock();e.preventDefault();return true;}
  return true;
}
puttEl.addEventListener('pointerdown',function(e){if(e.target.id==='putt-x')return;e.preventDefault();puttLock();});
$('putt-x').addEventListener('click',function(e){e.stopPropagation();puttCancel();});
function drawPutt(){
  if(!putt&&puttFx&&puttFx.tall){var c0=puttCtx,W0=puttCv.width,Hf0=puttCv.height-330,Fx=puttFx;c0.setTransform(1,0,0,1,0,0);c0.clearRect(0,0,W0,puttCv.height);c0.fillStyle='rgba(10,20,40,0)';
    drawPuttFP(c0,W0,puttCv.height,null,Fx);
    if(Fx.fade>0){var a0=Math.min(1,Fx.fade*4);c0.globalAlpha=a0;c0.fillStyle='rgba(10,20,40,.7)';c0.fillRect(0,puttCv.height*0.3,W0,puttCv.height*0.28);c0.fillStyle=Fx.holed?'#4ad68c':'#ff9a4a';c0.font='800 96px "Barlow Condensed", sans-serif';c0.textAlign='center';c0.fillText(Fx.res.label,W0/2,puttCv.height*0.5);c0.globalAlpha=1;}
    return;}
  if(!putt)return;var c=puttCtx,W=puttCv.width,H=puttCv.height,P=putt,off=H-330;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);
  if(off>0){drawPuttFP(c,W,off+20,P,null);c.fillStyle='rgba(10,20,40,.9)';c.fillRect(0,off+20,W,H);}
  c.textBaseline='alphabetic';
  c.fillStyle='#ffc400';c.font='800 40px "Barlow Condensed", sans-serif';c.textAlign='left';c.fillText('PUTT · '+P.D.toFixed(1)+' m',28,44);
  // wind
  var wr=P.wr,cm=wr.cross;c.font='700 24px "Barlow Condensed", sans-serif';c.textAlign='right';
  (function(){var t1='CROSSWIND '+Math.abs(cm).toFixed(1)+' m/s '+(cm>0.2?'→ pushes right':cm<-0.2?'← pushes left':'· calm'),t2=(wr.head>0.3?'TAILWIND ':wr.head<-0.3?'HEADWIND ':'')+(Math.abs(wr.head)>0.3?Math.abs(wr.head).toFixed(1)+' m/s':''),bw=Math.max(c.measureText(t1).width,t2?c.measureText(t2).width:0)+20;
    c.fillStyle='rgba(16,32,58,.82)';c.fillRect(W-28-bw+10,12,bw,t2?56:30);})();
  c.fillStyle='#e6eefb';
  c.fillText('CROSSWIND '+Math.abs(cm).toFixed(1)+' m/s '+(cm>0.2?'→ pushes right':cm<-0.2?'← pushes left':'· calm'),W-28,34);
  c.fillText((wr.head>0.3?'TAILWIND ':wr.head<-0.3?'HEADWIND ':'')+(Math.abs(wr.head)>0.3?Math.abs(wr.head).toFixed(1)+' m/s':''),W-28,60);
  c.save();c.translate(0,off>0?off+0:0);var H0=330;
  var bx0=70,bx1=W-70,bw=bx1-bx0;
  function bar(y,label,active,lock,zoneU,zoneW,pos,endsL,endsR,ticks){
    c.fillStyle=active?'#fff':'#6f84a8';c.font='800 26px "Barlow Condensed", sans-serif';c.textAlign='left';c.fillText(label,bx0,y-14);
    c.fillStyle='rgba(255,255,255,.1)';c.fillRect(bx0,y,bw,40);c.strokeStyle=active?'#fff':'rgba(255,255,255,.3)';c.lineWidth=3;c.strokeRect(bx0,y,bw,40);
    if(ticks){c.strokeStyle='rgba(255,255,255,.22)';c.lineWidth=2;for(var i=1;i<ticks;i++){var tx=bx0+bw*i/ticks;c.beginPath();c.moveTo(tx,y+26);c.lineTo(tx,y+40);c.stroke();}}
    if(zoneU!=null){c.fillStyle='rgba(74,214,140,.72)';c.fillRect(bx0+bw*(zoneU-zoneW),y+3,bw*zoneW*2,34);c.strokeStyle='#baffd8';c.lineWidth=2;c.strokeRect(bx0+bw*(zoneU-zoneW),y+3,bw*zoneW*2,34);}
    c.fillStyle='#8ea2c4';c.font='600 20px "IBM Plex Mono", monospace';c.textAlign='left';c.fillText(endsL,bx0,y+64);c.textAlign='right';c.fillText(endsR,bx1,y+64);
    var u=lock!=null?lock:(active?pos:null);
    if(u!=null){var mx=bx0+bw*u;c.fillStyle=lock!=null?'#ffc400':'#fff';c.fillRect(mx-4,y-6,8,52);c.beginPath();c.moveTo(mx-12,y-6);c.lineTo(mx+12,y-6);c.lineTo(mx,y+8);c.closePath();c.fill();}
  }
  var pro=G.options.mode==='pro';
  var zw=P.tolM/P.span,centerU=0.5-P.drift/P.aimSpan,zaw=P.tolM/P.aimSpan;
  bar(104,'1 · POWER',P.stage===0,P.locks[0],P.uT,zw,puttPos(0,P.t),'SHORT','LONG',Math.round(P.span));
  bar(208,'2 · AIM',P.stage===1,P.locks[1],pro?0.5:centerU,zaw,puttPos(1,P.t),'LEFT','RIGHT',7);
  if(pro){c.fillStyle='#a9b9d4';c.font='600 20px "IBM Plex Mono", monospace';c.textAlign='center';c.fillText('Pro: the zone sits on the line. Aim against the wind yourself.',W/2,H0-14);}
  else if(P.stage<2){c.fillStyle='#fff';c.font='700 26px "Barlow Condensed", sans-serif';c.textAlign='center';c.fillText(P.stage===0?'TAP, CLICK OR SPACE TO LOCK POWER':'LOCK YOUR AIM · THE GREEN ZONE ALREADY HOLDS THE WIND',W/2,H0-12);}
  if(P.stage===2&&P.res){
    var a=Math.min(1,P.fade*4);c.globalAlpha=a;c.fillStyle='rgba(10,20,40,.86)';c.fillRect(0,0,W,H0);
    c.fillStyle=P.res.holed?'#4ad68c':'#ff9a4a';c.font='800 96px "Barlow Condensed", sans-serif';c.textAlign='center';c.fillText(P.res.label,W/2,H0/2+20);
    c.fillStyle='#fff';c.font='700 28px "IBM Plex Mono", monospace';c.fillText(P.res.holed?'streak '+(save.stats.streak|0):P.res.err.toFixed(1)+' m from the pole',W/2,H0/2+66);c.globalAlpha=1;
  }
  c.restore();
}

/* ---------- courses / achievements / settings panels ---------- */
function openPanel(id){show($(id),true);setModal(true);sfx.ui();}
function closePanel(id){show($(id),false);setModal(G.mode==='title'?false:true);sfx.ui();}
function openCourses(){
  var html='';
  allHoles.forEach(function(h,i){
    var b=save.holeBest[h.id],m=b==null?'none':medalOf(b,h.par),locked=i>=9&&!save.grand;
    html+='<li class="dcard'+(locked?' locked':'')+'"><div class="dtop"><div><b>'+h.city+'</b><small>'+h.country+' · par '+h.par+' · '+Math.round(h.length)+' m</small></div></div><p>'+h.tag+'</p>'+
      '<span class="tag-own" style="color:var(--ink)"><i class="medal '+m+'"></i>'+(b==null?'Not played':'Best '+b+' ('+(b-h.par>0?'+'+(b-h.par):b-h.par===0?'E':b-h.par)+')')+'</span>'+
      (locked?Help.checklistHtml(Help.CHK.course(lockChecklistState())):'<button type="button" class="btn small" data-hole="'+i+'">Play this hole</button>')+'</li>';
  });
  $('courses-grid').innerHTML=html;
  $('courses-grid').querySelectorAll('[data-hole]').forEach(function(b){b.addEventListener('click',function(){show($('courses'),false);setModal(false);startTour('single',+b.dataset.hole);});});
  openPanel('courses');
}
function openAch(){
  var html='';
  ACH.forEach(function(a){var got=save.ach[a.id];html+='<li class="dcard'+(got?' hot':' locked')+'"><div class="dtop"><div><b>'+(got?a.name:'???')+'</b><small>'+(got?'Unlocked':'Locked')+'</small></div></div><p>'+a.desc+'</p></li>';});
  $('ach-grid').innerHTML=html;openPanel('ach');
}
function openSettings(){$('set-name').value=save.pname||'You';$('set-fs').textContent=document.fullscreenElement?'On':'Off';$('set-uis').textContent=Math.round((save.uis||1)*100)+'%';$('set-pad').textContent=pad.on?'Connected':'Not detected';$('mvol').value=save.music;$('set-replay').textContent=save.replay?'On':'Off';$('set-ghosts').textContent=save.ghosts!==false?'On':'Off';$('set-advice').textContent=save.advice!==false?'On':'Off';$('vol').value=save.vol;$('set-mute').textContent=save.muted?'Off':'On';$('set-reset').textContent='Reset everything';$('set-note').textContent='';openPanel('settings');}
$('open-courses').addEventListener('click',function(){audio();openCourses();});
$('open-ach').addEventListener('click',function(){audio();openAch();});
$('open-set').addEventListener('click',function(){audio();openSettings();});
$('courses-close').addEventListener('click',function(){closePanel('courses');});
$('ach-close').addEventListener('click',function(){closePanel('ach');});
$('set-close').addEventListener('click',function(){closePanel('settings');});
$('vol').addEventListener('input',function(){save.vol=parseFloat(this.value);if(master)master.gain.value=save.muted?0:save.vol;persist();});
$('mvol').addEventListener('input',function(){save.music=parseFloat(this.value);persist();});
$('mvol').addEventListener('change',function(){sfx.coin();});
$('vol').addEventListener('change',function(){sfx.coin();});
$('set-ghosts').addEventListener('click',function(){toggleGhosts();});
$('set-advice').addEventListener('click',function(){save.advice=save.advice===false;persist();this.textContent=save.advice?'On':'Off';adviceUpdate();});
$('advice-btn').addEventListener('click',function(){audio();adviceTap();});
$('windcell').addEventListener('mouseenter',function(){if(!G.hole||G.mode!=='play')return;var r=this.getBoundingClientRect();showCard(Help.windCard(G.hole,G.clock,G.phase==='aim'?aim.heading:null),r.left,r.bottom-8);});
$('windcell').addEventListener('mouseleave',hideTip);
$('windcell').addEventListener('click',function(){if(!G.hole||G.mode!=='play')return;var r=this.getBoundingClientRect();showCard(Help.windCard(G.hole,G.clock,G.phase==='aim'?aim.heading:null),r.left,r.bottom-8,false,4);});
$('go-howto').addEventListener('click',function(){audio();openPanel('howto');});
$('pause-howto').addEventListener('click',function(){openPanel('howto');});
$('howto-close').addEventListener('click',function(){closePanel('howto');});
function howtoTut(n){show($('howto'),false);show($('settings'),false);if(G.mode==='play'){G.paused=false;show($('pause'),false);}setModal(false);startTutorial(n);}
$('howto-tut').addEventListener('click',function(){howtoTut(0);});$('howto-tut2').addEventListener('click',function(){howtoTut(1);});
$('i-tut').addEventListener('click',function(){show($('intro'),false);setModal(false);startTutorial(0);});
$('set-replay').addEventListener('click',function(){save.replay=!save.replay;persist();this.textContent=save.replay?'On':'Off';if(!save.replay)endReplay();});
$('set-mute').addEventListener('click',function(){toggleMute();this.textContent=save.muted?'Off':'On';});
var resetArm=0;
$('set-reset').addEventListener('click',function(){
  if(!resetArm){resetArm=1;this.textContent='Tap again to erase';$('set-note').textContent='This clears coins, discs, medals and achievements.';setTimeout(function(){resetArm=0;},4000);return;}
  save.coins=0;save.owned=['pebble','compass','wayfarer'];save.best=null;save.tours=0;save.scope=0;save.holeBest={};save.ach={};save.stats={aces:0,coins:0,holes:0,lost:0};save.grand=false;save.skill={};save.xp=0;save.up={};save.spares=[];save.daily={};save.replay=true;save.ghosts=true;save.advice=true;save.music=0.6;save.uis=1;save.tut=0;save.board={};save.pname='You';save.custom=[];save.career={un:0,best:{},titles:0};applyUis();persist();resetArm=0;this.textContent='Reset everything';$('set-note').textContent='Progress erased.';renderShopCoins();$('ach-n').textContent=0;$('go-grand').disabled=true;
});
$('go-grand').addEventListener('click',function(){startTour('grand');});
$('go-daily').addEventListener('click',function(){startTour('daily');});
$('go-random').addEventListener('click',function(){startTour('random');});
document.querySelectorAll('[data-speed]').forEach(function(b){b.addEventListener('click',function(){G.options.speed=parseInt(b.dataset.speed,10);document.querySelectorAll('[data-speed]').forEach(function(x){x.setAttribute('aria-pressed',x===b);x.classList.toggle('on',x===b);});sfx.ui();});});
document.querySelectorAll('[data-wind]').forEach(function(b){b.addEventListener('click',function(){G.options.wind=parseFloat(b.dataset.wind);document.querySelectorAll('[data-wind]').forEach(function(x){x.setAttribute('aria-pressed',x===b);x.classList.toggle('on',x===b);});sfx.ui();});});


/* ---------- shop ---------- */
var shopFrom=null;
function renderShopCoins(){var n=save.coins+G.coinsRun;var els=document.querySelectorAll('.coins-n');for(var i=0;i<els.length;i++)els[i].textContent=n;}
function openShop(from){
  shopFrom=from;show($('shop'),true);setModal(true);
  var coins=save.coins+(G.mode==='play'?G.coinsRun:0);
  var html='';
  DISC.forEach(function(d){
    var own=save.owned.indexOf(d.id)>=0,afford=coins>=d.price;
    var bar=function(v){return '<span class="bar"><i style="width:'+Math.round(clamp(v,0.04,1)*100)+'%"></i></span>';};
    html+='<li class="dcard'+(own?' own':'')+'"><div class="dtop"><i class="dsc big" style="--c:'+d.color+';--r:'+d.rim+'"></i><div><b>'+d.name+'</b><small>'+d.cls+'</small></div></div><p>'+d.blurb+'</p>'+
     '<dl><dt>Speed</dt><dd>'+bar(d.vmax/38)+'</dd><dt>Glide</dt><dd>'+bar(d.glide/1.15)+'</dd><dt>Turn</dt><dd>'+bar(d.turn/0.5)+'</dd><dt>Fade</dt><dd>'+bar(d.fade/1.4)+'</dd></dl>'+
     (own?'<span class="tag-own">In your bag</span> <button type="button" class="btn small" data-spare="'+d.id+'"'+((coins>=spareCost(d)&&spareCount()<3)?'':' disabled')+'>Used spare · '+spareCost(d)+'</button>':'<button type="button" class="btn small" data-buy="'+d.id+'"'+(afford?'':' disabled')+'>Buy · '+d.price+'</button>'+(afford?'':Help.checklistHtml(Help.CHK.disc(d,lockChecklistState()))))+'</li>';
  });
  var upHtml='';UPG.forEach(function(u){var lv=upLv(u.id),mx=lv>=u.max,nx=u.price[Math.min(u.max-1,lv)],need=u.lvl[Math.min(u.max-1,lv)],locked=!mx&&curLevel()<need;
    upHtml+='<li class="dcard gear'+(mx?' own':'')+(locked?' locked':'')+'"><div class="dtop"><i class="dsc big" style="--c:#4ad68c;--r:#0f1d36"></i><div><b>'+u.name+'</b><small>Upgrade · level '+lv+' of '+u.max+'</small></div></div><p>'+u.desc+'</p>'+(mx?'<span class="tag-own">Fully upgraded</span>':'<button type="button" class="btn small" data-up="'+u.id+'"'+((coins>=nx&&!locked)?'':' disabled')+'>'+(locked?'Needs level '+need:'Upgrade · '+nx)+'</button>'+((locked||coins<nx)?Help.checklistHtml(Help.CHK.upgrade(u,lv,lockChecklistState())):''))+'</li>';});
  var sl=save.scope|0,maxed=sl>=3,nxt=SCOPE_PRICE[Math.min(3,sl+1)];
  html='<li class="dcard gear'+(maxed?' own':'')+'"><div class="dtop"><i class="dsc big" style="--c:#ffc400;--r:#0f1d36"></i><div><b>Flight Scope</b><small>Gear · level '+sl+' of 3</small></div></div><p>Your flight preview shows '+Math.round(SCOPE[sl]*100)+'% of the throw'+(sl<3?'. Upgrade to see '+Math.round(SCOPE[sl+1]*100)+'%'+(sl+1>=3?', plus the landing mark and carry distance.':'.'):', the landing mark and the carry distance.')+'</p>'+
    (maxed?'<span class="tag-own">Fully upgraded</span>':'<button type="button" class="btn small" data-scope="1"'+(coins>=nxt?'':' disabled')+'>Upgrade · '+nxt+'</button>')+'</li>'+upHtml+html;
  $('shop-grid').innerHTML=html;
  var sb=$('shop-grid').querySelector('[data-scope]');if(sb)sb.addEventListener('click',function(){buyScope();});
  $('shop-grid').querySelectorAll('[data-up]').forEach(function(b){b.addEventListener('click',function(){buyUp(b.dataset.up);});});
  $('shop-grid').querySelectorAll('[data-spare]').forEach(function(b){b.addEventListener('click',function(){buySpare(b.dataset.spare);});});
  $('shop-grid').querySelectorAll('[data-buy]').forEach(function(b){b.addEventListener('click',function(){buy(b.dataset.buy);});});
  renderShopCoins();
}
function payCoins(n){var total=save.coins+(G.mode==='play'?G.coinsRun:0);if(total<n)return false;var fromRun=Math.min(G.mode==='play'?G.coinsRun:0,n);G.coinsRun-=fromRun;save.coins-=(n-fromRun);return true;}
function buyUp(id){var u=UPG.filter(function(x){return x.id===id;})[0];if(!u)return;var lv=upLv(id);if(lv>=u.max||curLevel()<u.lvl[lv])return;if(!payCoins(u.price[lv]))return;
  save.up[id]=lv+1;persist();sfx.coin();aim.dirty=true;updateHUD();openShop(shopFrom);toast(u.name+' upgraded to level '+(lv+1)+'.','good',2.2);}
function buySpare(id){var d=Sim.DISC_BY_ID[id];if(!d||spareCount()>=3)return;if(!payCoins(spareCost(d)))return;addSpare(id,0.45+Math.random()*0.2);
  var keepLost=G.bag.filter(function(b){return b.lost&&!b.spare;}).map(function(b){return b.def.id;});buildBag();G.bag.forEach(function(b){if(!b.spare&&keepLost.indexOf(b.def.id)>=0)b.lost=true;});renderBag();updateHUD();sfx.coin();openShop(shopFrom);toast('A well-used '+d.name+'. Perfect for risky shots.','good',2.4);}
function buyScope(){
  var sl=save.scope|0;if(sl>=3)return;var price=SCOPE_PRICE[sl+1],total=save.coins+(G.mode==='play'?G.coinsRun:0);if(total<price)return;
  var fromRun=Math.min(G.mode==='play'?G.coinsRun:0,price);G.coinsRun-=fromRun;save.coins-=(price-fromRun);
  save.scope=sl+1;persist();sfx.coin();if(save.scope>=3)ach('scope');aim.dirty=true;updateHUD();openShop(shopFrom);toast('Flight Scope upgraded.','good',2);
}
function buy(id){
  var d=Sim.DISC_BY_ID[id];if(!d)return;
  var total=save.coins+(G.mode==='play'?G.coinsRun:0);if(total<d.price||save.owned.indexOf(id)>=0)return;
  var pay=d.price,fromRun=Math.min(G.mode==='play'?G.coinsRun:0,pay);G.coinsRun-=fromRun;save.coins-=(pay-fromRun);
  save.owned.push(id);persist();sfx.coin();if(save.owned.length>=Sim.DISCS.length)ach('bag');
  var keepLost=G.bag.filter(function(b){return b.lost;}).map(function(b){return b.def.id;});
  buildBag();G.bag.forEach(function(b){if(keepLost.indexOf(b.def.id)>=0)b.lost=true;});
  renderBag();updateHUD();openShop(shopFrom);toast(d.name+' is in your bag.','good',2);
}
$('shop-close').addEventListener('click',function(){show($('shop'),false);sfx.ui();setModal(shopFrom==='result'&&!$('result').hidden||(G.mode==='title'?false:!$('intro').hidden||!$('final').hidden));});
$('open-shop').addEventListener('click',function(){audio();sfx.ui();openShop('title');});
$('r-shop').addEventListener('click',function(){audio();sfx.ui();openShop('result');});

/* ---------- update / loop ---------- */
function update(dt){
  G.ghosts=ghostList();
  advT-=dt;if(advT<=0){advT=1.2;adviceUpdate();}else if(G.phase!=='aim'&&!$('advice').hidden)adviceUpdate();
  replayUpdate(dt);if(G.shake>0)G.shake=Math.max(0,G.shake-dt*2.2);
  (function(){var Lq=R.light(G.time),on=Lq.D>0.55&&G.mode==='play';G.flash=(on&&(G.phase==='aim'||G.phase==='windup'))?{a:aim.heading,len:46,hw:0.27}:null;G.flashAfter=on;})();
  applyHeld(dt);puttUpdate(dt);
  if(G.options.speed&&G.mode==='play'&&{aim:1,windup:1,flight:1,trek:1,walk:1,search:1,penalty:1}[G.phase])G.speedT=(G.speedT||0)+dt;
  G.tm+=dt;G.clock+=dt;
  // timers
  for(var i=G.timers.length-1;i>=0;i--){var tm=G.timers[i];tm.t-=dt;if(tm.t<=0){G.timers.splice(i,1);tm.fn();}}
  if(toastT>0){toastT-=dt;if(toastT<=0)toastEl.classList.remove('show');}
  // clock
  if(G.time<G.timeTarget){var rate=(G.mode==='travel')?0.6:0.5;G.time=Math.min(G.timeTarget,G.time+rate*dt);}
  // effects
  for(var j=G.effects.length-1;j>=0;j--){var e=G.effects[j];e.t+=dt;if(e.t>=e.life)G.effects.splice(j,1);}
  // particles
  if(G.hole&&G.mode==='play')R.updateParticles(G.particles,G.hole,V,dt,Sim.windAt(G.hole,G.clock,1),G.tm);
  if(G.mode!=='play')return;
  var h=G.hole,pl=G.player;
  switch(G.phase){
    case 'intro':G.introT+=dt;break;
    case 'aim':
      updatePred();
      if(drag){var p0=G.lie;G.player.face=aim.heading;}
      break;
    case 'windup':
      G.windT+=dt;pl.swing=clamp(G.windT/0.28,0,1);
      if(G.windT>=0.18){release();}
      break;
    case 'flight':{
      var f=G.flight;if(!f){break;}
      if(f.scripted){stepScripted(f,dt);handleEvents(f);pl.swing=Math.max(0,pl.swing-dt*2);if(f.phase==='done'){resolveFlight();}break;}
      G.acc+=dt;var n=0;
      while(G.acc>=1/120&&n<40&&f.phase!=='done'){ctrlSteer(f,1/120);Sim.step(f,h,1/120,G.clock);G.acc-=1/120;n++;
        // coins & strays
        for(var c=0;c<h.coins.length;c++){var co=h.coins[c];if(!co.taken&&Math.abs(co.x-f.x)<2.6&&Math.abs(co.y-f.y)<2.6&&Math.abs(co.z-f.z)<3.8){co.taken=true;G.coinsRun+=4;sfx.coin();fx('coin',co.x,co.y,{z:co.z,life:.7});save.stats.coins+=4;if(save.stats.coins+0>=400)ach('coins');updateHUD();}}
        if(f.z<2.5)for(var s=0;s<h.strays.length;s++){var sy=h.strays[s];if(!sy.taken&&Math.hypot(sy.x-f.x,sy.y-f.y)<2.2)pickStray(sy);}
      }
      handleEvents(f);
      pl.swing=Math.max(0,pl.swing-dt*2);
      if(f.phase==='done'){resolveFlight();}
      break;}
    case 'search':
      G.search.t+=dt;if(G.search.t>=G.search.dur)finishSearch();
      break;
    case 'trek':trekUpdate(dt);break;
    case 'walk':{
      var w=G.walk;w.t+=dt;var u=clamp(w.t/w.dur,0,1),e2=u*u*(3-2*u);
      pl.x=lerp(w.from.x,w.to.x,e2);pl.y=lerp(w.from.y,w.to.y,e2);
      var dx=w.to.x-w.from.x,dy=w.to.y-w.from.y;if(Math.hypot(dx,dy)>0.5)pl.face=Math.atan2(dy,dx);
      if(u>=1){G.lie={x:w.to.x,y:w.to.y,ter:w.to.ter,mod:w.to.mod};G.walk=null;startAim();}
      break;}
  }
}



/* ---------- caddie ---------- */
/* ---------- the game explains itself: 💡 advice line, hover/tap cards, checklists, coin and XP flows ---------- */
var Help=WD.Help,advT=0,advList=[];
function floater(text,cls){
  var a=$('coincell'),fl=$('flows');if(!a||!fl||a.offsetParent===null)return;var r=a.getBoundingClientRect(),e=document.createElement('div');
  e.className='flow'+(cls?' '+cls:'');e.textContent=text;e.style.left=Math.max(8,Math.min(innerWidth-120,r.left))+'px';e.style.top=(r.bottom+4+(cls==='xp'?22:0))+'px';fl.appendChild(e);
  a.classList.remove('pulse');void a.offsetWidth;a.classList.add('pulse');setTimeout(function(){if(e.parentNode)e.parentNode.removeChild(e);},1700);
}
var lastCoins=null;
function coinFlow(){var n=save.coins+G.coinsRun;if(lastCoins!=null&&n!==lastCoins&&G.mode==='play'&&!G.hot)floater((n>lastCoins?'+':'')+(n-lastCoins)+' coins',n<lastCoins?'neg':'');lastCoins=n;}
function adviceCtx(){
  return {h:G.hole,lie:G.lie,wind:Sim.windAt(G.hole,G.clock,1),bag:G.bag.map(function(b){return b.def;}),avail:G.bag.filter(function(b){return !b.lost;}).map(function(b){return b.def;}),
    putter:putterIdx()>=0,caddie:(upLv('cad')>=1&&cad.res)?cad.res:null,strokes:G.strokes,puttRange:16,last:G.lastOut||null};
}
function adviceUpdate(){
  var el=$('advice');if(!el)return;
  var on=save.advice!==false&&G.mode==='play'&&G.phase==='aim'&&!G.modal&&!TUT.on&&!!G.hole&&!!G.lie&&!drag&&!putt;
  if(!on){el.hidden=true;return;}
  try{advList=Help.advice(adviceCtx());}catch(e){console.error(e);advList=[];}
  if(!advList.length){el.hidden=true;return;}
  var a=advList[0],more=a.k==='putt'?'Putt':a.caddie&&upLv('cad')>=3?'Set it up':advList.length>1?'More':'';
  $('advice-t').innerHTML=a.text.replace(/&/g,'&amp;').replace(/</g,'&lt;')+(more?'<em>'+more+' ›</em>':'');
  var hintOn=$('hint').classList.contains('show');if(hintOn&&V.h<430){el.hidden=true;return;}
  el.style.bottom=hintOn?($('hint').offsetHeight+22)+'px':'';el.hidden=false;
}
function adviceTap(){
  var a=advList[0];if(!a)return;sfx.ui();
  if(a.k==='putt'&&canPutt()){startPutt();return;}
  if(a.caddie&&upLv('cad')>=3){cadApply();return;}
  var lines=advList.map(function(x){return x.text;}),cr=cad.res;
  if(cr&&!cr.putt&&upLv('cad')>=2)lines.push('Caddie: '+(cr.hand>0?'backhand':'forehand')+', '+(cr.bank>0.12?'hyzer':cr.bank<-0.12?'anhyzer':'flat')+', loft '+Math.round(cr.loft*100)+'%, power '+Math.round(cr.pw*100)+'%; should leave about '+Math.round(cr.left)+' m.');
  var r=$('advice').getBoundingClientRect();showCard({title:'💡 What to try',lines:lines},r.left,r.top-10,true,6);
}
var tipTimer=0,tipHide=0;
function showCard(card,x,y,above,secs){
  var el=$('tipcard');el.innerHTML='<b>'+card.title+'</b>'+card.lines.map(function(l){return '<p>'+l+'</p>';}).join('');el.hidden=false;
  var w=el.offsetWidth,h=el.offsetHeight,X=Math.min(innerWidth-w-8,x+14),Y=above?y-h:y+16;if(Y+h>innerHeight-8)Y=y-h-12;
  el.style.left=Math.max(8,X)+'px';el.style.top=Math.max(8,Y)+'px';clearTimeout(tipHide);if(secs)tipHide=setTimeout(hideTip,secs*1000);
}
function hideTip(){var el=$('tipcard');if(el)el.hidden=true;clearTimeout(tipTimer);}
function worldAt(sx,sy){return {x:G.cam.x+(sx-V.w/2)/G.cam.sc,y:G.cam.y+(sy-V.h/2)/G.cam.sc};}
function cardAtScreen(cx,cy){var r=cv.getBoundingClientRect(),w=worldAt(cx-r.left,cy-r.top);return Help.spotCard(G.hole,w.x,w.y,G.clock);}
cv.addEventListener('pointermove',function(e){
  if(e.pointerType!=='mouse'||drag||G.mode!=='play'||G.modal||!G.hole)return;
  hideTip();var cx=e.clientX,cy=e.clientY;tipTimer=setTimeout(function(){if(drag||G.modal||G.mode!=='play')return;showCard(cardAtScreen(cx,cy),cx,cy);},320);
});
cv.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse')hideTip();});cv.addEventListener('pointerdown',function(){hideTip();});
function lockChecklistState(){return {grand:save.grand,level:curLevel(),coins:save.coins+(G.mode==='play'?G.coinsRun:0),un:save.career.un};}

var cad={res:null,stamp:0,ms:0};
function caddieSolve(){
  var h=G.hole,L=G.lie;if(!h||!L)return null;
  var B=h.basket,dB=dist(L,B);
  if(dB<=16&&putterIdx()>=0)return {putt:true,d:dB};
  var base=Math.atan2(B.y-L.y,B.x-L.x),clk=G.clock+0.18,ws=windScaleForPrediction();
  function wrap(a){while(a>PI)a-=TAU;while(a<-PI)a+=TAU;return a;}
  function run(i,hand,bank,loft,pw,hd){var e=G.bag[i];return Sim.predict({disc:wornDef(e),power:pw,heading:hd,bank:bank,loft:loft,hand:hand,x:L.x,y:L.y,lie:slopeLie(L.mod,hd)},h,clk,ws);}
  function score(p,i,hand){
    var e=p.end,s=dist(e,B),ter=Sim.terrainAt(h,e.x,e.y),t=p.type;
    if(t==='water'||t==='lava'||t==='void'||ter==='water'||ter==='lava')s+=70;
    else if(t==='oob'||ter==='oob')s+=90;
    else if(t==='rough'||ter==='rough'||ter==='mud'||ter==='sand'||ter==='snow')s+=5;
    if(p.hit)s+=18;
    return s+(1-skillOf(G.bag[i].def.id,hand))*10;
  }
  function fix(i,hand,bank,loft,pw,hd){
    var p=run(i,hand,bank,loft,pw,hd),dx=p.end.x-L.x,dy=p.end.y-L.y;
    if(Math.hypot(dx,dy)>2){var d2=clamp(hd+wrap(base-Math.atan2(dy,dx)),base-0.7,base+0.7);if(Math.abs(d2-hd)>0.01){hd=d2;p=run(i,hand,bank,loft,pw,hd);}}
    return {i:i,hand:hand,bank:bank,loft:loft,pw:pw,hd:hd,p:p,s:score(p,i,hand)};
  }
  var cands=[],t0=performance.now();
  for(var i=0;i<G.bag.length;i++){if(G.bag[i].lost)continue;
    var hands=[1,-1],banks=[-0.5,-0.2,0,0.25,0.55],lofts=[0.3,0.6],pws=[0.5,0.75,1];
    if(G.bag[i].def.cls==='Putter'&&dB>45)continue;
    hands.forEach(function(hand){banks.forEach(function(bk){lofts.forEach(function(lf){pws.forEach(function(pw){cands.push(fix(i,hand,bk,lf,pw,base));});});});});
  }
  if(!cands.length)return null;
  cands.sort(function(a,b){return a.s-b.s;});
  var top=cands.slice(0,6),best=null;
  top.forEach(function(c){
    [-0.1,0,0.1].forEach(function(dp){
      var pw=clamp(c.pw+dp,0.2,1),r=dp?fix(c.i,c.hand,c.bank,c.loft,pw,c.hd):c;
      var sl=score(run(r.i,r.hand,r.bank,r.loft,r.pw,r.hd-0.06),r.i,r.hand),sr=score(run(r.i,r.hand,r.bank,r.loft,r.pw,r.hd+0.06),r.i,r.hand);
      var fin=0.5*r.s+0.25*(sl+sr);
      if(!best||fin<best.fin){best=r;best.fin=fin;}
    });
  });
  cad.ms=Math.round(performance.now()-t0);
  var off=wrap(best.hd-base);
  return {i:best.i,hand:best.hand,bank:best.bank,loft:best.loft,pw:best.pw,hd:best.hd,off:off,left:dist(best.p.end,B),type:best.p.type,putt:false,d:dB};
}
function cadRequest(){
  cad.res=null;var st=++cad.stamp;cadRender();
  if(upLv('cad')<1||TUT.on)return;
  setTimeout(function(){if(st!==cad.stamp||G.phase!=='aim')return;try{cad.res=caddieSolve();}catch(e){console.error(e);cad.res=null;}cadRender();},60);
}
function cadApply(){
  var r=cad.res;if(!r||r.putt||upLv('cad')<3||G.phase!=='aim'||G.modal)return;
  G.sel=r.i;setHand(r.hand);setBank(r.bank);setLoft(r.loft);aim.heading=r.hd;aim.power=r.pw;aim.visible=true;aim.dirty=true;
  renderBag();updateReadout();sfx.ui();toast('Caddie set the throw. Check the dotted line, then throw.','info',2.4);
}
function cadRender(){
  var el=$('caddie'),lv=upLv('cad'),r=cad.res;
  if(!el)return;
  if(lv<1||!r||G.phase!=='aim'||G.modal||TUT.on){el.hidden=true;return;}
  var h='<div class="cad-n">Caddie · level '+lv+'</div>';
  if(r.putt){h+='<p><b>Putt it.</b> You are '+Math.round(r.d)+' m out. Read the crosswind and lock the power first.</p>';}
  else{
    var d=G.bag[r.i].def,deg=Math.round(Math.abs(r.off)*180/PI),side=r.off<0?'left':'right';
    h+='<p><b>'+d.name+'</b> '+(d.cls?'<small>'+d.cls+'</small>':'')+'</p>';
    h+='<p>'+(deg<2?'Aim straight at the basket.':'Aim about <b>'+deg+'° '+side+'</b> of the basket.')+'</p>';
    if(lv>=2){
      var ang=r.bank>0.12?'hyzer':r.bank<-0.12?'anhyzer':'flat';
      h+='<p class="cad-s">'+(r.hand>0?'Backhand':'Forehand')+' · '+ang+' · loft '+Math.round(r.loft*100)+'% · power '+Math.round(r.pw*100)+'%</p>';
      h+='<p class="cad-s">'+(r.type==='water'||r.type==='oob'||r.type==='void'||r.type==='lava'?'Every line is risky here. Play it safe.':'Should leave you about '+Math.round(r.left)+' m from the basket.')+'</p>';
    }
    var w=windRel(),notes=[];
    if(Math.abs(w.cross)>1.2)notes.push('crosswind '+(w.cross>0?'pushes right':'pushes left'));
    if(w.head>1.5)notes.push('tailwind helps');else if(w.head<-1.5)notes.push('headwind, expect it short');
    var sn=slopeNote().replace(/^ · /,'');if(sn)notes.push(sn);
    if(notes.length)h+='<p class="cad-s">'+notes.join(' · ')+'</p>';
    if(lv>=3)h+='<div class="cad-b"><button type="button" class="btn small" id="cad-apply">Set it up (C)</button></div>';
  }
  el.innerHTML=h;el.hidden=false;adviceUpdate();
  var ab=$('cad-apply');if(ab)ab.addEventListener('click',function(){audio();cadApply();});
}



/* ---------- rival bots: they really play the hole ---------- */
function botPlay(h,rv,clock,R){return WD.Bots.playHole(h,rv,clock,R||Math.random);}
function botHole(i,rv,hh){
  if(rv.diffs[i]!=null)return;
  var res=botPlay(hh,rv,G.clock+0.3);
  rv.strokes[i]=res.strokes;rv.diffs[i]=res.strokes-hh.par;if(rv.logs)rv.logs[i]=res.log;
}
function careerBots(i){
  var C=G.career;if(!C)return;var hh=holes[i],list=C.field.slice(),tk=G.holeIdx;
  (function next(){
    var rv=list.shift();if(!rv||!G.career||G.career!==C||G.holeIdx!==i)return;
    try{botHole(i,rv,hh);}catch(e){console.error(e);rv.strokes[i]=hh.par+1;rv.diffs[i]=1;}
    setTimeout(next,20);
  })();
}
function careerEnsure(upto){
  var C=G.career;if(!C)return;
  for(var i=0;i<upto;i++)C.field.forEach(function(rv){if(rv.diffs[i]==null){try{botHole(i,rv,holes[i]);}catch(e){rv.strokes[i]=holes[i].par+1;rv.diffs[i]=1;}}});
}

/* ---------- pause, save and come back (Game Shelf contract rule 8): a tour saves at the start of every hole and
   after it; Continue starts that hole again from the tee. Uses the shelf's save.js (GameSave) when it is loaded,
   otherwise its own key. Hot-seat rounds and custom holes are not saved. ---------- */
var TOUR_KEY=SAVE_KEY.replace(/save\.v1$|\.v1$/,'')+(SHELF_PREFIX?'tour':'.tour');
var TOUR_NAMES={world:'World Tour',grand:'Grand Tour',daily:'Daily Course',random:'Random Course',single:'Practice hole',career:'Career'};
function tourSavable(){return G.mode!=='title'&&!G.hot&&!TUT.on&&TOUR_NAMES[G.tourId]&&holes.length>0;}
function tourSnapshot(next){
  var C=G.career;
  return {v:1,tourId:G.tourId,seed:G.seed||0,ids:holes.map(function(h){return h.gen?null:h.id;}),idx:next,scores:G.scores.slice(0,next),coinsRun:G.coinsRun,thrown:G.thrown,time:G.time,
    lost:G.bag.filter(function(b){return b.lost&&!b.spare;}).map(function(b){return b.def.id;}),options:G.options,
    career:C?{ti:C.ti,fee:C.fee,field:C.field.map(function(f){return {name:f.name,skill:f.skill,pro:f.pro,col:f.col,extra:f.extra,diffs:f.diffs.slice(0,next),strokes:f.strokes.slice(0,next)};})}:null};
}
function tourSave(next){
  if(!tourSavable())return;var p=tourSnapshot(next),info={label:(G.career?G.career.ev.name:TOUR_NAMES[G.tourId])+' · hole '+(Math.min(next,holes.length-1)+1)+' of '+holes.length,detail:(function(){var t=0;p.scores.forEach(function(x){t+=x.diff;});return (t>0?'+':'')+(t===0?'E':t)+' so far';})()};
  try{if(window.GameSave)GameSave.saveLocal(p,info);else localStorage.setItem(TOUR_KEY,JSON.stringify({payload:p,info:info,at:Date.now()}));}catch(e){}
}
function tourLoad(){try{if(window.GameSave){var g=GameSave.loadLocal();return g&&g.payload&&g.payload.tourId?g:null;}var s=JSON.parse(localStorage.getItem(TOUR_KEY)||'null');return s&&s.payload?s:null;}catch(e){return null;}}
function tourClear(){try{if(window.GameSave)GameSave.clearLocal();else localStorage.removeItem(TOUR_KEY);}catch(e){}renderContinue();}
function tourResume(sv){
  var p=sv.payload;if(!p||p.idx>=p.ids.length&&p.tourId!=='daily'&&p.tourId!=='random')return;
  G.options=Object.assign(G.options,p.options||{});
  if(p.tourId==='career'){var ev=CAREER[p.career.ti];startTour('career',p.career.ti);G.career.field=p.career.field.map(function(f){return {name:f.name,skill:f.skill,pro:f.pro||0,col:f.col,extra:f.extra||[],diffs:f.diffs.slice(),strokes:f.strokes.slice(),logs:[],busy:{}};});}
  else if(p.tourId==='single'){var si=-1;allHoles.forEach(function(h,i){if(h.id===p.ids[0])si=i;});startTour('single',Math.max(0,si));}
  else if(p.tourId==='daily'||p.tourId==='random'){startTour(p.tourId);if(p.tourId==='random'){G.seed=p.seed;holes.length=0;Data.gen(G.seed,3).forEach(function(h){holes.push(h);});}}
  else startTour(p.tourId);
  G.scores=p.scores.slice();G.coinsRun=p.coinsRun|0;G.thrown=p.thrown|0;G.time=G.timeTarget=p.time;
  G.bag.forEach(function(b){if(!b.spare&&p.lost.indexOf(b.def.id)>=0)b.lost=true;});renderBag();
  G.holeIdx=Math.min(p.idx,holes.length-1);travelTo(G.holeIdx);updateHUD();toast('Welcome back: hole '+(G.holeIdx+1)+' of '+holes.length+'.','good',2.4);
}
var contUi=null;
function renderContinue(){
  var host=document.querySelector('#title .title-wrap');if(!host)return;
  if(window.GameSave&&GameSave.mountContinue){if(!contUi)contUi=GameSave.mountContinue(host,{local:function(sv){tourResume(sv);},room:function(){}});else contUi.render();return;}
  var b=$('go-cont'),sv=tourLoad();
  if(!b){b=document.createElement('button');b.id='go-cont';b.type='button';b.className='btn big';var row=document.querySelector('#title .row.play');if(row)row.insertBefore(b,row.firstChild);b.addEventListener('click',function(){var s2=tourLoad();if(s2)tourResume(s2);});}
  b.hidden=!sv;if(sv)b.textContent='Continue · '+sv.info.label;
}
// the shelf's turn alerts: Wanderdisc has no online rooms, so nobody is ever waited on
if(window.GameSave)GameSave.whoMoves=function(){return [];};
// results for the shelf's score pad (career events and hot-seat rounds)
function reportResult(mode,rows,meIdx){
  var cid='';try{cid=localStorage.getItem('arcade:cid')||'';}catch(e){}
  var detail={type:'arcade:result',v:1,game:'wanderdisc',matchId:'local-'+(G.seed||Date.now()),mode:mode,rounds:holes.length,
    players:rows.map(function(r,i){return {name:r.name,cid:r.me||mode==='pass'?cid:'',bot:mode==='bots'&&!r.me,local:mode==='pass'||!!r.me,place:r.place,won:r.place===1,score:r.t};})};
  try{if(window.parent&&window.parent!==window)window.parent.postMessage(detail,'*');}catch(e){}
  try{window.dispatchEvent(new CustomEvent('arcade:result',{detail:detail}));}catch(e){}
}
// a plain way back to the shelf
(function(){if(location.pathname.indexOf('/games/')<0)return;var w=document.querySelector('#title .title-wrap');if(!w)return;var a=document.createElement('a');a.href='../../index.html';a.textContent='← Back to the Game Shelf';a.className='shelf-back';w.appendChild(a);})();

/* ---------- rival ghosts: in Career, the rivals' throws on this hole as faint trails and ghost discs ---------- */
function ghostsOn(){return !!(G.career&&save.ghosts!==false&&G.mode==='play');}
function ghostList(){
  if(!ghostsOn())return null;var i=G.holeIdx,out=[];
  G.career.field.forEach(function(f){var lg=f.logs&&f.logs[i];if(lg&&lg.length)out.push({name:f.name.split(' ')[0],col:f.col,log:lg,strokes:f.strokes[i],par:G.hole.par});});
  return out.length?out:null;
}
function toggleGhosts(){save.ghosts=save.ghosts===false;persist();var b=$('set-ghosts');if(b)b.textContent=save.ghosts?'On':'Off';toast(save.ghosts?'Rival ghosts on: their throws on this hole show as faint trails.':'Rival ghosts off.','info',2.2);}

/* ---------- career ---------- */
var CAREER=WD.Bots.CAREER;
var RIVALS=['Mika Tanaka','Ola Berg','Sofia Reyes','Jonas Weiss','Amara Okafor','Liam Ng','Priya Raman','Dale Harker','Ines Duarte','Tomas Novak','Yara Haddad','Felix Moreau'];
function holeById(id){for(var i=0;i<allHoles.length;i++)if(allHoles[i].id===id)return allHoles[i];return null;}
function careerSetup(ev,ti){
  var seed=(Date.now()%100000)+ti*7919;
  return {ti:ti,ev:ev,field:WD.Bots.careerField(ev,seed,RIVALS),fee:ev.fee};
}
function careerStandings(upto){
  var C=G.career;if(!C)return [];careerEnsure(Math.min(upto,holes.length));
  var me=0;for(var i=0;i<upto&&i<G.scores.length;i++)me+=G.scores[i].diff;
  var rows=C.field.map(function(f){var t=0;for(var i=0;i<upto;i++)t+=f.diffs[i]||0;return {name:f.name,t:t,me:false,h:f.strokes[upto-1]};});
  rows.push({name:save.pname||'You',t:me,me:true,h:G.scores[upto-1]?G.scores[upto-1].strokes:null});
  rows.sort(function(a,b){return (a.t-b.t)||(a.me?-1:b.me?1:0);});
  rows.forEach(function(r,i){r.place=i+1;});
  return rows;
}
function fmtD(n){return n>0?'+'+n:n===0?'E':String(n);}
function standHtml(rows){
  var h='';rows.forEach(function(r){h+='<li'+(r.me?' class="me"':'')+'><span class="pl">'+r.place+'</span><span class="nm">'+r.name+'</span><em>'+(r.h!=null?r.h:'')+'</em><b>'+fmtD(r.t)+'</b></li>';});return h;
}
function careerPlace(){var rows=careerStandings(holes.length);for(var i=0;i<rows.length;i++)if(rows[i].me)return i+1;return rows.length;}
function ordinal(n){return n+(n===1?'st':n===2?'nd':n===3?'rd':'th');}
function openCareer(){
  var html='';
  CAREER.forEach(function(ev,i){
    var open=i<=save.career.un,lvOk=curLevel()>=ev.lvl,can=Help.CHK.career(ev,i,CAREER[i-1],lockChecklistState()).every(function(c){return c.ok;}),bp=save.career.best[ev.id];
    var why=!open?'Finish top three in the '+CAREER[i-1].name:(!lvOk?'Reach level '+ev.lvl:(save.coins<ev.fee?'Need '+ev.fee+' coins':''));
    html+='<li class="dcard gear'+(open&&lvOk?'':' locked')+'"><div class="dtop"><i class="dsc big" style="--c:'+['#4ad68c','#4a9bff','#ffc400','#ff6a4a','#b06aff'][i]+';--r:#0f1d36"></i><div><b>'+ev.name+'</b><small>'+ev.ids.length+' holes · entry '+(ev.fee?ev.fee+' coins':'free')+' · level '+ev.lvl+'</small></div></div><p>'+ev.blurb+'</p><p style="margin:0 0 6px;font:600 14px var(--display);color:var(--muted)">Purse: '+ev.purse.join(' / ')+' coins'+(bp?' · best finish '+ordinal(bp):'')+'</p>'+
      (can?'<button type="button" class="btn small" data-ev="'+i+'">Enter event</button>':'<span class="tag-own">Locked</span>'+Help.checklistHtml(Help.CHK.career(ev,i,CAREER[i-1],lockChecklistState())))+'</li>';
  });
  $('career-grid').innerHTML=html;
  $('career-grid').querySelectorAll('[data-ev]').forEach(function(b){b.addEventListener('click',function(){var i=+b.dataset.ev,ev=CAREER[i];if(!payCoins(ev.fee)){toast('Not enough coins for the entry fee.','bad',2);return;}persist();show($('career'),false);setModal(false);startTour('career',i);});});
  $('career-sub').textContent='Titles: '+save.career.titles+' · you have '+save.coins+' coins';
  openPanel('career');
}
$('go-career').addEventListener('click',function(){audio();openCareer();});
$('career-close').addEventListener('click',function(){closePanel('career');});


/* ---------- course editor + share codes ---------- */
var EDPAL=['kinder','japan','giza','iceland','serengeti','amazon','alps','outback','hawaii','patagonia','aegean','bali','fjord','links','andes','medina','halong','nz','banff','greenland','tuscany','yucatan','reef','cappadocia'];
var EDPALN={kinder:'Meadow',japan:'Temple garden',giza:'Desert',iceland:'Volcanic',serengeti:'Savanna',amazon:'Rainforest',alps:'Alpine',outback:'Outback',hawaii:'Island',patagonia:'Steppe',aegean:'Aegean',bali:'Tropics',fjord:'Fjord',links:'Links',andes:'Highland',medina:'Medina',halong:'Karst bay',nz:'Lakeland',banff:'Rockies',greenland:'Arctic',tuscany:'Tuscan',yucatan:'Jungle ruins',reef:'Reef',cappadocia:'Canyon'};
var EDKIND={poplar:[1,12],pine:[1.4,12],palm:[1.2,10],jungle:[1.5,10],cherry:[1.5,8],acacia:[1.6,8],boulder:[1.5,2.5],chalet:[4.4,7],basalt:[2,10],cactus:[0.7,3]};
var EDZT={water:'pond',sand:'dune',rough:'scrub',mud:'wallow',ice:'frozen',void:'ravine',grass:'lily'};
var EDWX=['none','leaves','rain','snow','dust','petals','pollen','embers'];
var EDSIZE={s:[60,100],m:[76,130],l:[90,160]};
var ED=null,edTool='move',edSel=null,edDrag=null,edView={sc:1,ox:0,oy:0};
function edNew(){return {n:'My course',w:76,h:130,pal:'kinder',tee:[20,122],bk:[56,16],z:[],o:[],hl:[],wind:{dir:0.6,speed:3.5},wx:'leaves',par:0};}
function edClamp(v,a,b){return Math.max(a,Math.min(b,+v||0));}
function edClean(c){
  if(!c||typeof c!=='object')return null;
  var o=edNew();
  o.n=String(c.n||'My course').replace(/[<>&"]/g,'').slice(0,24)||'My course';
  o.w=edClamp(c.w,50,100);o.h=edClamp(c.h,80,180);
  o.pal=EDPAL.indexOf(c.pal)>=0?c.pal:'kinder';
  o.tee=[edClamp(c.tee&&c.tee[0],3,o.w-3),edClamp(c.tee&&c.tee[1],3,o.h-3)];o.bk=[edClamp(c.bk&&c.bk[0],3,o.w-3),edClamp(c.bk&&c.bk[1],3,o.h-3)];
  o.z=(Array.isArray(c.z)?c.z:[]).slice(0,40).filter(function(q){return Array.isArray(q)&&EDZT[q[0]];}).map(function(q){return [q[0],edClamp(q[1],-5,o.w+5),edClamp(q[2],-5,o.h+5),edClamp(q[3],1.5,30),edClamp(q[4],1.5,30),edClamp(q[5],-3.2,3.2),Math.round(edClamp(q[6],1,9999))];});
  o.o=(Array.isArray(c.o)?c.o:[]).slice(0,90).filter(function(q){return Array.isArray(q)&&EDKIND[q[0]];}).map(function(q){return [q[0],edClamp(q[1],0,o.w),edClamp(q[2],0,o.h)];});
  o.hl=(Array.isArray(c.hl)?c.hl:[]).slice(0,10).filter(Array.isArray).map(function(q){return [edClamp(q[0],0,o.w),edClamp(q[1],0,o.h),edClamp(q[2],3,14),edClamp(q[3],-2.6,2.6)];});
  o.wind={dir:edClamp(c.wind&&c.wind.dir,-6.3,6.3),speed:edClamp(c.wind&&c.wind.speed,0,10)};
  o.wx=EDWX.indexOf(c.wx)>=0?c.wx:'none';o.par=[0,3,4,5].indexOf(c.par|0)>=0?(c.par|0):0;
  return o;
}
function edEncode(c){var j=JSON.stringify({n:c.n,w:c.w,h:c.h,pal:c.pal,tee:c.tee.map(Math.round),bk:c.bk.map(Math.round),z:c.z.map(function(q){return [q[0],+q[1].toFixed(1),+q[2].toFixed(1),+q[3].toFixed(1),+q[4].toFixed(1),+q[5].toFixed(2),q[6]];}),o:c.o.map(function(q){return [q[0],+q[1].toFixed(1),+q[2].toFixed(1)];}),hl:c.hl.map(function(q){return [+q[0].toFixed(1),+q[1].toFixed(1),+q[2].toFixed(1),+q[3].toFixed(2)];}),wind:{dir:+c.wind.dir.toFixed(2),speed:+c.wind.speed.toFixed(1)},wx:c.wx,par:c.par});
  return 'WD1-'+btoa(unescape(encodeURIComponent(j))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function edDecode(s){
  s=String(s||'').trim();if(s.indexOf('WD1-')!==0)return null;
  try{var b=s.slice(4).replace(/-/g,'+').replace(/_/g,'/');while(b.length%4)b+='=';return edClean(JSON.parse(decodeURIComponent(escape(atob(b)))));}catch(e){return null;}
}
function edDef(c){
  var zs=c.z.map(function(q){return Data.zb(q[0],q[1],q[2],q[3],q[4],q[5],q[6],EDZT[q[0]]);});
  var os=c.o.map(function(q){var k=EDKIND[q[0]];return {k:'round',kind:q[0],x:q[1],y:q[2],r:k[0],h:k[1]};});
  var par=c.par||edAutoPar(c);
  return {id:'c'+Math.abs(edHash(edEncode(c))),code:'CUS',city:c.n,country:'Custom course',flag:'XX',lon:-98,lat:39,par:par,w:c.w,h:c.h,tee:c.tee.slice(),basket:c.bk.slice(),custom:true,
    wind:{dir:c.wind.dir,speed:Math.max(0.1,c.wind.speed/1.4),ph:0.5},weather:c.wx,pal:Data.PAL[c.pal],tag:'A course you designed.',zones:zs,obs:os,hills:c.hl.map(function(q){return {x:q[0],y:q[1],s:q[2],a:q[3]};}),coins:[],strays:[]};
}
function edHash(s){var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return h;}
function edAutoPar(c){if(c._par)return c._par;var L=Math.hypot(c.tee[0]-c.bk[0],c.tee[1]-c.bk[1]);return L<100?3:L<145?4:5;}
function edCheck(){
  var def=edDef(ED),h=Data.compile(def,300);h.windMul=1;h.rollMul=1;h.fricMul=1;
  var tt=Sim.terrainAt(h,h.tee.x,h.tee.y),bt=Sim.terrainAt(h,h.basket.x,h.basket.y),L=Math.hypot(h.tee.x-h.basket.x,h.tee.y-h.basket.y);
  if(L<35)return {ok:false,msg:'Tee and basket are only '+Math.round(L)+' m apart. Make it at least 35 m.'};
  if(tt==='water'||tt==='void'||tt==='lava')return {ok:false,msg:'The tee is on '+tt+'. Move it to dry ground.'};
  if(bt==='water'||bt==='void'||bt==='lava')return {ok:false,msg:'The basket is on '+bt+'. Move it to dry ground.'};
  var tot=0,n=5,caps=0;
  for(var i=0;i<n;i++){var r=botPlay(h,{skill:0.9,extra:[]},300+i);tot+=r.strokes;if(r.strokes>=h.par+5)caps++;}
  var avg=tot/n;
  if(caps>=n)return {ok:false,msg:'Test players could not finish it. Open up a path to the basket.'};
  return {ok:true,avg:avg,par:clamp(Math.round(avg),3,5),L:L,msg:'Test players average '+avg.toFixed(1)+' throws over '+Math.round(L)+' m. Suggested par '+clamp(Math.round(avg),3,5)+'.'};
}
function edMsg(s,bad){var e=$('ed-msg');e.textContent=s;e.style.color=bad?'#ff9a8a':'#9fe3b8';}
function edSync(){
  $('ed-name').value=ED.n;$('ed-size').value=ED.w<=62?'s':ED.w>=88?'l':'m';$('ed-pal').value=ED.pal;$('ed-wx').value=ED.wx;$('ed-par').value=String(ED.par);
  $('ed-ws').value=ED.wind.speed;$('ed-wd').value=ED.wind.dir;
  $('ed-list').innerHTML=save.custom.map(function(c,i){return '<li><span>'+c.n.replace(/[<>&"]/g,'')+'</span><button type="button" class="btn small" data-ld="'+i+'">Load</button><button type="button" class="btn small ghost" data-dl="'+i+'">×</button></li>';}).join('')||'<li class="none">No saved courses yet</li>';
  $('ed-list').querySelectorAll('[data-ld]').forEach(function(b){b.addEventListener('click',function(){var c=edDecode(save.custom[+b.dataset.ld].code);if(c){ED=c;edSync();edDraw();edMsg('Loaded '+c.n+'.');}});});
  $('ed-list').querySelectorAll('[data-dl]').forEach(function(b){b.addEventListener('click',function(){save.custom.splice(+b.dataset.dl,1);persist();edSync();});});
  $('ed-code').value=edEncode(ED);
}
function edFit(){
  var cv=$('ed-cv'),box=cv.parentNode,r=box.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
  var W=Math.max(200,r.width),H=Math.max(200,r.height);cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);cv.style.width=W+'px';cv.style.height=H+'px';
  var sc=Math.min(W/(ED.w+6),H/(ED.h+6));edView={sc:sc,ox:(W-ED.w*sc)/2,oy:(H-ED.h*sc)/2,W:W,H:H,dpr:dpr};
}
function edDraw(){
  if(!ED||$('editor').hidden)return;edFit();
  var cv=$('ed-cv'),c=cv.getContext('2d'),V2=edView,P=Data.PAL[ED.pal];
  c.setTransform(V2.dpr,0,0,V2.dpr,0,0);c.fillStyle=P.oob;c.fillRect(0,0,V2.W,V2.H);
  c.save();c.translate(V2.ox,V2.oy);c.scale(V2.sc,V2.sc);
  c.fillStyle=P.ground;c.fillRect(0,0,ED.w,ED.h);
  var col={water:P.water,sand:P.sand,rough:P.rough,mud:P.mud,ice:P.ice,void:'#0a1424',grass:P.island||P.ground2||'#7fbf5a'};
  ED.hl.forEach(function(q){var gr=c.createRadialGradient(q[0],q[1],0,q[0],q[1],q[2]);var up=q[3]>0;gr.addColorStop(0,up?'rgba(255,255,255,.35)':'rgba(0,0,0,.3)');gr.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gr;c.beginPath();c.arc(q[0],q[1],q[2],0,TAU);c.fill();});
  ED.z.forEach(function(q){var pts=Data.blob(q[1],q[2],q[3],q[4],q[5],q[6],0.16);c.beginPath();pts.forEach(function(p,i){if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);});c.closePath();c.fillStyle=col[q[0]];c.fill();if(q[0]==='water'){c.strokeStyle=P.shore;c.lineWidth=0.5;c.stroke();}});
  ED.o.forEach(function(q){var k=EDKIND[q[0]],rr=Math.max(2.2,k[0]);c.fillStyle=q[0]==='boulder'||q[0]==='basalt'?(P.rock||'#8a8f98'):q[0]==='chalet'?'#9a6a4a':q[0]==='cactus'?'#5b9a4a':P.treeA;c.beginPath();c.arc(q[1],q[2],rr,0,TAU);c.fill();c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=0.35;c.stroke();c.fillStyle='rgba(0,0,0,.55)';c.font='bold '+(rr*1.1)+'px sans-serif';c.textAlign='center';c.fillText(q[0]==='chalet'?'H':q[0]==='boulder'||q[0]==='basalt'?'R':q[0]==='cactus'?'C':'T',q[1],q[2]+rr*0.38);});
  c.strokeStyle='rgba(255,255,255,.12)';c.lineWidth=0.15;for(var x=10;x<ED.w;x+=10){c.beginPath();c.moveTo(x,0);c.lineTo(x,ED.h);c.stroke();}for(var y=10;y<ED.h;y+=10){c.beginPath();c.moveTo(0,y);c.lineTo(ED.w,y);c.stroke();}
  c.strokeStyle='#fff';c.lineWidth=0.4;c.setLineDash([1.2,1.2]);c.strokeRect(0,0,ED.w,ED.h);c.setLineDash([]);
  // line of play
  c.strokeStyle='rgba(255,196,0,.5)';c.lineWidth=0.3;c.setLineDash([1,1.5]);c.beginPath();c.moveTo(ED.tee[0],ED.tee[1]);c.lineTo(ED.bk[0],ED.bk[1]);c.stroke();c.setLineDash([]);
  c.fillStyle='#fff';c.strokeStyle='#10203a';c.lineWidth=0.5;c.beginPath();c.rect(ED.tee[0]-2,ED.tee[1]-1.2,4,2.4);c.fill();c.stroke();
  c.fillStyle='#ffc400';c.beginPath();c.arc(ED.bk[0],ED.bk[1],2.2,0,TAU);c.fill();c.stroke();c.fillStyle='#10203a';c.font='bold 2.6px sans-serif';c.textAlign='center';c.fillText('T',ED.tee[0],ED.tee[1]+0.9);c.fillText('B',ED.bk[0],ED.bk[1]+0.9);
  if(edSel){c.strokeStyle='#ffc400';c.lineWidth=0.5;c.beginPath();c.arc(edSel.x,edSel.y,edSel.r+1,0,TAU);c.stroke();}
  c.restore();
}
function edPt(e){var r=$('ed-cv').getBoundingClientRect();return {x:(e.clientX-r.left-edView.ox)/edView.sc,y:(e.clientY-r.top-edView.oy)/edView.sc};}
function edHit(p){
  var best=null,bd=1e9;
  function tryit(kind,i,x,y,r){var d=Math.hypot(p.x-x,p.y-y);if(d<=r+1.5&&d<bd){bd=d;best={kind:kind,i:i,x:x,y:y,r:r};}}
  tryit('tee',0,ED.tee[0],ED.tee[1],2.5);tryit('bk',0,ED.bk[0],ED.bk[1],2.5);
  ED.o.forEach(function(q,i){tryit('o',i,q[1],q[2],Math.max(1,EDKIND[q[0]][0]));});
  ED.hl.forEach(function(q,i){tryit('hl',i,q[0],q[1],3);});
  for(var i=ED.z.length-1;i>=0;i--){var q=ED.z[i];var d=Math.hypot((p.x-q[1])/q[3],(p.y-q[2])/q[4]);if(d<=1.05&&d*Math.min(q[3],q[4])<bd){bd=d*Math.min(q[3],q[4]);best={kind:'z',i:i,x:q[1],y:q[2],r:Math.max(q[3],q[4])};break;}}
  return best;
}
function edPlace(p){
  var sz=+$('ed-size2').value,st=+$('ed-stretch').value;
  if(edTool==='tee'){ED.tee=[p.x,p.y];}else if(edTool==='bk'){ED.bk=[p.x,p.y];}
  else if(EDZT[edTool]){if(ED.z.length>=40){edMsg('That is the maximum number of areas.',1);return;}ED.z.push([edTool,p.x,p.y,sz,Math.max(1.5,sz*st),(Math.random()-.5)*1.2,1+Math.floor(Math.random()*9000)]);}
  else if(edTool==='tree'){if(ED.o.length>=90){edMsg('That is the maximum number of objects.',1);return;}ED.o.push([$('ed-kind').value,p.x,p.y]);}
  else if(edTool==='hill'||edTool==='dip'){if(ED.hl.length>=10){edMsg('That is the maximum number of slopes.',1);return;}ED.hl.push([p.x,p.y,clamp(sz*0.7,3,14),edTool==='hill'?1.8:-1.8]);}
  ED.tee=[clamp(ED.tee[0],3,ED.w-3),clamp(ED.tee[1],3,ED.h-3)];ED.bk=[clamp(ED.bk[0],3,ED.w-3),clamp(ED.bk[1],3,ED.h-3)];
}
function edErase(p){var h=edHit(p);if(!h)return;if(h.kind==='z')ED.z.splice(h.i,1);else if(h.kind==='o')ED.o.splice(h.i,1);else if(h.kind==='hl')ED.hl.splice(h.i,1);}
function edMove(h,p){
  var dx=p.x,dy=p.y;
  if(h.kind==='tee')ED.tee=[clamp(dx,3,ED.w-3),clamp(dy,3,ED.h-3)];else if(h.kind==='bk')ED.bk=[clamp(dx,3,ED.w-3),clamp(dy,3,ED.h-3)];
  else if(h.kind==='z'){ED.z[h.i][1]=dx;ED.z[h.i][2]=dy;}else if(h.kind==='o'){ED.o[h.i][1]=clamp(dx,0,ED.w);ED.o[h.i][2]=clamp(dy,0,ED.h);}else if(h.kind==='hl'){ED.hl[h.i][0]=dx;ED.hl[h.i][1]=dy;}
  h.x=dx;h.y=dy;
}
function openEditor(){if(!ED)ED=edNew();edSync();openPanel('editor');setTimeout(function(){edDraw();},30);}
$('go-editor').addEventListener('click',function(){audio();openEditor();});
$('ed-close').addEventListener('click',function(){closePanel('editor');});
window.addEventListener('resize',function(){if(!$('editor').hidden)edDraw();});
document.querySelectorAll('[data-edtool]').forEach(function(b){b.addEventListener('click',function(){edTool=b.dataset.edtool;document.querySelectorAll('[data-edtool]').forEach(function(x){x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b);});sfx.ui();});});
var edCv=$('ed-cv');
var edUndo=[],edLast=null;
function edPush(){try{edUndo.push(JSON.stringify(ED));if(edUndo.length>40)edUndo.shift();}catch(_){}}
edCv.addEventListener('pointerdown',function(e){
  e.preventDefault();try{edCv.setPointerCapture(e.pointerId);}catch(_){}
  var p=edPt(e);
  if(edTool==='move'){var h=edHit(p);edSel=h;if(h)edPush();edDrag=h;edDraw();}
  else if(edTool==='erase'){edPush();edErase(p);edSel=null;edSync();edDraw();edDrag={kind:'erase'};}
  else{
    edPush();var nz=ED.z.length,nh=ED.hl.length,no=ED.o.length;edPlace(p);edSync();
    if(edTool==='tee'||edTool==='bk')edDrag={kind:edTool,i:0,x:p.x,y:p.y,r:2.5};
    else if(EDZT[edTool]&&ED.z.length>nz)edDrag={kind:'newz',i:ED.z.length-1,cx:p.x,cy:p.y};
    else if((edTool==='hill'||edTool==='dip')&&ED.hl.length>nh)edDrag={kind:'newhl',i:ED.hl.length-1,cx:p.x,cy:p.y};
    else if(edTool==='tree'&&ED.o.length>no){edLast=p;edDrag={kind:'paint'};}
    edDraw();
  }
});
edCv.addEventListener('pointermove',function(e){
  if(!edDrag)return;var p=edPt(e),d=edDrag;
  if(d.kind==='erase'){edErase(p);edDraw();return;}
  if(d.kind==='newz'){var q=ED.z[d.i],dx=Math.abs(p.x-d.cx),dy=Math.abs(p.y-d.cy);if(Math.hypot(dx,dy)>1.5){q[3]=clamp(dx,1.5,40);q[4]=clamp(dy,1.5,40);}edDraw();return;}
  if(d.kind==='newhl'){var hq=ED.hl[d.i],r=Math.hypot(p.x-d.cx,p.y-d.cy);if(r>1.5)hq[2]=clamp(r,3,16);edDraw();return;}
  if(d.kind==='paint'){var rr=EDKIND[$('ed-kind').value][0]*2+1.5;if(edLast&&Math.hypot(p.x-edLast.x,p.y-edLast.y)>=rr&&ED.o.length<90){ED.o.push([$('ed-kind').value,clamp(p.x,0,ED.w),clamp(p.y,0,ED.h)]);edLast=p;edDraw();}return;}
  edMove(d,p);edSel=d;edDraw();});
function edUp(){if(edDrag){edDrag=null;edSync();edDraw();}}
edCv.addEventListener('pointerup',edUp);edCv.addEventListener('pointercancel',edUp);
$('ed-name').addEventListener('input',function(){ED.n=this.value.replace(/[<>&"]/g,'').slice(0,24)||'My course';});
$('ed-size').addEventListener('change',function(){var s=EDSIZE[this.value];ED.w=s[0];ED.h=s[1];ED.tee=[ED.w*0.26,ED.h-8];ED.bk=[ED.w*0.72,16];ED.z=ED.z.filter(function(q){return q[1]<ED.w+5&&q[2]<ED.h+5;});ED.o=ED.o.filter(function(q){return q[1]<=ED.w&&q[2]<=ED.h;});edSync();edDraw();});
$('ed-pal').innerHTML=EDPAL.map(function(k){return '<option value="'+k+'">'+EDPALN[k]+'</option>';}).join('');
$('ed-wx').innerHTML=EDWX.map(function(k){return '<option value="'+k+'">'+k+'</option>';}).join('');
$('ed-kind').innerHTML=Object.keys(EDKIND).map(function(k){return '<option value="'+k+'">'+k+'</option>';}).join('');
$('ed-pal').addEventListener('change',function(){ED.pal=this.value;edDraw();});
$('ed-wx').addEventListener('change',function(){ED.wx=this.value;});
$('ed-par').addEventListener('change',function(){ED.par=+this.value;});
$('ed-ws').addEventListener('input',function(){ED.wind.speed=+this.value;});
$('ed-wd').addEventListener('input',function(){ED.wind.dir=+this.value;});
$('ed-clear').addEventListener('click',function(){edPush();var n=ED.n,w=ED.w,h=ED.h,p=ED.pal;ED=edNew();ED.n=n;ED.w=w;ED.h=h;ED.pal=p;ED.tee=[w*0.26,h-8];ED.bk=[w*0.72,16];edSel=null;edSync();edDraw();edMsg('Cleared the map. Undo brings it back.');});
var edSure=0;
$('ed-new').addEventListener('click',function(){var b=this;if(!edSure){edSure=setTimeout(function(){edSure=0;b.textContent='Start over';},3000);b.textContent='Tap again to wipe';return;}clearTimeout(edSure);edSure=0;b.textContent='Start over';edPush();ED=edNew();edSel=null;edSync();edDraw();edMsg('Fresh course. Undo brings the old one back.');});
$('ed-undo').addEventListener('click',function(){var s=edUndo.pop();if(!s){edMsg('Nothing to undo.');return;}try{ED=JSON.parse(s);}catch(_){return;}edSel=null;edSync();edDraw();edMsg('Undone.');});
document.querySelectorAll('[data-edsz]').forEach(function(b){b.addEventListener('click',function(){$('ed-size2').value=b.dataset.edsz;sfx.ui();});});
var EDHELP={move:'Drag anything to move it.',erase:'Tap or drag over things to erase them.',tee:'Tap to place the tee, drag to adjust.',bk:'Tap to place the basket, drag to adjust.',tree:'Pick a kind in the Object list, then tap to place one, or drag to plant a line of them.',grass:'A grass patch. Use it as an island inside water or a cliff.',hill:'Tap to add a hill, drag outward to make it wider.',dip:'Tap to add a dip, drag outward to make it wider.'};
document.querySelectorAll('[data-edtool]').forEach(function(b){b.addEventListener('click',function(){var t=b.dataset.edtool;edMsg(EDHELP[t]||'Tap to place, or drag outward from the centre to size it. Small / Medium / Large set the default size.');});});
$('ed-check').addEventListener('click',function(){var r=edCheck();if(!r.ok){edMsg(r.msg,1);return;}if(!ED.par){ED._par=r.par;}edMsg(r.msg);sfx.ui();});
$('ed-save').addEventListener('click',function(){
  var code=edEncode(ED),i=-1;save.custom.forEach(function(c,k){if(c.n===ED.n)i=k;});
  if(i<0){if(save.custom.length>=24){edMsg('You can keep 24 courses. Delete one first.',1);return;}save.custom.push({n:ED.n,code:code});}else save.custom[i].code=code;
  persist();edSync();edMsg('Saved "'+ED.n+'".');sfx.coin();
});
$('ed-copy').addEventListener('click',function(){
  var ta=$('ed-code');ta.value=edEncode(ED);ta.select();
  var done=function(){edMsg('Code copied. Anyone can paste it into Import.');};
  try{navigator.clipboard.writeText(ta.value).then(done,function(){edMsg('Select the code and copy it.');});}catch(e){edMsg('Select the code and copy it.');}
});
$('ed-import').addEventListener('click',function(){var c=edDecode($('ed-code').value);if(!c){edMsg('That code is not valid. It should start with WD1-.',1);return;}ED=c;edSync();edDraw();edMsg('Imported "'+c.n+'". Press Check, then Play.');sfx.coin();});
$('ed-play').addEventListener('click',function(){
  var r=edCheck();if(!r.ok){edMsg(r.msg,1);return;}
  if(!ED.par)ED._par=r.par;
  G.customDef=edDef(ED);G.fromEditor=true;show($('editor'),false);setModal(false);startTour('custom');
});


/* ---------- online hook + daily board ---------- */
var Online={
  submit:function(seed,e){
    var k=String(seed),b=save.board[k]||(save.board[k]=[]);b.push({n:String(e.n||'You').slice(0,14),d:e.d|0,s:e.s|0,t:Date.now()});
    b.sort(function(a,c){return (a.d-c.d)||(a.s-c.s)||(a.t-c.t);});if(b.length>20)b.length=20;
    var keys=Object.keys(save.board).sort();while(keys.length>21){delete save.board[keys.shift()];}
    persist();
    try{if(window.WDSteam&&window.WDSteam.submitScore)window.WDSteam.submitScore(k,e);}catch(_){}
  },
  top:function(seed,cb){var k=String(seed);try{if(window.WDSteam&&window.WDSteam.topScores){window.WDSteam.topScores(k,function(rows){cb(rows||save.board[k]||[]);});return;}}catch(_){}cb(save.board[k]||[]);}
};
function openBoard(){
  var keys=Object.keys(save.board).sort().reverse(),today=String(dailySeed()),html='';
  if(keys.indexOf(today)<0)keys.unshift(today);
  keys.slice(0,10).forEach(function(k){
    var rows=save.board[k]||[],ds=k.length===8?k.slice(0,4)+'-'+k.slice(4,6)+'-'+k.slice(6):k;
    html+='<li class="dcard"><div class="dtop"><div><b>'+(k===today?'Today':ds)+'</b><small>'+(k===today?ds+' · ':'')+rows.length+(rows.length===1?' round':' rounds')+'</small></div></div>';
    if(!rows.length)html+='<p style="color:var(--muted)">No rounds yet. Play the Daily Course to post a score.</p>';
    else{html+='<ul class="stand">';rows.slice(0,5).forEach(function(r,i){html+='<li><span class="pl">'+(i+1)+'</span><span class="nm">'+r.n.replace(/[<>&"]/g,'')+'</span><em>'+r.s+'</em><b>'+fmtD(r.d)+'</b></li>';});html+='</ul>';}
    html+='</li>';
  });
  $('board-grid').innerHTML=html;
  $('board-sub').textContent='Scores are kept on this device'+(window.WDSteam?' and shared on Steam':'')+'. Everyone who plays the Daily Course posts here.';
  openPanel('board');
}
$('go-board').addEventListener('click',function(){audio();openBoard();});
$('board-close').addEventListener('click',function(){closePanel('board');});

/* ---------- hot-seat ---------- */
var hotCfg={n:2,fmt:'q3'};
function hotShuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var x=a[i];a[i]=a[j];a[j]=x;}return a;}
function openHotSetup(){
  document.querySelectorAll('[data-hn]').forEach(function(b){b.classList.toggle('on',+b.dataset.hn===hotCfg.n);b.setAttribute('aria-pressed',+b.dataset.hn===hotCfg.n);});
  document.querySelectorAll('[data-hf]').forEach(function(b){b.classList.toggle('on',b.dataset.hf===hotCfg.fmt);b.setAttribute('aria-pressed',b.dataset.hf===hotCfg.fmt);});
  for(var i=0;i<4;i++){var inp=$('hot-n'+i);inp.parentNode.hidden=i>=hotCfg.n;}
  openPanel('hot');
}
document.querySelectorAll('[data-hn]').forEach(function(b){b.addEventListener('click',function(){hotCfg.n=+b.dataset.hn;openHotSetup();sfx.ui();});});
document.querySelectorAll('[data-hf]').forEach(function(b){b.addEventListener('click',function(){hotCfg.fmt=b.dataset.hf;openHotSetup();sfx.ui();});});
$('go-hot').addEventListener('click',function(){audio();openHotSetup();});
$('hot-close').addEventListener('click',function(){closePanel('hot');});
$('hot-go').addEventListener('click',function(){
  var names=[];for(var i=0;i<hotCfg.n;i++){var v=($('hot-n'+i).value||'').replace(/[<>&"]/g,'').trim().slice(0,14);names.push(v||('Player '+(i+1)));}
  show($('hot'),false);setModal(false);hotStart(names,hotCfg.fmt);
});
function hotStart(names,fmt){
  audio();sfx.ui();$('app').classList.remove('is-title');
  G.tourId='hot';G.career=null;holes.length=0;
  var list;
  if(fmt==='daily'){G.seed=dailySeed();list=Data.gen(G.seed,3);}
  else if(fmt==='w9')list=allHoles.slice(0,9);
  else list=hotShuffle(allHoles).slice(0,fmt==='q6'?6:3);
  list.forEach(function(h){holes.push(h);});allHoles.forEach(function(h){h.windMul=G.options.wind;});
  G.hot={n:names.length,players:names.map(function(n){return {name:n,scores:[]};}),order:names.map(function(_,i){return i;}),cur:0,hi:0,snap:null,snapHole:-1,daily:fmt==='daily'};
  buildBag();G.coinsRun=0;G.thrown=0;G.time=fmt==='daily'?holes[0].dTime:(G.options.start<0?randHour():G.options.start);G.timeTarget=G.time;G.sel=0;
  G.scores=G.hot.players[0].scores;setBank(0);setLoft(0.4);setHand(1);
  ['title','shop','final','result','settings','pause'].forEach(function(i){show($(i),false);});
  setModal(false);$('hud').classList.remove('title');G.holeIdx=0;travelTo(0);
}
function hotStandings(upto){
  var H=G.hot,rows=H.players.map(function(p){var t=0,s=0;p.scores.forEach(function(x,i){if(i<upto){t+=x.diff;s+=x.strokes;}});return {name:p.name,t:t,me:false,h:s};});
  var sorted=rows.slice().sort(function(a,b){return (a.t-b.t)||(a.h-b.h);});
  sorted.forEach(function(r,i){r.place=(i&&sorted[i-1].t===r.t&&sorted[i-1].h===r.h)?sorted[i-1].place:i+1;});
  return sorted;
}
function hotAfter(){
  var H=G.hot,pos=H.order.indexOf(H.cur);
  if(pos<H.order.length-1){
    H.cur=H.order[pos+1];G.scores=H.players[H.cur].scores;
    $('hp-name').textContent=H.players[H.cur].name;
    $('hp-sub').textContent='Hole '+(G.holeIdx+1)+' of '+holes.length+' · '+G.hole.city+' · par '+G.hole.par;
    $('hp-stand').innerHTML='<li class="hd">Standings</li>'+standHtml(hotStandings(G.holeIdx+1));
    show($('hotpass'),true);setModal(true);sfx.ui();
  }else{
    var rows=hotStandings(G.holeIdx+1),hs=H.players.map(function(p){return {name:p.name,t:p.scores.reduce(function(a,x){return a+x.diff;},0),h:p.scores[G.holeIdx]?p.scores[G.holeIdx].strokes:null,me:false};});
    var last=G.holeIdx>=holes.length-1;
    $('hr-title').textContent=G.hole.city+' · hole '+(G.holeIdx+1)+' of '+holes.length;
    $('hr-stand').innerHTML='<li class="hd">After hole '+(G.holeIdx+1)+' · total strokes at right</li>'+standHtml(rows);
    $('hr-next').textContent=last?'Final standings':'Next hole';
    show($('hotres'),true);setModal(true);sfx.win();
  }
}
$('hp-go').addEventListener('click',function(){
  audio();sfx.ui();show($('hotpass'),false);var H=G.hot;
  setupHole(G.holeIdx);show($('intro'),false);setModal(false);startAim();toast(H.players[H.cur].name+' to throw','info',2.2);
});
$('hr-next').addEventListener('click',function(){
  audio();sfx.ui();show($('hotres'),false);var H=G.hot;
  if(G.holeIdx>=holes.length-1){hotFinish();return;}
  var gi=G.holeIdx,order=H.order.slice().sort(function(a,b){var sa=H.players[a].scores[gi].strokes,sb=H.players[b].scores[gi].strokes;return (sa-sb)||(a-b);});
  H.order=order;H.cur=order[0];G.scores=H.players[H.cur].scores;G.holeIdx++;setModal(false);travelTo(G.holeIdx);
});
function hotFinish(){
  var H=G.hot,rows=hotStandings(holes.length);
  G.mode='final';G.phase='idle';
  var top=rows.filter(function(r){return r.place===1;});
  $('f-rank').textContent=top.length>1?'A tie at the top':top[0].name+' wins';
  $('f-sub').textContent=rows.length+' players · '+holes.length+' holes · '+(top[0].t>0?'+'+top[0].t:top[0].t===0?'E':top[0].t)+' for the leader';
  $('f-total').textContent=top[0].t>0?'+'+top[0].t:top[0].t===0?'E':top[0].t;
  var st=$('f-stand');st.innerHTML='<li class="hd">Final standings · total strokes at right</li>'+standHtml(rows);st.hidden=false;
  $('f-grid').innerHTML='';
  if(H.daily)rows.forEach(function(r){Online.submit(G.seed,{n:r.name,d:r.t,s:r.h});});reportResult('pass',rows);
  show($('final'),true);setModal(true);sfx.win();$('hud').classList.add('wait');
}

/* ---------- tutorial ---------- */
var TUT={on:false,n:0,i:0,steps:[],res:null,fin:false,bk:null,shownI:-1,t:0,labels:false};
function tutStrokes(){return G.strokes|0;}
var TUT_STEPS=[
 [ // lesson 1: regular golf
  {t:'Welcome to the training ground',x:'This practice hole does not count toward your tour. Get the disc from the tee at the bottom into the basket at the top in as few throws as you can. Par is 3.',btn:'Next'},
  {t:'Aim your throw',x:'Drag back from anywhere on the course, like a slingshot. The dotted line shows the flight, and a longer pull means more power. On keyboard use the arrow keys, on a controller use the left stick and triggers.',wait:function(){return aim.visible&&aim.power>0.05;}},
  {t:'Shape the flight',x:'Angle bends the disc: hyzer curves it one way, anhyzer the other. Loft makes it fly higher and shorter. Backhand and forehand curve in opposite directions. Move the sliders and watch the dotted line bend.',btn:'Next'},
  {t:'Pick the right disc',x:'Putters fly slow and straight, midranges go farther, fairway drivers go farthest and are harder to control. Tap a disc in the bag, or press 1 to 8. Every disc and each hand gets more accurate the more you use it.',btn:'Next'},
  {t:'Read the terrain',labels:true,x:'Water costs a stroke and you re-throw. Sand stops a disc dead. Rough slows its roll. Slopes roll the disc downhill and change your power. Trees knock it out of the air. Mud, sand and rough also make your lie weaker.',btn:'Next'},
  {t:'Check the wind',x:'The wind arrow at the top shows direction and strength. A crosswind pushes the disc sideways and a headwind shortens the flight. Guided mode already bends the dotted line for you.',btn:'Next'},
  {t:'Throw it',x:'Aim for the grass between the pond and the sand, then press Throw (Space, or A on a controller). Drag, release, or press Throw.',wait:function(){return G.phase==='flight'||tutStrokes()>=1;}},
  {t:'Watch it fly',skip:function(){return G.phase!=='flight'&&tutStrokes()>=1;},when:function(){return G.phase==='flight';},x:'The disc glides, lands and then rolls. How far it rolls depends on the ground and the throw.',wait:function(){return G.phase!=='flight';}},
  {t:'Throw again from your lie',x:'You throw from where the disc stopped. If you landed in sand or rough your next throw will be weaker. Try again toward the basket.',skip:function(){return canPutt()||tutStrokes()>=2;},wait:function(){return tutStrokes()>=2||canPutt();}},
  {t:'Putting',skip:function(){return !!putt||G.phase==='holeEnd';},when:function(){return canPutt();},x:'Inside 16 m the Putt button appears. Press it (or P, or X on a controller). The bag switches to your putter for you.',wait:function(){return !!putt;}},
  {t:'The putting meter',when:function(){return !!putt;},x:'Two bars. First lock your power: press Space, tap, or press A when the marker is in the green zone. Then lock your aim the same way. Wind pushes the aim zone sideways. Esc cancels.',wait:function(){return !putt;}}
 ],
 [ // lesson 2: speed golf
  {t:'Speed golf',x:'In speed golf the clock never stops. Your score is your strokes plus the minutes you take, so you run to every disc yourself. Look at the speed clock in the top bar.',btn:'Next'},
  {t:'Out of bounds',labels:true,x:'Anything past the edge of the course is out of bounds. A disc that lands out there still has to be found: walk out and use the radar, which pings faster as you get closer. Water still costs a stroke.',btn:'Next'},
  {t:'Throw first',x:'Aim and throw just like a normal round. Try to land on grass near the middle.',wait:function(){return G.phase==='flight'||G.phase==='trek'||tutStrokes()>=1;}},
  {t:'Run to your disc',skip:function(){return G.phase==='aim'&&tutStrokes()>=1;},when:function(){return G.phase==='trek';},x:'Now you walk to where it landed. Use WASD or the arrow keys, the left stick, or press and hold on the course. Hold Shift, A or a bumper to sprint, but the stamina bar drains. Mud, sand and rough slow you down.',wait:function(){return G.phase!=='trek';}},
  {t:'Throw again',x:'Throw from the spot you found it. After every throw you run again, so a clean short line often beats a long risky one.',skip:function(){return canPutt()||tutStrokes()>=3;},wait:function(){return tutStrokes()>=2||canPutt();}},
  {t:'Finish on the green',when:function(){return canPutt()||!!putt;},x:'Within 16 m, putt: lock power, then aim. A missed putt means a short run to the disc, and the clock keeps ticking.',wait:function(){return G.phase==='holeEnd';}}
 ]
];
function coachEl(){return $('coach');}
function startTutorial(n){
  audio();sfx.ui();
  TUT.on=true;TUT.n=n;TUT.i=0;TUT.steps=TUT_STEPS[n];TUT.res=null;TUT.fin=false;TUT.shownI=-1;
  if(!TUT.bk)TUT.bk={start:G.options.start,mode:G.options.mode,wind:G.options.wind,speed:G.options.speed,tourId:G.tourId};
  G.options.start=12;G.options.mode='casual';G.options.wind=0.8;G.options.speed=n===1?1:0;
  G.tourId='tutorial';holes.length=0;holes.push(Data.tut[n]);
  Data.tut[n].windMul=0.8;
  $('app').classList.remove('is-title');
  buildBag();G.scores=[];G.coinsRun=0;G.thrown=0;G.time=G.timeTarget=12;G.sel=0;
  setBank(0);setLoft(0.4);setHand(1);
  ['title','shop','final','result','settings','pause'].forEach(function(i){show($(i),false);});
  G.paused=false;setModal(false);$('hud').classList.remove('title');
  G.holeIdx=0;travelTo(0);
}
function tutEnd(){
  TUT.on=false;coachEl().hidden=true;
  if(TUT.bk){G.options.start=TUT.bk.start;G.options.mode=TUT.bk.mode;G.options.wind=TUT.bk.wind;G.options.speed=TUT.bk.speed;G.tourId=TUT.bk.tourId;TUT.bk=null;}
  G.paused=false;G.timers.length=0;G.flight=null;drag=null;aim.visible=false;putt=null;
  ['result','final','intro','putt','putt-btn','steer','pause'].forEach(function(i){var e=$(i);if(e)show(e,false);});
  try{endReplay();}catch(e){}try{endTrek();}catch(e){}
  $('hud').classList.add('wait');
  openTitle();
}
function tutHoleEnd(){
  TUT.fin=true;var r=TUT.res||{strokes:G.strokes,par:G.hole.par,holed:true};
  var diff=r.strokes-r.par,lab=!r.holed?'Picked up':diff<=-1?'Birdie':diff===0?'Par':diff===1?'Bogey':'Over par';
  var speedNote=(G.options.speed?' Time: '+fmtT(G.speedT)+'.':'');
  if(TUT.n===0){
    save.tut=Math.max(save.tut|0,1);persist();
    showCoach('Lesson 1 complete','You finished in '+r.strokes+' ('+lab+').'+' You now know aiming, shaping, terrain and putting. Ready for the speed golf lesson?',[['Speed golf lesson',function(){coachEl().hidden=true;startTutorial(1);}],['Back to title',tutEnd]],true);
  }else{
    save.tut=2;persist();
    showCoach('Tutorial complete','You finished in '+r.strokes+' ('+lab+').'+speedNote+' You are ready for the World Tour. Earn coins, level up and buy upgrades in the pro shop.',[['Back to title',tutEnd]],true);
  }
  sfx.win();
}
function showCoach(title,text,btns,final){
  var c=coachEl();c.hidden=false;c.classList.toggle('final',!!final);
  $('coach-n').textContent=final?'Tutorial':('Tutorial '+(TUT.n+1)+'/2 · step '+(TUT.i+1)+'/'+TUT.steps.length);
  $('coach-t').textContent=title;$('coach-x').textContent=text;
  var bb=$('coach-b');bb.innerHTML='';
  (btns||[]).forEach(function(b,i){var e=document.createElement('button');e.type='button';e.className='btn small'+(i?' ghost':'');e.textContent=b[0];e.addEventListener('click',function(){audio();sfx.ui();b[1]();});bb.appendChild(e);});
  if(!final){var s=document.createElement('button');s.type='button';s.className='btn small ghost';s.textContent='Skip tutorial';s.addEventListener('click',function(){audio();sfx.ui();tutEnd();});bb.appendChild(s);}
}
function tutAdvance(){TUT.i++;TUT.shownI=-1;}
function tutUpdate(dt){
  var c=coachEl();
  if(!TUT.on||TUT.fin||G.mode!=='play'){if(!TUT.on||G.mode!=='play'&&!TUT.fin)c.hidden=true;TUT.labels=false;return;}
  if(topLayer()&&topLayer().id!=='pause'){c.hidden=true;return;}
  if(G.phase==='intro'||G.phase==='holeEnd'){c.hidden=true;return;}
  var s=TUT.steps[TUT.i];if(!s){c.hidden=true;TUT.labels=false;return;}
  if(s.skip&&s.skip()){tutAdvance();return;}
  if(s.when&&!s.when()){c.hidden=true;TUT.labels=false;return;}
  if(s.wait&&TUT.shownI===TUT.i&&s.wait()){tutAdvance();return;}
  TUT.labels=!!s.labels;
  if(TUT.shownI!==TUT.i){TUT.shownI=TUT.i;showCoach(s.t,s.x,s.btn?[[s.btn,tutAdvance]]:[]);}
  c.hidden=false;
}
function tutDraw(){
  if(!TUT.on||G.mode!=='play'||!G.hole)return;
  var h=G.hole,c=ctx,sc=G.cam.sc,pu=0.5+0.5*Math.sin(G.tm*4);
  c.setTransform(V.dpr,0,0,V.dpr,0,0);
  function X(x){return V.w/2+(x-G.cam.x)*sc;}function Y(y){return V.h/2+(y-G.cam.y)*sc;}
  var cb=coachEl(),top0=20;if(cb&&!cb.hidden){var cr=cb.getBoundingClientRect(),sr=$('stage').getBoundingClientRect();top0=Math.max(20,cr.bottom-sr.top+18);}
  function tag(x,y,txt,col){c.font='800 15px "Barlow Condensed", sans-serif';var w=c.measureText(txt).width+16,px=X(x),py=Y(y);if(px<w/2||px>V.w-w/2||py<top0||py>V.h-14)return;c.fillStyle='rgba(16,32,58,.88)';c.strokeStyle=col;c.lineWidth=2;c.beginPath();c.rect(px-w/2,py-12,w,24);c.fill();c.stroke();c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,px,py+1);}
  function ring(x,y,r,col){c.strokeStyle=col;c.lineWidth=3;c.globalAlpha=0.5+pu*0.5;c.beginPath();c.arc(X(x),Y(y),r*sc+pu*4,0,TAU);c.stroke();c.globalAlpha=1;}
  c.save();
  if(TUT.labels){
    var names={water:['WATER · +1 stroke','#4fc3ff'],sand:['SAND · weak lie','#ffd27a'],rough:['ROUGH · slows roll','#8fd16a'],mud:['MUD · slows you','#c49a6c']},seen={};
    h.zones.forEach(function(z){var n=names[z.type];if(!n||seen[z.type]&&z.type!=='water')return;seen[z.type]=1;tag((z.bb[0]+z.bb[2])/2,(z.bb[1]+z.bb[3])/2,n[0],n[1]);});
    h.hills.forEach(function(hl,i){if(i<2)tag(hl.x,hl.y,'SLOPE · rolls downhill','#ffffff');});
    h.obs.forEach(function(o,i){if(o.k==='round'&&!o.gate&&o.kind==='poplar'&&i<1)tag(o.x,o.y-3,'TREE · blocks the flight','#ff9a8a');});
    if(TUT.steps[TUT.i]&&/Out of bounds/.test(TUT.steps[TUT.i].t)){tag(-6+h.w*0,h.h/2,'OUT OF BOUNDS','#ff6a5a');tag(h.w+6,h.h/2,'OUT OF BOUNDS','#ff6a5a');}
  }
  if(G.phase==='aim'&&G.strokes===0){ring(h.basket.x,h.basket.y,3,'#ffc400');}
  c.restore();
}
$('go-tut').addEventListener('click',function(){startTutorial(0);});
$('set-tut1').addEventListener('click',function(){closePanel('settings');show($('settings'),false);if(G.mode==='play'){G.paused=false;show($('pause'),false);}setModal(false);startTutorial(0);});
$('set-tut2').addEventListener('click',function(){closePanel('settings');show($('settings'),false);if(G.mode==='play'){G.paused=false;show($('pause'),false);}setModal(false);startTutorial(1);});

/* ---------- display, pause, gamepad ---------- */
function applyUis(){document.documentElement.style.setProperty('--ui',save.uis||1);try{resize();}catch(e){}}
function toggleFs(){
  try{
    if(document.fullscreenElement){document.exitFullscreen();}
    else{var p=document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();if(p&&p.catch)p.catch(function(){toast('Fullscreen is blocked here. Use F11 or the desktop build.','info',3);});}
  }catch(e){}
}
document.addEventListener('fullscreenchange',function(){var b=$('set-fs');if(b)b.textContent=document.fullscreenElement?'On':'Off';resize();});
var LAYER_ORDER=['howto','hotpass','hotres','board','hot','editor','settings','shop','ach','courses','career','pause','final','result','intro','title'];
function topLayer(){for(var i=0;i<LAYER_ORDER.length;i++){var el=$(LAYER_ORDER[i]);if(el&&!el.hidden)return el;}return null;}
function anyLayerOpen(){var l=topLayer();return !!l&&l.id!=='title'&&l.id!=='intro'&&l.id!=='result'&&l.id!=='final';}
var CLOSERS={howto:'howto-close',board:'board-close',hot:'hot-close',editor:'ed-close',career:'career-close',settings:'set-close',shop:'shop-close',ach:'ach-close',courses:'courses-close',pause:'pause-resume'};
function backOut(){var l=topLayer();if(!l||!CLOSERS[l.id])return false;$(CLOSERS[l.id]).click();return true;}
function togglePause(){
  if(G.mode!=='play'||putt)return;
  if(!$('pause').hidden){$('pause-resume').click();return;}
  G.paused=true;openPanel('pause');
}
$('pause-resume').addEventListener('click',function(){G.paused=false;closePanel('pause');setModal(false);});
$('pause-set').addEventListener('click',function(){openSettings();});
$('pause-fs').addEventListener('click',function(){toggleFs();});
$('pause-end').addEventListener('click',function(){tourClear();$('pause-quit').click();});
$('pause-quit').addEventListener('click',function(){
  if(TUT.on){tutEnd();return;}
  G.paused=false;show($('pause'),false);try{endReplay();}catch(e){}try{endTrek();}catch(e){}
  ['result','final','intro','putt','putt-btn','steer'].forEach(function(id){var el=$(id);if(el)show(el,false);});
  G.timers.length=0;G.flight=null;putt=null;drag=null;aim.visible=false;
  openTitle();
});
$('set-fs').addEventListener('click',function(){toggleFs();});
$('set-name').addEventListener('input',function(){var v=this.value.replace(/[<>&"]/g,'').slice(0,14);save.pname=v||'You';persist();try{var pr=JSON.parse(localStorage.getItem('arcade:profile')||'null')||{};pr.name=save.pname;localStorage.setItem('arcade:profile',JSON.stringify(pr));}catch(e){}});
$('set-uis').addEventListener('click',function(){save.uis=save.uis===1?1.15:save.uis===1.15?1.3:1;persist();this.textContent=Math.round(save.uis*100)+'%';applyUis();});
$('pause-btn').addEventListener('click',function(){audio();togglePause();});

var pad={on:false,prev:[],last:-9,rep:0,fi:null,layer:'',spr:false,steer:false,mdir:'',raw:null};
function padDead(v){var a=Math.abs(v);return a<0.22?0:Math.sign(v)*(a-0.22)/0.78;}
function padVisible(el){return el.offsetParent!==null&&!el.disabled;}
function padFocusables(layer){return Array.prototype.filter.call(layer.querySelectorAll('button,input[type=range]'),padVisible);}
function padFirst(layer){var fl=padFocusables(layer);var pf=fl.filter(function(e){return e.classList.contains('big')})[0]||fl[0];if(pf){pf.focus();pf.classList.add('padfocus');}}
function padNav(layer,dx,dy){
  var list=padFocusables(layer);if(!list.length)return;
  var cur=document.activeElement;if(list.indexOf(cur)<0)cur=null;
  if(!cur){padFirst(layer);return;}
  if(cur.type==='range'&&dx){
    var st=parseFloat(cur.step)||0.05;cur.value=clamp(parseFloat(cur.value)+dx*st*2,parseFloat(cur.min),parseFloat(cur.max));
    cur.dispatchEvent(new Event('input',{bubbles:true}));cur.dispatchEvent(new Event('change',{bubbles:true}));return;
  }
  var r0=cur.getBoundingClientRect(),cx=r0.left+r0.width/2,cy=r0.top+r0.height/2,best=null,bs=1e9;
  list.forEach(function(el){
    if(el===cur)return;var r=el.getBoundingClientRect(),ex=r.left+r.width/2-cx,ey=r.top+r.height/2-cy;
    var pr=dx?ex*dx:ey*dy,pp=dx?Math.abs(ey):Math.abs(ex);
    if(pr<=2)return;var sc=pr+pp*2.2;if(sc<bs){bs=sc;best=el;}
  });
  if(best){cur.classList.remove('padfocus');best.focus();best.classList.add('padfocus');sfx.ui();try{best.scrollIntoView({block:'nearest'});}catch(e){}}
}
function padThrowKey(){
  if(canPutt()&&isPutterSel()&&!(aim.visible&&aim.power>0.05)){startPutt();return;}
  if(aim.visible&&aim.power>0.05){doThrow();return;}
  aim.visible=true;aim.power=Math.max(aim.power,0.5);aim.dirty=true;
}
function padCycle(d){
  var n=G.bag.length,i=G.sel;for(var k=0;k<n;k++){i=(i+d+n)%n;if(!G.bag[i].lost){G.sel=i;renderBag();aim.dirty=true;return;}}
}
function padPoll(dt){
  var gps=(navigator.getGamepads&&navigator.getGamepads())||[],gp=null;
  for(var i=0;i<gps.length;i++){if(gps[i]&&gps[i].connected){gp=gps[i];break;}}
  if(!gp){if(pad.on){pad.on=false;$('app').classList.remove('padmode');pad.prev=[];}return;}
  var now=performance.now()/1000;
  if(!pad.on){pad.on=true;toast('Controller connected','info',2);}
  var b=gp.buttons,cur=[];for(var j=0;j<17;j++)cur[j]=!!(b[j]&&(b[j].pressed||b[j].value>0.5));
  function edge(n){return cur[n]&&!pad.prev[n];}
  var lx=padDead(gp.axes[0]||0),ly=padDead(gp.axes[1]||0),rx=padDead(gp.axes[2]||0),ry=padDead(gp.axes[3]||0);
  var rt=b[7]?b[7].value:0,lt=b[6]?b[6].value:0;
  var any=cur.some(function(v){return v;})||lx||ly||rx||ry;
  if(any){pad.last=now;if(!$('app').classList.contains('padmode'))$('app').classList.add('padmode');}
  var start=edge(9),a=edge(0),bb=edge(1),x=edge(2),y=edge(3),lb=edge(4),rb=edge(5);
  var ddx=(cur[15]?1:0)-(cur[14]?1:0),ddy=(cur[13]?1:0)-(cur[12]?1:0);
  var layer=topLayer();
  // ---- menus ----
  if(layer){
    if(layer.id!==pad.layer){pad.layer=layer.id;if(now-pad.last<8){var fl=padFocusables(layer);var pf=fl.filter(function(e){return e.classList.contains('big')})[0]||fl[0];if(pf){pf.focus();pf.classList.add('padfocus');}}}
    var nx=ddx||(Math.abs(lx)>0.55?Math.sign(lx):0),ny=ddy||(Math.abs(ly)>0.55?Math.sign(ly):0);
    var dir=nx+','+ny;
    if(nx||ny){if(dir!==pad.mdir){pad.mdir=dir;pad.rep=0.38;padNav(layer,nx,ny);}else{pad.rep-=dt;if(pad.rep<=0){pad.rep=0.12;padNav(layer,nx,ny);}}}else pad.mdir='';
    if(a){var f=document.activeElement;if(f&&layer.contains(f)&&f.tagName==='BUTTON'&&padVisible(f)){f.click();}else{padFirst(layer);}}
    if(bb)backOut();
    if(start&&layer.id==='pause')$('pause-resume').click();
    pad.prev=cur;return;
  }
  pad.layer='';
  if(G.mode!=='play'){pad.prev=cur;return;}
  // ---- putting ----
  if(putt){
    if(a||x)puttLock();
    if(bb)puttCancel();
    pad.prev=cur;return;
  }
  if(start){togglePause();pad.prev=cur;return;}
  // ---- flight steering ----
  if(G.phase==='flight'&&upLv('ctrl')>0){
    held.d=lx>0.3;held.a=lx<-0.3;held.w=ly<-0.3;held.s=ly>0.3;pad.steer=true;
  }else if(pad.steer){held.a=held.d=held.w=held.s=false;pad.steer=false;}
  // ---- trek ----
  if(G.phase==='trek'){
    mv.px=lx;mv.py=ly;
    var sp=cur[0]||cur[4]||rt>0.5;if(sp){mv.sprint=true;pad.spr=true;}else if(pad.spr){mv.sprint=false;pad.spr=false;}
    if(y&&!$('giveup').hidden)$('giveup').click();
  }else{mv.px=mv.py=0;if(pad.spr){mv.sprint=false;pad.spr=false;}}
  // ---- aiming ----
  if(G.phase==='aim'&&!G.modal){
    var moved=false;
    if(lx){aim.heading+=lx*0.9*dt;moved=true;}
    if(ly){setLoft(G.loft-ly*0.5*dt);moved=true;}
    if(rx){setBank(G.bank-rx*0.8*dt);moved=true;}
    var dp=(rt-lt)+(cur[12]?0.5:0)-(cur[13]?0.5:0);
    if(dp){aim.power=clamp(aim.power+dp*0.7*dt,0,1);moved=true;}
    if(moved){aim.visible=aim.visible||aim.power>0.05;aim.dirty=true;}
    if(a)padThrowKey();
    if(x&&canPutt())startPutt();
    if(y)setHand(-G.hand);
    if(edge(8))cadApply();
    if(lb)padCycle(-1);
    if(rb)padCycle(1);
    if(cur[14]&&!pad.prev[14])padCycle(-1);
    if(cur[15]&&!pad.prev[15])padCycle(1);
  }
  pad.prev=cur;
}
window.addEventListener('mousemove',function(){$('app').classList.remove('padmode');if(document.activeElement&&document.activeElement.classList)document.activeElement.classList.remove('padfocus');});
var last=0,uiT=0;
function loop(ts){
  var dt=Math.min(0.05,(ts-last)/1000||0.016);last=ts;
  try{
    padPoll(dt);tutUpdate(dt);
    if(!G.paused)update(dt);
    if(G.mode==='travel'){drawTravel(dt);}
    tcv.style.display=(G.mode==='title'||G.mode==='travel')?'block':'none';
    if(G.hole&&(G.mode==='play'||G.mode==='final')){
      updateCam(dt);
      R.frame(ctx,V,G);
      if(drag&&G.phase==='aim')drawPull();
      drawProf();drawPutt();drawTrekHud();drawReplay();tutDraw();
    } else if(G.mode==='title'){prof.style.display='none';drawTitle(dt);}
    uiT+=dt;if(uiT>0.12){uiT=0;hudTick();if(G.phase!=='aim'||G.modal||TUT.on){var ce=$('caddie');if(ce&&!ce.hidden)ce.hidden=true;}else if(cad.res&&$('caddie').hidden&&!drag)cadRender();}
  }catch(err){console.error(err);}
  requestAnimationFrame(loop);
}
function drawPull(){
  ctx.setTransform(V.dpr,0,0,V.dpr,0,0);
  var d=drag;ctx.save();ctx.lineCap='round';
  ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=2;ctx.setLineDash([4,6]);ctx.beginPath();ctx.moveTo(d.sx,d.sy);ctx.lineTo(d.px,d.py);ctx.stroke();ctx.setLineDash([]);
  var mx=maxDrag();ctx.strokeStyle='rgba(255,255,255,.28)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(d.sx,d.sy,mx,0,TAU);ctx.stroke();
  ctx.fillStyle='#ffc400';ctx.beginPath();ctx.arc(d.px,d.py,9,0,TAU);ctx.fill();ctx.strokeStyle='#10203a';ctx.lineWidth=2.5;ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.arc(d.sx,d.sy,4,0,TAU);ctx.fill();
  // power arc
  ctx.strokeStyle='#ffc400';ctx.lineWidth=5;ctx.beginPath();ctx.arc(d.sx,d.sy,mx+8,-PI/2,-PI/2+aim.power*TAU);ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=2;for(var tk=1;tk<4;tk++){var ta=-PI/2+tk/4*TAU;ctx.beginPath();ctx.moveTo(d.sx+Math.cos(ta)*(mx+2),d.sy+Math.sin(ta)*(mx+2));ctx.lineTo(d.sx+Math.cos(ta)*(mx+15),d.sy+Math.sin(ta)*(mx+15));ctx.stroke();}
  var pct=Math.round(aim.power*100)+'%';ctx.font='800 26px "Barlow Condensed", sans-serif';ctx.textAlign='center';var tw2=ctx.measureText(pct).width+16;
  ctx.fillStyle='rgba(8,16,34,.85)';ctx.fillRect(d.px-tw2/2,d.py-52,tw2,30);ctx.fillStyle='#ffc400';ctx.fillText(pct,d.px,d.py-29);
  ctx.restore();
}
var windArrow=$('windarrow'),windVal=$('windval');
function puttButton(){
  var b=$('putt-btn'),on=inPuttRange();b.hidden=!on;
  if(on){$('putt-d').textContent=puttDist().toFixed(0);if(!G.puttToast){G.puttToast=true;toast('In putting range. Tap PUTT for the putt meter, or drag back to throw.','info',3.4);}}
}
$('putt-btn').addEventListener('click',function(){startPutt();});
function hudTick(){
  if(!G.hole)return;puttButton();steerUi();
  $('speedcell').hidden=!G.options.speed;if(G.options.speed){var ss=Math.floor(G.speedT||0);$('h-clock').textContent=Math.floor(ss/60)+':'+(ss%60<10?'0':'')+(ss%60);}
  var w=Sim.windAt(G.hole,G.clock,1);
  windArrow.style.transform='rotate('+(Math.atan2(w.y,w.x)*180/PI+90)+'deg)';
  windVal.textContent=w.sp.toFixed(1);
  $('h-time').textContent=fmtTime(G.time);
  drawSky();
  if(G.phase==='aim'&&G.lie){$('h-pin').textContent=Math.round(dist(G.lie,G.hole.basket));updateReadout();}
}

/* ---------- title screen map ---------- */
var titleT=0;
function drawTitle(dt){
  titleT+=dt;
  var c=tctx,w=V.w,h=V.h;
  c.setTransform(V.dpr,0,0,V.dpr,0,0);
  c.fillStyle='#0f1d36';c.fillRect(0,0,w,h);
  var mw=Math.round(w),mh=Math.round(w/360*140),oy=(h-mh)/2;
  c.globalAlpha=0.5;c.drawImage(R.worldMap(mw*2,mh*2),0,oy,mw,mh);c.globalAlpha=1;
  var P=function(o){var p=R.project(o.lon,o.lat,mw,mh);return [p[0],p[1]+oy];};
  c.strokeStyle='rgba(255,196,0,.4)';c.lineWidth=1.2;c.setLineDash([3,5]);
  for(var k=1;k<holes.length;k++){arc(c,P(holes[k-1]),P(holes[k]),1);c.stroke();}
  c.setLineDash([]);
  holes.forEach(function(hh,i){var p=P(hh),pul=0.5+0.5*Math.sin(titleT*2+i);c.fillStyle='#ffc400';c.beginPath();c.arc(p[0],p[1],2.6,0,TAU);c.fill();c.strokeStyle='rgba(255,196,0,'+(0.15+pul*.4)+')';c.lineWidth=1;c.beginPath();c.arc(p[0],p[1],5+pul*4,0,TAU);c.stroke();});
}

/* ---------- boot ---------- */
window.addEventListener('resize',resize);
if(window.ResizeObserver)new ResizeObserver(resize).observe($('stage'));
buildBag();renderBag();
$('mute').setAttribute('aria-pressed',!save.muted);$('mute').classList.toggle('off',save.muted);
applyUis();resize();openTitle();
ambient();
requestAnimationFrame(loop);
window.WDG={finishTour:finishTour,updateHUD:updateHUD,adviceUpdate:adviceUpdate,ghostList:ghostList,openCareer:openCareer,openCourses:openCourses,holeDone:holeDone,careerEnsure:careerEnsure,cad:cad,getPutt:function(){return putt;},puttPos:function(st,t){return puttPos(st,t);},G:G,aim:aim,holes:holes,doThrow:doThrow,startTour:startTour,setupHole:setupHole,startAim:startAim,Sim:Sim,R:R,V:V,save:save,openShop:openShop,release:release,update:update};
})();
