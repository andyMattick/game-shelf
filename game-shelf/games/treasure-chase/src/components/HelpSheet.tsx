// How to play, in plain words.
import React from 'react';
import { Sheet } from './Sheet';
import { Search, Plane, Stamp, ShieldAlert, BookOpen, Clock, Users, Lightbulb } from '../ui/icons';

const STEPS: [React.FC<{ className?: string }>, string, string][] = [
  [Search, 'Question witnesses', 'In each city you may question 2 of the 3 witnesses. Each takes 2 hours and gives a clue about the city the thief fled to.'],
  [BookOpen, 'Solve the clue', 'Clues are about geography and history: a river, a ruler, a famous building. Stuck? Tap Hint to learn where to look, then More for the country and why the clue fits. Hints cost hours: the first of the case costs 1 hour, the next 2, then 3, and so on (one you paid for is free to read again). Tapping a name under the clue to read about it in the Atlas is free. Hints and the Atlas never name the city: you make the match.'],
  [Plane, 'Fly after the thief', 'Pick one of the four cities on the map or in the Fly tab. The right city costs the flight. A wrong one costs the trip there and back.'],
  [Stamp, 'Make out a warrant', 'Some witnesses describe the thief: hair, a hobby, a getaway vehicle. Match them in the Warrant tab until one suspect is left.'],
  [ShieldAlert, 'Raid the hideout', 'The last city is the hideout. Raid it with a warrant for the right suspect to make the arrest.'],
  [Clock, 'Mind the clock', 'Every case has a time limit. If it runs out, the thief gets away. Hours left over add to your score.'],
  [Users, 'Races', 'Race a computer detective, or 2 to 4 people on one device, on the same trail. Whoever has used the fewest hours moves next; the first arrest wins.'],
  [Lightbulb, 'The 💡 line', 'The line under the map always says what to do next. Tap it to go there.']
];

export const HelpSheet: React.FC<{ open: boolean; onClose: () => void; onTour?: () => void }> = ({ open, onClose, onTour }) => (
  <Sheet open={open} onClose={onClose} title="How to play" wide>
    <ol className="space-y-2.5">
      {STEPS.map(([Icon, h, t], i) => (
        <li key={h} className="flex gap-3 items-start">
          <span className="w-10 h-10 shrink-0 rounded-xl bg-ink-800 border border-ink-600 flex items-center justify-center text-brass-300"><Icon className="w-5 h-5" /></span>
          <div><h3 className="font-semibold text-paper-50">{i + 1}. {h}</h3><p className="text-[15px] text-ink-200 leading-snug">{t}</p></div>
        </li>
      ))}
    </ol>
    <p className="text-sm text-ink-300 mt-3">Difficulty: Rookie has 4 cities and the easiest clues, Detective 5, Scholar 6 with the hardest clues. Your game saves after every move: close it any time and pick Continue.</p>
    <div className="flex gap-2 mt-3">
      {onTour && <button type="button" className="btn btn-brass flex-1" onClick={onTour}>Show me around</button>}
      <button type="button" className="btn btn-ghost flex-1" onClick={onClose}>Close</button>
    </div>
  </Sheet>
);
