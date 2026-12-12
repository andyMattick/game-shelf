/* The Great Treasure Chase: the rules engine.
 *
 * Pure and deterministic, so the Game Shelf's checks, golden replays and a Unity port can run it (UNITY.md):
 *  - the state is plain JSON (objects, arrays, strings, finite numbers, booleans, null);
 *  - actions are plain JSON with a type field `t`;
 *  - all randomness comes from the seeded generator kept in the state (st.rng); newGame(seed) is the same every time;
 *  - no window, document, timers, Math.random or Date.now in here.
 * Built to engine.js (a plain script that sets the global `TreasureChase`) by build.sh.
 *
 * A case: a thief stole a treasure and ran along a trail of cities (4, 5 or 6 by difficulty). In each city you may
 * question 2 of 3 witnesses (2 hours each). Every witness gives a clue to the next city on the trail, and some describe
 * the thief. You fly to one of four cities (the hours depend on the distance); a wrong city costs the hours and you
 * stay put. At the last city (the hideout) you raid: with a warrant for the right suspect you win.
 * Hints (Andy, Dec 12, 2026): every hint step a detective opens costs case-clock hours, growing over the whole case:
 * the first costs 1 hour, the second 2, the third 3... (`hintCost`). Each detective keeps their own count; a step paid
 * for once can be read again for free. A hint is an action, so it saves, replays and counts in the race order.
 * Race mode: two to four detectives chase the same thief on the same trail; whoever has used the fewest hours moves
 * next, and the first to make the arrest wins. Rival detectives can be bots.
 */
import { CITIES } from './data/cities';
import { SUSPECTS } from './data/suspects';
import { ARTIFACTS } from './data/artifacts';
import type { CityDestination, CityClue, Suspect, Artifact } from '../types/game';

export { CITIES, SUSPECTS, ARTIFACTS };
export const VERSION = 1;

export type Diff = 'Rookie' | 'Detective' | 'Scholar';
export type Mode = 'solo' | 'bot' | 'pass';
export type TraitKey = 'gender' | 'hair' | 'vehicle' | 'hobby' | 'accessory' | 'mark';
export type Status = 'play' | 'won' | 'time' | 'nowarrant' | 'wrong';
export type SiteType = 'museum' | 'harbor' | 'market' | 'archive';

export const TRAITS: TraitKey[] = ['gender', 'hair', 'vehicle', 'hobby', 'accessory', 'mark'];
export const TRAIT_LABEL: Record<TraitKey, string> = { gender: 'Gender', hair: 'Hair', vehicle: 'Vehicle', hobby: 'Hobby', accessory: 'Accessory', mark: 'Mark' };
/** hours: spare time on top of the trail's own flights and 2 witnesses (4 hours) in every city */
export const DIFF: Record<Diff, { legs: number; hours: number; skill: number; bonus: number }> = {
  Rookie: { legs: 4, hours: 32, skill: 0.4, bonus: 1000 },
  Detective: { legs: 5, hours: 30, skill: 0.6, bonus: 2000 },
  Scholar: { legs: 6, hours: 30, skill: 0.8, bonus: 3000 }
};
export const INTERVIEW_HOURS = 2;
export const INTERVIEWS_PER_CITY = 2;
/** a wrong city costs the flight there and the flight back */
export const WRONG_FLIGHT_TRIPS = 2;
/** the price of the next hint: 1 hour for the first of the case, then 2, 3... (one count per detective) */
export const hintCost = (p: Player): number => (p.hints || []).length + 1;
export const hintKey = (clue: string, tier: number) => `${clue}:${tier}`;
/** has this detective paid for this hint step? (then reading it again is free) */
export const hintPaid = (p: Player, clue: string, tier: number): boolean => (p.hints || []).includes(hintKey(clue, tier));
/** the most hints a computer detective opens in a case: one rescue (Hint 1, then the country), only when stuck */
export const BOT_HINT_MAX = 2;
export const START_HOUR = 9; // the case starts on a Tuesday at 9 AM
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export interface Site { type: SiteType; witness: string; role: string; clue: string; trait: TraitKey | null }
export interface Leg { city: string; sites: Site[]; options: string[] }
export interface Note { leg: number; city: string; site: number; clue: string; trait: TraitKey | null; value: string | null }
export interface Flight { from: string; to: string; h: number; ok: boolean }
export interface Player {
  name: string; bot: boolean; skill: number; cid: string;
  city: string; at: number; hours: number; visits: number[];
  notes: Note[]; flights: Flight[]; dead: string[]; warrant: string | null; status: Status; score: number;
  /** hint steps paid for this case, as "clueId:tier" (tier 0 = Hint 1); their count sets the next price */
  hints: string[]; hintHours: number;
}
export type Fx =
  | { k: 'interview'; p: number; site: number; clue: string; trait: TraitKey | null; value: string | null; h: number }
  | { k: 'hint'; p: number; clue: string; tier: number; h: number; n: number }
  | { k: 'fly'; p: number; from: string; to: string; h: number; ok: boolean }
  | { k: 'warrant'; p: number; suspect: string | null }
  | { k: 'raid'; p: number; result: Status }
  | { k: 'timeout'; p: number }
  | { k: 'over'; winner: number };
export interface State {
  v: number; seed: number; rng: number; botSeed: number; seq: number;
  mode: Mode; difficulty: Diff; caseNumber: number;
  artifact: string; culprit: string; legs: Leg[]; total: number;
  players: Player[]; turn: number; over: boolean; winner: number; fx: Fx[];
}
export type Action =
  | { t: 'interview'; site: number }
  | { t: 'hint'; clue: string; tier: number }
  | { t: 'fly'; to: string }
  | { t: 'warrant'; suspect: string | null }
  | { t: 'raid' };
export interface PlayerSpec { name: string; bot?: boolean; cid?: string; skill?: number }
export interface NewGameOpts { seed: number; difficulty?: Diff; mode?: Mode; players?: PlayerSpec[]; caseNumber?: number; artifact?: string;
  /** artifact and suspect ids played lately: a new case avoids them, so cases never repeat back to back */
  avoid?: string[] }

/* ---------- lookups ---------- */
const CITY: Record<string, CityDestination> = {};
for (const c of CITIES) CITY[c.id] = c;
const CLUE: Record<string, CityClue> = {};
const CLUE_CITY: Record<string, string> = {};
for (const c of CITIES) for (const k of c.clues) { CLUE[k.id] = k; CLUE_CITY[k.id] = c.id; }
export const cityById = (id: string): CityDestination => CITY[id];
export const clueById = (id: string): CityClue | undefined => CLUE[id];
/** the city a destination clue points to (public knowledge: it is what the clue says) */
export const cityOfClue = (id: string): string | null => CLUE_CITY[id] || null;
export const suspectById = (id: string | null): Suspect | undefined => SUSPECTS.find(s => s.id === id);
export const artifactById = (id: string): Artifact | undefined => ARTIFACTS.find(a => a.id === id);

/* ---------- the seeded generator (mulberry32; its state is st.rng) ---------- */
function rand(st: { rng: number }): number {
  let t = (st.rng = (st.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T>(st: { rng: number }, a: T[]): T => a[Math.floor(rand(st) * a.length)];
function shuffle<T>(st: { rng: number }, a: T[]): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); const t = b[i]; b[i] = b[j]; b[j] = t; }
  return b;
}
/** FNV-1a over a string: used to give the bots their own random stream */
export function hash(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/* ---------- distance and time ---------- */
export function distanceKm(a: CityDestination, b: CityDestination): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lng - a.lng) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s)));
}
/** flight time in hours: about 850 km an hour plus an hour at the airport, at least 3 and at most 14 */
export function flightHours(fromId: string, toId: string): number {
  const d = distanceKm(CITY[fromId], CITY[toId]);
  return Math.min(14, Math.max(3, Math.round(d / 850) + 1));
}
/** the day and time after `used` hours ("Tuesday", "3 PM") */
export function clock(used: number): { day: string; hour: string; text: string } {
  const t = START_HOUR + used, day = DAYS[(1 + Math.floor(t / 24)) % 7], h = t % 24;
  const hour = `${h % 12 === 0 ? 12 : h % 12} ${h >= 12 ? 'PM' : 'AM'}`;
  return { day, hour, text: `${day}, ${hour}` };
}

/* ---------- the case ---------- */
const SITE_KINDS: { type: SiteType; name: (c: string) => string; role: string }[] = [
  { type: 'museum', name: c => `${c} Heritage Museum`, role: 'Museum Curator' },
  { type: 'harbor', name: c => `${c} Harbor and Airfield`, role: 'Customs Inspector' },
  { type: 'market', name: c => `${c} Grand Bazaar`, role: 'Antiques Dealer' },
  { type: 'archive', name: c => `${c} Map Society`, role: 'Map Keeper' }
];
export const siteName = (type: SiteType, cityId: string) => SITE_KINDS.find(k => k.type === type)!.name(CITY[cityId].name);
const WITNESSES = [
  'Elena Varga', 'Jean Renard', 'Ahmed Bilal', 'Sophie Chen', 'Ronald Ashby', 'Thomas Finch', 'Amara Diallo', 'Diego Navarro',
  'Arthur Pendleton', 'Kenji Takahashi', 'Fatima Zahra', 'Henrik Lind', 'Priya Raman', 'Tomas Novak', 'Leila Haddad',
  'Kwame Mensah', 'Lucia Romero', 'Oskar Berg', 'Mei Lin Ong', 'Yusuf Kaya'
];
const PREF: Record<Diff, string[]> = { Rookie: ['rookie', 'detective', 'scholar'], Detective: [], Scholar: ['scholar', 'detective', 'rookie'] };

/** the suspects that match every trait in `known` */
export function matchSuspects(known: Partial<Record<TraitKey, string>>): Suspect[] {
  return SUSPECTS.filter(s => TRAITS.every(k => !known[k] || (s as any)[k] === known[k]));
}
/** what a detective has learned about the thief: { hair: 'Auburn Red', ... } */
export function knownTraits(p: Player): Partial<Record<TraitKey, string>> {
  const o: Partial<Record<TraitKey, string>> = {};
  for (const n of p.notes) if (n.trait && n.value) o[n.trait] = n.value;
  return o;
}

function nearest(fromId: string, ids: string[], n: number): string[] {
  const f = CITY[fromId];
  return ids.slice().sort((a, b) => distanceKm(f, CITY[a]) - distanceKm(f, CITY[b]) || (a < b ? -1 : 1)).slice(0, n);
}

export function newGame(arg: number | NewGameOpts): State {
  const o: NewGameOpts = typeof arg === 'number' ? { seed: arg } : arg;
  const seed = o.seed | 0, difficulty: Diff = o.difficulty || 'Detective', mode: Mode = o.mode || 'solo';
  const st0 = { rng: (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ 0x5bd1e995) | 0 };
  const D = DIFF[difficulty];
  const avoid = o.avoid || [];
  const fresh = <T extends { id: string; start?: string }>(list: T[]) => { const f = list.filter(x => !avoid.includes(x.id) && !(x.start && avoid.includes(x.start))); return f.length ? f : list; };
  const artifact = (o.artifact && artifactById(o.artifact)) || pick(st0, fresh(ARTIFACTS));
  const culprit = pick(st0, fresh(SUSPECTS));
  // the trail: from the treasure's city, each next stop one of the 6 nearest not yet on it (a case stays in one region)
  const trail = [CITY[artifact.start] ? artifact.start : pick(st0, CITIES).id];
  while (trail.length < D.legs) {
    const left = CITIES.map(c => c.id).filter(id => !trail.includes(id));
    trail.push(pick(st0, nearest(trail[trail.length - 1], left, 6)));
  }
  // the order the thief's traits come out in: rerolled until any 2-of-3 choice of witnesses in every city (with 2 at
  // the hideout) is enough to pick out the thief, so a careful player can always get the right warrant
  let order = shuffle(st0, TRAITS);
  for (let tries = 0; tries < 60 && !traitsAlwaysEnough(order, culprit, D.legs); tries++) order = shuffle(st0, TRAITS);
  const witnesses = shuffle(st0, WITNESSES);
  let w = 0;
  const legs: Leg[] = trail.map((cityId, i) => {
    const final = i === trail.length - 1, next = final ? null : trail[i + 1];
    const kinds = shuffle(st0, SITE_KINDS).slice(0, 3);
    let clues: string[] = [];
    if (next) {
      const pool = shuffle(st0, CITY[next].clues);
      const pref = PREF[difficulty];
      if (pref.length) pool.sort((a, b) => pref.indexOf(a.difficulty) - pref.indexOf(b.difficulty));
      clues = shuffle(st0, pool.slice(0, 3).map(k => k.id));
    }
    const sites: Site[] = kinds.map((k, s) => ({
      type: k.type, witness: witnesses[w++ % witnesses.length], role: k.role,
      clue: final ? `final:${s}` : clues[s],
      trait: final ? order[(2 * (trail.length - 1) + s) % 6] : s === 0 ? null : order[(2 * i + s - 1) % 6]
    }));
    // where you can fly: the right city and three wrong ones near it (so the clues decide, not the distance)
    let options: string[] = [];
    if (next) {
      const others = CITIES.map(c => c.id).filter(id => !trail.includes(id));
      options = shuffle(st0, [next, ...shuffle(st0, nearest(next, others, 7)).slice(0, 3)]);
    }
    return { city: cityId, sites, options };
  });
  // the clock: the trail's own flights, 2 witnesses in every city, and the spare hours for the difficulty
  let total = D.hours + INTERVIEWS_PER_CITY * INTERVIEW_HOURS * trail.length;
  for (let i = 1; i < trail.length; i++) total += flightHours(trail[i - 1], trail[i]);
  const specs: PlayerSpec[] = o.players && o.players.length ? o.players.slice(0, 4) : [{ name: 'Detective', bot: false }];
  const players: Player[] = specs.map(s => ({
    name: s.name || 'Detective', bot: !!s.bot, skill: typeof s.skill === 'number' ? s.skill : D.skill, cid: s.cid || '',
    city: trail[0], at: 0, hours: total, visits: [], notes: [], flights: [], dead: [], warrant: null, status: 'play', score: 0, hints: [], hintHours: 0
  }));
  return {
    v: VERSION, seed, rng: st0.rng, botSeed: hash(`bot:${seed}`), seq: 0,
    mode: players.length > 1 ? (mode === 'solo' ? 'pass' : mode) : 'solo', difficulty, caseNumber: o.caseNumber || 1,
    artifact: artifact.id, culprit: culprit.id, legs, total,
    // in a race, who goes first is drawn by lot (whoever has used the fewest hours moves next after that)
    players, turn: players.length > 1 ? Math.floor(rand(st0) * players.length) : 0, over: false, winner: -1, fx: []
  };
}

/** Can a player who questions any 2 of the 3 witnesses in every city (2 at the hideout) always name the thief? */
function traitsAlwaysEnough(order: TraitKey[], culprit: Suspect, nLegs: number): boolean {
  const per: TraitKey[][][] = [];
  for (let i = 0; i < nLegs; i++) {
    const final = i === nLegs - 1;
    const t = (s: number) => (final ? order[(2 * (nLegs - 1) + s) % 6] : s === 0 ? null : order[(2 * i + s - 1) % 6]);
    per.push([[0, 1], [0, 2], [1, 2]].map(pair => pair.map(t).filter(Boolean) as TraitKey[]));
  }
  const ok = (keys: Set<TraitKey>) => matchSuspects(Object.fromEntries([...keys].map(k => [k, (culprit as any)[k]]))).length === 1;
  const walk = (i: number, keys: Set<TraitKey>): boolean => {
    if (i === per.length) return ok(keys);
    return per[i].every(choice => walk(i + 1, new Set([...keys, ...choice])));
  };
  return walk(0, new Set());
}

/* ---------- rules ---------- */
export const actor = (st: State): number => st.turn;
export const isOver = (st: State): boolean => st.over;
export const isFinal = (st: State, p: Player): boolean => p.at === st.legs.length - 1;

/** null when the action is allowed, otherwise the reason in plain words */
export function check(st: State, pid: number, a: Action): string | null {
  if (st.over) return 'The case is closed.';
  const p = st.players[pid];
  if (!p) return 'No such detective.';
  if (p.status !== 'play') return 'This detective is out of the chase.';
  if (pid !== st.turn) return `It is ${st.players[st.turn].name}'s turn.`;
  if (!a || typeof a !== 'object') return 'No action.';
  const leg = st.legs[p.at];
  switch (a.t) {
    case 'interview':
      if (!leg.sites[a.site]) return 'No such witness.';
      if (p.visits.includes(a.site)) return 'You already questioned this witness.';
      if (p.visits.length >= INTERVIEWS_PER_CITY) return `You can question only ${INTERVIEWS_PER_CITY} witnesses in each city.`;
      return null;
    case 'fly':
      if (isFinal(st, p)) return 'The thief is hiding in this city: raid the hideout.';
      if (!leg.options.includes(a.to)) return 'There is no flight to that city from here.';
      if (p.dead.includes(a.to)) return 'You already know the thief did not go there.';
      return null;
    case 'warrant':
      if (a.suspect !== null && !suspectById(a.suspect)) return 'No such suspect.';
      return null;
    case 'hint': {
      const k = clueById(a.clue);
      if (!k || !p.notes.some(n => n.clue === a.clue)) return 'You have no such clue.';
      if (!Number.isInteger(a.tier) || a.tier < 0 || a.tier >= k.hints.length) return 'No such hint.';
      if (hintPaid(p, a.clue, a.tier)) return 'You already have this hint: reading it again is free.';
      if (a.tier > 0 && !hintPaid(p, a.clue, a.tier - 1)) return 'Open the hints in order.';
      return null;
    }
    case 'raid':
      if (!isFinal(st, p)) return 'The hideout is not in this city.';
      return null;
  }
  return 'Unknown action.';
}

export function legalActions(st: State, pid: number): Action[] {
  const p = st.players[pid];
  if (!p || st.over || p.status !== 'play' || pid !== st.turn) return [];
  const leg = st.legs[p.at], out: Action[] = [];
  leg.sites.forEach((_, s) => { const a: Action = { t: 'interview', site: s }; if (!check(st, pid, a)) out.push(a); });
  for (const to of leg.options) { const a: Action = { t: 'fly', to }; if (!check(st, pid, a)) out.push(a); }
  if (isFinal(st, p)) out.push({ t: 'raid' });
  // the next hint step of each clue heard in this city (each costs hintCost hours)
  for (const n of p.notes.filter(n => n.leg === p.at && !n.clue.startsWith('final:'))) {
    const k = clueById(n.clue); if (!k) continue;
    const tier = k.hints.findIndex((_, t) => !hintPaid(p, n.clue, t));
    if (tier >= 0) out.push({ t: 'hint', clue: n.clue, tier });
  }
  return out;
}

function spend(st: State, pid: number, h: number) {
  const p = st.players[pid];
  p.hours = Math.max(0, p.hours - h);
  if (p.hours <= 0 && p.status === 'play') { p.status = 'time'; st.fx.push({ k: 'timeout', p: pid }); }
}
function finish(st: State) {
  const live = st.players.filter(p => p.status === 'play');
  const won = st.players.findIndex(p => p.status === 'won');
  if (won >= 0 || !live.length) {
    st.over = true; st.winner = won;
    st.fx.push({ k: 'over', winner: won });
    return;
  }
  // next: the detective who has used the fewest hours (most left); on a tie, the next one in seat order after the mover
  let best = -1;
  for (let k = 1; k <= st.players.length; k++) {
    const i = (st.turn + k) % st.players.length, p = st.players[i];
    if (p.status !== 'play') continue;
    if (best < 0 || p.hours > st.players[best].hours) best = i;
  }
  st.turn = best;
}

export function apply(st0: State, pid: number, a: Action): State {
  const why = check(st0, pid, a);
  if (why) throw new Error(why);
  const st: State = JSON.parse(JSON.stringify(st0));
  st.fx = []; st.seq++;
  const p = st.players[pid], leg = st.legs[p.at];
  switch (a.t) {
    case 'interview': {
      const site = leg.sites[a.site];
      p.visits.push(a.site);
      const value = site.trait ? String((suspectById(st.culprit) as any)[site.trait]) : null;
      p.notes.push({ leg: p.at, city: p.city, site: a.site, clue: site.clue, trait: site.trait, value });
      st.fx.push({ k: 'interview', p: pid, site: a.site, clue: site.clue, trait: site.trait, value, h: INTERVIEW_HOURS });
      spend(st, pid, INTERVIEW_HOURS);
      finish(st);
      break;
    }
    case 'fly': {
      const ok = st.legs[p.at + 1].city === a.to, h = flightHours(p.city, a.to) * (ok ? 1 : WRONG_FLIGHT_TRIPS);
      p.flights.push({ from: p.city, to: a.to, h, ok });
      st.fx.push({ k: 'fly', p: pid, from: p.city, to: a.to, h, ok });
      if (ok) { p.at++; p.city = a.to; p.visits = []; } else p.dead.push(a.to);
      spend(st, pid, h);
      finish(st);
      break;
    }
    case 'hint': {
      const h = hintCost(p);
      p.hints = [...(p.hints || []), hintKey(a.clue, a.tier)];
      p.hintHours = (p.hintHours || 0) + h;
      st.fx.push({ k: 'hint', p: pid, clue: a.clue, tier: a.tier, h, n: p.hints.length });
      spend(st, pid, h);
      finish(st);
      break;
    }
    case 'warrant':
      p.warrant = a.suspect;
      st.fx.push({ k: 'warrant', p: pid, suspect: a.suspect });
      break;
    case 'raid': {
      const result: Status = !p.warrant ? 'nowarrant' : p.warrant === st.culprit ? 'won' : 'wrong';
      p.status = result;
      if (result === 'won') p.score = p.hours * 100 + p.notes.length * 50 + DIFF[st.difficulty].bonus;
      st.fx.push({ k: 'raid', p: pid, result });
      finish(st);
      break;
    }
  }
  return st;
}

export function result(st: State) {
  return {
    over: st.over, winner: st.winner, culprit: st.culprit, artifact: st.artifact,
    players: st.players.map(p => ({ name: p.name, bot: p.bot, status: p.status, hours: p.hours, score: p.score, stops: p.at + 1, hints: (p.hints || []).length, hintHours: p.hintHours || 0 }))
  };
}

/* ---------- what one detective can see ---------- */
/** A copy of the state with everything this seat cannot know removed: who the thief is, the trail beyond where the
 *  detective has reached, what unquestioned witnesses would say, and (in a race) the other detectives' notes. */
export function view(st: State, pid: number): State {
  const v: State = JSON.parse(JSON.stringify(st));
  const me = v.players[pid];
  v.culprit = '';
  v.rng = 0; v.seed = 0;
  v.legs = v.legs.map((leg, i) => {
    if (i > me.at) return { city: '', sites: [], options: [] };
    return {
      city: leg.city, options: leg.options,
      sites: leg.sites.map((s, k) => {
        const seen = i < me.at ? me.notes.some(n => n.leg === i && n.site === k) : me.visits.includes(k);
        return { type: s.type, witness: s.witness, role: s.role, clue: seen ? s.clue : '', trait: seen ? s.trait : null };
      })
    };
  });
  v.players.forEach((p, i) => { if (i !== pid) { p.notes = []; p.warrant = p.warrant ? '?' : null; p.hints = (p.hints || []).map(() => '?'); } });
  v.fx = v.fx.filter(f => f.k !== 'interview' || f.p === pid).map(f => (f.k === 'hint' && f.p !== pid ? { ...f, clue: '' } : f));
  return v;
}

/* ---------- the bot detective ---------- */
/** the bot's roll for reading one clue: fixed for that clue, so it does not change while the bot opens hints */
function readRoll(v: State, pid: number, clue: string): number {
  return rand({ rng: hash(`${v.botSeed}:read:${pid}:${clue}`) | 0 });
}
function botRand(v: State, pid: number, salt: number): number {
  const st = { rng: hash(`${v.botSeed}:${v.seq}:${pid}:${salt}`) | 0 };
  return rand(st);
}
/** A rival detective's move. It reads only its own view: its notes, and what each clue says (the city a clue
 *  describes is public knowledge; its `skill` is the chance it reads a clue right). It never sees the thief. */
export function botAction(st: State, pid: number): Action {
  const v = view(st, pid), me = v.players[pid], leg = v.legs[me.at];
  const final = me.at === v.legs.length - 1;
  const cands = matchSuspects(knownTraits(me));
  const free = leg.sites.map((_, s) => s).filter(s => !me.visits.includes(s));
  const canAsk = me.visits.length < INTERVIEWS_PER_CITY && free.length > 0;
  if (cands.length === 1 && me.warrant !== cands[0].id) return { t: 'warrant', suspect: cands[0].id };
  if (final) {
    if (cands.length > 1 && canAsk) return { t: 'interview', site: free[Math.floor(botRand(v, pid, 1) * free.length)] };
    if (!me.warrant || !cands.some(c => c.id === me.warrant)) {
      const guess = cands.length ? cands[Math.floor(botRand(v, pid, 2) * cands.length)] : SUSPECTS[0];
      return { t: 'warrant', suspect: guess.id };
    }
    return { t: 'raid' };
  }
  if (canAsk) return { t: 'interview', site: free[Math.floor(botRand(v, pid, 3) * free.length)] };
  const open = leg.options.filter(c => !me.dead.includes(c));
  const here = me.notes.filter(n => n.leg === me.at);
  // can it read each clue? (a roll per clue that stays the same while it thinks, so paying for a hint is a real choice)
  const reads = here.map(n => readRoll(v, pid, n.clue) < me.skill);
  // stuck (it can read none of its clues): open hints, Hint 1 then the country, if it has hints and hours to spare
  if (here.length && !reads.some(Boolean)) {
    const n = here[0], k = clueById(n.clue);
    const next = k ? [0, 1].find(t => t < k.hints.length && !hintPaid(me, n.clue, t)) : undefined;
    if (next !== undefined && (me.hints || []).length < BOT_HINT_MAX && me.hours - hintCost(me) > 12) return { t: 'hint', clue: n.clue, tier: next };
  }
  const votes: Record<string, number> = {};
  here.forEach((n, i) => {
    const truth = cityOfClue(n.clue);
    // with the country hint (tier 1) paid, it knows the country, and Hint 2's words single the city out
    const hinted = hintPaid(me, n.clue, 1);
    const read = truth && open.includes(truth) && (reads[i] || hinted) ? truth : open[Math.floor(botRand(v, pid, 20 + i) * open.length)];
    votes[read] = (votes[read] || 0) + 1;
  });
  let to = open[0], best = -1;
  for (const c of open) if ((votes[c] || 0) > best) { best = votes[c] || 0; to = c; }
  if (best <= 0) to = open[Math.floor(botRand(v, pid, 4) * open.length)];
  return { t: 'fly', to };
}
