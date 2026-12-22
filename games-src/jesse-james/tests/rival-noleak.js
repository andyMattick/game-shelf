// Rule F (Andy, Dec 18): in rival gangs you never see the other gang. Plays rival gangs in the browser, vs bots and on
// one device (two people, a curtain between them), and at every moment checks what the screen holds:
//  - the renderer never draws a rival rider (disp[100 + r] is null, no tap target for them), before the game ends;
//  - the state handed to the screen (shownState) has every rival rider off the map, with no loot, ticket or stop;
//  - no rival rider's stop name appears in the riders strip, the reports, the log, the dock or the caption unless it is
//    public (a sighting, a robbery, a capture, a jail) or also one of the viewer's own places;
//  - the posse's hidden officers never reach an outlaw's screen.
//   NODE_PATH=/opt/npm-tools/node_modules node tests/rival-noleak.js [turns]
// Online (Dec 18): MODE=online runs tests/rival-online.js, the same rule with three devices, each gang's own secret,
// the room's writes and the hand-overs between the gangs checked as well.
if (process.env.MODE === 'online') { const r = require('child_process').spawnSync(process.execPath, [__dirname + '/rival-online.js', process.argv[2] || 'all'], { stdio: 'inherit', env: process.env }); process.exit(r.status); }
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = require('./serve.js').url, TURNS = +process.argv[2] || 40;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let fails = 0, checks = 0; const errs = [];
  for (const mode of (process.env.MODE ? [process.env.MODE] : ['bots', 'device'])) {
    const p = await b.newPage({ viewport: { width: 844, height: 390 } }); p.on('pageerror', e => { errs.push(e.message); if (errs.length < 3) console.log('PAGEERR', mode, (e.stack || '').split('\n').slice(0, 4).join(' | ')); });
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:tour', JSON.stringify({ j: true, l: true, g: true, gl: true })); window.JJ_TEST_SPEED = 0.05; localStorage.setItem('jj:fast', 'true'); }); await p.reload(); await sleep(300);
    await p.evaluate(m => { const players = m === 'bots' ? [{ name: 'You', side: 'j' }, { name: 'Younger bot', side: 'j', bot: true }, { name: 'Law', side: 'l', bot: true }] : [{ name: 'Ann', side: 'j' }, { name: 'Ben', side: 'j' }, { name: 'Law', side: 'l', bot: true }]; __jj.startLocal({ gm: 'gang', rivals: true, players, short: true, label: 'noleak' }); }, mode);
    let turns = 0; if (process.env.V) console.log(mode, 'started');
    for (let k = 0; k < 4000 && turns < TURNS; k++) {
      const r = await p.evaluate(() => {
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
        // move on: our own gang's order by its bot, on our own masked copy
        if (__jj.canAct() && g.turn === 0) { const F = __jj.full(); const a = JG.botAction(F, 0); if (a) { __jj.commit(0, a); out.moved = 1; } }
        return out;
      });
      if (process.env.V && k % 40 === 0) console.log(mode, k, JSON.stringify(await p.evaluate(() => { const g = __jj.S.game; return g && { ph: g.phase, slot: g.slot, turn: g.turn, can: __jj.canAct(), busy: __jj.R.busy(), view: __jj.view(), ov: document.querySelectorAll('#overlayRoot .overlay').length }; })));
      if (r.over) break; if (r.moved) turns++;
      if (r.n) checks += r.n; if (r.bad && r.bad.length) { fails++; if (fails < 8) console.log('FAIL', mode, r.bad.join('; ')); }
      await sleep(r.wait ? 150 : 60);
    }
    console.log(mode, 'turns', turns);
    await p.close();
  }
  console.log(`rival no-leak: ${checks} screen checks, ${fails} failed; page errors ${errs.length ? errs.slice(0, 3).join(' / ') : 'none'}`);
  await b.close(); process.exit(fails || errs.length ? 1 : 0);
})();
