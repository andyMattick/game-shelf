// Screenshots of Strata Strike: title, start, select, mid-game, fight, stack view, game over; desktop and phone.
const { chromium } = require('playwright');
const PRE = process.argv[2] || 'after', DIR = process.argv[3] || __dirname + '/shots';
const URL = 'http://localhost:8800/chopper-game/index.html';
const E = (p, f, a) => p.evaluate('(' + f + ')(' + (a === undefined ? '' : JSON.stringify(a)) + ')');
const errs = [];
// a game state some way in, made with the engine itself
const MAKE = `(o)=>{const SS=window.__ss.SS; let g=SS.newGame({seed:o.seed,players:o.players}); let n=0; while(g.phase==='play'&&n<o.steps){g=SS.apply(g,g.turn,SS.botAction(g,g.turn)); n++;} if(o.untilHuman){let k=0; while(g.phase==='play'&&(g.players[g.turn].bot||g.orders<3)&&k<400){g=SS.apply(g,g.turn,SS.botAction(g,g.turn)); k++;}} return g;}`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [dev, vp] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: dev === 'phone' ? 2 : 1, isMobile: dev === 'phone', hasTouch: dev === 'phone' });
    const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(dev + ' ' + e));
    const shot = async name => { await E(pg, `()=>{const t=document.getElementById('toasts'); if(t) t.innerHTML='';}`); await pg.screenshot({ path: `${DIR}/${PRE}-${dev}-${name}.jpg`, quality: 82, type: 'jpeg' }); };
    await pg.goto(URL); await pg.waitForTimeout(900); await shot('title');
    await pg.click('#botCount [data-n="3"]'); await pg.click('#startBots'); await pg.waitForTimeout(1800); await shot('start');
    // select a unit: show its moves
    await E(pg, `()=>{const {S,refresh}=window.__ss; const u=S.game.units.find(u=>u.owner===S.viewer&&u.type==='heli'); S.sel=u.id; refresh();}`); await pg.waitForTimeout(700); await shot('select');
    // mid-game
    const players = [{ name: 'Andy', team: 1 }, { name: 'Red Fleet', team: 0, bot: true }, { name: 'Green Fleet', team: 2, bot: true }, { name: 'Orange Fleet', team: 3, bot: true }];
    const mid = await E(pg, MAKE, { seed: 77, players, steps: 70, untilHuman: true });
    await E(pg, `(g)=>{window.__ss.resumeLocal({v:1,game:g}); window.__ss.S.paused=true;}`, mid); await pg.waitForTimeout(1500); await shot('mid');
    // a fight: the human's best attacking move, caught mid-strike
    await E(pg, `()=>{window.__ss.S.paused=false;}`);
    const fired = await E(pg, `()=>{const {S,SS,commit}=window.__ss; const st=S.game; const a=SS.legal(st,st.turn).find(a=>a.t==='move'&&SS.targetsAt(st,st.turn,st.units[a.u].type,a.x,a.y,true).length) || SS.botAction(st,st.turn); S.paused=false; commit(st.turn,a); S.paused=true; return a;}`);
    if (process.env.BURST) { for (let i = 0; i < 10; i++) { await pg.waitForTimeout(150); await shot('burst' + i); } } else { await pg.waitForTimeout(fired && fired.t === 'move' ? 900 : 500); await shot('fight'); }
    await pg.waitForTimeout(500); await shot('fight2');
    // stacked view if there is one
    if (await pg.$('#viewBtn')) { await pg.click('#viewBtn'); await pg.waitForTimeout(900); await shot('view2'); await pg.click('#viewBtn'); await pg.waitForTimeout(300); }
    // game over
    const near = await E(pg, `(o)=>{const SS=window.__ss.SS; let g=SS.newGame({seed:o.seed,players:o.players}); let prev=g; let n=0; while(g.phase==='play'&&n<4000){prev=g; g=SS.apply(g,g.turn,SS.botAction(g,g.turn)); n++;} return prev;}`, { seed: 31, players });
    await E(pg, `(g)=>{window.__ss.S.paused=false; window.__ss.resumeLocal({v:1,game:g});}`, near); await pg.waitForTimeout(300);
    await E(pg, `()=>{const {S,SS,commit}=window.__ss; const st=S.game; if(!st.players[st.turn].bot) commit(st.turn,SS.botAction(st,st.turn));}`);
    await pg.waitForTimeout(5000); await shot('over');
    await ctx.close();
  }
  console.log('errors', errs);
  await b.close();
})();
