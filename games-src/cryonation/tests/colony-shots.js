// Plays the Colony as a first-time player would, on a phone (390x664 and 844x390, touch) and a desktop, and saves a
// screenshot the first time each thing a player should see comes up: title, the guided first round, the planet map
// with missions, assigning colonists, sending people, a mission's dice, a disaster, a Czar removal, the laser, the end.
//   python3 -m http.server 8811 (in games-src), then NODE_PATH=/opt/npm-tools/node_modules node tests/colony-shots.js [outdir] [sizes]
const { chromium } = require('playwright');
const OUT = (process.argv[2] || '/home/claude/shots/cryo2') + '/';
const only = process.argv[3] ? process.argv[3].split(',') : null;
const URL = (process.env.CN_URL || 'http://localhost:8811') + '/cryonation/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const errs = [], small = new Set();
  for (const [W, H, tag, touch] of [[390, 664, 'phone', true], [844, 390, 'land', true], [1440, 900, 'desk', false]]) {
    if (only && only.indexOf(tag) < 0) continue;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(tag + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    await p.goto(URL + '?seed=4242'); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(800);
    const shot = async name => { await p.screenshot({ path: OUT + `${name}-${tag}.png` }); };
    const tap = async sel => { for (let i = 0; i < 3; i++) { const el = await p.$(sel); if (!el) return false; try { if (touch) await el.tap({ timeout: 4000 }); else await el.click({ timeout: 4000 }); return true; } catch (e) { await sleep(200); } } return false; };
    await shot('01-title');
    await tap('#tNew'); await sleep(500);
    await shot('02-welcome');
    await tap('#mOk'); await sleep(500);
    const seen = {};
    const first = async (k, name, wait) => { if (seen[k]) return; seen[k] = 1; if (wait) await sleep(wait); await shot(name); };
    let guard = 0;
    while (guard++ < 5000) {
      const s = await p.evaluate(() => { const U = window.__cy; if (!U.st) return { gone: 1 }; const m = U.modal; return { over: U.ended, modal: m ? m.kind : null, mk: m && m.e ? m.e.fx : null, step: U.st.step && U.st.step.k, mine: U.st.step && U.st.step.who === U.st.player, round: U.st.round, guide: !!document.querySelector('#gNext'), laser: U.laser, ok: !!document.querySelector('#mOk:not([disabled]),#shOk,#eDone') }; });
      if (s.gone) break;
      // tap targets on screen right now that are under 44 px
      const tiny = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.getBoundingClientRect().height > 0 && (b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5)).map(b => (b.id || b.className || b.textContent).slice(0, 30)));
      for (const t of tiny) small.add(tag + ': ' + t);
      if (s.laser > 0.3) await first('laser', '09-laser');
      if (s.modal) {
        if (s.modal === 'roll') { await sleep(1300); await first('roll', '07-dice'); }
        if (s.modal === 'removal') await first('removal', '10-czar-removal');
        if (s.modal === 'disaster') await first('disaster', '08-disaster');
        if (s.modal === 'planet') await first('planet', '11-planet-card');
        if (s.modal === 'declassify') await first('declass', '12-angel-declassified');
        if (s.modal === 'html' && s.over) { await sleep(400); await shot('13-end-score'); break; }
        if (!(await tap('#mOk:not([disabled])')) && !(await tap('#shOk')) && !(await tap('#eDone'))) await sleep(300);
        await sleep(150); continue;
      }
      if (s.guide) { if (s.round === 1) await first('guide-' + s.step, '03-guide-' + s.step); await tap('#gNext'); await sleep(200); continue; }
      if (s.mine) {
        if (s.step === 'place') {
          await first('map', '05-map-your-turn');
          if ((await tap('.mk.hint')) || (await tap('.mk:not(.closed)'))) { await sleep(300); await first('send', '06-sending'); }
          if (!(await tap('#sendBtn:not([disabled])'))) await tap('#passBtn');
          await sleep(300); continue;
        }
        if (s.step === 'give' || s.step === 'works') await first('assign', '04-assigning');
        if (s.step === 'build') await first('build', '04-build');
        if (s.step === 'laser' || (s.step === 'approve')) await first('laserdec-' + s.step, '09-laser-decision');
        if (s.step === 'build') { if (!seen['b' + s.round] && (await tap('[data-a*="\\"build\\""]:not([disabled])'))) { seen['b' + s.round] = 1; await sleep(300); continue; } await tap('[data-a*="buildDone"]'); await sleep(300); continue; }
        if (s.step === 'post') { if (!seen['post' + s.round] && (await tap('[data-a*="\\"post\\""]'))) { seen['post' + s.round] = 1; await sleep(300); continue; } await tap('[data-a*="ready"]'); await sleep(300); continue; }
        await tap('#pbody [data-a]:not([disabled])');
        await sleep(300); continue;
      }
      if (s.round >= 2) await p.evaluate(() => { window.__cy.fast = true; });
      await sleep(s.round >= 2 ? 120 : 250);
    }
    await ctx.close();
  }
  console.log('page errors:', errs.length ? errs : 'none');
  console.log('small tap targets:', small.size ? [...small] : 'none');
  await b.close();
})();
