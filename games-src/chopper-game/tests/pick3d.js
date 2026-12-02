// Taps land on the right unit and the right square from several camera angles (desktop and phone).
const { chromium } = require('playwright');
const E = (p, f, a) => p.evaluate('(' + f + ')(' + (a === undefined ? '' : JSON.stringify(a)) + ')');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [dev, vp] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, isMobile: dev === 'phone', hasTouch: dev === 'phone', reducedMotion: 'reduce' });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
    await pg.goto('http://localhost:8800/chopper-game/index.html'); await pg.waitForTimeout(400);
    await pg.click('#startBots'); await pg.waitForTimeout(1500);
    const tap = async (x, y) => { if (dev === 'phone') await pg.touchscreen.tap(x, y); else await pg.mouse.click(x, y); };
    const angles = [['default', null], ['turned 45°', `()=>window.__ss.R.rotate(Math.PI/4)`], ['turned 135°', `()=>window.__ss.R.rotate(Math.PI/2)`], ['low tilt', `()=>{window.__ss.R.tilt(); }`], ['high tilt', `()=>{window.__ss.R.tilt(); window.__ss.R.tilt();}`], ['spread layers', `()=>{document.getElementById('viewBtn').click();}`]];
    for (const [name, act] of angles) {
      // wait for my turn with orders left
      for (let i = 0; i < 4000; i++) { const r = await E(pg, `()=>{const {S,R}=window.__ss; const st=S.game; return st.phase==='play' && !st.players[st.turn].bot && !(R.busy ? R.busy() : performance.now()<S.busyUntil) && !S.acting}`); if (r) break; await pg.waitForTimeout(150); } // bots' orders play step by step now
      if (act) await E(pg, act); await pg.waitForTimeout(600); for (let i = 0; i < 80; i++) { const still = await E(pg, `()=>{const c=window.__ss.R._debug.cam; return Math.abs(c.dist-c.ty.dist)<0.02*c.dist/10&&Math.abs(c.yaw-c.ty.yaw)<0.003&&Math.abs(c.pitch-c.ty.pitch)<0.003&&Math.abs(c.tx-c.ty.tx)<0.01&&Math.abs(c.tz-c.ty.tz)<0.01&&window.__ss.R._debug.sep()}`); if (still) break; await pg.waitForTimeout(150); }
      const cand = await E(pg, `()=>{const {S,SS,R}=window.__ss; const st=S.game; const rect=document.getElementById('stage').getBoundingClientRect(); const g=document.getElementById('gauge').getBoundingClientRect(); const cb=document.getElementById('camBtns').getBoundingClientRect();
        const over=['coach','away'].map(id=>document.getElementById(id)).filter(e=>e&&!e.classList.contains('hidden')).map(e=>e.getBoundingClientRect()); // the tour card and the while-you-were-away box sit over the board
        const free=(x,y)=>x>Math.max(rect.left,g.right)+4&&x<rect.right-4&&y>rect.top+4&&y<rect.bottom-4&&!(x>cb.left&&x<cb.right&&y>cb.top&&y<cb.bottom)&&!over.some(o=>x>o.left-4&&x<o.right+4&&y>o.top-4&&y<o.bottom+4);
        const out=[]; for(const u of st.units){ if(!u.alive||u.owner!==S.viewer||u.acted) continue; const p=R.unitScreen(u.id); if(!p) continue; const sx=rect.left+p[0], sy=rect.top+p[1]; if(!free(sx,sy)) continue;
          const others=st.units.filter(o=>o.alive&&o.id!==u.id).map(o=>R.unitScreen(o.id)).filter(Boolean); if(others.some(o=>Math.hypot(o[0]-p[0],o[1]-p[1])<26)) continue;
          const moves=SS.legal(st,S.viewer).filter(a=>a.t==='move'&&a.u===u.id).filter(a=>!st.units.some(o=>o.alive&&o.x===a.x&&o.y===a.y)); for(const m of moves){ const c=R.cellScreen(m.x,m.y,SS.LAYER[u.type]); if(!c) continue; const cx=rect.left+c[0], cy=rect.top+c[1]; if(!free(cx,cy)) continue; if(others.some(o=>Math.hypot(o[0]-c[0],o[1]-c[1])<30)) continue; if(Math.hypot(c[0]-p[0],c[1]-p[1])<30) continue; out.push({u:u.id,type:u.type,sx,sy,mx:m.x,my:m.y,cx,cy}); break; } }
        return out; }`);
      if (!cand.length) { ok(false, `${dev} ${name}: no clear unit to tap`); continue; }
      const c = cand[0];       await tap(c.sx, c.sy); await pg.waitForTimeout(300);
      ok(await E(pg, `()=>window.__ss.S.sel`) === c.u, `${dev} ${name}: tap selects the ${c.type}`);
            { await pg.waitForTimeout(300); const q = await E(pg, `(c)=>{const r=document.getElementById('stage').getBoundingClientRect(); const q=window.__ss.R.cellScreen(c.mx,c.my,window.__ss.SS.LAYER[c.type]); return [r.left+q[0], r.top+q[1]]}`, c); c.cx = q[0]; c.cy = q[1]; }
      await tap(c.cx, c.cy); await pg.waitForTimeout(400);
      const at = await E(pg, `(id)=>{const u=window.__ss.S.game.units[id]; return [u.x,u.y]}`, c.u);
      ok(at[0] === c.mx && at[1] === c.my, `${dev} ${name}: tap on square ${String.fromCharCode(65 + c.mx)}${c.my + 1} moves it there (now ${String.fromCharCode(65 + at[0])}${at[1] + 1})`);
      if (name === 'turned 135°') await pg.screenshot({ path: `/tmp/sswork/pick-${dev}-turned.jpg`, type: 'jpeg', quality: 80 });
    }
    ok(!errs.length, `${dev}: no page errors ${errs.slice(0, 3)}`);
    await ctx.close();
  }
  await b.close(); process.exitCode = fails ? 1 : 0;
})();
