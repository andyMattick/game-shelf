// Shared by the browser tests: launch, and a player who clicks through the screen like a person.
const { chromium } = require('playwright');
const URL = process.env.CG_URL || 'http://localhost:8731/cryonation-grid/index.html';
async function launch() { return chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); }
const info = pg => pg.evaluate(() => { const U = window.__cg, st = U && U.st; return st ? { r: st.round, over: st.over, k: st.step && st.step.k, who: st.step && st.step.who, me: U.me ? U.me() : st.player, modal: !!U.modal, busy: U.busy() || U.needRender, ended: U.ended } : null; });
// one move by clicking: a modal's main button, a guide note, then the step on the right
async function move(pg, mobile) {
  const I = await info(pg); if (!I) return null;
  const click = async sel => { const el = await pg.$(sel); if (!el) return false; try { await el.scrollIntoViewIfNeeded({ timeout: 1000 }); if (mobile) await el.tap({ timeout: 1500 }); else await el.click({ timeout: 1500 }); } catch (e) { return false; } await pg.waitForTimeout(60); return true; };
  if (await pg.$('#coach:not([hidden]) [data-a="tourNext"]')) { await click('#coach [data-a="tourNext"]'); return I; }
  if (I.modal) { if (!(await click('#mbox [data-mb].go'))) await click('#mbox [data-mb]'); return I; }
  if (I.who !== I.me || I.busy || I.over) return I;
  if (mobile && !(await pg.$('#tabs [data-t="do"].on'))) { await click('#tabs [data-t="do"]'); }
  if (await click('#pbody .guide .btn')) return I;
  if (I.k === 'build') {
    if (await click('.cell.landable')) return I;
    if (!(await pg.$('.tb.sel'))) { const cans = await pg.$$('.tb.can'); if (cans.length) { await cans[Math.floor(Math.random() * cans.length)].click({ timeout: 1500 }).catch(() => {}); return I; } }
  }
  if (I.k === 'build' || I.k === 'place') {
    const cell = await pg.$('.cell.can');
    const bx = cell && await cell.boundingBox(); // null while the grid is covered (the planet map), so look again next time
    if (bx) { if (mobile) { await pg.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); await pg.waitForTimeout(80); await pg.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); } else await pg.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await pg.waitForTimeout(100); return I; }
    if (I.k === 'build') { await click('[data-a="unpick"]'); await click('[data-a="donebuild"]'); return I; }
  }
  if (I.k === 'wake') { if (await click('[data-a="wakego"]')) return I; }
  if (I.k === 'nominate') { const l = await pg.$$('#pbody [data-a="runsel"]'); if (l.length && Math.random() < .4) { try { await l[Math.floor(Math.random() * l.length)].click({ timeout: 800 }); } catch (e) { /* under the button */ } } await click('[data-a="rungo"]'); return I; }
  if (I.k === 'market') { if (Math.random() < .5 && await click('[data-a="mkfill"]')) { await click('[data-a="offer"]'); return I; } if (Math.random() < .15 && await click('[data-a="deal"]:not([disabled])')) return I; await click('[data-a="mkdone"]'); return I; }
  if (I.k === 'answer') { if (!(Math.random() < .5 && await click('[data-a="ans"][data-v="1"]:not([disabled])'))) await click('[data-a="ans"][data-v="0"]'); return I; }
  if (I.k === 'supply') { await click('[data-a="supgo"]'); return I; }
  if (I.k === 'announce') { await click('[data-a="annauto"]'); await click('[data-a="anngo"]'); return I; }
  if (I.k === 'commit') { await click('[data-a="autoplan"]'); await click('[data-a="sendplan"]'); if ((await info(pg)).k === 'commit') await click('[data-a="sendplan"]'); return I; }
  if (await click('#pbody [data-a="perk"]')) return I;
  const opts = await pg.$$('#pbody .opt:not([disabled]), #pbody .mcard');
  if (opts.length) { const el = opts[Math.floor(Math.random() * opts.length)]; try { if (mobile) await el.tap(); else await el.click(); } catch (e) { /* moved */ } }
  return I;
}
module.exports = { URL, launch, info, move };
