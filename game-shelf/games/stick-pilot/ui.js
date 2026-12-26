{
'use strict';
/* ---------- helpers ---------- */
const $=i=>document.getElementById(i),cl=(v,a,b)=>v<a?a:v>b?b:v,R=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),
 pick=a=>a[Math.floor(Math.random()*a.length)],mix=(a,b,t)=>a+(b-a)*t,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t)},KT=1.944,FT=3.281,
 money=n=>(n<0?'-$':'$')+Math.abs(Math.round(n)).toLocaleString('en-US'),gauss=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.283*Math.random()),
 calm=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- the world: one long strip of country, seen from the side ---------- */
const STRIPS=[
 {n:'Dustbowl Field',x:0,len:700,e:30},{n:'Lake Wobble',x:3000,len:560,e:14},{n:'Pinto Flats',x:6000,len:800,e:40},
 {n:'Goat Ridge',x:9600,len:430,e:150},{n:'Port Dismal',x:13000,len:640,e:16}];
// four worlds share this map. Home is written out here, the other three are in worlds.js. STRIPS always holds the five of the world you are in.
const {WORLDS,bob}=window.StickWorlds,Bots=window.StickBots;WORLDS[0].strips=STRIPS.slice();let WORLD=0,ET=null;const EN=9,WO=()=>WORLD===EN?ET.world:WORLDS[WORLD]; // ET, EN: eternal flight (eternal.js) and its country
function world(w){w=WORLDS[w]||w===EN&&ET?w:0;if(w===WORLD)return;WORLD=w;STRIPS.splice(0,STRIPS.length,...WO().strips)}
const deckAt=x=>WORLD>1?STRIPS.find(s=>s.deck&&Math.abs(x-s.x)<=s.len/2):undefined;
// what holds you up at x: a ship's deck, unless you are below it, or the land
function ground(x){const s=deckAt(x);return s&&!(F&&!F.onG&&F.y<s.e-4)?s.e:land(x)}
function land(x){
 if(WORLD){let h=WO().land(x);for(const s of STRIPS)if(!s.deck){const d=Math.abs(x-s.x)-s.len/2-s.m;if(d<s.w&&h>0)h=mix(s.e,h,sm(d/s.w))}return h}
 let h=42+26*Math.sin(x/410+1)+17*Math.sin(x/173+2)+8*Math.sin(x/71)+195*Math.exp(-(((x-7850)/430)**2))+110*Math.exp(-(((x-11300)/380)**2));
 h-=90*Math.exp(-(((x-4150)/420)**2));
 for(const s of STRIPS){const w=x>s.x&&s.far||s.w||480,d=Math.abs(x-s.x)-s.len/2-(s.m||70);if(d<w)h=mix(s.e,h,sm(d/w))}
 return Math.max(0,h)}
// skill missions: at = home strip, or a strip that is only there during the mission. up = takeoff: climb this many feet above the runway.
// wind in metres a second along your nose (minus = headwind). lv = the level that opens it.
const STAMP={n:'Postage Stamp',x:1500,len:215,e:46,m:16,w:150},EAGLE={n:'Eagle Top',x:7850,len:250,e:320,m:10,w:130,far:600};
const SK={
 headUp:{lv:1,pay:75,at:1,up:500,wind:-25,turb:3.2,t:'Headwind takeoff',why:'Nearly 50 knots of wind on your nose. The wings fill early and the plane jumps off the ground before you are ready. The higher you go, the harder it blows.',tip:'Hold the nose down until you have speed to spare.'},
 headDown:{lv:1,pay:125,at:1,wind:-25,turb:3.2,t:'Headwind landing',why:'You barely move over the ground. Near the runway the wind drops away, and it takes your airspeed with it.',tip:'Come in faster than usual and keep some power on until you are over the runway.'},
 tailUp:{lv:2,pay:125,at:1,skip:215,up:500,wind:21,turb:2.2,t:'Tailwind takeoff',why:'The wind pushes from behind, so the wings feel less speed than the wheels do. You need far more runway, somebody has parked a tractor on the first third of it, and there is a lake after it.',tip:'Watch the airspeed, not the ground. Climb gently: the wind behind you gets stronger as you go up.'},
 tailDown:{lv:2,pay:200,at:1,wind:12,turb:1.8,t:'Tailwind landing',why:'The wind carries you down the runway and will not let you stop. The lake is still there.',tip:'Touch down at the very start of the runway, then power to zero.'},
 shortUp:{lv:2,pay:125,at:STAMP,up:400,wind:-5,turb:1.2,t:'Short runway takeoff',why:'A quarter of the runway you are used to. Touch the grass at the end and you have failed.',tip:'Full power at once. Lift the nose at 60 knots, not before and not after.'},
 shortDown:{lv:2,pay:200,at:STAMP,wind:-5,turb:1.2,t:'Short runway landing',why:'You have a few seconds of runway. Too fast and you run off the end. Too slow and you drop out of the sky.',tip:'Aim for the near end, 60 knots, and cut the power as you cross it.'},
 topUp:{lv:3,pay:175,at:EAGLE,skip:150,up:400,wind:12,turb:1.6,t:'Mountaintop takeoff',why:'A cliff at each end, and the examiner parked you near one of them. The wind comes from behind and pours down the far side, so you drop off the edge before you fly.',tip:'When you drop, push the nose down for speed first, then climb. Pulling up is what kills you.'},
 topDown:{lv:3,pay:300,at:EAGLE,wind:-8,turb:1.6,t:'Mountaintop landing',why:'The air sinks just before the cliff. Come in low and you meet the mountain. Come in high and you fly off the other side.',tip:'Stay above the runway height all the way in, and add power when the air drops you.'},
 refuel:{lv:2,pay:200,at:2,wind:-6,turb:1,t:'Refuel in the air',how:'Fill the tank from the tanker.',why:'A tanker flies ahead of you with a hose out the back. Hold your nose in the basket at the end of the hose and the fuel flows. Pass this and a tanker meets you on your longest fares, at half the hangar price.',tip:'Get level with the basket first, then creep up on it. Touch the tanker itself and that is that.',tank:1},
 loop:{lv:2,pay:150,at:2,loops:2,plane:7,wind:-4,turb:.8,t:'Loop the loop',how:'Two loops. Any size.',why:'Right over the top and back to where you were. The examiner brings a trick plane for this one, so you can try it before you buy it.',tip:'Full power and 80 knots. Then hold Nose up and do not let go until you see the ground come round again.'},
 /* the other worlds' tests (w = the world). Passed once, kept for good like a rating. first: nobody hires you there until you have it.
  * band: hold a height until x = end. drops: how many circles, need = how many crates must land close. */
 isleDown:{w:1,first:1,lv:2,pay:150,at:1,wind:-7,turb:2.2,t:'Island landing',why:'A short runway with the sea at both ends. Come in low and you are swimming. Come in long and you are swimming.',tip:'Aim for the near end of the runway, about 60 knots, and cut the power as you cross the beach.'},
 hotair:{w:1,lv:2,pay:175,at:2,wind:5,turb:2.4,need:80,band:208,start:6700,end:8100,t:'Over the volcano',how:'Hold the dashed line for 8 seconds in every 10, all the way across.',why:'The volcano throws hot air straight up. It lifts you, shakes you, then drops you on the far side. Mission command wants you at one height the whole way.',tip:'Before the smoke, get ready to cut the power. After it, get ready to put it all back.'},
 airdrop:{w:1,lv:2,pay:175,at:2,wind:6,turb:1,drops:[3750,4350,4950],need:2,start:3000,high:55,t:'Air drop',how:'Land two of three crates on the red or right beside it.',why:'Three rafts in the water and three crates in the back. This is how the crate fares work, without the angry customer.',tip:'The yellow marker shows where a crate will land. Press Drop when it touches the circle. Low is more exact.'},
 shipDown:{w:2,first:1,lv:3,pay:250,at:3,wind:-9,turb:1.3,t:'Ship landing',how:'Stop on the deck without touching the net.',why:'The deck is short and it goes up and down. The wires on the first two thirds stop you dead. Miss them with the power off and the net at the end catches you, and the examiner fails you for it.',tip:'Put the wheels down early. If the deck crew shout that you missed, full power at once: the net drops and you go round.'},
 shipUp:{w:2,lv:3,pay:175,at:4,up:300,wind:4,turb:1.2,t:'Ship takeoff',why:'The catapult throws you off the front and then the deck is gone. The wind is behind you today, so you leave with nothing to spare.',tip:'Full power fires the catapult. Nose almost level off the front, let the speed build, then climb.'},
 traffic:{w:2,lv:3,pay:225,at:3,wind:-4,turb:.8,band:-1,start:4300,end:8200,t:'Crowded sky',how:'Hold the level you are given for 7 seconds in every 10, and hit nobody.',why:'Four of you in one stretch of sky, some coming the other way. Halfway along, mission command moves you to a new level, and somebody is in between.',tip:'Before you change level, look at the map. Let the one coming at you go past, then cross.'},
 skyDown:{w:3,first:1,lv:4,pay:300,at:2,wind:-6,turb:1.6,t:'Sky landing',how:'Stop on the deck without touching the net.',why:'A ship in the sky, going up and down, with nothing under it but cloud. Too low and you fly into its side.',tip:'Stay a little higher than the deck until you are over the end of it. Then the wires do the rest.'},
 skyfuel:{w:3,lv:4,pay:250,at:4,wind:-8,turb:1.7,tank:1,t:'Refill in the sky',how:'Fill the tank from the tanker.',why:'There is nowhere to land for fuel up here, and the air is rough. Pass this and a tanker meets you on your longest fares, in every world, at half the hangar price.',tip:'Get level with the basket first, then creep up on it. When it bumps, wait. Do not chase it.'},
 skydrop:{w:3,lv:4,pay:225,at:2,wind:7,turb:1.3,drops:[4000,4650,5300],need:2,start:3250,high:55,t:'Balloon drop',how:'Land two of three crates on the red or right beside it.',why:'Three rafts hanging from balloons. A crate that misses falls for a very long time.',tip:'Same as at sea: marker on the circle, then drop. Fly close above the rafts, but not into the balloons.'}};
const tests=w=>Object.keys(SK).filter(k=>(SK[k].w||0)===w),firstOf=w=>tests(w).find(k=>SK[k].first),hired=()=>!S.world||NET||S.rate[firstOf(S.world)]||seenIn(S.world)>0,master=w=>w>0&&tests(w).every(k=>S.rate[k]);
// rings on a fare: the course each customer would like. dy = heights above the land, turn about. r = half the height of a ring.
const COURSE={
 calm:{t:'a gentle line',why:'the ride feels smoother with each one',dy:[72,78],gap:330,r:16,ask:'See the rings? That is the way there. I feel better every time we go through one.',yes:'That was lovely. I may never complain again.',no:'Were we meant to go through those?'},
 wild:{t:'up, down, up, down',why:'each one is a stomach drop',dy:[50,98],gap:380,r:18,ask:'See those rings? High one, low one. Do NOT be gentle.',yes:'AGAIN! I left my stomach at the third one!',no:'You missed some. I noticed.'},
 low:{t:'low and direct',why:'each one takes 3 seconds off the clock',quiet:'nobody sees you down there',dy:[32,32],gap:330,r:14,ask:'Stay low, through the rings. It is the short way. Miss one and I start to worry.',yes:'You know the short way. Good.',no:'That was not the short way.'}};
// how much each customer minds a rough ride (the parachute meter). Not listed = never jumps
const NERVE={nervous:1,star:.8,boss:.8,money:.8,lesson:.65,heavy:.65,hurry:.55,medic:.55,shady:.45,parcel:.45};
COURSE.level={...COURSE.calm,dy:[0,0],gap:400,r:12};COURSE.test={dy:[75,75],gap:300,r:16};COURSE.drop={t:'low, to the circles',why:'the line is the right height to drop from',dy:[48,48],gap:360,r:15,ask:'Follow the rings. That is a good height to drop from.',yes:'Every ring. You could do this for a living.',no:'You wandered off the line a bit.'};
COURSE.show={t:'fast, checkpoint to checkpoint',why:'',dy:[46,64],gap:430,r:18,ask:'Full power on zero! First over the line wins. Loop where it says LOOP, and do not touch anybody.'};
const RIDE={race:'show',thrill:'wild',film:'wild',hurry:'low',medic:'low',shady:'low',parcel:'low',drop:'drop',show:'show'},course=j=>COURSE[RIDE[j.type]||'calm'];
const slope=x=>WORLD>1&&!land(x)?0:(land(x+2)-land(x-2))/4;
const stripAt=x=>STRIPS.findIndex(s=>Math.abs(x-s.x)<=s.len/2);
const nearest=(x,not=-1)=>STRIPS.map((s,i)=>i).filter(i=>i!==not).sort((a,b)=>Math.abs(STRIPS[a].x-x)-Math.abs(STRIPS[b].x-x))[0];

const WX={
 breezy:{t:'Breezy',why:'Steady wind with some bumps.',wind:6,turb:1.1,pay:1},
 windy:{t:'Strong gusts',why:'The wind will shove your nose around, worst near the ground.',wind:11,turb:2,pay:1.25},
 fog:{t:'Fog',why:'You will not see the hills until you are nearly in them. Watch the map.',wind:4,turb:.8,fog:1,pay:1.35},
 ice:{t:'Icing clouds',why:'Ice makes you heavy and steals lift. Stay below the grey deck.',wind:7,turb:1.3,ice:1,pay:1.35},
 storm:{t:'Thunderstorm',why:'Storm cells push you at the ground. Lightning lives inside them.',wind:12,turb:2.1,storm:1,pay:1.8,need:'storm'},
 night:{t:'Night',why:'Dark hills, lit runways. Only the map shows what is ahead.',wind:6,turb:1.2,night:1,pay:1.6,need:'night'}};
const FARE={
 nervous:{t:'Terrified of flying',why:'Tips big if you keep it smooth. Tips nothing if you throw them around.'},
 hurry:{t:'In a hurry',why:'Pays half again if you beat the clock. Docks you if you are late.'},
 heavy:{t:'Far too much luggage',why:'Good fare, but the plane is heavy: longer takeoff, faster landing.',pay:1.3},
 shady:{t:'Will not say why',why:'Triple fare, but only at the strip they asked for. Whatever the tower says.',pay:3},
 thrill:{t:'Wants a wild ride',why:'Tips for every stomach drop. Hates a boring flight.'},
 drop:{t:'Crates to drop',why:'Press Drop to push a crate out over each circle. The nearer the middle, the more you are paid. The yellow marker shows where it will land, give or take a gust.',pay:2},
 rescue:{t:'Stuck and waving',why:'Hover low over them until the rope has them, then bring them home. Only the helicopter can.',pay:2.4},
 show:{t:'Air race',why:'Four trick planes, one course, all at once. Loop after every ring that says LOOP. First over the line wins. Do not fly into anybody.',pay:2.6},
 boss:{t:'Business trip',why:'Double fare. Tips if you beat the clock without spilling their coffee.',pay:2,comfort:2},
 star:{t:'Famous',why:'Triple fare. Smooth ride and soft landing, or they tell everybody.',pay:3,comfort:5},
 medic:{t:'Carrying a very cold box',why:'Beat the clock or the box is no good to anyone.',pay:1.7,goal:'Arrive before the clock runs out'},
 parcel:{t:'Has a parcel that ticks',why:'Land where Sal said, whatever the tower says.',pay:2.2,goal:'Land at the strip Sal asked for'},
 lesson:{t:'Watching your landing',why:'Forty years of flying, and an opinion on all of it.',pay:1.3,goal:'Touch down softer than 400 feet a minute'},
 money:{t:'Counting something',why:'Bumps make them lose count. They hate losing count.',pay:2,goal:'Keep the ride smooth'},
 film:{t:'Filming the whole thing',why:'Dives, drops, stalls. Then land it, for the ending.',pay:1.8,goal:'Give them a wild ride'}};
const CLOCK=['hurry','boss','medic'],strict=j=>j.type==='shady'||j.type==='parcel';
/* planes: pw power, dr drag, wing lift, vn top speed, soft bump size, tough gear, wear, safe odds of dying */
const PLANES=[
 {n:'The Beater',c:0,lv:1,why:'It came with the hangar. Nobody knows how old it is.',pw:1,dr:1,wing:1,vn:1,soft:1,tough:1,wear:1,safe:1,comf:0,seats:1,tank:100,bars:[2,1,0]},
 {n:'Sky Dart',c:1500,lv:2,why:'Fast. Beats every clock. Small wings, so it also lands fast.',pw:1.4,dr:.72,wing:.88,vn:1.25,soft:.95,tough:1,wear:1,safe:.95,comf:1,seats:1,tank:115,bars:[4,1,1]},
 {n:'Old Faithful',c:2200,lv:2,why:'Two pairs of wings and thick wheels. Lands slowly, breaks rarely, and people walk away from it.',pw:1.2,dr:1.05,wing:1.25,vn:.95,soft:.75,tough:1.45,wear:.5,safe:.45,comf:1,seats:2,tank:120,bars:[2,5,1]},
 {n:'The Duchess',c:4500,lv:3,why:'Two engines and three proper seats. Whole groups will book you.',pw:1.4,dr:.8,wing:1.02,vn:1.15,soft:.6,tough:1.2,wear:.75,safe:.7,comf:3,seats:3,tank:150,bars:[3,3,4]},
 {n:'Stick Jet',c:9000,lv:5,why:'Four seats and no propeller. Flaps drop when you cut the power. The fastest way to anywhere, including the ground.',pw:1.9,dr:.55,wing:.86,vn:1.5,soft:.55,tough:1.15,wear:.9,safe:.7,comf:4,seats:4,tank:210,bars:[5,3,5]},
 {n:'The Stork',c:2800,lv:2,why:'A flying shed with doors in the floor. Carries five crates instead of three, and crates pay the most here. Slow, steady, hard to break.',pw:1.35,dr:1.05,wing:1.15,vn:1,soft:.7,tough:1.35,wear:.7,safe:.55,comf:0,seats:2,tank:150,crates:5,bars:[2,4,1]},
 {n:'The Whirligig',c:3600,lv:3,heli:1,why:'A helicopter. No runway needed, and it can hover, so people who are stuck will call you. Slower than the planes, thirsty, and the wind pushes it about.',pw:1,dr:1,wing:1,vn:.8,soft:.8,tough:1.1,wear:.9,safe:.75,comf:1,seats:2,tank:140,bars:[2,3,2]},
 {n:'The Corkscrew',c:3200,lv:3,trick:1,el:2.1,why:'A trick plane. One seat, big engine, and it goes right over the top. Buy it and you can enter air races: four planes, one course, loops on the way.',pw:1.9,dr:.9,wing:1.12,vn:1.3,soft:.75,tough:1.1,wear:1.15,safe:.8,comf:0,seats:1,tank:120,bars:[5,2,0]}];
const INSIDE={seats:{t:'Seats with padding',c:350,why:'The old one was a bucket.'},snack:{t:'Snack trolley',c:500,why:'It only rolls backwards when you climb.'},quiet:{t:'Soundproofing',c:700,why:'They can no longer hear the engine, or you.'},loo:{t:'A toilet',c:900,why:'You will never clean that seat again.'}};
/* contacts: do three jobs their way and you get the favour for as long as they are alive */
const CON={
 nell:{n:'Nurse Nell',lv:2,type:'medic',job:'Flies cold boxes between clinics. Always late, never her fault.',perk:'Medics wait at every strip. You are much likelier to live through a crash.'},
 sal:{n:'Big Sal',lv:3,type:'parcel',job:'Sends parcels. Do not shake them.',perk:'Sal knows somebody. Every fine is half price.'},
 crabb:{n:'Captain Crabb',lv:3,type:'lesson',job:'Retired pilot. Rides along to judge your landings.',perk:'Crabb brags about you. Every fare that ends softer than 400 feet a minute pays $40 more.'},
 penny:{n:'Penny Banks',lv:4,type:'money',job:'Runs the bank. Travels with the cash.',perk:'Friends at the bank. Planes and cabin fittings cost 15% less.'},
 rex:{n:'Rex Reel',lv:4,type:'film',job:'Makes films about crashes. Hopes for a good one.',perk:'You are in the film. Every fare is 10% higher.'}};
const GEN=['',' Junior',' the Third',' the Fourth',' the Spare'],conName=k=>CON[k].n+GEN[Math.min(4,(S.con[k]||{}).gen||0)],trust=k=>(S.con[k]||{}).t||0,perk=k=>trust(k)>=3;
const P=()=>PLANES[S.plane],comfy=()=>P().comf+Object.keys(S.inside).length,off=c=>Math.round(c*(perk('penny')?.85:1)),fineOf=v=>perk('sal')?v/2:v,msN=()=>Object.keys(S.ms).length,trusted=()=>Object.keys(CON).filter(perk).length;
/* levels */
const LV=[null,{n:'Nobody'},
 {n:'Local flyer',cash:150,need:[['Fares delivered',()=>S.fares,3]],gives:'Nurse Nell has your number. The Sky Dart and Old Faithful are for sale.'},
 {n:'Bush pilot',cash:300,need:[['Fares delivered',()=>S.fares,8],['Milestones',msN,3]],gives:'Big Sal and Captain Crabb want to meet you. The Duchess is for sale.'},
 {n:'Charter captain',cash:600,need:[['Fares delivered',()=>S.fares,15],['Own a better plane than The Beater',()=>S.plane||!NET&&Object.keys(HG().own).length?1:0,1],['Pass a storm or night test',()=>Object.keys(S.rate).length,1]],gives:'Penny Banks and Rex Reel want to meet you.'},
 {n:'Airline of one',cash:1000,need:[['Fares delivered',()=>S.fares,25],['Milestones',msN,7],['Contacts who trust you fully',trusted,1]],gives:'The Stick Jet is for sale.'},
 {n:'Legend',cash:2500,need:[['Fares delivered',()=>S.fares,40],['Contacts who trust you fully',trusted,3],['Own the Stick Jet',()=>S.plane===4||mine(4)?1:0,1]],gives:'Dustbowl Field has put up a statue of you. It is not very detailed.'}];
const seenIn=w=>Object.keys(S.seen).filter(k=>Math.floor(k/10)===w).length;
const ready=()=>LV[S.level+1]&&LV[S.level+1].need.every(n=>n[1]()>=n[2]);
/* milestones: c = {o ending, f flight, j job, down on a runway, paid} */
const MS=[['first','First fare','Get somebody where they were going',50,c=>c.paid],['feather','Like a feather','Touch down softer than 200 feet a minute',100,c=>c.down&&c.f.maxSink*196.85<200],
 ['night','Night owl','Deliver a fare in the dark',150,c=>c.paid&&c.f.wx.night],['storm','Storm chaser','Deliver a fare through a thunderstorm',150,c=>c.paid&&c.f.wx.storm],
 ['glider','Glider pilot','Land on a runway with a dead engine',200,c=>c.down&&c.f.eng==='dead'],['belly','Who needs wheels','Stop on a runway after the wheels fold',150,c=>c.down&&c.f.noGear],
 ['ice','Flying ice cube','Land with ice on the wings',150,c=>c.down&&c.f.ice>.25],['fumes','On fumes','Land with almost no fuel',150,c=>c.down&&c.f.fuel<6],
 ['closed','Selective hearing','Land on a closed runway and live',100,c=>c.down&&c.o.strip===c.f.closed],['goose','Sorry, goose','Hit a goose and still land',100,c=>c.down&&c.f.birds&&c.f.birds.hit],
 ['swim','Strong swimmer','Put it in the lake and swim out',100,c=>c.o.wet&&!c.o.dead],['all','Been everywhere','Land at all five strips at home',300,()=>seenIn(0)>4],['isles','Island hopper','Land on all five islands of The Coconuts',300,()=>seenIn(1)>4],['wire','Caught the wire','Land on a ship at sea',200,c=>c.down&&WORLD===2&&c.o.strip>0],['cloud','Nowhere to fall','Land on a ship in the sky',250,c=>c.down&&WORLD===3],['bull','Special delivery','Land a crate in the middle of the circle',150,c=>c.f.bulls>0],['level','Good listener','Hold the height mission command gave you, nearly all the way',150,c=>c.down&&c.f.lv&&c.f.lv.all>4&&c.f.lv.in/c.f.lv.all>.9],['rope','Hold on tight','Rescue somebody with the helicopter',200,c=>c.paid&&c.j.type==='rescue'],
 ['streak','Ten in a row','Ten flights, ten runways, no crashes',400,()=>S.streak>9],['clean','Model citizen','Pass three inspections',300,()=>S.passes>2],
 ['eyes','Eagle eyes','Find eight different faults in inspections',300,()=>Object.keys(S.found).length>7],['book','Perfect sign-off','Get every part right in an inspection',150,()=>S.perfect>0],
 ['rich','Real money','Earn $5,000 in total',300,()=>S.earned>=5000],['skills','Show-off','Pass every skill mission at home',300,()=>tests(0).every(k=>S.skill[k])],['local','One of the locals','Pass every test in one of the other worlds',300,()=>[1,2,3].some(master)],['net','Fish','Get caught by the net at the end of a deck',25,c=>c.f.net===1],['rings','Threading the needle','Fly through every ring on one fare',150,c=>c.down&&c.f.hoops.length>2&&c.f.hit===c.f.hoops.length],['ghost','Faster than yourself','Beat your own ghost on a route',150,c=>c.f.beat],['loop','Upside down','Go right round in a loop, and land',100,c=>c.down&&c.f.loops],['show','First over the line','Win an air race, and land it',300,c=>c.down&&c.f.place===1],['jumper','Their stop','Somebody jumps out of your plane',50,c=>c.f.jumped],['ufo','They let you go','Get out of a beam that had hold of you, and land',200,c=>c.down&&c.f.esc],['sip','Long drink','Fill up from the tanker on a fare',150,c=>c.down&&c.f.drank>25],['undertaker','Loyal customer','Hold five funerals',50,()=>S.graves.length>4]];
const UP={tank:{t:'Bigger fuel tank',c:400,why:'Half again as much fuel, so a divert does not leave you gliding.'},
 gear:{t:'Bush landing gear',c:500,why:'Takes a harder thump before the wheels fold.'},
 deice:{t:'De-icing boots',c:450,why:'Ice builds up at a quarter of the speed.'}};
const FIRST=['Bud','Mabel','Otis','Fern','Walt','Peg','Gus','Ada','Hank','Lou','Vera','Clem','Iris','Moe','Trudy','Earl'],LAST=['Twigg','Sticks','Lines','Spindle','Reed','Thinn','Poole','Wick','Bones','Dash'];
const name=()=>pick(FIRST)+' '+pick(LAST);

/* ---------- saved state: everything the company owns lives in S ---------- */
let S,tab='jobs';const TOUCH=matchMedia('(hover:none) and (pointer:coarse)').matches;
// The license belongs to the player, not the company: a skill passed is kept for good, and every new company starts with the pay for it.
const PAY=[0,100,150,250],bonus=n=>PAY.slice(0,n+1).reduce((a,v)=>a+v,0);let had=0;
const licensed=()=>{try{had=Math.max(had,cl(+localStorage.getItem('sp:license')||0,0,3))}catch(e){}return had};
const license=n=>{had=Math.max(licensed(),n);try{localStorage.setItem('sp:license',had)}catch(e){}};
// so do the storm and night ratings
let rated={};const ratings=()=>{try{Object.assign(rated,JSON.parse(localStorage.getItem('sp:ratings')||'{}'))}catch(e){}return{...rated}};
const rate=r=>{rated={...ratings(),...r};try{localStorage.setItem('sp:ratings',JSON.stringify(rated))}catch(e){}};
// your fastest flight on each route, kept for good: {t seconds, k plane, p pilot, d: x,y for every second in the air}
let best={};const ghosts=()=>{try{Object.assign(best,JSON.parse(localStorage.getItem('sp:ghosts')||'{}'))}catch(e){}return best},gk=(a,b)=>(WORLD?WORLD+':':'')+a+'>'+b,ghost=(a,b)=>ghosts()[gk(a,b)];
const keepGhost=(a,b,g)=>{ghosts()[gk(a,b)]=g;try{localStorage.setItem('sp:ghosts',JSON.stringify(best))}catch(e){}};
const raceG=(g,s)=>{const n=g.d.length/2-1,i=cl(Math.floor(s),0,n),k=Math.min(n,i+1),q=cl(s-i,0,1),X=j=>g.d[j*2],Y=j=>g.d[j*2+1];return{x:mix(X(i),X(k),q),y:mix(Y(i),Y(k),q),th:k>i?Math.atan2(Y(k)-Y(i),Math.max(8,Math.abs(X(k)-X(i)))):0,home:s>=g.t}};
// seconds you are ahead of the ghost (minus = behind): when was it where you are now?
const lead=f=>{const g=f.ghost,d=Math.sign(STRIPS[f.to].x-STRIPS[f.from].x),n=g.d.length/2;for(let i=0;i<n;i++)if((g.d[i*2]-f.x)*d>=0){const a=i?g.d[i*2-2]:g.d[0],w=Math.abs(g.d[i*2]-a);return(i?i-1+(w?Math.abs(f.x-a)/w:1):0)-f.air}return g.t-f.air};
// The planes you have bought are yours for good, whoever is flying and whatever the bank does. Crash one, or go broke, and it is a wreck:
// it flies again after FIX paid fares in something else, or for a fifth of its price. own = {plane: fares still to fly}. jar = money only a plane can
// have: half of a fare when you choose to put it away, and the life insurance of every pilot who dies. The bank cannot touch either.
const FIX=3;let hold=null;const HG=()=>{if(!hold){hold={own:{},jar:0,top:1};try{const v=JSON.parse(localStorage.getItem('sp:hangar')||'{}');for(const k in v.own||{})if(PLANES[k]&&+k)hold.own[k]=cl(+v.own[k]||0,0,FIX);hold.jar=Math.max(0,Math.round(+v.jar)||0);hold.top=cl(+v.top||1,1,99)}catch(e){}}return hold};
const keepHG=()=>{try{localStorage.setItem('sp:hangar',JSON.stringify(HG()))}catch(e){}};
const mine=k=>!NET&&HG().own[k]!==undefined,wrecks=()=>NET?[]:Object.keys(HG().own).filter(k=>HG().own[k]>0),wreck=k=>{if(+k){HG().own[k]=FIX;keepHG()}},wreckAll=()=>{for(const k in HG().own)HG().own[k]=FIX;keepHG()};
const fares=n=>n+(n===1?' fare':' fares'),lifeCover=n=>n?Math.min(500,50+100*n):0;
// a pilot dies: what they brought home decides what the insurance pays, so nobody gains by crashing a new pilot
function insure(old){const n=S.pfares||0,v=lifeCover(n);S.pfares=0;if(NET)return'';HG().jar+=v;keepHG();return v?`<p><b>${old}'s life insurance puts ${money(v)} in the plane jar.</b> They delivered ${fares(n)}. The bank cannot touch it.</p>`:`<p>${old} never delivered a fare, so the life insurance pays nothing.</p>`}
// a crash counts from the moment you hit the ground: close the game before the report and you find it waiting for you
const owe=()=>{const f=F;if(!f||NET||!f.job||f.exam||f.en||f.race)return;S.pend={from:f.from,to:f.to,job:f.job,wx:f.wx,over:f.over,pdead:f.pdead,jumped:f.jumped};save()};
function payUp(){const p=S.pend;begin({from:p.from,to:p.to,wx:p.wx,job:p.job});F.over=p.over;F.pdead=p.pdead;F.jumped=p.jumped;finish();return 1}
// each plane keeps its own wear, faults and sticker while another one flies
const COND=['eng','gear','frame','bugs','cert','grounded','insp'];
function swap(k,ruined){const c=S.cond=S.cond||{};if(ruined)delete c[S.plane];else c[S.plane]=Object.fromEntries(COND.map(q=>[q,S[q]]));S.plane=+k;Object.assign(S,{eng:+k?100:72,gear:+k?100:82,frame:+k?100:85,bugs:[],cert:false,grounded:false,insp:5},c[k]);S.check=null;S.fuel=Math.min(S.fuel,tank());S.jobs=null}
const prize=j=>Math.max(10,Math.round(j.pay*.1/5)*5);
const fresh=(n=licensed(),r=ratings())=>({id:Date.now(),had:n,open:0,cash:600+bonus(n),rep:2.5,at:0,world:0,flights:0,pilot:name(),pflights:0,exam:n,rate:r,skill:{},fuel:100,eng:72,gear:82,frame:85,mech:false,up:{},graves:[],examiners:0,insp:4,cert:false,grounded:false,plane:0,inside:{},level:1,fares:0,earned:0,con:{},ms:{},seen:{},streak:0,passes:0,bugs:[],check:null,found:{},perfect:0,jobs:null});
const load=v=>{const n=Object.assign(fresh(0,{}),v);if(n.exam)license(n.exam);if(Object.keys(n.rate).length)rate(n.rate);n.rate=ratings();if(v&&v.fares===undefined&&v.flights)n.fares=Math.floor(v.flights*.6);if(!PLANES[n.plane])n.plane=0;if(n.plane&&!NET&&HG().own[n.plane]===undefined){HG().own[n.plane]=0;keepHG()}return n};
// the shelf's save kit: keeps backups, and lists the company under Continue. A company nobody has flown for is not worth keeping.
const GS=window.GameSave;GS.whoMoves=()=>[]; // one player: nobody to alert
let NET=null; // set while playing online (online.js)
const save=()=>{if(NET)return NET.save();if(S.exam>S.had||S.open||S.flights||S.graves.length)GS.saveLocal({s:S},{label:S.pilot+', '+(S.exam<3?'student pilot':LV[S.level].n),detail:S.exam<3?`Test ${S.exam+1} of 3`:`${money(S.cash)}, ${S.flights} flight${S.flights===1?'':'s'}`});else GS.clearLocal();dispatchEvent(new CustomEvent('stickpilot:change',{detail:{cash:S.cash,flights:S.flights}}))};
const saved=()=>{const v=GS.loadLocal();return v&&v.payload&&v.payload.s};
S=saved()?load(saved()):fresh();
// the score pad: a career is written down when it ends (the bank closes it) or reaches the top
function result(won){if(NET)return;let me={};try{me=JSON.parse(localStorage.getItem('arcade:profile'))||{}}catch(e){}let cid='';try{cid=localStorage.getItem('arcade:cid')||''}catch(e){}
 const detail={type:'arcade:result',v:1,game:'stick-pilot',matchId:'local-'+S.id,mode:'bots',rounds:S.flights,players:[{name:me.name||'You',cid,bot:false,local:true,place:1,won,score:S.fares}]};
 try{if(parent!==window)parent.postMessage(detail,'*')}catch(e){}dispatchEvent(new CustomEvent('arcade:result',{detail}))}
const tank=()=>P().tank*(S.up.tank?1.5:1),full=f=>f.exam||f.en?100:tank(); // full: the tank of the plane you are in now

/* ---------- sound ---------- */
let A=null,muted=false;
const flight=()=>F;
function audio(){if(A){A.c.resume();return}try{
 const c=new (window.AudioContext||window.webkitAudioContext)(),m=c.createGain();m.gain.value=.5;m.connect(c.destination);
 const o=c.createOscillator(),lp=c.createBiquadFilter(),eg=c.createGain();o.type='sawtooth';lp.frequency.value=380;eg.gain.value=0;o.connect(lp).connect(eg).connect(m);o.start();
 const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const n=c.createBufferSource(),bp=c.createBiquadFilter(),wg=c.createGain();n.buffer=b;n.loop=true;bp.type='bandpass';bp.frequency.value=600;wg.gain.value=0;n.connect(bp).connect(wg).connect(m);n.start();
 const h=c.createOscillator(),hg=c.createGain();h.type='square';h.frequency.value=520;hg.gain.value=0;h.connect(hg).connect(m);h.start();
 A={c,m,o,eg,wg,bp,hg,b}}catch(e){A=null}}
function burst(len,vol,f){if(!A)return;const s=A.c.createBufferSource(),q=A.c.createBiquadFilter(),g=A.c.createGain(),t=A.c.currentTime;s.buffer=A.b;q.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(q).connect(g).connect(A.m);s.start(t,R(),len)}
function hum(){if(!A)return;const F=AX?AX.sound():flight(),t=A.c.currentTime,on=F&&!F.over&&!paused;
 A.m.gain.setTargetAtTime(muted?0:.5,t,.05);A.o.frequency.setTargetAtTime(on?38+F.rpm*62:30,t,.08);
 A.eg.gain.setTargetAtTime(on&&F.rpm>.02?.1+.16*F.rpm:0,t,.08);A.wg.gain.setTargetAtTime(on?cl(F.V/80,0,1)**2*.35+F.shake*.05:0,t,.1);
 A.hg.gain.setTargetAtTime(on&&F.warn&&(F.t*6%1<.5)?.05:0,t,.01)}

/* ---------- flight ---------- */
let F=null,paused=false;const keys={up:0,down:0,more:0,less:0};
function weather(k,from,to){const w={...WX[k],k},sg=Math.random()<.5?-1:1,x0=STRIPS[from].x,x1=STRIPS[to].x;w.wind*=sg*R(.75,1.2);w.cells=[];
 if(w.storm)for(let i=0;i<2;i++)w.cells.push({x:mix(x0,x1,i?R(.62,.75):R(.3,.45)),r:R(280,380),v:w.wind*.3});return w}
function begin(o){ // o: from,to,wx,job,exam,level
 world(o.en?EN:o.exam?SK[o.exam]&&SK[o.exam].w||0:S.world);if(WORLD>1)bob(STRIPS,0);
 const s=STRIPS[o.from],dir=o.dir||(STRIPS[o.to].x>=s.x?1:-1);
 const own=o.race?7:o.exam||o.en?(SK[o.exam]||{}).plane||0:S.plane,pl=PLANES[own];F={P:pl,kind:own,show:!!o.race||!!o.job&&o.job.type==='show',loops:0,loopT:-9,rot:0,pull:0,due:0,sp:[],pen:0,legs:[],loopsOk:0,en:null,race:o.race||null,cargo:!!o.job&&o.job.type==='drop',heli:!o.exam&&!o.race&&!o.en&&!!P().heli,lv:null,planes:[],crates:[],load:0,targets:[],bulls:0,res:null,cat:0,wire:0,spin:1,hold:NET||o.job&&o.job.type==='show'?4:0,party:o.job?o.job.party||0:0,t:0,x:s.x-dir*(s.len/2-35),y:s.e,vf:0,vy:0,th:0,om:0,dir,turn:0,elev:0,thr:0,rpm:0,trim:.045,ice:0,gust:0,lift:0,V:0,n:1,shake:0,
  onG:true,flown:false,still:0,eng:'ok',engT:0,armed:false,out:false,fuel:S.fuel,wE:S.eng,wG:S.gear,wF:S.frame,mass:1,comfort:100,thrill:0,
  from:o.from,to:o.to,target:o.to,wx:o.wx,job:o.job||null,exam:o.exam,ev:[],obst:[],birds:null,traffic:null,door:0,blind:0,shear:null,parts:[],dolls:[],hurt:{pow:1,rough:0,leak:0,sag:0,woozy:0},bug:null,
  hoops:[],hit:0,miss:0,nerve:100,cw:100,calmT:0,jumped:false,chutes:[],ufo:null,alien:0,esc:0,tanker:null,drank:0,air:0,rec:[],ghost:null,pops:[],over:null,overT:0,warn:false,rip:false,noGear:false,flash:0,said:{},closed:-1,best:99,time:0,pdead:false,stallT:0};
 q.length=0;msgT=0; // clear old radio calls before the new flight adds its own
 if(o.job){F.mass=(o.job.type==='heavy'?1.24:1)+F.party*.05;plan();if(!o.race)mission(o)}
 if(s.deck&&!F.heli&&(!o.exam||SK[o.exam].up))F.cat=1;
 if(o.race){F.fuel=100;F.wE=F.wG=F.wF=95;F.ev=[];F.end='none';F.bug=null;F.alien=0;F.meet=false;F.stage=o.race.map(h=>({...h,ok:0}));F.hoops=F.stage.concat(rings(F.job,F.from,F.to,F.wx).filter(h=>h.down));showtime()}
 if(o.level)F.lv={...o.level,in:0,all:0,on:0};if(o.job&&!o.race){F.hoops=rings(F.job,F.from,F.to,F.wx,F.lv,F.res);F.share=share(F.hoops.length);F.ringPay=ringPay(F.job,F.hoops.length);if(F.show){F.stage=markLoops(F.hoops.filter(h=>!h.down));showtime();pack()}}
 if(NET){F.ghost=null;if(!o.race)F.alien=NET.alien()}
 if(o.exam){F.fuel=70;F.wE=F.wG=F.wF=90;examSetup(o.exam);testRings(o.exam)}
 if(o.en)ET.setup(F);$('app').classList.toggle('endless',!!o.en);
 cam.s=0;
 $('dash').hidden=$('top').hidden=$('goal').hidden=false;$('panel').hidden=true;$('panel').innerHTML='';paused=false;keys.up=keys.down=keys.more=keys.less=0;audio();fit();
 if(o.job){const w=F.wx.wind*F.dir;if(F.show){F.said.rings=1;say('Race control',`${COURSE.show.ask} Wind ${kts(F.wx.wind)}, ${w>0?'behind you':'on your nose'}.`)}else say(tower(o.from),`Stick Seven, wind ${kts(F.wx.wind)}, ${w>0?'behind you':'on your nose'}. ${F.wx.k==='breezy'?'':F.wx.k==='night'?'It is dark up there. ':F.wx.t+' reported. '}${F.lv?`Mission command wants you on level ${F.lv.n}. Stay on the dashed line. `:''}${F.cat?'Full power, and the catapult throws you. ':''}Cleared for takeoff. Try to come back.`);if(F.cargo)say('Load master',`${F.load} crates. ${TOUCH?'Press Drop':'Press F'} when the yellow marker is on the circle. The lower you are, the less the gusts can move them.`);if(S.grounded)say(tower(o.from),'Hang on. Stick Seven, are you not GROUNDED? Stick Seven?')}
}
const kts=v=>Math.round(Math.abs(v)*KT)+' knots',tower=i=>F&&F.en?'Mission command':STRIPS[i].n+' tower';
function plan(){ // every flight gets trouble on the way, and usually trouble at the end
 const n=S.flights,mids=['birds','traffic','engine','door','gusts'].filter(k=>!(k==='door'&&(F.cargo||F.heli||F.job.type==='rescue'))).sort(()=>R()-.5);
 F.ev=[{f:R(.2,.34),k:mids[0]},{f:R(.48,.6),k:mids[1]}];
 let e=n===0?'truck':n===1?'divert':pick(['divert','divert','truck','shear','shear','none']);
 if(strict(F.job))e='divert';F.end=e;const b=S.bugs.length&&R()<.55?pick(S.bugs):null;if(b)F.bug={...b,at:R(.15,.6)};
 if(F.show){F.ev=[{f:R(.35,.55),k:pick(['birds','gusts'])}];F.end=pick(['none','none','shear']);return}F.meet=meets(F.job,F.from);if(n>4&&R()<(F.wx.night?.3:.12)*(WORLD===3?2:1))F.alien=R(.25,.5);F.ghost=ghost(F.from,F.to)||null}
/* mission command. busy = how many other planes share the sky: everybody gets a level (levels are 30 m apart, above the
 * highest land on the way) and holding yours pays. Then the jobs with something to do on the way: crates and rescues. */
const STEP=30,BAND=11,levelY=(from,to,i)=>{const a=Math.min(STRIPS[from].x,STRIPS[to].x),b=Math.max(STRIPS[from].x,STRIPS[to].x);return Math.round(high((a+b)/2,(a-b)/2,(b-a)/2)+40+i*STEP)},level=(from,to,i)=>({n:i+1,y:levelY(from,to,i)}),
 // how far from the field you may leave your level to come down, and whether a hop is long enough to bother
 letdown=(l,to)=>Math.max(1050,(l.y-STRIPS[to].e)*7.5+250),worth=(from,to,n)=>{const l=level(from,to,n);return Math.abs(STRIPS[to].x-STRIPS[from].x)-letdown(l,to)-(l.y-STRIPS[from].e)*8-300>500};
// where a circle or a stranded person is: on the ground, on the sea, or in the sky world hanging from a balloon
const afloat=(x,a,b)=>WO().sky?Math.round(mix(a.e0,b.e0,Math.abs(x-a.x)/Math.abs(b.x-a.x))-25):land(x);
function mission(o){const f=F,j=o.job,a=STRIPS[o.from],b=STRIPS[o.to],d=Math.sign(b.x-a.x),L=Math.abs(b.x-a.x);
 if(!NET&&j.busy){const n=j.busy,mine=Math.floor(R(Math.min(worth(o.from,o.to,2)?3:worth(o.from,o.to,1)?2:1,n+1)));f.lv={...level(o.from,o.to,mine),in:0,all:0,on:0};f.change=R()<.4?R(.4,.55):0;
  const nm=Bots.NAMES.slice().sort(()=>R()-.5);let k=0;for(let i=0;i<=n;i++){if(i===mine)continue;const back=k%2===0;f.planes.push({n:nm[k],lv:i,k:[0,1,2,3,5][Math.floor(R(5))],c:['#2f6fd0','#2ea05a','#ff8a1f','#8e4ec6','#1fa3a3'][k%5],r:Bots.route({a:back?b:a,z:back?a:b,level:levelY(o.from,o.to,i),v:R(38,46),delay:back?R(L/45*.3):R(3,9)+k*2})});k++}}
 if(f.cargo){f.load=f.P.crates||3;f.mass=1+f.load*.05;const x0=a.x+d*(a.len/2+750),x1=b.x-d*(b.len/2+750);for(let i=0;i<f.load;i++){const x=mix(x0,x1,f.load>1?i/(f.load-1):.5);f.targets.push({x,y:afloat(x,a,b),got:0})}}
 if(j.type==='rescue'){const x=mix(a.x,b.x,R(.42,.6));f.res={x,y:afloat(x,a,b),t:0,got:false,s:R(9)}}}
// two planes can't be in the same place. What touches on the screen touches: a plane is drawn bigger than life when the
// view is wide, so the hit is as big as the drawing (z). o remembers that the two of you were apart once (everybody starts on
// the same runway). One that comes up behind you goes over or under; one in front, or coming at you, does not
const zoom=()=>cl(Math.max(cam.s||5,W<560?4.1:5.4)/(cam.s||5),1,1.8);
// nobody is hit on takeoff: not you, and not one that has just left the ground (gx is where they last touched it)
const lifting=(o,x)=>{if(o.gx!=null&&Math.abs(x-o.gx)>CLEAR)o.gx=null;return o.gx!=null},CLEAR=700;
// tuck in right behind somebody and the air helps you along
const slip=(f,l)=>{for(const p of l){const b=p.at;if(!b||b.ground)continue;const d=(b.x-f.x)*f.dir;if(d>12&&d<95&&Math.abs(b.y-f.y)<9)return f.slip=f.t,true}return false};
function meet(o,b,name,dt,dodge){const f=F,z=zoom(),dx=(b.x-f.x)*f.dir,same=b.dir===f.dir;if(dodge){if(same&&dx<-8&&dx>-110&&Math.abs(b.y-f.y)<15)o.pass=o.pass||(b.y<f.y&&b.y-ground(b.x)>30?-1:1);if(!same||dx>34||dx<-130)o.pass=0;o.lift=mix(o.lift||0,(o.pass||0)*17,1-Math.exp(-dt*2.2));b.y+=o.lift}
 if(dx<=0)o.back=f.t; // it was behind you a moment ago: then it is passing you, and the one behind has to look out
 const loop=Math.abs(f.rot)>.7||f.t-f.loopT<1.5;if(loop)o.clear=0; // nobody can look where they are going halfway round a loop: it counts again once you two have been apart
 const dy=Math.abs(b.y-f.y);if(f.flown&&!loop&&(Math.abs(dx)>26||dy>15))o.clear=1;if(b.y-ground(b.x)<3)o.gx=b.x;if(lifting(o,b.x)||f.gx!=null||!o.clear||f.onG||f.y-ground(f.x)<5)return false;
 if(Math.abs(dx)<Math.max(7,6.2*z)&&dy<Math.max(3.6,2.6*z)&&(!same||dx>0&&!(f.t-o.back<.6))){crash(same?`flew into the back of ${name}`:`met ${name} coming the other way`,40,1);return true}return false}
function command(dt,agl,total){const f=F,l=f.lv,D=STRIPS[f.to],left=Math.abs(D.x-f.x),me=tower(nearest(f.x));
 const off=f.y-l.y;if(!l.on&&f.flown&&(Math.abs(off)<BAND||left<total*.55))l.on=1;
 const low=letdown(l,f.to);if(!l.end&&!l.free&&f.flown&&left<low){l.free=1;f.change=0;f.sl=levelSlope(l,f.to);if(l.on)say('Mission command',`Stick Seven, you may leave level ${l.n}. Come down for ${D.n}.`)}
 if(l.on&&!l.free&&!f.onG&&f.closed<0){if(l.wait>0&&Math.abs(off)>BAND)l.wait-=dt;else{l.wait=0;l.all+=dt;if(Math.abs(off)<BAND)l.in+=dt}l.off=Math.abs(off)>BAND?(l.off||0)+dt:0;if(l.off>5&&!(l.wait>0)){l.off=-9;say('Mission command',`Stick Seven, you are ${off>0?'above':'below'} your level. ${off>0?'Come down':'Climb'} ${Math.round(Math.abs(off)*FT/10)*10} feet.`,1)}}
 if(f.change&&left<total*(1-f.change)&&left>low+700||l.end&&f.planes.length&&!l.moved&&f.x>5900){l.moved=1;if(l.end){const o={a:STRIPS[3],z:STRIPS[1],level:levelY(1,3,1),v:44,delay:0},r=Bots.route(o);o.delay=f.t-r.ta-(r.x0-f.x-820-r.xa)/r.v;f.planes.push({n:Bots.NAMES[4],lv:1,k:5,c:'#1fa3a3',r:Bots.route(o),warn:1})}
  const taken=f.planes.map(p=>p.lv);let i=0;while(taken.includes(i)||i===l.n-1)i++;f.change=0;Object.assign(l,l.end?level(1,3,i):level(f.from,f.to,i),{wait:14});say('Mission command',l.end?`Stick Seven, go down to level ${i+1}. Careful: ${f.planes[2].n} is coming at you on level 2. Let them pass, or be quick.`:`Stick Seven, change of plan. Go to level ${i+1}, now. Somebody with a bigger plane wants yours.`,1);reroute()}
 for(const p of f.planes){const b=p.at=Bots.at(p.r,f.t,ground);if(!b.up)continue;if(b.ground)p.gx=b.x;if(!b.ground&&meet(p,b,p.n,dt,1))return;const dx=(b.x-f.x)*f.dir,dy=Math.abs(b.y-f.y);
  if(!p.warn&&f.gx==null&&dx>0&&dx<620&&dy<16&&!b.ground&&agl>20){p.warn=1;say('Mission command',`Traffic! ${p.n} is right in front of you at your height. ${Math.abs(off)>BAND?`Get back to level ${l.n}!`:'Climb or dive!'}`,1)}}}
// crates: a second of falling, then the parachute opens and the wind has it
function fall(c,dt,wind){c.t+=dt;if(c.t<.7)c.vy-=9.8*dt;else{c.vy+=(-8-c.vy)*2.2*dt;c.vx+=(wind-c.vx)*1.1*dt}c.x+=c.vx*dt;c.y+=c.vy*dt}
const floorAt=(f,x)=>{const q=WO().sky&&f.targets.find(q=>Math.abs(q.x-x)<95);return q?q.y:ground(x)};
function aim(f){const c={x:f.x,y:f.y+.5,vx:f.vf*f.dc,vy:f.vy,t:0};for(let i=0;i<900&&c.y>floorAt(f,c.x);i++)fall(c,1/20,f.wx.wind*.8);return c}
function drop(){const f=F;if(!f||f.over||paused||!f.cargo||!f.load)return;if(f.onG||f.y-ground(f.x)<8)return say('Load master','Not yet. We are still on the ground.');if(f.t-(f.dropT||-9)<.6)return;f.dropT=f.t;f.load--;f.mass-=.05;burst(.15,.5,900);const to=aim(f).x;f.crates.push({q:f.targets.slice().sort((a,b)=>Math.abs(a.x-to)-Math.abs(b.x-to))[0],x:f.x,y:f.y+.5,vx:f.vf*f.dc,vy:f.vy,t:0,w:f.wx.wind*.8+gauss()*1.6})}
function crates(dt){const f=F;for(const c of f.crates){if(c.down)continue;fall(c,dt,c.w);const g=floorAt(f,c.x);if(c.y<=g){c.y=g;c.down=1;puff(c.x,g,6);let T=null;for(const q of f.targets)if(!T||Math.abs(q.x-c.x)<Math.abs(T.x-c.x))T=q;const d=Math.abs(T.x-c.x),v=d<=14?1:d<=42?.65:d<=95?.3:0;if(v===1)f.bulls++;const gain=Math.max(0,v-T.got);T.got=Math.max(T.got,v);
   f.pops.push({x:c.x,y:g+14,t:0,s:v===1?'Bullseye!':v>.5?'Close':v?'Near enough':'Lost'});say('Load master',v===1?'BULLSEYE! Right on the X.':v?`${Math.round(d*FT/10)*10} feet out. They can reach it.`:gain===0&&T.got?'That circle has one already.':`${Math.round(d*FT/10)*10} feet out. That one belongs to the ${WO().sky?'clouds':WO().sea?'fish':'cows'} now.`)}}}
// the rope: hold still, low, right above them
function rope(dt,agl){const f=F,r=f.res;if(r.got)return;const h=f.y-r.y,ok=Math.abs(f.x-r.x)<13&&h>5&&h<30&&Math.abs(f.vf)<7;r.on=ok;if(ok&&!r.said){r.said=1;say('You','Rope is going down. Hold it there!',1)}r.t=ok?r.t+dt:Math.max(0,r.t-dt*.5);if(r.t>3.5){r.got=true;f.mass+=.05;say(f.job.who,'I have been waving for two days! TWO DAYS!',1)}}
// a tanker meets you on fares of more than three miles once you have the skill. Not in ice or storms: it has more sense than you
const far=(j,at)=>Math.abs(STRIPS[j.to].x-STRIPS[at].x)>5000&&j.wx!=='ice'&&j.wx!=='storm',meets=(j,at)=>!!(S.skill.refuel||S.rate.skyfuel)&&far(j,at);
// highest land near x, for placing rings and the tanker
const high=(x,a,b)=>{let h=0;for(let i=a;i<=b;i+=40)h=Math.max(h,ground(x+i));return h};
/* the rings show the flight a good pilot would make: up from the end of the runway, along at the height this customer likes, over the hills, then
 * down the same way in that the clue on the goal line talks about (guide.js). p: x, y and dir (d) to start from, how far on the first ring is
 * (at), how high to go (top) or to hold (hold), where to land (to) or to stop (end). The line is worked out every 40 metres, then rings go on it */
const CLIMB=[.105,.165],DIVE=.13,OVER=20; // metres up per metre along: an ordinary climb and all The Beater has; down; how far over a hilltop
function lane(p,c,wx){const d=p.d,D=p.to==null?null:STRIPS[p.to],w=D?StickGuide.way(D,d,ground,p.sl):null,x1=w?w.td-d*310:p.end,all=(x1-p.x)*d,L=all-p.at,lift=p.lift??15;if(!(L>=0))return[];
 const e0=p.base??0,e1=D?D.e0||D.e:e0,N=Math.max(1,Math.ceil(all/40)),st=all/N,g=[],y=[],low=[],deck=wx.ice?ICE-c.r-6:1e4;
 for(let i=0;i<=N;i++){const x=p.x+d*st*i,s=st*i;g[i]=high(x,-40,40);low[i]=s<120?0:Math.min(deck,g[i]+OVER);y[i]=Math.min(deck,p.hold!=null?p.hold+1.5:p.top!=null?p.top:Math.max(WO().sky?mix(e0,e1,i/N):0,high(x,-160,160))+c.dy[0])}
 // how steep the climb has to be to clear what is ahead, and no steeper
 let up=CLIMB[0];for(let i=1;i<=N;i++)up=Math.max(up,(low[i]-p.y-lift)/(st*i));up=Math.min(up,CLIMB[1]);
 for(let i=N;i--;)y[i]=Math.max(y[i],y[i+1]-st*(up-.015));
 for(let i=1;i<=N;i++)y[i]=Math.min(Math.max(y[i],y[i-1]-st*DIVE),p.y+lift+st*i*up);
 const down=[];if(w){for(let i=0;i<=N;i++)down[i]=Math.max(w.e+(all-st*i+310)*w.sl+3,low[i]&&st*(N-i)>250?g[i]+15:0);for(let i=1;i<=N;i++)down[i]=Math.max(down[i],down[i-1]-st*.15)} // over the last hill, then onto the way in
 const at=(a,s)=>{const k=cl(s/st,0,N),i=Math.min(N-1,Math.floor(k));return mix(a[i],a[i+1],k-i)},n=Math.max(1,Math.round(L/Math.max(c.gap,L/16))+(L>90?1:0)),o=[];
 const put=(s,more)=>{let h=at(y,s)+more;h=Math.min(h,deck,p.y+lift+s*up);const q=w?at(down,s):1e9,x=p.x+d*s;if(q<h)h=q;const room=h-high(x,-25,25);return{x,y:h,d,ok:0,s,r:Math.min(c.r,Math.max(9,room-4)),room,down:w&&q<=h&&s>all-(c===COURSE.show?800:1600)?1:0}};
 for(let i=0;i<n;i++)o.push(put(p.at+(n>1?L*i/(n-1):0),i%2?(c.dy[1]||0)-(c.dy[0]||0):0));
 for(let i=n-2;i>=0;i--)o[i].y=Math.min(o[i].y,o[i+1].y+(o[i+1].s-o[i].s)*.16);for(let i=1;i<n;i++)o[i].y=Math.min(o[i].y,o[i-1].y+(o[i].s-o[i-1].s)*.165); // up and down, but not a cliff
 // a hilltop between two rings gets one of its own
 for(let i=0;i<o.length-1;i++){const a=o[i],b=o[i+1];let k=0,m=0;for(let s=a.s+60;s<b.s-60;s+=20){const v=high(p.x+d*s,-20,20)+12-mix(a.y,b.y,(s-a.s)/(b.s-a.s));if(v>m)m=v,k=s}if(m)o.splice(i+1,0,put(k,0)),i++}
 return o.filter(h=>h.room>h.r+3)}
// the rings of a whole fare. l: the level mission command gave you. r: somebody to pick up on the way
function rings(j,from,to,wx,l,r){const c=course(j),a=STRIPS[from],b=STRIPS[to],d=Math.sign(b.x-a.x),e=a.e0||a.e,go={x:a.x+d*a.len/2,y:e,d,at:380,base:e,lift:15+cl((a.len-430)*.07,0,30)};
 if(r){const up=lane({...go,end:r.x-d*230},c,wx),y=r.y+15;for(const h of up)h.y=Math.min(h.y,Math.max(y+Math.abs(r.x-h.x)*.12,high(h.x,-60,60)+c.r+5));const all=up.concat(lane({x:r.x,y,d,at:350,base:e,to},c,wx));for(const h of all)h.y=Math.max(h.y,ground(h.x)+h.r+4);return all}
 return lane({...go,to,hold:l&&l.y,sl:l&&levelSlope(l,to)},l?COURSE.level:c,wx)}
// leaving your level: the way down starts where mission command lets you go, so it is as steep as it has to be
const levelSlope=(l,to)=>{const D=STRIPS[to];return Math.min(.14,(l.y-(D.e0||D.e))/(letdown(l,to)-D.len*.34-120))};
// new rings from where you are now: the runway closed, or mission command moved you
function reroute(){const f=F,to=f.target,b=STRIPS[to],d=Math.sign(b.x-f.x)||f.dir,l=f.closed<0&&f.lv&&!f.lv.free?f.lv:null;f.hoops=f.hoops.filter(h=>h.ok);if(f.jumped)return;
 f.hoops.push(...lane({x:f.x,y:f.y,d,at:d===f.dir?(l?600:420):520,base:f.y,lift:20,to:l&&l.end?null:to,end:l&&l.end,hold:l&&l.y,sl:l&&!l.end&&levelSlope(l,to)},l?COURSE.level:f.exam?COURSE.test:course(f.job),f.wx))}
// a test or a skill mission: the line the examiner wants to see
function testRings(e){const f=F,k=SK[e]||{},s=STRIPS[f.to],c=COURSE.test,up=climb(f),at={x:f.x,y:f.y,d:1,at:230,base:f.y,lift:20};if(e===2||k.tank)return;
 if(up){const x=s.x+s.len/2,y=s.e0||s.e;f.hoops=lane({x,y,d:1,at:300,base:y,top:y+up/FT,end:x+300+Math.max(500,(up/FT-40)/CLIMB[0])},c,f.wx)}
 else if(k.loops)f.hoops=lane({...at,hold:f.y,end:f.x+2600},c,f.wx);
 else if(k.band)f.hoops=lane({...at,hold:f.lv.y,end:k.end-60},c,f.wx);
 else if(k.drops)f.hoops=lane({...at,at:250,hold:f.targets[0].y+48,end:k.drops[2]-150},c,f.wx);
 else f.hoops=lane({...at,to:f.to},c,f.wx)}
/* an air race: the rings before the way down are checkpoints, and everybody flies them at once, in the same plane. After a ring marked loop you owe a
 * loop before the next one. The clock stops at the last checkpoint; a missed one or a missed loop goes on it (Bots.MISS, Bots.SKIP).
 * Only a plane that lands gets paid. Your best time on every stretch is kept for good (sp:splits). Alone it is three bots, online it is the others */
const PRIZE=[1,.6,.35,.15],CLASS=['hard','normal','easy'],ORD=['1st','2nd','3rd','4th','5th','6th'],splits=()=>{try{return JSON.parse(localStorage.getItem('sp:splits')||'{}')||{}}catch(e){return{}}};
function markLoops(l){const n=l.length;for(const q of n>6?[.3,.72]:[.45]){const h=l[Math.min(n-2,Math.floor(n*q))];if(h)h.loop=1}return l}
const raceRings=(from,to,wx)=>markLoops(rings({type:'show'},from,to,wx).filter(h=>!h.down).map(h=>({x:Math.round(h.x),y:Math.round(h.y),d:h.d,r:h.r,ok:0})));
function showtime(){const f=F;f.stage.forEach((h,i)=>{h.n=i});f.best=splits()[gk(f.from,f.to)+'/'+f.stage.length]||[]}
// the three you race alone, best one first: a flight each, worked out before the start
function pack(){const f=F,a=STRIPS[f.from],z=STRIPS[f.to];f.planes=CLASS.map((k,i)=>{const fly=Bots.racer(k,f.stage,f.wx.wind*f.dir),r=Bots.route({a,z,level:0,v:fly.v,delay:fly.delay,rings:f.stage,errs:fly.errs,turns:fly.turns,back:10*(i+1)});if(R()<Bots.SKILLS[k].rc)fly.crash=r.T*R(.4,.8);
  return{n:(f.job.foes||Bots.NAMES)[i],k:7,c:['#2f6fd0','#2ea05a','#ff8a1f'][i],r,marks:Bots.marks(r,fly,f.stage),crash:fly.crash,at:Bots.at(r,0,ground)}})}
function rivals(dt){const f=F;for(const p of f.planes){if(p.crash&&f.t>p.crash){if(!p.gone){p.gone=1;p.at=null;say('Race control',`${p.n} is down! Out of the race, and out of the plane. They are fine.`)}continue}
  const b=p.at=Bots.at(p.r,f.t,ground);if(!b.up)continue;if(b.ground){p.gx=b.x;continue}const dx=(b.x-f.x)*f.dir;if(!p.warn&&p.clear&&!f.onG&&dx>30&&dx<110&&Math.abs(b.y-f.y)<9){p.warn=1;say('You',`Careful, that is ${p.n} right in front!`,1)}if(meet(p,b,p.n,dt,1))return}}
const keepSplits=f=>{const b=splits();b[gk(f.from,f.to)+'/'+f.stage.length]=f.best;try{localStorage.setItem('sp:splits',JSON.stringify(b))}catch(e){}},
 legText=f=>f.legs.length>1?`<p><b>Seconds between checkpoints:</b> ${f.legs.slice(1).map(l=>l?`<span class="${l.hit?l.top?'pos':'':'neg'}">${l.t.toFixed(1)}</span>`:'-').join(', ')}. ${f.legs.some(l=>l&&l.top)?'Green is your best ever on that stretch.':'Your best on every stretch is kept.'}</p>`:'';
// everybody still in it, with their clock at each checkpoint they have passed. place: yours, at the last checkpoint you both have behind you
const racers=()=>NET?NET.racers():F.planes.filter(p=>!p.gone).map(p=>({n:p.n,sp:p.marks.filter(m=>m.at<=F.t).map(m=>m.t)}));
function place(f){let n=1,gap=null;const l=racers();for(const r of l){const i=Math.min(r.sp.length,f.sp.length)-1;if(i<0)continue;const d=f.sp[i]-r.sp[i];if(d>0)n++;if(gap==null||d>gap)gap=d}return{n,of:l.length+1,gap}}
const behind=p=>p.gap>0?`, ${p.gap.toFixed(1)}s back`:` by ${(-p.gap).toFixed(1)}s`;
function checkpoint(o){const f=F,l=f.stage,i=o.n,hit=o.ok>0,pop=(s,c)=>f.pops.push({x:o.x,y:o.y,t:0,on:1,s,c});if(hit)burst(.1,.4,4000);if(i===undefined)return;if(hit)f.hit++;else f.miss++;
 if(!hit)f.pen+=Bots.MISS;if(f.due){f.due=0;f.pen+=Bots.SKIP;f.pops.push({x:o.x,y:o.y,t:-.5,on:1,c:1,s:`No loop: ${Bots.SKIP} seconds added`})}
 f.sp[i]=Math.round((f.t+f.pen)*10)/10;o.t=f.t;const p=place(f),last=i===l.length-1;
 if(i){const t=Math.round((f.t-l[i-1].t)*10)/10,b=f.best[i],top=hit&&!(b<=t);f.legs[i]={t,hit,top:top&&b};if(hit)pop(`${t.toFixed(1)}s${top&&b?', your best!':''}`);if(top)f.best[i]=t}
 if(!hit)pop(`Missed: ${Bots.MISS} seconds added`,1);else if(!i)pop('Checkpoint 1');
 if(o.loop)f.due=1;if(last)say('Race control',`Over the line in ${f.sp[i].toFixed(1)} seconds! Now land it at ${STRIPS[f.to].n}. No landing, no prize.`)
 else if(p.n!==f.was&&p.gap!=null){if(f.was)say('Race control',p.n<f.was?`You are ${p.n===1?'in the lead':ORD[p.n-1]}!`:`You are down to ${ORD[p.n-1]}.`);f.was=p.n}}
// a loop, in any plane: once round without coming level on the way. Slow planes lose speed at the top, and passengers have opinions
function spin(d,dt){const f=F;if(f.onG||f.heli||f.turn){f.rot=0;return}f.rot+=d;if(Math.abs(f.rot)>.7&&Math.random()<dt*22)f.parts.push({x:f.x-f.dir*2,y:f.y+1.5,vx:0,vy:0,l:3.5,c:'#fff',r:.55,g:0});
 if(Math.abs(f.rot)>5.9){f.rot=0;f.loops++;f.loopT=f.t;const paid=f.show&&f.due;if(paid){f.due=0;f.loopsOk++}f.pops.push({x:f.x,y:f.y,t:0,on:1,s:'LOOP!'});burst(.3,.5,2200);if(f.loops===1&&f.job&&aboard(f))say(f.job.who,NERVE[f.job.type]?'The ground was on TOP. Why was the ground on top?':'YES! Again! AGAIN!',1);if(f.exam==='loop')say('Examiner',f.loops<SK.loop.loops?'That was one. I would like my stomach back. Again.':'Thank you. That is quite enough.')}
 else if(Math.abs(f.th)<.35&&Math.abs(f.om)<.3)f.rot=f.th}
// what one ring pays: a twentieth of the fare for the first six, the same total shared out when there are more. share: the same for what else it does
const share=n=>Math.min(1,6/Math.max(1,n)),ringPay=(j,n)=>Math.max(1,Math.round(j.pay*.05*share(n)));
/* what a ring does to the person next to you. They have seen the line too: through a ring they breathe out, past one they do not.
 * Missed rings alone stop at SCARED: it takes a rough ride as well to make anybody jump */
const SCARED=26;
function ringed(o){if(F.show)return checkpoint(o);const f=F,hit=o.ok>0,c=course(f.job),k=aboard(f)&&!f.pdead&&NERVE[f.job.type]||0,q=f.share,w=f.job.who;
 if(hit){f.hit++;o.t=Math.round(f.t*100)/100;burst(.1,.4,4000);if(!f.race){f.ringSum=(f.ringSum||0)+f.ringPay;if(k){f.nerve=Math.min(100,f.nerve+7+5*k);if(c===COURSE.calm){f.comfort=Math.min(100,f.comfort+6*q);f.cw=f.comfort}}if(c===COURSE.wild)f.thrill+=6*q;if(c===COURSE.low)f.time=Math.max(0,f.time-3*q)}}
 else{f.miss++;if(k){f.nerve=Math.max(Math.min(f.nerve,SCARED),f.nerve-8-10*k);f.calmT=-3;f.skip=(f.skip||0)+1;if(f.skip===1||f.skip===4)say(w,f.skip===1?pick(['We went past that one. Why did we go past that one?','That ring was THERE. We are HERE. Is that all right?']):pick(['Are you even looking at the rings?','That is a lot of rings we are not going through.']))}}
 if(hit||!f.race)f.pops.push({x:o.x,y:o.y+o.r+5,t:0,on:1,c:hit?0:1,s:f.race?'Ring '+f.hit:hit?`${k?'Calmer ':''}+${money(f.ringPay)}`:k?'Missed: more nervous':'Missed'})}
const climb=f=>f.exam===1?400:SK[f.exam]?SK[f.exam].up||0:0; // feet to climb to, on a takeoff test
function examSetup(e){const s=STRIPS[F.to],air=(d,h)=>{F.dir=1;F.x=s.x-d;F.y=Math.max(ground(F.x)+h,s.e+h);F.vf=43;F.thr=F.rpm=.6;F.onG=false;F.flown=true};
 if(e===1)say('Examiner',TOUCH?'Hold Power up for full power. At 60 knots, hold Nose up and ease it off the ground. Do not yank it.':'Hold W for full power. At 60 knots, hold A and ease it off the ground. Do not yank it.');
 if(e===2){air(1500,130);for(let i=0;i<5;i++){const x=F.x+520+i*430;F.hoops.push({x,y:ground(x)*.35+s.e*.65+125+[0,28,-18,30,0][i],ok:0})}say('Examiner','Fly through four of the five hoops. Power makes you climb. The nose sets your speed.')}
 if(e===3){air(1900,130);say('Examiner','Now land it. Power back, about 60 knots. Raise the nose just before you touch.')}
 if(SK[e]){const k=SK[e];F.x+=k.skip||0;if(!k.up){air(k.wind<-15?800:1700,s===EAGLE?60:s.deck?75:120);F.vf+=k.wind*.9}if(k.tank){air(5000,150);F.fuel=30;tanker(150)}
  if(k.band){air(0,0);F.x=k.start;const l=k.band>0?{n:1,y:k.band}:level(1,3,2);F.y=l.y;F.lv={...l,in:0,all:0,on:1,end:k.end};
   if(k.band<0){F.t=22;F.planes=[[3,0,0,41],[4,1,3,46]].map(([lv,back,delay,v],i)=>({n:Bots.NAMES[i],lv,k:[1,2,3][i],c:['#2f6fd0','#2ea05a','#ff8a1f'][i],r:Bots.route({a:STRIPS[back?3:1],z:STRIPS[back?1:3],level:levelY(1,3,lv),v,delay})}))}}
  if(k.loops){air(2600,170);F.vf=50;F.thr=F.rpm=.9}if(k.drops){air(0,0);F.x=k.start;F.cargo=true;F.load=k.drops.length;F.targets=k.drops.map(x=>({x,y:afloat(x,STRIPS[k.at-1],s),got:0}));F.y=F.targets[0].y+k.high}say('Examiner',k.tip)}
 if(e==='storm'){air(3000,170);F.wx.cells=[{x:s.x-1500,r:330,v:0}];say('Examiner','Storm rating. There is a cell between you and the runway. Get us down in one piece.')}
 if(e==='night'){air(2300,190);say('Examiner','Night rating. Find the runway lights. The hills will not be lit.')}}

/* radio */
const q=[];let msgT=0;
function say(who,msg,urgent){if(urgent)q.length=0,msgT=0;q.push({who,msg,urgent})}
function radio(dt){msgT-=dt;if(msgT<=0){const m=q.shift(),b=$('radio');if(m){b.hidden=false;b.className=m.urgent?'urgent':'';$('who').textContent=m.who;$('msg').textContent=m.msg;msgT=Math.max(3.4,m.msg.length*.06);burst(.09,.25,2600)}else b.hidden=true}}

function airAt(x,y){const g=Math.max(0,y-ground(x)),w=F.wx;let u=w.wind*(.45+.55*cl(g/140,0,1)),v=cl(w.wind*slope(x)*.8,-6,6)*Math.exp(-g/110),tb=w.turb,rain=0,cloud=0;
 for(const c of w.cells){const d=Math.abs(x-c.x)/c.r;if(d<1.15){const k=sm(1.15-d);rain=Math.max(rain,k);
  if(y<430){v-=8*k;tb+=2.8*k;if(y-g>125)cloud=k}else tb+=.6*k}}
 if(F.shear){const d=(x-F.shear.x)/260;if(Math.abs(d)<1.6){const k=Math.exp(-d*d*1.6)*cl(g/25,0,1);u+=F.shear.m*d*9*Math.exp(-d*d);v-=5.5*k;tb+=1}}
 const vo=WO().volcano;if(vo){const d=(x-vo)/190;if(Math.abs(d)<2.2){const k=Math.exp(-d*d);v+=5*k*Math.exp(-g/420);tb+=1.7*k}}
 return{u,v,tb,rain,cloud}}

const gust={u:0,v:0};
function step(dt){const f=F;if(f.hold>0){f.hold-=dt;return}f.t+=dt;if(WORLD>1)bob(STRIPS,f.t);if(f.over){f.overT+=dt;debris(dt);return}
 // controls ramp, so you feel the stick move
 const want=keys.up-keys.down;f.elev+=cl(want-f.elev,-3.2*dt,3.2*dt);f.trim=cl(f.trim+f.elev*.012*dt,.02,.1);
 f.thr=cl(f.thr+(keys.more-keys.less)*.8*dt,0,1);
 // engine
 const h=((100-f.wE)/100)**2*.02;if(f.eng==='ok'&&f.flown&&!f.exam&&R()<h*dt)quit(f.en?'It is worn out. We need a mechanic on that hook.':'It was worn out. That is what the repair bill is for.');
 if(f.eng==='dead'&&f.fuel>0){if(f.thr<.04)f.armed=true;else if(f.armed&&f.thr>.35&&!f.hurt.seized){f.armed=false;if(R()<.45+f.wE/220){f.eng='ok';say('You','It caught! Engine is back.',1)}else say('You','Nothing. Power off, then on again!',1)}}
 if(f.fuel<=0&&f.eng==='ok'){f.eng='dead';say('You','Out of fuel. We are a glider now.',1)}
 f.fuel=Math.max(0,f.fuel-(f.eng==='ok'?(.16+.4*f.thr)*dt:0)-f.hurt.leak*dt);f.wE=Math.max(5,f.wE-(f.thr>.9?.06:.025)*f.P.wear*dt);
 let p=f.eng==='ok'?f.thr*f.hurt.pow:0;if(f.hurt.rough&&Math.sin(f.t*3.1)+Math.sin(f.t*7.3)>.7)p*=.15;if(f.wE<45&&Math.sin(f.t*9)+Math.sin(f.t*23)>1.1)p*=.3;f.rpm+=(p-f.rpm)*3*dt;
 // air
 const pp=f.P,g0=ground(f.x),agl=f.y-g0,a=airAt(f.x,f.y),nz=cl(agl/12,.25,1);f.rain=a.rain;a.tb*=pp.soft;
 gust.u+=-gust.u*dt/2+a.tb*1.3*Math.sqrt(dt)*gauss();gust.v+=-gust.v*dt/1.1+a.tb*1.3*Math.sqrt(dt)*gauss()*nz;
 const wu=a.u+gust.u,wv=(a.v+gust.v)*nz;f.wu=wu;f.wv=wv;
 let dc=f.dir;if(f.turn>0){const o=f.dir*Math.cos(Math.PI*(1-f.turn));f.turn-=dt/3.4;if(f.turn<=0){f.turn=0;f.dir*=-1;dc=f.dir}else dc=f.dir*Math.cos(Math.PI*(1-f.turn));if(!f.onG)f.vf+=a.u*(dc-o)}
 f.dc=dc;
 const af=f.vf-wu*dc,av=f.vy-wv,V=Math.hypot(af,av),gm=Math.atan2(av,af);let al=Math.atan2(Math.sin(f.th-gm),Math.cos(f.th-gm));f.V=V;
 const st=.28,lost=(1-f.ice*.4)*(f.rip?.12:1)*(.82+.18*f.wF/100);let CL=.2+5.2*al;
 if(al>st)CL=Math.max(.5,1.66-(al-st)*7);if(al<-.2)CL=-.84;if(Math.abs(al)>1)CL=.2*Math.sign(al);CL*=lost;
 const stalled=al>st&&V>8&&!f.onG,qk=.0135*V*V*pp.wing,L=qk*CL*(f.turn?.78:1)/f.mass,
  D=qk/pp.wing*(.04*pp.dr+.055*Math.min(CL*CL,3)+f.ice*.05+.045*[1,1.6,2.1,2.1,2.5,1.6,1,2.7][f.kind]*(1-Math.min(1,f.rpm*2.2))+(f.door?.03:0)+(Math.abs(al)>st?.35:0))/f.mass,
  T=6*pp.pw*((NET?NET.slip(f):f.show&&slip(f,f.planes))?1.18:1)*f.rpm*Math.max(0,1-V/95/pp.vn)/f.mass;
 if(f.cat){f.vf=0;f.th=Math.max(0,f.th);if(f.thr>.95){f.cat+=dt;if(f.cat>1.5){f.cat=0;f.shot=1;burst(.7,1,700);f.shake=2;say('You','WAAAAAH!',1)}}}
 if(f.shot){f.vf+=19*dt;if(f.V>37*Math.sqrt(f.mass/pp.wing)||!f.onG)f.shot=0}
 f.warn=!f.onG&&!f.heli&&(al>st-.055||V<24.5*Math.sqrt(f.mass/pp.wing));
 const ct=Math.cos(f.th),sn=Math.sin(f.th),cg=Math.cos(gm),sg=Math.sin(gm);
 const ax=T*ct-D*cg-L*sg,ay=T*sn-D*sg+L*cg-9.81;f.n=L/9.81;
 if(f.heli)return whirl(dt,a,agl,wu,wv);
 // pitch: the plane wants to weathervane, you argue with it. The trick plane is tame on short taps and gives all it has when you hold on (pull: for how long)
 f.pull=Math.abs(f.elev)>.95?f.pull+dt:0;
 const Q=cl((V/40)**2,0,2.2);let M=f.elev*1.55*(1+((pp.el||1)-1)*sm((f.pull-.3)/.5))*Q-6*Q*Math.sin(al-f.trim)-2.6*(.25+V/45)*f.om+.22*f.rpm*(1-Q*.3)+gauss()*a.tb*.028/Math.sqrt(dt)*nz*Math.min(1,Q);
 M-=(100-f.wF)*.0025+f.hurt.sag*Math.min(1,Q);if(f.hurt.woozy){f.hurt.woozy=Math.min(1,f.hurt.woozy+dt/25);M+=Math.sin(f.t*1.4)*.55*f.hurt.woozy*Math.min(1,Q)}if(f.hurt.shake)M+=gauss()*.5;if(stalled)M-=1.1-gauss()*.5;if(f.rip)M+=Math.sin(f.t*5)*5;
 f.shake=mix(f.shake,stalled?1.2:a.tb*.12+a.cloud*.5+(f.n>1.8?.4:0)+(f.hurt.shake?1:0),.05);
 f.vf+=ax*dt;f.vy+=ay*dt;f.om+=M*dt;f.th+=f.om*dt;spin(f.om*dt,dt);if(f.th>Math.PI)f.th-=6.2832;if(f.th<-Math.PI)f.th+=6.2832;
 move(dt);settle(dt,agl,a,V,stalled)}
function move(dt){const f=F;f.x+=f.vf*f.dc*dt;f.y+=f.vy*dt;f.time+=f.flown?dt:0;if(f.flown&&f.job){if(f.air>=f.rec.length/2&&f.rec.length<800)f.rec.push(Math.round(f.x),Math.round(f.y*10)/10);f.air+=dt}}
/* the helicopter: power past half climbs, under half sinks. Nose down goes forward, nose up brakes and then backs up. It keeps
 * drifting until you stop it, and the wind takes it along. With a dead engine it falls slowly; Power up near the ground cushions it, once. */
function whirl(dt,a,agl,wu,wv){const f=F,live=f.eng==='ok',af=f.vf-wu*f.dir;f.th+=((f.onG?0:f.elev*.34)-f.th)*3.2*dt+gauss()*a.tb*.012*Math.sqrt(dt);f.om=0;f.V=Math.abs(af);
 if(!f.onG)f.vf+=(-Math.sin(f.th)*11.5-af*(.05+.0013*Math.abs(af)))*dt;let up=-11;if(live)up=(f.thr-.5)*20*f.hurt.pow*(f.hurt.rough&&Math.sin(f.t*3.1)>.6?.2:1)-(f.mass-1)*5;else if(keys.more&&f.spin>0&&agl<40){up=-2.4;f.spin-=dt/3}
 const ay=(up+wv*1.1-f.vy)*1.7;f.n=1+ay/9.81;f.vy+=ay*dt;f.warn=false;f.fuel=Math.max(0,f.fuel-.14*dt);f.shake=mix(f.shake,a.tb*.1+a.cloud*.5+(f.hurt.shake?1:0),.05);move(dt);settle(dt,agl,a,f.V,false)}
/* the net at the far end of a deck. It goes up when you miss the wires, and drops again if you put the power on to go round.
 * It holds a plane doing up to NETV; faster than that and you go through it. Either way somebody pays for the net. */
const NETV=27,netX=s=>s.x+F.dir*(s.len/2-13);
function net(agl){const f=F,s=STRIPS[f.missed-1];f.up=f.thr<.6;const d=(f.x-netX(s))*f.dir;if((d>18||(!f.onG&&agl>14))&&!f.net){f.missed=0;return}
 if(f.net||!f.up||d<-2||d>6||f.y-s.e>5)return;f.comfort-=f.vf>NETV?45:25;f.shake=3;burst(.6,1,500);
 if(f.vf>NETV){f.net=2;f.vf*=.72;f.wF-=25;f.wE-=10;say('Deck crew','He went THROUGH it! That was our only net!',1)}else{f.net=1;f.vf=0;f.wF-=12;say('Deck crew',pick(['Caught you. In the net. Like a fish.','That is what the net is for. It is also what the bill is for.']),1)}}
function settle(dt,agl,a,V,stalled){const f=F,pp=f.P,dc=f.dc;
 // passengers notice
 if(!f.onG){const b=Math.abs(f.n-1);if(b>.65)f.comfort-=b*2.4*dt,f.thrill+=b*4*dt;if(stalled)f.comfort-=5*dt,f.thrill+=7*dt;if(Math.abs(f.th)>1.2)f.comfort-=16*dt,f.thrill+=18*dt;
  f.stallT=stalled?f.stallT+dt:0;if(f.stallT>.7&&!f.said.stall){f.said.stall=1;say(f.exam?'Examiner':'You','Stalling! Nose DOWN, full power!',1)}
  if(V>76*pp.vn){f.wF-=6*dt;f.shake=1.5;if(!f.said.vne){f.said.vne=1;say('You','Too fast! The wings are flapping!',1)}if((V>92*pp.vn||f.wF<8)&&!f.rip){f.rip=true;burst(.8,1,500);say('You','That was a wing.',1)}}}
 if(f.job&&!f.over)nerves(dt,agl);
 // ice, lightning
 if(f.wx.ice){if(f.y>ICE)f.ice=Math.min(1,f.ice+(S.up.deice&&!f.en?.009:.036)*dt);else f.ice=Math.max(0,f.ice-.045*dt);if(f.ice>.25&&!f.said.ice){f.said.ice=1;say('You','Ice on the wings! Get below the clouds!',1)}}
 if(a.cloud>.35&&R()<.1*dt&&!(f.en&&ET.lucky('the lightning'))){f.flash=1;f.wF-=13;f.blind=9;f.comfort-=20;f.thrill+=25;burst(1.4,1,300);say(f.exam?'Examiner':'You','LIGHTNING! The gauges are dead!',1)}
 f.flash=Math.max(0,f.flash-dt*2.5);f.blind=Math.max(0,f.blind-dt);
 for(const c of f.wx.cells)c.x+=c.v*dt*.4;
 if(f.onG)f.gx=f.x;else lifting(f,f.x);
 events(dt,agl);
 if(f.over)return;
 if(NET&&!f.demo)NET.meet(dt);else if(f.show)rivals(dt);if(f.over)return;
 // ships: the side of one, and the wires on the deck
 const sh=deckAt(f.x);if(sh&&!f.onG&&f.y<sh.e-1.3&&f.y>sh.e-sh.deep)return crash(`flew into the side of ${sh.n}`,18+f.vf*.3,1);
 if(f.missed)net(agl);
 // ground
 const g=ground(f.x),sl=slope(f.x)*dc,strip=stripAt(f.x);
 if(f.y<=g){const lift=strip>=0?StickWorlds.heave(STRIPS,strip,f.t):0,vn=f.vy-f.vf*sl-(f.onG?0:lift),sink=-vn,rel=f.th-Math.atan(sl),was=f.onG;
  if(!was){touch(sink,rel,strip,g);if(f.over)return;if(f.en)return ET.down()}
  f.y=g;f.onG=true;if(sink>0)f.vy=f.vf*sl+(!was&&sink>1.3&&!f.noGear?sink*.36:0);if(!was&&sink>1.3)f.y+=.02}
 else if(f.y-g>.35){f.onG=false;if(f.y-g>6&&!f.flown){f.flown=true;if(f.job&&!f.race&&aboard(f))say(f.job.who,pick(['Is it supposed to make that noise?','Should that be flapping?','I have never been this high. I hate it.']))}}
 if(f.onG&&f.y-g<.06){const rel=f.th-Math.atan(sl),gr=strip<0;if(f.heli)f.th=mix(f.th,0,.1);f.om+=(-rel*3-f.om*2)*dt;
  if(rel<0){f.th-=rel;f.om=Math.max(0,f.om)}if(rel>.25){f.th-=rel-.25;f.om=Math.min(0,f.om)}
  if(f.wire){f.shake=Math.max(f.shake,.6);if(f.vf<1)f.wire=0}
  const br=f.wire?15:f.heli?(f.thr<.4?9:1):f.noGear?6:(f.thr<.05?5.2:.15)+(gr?1.5:0),dv=br*dt;f.vf=Math.abs(f.vf)<dv?0:f.vf-Math.sign(f.vf)*dv;
  if(f.noGear&&f.vf>4&&R()<.5)spark();
  if(gr&&f.vf>13){f.wG-=9*dt;f.shake=1;f.comfort-=6*dt;if(f.wG<6&&!f.noGear){f.noGear=true;f.wF-=15;burst(.5,.8,700);say('You','There go the wheels.',1)}}
  if(gr&&f.vf>6&&Math.abs(sl)>.3)return crash('ran into a hillside',9+f.vf*.3);
  if(g<=0)return ditch(1);if(f.heli&&f.vf>14)return crash('tripped over its own feet and rolled over',9);
  if(Math.abs(f.vf)<.6&&f.thr<.05){f.still+=dt;if(f.still>.9&&(f.flown||(gr&&f.t>3))&&!(f.heli&&gr&&f.eng==='ok'))stop()}else f.still=0}
 if(f.fuel<20&&!f.said.fuel&&f.flown){f.said.fuel=1;say('You',f.en?'Fuel is low. We cannot miss the next tanker.':'Fuel is low. Pick a runway.',1)}
 if(!f.en&&(f.x<-2300||f.x>15300)&&!f.said.edge){f.said.edge=1;say('Tower','Stick Seven, there is nothing out there. Turn round.',1)}
}
const ICE=205;
function touch(sink,rel,strip,g){const f=F,tough=f.P.tough*(S.up.gear&&!f.en?1.3:1)*(.7+.3*f.wG/100);f.best=Math.min(f.best,99);f.lastSink=sink;f.maxSink=Math.max(f.maxSink||0,sink);
 if(g<=0)return ditch(sink);
 if(Math.abs(rel)>1.2)return crash('landed on the roof',14+sink);
 if(rel<-.17&&f.vf>12)return crash('flew it into the ground nose first',5+sink+f.vf*.22);
 if(sink>8.5*tough)return crash(strip<0?'flew into the scenery':'hit the runway like a dropped piano',sink+f.vf*.1);
 const dk=strip>=0&&STRIPS[strip].deck&&!f.heli?STRIPS[strip]:null;if(dk&&f.flown&&f.vf>5){const p=.5+(f.x-dk.x)*f.dir/dk.len;if(p<.72){f.wire=1;f.comfort-=4;say('Deck crew',pick(['Got you! Wire two!','Caught the wire. Barely.','Got you. Power off, please.']),1)}else{f.missed=f.to>=0?strip+1:0;say('Deck crew','MISSED THE WIRES! Full power and go round, or it is the net!',1)}}
 burst(.18,cl(sink/6,.15,1),900);puff(f.x,g,sink>3?10:4);
 if(sink>5.2*tough){f.noGear=true;f.wG=5;f.wF-=22;f.comfort-=50;f.thrill+=30;say('You','The wheels folded! Hold on!',1)}
 else if(sink>3.2){f.wG-=(sink-2)*5;f.wF-=3;f.comfort-=16;f.thrill+=10;f.shake=1.5}
 else if(sink>1.6){f.wG-=2;f.comfort-=3}
 if(rel>.3){f.wF-=8;say('You','Scraped the tail.')}}
function quit(why){const f=F;if(f.eng!=='ok')return;f.eng='dead';f.armed=false;burst(.6,.7,400);say('You','Engine quit! '+(why||'')+' Power fully off, then back on to restart.',1);f.comfort-=12;f.thrill+=12}

/* a fault you signed off as fine picks its moment */
const BREAK={cyl:'Something in the engine just let go. We have lost a third of our power!',plugs:'It is coughing. Power keeps dropping out!',mags:'Half the ignition just died!',prop:'A piece of the propeller just left! Everything is shaking!',filter:'The engine has seized. It is not coming back. Find somewhere to land!',
 exh:'I feel funny. Is there two of everything? Get us down...',fuel:'Fuel is pouring out of something! Land soon!',har:'It is misfiring. Power keeps dropping out!',mount:'The engine is sagging! The nose wants to go down. Hold it up!',air:'It cannot breathe. We have lost a third of our power!'};
function breakIt(){const f=F,b=f.bug;b.on=true;const h=f.hurt;say('You',BREAK[b.p],1);burst(.5,.8,600);f.shake=2;f.comfort-=12;f.thrill+=15;
 if(b.p==='cyl'||b.p==='air')h.pow=.65;if(b.p==='plugs'||b.p==='har')h.rough=1;if(b.p==='mags'){h.pow=.75;f.eng='dead';f.armed=false}if(b.p==='prop'){h.pow=.6;h.shake=1}if(b.p==='filter'){f.eng='dead';h.seized=1}if(b.p==='exh')h.woozy=.01;if(b.p==='fuel')h.leak=.5;if(b.p==='mount')h.sag=.35}

/* things that go wrong */
function events(dt,agl){const f=F,D=STRIPS[f.target],total=Math.abs(STRIPS[f.to].x-STRIPS[f.from].x),left=Math.abs(D.x-f.x),ahead=f.dir;
 if(f.en){ET.step(dt,agl);if(f.over)return}
 if(f.job&&f.flown){const pr=1-Math.abs(STRIPS[f.to].x-f.x)/total;if(f.bug&&!f.bug.on&&pr>f.bug.at&&agl>40)breakIt();
  while(f.ev.length&&pr>f.ev[0].f&&agl>25){const e=f.ev.shift().k,T=tower(nearest(f.x));
   if(e==='birds'){f.birds={x:f.x+ahead*950,y:f.y+R(-6,12),v:-ahead*9,s:R(9)};say(T,'Stick Seven, geese ahead at your height. They will not move. You should.',1)}
   if(e==='traffic'){f.traffic={x:f.x+ahead*1700,y:f.y+R(-4,6),v:-ahead*42,d:-ahead};say(T,'Traffic alert! Plane coming straight at you, same height. Climb or dive, now!',1)}
   if(e==='engine')quit('');
   if(e==='door'){f.door=22;say(f.job.who,'THE DOOR IS OPEN. Slow down under 75 knots so I can shut it!',1)}
   if(e==='gusts'){f.squall=14;say(T,'Stick Seven, squall line passing over you. Hang on to it.',1)}}
  if(f.end&&Math.abs(STRIPS[f.to].x-f.x)<1550){const e=f.end,T=tower(f.to),to=f.to;f.end=null;
   if(e==='divert'){const alt=nearest(f.x,to),A2=STRIPS[alt],back=Math.sign(A2.x-f.x)!==f.dir,w=pick([['cows','There are cows all over the runway'],['wreck','Somebody just crashed on our runway and it is on fire'],['digger',STRIPS[f.to].deck?'There is a hole in our deck. Nobody knows how deep it goes':'They are digging up our runway. Nobody told me either']]);
    f.closed=to;f.target=alt;f.obst.push({k:w[0],x:STRIPS[to].x+R(-40,40),w:26});
    say(T,`Stick Seven, we are CLOSED. ${w[1]}. Go to ${A2.n}, ${(Math.abs(A2.x-f.x)/1609).toFixed(1)} miles ${back?'BEHIND you. Turn round':'ahead'}.`,1);
    f.sl=0;reroute();if(strict(f.job))say(f.job.who,'You did not hear that. Land here or you do not get paid.')}
   else{if(e==='shear'){f.shear={x:STRIPS[to].x-f.dir*(STRIPS[to].len/2+330),m:f.dir}}f.truck=e==='truck'&&!STRIPS[to].deck;
    const w=f.wx.wind*f.dir;say(T,`Stick Seven, cleared to land. Wind ${kts(f.wx.wind)} ${w>0?'behind you, so you will use a lot of runway':'on your nose'}.${e==='shear'?' Wind shear on final. It lifts you, then it drops you. Keep power on.':''}`)}}
  if(f.truck&&left<620&&agl<120){f.truck=false;const d=STRIPS[f.to];f.obst.push({k:'truck',x:d.x-f.dir*d.len*.12,w:9,life:26});say(tower(f.to),'GO AROUND! Fuel truck has stalled on the runway! Full power, go around!',1);f.around=true}
 }
 if(f.squall>0){f.squall-=dt;gust.v+=gauss()*2.6*Math.sqrt(dt);gust.u+=gauss()*4*Math.sqrt(dt)}
 for(const o of f.obst){if(o.life!==undefined){o.life-=dt;if(o.life<0){o.gone=true;say(tower(f.to),'Truck is clear. Cleared to land, Stick Seven.')}}
  if(!o.gone&&Math.abs(f.x-o.x)<o.w/2+3&&agl<3.6&&Math.abs(f.vf)>4)return crash({cows:'hit a cow',truck:'hit a fuel truck',wreck:'crashed into the other crash',digger:'drove into a digger'}[o.k],6+Math.abs(f.vf)*.35,o.k==='truck')}
 f.obst=f.obst.filter(o=>!o.gone);
 if(f.lv){command(dt,agl,total);if(f.over)return}
 if(f.cargo)crates(dt);if(f.res&&f.flown)rope(dt,agl);
 const b=f.birds;if(b){b.x+=b.v*dt;if(!b.hit&&Math.abs(b.x-f.x)<13&&Math.abs(b.y-f.y-1.5)<9&&!(b.free=b.free||f.en&&ET.lucky('the geese'))){b.hit=1;f.wE-=22;f.wF-=8;f.comfort-=15;f.thrill+=15;burst(.3,.8,1200);for(let i=0;i<26;i++)f.parts.push({x:f.x,y:f.y+2,vx:R(-9,9)+f.vf*f.dc*.5,vy:R(-3,9),l:R(1,2.6),c:'#fff',r:.35,g:3});
   if(R()<.55)quit('Goose in the engine.');else say('You','Hit a goose. Sorry, goose.',1)}}
 const t=f.traffic;if(t){t.x+=t.v*dt;const z=zoom();if(f.gx==null&&Math.abs(t.x-f.x)<Math.max(8,6.2*z)&&Math.abs(t.y-f.y)<Math.max(4.5,2.6*z))return crash('met another plane head on',40,1)}
 if(f.door>0){f.door-=dt;if(f.V<75/KT){f.shut=(f.shut||0)+dt;if(f.shut>2.5){f.door=0;say(f.job.who,'Got it! It is shut! Never open a window near me again.',1)}}
  if(f.door<=0&&!(f.shut>2.5)){f.pdead='fell out of the door';f.door=0;f.dolls.push(doll(f.x,f.y+1,f.vf*f.dc,1));say('You','Oh no. The seat is empty.',1)}}
 if(f.meet&&f.flown&&agl>40&&Math.abs(STRIPS[f.to].x-f.x)<total*.6){f.meet=false;tanker(170);say('Tanker','Stick Seven, tanker ahead of you, hose is out. Put your nose in the basket. Half price today.')}
 if(f.alien&&f.flown&&agl>30&&Math.abs(STRIPS[f.to].x-f.x)<total*(1-f.alien)){f.alien=0;saucer()}
 if(f.ufo){chase(dt,agl);if(f.over)return}
 if(f.tanker)hose(dt);
 for(const p of f.pops)p.t+=dt;f.pops=f.pops.filter(p=>p.t<1.6);
 if(f.job&&f.hoops.length&&f.flown&&!f.said.rings){f.said.rings=1;say(f.job.who,course(f.job).ask)}
 // nobody blames you for the ring you flew past with a dead engine, a door open, a saucer on you or your nose in a tanker's basket
 if(f.job&&f.flown){let went=0;for(const o of f.hoops)if(!o.ok&&(f.x-o.x)*o.d>0){const y=f.y+1.5-o.y;if(Math.abs(y)<o.r){o.ok=1;ringed(o)}else if(!f.race&&!f.show&&(f.eng==='dead'||f.door>0||f.ufo&&!f.ufo.bye||f.tanker&&!f.tanker.bye||f.res&&!f.res.got))o.ok=-2;else{o.ok=-1;ringed(o)}went=1}
  if(went){f.hoops=f.hoops.filter(o=>o.ok!==-2);if(!f.show&&f.hoops.length&&f.hoops.every(o=>o.ok))say(f.job.who,f.miss?course(f.job).no:course(f.job).yes)}}
 if(f.exam&&f.exam!==2)for(const o of f.hoops)if(!o.ok&&f.x>o.x){o.ok=Math.abs(f.y+1.5-o.y)<o.r?1:-1;if(o.ok>0)burst(.1,.3,4000)}
 if(f.exam===2)for(const o of f.hoops)if(!o.ok&&f.x>o.x){o.ok=Math.abs(f.y+1.5-o.y)<21?1:-1;if(o.ok>0){f.hit++;burst(.1,.4,4000)}else f.miss++;say('Examiner',o.ok>0?pick(['Through. Next.','Good. Keep it steady.','Fine.']):pick(['You missed that one.','That was next to it, not through it.']));
  if(f.miss>1)return done({fail:'You missed two hoops. Small power changes, then wait for the plane to answer.'});if(f.hit+f.miss===5)return done({pass:1})}
 if(f.exam===1&&agl>400/FT)done({pass:1});if(f.exam==='loop'){if(f.loops>=SK.loop.loops)return done({pass:1});if(f.x>STRIPS[f.to].x+1500)return done({fail:`You ran out of sky. Loops: ${f.loops} of ${SK.loop.loops}.`})}
 const sk=SK[f.exam];if(sk&&sk.band&&f.x>sk.end){const p=Math.round(f.lv.in/Math.max(1,f.lv.all)*100);const w=sk.need||70;return done(p>=w?{pass:1}:{fail:`You held the height ${p}% of the way. It takes ${w}%.`})}
 if(sk&&sk.drops&&!f.load&&f.crates.every(c=>c.down)||sk&&sk.drops&&f.x>sk.drops[2]+500&&f.crates.every(c=>c.down)){const n=f.targets.filter(q=>q.got>.6).length;return done(n>=sk.need?{pass:1}:{fail:`${n} of ${sk.drops.length} crates landed close enough. It takes ${sk.need}.`})}
 if(sk&&sk.up){const s=STRIPS[f.to];if(f.y-s.e>sk.up/FT)done({pass:1});else if(s!==EAGLE&&f.onG&&f.x>s.x+s.len/2+4)done({fail:'You ran out of runway. The grass does not count.'})}
}

/* the tanker: holds 42 m/s through the air it is in, climbs early for hills, and trails a basket 30 m back */
const over=(x,r)=>Math.max(high(x,-r,r)+80,WO().sky?300:0); // a safe height for it: over the hills, or over every ship in the sky
function tanker(ahead){const f=F;f.tanker={x:f.x+f.dir*ahead,y:Math.max(f.y+12,over(f.x+f.dir*ahead,300)),d:f.dir,t:0,got:0,on:false,bye:0}}
const basket=T=>({x:T.x-T.d*30,y:T.y-7+Math.sin(T.t*.9)*1.4});
// the parachute meter: a rough ride empties it, steady flying fills it again, and at nothing they jump
function nerves(dt,agl){const f=F,k=NERVE[f.job.type],lost=f.cw-f.comfort;f.cw=f.comfort;if(!k||f.jumped||f.pdead)return;const w=f.job.who;
 if(lost>0){f.nerve-=lost*k*2.1;f.calmT=0}else if((f.calmT+=dt)>.8)f.nerve+=2.5*dt;f.nerve=Math.min(100,f.nerve);
 if(f.nerve<50&&!f.said.chute){f.said.chute=1;say(w,pick(['I am putting the parachute on. Just in case. Fly gently!','Is this the parachute? I am holding the parachute.']),1)}
 if(f.nerve<22&&!f.said.jump){f.said.jump=1;say(w,'One more like that and I am OUT. Smooth it out!',1)}
 if(f.nerve>70)f.said.jump=0;
 if(f.nerve<=0&&agl>35&&!f.onG){f.jumped=true;for(let i=0;i<=f.party;i++)f.chutes.push({x:f.x-f.dir*(3+i*9),y:f.y-2-i*5,vx:f.vf*f.dc*.5,t:-i*.3});f.mass-=f.party*.05+(f.job.type==='heavy'?.24:0);f.party=0;f.hoops=f.hoops.filter(h=>h.ok);burst(.5,.5,700);say(w,pick(['NOPE. I will walk!','Goodbye! Bill me! Do NOT bill me!']),1)}}
/* aliens: the saucer comes at you, then follows at 26 m/s. Stay in its beam for about 2 seconds and it keeps the plane. */
const BEAM=26;
function saucer(){const f=F,x=f.x+f.dir*900;f.ufo={x,y:Math.max(f.y+75,high(x,-600,600)+145),v:-f.dir*26,t:0,g:0,bye:0};say(tower(nearest(f.x)),'Stick Seven, something round is coming at you and it is not one of ours. Keep out of the beam! Dive for speed, turn round, or climb over it.',1)}
function chase(dt,agl){const f=F,u=f.ufo;u.t+=dt;if(u.bye||u.t>40||Math.abs(u.x-f.x)>1500){if(!u.bye)say(tower(nearest(f.x)),pick(['It has gone. We are not writing this down.','It left. Straight up. We saw nothing, Stick Seven.']));u.bye+=dt;u.y+=70*dt;u.x+=u.v*dt;if(u.bye>5)f.ufo=null;return}
 const want=cl((f.x-u.x)*.6,-26,26);u.v+=cl(want-u.v,-22*dt,22*dt);u.x+=u.v*dt;u.y+=cl(high(u.x,-500,500)+145-u.y,-6*dt,6*dt);
 if(Math.abs(f.x-u.x)<11&&Math.abs(f.y-u.y)<5)return crash('flew into a flying saucer',40,1);
 u.on=!f.onG&&agl>8&&Math.abs(f.x-u.x)<BEAM&&f.y<u.y;
 if(u.on){u.g+=dt/1.8;f.vy+=(u.y-f.y>35?4:-3)*dt;f.comfort-=9*dt;f.thrill+=12*dt;f.shake=Math.max(f.shake,.8);if(!u.said){u.said=1;say('You','The beam has got us! Full power, nose down, GO!',1)}
  if(u.g>=1){f.over={kind:'crash',taken:1,cause:'was put back in a field three days later',dead:false,pd:false};f.overT=0;burst(1.2,.8,2600);$('radio').hidden=true;q.length=0;msgT=0;say(tower(nearest(f.x)),'Stick Seven? You were right there. Where did you go?')}}
 else{if(u.g>.35)f.esc=1;u.g=Math.max(0,u.g-dt*.35)}}
function hose(dt){const f=F,T=f.tanker,top=full(f);T.t+=dt;T.x+=(T.d*(T.bye?52:42)+airAt(T.x,T.y).u)*dt;
 if(T.bye){T.on=false;T.y+=7*dt;T.bye+=dt;if(T.bye>14)f.tanker=null;return}
 T.y+=cl(over(T.x+T.d*650,700)-T.y,-3*dt,4*dt);
 if(Math.abs(f.x-T.x)<9&&Math.abs(f.y-T.y)<5)return crash('flew into the tanker',40,1);
 const b=basket(T),ex=b.x-(f.x+f.dir*4),ey=b.y-(f.y+1.6);T.on=f.dir===T.d&&Math.abs(ex)<9&&Math.abs(ey)<4.5&&!f.hurt.leak;
 if(T.on){const g=Math.min(8*dt,top-f.fuel);f.fuel+=g;T.got+=g;f.drank+=g;if(!T.said){T.said=1;burst(.15,.5,700);say('Tanker','Contact. Fuel is flowing. Hold it there.')}}
 const bye=m=>{T.bye=.01;if(f.exam)return done(m?{fail:m}:{pass:1})};
 if(f.fuel>=top-.5){say('Tanker','You are full. Lovely flying. Off we go.');return bye()}
 const left=f.en?1e9:Math.abs(STRIPS[f.to].x-T.x);if(left<(f.exam?500:1700)||T.t>110||Math.abs(f.x-T.x)>800){say('Tanker',T.got>1?'That is all we have time for. Good luck, Stick Seven.':'We cannot wait any longer. Good luck, Stick Seven.');bye('The tanker ran out of time and went home. Your tank was not full.')}}

/* endings */
function done(o){F.over=o;F.overT=1.6}
function stop(){const f=F,s=stripAt(f.x);
 if(f.exam){if(!f.flown)return done({fail:'You ran out of runway before you left it.'});if(climb(f))return done({fail:`You came back down. The test was to climb to ${climb(f)} feet.`});const k=SK[f.exam]||{};if(k.tank)return done({fail:'You landed. The fuel was up there.'});if(k.band||k.drops)return done({fail:'You landed. The test was in the air.'});if(f.net)return done({fail:f.net>1?'You went through the net. It was there to stop you.':'The net stopped you, not the wires. The examiner is untangling it.'});return done(s===f.to?{pass:1}:{fail:'You stopped, but not on the runway.'})}
 done({kind:s<0?'field':'landed',strip:s})}
function doll(x,y,vx,falling){return{x,y,vx:vx*R(.4,.8)+R(-6,6),vy:falling?0:R(6,17),a:R(6),w:R(-9,9),p:R(6)}}
// is anybody riding with you? Not after they jumped, not with crates, and not before the rope has them
const aboard=f=>!f.jumped&&!f.cargo&&!f.show&&!(f.res&&!f.res.got);
function crash(cause,sev,boom){const f=F,g=ground(f.x),odds=cl((sev-8)/13,0,.97)*f.P.safe*(perk('nell')&&f.job?.6:1),dead=R()<odds,pd=f.pdead||aboard(f)&&R()<odds;f.y=Math.max(f.y,g);
 burst(1.8,1,420);burst(.5,1,1500);f.shake=3;const v=f.vf*f.dc;
 for(let i=0;i<34;i++)f.parts.push({x:f.x+R(-3,3),y:f.y+R(0,3),vx:v*R(.2,.9)+R(-9,9),vy:R(2,20),l:R(2,6),c:pick(['#e2382c','#e2382c','#1b2430','#fff']),r:R(.3,1.1),g:9.8,w:R(-9,9),a:R(6),sq:1});
 for(let i=0;i<24;i++)f.parts.push({x:f.x+R(-4,4),y:f.y+R(3),vx:R(-7,7)+v*.2,vy:R(2,12),l:R(.5,1.3),c:pick(['#ffd23f','#ff8a1f']),r:R(1.5,4),g:-1});
 f.dolls.push(doll(f.x,f.y+2,v));if((f.job||f.exam)&&!f.pdead&&aboard(f))for(let i=0;i<=f.party;i++)f.dolls.push(doll(f.x,f.y+2,v));
 f.over={kind:'crash',cause,dead,pd,fire:sev>9||boom};f.overT=0;owe();$('radio').hidden=true;q.length=0;msgT=0;
 say(tower(nearest(f.x)),dead?pick(['Stick Seven? ... Stick Seven? ... Oh dear.','That is a lot of smoke, Stick Seven.','Somebody get the broom.']):'Stick Seven, we saw that. Everybody saw that.')}
function ditch(sink){const f=F,dead=sink>6||f.vf>48,pd=f.pdead||dead&&aboard(f);burst(1.4,.9,800);for(let i=0;i<50;i++)f.parts.push({x:f.x+R(-6,6),y:0,vx:R(-9,9)+f.vf*f.dc*.3,vy:R(5,20),l:R(1,2),c:'#d8f2ff',r:R(.5,1.4),g:9.8});
 f.over={kind:'crash',cause:WO().ditch,dead,pd,wet:1};f.overT=0;owe();f.y=-1.2;say(tower(nearest(f.x)),dead?WO().dead:WO().wet)}
function spark(){F.parts.push({x:F.x-F.dc*2,y:F.y+.2,vx:-F.dc*R(9),vy:R(2,9),l:R(.2,.6),c:'#ffd23f',r:.3,g:9.8})}
function puff(x,y,n){for(let i=0;i<n;i++)F.parts.push({x:x+R(-2,2),y:y+.3,vx:R(-3,3),vy:R(.5,2),l:R(.5,1.1),c:'#d9cdb4',r:R(.7,1.5),g:0})}
function debris(dt){const f=F;if(f.over.fire&&f.overT<9&&R()<dt*22)f.parts.push({x:f.x+R(-3,3),y:ground(f.x)+1,vx:f.wx.wind*.4+R(-1,1),vy:R(4,8),l:R(1.5,3),c:R()<.4?'#ff8a1f':'#4d5661',r:R(1,2.6),g:-1})}
function bits(dt){for(const c of F.chutes){c.t+=dt;if(c.t>0&&c.y>ground(c.x)){c.vx+=((F.wx.wind||0)*.6-c.vx)*dt;c.x+=c.vx*dt;c.y-=(c.t<1?9:6)*dt}}for(const p of F.parts){p.l-=dt;p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.a!==undefined)p.a+=p.w*dt;const g=ground(p.x);if(p.sq&&p.y<g){p.y=g;p.vy*=-.3;p.vx*=.5;p.w*=.4}}F.parts=F.parts.filter(p=>p.l>0);
 for(const d of F.dolls){d.vy-=9.8*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.a+=d.w*dt;const g=ground(d.x);if(d.y<g+.3){d.y=g+.3;d.vy=Math.abs(d.vy)>3?-d.vy*.35:0;d.vx*=.6;d.w*=.5;if(!d.vy){d.a=1.57;d.w=0}}}}

/* ---------- drawing ---------- */
const cv=$('c');let x=cv.getContext('2d'),W=0,H=0,dpr=1;const cam={x:0,y:0,s:0,px:.4};
function fit(){const r=$('view').getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,2);W=r.width;H=r.height;const w=Math.floor(W*dpr),h=Math.floor(H*dpr);if(cv.width===w&&cv.height===h)return;let o=null;if(cv.width&&cv.height&&w&&h){o=document.createElement('canvas');o.width=cv.width;o.height=cv.height;o.getContext('2d').drawImage(cv,0,0)}
 cv.width=w;cv.height=h;if(o)cv.getContext('2d').drawImage(o,0,0)/* the old picture stays until the next one is drawn: no blink of empty sky */}
const X=v=>(v-cam.x)*cam.s,Y=v=>H-(v-cam.y)*cam.s,INK='#1b2430';
function line(p,w=3,c=INK){x.strokeStyle=c;x.lineWidth=w;x.lineCap=x.lineJoin='round';x.beginPath();p.forEach((a,i)=>i?x.lineTo(a[0],a[1]):x.moveTo(a[0],a[1]));x.stroke()}
function shape(p,c,w=3){x.beginPath();p.forEach((a,i)=>i?x.lineTo(a[0],a[1]):x.moveTo(a[0],a[1]));x.closePath();x.fillStyle=c;x.fill();if(w){x.strokeStyle=INK;x.lineWidth=w;x.lineJoin='round';x.stroke()}}
function dot(a,b,r,c,w=0){x.beginPath();x.arc(a,b,Math.max(.1,r),0,7);x.fillStyle=c;x.fill();if(w){x.lineWidth=w;x.strokeStyle=INK;x.stroke()}}
function stick(px,py,s,o={}){ // feet at px,py; s = height in px
 x.save();x.translate(px,py);if(o.a)x.rotate(o.a);const w=Math.max(1.6,s*.06),t=o.t||0,sw=o.walk?Math.sin(t*9)*s*.16:s*.12,ar=o.wave?-s*.75-Math.sin(t*8)*s*.12:-s*.36;
 line([[-sw,0],[0,-s*.38],[sw,0]],w);line([[0,-s*.38],[0,-s*.72]],w);line([[-s*.2,o.wave===2?ar:-s*.4],[0,-s*.64],[s*.2,ar]],w);dot(0,-s*.86,s*.14,'#fff',w);
 if(o.hat){x.fillStyle=INK;x.fillRect(-s*.16,-s*1.02,s*.36,s*.06);x.fillRect(-s*.11,-s*1.1,s*.23,s*.1)}if(o.bag)x.fillStyle='#b5713a',x.fillRect(s*.2,-s*.3,s*.26,s*.3);x.restore()}
function whirly(sx,sy,k,o){const w=Math.max(1.6,k*.17),m=a=>a.map(p=>[p[0]*k,-p[1]*k]),t=o.t||0,on=o.rpm>.05||o.th;x.save();x.translate(sx,sy);x.scale(o.dc,1);x.translate(0,-1.8*k);x.rotate(-o.th);x.translate(0,1.8*k);if(Math.abs(o.dc)<.15)x.scale(3,1);
 if(!o.noGear){line(m([[-1.6,.15],[2,.15],[2.4,.45]]),w*1.3);line(m([[-.9,.15],[-.6,1]]),w);line(m([[1.2,.15],[.9,1]]),w)}
 shape(m([[-.8,2.7],[-5.6,2.6],[-5.7,2.25],[-1,1.5]]),o.col||'#e2382c',w);shape(m([[-5.2,2.5],[-6,3.8],[-5.4,3.8],[-4.7,2.5]]),'#ffd23f',w);
 x.beginPath();x.ellipse(.5*k,-2*k,2.3*k,1.25*k,0,0,7);x.fillStyle=o.col||'#e2382c';x.fill();x.lineWidth=w;x.strokeStyle=INK;x.stroke();x.beginPath();x.ellipse(1.2*k,-2.2*k,1.45*k,.85*k,0,0,7);x.fillStyle=o.night?'#ffe9a0':'#d9f3ff';x.fill();x.stroke();
 dot(1.6*k,-2.2*k,.28*k,'#fff',w*.7);x.fillStyle=INK;x.fillRect(1.34*k,-2.58*k,.6*k,.14*k);if(o.pax)dot(.5*k,-2.2*k,.27*k,'#fff',w*.7);line(m([[.2,3.1],[.2,3.7]]),w*1.2);
 const q=on?Math.abs(Math.sin(t*31)):1;if(on){x.fillStyle='rgba(27,36,48,.18)';x.beginPath();x.ellipse(.2*k,-3.75*k,5*k,.32*k,0,0,7);x.fill()}line(m([[.2-5*q,3.75],[.2+5*q,3.75]]),w*1.1);const z=t*29;line([[(-5.7+Math.cos(z)*.8)*k,(-3+Math.sin(z)*.8)*k],[(-5.7-Math.cos(z)*.8)*k,(-3-Math.sin(z)*.8)*k]],w);x.restore()}
function plane(sx,sy,k,o){if(o.kind===6)return whirly(sx,sy,k,o);if(o.kind)return fleet(sx,sy,k,o); // wheels at sx,sy; k px per metre
 x.save();x.translate(sx,sy);x.scale(o.dc,1);x.rotate(-o.th);const w=Math.max(1.6,k*.17),m=a=>a.map(p=>[p[0]*k,-p[1]*k]);if(Math.abs(o.dc)<.15)x.scale(3,1);
 if(!o.noGear){line(m([[-.3,1.1],[-.5,.4]]),w);line(m([[2.3,1.1],[2.5,.35]]),w);dot(-.5*k,-.42*k,.42*k,'#fff',w);dot(2.5*k,-.34*k,.34*k,'#fff',w)}else x.translate(0,k*.8);
 shape(m([[-4,1.9],[-4.7,3.6],[-3.9,3.6],[-2.9,2.2]]),'#ffd23f',w);
 x.beginPath();x.moveTo(-4.3*k,-1.8*k);x.quadraticCurveTo(-1*k,-.7*k,2.4*k,-.95*k);x.quadraticCurveTo(3.8*k,-1.1*k,3.7*k,-1.7*k);x.quadraticCurveTo(3*k,-2.2*k,1.9*k,-2.2*k);x.lineTo(1.2*k,-3*k);x.lineTo(-1.3*k,-3*k);x.lineTo(-2.2*k,-2.3*k);x.closePath();x.fillStyle=o.col||'#e2382c';x.fill();x.lineWidth=w;x.strokeStyle=INK;x.stroke();
 shape(m([[1.65,2.2],[1.05,2.85],[-1.15,2.85],[-1.6,2.2]]),o.night?'#ffe9a0':'#d9f3ff',w*.6);
 const hb=Math.sin((o.t||0)*13)*.06*(o.sh||0);dot(.75*k,-(2.38+hb)*k,.27*k,'#fff',w*.7);x.fillStyle=INK;x.fillRect(.48*k,-(2.72+hb)*k,.6*k,.14*k);if(o.pax){dot(-.6*k,-(2.38-hb)*k,.27*k,'#fff',w*.7);if(o.sh>.9)dot(-.5*k,-2.3*k,.09*k,INK)}
 line(m([[1,1.3],[.3,3]]),w*.7);if(!o.rip)shape(m([[1.9,3.15],[1.5,3.4],[-1.4,3.3],[-1.6,3.1]]),'#fff',w);
 x.save();x.translate(-3.7*k,-2*k);x.rotate((o.elev||0)*.45);shape(m([[.6,.12],[-1,.1],[-1,-.06],[.6,-.1]]),'#fff',w*.8);x.restore();
 if(o.door)line(m([[-.2,1],[-.9+hb*3,.2]]),w*1.6,'#c42a20');
 const pr=o.rpm>.05?1.35:0;if(pr){x.fillStyle='rgba(27,36,48,.25)';x.beginPath();x.ellipse(3.95*k,-1.65*k,.16*k,1.4*k,0,0,7);x.fill();const a=Math.sin((o.t||0)*47)*1.35;line(m([[3.95,1.65-a],[3.95,1.65+a]]),w)}else line(m([[3.95,.9],[3.95,2.4]]),w);
 dot(3.85*k,-1.65*k,.22*k,'#ffd23f',w*.7);if(o.ice>.12){x.globalAlpha=cl(o.ice,0,1);line(m([[1.9,3.45],[-1.4,3.4]]),w*2,'#fff');line(m([[-1.6,2.5],[-4,2.2]]),w*2,'#fff')}x.restore()}
function fleet(sx,sy,k,o){const K=o.kind,w=Math.max(1.6,k*.17),m=a=>a.map(p=>[p[0]*k,-p[1]*k]),t=o.t||0,hb=Math.sin(t*13)*.06*(o.sh||0),L=[0,4.4,4.2,5.6,6,5.2,0,3.7][K],nose=[0,4,3.5,4.4,5.4,4.6,0,3.7][K],col=o.col||['','#2f6fd0','#f0a51e','#7a4fb0','#f4f7fa','#2ea05a','','#ff5fa8'][K],trim=['','#ffd23f','#c9402f','#ffd23f','#e2382c','#ffd23f','','#1b2430'][K];
 x.save();x.translate(sx,sy);x.scale(o.dc,1);x.rotate(-o.th);if(Math.abs(o.dc)<.15)x.scale(3,1);
 const top=K===4?2.35:2.3;
 if(!o.noGear){const wr=K===2?.6:.42;line(m([[-.4,1.1],[-.5,.4]]),w);line(m([[nose-1.4,1.1],[nose-1.3,.35]]),w);dot(-.5*k,-wr*k,wr*k,'#fff',w);dot((nose-1.3)*k,-.34*k,.34*k,'#fff',w)}else x.translate(0,k*.8);
 if(K===5)shape(m([[2,1.2],[1.5,.55],[-2,.55],[-3,1.5]]),'#c5cfd8',w);
 shape(m([[-L+.6,1.9],[-L-.5,K===4?4.1:3.6],[-L+.4,K===4?4.1:3.6],[-L+2,2.2]]),trim,w);
 if(K===2&&!o.rip){shape(m([[1.9,1.05],[1.7,1.25],[-1.4,1.2],[-1.6,1]]),'#fff',w)}
 x.beginPath();x.moveTo(-L*k,-1.85*k);x.quadraticCurveTo(-1*k,-.7*k,(nose-1.2)*k,-.95*k);x.quadraticCurveTo((nose+(K===1||K===4?.9:.1))*k,-1.15*k,nose*k,-1.6*k);x.quadraticCurveTo((nose-1)*k,-2.25*k,(nose-2)*k,-top*k);
 if(K===2)x.lineTo(-2*k,-top*k);else{x.quadraticCurveTo((nose-3)*k,-3.15*k,(nose-4)*k,-2.95*k);x.lineTo((-L+3)*k,-2.75*k);x.quadraticCurveTo((-L+1)*k,-2.3*k,-L*k,-2.2*k)}
 x.closePath();x.fillStyle=col;x.fill();x.lineWidth=w;x.strokeStyle=INK;x.stroke();line(m([[-L+1.4,1.75],[nose-.7,1.65]]),w*1.3,trim);
 if(K===7)for(let i=0;i<4;i++)shape(m([[-3+i*.45,2.1],[-2.85+i*.45,1.3],[-2.62+i*.45,1.3],[-2.77+i*.45,2.1]]),i%2?'#1b2430':'#fff',w*.3);
 const heads=1+(o.pax?1+(o.party||0):0),h0=K===2?.75:nose-2.9,gap=K===2?1.35:1.25;for(let i=0;i<[0,2,2,4,5,3,0,1][K];i++){const a=h0-i*gap;if(K!==2)dot(a*k,-2.35*k,.44*k,o.night?'#ffe9a0':'#d9f3ff',w*.6);if(i<heads){const b=-(K===2?2.75:2.33)*k+(i%2?hb:-hb)*k;dot(a*k,b,(K===2?.34:.24)*k,'#fff',w*.7);if(!i){x.fillStyle=INK;x.fillRect((a-.28)*k,b-.36*k,.6*k,.14*k)}else if(o.sh>.9)dot((a+.08)*k,b+.06*k,.08*k,INK)}}
 if(K===2){line(m([[1.5,1.2],[1.3,3.7]]),w*.8);line(m([[-1.2,1.2],[-1.2,3.7]]),w*.8);if(!o.rip)shape(m([[2,3.7],[1.6,3.95],[-1.5,3.85],[-1.7,3.65]]),'#fff',w)}
 else if(!o.rip)shape(m(K===4?[[1.4,1.5],[-1.6,.95],[-2.3,1.05],[-.8,1.6]]:[[1.7,1.45],[-1.3,1.05],[-1.7,1.2],[-.4,1.6]]),'#fff',w);
 x.save();x.translate((-L+.5)*k,-2.05*k);x.rotate((o.elev||0)*.45);shape(m([[.7,.12],[-1,.1],[-1,-.06],[.7,-.1]]),'#fff',w*.8);x.restore();
 if(K===4){shape(m([[-1.6,2.3],[-1.4,3],[-3.5,3],[-3.7,2.4]]),'#c5cfd8',w);if(o.rpm>.1)for(let i=0;i<3;i++)dot((-4.2-i*.9*o.rpm)*k,-2.7*k,(.38-i*.09)*k,'rgba(255,255,255,.7)')}
 const props=K===4?[]:K===3?[[2.6,1.35]]:[[nose+.25,1.6]];if(K===3)shape(m([[2.4,1],[2.5,1.65],[.6,1.7],[.3,1.2]]),'#c5cfd8',w);
 for(const[a,b]of props){if(o.rpm>.05){x.fillStyle='rgba(27,36,48,.25)';x.beginPath();x.ellipse(a*k,-b*k,.16*k,1.35*k,0,0,7);x.fill();const q=Math.sin(t*47)*1.3;line(m([[a,b-q],[a,b+q]]),w)}else line(m([[a,b-.75],[a,b+.75]]),w);dot(a*k,-b*k,.2*k,trim,w*.7)}
 if(o.door)line(m([[-.2,1],[-.9+hb*3,.2]]),w*1.6,'#c42a20');if(o.ice>.12){x.globalAlpha=cl(o.ice,0,1);line(m([[nose-2.4,3.1],[-L+3,2.95]]),w*2,'#fff');x.globalAlpha=1}x.restore()}
const pics={};function picture(K){if(pics[K])return pics[K];const c=document.createElement('canvas'),old=x;c.width=300;c.height=150;x=c.getContext('2d');plane(150,128,21,{kind:K,dc:1,th:0,rpm:0,pax:1,party:PLANES[K].seats-1});x=old;return pics[K]=c.toDataURL()}
function cloud(cx,cy,r,c,w){x.fillStyle=c;x.beginPath();for(const[a,b,k]of[[-1.1,.1,.5],[-.5,-.25,.65],[.25,-.3,.72],[.95,.05,.52],[0,.15,.7]]){x.moveTo(cx+(a+k)*r,cy+b*r);x.arc(cx+a*r,cy+b*r,k*r,0,7)}x.fill()}
const SKY={breezy:['#4fb4e6','#bfe9f7'],windy:['#5aa3c9','#d6e8e6'],fog:['#b9c7cd','#e3e9ea'],ice:['#7da7c4','#dfeaf2'],storm:['#45586b','#93a7b0'],night:['#0d1836','#2c4270']};
function scene(f,t){const wx=f.wx,n=!!wx.night,sk=SKY[wx.k],gr=x.createLinearGradient(0,0,0,H);gr.addColorStop(0,sk[0]);gr.addColorStop(1,sk[1]);x.fillStyle=gr;x.fillRect(0,0,W,H);
 if(n){for(let i=0;i<50;i++)dot((i*137.5)%W,(i*71.3)%(H*.6),i%3?.9:1.6,'#fff');dot(W*.8,H*.2,26,'#fff6d6')}else if(wx.k==='breezy')dot(W*.82,H*.24,34,'#ffd23f');
 for(let i=0;i<8;i++){const p=.12+.05*(i%3),w0=W+400,cx=((i*317-cam.x*cam.s*p+t*wx.wind)%w0+w0)%w0-200;cloud(cx,H*(.13+.09*(i%4)),40+14*(i%3),n?'#26395f':wx.k==='storm'?'#6c7f8d':'#fff')}
 if(WO().sea){x.fillStyle=n?'#142a55':wx.k==='storm'?'#4f7486':'#7cc3df';x.fillRect(0,H*.7,W,H);if(WORLD===1){x.fillStyle=n?'#17324d':'#7fb9a2';for(let i=0;i<4;i++){const c=((i*431-cam.x*cam.s*.16)%(W+500)+W+500)%(W+500)-250;x.beginPath();x.ellipse(c,H*.71,90+30*(i%3),18+10*(i%2),0,Math.PI,0);x.fill()}}}
 else if(WO().sky)for(const[p,c,a,b]of[[.12,n?'#1c2c52':'#e4f3fa',.66,52],[.3,n?'#22345f':'#f2fafd',.82,64]])for(let i=0;i<9;i++){const w0=W+500,cx=((i*197-cam.x*cam.s*p)%w0+w0)%w0-250;cloud(cx,H*a+12*(i%3),b+9*(i%4),c)}
 else for(const[p,c,a,b]of[[.18,n?'#1c2c52':wx.k==='storm'?'#7d929a':'#9fd3cf',.6,60],[.4,n?'#17244a':wx.k==='storm'?'#647c7c':'#7fc2a4',.74,44]]){x.fillStyle=c;x.beginPath();x.moveTo(0,H);for(let i=0;i<=W+20;i+=20){const u=i+cam.x*p*2.4;x.lineTo(i,H*a-b*Math.sin(u/190)-b*.5*Math.sin(u/83+1))}x.lineTo(W,H);x.fill()}
 // storm cells behind plane
 for(const c of wx.cells){const cx=X(c.x),r=c.r*cam.s;if(cx<-r*1.5||cx>W+r*1.5)continue;x.fillStyle='rgba(50,66,82,.45)';{const top=Math.max(-5,Y(165));x.fillRect(cx-r*.9,top,r*1.8,H-top)}
  x.strokeStyle='rgba(215,235,245,.65)';x.lineWidth=1.5;x.beginPath();for(let i=0;i<60;i++){const a=cx-r*.9+((i*97+t*90)%(r*1.8)),top=Math.max(-5,Y(165)),b=top+((i*53+t*620)%Math.max(60,H-top));x.moveTo(a,b);x.lineTo(a-5,b+17)}x.stroke();
  x.globalAlpha=.92;for(let i=0;i<4;i++)cloud(cx+(i-1.5)*r*.42,Y(165+i%2*70+60),r*.42,i%2?'#3b4a59':'#2e3b49');x.globalAlpha=1}
 // land
 volcano(t,n);
 const turf=n?'#1b3a33':wx.k==='storm'?'#58805a':wx.k==='ice'?'#dfeaf0':'#6dbb5c';
 x.beginPath();x.moveTo(-5,H+5);const pts=[];for(let i=-10;i<=W+10;i+=6){const wy=land(cam.x+i/cam.s);pts.push([i,Y(wy)]);x.lineTo(i,Y(wy))}x.lineTo(W+10,H+5);if(!WO().sky){x.fillStyle=turf;x.fill();line(pts,4,n?'#4f7d86':INK);if(WORLD)sand(pts,n)}
 x.fillStyle=WO().sky?n?'#3a4d7c':'#fff':n?'#1d3f73':'#2f8fc4';let wet=null;for(let i=-10;i<=W+10;i+=6){const z=land(cam.x+i/cam.s)<=0;if(z&&wet===null)wet=i;if((!z||i>W)&&wet!==null){x.fillRect(wet,Y(0)-3,i-wet,H);wet=null}}
 if(WORLD&&Y(0)<H+60)surf(t,n);
 // trees, houses
 const i0=Math.floor(cam.x/70),i1=Math.ceil((cam.x+W/cam.s)/70);for(let i=i0;i<=i1;i++){const h=Math.abs(Math.sin(i*12.9898)*43758.5)%1,wx0=i*70+h*50,g=ground(wx0);if(g<4||STRIPS.some(s=>Math.abs(wx0-s.x)<s.len/2+90))continue;const a=X(wx0),b=Y(g),k=Math.max(cam.s,1.6);
  if(WORLD===1&&h<.93){const u=(h-.5)*5*k;line([[a,b],[a+u*.4,b-5*k],[a+u,b-9*k]],Math.max(2.5,k*.55),n?'#5d4a3a':'#a9743f');for(const[q,w]of[[-4.6,1.4],[-3.4,-1.6],[3.4,-1.6],[4.6,1.4],[0,-2.6]])line([[a+u,b-9*k],[a+u+q*.55*k,b-9*k-1.5*k+w*.3*k],[a+u+q*k,b-9*k+w*k]],Math.max(2.5,k*.7),n?'#12302b':'#2f7d4a');continue}
  if(h<.72){line([[a,b],[a,b-5*k]],Math.max(2,k*.5));shape([[a-2.6*k,b-3*k],[a,b-(9+h*5)*k],[a+2.6*k,b-3*k]],n?'#12302b':h<.35?'#2f7d4a':'#3f9455',Math.max(1.5,k*.3))}else if(h>.93){shape([[a-4*k,b],[a-4*k,b-4*k],[a,b-7*k],[a+4*k,b-4*k],[a+4*k,b]],n?'#334467':'#fff',2);x.fillStyle=n?'#ffe48a':'#6cc5ea';x.fillRect(a-1*k,b-3*k,2*k,2*k)}}
 // strips
 STRIPS.forEach((s,i)=>{const a=X(s.x-s.len/2),b=X(s.x+s.len/2),yy=Y(s.e);if(b<-200||a>W+200)return;if(s.deck)hull(s,a,b,yy,t,n);x.fillStyle='#4b5563';x.fillRect(a,yy-2,b-a,Math.max(6,cam.s*2.2));x.fillStyle='#fff';for(let u=s.x-s.len/2+10;u<s.x+s.len/2-10;u+=30)x.fillRect(X(u),yy+cam.s*.5,14*cam.s,Math.max(1.5,cam.s*.45));
  if(s.deck&&!WO().sky)island(s,b,yy,t,n);const k=Math.max(cam.s,1.8),tx=X(s.x+s.len/2+(s.deck?-24:42));line([[tx,yy],[tx,yy-14*k]],k*1.6);shape([[tx-4*k,yy-14*k],[tx-5*k,yy-19*k],[tx+5*k,yy-19*k],[tx+4*k,yy-14*k]],n?'#ffe9a0':'#d9f3ff',2.5);stick(tx,yy-14*k,3.8*k,{wave:f.closed===i?2:0,t});shape([[tx-6*k,yy-19*k],[tx,yy-22*k],[tx+6*k,yy-19*k]],'#e2382c',2.5);
  if(i===0&&S.level>5){const a=X(s.x+s.len/2+85);shape([[a-4*k,yy],[a-3*k,yy-6*k],[a+3*k,yy-6*k],[a+4*k,yy]],'#c5cfd8',2.5);stick(a,yy-6*k,9*k,{hat:1,wave:1,t:0})}
  const sx=X(s.x-s.len/2+(s.deck?5:-30)),fw=wx.wind+gust.u*.7,dr=cl(Math.abs(fw)/14,.1,1),sg=Math.sign(fw)||1;line([[sx,yy],[sx,yy-8*k]],2.5);shape([[sx,yy-8*k],[sx+sg*6*k*dr,yy-(7.4*dr+3*(1-dr))*k],[sx+sg*6*k*dr,yy-(6.8*dr+2.4*(1-dr))*k],[sx,yy-6.4*k]],'#ff8a1f',2);
  x.font='22px "Gochi Hand",cursive';x.textAlign='center';x.fillStyle=n||s.deck?'#fff':INK;x.fillText(s.n+(f.closed===i?' (CLOSED)':''),cl((Math.max(a,0)+Math.min(b,W))/2,70,W-70),yy+cam.s*2.2+(s.deck?21:26));
  if(n)for(let u=0;u<=s.len;u+=35)dot(X(s.x-s.len/2+u),yy-3,3,u<1||u>s.len-20?'#ff6a58':'#ffe48a')});
 for(const o of f.obst||[]){const a=X(o.x),b=Y(ground(o.x)),k=Math.max(cam.s,1.8);
  if(o.k==='cows')for(let i=-1;i<2;i++){const c=a+i*8*k;x.fillStyle='#fff';x.strokeStyle=INK;x.lineWidth=2;x.fillRect(c-2*k,b-3*k,4*k,1.8*k);x.strokeRect(c-2*k,b-3*k,4*k,1.8*k);dot(c+2.4*k,b-3*k,.8*k,'#fff',2);dot(c-.6*k,b-2.3*k,.5*k,INK);line([[c-1.6*k,b],[c-1.6*k,b-1.3*k]],2);line([[c+1.6*k,b],[c+1.6*k,b-1.3*k]],2)}
  if(o.k==='truck'){shape([[a-4*k,b-.8*k],[a-4*k,b-4*k],[a+2*k,b-4*k],[a+2*k,b-.8*k]],'#ffd23f',2.5);shape([[a+2*k,b-.8*k],[a+2*k,b-3.2*k],[a+4*k,b-2.8*k],[a+4.4*k,b-.8*k]],'#fff',2.5);dot(a-2.4*k,b-.7*k,.8*k,'#fff',2.5);dot(a+2.8*k,b-.7*k,.8*k,'#fff',2.5);stick(a+7*k,b,4*k,{wave:2,t})}
  if(o.k==='wreck'){plane(a,b,k,{dc:-1,th:-.5,col:'#6b7681',noGear:1});for(let i=0;i<6;i++)dot(a+Math.sin(t*2+i)*2*k+i*wx.wind*.3,b-(3+((t*5+i*3)%16))*k,(1+((t*5+i*3)%16)*.14)*k,i%2?'#ff8a1f':'rgba(60,70,80,.7)');stick(a+9*k,b,4*k,{wave:2,t})}
  if(o.k==='digger'){shape([[a-4*k,b-1*k],[a-4*k,b-4.5*k],[a+1*k,b-4.5*k],[a+2*k,b-1*k]],'#ffd23f',2.5);line([[a+1*k,b-3*k],[a+5*k,b-7*k],[a+8*k,b-1*k]],k*.9);dot(a-2.5*k,b-.7*k,.9*k,INK);dot(a+.8*k,b-.7*k,.9*k,INK);stick(a-8*k,b,4*k,{t})}}
}
// the pieces of the other worlds
function sand(pts,n){let r=[];const end=()=>{if(r.length>1)line(r,7,n?'#8d8468':'#f3dc9b');r=[]};for(const p of pts){const h=(H-p[1])/cam.s+cam.y;if(h>.3&&h<10)r.push([p[0],p[1]+5]);else end()}end()}
function surf(t,n){const y=Y(0)-3;if(WO().sky){const k=Math.max(16,cam.s*13),o=Math.floor(cam.x*cam.s/k);for(let i=-1;i<W/k+2;i++){const q=i+o,r=k*(.72+.28*Math.sin(q*2.3));dot(q*k-cam.x*cam.s,y+r*.35,r,n?'#3a4d7c':'#fff')}return}
 x.strokeStyle=n?'rgba(190,215,255,.4)':'rgba(255,255,255,.75)';x.lineWidth=2.5;x.beginPath();const o=Math.floor(cam.x/22);for(let i=0;i<W/cam.s/22+2;i++){const wx=(i+o)*22,a=X(wx+Math.sin(t+i+o)*2),b=y+8+((i+o)*37%5)*9;if(land(wx)>0)continue;x.moveTo(a,b);x.quadraticCurveTo(a+3*cam.s,b-4,a+6*cam.s,b)}x.stroke()}
function volcano(t,n){const v=WO().volcano;if(!v)return;const a=X(v),b=Y(land(v)+8);if(a<-400||a>W+400)return;const k=Math.max(cam.s,.9);for(let i=0;i<9;i++){const q=(t*.22+i/9)%1;x.globalAlpha=.55*(1-q);dot(a+(F?F.wx.wind:4)*q*9*k+Math.sin(i*3+t)*6*k,b-q*170*k,(12+q*44)*k,n?'#4a4f63':'#8b8f98')}x.globalAlpha=1;dot(a,b+3*k,20*k,'#ff8a1f');for(let i=0;i<4;i++){const q=(t*.7+i/4)%1;dot(a+(i-1.5)*17*q*k,b-(70*q-80*q*q)*k,2.6*k,'#ff5a2a',1.5)}}
function netting(yy){const f=F;if(!f||!f.missed||f.demo)return;const s=STRIPS[f.missed-1],a=X(netX(s)),k=cam.s,h=(f.up?5.4:.5)*k,lean=f.net===1?f.dir*2.2*k:0;if(f.net>1)return;line([[a,yy],[a,yy-h]],Math.max(3,k*.5),'#ff8a1f');if(f.up)for(let i=1;i<6;i++)line([[a,yy-h*i/6],[a+lean,yy-h*(i-.5)/6]],1.5,'#fff');for(let i=0;i<4;i++)line([[a-2+lean*i/4,yy],[a+2+lean*i/4,yy-h]],2,'#ff8a1f')}
// what stands on a ship: the bridge with its turning radar, a flag, and two planes that never fly
function island(s,b,yy,t,n){const k=cam.s,x1=b-30*k,c=n?'#33415c':'#a9b3bd';shape([[x1-26*k,yy],[x1-26*k,yy-9*k],[x1-19*k,yy-9*k],[x1-19*k,yy-14*k],[x1-5*k,yy-14*k],[x1-5*k,yy-6*k],[x1,yy-6*k],[x1,yy]],c,2.5);for(let i=0;i<4;i++){x.fillStyle=n?'#ffe9a0':'#d9f3ff';x.fillRect(x1-(17.5-3.2*i)*k,yy-12.4*k,2.2*k,2*k)}
 const mx=x1-12*k,q=Math.cos(t*1.6)*4*k;line([[mx,yy-14*k],[mx,yy-20*k]],Math.max(2,k*.6));line([[mx-q,yy-20*k],[mx+q,yy-20*k]],Math.max(3,k*1.1),'#e2382c');line([[x1-22*k,yy-9*k],[x1-22*k,yy-17*k]],Math.max(1.5,k*.4));const w=Math.sin(t*4)*k*.6;shape([[x1-22*k,yy-17*k],[x1-28*k,yy-16*k+w],[x1-22*k,yy-14.4*k]],'#ffd23f',1.5)}
function hull(s,a,b,yy,t,n){const k=cam.s,w=b-a,c=n?'#33415c':'#8a97a4',c2=n?'#28344c':'#6f7c8a';
 if(WO().sky){const d=s.deep*k;for(let i=0;i<4;i++){const px=a+w*(.14+.24*i),q=Math.abs(Math.sin(t*9+i))*.9+.1;line([[px,yy+d*.7],[px,yy+d*1.35]],Math.max(3,k*1.6));x.fillStyle='rgba(27,36,48,.35)';x.beginPath();x.ellipse(px,yy+d*1.4,w*.085*q+3,Math.max(3,k*1.3),0,0,7);x.fill()}
  shape([[a-6*k,yy],[b+6*k,yy],[b-w*.06,yy+d*.75],[b-w*.16,yy+d],[a+w*.16,yy+d],[a+w*.06,yy+d*.75]],c,3);for(let i=0;i<Math.floor(w/(22*k));i++)dot(a+w*.1+i*w*.8/Math.floor(w/(22*k)),yy+d*.62,Math.max(2,k*1.6),n?'#ffe9a0':'#d9f3ff',2);return}
 const wl=Y(-2);shape([[a-4*k,yy],[b+10*k,yy],[b-6*k,wl],[a+5*k,wl]],c,3);x.fillStyle='#b5392c';x.fillRect(a+6*k,Math.min(wl,Y(1.5)),Math.max(0,w-13*k),Math.max(0,wl-Y(1.5)));for(let i=0;i<5;i++)dot(a+w*(.12+.17*i),yy+(wl-yy)*.45,Math.max(1.6,k*1.1),c2)
 for(let i=0;i<3;i++){const q=(t*.5+i/3)%1;x.globalAlpha=.7*(1-q);dot(a-q*30*k,wl-2,(2+q*3)*k,'#fff')}x.globalAlpha=1}
// the level mission command gave you, the other planes, crates and circles, and somebody waving
function mission2(f,k,t){const n=f.wx.night;
 if(f.lv&&!f.over&&!f.lv.free){const l=f.lv,y=Y(l.y),ok=l.on&&Math.abs(f.y-l.y)<BAND,c=ok?'#2ea05a':'#ff8a1f';x.fillStyle=ok?'rgba(46,160,90,.13)':'rgba(255,138,31,.13)';x.fillRect(-9,y-BAND*cam.s,W+18,BAND*2*cam.s);x.setLineDash([16,12]);line([[-9,y],[W+9,y]],3,c);x.setLineDash([]);x.font='20px "Gochi Hand",cursive';x.textAlign='left';x.lineWidth=5;x.strokeStyle='#fff';const ty=cl(y-6,170,H-60);x.strokeText('Level '+l.n,12,ty);x.fillStyle=n?INK:c;x.fillText('Level '+l.n,12,ty)}
 for(const p of f.planes||[]){const b=p.at;if(!b)continue;const a=X(b.x);if(a<-60||a>W+60)continue;plane(a,Y(b.y),k,{dc:b.dir,th:b.th,rpm:b.up?1:0,t,kind:p.k,col:p.c});x.font='17px "Patrick Hand",cursive';x.textAlign='center';x.fillStyle=n?'#fff':INK;if(!b.ground)x.fillText(f.show?p.n:`${p.n}, level ${p.lv+1}`,a,Y(b.y)-4.8*k)}
 for(const q of f.targets||[]){const a=X(q.x),b=Y(q.y)-3;if(a<-120||a>W+120)continue;const s=cam.s;if(WO().sky){for(const e of[-60,60]){line([[a+e*s,b],[a+e*s,b-9*s]],2);dot(a+e*s,b-14*s,7*s,'#e2382c',2.5)}shape([[a-66*s,b],[a+66*s,b],[a+58*s,b+5*s],[a-58*s,b+5*s]],'#c98345',2.5)}for(const[r,c]of[[42,'#fff'],[14,q.got===1?'#2ea05a':'#e2382c']]){x.fillStyle=c;x.strokeStyle=INK;x.lineWidth=2.5;x.beginPath();x.ellipse(a,b,r*s,Math.max(4,r*s*.16),0,0,7);x.fill();x.stroke()}const e=a+(WO().sky?52:58)*s,h=Math.max(16,4*s);if(q.y<=0){x.fillStyle='#ff8a1f';x.strokeStyle=INK;x.lineWidth=2.5;x.beginPath();x.roundRect(e-h*.7,b-3,h*1.4,8,4);x.fill();x.stroke()}stick(e,b+(q.y<=0?-2:3),h,{wave:q.got?0:2,t})}
 if(f.cargo&&f.load&&!f.onG&&!f.over){const p=aim(f),a=X(p.x),b=Y(p.y);x.setLineDash([5,7]);line([[X(f.x),Y(f.y)],[a,b]],1.5,n?'#fff':INK);x.setLineDash([]);shape([[a,b],[a-8,b-14],[a+8,b-14]],'#ffd23f',2.5)}
 for(const c of f.crates||[]){const a=X(c.x),b=Y(c.y),s=Math.max(8,cam.s*2.2);if(!c.down&&c.t>.7){x.fillStyle='#fff';x.strokeStyle=INK;line([[a-s*.5,b-s],[a-s,b-s*2.3]],1.5);line([[a+s*.5,b-s],[a+s,b-s*2.3]],1.5);x.lineWidth=2;x.beginPath();x.arc(a,b-s*2.3,s*1.05,Math.PI,0);x.closePath();x.fill();x.stroke()}shape([[a-s*.5,b],[a-s*.5,b-s],[a+s*.5,b-s],[a+s*.5,b]],'#c98345',2);line([[a-s*.5,b],[a+s*.5,b-s]],1.5)}
 const r=f.res;if(r&&!f.demo){const a=X(r.x),b=Y(r.y),s=Math.max(16,cam.s*4);if(a>-60&&a<W+60&&!r.got){if(WO().sky)dot(a,b-s*1.9,s*.8,'#e2382c',2.5),line([[a-s*.3,b-s*1.2],[a,b-s*.2],[a+s*.3,b-s*1.2]],1.5);if(r.y<=0){x.fillStyle='#ff8a1f';x.strokeStyle=INK;x.lineWidth=2.5;x.beginPath();x.roundRect(a-s*.8,b-4,s*1.6,9,5);x.fill();x.stroke()}stick(a,b-3,s,{wave:2,t})}if(r.on&&!r.got){line([[X(f.x),Y(f.y)],[mix(X(f.x),a,.6),mix(Y(f.y),b-s,.5)],[a,b-s*.6]],2.5)}}}
function hoops(f,front){for(const o of f.hoops){const a=X(o.x),r=(o.r||21)*cam.s;if(a<-r||a>W+r)continue;x.strokeStyle=o.ok>0?'#2ea05a':o.ok<0?'#7b8894':o.loop?'#e2382c':'#ffd23f';x.lineWidth=Math.max(5,cam.s*1.8);x.beginPath();x.ellipse(a,Y(o.y),r*.28,r,0,front?-1.57:1.57,front?1.57:4.71);x.stroke();if(o.loop&&front&&!o.ok){x.font='24px "Gochi Hand",cursive';x.textAlign='center';x.lineWidth=5;x.strokeStyle='#fff';x.strokeText('LOOP after this',a,Y(o.y)-r-10);x.fillStyle='#c22a1f';x.fillText('LOOP after this',a,Y(o.y)-r-10)}}}
function chute(px,py,s,t){const w=Math.sin(t*2)*s*.15;x.fillStyle='#fff';x.strokeStyle=INK;x.lineWidth=2;line([[px,py-s],[px-s*.9+w,py-s*2.1]],1.5);line([[px,py-s],[px+s*.9+w,py-s*2.1]],1.5);line([[px,py-s],[px+w,py-s*2.1]],1.5);x.fillStyle='#ff8a1f';x.beginPath();x.arc(px+w,py-s*2.1,s*.95,Math.PI,0);x.closePath();x.fill();x.stroke();stick(px,py,s,{wave:2,t})}
function drawUfo(u,t){const k=Math.max(cam.s,1.9),a=X(u.x),b=Y(u.y),g=Y(ground(u.x)),w=BEAM*cam.s;if(!u.bye){const c=x.createLinearGradient(0,b,0,g);c.addColorStop(0,u.on?'rgba(120,255,120,.75)':'rgba(170,255,140,.5)');c.addColorStop(1,'rgba(170,255,140,.12)');x.fillStyle=c;x.beginPath();x.moveTo(a-6*k,b);x.lineTo(a+6*k,b);x.lineTo(a+w,g);x.lineTo(a-w,g);x.fill()}
 x.save();x.translate(a,b+Math.sin(t*3)*k);x.rotate(cl(u.v*.006,-.2,.2));x.lineWidth=2.5;x.strokeStyle=INK;x.fillStyle='#d9f3ff';x.beginPath();x.arc(0,-1.5*k,5*k,Math.PI,0);x.fill();x.stroke();dot(0,-3.6*k,1.5*k,'#7bd66a',2);dot(-.6*k,-3.8*k,.35*k,INK);dot(.6*k,-3.8*k,.35*k,INK);
 x.fillStyle='#9aa7b3';x.beginPath();x.ellipse(0,0,12*k,3*k,0,0,7);x.fill();x.stroke();for(let i=-2;i<3;i++)dot(i*4.4*k,.4*k,.8*k,(Math.floor(t*6)+i)%2?'#ffd23f':'#e2382c');x.restore()}
// over the plane: how close the passenger is to jumping, and how much of a hold the beam has
function meters(f,k){if(f.over||f.onG)return;const a=X(f.x),b=Y(f.y)-5.6*k,bar=(v,c,t,y)=>{const w=58;x.fillStyle='#fff';x.strokeStyle=INK;x.lineWidth=2;x.beginPath();x.roundRect(a-w/2,y,w,9,4);x.fill();x.fillStyle=c;x.fillRect(a-w/2+1.5,y+1.5,(w-3)*cl(v,0,1),6);x.stroke();x.font='15px "Patrick Hand",cursive';x.textAlign='center';x.lineWidth=3;x.strokeStyle='#fff';x.strokeText(t,a,y-4);x.fillStyle=INK;x.fillText(t,a,y-4)};
 if(f.ufo&&f.ufo.g>.02)bar(f.ufo.g,'#4cc24a','Beam has you',b-30);if(f.job&&NERVE[f.job.type]&&!f.jumped&&!f.pdead&&aboard(f))bar(f.nerve/100,f.nerve<25?'#e2382c':f.nerve<55?'#ff8a1f':'#2ea05a',f.nerve<25?'About to jump':f.nerve<55?'Nervous':f.nerve<80?'Uneasy':'Calm',b)}
function pops(f){if(!f.pops)return;x.font='26px "Gochi Hand",cursive';x.textAlign='center';for(const p of f.pops){const w=x.measureText(p.s).width/2+8,a=p.on?cl(X(f.x),w,W-w):X(p.x),b=(p.on?Y(f.y)-68:Y(p.y))-p.t*26;x.globalAlpha=cl(1.6-p.t,0,1);x.strokeStyle='#fff';x.lineWidth=5;x.strokeText(p.s,a,b);x.fillStyle=p.c?'#c22a1f':'#1f7a43';x.fillText(p.s,a,b)}x.globalAlpha=1}
function drawTanker(T,k,t){const b=basket(T),K=k*1.75,bx=X(b.x),by=Y(b.y),hx=X(T.x)-T.d*4.2*K,hy=Y(T.y)-1.5*K;x.strokeStyle=INK;x.lineWidth=2.5;x.beginPath();x.moveTo(hx,hy);x.quadraticCurveTo((hx+bx)/2,by+3,bx,by);x.stroke();
 plane(X(T.x),Y(T.y),K,{dc:T.d,th:0,rpm:1,t,col:'#9aa7b3'});const r=5*cam.s;x.strokeStyle=T.on?'#2ea05a':'#ffd23f';x.fillStyle=T.on?'rgba(46,160,90,.3)':'rgba(255,210,63,.25)';x.lineWidth=4;x.beginPath();x.ellipse(bx,by,r*.55,r,0,0,7);x.fill();x.stroke()}
function camera(f,dt){const g=(ground(f.x)+ground(f.x+f.dir*70)*1+ground(f.x+f.dir*140))/3,agl=Math.max(0,f.y-Math.min(g,ground(f.x))),mx=cl(W/190,2.3,4.6),near=f.tanker&&!f.tanker.bye&&Math.abs(f.tanker.x-f.x)<130,want=cl(H*.42/(agl+6),near?Math.max(2.6,mx*.8):Math.min(1.35,mx),Math.max(2.6,mx))*(f.show&&!f.onG?.72:1),k=cam.s?1-Math.exp(-dt*1.8):1;
 cam.s=mix(cam.s||want,want,k);const px=f.under&&tuck(f.under)<H*.5?.13:.5-.2*f.dir;cam.px=k===1?px:mix(cam.px,px,k*.7);const aim=f.ufo||f.lv&&!f.lv.free||f.en&&ET.aim(f)||f.tanker&&!f.tanker.bye||f.job&&f.hoops.some(o=>!o.ok&&Math.abs(o.x-f.x)<700);cam.py=mix(cam.py||.4,aim?.58:.4,1-Math.exp(-dt*1.5));const py=f.fly?f.under?tuck(f.under):H*.72:Math.max(H*cam.py,f.en?Math.min(235,H*.6):0,H*.76-(f.y-ground(f.x))*cam.s);
 cam.gy=k===1||cam.gy===undefined?f.y-(H-py)/cam.s:mix(cam.gy,f.y-(H-py)/cam.s,1-Math.exp(-dt*5));cam.y=cam.gy;cam.x=f.x-cam.px*W/cam.s}
function draw(f,dt){const t=f.t;x.setTransform(dpr,0,0,dpr,0,0);camera(f,dt);
 const sh=calm?0:f.shake*(f.over?Math.max(0,1-f.overT):1);x.save();x.translate(gauss()*sh*1.6,gauss()*sh*1.6);scene(f,t);hoops(f,0);
 const k=f.fly?cl(W/52,9,15):Math.max(cam.s,W<560?4.1:5.4),g=Y(ground(f.x)),crashed=f.over&&f.over.kind==='crash';
 if(!crashed&&!f.look){x.fillStyle='rgba(20,30,40,.28)';x.beginPath();x.ellipse(X(f.x),g+2,k*4,k*.6,0,0,7);x.fill()}
 // wind streaks
 if(f.wu!==undefined&&!f.onG){x.strokeStyle=f.wx.night?'rgba(255,255,255,.35)':'rgba(255,255,255,.75)';x.lineWidth=2;for(let i=0;i<14;i++){const p=((i*173+t*(f.wu*cam.s*1.4-f.vf*f.dc*cam.s))%(W+160)+W+160)%(W+160)-80,b=(i*61.7)%(H*.75),l=f.wu*2.6,v=f.wv*4;x.beginPath();x.moveTo(p,b);x.quadraticCurveTo(p+l*.5,b-v*.2,p+l,b-v);x.stroke()}}
 if(f.birds&&!f.birds.hit)for(let i=0;i<9;i++){const a=X(f.birds.x+(i%2?-1:1)*Math.ceil(i/2)*2.6),b=Y(f.birds.y+1.5+Math.ceil(i/2)*1.3-3+Math.sin(t*2+i)*.6),q=Math.sin(t*11+i)*4,s=Math.max(5,cam.s*1.4);line([[a-s,b-q],[a,b],[a+s,b-q]],2.6)}
 if(f.traffic)plane(X(f.traffic.x),Y(f.traffic.y),k,{dc:f.traffic.d,th:0,rpm:1,t,col:'#2f6fd0'});
 if(f.en)ET.draw(f,k,t);
 if(f.missed)netting(Y(STRIPS[f.missed-1].e));mission2(f,k,t);wayDown(f);
 if(NET&&!f.demo)NET.draw(f,k,t);
 if(f.hold>0){x.font='90px "Gochi Hand",cursive';x.textAlign='center';x.lineWidth=10;x.strokeStyle='#fff';x.fillStyle='#e2382c';const s=f.hold>3?'Ready':String(Math.ceil(f.hold));x.strokeText(s,W/2,300);x.fillText(s,W/2,300)}else if(f.slip&&f.t-f.slip<.4){x.font='18px "Patrick Hand",cursive';x.textAlign='center';x.fillStyle='#17703a';x.fillText('Slipstream',X(f.x),Y(f.y)+24)}
 if(f.ufo)drawUfo(f.ufo,t);for(const c of f.chutes||[])if(c.t>0)chute(X(c.x),Y(Math.max(c.y,ground(c.x))),Math.max(9,cam.s*3),c.t);
 if(f.tanker)drawTanker(f.tanker,k,t);
 if(f.ghost&&!crashed){const g=raceG(f.ghost,f.air),a=X(g.x),b=Y(g.y);if(a>-60&&a<W+60){x.globalAlpha=.45;plane(a,b,k,{dc:Math.sign(STRIPS[f.to].x-STRIPS[f.from].x),th:g.th,rpm:g.home?0:1,t,kind:f.ghost.k,col:'#fff'});x.globalAlpha=.8;x.font='18px "Patrick Hand",cursive';x.textAlign='center';x.fillStyle=f.wx.night?'#fff':INK;x.fillText(f.ghost.p,a,b-4.6*k);x.globalAlpha=1}}
 if(f.look);else if(!crashed)plane(X(f.x),Y(f.y),k,{dc:f.turn?f.dc:f.dir,th:f.th,rpm:f.rpm,t,kind:f.kind,col:NET?NET.col():undefined,party:f.party,elev:f.elev,pax:f.en?f.en.riders.length:(f.job||f.exam)&&!f.race&&!f.pdead&&aboard(f),sh:f.shake,noGear:f.noGear,rip:f.rip,ice:f.ice,door:f.door>0,night:f.wx.night});
 else if(f.over.taken){const q=cl(f.overT/1.8,0,1),u=f.ufo;if(q<1)plane(mix(X(f.x),X(u.x),q),mix(Y(f.y),Y(u.y),q),k*(1-q*.8),{dc:f.dir,th:q*5,kind:f.kind,rpm:0});else{u.bye+=dt;u.y+=60*dt}}
 else if(f.over.wet)plane(X(f.x),Y(-1.5-f.overT*.5),k,{kind:f.kind,dc:f.dir,th:-.35,noGear:1});
 else plane(X(f.x),Y(ground(f.x)),k,{dc:f.dir,th:-.55+Math.atan(slope(f.x)*f.dir),noGear:1,rip:1,kind:f.kind,col:f.over.fire?'#54404a':undefined});
 if(f.fly){const a=X(f.x)-4.4*k,b=Y(f.y)-1.6*k,s=k*3.6,w=Math.sin(t*9)*s*.09;line([[a,b],[a-s*.3,b+s*.02]],3);line([[a-s*.3,b+s*.02],[a-s*.72,b+s*.1+w*.4]],3);line([[a-s*.72,b+s*.1+w*.4],[a-s*1.08,b+w*1.4]],3);line([[a-s*.72,b+s*.1+w*.4],[a-s*1.06,b+s*.22-w]],3);dot(a-s*.24,b-s*.1,s*.13,'#fff',3);dot(a-s*.2,b-s*.1,s*.035,INK)}
 if(f.eng==='dead'&&!f.over&&!f.onG)for(let i=0;i<5;i++)dot(X(f.x)+f.dir*(3*k-((t*60+i*17)%85)),Y(f.y+2)-((t*60+i*17)%85)*.25,3+((t*60+i*17)%85)*.1,'rgba(60,70,80,.45)');
 hoops(f,1);pops(f);if(f.job)meters(f,k);
 for(const p of f.parts){const s=Math.max(cam.s,2);if(p.sq){x.save();x.translate(X(p.x),Y(p.y));x.rotate(p.a);x.fillStyle=p.c;x.strokeStyle=INK;x.lineWidth=1.5;x.fillRect(-p.r*s,-p.r*s*.4,p.r*s*2,p.r*s*.8);x.strokeRect(-p.r*s,-p.r*s*.4,p.r*s*2,p.r*s*.8);x.restore()}else{x.globalAlpha=cl(p.l,0,.9);dot(X(p.x),Y(p.y),p.r*s,p.c);x.globalAlpha=1}}
 f.dolls.forEach((d,i)=>{const s=Math.max(cam.s*2.4,14),alive=f.over&&f.overT>2.6&&(i===(f.pdead?1:0)?!f.over.dead:!f.over.pd&&!f.pdead);if(f.over&&f.over.wet)return stick(X(d.x),Y(-.6)+s*.4,s,{wave:f.over.dead?0:2,t});stick(X(d.x),Y(d.y),s,alive?{wave:2,t}:{a:d.a+(d.vy?0:0),t})});
 // weather on top
 if(f.wx.ice){const b=Y(ICE);x.fillStyle='rgba(150,166,180,.72)';if(b>0){x.fillRect(0,-5,W,b);for(let i=0;i<W+80;i+=70)dot(i-((cam.x*cam.s)%70),b,38,'rgba(150,166,180,.72)');x.font='20px "Gochi Hand",cursive';x.textAlign='center';x.fillStyle=INK;if(b>130)x.fillText('Icing above here',W/2,b+4)}if(f.y>ICE){x.fillStyle='#fff';for(let i=0;i<40;i++)x.fillRect((i*97+t*-f.dir*300)%W+(f.dir>0?W:0)*((i*97+t*-f.dir*300)%W<0),(i*53+t*90)%H,3,3)}}
 if(f.wx.fog||f.wx.night){const c=f.wx.night?'10,18,42':'214,222,226',r=f.wx.night?190:150,a=X(f.x)+f.dir*40,b=Y(f.y),gr=x.createRadialGradient(a,b,r*.5,a,b,r*2.1);gr.addColorStop(0,`rgba(${c},0)`);gr.addColorStop(1,`rgba(${c},${f.wx.night?.72:.95})`);x.fillStyle=gr;x.fillRect(-9,-9,W+18,H+18);
  STRIPS.forEach(s=>{for(let u=0;u<=s.len;u+=35){const p=X(s.x-s.len/2+u);if(p>0&&p<W&&(f.wx.night||Math.abs(p-a)<r*2.6))dot(p,Y(s.e)-3,3.2,u<1||u>s.len-20?'#ff6a58':'#ffe48a')}})}
 if(f.en)ET.top(f,k,t);
 if(f.hurt&&f.hurt.woozy){const z=f.hurt.woozy*(.75+.25*Math.sin(t*1.7)),gr=x.createRadialGradient(W/2,H/2,H*(.75-.5*z),W/2,H/2,H*(1.15-.35*z));gr.addColorStop(0,'rgba(20,28,38,0)');gr.addColorStop(1,`rgba(20,28,38,${.95*z})`);x.fillStyle=gr;x.fillRect(-9,-9,W+18,H+18)}
 if(f.flash>0){x.fillStyle=`rgba(255,255,255,${calm?.25:f.flash*.8})`;x.fillRect(-9,-9,W+18,H+18);line([[X(f.x)-30,0],[X(f.x)+16,Y(f.y)*.4],[X(f.x)-14,Y(f.y)*.55],[X(f.x),Y(f.y)]],4,'#ffd23f')}
 x.restore();
 if(f.V!==undefined&&!f.demo)f.en?ET.map(f):map(f)}
function map(f){const w=W-20,h=50,x0=10,y0=8,a=-1000,b=14000,mx=v=>x0+8+(cl(v,a,b)-a)/(b-a)*(w-16),my=v=>y0+h-5-cl(v,0,480)*.082;x.save();x.fillStyle='rgba(255,255,255,.94)';x.strokeStyle=INK;x.lineWidth=3;x.beginPath();x.roundRect(x0,y0,w,h,10);x.fill();x.stroke();x.clip();
 for(const c of f.wx.cells){x.fillStyle='rgba(69,88,107,.6)';x.fillRect(mx(c.x-c.r),y0,mx(c.x+c.r)-mx(c.x-c.r),h)}
 x.beginPath();x.moveTo(x0,y0+h);for(let i=0;i<=w;i+=3)x.lineTo(x0+i,my(land(a+(i-8)/(w-16)*(b-a))));x.lineTo(x0+w,y0+h);x.fillStyle=WO().sky?'#cfe6f2':'#8ccf7d';x.fill();if(WO().sea){x.fillStyle='#4fa6d6';x.fillRect(x0,my(0)-1,w,9)}
 if(f.lv){x.setLineDash([5,4]);line([[x0,my(f.lv.y)],[x0+w,my(f.lv.y)]],1.5,'#ff8a1f');x.setLineDash([])}for(const p of f.planes)if(p.at&&p.at.up)dot(mx(p.at.x),my(p.at.y),4,p.c,1);for(const q of f.targets)dot(mx(q.x),my(q.y)-2,3.4,q.got?'#2ea05a':'#e2382c',1);if(f.res&&!f.res.got)dot(mx(f.res.x),my(f.res.y)-3,4,'#ff8a1f',1.5);
 if(f.wx.ice)line([[x0,my(ICE)],[x0+w,my(ICE)]],1.5,'#7b8ea0');
 x.textAlign='center';x.font='14px "Patrick Hand",cursive';STRIPS.forEach((s,i)=>{const p=mx(s.x),t=i===f.target&&!climb(f)&&f.exam!==2;line([[p-6,my(s.e)],[p+6,my(s.e)]],5,f.closed===i?'#e2382c':INK);if(t){line([[p,my(s.e)],[p,my(s.e)-20]],2);shape([[p,my(s.e)-21],[p+12,my(s.e)-16],[p,my(s.e)-11]],'#e2382c',1.5)}if(f.closed===i){line([[p-6,my(s.e)-13],[p+6,my(s.e)-3]],3,'#e2382c');line([[p+6,my(s.e)-13],[p-6,my(s.e)-3]],3,'#e2382c')}if(W>640){x.fillStyle=INK;x.fillText(s.n,cl(p,60,W-60),y0+14)}});
 if(f.ghost){const g=raceG(f.ghost,f.air);x.globalAlpha=.6;dot(mx(g.x),my(g.y),4,'#fff',2);x.globalAlpha=1}
 for(const o of f.hoops)if(!o.ok)dot(mx(o.x),my(o.y),2.6,'#e0a800');if(f.tanker)dot(mx(f.tanker.x),my(f.tanker.y),4,'#7b8894');
 if(NET)NET.map((a,b,c)=>dot(mx(a),my(b),4,c,1));
 if(f.ufo)dot(mx(f.ufo.x),my(f.ufo.y),5,'#4cc24a');
 if(f.traffic)dot(mx(f.traffic.x),my(f.traffic.y),4,'#2f6fd0');if(f.birds&&!f.birds.hit)dot(mx(f.birds.x),my(f.birds.y),3,INK);
 const px=mx(f.x),py=my(f.y),d=f.dir;shape([[px+8*d,py],[px-6*d,py-5],[px-6*d,py+5]],'#ffd23f',2);x.restore()}

/* the clue: what to do now, from guide.js. Only one voice at a time: the tanker, the rope, a level or a ring come first. It stays up for
 * most of a second, so you can read it, unless the next one can't wait. The dotted way down is not drawn when you could not see it */
function clue(f){if(f.en)return f.clue=f.over?null:ET.clue(f);const D=STRIPS[f.target],l=f.lv;let c=null;
 if(f.flown&&!f.onG&&!f.over&&!climb(f)&&f.exam!==1&&f.exam!==2&&f.exam!=='loop'&&!(f.show&&(f.due||Math.abs(f.rot)>.7))&&!(f.tanker&&!f.tanker.bye)&&!(f.door>0)&&!(f.ufo&&!f.ufo.bye)&&!(f.res&&!f.res.got)&&!f.missed&&!(f.blind>0)){
  if(!f.wx.fog)c=StickGuide.hill(f,D,ground);
  if(f.cargo&&f.load&&f.targets.some(q=>!q.got)){const h=c;c=StickGuide.crate(f,aim(f));if(h&&!(c&&c.u))c=h;if(c&&c.k==='again'&&(STRIPS[f.to].x-f.x)*f.dir<900)c=null}
  if(!c&&!(f.exam&&f.cargo)&&!(l&&!l.free&&f.closed<0)&&!(f.job&&f.hoops.some(o=>!o.ok&&!o.down&&(o.x-f.x)*f.dir>0)))c=StickGuide.land(f,D,ground);}
 const o=f.clue;if(o&&c&&c.k!==o.k&&!c.u&&o.k!=='drop'&&f.t-f.clueT<.8)return o;if(!c||!o||c.k!==o.k)f.clueT=f.t;return f.clue=c}
function wayDown(f){const c=f.clue,D=STRIPS[f.target];if(!c||f.heli||f.over||f.blind>0||f.wx.fog||!/^(soon|start|high|highfast|low|good|fast|slow)$/.test(c.k))return;const p=StickGuide.path(f,D,ground),far=Math.min(1500,Math.max(500,(f.y-p.e)/p.sl)),at=d=>[X(p.td-f.dir*d),Y(p.e+d*p.sl)];
 x.setLineDash([3,13]);x.lineCap='round';line([at(0),at(far)],5,f.wx.night?'#fff':c.now===2?'#2ea05a':'#ff8a1f');x.setLineDash([]);x.lineCap='butt'}

/* gauges */
const gz={};for(const i of['gs','ga','gv','gt','gf','gw']){const d=$(i);gz[i]=[d,d.querySelector('b'),d.querySelector('u')]}
const G=(i,t,p,bad)=>{const[d,b,u]=gz[i];if(b.textContent!==t)b.textContent=t;u.style.width=cl(p,0,1)*100+'%';d.className=bad?'bad':''};
const rot=(p,m=1)=>Math.round(31*Math.sqrt(m/p.wing)*KT/5)*5;
const loopLine=f=>Math.abs(f.rot)>.7?'Keep holding Nose up, all the way round':f.V<36?`Full power first. ${Math.round(f.V*KT)} knots, you want 75`:'';
// flying left the cockpit is a mirror: nose buttons on the right, power on the left, and A and D trade places, so pulling
// back (away from where you fly) always lifts the nose. It changes as the plane comes round, never under a held finger.
let left=null;const facing=f=>(f.turn>0&&f.dc?f.dc:f.dir)<0;
function sides(f){const l=facing(f);if(l===left)return;const first=left===null||f.t<.5;left=l;$('radio').classList.toggle('left',l);$('dash').classList.toggle('left',l);
 $('dash').querySelector('[data-k=up] small').textContent=l?'D':'A';$('dash').querySelector('[data-k=down] small').textContent=l?'A':'D';if(!first){$('dash').classList.remove('swap');void $('dash').offsetWidth;$('dash').classList.add('swap');if(l&&!sides.told){sides.told=1;say('Radio',TOUCH?'You are flying left, so the nose and power buttons trade sides.':'You are flying left, so A and D trade places: D is nose up now.')}}}
function dash(){const f=F,agl=f.y-ground(f.x),bl=f.blind>0,w=(f.wu||0)*f.dir;
 sides(f);G('gs',bl?'??':Math.round(f.V*KT)+' kt'+(f.warn?' STALL':''),bl?0:f.V/80/f.P.vn,f.warn||f.V>74*f.P.vn);G('ga',bl?'??':Math.round(agl*FT)+' ft',bl?0:agl/450,!f.onG&&agl<25&&f.vy<-5);
 G('gv',bl?'??':(f.vy>=0?'+':'')+Math.round(f.vy*196.85/50)*50+' fpm',bl?0:.5+f.vy/24,!f.onG&&(agl<60&&f.vy<-3.2));G('gt',f.eng==='dead'?(f.armed?'Power up!':f.fuel>0&&!f.hurt.seized?'Cut to zero':'Dead'):Math.round(f.thr*100)+'%',f.thr,f.eng==='dead');
 G('gf',Math.round(f.fuel/full(f)*100)+'%',f.fuel/full(f),f.fuel<20);G('gw',bl?'??':kts(f.wu||0)+(w>0?' tail':' head'),Math.abs(w)/22,Math.abs(w)>13);
 const D=STRIPS[f.target],d=Math.abs(D.x-f.x)/1609;let s;$('drop').hidden=!f.cargo;if(f.cargo){const u=`Drop (${f.load})`;if($('dropn').textContent!==u)$('dropn').textContent=u}
 const T=f.tanker,ft=v=>Math.round(Math.abs(v)*FT/10)*10,hint=v=>ft(v)<20?'level with you':`${ft(v)} feet ${v>0?'above':'below'} you`,sip=()=>{const b=basket(T),dx=(b.x-f.x)*f.dir-4;return T.on?`Filling up: ${Math.round(f.fuel/full(f)*100)}%. Hold it there`:`Basket: ${ft(dx)} feet ${dx>0?'ahead':'behind'}, ${hint(b.y-f.y-1.6)}`};
 if(f.over)s='';else if(f.en)s=T&&!T.bye?sip():ET.line(f,ft,hint);else if(f.cat)s=f.thr>.05?'Hold power up. At full power the catapult fires':'Hold power up for the catapult';else if(f.heli&&!f.flown)s=f.thr<=.5?'Power past half to lift off':'Going up';else if(f.wire)s='The wire has you';else if(f.net===1)s='The net has you';else if(f.missed)s=f.up?'Missed the wires. FULL POWER to go round, or the net gets you':'Net is down. Nose up, go round';else if(f.heli&&f.onG)s='Power all the way down to stop';else if(f.exam===1)s='Climb to 400 feet';else if(f.exam===2)s=`Hoops: ${f.hit} through, ${f.miss} missed`;else if(!f.flown)s=f.onG&&f.thr<.05?'Hold power up to roll':f.V<30*Math.sqrt(f.mass/f.P.wing)?`Wait for ${rot(f.P,f.mass)} knots`:'Nose up, gently';else if(f.exam==='loop'&&!f.onG)s=loopLine(f)||`Loops: ${f.loops} of ${SK.loop.loops}. Hold Nose up`;else if(climb(f)&&!f.onG)s=`Climb to ${climb(f)} feet above the runway`;
 else if(f.onG)s=f.thr>.05?'Power to zero to brake':'Braking';else if(f.door>0)s=`Door open! Under 75 knots for 3 seconds (${Math.ceil(f.door)}s left)`;else{s=`${f.closed>=0?'Diverted: ':''}${D.n}, ${d.toFixed(1)} mi ${Math.sign(D.x-f.x)===f.dir?'ahead':'BEHIND you, turn round'}`;
  if(T&&!T.bye)s=sip();
  else if(f.res&&!f.res.got){const dx=(f.res.x-f.x)*f.dir,up=f.y-f.res.y;s=f.res.on?`Hold it there: ${Math.max(0,3.5-f.res.t).toFixed(1)}s`:Math.abs(dx)>60?`${f.job.who}: ${ft(dx)} feet ${dx>0?'ahead':'BEHIND you'}`:up>=30?`Lower. They are ${ft(up)} feet below`:Math.abs(dx)>13?`${ft(dx)} feet ${dx>0?'ahead':'behind'}. Easy now`:'Slow down and hover'}
  else if(f.cargo&&f.load&&f.targets.some(q=>!q.got&&(q.x-f.x)*f.dir>-20)){const q=f.targets.filter(q=>!q.got&&(q.x-f.x)*f.dir>-20).sort((a,b)=>(a.x-b.x)*f.dir)[0];s=`Next circle: ${ft(q.x-f.x)} feet. Crates left: ${f.load}`}
  else if(f.lv&&f.closed<0&&!f.lv.free){const l=f.lv,o=l.y-f.y;s=Math.abs(o)<BAND?`Level ${l.n}, hold it here. ${l.end?((l.end-f.x)/1609).toFixed(1)+' mi to go':`${D.n} ${d.toFixed(1)} mi`}`:`Your level is ${hint(o)}`}
  else if(f.show&&f.due)s=loopLine(f)||'LOOP NOW! Hold Nose up';
  else if(f.show&&f.stage.some(o=>!o.ok)){const o=f.stage.find(o=>!o.ok),p=place(f);s=`${p.gap!=null?ORD[p.n-1]+behind(p)+'. ':''}${o.n===f.stage.length-1?'Finish line':`Checkpoint ${o.n+1}`}: ${hint(o.y-f.y-1.5)}`}
  else if(f.job){const i=f.hoops.findIndex(o=>!o.ok);if(i>=0&&(f.hoops[i].x-f.x)*f.dir>0)s=`Ring ${i+1} of ${f.hoops.length}: ${hint(f.hoops[i].y-f.y-1.5)}`}
  if(f.job&&CLOCK.includes(f.job.type))s+=`. Clock ${Math.max(0,Math.ceil(f.job.limit-f.time))}s`;if(f.ghost&&!(T&&!T.bye)&&f.closed<0){const l=Math.round(lead(f));s+=l?`. ${Math.abs(l)}s ${l>0?'ahead of':'behind'} your ghost`:'. Level with your ghost'}}
 if(D.deck&&f.flown&&!f.onG&&!f.over&&d<.55&&!climb(f)&&(!f.lv||f.lv.free)&&!(f.cargo&&f.exam)&&!f.tanker){const v=StickWorlds.heave(STRIPS,f.target,f.t);s=`${D.n}, ${Math.round(d*5280/50)*50} feet. Deck ${Math.abs(v)<.35?D.e>D.e0?'at the top':'at the bottom':v>0?'coming UP':'going down'}`}
 const c=clue(f);if(c){const m=/Deck (at the \w+|coming UP|going down)$/.exec(s),q=/Clock \d+s|\d+s (ahead of|behind) your ghost|Level with your ghost/.exec(s);s=c.t+(m&&c.now!==-1?`. ${m[0]}`:'')+(q&&!c.u?`. ${q[0]}`:'')}
 $('goalt').className=c?c.now===1?'now':c.now===2?'good':c.now<0?'bad':'':'';$('drop').classList.toggle('now',!!c&&c.k==='drop');
 // the green mark on the airspeed: the speed you want now
 const vt=f.over||f.onG||f.heli?0:f.door>0?70/KT:f.tanker&&!f.tanker.bye?42:c&&/^(soon|start|high|highfast|low|good|fast|slow|flare)$/.test(c.k)?StickGuide.speed(f):0,mk=$('gsm');mk.hidden=!vt||bl;if(vt)mk.style.left=cl(vt/80/f.P.vn,0,1)*100+'%';
 $('goal').hidden=!s;if($('goalt').textContent!==s)$('goalt').textContent=s}

/* ---------- on the ground ---------- */
const show=(h,c='')=>{const p=$('panel');p.hidden=false;p.innerHTML=`<div class="sheet ${c}">${h}</div>`;p.scrollTop=0;$('dash').hidden=$('top').hidden=$('goal').hidden=$('radio').hidden=true;fit()};
const on=(i,fn)=>{const e=$(i);if(e)e.onclick=()=>{audio();fn()}};
const PASS=60,PARTS=[['eng','Engine','An engine this worn quits in the air.'],['gear','Landing gear','Wheels this weak fold on a hard landing.'],['frame','Wings and body','Bent wings give less lift.']];
const failing=()=>PARTS.filter(a=>S[a[0]]<=PASS),fixCost=k=>Math.ceil((100-S[k])*3.5);
const insp=(big)=>`<svg width="70" height="86" viewBox="0 0 62 76" fill="none" stroke="#1b2430" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><circle cx="26" cy="16" r="10" fill="#fff"/><path d="M14 9H40M18 9V3H34V9" fill="#1b2430"/><path d="M26 26V50M26 50L17 73M26 50L35 73M26 34L42 44M26 34L16 45L34 42"/><rect x="38" y="30" width="18" height="24" fill="#ffd23f"/><path d="M43 38h8M43 45h8" stroke-width="2.5"/></svg>`;
const CALLS={g:['Good',0],r:['Repair',60],x:['Replace',180]},flawed=c=>c.ok!=='g';
let look=null; // which part is on the bench, and what you are doing to it
function newCheck(self){const B=Bench,all=Object.keys(B.PARTS).filter(p=>S.plane!==4||!['prop','plugs','mags','cyl','har'].includes(p)),riding=S.bugs.map(b=>b.p).filter(p=>all.includes(p)),mixed=all.slice().sort(()=>R()-.5),ids=[...new Set([...riding,...mixed])].slice(0,4);
 const n=Math.max(riding.length,pick(S.eng>75?[0,1,1]:S.eng>50?[1,1,2]:[2,2,3])),parts={};
 ids.map((p,i)=>[p,i]).sort(()=>R()-.5).forEach(([p,i])=>{const old=S.bugs.find(b=>b.p===p),list=Object.keys(B.C[p]).filter(k=>flawed(B.C[p][k])===(i<n));parts[p]={c:old?old.c:pick(list),tests:[],call:null}});
 const cy=parts.cyl&&parts.cyl.c,badCyl=1+Math.floor(R(4)),reads=[0,1,2,3].map(()=>(cy==='ok2'?71:74)+Math.floor(R(4)));if(cy&&flawed(B.C.cyl[cy]))reads[badCyl-1]=46+Math.floor(R(10));
 S.check={self:!!self,parts,badCyl,reads,used:0,time:S.mech?95:60};save()}
function inspection(){look=null;if(S.check)return checkView();backdrop(S.at);
 show(`<div class="row" style="flex-wrap:nowrap">${insp()}<div><h2>Inspection day</h2><p>The inspector is walking over with a clipboard.</p></div></div><p>You have to sign for your own plane. Test four parts, decide what is good and what is not, then put your name on it.</p><p><b>Why look properly:</b> the inspector only checks some of your work. Whatever you both miss is still on the plane when you take off.</p><p class="row"><button class="go" id="b1">Open it up</button><button id="b2">Sign without looking</button></p>`,'mid');
 on('b1',()=>{newCheck();checkView()});on('b2',()=>{newCheck();for(const p in S.check.parts)S.check.parts[p].call='g';signOff()})}
const clock=()=>{const k=S.check,l=k.time-k.used;return l>=0?`${l} minutes left`:`<span class="neg">${-l} minutes over, $3 each</span>`};
function checkView(){const k=S.check,B=Bench,ids=Object.keys(k.parts),left=ids.filter(p=>!k.parts[p].call).length,n=ids.filter(p=>flawed(B.C[p][k.parts[p].c])).length;backdrop(S.at);
 show(`<div class="row sp"><h2>${k.self?'Looking it over':'Sign it off'}</h2><b>${clock()}</b></div><p>${ids.some(p=>k.parts[p].tests.length||k.parts[p].call)?'Call every part, then sign.':'Pick a part. Test it, then make your call. Not everything is broken, and looks can fool you.'}${S.mech?` <b>Dot says:</b> "${n?`I count ${n} bad one${n>1?'s':''}. I am not telling you which.`:'I cannot find a thing wrong with it.'}"`:''}</p>
 <div class="cards">${ids.map(p=>{const q=k.parts[p];return`<button data-part="${p}">${B.bench(p,q.c,'',{reads:k.reads,bad:flawed(B.C[p][q.c])?k.badCyl:0,key:'both'})}<span><b>${B.PARTS[p].n}</b><span>${q.call?CALLS[q.call][0]:q.tests.length?'Started':'To check'}</span></span></button>`}).join('')}</div>
 <button class="go" id="b1" ${left?'disabled':''}>${left?`${left} part${left>1?'s':''} still to call`:`Sign it: ${S.pilot}`}</button>`);
 $('panel').querySelectorAll('[data-part]').forEach(e=>e.onclick=()=>{audio();look={p:e.dataset.part,tool:'',sel:0,listen:'',key:'both'};partView()});on('b1',signOff)}
function partView(){const k=S.check,B=Bench,p=look.p,q=k.parts[p],c=B.C[p][q.c],pt=B.PARTS[p],top=$('panel').scrollTop,use=(t,m)=>{if(!q.tests.includes(t)){q.tests.push(t);k.used+=m}};let tools='',read='';
 const st={sel:look.sel,listen:look.listen,reads:k.reads,bad:flawed(c)?k.badCyl:0,key:look.key},b=(d,on,t)=>`<button data-do="${d}" class="${on?'on':''}">${t}</button>`;
 if(p==='cyl'){tools=`<b>Test a cylinder, 10 minutes each</b><div class="tools">${[1,2,3,4].map(i=>`<button style="flex-basis:20%" data-do="cyl:${i}" class="${look.sel===i?'on':''}">No. ${i}${q.tests.includes('c'+i)?`<small>${k.reads[i-1]} of 80</small>`:''}</button>`).join('')}</div>`+(look.sel?`<b>Where is the air going? Listen at:</b><div class="tools">${[['in','Intake'],['ex','Exhaust'],['oil','Oil filler']].map(([a,t])=>b('listen:'+a,look.listen===a,t)).join('')}</div>`:'');
  const hit=look.sel===st.bad&&{exv:'ex',inv:'in',rings:'oil'}[q.c]===look.listen;read=look.sel?`<b>No. ${look.sel} holds ${k.reads[look.sel-1]} of 80 psi.</b> ${look.listen?(hit?'Loud, steady hiss.':look.listen==='oil'?'Faint hiss.':'Quiet.'):''}`:c.look}
 else{if(p==='mags'){tools=`<b>Turn the key, free</b><div class="tools">${[['l','Left'],['r','Right'],['both','Both']].map(([a,t])=>b('key:'+a,look.key===a&&!look.tool,t)).join('')}</div>`;if(look.key!=='both'&&!look.tool){const v=c.d[look.key==='l'?0:1];read=`<b>${look.key==='l'?'Left':'Right'} only: ${1800-v} rpm, a drop of ${v}.</b> ${v===0?'Nothing changed at all.':c.rough&&look.key==='r'?'The whole engine shakes.':'Still running smooth.'}`}}
  const run=B.TOOLS[p].find(t=>t[0]===look.tool);tools+=`<b>Use a tool</b><div class="tools">${B.TOOLS[p].map(([a,t,m])=>b('tool:'+a,look.tool===a,`${t}<small>${q.tests.includes(a)?'Done':m+' minutes'}</small>`)).join('')}</div>`;read=read||(run?`<b>${run[1]}:</b> ${c.t[look.tool]}`:c.look)}
 show(`<div class="row sp"><h2>${pt.n}</h2><b>${clock()}</b></div><div class="two"><div><div class="shot">${B.bench(p,q.c,look.tool,st)}</div><div class="read" aria-live="polite">${read}</div></div><div>${tools}<details ${look.man?'open':''} id="man"><summary>Read the manual, free</summary><ul style="margin:6px 0;padding-left:20px">${pt.man.map(m=>`<li>${m}</li>`).join('')}</ul></details></div></div>
 <p><b>Your call:</b></p><div class="calls">${Object.entries(CALLS).map(([a,[t,cost]],i)=>`<button class="c${a}" data-do="call:${a}"><b>${t}${cost?', $'+cost:''}</b>${pt.call[i]}</button>`).join('')}</div><p><button id="b2">Back to the other parts</button></p>`);
 $('panel').scrollTop=top;$('man').ontoggle=e=>{if(look)look.man=e.target.open};on('b2',checkView);
 $('panel').querySelectorAll('[data-do]').forEach(e=>e.onclick=()=>{audio();const[a,v]=e.dataset.do.split(':');
  if(a==='call'){q.call=v;burst(.12,.6,300);save();return checkView()}
  if(a==='cyl'){look.sel=+v;look.listen='';use('c'+v,10);burst(.4,.25,2200)}if(a==='listen'){look.listen=v;const hit=look.sel===st.bad&&{exv:'ex',inv:'in',rings:'oil'}[q.c]===v;burst(hit?1.3:.4,hit?.7:.06,hit?3000:900)}
  if(a==='key'){look.key=v;look.tool='';use('key'+v,0);burst(.3,.3,300)}if(a==='tool'){look.tool=v;look.key='both';use(v,B.TOOLS[p].find(t=>t[0]===v)[2]);burst(.15,.3,v==='spark'||v==='volt'?4000:1200)}save();partView()})}
function signOff(){const k=S.check,B=Bench,rows=[],miss=[];let cost=0,waste=0,right=0,caught=0;look=null;
 for(const p in k.parts){const q=k.parts[p],c=B.C[p][q.c],n=B.PARTS[p].n,pay=CALLS[q.call][1];cost+=pay;let t,v=pay?-pay:0,cls='';S.bugs=S.bugs.filter(b=>b.p!==p);
  if(q.call===c.ok){right++;if(flawed(c)){S.found[p+'.'+q.c]=1;t=`<b>${n}: well spotted.</b> ${c.n}. ${c.why}`;cls='pos'}else t=`<b>${n}.</b> You signed it off.`}
  else if(!flawed(c)||(c.ok==='r'&&q.call==='x')){waste++;t=`<b>${n}: more than it needed.</b> It was: ${c.n.toLowerCase()}.${c.ok==='r'?' A repair would have done.':''}`}
  else{const need=B.showing(p,q.c),skip=need&&!q.tests.includes(need)?B.TOOLS[p].find(a=>a[0]===need)[1]:p==='cyl'&&!q.tests.includes('c'+k.badCyl)?'pressure on cylinder '+k.badCyl:'';
   if(!k.self&&R()<.4){caught++;v-=fineOf(100)+CALLS[c.ok][1];t=`<b>${n}: the inspector caught this.</b> ${c.n}. ${c.clue} It has been fixed, on your bill.`;cls='neg'}
   else{miss.push(1);S.bugs.push({p,c:q.c,skip});t=q.call==='g'?`<b>${n}.</b> You signed it off.`:`<b>${n}.</b> You had it repaired.`}}
  rows.push([t,v,cls]);cost+=-v-pay}
 const over=Math.max(0,k.used-k.time)*3;if(over){rows.push([`<b>Overtime.</b> ${k.used-k.time} minutes at $3.`,-over,'neg']);cost+=over}
 if(right===Object.keys(k.parts).length&&Object.values(k.parts).some(q=>q.tests.length))S.perfect++;
 let bad=[],pass=true;if(!k.self){bad=failing();const fee=fineOf(100);PARTS.forEach(([a,t,why])=>{const no=S[a]<=PASS;rows.push([`<b>${t}: ${word(S[a])}.</b> ${no?why:'Not too worn to fly.'}`,no?-fee:0,no?'neg':'pos'])});cost+=bad.length*fee;pass=!bad.length&&!caught;
  S.insp=5;S.cert=pass;S.grounded=!!bad.length;if(pass)S.passes++;S.rep=cl(S.rep+(pass?.3:-.2),0,5);S.jobs=null}
 S.check=null;S.cash-=cost;save();if(broke())return;backdrop(S.at);const c=bad.reduce((a,b)=>a+fixCost(b[0]),0);
 show(`<div class="row" style="flex-wrap:nowrap">${k.self?'':insp()}<div><h2>${k.self?'Signed and closed up':bad.length?'Grounded':pass?'Passed inspection':'Failed inspection'}</h2><p>${k.self?'Nobody checked your work but you.':pass?'The inspector kicked a tyre, and it stayed on. They did not check everything.':'The inspector wrote for a long time and did not smile.'}</p></div></div>${rows.map(l=>`<div class="line"><span>${l[0]}</span><b class="${l[1]<0?'neg':l[2]}">${l[1]<0?money(l[1]):'OK'}</b></div>`).join('')}
 <p>${k.self?'':bad.length?`<b>What this means:</b> you are not allowed to fly until the worn ${bad.length>1?'parts are':'part is'} repaired. You can sneak out anyway, but if they catch you when you land it is $${fineOf(300)}. `:pass?'<b>What this means:</b> you get a safety sticker. Passengers pay 10% more until the next inspection, in 5 flights. ':'<b>What this means:</b> you can fly, but there is no safety sticker this time. '}${k.self?'':`Reputation ${pass?'up 0.3':'down 0.2'}. `}Cash ${money(S.cash)}.</p>
 <p class="row">${bad.length?`<button class="go" id="b1">Repair worn parts, ${money(c)}</button><button id="b2">Not now</button>`:'<button class="go" id="b2">Back to the hangar</button>'}</p>`,'mid');
 on('b1',()=>{S.cash-=c;bad.forEach(b=>S[b[0]]=100);broke()||hangar()});on('b2',hangar)}
const tuck=e=>{const b=e.getBoundingClientRect().bottom+42;return b>H-20?88:Math.max(H*.72,b)}; /* the front page: my plane flies under the last button, or in the top corner of a low screen */
let demo;function backdrop(at,k='breezy',w=S.world){F=null;STRIPS.length=5;world(w);demo={demo:1,kind:S.plane,t:0,x:STRIPS[at].x,y:STRIPS[at].e,dir:1,th:0,rpm:0,vf:0,shake:0,ice:0,onG:true,wx:{...WX[k],k,cells:[]},obst:[],hoops:[],parts:[],dolls:[],closed:-1};cam.s=0}
function title(){tab='jobs';NET=null;if($('online'))$('online').hidden=true;GS.flush();const old=saved();backdrop(1,'breezy');Object.assign(demo,{kind:0,fly:1,onG:false,rpm:1,x:900,y:150});
 show(`<h1>Stick Pilot</h1><p style="font-size:22px">One bad plane. Four worlds. A lot of weather.</p>${licensed()<3?`<p><b>Get paid to learn.</b> Three flying skills: ${money(PAY[1])}, ${money(PAY[2])} and ${money(PAY[3])}. That is ${money(bonus(3))} on top of the $600 you start your company with. Pass a skill once and you never take that test again.</p>`:''}<div id="cont"></div><p style="margin-top:28px"><button class="${old?'':'go'}" id="b1">${old?'Start a new company':licensed()>2?'Start flying':licensed()?'Next test':'Take the license test'}</button> <button id="net">Fly with friends or bots</button> <button id="far">Eternal flight</button> <button id="front">The Front: biplanes</button> <button id="cows"><i></i>They Came for the Cows <em>New</em></button></p>${location.pathname.includes('/games/')?'<a id="shelf" href="../../index.html" target="_top">Back to the shelf</a>':''}`,'bare');
 GS.mountContinue($('cont'),{local:v=>{S=load(v.payload.s);work()},room:c=>window.StickOnline&&StickOnline.join(c)});on('net',()=>window.StickOnline&&StickOnline.open());on('far',()=>ET&&ET.open());on('front',()=>window.StickFront&&StickFront.open());on('cows',()=>window.StickCowGame&&StickCowGame.open());demo.under=$('cows');
 let sure=0;on('b1',()=>{if(saved()&&!sure){sure=1;$('b1').textContent=Object.keys(HG().own).length?'Lose the company, wreck the planes? Press again':'Lose the old one? Press again';return}wreckAll();S=fresh();save();work()})}
const work=()=>S.exam>=3?hangar():exam();
const EX={1:['Take off','Full power, wait for 60 knots, then ease the nose up. Pull too hard and the wings stop working. That is called a stall, and it is how most people meet the ground.','Reach 400 feet.'],
 2:['Hold it steady','Wind moves you all the time. <b>Power makes you climb or sink. The nose sets your speed.</b> Make a small change, then wait and see.','Fly through four of five hoops.'],
 3:['Land it','Cut the power back and glide in at about 60 knots. Just above the runway, lift the nose so you touch down softly. Then power to zero to brake.','Stop on the runway, alive.'],
 storm:['Storm rating','A storm cell sits in front of the runway. Air under it falls at the ground, so you need lots of power to stay level.','Land past the storm.'],
 ...Object.fromEntries(Object.entries(SK).map(([k,s])=>[k,[s.t,s.why+' <b>Tip:</b> '+s.tip,s.how||s.up?s.how||`Climb ${s.up} feet above the runway.`:'Stop on the runway, alive.']])),
 night:['Night rating','You can see runway lights and not much else. The map at the top is the only warning you get about hills.','Land in the dark.']};
function exam(e=S.exam+1){const d=EX[e],n=typeof e==='number',sk=SK[e],ew=sk&&sk.w||0;backdrop(ew?sk.at:2,'breezy',ew);show(`<h2>${n?`License test ${e} of 3: `:''}${d[0]}</h2><p>Pilot: ${S.pilot}.${S.examiners?` Examiners used so far: ${S.examiners}.`:''}${n?` Cash ${money(S.cash)}.`:''}</p><p>${d[1]}</p><p><b>To pass:</b> ${d[2]}${n?` <b>You get ${money(PAY[e])}</b>, and it counts for good.`:sk&&!S.skill[e]?` <b>You get ${money(sk.pay)}</b>, and reputation goes up 0.1.`:sk?' You have been paid for this one, so this is practice.':' Pass it once and it is yours for good.'}</p>${sk?'<p>You fly the examiner\'s plane, so yours stays safe. You do not.</p>':''}${TOUCH?'':'<p><b>Nose:</b> A up, D down (flying left they trade places). <b>Power:</b> W up, S down. <b>Turn round:</b> Space. Or use the buttons.</p>'}<p class="row"><button class="go" id="b1">Go</button>${n?'':'<button id="b2">Not today</button>'}</p>`,'mid');
 on('b1',()=>{if(sk){world(ew);const i=typeof sk.at==='number'?sk.at:STRIPS.push(sk.at)-1,wx=weather('windy',i,i);wx.wind=sk.wind;wx.turb=sk.turb;return begin({from:i,to:i,wx,exam:e,dir:1})}
  const to=e==='night'?1:2,k=e==='storm'?'storm':e==='night'?'night':'breezy',wx=weather(k,2,2);wx.cells=[];if(n){wx.wind=-Math.abs(wx.wind);if(e===1)wx.turb=.8}else wx.wind=-Math.abs(wx.wind);begin({from:2,to,wx,exam:e,dir:1})});on('b2',hangar)}

// storm and night customers only book a rated pilot, and only one they have heard good things about
const TRUST={night:3,storm:3.5},shut=n=>!n||NET?'':!S.rate[n]?`Needs ${n} test`:S.rep<TRUST[n]-.001?`Needs reputation ${TRUST[n]}`:'';
const extras=j=>{const n=rings(j,S.at,j.to,WX[j.wx]).length,c=course(j),k=NERVE[j.type],q=share(n),why=c.quiet&&!CLOCK.includes(j.type)?c.quiet:c===COURSE.low?`each one takes ${q>.99?3:(3*q).toFixed(1)} seconds off the clock`:c.why,pay=ringPay(j,n),
  // the pay per ring is only known on the ground when the way is: a level or a rescue moves the line
  way=j.busy||j.type==='rescue'?`<p><b>Rings show the way${j.busy?', on your level':''}.</b> Each one pays a little.${k?` ${CALMS(k)}`:''}</p>`:`<p><b>${n} rings show the way: ${c.t}.</b> ${money(pay)} each, double for all of them${c===COURSE.calm?'':`, and ${why}`}.${k?` ${CALMS(k)}`:''}</p>`;
 if(j.type==='show'){const m=raceRings(S.at,j.to,WX[j.wx]).length,b=(splits()[gk(S.at,j.to)+'/'+m]||[]).filter(Boolean),e=j.foes||[];return`<p><b>${m} checkpoints, against ${e.map((n,i)=>`${n} (${['ace','pilot','learner'][i]})`).join(', ')}.</b> ${PRIZE.map((p,i)=>`${ORD[i]} ${money(j.pay*p)}`).join(', ')}, if you land it. Miss a checkpoint: ${Bots.MISS} seconds added. Skip a loop: ${Bots.SKIP}.${b.length?` Your best stretches add up to ${b.reduce((a,t)=>a+t,0).toFixed(1)} seconds.`:''}</p>`}
 if(j.type==='drop')return`<p><b>${P().crates||3} crates, ${P().crates||3} circles.</b> ${money(j.pay/(P().crates||3))} for each one in the middle, less for near misses.${P().crates?'':' The Stork carries five.'}</p>`+way;if(j.type==='rescue')return'<p><b>Somebody is waiting halfway.</b> Hover over them for four seconds.</p>'+way;if(j.busy)return`<p><b>Busy sky: ${j.busy} other plane${j.busy>1?'s':''}.</b> Mission command gives you a level. Hold it and the fare goes up by a quarter. Leave it and you meet somebody.</p>`+way;
 return way+(meets(j,S.at)?'<p><b>A tanker meets you.</b> Fuel in the air at half price.</p>':S.level>1&&far(j,S.at)?'<p>Pass Refuel in the air (Skills) and a tanker meets you on fares this long.</p>':'')+(ghost(S.at,j.to)?`<p><b>Race your ghost.</b> ${ghost(S.at,j.to).p} did this in ${Math.round(ghost(S.at,j.to).t)} seconds, wheels up to a full stop. Beat it for ${money(prize(j))}.</p>`:'')};
const CALMS=k=>`Fly through one and they calm down. Miss one and they get ${k>.9?'much ':''}more nervous.`;
function makeJobs(){const out=[],late=S.flights,reach=late<3?1:2,cf=comfy(),seats=P().seats,routes=STRIPS.map((_,j)=>j).filter(j=>j!==S.at&&Math.abs(j-S.at)<=reach&&(late>1||j<4)),n=3+(cf>=2)+(cf>=5);
 const make=(type,to,wx,con)=>{const d=Math.abs(STRIPS[to].x-STRIPS[S.at].x),party=con?0:Math.floor(R(seats));out.push({who:con?conName(con):name(),type,to,wx,con,party,pay:Math.round((60+d*.03)*WX[wx].pay*(FARE[type].pay||1)*(1+party*.5)*(1+cf*.05)*(.75+S.rep*.1)*(S.cert?1.1:1)*(perk('rex')?1.1:1)*WO().more*(master(S.world)?1.1:1)/5)*5,limit:Math.round(d/38+40),busy:!con&&late>4&&!['drop','rescue','show'].includes(type)&&!['ice','storm'].includes(wx)&&R()<.35?2+Math.floor(R(3)):0,...(type==='show'?{foes:Bots.NAMES.slice().sort(()=>R()-.5).slice(0,3)}:{})})};
 const known=Object.keys(CON).filter(k=>CON[k].lv<=S.level);if(known.length&&R()<.7){const low=known.filter(k=>!perk(k)),k=pick(low.length?low:known);make(CON[k].type,pick(routes),pick(['breezy','windy','fog']),k)}
 const best=[cf>=5&&'star',cf>=2&&'boss'].filter(Boolean),off0=Math.floor(R(routes.length));
 if(late>2&&(P().crates||R()<.6))make('drop',pick(routes),pick(['breezy','breezy','windy']));if(P().trick){const far=r=>Math.abs(STRIPS[r].x-STRIPS[S.at].x),a=routes.slice().sort((p,q)=>far(q)-far(p))[0];make('show',a,pick(['breezy','windy']));const b=routes.filter(r=>r!==a&&far(r)>4200);if(b.length)make('show',pick(b),'breezy')}if(P().heli)make('rescue',pick(routes),pick(['breezy','windy','fog']));
 for(let i=0;i<n;i++){const wx=i===0?pick(late<2?['breezy']:['breezy','windy',WORLD===3?'windy':'ice','fog']):pick(late<2?['breezy','windy']:['breezy','windy','windy','fog',WORLD===3?'night':'ice','storm','night']);
  const type=best.pop()||pick(['nervous','hurry','heavy','shady','thrill'].filter(k=>!out.some(o=>o.type===k)&&(late>1||k!=='shady')));make(type,routes[(i+off0)%routes.length],wx)}
 S.jobs=out;save()}
const fig=(type)=>`<svg viewBox="0 0 62 76" fill="none" stroke="#1b2430" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="30" cy="16" r="10" fill="#fff"/><path d="M30 26V50M30 50L20 73M30 50L40 73"/><path d="${{nervous:'M30 34L18 26L21 17M30 34L42 26L39 17',hurry:'M30 34L44 28L50 36M30 34L18 42L12 36',heavy:'M30 34L46 46M30 34L14 46',shady:'M30 34L42 42L34 46M30 34L20 42L28 46',thrill:'M30 34L46 18M30 34L14 18',boss:'M30 34L42 30L38 20M30 34L20 46',star:'M30 34L46 24M30 34L18 42L26 48',medic:'M30 34L44 46M30 34L18 44',parcel:'M30 34L42 42M30 34L18 42',lesson:'M30 34L42 42L30 45M30 34L18 42L30 45',money:'M30 34L42 44M30 34L20 44',film:'M30 34L42 28M30 34L42 36',drop:'M30 34L46 42M30 34L42 46',rescue:'M30 34L46 18M30 34L16 20',show:'M30 34L46 20M30 34L16 44'}[type]}"/>${{show:'<path d="M46 20l12-6v12z" fill="#e2382c" stroke-width="2.5"/>',drop:'<rect x="40" y="40" width="18" height="16" fill="#c98345"/><path d="M40 40L58 56" stroke-width="2.5"/>',rescue:'<path d="M8 74q22 6 46 0" stroke="#ff8a1f" stroke-width="6"/>',heavy:'<rect x="40" y="48" width="18" height="24" fill="#c98345"/><rect x="2" y="50" width="16" height="22" fill="#e2382c"/>',shady:'<path d="M16 9H44M21 9V3H39V9" fill="#1b2430"/>',nervous:'<path d="M27 20h6" stroke-width="3"/>',thrill:'<path d="M25 17q5 6 10 0" stroke-width="3"/>',hurry:'<path d="M4 50h8M2 58h9" stroke-width="3"/>',boss:'<path d="M30 28l-3 10 3 4 3-4z" fill="#e2382c" stroke-width="2"/><rect x="12" y="46" width="15" height="12" fill="#c98345"/>',star:'<path d="M21 14h7v5h-6zM32 14h7l-1 5h-6z" fill="#1b2430" stroke-width="2"/><path d="M50 12l2 6 6 0-5 4 2 6-5-4-5 4 2-6-5-4 6 0z" fill="#ffd23f" stroke-width="2"/>',medic:'<path d="M20 8H40V2H20Z" fill="#fff"/><path d="M30 2.5v5M27.5 5h5" stroke="#e2382c" stroke-width="2.5"/><rect x="38" y="46" width="20" height="16" fill="#6cc5ea"/>',parcel:'<path d="M16 9H44M21 9V3H39V9" fill="#1b2430"/><rect x="20" y="40" width="20" height="16" fill="#c98345"/>',lesson:'<path d="M18 9H44M20 9V4H38V9" fill="#2f6fd0"/><path d="M24 21q6-4 12 0" stroke-width="3"/>',money:'<path d="M46 40q12 14 2 24H34q-8-10 4-24z" fill="#ffd23f"/>',film:'<rect x="42" y="22" width="16" height="16" fill="#1b2430"/><path d="M20 10q10-12 20 0z" fill="#c98345"/>'}[type]||''}</svg>`;
const word=v=>v>80?'good':v>60?'worn':v>40?'rough':v>20?'bad':'about to go';
const quitOdds=()=>Math.round((1-Math.exp(-(((100-S.eng)/100)**2)*.02*85))*100);
function levelUp(){S.level++;if(!NET&&S.level>HG().top){HG().top=S.level;keepHG()}if(!LV[S.level+1])result(true);const l=LV[S.level];S.cash+=l.cash;S.jobs=null;save();backdrop(S.at);show(`<h2>Level ${S.level}: ${l.n}</h2><p><b>You get:</b> ${money(l.cash)}. ${l.gives}</p>${LV[S.level+1]?`<p><b>Next, ${LV[S.level+1].n}:</b></p>${needs(S.level+1)}`:'<p>That is the top. You can keep flying. Everybody has to come down some time.</p>'}<p><button class="go" id="b1">Back to the hangar</button></p>`,'mid');on('b1',hangar)}
const needs=l=>LV[l].need.map(([t,f,w])=>{const h=Math.min(w,f());return`<div class="line"><span>${t}</span><b class="${h>=w?'pos':''}">${h>=w?'Done':`${h} of ${w}`}</b></div>`}).join('');
const pips=(n,m=5)=>'<span class="pips">'+Array.from({length:m},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')+'</span>';
function buyPlane(K){const p=PLANES[K];if(!NET){const c=off(p.c),j=Math.min(HG().jar,c);S.cash-=c-j;HG().jar-=j;HG().own[K]=0;keepHG();swap(K);tab='jobs';return hangar()}S.cash-=off(p.c)-Math.round(P().c/2);S.plane=K;S.eng=S.gear=S.frame=100;S.bugs=[];S.check=null;S.fuel=Math.min(S.fuel,tank());S.cert=S.grounded=false;S.jobs=null;tab='jobs';hangar()}
// a picture of each world for the travel screen
const views={};function view(w){if(views[w])return views[w];const c=document.createElement('canvas'),old=[x,W,H,cam.s,cam.x,cam.y,WORLD];c.width=480;c.height=200;x=c.getContext('2d');W=480;H=200;world(w);cam.s=[.62,.5,.8,.62][w];const s=STRIPS[w===1?2:1];cam.x=s.x-[240,60,170,230][w]/cam.s*(w===1?1:.9);cam.y=w===3?s.e-110:-34;const f=F;F=null;scene({wx:{...WX.breezy,k:'breezy',cells:[]},closed:-1},2);plane(150,70,9,{dc:1,th:.1,rpm:1,t:1,kind:0});F=f;[x,W,H,cam.s,cam.x,cam.y]=old;world(old[6]);return views[w]=c.toDataURL()}
// your own planes: what flies, what is a wreck and what it takes, and the jar
const jarLine=()=>{const j=HG().jar,next=PLANES.map((p,k)=>[p,k]).filter(([p,k])=>k&&!mine(k)).sort((a,b)=>a[0].c-b[0].c)[0];const lv=next&&next[0].lv>Math.max(S.level,HG().top)?` They sell it to you from level ${next[0].lv}.`:'';return`<b>The plane jar: ${money(j)}.</b> ${next?j>=off(next[0].c)?`That pays for ${next[0].n}.${lv}`:`${next[0].n} costs ${money(off(next[0].c))}.${lv}`:'You own them all.'}`};
function garage(){const o=HG().own,L=['0',...Object.keys(o)];return`<h3 class="sec">Your planes</h3>`+L.map(k=>{const p=PLANES[k],w=o[k]||0,c=Math.ceil(off(p.c)*.2*w/FIX);return`<div class="fix"${w?' style="opacity:.85"':''}><div><b>${p.n}${w?': <span class="neg">a wreck</span>':+k===S.plane?': you fly this one':''}</b><br>${w?`${fares(w)} in another plane pay for the parts, or pay for them now.`:+k?'Yours for good.':'Nobody wants it, not even the bank.'}</div>${w?`<button data-mend="${k}" ${S.cash+HG().jar<c?'disabled':''}>Rebuild, ${money(c)}</button>`:`<button data-take="${k}" ${+k===S.plane?'disabled':''}>${+k===S.plane?'Flying':'Fly this one'}</button>`}</div>`}).join('')+`<div class="fix"><div>${jarLine()}<br>Only a plane can have this money: a new one, or a wreck to rebuild. The bank cannot. Half of a fare goes in when you say so after landing, and so does the life insurance of a pilot who dies: $50, and $100 for each fare they delivered, up to $500.</div></div>`}
function travel(){backdrop(S.at);show(`<h2>Fly somewhere else</h2><p>Your company, your plane and your money come with you. Harder places pay more for every fare. Coming home is free.</p><div class="cards worlds">${WORLDS.map((w,i)=>{const lock=w.lv>S.level,here=i===S.world;return`<button data-w="${i}" ${lock||here||S.cash<w.cost&&i?'disabled':''}><img src="${view(i)}" alt=""><span><b>${w.n}</b><b>${here?'You are here':lock?'Level '+w.lv:i?money(w.cost):'Free'}</b></span><small>${w.why}${w.more>1?` <b>Fares pay ${Math.round(w.more*100-100)}% more.</b>`:''}</small></button>`}).join('')}</div><button id="b1">Stay here</button>`);on('b1',hangar);
 $('panel').querySelectorAll('[data-w]').forEach(e=>e.onclick=()=>{const w=+e.dataset.w;S.cash-=WORLDS[w].cost;S.world=w;S.at=0;S.jobs=null;tab='jobs';hangar()})}
function hangar(){if(S.pend&&!NET)return payUp();S.open=1;world(S.world);if(S.insp<=0||S.check)return inspection();if(ready())return levelUp();if(S.grounded&&!failing().length)S.grounded=false;if(NET)S.jobs=NET.jobs();else if(!S.jobs)makeJobs();const bad=failing().map(a=>a[1].toLowerCase()).join(' and ');backdrop(S.at);save();const need=tank()-S.fuel;
 let b='';
 if(tab==='jobs')b=S.jobs.map((j,i)=>{const w=WX[j.wx],lock=shut(w.need)||(NET&&(FARE[j.type].comfort||0)>comfy()?`Needs comfort ${FARE[j.type].comfort}`:''),d=Math.abs(STRIPS[j.to].x-STRIPS[S.at].x);return`<div class="job">${fig(j.type)}<div><h3>${j.who}${j.party?` and ${j.party} friend${j.party>1?'s':''}`:''} to ${STRIPS[j.to].n}</h3><p><b>${FARE[j.type].t}.</b> ${FARE[j.type].why}</p>${j.con?`<p class="pos"><b>Contact.</b> ${FARE[j.type].goal} and they trust you more (${trust(j.con)} of 3).</p>`:''}<p><b>${w.t}.</b> ${w.why}</p>${lock&&S.rate[w.need]?`<p class="neg">You are rated for this, but your reputation is ${S.rep.toFixed(1)}. ${w.need==='night'?'Night':'Storm'} customers want ${TRUST[w.need]}. Fares and skill missions raise it.</p>`:''}<p>${(d/1609).toFixed(1)} miles, about ${Math.round((d/45*.5+8)/tank()*100)}% of your tank${CLOCK.includes(j.type)?`. Clock: ${j.limit} seconds`:''}</p>${extras(j)}</div><div class="act"><div class="pay">${money(j.pay)}</div><button class="go" data-j="${i}" ${lock?'disabled':''}>${lock?lock:S.grounded?'Sneak out':'Fly'}</button></div></div>`}).join('')+`<div class="fix"><span><b>Cabin comfort: ${comfy()}.</b> ${comfy()<2?'At 2, business travellers start to book you, and you get a longer list.':comfy()<5?'At 5, famous people start to book you.':'Famous people book you.'} Each point also adds 5% to every fare.</span>${comfy()<5?'<button data-tab="shop">Make it nicer</button>':''}</div>${NET?'<div class="fix"><span>None of these? Stay on the ground today. It costs nothing and earns nothing.</span><button id="sit">Sit out</button></div>':'<div class="fix"><span>None of these? Sleep on it and see who turns up tomorrow.</span><button id="wait">Wait a day, $30</button></div>'}`;
 if(tab==='jobs'&&!hired()){const k=firstOf(S.world),s=SK[k];b=`<h3 class="sec">Nobody here knows you yet</h3><p>Pass one test and the fares open: <b>${s.t.toLowerCase()}</b>. You take it once, it is yours for good, and it pays ${money(s.pay)}.</p><p>${s.why}</p><p class="row"><button class="go" data-ex="${k}" data-c="0">Take the test</button><button data-tab="skills">See all the tests here</button></p>`}
 if(tab==='shop'){const part=(k,t,why)=>{const m=100-S[k],c=Math.ceil(m*3.5);return`<div class="fix"><div><b>${t}: ${S.mech?Math.round(S[k])+'%':word(S[k])}</b><div class="bar"><i style="width:${S.mech?S[k]:Math.ceil(S[k]/20)*20}%"></i></div>${why}</div><button data-fix="${k}" ${m<1?'disabled':''}>${m<1?'Fine':'Repair, '+money(c)}</button></div>`};
  b='<h3 class="sec">Repairs</h3>'+part('eng','Engine',S.mech?`Dot says: about ${quitOdds()} in 100 that it quits on the next flight.`:'The worse it gets, the likelier it quits in the air. You are guessing without a mechanic.')+part('gear','Landing gear','Weak gear folds on a hard landing.')+part('frame','Wings and body','Bent wings give less lift, and the nose pulls down.')
  +`<div class="fix"><div><b>Dot the mechanic</b><br>${S.mech?'On the payroll. $45 every flight. Fixes a little of everything between flights and tells you real numbers.':'$45 every flight. She fixes a little of everything between flights and tells you the real odds of the engine quitting.'}</div><button id="mech">${S.mech?'Let her go':'Hire Dot'}</button></div>`
  +(NET?'':garage())+'<h3 class="sec">Planes for sale</h3>'+PLANES.map((p,K)=>{const own=K===S.plane,c=NET?off(p.c)-Math.round(P().c/2):off(p.c)-Math.min(HG().jar,off(p.c)),lock=p.lv>(NET?S.level:Math.max(S.level,HG().top));return mine(K)||K===0&&(!own||!NET)?'':`<div class="ship"><img src="${picture(K)}" alt=""><div><b>${p.n}</b><br>${p.why}<div class="stats"><span>Speed ${pips(p.bars[0])}</span><span>Safety ${pips(p.bars[1])}</span><span>Comfort ${pips(p.bars[2])}</span></div>${p.seats} passenger seat${p.seats>1?'s':''}. ${p.heli?'Lifts off anywhere.':`Lifts off at about ${rot(p)} knots.`}</div><button data-plane="${K}" ${own||lock||S.cash<c?'disabled':''}>${own?'Yours':lock?'Level '+p.lv:(NET&&P().c?'Trade up, ':'Buy, ')+money(c)+(NET||!HG().jar?'':' and the jar')}</button></div>`}).join('')
  +'<h3 class="sec">Inside the cabin</h3><p>Better cabins bring better customers. Fittings move with you to a new plane.</p>'+Object.entries(INSIDE).map(([k,u])=>`<div class="fix"><div><b>${u.t}: comfort +1</b><br>${u.why}</div><button data-in="${k}" ${S.inside[k]||S.cash<off(u.c)?'disabled':''}>${S.inside[k]?'Fitted':'Buy, '+money(off(u.c))}</button></div>`).join('')
  +'<h3 class="sec">Equipment</h3>'+Object.entries(UP).map(([k,u])=>`<div class="fix"><div><b>${u.t}</b><br>${u.why}</div><button data-up="${k}" ${S.up[k]||S.cash<u.c?'disabled':''}>${S.up[k]?'Fitted':'Buy, '+money(u.c)}</button></div>`).join('')}
 if(tab==='skills'){const mine=tests(S.world),n=mine.filter(k=>S.skill[k]||S.rate[k]).length;b=`<h3 class="sec">${S.world?WO().n+' tests':'Skill missions'}: ${n} of ${mine.length}</h3><p><b>Why bother:</b> each one pays once and lifts your reputation by 0.1.${S.world?` Pass once and it is yours for good, whoever is flying. Pass them all and every fare here pays 10% more${master(S.world)?', which it does now':''}.`:''} You fly the examiner's plane, so a crash costs you no repairs. It can still cost you the pilot.</p>`
  +mine.map(k=>[k,SK[k]]).map(([k,s])=>{const lock=s.lv>S.level,ok=S.skill[k]||S.rate[k];return`<div class="fix" ${lock?'style="opacity:.6"':''}><div><b>${s.t}${ok?' <span class="pos">Passed</span>':`: ${money(s.pay)}`}</b><br>${s.why}</div><button data-ex="${k}" data-c="0" ${lock?'disabled':''}>${lock?'Level '+s.lv:ok?'Practice':'Fly it'}</button></div>`}).join('')
  +(S.world?'<p>More skill missions, and the storm and night ratings, are at home.</p>':'<h3 class="sec">Ratings</h3><p>Pass once and you keep it for good, whoever is flying. After that, your reputation decides who books you.</p>'
  +[['night',150],['storm',200]].map(([k,c])=>`<div class="fix"><div><b>${EX[k][0]}</b><br>Opens ${k} jobs, which pay ${k==='storm'?'80':'60'}% more. ${k==='night'?'Night':'Storm'} customers also want a reputation of ${TRUST[k]}. Yours is ${S.rep.toFixed(1)}.</div><button data-ex="${k}" data-c="${c}" ${S.rate[k]||S.cash<c?'disabled':''}>${S.rate[k]?'Passed':'Take test, '+money(c)}</button></div>`).join(''))}
 if(tab==='career'){const l=LV[S.level+1];b=(l?`<h3 class="sec">Next: level ${S.level+1}, ${l.n}</h3><p><b>Why bother:</b> ${money(l.cash)}. ${l.gives}</p>${needs(S.level+1)}`:'<h3 class="sec">Legend</h3><p>There is a statue of you at Dustbowl Field.</p>')+`<h3 class="sec">Milestones: ${msN()} of ${MS.length}</h3>`+MS.map(([k,t,how,c])=>`<div class="line"><span><b>${t}.</b> ${how}</span><b class="${S.ms[k]?'pos':''}">${S.ms[k]?'Done':money(c)}</b></div>`).join('')}
 if(tab==='people')b='<p>Do a contact\'s job the way they like it and they trust you more. At 3 you get their favour for good. Unless you get them killed.</p>'+Object.entries(CON).map(([k,c])=>{const open=c.lv<=S.level;return`<div class="job" style="${open?'':'opacity:.6'}">${fig(c.type)}<div><h3>${open?conName(k):'Somebody you have not met'}</h3>${open?`<p>${c.job} <b>${FARE[c.type].goal}.</b></p>`:''}<p><b>Favour${perk(k)?', yours now':''}:</b> ${c.perk}</p></div><div class="act">${open?`Trust ${pips(trust(k),3)}`:'Level '+c.lv}</div></div>`}).join('');
 if(tab==='graves')b=S.graves.length?`<div class="graves">${S.graves.slice().reverse().map(g=>`<div><h3>${g.n}</h3>${g.c}<br>${g.f}</div>`).join('')}</div>`:'<p>Nobody yet. Give it time.</p>';
 show(`<div class="row sp"><div><h2>${STRIPS[S.at].n}</h2><div>Level ${S.level}, ${LV[S.level].n}. Flying ${P().n}.</div><div>Pilot ${S.pilot}, ${S.pflights} flight${S.pflights===1?'':'s'}. Reputation ${S.rep.toFixed(1)} of 5: better reputation, better fares.</div></div><div class="cash ${S.cash<0?'neg':''}">${money(S.cash)}</div></div>
 <div class="fix" style="margin-top:8px"><div><b>Fuel: ${Math.round(S.fuel/tank()*100)}%</b><div class="bar"><i style="width:${S.fuel/tank()*100}%"></i></div></div><button id="fuel" ${need<1?'disabled':''}>${need<1?'Full':'Fill up, '+money(Math.ceil(need*.9))}</button></div>
 <div class="fix"><div>${S.grounded?`<b class="neg">Grounded.</b> Repair the ${bad} to fly legally. Sneak out and you risk a $${fineOf(300)} fine when you land.`:`<b>Inspection ${S.insp===1?'after your next flight':`in ${S.insp} flights`}.</b> ${bad?`<span class="neg">You would fail today: ${bad}.</span> That is $${fineOf(100)} for each bad part, and you are grounded.`:'Your worn parts would pass today.'}${S.cert?' Safety sticker: fares are up 10%.':''}`}</div>${bad&&tab!=='shop'?'<button data-tab="shop">See repairs</button>':'<button id="selfie">Look it over now, $40</button>'}</div>
 ${NET?'':`<div class="fix"><div><b>${WO().n}.</b> ${S.level<2?'Three more places to fly open up from level 2.':S.world?`Fares pay ${Math.round(WO().more*100-100)}% more here.`:'There are three more places to fly, and they pay more.'}</div><button id="travel">Other places</button></div>`}
 <div class="tabs">${[['jobs','Fares'],['shop','Plane'],['skills','Skills'],['career','Career'],['people','Contacts'],['graves','Graves']].filter(([k])=>!NET||k!=='skills'&&k!=='people').map(([k,t])=>`<button data-tab="${k}" class="${k===tab?'on':''}">${t}</button>`).join('')}</div>${b}`);if(NET)NET.bar();on('sit',()=>NET.pick(-1));
 on('travel',travel);on('fuel',()=>{S.cash-=Math.ceil(need*.9);S.fuel=tank();hangar()});on('wait',()=>{S.cash-=30;makeJobs();broke()||hangar()});on('selfie',()=>{S.cash-=40;newCheck(true);broke()||checkView()});on('mech',()=>{S.mech=!S.mech;hangar()});
 const all=(s,fn)=>$('panel').querySelectorAll(s).forEach(e=>e.onclick=()=>{audio();fn(e.dataset)});
 all('[data-tab]',d=>{tab=d.tab;hangar()});all('[data-fix]',d=>{const c=Math.ceil((100-S[d.fix])*3.5);S.cash-=c;S[d.fix]=100;broke()||hangar()});all('[data-plane]',d=>buyPlane(+d.plane));all('[data-take]',d=>{swap(d.take);hangar()});all('[data-mend]',d=>{const k=d.mend,c=Math.ceil(off(PLANES[k].c)*.2*HG().own[k]/FIX),j=Math.min(HG().jar,c);HG().jar-=j;S.cash-=c-j;HG().own[k]=0;keepHG();hangar()});all('[data-in]',d=>{S.cash-=off(INSIDE[d.in].c);S.inside[d.in]=1;S.jobs=null;hangar()});all('[data-up]',d=>{S.cash-=UP[d.up].c;S.up[d.up]=1;hangar()});all('[data-ex]',d=>{S.cash-=+d.c;save();exam(d.ex)});all('[data-j]',d=>startJob(+d.j))}
function startJob(i){if(NET)return NET.pick(i);const j=S.jobs[i];begin({from:S.at,to:j.to,wx:weather(j.wx,S.at,j.to),job:j})}
function bury(n,c,f){S.graves.push({n,c,f});if(S.graves.length>60)S.graves.shift()}
function broke(why='',staff=true){if(NET||S.cash>=-1000)return false;tab='jobs';
 const gone=t=>`<div class="line gone"><span>${t}</span></div>`,good=Object.keys(HG().own).filter(k=>!HG().own[k]).sort((a,b)=>PLANES[b].c-PLANES[a].c)[0],k=S.plane||good;
 // once, any plane of yours that flies buys you out: they strip it, the debt is gone, and nothing is left over for you
 if(k&&!S.pawned){const was=PLANES[k].n;S.pawned=1;S.cash=0;wreck(k);if(+k===S.plane)swap(0,1);else if(S.cond)delete S.cond[k];S.jobs=null;save();backdrop(S.at);show(`${why}<h2>The bank came for ${was}</h2><p>You owed more than $1,000. They stripped ${was} for parts until that was paid, and left the rest in your hangar.</p><p><b>${was} is a wreck.</b> ${fares(FIX)} in another plane and it flies again. They will not do this twice: owe that much again and the company is gone.</p><p>Cash ${money(0)}.</p><button class="go" id="b1">Back to the hangar</button>`,'mid');on('b1',hangar);return true}
 const list=[...(staff?[`${S.pilot}, sacked`]:[]),`Level ${S.level}, ${LV[S.level].n}`,`A reputation of ${S.rep.toFixed(1)}`,`${S.fares} delivered fare${S.fares===1?'':'s'}`,...Object.keys(CON).filter(perk).map(k=>`${conName(k)}, who trusted you`),...(S.mech?['Dot the mechanic']:[]),...Object.keys(S.inside).map(k=>INSIDE[k].t),...Object.keys(S.up).map(k=>UP[k].t)],planes=Object.keys(HG().own);wreckAll();
 backdrop(S.at);show(`${why}<h2>The bank took everything</h2><p>You owed ${money(-S.cash)}. They stop being patient at $1,000. ${S.flights} flight${S.flights===1?'':'s'}, ${S.graves.length} funeral${S.graves.length===1?'':'s'}, and then a man with a clipboard.</p><h3 class="sec">Gone</h3>${list.map(gone).join('')}<h3 class="sec">What they could not take</h3>${planes.length?planes.map(k=>`<p><b>${PLANES[k].n}</b>, in pieces under a sheet. ${fares(FIX)} and it flies again.</p>`).join(''):'<p>You never owned a plane they wanted.</p>'}<p>${jarLine()}</p>${HG().top>1?`<p><b>Your name.</b> The plane dealers know you got to level ${HG().top}, and still sell to you like it.</p>`:''}<button class="go" id="b1">Start a new company</button>`,'mid');result(false);S=fresh();save();on('b1',work);return true}

function finish(){const f=F,o=f.over,dead=o.dead;delete S.pend;if(f.en)return ET.finish(f,o);
 if(f.exam){const e=f.exam,n=typeof e==='number';let h;
  let got=0;if(o.pass){if(n){if(e>S.exam){S.exam=e;got=PAY[e];S.cash+=got}license(e)}else if(SK[e]){if(SK[e].w){S.rate[e]=1;rate({[e]:1})}if(!S.skill[e]){S.skill[e]=1;got=SK[e].pay;S.cash+=got;S.rep=cl(S.rep+.1,0,5)}}else{S.rate[e]=1;rate({[e]:1})}h=`<h2>Passed</h2><p>${e===1?'The examiner has stopped holding the door handle.':e===2?'The examiner calls that "adequate". It is the nicest thing they have ever said.':e===3?`You touched down at ${Math.round((f.maxSink||0)*196.85/10)*10} feet a minute. ${S.pilot} is a licensed pilot. You own one used plane.`:SK[e]?`The examiner writes "${SK[e].t.toLowerCase()}: survived" and underlines it.`:`Rated for good. ${S.rep<TRUST[e]?`${e==='night'?'Night':'Storm'} customers book you once your reputation reaches ${TRUST[e]}. It is ${S.rep.toFixed(1)} now.`:`${e==='night'?'Night':'Storm'} jobs are open to you.`}`}</p>${got?`<div class="line"><span>Paid for the skill: ${EX[e][0].toLowerCase()}</span><b class="pos">+${money(got)}</b></div><p>Cash ${money(S.cash)}. ${SK[e]?`Reputation up 0.1, now ${S.rep.toFixed(1)}.`:e<3?`Next: ${EX[e+1][0].toLowerCase()}, for ${money(PAY[e+1])}.`:'Fuel, repairs and your first jobs come out of that. You never have to take these tests again.'}</p>`:''}`}
  else{let w=o.fail,ins='';if(o.kind==='crash'){w=`${S.pilot} ${o.cause}.`;if(o.pd){S.examiners++;bury('Examiner no. '+S.examiners,'was in the plane',SK[e]?SK[e].t:'Test '+(n?e:e+' rating'))}if(dead){bury(S.pilot,o.cause,'Never licensed'.slice(0,n?14:0)||S.pflights+' flights');ins=insure(S.pilot);S.pilot=name();S.pflights=0}
    w+=o.pd?' The examiner did not make it. They are sending another one.':' The examiner walked home.';if(dead)w+=` ${S.pilot} is next in line.`}h=`<h2>Failed</h2><p>${w}</p>${ins}`}
  save();backdrop(2,'breezy',SK[e]&&SK[e].w||0);show(h+`<button class="go" id="b1">${o.pass?(n&&e<3?'Next test':'To the hangar'):'Try again'}</button>${!n&&!o.pass?' <button id="b2">Back to the hangar</button>':''}`,'mid');on('b1',()=>o.pass?(n&&e<3?exam(e+1):hangar()):exam(e));on('b2',hangar);return}
 if(f.race)return NET.raced(f,o);
 const j=f.job,many=j.party?` and ${j.party} friend${j.party>1?'s':''}`:'',L=[],add=(t,v)=>L.push([t,Math.round(v)]);const hits=f.targets.filter(q=>q.got).length,won=f.show&&f.sp.length===f.stage.length?1+f.planes.filter(p=>!p.crash&&p.marks[p.marks.length-1].t<f.sp[f.sp.length-1]).length:0,due=f.show?j.pay*(PRIZE[won-1]||0):f.cargo?j.pay*f.targets.reduce((a,q)=>a+q.got,0)/f.targets.length:j.pay,none=f.cargo&&!hits||f.res&&!f.res.got;let rep=0,head,note='',pd=f.pdead||(o.kind==='crash'&&o.pd);S.fuel=f.fuel;S.eng=cl(f.wE,5,100);S.gear=cl(f.wG,5,100);S.frame=cl(f.wF,5,100);S.flights++;S.pflights++;S.insp--;const sneaky=S.grounded,run=S.streak;let smashed=0,next='';
 if(o.kind==='landed'){const there=o.strip===j.to,told=o.strip===f.target;S.at=o.strip;head=there||told?'Down in one piece':'Wrong runway';
  if(pd){}else if(f.jumped){add(`No fare. ${j.who}${many} left by parachute`,0);rep-=.25}else if(none){add(f.cargo?'No fare. Not one crate landed near a circle':`No fare. ${j.who} is still out there, waving`,0);rep-=.2}else if(there||(told&&!strict(j))){add(f.show?won?`${ORD[won-1]} of ${f.planes.length+1}, in ${f.sp[f.sp.length-1].toFixed(1)} seconds`:'You never crossed the line':f.cargo?`Crates: ${hits} of ${f.targets.length} on target${f.bulls?`, ${f.bulls} in the middle`:''}`:f.res?`Rescue: ${j.who} is safe`:`Fare to ${STRIPS[j.to].n}`,due);rep+=.15;if(told&&f.closed>=0)add('Bonus: you listened to the tower',70)}
  else if(strict(j))add(`No fare. ${j.who} wanted ${STRIPS[j.to].n} and nowhere else`,0);
  else if(o.strip===f.from){add('No fare. You brought them back where they started',0);rep-=.2}else{add('Part fare. This is not where they asked to go',due*.4);rep-=.2}
  if(o.strip===f.closed){add('Fine: you landed on a closed runway',-fineOf(200))}
  if(sneaky){if(R()<.6){add('Fine: caught flying a grounded plane',-fineOf(300));rep-=.2}else note='<p>Nobody noticed the plane is grounded. This time.</p>'}}
 else if(o.kind==='field'){S.at=nearest(f.x);head='That was a field';add(`Tow truck back to ${STRIPS[S.at].n}`,-180);if(f.jumped){add(`No fare. ${j.who}${many} left by parachute`,0);rep-=.25}else if(none){add('No fare',0);rep-=.2}else if(!pd){add(f.cargo||f.show?f.show?'Part of the prize. You never landed it on a runway':'Part fare. You never brought the plane home':`Part fare. ${j.who} walked the rest`,due*.3);rep-=.2}}
 else{S.at=nearest(f.x);head=o.taken?'Abducted':dead?`${S.pilot} is dead`:'You walked away';if(!NET&&S.plane){smashed=1;const was=P().n;wreck(S.plane);swap(0,1);add(`A truck to drag ${was} home`,-200);note+=`<p class="neg"><b>${was} is a wreck.</b> ${fares(FIX)} in another plane and it flies again.</p>`;S.fuel=50;rep-=.5}
 else{{const c=450+P().c*.1;if(S.plane&&S.cash-c<-900){add(`Insurance will not replace ${P().n}. You are back in The Beater`,-450);S.plane=0}else add(S.plane?`Another ${P().n.replace(/^The /,'')}, after insurance`:'Another used plane, after insurance',-c)}S.fuel=50;S.eng=S.gear=S.frame=100;S.insp=5;S.cert=S.grounded=false;rep-=.5}}
 if(pd){add(`Settlement: ${j.who}${many} ${f.pdead||'died in the crash'}`,-350-j.party*100);rep-=.7;bury(j.who+many,f.pdead||'was a passenger','Paid '+money(j.pay));if(j.con){note+=`<p>${j.who} is dead. So is their trust in you.`;S.con[j.con]={t:0,gen:((S.con[j.con]||{}).gen||0)+1};note+=` ${conName(j.con)} is taking over the business.</p>`}}
 else if(o.kind==='landed'&&L[0][1]>0){const c=f.comfort,t=j.type;
  if(t==='nervous'){if(c>60)add('Tip: smooth enough to stop praying',j.pay*(c-40)/100),rep+=.15;else{add(`No tip. ${c<20?'They kissed the ground and left':'Too many bumps'}`,0);rep-=.1}}
  if(t==='hurry')f.time<=j.limit?add(`Tip: ${Math.round(j.limit-f.time)} seconds early`,j.pay*.5):add(`Docked: ${Math.round(f.time-j.limit)} seconds late`,-j.pay*.3);
  if(t==='thrill')f.thrill>25?add('Tip: "AGAIN! AGAIN!"',Math.min(j.pay,j.pay*f.thrill/110)):add('No tip. "I have had scarier baths"',0);
  if(t==='boss')f.time<=j.limit&&c>25?(add('Tip: early, and the coffee stayed in the cup',j.pay*.4),rep+=.1):add(`No tip. ${c>25?'Late for the meeting':'Wearing the coffee'}`,0);
  if(t==='star')c>35&&f.maxSink<3.2?(add('Tip: they told everybody how good you are',j.pay*.4),rep+=.35):(add('No tip. They told everybody',0),rep-=.35);
  if(j.con){const won={medic:f.time<=j.limit,parcel:o.strip===j.to,lesson:f.maxSink*196.85<400,money:c>35,film:f.thrill>45}[t],q=S.con[j.con]=S.con[j.con]||{t:0,gen:0},old=q.t;
   if(won){q.t=Math.min(3,q.t+1);add(`${j.who} is happy. Trust ${q.t} of 3`,40);if(q.t===3&&old<3)note+=`<p><b>${j.who} trusts you.</b> ${CON[j.con].perk}</p>`}else{if(q.t<3)q.t=Math.max(0,q.t-1);add(`Half back. ${j.who} wanted: ${FARE[t].goal.toLowerCase()}`,-j.pay*.5)}}
  if(perk('crabb')&&f.maxSink*196.85<400)add('Captain Crabb tells everybody about that landing',40);
  if(!aboard(f)){}else if(f.maxSink<1.7){add('Tip: they did not feel the landing',30);rep+=.1}else if(f.maxSink>4.5)add('Refund: they felt the landing',-30)}
 if(f.jumped&&j.con){const q=S.con[j.con]=S.con[j.con]||{t:0,gen:0};if(q.t<3)q.t=Math.max(0,q.t-1);note+=`<p>${j.who} walked home. They trust you less.</p>`}
 if(f.show&&won){f.place=won;if(won===1&&o.kind==='landed')rep+=.2;note+=`<h3 class="sec">Race times</h3>${[{n:'You',t:f.sp[f.sp.length-1],me:1}].concat(f.planes.map(p=>({n:p.n,t:p.crash?1e9:p.marks[p.marks.length-1].t}))).sort((a,b)=>a.t-b.t).map((r,i)=>`<div class="line"><span>${r.t<1e9?ORD[i]+'. ':''}${r.me?'<b>You</b>':r.n}</span><b>${r.t<1e9?r.t.toFixed(1)+' s':'Crashed'}</b></div>`).join('')}<p>Your checkpoints: ${f.hit} of ${f.stage.length}. Your loops: ${f.loopsOk} of ${f.stage.filter(h=>h.loop).length}. ${f.pen?`<span class="neg">${f.pen} seconds added for what you missed.</span>`:'Nothing missed, nothing added.'}</p>`}
 if(f.show){keepSplits(f);note+=legText(f)}
 else if(f.hit&&!pd&&!f.jumped&&o.kind!=='crash'){const all=f.hit===f.hoops.length&&f.hit>2,v=f.ringSum||0;add(`Rings: ${f.hit} of ${f.hoops.length}${all?', every one, paid double':''}`,all?v*2:v);if(all)rep+=.05}
 if(f.lv&&f.lv.all>4&&!pd&&!f.jumped&&o.kind==='landed'){const p=f.lv.in/f.lv.all;add(p>=.7?`Held level ${f.lv.n} for ${Math.round(p*100)}% of the way`:`Off your level too much: held it ${Math.round(p*100)}% of the way`,p>=.9?j.pay*.25:p>=.7?j.pay*.15:0)}
 if(f.net){add(f.net>1?'You went through the net. New net, new posts, two frightened sailors':'The net caught you. Mending the net',f.net>1?-400:-150);rep-=f.net>1?.2:.1}
 if(f.drank>1)add('Tanker fuel, half price',-Math.ceil(f.drank*.45));
 if(S.mech){add('Dot the mechanic, this flight',-45);for(const k of['eng','gear','frame'])S[k]=Math.min(100,S[k]+6)}
 if(f.bug&&f.bug.on){const b=f.bug,c=Bench.C[b.p][b.c];S.bugs=S.bugs.filter(q=>q.p!==b.p);if(o.kind!=='crash')add(`Fix what broke: ${c.n.toLowerCase()}`,-120);
  note+=(o.kind==='crash'&&!dead&&c.head?`<div class="news">Breaking news<b>${c.head}</b></div>`:'')+`<p><b>Why it broke:</b> ${c.how} You signed that part off. ${b.skip?`You skipped this test: ${b.skip.toLowerCase()}. `:''}<b>The clue:</b> ${c.clue}</p>`}
 if(o.kind==='crash')S.bugs=[];
 const down=o.kind==='landed',paid=down&&!pd&&!f.jumped&&!none&&(o.strip===j.to||(o.strip===f.target&&!strict(j)));if(paid){S.fares++;S.pfares=(S.pfares||0)+1;if(!NET)for(const k of wrecks()){const w=--HG().own[k];keepHG();note+=w?`<p>This fare bought parts for ${PLANES[k].n}. ${fares(w)} to go.</p>`:`<p class="pos"><b>${PLANES[k].n} flies again.</b> It is in the hangar, under Plane.</p>`}}if(down){S.seen[WORLD*10+o.strip]=1;S.streak++}else if(o.kind==='crash')S.streak=0;
 if(!NET&&paid&&!f.show&&o.strip===j.to&&f.rec.length>3){const g=f.ghost,t=Math.round(f.air*10)/10;
  if(!g||t<g.t){if(g){f.beat=1;add(`You beat ${g.p===S.pilot?'your ghost':`the ghost of ${g.p}`} by ${(g.t-t).toFixed(1)} seconds`,prize(j))}else note+=`<p>First time on this route: ${Math.round(t)} seconds. Next time you can race this flight.</p>`;keepGhost(f.from,f.to,{t,k:f.kind,p:S.pilot,d:f.rec})}
  else note+=`<p>Your ghost got here ${(t-g.t).toFixed(1)} seconds sooner.</p>`}
 S.earned+=L.reduce((a,l)=>a+Math.max(0,l[1]),0);
 for(const[k,t,,c,test]of MS)if(!S.ms[k]&&test({o,f,j,down,paid})){S.ms[k]=1;add('Milestone: '+t,c)}
 const sum=L.reduce((a,l)=>a+l[1],0);S.cash+=sum;S.rep=cl(S.rep+rep,0,5);S.jobs=null;
 if(o.kind==='crash'){note=(o.taken?`<p>${smashed?'They dropped the plane back in pieces':'They kept the plane'}. ${!aboard(f)?S.pilot+' was':`${S.pilot}, ${j.who}${many} were`} put back in a field three days later, and nobody believes a word of it.</p>`:`<p>${S.pilot} ${o.cause}.${o.wet&&!dead?' '+WO().swim:''}</p>`)+note;if(dead){bury(S.pilot,o.cause,`${S.pflights} flight${S.pflights===1?'':'s'}`);const old=S.pilot,n=S.pflights,pay=insure(old);S.pilot=name();S.pflights=0;if(!NET)note+=`<div class="line gone"><span>${old}, ${n} flight${n===1?'':'s'}</span></div>${run>1?`<div class="line gone"><span>${run} safe landings in a row</span></div>`:''}${pay}`;next=`<p>${S.pilot} saw the job advert and has taken over from ${old}.</p>`}if(NET||!smashed)next+='<p>Your replacement plane comes in working order. There is nothing to repair.</p>'}
 else note+=`<p>Touchdown: ${Math.round((f.maxSink||0)*196.85/10)*10} feet a minute, ${f.maxSink<1.7?'like a feather':f.maxSink<3.2?'firm but fine':f.maxSink<5?'hard. The gear felt it':'that was more of an arrival'}.${f.wE<60?' The engine sounds worse.':''}</p>`;
 save();if(S.cash<-1000&&!NET){broke(`<h2>${head}</h2>${note}`,!dead);return}
 const half=!NET&&paid&&L[0][1]>0&&PLANES.some((p,k)=>k&&!mine(k))?Math.round(L[0][1]/10)*5:0;
 backdrop(S.at);show(`<h2>${head}</h2>${note}${next}${L.map(l=>`<div class="line"><span>${l[0]}</span><b class="${l[1]<0?'neg':l[1]>0?'pos':''}">${money(l[1])}</b></div>`).join('')}<div class="line" style="border-top:3px solid var(--ink)"><h3>${sum<0?'Lost':'Made'} ${money(Math.abs(sum))}</h3><h3>Cash ${money(S.cash)}</h3></div><p>Reputation ${rep>=0?'up':'down'} ${Math.abs(rep).toFixed(1)}, now ${S.rep.toFixed(1)}. ${rep>=0?'Fares go up with it.':'Fares drop with it.'}</p>${half?`<div class="jarbox"><div id="jarl">${jarLine()} The bank can never take what is in it.</div><button id="jar">Put half this fare in, ${money(half)}</button></div>`:''}<button class="go" id="b1">${NET?'See how the others did':'Back to the hangar'}</button>`,'mid');on('jar',()=>{S.cash-=half;HG().jar+=half;keepHG();save();$('jar').remove();$('jarl').innerHTML=jarLine()+` Cash ${money(S.cash)}.`});if(NET)NET.landed({kind:o.taken?'abducted':o.kind,head,sum,paid,air:Math.round(f.air*10)/10,jumped:f.jumped,to:j.to,pay:paid?L[0][1]:0});tab='jobs';if(LV[S.level+1]&&!NET)$('b1').insertAdjacentHTML('beforebegin',`<p><b>Next level, ${LV[S.level+1].n}:</b> ${LV[S.level+1].need.map(n=>`${n[0].toLowerCase()} ${Math.min(n[2],n[1]())} of ${n[2]}`).join(', ')}.</p>`);on('b1',NET?NET.view:hangar)}

/* ---------- input and loop ---------- */
const HELD={};// what each key was when it went down: a turn may change A and D while you hold one
const keyOf=c=>F&&facing(F)&&(c==='KeyA'||c==='KeyD')?(c==='KeyA'?'down':'up'):MAP[c];
const MAP={KeyA:'up',KeyD:'down',ArrowUp:'up',ArrowDown:'down',KeyW:'more',KeyS:'less',Space:'turn',KeyT:'turn',KeyF:'drop',KeyE:'drop'};
function press(k,v){if(k==='drop'){if(v)drop()}else if(k==='turn'){const f=F;if(v&&f&&!f.over&&!paused&&!f.turn){if(f.heli&&!f.onG){f.dir*=-1;f.vf*=-1;f.th*=-1}else if(!f.onG&&f.y-ground(f.x)>12)f.turn=1;else if(f.onG&&Math.abs(f.vf)<3)f.dir*=-1;else if(!f.onG)say('You','Too low to turn. Climb first.')}}else keys[k]=v?1:0;document.querySelectorAll(`[data-k=${k}]`).forEach(b=>b.classList.toggle('on',!!v))}
$('view').addEventListener('pointerdown',()=>{if(F&&F.en&&F.over&&F.overT>1.2)F.overT=9});
addEventListener('keydown',e=>{if(!F||!$('panel').hidden&&!paused)return;if(e.code==='KeyP'&&!e.repeat)return pause();const k=keyOf(e.code);if(k&&!paused){e.preventDefault();if(!e.repeat){HELD[e.code]=k;press(k,1)}}});
addEventListener('keyup',e=>{const k=HELD[e.code]||MAP[e.code];if(k){delete HELD[e.code];if(F&&!paused)e.preventDefault();press(k,0)}});
document.querySelectorAll('[data-k]').forEach(b=>{const k=b.dataset.k;b.onpointerdown=e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(_){}press(k,1)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>press(k,0);b.oncontextmenu=e=>e.preventDefault()});
let sheet=null;
function pause(v=!paused){if(!F||F.over||v===paused)return;paused=v;for(const k in keys)press(k,0);hum();
 if(!v){if(sheet){const s=sheet;sheet=null;s.close()}return}
 if(NET){sheet=GS.pauseSheet({title:'Paused',text:'Only you are paused. The others keep flying, but your clock stops too, so a race stays fair.',resume(){sheet=null;pause(false)},quit(){sheet=null;paused=false;F=null;StickOnline.leave()},quitLabel:'Leave for now'});return}
 if(F.en){sheet=GS.pauseSheet({title:'Paused',text:`You have flown ${F.en.mi.toFixed(1)} miles. Leave now and the flight ends here. The miles still count.`,resume(){sheet=null;pause(false)},quit(){sheet=null;paused=false;ET.finish(F,{kind:'left'})},quitLabel:'End this flight'});return}
 sheet=GS.pauseSheet({title:'Paused',text:'Your company is saved. This flight is not: leave now and you start again from the hangar, before takeoff.',resume(){sheet=null;pause(false)},quit(){sheet=null;paused=false;F=null;S=load(saved()||S);title()},quitLabel:'Leave this flight'})}
$('pause').onclick=e=>{pause();e.target.blur()};$('mute').onclick=e=>{muted=!muted;e.target.textContent=muted?'Sound off':'Sound on';e.target.blur()};
addEventListener('blur',()=>{for(const k in keys)press(k,0)});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});
const DT=1/120;let last=0,acc=0,manual=false,AX=null; // AX: the biplanes (aces.js) have the screen
function frame(now){const dt=Math.min(.05,(now-last)/1000||0);last=now;if(AX)AX.frame(dt);else if(!manual){if(F){if(!paused){acc+=dt;while(acc>=DT&&F){acc-=DT;step(DT)}bits(dt);radio(dt)}draw(F,dt);dash();if(F.over&&F.overT>(F.en?3.4:F.over.kind==='crash'?5.5:2.8))finish()}
  else if(demo){demo.t+=dt;if(WORLD>1&&!demo.fly){bob(STRIPS,demo.t);demo.y=ground(demo.x)}if(demo.fly){demo.x+=38*dt;if(demo.x>12500)demo.x=900;demo.y=mix(demo.y,ground(demo.x+60)+30+12*Math.sin(demo.t*.7),dt);demo.th=.05+.07*Math.cos(demo.t*.7)}draw(demo,dt)}}hum();requestAnimationFrame(frame)}
addEventListener('resize',fit);new ResizeObserver(fit).observe($('view'));
// For tests and host pages: read or set StickPilot.state, listen for the "stickpilot:change" event.
window.StickPilot={freshHangar(){hold=null},clue:()=>clue(F),SK,tests,aim,world,WORLDS,travel,drop,get WORLD(){return WORLD},get state(){return S},set state(v){S=load(v);save();title()},get flight(){return F},keys,step,press,begin,weather,ground,STRIPS,finish,hangar,exam,manual:v=>manual=v};
// for online.js: the parts of the game it needs
window.StickKit={pen(c){x=c},draw,get demo(){return demo},set ax(v){AX=v},get ax(){return AX},audio,fit,H:()=>H,dpr:()=>dpr,A:()=>A,get muted(){return muted},R,raceRings,keepSplits,legText,ORD,meet,touch:TOUCH,set et(v){ET=v},EN,quit,breakIt,saucer,tanker,basket,done,crash,zoom,doll,burst,puff,line,shape,stick,cloud,chute,land,slope,cl,mix,sm,gauss,KT,FT,ICE,say,get S(){return S},set S(v){S=v},get F(){return F},set F(v){F=v},set net(v){NET=v},home(){NET=null;S=saved()?load(saved()):fresh();title()},fresh,begin,weather,hangar,show,on,title,backdrop,money,name,plane,dot,X,Y,STRIPS,WX,FARE,PLANES,P,comfy,high,ground,world,WORLDS,level,get WORLD(){return WORLD},INK,bury,GS,licensed,cam,cx:()=>x,W:()=>W,rand:R,pick,drawUfo};
fit();title();if(GS.wantsResume()&&saved())work();requestAnimationFrame(frame);
}
