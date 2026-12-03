(function(){
'use strict';
var S=WD.Sim,TAU=S.TAU,rng=S.rng;

function blob(cx,cy,rx,ry,rot,seed,wob){
  var r=rng(seed||1),n=30,pts=[],p1=r()*TAU,p2=r()*TAU,p3=r()*TAU,cr=Math.cos(rot||0),sr=Math.sin(rot||0);
  for(var i=0;i<n;i++){
    var a=i/n*TAU,k=1+(wob==null?0.16:wob)*(Math.sin(a*3+p1)*0.55+Math.sin(a*5+p2)*0.3+Math.sin(a*8+p3)*0.15);
    var x=Math.cos(a)*rx*k,y=Math.sin(a)*ry*k;
    pts.push([cx+x*cr-y*sr,cy+x*sr+y*cr]);
  }
  return pts;
}
function zb(type,cx,cy,rx,ry,rot,seed,style,wob){return {type:type,pts:blob(cx,cy,rx,ry,rot,seed,wob),style:style||type};}
function zp(type,pts,style){return {type:type,pts:pts,style:style||type};}
function zr(type,pts,w,style){return {type:type,pts:pts,band:true,w:w,style:style||type};}
function T(kind,x,y,r,h,extra){var o={k:'round',kind:kind,x:x,y:y,r:r,h:h};if(extra)for(var k in extra)o[k]=extra[k];return o;}
function SC(kind,n,area,seed,opt){return {scatter:true,kind:kind,n:n,area:area,seed:seed,opt:opt||{}};}
function PYR(x,y,a,h){return {k:'pyr',kind:'pyramid',x:x,y:y,a:a,r:a*1.12,h:h};}
function AN(kind,ax,ay,bx,by,period,r,h,phase,extra){var o={k:'animal',kind:kind,ax:ax,ay:ay,bx:bx,by:by,period:period,r:r,h:h,phase:phase||0};if(extra)for(var k in extra)o[k]=extra[k];return o;}
function WM(x,y,L,w,ph){return {k:'windmill',x:x,y:y,L:L,w:w,ph:ph||0,hubH:11,hubR:2.4};}
function GEY(x,y,r,period,duty,power,phase,hot){return {k:'geyser',x:x,y:y,r:r,period:period,duty:duty,power:power,phase:phase||0,hot:!!hot};}
// a mandatory (mando): a post at (x,y) you must pass on the open side; the miss line runs from the post toward angle a
// (radians) for L metres. Crossing it is out of bounds, and the next throw is from the drop zone dz [x,y] (the real rule).
function MANDO(x,y,a,L,dz){return {k:'mando',kind:'mando',x:x,y:y,mx:Math.cos(a),my:Math.sin(a),L:L||40,r:0.5,h:4,dz:dz};}
// a wind tunnel: a band where the wind is channelled (speed sp toward angle dir)
function TUN(pts,w,dir,sp){return {pts:pts,w:w,dir:dir,sp:sp};}
function GON(y,x0,x1,period,z0,z1,phase){return {k:'gondola',y:y,x0:x0,x1:x1,period:period,z0:z0,z1:z1,r:2.4,phase:phase||0};}

var PAL={
 japan:{ground:'#79ad5b',ground2:'#8dbf69',rough:'#4b7d3d',oob:'#2c5733',water:'#4a9bb0',deep:'#2b6f8a',shore:'#c9d9b0',sand:'#e3d7aa',ice:'#d6ecf4',mud:'#7a5d3a',path:'#d9c9a0',island:'#6aa04f',treeA:'#2f6b3a',treeB:'#5aa14e',cherryA:'#f3a9c0',cherryB:'#ffd9e5',rock:'#9a9a94',sky:'#ffd9c0'},
 giza:{ground:'#d4b676',ground2:'#e0c68a',rough:'#a58b4e',oob:'#b6975a',water:'#37a0a8',deep:'#1f7d8a',shore:'#9bbf6a',sand:'#eed9a2',ice:'#f1ead4',mud:'#8a6a45',path:'#c9a868',island:'#a4b366',treeA:'#3f7a3a',treeB:'#78b24a',rock:'#b09a70',sky:'#ffe2b0'},
 iceland:{ground:'#66795f',ground2:'#788d70',rough:'#4a5b47',oob:'#39463f',water:'#6cc6d8',deep:'#3f9bb8',shore:'#b8e3ea',sand:'#4a4a4e',ice:'#d4ecf6',mud:'#5a5047',path:'#8e9a86',island:'#6b7d63',treeA:'#3d5a40',treeB:'#5b7d5a',rock:'#3d3d42',sky:'#d9ecff'},
 serengeti:{ground:'#b2a65a',ground2:'#c4ba6a',rough:'#8a8a3f',oob:'#7f7740',water:'#5f9a90',deep:'#3d7a73',shore:'#c9b77a',sand:'#d9c78a',ice:'#e8e0c8',mud:'#85633f',path:'#cdb77c',island:'#9aa14c',treeA:'#4a6b2e',treeB:'#7da548',rock:'#8d7d65',sky:'#ffe0a8'},
 amazon:{ground:'#9a7d52',ground2:'#a98c5f',rough:'#215e2e',oob:'#103a1c',water:'#6e6a3c',deep:'#4b4b2a',shore:'#4d7d3a',sand:'#cdb98a',ice:'#dfe9d8',mud:'#6b4f2f',path:'#a98c5f',island:'#3f8f3a',treeA:'#144d25',treeB:'#2e8a3c',rock:'#6f7468',sky:'#e0f2c8'},
 alps:{ground:'#6f9f55',ground2:'#7fb260',rough:'#4e7c40',oob:'#34573a',water:'#58a6c9',deep:'#2f7ea6',shore:'#bcd9c5',sand:'#cfc9b4',ice:'#e3f1f8',mud:'#6e5a3e',path:'#b9b08c',island:'#6f9f55',treeA:'#1f4d34',treeB:'#3a7a4e',rock:'#8c9096',sky:'#d6ebff'},
 outback:{ground:'#c0683b',ground2:'#cf7a49',rough:'#8d6a3a',oob:'#a05430',water:'#4aa0b8',deep:'#2f7b92',shore:'#d9a36a',sand:'#e2a56c',ice:'#f2ede4',mud:'#7a4a2c',path:'#b9663a',island:'#b97a45',treeA:'#6b8a4a',treeB:'#a9b87a',rock:'#a4492b',sky:'#ffd2a0'},
 kinder:{ground:'#7cbc52',ground2:'#8ccb62',rough:'#5aa043',oob:'#43803c',water:'#4b88b8',deep:'#2f6590',shore:'#a6cf7a',sand:'#e0d3a2',ice:'#dcecf4',mud:'#7a5d3a',path:'#d3c79a',island:'#7cbc52',treeA:'#2d6d37',treeB:'#5ba04c',rock:'#9a9a94',sky:'#e6f1ff'},
 hawaii:{ground:'#4f8c4a',ground2:'#5c9a52',rough:'#2e6a3a',oob:'#1d85ad',water:'#2294bd',deep:'#14688f',shore:'#e6d9ab',sand:'#e8dbae',ice:'#e6e6e6',mud:'#5a4630',path:'#34343a',island:'#3a3a40',treeA:'#2d7a3e',treeB:'#5cae4c',rock:'#2f2e33',lava:'#ff5a1f',sky:'#ffe8c8'}
};

function XP(base,o){var r={},k;for(k in base)r[k]=base[k];for(k in o)r[k]=o[k];return r;}
PAL.patagonia=XP(PAL.alps,{ground:'#8a9a58',ground2:'#9aab68',rough:'#6b7a45',oob:'#4f5c3a',water:'#4fb8c8',deep:'#2a8aa6',sky:'#d9ecff'});
PAL.aegean=XP(PAL.kinder,{ground:'#cdc4a4',ground2:'#d9d1b2',rough:'#a89f7e',oob:'#8c8468',water:'#2a8ed6',deep:'#14609e',shore:'#e8e1c6',sky:'#d8efff',treeA:'#4f7a3d',treeB:'#7da84f'});
PAL.bali=XP(PAL.amazon,{ground:'#6f9a3f',ground2:'#7fae4a',rough:'#2e6e34',oob:'#12401f',water:'#7bbf9a',deep:'#3d8f6e',mud:'#6b4a2a',path:'#b89a68',sky:'#e8f5d0'});

PAL.fjord=XP(PAL.alps,{ground:'#5f8f4e',ground2:'#6fa05a',rough:'#47703c',water:'#2f6f93',deep:'#1c4a6b',shore:'#a9c4c8',sky:'#d3dde6'});
PAL.links=XP(PAL.kinder,{ground:'#a3b660',ground2:'#b4c872',rough:'#7d8a3e',oob:'#5e6b34',water:'#4f7f8f',deep:'#33606f',sand:'#e8dcae',sky:'#dfe6df'});
PAL.andes=XP(PAL.alps,{ground:'#7ea35a',ground2:'#8eb468',rough:'#5c7e45',oob:'#3b5a3a',path:'#c4b28a',rock:'#8a8478',sky:'#e3efe4'});
PAL.medina=XP(PAL.giza,{ground:'#cf9a67',ground2:'#dba878',rough:'#a8764a',oob:'#9a6a40',water:'#3fa6b5',deep:'#277c8c',sand:'#ecd2a2',path:'#d9b484',sky:'#f6e2c4'});
PAL.halong=XP(PAL.bali,{ground:'#78a85a',ground2:'#88b86a',water:'#3f9a9a',deep:'#217373',shore:'#b8d2b0',sky:'#dfeee8',rock:'#a6a89a'});
PAL.nz=XP(PAL.alps,{ground:'#7aab52',ground2:'#8bbc62',rough:'#57873f',water:'#3aa0c0',deep:'#1f7a99',sky:'#dcecf8'});
PAL.banff=XP(PAL.alps,{ground:'#6a9a5c',ground2:'#7aab6a',rough:'#45703f',water:'#35b7b0',deep:'#1f8a88',ice:'#dff0f6',sky:'#d9e8f4'});
PAL.greenland=XP(PAL.iceland,{ground:'#c9d6dc',ground2:'#d7e3e8',rough:'#9fb0b8',oob:'#7f929c',water:'#3d7f9f',deep:'#265f7d',ice:'#e6f4fa',sky:'#e1ecf2'});
PAL.tuscany=XP(PAL.kinder,{ground:'#a9b562',ground2:'#bcc774',rough:'#8a8f48',oob:'#6e7a3a',water:'#5a8fa5',deep:'#3c6c82',sky:'#f3ead2'});
PAL.yucatan=XP(PAL.amazon,{ground:'#86904f',ground2:'#96a05f',water:'#2fa6a0',deep:'#177670',shore:'#6e8a4a',sky:'#e4efd6'});
PAL.reef=XP(PAL.aegean,{ground:'#d9d2a8',ground2:'#e4ddb8',water:'#2fc4c8',deep:'#1590a8',shore:'#f1ecc8',sand:'#f0e6b8',sky:'#d2f2f6'});
PAL.cappadocia=XP(PAL.giza,{ground:'#c9a678',ground2:'#d6b588',rough:'#a2825a',oob:'#92744e',water:'#4a98a8',rock:'#b79a78',sky:'#f2dcc0'});

PAL.lofoten=XP(PAL.fjord,{ground:'#6d9c5a',ground2:'#7dab66',water:'#2a8fb0',deep:'#155f80',shore:'#c9d6c8',sky:'#dde8f0'});
PAL.moher=XP(PAL.links,{ground:'#7fae55',ground2:'#8fbe62',rough:'#5f8a3f',oob:'#4d6b3a',water:'#3f6f86',deep:'#244f66',sky:'#dfe6ea'});
PAL.uyuni=XP(PAL.greenland,{ground:'#e6e9ea',ground2:'#f1f3f4',rough:'#a8996f',oob:'#b4bcc2',water:'#9fd0e6',deep:'#78b2cf',shore:'#ffffff',sand:'#efe8d6',island:'#b8a57a',sky:'#e8f2fa'});
PAL.petra=XP(PAL.medina,{ground:'#d4a07a',ground2:'#deae88',rough:'#b07a56',oob:'#8a4f3a',rock:'#b06a50',sky:'#f6dfc8'});
var HOLES=[
/* 1 KYOTO */
{id:'kyoto',code:'KIX',city:'Kyoto',country:'Japan',flag:'JP',lon:135.8,lat:35.0,par:3,w:70,h:118,tee:[35,109],basket:[38,17],
 wind:{dir:0.1,speed:1.8,ph:0.4},weather:'petals',pal:PAL.japan,tag:'Temple gardens and a koi pond.',
 zones:[zb('water',19,62,12.5,9,-0.25,3,'pond'),zb('water',56,31,6.5,4.6,0.5,9,'pond'),zr('grass',[[50,69],[52,98]],0.01,'path')].slice(0,2),
 obs:[T('pagoda',51,57,3.3,15),T('taiko',31,40,1.5,2.2,{bump:1}),T('taiko',46,44,1.5,2.2,{bump:1}),
  T('lantern',33,96,0.7,1.7,{light:[9,'#ffb45a']}),T('lantern',40,96,0.7,1.7,{light:[9,'#ffb45a']}),T('lantern',24,46,0.7,1.7,{light:[9,'#ffb45a']}),T('lantern',47,72,0.7,1.7,{light:[9,'#ffb45a']}),T('lantern',34,24,0.7,1.7,{light:[9,'#ffb45a']}),
  T('cherry',29,22,1.5,8),T('cherry',47,24,1.5,8),
  SC('cherry',14,[2,22,15,100],11,{r:[1.1,1.7],h:[7,10]}),SC('cherry',12,[56,38,68,100],12,{r:[1.1,1.7],h:[7,10]}),SC('bamboo',18,[53,64,67,92],13,{r:[0.5,0.8],h:[9,12]})],
 coins:[[35,86,5],[36,62,8],[37,38,6]],strays:[[62,102],[6,32]]},
/* 2 GIZA */
{id:'giza',code:'CAI',city:'Giza',country:'Egypt',flag:'EG',lon:31.1,lat:29.9,par:4,w:84,h:150,tee:[42,142],basket:[30,15],
 wind:{dir:0.6,speed:2.8,ph:1.1},weather:'dust',pal:PAL.giza,tag:'Three pyramids and a very patient camel.',
 zones:[zb('sand',60,102,15,9,0.4,21,'dune'),zb('sand',20,76,12,8,-0.3,22,'dune'),zb('sand',48,44,15,7,0.1,23,'dune'),zb('rough',70,60,8,10,0,24,'scrub'),zb('rough',10,112,8,12,0,25,'scrub'),zb('rough',60,12,9,6,0,26,'scrub'),zb('water',52,30,9,7,0.2,27,'oasis')],
 obs:[PYR(20,100,13,40),PYR(63,68,10,32),PYR(37,52,6,16),T('sphinx',51,120,4,7),
  T('palm',44,24,1.2,10),T('palm',60,22,1.2,10),T('palm',62,36,1.2,10),T('palm',43,36,1.2,10),T('palm',54,41,1.2,10),
  AN('camel',10,128,72,128,24,1.8,2.8,0),AN('camel',12,62,28,56,15,1.8,2.8,1.4),
  SC('rock',10,[2,20,82,140],31,{r:[0.7,1.4],h:[1,2.4]}),SC('cactus',8,[2,20,82,140],32,{r:[0.6,0.8],h:[2.4,3.4]})],
 coins:[[40,120,5],[34,80,16],[31,40,9]],strays:[[74,100],[6,40]]},
/* 3 REYKJAVIK */
{id:'iceland',code:'KEF',city:'Reykjavik',country:'Iceland',flag:'IS',lon:-21.9,lat:64.1,par:3,w:70,h:122,tee:[35,114],basket:[36,17],
 wind:{dir:0.05,speed:6,ph:2.2},weather:'snow',pal:PAL.iceland,tag:'A frozen lake, hot geysers and a stiff Atlantic wind.',
 zones:[zb('ice',32,62,18,24,0.1,41,'frozen'),zb('water',60,42,10,15,0,42,'lagoon'),zb('rough',12,84,9,10,0,43,'moss')],
 obs:[GEY(47,78,2.6,7,0.28,30,1.5),GEY(19,38,2.6,9,0.3,30,4),
  SC('basalt',16,[3,26,19,102],44,{r:[0.8,1.8],h:[1.5,3.4]}),SC('boulder',6,[50,60,68,110],45,{r:[1,1.8],h:[2,3.2]}),
  T('boulder',31,30,1.8,3),T('boulder',42,27,1.4,2.6),SC('pine',6,[3,6,20,24],46,{r:[1,1.4],h:[5,7]})],
 coins:[[35,98,5],[38,64,9],[36,40,6]],strays:[[6,66],[64,92]]},
/* 4 SERENGETI */
{id:'serengeti',code:'JRO',city:'Serengeti',country:'Tanzania',flag:'TZ',lon:37.0,lat:-3.4,par:4,w:90,h:148,tee:[28,140],basket:[66,16],
 wind:{dir:0.8,speed:3.5,ph:0.3},weather:'pollen',pal:PAL.serengeti,tag:'Acacias, mud wallows and a very slow elephant.',
 zones:[zb('water',46,76,12,8,0.3,51,'waterhole'),zb('mud',62,102,11,7,0.2,52,'wallow'),zb('mud',28,52,9,6,0,53,'wallow'),zb('rough',76,66,8,12,0,54,'scrub'),zb('rough',12,100,8,14,0,55,'scrub')],
 obs:[T('kopje',63,56,6,9),T('acacia',58,24,2.1,9),T('acacia',74,26,2.1,9),T('acacia',66,34,2.1,9),
  SC('acacia',9,[4,24,42,128],56,{r:[1.7,2.4],h:[7,10]}),SC('acacia',9,[44,40,86,130],57,{r:[1.7,2.4],h:[7,10]}),
  AN('elephant',58,100,80,86,32,2.6,3.8,0),AN('elephant',16,92,36,102,28,2.6,3.8,1.2),AN('zebra',48,120,74,120,13,1.1,1.8,0.6),AN('zebra',44,44,20,40,11,1.1,1.8,2)],
 coins:[[30,118,5],[46,56,9],[62,34,7]],strays:[[82,114],[8,30]]},
/* 5 AMAZON */
{id:'amazon',code:'MAO',city:'Amazon Basin',country:'Brazil',flag:'BR',lon:-60.0,lat:-3.1,par:4,w:80,h:156,tee:[20,148],basket:[56,16],base:'rough',
 wind:{dir:2.2,speed:1.4,ph:0.9},weather:'rain',pal:PAL.amazon,tag:'Stay on the trail. The jungle keeps what it catches.',
 zones:[zr('water',[[0,74],[28,78],[56,72],[80,76]],11,'river'),
  zr('grass',[[20,148],[26,130],[40,112],[44,96],[40,84],[39,62],[46,44],[56,28],[56,16]],23,'trail'),
  zr('grass',[[40,67],[40,82]],5,'bridge'),zb('grass',22,76,2.4,1.9,0,61,'lily'),zb('grass',55,73,2.4,2,0,62,'lily'),zb('grass',64,75,2.1,1.8,0,63,'lily'),zb('grass',12,79,2,1.7,0,64,'lily')],
 obs:[T('mushroom',31,42,1.8,2.2,{bump:1}),T('mushroom',58,98,1.8,2.2,{bump:1}),T('mushroom',20,112,1.8,2.2,{bump:1}),
  SC('jungle',80,[0,4,80,152],65,{r:[1.8,3],h:[10,16],clear:[{pts:[[20,148],[26,130],[40,112],[44,96],[40,84],[39,62],[46,44],[56,28],[56,16]],w:21}],gap:0.5}),
  SC('jungle',14,[30,24,70,60],66,{r:[1.2,2],h:[8,12],clear:[{pts:[[56,28],[56,16]],w:10}]})],
 coins:[[24,126,5],[41,100,5],[41,72,8],[48,40,7],[56,24,6]],strays:[[6,120],[70,40],[66,120]]},
/* 6 ALPS */
{id:'alps',code:'ZRH',city:'Zermatt',country:'Switzerland',flag:'CH',lon:7.7,lat:46.0,par:4,w:80,h:150,tee:[24,142],basket:[58,14],
 wind:{dir:Math.PI,speed:6.5,ph:3},weather:'snow',pal:PAL.alps,tag:'A ravine, a cable car and a crosswind off the glacier.',
 zones:[zr('void',[[0,90],[24,82],[50,88],[80,78]],14,'ravine'),zr('grass',[[55,74],[57,100]],5,'bridge'),zb('rough',64,120,9,9,0,71,'scrub'),zb('rough',14,60,8,10,0,72,'scrub')],
 obs:[GON(48,4,76,18,13,23,0),T('chalet',12,112,4.4,7),T('chalet',66,104,4.4,7),T('chalet',70,36,4.4,7),
  AN('cow',36,122,54,128,40,1.5,1.7,0.3),AN('cow',28,40,46,34,44,1.5,1.7,2),
  SC('pine',26,[2,20,22,142],73,{r:[1.1,1.7],h:[9,14]}),SC('pine',24,[58,24,79,134],74,{r:[1.1,1.7],h:[9,14]}),SC('boulder',8,[20,100,60,140],75,{r:[0.9,1.6],h:[1.6,3]})],
 coins:[[30,116,5],[54,90,7],[56,50,18]],strays:[[8,80],[72,66]]},
/* 7 ULURU */
{id:'outback',code:'AYQ',city:'Uluru',country:'Australia',flag:'AU',lon:131.0,lat:-25.3,par:4,w:92,h:146,tee:[22,138],basket:[68,16],
 wind:{dir:0.9,speed:4,ph:1.9},weather:'dust',pal:PAL.outback,tag:'One enormous rock, hopping kangaroos and long red shadows.',
 zones:[zb('ice',26,84,13,7,0.2,81,'salt'),zb('rough',72,112,9,8,0,82,'scrub'),zb('rough',12,50,8,9,0,83,'scrub'),zb('rough',42,24,10,6,0,84,'scrub'),zb('rough',82,60,6,10,0,85,'scrub')],
 obs:[T('uluru',58,78,17,34),
  SC('termite',10,[3,24,89,134],86,{r:[0.7,1.1],h:[1.8,2.8]}),SC('gum',14,[3,24,89,134],87,{r:[1.2,1.9],h:[7,10]}),SC('rock',8,[3,24,89,134],88,{r:[0.8,1.4],h:[1.2,2.2]}),
  AN('kangaroo',8,122,40,102,7.5,1.0,2.1,0),AN('kangaroo',84,50,62,30,8.5,1.0,2.1,1.7),AN('kangaroo',16,40,32,64,6.8,1.0,2.1,3)],
 coins:[[28,116,5],[38,66,10],[60,40,8]],strays:[[84,126],[8,86]]},
/* 8 KINDERDIJK */
{id:'kinderdijk',code:'AMS',city:'Kinderdijk',country:'Netherlands',flag:'NL',lon:4.6,lat:51.9,par:3,w:72,h:122,tee:[36,114],basket:[34,17],
 wind:{dir:-0.45,speed:4.4,ph:2.6},weather:'leaves',pal:PAL.kinder,tag:'Four windmills and a bicycle-width bridge.',
 zones:[zr('water',[[0,92],[72,92]],6,'canal'),zr('water',[[53,28],[53,91]],5,'canal'),zr('water',[[0,46],[41,46]],5,'canal'),
  zr('grass',[[36,86],[36,98]],5,'bridge'),zr('grass',[[46,62],[60,62]],5,'bridge'),zr('grass',[[24,40],[24,52]],5,'bridge'),
  zb('rough',14,104,9,7,0.1,91,'tulip'),zb('rough',62,74,7,11,0,92,'tulip'),zb('rough',18,24,8,6,0,93,'tulip')],
 obs:[WM(19,68,9,0.9,0),WM(62,42,9,-0.8,1),WM(35,32,8,1.0,2),
  SC('poplar',16,[2,10,70,112],94,{r:[0.7,1],h:[11,15],gap:3}),T('lantern',34,100,0.6,1.6,{light:[8,'#ffd27a']})],
 coins:[[36,100,4],[34,70,7],[34,44,6]],strays:[[66,100],[6,70]]},
/* 9 HAWAII */
{id:'hawaii',code:'HNL',city:'Kilauea',country:'USA',flag:'US',lon:-157.9,lat:21.3,par:5,w:90,h:200,tee:[40,192],basket:[56,18],
 wind:{dir:2.6,speed:4.6,ph:0.7},weather:'embers',pal:PAL.hawaii,tag:'Lava rivers, fire fountains and the Pacific on your right.',
 zones:[zr('sand',[[72,0],[70,22],[64,48],[72,76],[66,108],[74,140],[68,172],[76,200]],5,'beach'),
  zp('water',[[73,-2],[92,-2],[92,202],[78,202],[70,172],[76,140],[68,108],[74,76],[66,48],[72,22]],'ocean'),
  zr('lava',[[0,150],[20,143],[44,152],[70,142]],8,'lava'),zr('lava',[[0,72],[26,79],[46,66],[70,72]],9,'lava'),
  zr('grass',[[31,136],[31,162]],5,'bridge'),zr('grass',[[42,58],[42,84]],5,'bridge'),
  zb('rough',20,112,10,14,0,101,'scrub'),zb('rough',52,32,9,10,0,102,'scrub'),zb('rough',14,182,9,8,0,103,'scrub')],
 obs:[T('volcano',12,30,9,36,{light:[30,'#ff6a2a']}),GEY(30,114,3,8,0.3,30,2,true),GEY(58,44,3,9,0.3,30,5,true),
  T('tiki',25,100,1.1,3.5,{bump:1,light:[8,'#ff8a3a']}),T('tiki',47,104,1.1,3.5,{bump:1,light:[8,'#ff8a3a']}),T('tiki',34,28,1.1,3.5,{bump:1,light:[8,'#ff8a3a']}),
  SC('palm',30,[2,8,66,190],104,{r:[1,1.5],h:[8,11],gap:2}),SC('rock',12,[2,8,66,190],105,{r:[0.8,1.5],h:[1.2,2.4]})],
 coins:[[38,170,5],[32,126,8],[34,98,6],[42,40,8],[50,28,5]],strays:[[8,170],[62,118]]}
,
/* 10 PATAGONIA */
{id:'patagonia',code:'PUQ',city:'Patagonia',country:'Chile',flag:'CL',lon:-72.9,lat:-50.9,par:4,w:88,h:156,tee:[30,148],basket:[62,16],
 wind:{dir:3.0,speed:7.2,ph:0.5},weather:'dust',pal:PAL.patagonia,tag:'Granite towers, a glacial lake and wind that never asked permission.',
 zones:[zb('water',58,92,17,12,0.3,111,'lake'),zb('sand',32,72,9,5,0,112,'gravel'),zb('rough',16,112,9,11,0,113,'scrub'),zb('rough',72,46,9,8,0,114,'scrub'),zb('rough',20,36,8,9,0,115,'scrub'),zr('void',[[0,52],[32,56]],7,'crevasse')],
 obs:[T('boulder',46,122,2.6,4.5),T('boulder',24,92,2.8,4.8),T('boulder',72,66,2.4,4.2),
  SC('pine',30,[2,18,86,140],116,{r:[1.1,1.7],h:[9,13]}),SC('boulder',9,[2,18,86,140],117,{r:[0.9,1.6],h:[1.6,3]})],
 coins:[[32,126,5],[36,90,8],[56,50,8],[62,28,6]],strays:[[6,120],[80,100]]},
/* 11 SANTORINI */
{id:'santorini',code:'JTR',city:'Santorini',country:'Greece',flag:'GR',lon:25.4,lat:36.4,par:3,w:76,h:128,tee:[26,120],basket:[50,16],
 wind:{dir:-0.3,speed:5,ph:1.4},weather:'pollen',pal:PAL.aegean,tag:'White chalets, a caldera cliff and a bridge you will not want to miss.',
 zones:[zp('water',[[60,40],[80,40],[80,132],[64,132],[58,102],[62,70]],'sea'),zr('void',[[0,62],[34,58],[52,66]],8,'caldera'),zr('grass',[[24,50],[24,76]],5,'bridge'),zb('sand',34,102,7,5,0.2,121,'beach'),zb('rough',14,34,8,8,0,122,'scrub')],
 obs:[T('chalet',12,96,4.4,7),T('chalet',46,86,4.4,7),T('chalet',22,28,4.4,7),WM(36,40,8,0.9,1),
  SC('poplar',14,[2,10,58,118],123,{r:[0.7,1],h:[10,14],gap:2}),SC('rock',8,[2,10,58,118],124,{r:[0.8,1.4],h:[1.2,2.2]})],
 coins:[[26,100,5],[24,64,10],[44,36,7]],strays:[[6,80],[56,112]]},
/* 12 BALI */
{id:'bali',code:'DPS',city:'Bali',country:'Indonesia',flag:'ID',lon:115.2,lat:-8.7,par:4,w:80,h:144,tee:[22,136],basket:[60,16],
 wind:{dir:2.2,speed:2.6,ph:2.0},weather:'rain',pal:PAL.bali,tag:'Rice terraces, temple guardians and an afternoon downpour.',
 zones:[zb('mud',50,100,14,8,0.2,131,'paddy'),zb('mud',26,64,12,7,-0.3,132,'paddy'),zb('water',58,56,8,6,0.1,133,'pond'),zb('rough',14,100,8,10,0,134,'scrub'),zb('rough',64,26,8,8,0,135,'scrub')],
 obs:[T('tiki',40,118,1.1,3.5,{bump:1,light:[8,'#ff8a3a']}),T('tiki',30,80,1.1,3.5,{bump:1,light:[8,'#ff8a3a']}),T('tiki',48,40,1.1,3.5,{bump:1,light:[8,'#ff8a3a']}),
  T('lantern',22,128,0.7,1.7,{light:[9,'#ffb45a']}),T('lantern',58,26,0.7,1.7,{light:[9,'#ffb45a']}),
  SC('palm',28,[2,14,78,132],136,{r:[1,1.5],h:[8,11],gap:2}),SC('jungle',12,[2,14,78,132],137,{r:[1.4,2.2],h:[9,13],gap:2})],
 coins:[[24,118,5],[40,94,6],[52,60,9],[58,32,6]],strays:[[6,60],[72,110]]},
/* 13 GEIRANGER */
{id:'fjord',code:'OSL',city:'Geiranger',country:'Norway',flag:'NO',lon:7.2,lat:62.1,par:4,w:78,h:146,tee:[20,138],basket:[52,16],
 wind:{dir:1.9,speed:5.2,ph:0.6},weather:'rain',pal:PAL.fjord,tag:'A fjord on your right, a waterfall ravine ahead and rain off the glacier.',
 zones:[zr('water',[[80,150],[74,110],[78,70],[68,34],[76,0]],12,'fjord'),zr('void',[[0,92],[28,84],[46,90]],9,'ravine'),zr('grass',[[34,80],[36,98]],5,'bridge'),zb('rough',12,42,9,10,0,131,'scrub'),zb('rough',58,120,8,8,0,132,'scrub')],
 obs:[T('chalet',58,100,4.4,7),T('chalet',14,118,4.4,7),AN('cow',24,126,44,120,36,1.5,1.7,0.2),
  SC('pine',22,[2,20,18,140],133,{r:[1.1,1.7],h:[9,14]}),SC('pine',20,[38,20,62,136],134,{r:[1.1,1.7],h:[9,14]}),SC('boulder',8,[18,100,56,140],135,{r:[0.9,1.6],h:[1.6,3]})],
 coins:[[24,116,5],[36,70,12],[50,40,8]],strays:[[8,60],[64,80]]},
/* 14 ST ANDREWS */
{id:'links',code:'EDI',city:'St Andrews',country:'Scotland',flag:'GB',lon:-2.8,lat:56.3,par:4,w:90,h:140,tee:[18,132],basket:[66,16],
 wind:{dir:-0.8,speed:7.5,ph:2.2},weather:'leaves',pal:PAL.links,tag:'Pot bunkers, a burn and a wind that never stops.',
 zones:[zr('water',[[0,96],[28,88],[52,100],[90,92]],4,'canal'),zr('grass',[[42,92],[46,108]],5,'bridge'),zb('sand',34,60,3.2,2.4,0.3,141,'beach'),zb('sand',52,50,3,2.2,0.1,142,'beach'),zb('sand',60,72,3.4,2.6,0.6,143,'beach'),zb('sand',26,34,3,2.4,0.2,144,'beach'),zb('sand',70,38,3.2,2.4,0.9,145,'beach'),zb('sand',44,118,3,2.2,0.2,146,'beach'),zb('rough',8,60,8,26,0,147,'scrub'),zb('rough',82,86,8,24,0,148,'scrub'),zb('rough',50,24,10,6,0,149,'scrub')],
 obs:[T('boulder',30,106,1.3,1.6),T('boulder',60,100,1.3,1.6),T('boulder',74,56,1.3,1.6),SC('rock',10,[10,14,80,126],150,{r:[0.7,1.1],h:[1,1.8]})],
 coins:[[22,116,5],[46,80,6],[62,40,8]],strays:[[6,30],[84,116]]},
/* 15 MACHU PICCHU */
{id:'andes',code:'CUZ',city:'Machu Picchu',country:'Peru',flag:'PE',lon:-72.5,lat:-13.2,par:3,w:64,h:120,tee:[32,112],basket:[32,16],
 wind:{dir:0.9,speed:5.0,ph:1.0},weather:'leaves',pal:PAL.andes,tag:'Stone terraces, a narrow ridge and a long way down on both sides.',
 zones:[zp('void',[[0,0],[15,0],[17,40],[12,80],[16,120],[0,120]],'ravine'),zp('void',[[64,0],[49,0],[47,40],[52,80],[48,120],[64,120]],'ravine'),zb('rough',32,56,6,5,0,151,'scrub')],
 obs:[PYR(24,60,5,9),T('boulder',40,86,1.5,2),T('boulder',24,34,1.5,2),AN('cow',26,92,40,96,22,1.5,1.7,0.5),AN('cow',40,40,28,36,26,1.5,1.7,1.6)],
 coins:[[32,96,5],[30,64,8],[34,36,6]],strays:[[20,100],[44,50]]},
/* 16 MARRAKECH */
{id:'medina',code:'RAK',city:'Marrakech',country:'Morocco',flag:'MA',lon:-8.0,lat:31.6,par:4,w:76,h:132,tee:[16,124],basket:[58,16],
 wind:{dir:0.4,speed:3.4,ph:2.5},weather:'dust',pal:PAL.medina,tag:'A courtyard fountain, a maze of rooftops and a patient camel.',
 zones:[zb('water',40,70,6.5,5,0.2,161,'pond'),zb('sand',64,100,10,8,0.3,162,'dune'),zb('sand',12,50,8,10,0,163,'dune'),zb('rough',58,40,7,7,0,164,'scrub')],
 obs:[T('chalet',30,100,4.4,7),T('chalet',52,86,4.4,7),T('chalet',22,64,4.4,7),T('chalet',58,56,4.4,7),T('chalet',34,36,4.4,7),T('palm',44,106,1.2,10),T('palm',10,88,1.2,10),T('palm',66,70,1.2,10),T('palm',48,24,1.2,10),AN('camel',6,76,70,80,20,1.8,2.8,0.4),SC('palm',8,[2,10,74,120],165,{r:[1,1.3],h:[9,11]})],
 coins:[[18,106,5],[36,84,6],[52,40,9]],strays:[[70,120],[8,30]]},
/* 17 HALONG BAY */
{id:'halong',code:'HAN',city:'Ha Long Bay',country:'Vietnam',flag:'VN',lon:107.1,lat:20.9,par:4,w:80,h:150,tee:[16,142],basket:[56,16],
 wind:{dir:1.2,speed:3.2,ph:0.8},weather:'rain',pal:PAL.halong,tag:'Limestone towers and a chain of islands. Mind the water.',
 zones:[zp('water',[[0,30],[80,30],[80,128],[0,128]],'lagoon'),zb('grass',26,108,10,7,0.2,171,'lily'),zb('grass',54,88,11,7,0.1,172,'lily'),zb('grass',24,66,11,7,0.3,173,'lily'),zb('grass',56,46,11,7,0.2,174,'lily')],
 obs:[T('basalt',20,106,2.2,16),T('basalt',58,86,2.2,18),T('basalt',28,64,2.2,15),T('basalt',60,44,2.2,17),T('jungle',48,110,1.4,8),T('jungle',12,70,1.4,8),SC('jungle',10,[2,2,78,28],175,{r:[1.1,1.5],h:[8,12]})],
 coins:[[26,108,5],[54,88,7],[56,46,9]],strays:[[6,140],[72,100]]},
/* 18 QUEENSTOWN */
{id:'nz',code:'ZQN',city:'Queenstown',country:'New Zealand',flag:'NZ',lon:168.7,lat:-45.0,par:4,w:84,h:146,tee:[66,138],basket:[26,16],
 wind:{dir:-1.2,speed:4.4,ph:1.6},weather:'pollen',pal:PAL.nz,tag:'A glacial lake, a braided river and hills that roll your disc away.',
 zones:[zb('water',14,76,16,40,0.1,181,'lagoon'),zr('water',[[44,50],[60,64],[84,58]],5,'canal'),zr('grass',[[62,52],[64,68]],5,'bridge'),zb('rough',64,100,9,8,0,182,'scrub'),zb('rough',48,28,10,6,0,183,'scrub')],
 obs:[SC('pine',20,[34,70,82,134],184,{r:[1.1,1.7],h:[9,14]}),SC('pine',14,[34,10,80,44],185,{r:[1.1,1.7],h:[9,14]}),AN('cow',60,116,76,110,34,1.5,1.7,0.1),AN('cow',44,90,56,96,40,1.5,1.7,1.2),T('boulder',50,64,1.6,2.4)],
 hills:[{x:52,y:104,s:10,a:2.2},{x:44,y:40,s:9,a:-2.0},{x:70,y:78,s:8,a:1.4}],
 coins:[[62,116,5],[56,74,7],[34,34,8]],strays:[[78,20],[8,130]]},
/* 19 BANFF */
{id:'banff',code:'YYC',city:'Banff',country:'Canada',flag:'CA',lon:-115.6,lat:51.2,par:5,w:90,h:172,tee:[20,164],basket:[66,14],
 wind:{dir:2.6,speed:4.0,ph:3.1},weather:'snow',pal:PAL.banff,tag:'A frozen lake, a turquoise lake and pine forest all the way.',
 zones:[zb('ice',50,98,18,24,0.1,191,'frozen'),zb('water',66,44,11,8,0.2,192,'lagoon'),zb('rough',14,100,9,14,0,193,'scrub'),zb('rough',74,140,9,9,0,194,'scrub'),zb('rough',30,34,8,7,0,195,'scrub')],
 obs:[SC('pine',34,[2,20,26,160],196,{r:[1.1,1.7],h:[10,15],gap:2}),SC('pine',34,[70,70,88,160],197,{r:[1.1,1.7],h:[10,15],gap:2}),SC('pine',16,[28,14,60,34],198,{r:[1.1,1.7],h:[10,15]}),T('chalet',22,128,4.4,7),AN('cow',40,132,60,138,38,1.5,1.7,0.9)],
 coins:[[24,148,5],[44,122,6],[52,70,8],[62,34,10]],strays:[[8,60],[80,100]]},
/* 20 ILULISSAT */
{id:'greenland',code:'GOH',city:'Ilulissat',country:'Greenland',flag:'GL',lon:-51.1,lat:69.2,par:3,w:70,h:110,tee:[30,102],basket:[40,16],
 wind:{dir:0.2,speed:8.0,ph:1.4},weather:'snow',pal:PAL.greenland,tag:'Slick ice, a snow bridge over a crevasse and a howling wind.',
 zones:[zb('ice',20,70,13,16,0.2,201,'frozen'),zb('ice',54,40,12,14,0.1,202,'frozen'),zr('void',[[0,66],[30,60],[70,70]],4,'ravine'),zr('grass',[[46,58],[48,76]],5,'bridge'),zb('rough',58,86,8,8,0,203,'scrub')],
 obs:[T('boulder',34,88,1.6,2.4),T('basalt',22,34,1.8,6),T('basalt',58,24,1.8,6),T('boulder',48,50,1.5,2.2),SC('rock',10,[4,10,66,98],204,{r:[0.8,1.4],h:[1,2.2]})],
 coins:[[30,88,5],[44,66,10],[40,34,6]],strays:[[8,100],[62,100]]},
/* 21 TUSCANY */
{id:'tuscany',code:'FLR',city:'Val d\'Orcia',country:'Italy',flag:'IT',lon:11.6,lat:43.1,par:4,w:80,h:138,tee:[20,130],basket:[56,16],
 wind:{dir:-0.6,speed:3.0,ph:0.2},weather:'petals',pal:PAL.tuscany,tag:'Cypress lanes, vineyard rows and rolling gold hills.',
 zones:[zr('rough',[[8,96],[40,92]],7,'tulip'),zr('rough',[[44,60],[76,54]],7,'tulip'),zb('water',60,92,8,6,0.2,211,'pond'),zb('rough',16,40,9,8,0,212,'scrub')],
 obs:[T('poplar',30,118,0.9,13),T('poplar',34,108,0.9,13),T('poplar',38,98,0.9,13),T('poplar',46,40,0.9,13),T('poplar',50,30,0.9,13),T('chalet',66,114,4.4,7),T('chalet',14,64,4.4,7),SC('poplar',12,[2,8,78,128],213,{r:[0.8,1],h:[11,14],gap:2})],
 hills:[{x:38,y:78,s:10,a:2.0},{x:64,y:34,s:9,a:-1.8},{x:20,y:100,s:8,a:1.6}],
 coins:[[24,112,5],[42,84,6],[54,44,8]],strays:[[72,126],[6,60]]},
/* 22 YUCATAN */
{id:'yucatan',code:'CUN',city:'Chichen Itza',country:'Mexico',flag:'MX',lon:-88.6,lat:20.7,par:4,w:76,h:134,tee:[18,126],basket:[56,16],
 wind:{dir:0.7,speed:3.0,ph:2.2},weather:'rain',pal:PAL.yucatan,tag:'A temple, a sacred cenote in the fairway and jungle all around.',
 zones:[zb('water',38,72,13,13,0,221,'pond'),zb('void',38,72,7,7,0,222,'ravine'),zb('mud',62,100,9,6,0,223,'wallow'),zb('mud',14,44,7,6,0,224,'wallow')],
 obs:[PYR(60,48,9,18),SC('jungle',30,[2,10,26,120],225,{r:[1.1,1.6],h:[8,12]}),SC('jungle',26,[54,70,74,126],226,{r:[1.1,1.6],h:[8,12]}),T('basalt',24,86,1.6,4)],
 coins:[[22,108,5],[36,50,10],[54,30,7]],strays:[[8,20],[70,116]]},
/* 23 GREAT BARRIER */
{id:'reef',code:'CNS',city:'Great Barrier Reef',country:'Australia',flag:'AU',lon:146.3,lat:-17.0,par:3,w:74,h:120,tee:[24,112],basket:[50,16],
 wind:{dir:1.8,speed:6.0,ph:0.5},weather:'none',pal:PAL.reef,tag:'Sand cays across a turquoise sea. A long carry and no safety net.',
 zones:[zp('water',[[0,26],[74,26],[74,104],[0,104]],'lagoon'),zb('sand',30,84,6,4,0.2,231,'beach'),zb('sand',52,66,6,4,0.4,232,'beach'),zb('sand',28,46,6,4,0.1,233,'beach'),zb('sand',58,40,5,3.4,0.3,234,'beach')],
 obs:[T('palm',30,84,1.1,9),T('palm',52,66,1.1,9),T('palm',28,46,1.1,9),T('palm',58,40,1.1,9),T('tiki',60,100,1.3,3),SC('palm',8,[2,2,72,24],235,{r:[1,1.3],h:[9,11]})],
 coins:[[26,98,5],[38,64,9],[48,34,8]],strays:[[6,110],[68,110]]},
/* 24 CAPPADOCIA */
{id:'cappadocia',code:'NAV',city:'Cappadocia',country:'Turkey',flag:'TR',lon:34.8,lat:38.6,par:4,w:84,h:146,tee:[20,138],basket:[62,16],
 wind:{dir:0.3,speed:3.6,ph:1.9},weather:'dust',pal:PAL.cappadocia,tag:'Fairy chimneys and hot-air balloons drifting across the line.',
 zones:[zb('sand',60,100,10,8,0.4,241,'dune'),zb('rough',16,70,8,12,0,242,'scrub'),zb('rough',70,44,8,10,0,243,'scrub'),zb('mud',40,60,6,4,0,244,'wallow')],
 obs:[T('kopje',30,110,2.0,12),T('kopje',50,92,2.2,14),T('kopje',24,80,2.0,11),T('kopje',58,66,2.2,14),T('kopje',34,40,2.0,12),T('kopje',50,26,2.0,11),GON(70,4,80,22,14,24,0),GON(112,4,80,26,12,22,0.5),SC('rock',10,[4,10,80,134],245,{r:[0.8,1.4],h:[1,2.4]})],
 coins:[[22,120,5],[40,84,7],[56,42,9]],strays:[[78,120],[6,40]]},
/* 25 LOFOTEN */
{id:'lofoten',code:'BOO',city:'Lofoten',country:'Norway',flag:'NO',lon:13.6,lat:68.2,par:3,w:74,h:120,tee:[28,112],basket:[46,22],
 wind:{dir:-2.6,speed:5,ph:0.9},weather:'rain',pal:PAL.lofoten,tag:'An island green in a cold bay. Carry the water, or lay up on the rocks to the left.',
 zones:[zp('water',[[15,12],[74,6],[74,78],[42,84],[12,72],[17,42]],'lagoon'),zb('grass',46,23,10,7.5,0.2,251,'isle'),zb('sand',30,88,11,3.5,0.1,252,'beach'),zb('rough',6,30,5,10,0,253,'scrub')],
 obs:[T('chalet',8,98,4.4,7),T('chalet',62,98,4.4,7),T('boulder',8,52,1.6,2.4),SC('rock',8,[2,86,72,118],254,{r:[0.7,1.3],h:[1,2]}),SC('pine',6,[1,2,12,40],255,{r:[1,1.4],h:[7,10]})],
 coins:[[30,94,5],[38,52,10],[46,30,6]],strays:[[4,64],[68,104]]},
/* 26 VICTORIA FALLS */
{id:'vicfalls',code:'VFA',city:'Victoria Falls',country:'Zambia',flag:'ZM',lon:25.9,lat:-17.9,par:4,w:86,h:150,tee:[20,142],basket:[58,18],
 wind:{dir:-1.2,speed:3.4,ph:1.7},weather:'rain',pal:PAL.serengeti,tag:'Carry the Zambezi just above the falls. Long is dry; short is a swim.',
 zones:[zr('water',[[0,86],[30,80],[60,84],[86,78]],11,'canal'),zr('void',[[80,0],[84,40],[80,78]],7,'ravine'),zb('rough',12,110,9,10,0,261,'scrub'),zb('rough',40,40,9,7,0,262,'scrub'),zb('sand',66,108,8,5,0.3,263,'dune')],
 obs:[AN('elephant',8,124,40,128,34,2.2,3.5,0),SC('acacia',12,[2,96,74,132],264,{r:[1.4,1.9],h:[7,9]}),SC('acacia',10,[2,10,74,70],265,{r:[1.4,1.9],h:[7,9]}),T('termite',30,104,1.2,2.4)],
 coins:[[24,120,5],[40,84,11],[52,40,8]],strays:[[4,40],[70,130]]},
/* 27 GRAND CANYON */
{id:'canyon',code:'FLG',city:'Grand Canyon',country:'USA',flag:'US',lon:-112.1,lat:36.1,par:4,w:84,h:150,tee:[42,142],basket:[42,18],
 wind:{dir:-1.4,speed:2.4,ph:0.3},weather:'dust',pal:PAL.outback,tag:'A wind tunnel between the rims: halfway down the hole the canyon wind pours straight across.',
 zones:[zr('void',[[4,0],[9,50],[4,100],[9,150]],12,'ravine'),zr('void',[[80,0],[75,50],[80,100],[75,150]],12,'ravine'),zb('rough',30,112,8,7,0,271,'scrub'),zb('sand',56,48,7,5,0.3,272,'dune')],
 tunnels:[TUN([[0,76],[84,76]],26,0,7)],
 obs:[T('kopje',26,90,2.4,14),T('kopje',58,64,2.4,14),T('kopje',30,40,2.2,12),SC('cactus',10,[16,90,68,138],273,{r:[0.6,0.8],h:[2.4,3.4]}),SC('rock',8,[16,10,68,140],274,{r:[0.7,1.3],h:[1,2.2]})],
 coins:[[42,120,5],[44,76,9],[42,36,7]],strays:[[20,130],[64,20]]},
/* 28 PETRA */
{id:'petra',code:'AQJ',city:'Petra',country:'Jordan',flag:'JO',lon:35.4,lat:30.3,par:4,w:76,h:146,tee:[38,138],basket:[38,16],
 wind:{dir:-1.57,speed:1.6,ph:2.4},weather:'dust',pal:PAL.petra,tag:'Through the Siq: the rock walls are out of bounds, the wind funnels down the gorge, and a mando says pass left of the Treasury.',
 zones:[zp('oob',[[0,0],[20,0],[16,40],[23,80],[17,120],[22,146],[0,146]]),zp('oob',[[76,0],[58,0],[62,40],[54,80],[60,120],[55,146],[76,146]]),zb('sand',36,100,7,4,0,281,'dune')],
 tunnels:[TUN([[38,128],[40,90],[36,50],[38,22]],26,-1.57,4)],
 obs:[MANDO(39,58,0,22,[31,52]),SC('rock',30,[0,0,22,146],282,{r:[1,2],h:[3,7],ob:1}),SC('rock',30,[54,0,76,146],283,{r:[1,2],h:[3,7],ob:1}),AN('camel',28,112,46,116,24,1.8,2.8,0.6),T('boulder',44,80,1.4,2)],
 coins:[[38,118,5],[30,60,8],[38,30,6]],strays:[[26,20],[48,132]]},
/* 29 LAKE BLED */
{id:'bled',code:'LJU',city:'Lake Bled',country:'Slovenia',flag:'SI',lon:14.1,lat:46.4,par:3,w:76,h:118,tee:[38,110],basket:[40,25],
 wind:{dir:0.4,speed:2.6,ph:1.2},weather:'leaves',pal:PAL.alps,tag:'A chapel on an island in an alpine lake. Land on the island, or play it safe down the pier.',
 zones:[zb('water',38,48,31,30,0,291,'lagoon',0.08),zb('grass',40,27,11,8,0.1,292,'isle'),zr('grass',[[38,80],[39,50]],3.4,'bridge')],
 obs:[T('chalet',31,22,2.4,6),SC('pine',14,[1,2,10,100],293,{r:[1.1,1.6],h:[9,13]}),SC('pine',14,[66,2,75,100],294,{r:[1.1,1.6],h:[9,13]}),T('chalet',8,104,4.4,7)],
 coins:[[38,92,5],[40,60,9],[44,32,6]],strays:[[6,10],[70,108]]},
/* 30 GUILIN */
{id:'guilin',code:'KWL',city:'Guilin',country:'China',flag:'CN',lon:110.3,lat:25.3,par:4,w:82,h:146,tee:[18,138],basket:[54,22],
 wind:{dir:1.4,speed:3.0,ph:0.6},weather:'rain',pal:PAL.halong,tag:'The Li River on the right, an out-of-bounds bamboo fence on the left and karst towers in between.',
 zones:[zr('water',[[66,146],[74,100],[62,70],[70,30],[82,0]],10,'canal'),zr('oob',[[2,0],[6,50],[3,100],[7,146]],7),zb('mud',30,96,9,6,0.2,301,'paddy'),zb('mud',46,62,8,5,0.3,302,'paddy')],
 obs:[T('basalt',28,118,2.4,16),T('basalt',48,90,2.4,18),T('basalt',26,56,2.2,15),T('basalt',42,38,2.2,16),SC('bamboo',16,[10,10,58,140],303,{r:[0.5,0.8],h:[9,12]}),AN('cow',20,80,36,76,30,1.5,1.7,0.8)],
 coins:[[22,120,5],[38,80,8],[50,34,7]],strays:[[12,20],[56,130]]},
/* 31 ERG CHEBBI */
{id:'erg',code:'ERH',city:'Erg Chebbi',country:'Morocco',flag:'MA',lon:-4.0,lat:31.1,par:4,w:88,h:176,tee:[22,168],basket:[64,16],
 wind:{dir:2.8,speed:4.4,ph:1.1},weather:'dust',pal:PAL.giza,tag:'A long par 4 over a sea of dunes that kick your disc downhill, and an oasis guarding the basket.',
 zones:[zb('sand',40,132,15,9,0.3,311,'dune'),zb('sand',62,96,13,8,-0.2,312,'dune'),zb('sand',28,64,14,8,0.4,313,'dune'),zb('water',52,32,7,5,0.1,314,'oasis'),zb('rough',74,140,8,10,0,315,'scrub')],
 hills:[{x:40,y:132,s:12,a:3.0},{x:62,y:96,s:11,a:-2.6},{x:28,y:64,s:12,a:2.8},{x:66,y:56,s:9,a:-2.2},{x:20,y:100,s:9,a:2.0}],
 obs:[AN('camel',8,150,60,156,28,1.8,2.8,0),AN('camel',30,82,72,78,26,1.8,2.8,1.1),T('palm',46,26,1.2,10),T('palm',60,24,1.2,10),T('palm',56,40,1.2,10),SC('rock',6,[2,20,86,160],316,{r:[0.7,1.2],h:[1,2]})],
 coins:[[26,150,5],[40,110,9],[50,70,10],[60,30,6]],strays:[[80,100],[6,40]]},
/* 32 CLIFFS OF MOHER */
{id:'moher',code:'SNN',city:'Cliffs of Moher',country:'Ireland',flag:'IE',lon:-9.4,lat:52.97,par:4,w:86,h:144,tee:[24,136],basket:[58,18],
 wind:{dir:0.15,speed:6.8,ph:2.0},weather:'rain',pal:PAL.moher,tag:'Cliffs over the Atlantic, a wind that leans toward the edge and an out-of-bounds stone wall on the left.',
 zones:[zp('water',[[86,0],[76,0],[70,30],[76,70],[68,110],[74,144],[86,144]],'sea'),zr('void',[[74,144],[68,110],[76,70],[70,30],[76,0]],5,'ravine'),zp('oob',[[0,0],[12,0],[9,60],[14,100],[0,100]]),zb('rough',30,96,9,7,0,321,'scrub'),zb('rough',44,52,8,6,0,322,'scrub')],
 obs:[SC('rock',12,[0,0,13,100],323,{r:[0.8,1.3],h:[1.2,2],ob:1}),T('boulder',36,120,1.4,2),T('boulder',52,76,1.4,2),AN('cow',18,120,34,116,32,1.5,1.7,0.3),T('chalet',22,30,3.4,6)],
 coins:[[30,118,5],[46,80,7],[54,34,8]],strays:[[20,110],[50,10]]},
/* 33 ROTORUA */
{id:'rotorua',code:'ROT',city:'Rotorua',country:'New Zealand',flag:'NZ',lon:176.2,lat:-38.1,par:4,w:80,h:140,tee:[40,132],basket:[40,18],
 wind:{dir:0.9,speed:3.2,ph:0.4},weather:'none',pal:PAL.nz,tag:'Bubbling mud pools, three geysers that keep their own time and steam drifting over the fairway.',
 zones:[zb('mud',26,98,9,6,0.2,331,'wallow'),zb('mud',56,80,10,6,-0.3,332,'wallow'),zb('mud',30,48,8,5,0.4,333,'wallow'),zb('water',60,34,8,6,0.2,334,'lagoon'),zb('rough',10,60,7,14,0,335,'scrub')],
 obs:[GEY(42,96,2.6,8,0.3,30,0.5),GEY(36,66,2.6,7,0.28,30,3.1),GEY(48,40,2.4,9,0.3,30,5.2),SC('pine',14,[2,10,16,130],336,{r:[1.1,1.6],h:[9,13]}),SC('pine',14,[66,60,78,130],337,{r:[1.1,1.6],h:[9,13]}),SC('boulder',6,[16,20,64,120],338,{r:[0.8,1.3],h:[1.2,2]})],
 hills:[{x:40,y:76,s:9,a:-1.8},{x:24,y:30,s:8,a:1.6}],
 coins:[[40,114,5],[42,80,11],[40,34,7]],strays:[[6,20],[72,40]]},
/* 34 OKAVANGO */
{id:'okavango',code:'MUB',city:'Okavango Delta',country:'Botswana',flag:'BW',lon:22.9,lat:-19.3,par:4,w:84,h:146,tee:[20,138],basket:[62,20],
 wind:{dir:-0.9,speed:3.6,ph:2.8},weather:'pollen',pal:PAL.serengeti,tag:'Hop the delta: three grassy islands, papyrus channels and elephants on the far bank.',
 zones:[zp('water',[[0,38],[84,34],[84,112],[0,118]],'lagoon'),zb('grass',30,98,11,8,0.2,341,'isle'),zb('grass',58,72,12,8,0.1,342,'isle'),zb('grass',30,52,11,7,0.3,343,'isle'),zb('rough',70,104,7,5,0,344,'scrub')],
 obs:[AN('elephant',8,22,46,26,36,2.2,3.5,0),T('acacia',30,98,1.6,8),T('acacia',58,72,1.6,8),T('palm',30,52,1.2,9),SC('acacia',8,[2,2,80,30],345,{r:[1.4,1.8],h:[7,9]}),SC('acacia',6,[2,122,80,144],346,{r:[1.4,1.8],h:[7,9]})],
 coins:[[24,124,5],[30,98,8],[58,72,9],[44,30,6]],strays:[[78,130],[4,10]]},
/* 35 MONUMENT VALLEY */
{id:'monument',code:'PGA',city:'Monument Valley',country:'USA',flag:'US',lon:-110.1,lat:37.0,par:5,w:90,h:182,tee:[20,174],basket:[70,16],
 wind:{dir:0.5,speed:4.2,ph:1.5},weather:'dust',pal:PAL.outback,tag:'Red buttes, a long dirt road and a mando halfway: pass right of the marker.',
 zones:[zr('grass',[[20,170],[34,130],[56,96],[66,50],[70,20]],6,'trail'),zb('rough',12,120,8,14,0,351,'scrub'),zb('rough',80,70,8,14,0,352,'scrub'),zb('sand',40,60,8,5,0.2,353,'dune')],
 obs:[T('uluru',62,136,6,14),T('uluru',24,78,6,16),T('kopje',72,96,2.4,14),T('kopje',50,36,2.2,12),MANDO(48,104,3.14159,52,[56,98]),SC('cactus',10,[4,20,86,170],354,{r:[0.6,0.8],h:[2.4,3.4]}),SC('rock',8,[4,20,86,170],355,{r:[0.7,1.3],h:[1,2.2]})],
 coins:[[30,150,5],[54,100,9],[62,60,10],[68,30,6]],strays:[[86,150],[6,30]]},
/* 36 ARASHIYAMA */
{id:'arashiyama',code:'UKY',city:'Arashiyama',country:'Japan',flag:'JP',lon:135.67,lat:35.02,par:3,w:66,h:118,tee:[33,110],basket:[33,18],
 wind:{dir:-1.57,speed:1.4,ph:0.7},weather:'leaves',pal:PAL.japan,tag:'A bamboo lane: the forest on both sides is out of bounds, and the wind gusts through a gap halfway.',
 zones:[zp('oob',[[0,0],[21,0],[24,58],[19,118],[0,118]]),zp('oob',[[66,0],[45,0],[42,58],[47,118],[66,118]]),zr('grass',[[33,104],[33,26]],4,'trail')],
 tunnels:[TUN([[0,60],[66,60]],12,3.14159,5)],
 obs:[SC('bamboo',60,[0,0,22,118],361,{r:[0.5,0.8],h:[9,13],ob:1,gap:0.4}),SC('bamboo',60,[44,0,66,118],362,{r:[0.5,0.8],h:[9,13],ob:1,gap:0.4}),T('lantern',27,90,0.7,1.7,{light:[9,'#ffb45a']}),T('lantern',39,40,0.7,1.7,{light:[9,'#ffb45a']})],
 coins:[[33,92,5],[33,60,8],[33,30,6]],strays:[[28,10],[38,114]]},
/* 37 FAROE */
{id:'faroe',code:'FAE',city:'Sorvagsvatn',country:'Faroe Islands',flag:'FO',lon:-7.3,lat:62.1,par:4,w:80,h:150,tee:[20,142],basket:[56,20],
 wind:{dir:-0.4,speed:7.0,ph:0.2},weather:'rain',pal:PAL.fjord,tag:'A lake that hangs over the sea cliffs, hills that roll you toward it and wind straight off the North Atlantic.',
 zones:[zb('water',38,86,30,11,-0.35,371,'lagoon'),zr('void',[[44,0],[80,34]],6,'ravine'),zb('rough',14,50,8,10,0,372,'scrub'),zb('rough',66,120,8,9,0,373,'scrub')],
 hills:[{x:26,y:118,s:10,a:-2.4},{x:58,y:58,s:9,a:2.4},{x:30,y:40,s:8,a:-1.6}],
 obs:[T('chalet',8,128,3.4,6),T('boulder',34,62,1.6,2.4),T('boulder',48,110,1.4,2),SC('rock',10,[2,20,78,140],374,{r:[0.7,1.3],h:[1,2]}),AN('cow',60,134,74,130,30,1.5,1.7,0.4)],
 coins:[[24,122,5],[40,86,12],[52,40,8]],strays:[[6,80],[72,60]]},
/* 38 UYUNI */
{id:'uyuni',code:'UYU',city:'Salar de Uyuni',country:'Bolivia',flag:'BO',lon:-67.5,lat:-20.1,par:4,w:92,h:186,tee:[46,178],basket:[46,16],base:'hard',
 wind:{dir:0.7,speed:5.2,ph:2.2},weather:'none',pal:PAL.uyuni,tag:'A salt flat as wide as the sky: slick ground that keeps rolling, mirror puddles and a cactus island halfway.',
 zones:[zb('rough',42,96,15,10,0.2,381,'scrub'),zb('water',24,140,8,5,0.4,382,'lagoon'),zb('water',66,120,9,5,-0.2,383,'lagoon'),zb('water',30,52,8,5,0.1,384,'lagoon'),zb('water',62,40,7,4,0.5,385,'lagoon')],
 obs:[SC('cactus',14,[30,88,56,106],386,{r:[0.6,0.9],h:[3,4.4],gap:1.6}),T('boulder',40,96,1.8,3),T('boulder',48,100,1.4,2.4)],
 coins:[[46,156,5],[42,96,12],[46,40,8]],strays:[[86,170],[6,20]]},
/* 39 CINQUE TERRE */
{id:'cinque',code:'GOA',city:'Cinque Terre',country:'Italy',flag:'IT',lon:9.7,lat:44.1,par:3,w:72,h:120,tee:[48,112],basket:[30,22],
 wind:{dir:3.0,speed:4.0,ph:1.0},weather:'petals',pal:PAL.aegean,tag:'Vineyard terraces over the sea. The mando at the chapel says pass on the sea side.',
 zones:[zp('water',[[0,0],[17,0],[13,60],[19,120],[0,120]],'sea'),zr('rough',[[22,86],[72,80]],3.2,'tulip'),zr('rough',[[22,66],[72,62]],3.2,'tulip'),zr('rough',[[22,46],[72,44]],3.2,'tulip'),zb('sand',18,104,5,3,0.4,391,'beach')],
 hills:[{x:50,y:70,s:10,a:2.2}],
 obs:[MANDO(38,56,0,34,[29,50]),T('chalet',46,52,3.6,7),T('chalet',58,100,4.4,7),SC('poplar',6,[60,4,70,110],392,{r:[0.8,1],h:[10,13]})],
 coins:[[44,96,5],[30,56,9],[30,32,6]],strays:[[66,20],[24,112]]},
];

function ok(h,x,y,r){
  var t=S.terrainAt(h,x,y);
  return !(t==='water'||t==='lava'||t==='void'||t==='oob');
}
function nearBand(x,y,bands,pad){
  if(!bands)return false;
  for(var i=0;i<bands.length;i++){if(S.polyDist(x,y,bands[i].pts)<bands[i].w/2+pad)return true;}
  return false;
}
function bboxOf(pts,pad){var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(var i=0;i<pts.length;i++){var p=pts[i];if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1];}return [x0-pad,y0-pad,x1+pad,y1+pad];}

function compile(def,idx){
  var h={};for(var k in def)h[k]=def[k];
  h.wind={dir:def.wind.dir,ph:def.wind.ph,speed:Math.max(3,def.wind.speed*1.4)};h.index=idx;h.base=def.base||'grass';h.capR=1.1;h.windK=0.95;
  h.tee={x:def.tee[0],y:def.tee[1]};h.basket={x:def.basket[0],y:def.basket[1]};
  if(def.tunnels)h.tunnels=def.tunnels.map(function(t){return {pts:t.pts,w:t.w,dir:t.dir,sp:t.sp,bb:bboxOf(t.pts,t.w/2+0.5)};});
  h.zones=def.zones.map(function(z){var o={type:z.type,pts:z.pts,band:!!z.band,w:z.w||0,style:z.style};o.bb=bboxOf(z.pts,z.band?z.w/2+0.5:0.5);return o;});
  // obstacles
  var r=rng(1000+idx*77);
  var obs=[];
  def.obs.forEach(function(o){if(!o.scatter){var c={};for(var k in o)c[k]=o[k];obs.push(c);}});
  def.obs.forEach(function(o){
    if(!o.scatter)return;
    var rr=rng(o.seed),op=o.opt,a=o.area,placed=0,tries=0,gap=op.gap==null?1.0:op.gap;
    while(placed<o.n&&tries<o.n*60){
      tries++;
      var x=a[0]+rr()*(a[2]-a[0]),y=a[1]+rr()*(a[3]-a[1]);
      var rad=(op.r?op.r[0]+rr()*(op.r[1]-op.r[0]):1.2),ht=(op.h?op.h[0]+rr()*(op.h[1]-op.h[0]):8);
      if(op.ob?S.terrainAt(h,x,y)!=='oob':!ok(h,x,y,rad))continue;
      if(Math.hypot(x-h.tee.x,y-h.tee.y)<11||Math.hypot(x-h.basket.x,y-h.basket.y)<6.5)continue;
      if(nearBand(x,y,op.clear,rad))continue;
      var bad=false;
      for(var i=0;i<obs.length;i++){var q=obs[i];if(q.k==='round'||q.k==='pyr'){var rq=q.r;if(Math.hypot(x-q.x,y-q.y)<rad+rq+gap){bad=true;break;}}else if(q.k==='windmill'&&Math.hypot(x-q.x,y-q.y)<q.L+rad){bad=true;break;}}
      if(bad)continue;
      // stay off the tee-to-basket spawn pad
      obs.push({k:'round',kind:o.kind,x:x,y:y,r:rad,h:ht,v:Math.floor(rr()*4)});placed++;
    }
  });
  // staggered gates across the tee-to-basket line: you have to bend the shot around them
  var GATE=['cherry','rock','basalt','acacia','jungle','pine','boulder','poplar','basalt','pine','boulder','palm'][idx%12];
  // holes after the first 24 take their gate trees from their own scenery (the first tree-like scatter kind)
  if(idx>=24&&idx<200){var own=null;def.obs.forEach(function(o){if(!own&&o.scatter&&!o.opt.ob&&['pine','palm','acacia','jungle','poplar','bamboo','cherry','basalt','boulder','rock','cactus'].indexOf(o.kind)>=0)own=o.kind;});GATE=!own||own==='rock'||own==='cactus'?'boulder':own;}
  var gx=h.basket.x-h.tee.x,gy=h.basket.y-h.tee.y,gl=Math.hypot(gx,gy),ux=gx/gl,uy=gy/gl,nx2=-uy,ny2=ux;
  [[0.3,-1],[0.52,1],[0.74,-1]].filter(function(gw,i){return !def.tutorial&&!def.custom&&!(idx===7&&i===1);}).forEach(function(gw){
    var cxg=h.tee.x+ux*gl*gw[0],cyg=h.tee.y+uy*gl*gw[0];
    for(var gi=-4;gi<=1;gi++){
      var lat=(gi*3.5+(gw[1]>0?-0.4:0.4))*(gw[1]),px=cxg+nx2*lat,py=cyg+ny2*lat;
      if(!ok(h,px,py,2.4))continue;
      var clash=false;for(var qi=0;qi<obs.length;qi++){var qq=obs[qi];if(qq.k==='round'&&Math.hypot(px-qq.x,py-qq.y)<qq.r+2.4){clash=true;break;}}
      if(clash)continue;
      obs.push({k:'round',kind:GATE,x:px,y:py,r:2.4,h:20,v:(gi+3)%4,gate:1});
    }
  });
  obs.forEach(function(o,i){
    if(o.v==null)o.v=i%4;
    o.reach=(o.r||o.L||o.a||3)+2;
    if(o.k==='windmill')o.reach=o.L+3;
    if(o.k==='geyser')o.reach=o.r+1;
    if(o.k==='mando')o.reach=o.L+2;
    o.id=i;
  });
  // the guardian: a bird (or drone) that circles the basket, so the shot has to be timed
  var GK=['crane','vulture','puffin','eagle','macaw','drone','cockatoo','stork','wisp','condor','gull','kingfisher'];
  var gdir=idx%2?-1:1;
  if(!def.tutorial&&!def.custom)obs.push({k:'orbiter',kind:GK[idx%GK.length],x:h.basket.x,y:h.basket.y,cx:h.basket.x,cy:h.basket.y,rx:3.4+0.1*(idx%3),ry:3.0,w:gdir*(1.0+0.07*(idx%9)),ph:idx*1.7,r:1.5,z0:0.25,z1:4.2,reach:12,id:obs.length,v:0});
  h.obs=obs;
  // sparkle points for water / lava
  var sr=rng(77+idx);
  h.sparks=[];
  h.zones.forEach(function(z,zi){
    if(z.type!=='water'&&z.type!=='lava'&&z.type!=='ice')return;
    var n=Math.min(70,Math.round((z.bb[2]-z.bb[0])*(z.bb[3]-z.bb[1])/18)),t=0;
    while(n>0&&t<n*40){t++;var x=z.bb[0]+sr()*(z.bb[2]-z.bb[0]),y=z.bb[1]+sr()*(z.bb[3]-z.bb[1]);if(S.terrainAt(h,x,y)===z.type){h.sparks.push({x:x,y:y,ph:sr()*TAU,sp:0.6+sr()*1.4,type:z.type,len:0.5+sr()*1.3});n--;}}
  });
  h.coins=(def.coins||[]).map(function(c,i){return {x:c[0],y:c[1],z:c[2],taken:false,ph:i};});
  h.strays=(def.strays||[]).map(function(c){return {x:c[0],y:c[1],taken:false};});
  h.length=Math.hypot(h.tee.x-h.basket.x,h.tee.y-h.basket.y);
  // gentle hills and dips: discs roll downhill, uphill lies lose power
  var hr=rng(5000+idx*31+Math.round(h.w)),nh=3+Math.floor(h.w*h.h/4200);h.hills=[];
  for(var hi=0;hi<nh;hi++){var hx=6+hr()*(h.w-12),hy=10+hr()*(h.h-20);if(Math.hypot(hx-h.basket.x,hy-h.basket.y)<7)continue;var tz=S.terrainAt(h,hx,hy);if(tz==='water'||tz==='lava'||tz==='void'||tz==='oob')continue;
    h.hills.push({x:hx,y:hy,s:4.5+hr()*4.5,a:(hr()<0.55?1:-1)*(1.0+hr()*1.5)});}
  if(def.hills)h.hills=def.hills;
  return h;
}

/* ---------- procedural courses (daily and random) ---------- */
var NAMES=[['Lisbon','Portugal','LIS','Tram bells and tiled rooftops above the Tagus.',-9.1,38.7],['Oslo','Norway','OSL','Fjord light and pine-scented fairways.',10.7,59.9],['Quito','Ecuador','UIO','Thin air, high up, with volcanoes watching.',-78.5,-0.2],['Hanoi','Vietnam','HAN','Lake mist, scooters in the distance, and a patient old banyan.',105.8,21.0],['Cusco','Peru','CUZ','Stone terraces and llamas on the course edge.',-72,-13.5],['Tromso','Norway','TOS','Arctic dusk with the aurora just out of reach.',18.9,69.6],['Nairobi','Kenya','NBO','Open savanna on the edge of the city.',36.8,-1.3],['Reykjanes','Iceland','KEF','Black lava rock, steam vents and a salty wind.',-22.6,63.9],['Marrakesh','Morocco','RAK','Palm groves and rose-coloured walls.',-8,31.6],['Hobart','Australia','HBA','Cool harbour air and gum trees.',147.3,-42.9],['Banff','Canada','YYC','Rockies on every side and elk on the fairway.',-115.6,51.2],['Cartagena','Colombia','CTG','Walled city, warm sea breeze.',-75.5,10.4],['Kathmandu','Nepal','KTM','Prayer flags snapping in the valley wind.',85.3,27.7],['Dubrovnik','Croatia','DBV','Terracotta roofs over the Adriatic.',18.1,42.6],['Queenstown','New Zealand','ZQN','Lakeside course under jagged peaks.',168.7,-45],['Zanzibar','Tanzania','ZNZ','Spice-scented coast with coral-stone walls.',39.2,-6.2],['Havana','Cuba','HAV','Faded colonial grandeur and a sea-spray breeze.',-82.4,23.1],['Tbilisi','Georgia','TBS','Old town balconies above the river bend.',44.8,41.7],['Ulaanbaatar','Mongolia','ULN','Steppe grass rolling to the horizon.',106.9,47.9],['Valparaiso','Chile','VAP','Colourful hillside houses over a windy port.',-71.6,-33]];
function genDef(seed,n){
  var r=rng(seed*7919+n*104729+13),ti=Math.floor(r()*HOLES.length),th=HOLES[ti],nm=NAMES[(Math.floor(r()*NAMES.length)+n*7)%NAMES.length];
  var w=68+Math.floor(r()*22),hh=100+Math.floor(r()*64),tx=w*(0.3+r()*0.4),bx=w*(0.22+r()*0.56),by=14+r()*8,ty=hh-9;
  var len=Math.hypot(tx-bx,ty-by),par=len<108?3:(len<150?4:5);
  var zones=[];
  function away(x,y,pad){return Math.hypot(x-tx,y-ty)>pad+8&&Math.hypot(x-bx,y-by)>pad+7;}
  function place(type,count,rx0,rx1,ry0,ry1,t0,t1,lat0,lat1){var tries=0,made=0;while(made<count&&tries++<40){var t=t0+r()*(t1-t0),sd=r()<0.5?-1:1,lat=sd*(lat0+r()*(lat1-lat0)),cx=tx+(bx-tx)*t+lat,cy=ty+(by-ty)*t,rx=rx0+r()*(rx1-rx0),ry=ry0+r()*(ry1-ry0);
    if(cx<rx+3||cx>w-rx-3||cy<ry+3||cy>hh-ry-3||!away(cx,cy,Math.max(rx,ry)))continue;
    zones.push(zb(type,cx,cy,rx,ry,r()*3,Math.floor(r()*900)+1,type==='water'?'pond':(type==='sand'?'dune':'scrub')));made++;}}
  place('water',1+Math.floor(r()*2),6,12,4.5,8.5,0.28,0.72,3,13);
  place('sand',1+Math.floor(r()*2),6,12,4,7,0.2,0.85,4,16);
  place('rough',1+Math.floor(r()*2),6,13,5,10,0.15,0.9,5,18);
  var kinds=[];th.obs.forEach(function(o){if(o.scatter&&kinds.indexOf(o)<0)kinds.push(o);});
  var obs=[];kinds.forEach(function(o,i){obs.push(SC(o.kind,Math.max(6,Math.round(o.n*(0.8+r()*0.7)*hh/110)),[3,20,w-3,hh-12],Math.floor(r()*9000)+i,o.opt));});
  var c=[];for(var ci=0;ci<3;ci++){var t=0.2+ci*0.28+r()*0.1;c.push([tx+(bx-tx)*t+(r()-.5)*6,ty+(by-ty)*t,4+r()*8]);}
  var cnt={};zones.forEach(function(z){cnt[z.type]=(cnt[z.type]||0)+1;});
  var bits=[];if(cnt.water)bits.push(cnt.water>1?'two ponds':'a pond to carry or skirt');if(cnt.sand)bits.push(cnt.sand>1?'bunkers on both sides':'a sand trap');if(cnt.rough)bits.push('thick rough');
  var tag=nm[3]+' '+Math.round(len)+' m, par '+par+(bits.length?' with '+bits.join(', ').replace(/, ([^,]*)$/,' and $1'):'')+'.';
  return {id:th.id,gen:true,themeIdx:ti,code:nm[2],city:nm[0],country:nm[1],flag:'',lon:nm[4],lat:nm[5],par:par,w:w,h:hh,tee:[tx,ty],basket:[bx,by],
   wind:{dir:r()*TAU,speed:1.5+r()*4,ph:r()*6},weather:th.weather,pal:th.pal,tag:tag,zones:zones,obs:obs,coins:c,strays:[],dTime:(5+r()*18)%24};
}
function genCourse(seed,count){var out=[];for(var i=0;i<count;i++){var d=genDef(seed,i),h=compile(d,12*(10+i)+d.themeIdx);h.gen=true;h.dTime=d.dTime;out.push(h);}return out;}


/* ---------- tutorial holes ---------- */
var TUT_DEFS=[
{id:'tut1',code:'PRC',city:'Training Ground',country:'Practice',flag:'XX',lon:-98,lat:39,par:3,w:70,h:112,tee:[35,102],basket:[37,18],tutorial:true,tut:true,
 wind:{dir:0.2,speed:1.2,ph:0.4},weather:'leaves',pal:PAL.kinder,tag:'A quiet practice hole with every hazard in miniature.',
 zones:[zb('water',17,64,11,8,-0.2,201,'pond'),zb('sand',55,48,9,6,0.3,202,'dune'),zb('rough',11,92,8,7,0,203,'scrub'),zb('rough',60,88,8,8,0,204,'scrub'),zb('rough',52,22,8,5,0,205,'scrub')],
 obs:[T('poplar',36,60,1.0,12),T('poplar',27,38,1.0,12),T('poplar',46,72,1.0,12)],
 hills:[{x:44,y:34,s:7,a:1.5},{x:24,y:84,s:7,a:-1.2}],coins:[],strays:[]},
{id:'tut2',code:'SPD',city:'Sprint Course',country:'Practice',flag:'XX',lon:-98,lat:39,par:4,w:70,h:132,tee:[18,122],basket:[52,16],tutorial:true,tut:true,
 wind:{dir:-0.4,speed:1.2,ph:1.4},weather:'leaves',pal:PAL.kinder,tag:'Run, find, throw. The clock is part of your score.',
 zones:[zb('water',38,76,10,12,0.2,211,'pond'),zb('mud',52,104,9,6,0,212,'wallow'),zb('sand',22,44,8,6,0.2,213,'dune'),zb('rough',60,62,7,10,0,214,'scrub'),zb('rough',10,98,7,9,0,215,'scrub')],
 obs:[T('poplar',30,100,1.0,12),T('poplar',44,50,1.0,12),T('poplar',20,64,1.0,12)],
 hills:[{x:32,y:36,s:7,a:1.4},{x:50,y:84,s:6,a:-1.1}],coins:[],strays:[]}
];
WD.Data={zb:zb,tut:TUT_DEFS.map(function(x,i){return compile(x,200+i);}),gen:genCourse,PAL:PAL,defs:HOLES,compile:compile,blob:blob};
})();
