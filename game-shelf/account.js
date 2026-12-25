/* Accounts and "your turn" alerts for the Game Shelf.
 *  - Sign in with Supabase's email sign-in (a 6-digit code, or the link in the email). Signed in, your saved games,
 *    the online games you're in, your name and picture, and your player id follow you to every device, so your online
 *    seats do too.
 *  - Turn alerts: the shelf checks the online games you're in and marks the ones waiting on you; with alerts turned on,
 *    your phone gets a notification when a game has waited on you for 20 seconds (sw.js and the turn-alert function).
 * Needs supabase/schema.sql and SETUP-ONLINE.md ("Accounts" and "Your turn alerts"). Without Supabase settings
 * everything here quietly does nothing. Loaded by the shelf page; games reach it as window.parent.GameAccount. */
(function (root) {
  'use strict';
  const cfg = () => root.GAME_CONFIG || {};
  const base = () => (cfg().supabaseUrl || '').replace(/\/$/, '');
  const key = () => cfg().supabaseAnonKey || '';
  const ready = () => !!(base() && key());
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  const listeners = new Set();
  const emit = () => listeners.forEach(f => { try { f(); } catch (e) { /* ignore */ } });

  // ---------- sign-in (Supabase Auth over plain fetch) ----------
  async function auth(path, body, token, method) {
    const h = { apikey: key(), 'Content-Type': 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    const r = await fetch(base() + '/auth/v1/' + path, { method: method || 'POST', headers: h, body: JSON.stringify(body || {}) });
    let j = null; try { j = await r.json(); } catch (e) { /* empty */ }
    if (!r.ok) { const msg = j && (j.msg || j.error_description || j.message || j.error); throw new Error(msg || 'Sign-in error ' + r.status); }
    return j;
  }
  const jwtSub = t => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; } catch (e) { return null; } };
  function keepSession(s, email) {
    if (!s || !s.access_token) return null;
    const sess = { access: s.access_token, refresh: s.refresh_token, exp: Date.now() + (Number(s.expires_in) || 3600) * 1000, user: jwtSub(s.access_token), email: email || (s.user && s.user.email) || (session() || {}).email || '' };
    set('arcade:auth', sess); emit(); return sess;
  }
  const session = () => get('arcade:auth', null);
  async function token() {
    const s = session(); if (!s) return null;
    if (Date.now() < s.exp - 60e3) return s.access;
    try { const n = await auth('token?grant_type=refresh_token', { refresh_token: s.refresh }); return keepSession(n, s.email).access; }
    catch (e) { if (/invalid|expired|not found/i.test(e.message)) { set('arcade:auth', null); emit(); } return null; }
  }
  const shelfUrl = () => location.origin + location.pathname.replace(/games\/[^/]+\/[^/]*$/, '');
  // two profiles on one account would mix their saved games, so each profile signs in with its own email
  function ownEmail(email) { const P = root.ArcadeProfiles, o = P && P.usesEmail(email); if (o) throw new Error(`${o.name || 'Another profile'} on this device already uses that account. Sign in with a different email here, or their saved games and yours would mix.`); }
  async function sendCode(email) { ownEmail(email); await auth('otp?redirect_to=' + encodeURIComponent(shelfUrl()), { email, create_user: true }); set('arcade:authEmail', email); }
  async function verify(email, code) {
    let s = null, last = null;
    for (const type of ['email', 'magiclink', 'signup']) { try { s = await auth('verify', { type, email, token: String(code).trim() }); break; } catch (e) { last = e; } }
    if (!s) throw last || new Error('That code didn\'t work.');
    keepSession(s, email); await sync(true); return true;
  }
  // email and password: no email needed at all when "Confirm email" is off in Supabase (SETUP-ONLINE.md)
  async function signInPassword(email, password) {
    ownEmail(email);
    let s;
    try { s = await auth('token?grant_type=password', { email, password }); }
    catch (e) { throw new Error(/confirm/i.test(e.message) ? 'Confirm your email first (check your inbox), then sign in.' : /invalid/i.test(e.message) ? 'That email and password don\'t match.' : e.message); }
    set('arcade:authEmail', email); keepSession(s, email); await sync(true); return true;
  }
  async function signUp(email, password) {
    ownEmail(email);
    if (String(password).length < 6) throw new Error('Use at least 6 characters for the password.');
    let s;
    try { s = await auth('signup', { email, password }); }
    catch (e) { throw new Error(/registered|exists/i.test(e.message) ? 'There\'s already an account with that email. Sign in instead.' : e.message); }
    set('arcade:authEmail', email);
    if (s && s.access_token) { keepSession(s, email); await sync(true); return 'in'; }
    return 'confirm'; // Supabase is set to confirm emails first
  }
  async function setPassword(password) {
    if (String(password).length < 6) throw new Error('Use at least 6 characters for the password.');
    const t = await token(); if (!t) throw new Error('Sign in first.');
    await auth('user', { password }, t, 'PUT'); return true;
  }
  async function signOut() { const t = await token(); if (t) { try { await auth('logout', {}, t); } catch (e) { /* signed out here anyway */ } } set('arcade:auth', null); set('arcade:synced', null); emit(); }
  function fromLink() { // the link in the email comes back as #access_token=...&refresh_token=...
    if (!/access_token=/.test(location.hash)) return false;
    const q = new URLSearchParams(location.hash.slice(1));
    keepSession({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_in: q.get('expires_in') }, get('arcade:authEmail', ''));
    history.replaceState(null, '', location.pathname + location.search);
    return true;
  }

  // ---------- keeping saves in step across devices ----------
  const SYNC_KEY = /^arcade:(save|rooms):[a-z0-9]{1,12}$/;
  function localItems() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i); if (!SYNC_KEY.test(k)) continue;
        const v = get(k, null); if (v == null) continue;
        const at = Array.isArray(v) ? v.reduce((m, r) => Math.max(m, (r && r.at) || 0), 0) : (v.at || 0);
        out.push({ key: k, value: v, at });
      }
    } catch (e) { /* storage blocked */ }
    const p = get('arcade:profile', null); if (p) out.push({ key: 'arcade:profile', value: p, at: get('arcade:profileAt', 0) });
    return out;
  }
  const mergeRooms = (a, b) => { const m = new Map(); for (const r of [...(a || []), ...(b || [])]) if (r && r.code && (!m.has(r.code) || (r.at || 0) > (m.get(r.code).at || 0))) m.set(r.code, r); return [...m.values()].sort((x, y) => y.at - x.at).slice(0, 12); };
  let syncing = null, soonT = null;
  async function rpc(fn, body, t) {
    const h = { apikey: key(), 'Content-Type': 'application/json' };
    if (t) h.Authorization = 'Bearer ' + t; else if (!/^sb_/.test(key())) h.Authorization = 'Bearer ' + key();
    const r = await fetch(base() + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('Server error ' + r.status);
    return r.json();
  }
  function sync(force) {
    if (syncing) return syncing;
    syncing = (async () => {
      const t = await token(); if (!t) return false;
      const done = get('arcade:synced', {}), mine = localItems();
      const isRooms = k => /^arcade:rooms:/.test(k);
      // saves and the profile: newest copy wins. Room lists are merged instead (below), so a device never drops
      // a room another device added.
      const send = mine.filter(it => !isRooms(it.key) && (force || !(done[it.key] >= it.at)));
      const res = await rpc('arcade_account_sync', { p_cid: myCid(), p_items: send }, t);
      const remote = new Map((res.items || []).map(it => [it.key, it]));
      for (const it of res.items || []) {
        if (isRooms(it.key)) continue;
        const locAt = (mine.find(x => x.key === it.key) || {}).at || 0;
        if (it.at > locAt) { set(it.key, it.value); if (it.key === 'arcade:profile') set('arcade:profileAt', it.at); }
        done[it.key] = Math.max(it.at, locAt);
      }
      for (const it of send) done[it.key] = Math.max(done[it.key] || 0, it.at);
      const again = [];
      const roomKeys = new Set(mine.filter(it => isRooms(it.key)).map(it => it.key).concat([...remote.keys()].filter(isRooms)));
      for (const k of roomKeys) {
        const r = remote.get(k), merged = mergeRooms(get(k, []), r && r.value);
        set(k, merged);
        const mAt = merged.reduce((m, x) => Math.max(m, x.at || 0), 0);
        if (!r || JSON.stringify(merged) !== JSON.stringify(r.value)) again.push({ key: k, value: merged, at: Math.max(mAt, r ? r.at + 1 : 0) });
        else done[k] = r.at;
      }
      if (again.length) { await rpc('arcade_account_sync', { p_cid: myCid(), p_items: again }, t); for (const it of again) done[it.key] = it.at; }
      set('arcade:synced', done);
      if (res.cid && res.cid !== myCid()) await adoptCid(res.cid);
      set('arcade:lastSync', Date.now()); emit();
      return true;
    })().catch(e => { console.warn('Game Shelf sync:', e.message); return false; }).finally(() => { syncing = null; });
    return syncing;
  }
  function soon() { if (!session()) return; clearTimeout(soonT); soonT = setTimeout(() => sync(), 2500); }

  // ---------- one player id per account ----------
  function myCid() { let id = null; try { id = localStorage.getItem('arcade:cid'); if (!id) { id = Math.random().toString(36).slice(2, 10); localStorage.setItem('arcade:cid', id); } } catch (e) { /* storage blocked */ } return id; }
  async function adoptCid(acid) {
    const old = myCid();
    try { localStorage.setItem('arcade:cid', acid); } catch (e) { return; }
    // the online games this device is seated in still have the old id: move those seats to the account's id
    const Net = root.GameNet, ad = Net && Net.detect();
    if (ad && ad.kind === 'supabase') {
      for (const { prefix, code } of myRooms()) {
        const k = prefix + '-room-' + code;
        for (let i = 0; i < 3; i++) {
          let d = null; try { d = await ad.get(k); } catch (e) { break; }
          if (!d) break;
          const txt = JSON.stringify(d); if (!txt.includes('"' + old + '"')) break;
          const nd = JSON.parse(txt.split('"' + old + '"').join('"' + acid + '"'));
          const expect = d.rev; nd.rev = expect + 1; nd.at = Date.now();
          let ok = false; try { ok = await ad.put(k, nd, expect); } catch (e) { ok = false; }
          if (ok) break;
        }
      }
    }
    await alertsRefresh();
  }

  // ---------- online games you're in, and whose turn it is ----------
  function myRooms() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i), m = /^arcade:rooms:([a-z0-9]{1,12})$/.exec(k); if (!m) continue;
        for (const r of get(k, []) || []) if (r && r.code && !r.gone && Date.now() - r.at < 7 * 864e5) out.push({ prefix: m[1], code: r.code, info: r.info || {}, at: r.at });
      }
    } catch (e) { /* storage blocked */ }
    return out;
  }
  const DAY = 864e5;
  const turns = new Map(); // 'prefix:CODE' -> { yours, over, missing, others: other people's names, canClose, last }
  async function checkTurns() {
    const Net = root.GameNet, ad = Net && Net.detect(); if (!ad || ad.kind !== 'supabase') return turns;
    const me = myCid();
    await Promise.all(myRooms().map(async r => {
      let d = null; try { d = await ad.get(r.prefix + '-room-' + r.code); } catch (e) { return; }
      const over = !d || d.status === 'closed' || (d.game && (d.game.phase === 'over' || d.game.over));
      turns.set(r.prefix + ':' + r.code, { yours: !!(d && !d.paused && Array.isArray(d.waitOn) && d.waitOn.includes(me)), paused: !!(d && d.paused), over, missing: !d, closed: !!d && d.status === 'closed', ...(d ? about(d, me) : {}) });
    }));
    return turns;
  }

  // who else is in a room, and may this player close it? The host may, and so may anyone when they are the only person
  // in it or when nobody has made a move for a day (so a room never hangs on a host who has gone away)
  function about(d, me) {
    const seats = Array.isArray(d.seats) && d.seats.length ? d.seats : (d.game && Array.isArray(d.game.players) ? d.game.players : []);
    const people = seats.filter(s => s && !s.bot && s.cid && !/^bot/.test(s.cid)), others = people.filter(s => s.cid !== me).map(s => s.name || 'Someone'), last = d.at || 0;
    return { others, last, host: d.host === me, seated: people.some(s => s.cid === me), canClose: d.host === me || (people.some(s => s.cid === me) && (!others.length || Date.now() - last > DAY)) };
  }
  function forgetRoom(prefix, code) {
    const k = 'arcade:rooms:' + prefix; set(k, (get(k, []) || []).map(x => (x && x.code === code ? { code, gone: true, at: Date.now() } : x))); turns.delete(prefix + ':' + code); soon();
  }
  /* Close a room for everyone in it: its status becomes 'closed', which every game treats as "this room is over", the
   * alerts stop, and it leaves the lists. Returns 'closed', 'not-yours' or 'failed'. */
  async function closeRoom(prefix, code) {
    const Net = root.GameNet, ad = Net && Net.detect(), k = prefix + '-room-' + code, me = Net && ad ? Net.clientId(ad.kind === 'local') : null; if (!ad) return 'failed';
    for (let i = 0; i < 5; i++) {
      let d = null; try { d = await ad.get(k); } catch (e) { return 'failed'; }
      if (!d || d.status === 'closed') { forgetRoom(prefix, code); return 'closed'; }
      if (!about(d, me).canClose) return 'not-yours';
      const expect = d.rev || 0; Object.assign(d, { status: 'closed', open: false, waitOn: [], rev: expect + 1, at: Date.now(), writer: me + ':close' });
      let ok = false; try { ok = await ad.put(k, d, expect); } catch (e) { return 'failed'; }
      if (ok) { forgetRoom(prefix, code); return 'closed'; }
      await new Promise(r => setTimeout(r, 120 + Math.random() * 200)); // somebody moved just then: look again
    }
    return 'failed';
  }
  // is this waiting room mine to close? (the open games list has names only, so ask the room itself)
  async function hosting(prefix, code) {
    const Net = root.GameNet, ad = Net && Net.detect(); if (!ad) return false;
    try { const d = await ad.get(prefix + '-room-' + code); return !!d && d.host === Net.clientId(ad.kind === 'local'); } catch (e) { return false; }
  }

  // ---------- phone notifications (Web Push) ----------
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in root && 'Notification' in root;
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => (root.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  let swReg = null;
  async function registration() {
    if (swReg) return swReg;
    if (!('serviceWorker' in navigator)) return null;
    try { swReg = await navigator.serviceWorker.register(shelfUrl() + 'sw.js'); return swReg; } catch (e) { return null; }
  }
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...raw].map(c => c.charCodeAt(0))); };
  async function alertsState() {
    if (!ready()) return 'no-server';
    if (!pushSupported()) return isIOS() && !standalone() ? 'ios-home-screen' : 'unsupported';
    if (Notification.permission === 'denied') return 'blocked';
    const reg = await registration(); const sub = reg && await reg.pushManager.getSubscription();
    return sub && get('arcade:alerts', false) ? 'on' : 'off';
  }
  async function alertsOn() {
    if (!pushSupported()) throw new Error(isIOS() ? 'On iPhone, add the shelf to your Home Screen first.' : 'This browser can\'t show notifications.');
    const pub = await rpc('arcade_push_key', {}, await token());
    if (!pub) throw new Error('Turn alerts aren\'t set up on the server yet (SETUP-ONLINE.md).');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Notifications were not allowed.');
    const reg = await registration(); if (!reg) throw new Error('Could not start the alert helper.');
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(pub) });
    await rpc('arcade_push_register', { p_cid: myCid(), p_sub: sub.toJSON() }, await token());
    set('arcade:alerts', true); emit();
  }
  async function alertsOff() {
    const reg = await registration(); const sub = reg && await reg.pushManager.getSubscription();
    if (sub) { try { await rpc('arcade_push_unregister', { p_endpoint: sub.endpoint }, await token()); } catch (e) { /* removed here anyway */ } await sub.unsubscribe(); }
    set('arcade:alerts', false); emit();
  }
  async function alertsRefresh() { // keep the server's copy of this device's subscription tied to the right player id
    if (!get('arcade:alerts', false) || !pushSupported() || Notification.permission !== 'granted') return;
    const reg = await registration(); const sub = reg && await reg.pushManager.getSubscription(); if (!sub) return;
    try { await rpc('arcade_push_register', { p_cid: myCid(), p_sub: sub.toJSON() }, await token()); } catch (e) { /* next time */ }
  }

  const GameAccount = {
    get ready() { return ready(); }, session, sendCode, verify, signInPassword, signUp, setPassword, signOut, fromLink, sync, soon, myCid, myRooms, checkTurns, turns, closeRoom, forgetRoom, hosting,
    alertsState, alertsOn, alertsOff, alertsRefresh, registration, isIOS, standalone,
    on(f) { listeners.add(f); return () => listeners.delete(f); }
  };
  root.GameAccount = GameAccount;
})(typeof window !== 'undefined' ? window : globalThis);
