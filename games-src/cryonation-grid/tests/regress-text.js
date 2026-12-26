// Regression (Andy, Dec 25, 2026: "do the bigger text on the computer for cryo"). A picture judge had called the text on a
// computer too small: 48 of 60 words in the build panel were under 12px at 1280x800, and on a bigger screen nothing grew.
// At 1280x800 no word is under 13px; a bigger window makes the whole screen bigger, and everything that goes by a place on
// the screen (the plots, dragging people, names on the map, the pop-ups) still lands where it should. A phone keeps its own sizes.
// Do not loosen the checks to make a change pass.  node tests/regress-text.js     SHOTS=<dir> also saves pictures
const H = require('./helpers.js'), fs = require('fs'), OUT = process.env.SHOTS;
const src = fs.readFileSync(__dirname + '/regress-looks.js', 'utf8'), cut = (a, b) => (0, eval)('(' + src.slice(src.indexOf(a) + a.length, src.indexOf(b)).trim().replace(/;$/, '') + ')');
const FIND = cut('const FIND = ', '// small tools that run'), fails = [], ok = (c, m) => { console.log(`${c ? 'ok   ' : 'FAIL '}${m}`); if (!c) fails.push(m); };
const SMALL = min => { // words on the screen that are smaller than min, as the eye sees them
  const z = e => { let v = 1; for (; e; e = e.parentElement) v *= +getComputedStyle(e).zoom || 1; return v; }, t = document.createTreeWalker(document.body, 4), out = new Set(); let n;
  while (n = t.nextNode()) { const s = n.nodeValue.trim(), e = n.parentElement; if (!/[a-z]{2}|\d/i.test(s) || e.closest('svg,[hidden],#title')) continue; const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || r.bottom < 0 || r.top > innerHeight || c.visibility === 'hidden' || !parseFloat(c.fontSize)) continue; const f = parseFloat(c.fontSize) * z(e); if (f < min - .05) out.add(f.toFixed(1) + ' ' + s.slice(0, 20)); }
  return [...out];
};
async function run(b, w, h) {
  const t = `${w}x${h}`, m = w < 700, errs = [], pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(H.URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); }); await pg.reload();
  const at = async (k, r, c) => { if (!await pg.evaluate(FIND, [k, r || 1, c || null])) throw new Error('no such screen: ' + k); for (let i = 0; i < 9 && await pg.evaluate(() => !!window.__cg.modal); i++) { await pg.click('#mbox [data-mb]').catch(() => {}); await pg.waitForTimeout(90); } await pg.waitForFunction(() => !window.__cg.busy() && !window.__cg.needRender, null, { timeout: 20000 }); await pg.waitForTimeout(250); if (OUT) await pg.screenshot({ path: `${OUT}/text-${k}-${t}.png` }); };
  if (m) { const v = await pg.evaluate(() => { const c = getComputedStyle(document.documentElement); return [c.getPropertyValue('--z').trim(), c.getPropertyValue('--tx').trim(), getComputedStyle(document.getElementById('app')).zoom]; }); ok(v[0] === '1' && v[1] === '0px' && +v[2] === 1, `${t}: a phone keeps its own sizes (${v})`); ok(!errs.length, `${t}: no page errors (${errs[0] || ''})`); return; }
  const scale = Math.max(1, Math.min(w / 1280, h / 800, 2)), min = 13 * Math.floor(scale * 100) / 100, small = {};
  for (const [k, r] of [['wake', 2], ['nominate', 1], ['draft', 2], ['supply', 2], ['announce', 2], ['commit', 2], ['market', 2], ['claim', 1], ['side', 1], ['hit', 2], ['build', 3], ['punish', 1]]) { await at(k, r); const s = await pg.evaluate(SMALL, min); if (s.length) small[k] = s.slice(0, 3); }
  ok(!Object.keys(small).length, `${t}: no word under ${min.toFixed(1)}px on 12 screens (${JSON.stringify(small)})`);
  // the screen fits, and the board takes its share
  await at('build', 3, '!CG.openable(st,st.player).length||!st.P[st.player].plots');
  const f = await pg.evaluate(() => { const R = i => document.getElementById(i).getBoundingClientRect(), a = R('app'), g = R('grid'), l = R('left'), r = R('right'), top = [...document.getElementById('top').children].map(e => e.getBoundingClientRect()).filter(q => q.width); return { fit: Math.abs(a.width - innerWidth) < 2 && Math.abs(a.height - innerHeight) < 2, clear: g.left >= l.right && g.right <= r.left && g.bottom <= R('bottom').top, share: g.height / innerHeight, over: top.some((q, i) => i && q.left < top[i - 1].right - 1), wide: top[top.length - 1].right <= innerWidth + 1 }; });
  ok(f.fit && f.clear && f.share > .55, `${t}: the screen fills the window and the board stands free, ${Math.round(f.share * 100)}% of its height (${JSON.stringify(f)})`);
  ok(!f.over && f.wide, `${t}: nothing in the top bar lies on its neighbour`);
  const cut = await pg.evaluate(() => [...document.querySelectorAll('#grid .bt:not(.wide):not(.tall)')].filter(e => [...e.querySelectorAll('.out span')].some(o => { const g = document.createRange(); g.selectNodeContents(o); const q = g.getBoundingClientRect(), b = e.getBoundingClientRect(); return o.getBoundingClientRect().bottom > b.bottom + 1 || q.bottom > b.bottom + 2 || q.right > b.right + 1; })).length); ok(!cut, `${t}: the numbers on a small building are whole (${cut} cut)`);
  // the plot under the mouse is the plot that lights up
  const pick = await pg.$('#pbody [data-a="bsel"]:not([disabled]), #pbody [data-a="pickb"]:not([disabled]), #pbody .bcard:not([disabled])'); if (pick) { await pick.click(); await pg.waitForTimeout(200); }
  const hov = await pg.evaluate(() => { const g = document.getElementById('grid').getBoundingClientRect(), c = [...document.querySelectorAll('#grid .cell')]; let bad = 0; for (const q of [0, 7, 14, 21, 28, 35]) { const x = q % 6, y = q / 6 | 0, r = c.find(e => { const s = e.getBoundingClientRect(); return Math.abs(s.left - g.left - x * g.width / 6) < 3 && Math.abs(s.top - g.top - y * g.height / 6) < 3; }); if (!r) bad++; } return bad; });
  ok(!hov, `${t}: the plots stand where the mouse looks for them (${hov} off)`);
  // names on the map stand by their places, inside the map
  await at('draft', 2); await pg.evaluate(() => { if (!window.__cg.map) document.getElementById('viewBtn').click(); }); await pg.waitForTimeout(300);
  const mp = await pg.evaluate(() => { const M = document.getElementById('mapView').getBoundingClientRect(), q = document.getElementById('mapCv').getBoundingClientRect(), tags = [...document.querySelectorAll('#mapMarks .mtag')].map(e => e.getBoundingClientRect()); const xs = tags.map(r => (r.left + r.right) / 2 - M.left); return { n: tags.length, out: tags.filter(r => r.left < M.left || r.right > M.right || r.top < M.top || r.bottom > M.bottom).length, spread: (Math.max(...xs) - Math.min(...xs)) / M.width, canvas: Math.abs(q.width - M.width) < 3 && Math.abs(q.height - M.height) < 3 }; });
  ok(mp.n > 3 && !mp.out && mp.canvas && mp.spread > .4, `${t}: the map fills its box and its names stand on it (${JSON.stringify(mp)})`);
  // Strength on a pod card stays on its card; the first leader you can hit is in view; both numbers show on a small building
  await at('wake', 2); const wk = await pg.evaluate(() => [...document.querySelectorAll('#pbody .wcard')].filter(c => { const r = c.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(c); const q = g.getBoundingClientRect(); return q.left < r.left - 1 || q.right > r.right + 1; }).length); ok(!wk, `${t}: the words on a pod card stay on it (${wk} spill)`);
  await at('hit', 2); const ht = await pg.evaluate(() => { const e = [...document.querySelectorAll('#pbody button')].find(x => /hit|pick/i.test(x.dataset.a || '') && !/why/i.test(x.className)), b = document.getElementById('right').getBoundingClientRect().bottom; return e ? Math.round(b - e.getBoundingClientRect().top) : null; }); ok(ht !== null && ht > 60, `${t}: the first leader you can pick is in view (${ht}px of it)`);
  // a message, two lines long, stands off the board and is whole
  await at('build', 2); const ms = await pg.evaluate(() => { const c = document.getElementById('cap'), k = [c.className, c.innerHTML]; c.className = 'on'; c.innerHTML = 'Open your new land first: tap a striped plot next to your colony. You still have 2 to open.'; const q = c.getBoundingClientRect(), g = document.getElementById('grid').getBoundingClientRect(), b = document.getElementById('viewBtn'), v = b && b.getBoundingClientRect(), on = (x, y) => x.left < y.right && x.right > y.left && x.top < y.bottom && x.bottom > y.top; const r = { board: on(q, g), map: !!v && on(q, v), cut: c.scrollHeight > c.clientHeight + 1, seen: q.top >= 0 && q.right <= innerWidth && q.width > 100 }; c.className = k[0]; c.innerHTML = k[1]; return r; });
  ok(!ms.board && !ms.map && !ms.cut && ms.seen, `${t}: a message is whole and off the board (${JSON.stringify(ms)})`);
  // dragging a person with the mouse: the face stays under the pointer and lands on the trip
  await at('commit', 2);
  const dn = await pg.evaluate(() => { const e = document.querySelector('#pbody [data-a="sendplan"]').getBoundingClientRect(), p = document.getElementById('pbody'), a = getComputedStyle(p, '::after'); return { seen: e.top >= 0 && e.bottom <= innerHeight, more: p.classList.contains('more') ? parseFloat(a.bottom) * (window.__cg.z || 1) >= e.height : true }; });
  ok(dn.seen && dn.more, `${t}: Done is in view and "more" is not printed on it (${JSON.stringify(dn)})`);
  const c = await pg.$('#crew .cc.free'), d = await pg.$('#pbody .mdrop:nth-child(2)'), cb = await c.boundingBox(), db = await d.boundingBox(), tx = db.x + db.width / 2, ty = db.y + db.height / 2, cid = await c.getAttribute('data-cid');
  await pg.mouse.move(cb.x + cb.width / 2, cb.y + 20); await pg.mouse.down(); await pg.mouse.move(cb.x + 80, cb.y - 60, { steps: 4 }); await pg.mouse.move(tx, ty, { steps: 6 });
  const gh = await pg.evaluate(([x, y]) => { const e = document.getElementById('dragp'); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round((r.left + r.right) / 2 - x), Math.round(r.top - y), Math.round(r.bottom - y)]; }, [tx, ty]); await pg.mouse.up(); await pg.waitForTimeout(250);
  const went = await pg.evaluate(id => window.__cg.plan[id], cid), want = await pg.evaluate(() => document.querySelector('#pbody .mdrop:nth-child(2)').dataset.mid);
  ok(gh && Math.abs(gh[0]) < 30 && gh[1] < 0 && gh[2] > -40 && String(went).endsWith(want), `${t}: a person dragged to a trip stays under the pointer and gets there (${gh}; ${went})`);
  // the pop-ups fit, and their words are as big
  const box = async (n, s) => { const v = await pg.evaluate(s => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return r && r.width ? [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom].map(Math.round) : null; }, s), q = await pg.evaluate(SMALL, min); if (OUT) await pg.screenshot({ path: `${OUT}/text-${n}-${t}.png` }); ok(v && v.every(x => x >= 0) && !q.length, `${t}: ${n} fits the window with words as big (${v}; ${q.slice(0, 3)})`); };
  await pg.click('#now .whyb, #now [data-a="why"]'); await pg.waitForTimeout(200); await box('Why?', '#why .whybox'); await pg.evaluate(() => { document.getElementById('why').hidden = true; });
  await pg.click('#tower'); await pg.waitForTimeout(400); await box('the Volcano', '#mbox');
  for (const [n, s] of [['the round', '[data-a="roundinfo"]'], ['the advisors', '[data-a="council"]'], ['a rival', '#rivals .rv'], ['the beliefs', '[data-a="belmap"]'], ['the menu', '#menuBtn, [data-a="menu"]']]) {
    await pg.evaluate(() => { for (let i = 0; i < 4 && window.__cg.modal; i++) { const x = document.querySelector('#mbox [data-mb]'); if (x) x.click(); } }); await pg.waitForTimeout(250);
    const e = await pg.$(s); if (!e) { ok(false, `${t}: ${n} has no button`); continue; } await e.click(); await pg.waitForTimeout(400); await box(n, '#mbox');
  }
  ok(!errs.length, `${t}: no page errors (${errs[0] || ''})`);
}
(async () => { const b = await H.launch(); await Promise.all([[1366, 650], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440], [390, 844]].map(([w, h]) => run(b, w, h).catch(e => ok(false, `${w}x${h}: ${e.message.slice(0, 200)}`)))); await b.close(); console.log(fails.length ? `FAIL: ${fails.length} check(s)` : 'all good'); process.exit(fails.length ? 1 : 0); })();
