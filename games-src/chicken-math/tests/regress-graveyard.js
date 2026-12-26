// Regression (red first). Andy, Dec 21, 2026: "can we setup a mini graveyard for the chickens lost? and their stories?"
// Before this, a lost bird left a 12-line grave list (the oldest fell off), her life story, family and who missed her
// were thrown away at death, and opening her by name said "X is gone."
// The rules this test holds the game to:
//   1. Every named bird that dies is kept, not just the last 12.
//   2. Each grave keeps the bird's life log, her family (mother, father, foster mother), the chicks she had and
//      raised, and the names of the flock-mates who missed her.
//   3. In the browser, on a phone (390x844) and a desktop (1280x800): the lot shows a headstone for each lost bird;
//      tapping one (a real tap at its spot on the lot) opens her story with her name, how and when she died, at least
//      one line of her life log, her chicks and who missed her; a family name in the story opens that bird; opening a
//      dead bird by id (news, family links) opens her story and never says "is gone."; a grave from an old save,
//      with none of the new fields, still opens.
// node tests/regress-graveyard.js [url]   (part 3 needs Playwright and a static server: serve the repo root on :8812,
// or pass the URL of index.html)
const load = require('./load');
const { CM, Bot } = load();
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const copy = x => JSON.parse(JSON.stringify(x));

// one night: my farm skips every bill it can't pay; the rivals play as bots
function night(st) {
  const t0 = st.t; let n = 0;
  while (st.t === t0 && !st.over && n++ < 2000) {
    const pid = CM.actor(st);
    if (pid === 0) { const F = st.farms[0]; F.next = null; F.dens = []; st = CM.apply(st, 0, { t: 'end', skip: CM.bills(st, F).map(x => x.id) }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); }
  return st;
}

// a hard winter on purpose: 20 named birds in one coop, no feed and no money, so a few starve every night
function build(seed) {
  let st = CM.newGame(seed, { farms: 2, years: 3 });
  while (CM.actor(st) !== 0) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); }
  const F = st.farms[0], A = CM.key(1, 2);
  F.cash = 0; F.feed = 0; F.birds = []; F.graves = [];
  const bird = (nm, s, o) => {
    st.nid++;
    const x = Object.assign({ id: st.nid, nm, b: 'red', s, a: 4, h: A, c: 2, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[0, 'came with the farm']], eg: 0, rb: [], pt: -9 }, o || {});
    F.birds.push(x); return x;
  };
  // Mabel goes first (no hearts); her chicks and the chick she raised outlive her (full hearts)
  bird('Mabel', 'h', { c: 0, a: 7, eg: 212, q: ['broody'], log: [[0, 'came with the farm'], [1, 'won 1st (hen) at the county fair'], [2, 'hatched Pip and Clover'], [3, 'adopted Fern from the incubator']], rb: [[0, 'hen', 1]] });
  bird('Pip', 'h', { c: 4, a: 2, fam: { mo: 'Mabel', fa: 'Rex', mb: 'red', fb: 'red' }, log: [[2, 'hatched here to Mabel and Rex']] });
  bird('Clover', 'h', { c: 4, a: 2, fam: { mo: 'Mabel', fa: 'Rex', mb: 'red', fb: 'red' }, log: [[2, 'hatched here to Mabel and Rex']] });
  bird('Fern', 'h', { c: 4, a: 1, fam: { mo: 'Hazel', fa: 'Rex', mb: 'red', fb: 'red', fo: 'Mabel' }, log: [[3, 'hatched here to Hazel and Rex, raised by Mabel']] });
  // the rest die in turn; some with families of their own
  const NM = ['Agnes', 'Bea', 'Dot', 'Edna', 'Flo', 'Gert', 'Hattie', 'Ida', 'June', 'Kit', 'Lou', 'Mae', 'Nell', 'Opal', 'Pearl'];
  NM.forEach((nm, i) => bird(nm, i % 5 === 4 ? 'r' : 'h', { c: i < 12 ? 1 : 3, a: 3 + (i % 4), fam: i % 3 === 0 && i ? { mo: 'Agnes', fa: 'Rex', fo: i % 2 ? 'Mabel' : undefined } : null,
    log: [[0, 'came to the farm'], [1, 'heard a fox rattle the lock'], [2, i % 2 ? 'became your friend' : 'got over an illness on her own']] }));
  bird('Rex', 'r', { c: 4, a: 5 });
  return st;
}

let built = null;
try {
  // Who starves first is the dice's choice, and the dice move with what the rival farm does. The checks further down
  // need Clover alive after her mother Mabel (her card must link to a grave), so the hard winter is played from the
  // first seed where she is (2026-12-26: with version 16's rivals seed 4343 lost Clover too, and the card check
  // failed on a bird that was not there). No check is changed.
  let st, lost0, seen, aliveBefore, pinedBy;
  for (let seed = 4343; seed < 4343 + 40; seed++) {
  st = build(seed);
  lost0 = st.farms[0].stats.lost;
  let nights = 0;
  seen = {};                 // id -> the bird as she was the last time we saw her alive
  aliveBefore = {};          // id of the dead -> the birds alive the moment before her night
  pinedBy = {};              // id of the dead -> flock-mates who woke up missing her
  while (st.farms[0].stats.lost - lost0 <= 12 && st.farms[0].birds.length > 3 && nights++ < 12) {
    const F0 = st.farms[0];
    for (const b of F0.birds) seen[b.id] = copy(b);
    const alive = copy(F0.birds);
    const ids = new Set(F0.birds.map(b => b.id));
    st = night(st);
    for (const id of ids) if (!st.farms[0].birds.some(b => b.id === id)) aliveBefore[id] = alive;
    for (const g of st.farms[0].graves) if (ids.has(g.id) && !pinedBy[g.id]) pinedBy[g.id] = st.farms[0].birds.filter(x => typeof x.miss === 'string' && x.mt === g.t && new RegExp('\\b' + g.nm + '\\b').test(x.miss)).map(x => x.nm);
  }
  if (st.farms[0].stats.lost - lost0 > 12 && st.farms[0].birds.some(b => b.nm === 'Clover') && st.farms[0].graves.some(g => g.nm === 'Mabel')) break;
  }
  const F = st.farms[0], lost = F.stats.lost - lost0;
  built = copy(st);
  // 1. every lost named bird is kept
  if (lost <= 12) fail(`setup: only ${lost} birds died; the test needs more than 12`);
  if (F.graves.length !== lost) fail(`${lost} named birds died but only ${F.graves.length} graves are kept${F.graves.length === 12 ? ' (the list stops at 12)' : ''}`);
  else ok(`${lost} named birds died and all ${F.graves.length} have a grave`);
  const missing = Object.keys(aliveBefore).filter(id => !F.graves.some(g => g.id === +id)).map(id => seen[id].nm);
  if (missing.length) fail(`no grave for ${missing.length} lost birds: ${missing.slice(0, 6).join(', ')}`);
  // 2. what each grave keeps
  let noLog = [], badFam = [], noKids = [], noMiss = [], missed = 0;
  for (const g of F.graves) {
    const b = seen[g.id]; if (!b) continue;
    const log = g.log;
    if (!Array.isArray(log) || !log.length || log[0][1] !== b.log[0][1] || !log.some(l => l[1] === b.log[b.log.length - 1][1])) noLog.push(g.nm);
    if (b.fam && (!g.fam || g.fam.mo !== b.fam.mo || g.fam.fa !== b.fam.fa || (g.fam.fo || '') !== (b.fam.fo || ''))) badFam.push(g.nm);
    const before = aliveBefore[g.id] || [];
    const kids = before.filter(x => x.fam && (x.fam.mo === g.nm || x.fam.fa === g.nm)).map(x => x.nm);
    const raised = before.filter(x => x.fam && x.fam.fo === g.nm).map(x => x.nm);
    if (kids.some(n => !(g.kids || []).includes(n)) || raised.some(n => !(g.raised || []).includes(n))) noKids.push(`${g.nm} (chicks ${kids.join('/') || '-'}, raised ${raised.join('/') || '-'}; kept ${JSON.stringify(g.kids || null)} / ${JSON.stringify(g.raised || null)})`);
    const pined = pinedBy[g.id] || [];
    if (pined.length) missed++;
    if (pined.some(n => !(g.miss || []).includes(n))) noMiss.push(`${g.nm} (missed by ${pined.join(', ')}; kept ${JSON.stringify(g.miss || null)})`);
  }
  if (noLog.length) fail(`${noLog.length} graves lost the bird's life log: ${noLog.slice(0, 5).join(', ')}`); else ok('every grave keeps her life log');
  if (badFam.length) fail(`${badFam.length} graves lost the bird's family: ${badFam.slice(0, 5).join(', ')}`); else ok('every grave keeps her mother, father and foster mother');
  if (noKids.length) fail(`graves without the chicks she had or raised: ${noKids.slice(0, 3).join('; ')}`); else ok('every grave names the chicks she had and raised');
  if (!missed) fail('setup: nobody was missed (no flock-mate had her name in .miss)');
  if (noMiss.length) fail(`graves without who missed her: ${noMiss.slice(0, 3).join('; ')}`); else if (missed) ok(`every grave names who missed her (${missed} graves checked)`);
  const mabel = F.graves.find(g => g.nm === 'Mabel');
  if (!mabel) fail('Mabel (the first to die) has no grave');
  else if (!(mabel.kids || []).includes('Pip') || !(mabel.raised || []).includes('Fern')) fail(`Mabel's grave doesn't name Pip (her chick) and Fern (whom she raised): ${JSON.stringify({ kids: mabel.kids, raised: mabel.raised })}`);
} catch (e) { fail('engine part threw: ' + (e.stack || e)); }

// ---------- 3: the screen ----------
async function screen() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { fail('Playwright not found (set NODE_PATH=$(npm root -g)); the screen was not checked'); return; }
  if (!built) { fail('no farm to show'); return; }
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [w, h, mobile] of [[390, 844, true], [1280, 800, false]]) {
    const tag = mobile ? 'phone' : 'desktop';
    const pg = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile })).newPage();
    const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    try { await pg.goto(URL); } catch (e) { fail('no page at ' + URL + ' (serve the repo root on that port)'); break; }
    await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
    await pg.reload(); await pg.waitForTimeout(200);
    await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(200);
    for (let i = 0; i < 60 && await pg.$('#big:not([hidden])'); i++) { await pg.click('#big [data-a="next"]').catch(() => {}); await pg.waitForTimeout(60); }
    // my farm becomes the hard-winter farm, plus one grave from an old save (none of the new fields)
    const info = await pg.evaluate(v => {
      const cur = CM_UI.S.st;
      for (const k of Object.keys(cur)) delete cur[k];
      Object.assign(cur, v);
      const F = cur.farms[0];
      F.graves.push({ id: 9901, nm: 'Old Bess', b: 'barred', s: 'h', lk: { col: 1, comb: 0, mark: 1 }, t: 1, how: 'taken by a fox', at: CM.key(1, 2), eg: 40, rb: 0, a: 6 });
      CM_UI.U.queue.length = 0; CM_UI.U.night = false; CM_UI.U.animating = false; CM_UI.U.tab = 'lot';
      document.getElementById('sheet').hidden = true;
      CM_UI.render();
      return { n: F.graves.length, graves: F.graves.map((g, i) => ({ i, id: g.id, nm: g.nm, how: g.how, when: CM.when(g.t), log: g.log || null, kids: g.kids || [], miss: g.miss || [] })) };
    }, built);
    const sheetText = () => pg.evaluate(() => { const s = document.getElementById('sheet'); return s && !s.hidden ? s.innerText.replace(/\s+/g, ' ') : ''; });
    const close = async () => { await pg.evaluate(() => { const s = document.getElementById('sheet'); if (s && !s.hidden) { const c = s.querySelector('[data-a="close"]'); if (c) c.click(); } }); await pg.waitForTimeout(80); };
    // headstones on the lot
    const stones = await pg.$$eval('#main svg [data-a="grave"]', els => els.length);
    if (stones < info.n) fail(`${tag}: ${info.n} birds lost but the lot shows ${stones} headstones`); else ok(`${tag}: the lot shows a headstone for each of the ${info.n} lost birds`);
    const off = await pg.$$eval('#main svg [data-a="grave"]', (els, W) => els.filter(e => { const r = e.getBoundingClientRect(); return r.width < 1 || r.left < 0 || r.right > W + 1; }).length, w);
    if (off) fail(`${tag}: ${off} headstones are off screen or have no size`);
    // tap Mabel's headstone where it is on the lot
    const g = info.graves.find(x => x.nm === 'Mabel') || info.graves[0];
    const stone = pg.locator(`#main svg [data-a="grave"][data-i="${g.i}"]`).first();
    let t = '';
    if (!(await stone.count())) fail(`${tag}: no headstone for ${g.nm} on the lot`);
    else {
      try { await stone.scrollIntoViewIfNeeded({ timeout: 1500 }); if (mobile) await stone.tap({ timeout: 2000 }); else await stone.click({ timeout: 2000 }); }
      catch (e) { fail(`${tag}: ${g.nm}'s headstone can't be tapped where it is (${String(e.message).split('\n')[0]})`); }
      await pg.waitForTimeout(150);
      t = await sheetText();
      if (!t) fail(`${tag}: tapping ${g.nm}'s headstone opened nothing`);
      else {
        if (!t.includes(g.nm)) fail(`${tag}: ${g.nm}'s story doesn't name her: "${t.slice(0, 160)}"`); else ok(`${tag}: tapping ${g.nm}'s headstone opens her story`);
        const cause = /starv|hungry|feed ran out|fox|owl|hawk|raccoon|possum|snake|cold|ill|old age|crush/i;
        if (!t.includes(g.when) || !cause.test(t)) fail(`${tag}: ${g.nm}'s story doesn't say how and when she died (${g.how}, ${g.when}): "${t.slice(0, 200)}"`); else ok(`${tag}: her story says how and when she died`);
        const lines = (g.log || []).map(l => l[1]);
        if (!lines.some(x => t.toLowerCase().includes(x.toLowerCase()))) fail(`${tag}: ${g.nm}'s story shows none of her life log (${lines.slice(0, 3).join(' / ')}): "${t.slice(0, 200)}"`); else ok(`${tag}: her story shows her life log`);
        if (g.kids.length && !g.kids.every(n => t.includes(n))) fail(`${tag}: ${g.nm}'s story doesn't name her chicks ${g.kids.join(', ')}`);
        if (g.nm === 'Mabel' && !t.includes('Fern')) fail(`${tag}: Mabel's story doesn't say she raised Fern`);
        if (g.miss.length && !g.miss.some(n => t.includes(n))) fail(`${tag}: ${g.nm}'s story doesn't say who missed her (${g.miss.join(', ')})`);
        // a family name opens that bird
        const pip = await pg.$('#sheet [data-a="bird"]:has-text("Pip")');
        if (!pip) fail(`${tag}: Pip's name in ${g.nm}'s story is not a link`);
        else { await pip.click(); await pg.waitForTimeout(120); const pt = await sheetText(); if (!/Pip/.test(pt) || pt === t) fail(`${tag}: tapping Pip in ${g.nm}'s story didn't open Pip`); else ok(`${tag}: a name in her story opens that bird`); }
      }
    }
    await close();
    // a living hen who raised chicks (her counts are numbers, a grave's are names): her card still opens, with links
    await pg.evaluate(() => { const c = CM_UI.S.st.farms[0].birds.find(x => x.nm === 'Clover'); if (c) { c.kids = 1; c.raised = 2; } });
    await pg.evaluate(() => { const c = CM_UI.S.st.farms[0].birds.find(x => x.nm === 'Clover'); const el = document.createElement('button'); el.dataset.a = 'bird'; el.dataset.id = c ? c.id : 0; document.body.appendChild(el); el.click(); el.remove(); });
    await pg.waitForTimeout(120);
    t = await sheetText();
    if (!/Clover/.test(t) || !(await pg.$('#sheet [data-a="bird"]:has-text("Mabel")'))) fail(`${tag}: Clover's card doesn't open, or her mother Mabel (lost) is not a link: "${t.slice(0, 120)}"`); else ok(`${tag}: a living bird's card links to her lost mother`);
    await close();
    // opening a dead bird by id, as the news and family links do
    const dead = info.graves.filter(x => x.nm !== 'Old Bess').slice(-1)[0];
    await pg.evaluate(id => { const el = document.createElement('button'); el.dataset.a = 'bird'; el.dataset.id = id; document.body.appendChild(el); el.click(); el.remove(); }, dead.id);
    await pg.waitForTimeout(120);
    t = await sheetText();
    if (/is gone\./.test(t) || !t.includes(dead.nm)) fail(`${tag}: opening ${dead.nm} (dead) by name says: "${t.slice(0, 120)}"`); else ok(`${tag}: opening ${dead.nm} by name opens her story, not "is gone."`);
    await close();
    // the old-save grave
    const old = info.graves.find(x => x.nm === 'Old Bess');
    await pg.evaluate(i => { const el = document.createElement('button'); el.dataset.a = 'grave'; el.dataset.i = i; document.body.appendChild(el); el.click(); el.remove(); }, old.i);
    await pg.waitForTimeout(120);
    t = await sheetText();
    if (!t.includes('Old Bess') || !/fox/.test(t)) fail(`${tag}: a grave from an old save doesn't open: "${t.slice(0, 120)}"`); else ok(`${tag}: a grave from an old save still opens`);
    await close();
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await b.close();
}

(async () => {
  await screen();
  if (fails.length) { console.log(`regress-graveyard: ${fails.length} failed`); process.exit(1); }
  console.log('regress-graveyard: all passed');
})();
