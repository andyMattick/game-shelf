// node tests/sim.js [games] [offset] [quiet]
// All-bot games: every action is checked against the rules, the posse's reckoning always contains Jesse's real stop
// and status, lawman bots never peek (their move doesn't change when his secret does), the sealed log opens and
// verifies, a third of the games run the online split (public state + Jesse's secret kept apart, referee on his side),
// and Andy's rules hold (recognized: no train/stage until new clothes, horse rides show a direction until a stolen
// horse, errands clear it; walking is free). Prints the balance by number of lawmen.
'use strict';
const JJ = require('../engine.js');
const TUNE = process.env.JJ_TUNE ? JSON.parse(process.env.JJ_TUNE) : {}, ONLYK = +process.env.JJ_K || 0;
const N = +process.argv[2] || 400, OFF = +process.argv[3] || 0, QUIET = process.argv[4] === 'quiet';
let err = 0, peeks = 0, peekChecks = 0, knowFail = 0, recogChecks = 0;
const fail = (m, st) => { err++; if (err < 10) console.error('FAIL', m, 'game', st && st.gid, 'slot', st && st.slot); };
const stats = {}, ranks = {}, bribes = {}, carriedWin = [];
const NOBRIBES = !!process.env.JJ_NOBRIBES; // the old rules, for a before/after
let hidChecks = 0, rumChecks = 0;
const S = (k) => stats[k] || (stats[k] = { n: 0, jesse: 0, how: {}, loot: 0, slots: 0, byPers: {}, robbedWins: 0, quietWins: 0, robGames: 0, quietGames: 0, walks: 0, legs: 0, recogLegs: 0, dirLegs: 0 });
const t0 = Date.now();
for (let g = OFF; g < OFF + N; g++) {
  const k = ONLYK || 2 + (g % 4), short = process.env.JJ_SHORT ? true : g % 5 === 4, online = g % 3 === 1;
  const jp = ['bold', 'ghost', 'fox'][Math.floor(g / 4) % 3];
  const players = [{ name: 'Jesse', bot: true, side: 'j', persona: jp }];
  for (let i = 0; i < k; i++) players.push({ name: 'L' + i, bot: true, side: 'l' });
  let st = JJ.newGame({ players, lawmen: k, short, opts: Object.assign({}, TUNE[k + (short ? 's' : '')] || TUNE[k] || {}, NOBRIBES ? { bribes: false } : {}), seed: 1000 + g, secretless: online, secretSeed: 77 + g });
  let sec = null;
  if (online) { if (JSON.stringify(st).includes('"secret"')) fail('secret in a secretless game', st); st = JJ.hide(st, 99 + g); sec = st.secret; st = JJ.strip(st); }
  const full = () => (online ? Object.assign(JJ.clone(st), { secret: JJ.clone(sec) }) : st);
  let guard = 0, robbed = 0;
  while (st.phase !== 'over' && guard++ < 400) {
    if (online) { // Jesse's device referees whenever the public state changes
      const r = JJ.referee(full()); if (r) { st = JJ.strip(r); sec = r.secret; break; }
      if (st.phase === 'judge') { fail('judge with no referee result', st); break; }
    }
    const F = full();
    // the posse's reckoning must contain the truth
    if (F.phase === 'play') {
      const ps = JJ.possibleStates(JJ.strip(F)).states, s = F.secret, code = s.pos * 4 + (s.needClothes ? 2 : 0) + (s.needHorse ? 1 : 0);
      if (!ps.has(code)) { knowFail++; fail('posse reckoning lost him (' + s.pos + ')', F); }
    }
    const pi = F.turn;
    let act;
    if (pi === 0) {
      act = JJ.botAction(F, 0);
      // a bribe: only where it may be paid, never more than he carries, and it always leaves a rumour in the log
      if (act.bribe) { const c = JJ.bribeChoices(F).find(x => x.kind === act.bribe); if (!c || !c.ok) fail('bot paid a bribe it could not', F); if (JJ.carried(F) < JJ.BRIBES[act.bribe].cost) fail('bribe with too few bags', F); }
      // Andy's rules on every option he had
      const s = F.secret, opts = JJ.jesseLegs(F);
      if (s.needClothes) { recogChecks++; if (opts.some(o => o.mode === 's' || o.mode === 't')) fail('recognized but could take train/stage', F); }
      if (opts.some(o => o.tk === 'w' && !JJ.ADJ.h[s.pos].includes(o.to))) fail('walk further than one trail', F);
    } else {
      act = JJ.botAction(F, pi);
      // peek check: move him somewhere else (and flip his status); a fair lawman bot plays the same
      if (g % 4 === 0 && F.secret) {
        peekChecks++;
        const alt = JJ.clone(F); alt.secret.pos = 1 + ((F.secret.pos + 37) % JJ.NS); alt.secret.needClothes = !alt.secret.needClothes;
        if (JSON.stringify(JJ.botAction(alt, pi)) !== JSON.stringify(act)) { peeks++; fail('lawman bot peeked', F); }
      }
    }
    const e = JJ.check(F, pi, act); if (e) { fail('bot made an illegal move: ' + e + ' ' + JSON.stringify(act), F); break; }
    if (pi === 0) {
      const before = F.secret, nl = F.log.length;
      const r = JJ.apply(F, 0, act);
      // log entries: horse rides show a direction exactly while his horse is known
      let s = JJ.clone(before), hot = F.hot | 0; // a hot trail (right after a robbery) shows the direction of any ride but a back trail
      act.legs.forEach((L, i) => {
        const ent = r.log[nl + i]; if (!ent) return;
        const st2 = S(k); st2.legs++; if (L.tk === 'w') st2.walks++; if (s.needClothes || s.needHorse) st2.recogLegs++;
        const wantDir = L.tk !== 'b' && (hot > 0 || (L.tk === 'h' && s.needHorse)); if ((ent.dir != null) !== wantDir) fail('direction shown wrongly', F);
        if (L.tk === 'h' && ent.dir != null) st2.dirLegs++; if (hot > 0) hot--; if (L.rob) hot = 2;
        if (L.rob) robbed++;
        if (s.needClothes && JJ.STOP[L.to].store) s.needClothes = false; if (s.needHorse && JJ.STOP[L.to].stables) s.needHorse = false;
        if (ent.rob || ent.shown) { s.needClothes = s.needHorse = true; }
      });
      if (act.bribe) { rumChecks++; const e0 = r.log[nl]; if (!e0 || e0.rum !== JJ.REGION[F.secret.pos]) fail('bribe without the right rumour', F); if (r.log.slice(nl + 1).some(x => x.rum)) fail('rumour on the second ride', F); }
      else if (r.log.slice(nl).some(x => x.rum)) fail('rumour without a bribe', F);
      if ((F.secret.hide || act.bribe === 'hide') && act.legs.some((L, i) => JJ.isReveal(F, F.slot + i))) { hidChecks++; if (r.log.slice(nl).some(x => x.shown)) fail('paid to hide but a poster went up', F); }
      if (r.phase !== 'over' && (r.secret.needClothes !== s.needClothes || r.secret.needHorse !== s.needHorse)) fail('errands not applied', F);
      if (online) { st = JJ.strip(r); sec = r.secret; } else st = r;
    } else {
      const before = st.pieces[pi].tickets[act.tk], jb = st.pieces[0].tickets[act.tk];
      st = JJ.apply(online ? st : F, pi, act); // online: the lawman's screen applies it to the public state only
      if (act.tk && act.tk !== 'w' && (st.pieces[pi].tickets[act.tk] !== before - 1 || st.pieces[0].tickets[act.tk] !== jb + 1)) fail('ticket not handed to Jesse', st);
      if (online && st.secret) fail('secret leaked into the public state', st);
    }
    // invariants
    const pos = st.pieces.slice(1).map(p => p.pos); if (new Set(pos).size !== pos.length) fail('two lawmen on one stop', st);
    for (const p of st.pieces) for (const t in p.tickets) if (p.tickets[t] < 0) fail('negative tickets', st);
    if (st.slot > st.opts.rounds + 2) fail('ran past the last round', st);
  }
  if (st.phase !== 'over') { fail('game did not end', st); continue; }
  const v = JJ.verify(st); if (!v.ok) fail('sealed log failed: ' + v.why, st);
  if (st.how === 'escape' && st.carried < st.opts.lootGoal) fail('escaped without 3 bags', st);
  if (st.winner === 'jesse') { if (!st.rank || JJ.rankOf(st.carried).id !== st.rank) fail('wrong rank', st); ranks[st.rank] = (ranks[st.rank] || 0) + 1; carriedWin.push(st.carried); }
  for (const b of (st.reveal.bribes || [])) bribes[b.kind] = (bribes[b.kind] || 0) + 1;
  const s = S(k + (short ? 's' : '')); s.n++; if (st.winner === 'jesse') s.jesse++; s.how[st.how] = (s.how[st.how] || 0) + 1; s.loot += st.loot; s.slots += st.log.length;
  const bp = s.byPers[jp] || (s.byPers[jp] = { n: 0, w: 0 }); bp.n++; if (st.winner === 'jesse') bp.w++;
  if (robbed) { s.robGames++; if (st.winner === 'jesse') s.robbedWins++; } else { s.quietGames++; if (st.winner === 'jesse') s.quietWins++; }
}
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
if (!QUIET) for (const key of Object.keys(stats).sort()) {
  const s = stats[key]; if (!s.n) continue;
  console.log(`${String(key).padEnd(3)} lawmen${String(key).endsWith('s') ? ' (short)' : '        '}: ${s.n} games, Jesse wins ${pct(s.jesse, s.n)}  [${Object.entries(s.how).map(([a, b]) => a + ' ' + b).join(', ')}]  loot ${(s.loot / s.n).toFixed(1)}, legs ${(s.slots / s.n).toFixed(1)} | ` +
    Object.entries(s.byPers).map(([p, x]) => `${p} ${pct(x.w, x.n)}`).join(' ') + ` | robbed: wins ${pct(s.robbedWins, s.robGames)} of ${s.robGames}, never robbed: ${pct(s.quietWins, s.quietGames)} of ${s.quietGames}`);
}
const all = Object.values(stats), L = all.reduce((a, s) => a + s.legs, 0);
const nG = all.reduce((a, s) => a + s.n, 0), nW = all.reduce((a, s) => a + s.jesse, 0), nWr = Object.values(ranks).reduce((a, b) => a + b, 0) || 1;
console.log(`Jesse wins ${pct(nW, nG)} of ${nG}${NOBRIBES ? ' (no bribes)' : ''}. Ranks of his wins: ${JJ.RANKS.map(r => `${r.name} ${pct(ranks[r.id] || 0, nWr)}`).join(', ')}. Bags carried away: ${(carriedWin.reduce((a, b) => a + b, 0) / nWr).toFixed(2)} a win. Carried by bags (wins): ${[0, 1, 2, 3, 4, 5, 6, 7].map(n => n + (n === 7 ? '+' : '') + ':' + carriedWin.filter(x => n === 7 ? x >= 7 : x === n).length).join(' ')}. Bribes: ${JJ.BRIBE_KINDS.map(k => `${k} ${bribes[k] || 0}`).join(', ')} (${((Object.values(bribes).reduce((a, b) => a + b, 0)) / nG).toFixed(2)} a game); rumour checks ${rumChecks}, hide checks ${hidChecks}`);
console.log(`games ${N}, rule errors ${err}, peeks ${peeks}/${peekChecks}, reckoning lost him ${knowFail}, recognized checks ${recogChecks}, walk ${pct(all.reduce((a, s) => a + s.walks, 0), L)} of his legs, recognized ${pct(all.reduce((a, s) => a + s.recogLegs, 0), L)}, horse rides with a direction ${all.reduce((a, s) => a + s.dirLegs, 0)}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(err ? 1 : 0);
