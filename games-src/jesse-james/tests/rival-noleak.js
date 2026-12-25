// Rule F (Andy, Dec 18): in rival gangs you never see the other gang. Plays rival gangs in the browser, vs bots and on
// one device (two people, a curtain between them), and at every moment checks what the screen holds:
//  - the renderer never draws a rival rider (disp[100 + r] is null, no tap target for them), before the game ends;
//  - the state handed to the screen (shownState) has every rival rider off the map, with no loot, ticket or stop;
//  - no rival rider's stop name appears in the riders strip, the reports, the log, the dock or the caption unless it is
//    public (a sighting, a robbery, a capture, a jail) or also one of the viewer's own places;
//  - the posse's hidden officers never reach an outlaw's screen.
//   NODE_PATH=$(npm root -g) node tests/rival-noleak.js [turns]
// [turns]: how many orders the people give in each of the two games (24: about half a short chase). The page looks at itself
// about 15 times a second all the while, beats included; the board is drawn flat (the riders drawn and their tap targets
// are the same). A game that stops moving for a minute is a failure, not a wait.
// Online (Dec 18): MODE=online runs tests/rival-online.js, the same rule with three devices, each gang's own secret,
// the room's writes and the hand-overs between the gangs checked as well.
if (process.env.MODE === 'online') { const r = require('child_process').spawnSync(process.execPath, [__dirname + '/rival-online.js', process.argv[2] || 'all'], { stdio: 'inherit', env: process.env }); process.exit(r.status); }
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = require('./serve.js').url + '?flat=1', TURNS = +process.argv[2] || 24;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  let fails = 0, checks = 0; const errs = [];
  for (const mode of (process.env.MODE ? [process.env.MODE] : ['bots', 'device'])) {
    const p = await b.newPage({ viewport: { width: 844, height: 390 } }); p.on('pageerror', e => { errs.push(e.message); if (errs.length < 3) console.log('PAGEERR', mode, (e.stack || '').split('\n').slice(0, 4).join(' | ')); });
    await p.addInitScript(() => { window.JJ_TEST_SPEED = 0.05; }); // (it was set before the reload, so every beat played at full length)
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:tour', JSON.stringify({ j: true, l: true, g: true, gl: true })); localStorage.setItem('jj:fast', 'true'); }); await p.reload(); await sleep(300);
    await p.evaluate(m => { const players = m === 'bots' ? [{ name: 'You', side: 'j' }, { name: 'Younger bot', side: 'j', bot: true }, { name: 'Law', side: 'l', bot: true }] : [{ name: 'Ann', side: 'j' }, { name: 'Ben', side: 'j' }, { name: 'Law', side: 'l', bot: true }]; __jj.startLocal({ gm: 'gang', rivals: true, players, short: true, label: 'noleak' }); }, mode);
    if (process.env.V) console.log(mode, 'started');
    // the page looks at itself, then plays on: one look and at most one order each time, so nothing changes in between
    await p.evaluate(max => {
      const T = window.__look = { turns: 0, checks: 0, bad: [], done: false, seen: new Set() };
      const look = () => {
        const S = __jj.S, g = S.game; if (!g) return { wait: 1 }; if (g.phase === 'over') return { over: 1 };
        const cur = document.querySelector('.overlay.curtain #cOK'); if (cur) { cur.click(); return { wait: 1 }; }
        document.querySelectorAll('#overlayRoot .overlay:not(.curtain)').forEach(o => o.remove());
        const JG = window.JJG, vg = S.vGang == null ? 0 : S.vGang, mine = JG.RIVALS[vg].riders, other = [0, 1, 2, 3, 4, 5].filter(r => !mine.includes(r));
        const out = { bad: [], n: 0 };
        if (__jj.view() === 'j' && g.secret) {
          const shown = __jj.full(); out.n++;
          // the renderer
          const disp = __jj.R._debug.disp(); for (const r of other) { if (disp[100 + r] != null) out.bad.push(`rival rider ${r} drawn at ${disp[100 + r]}`); if (__jj.R._debug.pieceXY(100 + r)) out.bad.push(`rival rider ${r} has a tap target`); }
          // the state the screen holds
          for (const r of other) if (shown.secret && (!shown.secret.away[r] || shown.secret.carry[r] || shown.secret.dest[r])) out.bad.push(`rival rider ${r} in the shown state`);
          if ((__jj.hv() && __jj.hv().lsec) || __jj.uiNow().cops) out.bad.push('the posse\'s officers on an outlaw screen');
          // the words on screen
          const pub = new Set([...g.sightings.map(s => s.stop), ...g.captures.map(c => c.at), ...g.captures.map(c => c.jesseAt).filter(x => x != null), ...g.jobs.map(j => j.stop), ...(g.closedSafe || []).map(c => c.at), ...g.pieces.slice(1).map(x => x.pos), ...g.log.flatMap(e => [...(e.stole || []), ...(e.jailed || []).map(x => x.at), ...(e.released || []).map(x => x.at), ...(e.brk || []).map(x => x.at)]), ...(g.witness || []).map(w => w.at), ...g.plog.flatMap(e => e.init || (e.l ? [e.to] : []))]);
          const own = new Set(); for (const r of mine) if (g.secret.pos[r]) own.add(g.secret.pos[r]); for (const s of (shown.secret.safe || [])) own.add(s); (__jj.uiNow().dests || []).forEach(d => own.add(d.to)); for (const r of mine) { const a = g.secret.pos[r]; for (const k2 of ['h', 's', 't', 'r']) for (const y of (window.JJ.ADJ[k2][a] || [])) own.add(y); for (const y of window.JJ.H2[a].keys()) own.add(y); for (const y of window.JJ.BACK[a]) own.add(y); }
          // the wanted card names our own rider's nearest general store and stables (by trail, maybe 3 trails off): our own place, not a rival's
          for (const r of mine) { const a = g.secret.pos[r]; if (!a) continue; for (const k2 of ['store', 'stables']) { let b = null; for (const s of window.JJ.MAP.stops) if (s[k2] && s.id !== a && (!b || window.JJ.DW[a][s.id] < window.JJ.DW[a][b])) b = s.id; if (b) own.add(b); } }
          const text = ['#riders', '#news', '#sideLog', '#panel', '#hint', '#capText', '#away', '#place'].map(q => (document.querySelector(q) || {}).textContent || '').join(' | ');
          for (const r of other) { const s = g.secret.pos[r]; if (!JG.onMap(g, g.secret, r) || pub.has(s) || own.has(s)) continue; const nm = window.JJ.STOP[s].name; if (new RegExp('\\b' + nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(text)) out.bad.push(`rival ${r}'s stop "${nm}" named on screen`); }
        }
        if (T.turns >= max) return { over: 1 };
        // move on: our own gang's order by its bot, on our own masked copy
        if (__jj.canAct() && g.turn === 0) { const F = __jj.full(); const a = JG.botAction(F, 0); if (a) { __jj.commit(0, a); out.moved = 1; } }
        return out;
      };
      const tick = () => { let x; try { x = look(); } catch (e) { x = { bad: ['the look itself failed: ' + e.message] }; } if (x.n) { T.checks += x.n; T.seen.add(__jj.S.vGang == null ? 0 : __jj.S.vGang); } if (x.moved) T.turns++; if (x.bad && x.bad.length) T.bad.push(x.bad.join('; ')); if (x.over) { T.done = true; return; } setTimeout(tick, 60); };
      tick();
    }, TURNS);
    let T = null, was = '', at = Date.now();
    for (;;) {
      await sleep(400); T = await p.evaluate(() => { const T = window.__look, g = __jj.S.game; return { turns: T.turns, checks: T.checks, bad: T.bad.slice(0, 8), n: T.bad.length, done: T.done, gangs: [...T.seen], key: g.fx.seq + ':' + g.turn + ':' + T.turns, at: { ph: g.phase, slot: g.slot, turn: g.turn, can: __jj.canAct(), busy: __jj.R.busy(), view: __jj.view(), ov: document.querySelectorAll('#overlayRoot .overlay').length } }; });
      if (process.env.V) console.log(mode, JSON.stringify(T.at), T.turns, T.checks);
      if (T.done) break; if (T.key !== was) { was = T.key; at = Date.now(); } else if (Date.now() - at > 60000) { fails++; console.log('FAIL', mode, 'the game stopped moving', JSON.stringify(T.at)); break; }
    }
    checks += T.checks; fails += T.n; for (const x of T.bad) console.log('FAIL', mode, x);
    if (T.turns < Math.min(5, TURNS) || T.checks < 50 || T.gangs.length < (mode === 'device' ? 2 : 1)) { fails++; console.log('FAIL', mode, 'too little was looked at', JSON.stringify([T.turns, T.checks, T.gangs])); }
    console.log(mode, 'turns', T.turns, 'looks', T.checks, 'round', T.at.slot);
    await p.close();
  }
  console.log(`rival no-leak: ${checks} screen checks, ${fails} failed; page errors ${errs.length ? errs.slice(0, 3).join(' / ') : 'none'}`);
  await b.close(); process.exit(fails || errs.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
