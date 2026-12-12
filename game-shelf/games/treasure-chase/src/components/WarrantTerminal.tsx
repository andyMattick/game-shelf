// The Warrant tab: match what witnesses said about the thief against the suspect files, then make out the warrant.
import React, { useMemo, useState } from 'react';
import { TC } from '../ui/engine';
import type { State, TraitKey } from '../ui/engine';
import { Portrait } from '../art/Portrait';
import { traitPhrase, traitValueLabel } from '../ui/text';
import { Stamp, RotateCcw, CheckCircle2, Users, AlertTriangle, FileCheck, Sparkles } from '../ui/icons';
import { sounds } from '../services/soundEffects';

export const WarrantTerminal: React.FC<{ st: State; me: number; onWarrant: (id: string | null) => void }> = ({ st, me, onWarrant }) => {
  const p = st.players[me];
  const known = TC.knownTraits(p);
  const [crit, setCrit] = useState<Partial<Record<TraitKey, string>>>(() => ({ ...known }));
  const matches = TC.matchSuspects(crit);
  const active = TC.suspectById(p.warrant);
  const values = useMemo(() => Object.fromEntries(TC.TRAITS.map(k => [k, [...new Set(TC.SUSPECTS.map(s => String((s as any)[k])))].sort()])), []);
  const learned = TC.TRAITS.filter(k => known[k]);
  const allUsed = learned.every(k => crit[k] === known[k]);
  const issue = (id: string) => { sounds.play('stamp'); onWarrant(id); };
  return (
    <div className="space-y-3">
      {active && (
        <section className="paper rounded-2xl p-3 flex items-center gap-3 relative overflow-hidden" aria-live="polite">
          <Portrait s={active} size={72} />
          <div className="min-w-0 flex-1">
            <span className="label">Warrant made out for</span>
            <h2 className="font-display text-2xl leading-tight">{active.name}</h2>
            <p className="text-sm text-paper-700">“{active.alias}”</p>
            <button type="button" className="btn btn-paper text-sm mt-1 min-h-[44px]" onClick={() => onWarrant(null)}>Tear it up</button>
          </div>
          <span className="stamp text-wax-500 absolute right-3 top-3 animate-stamp bg-paper-100/70">Warrant</span>
        </section>
      )}

      <section className="panel rounded-2xl p-3 space-y-2" data-tour="traits">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl text-paper-50">What witnesses said</h2>
          {learned.length > 0 && !allUsed && <button type="button" className="btn btn-brass text-sm min-h-[44px]" onClick={() => setCrit(c => ({ ...c, ...known }))}><Sparkles className="w-4 h-4" />Use my clues</button>}
        </div>
        {learned.length ? (
          <ul className="space-y-1">{learned.map(k => <li key={k} className="text-[15px] text-ink-200 flex gap-2"><CheckCircle2 className="w-4 h-4 mt-1 shrink-0 text-moss-400" />{traitPhrase(k, known[k]!)}</li>)}</ul>
        ) : <p className="text-[15px] text-ink-300">Nothing yet. Some witnesses describe the thief: their words will show here.</p>}
      </section>

      <section className="panel rounded-2xl p-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl text-paper-50">Suspect finder</h2>
          <button type="button" className="btn btn-ghost text-sm min-h-[44px]" onClick={() => setCrit({})}><RotateCcw className="w-4 h-4" />Clear</button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-2">
          {TC.TRAITS.map(k => (
            <label key={k} className="block">
              <span className="label">{TC.TRAIT_LABEL[k]}{known[k] ? ' (clue)' : ''}</span>
              <select value={crit[k] || ''} onChange={e => { sounds.play('click'); setCrit(c => ({ ...c, [k]: e.target.value || undefined })); }}
                className={`mt-0.5 w-full min-h-[44px] rounded-xl px-2 text-[15px] bg-ink-950 border ${crit[k] ? 'border-brass-500 text-paper-50' : 'border-ink-600 text-ink-300'}`}>
                <option value="">Any</option>
                {values[k].map(v => <option key={v} value={v}>{traitValueLabel(k, v)}</option>)}
              </select>
            </label>
          ))}
        </div>
        {matches.length === 1 ? (
          <div className="rounded-xl border border-moss-500/60 bg-moss-900/60 p-3 flex flex-col sm:flex-row sm:items-center gap-2">
            <p className="flex-1 text-[15px] text-moss-300"><CheckCircle2 className="w-5 h-5 inline -mt-1 mr-1" />Only <b className="text-paper-50">{matches[0].name}</b> fits.</p>
            {p.warrant !== matches[0].id && <button type="button" className="btn btn-moss" onClick={() => issue(matches[0].id)}><Stamp className="w-5 h-5" />Make out the warrant</button>}
            {p.warrant === matches[0].id && <span className="chip bg-moss-500 text-ink-950"><FileCheck className="w-4 h-4" />Warrant ready</span>}
          </div>
        ) : matches.length === 0 ? (
          <p className="rounded-xl border border-wax-500/60 bg-wax-900/60 p-3 text-[15px] text-wax-300"><AlertTriangle className="w-5 h-5 inline -mt-1 mr-1" />No suspect fits all of these. Clear one of the boxes.</p>
        ) : (
          <p className="rounded-xl border border-brass-600/50 bg-brass-800/30 p-3 text-[15px] text-brass-300"><Users className="w-5 h-5 inline -mt-1 mr-1" />{matches.length} suspects fit. Question more witnesses to narrow it down, or make out a warrant for your best guess.</p>
        )}
      </section>

      <h2 className="font-display text-xl text-paper-100 px-1">Suspect files <span className="text-ink-300 text-base font-sans">({matches.length} of {TC.SUSPECTS.length} fit)</span></h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-2 land:grid-cols-2 gap-2.5">
        {TC.SUSPECTS.map(s => {
          const fit = matches.some(m => m.id === s.id), mine = p.warrant === s.id;
          return (
            <article key={s.id} className={`rounded-2xl border p-2.5 flex flex-col gap-1.5 ${mine ? 'border-moss-400 bg-moss-900/50' : fit ? 'border-ink-600 bg-ink-850' : 'border-ink-800 bg-ink-900/60'}`}>
              <div className="flex items-start gap-2">
                <Portrait s={s} size={52} faded={!fit} />
                <div className="min-w-0">
                  <h3 className={`font-semibold leading-tight ${fit ? 'text-paper-50' : 'text-ink-400'}`}>{s.name}</h3>
                  <p className={`text-[13px] ${fit ? 'text-brass-300' : 'text-ink-400'}`}>“{s.alias}”</p>
                </div>
              </div>
              <dl className={`grid grid-cols-[auto_1fr] gap-x-2 text-[13px] leading-snug ${fit ? 'text-ink-200' : 'text-ink-400'}`}>
                {TC.TRAITS.map(k => <React.Fragment key={k}><dt className="text-ink-400">{TC.TRAIT_LABEL[k]}</dt><dd className={crit[k] && (s as any)[k] === crit[k] ? 'text-moss-300 font-semibold' : ''}>{traitValueLabel(k, (s as any)[k])}</dd></React.Fragment>)}
              </dl>
              {fit && !mine && <button type="button" className="btn btn-ghost text-sm mt-auto min-h-[44px]" onClick={() => issue(s.id)}>Warrant for {s.name.split(' ').slice(-1)[0]}</button>}
              {mine && <span className="chip bg-moss-500 text-ink-950 self-start"><FileCheck className="w-4 h-4" />Warrant</span>}
            </article>
          );
        })}
      </div>
    </div>
  );
};
