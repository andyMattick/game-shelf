// node tests/regress-ratings.js: storm and night ratings kept for good, their jobs tied to reputation, and skill missions that pay once.
const { chromium } = require('playwright'), path = require('path');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(), bad = [], ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad.push(m); };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), open = async () => { const p = await ctx.newPage(); p.on('pageerror', e => bad.push(e.message)); await p.goto(URL); await p.waitForTimeout(300); return p; };
  const text = p => p.innerText('#panel'), st = p => p.evaluate(() => StickPilot.state), end = (p, o) => p.evaluate(o => { StickPilot.flight.over = o; StickPilot.finish(); }, o);
  const put = (p, s) => p.evaluate(s => { StickPilot.state = Object.assign({ exam: 3, flights: 9, fares: 9, level: 3, cash: 3000 }, s); StickPilot.hangar(); }, s), tab = (p, t) => p.click(`[data-tab=${t}]`);
  const job = wx => ({ who: 'Ada Reed', type: 'nervous', to: 1, wx, con: null, party: 0, pay: 200, limit: 99 });
  let p = await open(); await put(p, { rep: 2.5, jobs: [job('night'), job('storm')] });
  ok(/Needs night test/i.test(await text(p)) && /Needs storm test/i.test(await text(p)), 'without the rating, a job asks for the test');
  await tab(p, 'skills'); await p.click('[data-ex=night]'); await p.click('#b1'); await end(p, { pass: 1 }); await p.click('#b1');
  await put(p, { rep: 2.5, jobs: [job('night'), job('storm')] }); await tab(p, 'jobs');
  ok(/Needs reputation 3/i.test(await text(p)) && await p.isDisabled('[data-j="0"]'), 'rated, but reputation 2.5: night customers do not book yet, and the card says why');
  await put(p, { rep: 3, jobs: [job('night'), job('storm')] }); ok(await p.isEnabled('[data-j="0"]') && await p.isDisabled('[data-j="1"]'), 'at 3.0 the night job opens; storm is still shut');
  await p.click('[data-j="0"]'); await end(p, { kind: 'crash', cause: 'hit a cow', dead: true, pd: false }); ok((await st(p)).rate.night, 'the pilot dies and the rating stays'); ok(!/rating went/.test(await text(p)), 'and nothing says it is lost');
  await p.close(); p = await open(); await p.click('#b1'); await p.click('#b1'); ok((await st(p)).rate.night && (await st(p)).flights === 0, 'a new company keeps the rating');
  // the missions
  const ids = await p.evaluate(() => Object.keys(StickPilot.SK || {})); ok(ids.length === 8, 'there are eight skill missions');
  await put(p, { level: 1, fares: 0, rep: 2.5, cash: 0 }); await tab(p, 'skills'); ok((await p.$$eval('[data-ex]:disabled', e => e.map(x => x.dataset.ex))).filter(k => ids.includes(k)).length === 6, 'level 1 opens the two headwind missions');
  await put(p, { level: 3, rep: 2.5, cash: 0 }); let sum = 0;
  for (const id of ids) {
    const s = await p.evaluate(id => StickPilot.SK[id], id), was = await st(p); await tab(p, 'skills'); await p.click(`[data-ex=${id}]`); const card = await text(p); await p.click('#b1');
    const f = await p.evaluate(() => { const f = StickPilot.flight, s = StickPilot.STRIPS[f.to]; return { up: f.onG, over: f.x - (s.x - s.len / 2), h: f.y - StickPilot.ground(f.x), wind: f.wx.wind }; });
    await end(p, { pass: 1 }); const now = await st(p), t = await text(p); sum += s.pay;
    ok(card.includes('$' + s.pay) && now.cash - was.cash === s.pay && Math.abs(now.rep - was.rep - .1) < 1e-6 && t.includes('$' + s.pay) && f.wind === s.wind && (s.up ? f.up && f.over > 0 : !f.up && f.over < -300 && f.h > 40), `${id}: starts ${s.up ? 'on the runway' : 'in the air before it'}, pays $${s.pay} once and lifts reputation`);
    await p.click('#b1');
  }
  await tab(p, 'skills'); await p.click(`[data-ex=${ids[0]}]`); ok(/practice/i.test(await text(p)), 'flying one again says it is practice'); await p.click('#b1'); await end(p, { pass: 1 }); ok((await st(p)).cash === sum, 'and pays nothing more');
  // a takeoff test is not passed by hopping and stopping; a crash costs no repairs on your own plane
  await p.click('#b1'); await put(p, { eng: 90, gear: 90, frame: 90 }); await p.evaluate(() => { StickPilot.exam('shortUp'); }); await p.click('#b1');
  const r = await p.evaluate(() => { const G = StickPilot, f = G.flight; G.manual(true); f.flown = true; for (let i = 0; i < 400 && !f.over; i++) G.step(1 / 120); return f.over; }); ok(r && r.fail && !r.pass, 'a takeoff mission is not passed by coming back down');
  await end(p, { kind: 'crash', cause: 'ran into a hillside', dead: false, pd: false }); const s = await st(p); ok(s.eng === 90 && s.gear === 90 && s.cash === 3000, "a crash in a mission leaves your own plane and cash alone"); ok(await p.evaluate(() => StickPilot.STRIPS.length) === 5, 'the mission runway is gone afterwards');
  await p.click('#b2'); await tab(p, 'jobs'); ok(await p.evaluate(() => StickPilot.state.jobs.every(j => j.to < 5)), 'no fare goes to a mission runway');
  await b.close(); console.log(bad.length ? 'FAIL ' + bad.join('; ') : 'PASS ratings'); process.exit(bad.length ? 1 : 0);
})();
