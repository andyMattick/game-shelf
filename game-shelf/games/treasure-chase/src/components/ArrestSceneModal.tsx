// The end of a case: the arrest (or the escape), the thief unmasked, the treasure, and what's next.
import React, { useEffect } from 'react';
import { TC } from '../ui/engine';
import type { State } from '../ui/engine';
import { confetti } from '../ui/confetti';
import { sounds } from '../services/soundEffects';
import { Portrait } from '../art/Portrait';
import { Treasure } from '../art/Treasure';
import { ArrestArt } from '../art/Scenes';
import { Sheet } from './Sheet';
import { theName, fmtHours, hintsUsed } from '../ui/text';
import { ArrowRight, Award, Home, Trophy } from '../ui/icons';

const LINE: Record<string, string> = {
  won: 'made the arrest',
  wrong: 'raided with a warrant for the wrong suspect',
  nowarrant: 'raided without a warrant',
  time: 'ran out of time',
  play: 'was still on the trail'
};

export const ArrestSceneModal: React.FC<{ st: State; me: number; open: boolean; rank: string; onNext: () => void; onTitle: () => void; onCareer: () => void }> = ({ st, me, open, rank, onNext, onTitle, onCareer }) => {
  const race = st.players.length > 1;
  const winner = st.winner >= 0 ? st.players[st.winner] : null;
  const p = st.players[me];
  const humanWon = winner ? !winner.bot : false;
  const thief = TC.suspectById(st.culprit)!, art = TC.artifactById(st.artifact)!;
  const wrong = p.warrant && p.warrant !== st.culprit ? TC.suspectById(p.warrant) : null;
  useEffect(() => {
    if (!open) return;
    if (winner && (humanWon || !race)) { sounds.play('victory'); confetti(); } else sounds.play('loss');
  }, [open]);
  if (!open) return null;
  const title = race
    ? (winner ? `${winner.name} made the arrest!` : 'The thief got away')
    : p.status === 'won' ? 'Case closed: arrested!' : p.status === 'time' ? 'Out of time' : p.status === 'wrong' ? 'Wrong suspect!' : 'No warrant!';
  const story = race ? null : p.status === 'won'
    ? <>Your team raided the hideout in <b>{TC.cityById(p.city).name}</b> and arrested <b>{thief.name}</b>, “{thief.alias}”. {theName(art.name, true)} is safe and on its way home.</>
    : p.status === 'time' ? <>The clock ran out before you reached the hideout. {thief.name} slipped away with {theName(art.name)}.{(p.hintHours || 0) > 0 && <> Hints cost you {fmtHours(p.hintHours)} of the case clock.</>}</>
    : p.status === 'wrong' ? <>Your warrant was made out for <b>{wrong?.name}</b>, but the thief was <b>{thief.name}</b>. While the mix-up was sorted out, the real thief got away.</>
    : <>You found {thief.name}, but without a warrant the police could not hold the thief, who slipped out of a back window.</>;
  return (
    <Sheet open={open} paper wide label={title}>
      <div className="space-y-3 text-paper-900">
        <div className={`rounded-2xl p-3 flex items-center gap-3 ${(race ? !!winner : p.status === 'won') ? 'bg-moss-900 text-paper-50' : 'bg-ink-850 text-paper-50'}`}>
          <ArrestArt won={race ? !!winner : p.status === 'won'} className="w-28 h-16 shrink-0" />
          <div><h2 className="font-display text-3xl leading-tight">{title}</h2>
            {race && winner && <p className="text-[15px] text-moss-300">{winner.bot ? 'A rival detective got there first. Next time!' : 'Well tracked!'}</p>}
          </div>
        </div>
        {story && <p className="text-[15px] leading-relaxed">{story}</p>}
        {race && (
          <ul className="space-y-1.5">
            {st.players.map((r, i) => (
              <li key={i} className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 border ${st.winner === i ? 'bg-moss-300/40 border-moss-500' : 'bg-paper-50 border-paper-300'}`}>
                <span className="font-semibold">{st.winner === i && <Trophy className="w-4 h-4 inline -mt-1 mr-1 text-brass-600" />}{r.name}{r.bot ? ' (computer)' : ''}</span>
                <span className="text-sm text-paper-700 text-right">{LINE[r.status]}, {r.hours} h left<span className="block" data-hints-used>{hintsUsed(r)}</span></span>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-paper-50 border border-paper-300 p-2 flex items-center gap-2">
            <Portrait s={thief} size={56} />
            <div className="min-w-0"><span className="label">The thief</span><div className="font-semibold leading-tight">{thief.name}</div><div className="text-[13px] text-paper-700">“{thief.alias}”</div></div>
          </div>
          <div className="rounded-xl bg-paper-50 border border-paper-300 p-2 flex items-center gap-2">
            <Treasure kind={(art as any).art || art.category} className="w-12 h-14 shrink-0" />
            <div className="min-w-0"><span className="label">The treasure</span><div className="font-semibold leading-tight">{art.name}</div></div>
          </div>
        </div>
        {!race && <p className="text-center text-[15px]" data-hints-used>{hintsUsed(p)}</p>}
        {!race && p.status === 'won' && <p className="text-center text-[15px]">Score <b>{p.score.toLocaleString()}</b> ({p.hours} hours left, {p.notes.length} clues). Rank: <b>{rank}</b></p>}
        <div className="flex flex-col sm:flex-row gap-2">
          <button type="button" className="btn btn-paper sm:flex-1" onClick={onCareer}><Award className="w-4 h-4" />Service record</button>
          <button type="button" className="btn btn-paper sm:flex-1" onClick={onTitle}><Home className="w-4 h-4" />Main menu</button>
          <button type="button" className="btn btn-wax sm:flex-[1.4]" onClick={onNext} autoFocus>Next case<ArrowRight className="w-5 h-5" /></button>
        </div>
      </div>
    </Sheet>
  );
};
