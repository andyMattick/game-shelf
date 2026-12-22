/* Profiles: several people can share one device, each with their own saved games, progress, settings, name, online seats
 * and sign-in. config.js loads this first on the shelf page and in every game, so no game needs to know about it.
 *  - The first profile keeps using the browser's storage exactly as before, so nothing anyone has saved moves.
 *  - For any other profile, `localStorage` is a view of the same storage where every key is kept under "p~<id>~". The
 *    games read and write the names they always did. SHARED keys are the same for everybody on the device.
 *  - The profile is chosen when a page loads and doesn't change under it; a game inside the shelf uses the shelf's.
 * window.ArcadeProfiles: { id, list(), add(name, pet), use(id), remove(id), holds(key), holderOf(prefix, code), usesEmail(email) } */
(function (root) {
  'use strict';
  if (root.ArcadeProfiles) return;
  var MAIN = 'main', LIST = 'arcade:people', WHO = 'arcade:who', MAX = 8, SHARED = { 'arcade:results': 1, 'arcade:publicRooms': 1 }, real = null;
  try { real = root.localStorage; } catch (e) { real = null; }
  if (!real) return; // storage blocked: the games already cope with that
  var raw = function (k) { try { return real.getItem(k); } catch (e) { return null; } };
  var json = function (k, d) { try { var v = JSON.parse(raw(k)); return v == null ? d : v; } catch (e) { return d; } };
  var pre = function (id) { return id === MAIN ? '' : 'p~' + id + '~'; };
  var others = function () { var l = json(LIST, []); return Array.isArray(l) ? l.filter(function (x) { return /^[a-z0-9]{4,12}$/.test(x); }) : []; };
  var known = function (id) { return id === MAIN || others().indexOf(id) >= 0; };
  var id = null;
  try { if (root.parent !== root && root.parent.ArcadeProfiles) id = root.parent.ArcadeProfiles.id; } catch (e) { /* framed by another site */ }
  if (!id) { id = raw(WHO) || MAIN; if (!known(id)) id = MAIN; }

  // the keys one profile has, by the names its games use
  function keysOf(who) {
    var p = pre(who), out = [], i, k;
    for (i = 0; i < real.length; i++) {
      k = real.key(i); if (k == null || k === LIST || k === WHO) continue;
      if (who === MAIN ? k.slice(0, 2) !== 'p~' : k.slice(0, p.length) === p) out.push(k.slice(p.length));
    }
    if (who !== MAIN) for (k in SHARED) if (raw(k) != null) out.push(k);
    return out;
  }
  function view(who) {
    var p = pre(who), at = function (k) { k = String(k); return SHARED[k] ? k : p + k; };
    var api = {
      getItem: function (k) { return real.getItem(at(k)); }, setItem: function (k, v) { real.setItem(at(k), v); }, removeItem: function (k) { real.removeItem(at(k)); },
      key: function (i) { var l = keysOf(who); return i < l.length ? l[i] : null; }, clear: function () { keysOf(who).forEach(function (k) { if (!SHARED[k]) real.removeItem(at(k)); }); }
    };
    return new Proxy(api, {
      get: function (t, k) { if (k === 'length') return keysOf(who).length; if (typeof k !== 'string' || k in t) return t[k]; var v = t.getItem(k); return v == null ? undefined : v; },
      set: function (t, k, v) { t.setItem(k, v); return true; }, deleteProperty: function (t, k) { t.removeItem(k); return true; },
      has: function (t, k) { return k in t || t.getItem(k) != null; }, ownKeys: function () { return keysOf(who); },
      getOwnPropertyDescriptor: function (t, k) { var v = typeof k === 'string' ? t.getItem(k) : null; return v == null ? undefined : { value: v, writable: true, enumerable: true, configurable: true }; }
    });
  }
  var d = Object.getOwnPropertyDescriptor(root, 'localStorage'), works = !d || !!d.configurable; // can this browser do it?
  if (id !== MAIN) {
    var mine = view(id);
    try { Object.defineProperty(root, 'localStorage', { configurable: true, enumerable: true, get: function () { return mine; } }); } catch (e) { /* checked below */ }
    works = root.localStorage === mine;
    if (!works) id = MAIN; // a browser that won't allow it: everybody shares the first profile, as before
  }

  var read = function (who, k, d) { return json(pre(who) + k, d); };
  function info(who) {
    var p = read(who, 'arcade:profile', {}) || {}, saves = keysOf(who).filter(function (k) { if (!/^arcade:save:[a-z0-9]{1,12}$/.test(k)) return false; var s = read(who, k, null); return !!(s && s.payload); }).length;
    return { id: who, name: p.name || '', pet: p.pet || 'dog', saves: saves, on: who === id };
  }
  root.ArcadeProfiles = {
    id: id, max: MAX, works: works,
    list: function () { return [MAIN].concat(others()).map(info); },
    // a new, empty profile; returns its id (null when there are enough, or no room to save)
    add: function (name, pet) {
      var l = others(), n; if (l.length + 1 >= MAX) return null;
      do { n = Math.random().toString(36).slice(2, 8); } while (n.length < 6 || known(n));
      try { real.setItem(pre(n) + 'arcade:profile', JSON.stringify({ name: String(name || '').trim().slice(0, 14), pet: pet || 'dog' })); real.setItem(pre(n) + 'arcade:profileAt', JSON.stringify(Date.now())); real.setItem(LIST, JSON.stringify(l.concat([n]))); } catch (e) { return null; }
      return n;
    },
    // the profile the next page uses; the caller reloads the page
    use: function (who) { if (!known(who)) return false; try { real.setItem(WHO, who); root.sessionStorage.clear(); } catch (e) { return false; } return true; },
    // delete a profile and everything it saved on this device (never the first one, nor the one in use)
    remove: function (who) {
      if (who === MAIN || who === id || !known(who)) return false; var p = pre(who), l = [], i, k;
      for (i = 0; i < real.length; i++) { k = real.key(i); if (k && k.slice(0, p.length) === p) l.push(k); }
      l.forEach(function (x) { real.removeItem(x); }); real.setItem(LIST, JSON.stringify(others().filter(function (x) { return x !== who; }))); return true;
    },
    // which profile on this device sits in an online room (a "your turn" alert may be for somebody else)
    holderOf: function (prefix, code) {
      var has = function (w) { return (read(w, 'arcade:rooms:' + prefix, []) || []).some(function (r) { return r && r.code === code && !r.gone; }); };
      return has(id) ? id : [MAIN].concat(others()).filter(has)[0] || null;
    },
    // two profiles on one account would mix their saves
    usesEmail: function (email) { var e = String(email || '').trim().toLowerCase(); return [MAIN].concat(others()).filter(function (w) { var s = w !== id && read(w, 'arcade:auth', null); return !!(s && s.email && s.email.toLowerCase() === e); }).map(info)[0] || null; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
