// The detective's service record on this device (localStorage), and the recent cases a new case avoids.
import { TC } from './engine';
import type { State } from './engine';
import type { PlayerCareer, CompletedMission } from '../types/game';

const KEY = 'great_treasure_chase_career_v1';
export const RANKS: { at: number; title: string; badge: string }[] = [
  { at: 0, title: 'Rookie Tracker', badge: 'Bureau Badge' },
  { at: 1, title: 'Junior Investigator', badge: 'Field Notebook' },
  { at: 3, title: 'Senior Field Detective', badge: 'Magnifying Glass' },
  { at: 6, title: 'Special Inspector', badge: 'Silver Compass' },
  { at: 10, title: 'Master Tracker of Antiquity', badge: 'Grand Astrolabe' },
  { at: 15, title: 'Antiquities Commissioner', badge: 'Golden Monocle' }
];
export const fresh = (): PlayerCareer & { recent: string[] } => ({
  rankLevel: 1, rankTitle: RANKS[0].title, casesSolved: 0, casesFailed: 0, totalScore: 0,
  artifactsRecovered: [], solvedSuspects: [], badges: [RANKS[0].badge], missionHistory: [], recent: []
});
export type Career = ReturnType<typeof fresh>;

export function loadCareer(): Career {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const c = { ...fresh(), ...JSON.parse(raw) };
    // titles from older saves
    c.rankTitle = RANKS[Math.max(0, Math.min(RANKS.length - 1, (c.rankLevel || 1) - 1))].title;
    c.badges = (c.badges || []).map((b: string) => b);
    return c;
  } catch { return fresh(); }
}
export function saveCareer(c: Career) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage blocked */ } }

/** the ids a new case should avoid: the last few treasures, thieves and starting cities */
export const avoidList = (c: Career) => c.recent.slice(0, 12);

/** write a finished case into the record (pid: the person on this device; in a race, each person's own result) */
export function recordCase(c0: Career, st: State, pid: number): Career {
  const c: Career = JSON.parse(JSON.stringify(c0));
  const p = st.players[pid], art = TC.artifactById(st.artifact)!, thief = TC.suspectById(st.culprit)!;
  const won = p.status === 'won';
  const m: CompletedMission = {
    id: `case-${st.seed}-${pid}`, caseNumber: st.caseNumber, artifactName: art.name, artifactEra: art.era,
    artifactOrigin: `${art.originCity}, ${art.originCountry}`, artifactCategory: art.category,
    culpritName: thief.name, culpritAlias: thief.alias,
    outcome: won ? 'solved' : p.status === 'nowarrant' ? 'escaped_no_warrant' : p.status === 'wrong' ? 'escaped_wrong_warrant' : 'escaped_time',
    difficulty: st.difficulty, score: p.score, hoursRemaining: p.hours, totalTimeAllowed: st.total,
    citiesVisited: [st.legs[0].city, ...p.flights.filter(f => f.ok).map(f => f.to)].map(id => TC.cityById(id).name),
    finalCity: TC.cityById(p.city).name, cluesCount: p.notes.length,
    completedAt: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  };
  if (c.missionHistory.some(x => x.id === m.id)) return c; // already recorded
  c.missionHistory.unshift(m);
  c.missionHistory = c.missionHistory.slice(0, 60);
  c.recent = [st.artifact, st.culprit, st.legs[0].city, ...c.recent.filter(x => x !== st.artifact && x !== st.culprit)].slice(0, 12);
  if (won) {
    c.casesSolved += 1; c.totalScore += p.score;
    if (!c.artifactsRecovered.includes(art.name)) c.artifactsRecovered.push(art.name);
    if (!c.solvedSuspects.includes(thief.name)) c.solvedSuspects.push(thief.name);
  } else c.casesFailed += 1;
  let lvl = 0;
  RANKS.forEach((r, i) => { if (c.casesSolved >= r.at) lvl = i; });
  c.rankLevel = lvl + 1; c.rankTitle = RANKS[lvl].title;
  for (let i = 0; i <= lvl; i++) if (!c.badges.includes(RANKS[i].badge)) c.badges.push(RANKS[i].badge);
  return c;
}
