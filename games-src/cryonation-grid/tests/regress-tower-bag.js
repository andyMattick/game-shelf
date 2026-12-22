// Regression (Andy, 2026-12-21): "at the end of each round, 2 colors are drawn, the remaining stay in the tower for
// future rounds ... come up with a name for each of these and AI effects/planet effects for each one. The planet/AI
// determines the punishment, the czars/president dole them out." Holds, over seeded all-bot games:
//   1. the tower is a bag (st.bag): every card played puts a cube of its colour in; cubes not drawn stay for later
//      rounds (none vanish, none appear but the plays)
//   2. at the end of each round 2 cubes are drawn (a 'draw' event naming both), once a round, while 2 or more are in
//   3. the pair picks its event: X.events has one for each of the 10 pairs, each with a name, an AI effect and a
//      Planet effect; the draw's key and id match the pair (CG.evKey)
//   4. the column follows the seesaw and the planet: after the Reckoning, the Planet effect only; otherwise the AI
//      effect if the seesaw is on the Doubt side or at 0, the Planet effect if the planet is restless or angry, both
//      if both, and the AI effect, mild, if neither. Strength: the AI's from the band (doubt: restless, deep doubt:
//      angry, else mild), the planet's its level (mild when calm after the Reckoning)
//   5. the chooser: a double is that colour's Czar's (Mining: Resource, Energy: Energy, Food: Food, Soldiers: Pit Boss),
//      else the President; a mixed pair, the President
//   6. the chosen leader takes it: every target named by the chooser gets at least one effect ('hitfx'), Hunting
//      Season hurts each target's people (one already wounded is spared: if all are, nobody is hurt), Ration Audit takes food from the target's stash, Power Grab and Lightning
//      Strike put a target's building out next round, Curfew keeps a target's colonist home next round
//   7. bots choose: no bot leader picks itself, and more than one leader gets picked across games
// Browser (skip with --engine): at 1280x800 and 390x844, after a draw the event card (.tevent) shows the two cubes
// (.cube with data-job), the event's name, the column(s) that fired and why, who chose and who got hit; the tower box
// shows its cubes by colour and the odds of the likely pairs. Screenshots go to the shots dir.
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-tower-bag.js [--engine] [shots dir]
const { CG, D } = require('../tools/load.cjs')();
const fs = require('fs');
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const OUT = process.argv.slice(2).find(a => !/^--/.test(a)) || '/tmp/cg-shots/tower-bag';
const JOBS = ['miner', 'engineer', 'farmer', 'soldier'], CZ = { miner: 'resource', engineer: 'energy', farmer: 'food', soldier: 'pitboss' };
const seedOf = g => g * 2741 + 3;

// 3. the table
{
  const E = D.events || {}, bad = [];
  for (let i = 0; i < 4; i++) for (let j = i; j < 4; j++) {
    const key = CG.evKey ? CG.evKey(JOBS[j], JOBS[i]) : null, e = key && E[key];
    if (!e || !e.id || !e.name || !e.ai || !e.ai.name || !e.ai.text || !e.planet || !e.planet.name || !e.planet.text) bad.push(`${JOBS[i]}+${JOBS[j]}: ${key}`);
    if (key && CG.evKey(JOBS[i], JOBS[j]) !== key) bad.push(`evKey is not symmetric for ${JOBS[i]}+${JOBS[j]}`);
  }
  ok(Object.keys(E).length === 10 && !bad.length, `X.events has the 10 pairs, each with a name, an AI effect and a Planet effect (${Object.keys(E).length}; ${bad.join(' | ')})`);
}

const b1 = [], b2 = [], b3 = [], b4 = [], b5 = [], b6 = [], b7 = [];
let draws = 0, rounds = 0, events = 0, fired = { ai: 0, planet: 0, both: 0 }, bags = [], picked = new Set(), spec = {};
for (let g = 1; g <= 30; g++) {
  let st = CG.newGame(seedOf(g), { noPlayer: true }), n = 0; const drawsIn = {};
  try {
    while (!st.over) {
      const who = st.step.who, a = CG.botAction(st, who);
      if (st.step.k === 'hit' && a.to) { const tos = String(a.to).split('.'); if (tos.indexOf(who) >= 0) b7.push(`g${g} r${st.round}: ${who} picks itself`); tos.forEach(x => picked.add(x)); }
      const before = st, prev = (before.bag || []).map(c => c.id);
      const n1 = CG.apply(st, who, a); if (n1.lastRefused) throw new Error('bot refused: ' + n1.lastRefused.why);
      const evs = n1.ev || [];
      const shown = evs.filter(e => e.t === 'reveal').reduce((x, e) => x + e.plays.length, 0);
      const dr = evs.filter(e => e.t === 'draw');
      const drawn = [].concat(...dr.map(e => e.ids || []));
      const now = (n1.bag || []).map(c => c.id);
      if (!Array.isArray(n1.bag)) b1.push(`g${g}: no bag`);
      else {
        if (now.length !== prev.length + shown - drawn.length) b1.push(`g${g} r${n1.round}: bag ${prev.length} + ${shown} played − ${drawn.length} drawn = ${now.length}?`);
        for (const id of prev) if (drawn.indexOf(id) < 0 && now.indexOf(id) < 0) b1.push(`g${g} r${n1.round}: cube ${id} vanished`);
      }
      for (const e of dr) { drawsIn[e.r] = (drawsIn[e.r] || 0) + 1; bags.push(e.left + 2); for (const id of e.ids || []) if (prev.indexOf(id) < 0) b2.push(`g${g} r${e.r}: drew ${id}, not in the bag`); }
      // a round has ended: one draw in it, unless fewer than 2 cubes were in the bag at its end
      if (n1.round > before.round && before.round >= 1) {
        rounds++;
        const R = before.round, d = drawsIn[R] || 0;
        if (d > 1 || (!d && prev.length - drawn.length + shown >= 2)) b2.push(`g${g} r${R}: ${d} draws, ${prev.length + shown - drawn.length} cubes left`);
      }
      for (const e of dr) {
        draws++;
        if (!e.cubes || e.cubes.length !== 2 || !e.ids || e.ids.length !== 2) { b2.push(`g${g}: a draw of ${e.cubes && e.cubes.length}`); continue; }
        const key = CG.evKey(e.cubes[0], e.cubes[1]);
        if (e.key !== key || !D.events[key] || e.id !== D.events[key].id) b3.push(`g${g}: ${e.cubes.join('+')} gave ${e.key}/${e.id}`);
        // 4. columns
        const half = D.doubt.max / 2, want = {};
        if (e.reckoned) want.planet = e.plevel === 'calm' ? 'mild' : e.plevel;
        else {
          const side = D.doubt.bands.find(b => e.doubt >= b.min && e.doubt <= b.max), lv = side ? (side.side === 'deep doubt' ? 'angry' : side.side === 'doubt' ? 'restless' : 'mild') : '?';
          if (e.doubt >= half) want.ai = lv;
          if (e.plevel !== 'calm') want.planet = e.plevel;
          if (!want.ai && !want.planet) want.ai = 'mild';
        }
        if (JSON.stringify(want) !== JSON.stringify(Object.assign({}, e.cols.ai ? { ai: e.cols.ai } : {}, e.cols.planet ? { planet: e.cols.planet } : {})) || !e.why || (want.ai && !e.why.ai) || (want.planet && !e.why.planet)) b4.push(`g${g} r${before.round}: doubt ${e.doubt}, planet ${e.plevel}${e.reckoned ? ', offline' : ''}: ${JSON.stringify(e.cols)}, expected ${JSON.stringify(want)}`);
        if (e.cols.ai && e.cols.planet) fired.both++; else if (e.cols.ai) fired.ai++; else if (e.cols.planet) fired.planet++;
        // 5. chooser (the seats as they stood at the draw)
        const [x, y] = e.cubes, cz = x === y ? CZ[x] : null, czs = e.seats || {};
        const exp = cz && czs[cz] && !e.czOff ? czs[cz] : czs.president || null;
        if (!exp || e.chooser !== exp) b5.push(`g${g} r${before.round}: ${x}+${y} chosen by ${e.chooser} (${e.cz}), expected ${exp}`);
      }
      // 6. the chosen take it
      for (const e of evs.filter(e => e.t === 'tevent')) {
        events++;
        const to = e.to || []; if (!to.length) { b6.push(`g${g}: ${e.id} with nobody hit`); continue; }
        for (const s of to) {
          const fx = evs.filter(x => x.t === 'hitfx' && x.s === s);
          if (!fx.length) b6.push(`g${g} r${before.round} ${e.id}: ${s} chosen, no effect`);
          const k = e.id + ':' + (e.cols.ai ? 'ai' : '') + (e.cols.planet ? 'planet' : '');
          if (e.cols.planet && e.id === 'curfew') { spec.hunt = (spec.hunt || 0) + 1; if (!evs.some(x => (x.t === 'hurt' || x.t === 'dead') && x.s === s) && CG.awake(before, s).some(c => c.health === 2)) b6.push(`g${g} ${k}: ${s} not hurt`); }
          if (e.cols.ai && e.id === 'overgrowth') { spec.audit = (spec.audit || 0) + 1; if (!fx.some(x => x.what === 'food')) b6.push(`g${g} ${k}: ${s} lost no food`); }
          if ((e.cols.ai && e.id === 'gridlock') || (e.cols.planet && e.id === 'lockdown')) { spec.dark = (spec.dark || 0) + 1; const ds = fx.filter(x => x.what === 'dark' && x.iid); if (ds.length && !ds.every(x => n1.B[x.iid] && n1.B[x.iid].dark >= before.round + 1)) b6.push(`g${g} ${k}: ${s}'s building not out next round`); if (!ds.length && Object.values(before.B).some(b => b.owner === s)) b6.push(`g${g} ${k}: ${s} has buildings, none put out`); }
          if (e.cols.ai && e.id === 'curfew') { spec.curfew = (spec.curfew || 0) + 1; const cs = fx.filter(x => x.what === 'confined' && x.cid); if (cs.length && !cs.every(x => n1.col[x.cid].rest >= before.round + 1)) b6.push(`g${g} ${k}: ${s}'s colonist not kept home`); }
        }
      }
      st = n1;
      if (++n > 30000) throw new Error('runaway');
    }
  } catch (e) { b1.push(`g${g}: ${String(e.message || e).slice(0, 140)}`); }
}
const avg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-';
ok(rounds > 100 && !b1.length, `the tower keeps undrawn cubes from round to round (${rounds} rounds; ${avg(bags)} cubes in the bag at a draw on average; ${b1.length} wrong${b1.length ? ': ' + b1.slice(0, 3).join(' | ') : ''})`);
ok(draws > 100 && !b2.length, `2 cubes are drawn each round (${draws} draws; ${b2.slice(0, 3).join(' | ')})`);
ok(draws > 100 && !b3.length, `the pair drawn picks its event (${b3.slice(0, 3).join(' | ')})`);
ok(draws > 100 && !b4.length && fired.ai && fired.planet, `the column follows the seesaw and the planet (AI ${fired.ai}, planet ${fired.planet}, both ${fired.both}; ${b4.length} wrong${b4.length ? ': ' + b4.slice(0, 3).join(' | ') : ''})`);
ok(draws > 100 && !b5.length, `a double is its colour's Czar's to give out, a mixed pair the President's (${b5.length} wrong${b5.length ? ': ' + b5.slice(0, 3).join(' | ') : ''})`);
ok(events > 100 && !b6.length && Object.keys(spec).length >= 3, `the chosen leader takes the effect (${events} events; checked ${JSON.stringify(spec)}; ${b6.length} wrong${b6.length ? ': ' + b6.slice(0, 3).join(' | ') : ''})`);
ok(picked.size >= 3 && !b7.length, `bots pick someone else, and different leaders get picked (${picked.size} picked; ${b7.slice(0, 2).join(' | ')})`);

async function browser() {
  const H = require('./helpers'); fs.mkdirSync(OUT, { recursive: true });
  const b = await H.launch(); const errs = [];
  for (const [w, h, seed, tag] of [[1280, 800, 81, 'desk'], [390, 844, 82, 'phone']]) {
    const mobile = w < 500;
    const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile })).newPage();
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL + '?seed=' + seed); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); }); await pg.reload();
    await pg.click('#tNew'); await pg.waitForTimeout(600);
    let card = null, box = null;
    for (let i = 0; i < 5000 && !card; i++) {
      const I = await H.info(pg); if (!I || I.over || I.r > 6) break;
      if (!box && !I.modal && !I.busy && I.r >= 1) box = await pg.evaluate(() => { const el = document.getElementById('tower'); if (!el || (window.__cg.st.bag || []).length < 2) return null; const r = el.getBoundingClientRect(); return { on: r.width > 20 && r.bottom > 0 && r.top < innerHeight, stacks: [...el.querySelectorAll('.tw[data-job]')].length, cubes: el.querySelectorAll('.tc').length, bag: (window.__cg.st.bag || []).length, odds: [...el.querySelectorAll('.odds')].map(x => x.textContent.trim()) }; });
      card = await pg.evaluate(() => {
        const el = document.querySelector('#modal.on #mbox .tevent'); if (!el) return null; // an open card, not one left in a closed box
        const t = sel => { const x = el.querySelector(sel); return x ? x.textContent.trim() : ''; };
        const vis = x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; };
        const parts = ['.ename', '.ecol', '.ewhy', '.echooser', '.etarget'].map(s => el.querySelector(s)).filter(Boolean);
        return { cubes: [...el.querySelectorAll('.cube[data-job]')].map(x => x.dataset.job), name: t('.ename'), col: t('.ecol'), why: t('.ewhy'), chooser: t('.echooser'), target: t('.etarget'), parts: parts.length, allVis: parts.every(vis) };
      });
      if (card) { await pg.waitForTimeout(700); await pg.screenshot({ path: `${OUT}/${tag}-event.png` }); break; }
      await H.move(pg, mobile); await pg.waitForTimeout(40);
    }
    ok(box && box.on && box.stacks === 4 && box.cubes === box.bag && box.odds.length >= 1, `${tag}: the tower box shows its ${box ? box.bag : '?'} cubes by colour and the odds of the likely pairs (${JSON.stringify(box)})`);
    const names = Object.values(D.events || {}).map(e => e.name);
    ok(card && card.cubes.length === 2 && names.indexOf(card.name) >= 0 && card.col && card.why && card.chooser && card.target && card.parts === 5 && card.allVis, `${tag}: the event card shows the 2 cubes, the name, the column and why, who chose and who got hit, all on screen (${JSON.stringify(card).slice(0, 220)})`);
    await pg.close();
  }
  await b.close();
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
}
(async () => {
  if (!process.argv.includes('--engine')) await browser();
  if (fails.length) { console.error(`FAIL: ${fails.length} check(s)`); process.exit(1); }
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
