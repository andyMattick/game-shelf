// The Witnesses tab: the city you are in, the hideout raid when you find it, and three witnesses to question.
import React, { useState } from 'react';
import { TC } from '../ui/engine';
import type { State, SiteType } from '../ui/engine';
import { Skyline } from '../art/Skyline';
import { clueText, clueHints, clueTopics, HINT_LABEL, HINT_MORE, fmtHours, traitPhrase, raidChecklist, CATEGORY_LABEL } from '../ui/text';
import { Landmark, Anchor, Store, Compass, Search, Lightbulb, CheckCircle2, Lock, ShieldAlert, Siren, BookOpen, XCircle, UserSearch } from '../ui/icons';

const ICON: Record<SiteType, React.FC<{ className?: string }>> = { museum: Landmark, harbor: Anchor, market: Store, archive: Compass };

export const InvestigationHub: React.FC<{
  st: State; me: number; myTurn: boolean;
  onInterview: (site: number) => void; onHint: (clue: string, tier: number) => void; onRaid: () => void; onAtlas: (q: string) => void; onWarrantTab: () => void; justAsked: number | null;
}> = ({ st, me, myTurn, onInterview, onHint, onRaid, onAtlas, onWarrantTab, justAsked }) => {
  const p = st.players[me], leg = st.legs[p.at], c = TC.cityById(p.city);
  const final = TC.isFinal(st, p);
  const [hints, setHints] = useState<Record<number, boolean>>({}); // per witness: are its paid hints shown
  const cost = TC.hintCost(p), price = `costs ${fmtHours(cost)}`;
  const hour = (TC.START_HOUR + st.total - p.hours) % 24;
  const list = raidChecklist(st, me);
  const asked = p.visits.length;
  return (
    <div className="space-y-3">
      {final && (
        <section className="rounded-2xl border-2 border-wax-500 bg-gradient-to-br from-wax-900 to-ink-900 p-3 sm:p-4 space-y-3" data-tour="raid">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-wax-500/20 text-wax-300 border border-wax-500/40"><Siren className="w-7 h-7" /></div>
            <div>
              <h2 className="font-display text-2xl text-paper-50 leading-tight">The thief is hiding in {c.name}!</h2>
              <p className="text-ink-200 text-[15px]">The stolen <b className="text-brass-300">{TC.artifactById(st.artifact)?.name.replace(/^The /, '')}</b> is here. With a warrant for the right suspect, a raid ends the case.</p>
            </div>
          </div>
          <ul className="space-y-1" aria-label="Before you raid">
            {list.map(i => (
              <li key={i.key} className={`flex items-center gap-2 text-[15px] ${i.ok ? 'text-moss-300' : 'text-paper-200'}`}>
                {i.ok ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <XCircle className="w-5 h-5 shrink-0 text-wax-300" />}{i.text}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {!p.warrant && <button type="button" className="btn btn-brass flex-1" onClick={onWarrantTab}><UserSearch className="w-5 h-5" />Make out a warrant</button>}
            <button type="button" className={`btn ${p.warrant ? 'btn-wax' : 'btn-ghost'} flex-1`} onClick={onRaid} disabled={!myTurn}>
              <ShieldAlert className="w-5 h-5" />{p.warrant ? 'Raid the hideout!' : 'Raid without a warrant'}
            </button>
          </div>
          {!p.warrant && <p className="text-sm text-paper-300">Without a warrant the police cannot hold the thief, and the thief slips away.</p>}
        </section>
      )}
      <section className="rounded-2xl overflow-hidden border border-ink-700 bg-ink-850">
        <div className="relative h-28 sm:h-32">
          <Skyline city={p.city} hour={hour} className="absolute inset-0 w-full h-full" />
          <span className="absolute top-2 left-2 chip bg-ink-950/75 text-brass-300 border border-brass-600/50 text-[13px] max-w-[70%] truncate">{c.historicalEraName}</span>
          <div className="absolute inset-x-0 bottom-0 px-3 pb-2 pt-8 bg-gradient-to-t from-ink-950/90 to-transparent">
            <h1 className="font-display text-2xl sm:text-3xl text-paper-50 leading-none drop-shadow">{c.flag} {c.name}</h1>
            <p className="text-sm text-ink-200 drop-shadow">{c.country}, {c.continent}</p>
          </div>
        </div>
        <div className="px-3 py-2.5 space-y-2">
          <p className="text-ink-200 text-[15px] leading-snug">{c.shortDescription}</p>
          <div className="flex flex-wrap gap-1.5">
            {c.landmarks.map(l => <span key={l} className="chip bg-ink-800 text-ink-200 border border-ink-700 font-medium">{l}</span>)}
          </div>
        </div>
      </section>


      <div className="flex items-center justify-between gap-2 px-1" data-tour="witnesses">
        <h2 className="font-display text-xl text-paper-100">Witnesses</h2>
        <span className={`chip ${asked >= 2 ? 'bg-brass-500/15 text-brass-300 border border-brass-600/50' : 'bg-moss-500/15 text-moss-300 border border-moss-500/40'}`}>
          {asked} of 2 questioned
        </span>
      </div>
      <p className="px-1 -mt-1 text-sm text-ink-300">{asked >= 2 ? (final ? 'You have questioned two witnesses here.' : 'You have questioned two witnesses here. Pick your flight next.') : 'You can question 2 of the 3 here. Each takes 2 hours.'}</p>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-1 land:grid-cols-1 gap-3">
        {leg.sites.map((site, i) => {
          const Icon = ICON[site.type] || Landmark;
          const visited = p.visits.includes(i);
          const locked = !visited && asked >= 2;
          const note = p.notes.find(n => n.leg === p.at && n.site === i);
          const kws = note ? clueTopics(note.clue) : [];
          const tiers = note ? clueHints(note.clue) : [];
          // the steps paid for (in order); only those are shown, and showing them again is free
          let paid = 0; while (note && paid < tiers.length && TC.hintPaid(p, note.clue, paid)) paid++;
          const shown = hints[i] ? paid : 0;
          const buy = (tier: number) => { onHint(note!.clue, tier); setHints(h => ({ ...h, [i]: true })); };
          const cat = note && !note.clue.startsWith('final:') ? TC.clueById(note.clue)?.category : null;
          return (
            <article key={i} data-site={i} className={`rounded-2xl border overflow-hidden flex flex-col ${visited ? 'border-brass-600/60 bg-ink-850' : locked ? 'border-ink-700 bg-ink-900 opacity-70' : 'border-ink-600 bg-ink-850'} ${justAsked === i ? 'animate-pop' : ''}`}>
              <header className="flex items-center gap-3 p-3">
                <div className="p-2.5 rounded-xl bg-ink-800 border border-ink-700 text-brass-300"><Icon className="w-5 h-5" /></div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-paper-50 leading-tight">{TC.siteName(site.type, p.city)}</h3>
                  <p className="text-sm text-ink-300 leading-tight">{site.role}: {site.witness}</p>
                </div>
              </header>
              {note ? (
                <div className="px-3 pb-3 space-y-2">
                  <div className="paper rounded-xl p-3 space-y-2" style={{ boxShadow: 'none' }}>
                    {cat && <span className="label">{CATEGORY_LABEL[cat] || cat}</span>}
                    <p className="font-type text-[15px] leading-relaxed text-paper-900">“{clueText(note.clue, note.city)}”</p>
                    {!note.clue.startsWith('final:') && (
                      <div className="flex flex-wrap gap-1.5 pt-1" data-tour="atlas">
                        <button type="button" className="btn btn-paper text-sm py-1 px-3 min-h-[44px]" data-hint-toggle disabled={!paid && !myTurn} onClick={() => (shown ? setHints(h => ({ ...h, [i]: false })) : paid ? setHints(h => ({ ...h, [i]: true })) : buy(0))} aria-expanded={shown > 0}>
                          <Lightbulb className="w-4 h-4 text-brass-600" />{shown ? 'Hide hints' : paid ? 'Show hints' : `Hint (${price})`}
                        </button>
                        {kws.slice(0, 2).map(k => (
                          <button type="button" key={k} className="btn btn-paper text-sm py-1 px-3 min-h-[44px] max-w-full min-w-0" onClick={() => onAtlas(k)} title={`Look up “${k}” in the Atlas`}>
                            <BookOpen className="w-4 h-4 text-sea-700 shrink-0" /><span className="truncate">{k}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {shown > 0 && (
                      <div className="border-t border-paper-300 pt-2 space-y-1.5" data-hints={shown}>
                        {tiers.slice(0, shown).map((h, j) => (
                          <p key={j} className="text-[15px] text-paper-900 leading-snug animate-pop">
                            <b className="text-brass-800">{tiers.length > 1 ? `Hint ${j + 1}, ${HINT_LABEL[j] || 'more'}:` : 'Hint:'}</b> {h}
                          </p>
                        ))}
                        {shown < tiers.length ? (
                          <button type="button" className="btn btn-paper text-sm py-1 px-3 min-h-[44px]" data-hint-more disabled={!myTurn} onClick={() => buy(shown)}>
                            <Lightbulb className="w-4 h-4 text-brass-600" />More: {HINT_MORE[shown] || 'next hint'} ({price})
                          </button>
                        ) : tiers.length > 1 && <p className="text-sm text-paper-700">That is every hint. Now match it to one of your flights on the map or in the Fly tab.</p>}
                      </div>
                    )}
                  </div>
                  {note.trait && note.value && (
                    <div className="rounded-xl border border-sea-500/50 bg-sea-700/20 p-2.5 text-[15px] text-sea-300">
                      <b className="text-paper-50">About the thief:</b> {traitPhrase(note.trait, note.value)}
                      <button type="button" className="block mt-1 text-brass-300 underline underline-offset-2 text-sm min-h-[44px]" onClick={onWarrantTab}>Use it in the Warrant tab</button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="px-3 pb-3 mt-auto">
                  <p className="text-sm text-ink-300 mb-2">{locked ? 'You have already questioned two witnesses in this city.' : `${site.witness} saw something. Ask what.`}</p>
                  <button type="button" disabled={locked || !myTurn} onClick={() => onInterview(i)} className={`btn w-full ${locked ? 'btn-ghost' : 'btn-brass'}`}>
                    {locked ? <><Lock className="w-4 h-4" />Two already questioned</> : <><Search className="w-4 h-4" />Question (2 hours)</>}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};
