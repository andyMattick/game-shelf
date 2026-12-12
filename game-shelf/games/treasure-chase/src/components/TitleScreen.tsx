// The title screen (a showpiece): a moonlit rooftop chase over the detective's desk, the Continue card, and a new
// case: difficulty, and solo or a race (against a computer detective, or 2 to 4 players on one device).
import React, { useEffect, useRef, useState } from 'react';
import { TC } from '../ui/engine';
import type { Diff } from '../ui/engine';
import { TitleScene } from '../art/Scenes';
import { GameSave, onShelf } from '../ui/shelf';
import { ArrowRight, Award, HelpCircle, Volume2, VolumeX, Users, Plane, Footprints, X, ArrowLeft } from '../ui/icons';

export type Setup = { difficulty: Diff; mode: 'solo' | 'bot' | 'pass'; names: string[] };
const DIFFS: { d: Diff; line: string }[] = [
  { d: 'Rookie', line: '4 cities, easier clues' },
  { d: 'Detective', line: '5 cities, all kinds of clues' },
  { d: 'Scholar', line: '6 cities, the hardest clues' }
];

export const TitleScreen: React.FC<{
  name: string; muted: boolean; hasSave: boolean;
  onStart: (s: Setup) => void; onResume: (payload: any) => void; onHelp: () => void; onCareer: () => void; onMute: () => void;
}> = ({ name, muted, hasSave, onStart, onResume, onHelp, onCareer, onMute }) => {
  const [difficulty, setDifficulty] = useState<Diff>(() => { try { return (localStorage.getItem('tc:diff') as Diff) || 'Rookie'; } catch { return 'Rookie'; } });
  const [mode, setMode] = useState<Setup['mode']>('solo');
  const [names, setNames] = useState<string[]>([name || 'Detective', 'Player 2']);
  const cont = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!GameSave || !cont.current) return;
    const card = GameSave.mountContinue(cont.current, { local: (s: any) => onResume(s.payload) });
    if (card) card.render();
  }, []);
  useEffect(() => { try { localStorage.setItem('tc:diff', difficulty); } catch { /* storage blocked */ } }, [difficulty]);
  const start = () => onStart({ difficulty, mode, names: mode === 'pass' ? names.map((n, i) => n.trim() || `Player ${i + 1}`) : [names[0].trim() || 'Detective'] });
  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row land:flex-row">
      <div className="relative h-[38dvh] min-h-[220px] lg:h-auto lg:flex-1 land:h-[100dvh] land:sticky land:top-0 land:flex-1 overflow-hidden">
        <TitleScene className="absolute inset-0 w-full h-full" />
        <div className="absolute inset-x-0 top-0 p-4 sm:p-8 text-center lg:text-left" style={{ paddingTop: 'max(16px, env(safe-area-inset-top))' }}>
          <p className="text-brass-300 font-semibold tracking-wide text-sm sm:text-base drop-shadow">A globe-trotting detective game</p>
          <h1 className="font-display text-paper-50 leading-[.95] text-[2.6rem] sm:text-6xl lg:text-7xl land:text-5xl drop-shadow-[0_3px_0_rgba(0,0,0,.6)] [text-shadow:0_0_22px_rgba(8,14,36,.9)]">The Great<br />Treasure Chase</h1>
          <p className="text-paper-200 text-sm mt-1 drop-shadow">by Andy Mattick</p>
        </div>
      </div>
      <div className="lg:w-[30rem] xl:w-[34rem] land:w-[25rem] p-3 sm:p-5 space-y-3 lg:overflow-y-auto lg:max-h-[100dvh] land:overflow-y-auto land:max-h-[100dvh] bg-ink-950/60">
        <div ref={cont} />
        <section className="paper rounded-2xl p-4 space-y-3">
          <h2 className="font-display text-2xl">New case</h2>
          <p className="text-[15px] text-paper-700 -mt-1">A treasure has been stolen. Follow the thief from city to city by solving geography and history clues, then make the arrest.</p>
          <div>
            <span className="label">How hard?</span>
            <div className="grid grid-cols-3 gap-1.5 mt-1" role="radiogroup" aria-label="Difficulty">
              {DIFFS.map(x => (
                <button key={x.d} type="button" role="radio" aria-checked={difficulty === x.d} onClick={() => setDifficulty(x.d)}
                  className={`rounded-xl border-2 px-2 py-2 min-h-[64px] text-left leading-tight ${difficulty === x.d ? 'border-wax-500 bg-paper-50 shadow' : 'border-paper-300 bg-paper-100'}`}>
                  <span className="block font-bold">{x.d}</span><span className="block text-[13px] text-paper-700">{x.line}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Who is chasing?</span>
            <div className="grid gap-1.5 mt-1" role="radiogroup" aria-label="Players">
              {([['solo', Footprints, 'Just me', 'A solo case against the clock'], ['bot', Plane, 'Race a rival', 'A computer detective chases the same thief'], ['pass', Users, 'Race on one device', '2 to 4 detectives take turns']] as const).map(([m, Icon, t, l]) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
                  className={`rounded-xl border-2 px-3 py-2 min-h-[52px] flex items-center gap-3 text-left ${mode === m ? 'border-wax-500 bg-paper-50 shadow' : 'border-paper-300 bg-paper-100'}`}>
                  <Icon className="w-5 h-5 text-wax-500 shrink-0" /><span><span className="block font-bold leading-tight">{t}</span><span className="block text-[13px] text-paper-700">{l}</span></span>
                </button>
              ))}
            </div>
          </div>
          {mode !== 'pass' ? (
            <label className="block"><span className="label">Your detective name</span>
              <input value={names[0]} maxLength={18} onChange={e => setNames([e.target.value, ...names.slice(1)])} className="mt-1 w-full min-h-[44px] rounded-xl border border-paper-300 bg-paper-50 px-3 text-[16px]" />
            </label>
          ) : (
            <div className="space-y-1.5"><span className="label">Detectives (in a race, whoever has used the fewest hours goes next)</span>
              {names.map((n, i) => (
                <div key={i} className="flex gap-1.5">
                  <input value={n} maxLength={18} aria-label={`Detective ${i + 1}`} onChange={e => setNames(names.map((x, j) => (j === i ? e.target.value : x)))} className="flex-1 min-h-[44px] rounded-xl border border-paper-300 bg-paper-50 px-3 text-[16px]" />
                  {names.length > 2 && <button type="button" className="btn btn-paper btn-icon" onClick={() => setNames(names.filter((_, j) => j !== i))} aria-label={`Remove ${n || 'this detective'}`}><X className="w-4 h-4" /></button>}
                </div>
              ))}
              {names.length < 4 && <button type="button" className="btn btn-paper text-sm" onClick={() => setNames([...names, `Player ${names.length + 1}`])}>Add a detective</button>}
            </div>
          )}
          <button type="button" className="btn btn-wax w-full text-lg" onClick={start}>{hasSave ? 'Start a new case' : 'Start the case'}<ArrowRight className="w-5 h-5" /></button>
        </section>
        <div className="grid grid-cols-3 gap-2">
          <button type="button" className="btn btn-ghost" onClick={onHelp}><HelpCircle className="w-4 h-4" />How to play</button>
          <button type="button" className="btn btn-ghost" onClick={onCareer}><Award className="w-4 h-4" />Record</button>
          <button type="button" className="btn btn-ghost" onClick={onMute} aria-pressed={!muted}>{muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}{muted ? 'Sound off' : 'Sound on'}</button>
        </div>
        {onShelf && <a href="../../index.html" className="btn btn-ghost w-full"><ArrowLeft className="w-4 h-4" />Back to the Game Shelf</a>}
        <p className="text-[13px] text-ink-400 text-center pb-2">{TC.CITIES.length} cities, {TC.SUSPECTS.length} suspects, {TC.ARTIFACTS.length} treasures. Map data: Natural Earth.</p>
      </div>
    </div>
  );
};
