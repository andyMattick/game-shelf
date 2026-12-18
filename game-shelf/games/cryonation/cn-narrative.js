/* Narrative encounters (brief: last in the build order). One Doublewrit and one Sovereign meet the player in text,
 * with placeholder audio hooks. They say what they are without saying the word: the UI sets a Doublewrit's two
 * imprints in two different hands, and the Sovereign's ANGEL readings go blank. Triggered by the sim, never by a
 * script: an encounter opens when the first such colonist exists. */
(function (G) {
  'use strict';
  const CN = G.CN;
  const D = () => G.CN_DATA;
  const N = CN.narrative = {};
  const KINDS = ['doublewrit', 'sovereign'];

  N.tick = function (st) {
    if (!st.player) return;
    for (const kind of KINDS) {
      if (st.encounters[kind]) continue;
      if (kind === 'doublewrit' && st.t < 6) continue;
      const n = st.notables.find(x => x.alive && x.kind === kind && x.civ !== st.player) || st.notables.find(x => x.alive && x.kind === kind);
      if (!n) continue;
      st.encounters[kind] = { notable: n.id, state: 'pending', at: st.t };
      n.met = true;
      CN.feed(st, 'encounter', D().narrative[kind].title + '.', { encounter: kind, big: true, civ: n.civ });
      st.fxq.push({ fx: 'encounter', kind });
    }
  };
  N.pending = (st, kind) => !!(st.encounters[kind] && st.encounters[kind].state === 'pending');
  N.choice = (st, kind, id) => { const e = D().narrative[kind]; return e ? e.choices.find(c => c.id === id) || null : null; };
  N.notable = (st, kind) => { const e = st.encounters[kind]; return e ? st.notables.find(n => n.id === e.notable) : null; };
  N.fill = function (st, kind, text) {
    const n = N.notable(st, kind); if (!n) return text;
    const base = CN.doc(st, n.base), tgt = n.target ? CN.doc(st, n.target) : null;
    const vars = { name: n.name, civ: st.civs[n.home].name, baseName: base ? base.name : 'a creed', targetName: tgt ? tgt.name : 'another', creedA: base ? base.creed : '', creedB: tgt ? tgt.creed : '', rewriter: n.by && st.civs[n.by] ? st.civs[n.by].name : 'someone' };
    return text.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? vars[k] : m);
  };
  // the encounter as the UI shows it
  N.script = function (st, kind) {
    const e = D().narrative[kind], n = N.notable(st, kind);
    if (!e || !n) return null;
    return {
      kind, title: e.title, intro: N.fill(st, kind, e.intro), name: n.name,
      lines: e.lines.map(l => ({ who: l.who, text: N.fill(st, kind, l.text), audio: l.audio, style: l.style || null })),
      choices: e.choices.map(c => ({ id: c.id, text: N.fill(st, kind, c.text), cost: c.cost, ok: CN.can(st, { type: 'encounter', kind, choice: c.id }).ok }))
    };
  };
  N.choose = function (st, kind, id) {
    const ch = N.choice(st, kind, id), n = N.notable(st, kind), enc = st.encounters[kind];
    enc.state = 'done'; enc.choice = id; enc.doneAt = st.t;
    const fx = ch.fx || {};
    if (fx.survey) st.me.survey[n.home] = st.t + fx.survey;
    if (fx.volatile) { n.by = st.player; }
    if (fx.rel) CN.addRel(st, st.player, n.home, fx.rel);
    if (fx.angel) {
      n.alive = false;
      CN.angel.log(st, null, 'colonist_reported', { target: n.home, notable: n.id, outcome: 'removed; destination not disclosed', stance: 'ambiguous', playerAffected: true });
    }
    if (fx.midStrain) st.civs[st.player].strain = CN.r2(st.civs[st.player].strain + fx.midStrain);
    if (fx.reveal) st.me.creedHeard = st.t;
    if (fx.refused) { const c = ch.cost.credit || 0; st.civs[st.player].stock.credit = CN.r2(st.civs[st.player].stock.credit + c); }
    CN.feed(st, 'encounter', N.fill(st, kind, ch.after), { encounter: kind, civ: n.civ });
  };
})(globalThis);
