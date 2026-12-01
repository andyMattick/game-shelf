// NODE_PATH=$(npm root -g) node tests/make-cover.js: draws cover.jpg (480x640) from a real in-game render: a boss
// wading at the front wall with its escort, Anvil brawling it, Lantern's plasma beam, the cities lit behind.
const H = require('./helpers.js');
const sharp = require('sharp');
(async () => {
  const b = await H.launch(), ctx = await b.newContext({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 2 }), p = await ctx.newPage(), errs = []; H.watch(p, errs, 'cover');
  await p.goto(H.URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('bl:fastBots', 'true'); }); await p.reload();
  await p.click('#startDef'); await H.myTurn(p);
  await H.stage(p, `st.mons = [];
    const add = (kind, boss, s, r, hp, extra) => st.mons.push(Object.assign({ id: st.nid++, kind, boss, s, r, hp, max: hp, frozen: 0, curled: kind === 'tumbler', power: 0, claw: boss ? 3 : 1 }, extra || {}));
    add('queen', true, 3, 2, 7, { power: 2 }); add('crawler', false, 3, 2, 1); add('razor', false, 3, 2, 2); add('dart', false, 2, 1, 1); add('spitter', false, 4, 1, 2); add('tumbler', false, 4, 2, 2); add('blister', false, 2, 2, 1); add('shell', false, 3, 1, 3); add('crawler', false, 2, 0, 1); add('crawler', false, 4, 0, 1);
    const [an, ke, la] = st.mechs; an.s = 3; an.r = 3; an.gear = ['sword', 'cable']; an.level = 2; an.armor = 6; ke.s = 2; ke.r = 3; ke.gear = ['thrust', 'pods']; la.s = 4; la.r = 3; la.gear = ['core', 'shield']; la.level = 2; st.walls[2] = 0; st.used = {};`);
  await H.idle(p);
  await p.addStyleTag({ content: '.top,.dock,#mechBox,#warn,#viewCtl,#side,#toasts,#banner,.ov3d{display:none!important}#game{grid-template-rows:1fr!important}#stage{grid-row:1!important}' });
  await p.evaluate(() => window.__bl.R.resize());
  await p.evaluate(() => { const R = window.__bl.R; R._debug.view(Math.PI + 0.45, 0.55, 0.58, 0.2, 5.6); });
  await H.sleep(2500);
  // the moment: Anvil brawls the queen, Lantern blasts the tumbler
  await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st), q = st.mons.find(m => m.boss); L.commit(a, { t: 'pilot', mech: 0, kind: 'brawl', mon: q.id }); });
  await H.waitFor(p, () => window.__bl.R._debug.cur() === 'brawl', null, 60000); await H.sleep(250);
  await p.evaluate(() => window.__bl.R._debug.freeze(true));
  await p.evaluate(() => {
    const d = document.createElement('div');
    d.innerHTML = '<div style="font:800 76px/0.86 Oxanium,Rajdhani,system-ui,sans-serif;letter-spacing:.03em;color:#fff;text-shadow:0 0 26px rgba(89,224,255,.65),0 4px 0 #0b3a58">BREACH</div><div style="font:800 76px/0.9 Oxanium,Rajdhani,system-ui,sans-serif;letter-spacing:.03em;color:#ff8a2a;text-shadow:0 0 26px rgba(255,138,42,.6),0 4px 0 #5a2600">LINE</div><div style="margin-top:10px;font:700 15px Oxanium,system-ui,sans-serif;letter-spacing:.28em;color:#9ff0ff">HOLD THE WALL · DIVE THE RIFT</div>';
    Object.assign(d.style, { position: 'fixed', left: 0, right: 0, top: '22px', textAlign: 'center', zIndex: 99, pointerEvents: 'none' });
    const g = document.createElement('div'); Object.assign(g.style, { position: 'fixed', left: 0, right: 0, top: 0, height: '230px', background: 'linear-gradient(180deg,rgba(4,8,18,.82),rgba(4,8,18,0))', zIndex: 98 });
    const f = document.createElement('div'); f.textContent = '1-4 DEFENDERS · OR PLAY THE HIVE'; Object.assign(f.style, { position: 'fixed', left: 0, right: 0, bottom: '18px', textAlign: 'center', font: '700 13px Oxanium,system-ui,sans-serif', letterSpacing: '.24em', color: '#e8f1ff', zIndex: 99, textShadow: '0 2px 6px #000' });
    document.body.append(g, d, f);
  });
  await H.sleep(400);
  const png = await p.screenshot({ type: 'png' });
  await sharp(png).resize(480, 640).jpeg({ quality: 86 }).toFile(__dirname + '/../cover.jpg');
  console.log(errs.length ? errs.join('\n') : 'cover.jpg written');
  await b.close();
})();
