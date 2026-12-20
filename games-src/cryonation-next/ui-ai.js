/* CryoNation (next), step 2 on screen: the AI's private orders to your Czars (obey, change, defy), what each was
 * really for once it plays out, how the AI feels about your faction, and colonists' quirks and loyalties as they
 * show. Adds itself to the screen through U.ext (ui.js). */
(function (G) {
  'use strict';
  const U = G.__cx, CX = G.CX, X = G.CX_DATA, Snd = G.CNSound;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const me = () => U.st.player, fn = CX.fname;
  const MOOD = ['#9bd498', '#f6dc96', '#ef8a6a'];
  U.ext.push({
    now(st) {
      if (st.over || !st.esc || (CX.aiGone && CX.aiGone(st))) return '';
      const e = CX.esc(st, me());
      return ` <span class="who" style="background:${MOOD[e]};margin-left:auto">AI: ${X.escalation[e].name}</span>`;
    },
    waiting(st, s) {
      if (s.k !== 'order') return null;
      const z = CX.czdef(st.orderLog[s.oid].czar);
      return `${fn(s.who)}, the ${z.name}, is reading a private message from the AI.`;
    },
    decision(st, s) {
      if (s.k !== 'order') return null;
      const o = st.orderLog[s.oid], T = CX.orderTpl(o.t), z = CX.czdef(o.czar), e = CX.esc(st, me());
      const heard = c => T.public[c] ? `The colony hears: “${esc(CX.orderText(st, o, T.public[c]))}”` : 'The colony hears nothing.';
      const defyEff = e === 2 ? 'You lose 1 AI Favor. The AI is already punishing you.' : `You lose 1 AI Favor and the AI turns ${e === 0 ? 'quiet: no supplies, no warnings, your pods open at half speed' : 'hostile: it starts punishing your faction'}.`;
      const opt = (c, title, line, eff) => `<button class="btn opt" data-a='${esc(JSON.stringify({ type: 'order', choice: c }))}'><span class="t">${title}</span><span class="c">${esc(line)}</span><span class="c">${esc(eff)}</span></button>`;
      return `<div class="bcard ai"><p class="small muted" style="margin:0">A private order to you, the ${esc(z.name)}</p><h3>“${esc(CX.orderText(st, o, T.text))}”</h3>
        <p class="small muted">Only your faction sees this. The AI is <b>${X.escalation[e].name.toLowerCase()}</b> with you: ${esc(X.escalation[e].text)}</p></div>
        ${opt('obey', 'Obey', heard('obey'), e ? 'The AI eases off your faction a step.' : 'The AI keeps helping you.')}
        ${opt('change', 'Change it', CX.orderText(st, o, T.change) + ' ' + heard('change'), 'The AI notes it. Nothing changes between you.')}
        ${opt('defy', 'Defy', CX.orderText(st, o, T.defy) + ' Nobody else will know.', defyEff)}
        ${st.sus != null || CX.hooks.suspicion ? (st.reckoned ? '' : opt('expose', 'Expose it', 'Refuse, and tell the colony what the AI asked of you. Suspicion +' + (X.exposeSus || 1) + '.', 'As defying: ' + defyEff.charAt(0).toLowerCase() + defyEff.slice(1))) : ''}`;
    },
    fx(st, e) {
      if (e.fx === 'purpose' && e.who === me()) {
        const o = st.orderLog[e.oid], T = CX.orderTpl(o.t);
        U.addBeat({ card: true, cls: 'ai', kicker: 'What the AI wanted', title: `To ${X.purposes[T.purpose]}`, html: `<p class="small muted">You were told: “${esc(e.told)}” You ${o.choice === 'obey' ? 'obeyed' : 'carried out a softer version'}.</p><p>${esc(e.reveal)}</p>`, site: 'colony', start() { Snd.play('angel'); } });
      }
      if (e.fx === 'esc' && e.fac === me()) U.addBeat({ card: true, cls: e.to > e.from ? 'bad' : 'good', kicker: 'The AI', title: X.escalation[e.to].name, body: X.escalation[e.to].text, site: 'colony' });
      if (e.fx === 'turncoat') { Snd.play('schism'); U.addFx('red', 'colony', 1.6); }
    },
    faction(st, f) {
      if (f !== me() || !st.orderLog) return '';
      const mine = Object.values(st.orderLog).filter(o => o.who === f && o.choice);
      const n = c => mine.filter(o => o.choice === c).length;
      return `<p class="small">The AI is <b>${X.escalation[CX.esc(st, f)].name.toLowerCase()}</b> with you. Its orders to you so far: obeyed ${n('obey')}, changed ${n('change')}, defied ${n('defy') + n('expose')}. <span class="muted">${esc(X.leans[f])}</span></p>`;
    }
  });
})(window);
