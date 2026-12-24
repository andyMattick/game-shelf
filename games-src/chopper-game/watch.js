/* Watch an online room without playing (the same file in every game that has it; load it after net.js and before ui.js).
 * The watcher sees one player's screen, with every secret taken out by the game's own mask(), and can switch player.
 * Nothing a watcher taps reaches the room: room.edit is shut. The only thing ever written is their name, once, so the people playing know.
 * ui.js calls Watch.mount({...}) once and starts onDoc with `doc = Watch.look(doc)`. ?room=CODE&watch=1 opens straight into watching. */
(function (root) {
  'use strict';
  const D = root.document, esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clone = x => JSON.parse(JSON.stringify(x));
  let o = null, on = false, room = null, seat = null, raw = null, seen = null, tapped = 0, noted = 0;
  const CSS = `:root{--watchH:40px}#watchBar{position:fixed;top:0;left:0;right:0;height:var(--watchH);z-index:2147483000;display:flex;align-items:center;gap:6px;padding:0 8px;box-sizing:border-box;background:#14202b;color:#fff;font:600 14px/1.15 system-ui,sans-serif;border-bottom:1px solid #4a6b86}
#watchBar .t{flex:none;max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#watchBar .s{flex:1 1 0;min-width:0;font-weight:400;font-size:13px;color:#c5d5e2}
#watchBar button,#watchWait button{flex:none;min-height:32px;padding:0 10px;border:1px solid #6d8ea8;border-radius:7px;background:#26394a;color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer}
html.watching #game{top:var(--watchH)!important;height:calc(var(--appH,100dvh) - var(--watchH))!important;bottom:auto!important}
html.watching body:not(:has(#game)){padding-top:var(--watchH)!important}
html.watching .overlay{top:var(--watchH)!important}html.watching .overlay>*{max-height:calc(100dvh - var(--watchH) - 20px)!important;overflow-y:auto}
#watchWait{position:fixed;inset:var(--watchH) 0 0;z-index:2147482000;display:flex;align-items:center;justify-content:center;background:rgba(10,16,22,.94);color:#fff;font:16px/1.4 system-ui,sans-serif;padding:20px;text-align:center}#watchWait b{font-size:20px}
@media(max-width:620px){:root{--watchH:60px}#watchBar{flex-wrap:wrap;gap:0 6px;align-content:center}#watchBar .t{flex:1 1 0;max-width:none}#watchBar .s{order:9;flex:1 0 100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#watchBar button{padding:0 8px}}`;

  function mount(opts) {
    o = opts;
    const join = D.getElementById('joinRoom'), st = D.createElement('style'); st.textContent = CSS; D.head.appendChild(st);
    if (join && !D.getElementById('watchRoom')) { // (a game may draw its own)
      const b = D.createElement('button'); b.id = 'watchRoom'; b.type = 'button'; b.className = join.className; b.textContent = 'Watch'; b.title = 'See a game without playing, even one that has already started';
      b.onclick = () => start(D.getElementById('joinCode').value.trim().toUpperCase()); join.insertAdjacentElement('afterend', b); const row = join.parentElement; row.style.flexWrap = 'wrap'; if (!(parseFloat(root.getComputedStyle(row).columnGap) > 0)) b.style.marginLeft = '6px';
      const w = D.createElement('div'); w.textContent = 'Watch: look on without playing, even in the middle of a game.'; w.style.cssText = 'flex:1 0 100%;font-size:14px;line-height:1.3;opacity:.85;text-align:left;margin-top:2px'; row.appendChild(w);
    }
    D.addEventListener('pointerdown', e => { if (on && !(e.target.closest && e.target.closest('#watchBar'))) tapped = Date.now(); }, true);
    const send = root.dispatchEvent.bind(root); // a watcher has no result to report
    root.dispatchEvent = e => (on && e && e.type === 'arcade:result' ? true : send(e));
    const q = new URLSearchParams(root.location.search); if (q.get('watch') && q.get('room')) setTimeout(() => start(q.get('room').toUpperCase()), 0);
  }
  async function start(code) {
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return o.toast('Type the room code of the game you want to watch.');
    let live = false; const r = o.net.Room(o.adapter, code, d => { if (live) o.onDoc(d); }), doc = await r.refresh();
    if (!doc) { r.stop(); return o.toast(r.offline ? 'Could not reach the server.' : `There's no room with code ${code}.`); }
    if (doc.status === 'closed') { r.stop(); return o.toast('That room was closed.'); }
    if (doc.host === o.me || (doc.seats || []).some(s => s.cid === o.me)) { r.stop(); return o.toast('You have a seat in that game. Press Join to go back to it.'); }
    const edit = r.edit.bind(r); r.edit = async () => { note(); return false; };
    on = true; room = r; D.documentElement.classList.add('watching');
    if (root.Saves) { root.Saves.rememberRoom = () => {}; root.Saves.forgetRoom = () => {}; root.Saves.saveLocal = () => {}; }
    try { root.history.replaceState(null, '', root.location.pathname + '?room=' + code + '&watch=1'); } catch (e) { /* framed */ }
    bar(); live = true; o.enter(r); sayHello(edit);
  }
  async function sayHello(edit) { // tell the room who came to watch; a busy room can refuse, so ask again
    for (let i = 0; i < 6 && on; i++) {
      const ok = await edit(d => { d.watch = d.watch || []; if (d.watch.some(w => w.cid === o.me)) return false; d.watch.push({ cid: o.me, name: o.name() }); d.watch = d.watch.slice(-12); });
      if (ok || (raw && (raw.watch || []).some(w => w.cid === o.me))) return;
      await new Promise(f => setTimeout(f, 1500));
    }
  }
  function note() { const n = Date.now(); if (n - tapped < 1500 && n - noted > 4000) { noted = n; o.toast("You're only watching, so that does nothing."); } }
  const list = doc => { const ps = o.players(doc) || []; return ps.map((p, i) => i).filter(i => (o.can ? o.can(ps[i]) : !ps[i].bot && ps[i].cid)); };

  /* What the game should see of this room. Playing: the room as it is. Watching: a copy with the secrets out and this screen in the
   * watched player's seat; null while there is no game to look at (a waiting card shows instead). */
  function look(doc) {
    if (!doc || doc._watched) return doc; // (a game may hand its copy back in once its board has loaded)
    if (!on) { hello(doc); return doc; }
    raw = doc; if (doc.status === 'closed') { wait('The room was closed.'); return null; }
    const ps = o.players(doc), can = ps ? list(doc) : [];
    if (doc.status === 'lobby' || !ps || !can.length) { wait('The game has not started yet.', doc); return null; }
    wait(null); if (!can.includes(seat)) seat = can[0];
    const over = o.over ? o.over(doc) : doc.game && doc.game.phase === 'over', d = clone(doc); d._watched = 1;
    if (!over) o.mask(d, seat);
    if (o.sit) o.sit(d, seat); // (a game that knows its players by something other than cid)
    const p = o.players(d)[seat]; p.cid = o.me; p.bot = false; d.seats = (d.seats || []).map(s => (s.cid && s.cid === ps[seat].cid ? Object.assign({}, s, { cid: o.me }) : s));
    bar(p.name, can.length, over); return d;
  }
  function hello(doc) { // for the people playing: say it once when somebody comes to watch
    const w = doc.watch || [], key = doc.code; if (!seen || seen.key !== key) seen = { key, ids: new Set(o && doc.game ? w.map(x => x.cid) : []) };
    for (const x of w) if (!seen.ids.has(x.cid)) { seen.ids.add(x.cid); o.toast(`👁 ${x.name} came to watch.`); }
  }
  function bar(name, n, over) {
    let b = D.getElementById('watchBar');
    if (!b) {
      b = D.createElement('div'); b.id = 'watchBar'; b.innerHTML = '<div class="t"></div><div class="s"></div><button data-w="next" hidden>Next player</button><button data-w="link">Copy link</button><button data-w="stop">Stop</button>'; D.body.appendChild(b);
      b.querySelector('[data-w=next]').onclick = () => { const c = list(raw); seat = c[(c.indexOf(seat) + 1) % c.length]; o.again(); };
      b.querySelector('[data-w=stop]').onclick = stop;
      b.querySelector('[data-w=link]').onclick = async () => { const u = root.location.origin + root.location.pathname + '?room=' + room.code + '&watch=1'; try { await root.navigator.clipboard.writeText(u); o.toast('Link copied. Anyone who opens it can watch.'); } catch (e) { o.toast(u); } };
    }
    b.querySelector('.t').innerHTML = name ? `👁 Watching ${esc(name)}` : '👁 Watching';
    b.querySelector('.s').textContent = name ? `${over ? 'The game is over. ' : ''}You are only watching. “You” is ${name}.` : 'You are only watching.';
    b.querySelector('[data-w=next]').hidden = !(n > 1);
  }
  function wait(t, doc) {
    let w = D.getElementById('watchWait'); if (!t) { if (w) w.remove(); return; }
    if (!w) { w = D.createElement('div'); w.id = 'watchWait'; D.body.appendChild(w); }
    w.innerHTML = `<div><b>${esc(t)}</b>${doc ? `<br>It will show here as soon as it does.<br><br>In the room: ${(doc.seats || []).map(s => esc(s.name)).join(', ')}` : ''}</div>`;
  }
  function stop() { on = false; if (room) room.stop(); root.location.href = root.location.pathname; }
  root.Watch = { mount, look, start, stop, get on() { return on; }, get seat() { return seat; } };
})(window);
