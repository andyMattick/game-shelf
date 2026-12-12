// The Game Shelf kit, from the game's side (game-shelf/GAME-CONTRACT.md): save and continue through save.js, the
// player's name from arcade:profile, the result post for the score pad, and the back link.
import type { State } from './engine';
import { TC } from './engine';

type GS = {
  saveLocal(payload: unknown, info: { label: string; detail: string }): void;
  loadLocal(): { payload: any; info?: { label: string; detail: string }; at?: number } | null;
  clearLocal(): void; flush(): void; wantsResume(): boolean;
  mountContinue(where: HTMLElement, h: { local?: (s: any) => void; room?: (code: string) => void }): { render(): void } | null;
  pauseSheet(o: { title: string; text: string; resume: () => void; quit: () => void; quitLabel?: string }): { close(): void };
  autosave(get: () => unknown, info: (p: any) => { label: string; detail: string }, ms?: number): { stop(): void };
  isPausedOpen?(): boolean;
  whoMoves?: (doc: unknown) => string[];
};
export const GameSave: GS | null = (globalThis as any).GameSave || null;

// one device, no online rooms: no one is ever waiting for a turn alert
if (GameSave) GameSave.whoMoves = () => [];
// the game shows its own small "Saved" mark on the pause button, so the kit's pill doesn't cover the city name
if (GameSave) (GameSave as any).tick = false;
export const savedListeners = new Set<() => void>();

export const onShelf = typeof location !== 'undefined' && /\/games\//.test(location.pathname);

export function profileName(): string {
  try { const p = JSON.parse(localStorage.getItem('arcade:profile') || 'null'); return (p && typeof p.name === 'string' && p.name.trim()) || ''; } catch { return ''; }
}
export function setProfileName(name: string) {
  try {
    const p = JSON.parse(localStorage.getItem('arcade:profile') || 'null') || {};
    if (name && p.name !== name) { p.name = name; localStorage.setItem('arcade:profile', JSON.stringify(p)); }
  } catch { /* storage blocked */ }
}
export function deviceId(): string {
  try {
    let id = localStorage.getItem('arcade:cid');
    if (!id) { id = 'c' + Math.random().toString(36).slice(2, 10); localStorage.setItem('arcade:cid', id); }
    return id;
  } catch { return ''; }
}

export interface SavePayload { v: 1; st: State; tab: string; }
export function saveInfo(st: State) {
  const art = TC.artifactById(st.artifact)!, p = st.players[st.turn] || st.players[0];
  const label = st.players.length > 1 ? `Race: ${art.name}` : `Case ${st.caseNumber}: ${art.name}`;
  return { label, detail: `${st.difficulty}, ${TC.cityById(p.city).name}, ${p.hours} hours left` };
}
export function saveGame(st: State, tab: string) {
  if (!GameSave) return;
  try { if (st.over) GameSave.clearLocal(); else { GameSave.saveLocal({ v: 1, st, tab } as SavePayload, saveInfo(st)); savedListeners.forEach(f => f()); } } catch { /* storage blocked */ }
}
export function loadGame(): SavePayload | null {
  if (!GameSave) return null;
  try { const s = GameSave.loadLocal(); return s && s.payload && s.payload.st ? s.payload : null; } catch { return null; }
}

/** the score pad: once per finished case, to the shelf (parent window) and as a window event */
const posted = new Set<string>();
export function postResult(st: State) {
  if (!st.over) return;
  const matchId = `local-${st.seed}`;
  if (posted.has(matchId)) return;
  posted.add(matchId);
  const cid = deviceId(), thief = TC.suspectById(st.culprit)!;
  const humans = st.players.filter(p => !p.bot);
  const players = st.players.map((p, i) => ({
    name: p.name, cid: p.bot ? '' : cid, bot: p.bot, local: !p.bot,
    place: st.winner === i ? 1 : 2, won: st.winner === i, score: p.score
  }));
  if (st.players.length === 1) players.push({ name: `${thief.name} (the thief)`, cid: '', bot: true, local: false, place: st.winner === 0 ? 2 : 1, won: st.winner !== 0, score: 0 });
  const detail = {
    type: 'arcade:result', v: 1, game: 'treasure-chase', matchId,
    mode: humans.length > 1 ? 'pass' : 'bots', rounds: st.players.reduce((n, p) => Math.max(n, p.at + 1), 1), players
  };
  try { if (window.parent && window.parent !== window) window.parent.postMessage(detail, '*'); } catch { /* not framed */ }
  try { window.dispatchEvent(new CustomEvent('arcade:result', { detail })); } catch { /* old browser */ }
}
