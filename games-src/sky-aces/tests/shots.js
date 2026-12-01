// Screenshots for the graphics review: NODE_PATH=$(npm root -g) node tests/shots.js <before|after> [desktop|phone]
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/sky-aces/index.html';
const TAG = process.argv[2] || 'after', ONLY = process.argv[3], ONLYSHOT = process.argv[4];
const OUT = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SIZES = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } };

const AUTO = () => {
  window.__auto = setInterval(() => {
    const { S, R, commit } = window.__sa, st = S.game; if (!st || st.phase !== 'play' || S.acting || (R && R.busy())) return;
    const pid = st.step === 'fight' && st.fight ? st.fight.waiting : st.turn, p = st.players[pid];
    if (p.bot) return;
    if (window.__stopAt && window.__stopAt(st, pid)) return;
    const a = window.SA.botAction(st, pid); if (a) commit(pid, a);
  }, 150);
};

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [dev, vp] of Object.entries(SIZES)) {
    if (ONLY && ONLY !== dev) continue;
    const { isMobile, hasTouch, deviceScaleFactor, ...viewport } = vp;
    const ctx = await browser.newContext({ viewport, isMobile, hasTouch, deviceScaleFactor: deviceScaleFactor || 1, reducedMotion: 'reduce' });
    const pg = await ctx.newPage();
    pg.on('pageerror', e => console.log('pageerror', e.message));
    pg.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_/.test(m.text())) console.log('console', m.text()); });
    const shot = async name => { await pg.screenshot({ path: path.join(OUT, `${TAG}-${dev}-${name}.jpg`), quality: 82 }); console.log('shot', TAG, dev, name); };
    if (ONLYSHOT !== 'over') {
    await pg.goto(URL); await sleep(1500);
    await shot('title');
    await pg.fill('#myName', 'Ace');
    await pg.click('#startBots'); await sleep(2500);
    await shot('start');
    // fly my turns with the bot brain until round 4, then stop on my move with a square picked
    await pg.evaluate(() => { window.__stopAt = (st, pid) => st.round >= 4 && st.step === 'move'; });
    await pg.evaluate(AUTO);
    await pg.waitForFunction(() => { const { S, R } = window.__sa, st = S.game; return st.round >= 4 && st.step === 'move' && !st.players[st.turn].bot && !R.busy(); }, null, { timeout: 400000 });
    await sleep(800);
    await shot('move');
    await pg.evaluate(() => { const { S, onTap } = window.__sa; const d = (S.dests || []).slice().sort((a, b) => (b.path.length - a.path.length))[0]; if (d) onTap([{ kind: 'dest', data: d }]); });
    await sleep(900);
    await shot('pick');
    // play on to a dogfight
    await pg.evaluate(() => { window.__stopAt = (st, pid) => st.step === 'fight'; });
    await pg.evaluate(() => { const { S, commit } = window.__sa, st = S.game; const a = window.SA.botAction(st, st.turn); if (a) commit(st.turn, a); });
    let fought = await pg.waitForFunction(() => { const { S, R } = window.__sa, st = S.game; return st.step === 'fight' && !st.players[st.fight.waiting].bot && !R.busy(); }, null, { timeout: 400000 }).then(() => true).catch(() => false);
    if (fought) { await sleep(600); await shot('fight'); }
    // an action frame (normal motion): the first dogfight shot, or failing that any flight
    {
      const ctxA = await browser.newContext({ viewport, isMobile, hasTouch, deviceScaleFactor: deviceScaleFactor || 1 });
      const pa = await ctxA.newPage(); await pa.goto(URL); await pa.fill('#myName', 'Ace'); await pa.click('#startBots'); await sleep(500);
      await pa.evaluate(AUTO);
      const got = await pa.waitForFunction(() => { const { S, R } = window.__sa, f = S.game.fx; return R.busy() && (f.kind === 'shot' || f.kind === 'engage' || f.kind === 'down'); }, null, { timeout: 420000, polling: 50 }).then(() => true).catch(() => false);
      if (!got) await pa.waitForFunction(() => window.__sa.R.busy(), null, { timeout: 60000, polling: 50 }).catch(() => {});
      await sleep(got ? 700 : 300);
      await pa.screenshot({ path: path.join(OUT, `${TAG}-${dev}-action.jpg`), quality: 82 }); console.log('shot', TAG, dev, 'action', got);
      await ctxA.close();
    }
    }
    await ctx.close();
    // the game-over screen: a fast game with reduced motion
    const ctx2 = await browser.newContext({ viewport, isMobile, hasTouch, deviceScaleFactor: deviceScaleFactor || 1, reducedMotion: 'reduce' });
    const pg2 = await ctx2.newPage(); pg2.on('pageerror', e => console.log('pageerror', e.message));
    await pg2.goto(URL); await pg2.fill('#myName', 'Ace'); await pg2.click('#startBots'); await sleep(500);
    await pg2.evaluate(AUTO);
    await pg2.waitForFunction(() => window.__sa.S.game.phase === 'over', null, { timeout: 600000 }).catch(() => {});
    await pg2.waitForSelector('#overBtns', { timeout: 120000 }).catch(() => {}); await sleep(1200);
    await pg2.screenshot({ path: path.join(OUT, `${TAG}-${dev}-over.jpg`), quality: 82 }); console.log('shot', TAG, dev, 'over');
    await ctx2.close();
  }
  await browser.close();
})();
