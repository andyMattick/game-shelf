/* CryoNation (next), step 3 on screen: finds (share, sell to Dusk, bury), survivors (bring home, talk, fight, leave),
 * the Suspicion meter, the Reckoning and the four endings. Adds itself to the screen through U.ext (ui.js). */
(function (G) {
  'use strict';
  const U = G.__cx, CX = G.CX, X = G.CX_DATA, Snd = G.CNSound;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const me = () => U.st.player, fn = CX.fname;
  const col = f => (X.factions[f] && X.factions[f].color) || '#cfdde3';
  const tag = site => /^hole\d/.test(site) ? 'hole' : site;
  Object.assign(U.GUIDE_STEP, { find: 'find', meet: 'meet' });
  const opt = (a, t, line, eff) => `<button class="btn opt" data-a='${esc(JSON.stringify(a))}'><span class="t">${t}</span>${line ? `<span class="c">${line}</span>` : ''}${eff ? `<span class="c">${eff}</span>` : ''}</button>`;
  const gainText = g => Object.keys(g).map(k => `${g[k]} ${X.resources[k].name.toLowerCase()}`).join(' and ');
  function recRow(st, f) {
    const r = CX.record(st, f);
    return `<tr><td style="color:${col(f)};font-weight:700">${esc(fn(f))}</td><td>${r.obey}</td><td>${r.change}</td><td>${r.defy}</td><td>${r.shared}</td><td>${r.sold}</td><td>${r.buried}</td></tr>`;
  }
  function recTable(st) {
    return `<table class="small" style="width:100%;border-collapse:collapse;text-align:center"><tr class="muted"><td></td><td>obeyed</td><td>changed</td><td>defied</td><td>shared</td><td>sold</td><td>buried</td></tr>${CX.FACS.map(f => recRow(st, f)).join('')}</table>`;
  }
  U.ext.push({
    start() { U.susTold = false; },
    now(st) {
      if (st.over) return '';
      if (st.reckoned) return ` <span class="who" style="background:#f2c46b">${esc(X.endings[st.ending].name)}</span>`;
      const s = st.sus || 0, max = X.suspicion.max, k = s / max;
      return ` <span class="who" style="background:${k < 0.5 ? '#cfdde3' : k < 0.8 ? '#f6dc96' : '#ef8a6a'}" title="Suspicion">Suspicion ${s}/${max}</span>`;
    },
    waiting(st, s) {
      if (s.k === 'find') return `${fn(s.who)}${s.czar && st.czars[s.czar] === s.who ? `, the ${CX.czdef(s.czar).name},` : ''} is looking at what the crew found.`;
      if (s.k === 'meet') return `${fn(s.who)}'s crew has met people out there, and is deciding what to do.`;
      return null;
    },
    decision(st, s) {
      if (s.k === 'find') {
        const F = CX.findDef(s.find), clue = CX.clueOf(s), dusk = me() === 'dusk';
        return `<div class="bcard good"><p class="small muted" style="margin:0">${esc(CX.mname(st, s.mission))}: the crew reports to you first</p><h3>${esc(F.name)}${s.again ? ' (another)' : ''}</h3><p>${esc(F.text)}</p><p class="small muted">Worth ${esc(gainText(F.gain))}.</p></div>
          ${opt({ type: 'find', choice: 'share' }, 'Share it with the colony', `Everyone sees it. You keep ${esc(gainText(F.gain))}.`, `Suspicion +${clue}.`)}
          ${opt({ type: 'find', choice: 'sell' }, dusk ? 'Keep it quiet' : 'Sell it to Dusk', dusk ? `Dusk keeps it: ${esc(gainText(F.gain))} and +1 Relics.` : `Dusk takes it. You gain ${X.findSell} on your own track.`, 'People talk: Suspicion +1.')}
          ${opt({ type: 'find', choice: 'bury' }, 'Bury it', 'Nobody else will know. It is lost.', `+${X.findBury} AI Favor. The AI seems pleased.`)}`;
      }
      if (s.k === 'meet') {
        const S = X.survivors[s.sv], o = CX.fightOdds(st, me(), st.missions[s.mission], s.sv), pc = Math.round(o.p * 100);
        return `<div class="bcard ai"><p class="small muted" style="margin:0">${esc(CX.mname(st, s.mission))}: your crew met them first</p><h3>${esc(S.name)}</h3><p>${esc(S.text)}</p></div>
          ${opt({ type: 'meet', choice: 'home' }, 'Bring them home', `${S.n === 1 ? 'They join' : S.n + ' of them join'} your faction. They remember the last colony.`, 'Suspicion +1 each round they live among you, unless quarantined.')}
          ${opt({ type: 'meet', choice: 'talk' }, 'Talk and trade', '1 food from your stash for an old relic (+1 Relics, +1 Planet). They tell you what they know.', `Suspicion +${S.clue}.`)}
          ${opt({ type: 'meet', choice: 'fight' }, 'Fight them', `Your chance: ${pc}% (your crew here, soldiers count double). Win: 2 metal, 1 relic, +1 AI Favor, −1 Planet.`, 'Lose: one of your crew is hurt.')}
          ${opt({ type: 'meet', choice: 'leave' }, 'Leave them be', 'Walk away. They stay out there.', '')}`;
      }
      return null;
    },
    fx(st, e) {
      if (e.fx === 'find') U.addFx('gold', tag(e.site), 2.2);
      if (e.fx === 'shared' && e.who !== me()) { const F = CX.findDef(e.find); U.addBeat({ card: true, cls: 'good', kicker: `${fn(e.who)} shares a find`, title: F.name, body: F.text, site: 'colony', start() { Snd.play('angel'); } }); }
      if (e.fx === 'meet') U.addFx('gold', tag(e.site), 2.6);
      if (e.fx === 'fight') { U.addFx('red', tag(e.site), 2.4); Snd.play('schism'); }
      if (e.fx === 'expose' && e.who !== me()) { const o = st.orderLog[e.oid]; U.addBeat({ card: true, cls: 'ai', kicker: `${fn(e.who)} breaks the silence`, title: 'What the AI ordered', html: `<p>“${esc(CX.orderText(st, o, CX.orderTpl(o.t).text))}”</p><p class="small muted">The ${esc(CX.czdef(o.czar).name)} was told this in private, and refused. Suspicion rises.</p>`, site: 'colony' }); }
      if (e.fx === 'sus' && e.to > e.from && !U.susTold) { U.susTold = true; U.addBeat({ card: true, cls: 'ai', kicker: `Suspicion ${e.to}/${X.suspicion.max}`, title: 'Something is wrong', body: X.guide.suspicion, site: 'colony' }); }
      if (e.fx === 'reckoning') {
        const moved = e.moved.filter(m => m.from === me() || m.to === me());
        U.addBeat({ card: true, cls: 'bad', kicker: `Suspicion is full: round ${e.round}`, title: 'The Reckoning', html: `<p>The colony stops and asks what the AI has been doing. Every order is read out, and every loyalty comes out.</p>${recTable(st)}${e.moved.length ? `<p class="small">${e.moved.length} colonist${e.moved.length > 1 ? 's' : ''} walk over to the faction they always served${moved.length ? `, ${moved.filter(m => m.from === me()).length} of them yours, ${moved.filter(m => m.to === me()).length} coming to you` : ''}.</p>` : ''}`, site: 'colony', start() { U.flash = 1; Snd.play('over'); } });
        const E = X.endings[e.ending];
        U.addBeat({ card: true, cls: 'good', kicker: 'How this ends', title: E.name, body: E.text, site: 'colony' });
      }
    },
    faction(st, f) {
      if (!st.rec) return '';
      const r = CX.record(st, f);
      return `<p class="small">${f === me() || st.reckoned ? `Finds: shared ${r.shared}, sold ${r.sold}, buried ${r.buried}. Survivors: brought home ${r.home}, talked ${r.talked}, fought ${r.fought}.` : `Finds shared: ${r.shared}.`} Suspicion raised: ${Math.round((st.susBy[f] || 0) * 10) / 10}.</p>`;
    },
    endHead(st) {
      if (!st.ending) return null;
      const E = X.endings[st.ending];
      if (st.ending === 'ruin') return { head: st.winner === me() ? 'The Next Ruin: Zenith alone is remembered' : st.winner ? 'The Next Ruin: only Zenith wins' : 'The Next Ruin: nobody wins', why: E.text + (st.winner ? ' Zenith stayed loyal to the AI to the end, and wins.' : ' Zenith did not stay loyal either, so nobody wins.') };
      const w = st.winner;
      return { head: `${E.name}: ${w === me() ? 'your faction leads' : esc(X.factions[w].name) + ' leads'}`, why: `The Reckoning came in round ${st.reckoned}. ${E.text}` };
    },
    endExtra(st) {
      if (!st.rec) return '';
      return `<p class="small" style="margin-bottom:2px"><b>The record</b></p>${recTable(st)}`;
    }
  });
})(window);
