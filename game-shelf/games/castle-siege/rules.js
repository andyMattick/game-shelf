/* ================= 🏰 CASTLE SIEGE 2: RULES + SIMULATION (pure state, no drawing) =================
   This file is the RULES ENGINE only. It never touches THREE, Babylon, the DOM or the canvas, so any view
   (js/193 Babylon, js/191 three.js fallback) can draw it. It also runs in node for tests (bal.js).
     CS2.DATA   units, heroes, structures, castles, upgrades, ages, techs, win conditions (all numbers live here)
     CS2.Sim    new CS2.Sim(cfg) · step(dt) · order(ids,cmd) · ability(heroId,slot,x,z) · train(side,structId,key)
                build(side,type,cx,cz,{instant}) · trade · spawnAt (sandbox) · snapshot()/CS2.Sim.restore(json)
                sim.fx is a queue of one-shot effects the view/game drain each frame (sim.drain()).
   v2 rules (Dec 2026): NO battle clock. Each side has a base (defender KEEP, attacker COMMAND TENT) and an
   Age-of-Empires style economy: peasants gather food/wood/stone/gold from nodes and farms, drop it at camps,
   build buildings, and buildings train troops. 3 ages (Outpost, Stronghold, Fortress), blacksmith techs, market.
   Win conditions: conquest (keep or tent falls), regicide (king), relic (hold 2 min), wonder (stand 2 min).
   World: x -40..40, z -48..48, cell = 2 units. The castle sits north (negative z); the camp is south (+z). */
(function(){
const CS2=window.CS2=window.CS2||{};
const GW=40,GH=48,C=2;
const cx2x=cx=>cx*C-GW+1, cz2z=cz=>cz*C-GH+1, x2cx=x=>Math.max(0,Math.min(GW-1,Math.floor((x+GW)/C))), z2cz=z=>Math.max(0,Math.min(GH-1,Math.floor((z+GH)/C)));
CS2.GRID={GW,GH,C,cx2x,cz2z,x2cx,z2cz};
/* ---------------- DATA ---------------- */
const RES=['f','w','s','g'],RN={f:'Food',w:'Wood',s:'Stone',g:'Gold'},RE={f:'🌾',w:'🪵',s:'🪨',g:'🪙'};
const AGES=['','Outpost','Stronghold','Fortress'],AGE_C={2:{f:300,g:100},3:{f:500,s:100,g:300}},AGE_T={2:20,3:30};
const TECH={m:['⚔️','Forged Blades','Melee troops +15% damage per level'],r:['🏹','Bodkin Arrows','Ranged troops +15% damage per level'],a:['🛡️','Mail Armor','All troops take 10% less damage per level']};
const TECH_C=[{f:100,g:60},{f:200,g:150}],TECH_T=15,CARRY=10,RATE=1.1,FARM=.7,CAP=90,HOLD=120;
const SIEGE_MAX=2400;/* Game Shelf: a computer attacker gives up after 40 minutes (see checkOver) */
/* Game Shelf (Dec 2026): in Conquest the attackers' only way to win is to topple the keep, and the defenders won most
   computer-vs-computer battles, so in Conquest (only) every load the attackers' peasants bring in (and every farm's food) counts CONQ_SUPPLY times.
   The fields and mines don't run out any faster */
const CONQ_SUPPLY=1.4,supply=(st,side)=>st.win==='conquest'&&side==='atk'?CONQ_SUPPLY:1;
const WIN={conquest:['⚔️','Conquest','Topple the enemy keep, or burn the attackers\' Command Tent.'],regicide:['🤴','Regicide','Each side has a King. If he falls, his side loses.'],relic:['👑','Crown Relic','Carry the Crown Relic into your own territory and hold it for 2 minutes.'],wonder:['🏛️','Wonder','Reach the Fortress age, build a Wonder and keep it standing for 2 minutes.']};
/* tags: foot / horse / ranged / siege / anti (anti-horse) / sword / raid / bolt / splash / climb / tunnel / bridge / worker / eng / healer / king / hero */
const u_=o=>Object.assign({rate:1,rng:1.7,spd:3.2,tt:6,age:1,c:{},tags:['foot']},o);
const U={
  worker:u_({n:'Peasant',e:'🧑‍🌾',side:'both',hp:28,dmg:3,rate:1.2,rng:1.5,spd:3.4,c:{f:50},at:'hq',tt:5,tags:['foot','worker'],desc:'Gathers food, wood, stone and gold. Builds and repairs.',cnt:'Your economy · easy prey for scouts'}),
  eng:u_({n:'Engineer',e:'👷',side:'both',hp:45,dmg:3,rng:1.5,spd:3.3,c:{f:40,g:40},at:'hq',age:2,tt:7,tags:['foot','worker','eng'],desc:'Builds twice as fast and repairs walls, gates and engines.',cnt:'Keeps walls up · weak in a fight'}),
  militia:u_({n:'Militia',e:'🗡️',side:'both',hp:40,dmg:5,c:{f:40},at:'barracks',tt:5,desc:'Cheap levy with spear and shield.',cnt:'Cheap filler · loses to swordsmen and archers'}),
  sword:u_({n:'Swordsman',e:'⚔️',side:'both',hp:75,dmg:10,spd:3.1,c:{f:60,g:20},at:'barracks',age:2,tags:['foot','sword'],desc:'Armored infantry with sword and shield.',cnt:'Beats pikemen and militia · weak to archers, knights'}),
  pike:u_({n:'Pikeman',e:'🔱',side:'both',hp:62,dmg:8,rng:2.3,spd:3,c:{f:35,w:25},at:'barracks',tags:['foot','anti'],desc:'Long pike. Stops horses cold.',cnt:'Beats all cavalry (x2.5) · weak to swordsmen, archers'}),
  inf:u_({n:'Ladder Squad',e:'🪜',side:'atk',hp:42,dmg:6,spd:3.3,c:{f:40,w:20},at:'barracks',tags:['foot','climb'],desc:'Carries a ladder. Climbs walls.',cnt:'Gets over walls · weak to archers, ladder pushers, oil'}),
  pusher:u_({n:'Ladder Pusher',e:'🪝',side:'def',hp:40,dmg:5,spd:3.4,c:{f:30,w:15},at:'barracks',desc:'Shoves ladders off the wall within 4 steps.',cnt:'Beats ladder squads · weak to everything else'}),
  dig:u_({n:'Tunnel Digger',e:'⛏️',side:'atk',hp:36,dmg:6,spd:1.9,c:{f:50,g:30},at:'barracks',age:2,tags:['foot','tunnel'],desc:'Digs under the walls and pops up in the courtyard.',cnt:'Arrows can\'t hit it underground · pikemen dig it out'}),
  archer:u_({n:'Archer',e:'🏹',side:'both',hp:32,dmg:6,rate:1.2,rng:14,spd:3,c:{w:25,g:25},at:'range',tags:['foot','ranged'],desc:'Shoots anything in range. Longer range on walls and towers.',cnt:'Beats foot troops · weak to cavalry'}),
  xbow:u_({n:'Crossbowman',e:'🎯',side:'both',hp:34,dmg:8,rate:1.6,rng:13,spd:3,c:{w:30,g:35},at:'range',age:2,tags:['foot','ranged'],desc:'Heavy bolts. Clears troops off walls.',cnt:'Beats foot and wall troops · weak to cavalry'}),
  longbow:u_({n:'Longbowman',e:'🪶',side:'both',hp:34,dmg:8,rate:1.5,rng:18,spd:3,c:{w:40,g:50},at:'range',age:3,tags:['foot','ranged'],desc:'The longest-ranged archer.',cnt:'Outshoots archers · weak to cavalry'}),
  scout:u_({n:'Scout Rider',e:'🏇',side:'both',hp:60,dmg:6,rng:1.8,spd:7,c:{f:70},at:'stable',tags:['horse','raid'],desc:'Fast light horse. Raids peasants and engines.',cnt:'Beats peasants, healers, siege · weak to pikemen'}),
  knight:u_({n:'Knight',e:'🐴',side:'atk',hp:95,dmg:12,rate:1.1,rng:1.9,spd:5.6,c:{f:70,g:60},at:'stable',age:2,tags:['horse'],desc:'Heavy cavalry. Smashes archers and engines.',cnt:'Beats archers and siege · weak to pikemen'}),
  guard:u_({n:'Guard Knight',e:'🛡️',side:'def',hp:95,dmg:12,rate:1.1,rng:1.9,spd:4.8,c:{f:70,g:60},at:'stable',age:2,tags:['horse'],desc:'Castle cavalry. Rides out to hit engines and diggers.',cnt:'Beats archers, siege, diggers · weak to pikemen'}),
  harcher:u_({n:'Horse Archer',e:'🐎',side:'both',hp:55,dmg:6,rate:1.6,rng:11,spd:6,c:{w:40,g:60},at:'stable',age:2,tags:['horse','ranged'],desc:'Shoots from the saddle. Fast and hard to catch.',cnt:'Beats slow foot troops · weak to pikemen and crossbows'}),
  ram:u_({n:'Battering Ram',e:'🐏',side:'atk',hp:170,dmg:34,rate:2,rng:2,spd:1.7,c:{w:120,g:30},at:'workshop',age:2,tt:10,tags:['siege'],desc:'Roofed ram. Breaks gates fast; arrows barely scratch it.',cnt:'Beats gates · weak to oil, fire pots, swordsmen'}),
  cata:u_({n:'Catapult',e:'🪨',side:'atk',hp:70,dmg:34,rate:4.5,rng:27,spd:1.6,c:{w:120,g:50},at:'workshop',age:2,tt:10,tags:['siege'],desc:'Throws boulders at walls, towers and buildings.',cnt:'Beats walls and towers · weak to cavalry and fire'}),
  mangonel:u_({n:'Mangonel',e:'💥',side:'both',hp:80,dmg:18,rate:4,rng:20,spd:1.6,c:{w:140,g:70},at:'workshop',age:2,tt:10,tags:['siege','splash'],desc:'Flings scattershot at packed troops.',cnt:'Beats massed foot troops · weak to cavalry'}),
  tower:u_({n:'Siege Tower',e:'🗼',side:'atk',hp:200,dmg:0,rng:1.5,spd:1.4,c:{w:160,g:40},at:'workshop',age:2,tt:12,tags:['siege','bridge'],desc:'Rolls up to a wall and makes a bridge onto it for everyone.',cnt:'Can\'t be pushed · weak to oil and fire'}),
  treb:u_({n:'Trebuchet',e:'🏗️',side:'atk',hp:120,dmg:80,rate:7,rng:34,spd:1.1,c:{w:200,g:150},at:'workshop',age:3,tt:14,tags:['siege'],min:8,desc:'Huge counterweight engine. Outranges every tower.',cnt:'Wrecks walls from far away · helpless up close'}),
  ballista:u_({n:'Ballista',e:'🔩',side:'def',hp:70,dmg:28,rate:3,rng:22,spd:1.5,c:{w:120,g:60},at:'workshop',age:2,tt:10,tags:['siege','ranged','bolt'],desc:'A giant crossbow on a frame.',cnt:'Beats siege engines and cavalry · weak to foot troops'}),
  healer:u_({n:'Healer',e:'⚕️',side:'both',hp:32,dmg:0,rng:6,spd:3,c:{g:80},at:'temple',age:2,tt:7,tags:['foot','healer'],desc:'Bandages hurt troops nearby. Does not fight.',cnt:'Keeps an army going · weak to scouts and archers'}),
  king:u_({n:'King',e:'🤴',side:'both',hp:420,dmg:10,rng:1.8,spd:3,age:9,tags:['foot','king'],desc:'Regicide: if he falls, his side loses.',cnt:'Guard him'}),
};
/* heroes: pick 2 of 4 per side; each has 2 cooldown abilities (keys 1 / 2). Last field 1 = needs a target spot */
const H={
  warlord:{n:'Lord Varric',role:'Knight Captain',e:'👑',side:'atk',hp:300,dmg:18,rate:1,rng:2,spd:5,tags:['horse','hero'],ab:[['warcry','📯 War Cry',25,'Allies near him: +40% damage and +30% speed for 8 s.',0],['charge','🐎 Charge',18,'Dash to a spot (tap). Hits and stuns enemies there.',1]]},
  sapper:{n:'Brissa Flint',role:'Siege Engineer',e:'🧨',side:'atk',hp:190,dmg:8,rate:1.4,rng:10,spd:3.6,tags:['foot','ranged','hero'],ab:[['blast','💥 Blast Charge',30,'Plant a charge (tap a wall/gate). 3 s later: huge wall damage.',1],['smoke','🌫️ Smoke Screen',24,'Smoke cloud (tap): enemy archers inside can\'t shoot, your troops inside are shielded. 8 s.',1]]},
  kael:{n:'Kael the Siegemaster',role:'Siege Master',e:'☄️',side:'atk',hp:230,dmg:10,rate:1.2,rng:9,spd:3.6,tags:['foot','ranged','hero'],ab:[['barrage','☄️ Barrage',30,'Tap a spot: 6 boulders crash down there 2 s later. Huge damage to walls.',1],['siegecraft','🔧 Siegecraft',25,'Siege engines near him repair 30% and hit 50% harder for 10 s.',0]]},
  wren:{n:'Wren the Ranger',role:'Ranger',e:'🍃',side:'atk',hp:200,dmg:12,rate:1.1,rng:15,spd:4.2,tags:['foot','ranged','hero'],ab:[['volley','🏹 Volley',22,'Tap a spot: a storm of arrows hits every enemy there.',1],['camo','🌿 Camouflage',28,'Wren and archers near her can\'t be targeted for 8 s.',0]]},
  captain:{n:'Dame Elsa',role:'Knight Captain',e:'⚜️',side:'def',hp:300,dmg:18,rate:1,rng:2,spd:5,tags:['horse','hero'],ab:[['rally','📣 Rally',25,'Allies near her heal 35% and hit 40% harder for 8 s.',0],['charge','🐎 Charge',18,'Dash to a spot (tap). Hits and stuns enemies there.',1]]},
  engineer:{n:'Master Odo',role:'Castle Engineer',e:'🔧',side:'def',hp:180,dmg:8,rate:1.4,rng:10,spd:3.6,tags:['foot','ranged','hero'],ab:[['repair','🧱 Quick Repair',25,'Fix walls, gates and towers near a spot (tap); rebuilds broken walls; puts out fires.',1],['firepot','🔥 Fire Pot',16,'Throw fire (tap). Triple damage to rams, towers and catapults.',1]]},
  holt:{n:'Captain Holt',role:'Shield Captain',e:'🛡️',side:'def',hp:320,dmg:14,rate:1,rng:1.9,spd:3.4,tags:['foot','hero'],ab:[['shieldwall','🛡️ Shield Wall',26,'Allies near him take half damage for 8 s.',0],['inspire','🎺 Inspire',24,'Allies near him attack 50% faster and move 20% faster for 8 s.',0]]},
  maren:{n:'Sister Maren',role:'Battle Healer',e:'💠',side:'def',hp:200,dmg:6,rate:1.2,rng:8,spd:3.4,tags:['foot','ranged','hero'],ab:[['massheal','💚 Mass Heal',30,'Heals every ally within 12 steps by half their health.',0],['bless','🔰 Bless Walls',30,'Tap a spot: walls, gates and towers there take 70% less damage for 12 s.',1]]},
};
/* structures. side: def / atk / both. sz 2 = 2x2 cells. bt = build seconds for one peasant. drop = resources accepted */
const s_=o=>Object.assign({sz:1,bt:8,age:1,c:{},side:'both'},o);
const ST={
  wall:s_({n:'Wall',e:'🧱',hp:130,c:{s:8},side:'def',bt:4,desc:'Blocks attackers. Your troops can stand on it (+30% range, harder to hit).'}),
  tower:s_({n:'Tower',e:'🏯',hp:230,c:{s:50,w:20},bt:12,desc:'Tall stone tower with its own archer. Troops on it shoot further.'}),
  gate:s_({n:'Gate',e:'🚪',hp:260,c:{s:25,w:20},side:'def',bt:8,desc:'Your troops walk through it; attackers must break it.'}),
  oil:s_({n:'Oil Cauldron',e:'🫕',hp:130,c:{s:15,g:20},side:'def',bt:5,desc:'Goes ON a wall piece. Pours hot oil on attackers right below it.'}),
  spikes:s_({n:'Spike Pit',e:'📌',hp:1,c:{w:20},side:'def',bt:3,desc:'Hidden stakes outside the wall: hurt and slow the first attackers (5 uses).'}),
  bar:s_({n:'Barricade',e:'🪵',hp:60,c:{w:10},bt:3,desc:'Cheap wooden block that slows the enemy down.'}),
  keep:s_({n:'Keep',e:'🏰',hp:120,side:'def',hq:1,solid:1,drop:'fwsg'}),
  tent:s_({n:'Command Tent',e:'⛺',hp:1100,sz:2,side:'atk',hq:1,solid:1,drop:'fwsg'}),
  well:s_({n:'Well',e:'🪣',hp:1,side:'def'}),
  lumber:s_({n:'Lumber Camp',e:'🪓',hp:260,c:{w:60},bt:10,solid:1,drop:'w',desc:'Peasants drop off wood here. Build it next to a forest.'}),
  mining:s_({n:'Mining Camp',e:'⛏️',hp:260,c:{w:60},bt:10,solid:1,drop:'sg',desc:'Peasants drop off stone and gold here. Build it next to a quarry or mine.'}),
  farm:s_({n:'Farm',e:'🌾',hp:120,c:{w:50},sz:2,bt:8,desc:'A field. One peasant farms endless food.'}),
  barracks:s_({n:'Barracks',e:'🛡️',hp:450,c:{w:120},sz:2,bt:16,solid:1,desc:'Trains foot soldiers.'}),
  range:s_({n:'Archery Range',e:'🏹',hp:400,c:{w:120},sz:2,bt:16,solid:1,desc:'Trains archers and crossbowmen.'}),
  stable:s_({n:'Stable',e:'🐎',hp:420,c:{w:140},sz:2,bt:16,solid:1,desc:'Trains scouts, knights and horse archers.'}),
  workshop:s_({n:'Siege Workshop',e:'⚙️',hp:420,c:{w:180,g:40},sz:2,age:2,bt:20,solid:1,desc:'Builds rams, catapults, siege towers and more.'}),
  smith:s_({n:'Blacksmith',e:'⚒️',hp:380,c:{w:120},sz:2,age:2,bt:16,solid:1,desc:'Researches better weapons and armor.'}),
  market:s_({n:'Market',e:'⚖️',hp:380,c:{w:150},sz:2,age:2,bt:18,solid:1,desc:'Trade 100 of a resource for gold, or gold for it.'}),
  temple:s_({n:'Temple',e:'🕯️',hp:400,c:{w:100,s:80},sz:2,age:2,bt:18,solid:1,desc:'Trains healers.'}),
  wonder:s_({n:'Wonder',e:'🏛️',hp:2400,c:{f:300,w:300,s:300,g:300},sz:2,age:3,bt:45,solid:1,desc:'A huge monument. In Wonder games, keep it standing 2 minutes to win.'}),
};
const BUILD_LIST={def:['wall','tower','gate','oil','spikes','bar','lumber','mining','farm','barracks','range','stable','workshop','smith','market','temple','wonder'],atk:['tower','bar','lumber','mining','farm','barracks','range','stable','workshop','smith','market','temple','wonder']};
const OUTWORK={spikes:1,bar:1,lumber:1,mining:1};
const WOOD={gate:1,bar:1,tower:0,lumber:1,farm:1,barracks:1,range:1,stable:1,workshop:1,tent:1,market:1};
const SIEGE={cata:1,ram:1,tower:1,treb:1,mangonel:1,ballista:1},NOACQ={cata:1,ram:1,tower:1,treb:1},LOB={cata:1,treb:1};
/* AI training pools: [unit, weight, min age] per building */
const POOL={atk:{barracks:[['militia',1],['inf',3],['pike',1],['sword',3,2],['dig',1,2]],range:[['archer',2],['xbow',3,2],['longbow',3,3]],stable:[['scout',1],['knight',3,2],['harcher',1,2]],workshop:[['ram',2,2],['cata',2,2],['tower',1,2],['mangonel',1,2],['treb',2,3]],temple:[['healer',1,2]]},
  def:{barracks:[['militia',1],['pike',3],['pusher',2],['sword',2,2]],range:[['archer',4],['xbow',2,2],['longbow',3,3]],stable:[['scout',1],['guard',2,2],['harcher',1,2]],workshop:[['ballista',2,2],['mangonel',1,2]],temple:[['healer',1,2]]}};
/* the campaign: 12 castles + 1 secret. ring = [cx0,cx1,cz0,cz1] in cells; keep is always at cells 19-21 x 6-7. ter = terrain, pal = ground palette */
const CASTLES=[
  {id:1,name:'Thornwall Keep',blurb:'A small border fort on open plains. Learn the ropes.',ter:'plains',pal:'grass',ring:[14,26,4,13],tw:[],oil:0,spk:0,bar:0,gate:1,garrison:{archer:3,pusher:2,pike:1},dragon:0,heroes:[]},
  {id:2,name:'Ravenford',blurb:'Guards a river crossing: one bridge and two shallow fords.',ter:'river',pal:'grass',ring:[13,27,3,14],tw:[[17,14],[23,14]],oil:1,spk:2,bar:0,gate:1,garrison:{archer:4,pusher:2,pike:1},dragon:0,heroes:['captain']},
  {id:3,name:'Ironhold',blurb:'Rocky hills, an iron-bound gate and boiling oil.',ter:'rocks',pal:'grass',ring:[13,27,3,14],tw:[[17,14],[23,14]],oil:2,spk:3,bar:3,gate:1.6,garrison:{archer:5,pusher:2,pike:2,guard:1},dragon:0,heroes:['captain'],traitor:1},
  {id:4,name:'Greymoor',blurb:'Two rings of walls above a sucking marsh.',ter:'marsh',pal:'moor',ring:[11,29,2,16],inner:[15,25,4,11],tw:[[16,16],[24,16]],oil:2,spk:3,bar:2,gate:1.3,garrison:{archer:7,pusher:3,pike:3,guard:1},dragon:0,heroes:['captain','engineer'],traitor:1},
  {id:5,name:'Stormcrag',blurb:'A cliff fort. Only the front can be attacked. A dragon nests nearby...',ter:'cliff',pal:'grass',ring:[12,28,3,15],tw:[[16,15],[24,15]],oil:3,spk:4,bar:3,gate:1.5,garrison:{archer:8,pusher:3,pike:3,guard:2},dragon:.5,heroes:['captain','engineer'],traitor:1},
  {id:6,name:'Highspire Citadel',blurb:'The royal citadel. The dragon WILL come.',ter:'plains',pal:'grass',ring:[10,30,2,17],inner:[15,25,4,12],tw:[[14,17],[18,17],[22,17],[26,17]],oil:4,spk:5,bar:3,gate:1.8,garrison:{archer:9,pusher:4,pike:4,guard:2},dragon:1,heroes:['captain','engineer'],traitor:1},
  {id:7,name:'Saltmere',blurb:'An island castle in a cold lake. One causeway bridge.',ter:'island',pal:'grass',ring:[14,26,3,13],tw:[[17,13],[23,13]],oil:2,spk:0,bar:2,gate:1.6,garrison:{archer:9,pusher:3,pike:3,guard:2},dragon:0,heroes:['holt','engineer'],traitor:1},
  {id:8,name:'Sunspire',blurb:'A desert fort beside an oasis. Sand, rock and heat.',ter:'desert',pal:'sand',ring:[12,28,3,15],tw:[[16,15],[24,15],[12,9],[28,9]],oil:3,spk:4,bar:3,gate:1.6,garrison:{archer:10,pusher:3,pike:4,guard:2},dragon:0,heroes:['captain','maren'],traitor:1},
  {id:9,name:'Frostholm',blurb:'A snow keep over a frozen lake. The ice slows everyone.',ter:'snow',pal:'snow',ring:[12,28,2,15],inner:[16,24,4,11],tw:[[16,15],[24,15]],oil:3,spk:4,bar:3,gate:1.7,garrison:{archer:10,pusher:4,pike:4,guard:2},dragon:.5,heroes:['holt','engineer'],traitor:1},
  {id:10,name:'Deepwood',blurb:'A forest fort. Thickets split the field into narrow lanes.',ter:'forest',pal:'forest',ring:[12,28,3,15],tw:[[16,15],[24,15],[12,9],[28,9]],oil:4,spk:5,bar:4,gate:1.8,garrison:{archer:11,pusher:4,pike:5,guard:2},dragon:0,heroes:['captain','maren'],traitor:1},
  {id:11,name:'Blackcliff Pass',blurb:'A canyon fortress. Everything must squeeze through the pass.',ter:'canyon',pal:'rock',ring:[11,29,2,16],inner:[15,25,4,11],tw:[[15,16],[19,16],[21,16],[25,16]],oil:4,spk:6,bar:4,gate:1.9,garrison:{archer:12,pusher:4,pike:5,guard:3},dragon:0,heroes:['holt','engineer'],traitor:1},
  {id:12,name:'Gullhaven',blurb:'A sea fortress on the cliffs. The dragon WILL come.',ter:'coast',pal:'grass',ring:[10,30,2,17],inner:[15,25,4,12],tw:[[14,17],[18,17],[22,17],[26,17],[10,10],[30,10]],oil:5,spk:6,bar:4,gate:2,garrison:{archer:13,pusher:4,pike:5,guard:3},dragon:1,heroes:['captain','maren'],traitor:1},
  {id:13,name:'Ember Peak',blurb:'SECRET: the dragon\'s own fortress among rivers of lava.',secret:1,ter:'volcano',pal:'ash',ring:[10,30,2,17],inner:[15,25,4,12],tw:[[14,17],[18,17],[22,17],[26,17],[10,10],[30,10]],oil:5,spk:6,bar:4,gate:2,garrison:{archer:13,pusher:4,pike:6,guard:3},dragon:1,heroes:['holt','maren'],traitor:1},
];
const TERRAINS={plains:'🌿 Plains',river:'🌊 River crossing',rocks:'🪨 Rocky hills',marsh:'🌫️ Marsh',cliff:'⛰️ Cliff fort',island:'🏝️ Island',desert:'🏜️ Desert',snow:'❄️ Snow',forest:'🌲 Deep forest',canyon:'🏔️ Canyon',coast:'🌊 Sea coast',volcano:'🌋 Volcano'};
const PAL={plains:'grass',river:'grass',rocks:'grass',marsh:'moor',cliff:'grass',island:'grass',desert:'sand',snow:'snow',forest:'forest',canyon:'rock',coast:'grass',volcano:'ash'};
/* persistent upgrades bought with 🪙 coins between battles (S.cs2.up) */
const UP={
  fletch:['🏹','Fletching','Ranged troops +15% damage',.15],
  mason:['🧱','Masonry','Walls, gates, towers, keep +20% health',.2],
  armor:['🛡️','Armor','All troops +12% health',.12],
  siege:['🪨','Siegecraft','Catapults, rams, blast charges +20% damage',.2],
  muster:['💰','War Chest','+15% starting resources',.15],
  hero:['⭐','Hero Gear','Heroes +20% health, abilities 10% faster',.2],
};
const UP_COST=[40,80,140];
CS2.DATA={U,H,ST,CASTLES,UP,UP_COST,WOOD,RES,RN,RE,AGES,AGE_C,AGE_T,TECH,TECH_C,WIN,TERRAINS,BUILD_LIST,POOL,HOLD,SIEGE_MAX};
/* build zones: defender north half, attacker camp south. The strip between them is no-man's land. */
CS2.BUILD={x0:2,x1:37,z0:1,z1:21};CS2.BUILD_ATK={x0:2,x1:37,z0:31,z1:46};
/* ---------------- helpers ---------------- */
const R=(a,b)=>a+Math.random()*(b-a),PK=a=>a[Math.random()*a.length|0],D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const other=s=>s==='atk'?'def':'atk';
const sideOk=(d,s)=>d&&(d.side===s||d.side==='both');
const costTxt=c=>RES.filter(k=>c[k]).map(k=>RE[k]+c[k]).join(' ');CS2.costTxt=costTxt;
const val=c=>RES.reduce((a,k)=>a+(c[k]||0),0);
/* rock-paper-scissors table */
function mult(a,b,st){const A=a.tags,B=b.tags;let m=1;
  if(A.includes('bolt')){if(B.includes('siege'))m*=2.5;if(B.includes('horse'))m*=1.5}
  else if(A.includes('ranged')){if(B.includes('foot'))m*=1.25;if(B.includes('horse'))m*=.8;if(b.type==='ram'||b.type==='tower')m*=.25;else if(B.includes('siege'))m*=.5}
  if(A.includes('anti')&&B.includes('horse'))m*=2.5;
  if(A.includes('sword')&&(B.includes('anti')||b.type==='militia'))m*=1.5;
  if(A.includes('raid')&&(B.includes('worker')||B.includes('healer')))m*=2.5;
  if(A.includes('splash')&&B.includes('foot'))m*=1.2;
  if(A.includes('horse')){if(B.includes('ranged')&&!B.includes('horse'))m*=2;if(B.includes('siege'))m*=1.5}
  if(B.includes('hero'))m*=.8;
  if(a.form==='wedge'&&!A.includes('ranged'))m*=1.25;
  if(a.buff&&a.buff.dmg>st.t)m*=1.4;
  return m}
/* ---------------- terrain: 0 ground, 1 water, 2 cliff/rock/thicket, 3 shallow (slow), 4 lava, 5 bridge ---------------- */
function seeded(seed){let s=(seed*9301+49297)%233280;return()=>{s=(s*9301+49297)%233280;return s/233280}}
function terrain(cs){const T=new Array(GW*GH).fill(0),r=seeded(cs.id*7+3),k=cs.ter||'plains',[x0,x1,z0,z1]=cs.ring;
  const set=(cx,cz,v)=>{if(cx>=0&&cz>=0&&cx<GW&&cz<GH&&!keepClear(cx,cz))T[cz*GW+cx]=v};
  const keepClear=(cx,cz)=>(cx>=x0-2&&cx<=x1+2&&cz<=z1+2)||cz>=31;/* never put terrain on the castle or the camp */
  const blob=(cx,cz,rad,v)=>{for(let z=-rad;z<=rad;z++)for(let x=-rad;x<=rad;x++)if(x*x+z*z<=rad*rad+.5)set(cx+x,cz+z,v)};
  if(k==='river'){for(let cx=0;cx<GW;cx++){const zc=23+Math.round(Math.sin(cx*.35)*.8);[zc,zc+1].forEach(z=>T[z*GW+cx]=cx>=18&&cx<=22?5:(cx>=4&&cx<=7)||(cx>=32&&cx<=35)?3:1)}}
  if(k==='rocks')for(let i=0;i<7;i++){let cx=4+r()*32|0;if(cx>=16&&cx<=24)cx+=cx<20?-6:6;blob(cx,17+r()*12|0,1+(r()<.5),2)}
  if(k==='marsh')for(let i=0;i<8;i++){let cx=2+r()*36|0;blob(cx,18+r()*11|0,1+(r()<.6),3)}
  if(k==='cliff')for(let cz=0;cz<=z1+2;cz++)for(let cx=0;cx<GW;cx++)if(cx<x0-2||cx>x1+2)T[cz*GW+cx]=2;
  if(k==='island'){const a=x0-5,b=x1+5,f=z1+4;for(let cz=0;cz<=f+1;cz++)for(let cx=a;cx<=b;cx++){const edge=cx<=a+1||cx>=b-1||cz>=f;if(edge&&cx>=0&&cx<GW)T[cz*GW+cx]=(cz>=f&&cx>=19&&cx<=21)?5:1}}
  if(k==='desert'){blob(7,27,2,1);for(let i=0;i<5;i++){let cx=3+r()*34|0;if(cx>=16&&cx<=24)cx+=cx<20?-7:7;blob(cx,18+r()*11|0,1,2)}}
  if(k==='snow'){for(let cz=21;cz<=28;cz++)for(let cx=23;cx<=33;cx++){const dx=(cx-28)/5.5,dz=(cz-24.5)/3.8;if(dx*dx+dz*dz<1)set(cx,cz,3)}blob(8,25,1,2)}
  if(k==='forest'){[[0,5],[10,15],[25,30],[35,39]].forEach(([a,b])=>{for(let cz=18;cz<=29;cz++)for(let cx=a;cx<=b;cx++)if(r()<.88)set(cx,cz,2)})}
  if(k==='canyon'){for(let cz=19;cz<=29;cz++){const w=Math.round(r()*1.5);for(let cx=0;cx<GW;cx++)if(cx<=11+w||cx>=28-w)T[cz*GW+cx]=2}}
  if(k==='coast'){for(let cz=0;cz<GH;cz++)for(let cx=0;cx<=3+(cz%7<3?1:0);cx++)T[cz*GW+cx]=1;for(let cz=0;cz<=28;cz++)for(let cx=37;cx<GW;cx++)T[cz*GW+cx]=2}
  if(k==='volcano'){for(let cx=0;cx<GW;cx++){const zc=21+Math.round((cx-20)*.22);const gap=(cx>=6&&cx<=8)||(cx>=19&&cx<=21)||(cx>=31&&cx<=33);[zc,zc+1].forEach(z=>{if(z>=0&&z<GH&&!keepClear(cx,z))T[z*GW+cx]=gap?((cx>=19&&cx<=21)?5:0):4})}blob(4,27,1,2);blob(35,27,1,2)}
  return T.join('')}
CS2.terrain=terrain;
/* ---------------- castle layout ---------------- */
function layout(cs){const L=[];const add=(type,cx,cz,o)=>L.push(Object.assign({type,cx,cz},o||{}));
  const ring=(r)=>{const[x0,x1,z0,z1]=r;for(let x=x0;x<=x1;x++){add('wall',x,z0);add('wall',x,z1)}for(let z=z0+1;z<z1;z++){add('wall',x0,z);add('wall',x1,z)}
    [[x0,z0],[x1,z0],[x0,z1],[x1,z1]].forEach(([x,z])=>{const i=L.findIndex(s=>s.cx===x&&s.cz===z);if(i>=0)L[i].type='tower'})};
  ring(cs.ring);const gz=cs.ring[3];const gi=L.findIndex(s=>s.cx===20&&s.cz===gz);L[gi].type='gate';
  if(cs.inner){ring(cs.inner);const ii=L.findIndex(s=>s.cx===20&&s.cz===cs.inner[3]&&s.type==='wall');if(ii>=0)L[ii].type='gate'}
  (cs.tw||[]).forEach(([x,z])=>{const i=L.findIndex(s=>s.cx===x&&s.cz===z);if(i>=0&&L[i].type==='wall')L[i].type='tower';else if(i<0)add('tower',x,z)});
  const front=L.filter(s=>s.type==='wall'&&s.cz===gz).sort((a,b)=>Math.abs(a.cx-20)-Math.abs(b.cx-20));for(let i=0;i<(cs.oil||0)&&i<front.length;i++)front[i].type='oil';
  for(let i=0;i<(cs.spk||0);i++)add('spikes',20+(i%2?1:-1)*(2+(i>>1)*3),gz+2+(i%3===2?1:0));
  for(let i=0;i<(cs.bar||0);i++)add('bar',20+(i-1)*3,gz+4);
  for(let x=19;x<=21;x++)for(let z=6;z<=7;z++)add('keep',x,z);
  add('well',23,9);
  return L}
CS2.layout=layout;
/* resource node anchors: [kind, x, z, count, amount] per side (+ contested gold in the middle) */
function nodeAnchors(cs){const isl=cs.ter==='island';
  const def=isl?[['w',-15,-36,6,120],['w',15,-32,5,120],['s',-15,-19,3,250],['g',15,-19,3,250],['f',-9,-17,4,110]]:[['w',-34,-32,7,120],['w',34,-26,6,120],['s',-30,-12,3,250],['g',30,-12,3,250],['f',-18,-10,4,110]];
  const atk=[['w',-34,32,7,120],['w',35,38,6,120],['s',28,22,3,250],['g',-28,22,3,250],['f',14,30,4,110]];
  const mid=[['g',0,12,2,400]];if(cs.ter==='forest')mid.push(['w',-14,12,6,120],['w',14,12,6,120]);
  return{def,atk,mid}}
/* ---------------- SIM ---------------- */
class Sim{
  /* cfg: {castle:1..13 | cs:{custom castle}, ctrl:{atk,def:'human'|'ai'}, layout:[...] (custom defender layout), win, heroes:{atk:[2],def:[2]},
          res:{atk:{f,w,s,g},def:{...}}, up:{atk:{},def:{}}, inf:{atk,def} (sandbox: free), aiMode:{atk,def:'waves'|'passive'|'off'}, events:bool, garrison:bool} */
  constructor(cfg,restored){this.fx=[];this.fields={};this.paths={};this.cfg=cfg;
    if(restored){this.st=restored;this.reindex();return}
    const cs=cfg.cs||CASTLES.find(c=>c.id===cfg.castle)||CASTLES[0];
    const st=this.st={v:2,nid:0,t:0,castle:cs.id,cs:{id:cs.id,name:cs.name,ter:cs.ter||'plains',pal:cs.pal||PAL[cs.ter]||'grass',ring:cs.ring,inner:cs.inner||null,dragon:cs.dragon||0,traitor:cs.traitor||0,design:cs.design||null},
      ctrl:cfg.ctrl,win:cfg.win||'conquest',up:cfg.up||{atk:{},def:{}},res:{atk:{f:0,w:0,s:0,g:0},def:{f:0,w:0,s:0,g:0}},age:{atk:1,def:1},tech:{atk:{m:0,r:0,a:0},def:{m:0,r:0,a:0}},
      inf:cfg.inf||{atk:0,def:0},aiMode:cfg.aiMode||{atk:'waves',def:'waves'},eco:{atk:1,def:1},terrain:terrain(cs),nodes:[],units:[],structs:[],ladders:[],proj:[],zones:[],boss:null,
      wave:0,nextWave:75,over:null,weather:null,weatherT:0,evT:40+R(0,10),evDone:{},events:cfg.events!==false,rally:{atk:{x:0,z:30},def:{x:0,z:-28}},secrets:{},relic:null,
      stats:{kills:{atk:0,def:0},lost:{atk:0,def:0},gathered:{atk:0,def:0}},queue:[],ai:{atk:{t:0,wave:0,launched:0},def:{t:0,sortie:0}},sessionId:Math.random()};
    ['atk','def'].forEach(s=>{if(cfg.res&&cfg.res[s])Object.assign(st.res[s],cfg.res[s])});
    const L=(cfg.layout||layout(cs)).slice();if(!L.some(s=>s.type==='keep'))for(let x=19;x<=21;x++)for(let z=6;z<=7;z++)L.push({type:'keep',cx:x,cz:z});
    L.forEach(s=>{if(ST[s.type])this.addStruct(s.type,s.cx,s.cz,{side:s.side||(ST[s.type].side==='atk'?'atk':'def'),paid:0})});
    this.addStruct('tent',19,44,{side:'atk'});this.reindex();
    /* resource nodes, placed on reachable open ground */
    const A=nodeAnchors(cs);const reach={def:this.reachMap('def'),atk:this.reachMap('atk')};
    const put=(k,x,z,amt,side)=>{let best=null,bd=1e9;const c0=x2cx(x),z0=z2cz(z);for(let r=0;r<7&&!best;r++)for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){const cx=c0+dx,cz=z0+dz;if(cx<0||cz<0||cx>=GW||cz>=GH)continue;const t=this.tAt(cx,cz);if(t!==0&&t!==3)continue;if(this.sAt(cx,cz))continue;if(side&&!reach[side][cz*GW+cx])continue;if(st.nodes.some(n=>x2cx(n.x)===cx&&z2cz(n.z)===cz))continue;const d=dx*dx+dz*dz;if(d<bd){bd=d;best=[cx,cz]}}
      if(best)st.nodes.push({id:this.id(),k,x:cx2x(best[0])+R(-.3,.3),z:cz2z(best[1])+R(-.3,.3),amt,max:amt})};
    const cl=(side)=>([k,x,z,n,amt])=>{for(let i=0;i<n;i++){const a=i/n*6.28+R(-.3,.3),r=i?1.6+R(0,1.6):0;put(k,x+Math.cos(a)*r,z+Math.sin(a)*r,amt,side)}};
    A.def.forEach(cl('def'));A.atk.forEach(cl('atk'));A.mid.forEach(cl(null));
    if(cs.ter==='forest')for(let i=0;i<12;i++){const cx=PK([6,9,16,24,31,34]),cz=18+(Math.random()*12|0);put('w',cx2x(cx),cz2z(cz),120,null)}
    /* starting bases: production buildings and 4 peasants per side */
    ['def','atk'].forEach(side=>{const human=cfg.ctrl[side]!=='ai';const list=cfg.preset&&cfg.preset[side]||this.presetFor(cs,side,human);
      list.forEach(type=>{const near=type==='mining'&&this._m2&&this._m2[side]?(()=>{const a=nodeAnchors(cs)[side].find(a=>a[0]==='s');return a&&{x:a[1]*.85,z:a[2]}})():null;if(type==='mining')(this._m2=this._m2||{})[side]=1;const at=this.findSpot(side,type,near)||(['barracks','range','farm'].includes(type)?this.findSpot(side,type,near,true):null);if(at)this.addStruct(type,at[0],at[1],{side,paid:0});this.reindex()});
      for(let i=0;i<(cfg.workers!=null?cfg.workers:4);i++){const f=this.front(side),p=this.openNear(f.x+R(-3,3),f.z+R(-1.5,1.5),side);this.spawn('worker',side,p.x,p.z,{order:{k:'idle'}})}
      if(st.win==='regicide'){const p=this.openNear(side==='def'?1:0,side==='def'?-37:45.5,side);this.spawn('king',side,p.x,p.z,{order:{k:'hold'},king:1})}
      const hs=cfg.heroes&&cfg.heroes[side];if(hs)this.heroes(side,hs)});
    if(st.win==='relic')st.relic={x:0,z:9,c:null,side:null,since:0,at:60};/* Frankie: the relic unseals at 1:00, so both sides can get set */
    this.reindex()}
  static restore(j,cfg){if(!j||!j.st||j.st.v!==2)throw new Error('old save');return new Sim(cfg||j.cfg||{},JSON.parse(JSON.stringify(j.st)))}
  snapshot(){return{st:JSON.parse(JSON.stringify(this.st)),cfg:{castle:this.st.castle,ctrl:this.st.ctrl}}}
  id(){this.st.nid=(this.st.nid||0)+1;return'u'+this.st.nid}
  upg(side,k){return((this.st.up[side]||{})[k]||0)*UP[k][3]}
  emit(o){this.fx.push(o);if(this.fx.length>400)this.fx.splice(0,100)}
  drain(){const f=this.fx;this.fx=[];return f}
  say(t,side){this.emit({k:'say',t,side})}
  presetFor(cs,side,human){const id=cs.id||3;if(side==='def'){const L=['barracks','range','farm','lumber','mining','mining'];if(!human){if(id>=3)L.push('stable');if(id>=5)L.push('workshop','smith');if(id>=8)L.push('temple')}return L}
    const L=['barracks','range','farm','farm','lumber','mining','mining'];if(!human){if(id>=2)L.push('stable');if(id>=3)L.push('workshop');if(id>=6)L.push('smith');if(id>=8)L.push('temple')}return L}
  /* ----- terrain ----- */
  tAt(cx,cz){if(cx<0||cz<0||cx>=GW||cz>=GH)return 2;return this.st.terrain.charCodeAt(cz*GW+cx)-48}
  tBlock(cx,cz){const t=this.tAt(cx,cz);return t===1||t===2||t===4}
  reachMap(side){/* open-terrain flood from a side's base (structures ignored) */const m=new Uint8Array(GW*GH),f=this.front(side),q=[z2cz(f.z)*GW+x2cx(f.x)];m[q[0]]=1;
    for(let h=0;h<q.length;h++){const i=q[h],x=i%GW,z=(i/GW)|0;for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=GW||nz>=GH)continue;const ni=nz*GW+nx;if(m[ni]||this.tBlock(nx,nz))continue;m[ni]=1;q.push(ni)}}return m}
  /* ----- structures ----- */
  cellsOf(type,cx,cz){const sz=(ST[type]||{}).sz||1,L=[];for(let z=0;z<sz;z++)for(let x=0;x<sz;x++)L.push([cx+x,cz+z]);return L}
  addStruct(type,cx,cz,o){o=o||{};const d=ST[type];const side=o.side||(d.side==='atk'?'atk':'def');
    const mm=type==='spikes'||type==='well'?1:1+(['wall','gate','tower','oil','keep'].includes(type)?this.upg(side,'mason'):0);const gm=type==='gate'?(this.st.cs&&CASTLES.find(c=>c.id===this.st.cs.id)||{}).gate||1:1;
    const sz=d.sz||1,bp=o.bp!=null?o.bp:1,max=Math.round(d.hp*mm*gm);
    const s={id:this.id(),type,side,cx,cz,sz,x:cx2x(cx)+(sz-1),z:cz2z(cz)+(sz-1),hp:Math.max(1,Math.round(max*(bp>=1?1:.1))),max,bp,cd:0,uses:type==='spikes'?5:0,fire:0,open:0,bridged:0,broken:0,q:[],tq:0,paid:o.paid||0};
    this.st.structs.push(s);this.dirty=1;this.st.rev=(this.st.rev||0)+1;return s}
  reindex(){this.grid=new Array(GW*GH).fill(null);for(const s of this.st.structs){if(s.broken)continue;for(const[cx,cz]of this.cellsOf(s.type,s.cx,s.cz))if(cx>=0&&cz>=0&&cx<GW&&cz<GH)this.grid[cz*GW+cx]=s}
    this.keep=this.st.structs.filter(s=>s.type==='keep');this.tent=this.st.structs.find(s=>s.type==='tent');this.dirty=0;this.fields={};this.paths={};this.levels()}
  /* Otto: wall-top levels. E = standing on a wall/tower top, inner = courtyard cells, rub = wall rubble (a ramp).
     Units may only go up or down at stairs (inside face, every few pieces and beside gates), towers (inner stairs), siege-tower bridges and rubble. */
  levels(){const N=GW*GH,E=this.E=new Uint8Array(N),rub=this.rub=new Uint8Array(N),inn=this.inner=new Uint8Array(N),bar=new Uint8Array(N),WT={wall:1,oil:1,tower:1,gate:1};
    for(const s of this.st.structs){if(!WT[s.type])continue;const i=s.cz*GW+s.cx;bar[i]=1;if(s.broken)rub[i]=1;else if(s.type!=='gate')E[i]=1}
    const out=new Uint8Array(N),q=[],seed=i=>{if(!out[i]&&!bar[i]){out[i]=1;q.push(i)}};for(let x=0;x<GW;x++){seed(x);seed((GH-1)*GW+x)}for(let z=0;z<GH;z++){seed(z*GW);seed(z*GW+GW-1)}
    for(let h=0;h<q.length;h++){const i=q[h],x=i%GW,z=(i/GW)|0;if(x>0)seed(i-1);if(x<GW-1)seed(i+1);if(z>0)seed(i-GW);if(z<GH-1)seed(i+GW)}
    let n=0;for(let i=0;i<N;i++)if(!out[i]&&!bar[i]){inn[i]=1;n++}this.nIn=n;
    const gate=(x,z)=>{for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const o=this.sAt(x+dx,z+dz);if(o&&o.type==='gate')return true}return false};
    const D8=[[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
    for(const s of this.st.structs){if(s.broken||!E[s.cz*GW+s.cx])continue;s.hasIn=0;s.sd=null;
      for(const[dx,dz]of D8){const nx=s.cx+dx,nz=s.cz+dz;if(nx<0||nz<0||nx>=GW||nz>=GH)continue;const ni=nz*GW+nx;if(!inn[ni]||this.tBlock(nx,nz))continue;s.hasIn=1;const o=this.grid[ni];if(!s.sd&&(!dx||!dz)&&!(o&&ST[o.type].solid))s.sd=[dx,dz]}
      s.stair=0}
    /* a run of wall that encloses nothing (a lone tower, a straight line in a design) has steps all round: free */
    const seen=new Uint8Array(N);for(const s of this.st.structs){const i0=s.cz*GW+s.cx;if(s.broken||!E[i0]||seen[i0])continue;const comp=[],q2=[i0];seen[i0]=1;let any=0;
      for(let h=0;h<q2.length;h++){const i=q2[h],o=this.grid[i];if(o){comp.push(o);if(o.hasIn)any=1}const x=i%GW,z=(i/GW)|0;for(const[dx,dz]of D8){const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=GW||nz>=GH)continue;const ni=nz*GW+nx;if(E[ni]&&!seen[ni]){seen[ni]=1;q2.push(ni)}}}
      for(const o of comp){o.free=any?0:1;o.stair=o.free||(o.hasIn&&(o.type==='tower'||(o.sd&&((o.cx+o.cz)%4===0||gate(o.cx,o.cz)))))?1:0}}}
  /* may a unit step from cell a to cell b? Same level: yes. Up/down: only at stairs (to the courtyard side), towers, bridges, rubble */
  canStep(a,b){const E=this.E;if(!E)return true;const ax=a%GW,bx=b%GW;if(ax!==bx&&a-ax!==b-bx){/* diagonal: all four cells on one level, so nobody slips over a wall corner */const c1=(a-ax)+bx,c2=(b-bx)+ax;return E[a]===E[b]&&E[c1]===E[a]&&E[c2]===E[a]}if(E[a]===E[b])return true;const wi=E[a]?a:b,gi=E[a]?b:a,W=this.grid[wi];if(!W||this.rub[gi]||W.bridged)return true;if(!W.stair)return false;return W.free||!!this.inner[gi]}
  sAt(cx,cz){if(cx<0||cz<0||cx>=GW||cz>=GH)return null;return this.grid[cz*GW+cx]}
  rad(s){return s.sz===2?2.1:1.1}
  dS(u,s){return Math.max(0,Math.hypot(s.x-u.x,s.z-u.z)-this.rad(s))}
  /* does a structure stop this side from walking through? own walls/gates/towers are passable (troops stand on them) */
  blocks(s,side){if(!s||s.broken)return false;const T=s.type;if(T==='spikes'||T==='well'||T==='farm')return false;
    if(s.side===side)return!!ST[T].solid;
    if(T==='gate'&&s.open>this.st.t)return false;if(s.bridged&&(T==='wall'||T==='oil'))return false;return true}
  blk(cx,cz,side){return this.tBlock(cx,cz)||this.blocks(this.sAt(cx,cz),side)}
  hqOf(side){return side==='def'?this.keep.filter(s=>!s.broken):this.tent&&!this.tent.broken?[this.tent]:[]}
  front(side){return side==='def'?{x:1,z:-29}:{x:0,z:37}}
  keepHp(){return this.keep.reduce((a,s)=>a+Math.max(0,s.hp),0)}
  keepMax(){return this.keep.reduce((a,s)=>a+s.max,0)}
  tentHp(){return this.tent?Math.max(0,this.tent.hp):0}
  tentMax(){return this.tent?this.tent.max:1}
  /* ----- flow fields (Dijkstra) toward the enemy base. kind 'climb' = ladder troops (walls are cheap) ----- */
  field(side,kind){const key=side+kind;if(this.fields[key])return this.fields[key];const N=GW*GH,dist=new Float64Array(N).fill(1e9),open=[];
    const push=(i,d)=>{if(d<dist[i]){dist[i]=d;open.push([d,i])}};const tgt=this.hqOf(other(side));
    for(const k of tgt)for(const[cx,cz]of this.cellsOf(k.type,k.cx,k.cz))push(cz*GW+cx,0);
    const cost=i=>{const x=i%GW,z=(i/GW)|0,t=this.tAt(x,z);const tc=t===3?1.8:1;const s=this.grid[i];if(!s||s.broken)return tc;if(s.side===side)return ST[s.type].solid?400:tc;if(ST[s.type].hq)return 1;if(s.type==='spikes')return 3;if(s.type==='well'||s.type==='farm')return 1;
      if(s.type==='gate'&&s.open>this.st.t)return 1;if((s.type==='wall'||s.type==='oil')&&s.bridged)return 1.5;
      if(kind==='climb'&&(s.type==='wall'||s.type==='oil'))return 5;return 2+s.hp/25};
    while(open.length){let bi=0;for(let j=1;j<open.length;j++)if(open[j][0]<open[bi][0])bi=j;const[d,i]=open[bi];open[bi]=open[open.length-1];open.pop();if(d>dist[i])continue;
      const x=i%GW,z=(i/GW)|0;const c=cost(i);for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=GW||nz>=GH||this.tBlock(nx,nz))continue;
        if(dx&&dz){const a=this.grid[z*GW+nx],b=this.grid[nz*GW+x];if(this.tBlock(nx,z)||this.tBlock(x,nz)||(a&&!a.broken&&this.blocks(a,side))||(b&&!b.broken&&this.blocks(b,side)))continue}
        const ni=nz*GW+nx;if(!this.blocks(this.grid[ni],side)&&!this.blocks(this.grid[i],side)&&!this.canStep(ni,i))continue;
        push(ni,d+c*(dx&&dz?1.414:1))}}
    return this.fields[key]=dist}
  /* path field to an arbitrary cell for move orders */
  pathTo(side,cx,cz){const key=side+cx+','+cz;if(this.paths[key])return this.paths[key];const N=GW*GH,dist=new Float32Array(N).fill(1e9),q=[cz*GW+cx];dist[q[0]]=0;
    for(let h=0;h<q.length;h++){const i=q[h],x=i%GW,z=(i/GW)|0;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=GW||nz>=GH)continue;const ni=nz*GW+nx;
      if(dist[ni]<1e9)continue;if(dx&&dz&&(this.blk(nx,z,side)||this.blk(x,nz,side)))continue;if(this.tBlock(nx,nz))continue;if(!this.blocks(this.grid[ni],side)&&!this.blocks(this.grid[i],side)&&!this.canStep(ni,i))continue;
      dist[ni]=dist[i]+(dx&&dz?1.414:1)*(this.tAt(nx,nz)===3?1.6:1);if(!this.blocks(this.grid[ni],side))q.push(ni)}}
    if(Object.keys(this.paths).length>80)this.paths={};return this.paths[key]=dist}
  /* ----- building (setup = instant, battle = peasants build it). Returns '' when OK or a reason the game can show. ----- */
  zoneOf(side){return side==='atk'?CS2.BUILD_ATK:CS2.BUILD}
  can(side,c){if(this.st.inf[side])return true;const r=this.st.res[side];return RES.every(k=>(r[k]||0)>=(c[k]||0))}
  pay(side,c){if(this.st.inf[side])return true;if(!this.can(side,c))return false;const r=this.st.res[side];RES.forEach(k=>r[k]-=(c[k]||0));return true}
  refund(side,c,k){const r=this.st.res[side];RES.forEach(q=>r[q]+=Math.round((c[q]||0)*(k==null?1:k)))}
  buildCost(type){return type==='oil'?ST.oil.c:ST[type].c}
  buildOk(side,type,cx,cz,o){o=o||{};const d=ST[type];if(!d)return'?';if(!o.any&&!sideOk(d,side))return'Your side can\'t build that.';if(!o.any&&d.age>this.st.age[side]&&!this.st.inf[side])return`Needs the ${AGES[d.age]} age.`;
    if(!o.any&&type==='wonder'&&this.st.structs.some(s=>s.type==='wonder'&&s.side===side&&!s.broken))return'You already have a Wonder.';
    const B=o.zone===false?{x0:0,x1:GW-1,z0:0,z1:GH-1}:this.zoneOf(side);const cells=this.cellsOf(type,cx,cz);
    if(type==='oil'){const s=this.sAt(cx,cz);if(!s||s.type!=='wall'||s.side!==side)return'Oil cauldrons go ON one of your wall pieces.';return o.free||this.can(side,ST.oil.c)?'':'Not enough resources.'}
    for(const[x,z]of cells){if(x<B.x0||x>B.x1||z<B.z0||z>B.z1)return side==='atk'?'Build inside your camp area (the lower part of the field).':'Build inside the grid around your castle.';
      if(this.tBlock(x,z)||this.tAt(x,z)===5)return'You can\'t build on water, cliffs or bridges.';const s=this.sAt(x,z);if(s)return s.type==='keep'?'That\'s the keep.':'Something is already built there.';
      if(this.st.nodes.some(n=>n.amt>0&&x2cx(n.x)===x&&z2cz(n.z)===z))return'Trees, rocks or ore are in the way.';
      if(this.st.units.some(u=>u.hp>0&&x2cx(u.x)===x&&z2cz(u.z)===z&&!u.down))return'Someone is standing there.'}
    if(type==='spikes'&&this.insideRing(cx,cz))return'Spike pits go OUTSIDE the walls.';
    if((d.solid||(type==='tower'&&!o.any))&&!this.connectedWith(side,cells))return'That would block the way out of your base.';/* a tower is a wall top: you can't walk through it */
    return o.free||this.can(side,this.buildCost(type))?'':'Not enough resources.'}
  /* would a solid building on these cells cut the base off from the field? */
  connectedWith(side,cells){const bad=new Set(cells.map(([x,z])=>z*GW+x)),f=this.front(side),st0=z2cz(f.z)*GW+x2cx(f.x);if(bad.has(st0))return false;
    const goal=side==='def'?26*GW+20:28*GW+20,m=new Uint8Array(GW*GH),q=[st0];m[st0]=1;
    for(let h=0;h<q.length;h++){const i=q[h];if(i===goal)return true;const x=i%GW,z=(i/GW)|0;for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=GW||nz>=GH)continue;const ni=nz*GW+nx;if(m[ni]||bad.has(ni)||this.tBlock(nx,nz))continue;const s=this.grid[ni];if(s&&!s.broken&&s.side===side&&ST[s.type].solid)continue;if(this.E&&this.E[ni])continue;/* Otto: on foot, through a gate, not over the wall tops */m[ni]=1;q.push(ni)}}
    return false}
  insideRing(cx,cz){/* flood from the map edge: cells you can't reach without crossing a wall are inside */const k=cz*GW+cx;if(!this._out){const out=new Uint8Array(GW*GH),q=[];for(let x=0;x<GW;x++)q.push((GH-1)*GW+x,x);for(let z=0;z<GH;z++)q.push(z*GW,z*GW+GW-1);
      q.forEach(i=>out[i]=1);for(let h=0;h<q.length;h++){const i=q[h],x=i%GW,z=(i/GW)|0;[[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dz])=>{const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=GW||nz>=GH)return;const ni=nz*GW+nx;if(out[ni])return;const s=this.grid[ni];if(s&&!s.broken&&['wall','tower','gate','oil','keep'].includes(s.type))return;out[ni]=1;q.push(ni)})}this._out=out}
    return!this._out[k]}
  /* o: {instant (setup/sandbox), free, any (designer/sandbox: either side may build anything), zone:false} */
  build(side,type,cx,cz,o){o=o||{};const why=this.buildOk(side,type,cx,cz,o);if(why)return why;const c=this.buildCost(type);if(!o.free)this.pay(side,c);
    if(type==='oil'){const w=this.sAt(cx,cz);w.type='oil';w.paid=(w.paid||0)+(o.free?0:val(c));w.oilPaid=o.free?null:c;w.bp=o.instant?1:Math.min(w.bp,.3)}
    else{const s=this.addStruct(type,cx,cz,{side,bp:o.instant?1:.02,paid:o.free?0:val(c)});s.cost=o.free?null:c;if(!o.instant){const bl=(o.builders||[]).filter(id=>{const u=this.st.units.find(v=>v.id===id);return u&&u.side===side&&this.alive(u)&&this.isW(u)});if(bl.length)this.order(bl,{k:'build',id:s.id});else this.assignBuilders(s,2);this.say(`${ST[type].e} ${ST[type].n} placed. Peasants are on their way to build it.`,side)}}
    this.st.rev=(this.st.rev||0)+1;this.reindex();this._out=null;return''}
  assignBuilders(s,n){const busy=u=>u.order.k==='idle'?0:u.order.k==='gather'&&!u.byHand?1:2;/* idle peasants first, then auto-gatherers, hand-ordered ones last */
    const ws=this.st.units.filter(u=>u.side===s.side&&this.alive(u)&&U[u.type]&&U[u.type].tags.includes('worker')&&!['build','repair','drop','move'].includes(u.order.k)).sort((a,b)=>busy(a)-busy(b)||D(a,s)-D(b,s)).slice(0,n);
    ws.forEach(u=>u.order={k:'build',id:s.id,then:u.order.k==='gather'?u.order:{k:'idle'}})}
  /* setup / designer: remove something you placed (full refund of what you paid) */
  sell(side,cx,cz){const u=this.st.units.find(u=>u.side===side&&!u.hero&&!u.king&&u.hp>0&&x2cx(u.x)===cx&&z2cz(u.z)===cz&&u.type!=='worker');if(u){this.st.units=this.st.units.filter(v=>v!==u);if(u.cost)this.refund(side,u.cost);return'unit'}
    const s=this.sAt(cx,cz);if(!s||s.side!==side||ST[s.type].hq||s.type==='well')return'';
    if(s.type==='oil'){if(s.oilPaid)this.refund(side,s.oilPaid);s.type='wall';s.oilPaid=null;s.paid=0}
    else{if(s.cost)this.refund(side,s.cost);this.st.structs=this.st.structs.filter(x=>x!==s)}
    this.st.rev=(this.st.rev||0)+1;this.reindex();this._out=null;return'struct'}
  /* defender setup: place a troop on a wall, tower or inside the castle */
  placeUnit(type,cx,cz,o){o=o||{};const B=CS2.BUILD,d=U[type];if(!d||!sideOk(d,'def'))return'?';if(cx<B.x0||cx>B.x1||cz<B.z0||cz>B.z1)return'Place troops inside the grid.';const s=this.sAt(cx,cz);
    if(s&&!['wall','tower','oil'].includes(s.type))return'Troops stand on walls, towers or open ground.';if(!s&&!this.insideRing(cx,cz))return'Put troops inside the castle or on the walls.';
    if(this.st.units.some(u=>u.hp>0&&x2cx(u.x)===cx&&z2cz(u.z)===cz))return'Someone is already there.';if(d.age>this.st.age.def&&!this.st.inf.def)return`Needs the ${AGES[d.age]} age.`;if(!o.free&&!this.pay('def',d.c))return'Not enough resources.';
    this.spawn(type,'def',cx2x(cx),cz2z(cz),{order:{k:'hold'},cost:o.free?null:d.c});return''}
  /* find a free spot for a building near where it makes sense (used for starting bases and the AI) */
  /* Otto: defender buildings go INSIDE the ring. Only spike pits, barricades and the resource camps (lumber/mining, outworks by the forest
     and quarry) may stand outside. loose = old anywhere-in-zone rule (fallback for a starting base that cannot fit, or an open design). */
  findSpot(side,type,near,loose){const d=ST[type],f=this.front(side);let p=near;const inOnly=side==='def'&&!loose&&!OUTWORK[type]&&this.nIn>8;
    if(!p){const A=nodeAnchors(this.st.cs)[side];const nd=k=>{const a=A.find(a=>a[0]===k);return a?{x:a[1]*.8,z:a[2]}:null};
      p=type==='lumber'?nd('w'):type==='mining'?nd('g')||nd('s'):type==='farm'?{x:f.x+(side==='def'?R(-8,8):R(-14,14)),z:f.z+(side==='def'?R(-4,2):R(2,6))}:{x:f.x+R(-10,10),z:f.z+(side==='def'?R(-2,4):R(-1,5))}}
    const c0=x2cx(p.x),z0=z2cz(p.z);for(let r=0;r<14;r++){const ring=[];for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++)if(Math.max(Math.abs(dx),Math.abs(dz))===r)ring.push([c0+dx,z0+dz]);
      ring.sort(()=>Math.random()-.5);for(const[cx,cz]of ring){if(this.buildOk(side,type,cx,cz,{free:true,any:true}))continue;
        /* keep a lane free around big buildings so peasants and troops never get boxed in */
        if(d.sz===2&&this.cellsOf(type,cx-1,cz-1).concat(this.cellsOf(type,cx+1,cz+1)).some(([x,z])=>{const s=this.sAt(x,z);return s&&ST[s.type].solid}))continue;
        if(inOnly&&this.cellsOf(type,cx,cz).some(([x,z])=>!this.inner[z*GW+x]))continue;
        if(type==='tower'&&([[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]].some(([dx,dz])=>{const o=this.sAt(cx+dx,cz+dz);return o&&(o.type==='gate'||ST[o.type].solid&&!ST[o.type].hq)})||!this.connectedWith(side,[[cx,cz]])))continue;/* never behind a gate or boxing in a building */
        if(side==='def'&&cz>=6&&cz<=9&&cx>=17&&cx<=23)continue;const fc=[x2cx(f.x),z2cz(f.z)];if(this.cellsOf(type,cx,cz).some(([x,z])=>Math.abs(x-fc[0])<=(inOnly?2:3)&&Math.abs(z-fc[1])<=(inOnly?1:2)))continue;return[cx,cz]}}return null}
  /* ----- units ----- */
  spawn(type,side,x,z,o){const d=U[type]||H[type];if(!d)return null;const hero=!!H[type];
    const hpM=1+this.upg(side,'armor')+(hero?this.upg(side,'hero'):0);
    const u={id:this.id(),type,side,x,z,hp:Math.round(d.hp*hpM),max:Math.round(d.hp*hpM),cd:R(0,.8),hero,order:{k:side==='def'?'hold':'rally'},form:'line',buff:null,stun:0,elev:0,state:type==='dig'?'surface':'ok',ab:hero?[0,0]:null,down:0,face:side==='atk'?Math.PI:0,carry:null};
    Object.assign(u,o||{});this.st.units.push(u);return u}
  get units(){return this.st.units}
  alive(u){return u&&u.hp>0&&!u.down}
  def(u){return U[u.type]||H[u.type]}
  isW(u){const d=U[u.type];return!!(d&&d.tags.includes('worker'))}
  army(side){return this.st.units.filter(u=>u.side===side&&this.alive(u)&&!u.hero&&!u.king&&U[u.type]&&!U[u.type].tags.includes('worker')&&!U[u.type].tags.includes('healer'))}
  count(side){return this.st.units.filter(u=>u.side===side&&u.hp>0).length}
  /* a free open spot next to a point (for troops leaving a building) */
  openNear(x,z,side){const c0=x2cx(x),z0=z2cz(z);for(let r=0;r<6;r++)for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){const cx=c0+dx,cz=z0+dz;if(cx<0||cz<0||cx>=GW||cz>=GH)continue;if(!this.blk(cx,cz,side))return{x:cx2x(cx)+R(-.4,.4),z:cz2z(cz)+R(-.4,.4)}}return{x,z}}
  /* instant purchase (setup phase, events, power moments): appears at the base and walks to the rally flag */
  buy(side,type,free){const d=U[type];if(!d||!sideOk(d,side))return null;if(!free&&!this.pay(side,d.c))return null;const f=this.front(side),p=this.openNear(f.x+R(-4,4),f.z+(side==='atk'?R(-2,1):R(-1,2)),side);const u=this.spawn(type,side,p.x,p.z,{cost:free?null:d.c});
    this.toRally(u);this.emit({k:'spawn',id:u.id});return u}
  toRally(u){if(this.isW(u)){u.order={k:'idle'};return}const rl=this.st.rally[u.side];u.order={k:'move',x:rl.x+R(-3,3),z:rl.z+R(-2,2),then:u.side==='def'?'hold':'idle'}}
  /* sandbox: drop any unit anywhere for either side */
  spawnAt(side,type,x,z){const p=this.openNear(x,z,side);const u=this.spawn(type,side,p.x,p.z,{order:{k:U[type]&&this.isW({type})?'idle':'hold'}});if(u)this.emit({k:'spawn',id:u.id});return u}
  /* train at a building: unit key, 'age' (at the keep / tent), 'tech:m|r|a' (blacksmith). Returns '' or a reason */
  train(side,sid,key){const st=this.st,s=st.structs.find(x=>x.id===sid);if(!s||s.side!==side||s.broken)return'?';if(s.bp<1)return'Still being built.';if(s.q.length>=5)return'The queue is full (5).';
    const hq=!!ST[s.type].hq,inQ=k=>st.structs.some(x=>x.side===side&&x.q.includes(k));
    if(key==='age'){if(!hq)return'?';const a=st.age[side]+1;if(a>3)return'Already in the last age.';if(inQ('age'))return'Already advancing.';if(!this.pay(side,AGE_C[a]))return'Not enough resources.';s.q.push('age');return''}
    if(key.startsWith('tech:')){const k=key.slice(5),lv=st.tech[side][k]+s.q.filter(q=>q===key).length;if(s.type!=='smith')return'?';if(lv>=2)return'Fully researched.';if(lv===1&&st.age[side]<3)return'Level 2 needs the Fortress age.';if(inQ(key))return'Already researching.';if(!this.pay(side,TECH_C[lv]))return'Not enough resources.';s.q.push(key);return''}
    const d=U[key];if(!d||!sideOk(d,side))return'?';const at=hq?'hq':s.type;if(d.at!==at)return'Trained somewhere else.';if(d.age>st.age[side]&&!st.inf[side])return`Needs the ${AGES[d.age]} age.`;
    if(this.count(side)+st.structs.filter(x=>x.side===side).reduce((a,x)=>a+x.q.filter(q=>U[q]).length,0)>=CAP)return`Army limit reached (${CAP}).`;
    if(!this.pay(side,d.c))return'Not enough resources.';s.q.push(key);return''}
  cancel(side,sid){const s=this.st.structs.find(x=>x.id===sid);if(!s||s.side!==side||!s.q.length)return;const k=s.q.pop();if(s.q.length===0)s.tq=0;
    if(U[k])this.refund(side,U[k].c);else if(k==='age')this.refund(side,AGE_C[this.st.age[side]+1]);else if(k.startsWith('tech:'))this.refund(side,TECH_C[this.st.tech[side][k.slice(5)]])}
  /* market: 100 of a resource <-> gold */
  trade(side,k,buy){const st=this.st,r=st.res[side];if(!st.structs.some(s=>s.type==='market'&&s.side===side&&!s.broken&&s.bp>=1))return'Build a Market first.';if(k==='g')return'?';
    if(buy){if(r.g<120)return'Not enough gold (120).';r.g-=120;r[k]+=100}else{if(r[k]<100)return`Not enough ${RN[k].toLowerCase()} (100).`;r[k]-=100;r.g+=60}this.emit({k:'trade',side});return''}
  /* ----- orders from the player (or AI) -----
     cmd: {k:'move',x,z} | {k:'attack',id} (unit or structure) | {k:'advance'} | {k:'hold'} | {k:'form',f} | {k:'push',id(ladder)}
          {k:'gather',id(node or farm)} | {k:'build',id} | {k:'repair',id} */
  order(ids,cmd){const us=ids.map(i=>this.st.units.find(u=>u.id===i)).filter(u=>u&&u.hp>0);if(!us.length)return;
    if(cmd.k==='form'){us.forEach(u=>u.form=cmd.f);return}
    us.forEach(u=>{u.idleT=0;u.byHand=this.st.ctrl[u.side]!=='ai'?1:0});/* Otto: a player's order sticks until it is done; auto-work waits */
    const job=u=>u.order.k==='gather'?u.order:u.lastG||{k:'idle'};
    if(cmd.k==='gather'||cmd.k==='build'||cmd.k==='repair'){const n=this.st.nodes.find(x=>x.id===cmd.id),s=this.st.structs.find(x=>x.id===cmd.id);
      us.filter(u=>this.isW(u)).forEach(u=>{u.tgt=null;if(cmd.k==='gather'){u.order=s?{k:'gather',id:s.id,farm:1}:n?{k:'gather',id:n.id,r:n.k}:{k:'idle'};if(u.carry&&n&&u.carry.k!==n.k&&u.carry.n<1)u.carry=null}else u.order={k:cmd.k,id:cmd.id,then:job(u)}});return}
    if(cmd.k==='drop'){const s=this.st.structs.find(x=>x.id===cmd.id);if(!s)return;us.filter(u=>this.isW(u)).forEach(u=>{u.tgt=null;if(u.carry&&u.carry.n>=1)u.order={k:'drop',id:s.id,then:job(u)};else{const p=this.openNear(s.x,s.z+(u.z>s.z?1:-1)*(this.rad(s)+1),u.side);u.order={k:'move',x:p.x,z:p.z,then:'hold'}}});return}
    if(cmd.k==='move'){/* never aim a move into a wall or building: stop next to it instead */const c=[x2cx(cmd.x),z2cz(cmd.z)],side=us[0].side;if(this.blk(c[0],c[1],side)){const p=this.openNear(cmd.x,cmd.z,side);cmd={k:'move',x:p.x,z:p.z}}}
    if(cmd.k==='move'){/* spread into a formation around the target */const n=us.length,f=us[0].form,gap=f==='loose'?3.2:f==='wedge'?1.6:2.2,cols=f==='line'?Math.max(4,Math.ceil(n/2)):Math.ceil(Math.sqrt(n));
      const cx=us.reduce((a,u)=>a+u.x,0)/n,cz=us.reduce((a,u)=>a+u.z,0)/n,ang=Math.atan2(cmd.x-cx,cmd.z-cz);
      us.forEach((u,i)=>{let ox,oz;if(f==='wedge'){const row=Math.floor((Math.sqrt(8*i+1)-1)/2),k=i-row*(row+1)/2;ox=(k-row/2)*gap;oz=-row*gap}else{const row=Math.floor(i/cols),inRow=Math.min(cols,n-row*cols);ox=((i%cols)-(inRow-1)/2)*gap;oz=-row*gap}
        const rx=ox*Math.cos(ang)+oz*Math.sin(ang),rz=-ox*Math.sin(ang)+oz*Math.cos(ang);u.order={k:'move',x:cmd.x+rx,z:cmd.z+rz,then:this.isW(u)?(this.st.ctrl[u.side]==='ai'?'idle':'hold'):u.side==='def'?'hold':'idle'};u.tgt=null});return}
    us.forEach(u=>{u.tgt=null;if(cmd.k==='attack')u.order={k:'attack',id:cmd.id};else if(cmd.k==='advance')u.order={k:U[u.type]&&U[u.type].tags.includes('healer')?'follow':'advance'};else if(cmd.k==='hold')u.order={k:'hold'};else if(cmd.k==='push')u.order={k:'push',id:cmd.id}})}
  find(id){return this.st.units.find(u=>u.id===id)||this.st.structs.find(s=>s.id===id)||this.st.ladders.find(l=>l.id===id)||(this.st.boss&&this.st.boss.id===id?this.st.boss:null)}
  /* ----- hero abilities ----- */
  abilityReady(u,i){return u&&u.hero&&!u.down&&u.ab[i]<=this.st.t}
  ability(id,i,x,z){const u=this.st.units.find(v=>v.id===id);if(!u||!this.abilityReady(u,i))return false;const A=H[u.type].ab[i],t=this.st.t,cdm=1-.5*this.upg(u.side,'hero');
    const foes=this.st.units.filter(v=>v.side!==u.side&&this.alive(v)),pals=this.st.units.filter(v=>v.side===u.side&&this.alive(v));
    if(x==null){x=u.x;z=u.z}const bf=(v,o)=>{v.buff=Object.assign({},v.buff&&Object.fromEntries(Object.entries(v.buff).filter(([k,w])=>w>t)),o)};
    switch(A[0]){
      case'warcry':pals.filter(v=>D(v,u)<10).forEach(v=>bf(v,{dmg:t+8,spd:t+8}));this.say('📯 War Cry! Attackers fight harder.',u.side);break;
      case'rally':pals.filter(v=>D(v,u)<10).forEach(v=>{v.hp=Math.min(v.max,v.hp+v.max*.35);bf(v,{dmg:t+8})});this.say('📣 Rally! Defenders healed and fired up.',u.side);break;
      case'charge':{if(this.E&&this.E[z2cz(u.z)*GW+x2cx(u.x)]){this.say('🐎 Come down off the wall first to charge.',u.side);return false}const dd=Math.hypot(x-u.x,z-u.z);if(dd>16){const k=16/dd;x=u.x+(x-u.x)*k;z=u.z+(z-u.z)*k}if(this.tBlock(x2cx(x),z2cz(z)))break;u.x=x;u.z=z;foes.filter(v=>D(v,u)<3.5&&v.state!=='tunnel').forEach(v=>{this.hurt(v,25,u);v.stun=t+2});u.order={k:'hold'};break}
      case'blast':this.st.zones.push({k:'blast',x,z,t:t+3,side:u.side,r:3.5});this.say('💥 Charge planted! 3...',u.side);break;
      case'smoke':this.st.zones.push({k:'smoke',x,z,t:t+8,side:u.side,r:6});break;
      case'repair':this.st.structs.forEach(s=>{if(s.side!==u.side||ST[s.type].hq||s.type==='spikes'||s.type==='well')return;if(Math.hypot(s.x-x,s.z-z)<7){if(s.broken){s.broken=0;s.hp=s.max*.3;this.dirty=1;this.st.rev=(this.st.rev||0)+1}else s.hp=Math.min(s.max,s.hp+s.max*.4);s.fire=0}});this.say('🧱 Walls patched!',u.side);break;
      case'firepot':this.st.proj.push({k:'pot',x0:u.x,z0:u.z,x1:x,z1:z,t0:t,dur:1,arc:6,side:u.side,dmg:40});break;
      case'barrage':for(let k=0;k<6;k++){const px=x+R(-3,3),pz=z+R(-3,3);this.st.proj.push({k:'rock',x0:u.x+R(-2,2),z0:u.z+(u.side==='atk'?8:-8),x1:px,z1:pz,t0:t+k*.25,dur:2,arc:20,side:u.side,dmg:60*(1+this.upg(u.side,'siege')),y0:4})}this.say('☄️ Barrage incoming!',u.side);break;
      case'siegecraft':pals.filter(v=>D(v,u)<12&&SIEGE[v.type]).forEach(v=>{v.hp=Math.min(v.max,v.hp+v.max*.3);bf(v,{dmg:t+10,siege:t+10})});this.say('🔧 Siege crews hard at work!',u.side);break;
      case'volley':this.st.zones.push({k:'volley',x,z,t:t+1,side:u.side,r:4.5});for(let k=0;k<12;k++)this.st.proj.push({k:'arrow',x0:u.x+R(-1,1),z0:u.z+R(-1,1),y0:1.6,x1:x+R(-4,4),z1:z+R(-4,4),t0:t+k*.05,dur:.9,arc:8,side:u.side,dmg:0,tid:null});break;
      case'camo':pals.filter(v=>D(v,u)<9&&(v===u||(U[v.type]&&U[v.type].tags.includes('ranged')))).forEach(v=>bf(v,{camo:t+8}));this.say('🌿 The rangers vanish into cover.',u.side);break;
      case'shieldwall':pals.filter(v=>D(v,u)<10).forEach(v=>bf(v,{def:t+8}));this.say('🛡️ Shield wall! Hold the line.',u.side);break;
      case'inspire':pals.filter(v=>D(v,u)<10).forEach(v=>bf(v,{rate:t+8,spd:t+8}));this.say('🎺 Inspired! Faster blows.',u.side);break;
      case'massheal':pals.filter(v=>D(v,u)<12).forEach(v=>v.hp=Math.min(v.max,v.hp+v.max*.5));this.say('💚 Everyone nearby is patched up.',u.side);break;
      case'bless':this.st.structs.forEach(s=>{if(s.side===u.side&&!s.broken&&Math.hypot(s.x-x,s.z-z)<7)s.bless=t+12});this.say('🔰 The walls are blessed: 70% less damage for 12 s.',u.side);break;
    }
    u.ab[i]=t+A[2]*cdm;this.emit({k:'ability',id:u.id,a:A[0],x,z});return true}
  /* ----- damage ----- */
  hurt(v,n,src){if(!v||v.hp<=0)return;if(v.down)return;const t=this.st.t;n*=1-.1*((this.st.tech[v.side]||{}).a||0);if(v.buff&&v.buff.def>t)n*=.5;v.hp-=n;this.emit({k:'hit',id:v.id,x:v.x,z:v.z,n:Math.round(n)});
    if(v.hp<=0){if(v.hero){v.down=t+30;v.hp=0;this.say(`${H[v.type].e} ${H[v.type].n} is down! Back in 30 s.`,v.side);this.emit({k:'herodown',id:v.id,side:v.side});return}
      this.st.stats.kills[other(v.side)]++;this.st.stats.lost[v.side]++;if(this.st.relic&&this.st.relic.c===v.id){this.st.relic.c=null;this.say('👑 The Crown Relic is dropped!')}
      if(v.king){this.say(`🤴 The ${v.side==='atk'?'attackers\'':'defenders\''} King has fallen!`)}this.emit({k:'die',id:v.id,x:v.x,z:v.z})}}
  hurtS(s,n){if(!s||s.broken||s.type==='spikes'||s.type==='well')return;if(s.bless>this.st.t)n*=.3;s.hp-=n;this.emit({k:'hitS',id:s.id,n:Math.round(n)});
    if(s.hp<=0){s.hp=0;s.broken=1;s.q=[];this.dirty=1;this.st.rev=(this.st.rev||0)+1;s.ladder=0;this.st.ladders=this.st.ladders.filter(l=>l.sid!==s.id);
      this.emit({k:'boom',x:s.x,z:s.z,big:1,sid:s.id});const nm={wall:'🧱 A wall is breached!',gate:'🚪 The GATE is down!',tower:'🏯 A tower collapses!',oil:'🫕 An oil cauldron falls!',bar:'🪵 Barricade smashed.',keep:'🏰 The keep is falling!',tent:'⛺ The Command Tent is burning down!',wonder:'🏛️ A Wonder has fallen!'}[s.type];
      this.say(nm||`${ST[s.type].e} The ${s.side==='atk'?'attackers\'':'defenders\''} ${ST[s.type].n.toLowerCase()} is destroyed!`)}}
  /* ===================== STEP ===================== */
  step(dt){const st=this.st;if(st.over||st.paused)return;
    if(this.dirty)this.reindex();
    st.t+=dt;const t=st.t;
    const rangeM=(st.weather==='fog'?.6:st.weather==='rain'?.85:1);
    /* hero revive */st.units.forEach(u=>{if(u.down&&t>=u.down){u.down=0;u.hp=u.max*.6;const f=this.front(u.side);u.x=f.x+R(-3,3);u.z=f.z;u.order={k:u.side==='def'?'hold':'idle'};this.say(`${H[u.type].e} ${H[u.type].n} is back!`,u.side)}});
    /* zones (blast, smoke, volley) */st.zones=st.zones.filter(zn=>{if(zn.k==='blast'&&t>=zn.t){this.emit({k:'boom',x:zn.x,z:zn.z,big:1});const m=1+this.upg(zn.side,'siege');
        st.structs.forEach(s=>{if(!s.broken&&!ST[s.type].hq&&s.side!==zn.side&&Math.hypot(s.x-zn.x,s.z-zn.z)<zn.r+(s.sz===2?1:0))this.hurtS(s,160*m)});st.units.forEach(v=>{if(v.side!==zn.side&&this.alive(v)&&D(v,zn)<zn.r)this.hurt(v,20)});return false}
      if(zn.k==='volley'&&t>=zn.t){st.units.forEach(v=>{if(v.side!==zn.side&&this.alive(v)&&v.state!=='tunnel'&&D(v,zn)<zn.r)this.hurt(v,26*(v.elev?.75:1))});return false}
      return zn.k==='smoke'?t<zn.t:true});
    const inSmoke=u=>st.zones.some(zn=>zn.k==='smoke'&&D(u,zn)<zn.r);
    /* fire on wooden things */st.structs.forEach(s=>{if(s.fire>t&&!s.broken){if(st.weather==='rain')s.fire=0;else this.hurtS(s,4*dt)}});
    st.units.forEach(u=>{if(u.fire>t&&this.alive(u)){if(st.weather==='rain')u.fire=0;else this.hurt(u,5*dt)}});
    /* bell + AI */this.ai(dt);
    /* production queues, ages, techs */this.prod(dt);
    /* ---- units ---- */
    /* fallen troops (not heroes) are cleared away after their fall animation */st.units=st.units.filter(u=>{if(u.hero||u.hp>0)return true;if(u.diedAt==null)u.diedAt=t;return t-u.diedAt<4});
    const live=st.units.filter(u=>this.alive(u));
    for(const u of live){const d=this.def(u);if(u.stun>t)continue;u.cd-=dt;u.tid=null;
      const cx=x2cx(u.x),cz=z2cz(u.z),here=this.sAt(cx,cz);u.elev=here&&!here.broken&&(['wall','tower','oil'].includes(here.type))&&!(this.isW(u)&&here.side!==u.side)?1:0;
      const bufS=u.buff&&u.buff.spd>t?1.3:1;
      const spd=d.spd*bufS*(u.form==='wedge'?1.1:u.form==='loose'?.95:1)*(u.slow>t?.5:1)*(this.tAt(cx,cz)===3?.6:1);
      const ranged=d.tags.includes('ranged')||d.tags.includes('splash');let rng=d.rng*(ranged?(u.elev?1.3:1)*(u.form==='line'?1.1:1)*rangeM:1);if(here&&here.type==='tower'&&ranged)rng*=1.15;
      /* climbing a ladder */
      if(u.state==='climb'){const L=st.ladders.find(l=>l.id===u.lad);if(!L){u.state='ok';this.hurt(u,14);u.stun=t+1.5;continue}
        if(t>=u.climbT){u.state='ok';const s=this.find(L.sid);if(s){u.x=s.x+R(-.4,.4);u.z=s.z+R(-.3,.3)}
          /* Otto: over the top. Stop re-climbing the same wall; the AI heads for the courtyard stairs, a player's squad waits for orders */
          if(u.order.k==='attack'&&u.order.id===L.sid)u.order={k:st.ctrl[u.side]==='ai'||u.order.auto?'advance':'idle'}}continue}
      /* tunneling */
      if(u.state==='tunnel'){const tg=u.tun;const dx=tg.x-u.x,dz=tg.z-u.z,dd=Math.hypot(dx,dz);if(dd<.6){u.state='ok';this.emit({k:'boom',x:u.x,z:u.z});this.say('⛏️ Diggers burst up in the courtyard!');u.order={k:'advance'}}else{u.x+=dx/dd*spd*dt;u.z+=dz/dd*spd*dt}continue}
      if(u.type==='dig'&&u.state==='surface'&&u.side==='atk'&&(u.order.k==='advance'||u.order.k==='attack')){if(u.z<cz2z(st.cs.ring[3])+7){u.state='tunnel';u.tun={x:R(-6,6),z:-24+R(-2,2)};this.emit({k:'dig',id:u.id});continue}}
      /* peasants, engineers, healers have their own jobs */
      if(this.isW(u)&&this.workerStep(u,d,spd,dt))continue;
      if(d.tags.includes('healer')){this.healStep(u,d,spd,dt,live);continue}
      /* pick a target */
      let tg=null;const foes=live.filter(v=>v.side!==u.side&&v.hp>0&&!v.down&&!(v.buff&&v.buff.camo>t));
      if(u.order.k==='attack'&&u.order.raid){const o=this.find(u.order.id);if(!o||o.hp<=0||o.broken||o.down){/* Frankie: raiders pick off the next peasant nearby, then go home */
        const nx=(u.order.raid<4)&&live.filter(v=>v.side!==u.side&&this.isW(v)&&D(v,u)<14).sort((a,b)=>D(a,u)-D(b,u))[0];
        if(nx)u.order={k:'attack',id:nx.id,auto:1,raid:u.order.raid+1};else if(u.side==='def'){const f=this.front('def');u.order={k:'move',x:f.x+R(-4,4),z:f.z+R(-1,2),then:'hold'}}else u.order={k:'advance'}}}
      if(u.order.k==='attack'){const o=this.find(u.order.id);if(!o||o.hp<=0||o.broken||o.down){u.order={k:u.side==='def'&&!u.order.auto?'hold':(u.order.auto||st.ctrl[u.side]==='ai')?'advance':'idle'}}else tg=o}
      if(!tg&&u.order.k!=='move'&&!NOACQ[u.type]){let best=null,bd=1e9;const aggro=ranged?rng:(u.order.k==='hold'?(u.side==='def'?7:3):5);
        for(const v of foes){if(v.state==='tunnel'&&(ranged||u.side!=='def'))continue;if(v.state==='climb'&&!ranged&&u.type!=='pusher')continue;
          if(!ranged&&!u.hero&&v.elev!==u.elev&&v.state!=='climb')continue;const dd=D(u,v);if(dd<aggro&&dd<bd&&(ranged||this.clear(u,v))){bd=dd;best=v}}
        if(!best&&st.boss&&d.tags.includes('ranged')&&D(u,st.boss)<rng*1.2)best=st.boss;tg=best}
      /* pushers: shove ladders */
      if(u.type==='pusher'&&u.cd<=0){const L=st.ladders.find(l=>D(u,l)<4.2&&(u.order.k!=='push'||l.id===u.order.id))||(u.order.k==='push'?st.ladders.find(l=>l.id===u.order.id):null);
        if(L&&D(u,L)<4.2){u.cd=3.5;this.pushLadder(L);continue}if(L&&u.order.k==='push'){this.walk(u,L.x,L.z-1.2,spd,dt,true);continue}}
      if(tg)u.tid=tg.id||null;/* Otto: what this unit is fighting, for the view's target lines */
      if(tg){const isS=!!tg.type&&!!ST[tg.type]&&tg.cx!=null,dd=isS?this.dS(u,tg):D(u,tg);
        const reach=isS?(LOB[u.type]||u.type==='mangonel'?d.rng:Math.max(d.rng,1.7)):rng;
        if(dd<=reach&&!(d.min&&dd<d.min)){u.face=Math.atan2(tg.x-u.x,tg.z-u.z);if(isS&&u.side==='atk'&&(u.type==='inf'||u.type==='tower')&&(tg.type==='wall'||tg.type==='oil')){this.act(u,tg);continue}
          if(u.cd<=0){u.cd=d.rate/(u.buff&&u.buff.rate>t?1.5:1);this.strike(u,tg,isS,inSmoke)}continue}
        if(u.order.k==='hold'&&!isS&&tg!==st.boss){if(!ranged&&u.side==='def'&&!u.elev&&dd<7){this.walk(u,tg.x,tg.z,spd,dt);continue}if(ranged||u.elev)continue}
        if(tg===st.boss)continue;
        if(isS){this.walkTo(u,tg,spd,dt);continue}
        this.walk(u,tg.x,tg.z,spd,dt);continue}
      /* orders */
      const o=u.order;
      if(o.k==='move'){const dd=Math.hypot(o.x-u.x,o.z-u.z);if(dd<.7){u.order={k:o.then||(u.side==='def'?'hold':'idle')}}else this.walkPath(u,o.x,o.z,spd,dt);continue}
      if(o.k==='rally'){const rl=st.rally[u.side];if(Math.hypot(rl.x-u.x,rl.z-u.z)<3)u.order={k:u.side==='def'?'hold':'idle'};else this.walkPath(u,rl.x,rl.z,spd,dt);continue}
      if(o.k==='advance'){this.advance(u,spd,dt);continue}
      /* catapults/trebuchets with no order fire at the nearest enemy structure in range */
      if(LOB[u.type]&&u.cd<=0){let best=null,bd=1e9;for(const s of st.structs){if(s.broken||s.side===u.side||s.type==='spikes'||s.type==='well')continue;const dd=this.dS(u,s);if(dd<d.rng&&dd<bd&&!(d.min&&dd<d.min)){bd=dd;best=s}}if(best){u.cd=d.rate;u.face=Math.atan2(best.x-u.x,best.z-u.z);this.strike(u,best,true,inSmoke)}}
    }
    /* separation so troops don't stack */
    for(let i=0;i<live.length;i++){const a=live[i];if(a.state!=='ok')continue;for(let j=i+1;j<live.length;j++){const b=live[j];if(b.state!=='ok')continue;const dx=b.x-a.x,dz=b.z-a.z,dd=dx*dx+dz*dz,r=(SIEGE[a.type]||SIEGE[b.type])?2.4:1.1;
      if(dd<r*r&&dd>1e-4){const k=(r-Math.sqrt(dd))/2/Math.sqrt(dd)*(this.isW(a)&&this.isW(b)?.3:1);this.nudge(a,-dx*k,-dz*k);this.nudge(b,dx*k,dz*k)}}}
    /* towers + oil + spikes */
    for(const s of st.structs){if(s.broken||s.bp<1)continue;s.cd-=dt;
      if(s.type==='tower'&&s.cd<=0){const f=live.find(v=>v.side!==s.side&&v.state!=='tunnel'&&!(v.buff&&v.buff.camo>t)&&Math.hypot(v.x-s.x,v.z-s.z)<16*rangeM);if(f){s.cd=1.8;this.shoot(s,f,5*(1+this.upg(s.side,'fletch'))*(1+.15*st.tech[s.side].r),'arrow')}}
      if(s.type==='oil'&&s.cd<=0){const dir=s.cz>=12?1:-1,below=live.filter(v=>v.side!==s.side&&v.state!=='tunnel'&&!v.elev&&Math.hypot(v.x-s.x,v.z-(s.z+2*dir))<3.2);if(below.length){s.cd=11;this.emit({k:'oil',x:s.x,z:s.z+2*dir,sid:s.id});
        below.forEach(v=>{const sg=SIEGE[v.type];this.hurt(v,(sg?95:32)*(st.weather==='rain'?.5:1)*(v.form==='loose'?.6:1));if(v.state==='climb')v.lad=null})}}
      if(s.type==='spikes'&&s.uses>0){const v=live.find(v=>v.side!==s.side&&v.state==='ok'&&Math.hypot(v.x-s.x,v.z-s.z)<1.3&&!(v.spk===s.id));if(v){v.spk=s.id;s.uses--;this.hurt(v,22);v.slow=t+3;this.emit({k:'spike',x:s.x,z:s.z});if(s.uses<=0)s.broken=1}}}
    /* projectiles */
    st.proj=st.proj.filter(p=>{if(t<p.t0+p.dur)return true;this.land(p);return false});
    /* boss */if(st.boss)this.bossStep(dt);
    /* ladders fall if the wall is gone */st.ladders=st.ladders.filter(l=>{const s=this.find(l.sid);return s&&!s.broken});
    /* events (Vera) */if(st.events)this.events(dt);
    /* relic + wonder clocks */this.relicStep(dt);
    this.checkOver(live)}
  checkOver(live){const st=this.st,t=st.t;if(st.over)return;const end=(w,why)=>{st.over=w;this.emit({k:'over',w,why})};
    if(this.keepHp()<=0)return end('atk','keep');
    if(this.tent&&this.tent.broken)return end('def','tent');
    if(st.win==='regicide'){for(const s of['atk','def']){const k=st.units.find(u=>u.king&&u.side===s);if(!k||k.hp<=0)return end(other(s),'king')}}
    if(st.win==='wonder'){for(const s of st.structs){if(s.type==='wonder'&&!s.broken&&s.bp>=1){if(!s.wt)s.wt=t;if(t-s.wt>=HOLD)return end(s.side,'wonder')}}}
    if(st.win==='relic'&&st.relic&&st.relic.side&&t-st.relic.since>=HOLD)return end(st.relic.side,'relic');
    /* an attacker with no troops, no peasants and no way to pay for more is beaten */
    /* Game Shelf (Dec 2026): a siege always ends. Two computer armies could grind on forever, so a computer attacker that
       has not taken the keep after 40 minutes runs out of supplies and marches home: the defenders win (warned a minute ahead) */
    if(t>=SIEGE_MAX&&st.ctrl.atk==='ai'&&st.aiMode.atk!=='off'&&!st.inf.atk)return end('def','retreat');
    /* healers can't fight, so heroes and healers alone are no army (Game Shelf, Dec 2026: that left battles stuck) */
    if(t>20&&!st.inf.atk){const any=live.some(u=>u.side==='atk'&&!u.hero&&!u.king&&!(U[u.type]&&U[u.type].tags.includes('healer')));if(!any&&!st.queue.some(q=>q.side==='atk')&&!this.can('atk',U.worker.c)&&!st.structs.some(s=>s.side==='atk'&&s.q.length))return end('def','army')}}
  relicStep(dt){const r=this.st.relic;if(!r)return;const t=this.st.t;if(r.at&&t<r.at)return;if(r.at){r.at=0;this.say('👑 The Crown Relic is unsealed! Grab it and carry it home.');this.emit({k:'relic',side:null})}
    if(r.c){const u=this.st.units.find(v=>v.id===r.c);if(!u||!this.alive(u)){r.c=null}else{r.x=u.x;r.z=u.z}}
    if(!r.c){const u=this.st.units.find(v=>this.alive(v)&&!v.king&&!SIEGE[v.type]&&v.state==='ok'&&!this.isW(v)&&!(U[v.type]&&U[v.type].tags.includes('healer'))&&Math.hypot(v.x-r.x,v.z-r.z)<1.6);if(u){r.c=u.id;this.say(`👑 The ${u.side==='atk'?'attackers':'defenders'} have the Crown Relic!`);this.emit({k:'relic',side:u.side})}}
    const zone=r.z<-6?'def':r.z>22?'atk':null;if(zone!==r.side){r.side=zone;r.since=t;if(zone)this.say(`👑 The Relic is in ${zone==='def'?'castle':'camp'} territory. ${zone==='def'?'Defenders':'Attackers'} win if it stays 2 minutes!`)}}
  /* ----- peasants: gather, carry, drop off, build, repair ----- */
  workerStep(u,d,spd,dt){const st=this.st,o=u.order,t=st.t,eng=d.tags.includes('eng');
    if(o.k==='build'||o.k==='repair'){const s=this.find(o.id);
      if(!s||s.cx==null||(o.k==='repair'&&(s.broken||s.hp>=s.max))||(o.k==='build'&&(s.broken||s.bp>=1))){u.order=o.then&&o.then.k?o.then:{k:'idle'};return true}
      if(this.dS(u,s)>2.2){this.walkTo(u,s,spd,dt);return true}
      u.face=Math.atan2(s.x-u.x,s.z-u.z);u.work=t;const m=(eng?2:1)*(st.inf[u.side]?3:1);
      if(o.k==='build'){const k=dt/ST[s.type].bt*m;s.bp=Math.min(1,s.bp+k);s.hp=Math.min(s.max,s.hp+s.max*k*.9);if(s.bp>=1){s.hp=Math.max(s.hp,s.max*.95);this.emit({k:'built',id:s.id,side:s.side});this.say(`${ST[s.type].e} ${ST[s.type].n} is finished.`,s.side);this.dirty=1;st.rev=(st.rev||0)+1}}
      else s.hp=Math.min(s.max,s.hp+5*m*dt*(ST[s.type].hq?.3:1));/* Frankie: the keep and tent mend slowly, so damage sticks */
      return true}
    if(o.k==='drop'){let s=this.find(o.id);const c=u.carry;if(!s||s.cx==null||s.broken||s.bp<1||!c||c.n<1){u.order=o.then&&o.then.k?o.then:{k:'idle'};return true}
      if(!ST[s.type].drop||!ST[s.type].drop.includes(c.k)){s=this.dropFor(u.side,c.k,u);if(!s){u.order={k:'idle'};this.say('🧺 Peasants need a camp or base to drop off at.',u.side);return true}o.id=s.id}
      if(this.dS(u,s)>2.2){this.walkTo(u,s,spd,dt);return true}
      const got=c.n*supply(st,u.side);st.res[u.side][c.k]+=got;st.stats.gathered[u.side]+=got;this.emit({k:'drop',id:u.id,r:c.k,n:Math.round(got),side:u.side,x:u.x,z:u.z});u.carry=null;u.order=o.then&&o.then.k?o.then:{k:'idle'};return true}
    if(o.k==='gather'){u.lastG={k:'gather',id:o.id,r:o.r,farm:o.farm};
      if(o.farm){const f=st.structs.find(x=>x.id===o.id);if(!f||f.broken||f.side!==u.side){u.order={k:'idle'};return true}if(f.bp<1){u.order={k:'build',id:f.id,then:o};return true}
        if(Math.hypot(f.x-u.x,f.z-u.z)>1.8){this.walkPath(u,f.x+R(-.5,.5),f.z+R(-.5,.5),spd,dt);return true}
        const g=FARM*dt*st.eco[u.side]*supply(st,u.side);st.res[u.side].f+=g;st.stats.gathered[u.side]+=g;u.work=t;u.carry={k:'f',n:3};u.face+=dt*.4;return true}
      const n=st.nodes.find(x=>x.id===o.id),c=u.carry;
      if(c&&c.n>0&&(c.n>=CARRY||!n||n.amt<=0||c.k!==n.k)){const dp=this.dropFor(u.side,c.k,u);if(!dp){u.order={k:'idle'};this.say('🧺 Peasants need a camp or base to drop off at.',u.side);return true}
        if(this.dS(u,dp)>2.2){this.walkTo(u,dp,spd,dt);return true}
        const got=c.n*supply(st,u.side);st.res[u.side][c.k]+=got;st.stats.gathered[u.side]+=got;this.emit({k:'drop',id:u.id,r:c.k,n:Math.round(got),side:u.side,x:u.x,z:u.z});u.carry=null;return true}
      if(!n||n.amt<=0){const nn=this.nearNode(u,o.r||(n&&n.k));if(nn)u.order={k:'gather',id:nn.id,r:nn.k};else u.order={k:'idle'};return true}
      if(Math.hypot(n.x-u.x,n.z-u.z)>1.4){this.walkPath(u,n.x,n.z,spd,dt);return true}
      u.face=Math.atan2(n.x-u.x,n.z-u.z);u.work=t;const g=Math.min(n.amt,RATE*dt*st.eco[u.side]);n.amt-=g;if(!u.carry||u.carry.k!==n.k)u.carry={k:n.k,n:0};u.carry.n+=g;
      if(n.amt<=0){n.amt=0;this.emit({k:'depleted',id:n.id,k2:n.k,x:n.x,z:n.z})}return true}
    if(o.k==='idle'||o.k==='hold'||o.k==='rally'){const hum=st.ctrl[u.side]!=='ai';if(hum&&o.k==='hold')return true;/* parked by the player: stays put */
      u.idleT=(u.idleT||0)+dt;if(u.idleT>(hum?6:1.2)){u.idleT=0;this.autoWork(u)}return true}/* Otto: a player's idle peasant waits 6 s before finding work on its own */
    return false}
  dropFor(side,k,u){let best=null,bd=1e9;for(const s of this.st.structs){if(s.side!==side||s.broken||s.bp<1)continue;const dr=ST[s.type].drop;if(!dr||!dr.includes(k))continue;const d=this.dS(u,s);if(d<bd){bd=d;best=s}}return best}
  nearNode(u,k,maxD){let best=null,bd=maxD||60;const drops=this.st.structs.filter(s=>s.side===u.side&&!s.broken&&s.bp>=1&&ST[s.type].drop&&(!k||ST[s.type].drop.includes(k)));
    for(const n of this.st.nodes){if(n.amt<=0||(k&&n.k!==k))continue;let dd=1e9;for(const s of drops)dd=Math.min(dd,this.dS(n,s));const d=D(u,n)*.4+Math.min(dd,80);if(d<bd){bd=d;best=n}}return best}
  /* what an idle peasant does on its own: repair (engineers) > help build > farm > gather what the side has least of */
  autoWork(u){u.byHand=0;const st=this.st,side=u.side,eng=U[u.type].tags.includes('eng'),enemyNear=s=>st.units.some(v=>v.side!==side&&this.alive(v)&&D(v,s)<9);
    if(eng||st.ctrl[side]==='ai'){const s=st.structs.filter(s=>s.side===side&&!s.broken&&s.bp>=1&&s.hp<s.max*(eng?.95:.5)&&s.type!=='spikes'&&s.type!=='well'&&!enemyNear(s)).sort((a,b)=>this.dS(u,a)-this.dS(u,b))[0];if(s&&this.dS(u,s)<(eng?20:12)){u.order={k:'repair',id:s.id,then:{k:'idle'}};return}}
    const b=st.structs.find(s=>s.side===side&&!s.broken&&s.bp<1&&this.dS(u,s)<40&&st.units.filter(v=>v.order.k==='build'&&v.order.id===s.id).length<3);if(b){u.order={k:'build',id:b.id,then:{k:'idle'}};return}
    const farm=st.structs.find(s=>s.type==='farm'&&s.side===side&&!s.broken&&s.bp>=1&&!st.units.some(v=>v!==u&&v.hp>0&&v.order.k==='gather'&&v.order.id===s.id));
    const ws=st.units.filter(v=>v.side===side&&v.hp>0&&this.isW(v)&&v.order.k==='gather');const cnt={f:0,w:0,s:0,g:0};ws.forEach(v=>{if(v.order.farm)cnt.f++;else if(v.order.r)cnt[v.order.r]++});
    const want=side==='def'?{f:.34,w:.3,s:.16,g:.2}:{f:.42,w:.3,s:.04,g:.24};const n=Math.max(1,ws.length+1);
    const rs=st.res[side],order=RES.slice().sort((a,b)=>(cnt[a]/n-want[a]+(rs[a]||0)/2500)-(cnt[b]/n-want[b]+(rs[b]||0)/2500));
    for(const k of order){if(k==='f'&&farm){u.order={k:'gather',id:farm.id,farm:1};return}const nd=this.nearNode(u,k,50);if(nd){u.order={k:'gather',id:nd.id,r:k};return}}
    if(farm){u.order={k:'gather',id:farm.id,farm:1};return}u.order={k:'idle'}}
  healStep(u,d,spd,dt,live){const t=this.st.t;let best=null,bd=d.rng;for(const v of live){if(v.side!==u.side||v===u||v.hp>=v.max||SIEGE[v.type])continue;const dd=D(u,v);if(dd<bd){bd=dd;best=v}}
    if(best){best.hp=Math.min(best.max,best.hp+5*dt);u.face=Math.atan2(best.x-u.x,best.z-u.z);u.work=t;if(Math.random()<dt*2)this.emit({k:'heal',x:best.x,z:best.z,id:best.id})}
    const o=u.order;if(o.k==='move'){const dd=Math.hypot(o.x-u.x,o.z-u.z);if(dd<.7)u.order={k:'hold'};else this.walkPath(u,o.x,o.z,spd,dt);return}
    if(o.k==='follow'||o.k==='advance'||o.k==='rally'){if(o.k==='rally'){const rl=this.st.rally[u.side];if(Math.hypot(rl.x-u.x,rl.z-u.z)>3){this.walkPath(u,rl.x,rl.z,spd,dt);return}u.order={k:'hold'};return}
      let f=null,fd=40;for(const v of live){if(v.side!==u.side||v===u||!U[v.type]||U[v.type].tags.includes('healer')||this.isW(v))continue;const dd=D(u,v);if(dd<fd){fd=dd;f=v}}if(f&&fd>3.5)this.walkPath(u,f.x,f.z,spd,dt)}}
  /* production: troops, ages, techs (one at a time per building) */
  prod(dt){const st=this.st;for(const s of st.structs){if(s.broken||s.bp<1||!s.q.length)continue;const k=s.q[0];const need=U[k]?U[k].tt:k==='age'?AGE_T[st.age[s.side]+1]||20:TECH_T;s.tq+=dt*(st.inf[s.side]?3:1);
      if(s.tq<need)continue;s.tq=0;s.q.shift();
      if(k==='age'){st.age[s.side]=Math.min(3,st.age[s.side]+1);this.emit({k:'age',side:s.side,a:st.age[s.side]});this.say(`${s.side==='atk'?'⚔️ The attackers':'🛡️ The defenders'} reach the ${AGES[st.age[s.side]]} age!`);continue}
      if(k.startsWith('tech:')){const q=k.slice(5);st.tech[s.side][q]=Math.min(2,st.tech[s.side][q]+1);this.say(`${TECH[q][0]} ${TECH[q][1]} level ${st.tech[s.side][q]} researched.`,s.side);this.emit({k:'tech',side:s.side});continue}
      const dir=s.side==='atk'?-1:1,p=this.openNear(s.x+R(-1,1),s.z+dir*(this.rad(s)+1.4),s.side);const u=this.spawn(k,s.side,p.x,p.z,{cost:U[k].c});this.emit({k:'spawn',id:u.id,from:s.id});
      if(this.isW(u))u.order={k:'idle'};else if(st.ctrl[s.side]==='ai'&&s.side==='def'&&(U[k].tags.includes('ranged')||k==='pusher')){const w=this.freeWall();u.order=w?{k:'move',x:w.x,z:w.z,then:'hold'}:{k:'hold'}}else this.toRally(u)}}
  /* is the straight line between two units free of blocking walls (for melee chasing)? */
  clear(a,b){const n=Math.ceil(D(a,b));for(let i=1;i<n;i++){const k=i/n;if(this.blk(x2cx(a.x+(b.x-a.x)*k),z2cz(a.z+(b.z-a.z)*k),a.side))return false}return true}
  nudge(u,dx,dz){const nx=u.x+dx,nz=u.z+dz,a=z2cz(u.z)*GW+x2cx(u.x),b=z2cz(nz)*GW+x2cx(nx);if(a!==b&&!this.canStep(a,b))return;if(!this.blk(x2cx(nx),z2cz(nz),u.side)||this.blk(x2cx(u.x),z2cz(u.z),u.side)){u.x=Math.max(-39.5,Math.min(39.5,nx));u.z=Math.max(-47.5,Math.min(47.5,nz))}}
  /* walk in a straight line (short range chase) but never into a blocking cell */
  walk(u,x,z,spd,dt,force){const dx=x-u.x,dz=z-u.z,dd=Math.hypot(dx,dz);if(dd<.05)return;const s=Math.min(dd,spd*dt);const nx=u.x+dx/dd*s,nz=u.z+dz/dd*s;
    {const a=z2cz(u.z)*GW+x2cx(u.x),b=z2cz(nz)*GW+x2cx(nx);if(a!==b&&!this.canStep(a,b)){if(!u._wp){u._wp=1;this.walkPath(u,x,z,spd,dt);u._wp=0}return}}/* Otto: no jumping off walls; go round by the stairs */
    if(!force&&this.blk(x2cx(nx),z2cz(nz),u.side)&&!this.blk(x2cx(u.x),z2cz(u.z),u.side)){this.walkPath(u,x,z,spd,dt);return}if(this.tBlock(x2cx(nx),z2cz(nz)))return;u.face=Math.atan2(dx,dz);u.x=nx;u.z=nz}
  /* a unit somehow standing inside a blocking cell (a building went up on it, a gate closed) walks out to the nearest open cell */
  escape(u,spd,dt){const cx=x2cx(u.x),cz=z2cz(u.z);if(!this.blk(cx,cz,u.side))return false;const s0=cz*GW+cx;
    /* Otto: a unit up on a wall top (a climber on the enemy wall) walks along the wall to a stair and comes down on the courtyard side */
    if(this.E&&this.E[s0]){const par=new Map([[s0,-1]]),q=[s0];let goal=-1;
      for(let h=0;h<q.length&&h<600&&goal<0;h++){const i=q[h],x=i%GW,z=(i/GW)|0;for(let dz=-1;dz<=1&&goal<0;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=GW||nz>=GH||this.tBlock(nx,nz))continue;const ni=nz*GW+nx;if(par.has(ni))continue;
        if(!this.blk(nx,nz,u.side)){if(this.canStep(i,ni)){par.set(ni,i);goal=ni;break}continue}if(!this.E[ni]||Math.abs(nx-cx)>14||Math.abs(nz-cz)>14)continue;par.set(ni,i);q.push(ni)}}
      if(goal>=0){let c=goal;while(par.get(c)!==s0)c=par.get(c);const tx=cx2x(c%GW),tz=cz2z((c/GW)|0),dx=tx-u.x,dz=tz-u.z,dd=Math.hypot(dx,dz)||1;u.x+=dx/dd*Math.min(dd,spd*dt);u.z+=dz/dd*Math.min(dd,spd*dt);u.face=Math.atan2(dx,dz);return true}}
    let b=null,bd=1e9;for(let r=1;r<4&&!b;r++)for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){const nx=cx+dx,nz=cz+dz;if(nx<0||nz<0||nx>=GW||nz>=GH||this.blk(nx,nz,u.side))continue;const d=dx*dx+dz*dz;if(d<bd){bd=d;b=[nx,nz]}}
    if(!b)return false;const tx=cx2x(b[0]),tz=cz2z(b[1]),dx=tx-u.x,dz=tz-u.z,dd=Math.hypot(dx,dz)||1;u.x+=dx/dd*Math.min(dd,spd*dt);u.z+=dz/dd*Math.min(dd,spd*dt);u.face=Math.atan2(dx,dz);return true}
  stepField(u,f,spd,dt){if(this.escape(u,spd,dt))return null;const cx=x2cx(u.x),cz=z2cz(u.z);let best=-1,bv=f[cz*GW+cx];for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const nx=cx+dx,nz=cz+dz;if(nx<0||nz<0||nx>=GW||nz>=GH)continue;
      if(dx&&dz&&(this.blk(nx,cz,u.side)||this.blk(cx,nz,u.side)))continue;if(!this.blocks(this.grid[nz*GW+nx],u.side)&&!this.canStep(cz*GW+cx,nz*GW+nx))continue;const v=f[nz*GW+nx];if(v>0){const s2=this.grid[nz*GW+nx];if(s2&&!s2.broken&&s2.side===u.side&&this.blocks(s2,u.side))continue}if(v<bv-1e-3){bv=v;best=nz*GW+nx}}
    if(best<0)return null;const nx=best%GW,nz=(best/GW)|0,s=this.sAt(nx,nz);if(this.blocks(s,u.side))return s;if(this.tBlock(nx,nz))return null;
    const tx=cx2x(nx),tz=cz2z(nz),dx=tx-u.x,dz=tz-u.z,dd=Math.hypot(dx,dz)||1;u.face=Math.atan2(dx,dz);u.x+=dx/dd*Math.min(dd,spd*dt);u.z+=dz/dd*Math.min(dd,spd*dt);return null}
  walkPath(u,x,z,spd,dt){if(this.escape(u,spd,dt))return;const f=this.pathTo(u.side,x2cx(x),z2cz(z));const cx=x2cx(u.x),cz=z2cz(u.z);if(cx===x2cx(x)&&cz===z2cz(z)||f[cz*GW+cx]>=1e9){const dx=x-u.x,dz=z-u.z,dd=Math.hypot(dx,dz)||1;const nx=u.x+dx/dd*Math.min(dd,spd*dt),nz=u.z+dz/dd*Math.min(dd,spd*dt);
      if(!this.blk(x2cx(nx),z2cz(nz),u.side)&&this.canStep(cz*GW+cx,z2cz(nz)*GW+x2cx(nx))){u.face=Math.atan2(dx,dz);u.x=nx;u.z=nz}else if(u.order.k==='move')u.order={k:this.isW(u)?'idle':u.side==='def'?'hold':'idle'};return}
    this.stepField(u,f,spd,dt)}
  /* walk next to a structure (own or enemy) */
  walkTo(u,s,spd,dt){const f=this.pathTo(u.side,s.cx,s.cz);const b=this.stepField(u,f,spd,dt);
    if(b&&b===s&&this.blocks(s,u.side)){/* Otto: right next to it but standing in the far corner of the cell: shuffle up to it instead of freezing */const cx=x2cx(u.x),cz=z2cz(u.z),ox=cx2x(cx),oz=cz2z(cz);this.walk(u,ox+(s.x-ox)*.3,oz+(s.z-oz)*.3,spd,dt,true)}if(b&&(b!==s||u.type==='inf'||u.type==='tower')&&b.side!==u.side&&!this.isW(u))this.act(u,b)}/* Otto: a ladder squad or siege tower ordered onto a wall climbs/bridges it when it bumps into it */
  /* main attack brain: follow the flow field to the enemy base; break/climb/bridge whatever is in the way */
  advance(u,spd,dt){const d=U[u.type]||H[u.type];if(LOB[u.type]||u.type==='mangonel'){/* stop when a structure is in range */const s=this.st.structs.find(s=>!s.broken&&s.side!==u.side&&s.type!=='spikes'&&s.type!=='well'&&this.dS(u,s)<d.rng*.9&&!(d.min&&this.dS(u,s)<d.min));if(s){u.order={k:'attack',id:s.id,auto:1};return}}
    const kind=d.tags.includes('climb')?'climb':'breach';const f=this.field(u.side,kind);const b=this.stepField(u,f,spd,dt);if(b)this.act(u,b)}
  /* a unit bumps into an enemy structure */
  act(u,s){if(s.side===u.side)return;if(u.type==='inf'&&(s.type==='wall'||s.type==='oil')){/* put up a ladder */let L=this.st.ladders.find(l=>l.sid===s.id);
      if(!L){L={id:this.id(),sid:s.id,x:s.x,z:s.z+(u.z>s.z?1.1:-1.1),dir:u.z>s.z?1:-1,t:this.st.t};this.st.ladders.push(L);s.ladder=1;this.emit({k:'ladder',id:L.id})}
      if(this.st.t-L.t>1.2){u.state='climb';u.lad=L.id;u.climbT=this.st.t+2.6;u.x=L.x;u.z=L.z}return}
    if(u.type==='tower'&&(s.type==='wall'||s.type==='oil')&&!s.bridged){s.bridged=u.id;this.dirty=1;u.order={k:'hold'};u.bridge=s.id;this.say('🗼 Siege tower at the wall! It\'s a bridge now.');return}
    if(u.type==='tower'||u.type==='dig'||this.isW(u))return;u.tgt=s;u.order={k:'attack',id:s.id,auto:1}}
  pushLadder(L){this.st.ladders=this.st.ladders.filter(l=>l!==L);const s=this.find(L.sid);if(s)s.ladder=0;this.emit({k:'push',x:L.x,z:L.z});
    this.st.units.forEach(v=>{if(v.state==='climb'&&v.lad===L.id){v.state='ok';v.lad=null;this.hurt(v,14);v.stun=this.st.t+1.5;v.x=L.x+R(-1,1);v.z=L.z+L.dir*1.5}});this.say('🪝 Ladder shoved off!','def')}
  strike(u,tg,isS,inSmoke){const d=this.def(u),side=u.side,t=this.st.t;const ranged=d.tags.includes('ranged');const tech=this.st.tech[side]||{m:0,r:0};
    if(ranged&&inSmoke(u)&&!u.hero)return;
    const bm=u.buff&&u.buff.dmg>t?(u.buff.siege>t?1.5:1.4):1;
    if(LOB[u.type]){const p={x:tg.x+R(-1,1),z:tg.z+R(-1,1)};this.st.proj.push({k:'rock',big:u.type==='treb',x0:u.x,z0:u.z,x1:p.x,z1:p.z,t0:t,dur:u.type==='treb'?2.6:2,arc:u.type==='treb'?24:16,side,dmg:d.dmg*bm*(1+this.upg(side,'siege'))*(this.st.weather==='wind'&&side==='atk'?1.2:1),tid:isS?tg.id:null});this.emit({k:'lob',id:u.id});return}
    if(u.type==='mangonel'){this.st.proj.push({k:'shot',x0:u.x,z0:u.z,x1:tg.x+R(-.6,.6),z1:tg.z+R(-.6,.6),t0:t,dur:1.4,arc:9,side,dmg:d.dmg*bm,tid:isS?tg.id:null});this.emit({k:'lob',id:u.id});return}
    let n=d.dmg*(1+(ranged?this.upg(side,'fletch')+.15*tech.r:.15*tech.m));
    if(isS){n*=u.type==='ram'?(tg.type==='gate'?1.6:1.1)*(1+this.upg(side,'siege'))*bm:(d.tags.includes('siege')?(u.type==='ballista'?.3:1):(u.hero?.8:.45))*bm;if(ranged&&!u.hero)n*=.2;
      if(ranged){this.shoot(u,tg,n,u.type==='xbow'||u.type==='ballista'?'bolt':'arrow',true);return}this.emit({k:'swing',id:u.id,tid:tg.id});this.hurtS(tg,n);return}
    if(tg===this.st.boss){this.shoot(u,tg,n,'arrow');return}
    n*=mult({tags:d.tags,form:u.form,buff:u.buff,type:u.type},{tags:this.def(tg).tags,type:tg.type},this.st);
    if(ranged){if(tg.elev)n*=.75;if(inSmoke(tg)&&tg.side!==side)n*=.3;if(this.st.weather==='wind'&&side==='atk')n*=1.2;this.shoot(u,tg,n,u.type==='xbow'||u.type==='ballista'?'bolt':'arrow')}
    else{this.emit({k:'swing',id:u.id,tid:tg.id});this.hurt(tg,n,u)}}
  shoot(from,tg,n,kind,isS){const dd=Math.hypot(tg.x-from.x,tg.z-from.z);this.st.proj.push({k:kind,big:from.type==='ballista',x0:from.x,z0:from.z,y0:from.elev||from.type==='tower'?6:1.4,x1:tg.x,z1:tg.z,t0:this.st.t,dur:Math.max(.2,dd/28),arc:dd*.12,tid:tg.id,dmg:n,side:from.side||'def',sOn:!!isS});this.emit({k:'shoot',id:from.id})}
  land(p){const st=this.st;if(p.k==='arrow'||p.k==='bolt'){if(!p.tid)return;const v=this.find(p.tid);if(v===st.boss){this.hurtBoss(p.dmg,p.side);return}if(p.sOn){if(v&&!v.broken)this.hurtS(v,p.dmg);return}if(v&&v.hp>0&&v.state!=='tunnel')this.hurt(v,p.dmg);return}
    if(p.k==='rock'){this.emit({k:'boom',x:p.x1,z:p.z1,big:p.big?1:0});const s=p.tid?this.find(p.tid):null;if(s&&!s.broken&&Math.hypot(s.x-p.x1,s.z-p.z1)<2.5+(s.sz===2?1:0))this.hurtS(s,p.dmg);else{const s2=this.sAt(x2cx(p.x1),z2cz(p.z1));if(s2&&s2.side!==p.side)this.hurtS(s2,p.dmg)}
      st.units.forEach(v=>{if(v.side!==p.side&&this.alive(v)&&v.state!=='tunnel'&&Math.hypot(v.x-p.x1,v.z-p.z1)<2.6)this.hurt(v,16*(v.form==='loose'?.5:1))});return}
    if(p.k==='shot'){this.emit({k:'boom',x:p.x1,z:p.z1,small:1});const s=p.tid?this.find(p.tid):null;if(s&&!s.broken)this.hurtS(s,p.dmg*.5);
      st.units.forEach(v=>{if(v.side!==p.side&&this.alive(v)&&v.state!=='tunnel'&&Math.hypot(v.x-p.x1,v.z-p.z1)<2.8)this.hurt(v,p.dmg*(U[v.type]&&U[v.type].tags.includes('foot')?1.2:.8)*(v.form==='loose'?.5:1))});return}
    if(p.k==='pot'){this.emit({k:'fire',x:p.x1,z:p.z1});st.units.forEach(v=>{if(v.side!==p.side&&this.alive(v)&&v.state!=='tunnel'&&Math.hypot(v.x-p.x1,v.z-p.z1)<3.5){const sg=SIEGE[v.type];this.hurt(v,p.dmg*(sg?3:1)*(st.weather==='rain'?.6:1));if(sg)v.fire=st.t+6}});
      st.structs.forEach(s=>{if(s.side!==p.side&&!s.broken&&WOOD[s.type]&&Math.hypot(s.x-p.x1,s.z-p.z1)<3.5){this.hurtS(s,p.dmg*.5);s.fire=st.t+8}});return}
    if(p.k==='breath'){this.emit({k:'fire',x:p.x1,z:p.z1});st.units.forEach(v=>{if(v.side===p.hit&&this.alive(v)&&v.state!=='tunnel'&&Math.hypot(v.x-p.x1,v.z-p.z1)<3.5)this.hurt(v,22)});
      st.structs.forEach(s=>{if(s.side===p.hit&&!s.broken&&!ST[s.type].hq&&Math.hypot(s.x-p.x1,s.z-p.z1)<3.5){this.hurtS(s,20);if(WOOD[s.type])s.fire=st.t+10}})}}
  /* ===================== AI ===================== */
  ai(dt){const st=this.st,t=st.t;
    /* Game Shelf: a person defending against the computer hears a minute before the attackers give up (checkOver) */
    if(t>=SIEGE_MAX-60&&t-dt<SIEGE_MAX-60&&st.ctrl.atk==='ai'&&st.aiMode.atk!=='off'&&!st.inf.atk&&st.ctrl.def!=='ai'){this.emit({k:'card',icon:'🏳️',title:'The attackers are running out of supplies',text:'Hold the keep one more minute and they will give up the siege!'});this.say('🏳️ Hold one more minute: the attackers are giving up!','def')}
    /* the war bell: every 100 s a new wave (power moments for humans, AI attackers march) */
    if(t>=st.nextWave){st.wave++;st.nextWave=t+100;this.emit({k:'wave',n:st.wave})}
    st.queue=st.queue.filter(q=>{if(t<q.at)return true;const f=this.front(q.side),p=this.openNear(q.x!=null?q.x:f.x+R(-4,4),f.z,q.side);const u=this.spawn(q.k,q.side,p.x,p.z);
      if(q.side==='atk'&&st.ctrl.atk==='ai')u.order={k:'advance'};else if(q.side==='def'&&st.ctrl.def==='ai'){const w=this.freeWall();u.order=w&&(U[q.k].tags.includes('ranged')||q.k==='pusher')?{k:'move',x:w.x,z:w.z,then:'hold'}:{k:'hold'}}else this.toRally(u);return false});
    ['atk','def'].forEach(s=>{if(st.ctrl[s]==='ai'&&st.aiMode[s]!=='off'){const A=st.ai[s];A.t+=dt;if(A.t>=1){A.t=0;this.aiSide(s)}}});
    /* AI heroes use abilities */
    st.units.forEach(u=>{if(!u.hero||!this.alive(u)||st.ctrl[u.side]!=='ai'||st.aiMode[u.side]==='off')return;const foes=st.units.filter(v=>v.side!==u.side&&this.alive(v)&&D(v,u)<9),pals=st.units.filter(v=>v.side===u.side&&this.alive(v)&&D(v,u)<10);
      if(u.type==='warlord'||u.type==='captain'){if(foes.length>=3&&this.abilityReady(u,0))this.ability(u.id,0);else if(foes.length&&this.abilityReady(u,1)&&(u.side==='atk'||foes[0].z<-14))this.ability(u.id,1,foes[0].x,foes[0].z)}
      if(u.type==='sapper'){const s=st.structs.find(s=>!s.broken&&s.side!==u.side&&(s.type==='gate'||s.type==='wall')&&this.dS(u,s)<5);if(s&&this.abilityReady(u,0))this.ability(u.id,0,s.x,s.z);const ar=st.units.filter(v=>v.side!==u.side&&v.elev&&this.alive(v)&&D(v,u)<12);if(ar.length>=3&&this.abilityReady(u,1))this.ability(u.id,1,ar[0].x,ar[0].z)}
      if(u.type==='kael'){const s=st.structs.find(s=>!s.broken&&s.side!==u.side&&['wall','gate','tower'].includes(s.type)&&this.dS(u,s)<14);if(s&&this.abilityReady(u,0))this.ability(u.id,0,s.x,s.z);if(pals.some(v=>SIEGE[v.type])&&this.abilityReady(u,1))this.ability(u.id,1)}
      if(u.type==='wren'){const f=st.units.filter(v=>v.side!==u.side&&this.alive(v)&&D(v,u)<15);if(f.length>=3&&this.abilityReady(u,0))this.ability(u.id,0,f[0].x,f[0].z);if(foes.length>=2&&u.hp<u.max*.6&&this.abilityReady(u,1))this.ability(u.id,1)}
      if(u.type==='engineer'){const s=st.structs.find(s=>s.side===u.side&&(s.broken||s.hp<s.max*.5||s.fire>t)&&!ST[s.type].hq&&s.type!=='spikes'&&s.type!=='well');if(s&&this.abilityReady(u,0))this.ability(u.id,0,s.x,s.z);
        const sg=st.units.find(v=>v.side!==u.side&&this.alive(v)&&SIEGE[v.type]&&D(v,u)<16);if(sg&&this.abilityReady(u,1))this.ability(u.id,1,sg.x,sg.z)}
      if(u.type==='holt'){if(foes.length>=3&&this.abilityReady(u,0))this.ability(u.id,0);if(foes.length>=2&&this.abilityReady(u,1))this.ability(u.id,1)}
      if(u.type==='maren'){if(pals.filter(v=>v.hp<v.max*.6).length>=3&&this.abilityReady(u,0))this.ability(u.id,0);const s=st.structs.find(s=>s.side===u.side&&!s.broken&&s.hp<s.max*.7&&['wall','gate','tower'].includes(s.type)&&this.dS(u,s)<12);if(s&&this.abilityReady(u,1))this.ability(u.id,1,s.x,s.z)}});
  }
  /* one AI "think" per second for a side: economy, training, ages, attacks */
  aiSide(side){const st=this.st,t=st.t,A=st.ai[side],mode=st.aiMode[side],age=st.age[side],en=other(side);const mine=st.structs.filter(s=>s.side===side&&!s.broken);
    const hq=mine.find(s=>ST[s.type].hq);const ws=st.units.filter(u=>u.side===side&&u.hp>0&&this.isW(u)),army=this.army(side);
    const saving=age<3&&t>(age===1?80:220)&&(army.length>=4+3*age||t>(age===1?260:520));const reserve=saving?Object.assign({},AGE_C[age+1]):{};
    /* Frankie: an AI attacker with a workshop keeps wood back for siege engines; siege is what cracks a castle */
    const shop=side==='atk'&&age>=2&&mine.find(s=>s.type==='workshop'&&s.bp>=1),nSiege=st.units.filter(u=>u.side===side&&this.alive(u)&&SIEGE[u.type]).length;
    if(shop&&nSiege<2+(age>=3?1:0)&&!saving&&st.res[side].w>=50){reserve.w=(reserve.w||0)+130;reserve.g=(reserve.g||0)+Math.min(50,st.res[side].g)}
    if(ws.length<Math.min(12,(side==='atk'?10:8)+3*age))reserve.f=(reserve.f||0)+55;/* Frankie: peasants first, so the AI economy never starves */
    const afford=(c,raw)=>this.can(side,raw?c:RES.reduce((o,k)=>(o[k]=(c[k]||0)+(reserve[k]||0),o),{}));
    if(hq){if(saving&&!mine.some(s=>s.q.includes('age'))&&this.can(side,AGE_C[age+1]))this.train(side,hq.id,'age');
      const W=(side==='atk'?10:8)+3*age;if(ws.length<W&&hq.q.length<2&&this.can(side,U.worker.c)&&(ws.length<12||afford(U.worker.c)))this.train(side,hq.id,'worker')}
    for(const s of mine){if(s.bp<1||s.q.length>=2)continue;const P=POOL[side][s.type];
      if(s.type==='smith'){for(const k of['m','a','r']){if(st.tech[side][k]<(age>=3?2:1)&&afford(TECH_C[st.tech[side][k]])){this.train(side,s.id,'tech:'+k);break}}continue}
      if(!P)continue;const ok=P.filter(([k,w,a])=>(a||1)<=age&&afford(U[k].c,s===shop));if(!ok.length)continue;let tot=ok.reduce((a,p)=>a+p[1],0),r=Math.random()*tot,pick=ok[0][0];for(const[k,w]of ok){r-=w;if(r<=0){pick=k;break}}this.train(side,s.id,pick)}
    /* Frankie: AI economy helpers. More farms when food-starved, a siege workshop / stable once it can use them */
    if(!st.inf[side]&&!mine.some(s=>s.bp<1)){const farms=mine.filter(s=>s.type==='farm').length;
      if(st.res[side].f<160&&farms<Math.ceil(ws.length*.45)&&st.res[side].w>=ST.farm.c.w+20){const at=this.findSpot(side,'farm');if(at)this.build(side,'farm',at[0],at[1])}
      else if(side==='atk'&&age>=2&&!mine.some(s=>s.type==='workshop')&&this.can(side,ST.workshop.c)){const at=this.findSpot(side,'workshop');if(at)this.build(side,'workshop',at[0],at[1])}
      else if(age>=2&&!mine.some(s=>s.type==='stable')&&this.can(side,{w:ST.stable.c.w+60})){const at=this.findSpot(side,'stable');if(at)this.build(side,'stable',at[0],at[1])}}
    /* defenders spend spare stone on towers covering the approach */
    if(side==='def'&&t>90&&st.res.def.s>=140&&mine.filter(s=>s.type==='tower').length<Math.min(12,2+st.cs.id)&&!mine.some(s=>s.bp<1)&&Math.random()<.3){const at=this.findSpot('def','tower',{x:R(-14,14),z:cz2z(st.cs.ring[3])+R(-1,4)});if(at)this.build('def','tower',at[0],at[1])}
    /* wonder race */
    if(st.win==='wonder'&&age>=3&&!mine.some(s=>s.type==='wonder')&&this.can(side,ST.wonder.c)){const at=this.findSpot(side,'wonder');if(at)this.build(side,'wonder',at[0],at[1])}
    /* relic: fetch it home, chase whoever has it */
    const rl=st.relic;if(rl){const carrier=rl.c&&st.units.find(u=>u.id===rl.c);
      if(carrier&&carrier.side===side){const f=this.front(side);carrier.order={k:'move',x:f.x,z:f.z+(side==='def'?2:-3),then:'hold'}}
      else if(carrier)army.forEach(u=>{if(u.order.k!=='attack')u.order={k:'attack',id:carrier.id}});
      else if(rl.side!==side&&!(rl.at&&t<rl.at-8)){const u=army.filter(u=>u.order.k!=='attack').sort((a,b)=>D(a,rl)-D(b,rl))[0];if(u)u.order={k:'move',x:rl.x,z:rl.z,then:side==='def'?'hold':'idle'}}}
    if(mode!=='waves')return;
    const enemyWonder=st.structs.find(s=>s.type==='wonder'&&s.side===en&&!s.broken);
    /* Frankie: a steady, readable rhythm of attacks. A probing raid in the first 1-2 minutes, then a wave every 60-90 s
       (faster at harder castles), each announced 10 s ahead with a "⚔️ Enemy attack incoming" card. Waves grow with the
       economy, and the first wave after each new age is a grand assault that waits (a little) for siege engines. */
    const cid=st.cs.id||1,gap=Math.max(60,90-2.7*(cid-1)),warnT=10,log=(k,n)=>{(A.log=A.log||[]).push({t:Math.round(t),k,n});if(A.log.length>60)A.log.shift()};
    const warn=(icon,title,text)=>{if(st.ctrl[en]==='ai')return;this.emit({k:'card',icon,title,text,warn:1});this.emit({k:'warn',side:en});this.say(`${icon} ${title}`,en)};
    if(side==='atk'){const idle=army.filter(u=>u.order.k!=='advance'&&u.order.k!=='attack');const value=idle.reduce((a,u)=>a+val(U[u.type].c),0);
      if(A.next==null){A.next=Math.max(50,78-2*cid);A.age=age}
      const grand=age>(A.age||1)&&A.launched>0;/* first wave after an age-up */
      const thr=Math.min(1600,700+80*cid+.6*t);/* a big idle army does not wait for the drum */
      if(!A.warned&&!enemyWonder&&t>=A.next-warnT){A.warned=1;const probe=!A.launched;
        warn('⚔️',probe?'Enemy raiders incoming!':grand?'GRAND ASSAULT incoming!':'Enemy attack incoming!',probe?'Scouts and raiders are leaving the enemy camp. Guard your peasants and man the walls!':grand?`The enemy reached the ${AGES[age]} age and is throwing everything at the castle, siege engines too. 10 seconds!`:`Wave ${A.launched} is forming up at the enemy camp. 10 seconds to get ready!`)}
      if(A.launched&&value>=thr&&t>(A.last||0)+30&&A.next>t+warnT)A.next=t+warnT;/* a big idle army moves the next wave up (still warned) */
      const due=t>=A.next||enemyWonder||(t>600&&idle.length>=3&&t>(A.last||0)+20);
      if(due&&idle.length){const probe=!A.launched;let go;
        if(enemyWonder)go=idle;
        else if(probe){const fast=u=>(U[u.type].tags.includes('horse')?0:1)*1000+val(U[u.type].c);go=idle.filter(u=>!SIEGE[u.type]).sort((a,b)=>fast(a)-fast(b)).slice(0,3+(cid>>2))}
        else go=idle;
        /* waves grow over time; after age 2 they wait a little for rams and catapults. Late by at most 30 s, then it goes anyway */
        const late=t-(A.due||t),grow=Math.min(12,3+Math.floor(t/100)),needSiege=!probe&&shop&&(grand||t<540)&&!idle.some(u=>SIEGE[u.type])&&late<20;
        if(t>=A.next&&!A.due)A.due=t;
        if(!enemyWonder&&(go.length<(probe?2:3)||needSiege||(!probe&&go.length<grow&&late<20))){if(t>=A.next)A.next=t+(go.length<(probe?2:3)?12:5)}/* not enough yet: try again shortly (the warning stays up) */
        else{A.wave=st.wave;A.launched++;A.last=t;A.next=Math.max(t+50,(A.due||t)+gap+R(-5,5));A.due=0;/* keep the beat: lateness does not push the next wave back */A.warned=0;if(grand)A.age=age;log(probe?'raid':grand?'grand':'wave',go.length);
          const tgt=probe&&!enemyWonder?st.units.filter(v=>v.side===en&&this.alive(v)&&this.isW(v)&&!this.inner[z2cz(v.z)*GW+x2cx(v.x)]).sort((a,b)=>D(a,go[0])-D(b,go[0]))[0]:null;
          go.forEach(u=>u.order=enemyWonder?{k:'attack',id:enemyWonder.id,auto:1}:tgt?{k:'attack',id:tgt.id,auto:1,raid:1}:{k:'advance'});
          if(!probe){st.units.filter(u=>u.side==='atk'&&this.alive(u)&&U[u.type]&&U[u.type].tags.includes('healer')).forEach(u=>u.order={k:'follow'});st.units.filter(u=>u.side==='atk'&&u.hero&&this.alive(u)).forEach(u=>u.order={k:'advance'})}
          this.emit({k:'attack',side,n:go.length,grand})}}}
    else{/* defender sortie: when much stronger, or to stop a Wonder, ride out to burn the Command Tent */
      const mv=v=>v.reduce((a,u)=>a+val(U[u.type].c),0),melee=army.filter(u=>!U[u.type].tags.includes('ranged')&&u.type!=='pusher'&&!SIEGE[u.type]||u.type==='mangonel');
      const am=mv(this.army('atk'));if((mv(army)>(t>600?1.6:2.2)*am+300&&t>(am<160?330:450)&&army.length>=8)||enemyWonder){/* Frankie: when far stronger, march out with everything but a few wall archers */
        const broke=mv(this.army('atk'))<160,keepBack=new Set(army.filter(u=>U[u.type].tags.includes('ranged')&&!SIEGE[u.type]).slice(0,enemyWonder||broke?2:4).map(u=>u.id));
        if(broke)st.units.forEach(u=>{if(u.side==='def'&&u.hero&&this.alive(u)&&u.order.k!=='advance'&&u.order.k!=='attack')u.order={k:'advance'}});
        const go=army.filter(u=>!keepBack.has(u.id)&&(u.type!=='pusher'||broke)&&(!SIEGE[u.type]||u.type==='mangonel')&&u.order.k!=='advance'&&u.order.k!=='attack');
        if(go.length){A.sortie++;log('sortie',go.length);go.forEach(u=>u.order=enemyWonder?{k:'attack',id:enemyWonder.id,auto:1}:{k:'advance'})}}
      /* Frankie: regular raids. Riders and footmen slip out of the gate every 60-90 s, hit the attackers' peasants or an outlying camp
         building, then ride home. The first one comes in the first 2 minutes. Warned 10 s ahead. */
      else if(this.tent&&!this.tent.broken){if(A.next==null)A.next=Math.max(65,96-2*cid);
        const pushers=army.filter(u=>u.type==='pusher');/* spare ladder pushers (beyond 2 kept on the walls) can ride along */
        const pool=melee.concat(pushers.slice(2)).filter(u=>u.order.k!=='advance'&&u.order.k!=='attack'&&u.order.k!=='move').sort((a,b)=>(U[b.type].tags.includes('horse')?1:0)-(U[a.type].tags.includes('horse')?1:0));
        if(!A.warned&&t>=A.next-warnT&&pool.length>=2){A.warned=1;warn('🐎','Enemy sortie incoming!','Riders are gathering at the castle gate. Guard your peasants and camp buildings!')}
        if(t>=A.next){const n=Math.min(pool.length-(pool.length>4?1:0),2+age+(cid>>2)),go=pool.slice(0,Math.max(0,n));
          if(go.length<2)A.next=t+12;
          else{const c={x:go.reduce((a,u)=>a+u.x,0)/go.length,z:go.reduce((a,u)=>a+u.z,0)/go.length};const near=L=>L.sort((a,b)=>D(a,c)-D(b,c))[0];
            const tgt=near(st.units.filter(v=>v.side==='atk'&&this.alive(v)&&this.isW(v)))||near(st.structs.filter(s=>s.side==='atk'&&!s.broken&&!ST[s.type].hq))||this.tent;
            A.next=t+gap+R(-6,6);A.warned=0;A.sortie++;log('raid',go.length);go.forEach(u=>u.order={k:'attack',id:tgt.id,auto:1,raid:1});this.emit({k:'attack',side,n:go.length})}}}}}
  freeWall(){const taken=new Set(this.st.units.filter(u=>u.side==='def'&&u.hp>0).map(u=>x2cx(u.x)+','+z2cz(u.z)));const fr=this.st.cs.ring[3];
    const L=this.st.structs.filter(s=>!s.broken&&s.side==='def'&&(s.type==='wall'||s.type==='tower')&&!taken.has(s.cx+','+s.cz)).sort((a,b)=>Math.abs(a.cz-fr)-Math.abs(b.cz-fr)||Math.abs(a.cx-20)-Math.abs(b.cx-20));return L[Math.floor(Math.random()*Math.min(6,L.length))]}
  /* set up a garrison (AI defender's starting troops, or the player's free starting garrison) */
  garrison(list){Object.entries(list).forEach(([k,n])=>{for(let i=0;i<n;i++){const w=(U[k].tags.includes('ranged')||k==='pusher')?this.freeWall():null;const u=this.spawn(k,'def',w?w.x:R(-6,6),w?w.z:-24+R(-3,3));u.order={k:'hold'}}})}
  /* an AI attacker's opening army, worth about `budget` resources */
  muster(side,budget,pool){const f=this.front(side);let b=budget,i=0;while(b>=40&&i<80){const k=PK(pool);const c=val(U[k].c);i++;if(c>b)continue;b-=c;const p=this.openNear(f.x+R(-14,14),f.z+R(-6,-1),side);const u=this.spawn(k,side,p.x,p.z);u.order={k:'idle'}}}
  heroes(side,list){list.forEach((k,i)=>{const f=this.front(side);const p=this.openNear(f.x-4+i*8,f.z+(side==='atk'?-2:2),side);this.spawn(k,side,p.x,p.z,{order:{k:side==='def'?'hold':'idle'}})})}
  /* ===================== VERA: events, twists, boss ===================== */
  events(dt){const st=this.st,t=st.t;if(st.cart){st.cart.x+=5*dt;if(st.cart.x>40){st.cart=null;this.say('🛒 The supply cart got away.')}}if(st.weather&&t>st.weatherT){this.say(st.weather==='rain'?'🌤️ The rain stops.':st.weather==='fog'?'🌤️ The fog lifts.':'🌤️ The wind dies down.');st.weather=null}
    if(st.pending)return;/* a choice card is waiting for a human */
    if(!st.evDone.dragon&&st.cs.dragon&&t>=150){st.evDone.dragon=1;if(Math.random()<st.cs.dragon)this.dragon()}
    if(t<st.evT)return;st.evT=t+R(45,60);
    const army=s=>this.army(s).reduce((a,u)=>a+val(U[u.type].c),0)+(s==='def'?this.keepHp()*.15:this.tentHp()*.1);
    const behind=army('atk')<army('def')*.8?'atk':army('def')<army('atk')*.8?'def':null;
    const deck=[['rain',3],['fog',2],['wind',2],['reinf',behind?4:1],['sappers',st.cs.id>=2?2:0],['fire',2],['traitor',st.cs.traitor&&!st.evDone.traitor?2:0],['cart',2],['merc',2],['banner',st.evDone.banner?0:.35]];
    let tot=deck.reduce((a,d)=>a+d[1],0),r=Math.random()*tot,pick='rain';for(const[k,w]of deck){r-=w;if(r<=0){pick=k;break}}
    this.card(pick,behind)}
  card(k,behind){const st=this.st,t=st.t,hum=s=>st.ctrl[s]!=='ai';
    const show=(icon,title,text,good)=>this.emit({k:'card',icon,title,text,good});
    switch(k){
      case'rain':st.weather='rain';st.weatherT=t+30;show('🌧️','Rainstorm','Fires go out, oil and fire pots are weaker, arrows fly shorter. 30 s.');break;
      case'fog':st.weather='fog';st.weatherT=t+25;show('🌫️','Thick Fog','Everyone\'s range drops by 40% for 25 s. Get close!');break;
      case'wind':st.weather='wind';st.weatherT=t+25;show('🌬️','Tailwind','The wind is at the attackers\' backs: their arrows and boulders hit 20% harder for 25 s.');break;
      case'reinf':{const s=behind||PK(['atk','def']);const L=s==='atk'?['inf','inf','militia','archer']:['archer','archer','pike','pusher'];
        L.forEach((k2,i)=>st.queue.push({k:k2,side:s,at:t+i*.5}));show(s==='atk'?'🚩':'🛡️','Reinforcements!',`Fresh troops march in for the ${s==='atk'?'ATTACKERS':'DEFENDERS'}.`);break}
      case'sappers':st.queue.push({k:'dig',side:'atk',at:t},{k:'dig',side:'atk',at:t+.6});show('⛏️','Sappers!','Two tunnel diggers join the attack. Watch the courtyard!');break;
      case'fire':{const w=st.structs.filter(s=>!s.broken&&WOOD[s.type]);const sg=st.units.filter(u=>this.alive(u)&&SIEGE[u.type]);
        const pick=Math.random()<.5&&w.length?PK(w):sg.length?PK(sg):w.length?PK(w):null;if(!pick){show('🔥','Sparks','A brazier tips over, but nothing catches.');break}pick.fire=t+18;
        show('🔥','Fire!',pick.cx!=null?`The ${pick.side==='atk'?'attackers\'':'defenders\''} ${ST[pick.type].n.toLowerCase()} is burning! Repairs or rain put it out.`:`A ${U[pick.type].n.toLowerCase()} catches fire!`);break}
      case'traitor':st.evDone.traitor=1;if(hum('def')||hum('atk')){st.pending={k:'traitor',who:hum('def')?'def':'atk'};show('🗝️','A Traitor!',hum('def')?'A guard has been paid to open your gate. Pay 60 gold to catch him, or risk it.':'A guard offers to open the gate for 60 gold.');}
        else this.resolve('traitor',Math.random()<.5);break;
      case'cart':st.cart={id:this.id(),x:-38,z:R(-2,14),t};show('🛒','Supply Cart','A supply cart is crossing the field. Tap it before it leaves: +60 gold, +60 food!');break;
      case'merc':{const s=hum('atk')&&hum('def')?PK(['atk','def']):hum('atk')?'atk':hum('def')?'def':null;if(!s){break}st.pending={k:'merc',who:s};show('🪙','Mercenaries',`Three ${s==='atk'?'crossbowmen':'archers'} will fight for you for 60 gold.`);break}
      case'banner':st.evDone.banner=1;st.banner={x:R(-24,24),z:R(-2,20),t};show('✨','Something glints...','A golden banner lies in the grass. Tap it to claim it!');break}}
  /* a human answers a choice card: yes=true/false */
  resolve(k,yes){const st=this.st,t=st.t,p=st.pending||{who:'def'};st.pending=null;const g=s=>st.res[s];
    if(k==='traitor'){if(p.who==='def'&&st.ctrl.def!=='ai'){if(yes&&g('def').g>=60){g('def').g-=60;this.say('🗝️ Traitor caught! The gate stays shut.')}else this.openGate()}
      else{if(yes&&g('atk').g>=60){g('atk').g-=60;this.openGate()}else this.say('🗝️ You turn the traitor away.')}}
    if(k==='merc'&&yes&&g(p.who).g>=60){g(p.who).g-=60;for(let i=0;i<3;i++)st.queue.push({k:p.who==='atk'?'xbow':'archer',side:p.who,at:t+i*.5})}}
  openGate(){const g=this.st.structs.find(s=>s.type==='gate'&&!s.broken);if(g){g.open=this.st.t+15;this.dirty=1;this.say('🗝️ The traitor opens the GATE for 15 s!');this.emit({k:'gateopen',id:g.id})}}
  /* tap the cart / banner (returns what happened) */
  grab(x,z,side){const st=this.st;if(st.cart&&Math.hypot(st.cart.x-x,st.cart.z-z)<4){st.res[side].g+=60;st.res[side].f+=60;st.cart=null;this.say('🛒 Supplies grabbed! +60 gold, +60 food');return'cart'}
    if(st.banner&&Math.hypot(st.banner.x-x,st.banner.z-z)<3.5){st.banner=null;st.secrets.banner=1;this.say('✨ You found the GOLDEN BANNER!');return'banner'}return null}
  dragon(){const st=this.st;const hit=st.ctrl.def!=='ai'&&st.ctrl.atk==='ai'?'def':st.ctrl.atk!=='ai'&&st.ctrl.def==='ai'?'atk':(this.keepHp()/this.keepMax()>this.tentHp()/this.tentMax()?'def':'atk');
    st.boss={id:'boss',k:'dragon',hp:420,max:420,x:-60,z:0,y:16,a:0,t:st.t,hit,cd:5,leave:st.t+75,tags:['siege']};this.emit({k:'card',icon:'🐉',title:'DRAGON!',text:`A dragon swoops over the battle and breathes fire on the ${hit==='def'?'castle':'attackers'}! Archers and crossbows can shoot it down for a big reward.`});}
  bossStep(dt){const b=this.st.boss,t=this.st.t;b.a+=dt*.35;const leaving=t>b.leave;const cx=0,cz=b.hit==='def'?-14:20,r=24;const tx=leaving?90:cx+Math.cos(b.a)*r,tz=leaving?-40:cz+Math.sin(b.a)*r*.8;
    b.x+=(tx-b.x)*Math.min(1,dt*1.2);b.z+=(tz-b.z)*Math.min(1,dt*1.2);if(leaving&&b.x>70){this.st.boss=null;this.say('🐉 The dragon flies away.');return}
    b.cd-=dt;if(b.cd<=0&&!leaving){b.cd=4.5;const vs=this.st.units.filter(u=>u.side===b.hit&&this.alive(u)&&u.state!=='tunnel');const tg=vs.length?PK(vs):PK(this.st.structs.filter(s=>!s.broken&&s.side===b.hit)||[]);
      if(tg)this.st.proj.push({k:'breath',x0:b.x,z0:b.z,x1:tg.x,z1:tg.z,t0:t,dur:.6,arc:0,y0:16,hit:b.hit});this.emit({k:'roar'})}}
  hurtBoss(n,side){const b=this.st.boss;if(!b)return;b.hp-=n;this.emit({k:'hitB',n:Math.round(n)});if(b.hp<=0){this.st.boss=null;this.st.secrets.dragon=side;this.emit({k:'boom',x:b.x,z:b.z,big:1});this.say(`🐉 The DRAGON is slain by the ${side==='atk'?'attackers':'defenders'}!`);this.emit({k:'slay',side})}}
}
CS2.Sim=Sim;CS2.mult=mult;CS2.val=val;
if(typeof module!=='undefined')module.exports=CS2;
})();

