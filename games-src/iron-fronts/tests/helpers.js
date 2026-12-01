// shared bits for the browser tests: launch Chrome, collect page errors, and an autopilot that plays this tab's seats
// with the game's own bot (it calls the UI's commit, so moves go through the same checks and room writes as taps)
const { chromium } = require('playwright');
const URL = 'http://localhost:8800/iron-fronts/index.html';
async function launch() { return chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); }
function watch(p, errs, name) {
  p.setDefaultTimeout(180000); // software WebGL on a busy machine can take many seconds a frame
  p.on('pageerror', e => errs.push(`${name} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::/.test(m.text())) errs.push(`${name} CONSOLE ${m.text()}`); });
}
// start/stop the autopilot in a page: every 60 ms, if one of this tab's people must act, play the bot's move for them
async function autopilot(p, on) {
  await p.evaluate(on => {
    clearInterval(window.__ap);
    if (!on) return;
    window.__ap = setInterval(() => {
      const I = window.__if, S = I.S, st = S.game; if (!st || st.phase !== 'play' || S.acting) return;
      if (S.paused || (S.doc && S.doc.paused)) return;
      const pw = I.E.actor(st); if (pw < 0) return;
      const seat = st.players[st.ctrl[pw]];
      const mine = S.mode === 'local' ? !seat.bot : seat.cid === I.ME;
      if (!mine) return;
      const a = window.IFBots.botAction(st, pw); if (a) I.commit(pw, a, true);
    }, 60);
  }, on);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
module.exports = { launch, watch, autopilot, sleep, waitFor, URL };
