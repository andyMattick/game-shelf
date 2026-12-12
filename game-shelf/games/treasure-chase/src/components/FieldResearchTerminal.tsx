// The Notes tab: your case notebook (every clue, by city, and your flights) and the Atlas, the in-game reference
// book where you look up the names in a clue (no web search: nothing leaves the game).
import React, { useEffect, useMemo, useState } from 'react';
import { TC } from '../ui/engine';
import type { State } from '../ui/engine';
import { FIELD_ENCYCLOPEDIA } from '../data/encyclopedia';
import { clueText, traitPhrase, cityName } from '../ui/text';
import { BookOpen, Bookmark, Search, MapPin, Plane, X } from '../ui/icons';

type Entry = { kind: 'city' | 'topic'; id: string; title: string; sub: string; body: string; tags: string[]; text: string; flag?: string };
const ENTRIES: Entry[] = (() => {
  const cities: Entry[] = TC.CITIES.map(c => {
    const tags = [...new Set([...c.landmarks, ...c.clues.flatMap(k => k.searchKeywords)])];
    return { kind: 'city', id: c.id, title: c.name, sub: `${c.country}, ${c.continent}. ${c.historicalEraName}`, body: c.shortDescription, tags, flag: c.flag,
      text: [c.name, c.country, c.continent, c.historicalEraName, c.shortDescription, c.climateNote, ...tags].join(' ').toLowerCase() };
  });
  const topics: Entry[] = FIELD_ENCYCLOPEDIA.map((e, i) => ({ kind: 'topic', id: 't' + i, title: e.title, sub: `${e.category}, ${e.dateOrEra}`, body: e.summary, tags: e.tags,
    text: [e.title, e.summary, e.dateOrEra, ...e.tags].join(' ').toLowerCase() }));
  return [...cities, ...topics];
})();
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function atlasSearch(q: string): Entry[] {
  const words = norm(q).split(/[^a-z0-9']+/).filter(w => w.length > 2 && !['the', 'and', 'for', 'with', 'from'].includes(w));
  if (!words.length) return [];
  return ENTRIES.map(e => { const t = norm(e.text); return { e, n: words.filter(w => t.includes(w)).length }; })
    .filter(x => x.n >= Math.max(1, Math.ceil(words.length * 0.6)))
    .sort((a, b) => b.n - a.n || (a.e.kind === 'city' ? -1 : 1))
    .slice(0, 8).map(x => x.e);
}

export const FieldResearchTerminal: React.FC<{ st: State; me: number; query: string; onQuery: (q: string) => void }> = ({ st, me, query, onQuery }) => {
  const p = st.players[me];
  const [mode, setMode] = useState<'notes' | 'atlas'>(query ? 'atlas' : 'notes');
  useEffect(() => { if (query) setMode('atlas'); }, [query]);
  const results = useMemo(() => atlasSearch(query), [query]);
  const byLeg = useMemo(() => {
    const m = new Map<number, typeof p.notes>();
    for (const n of p.notes) m.set(n.leg, [...(m.get(n.leg) || []), n]);
    return [...m.entries()].sort((a, b) => b[0] - a[0]);
  }, [p.notes.length]);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-ink-900 border border-ink-700" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'notes'} className={`btn ${mode === 'notes' ? 'btn-brass' : 'btn-ghost border-0'}`} onClick={() => setMode('notes')}><Bookmark className="w-4 h-4" />Notebook ({p.notes.length})</button>
        <button type="button" role="tab" aria-selected={mode === 'atlas'} className={`btn ${mode === 'atlas' ? 'btn-brass' : 'btn-ghost border-0'}`} onClick={() => setMode('atlas')}><BookOpen className="w-4 h-4" />Atlas</button>
      </div>

      {mode === 'notes' ? (
        <div className="space-y-3">
          {!p.notes.length && <p className="panel rounded-2xl p-4 text-[15px] text-ink-300">No clues yet. Every witness you question is written down here.</p>}
          {byLeg.map(([leg, notes]) => (
            <section key={leg} className="paper rounded-2xl p-3 space-y-2">
              <h3 className="font-display text-xl flex items-center gap-2"><MapPin className="w-5 h-5 text-wax-500" />Stop {leg + 1}: {cityName(notes[0].city)}</h3>
              {notes.map((n, i) => (
                <div key={i} className="border-l-4 border-paper-500 pl-2.5 space-y-1">
                  <p className="font-type text-[15px] leading-relaxed">“{clueText(n.clue, n.city)}”</p>
                  {n.trait && n.value && <p className="text-[15px] text-sea-700"><b>About the thief:</b> {traitPhrase(n.trait, n.value)}</p>}
                </div>
              ))}
            </section>
          ))}
          {p.flights.length > 0 && (
            <section className="panel rounded-2xl p-3">
              <h3 className="font-display text-xl text-paper-50 flex items-center gap-2"><Plane className="w-5 h-5 text-brass-300" />Flights</h3>
              <ul className="mt-1 space-y-1">{p.flights.map((f, i) => (
                <li key={i} className="flex items-center justify-between gap-2 text-[15px]">
                  <span className={f.ok ? 'text-ink-200' : 'text-wax-300'}>{cityName(f.from)} to {cityName(f.to)}{f.ok ? '' : ' (no trail, flew back)'}</span>
                  <span className="text-brass-300 font-semibold shrink-0">{f.h} h</span>
                </li>))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <label className="flex items-center gap-2 rounded-2xl bg-ink-950 border border-ink-600 px-3 min-h-[48px] focus-within:border-brass-400">
            <Search className="w-5 h-5 text-ink-300 shrink-0" />
            <input value={query} onChange={e => onQuery(e.target.value)} placeholder="Look up a place, ruler, battle, building..." aria-label="Search the Atlas"
              className="flex-1 min-h-[44px] bg-transparent outline-none text-[16px] text-paper-50 placeholder:text-ink-400 min-w-0" />
            {query && <button type="button" className="btn btn-ghost btn-icon border-0" onClick={() => onQuery('')} aria-label="Clear the search"><X className="w-4 h-4" /></button>}
          </label>
          {!query && <p className="text-[15px] text-ink-300 px-1">Type a name from a clue, or tap one of the names under a witness's words. The Atlas has a page for each of the {TC.CITIES.length} cities and some famous events.</p>}
          {query && !results.length && <p className="text-[15px] text-ink-300 px-1">Nothing found for “{query}”. Try one word, like a river or a ruler's name.</p>}
          {results.map(e => (
            <article key={e.id} className={`${e.kind === 'city' ? 'paper' : 'panel text-ink-200'} rounded-2xl p-3`}>
              <h3 className="font-display text-xl leading-tight">{e.flag ? e.flag + ' ' : ''}{e.title}</h3>
              <p className={`text-sm ${e.kind === 'city' ? 'text-paper-700' : 'text-ink-300'}`}>{e.sub}</p>
              <p className="text-[15px] mt-1">{e.body}</p>
              {e.kind === 'city' && <div className="mt-2"><span className="label">Known for</span>
                <div className="flex flex-wrap gap-1 mt-1">{e.tags.slice(0, 14).map(t => <span key={t} className={`chip text-[13px] ${norm(query).split(/\s+/).some(w => w.length > 2 && norm(t).includes(w)) ? 'bg-brass-400 text-paper-900' : 'bg-paper-200 text-paper-700'}`}>{t}</span>)}</div>
              </div>}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
