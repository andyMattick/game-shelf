// The Atlas: a page for every city and the topic pages (src/data/encyclopedia.ts), and the search over them. Plain
// TypeScript (no React), so tests/facts.js can check that a witness's name chip never lands on the answer city's page.
import { TC } from '../ui/engine';
import { FIELD_ENCYCLOPEDIA } from './encyclopedia';

export type AtlasEntry = { kind: 'city' | 'topic'; id: string; title: string; sub: string; body: string; tags: string[]; text: string; flag?: string };

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const TOPIC: Record<string, AtlasEntry> = {};
export const ATLAS: AtlasEntry[] = (() => {
  // a city page lists its landmarks; its clues' topics have their own pages
  const cities: AtlasEntry[] = TC.CITIES.map(c => ({
    kind: 'city' as const, id: c.id, title: c.name, sub: `${c.country}, ${c.continent}. ${c.historicalEraName}`, body: c.shortDescription, tags: c.landmarks, flag: c.flag,
    text: norm([c.name, ...(c.altNames || []), c.country, c.continent, c.historicalEraName, c.shortDescription, c.climateNote, ...c.landmarks].join(' '))
  }));
  const topics: AtlasEntry[] = FIELD_ENCYCLOPEDIA.map(e => (TOPIC[e.id] = {
    kind: 'topic' as const, id: e.id, title: e.title, sub: [e.category, e.dateOrEra].filter(Boolean).join(', '), body: e.summary, tags: [],
    text: norm([e.title, e.category, e.dateOrEra, e.summary].join(' '))
  }));
  return [...cities, ...topics];
})();

export const topicById = (id: string): AtlasEntry | undefined => TOPIC[id];

/** what the Atlas shows for a search. A topic's exact title (what a name chip sends) opens that topic page alone, so a
 *  chip teaches the topic and never shows the answer city's page. Anything else searches every page. */
export function atlasSearch(q: string): AtlasEntry[] {
  const n = norm(q).trim();
  if (!n) return [];
  const exact = ATLAS.find(e => e.kind === 'topic' && norm(e.title) === n);
  if (exact) return [exact];
  const words = n.split(/[^a-z0-9']+/).filter(w => w.length > 2 && !['the', 'and', 'for', 'with', 'from'].includes(w));
  if (!words.length) return [];
  return ATLAS.map(e => ({ e, n: words.filter(w => e.text.includes(w)).length }))
    .filter(x => x.n >= Math.max(1, Math.ceil(words.length * 0.6)))
    .sort((a, b) => b.n - a.n || (a.e.kind === 'city' ? -1 : 1))
    .slice(0, 8).map(x => x.e);
}
