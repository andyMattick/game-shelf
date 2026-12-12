// Words on screen: clue text, the thief's traits, the 💡 advice line and the checklists for blocked actions.
// Plain words for a family audience (the shelf's design guide): short sentences, never negative about the player.
import { TC } from './engine';
import { topicById } from '../data/atlas';
import type { State, TraitKey, Player, Note } from './engine';

/** "the Rosetta Stone" / "the Great Bell...": a treasure's name after "the", without "the The" */
export const theName = (name: string, cap = false) => { const n = name.replace(/^The /, ''); return (cap ? 'The ' : 'the ') + n; };
export const cityName = (id: string) => (id ? TC.cityById(id)?.name || id : '');
export const cityFlag = (id: string) => (id ? TC.cityById(id)?.flag || '' : '');
export const cityCountry = (id: string) => (id ? TC.cityById(id)?.country || '' : '');

/** a witness's words */
export function clueText(clue: string, cityId: string): string {
  if (clue.startsWith('final:')) {
    const c = TC.cityById(cityId), lm = c.landmarks[+clue.slice(6) % c.landmarks.length];
    return `Someone matching the thief was seen slipping into an old house near ${lm}. This is the hideout: the thief is here!`;
  }
  return TC.clueById(clue)?.text || '';
}
/** the teaching hints for a clue, broad to narrow (where in the world, the country, why it fits). None names the city:
 *  the player still makes the final match with the map and the flight list. */
export function clueHints(clue: string): string[] {
  if (clue.startsWith('final:')) return ['The thief is hiding in this city. Make out a warrant, then raid the hideout.'];
  return TC.clueById(clue)?.hints || [];
}
export const HINT_LABEL = ['Where to look', 'Narrower', 'Why it fits'];
/** what the More button opens next */
export const HINT_MORE = ['', 'the country', 'why it fits'];
/** the Atlas topic titles a clue's name chips open (never a city page) */
export function clueTopics(clue: string): string[] {
  return clue.startsWith('final:') ? [] : (TC.clueById(clue)?.topics || []).map(id => topicById(id)?.title || '').filter(Boolean);
}
export const CATEGORY_LABEL: Record<string, string> = {
  geography: 'Geography', battle: 'History: a battle', dynasty: 'History: rulers', architecture: 'Buildings',
  astronomy_coordinates: 'Stars and maps', numismatics_culture: 'Coins and culture'
};

/** what a witness said about the thief */
export function traitPhrase(key: TraitKey, value: string): string {
  switch (key) {
    case 'gender': return `The witness said the thief was a ${value === 'Female' ? 'woman' : 'man'}.`;
    case 'hair': return `Someone saw a flash of ${value.toLowerCase()} hair under the thief's hat.`;
    case 'vehicle': return `The thief bragged about escaping by ${/^[AEIOU]/i.test(value) ? 'an' : 'a'} ${value.toLowerCase()}.`;
    case 'hobby': return `A porter saw the thief's bags packed with gear for ${value.toLowerCase()}.`;
    case 'accessory': return `A shopkeeper noticed the thief's ${value.toLowerCase()}.`;
    case 'mark': return value === 'Lavender Scent' ? 'A clerk remembered a strong smell of lavender.' : `A clerk could not miss the thief's ${value.toLowerCase()}.`;
  }
}
export const traitValueLabel = (key: TraitKey, value: string) => (key === 'gender' ? (value === 'Female' ? 'Woman' : 'Man') : value);

export const fmtHours = (h: number) => `${h} ${h === 1 ? 'hour' : 'hours'}`;
/** how hints are priced, said once (help, tour, the 💡 line before your first hint) */
export const HINT_COST_RULE = 'Hints cost hours from the case clock: the first hint of the case costs 1 hour, the next 2, then 3, and so on. A hint you paid for is free to read again.';
/** "Hints used: 3 (6 hours)" */
export const hintsUsed = (p: Player) => `Hints used: ${(p.hints || []).length} (${fmtHours(p.hintHours || 0)})`;

/** the things that must be true before a raid works: a checklist with ✓ and ✗ */
export function raidChecklist(st: State, pid: number) {
  const p = st.players[pid], final = TC.isFinal(st, p);
  const cands = TC.matchSuspects(TC.knownTraits(p));
  return [
    { ok: final, key: 'here', text: final ? 'You are in the hideout city' : 'Find the hideout city first' },
    { ok: !!p.warrant, key: 'warrant', text: p.warrant ? `Warrant made out for ${TC.suspectById(p.warrant)?.name}` : 'Make out a warrant (Warrant tab)' },
    { ok: cands.length === 1, key: 'sure', text: cands.length === 1 ? 'Your clues point to one suspect' : `Your clues still fit ${cands.length} suspects (question more witnesses to be sure)` }
  ];
}
/** why an action can't be done right now (or null) */
export function whyNot(st: State, pid: number, a: Parameters<typeof TC.check>[2]): string | null { return TC.check(st, pid, a); }

export type Advice = { text: string; tab?: 'witnesses' | 'fly' | 'warrant' | 'notes'; tone?: 'go' | 'warn' | 'info' };
/** the 💡 line: the most useful next step for this detective, from what they can see */
export function advice(st: State, pid: number): Advice {
  const p: Player = st.players[pid];
  if (!p || st.over) return { text: 'The case is closed.' };
  if (p.status !== 'play') return { text: `${p.name} is out of the chase.` };
  if (pid !== st.turn) return { text: `It is ${st.players[st.turn].name}'s turn.` };
  const leg = st.legs[p.at], final = TC.isFinal(st, p);
  const cands = TC.matchSuspects(TC.knownTraits(p));
  if (final) {
    if (!p.warrant && cands.length === 1) return { text: `This is the hideout! Only ${cands[0].name} fits your clues: make out the warrant, then raid.`, tab: 'warrant', tone: 'go' };
    if (!p.warrant && p.visits.length < 2) return { text: 'This is the hideout! Question the witnesses here: they describe the thief. Then make out a warrant and raid.', tab: 'witnesses', tone: 'go' };
    if (!p.warrant) return { text: `This is the hideout! Your clues fit ${cands.length} suspects: pick the most likely one in the Warrant tab, then raid.`, tab: 'warrant', tone: 'warn' };
    return { text: 'You have a warrant. Raid the hideout now!', tab: 'witnesses', tone: 'go' };
  }
  if (cands.length === 1 && p.warrant !== cands[0].id) return { text: `Your clues point to ${cands[0].name}. Make out the warrant now (it is free).`, tab: 'warrant', tone: 'go' };
  const dest = p.notes.filter((n: Note) => n.leg === p.at && !n.clue.startsWith('final:'));
  if (p.visits.length === 0) return { text: 'Question a witness (2 hours). Each one gives a clue to the city the thief fled to.', tab: 'witnesses', tone: 'info' };
  if (p.visits.length === 1) return { text: 'Question one more witness for a second clue, or pick a flight if you are sure.', tab: 'witnesses', tone: 'info' };
  const open = leg.options.filter(c => !p.dead.includes(c));
  const back = Math.min(...open.map(c => TC.flightHours(p.city, c))) * TC.WRONG_FLIGHT_TRIPS;
  const firstHint = (p.hints || []).length ? '' : ' Stuck? A Hint costs 1 hour, and every hint after that costs an hour more.';
  return { text: `Read your ${dest.length} clues and pick the city they describe. A wrong city costs the trip there and back (${back}+ hours).${firstHint}`, tab: 'fly', tone: 'go' };
}

/** the "intent" line for a rival detective (what they will do on their next turn, from what everyone can see) */
export function intents(st: State, pid: number): string {
  const p = st.players[pid];
  if (p.status === 'won') return 'Made the arrest!';
  if (p.status !== 'play') return 'Out of the chase';
  if (TC.isFinal(st, p)) return `Next ${p.name} turn: raid the hideout in ${cityName(p.city)}`;
  if (p.visits.length < 2) return `Next ${p.name} turn: question a witness in ${cityName(p.city)}`;
  return `Next ${p.name} turn: fly out of ${cityName(p.city)}`;
}
