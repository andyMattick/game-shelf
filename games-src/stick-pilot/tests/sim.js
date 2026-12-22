// Bot flights: node tests/sim.js [flights, default 1000]. All five planes, all weathers, every part fault. Needs Playwright.
// Fails on any page error, on "undefined" or NaN in a flight, or when the plain test pilot lands too few to be playable.
const { chromium } = require('playwright'), path = require('path');
const N = +process.argv[2] || 1000, PAGES = 4;
(async () => {
  const b = await chromium.launch(), errs = [], tot = {};
  await Promise.all(Array.from({ length: PAGES }, async (_, w) => {
    const p = await b.newPage({ viewport: { width: 900, height: 640 } }); p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
    for (let i = w; i < N; i += PAGES) {
      const r = await p.evaluate(i => { const G = StickPilot; G.manual(true);
 // a plain pilot: reacts every 0.2s, bang-bang keys, power for path, nose for speed
 function fly(o,skill){G.state.eng=80;G.state.gear=85;G.state.frame=90;G.state.fuel=100;G.state.flights=o.fl??5;G.state.plane=o.pl||0;G.state.bugs=o.bug?[{p:o.bug,c:Object.keys(Bench.C[o.bug]).find(c=>Bench.C[o.bug][c].ok!=='g')}]:[];G.begin(o);let ga=0,turned=0,n=0,f=G.flight,D;const vs=Math.sqrt(f.mass/f.P.wing);const k=G.keys;
  while(!f.over&&n<120*300){if(n%24===0&&skill){D=G.STRIPS[f.exam===2?f.to:f.target];const agl=f.y-G.ground(f.x),dist=(D.x-f.x)*f.dir;let td=D.x-f.dir*D.len*.38,d2=(td-f.x)*f.dir;
    let ahead=0;for(let i=0;i<900;i+=60)ahead=Math.max(ahead,G.ground(f.x+f.dir*i));
    let alt,V;if(!f.onG&&f.exam!==1&&f.exam!==2&&!ga&&(dist<-D.len*.05&&agl>4||f.obst.some(q=>q.k==='truck')&&dist>0&&dist<700))ga=1;if(ga&&dist>1000&&!f.turn&&turned)ga=0,turned=0;const h=f.hoops.find(q=>!q.ok);
    if(f.exam===2){alt=h?h.y-1.5:f.y;V=42}else if(f.exam===1){alt=D.e+200;V=36}else if(ga){alt=Math.max(ahead,D.e)+65;V=43}else if(d2<1500&&d2>-80){alt=D.e+Math.max(0,d2*.09);V=(d2<900?31:37)*vs}else{alt=Math.max(ahead,D.e)+75;V=44}
    for(const c of [f.birds&&!f.birds.hit&&f.birds,f.traffic])if(c&&(c.x-f.x)*f.dir>0&&Math.abs(c.x-f.x)<900)alt=Math.max(alt,c.y+35);
    if(f.wx.ice&&alt>195&&ahead<150)alt=195;
    if(f.door>0)V=36;
    const truck=f.obst.some(q=>q.k==='truck')&&dist>-100;if(truck){alt=D.e+70;V=42}
    if(!f.onG&&f.exam!==1&&f.exam!==2&&agl>30&&!f.turn&&dist<(ga?-1250:-700)){G.press('turn',1);turned=1}
    k.up=k.down=k.more=k.less=0;
    if(f.onG){if(!f.flown){k.more=1;if(f.V>31*vs)k.up=1}else k.less=1;}
    else{const near=!ga&&f.exam!==1&&f.exam!==2&&agl<7&&d2<120&&dist>-D.len/2&&!truck;let wantvy=Math.max(-5,Math.min(6,(alt-f.y)*.25));if(!ga&&f.exam!==1&&f.exam!==2&&d2<1500&&d2>-80&&!truck)wantvy=Math.max(-6.5,Math.min(3,-f.vf*.09+(alt-f.y)*.3));
     let wt=(wantvy<-1?.3:.5)+(wantvy-f.vy)*.17+(V-f.V)*.03;if(near)wt=.0;if(alt-f.y>35)wt=1;if(f.V<27*vs&&!near)wt=1;
     if(f.eng==='dead')wt=f.armed?1:0;
     if(f.thr<wt-.05)k.more=1;else if(f.thr>wt+.05)k.less=1;
     let wth=f.vy/Math.max(20,f.vf)*0+ .03+(f.V-V)*.012+(wantvy-f.vy)*.012;if(near)wth=.09+Math.max(0,-1-f.vy)*.05;wth=Math.max(-.2,Math.min(.24,wth));
     const e=wth-f.th-f.om*.45;if(e>.02)k.up=1;else if(e<-.02)k.down=1;}}
   G.step(1/120);n++}
  const q=f.over||{kind:'timeout'};return{k:q.pass?'pass':q.fail?'fail':q.kind+(q.kind==='landed'?(q.strip===f.target?'':'-wrong'):''),c:q.cause||q.fail,t:f.time,sink:f.maxSink,fuel:f.fuel,comfort:f.comfort,thrill:f.thrill,pd:!!f.pdead}}

        const K = ['breezy', 'windy', 'fog', 'ice', 'storm', 'night'], parts = Object.keys(Bench.PARTS), a = Math.floor(Math.random() * 4), d = Math.random() < .5, from = d ? a : a + 1, to = d ? a + 1 : a, wx = K[i % 6], pl = i % 5;
        const r = fly({ pl, bug: i % 3 ? null : parts[i % parts.length], from, to, wx: G.weather(wx, from, to), job: { who: 'X', type: 'nervous', to, pay: 1, limit: 99, party: pl > 1 ? 1 : 0 } }, 1);
        const bad = [r.t, r.fuel, r.comfort, r.thrill].some(v => !Number.isFinite(v)); if (G.flight.over) G.finish(); return { wx, k: r.k.replace('-wrong', ''), bad: bad || /undefined|NaN/.test(document.getElementById('panel').innerHTML) }; }, i);
      const t = tot[r.wx] = tot[r.wx] || { flights: 0 }; t.flights++; t[r.k] = (t[r.k] || 0) + 1; if (r.bad) errs.push('bad number or text in ' + r.wx);
    }
  }));
  await b.close(); console.table(tot);
  const all = Object.values(tot), landed = all.reduce((n, t) => n + (t.landed || 0), 0) / N;
  console.log(`${N} flights, ${(landed * 100).toFixed(0)}% landed on a runway, ${errs.length} errors`, [...new Set(errs)].slice(0, 5));
  process.exit(errs.length || landed < .35 ? 1 : 0);
})();
