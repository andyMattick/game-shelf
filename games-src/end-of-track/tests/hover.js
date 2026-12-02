// NODE_PATH=$(npm root -g) node tests/hover.js [shots]: info cards on everything. With a mouse, hovering a hex shows
// its terrain, what building it takes and what it pays; a town, a city, a nation's name and a rival's railhead badge
// each show their own card (a nation's mood toward every line, a rival's visible activity). On a phone a tap opens the
// card (and pins it), a long press shows it without acting, a tap off the map closes it. Taps land on the right hex
// from several camera angles.
const H = require('./helpers.js');
const SHOTS = process.argv[2] === 'shots';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const cardText = p => p.evaluate(() => { const c = document.getElementById('card'); return c.classList.contains('hidden') ? '' : c.textContent; });
async function plateAt(p, kind, id) { return p.evaluate(([kind, id]) => { const R = window.__et.R; const r = document.getElementById('stage').getBoundingClientRect(); const L = window.__et; const st = L.S.game; let hex = null; if (kind === 'line') hex = st.players[id].head; if (kind === 'town') hex = st.towns[id].hex; const q = hex != null ? R._debug.hexXY(hex) : null; return q && [q[0] + r.left, q[1] + r.top]; }, [kind, id]); }
(async () => {
  const b = await H.launch(), errs = [];
  try {
    // ---- desktop: hover
    const ctx = await b.newContext(H.DESK), p = await ctx.newPage(); H.watch(p, errs, 'desk');
    await p.addInitScript(() => { window.ET_TEST_SPEED = 0.15; });
    await H.start(p, 4, 'E1', 'standard'); await H.sleep(1200);
    await H.ffwd(p, 'st.round >= 8 && ET.actor(st) === 0 && st.turn.step === "act"');
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove())); await H.idle(p);
    // a mountain hex
    const mtn = await p.evaluate(() => { const ET = window.__et.ET; for (let i = 0; i < ET.NH; i++) if (ET.tkey(i) === 'mtn' && !ET.H_R[i]) return i; });
    await p.evaluate(h => window.__et.R._debug.viewHex(h, 0.1, 0.3, 0.9), mtn); await H.sleep(2000);
    let xy = await H.hexPt(p, mtn); await p.mouse.move(xy[0], xy[1]); await H.sleep(500);
    let t = await cardText(p);
    ok(/Mountains/.test(t) && /grade 5/.test(t) && /blast 2/.test(t) && /bond[^$]*\$31k/i.test(t), 'hovering a mountain hex shows its costs (grade 5, blast 2) and its bond');
    if (SHOTS) await p.screenshot({ path: `${__dirname}/shots/hover-desk-hex.jpg`, type: 'jpeg', quality: 80 });
    // a river hex on the plains
    const riv = await p.evaluate(() => { const ET = window.__et.ET; for (let i = 0; i < ET.NH; i++) if (ET.H_R[i] === 2 && ['plains', 'short'].includes(ET.tkey(i))) return i; });
    await p.evaluate(h => window.__et.R._debug.viewHex(h, 0.1, 0.3, 0.9), riv); await H.sleep(2000);
    xy = await H.hexPt(p, riv); await p.mouse.move(xy[0], xy[1]); await H.sleep(500); t = await cardText(p);
    ok(/bridge/.test(t) && /timber/.test(t), 'a river hex says it needs a bridge and timber');
    // nation land
    const nat = await p.evaluate(() => { const ET = window.__et.ET; const k = ET.NAT.findIndex(n => n.k === 'cheyenne'); return ET.NAT_HEX[k].find(i => !(ET.H_F[i] & 1) && ET.req(i, 0)); });
    await p.evaluate(h => window.__et.R._debug.viewHex(h, 0.1, 0.3, 0.9), nat); await H.sleep(2000);
    xy = await H.hexPt(p, nat); await p.mouse.move(xy[0], xy[1]); await H.sleep(500); t = await cardText(p);
    ok(/Cheyenne land/.test(t) && /mood toward you/.test(t), "a nation's land shows whose it is and their mood toward you");
    // a rival's railhead badge
    await p.evaluate(() => { const q = window.__et.S.game.players[2]; window.__et.R._debug.viewHex(q.head, 0.12, 0.3, 0.9); }); await H.sleep(2200);
    xy = await plateAt(p, 'line', 2); await p.mouse.move(xy[0], xy[1] - 30); await H.sleep(300); await p.mouse.move(xy[0], xy[1] - 34); await H.sleep(500); t = await cardText(p);
    ok(/Sacramento & Sierra|S&S/.test(t), "hovering near a rival's railhead shows their line (" + t.slice(0, 50) + ')');
    // a rival chip in the top bar: their visible activity
    await p.click('#whoBar .chip:nth-child(2)'); await H.sleep(600); t = await cardText(p);
    ok(/Kaw Valley/.test(t) && /hexes/.test(t) && /gangs/.test(t) && /stakes ahead/.test(t), "a rival's card shows track, cash, crews and stakes ahead");
    if (SHOTS) await p.screenshot({ path: `${__dirname}/shots/hover-desk-rival.jpg`, type: 'jpeg', quality: 80 });
    await p.click('#card [data-x]'); await H.sleep(200); ok(await cardText(p) === '', 'the ✕ closes a card');
    // a town
    const tw = await p.evaluate(() => window.__et.S.game.towns.findIndex(t => !t.dead));
    if (tw >= 0) { const th = await p.evaluate(k => window.__et.S.game.towns[k].hex, tw); await p.evaluate(h => window.__et.R._debug.viewHex(h, 0.08, 0.3, 0.9), th); await H.sleep(2000); xy = await H.hexPt(p, th); await p.mouse.move(xy[0] + 3, xy[1] + 3); await H.sleep(300); await p.mouse.move(xy[0], xy[1]); await H.sleep(600); t = await cardText(p); ok(/Level \d/.test(t), 'hovering a town shows its card (' + t.slice(0, 50) + ')'); if (SHOTS) await p.screenshot({ path: `${__dirname}/shots/hover-desk-town.jpg`, type: 'jpeg', quality: 80 }); }
    await ctx.close();
    // ---- phone: tap, long press, tap off
    const c2 = await b.newContext(H.PHONE), q = await c2.newPage(); H.watch(q, errs, 'phone');
    await q.addInitScript(() => { window.ET_TEST_SPEED = 0.15; });
    await H.start(q, 4, 'E1', 'standard'); await H.sleep(1200);
    await H.ffwd(q, 'st.round >= 3 && ET.actor(st) === 0 && st.turn.step === "act"');
    await q.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove())); await H.idle(q);
    const h0 = await q.evaluate(() => window.__et.myRoute()[0]);
    for (const [yaw, pitch] of [[0, 1.2], [1.2, 0.7], [-2.5, 0.55]]) {
      await q.evaluate(([h, yaw, pitch]) => window.__et.R._debug.viewHex(h, 0.1, yaw, pitch), [h0, yaw, pitch]); await H.sleep(1800);
      const xy2 = await H.hexPt(q, h0); await q.touchscreen.tap(xy2[0], xy2[1]); await H.sleep(500);
      ok(await q.evaluate(h => window.__et.S.sel === h, h0), `a tap lands on the right hex from yaw ${yaw}, pitch ${pitch}`);
    }
    t = await cardText(q); ok(t.length > 20, 'a tap opens and pins the card');
    if (SHOTS) await q.screenshot({ path: `${__dirname}/shots/hover-phone-tap.jpg`, type: 'jpeg', quality: 80 });
    await q.touchscreen.tap(195, 30); await H.sleep(400); ok(await cardText(q) === '', 'a tap off the map closes it');
    const xy3 = await H.hexPt(q, h0); await q.evaluate(() => { window.__et.hideCard(); });
    const v0 = await q.evaluate(() => window.__et.S.game.v);
    await q.evaluate(([x, y]) => { const ov = document.querySelector('.ov3d'); const o = { pointerId: 9, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true }; ov.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => ov.dispatchEvent(new PointerEvent('pointerup', o)), 750); }, xy3);
    await H.sleep(1200);
    ok((await cardText(q)).length > 20 && await q.evaluate(v => window.__et.S.game.v === v, v0), 'a long press shows the card without acting');
    await c2.close();
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 6).join('\n') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
