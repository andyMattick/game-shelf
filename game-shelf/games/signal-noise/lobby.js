/* Open games: a list of rooms waiting for players, shown on a game's Online tab under "Create a room".
 * Drop-in: load after net.js and ui.js. It reads #onlineStart, #joinCode and #joinRoom, which every arcade game has.
 * Rooms list themselves when created (GameNet.wantPublic), unless the player turns that off here.
 * Links like ?room=CODE&join=1 (the Game Shelf's Join buttons) join straight away. */
(function () {
  'use strict';
  const Net = window.GameNet; if (!Net) return;
  const adapter = Net.detect();
  const box = document.getElementById('onlineStart');
  const code = document.getElementById('joinCode'), join = document.getElementById('joinRoom');
  if (!box || !code || !join || adapter.petWorld) return;
  const prefix = (window.GAME_CONFIG && window.GAME_CONFIG.prefix) || null;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const css = document.createElement('style');
  css.textContent = `
.ol{margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.12);text-align:left}
.ol-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.ol-head b{font-size:14px;letter-spacing:.04em;text-transform:uppercase;opacity:.85}
.ol-head span{font-size:12px;opacity:.6}
.ol-list{display:flex;flex-direction:column;gap:6px;max-height:210px;overflow:auto}
.ol-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08)}
.ol-row .ol-who{flex:1;min-width:0;display:block}
.ol-row .ol-who b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:15px}
.ol-row .ol-who small{display:block;opacity:.65;font-size:12px;line-height:1.3}
.ol-row .ol-dots{display:flex;gap:3px}
.ol-row .ol-dots i{width:8px;height:8px;border-radius:50%;background:currentColor;opacity:.85}
.ol-row .ol-dots i.open{opacity:.2}
.ol-row button{flex:none;min-height:38px;padding:6px 14px}
.ol-empty{font-size:13px;opacity:.65;padding:6px 2px;line-height:1.4}
.ol-opt{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px;opacity:.8;cursor:pointer}
.ol-opt input{width:18px;height:18px;accent-color:currentColor}`;
  document.head.appendChild(css);

  const sec = document.createElement('section');
  sec.className = 'ol'; sec.setAttribute('aria-label', 'Open games');
  sec.innerHTML = `<div class="ol-head"><b>Open games</b><span id="olWhen" aria-live="polite"></span></div>
    <div class="ol-list" id="olList"><div class="ol-empty">Looking for games…</div></div>
    <label class="ol-opt"><input type="checkbox" id="olPublic"> List rooms I create here so anyone can join</label>`;
  box.appendChild(sec);
  const list = sec.querySelector('#olList'), when = sec.querySelector('#olWhen'), pub = sec.querySelector('#olPublic');
  pub.checked = Net.wantPublic();
  pub.onchange = () => Net.setPublic(pub.checked);

  const ago = t => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : 'a while ago'; };
  let timer = null, lastKey = '';
  async function refresh() {
    clearTimeout(timer);
    const visible = box.offsetParent !== null && !document.hidden;
    if (visible) {
      const rooms = await Net.listRooms(adapter, prefix);
      if (rooms === null) { sec.hidden = true; return; } // this storage can't list rooms
      const key = JSON.stringify(rooms.map(r => [r.code, r.seats.length, r.hostName]));
      if (key !== lastKey) {
        lastKey = key; list.innerHTML = '';
        if (!rooms.length) list.innerHTML = `<div class="ol-empty">No open games right now. Create a room and it shows up here for everyone${adapter.kind === 'local' ? ' (in this browser, until online rooms are set up)' : ''}.</div>`;
        for (const r of rooms.slice(0, 20)) {
          const n = r.seats.length, max = Math.max(4, n);
          const row = document.createElement('div'); row.className = 'ol-row';
          row.innerHTML = `<div class="ol-who"><b>${esc(r.hostName)}'s game</b><small>${n} in the room · ${ago(r.at)} · code ${esc(r.code)}</small></div>
            <div class="ol-dots" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? '' : 'open'}"></i>`).join('')}</div>
            <button class="btn small go" type="button">Join</button>`;
          row.querySelector('button').onclick = () => { code.value = r.code; join.click(); };
          list.appendChild(row);
        }
      }
      when.textContent = 'updated ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
    timer = setTimeout(refresh, visible ? 5000 : 1500);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  refresh();

  // Join links from the Game Shelf: ?room=CODE&join=1
  const q = new URLSearchParams(location.search);
  if (q.get('join') === '1' && q.get('room')) setTimeout(() => { if (!code.value) code.value = q.get('room').toUpperCase(); join.click(); }, 500);
})();
