// Regression (red first). Andy, Dec 21, 2026: the game has no sound at all, and it needs it to go on itch.io.
// The rules this test holds the game to (all in the browser, Chrome started with the autoplay flag):
//   1. sound.js loads: window.CMSound exists, with a debug counter CMSound.count[cue].
//   2. The menu (☰) has a Sound on/off button and a volume slider; both are saved under a "cm:" localStorage key and
//      come back after a reload. Default: on, at about 50%.
//   3. No AudioContext before the first tap; one after it. Sound off makes the master gain 0; on again brings it back.
//   4. A short game, played by tapping, makes cue calls for at least: the rooster's crow at the start of a season, a
//      hen's cluck when you tap a hen, a coin when you sell, and a predator at night.
//   5. With no AudioContext at all (stubbed out), the game still plays, the menu still works and nothing throws.
//   6. No page errors anywhere.
// node tests/regress-sound.js [url]   (needs Playwright and a static server on the repo root)
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('FAIL: Playwright not found (set NODE_PATH=$(npm root -g))'); process.exit(1); }
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const check = (c, m) => (c ? ok(m) : fail(m));

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  async function page(noAudio) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    if (noAudio) await ctx.addInitScript(() => { try { delete window.AudioContext; delete window.webkitAudioContext; } catch (e) { /* */ } window.AudioContext = undefined; window.webkitAudioContext = undefined; window.OfflineAudioContext = undefined; });
    const pg = await ctx.newPage();
    const tag = noAudio ? 'no-audio' : 'audio';
    pg.on('pageerror', e => errs.push(tag + ': ' + e.message));
    pg.on('console', m => { if (m.type() === 'error' && !/supabase|ERR_|Failed to load/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    pg.on('dialog', d => d.accept());
    await pg.goto(URL); await pg.waitForTimeout(300);
    await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
    await pg.reload(); await pg.waitForTimeout(300);
    return pg;
  }
  const tapIn = pg => async sel => { try { const el = await pg.$(sel); if (!el || await el.isDisabled()) return false; await el.scrollIntoViewIfNeeded({ timeout: 1500 }); await el.click({ timeout: 1500 }); await pg.waitForTimeout(120); return true; } catch (e) { return false; } };
  const count = (pg, k) => pg.evaluate(k => (window.CMSound && CMSound.count && CMSound.count[k]) || 0, k);
  const newGame = async pg => { const tap = tapIn(pg); await tap('[data-a="setup"]'); await tap('[data-a="opt"][data-k="years"][data-v="2"]'); await tap('[data-a="begin"]'); await pg.waitForTimeout(300); };
  // the Sound controls in the open menu: { btn: text of the button with "Sound" in it, vol: the slider's value 0..1 }
  const menuSound = pg => pg.evaluate(() => {
    const sh = document.getElementById('sheet'); if (!sh || sh.hidden) return null;
    const btn = [...sh.querySelectorAll('button')].find(x => /sound/i.test(x.textContent));
    const r = sh.querySelector('input[type="range"]');
    const v = r ? (+r.value - (+r.min || 0)) / ((+r.max || 1) - (+r.min || 0)) : null;
    return { btn: btn ? btn.textContent.trim() : null, vol: v };
  });
  const openMenu = async pg => { const tap = tapIn(pg); if (await pg.$('#big:not([hidden])')) await tap('#big [data-a="next"]'); await tap('[data-a="menu"]'); await pg.waitForTimeout(150); };

  // ---------- 1, 3 and 2: loads, the first tap, the menu ----------
  {
    const pg = await page(false), tap = tapIn(pg);
    const has = await pg.evaluate(() => !!(window.CMSound && CMSound.count));
    check(has, 'sound.js loads: window.CMSound with a count');
    const before = await pg.evaluate(() => !!(window.CMSound && CMSound.ctx));
    check(!before, 'no AudioContext before the first tap');
    await newGame(pg);
    const after = await pg.evaluate(() => !!(window.CMSound && CMSound.ctx && CMSound.ctx.state !== 'closed'));
    check(after, 'an AudioContext after the first tap');
    await openMenu(pg);
    let m = await menuSound(pg);
    check(m && m.btn && /on/i.test(m.btn), `the menu has a Sound button, on by default (${m && m.btn})`);
    check(m && m.vol != null && Math.abs(m.vol - 0.5) < 0.11, `the menu has a volume slider at about 50% (${m && m.vol})`);
    const g1 = await pg.evaluate(() => window.CMSound && CMSound.masterGain && CMSound.masterGain());
    check(g1 > 0, `master gain is above 0 while on (${g1})`);
    // sound off, volume to 30%
    const btn = await pg.evaluateHandle(() => [...document.querySelectorAll('#sheet button')].find(x => /sound/i.test(x.textContent)) || null);
    if (btn && await btn.evaluate(x => !!x)) await btn.click(); else fail('no Sound button to tap');
    await pg.waitForTimeout(100);
    await pg.evaluate(() => { const r = document.querySelector('#sheet input[type="range"]'); if (!r) return; r.value = String((+r.min || 0) + 0.3 * ((+r.max || 1) - (+r.min || 0))); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
    await pg.waitForTimeout(100);
    const g0 = await pg.evaluate(() => window.CMSound && CMSound.masterGain && CMSound.masterGain());
    check(g0 === 0, `sound off makes the master gain 0 (${g0})`);
    const keys = await pg.evaluate(() => Object.keys(localStorage).filter(k => /^cm:/.test(k)));
    check(keys.length > 0, `saved under a cm: key (${keys.join(', ')})`);
    // reload: the settings come back
    await pg.reload(); await pg.waitForTimeout(400);
    await pg.mouse.click(5, 5);
    if (await pg.$('#title:not([hidden]) [data-a="setup"]')) await newGame(pg);
    await openMenu(pg);
    m = await menuSound(pg);
    check(m && m.btn && /off/i.test(m.btn), `Sound off is kept after a reload (${m && m.btn})`);
    check(m && m.vol != null && Math.abs(m.vol - 0.3) < 0.06, `volume 30% is kept after a reload (${m && m.vol})`);
    const g2 = await pg.evaluate(() => window.CMSound && CMSound.masterGain && CMSound.masterGain());
    check(g2 === 0, `after the reload, sound off still means master gain 0 (${g2})`);
    const btn2 = await pg.evaluateHandle(() => [...document.querySelectorAll('#sheet button')].find(x => /sound/i.test(x.textContent)) || null);
    if (btn2 && await btn2.evaluate(x => !!x)) await btn2.click();
    await pg.waitForTimeout(100);
    const g3 = await pg.evaluate(() => window.CMSound && CMSound.masterGain && CMSound.masterGain());
    check(g3 > 0.2 && g3 < 0.4, `sound on again brings the gain back to the volume (${g3})`);
    await pg.context().close();
  }

  // ---------- 4: a short game, by tapping ----------
  async function play(pg, label, maxSeasons) {
    const tap = tapIn(pg);
    await newGame(pg);
    let guard = 0, tappedHen = false, sold = false, seasons = 0;
    const t0 = Date.now();
    const predCount = () => pg.evaluate(() => { const c = (window.CMSound && CMSound.count) || {}; return ['fox', 'owl', 'hawk', 'snake', 'raccoon', 'possum'].reduce((s, k) => s + (c[k] || 0), 0); });
    while (guard++ < 900 && seasons <= maxSeasons && Date.now() - t0 < 180000) {
      if (await pg.$('#title .end')) break;
      if (await pg.$('#big:not([hidden])')) { await tap('#big [data-a="next"]'); continue; }
      if (await pg.$('#coach:not([hidden])')) { await tap('[data-a="tourEnd"]'); continue; }
      const mine = await pg.evaluate(() => CM_UI.S && !CM_UI.S.st.over && CM.actor(CM_UI.S.st) === 0 && !CM_UI.U.queue.length && !CM_UI.U.animating);
      if (!mine) { await pg.waitForTimeout(150); continue; }
      if (await pg.$('#sheet:not([hidden])')) { await tap('#sheet [data-a="keep"]'); await tap('#sheet [data-a="close"]'); }
      if (tappedHen && sold && await predCount() > 0) break;
      await tap('[data-a="tab"][data-tab="lot"]');
      if (!tappedHen) {
        const id = await pg.evaluate(() => { const b = CM_UI.S.st.farms[0].birds.find(x => x.s === 'h' && x.a >= 2 && x.b !== 'duck'); return b ? b.id : null; });
        if (id != null && await tap(`#main svg [data-a="bird"][data-id="${id}"]`)) { tappedHen = true; await tap('#sheet [data-a="close"]'); }
      }
      // market: sell a bird (and eggs if there are any), drive home
      await tap('[data-a="tab"][data-tab="market"]');
      if (await tap('#main [data-a="go"]')) {
        await tap('#sheet .goask [data-sure]');   // since 2026-12-26 it asks first when eggs in the nests would crack: "Drive now"
        await tap('[data-a="sellAllEggs"]');
        if (!sold) {
          const id = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; const b = F.birds.find(x => x.s === 'h' && x.a >= 2) || F.birds[0]; return b ? b.id : null; });
          if (id != null) { await pg.evaluate(id => CM_UI.act({ t: 'sellBirds', ids: [id] }), id); sold = true; }
        }
        await tap('[data-a="driveHome"]');
      }
      await tap('[data-a="end"]'); await tap('#sheet [data-a="payEnd"]');
      seasons++;
      await pg.waitForTimeout(200);
    }
    const c = await pg.evaluate(() => Object.assign({}, (window.CMSound && CMSound.count) || {}));
    console.log(`${label}: ${seasons} seasons; cue calls: ${JSON.stringify(c)}`);
    return { c, pred: await predCount() };
  }
  {
    const pg = await page(false);
    const { c, pred } = await play(pg, 'with audio', 8);
    check((c.crow || 0) > 0, `a rooster crows at the start of a season (${c.crow || 0})`);
    check((c.cluck || 0) > 0, `a hen clucks when you tap her (${c.cluck || 0})`);
    check((c.coin || 0) > 0, `a coin when you sell (${c.coin || 0})`);
    check(pred > 0, `a predator at night (${pred})`);
    await pg.context().close();
  }

  // ---------- 5: no AudioContext at all ----------
  {
    const pg = await page(true), tap = tapIn(pg);
    const n0 = errs.length;
    const has = await pg.evaluate(() => !!window.CMSound);
    check(has, 'sound.js loads with no AudioContext');
    const { c } = await play(pg, 'no AudioContext', 3);
    await openMenu(pg);
    const btn = await pg.evaluateHandle(() => [...document.querySelectorAll('#sheet button')].find(x => /sound/i.test(x.textContent)) || null);
    if (btn && await btn.evaluate(x => !!x)) await btn.click(); else fail('no Sound button with no AudioContext');
    await tap('#sheet [data-a="close"]');
    check((c.crow || 0) + (c.cluck || 0) + (c.coin || 0) > 0, 'cues are still called (and do nothing) with no AudioContext');
    check(errs.length === n0, `nothing throws with no AudioContext (${errs.slice(n0).join(' | ') || 'none'})`);
    await pg.context().close();
  }

  check(errs.length === 0, `page errors: ${errs.length}${errs.length ? ' ' + errs.slice(0, 5).join(' | ') : ''}`);
  await b.close();
  console.log(fails.length ? `\nRED: ${fails.length} failing` : '\nGREEN: all sound checks pass');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL: crashed: ' + e.message); process.exit(1); });
