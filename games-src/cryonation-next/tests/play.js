// Plays a whole game in a real browser as the player would (tapping), on a phone and a desktop, and fails on any
// console error. Saves screenshots of the moments a player should see.
//   (in games-src) python3 -m http.server 8822 &   then   NODE_PATH=$(npm root -g) node tests/play.js [outdir] [phone,desk] [faction]
const { chromium } = require('playwright');
const OUT = (process.argv[2] || '/tmp/cryo-next') + '/';
const only = process.argv[3] ? process.argv[3].split(',') : null;
const FAC = process.argv[4] || 'verdant';
const URL = (process.env.CX_URL || 'http://localhost:8822') + '/cryonation-next/index.html';
const SEED = +(process.env.CX_SEED || 4242);
const sleep = ms => new Promise(r => setTimeout(r, ms));
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [], small = new Set(), report = {};
  for (const [W, H, tag, touch] of [[390, 844, 'phone', true], [1440, 900, 'desk', false]]) {
    if (only && only.indexOf(tag) < 0) continue;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(tag + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    const seen = {};
    const shot = async name => { await p.screenshot({ path: OUT + `${name}-${tag}.png` }); };
    const first = async (k, name, wait) => { if (seen[k]) return false; seen[k] = 1; if (wait) await sleep(wait); await shot(name); return true; };
    const tap = async sel => { for (let i = 0; i < 3; i++) { const el = await p.$(sel); if (!el) return false; try { await el.scrollIntoViewIfNeeded(); if (touch) await el.tap({ timeout: 4000 }); else await el.click({ timeout: 4000 }); return true; } catch (e) { await sleep(150); } } return false; };
    const tiny = async () => { for (const t of await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.getBoundingClientRect().height > 0 && (b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5)).map(b => (b.id || b.className || b.textContent).slice(0, 30)))) small.add(tag + ': ' + t); };
    const state = () => p.evaluate(() => { const U = window.__cx; if (!U.st) return { gone: 1 }; return { ended: U.ended, modal: U.modal ? U.modal.kind : null, beat: U.beat ? (U.beat.kind || 'card') : null, card: !!(U.beat && U.beat.card), landed: !!(U.beat && U.beat.landed), step: U.st.step && U.st.step.k, mine: !!(U.st.step && U.st.step.who === U.st.player), round: U.st.round, guide: !!document.querySelector('#gNext'), over: U.st.over, aether: U.st.aether }; });
    await p.goto(URL + '?seed=' + SEED); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(900);
    await shot('01-title');
    await tap(`#tFac [data-f="${FAC}"]`); await sleep(150);
    await tap('#tNew'); await sleep(500);
    await shot('02-welcome');
    await tap('#mOk'); await sleep(700);
    let guard = 0, lastRound = 0, t0 = Date.now();
    while (guard++ < 4000) {
      const s = await state(); if (s.gone) break;
      if (s.round !== lastRound) { lastRound = s.round; if (s.round === 2) await p.evaluate(() => { window.__cx.speed = 4; }); }
      if (s.ended) { await sleep(400); await shot('09-end'); break; }
      if (guard % 7 === 0) await tiny();
      if (s.modal) { await tap('#mOk') || await tap('#shOk') || await tap('#eDone'); await sleep(150); continue; }
      if (s.beat === 'dice') { if (s.landed) await first('dice', '05-dice-at-site', 100); await sleep(150); continue; }
      if (s.card) { await first('card' + s.round, s.round === 1 ? '06-card' : '07-card-r' + s.round); await tap('#bOk'); await sleep(120); continue; }
      if (s.guide) { await first('guide', '03-guided-note'); await tap('#gNext'); await sleep(150); continue; }
      if (s.mine) {
        const k = s.step;
        if (k === 'assign') {
          await first('assign0', '04-assign-start', 200);
          if (!seen.tapsite) { seen.tapsite = 1; await tap('#marks .tag.live'); await sleep(250); }
          await tap('#asBot'); await sleep(400); await first('assign1', '04b-assign-picked', 600);
          await tap('#asGo'); await sleep(600); await first('walk', '04c-walking-out', 300); continue;
        }
        if (k === 'pitboss') { await first('pb', '08-pitboss'); await tap('#pbGo'); await sleep(200); continue; }
        if (k === 'build') { await first('build', '08-build'); if (await tap('[data-b]')) { await sleep(150); await tap(`.row [data-a*='${FAC}']`) || await tap('.row [data-a]'); } else await tap('[data-a]'); await sleep(200); continue; }
        await first('dec-' + k, '08-decision-' + k);
        const pref = process.env.CX_SEEK ? { order: 'expose', find: 'share', meet: 'home' }[k] : null;
        if (pref && await tap(`#pbody [data-a*='"${pref}"']`)) { await sleep(150); continue; }
        if (!(await tap('#pbody [data-a]')) && !(await tap('#pbody [data-u]'))) { await sleep(200); }
        await sleep(150); continue;
      }
      await sleep(120);
    }
    report[tag] = { rounds: lastRound, secs: Math.round((Date.now() - t0) / 1000), final: await p.evaluate(() => window.__cx.st && window.__cx.st.final && window.__cx.st.final.map(x => x.fac + ':' + x.score).join(' ')), ending: await p.evaluate(() => window.__cx.st && [window.__cx.st.ending, window.__cx.st.reckoned, window.__cx.st.winner].join(' ')) };
    await ctx.close();
  }
  await b.close();
  console.log(JSON.stringify({ report, errors: errs.slice(0, 20), nErrors: errs.length, smallTargets: [...small].slice(0, 30) }, null, 1));
  process.exit(errs.length ? 1 : 0);
})();
