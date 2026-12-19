// Plays the Colony on the top-down map as a first-time player would, on a phone (390x664 and 844x390, touch) and a
// desktop, and saves a screenshot the first time each thing a player should see comes up: the title, the guided round,
// a round starting, choosing who to send (tapping a site on the map), people walking out, people working at a site,
// dice rolled at the site, a disaster, a helpful find, high Aether haze, the deeper Hole, and the end.
// The guided first round is played by tapping; after it the player's own later choices are the bots' (to reach the late
// game), at speed 4, with the map's own cards and dice shown as they come.
//   python3 -m http.server 8811 (in games-src), then NODE_PATH=/opt/npm-tools/node_modules node tests/colony-shots.js [outdir] [phone,land,desk]
const { chromium } = require('playwright');
const OUT = (process.argv[2] || '/home/claude/shots/cryo-topdown') + '/';
const only = process.argv[3] ? process.argv[3].split(',') : null;
const URL = (process.env.CN_URL || 'http://localhost:8811') + '/cryonation/index.html';
const SEEDS = (process.env.CN_SEEDS || '4242,77,1313,2026').split(',').map(Number);
const sleep = ms => new Promise(r => setTimeout(r, ms));
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const errs = [], small = new Set();
  for (const [W, H, tag, touch] of [[390, 664, 'phone', true], [844, 390, 'land', true], [1440, 900, 'desk', false]]) {
    if (only && only.indexOf(tag) < 0) continue;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(tag + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    const seen = {};
    const shot = async name => { await p.screenshot({ path: OUT + `${name}-${tag}.png` }); };
    const first = async (k, name, wait) => { if (seen[k]) return false; seen[k] = 1; if (wait) await sleep(wait); await shot(name); return true; };
    const tap = async sel => { for (let i = 0; i < 3; i++) { const el = await p.$(sel); if (!el) return false; try { if (touch) await el.tap({ timeout: 4000 }); else await el.click({ timeout: 4000 }); return true; } catch (e) { await sleep(200); } } return false; };
    const tiny = async () => { for (const t of await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.getBoundingClientRect().height > 0 && (b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5)).map(b => (b.id || b.className || b.textContent).slice(0, 30)))) small.add(tag + ': ' + t); };
    const state = () => p.evaluate(() => { const U = window.__cy; if (!U.st) return { gone: 1 }; return { ended: U.ended, modal: U.modal ? U.modal.kind : null, beat: U.beat ? (U.beat.kind || 'card') : null, card: !!(U.beat && U.beat.card), cls: U.beat && U.beat.cls, landed: !!(U.beat && U.beat.landed), step: U.st.step && U.st.step.k, mine: U.st.step && U.st.step.who === U.st.player, round: U.st.round, guide: !!document.querySelector('#gNext'), aether: U.st.aether, depth: U.st.hole.depth, walking: U.crowd.walking(), over: U.st.over }; });

    await p.goto(URL + '?seed=' + SEEDS[0]); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(900);
    await shot('01-title');
    await tap('#tFac [data-f="warrens"]'); await sleep(150); // the Warrens hold the Hole Czar: we drill, so the deeper Hole comes up
    await tap('#tNew'); await sleep(600);
    await tap('#mOk'); await sleep(900);
    // ---- the guided first round, by tapping ----
    let guard = 0, sentAt = null;
    while (guard++ < 600) {
      const s = await state(); if (s.gone || s.round >= 2) break;
      await tiny();
      if (s.modal) { await tap('#mOk:not([disabled])') || await tap('#shOk'); await sleep(200); continue; }
      if (s.beat === 'dice') { if (s.landed) { await first('dice', '06-dice-at-site', 150); } if (s.card) await tap('#bOk:not([disabled])'); await sleep(200); continue; }
      if (s.card) { if (s.cls === 'good' && /find/.test('')) 0; await tap('#bOk:not([disabled])'); await sleep(200); continue; }
      if (s.guide) { if (s.step === 'slot') await first('round', '02-round-start', 400); if (s.step === 'works' || s.step === 'give') await first('guide', '03-guided-round', 300); await tap('#gNext'); await sleep(250); continue; }
      if (s.mine) {
        if (s.step === 'place') {
          if (!sentAt && await tap('#marks .tag.live')) { await sleep(400); await first('choose', '04-choosing-who-to-send'); await tap('#sendBtn:not([disabled])'); sentAt = Date.now(); await sleep(700); await first('walk', '05-people-walking-out'); continue; }
          await tap('#passBtn'); await sleep(300); continue;
        }
        if (s.step === 'build') { if (!seen.b1 && await tap('[data-a*="\\"build\\""]:not([disabled])')) { seen.b1 = 1; await sleep(300); continue; } await tap('[data-a*="buildDone"]'); await sleep(300); continue; }
        if (s.step === 'post') { if (!seen.p1 && await tap('[data-a*="\\"post\\""]')) { seen.p1 = 1; await sleep(300); continue; } await tap('[data-a*="ready"]'); await sleep(300); continue; }
        await tap('#pbody [data-a]:not([disabled])'); await sleep(300); continue;
      }
      // the others' turns: once our people have arrived, zoom in on them working
      if (sentAt && !seen.work && Date.now() - sentAt > 4000 && (s.step === 'place' || s.step === 'laser' || s.step === 'casualty' || s.step === 'reward') && s.beat !== 'dice') {
        await p.evaluate(() => { const U = window.__cy, st = U.st; const m = window.CN.colony.openMissions(st).find(m => m.units.some(id => st.col[id].holder === st.player)) || window.CN.colony.openMissions(st)[0]; if (!m) return; const site = window.ColonyMap.SITES[window.CN.colony.mdef(m.def).site]; U.cam = { x: site.x, y: site.y, z: 2.6 }; U.camGoal = null; window.__cy.placeChips(); U.speed = 1; });
        await sleep(700); await first('work', '07-working-at-a-site'); await p.evaluate(() => { window.__cy.cam.z = 1; window.__cy.camGoal = null; window.__cy.render(); }); continue;
      }
      await sleep(200);
    }
    // ---- the rest of the game: the player's choices are the bots', at speed 4; the map's cards and dice come as they are ----
    await p.evaluate(() => { window.__cy.speed = 4; });
    for (let gi = 0; gi < 6000; gi++) {
      const s = await state(); if (s.gone) break;
      if (s.ended && s.modal === 'html') { await sleep(500); await shot('12-the-end'); break; }
      if (s.modal) { await tap('#mOk:not([disabled])') || await tap('#shOk'); await sleep(120); continue; }
      if (s.beat === 'dice') { if (s.landed && !seen.dice) await first('dice', '06-dice-at-site', 100); await sleep(150); continue; }
      if (s.card) {
        if (s.cls === 'dis') { if (await first('dis', '08-disaster', 900)) {} }
        else if (s.cls === 'good' && await p.evaluate(() => /The planet gives/.test(document.querySelector('#pbody').textContent))) await first('find', '09-helpful-find', 900);
        await tap('#bOk:not([disabled])'); await sleep(150); continue;
      }
      if (s.aether >= 24 && !seen.haze && !s.beat) { await p.evaluate(() => window.__cy.skipBeats()); await first('haze', '10-high-aether-haze', 500); }
      if (s.depth >= 4 && !seen.hole && !s.beat) { await p.evaluate(() => { const U = window.__cy, h = window.ColonyMap.SITES.hole; U.cam = { x: h.x, y: h.y, z: 2.2 }; U.camGoal = null; }); await sleep(600); await first('hole', '11-the-deeper-hole'); await p.evaluate(() => { window.__cy.cam.z = 1; window.__cy.render(); }); }
      if (s.mine && !s.beat) { await p.evaluate(() => { const U = window.__cy, C = window.CN.colony; let a = C.botAction(U.st, U.st.player); if (U.st.step.k === 'laser' && U.st.hole.depth < 4) { const ch = C.choices(U.st).filter(c => c.levels); if (ch.length) a = ch.sort((x, y) => y.levels - x.levels || (y.refined ? 1 : 0) - (x.refined ? 1 : 0))[0]; } U.take(C.apply(U.st, U.st.player, a)); }); await sleep(80); continue; }
      await sleep(120);
    }
    await ctx.close();
    console.log(tag, 'shots:', Object.keys(seen).join(' '));
  }
  console.log('page errors:', errs.length ? errs : 'none');
  console.log('small tap targets:', small.size ? [...small] : 'none');
  await b.close();
})();
