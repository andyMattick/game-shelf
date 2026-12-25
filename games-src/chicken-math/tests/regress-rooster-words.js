// Regression: roosters written as hens (red first, brief 13).
// Reported by Andy, Dec 21, 2026, from a rooster's card: "Bruno, Red layer rooster ... Bossy: Rules the coop: the other
// hens there lose a heart each season, unless she is content ... Eggs in her life 0 / Laying this season 0 eggs", then
// "i meant the female rooster logic": catch it everywhere, not just on the card.
// The rule: no text about a rooster or cockerel calls him she/her/hen or gives him eggs laid, laying, broody or
// sitting; no text about a hen calls her he/him/his (or, in news and life lines, a rooster or cockerel).
// Where it looks (seeded all-bot games, every farm):
//   1. the news: every event line, split into clauses; a clause that names only roosters (or only hens), or follows
//      one with no new name ("... is off her feed. She needs the vet"), is checked for that sex;
//   2. every bird's life story (its log lines);
//   3. in the browser, for every bird on every farm at several points in a game: the bird card (quirk text as shown
//      for that bird, the facts, the family tree, the story), the sell sheet, the process sheet, the flock list row,
//      the memorial card of every grave, and every fair result with the judge's comment.
// node tests/regress-rooster-words.js [games=40] [url]   (part 3 needs Playwright and a static server on the repo root)
const load = require('./load');
const { CM, Bot } = load();
const GAMES = +process.argv[2] || 40;
const URL = process.argv[3] || 'http://localhost:8812/games-src/chicken-math/index.html';
const HEN_WORDS = /\b(she|her|hers|herself|hen)\b/i;
const EGG_WORDS = /\b(laid|lays|laying|broody|sitting on|sat on|eggs in (?:her|his) life)\b/i;
const ROO_WORDS = /\b(he|him|his|himself|rooster|cockerel)\b/i;
const HE_WORDS = /\b(he|him|his|himself)\b/i;
const SHE_WORDS = /\b(she|her|hers|herself)\b/i;
const hits = new Map();   // one line per kind of mistake, with a count and the first example
function hit(where, sex, text, bad, at) {
  const near = text.slice(Math.max(0, at - 50), at + 40).trim();
  const k = where + ' | ' + sex + ' | ' + near.replace(/\b[A-Z][a-z]+(?: the Second)?\b/g, 'X').replace(/\d+/g, 'N');
  const h = hits.get(k); if (h) { h.n++; return; }
  hits.set(k, { where, sex, text: near, bad, n: 1 });
}
const sexWord = s => s === 'r' ? 'rooster' : 'hen';
// mode: '' (a line about this bird), 'card' (a screen about this bird: pronouns only for hens, since a hen's card may
// name her rooster), 'pronoun' (a clause that names nobody but follows one about this bird: only its pronouns count)
function judge(where, sex, text, mode) {
  const cardOnly = !!mode;
  if (mode === 'pronoun') { const m = text.match(sex === 'r' ? SHE_WORDS : HE_WORDS); if (m) hit(where, sexWord(sex), text, m[0], m.index); return; }
  if (sex === 'r') { const m = text.match(HEN_WORDS) || text.match(EGG_WORDS); if (m) hit(where, 'rooster', text, m[0], m.index); }
  else if (sex === 'h') { const m = text.match(cardOnly ? HE_WORDS : ROO_WORDS); if (m) hit(where, 'hen', text, m[0], m.index); }
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- 1 and 2: the news and the life stories ----------
// "sold Agnes and bought 1 rooster" is two clauses; so is each item of a list ("3 chicks for Hattie to raise, 1 rooster")
const SPLIT = /(?<=[.;:!?)])\s+|\s*\(\s*|,\s+(?:but|and)\s+|\s+and bought\s+|,\s+(?=\d)/;
let events = 0, logs = 0;
for (let g = 0; g < GAMES; g++) {
  let st = CM.newGame(5100 + g, { allBots: true, farms: 2 + (g % 3), years: 3 });
  const sex = st.farms.map(() => ({}));          // name -> 'h' | 'r', once grown
  const learn = () => st.farms.forEach((F, i) => { for (const b of F.birds) if (b.s !== 'c') sex[i][b.nm] = b.s; });
  let seen = 0, n = 0, lastT = -1;
  const logSeen = new Set();
  const readLogs = () => { for (const F of st.farms) for (const b of F.birds) if (b.s !== 'c') for (const [t, x] of b.log) { const k = b.id + '|' + t + '|' + x; if (logSeen.has(k)) continue; logSeen.add(k); logs++; judge('life story', b.s, x); } };
  learn();
  while (!st.over && n++ < 30000) {
    const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); learn();
    for (const e of st.ev) {
      if (e.n <= seen || e.f == null || !e.txt) continue;
      events++;
      const names = Object.keys(sex[e.f]).sort((a, b) => b.length - a.length);
      let subj = [];
      for (const cl of String(e.txt).split(SPLIT)) {
        const here = names.filter(nm => new RegExp('\\b' + esc(nm) + '\\b').test(cl));
        if (here.length) subj = here;
        const kinds = new Set(subj.map(nm => sex[e.f][nm]));
        if (kinds.size === 1) judge('news (' + e.k + ')', [...kinds][0], cl, here.length ? '' : 'pronoun');
      }
    }
    seen = st.evN;
    if (st.t !== lastT) { lastT = st.t; readLogs(); }
  }
  readLogs();
}
const nodeHits = hits.size;
console.log(`news lines read: ${events}; life-story lines read: ${logs}`);

// ---------- 3: what the screen says ----------
async function screen() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { console.log('FAIL: Playwright not found (set NODE_PATH=$(npm root -g)); the screen was not checked'); return false; }
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  try { await pg.goto(URL); } catch (e) { console.log('FAIL: no page at ' + URL + ' (serve the repo root on that port)'); await b.close(); return false; }
  await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
  await pg.reload(); await pg.waitForTimeout(200);
  await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(200);
  let cards = 0;
  for (const [seed, upto] of [[61, 3], [62, 6], [63, 9], [64, 11], [65, 7], [66, 10]]) {
    const out = await pg.evaluate(([seed, upto]) => {
      let s = CM.newGame(seed, { allBots: true, farms: 4, years: 3 }), n = 0;
      while (!s.over && n++ < 20000 && !(s.t >= upto && CM.actor(s) === 0)) { const p = CM.actor(s); s = CM.apply(s, p, CMBot.act(s, p)); }
      const res = [];
      const click = (a, x) => { const el = document.createElement('button'); el.dataset.a = a; for (const k in x) el.dataset[k] = x[k]; document.body.appendChild(el); el.click(); el.remove(); };
      const txt = id => (document.getElementById(id) || {}).innerText || '';
      for (let f = 0; f < s.farms.length; f++) {
        const cur = CM_UI.S.st, v = JSON.parse(JSON.stringify(s));
        v.farms[0] = Object.assign(JSON.parse(JSON.stringify(s.farms[f])), { id: 0, bot: false });
        for (const k of Object.keys(cur)) delete cur[k];
        Object.assign(cur, v);
        CM_UI.U.queue.length = 0; CM_UI.U.night = false; CM_UI.U.animating = false;
        const F = cur.farms[0];
        for (const bd of F.birds) {
          if (bd.s === 'c') continue;
          click('bird', { id: bd.id }); res.push({ where: 'bird card', s: bd.s, nm: bd.nm, t: txt('sheet') });
          click('sellAsk', { id: bd.id }); res.push({ where: 'sell sheet', s: bd.s, nm: bd.nm, t: txt('sheet') });
          if (bd.a >= 1) { click('processAsk', { id: bd.id }); res.push({ where: 'process sheet', s: bd.s, nm: bd.nm, t: txt('sheet') }); }
          click('close', {});
        }
        F.graves.forEach((gr, i) => { if (gr.s === 'c') return; click('grave', { i }); res.push({ where: 'memorial card', s: gr.s, nm: gr.nm, t: txt('sheet') }); click('close', {}); });
        click('tab', { tab: 'flock' });
        for (const el of document.querySelectorAll('#main .brow[data-id]')) { const bd = F.birds.find(x => x.id === +el.dataset.id); if (bd && bd.s !== 'c') res.push({ where: 'flock list', s: bd.s, nm: bd.nm, t: el.innerText }); }
        if (f === 0) {
          click('tab', { tab: 'fair' });
          const rows = []; for (const fr of cur.fairs) for (const cl of fr.classes) for (const r of cl.rows) rows.push(r);
          for (const el of document.querySelectorAll('#main .entrant')) { const nm = (el.querySelector('b') || {}).innerText; const r = rows.find(x => x.nm === nm); if (r) res.push({ where: 'fair result', s: r.s, nm, t: el.innerText }); }
        }
        click('tab', { tab: 'lot' });
      }
      return res;
    }, [seed, upto]);
    for (const r of out) { cards++; judge(r.where, r.s, r.t.replace(/\s+/g, ' '), 'card'); }
  }
  console.log(`screens read: ${cards}`);
  if (errs.length) console.log('FAIL: page errors: ' + errs.slice(0, 3).join(' | '));
  await b.close();
  return !errs.length;
}

(async () => {
  const okScreen = await screen();
  for (const h of hits.values()) console.log(`FAIL: ${h.where}: a ${h.sex} called "${h.bad}"${h.n > 1 ? ` (${h.n} times)` : ''}: ...${h.text}...`);
  console.log(`${hits.size} kinds of mistake (${nodeHits} in the news and life stories, ${hits.size - nodeHits} on screen)`);
  process.exit(hits.size || !okScreen ? 1 : 0);
})();
