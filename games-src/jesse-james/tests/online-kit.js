// What the online tests share: the devices of a room as tabs of one browser, each playing its own seat inside its page,
// so a whole chase is played in a minute or so instead of being clicked along from outside.
//   launch(chromium)  a browser whose background tabs run at full speed (every tab is a device in somebody's hand)
//   ready(ctx)        call before the tabs open: notes every write to the room, and keeps every board moving
//   play(p)           this device plays: the bot's choice at each of its turns, the others' beats skipped, and its own
//                     screen looked at all the time (a posse's never draws a gang rider or a safehouse; a rival gang's
//                     never draws or holds the other gang's riders, nor the posse's officers)
//   hold(p, on)       this device stops riding (and rides again)
//   moving(p, limit)  a function that says whether the chase still moves: false once p's room has not changed for 45 s, or
//                     after limit seconds in all
//   take(p)           { orders, looks, bad, writes }: what the page noted since the last time
// A write is { leak, log, gx, keys }: leak names a secret found in the clear in the room, null if there is none.
const launch = chromium => chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=IntensiveWakeUpThrottling'] });

function spy() { // a room is mirrored to localStorage by the device that wrote it, once for every write that went through
  // rival gangs: nothing of either secret, and nothing sealed for a partner (d.gsec); one gang: the partner's copy is
  // there, but only sealed. What is opened at the end (reveal, rev) is public then.
  const SPLIT = /"secret"|"carry"|"stashLog"|"dest"|"gfx"|"outPart"|"inPart"|"outWit"|"inWit"|"safe":\[/, ONE = /"secret"|"safe"|"carry"|"stash"|"dest"|"nc":|"gfx"/;
  const put = Storage.prototype.setItem; window.__writes = [];
  Storage.prototype.setItem = function (k, v) {
    if (/^jj-room-/.test(k)) {
      const d = JSON.parse(v), g = d.game;
      if (g) {
        const split = !!(g.opts && g.opts.split); let m = null, pub = JSON.stringify(g).replace(/"reveal":\{.*$/, ''); if (split) pub = pub.replace(/"rev":\[.*$/, '');
        if (!split || (g.phase !== 'over' && g.phase !== 'judge')) m = pub.match(split ? SPLIT : ONE);
        if (d.gsec) m = m || (split ? ['gsec'] : JSON.stringify(d.gsec).match(/"pos"|"safe"|"carry"/));
        window.__writes.push({ leak: m && m[0], log: d.wlog || [], gx: d.gx || null, keys: d.keys });
      }
    }
    return put.apply(this, arguments);
  };
}
async function ready(ctx) {
  await ctx.addInitScript(spy);
  await ctx.addInitScript(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), window.__jj && __jj.R && __jj.R.busy() ? 30 : 100); }); // a tab behind another gets no frames: the boards run by the clock instead, slowly while nothing moves
}

function seat() {
  // not below 0.04: a beat then lasts under 0.01 s, which the board's Skip can never finish, and the game waits for ever
  // (that is why these tests used to hang; players always play at 1)
  window.JJ_TEST_SPEED = 0.05; const T = window.__play = { orders: 0, looks: 0, bad: [], hold: false }; let seen = null, at = 0;
  const screen = () => {
    const S = __jj.S, g = S.game, JG = window.JJG, out = []; if (g.phase === 'over' || g.phase === 'judge') return out;
    const disp = __jj.R._debug.disp(), me = g.players.find(q => q.cid === __jj.me()); if (!me) return out; T.looks++;
    if (me.side === 'l') { for (let r = 0; r < 6; r++) if (disp[100 + r] != null) out.push('posse screen draws gang rider ' + r); if ((__jj.uiNow().safe || []).length) out.push('posse screen draws a safehouse'); return out; }
    if (__jj.uiNow().cops) out.push('an outlaw screen holds the posse\'s officers');
    if (g.opts.rivals) { const F = __jj.full(); for (const r of JG.RIVALS[me.riders.includes(0) ? 1 : 0].riders) { if (disp[100 + r] != null) out.push('draws rival rider ' + r); if (F && F.secret && (!F.secret.away[r] || F.secret.carry[r] || F.secret.dest[r] || F.secret.tk[r].s || F.secret.tk[r].t)) out.push('holds rival rider ' + r); } }
    return out;
  };
  setInterval(() => { if (__jj.S.room) __jj.S.room.refresh(); }, 100); // the game's own reading of the room, more often
  setInterval(() => {
    const S = __jj.S, g = S.game; if (!g || !__jj.R || S.mode !== 'online') return;
    if (g !== seen || Date.now() - at > 400) { seen = g; at = Date.now(); const b = screen(); if (b.length) T.bad.push(b.join('; ')); }
    document.querySelectorAll('#overlayRoot .overlay').forEach(o => { if (!o.querySelector('.tierBadge')) o.remove(); }); // read and closed; the result stays
    if (__jj.R.busy()) { __jj.R.skip(true); return; }
    if (T.hold || g.phase !== 'play' || S.acting || !__jj.canAct()) return;
    if (g.turn === 0) { const F = __jj.full(); if (!F) return; __jj.commit(0, window.JJG.botAction(F, 0)); } else __jj.commit(g.turn, window.JJG.botAction(window.JJG.strip(g), g.turn));
    T.orders++;
  }, 50);
}
const play = p => p.evaluate(seat), hold = (p, on) => p.evaluate(v => { window.__play.hold = v; }, on);
const take = p => p.evaluate(() => { const T = window.__play || { bad: [] }, o = { orders: T.orders || 0, looks: T.looks || 0, bad: T.bad.splice(0), writes: window.__writes.splice(0) }; T.orders = T.looks = 0; return o; });
const moving = (p, limit) => { const t0 = Date.now(); let was = null, at = t0; return async () => { const r = await p.evaluate(() => __jj.S.doc && __jj.S.doc.rev); if (r !== was) { was = r; at = Date.now(); } return Date.now() - at < 45000 && Date.now() - t0 < limit * 1000; }; };
module.exports = { launch, ready, play, hold, moving, take };
