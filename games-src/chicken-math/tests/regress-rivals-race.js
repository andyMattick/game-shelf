// Rivals that keep up, 2026-12-26. A first-time player won a Short game $555 to $262, $191 and $111, was $253 ahead
// before the last season, stopped reading what the farms did and called year 2 work; and found the morning card three
// phone screens long (finding L9: "place, last night, what I won. Fold the rest").
// The rules this became (each failed on version 15 first):
//   words   every rival has one line, from dawn to dawn: "Gained $41 on you: 4 new Leghorns." / "Fell $12 back: lost 1
//           to a hawk." The dollars are the two farms' own worths, and the reason is something that farm really did.
//   card    the morning card opens on my place and one such line a rival, then last night, then what was won; the rest
//           (moods, broody and old hens, sales, prices, dirt) is folded shut under one heading
//   tab     the Rivals tab says the same line under each farm's name, and answers "What is this farm up to?"
//   plan    a rival that sees a farm ahead of it (worth, hens or room) goes all in: the same turn it keeps less money
//           back and builds room for hens; a farm with a predator that comes back spends its last dollars on that first
//   race    against the stand-in for that player (tests/good-player.js), over 120 Short games with 3 rivals, the best
//           rival is on average within $60 at the dawn of the last season, and at most 2 rivals in 100 end under $141
// node tests/regress-rivals-race.js [shots dir]
const fs = require('fs'), path = require('path'), vm = require('vm');
const pw = require('./pw'), { serve } = require('./serve'), R = require('./race');
const SHOTS = process.argv[2], dir = process.env.GAME ? path.resolve(process.env.GAME) : path.join(__dirname, '..');
let fails = 0; const ok = (k, c, m) => { if (!c) { fails++; console.log(`FAIL: ${k}: ${m || ''}`); } else console.log(`ok    ${k}`); };
const LINE = /^(Gained \$(\d+) on you|Fell \$(\d+) back|Kept pace with you)(: [^.]+)?\.$/;

function words() {
  const ctx = vm.createContext({ console });
  for (const f of ['engine.js', 'bots.js', 'tell.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'good-player.js'), 'utf8'), ctx);
  const { CM, CMBot: Bot, CMTell: T, CMGood: Good } = ctx;
  if (typeof T.race !== 'function') { ok('words: a line for each rival', false, 'CMTell.race is missing'); return; }
  let n = 0, bad = [], long = [], lies = [], gains = 0, falls = 0, reasons = 0;
  for (let g = 0; g < 12; g++) {
    let st = CM.newGame(8100 + g, { years: 2, farms: 4, name: 'Me', meLast: true }), seen = -1, i = 0;
    while (!st.over && i++ < 60000) {
      const p = CM.actor(st);
      if (p === 0 && st.t !== seen) {
        seen = st.t;
        for (const F of st.farms.slice(1)) {
          const r = T.race(st, F, 0);
          if (st.t === 0) { if (r) bad.push('a line in the first Spring: ' + r.txt); continue; }
          if (!r) { bad.push(`no line for ${F.name} at season ${st.t}`); continue; }
          n++; const m = LINE.exec(r.txt), d = (st.wd[1][F.id] - st.wd[0][F.id]) - (st.wd[1][0] - st.wd[0][0]);
          if (!m || r.d !== d || +(m[2] || m[3] || 0) !== Math.abs(d) || (d > 0) !== /^Gained/.test(r.txt) || (d < 0) !== /^Fell/.test(r.txt)) bad.push(`${F.name}, season ${st.t}: "${r.txt}" but the farms' worths say ${d}`);
          if ((F.name + ' ' + r.txt).length > 120) long.push(r.txt);
          if (d > 0) gains++; if (d < 0) falls++; if (m && m[4]) reasons++;
          // the reason is true
          const evs = st.ev.filter(e => e.f === F.id && e.t === st.t - 1), T0 = (evs.find(e => e.k === 'back') || {}).trip || { bought: [] };
          const nw = /(\d+) new (\w[\w ]*?)s?[.]?$/.exec((m && m[4]) || ''), rib = /(\d+) ribbons? at the fair, \$(\d+)/.exec(r.txt), lost = /lost (\d+) to/.exec(r.txt);
          if (nw && !/coop|run/.test(nw[2])) { const got = T0.bought.filter(x => /hens?$|pullets?$|\(from /.test(x)).reduce((s, x) => s + (+(/^(\d+) /.exec(x) || [0, 1])[1]), 0); if (got !== +nw[1]) lies.push(`"${r.txt}" but it brought home ${JSON.stringify(T0.bought)}`); }
          if (rib && F.ribbons.filter(z => z.t === st.t - 1).length !== +rib[1]) lies.push(`"${r.txt}" but it has ${F.ribbons.filter(z => z.t === st.t - 1).length} ribbons from that fair`);
          if (lost && evs.filter(e => e.k === 'pred' && e.res === 'ate').reduce((s, e) => s + (e.who || []).length, 0) !== +lost[1]) lies.push(`"${r.txt}" but the night says otherwise`);
        }
      }
      st = CM.apply(st, p, p ? Bot.act(st, p) : Good.play(st, 0));
    }
  }
  ok('words: a line for each rival every morning from the second season', n >= 12 * 7 * 3 && !bad.length, `${n} lines; ${bad.length} wrong, e.g. ${bad[0]}`);
  ok('words: the dollars are the farms\' own worths', !bad.length, bad.slice(0, 2).join(' | '));
  ok('words: 120 letters or fewer with the name', !long.length, long[0]);
  ok('words: the reason is something the farm did', !lies.length, `${lies.length}: ${lies[0]}`);
  ok('words: farms gain and fall back, and most lines say why', gains > n / 10 && falls > n / 10 && reasons > n * 0.6, `${gains} gained, ${falls} fell back, ${reasons} of ${n} with a reason`);
  // the Why? answer: one or two sentences, and the ladder ends on how you win
  const st = CM.newGame(8100, { years: 2, farms: 4, name: 'Me', meLast: true }), steps = T.TOPICS.indexOf('rival') >= 0 ? T.steps(st, 0, 'rival', 1) : [];
  ok('words: "What is this farm up to?" is answered in five steps or fewer and ends on how you win', steps.length >= 2 && steps.length <= 5 && /wins\.?$/.test(steps[steps.length - 1].t) && steps.every(x => x.t.split(/[.!?] /).length <= 2), JSON.stringify(steps.map(x => x.t)));

  // plan: the same farm on the same morning, level and then with a farm ahead of it
  if (typeof Bot.behind !== 'function') { ok('plan: a farm that is behind goes all in', false, 'CMBot.behind is missing'); return; }
  let st2 = CM.newGame(8200, { years: 2, farms: 4, name: 'Me', meLast: true }), k = 0;
  while (st2.t < 2 && k++ < 9000) { const p = CM.actor(st2); st2 = CM.apply(st2, p, p ? Bot.act(st2, p) : { t: 'end', skip: CM.bills(st2, st2.farms[0]).map(x => x.id) }); }
  const pid = CM.actor(st2), copy = () => JSON.parse(JSON.stringify(st2));
  const turn = s0 => { let s = s0, acts = [], j = 0; while (CM.actor(s) === pid && s.t === s0.t && j++ < 120) { const a = Bot.act(s, pid); acts.push(a); s = CM.apply(s, pid, a); } return { acts, F: s.farms[pid] }; };
  const level = copy(); for (const G of level.farms) if (G.id !== pid) { G.cash = Math.min(G.cash, 20); G.birds = G.birds.slice(0, 5); }
  level.farms[pid].cash = 90; const A = copy(); A.farms[pid].cash = 90; A.farms[0].cash += 300;
  for (const s of [level, A]) { const F = s.farms[pid]; F.dens = []; F.next = null; for (const b of F.birds) if (b.s === 'h') b.a = Math.min(b.a, 6); }
  ok('plan: level with every farm it is not behind; with a farm $300 ahead it is', Bot.behind(level, level.farms[pid]) < Bot.ALL_IN && Bot.behind(A, A.farms[pid]) >= Bot.ALL_IN, `${Bot.behind(level, level.farms[pid])} and ${Bot.behind(A, A.farms[pid])} against ${Bot.ALL_IN}`);
  const t1 = turn(level), t2 = turn(A), hens = F => F.birds.filter(b => b.s === 'h').length, room = F => CM.homes(F).reduce((s, H) => s + H.room, 0);
  ok('plan: behind, it ends the turn with more hens or more room than it does when level', hens(t2.F) + room(t2.F) > hens(t1.F) + room(t1.F), `level: ${hens(t1.F)} hens, ${room(t1.F)} places, $${t1.F.cash}; behind: ${hens(t2.F)} hens, ${room(t2.F)} places, $${t2.F.cash}`);
  ok('plan: behind, it keeps less money back', t2.F.cash < t1.F.cash, `$${t2.F.cash} against $${t1.F.cash}`);
  // an owl that took a bird comes back: the open runs are netted with the last dollars
  const O = copy(), F = O.farms[pid]; F.dens = [{ type: 'owl' }]; F.next = null; F.cash = 12; const open = () => CM.homes(F).reduce((s, H) => s + (H.birds.length ? H.runs.filter(r => !F.lot[r].net).length : 0), 0);
  for (const H of CM.homes(F)) for (const r of H.runs) F.lot[r].net = 0; A.farms[0].cash += 0; O.farms[0].cash += 300;
  const before = open(), after = (() => { let s = O, j = 0; while (CM.actor(s) === pid && s.t === O.t && j++ < 120) s = CM.apply(s, pid, Bot.act(s, pid)); const G = s.farms[pid]; return CM.homes(G).reduce((n, H) => n + (H.birds.length ? H.runs.filter(r => !G.lot[r].net).length : 0), 0); })();
  ok('plan: a hawk or owl that comes back is tonight\'s job: with $12 and its eggs to sell, every open run is netted that turn', before > 0 && after === 0, `${before} open runs before its turn, ${after} after`);
}

(async () => {
  words();
  // race: the stand-in against three rivals (one lane a processor; about two minutes)
  const o = R.sum(await R.race('good', 2, 4, 120, 7000));
  ok('race: the best rival is within $60 of the good player at the dawn of the last season, on average', o.ahead <= 60, `$${o.ahead} ahead (wins ${o.win} in 100, ends $${o.me} to $${o.best})`);
  ok('race: the good player is not over $100 ahead in more than 4 games in 10', o.far <= 40, `${o.far} in 100`);
  ok('race: at most 2 rivals in 100 end under a new farm\'s worth', o.under <= 2, `${o.under} in 100`);

  const srv = await serve(), br = await pw.launch(), errs = [];
  if (!br) { console.log('SKIP: no browser'); srv.close(); process.exit(fails ? 1 : 0); }
  try {
    for (const [w, h, mobile, tag] of [[390, 844, true, 'p390'], [393, 672, true, 'p393'], [1280, 800, false, 'd1280']]) {
      const pg = await pw.page(br, w, h, mobile, errs), shot = async n => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${tag}-${n}.png` }); };
      await pw.newFarm(pg, srv.url);
      // every farm is played to my turn in Fall of year 2 (the good player's game would do; bots are quicker), then the card
      await pg.evaluate(() => { let st = CM_UI.S.st; for (let i = 0; i < 30000 && !(st.t === 6 && CM.actor(st) === 0); i++) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); }
        const F = st.farms[0]; st.evN++; st.ev.push({ n: st.evN, t: 5, k: 'broody', f: 0, txt: 'Boots in coop A has gone broody. Give her fertile eggs to hatch (up to 6).' }); st.evN++; st.ev.push({ n: st.evN, t: 5, k: 'boss', f: 0, txt: 'Opal bossed the hens of coop A about: they lost a heart.' });
        CM_UI.S.st = st; CM_UI.U.queue.length = 0; CM_UI.S.seen = st.evN; CM_UI.showBig({ k: 'season', t: st.t, txt: 'Fall, year 2' }); });
      await pg.waitForSelector('#big .morning'); await pg.waitForTimeout(400);
      const card = await pg.evaluate(() => { const m = document.querySelector('#big .morning'), kids = [...m.children].map(e => e.tagName === 'DETAILS' ? 'fold' : (e.className || e.tagName).split(' ')[0]);
        const fold = m.querySelector('details.mmore'), rows = [...m.querySelectorAll('.nbrow')].map(r => ({ name: r.querySelector('b').textContent, line: (r.querySelector('small') || {}).textContent || '', h: r.getBoundingClientRect().height, gain: r.classList.contains('gain') }));
        return { kids, rows, fold: fold ? { open: fold.open, sum: fold.querySelector('summary').textContent.trim(), h: fold.querySelector('summary').getBoundingClientRect().height, n: fold.querySelectorAll('p').length } : null,
          loose: [...m.querySelectorAll('.mmood, .mmarket, .mprices, .mgood, .mhelp')].filter(e => !e.closest('details')).length, standFirst: !!m.querySelector('.mnb .standline'),
          wd: CM_UI.S.st.wd, tall: m.getBoundingClientRect().height, vh: innerHeight, eggs: [...m.children].some(e => e.tagName === 'P' && /eggs laid/.test(e.textContent)) }; });
      ok(`${tag} card: one race line a rival`, card.rows.length === 3 && card.rows.every(r => LINE.test(r.line) && r.h >= 40 && (r.name + ' ' + r.line).length <= 120), JSON.stringify(card.rows));
      ok(`${tag} card: a farm that gained is marked, one that fell back is not`, card.rows.every(r => r.gain === /^Gained/.test(r.line)), JSON.stringify(card.rows.map(r => [r.gain, r.line])));
      const iN = card.kids.indexOf('mnb'), iNight = card.kids.indexOf('mnight'), iWon = card.kids.indexOf('mctr'), iFold = card.kids.indexOf('fold');
      ok(`${tag} card: my place and the rivals first, then last night, then what was won, then the fold`, card.standFirst && iN >= 0 && iN <= 1 && iFold > iN && (iNight < 0 || (iNight > iN && iNight < iFold)) && (iWon < 0 || (iWon > iN && iWon < iFold)), card.kids.join(' > '));
      ok(`${tag} card: the rest is folded shut under one heading that can be tapped`, card.fold && !card.fold.open && card.fold.h >= 40 && card.fold.n >= 2 && !card.loose && /\d/.test(card.fold.sum), JSON.stringify(card.fold) + ` loose ${card.loose}`);
      ok(`${tag} card: the eggs and the tin are outside the fold`, card.eggs, card.kids.join(' > '));
      ok(`${tag} card: no longer than one and a half screens before the fold is opened`, card.tall <= card.vh * 1.5, `${Math.round(card.tall)} px on a ${card.vh} px screen`);
      await shot('morning');
      await pg.evaluate(() => { const d = document.querySelector('#big details.mmore'); if (d) d.querySelector('summary').click(); }); await pg.waitForTimeout(150);
      ok(`${tag} card: a tap opens the rest`, await pg.evaluate(() => { const d = document.querySelector('#big details.mmore'); return !!d && d.open && /broody/.test(d.innerText); }), 'the fold did not open, or the broody hen is not in it'); await shot('morning-open');
      await pw.toMyTurn(pg);
      await pg.evaluate(() => { CM_UI.U.tab = 'rivals'; CM_UI.render(); }); await pg.waitForTimeout(200);
      const tab = await pg.evaluate(() => [...document.querySelectorAll('#main .card.rival')].map(c => ({ name: c.querySelector('h3').textContent, line: (c.querySelector('.race') || {}).textContent || '', why: !!c.querySelector('.whyb'), y: c.querySelector('.race') ? c.querySelector('.race').getBoundingClientRect().top - c.querySelector('h3').getBoundingClientRect().bottom : 999 })));
      ok(`${tag} tab: the same line under each farm's name`, tab.length === 3 && tab.every((c, i) => c.line.replace(/^[▲▼=] ?/, '') === card.rows[i].line && c.y < 40), JSON.stringify(tab));
      ok(`${tag} tab: "What is this farm up to?" beside it`, tab.every(c => c.why), JSON.stringify(tab.map(c => c.why)));
      await shot('rivals-tab');
      const lay = await pw.layout(pg, '#main');
      ok(`${tag} tab: no sideways scroll, nothing small to tap`, !lay.over && !lay.small.length, JSON.stringify(lay));
      if (tab.length && tab[0].why) { await pw.press(pg, '#main .card.rival .whyb', mobile); await pg.waitForTimeout(200); const a = await pg.evaluate(() => { const s = document.querySelector('#sheet:not([hidden])') || document.querySelector('.whybox, .whyans'); return s ? s.innerText : document.body.innerText; }); ok(`${tag} tab: the answer names the rule`, /stops saving and buys hens/.test(a), a.replace(/\s+/g, ' ').slice(0, 160)); await shot('rivals-why'); }
      await pg.close();
    }
    ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  } finally { await br.close(); srv.close(); }
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
