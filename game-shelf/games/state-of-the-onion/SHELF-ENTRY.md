# Shelf entry for State of the Onion

**State of the Onion is Andy Mattick's game** (his claude.ai artifact). The shelf credits Andy by default, so the entry
has no `by` field. The game's menu says "A game by Andy Mattick", and so do the cover and the README.

Folder: `sh tools/add-game.sh /home/claude/state-of-the-onion/shelf state-of-the-onion so` (from `game-shelf/`), then
copy `cover.jpg` (also at `/home/claude/state-of-the-onion/covers/state-of-the-onion.jpg`) to `covers/state-of-the-onion.jpg`.
For the repo's `games-src/`, copy the folder as `games-src/state-of-the-onion/` (everything but `tests/shots/`).

## games.js entry

```js
  {
    id: 'state-of-the-onion', prefix: 'so', name: 'State of the Onion', players: '5 candidates: 1 to 5 people, bots fill the rest', time: 'about 25 to 40 minutes', band: '#1e3a5f',
    blurb: 'Five vegetables run for President. Each round five States open, each wanting something different on three silly issues. Play your cards face down, win States and Regions, nudge the count if you dare (and roll for fraud), and form a coalition or go it alone.',
    how: 'Play against four CPU candidates, pass one device around, or online with a room code.',
    added: '2026-12-12'
  },
```

## README table row

```
| State of the Onion | `games/state-of-the-onion` | Andy's card game of vegetable politics for 5: five States a round, issues with Anti, Neutral and Pro stances, face-down plays, a Debate with one shared action, the Token Nudge (pay, then roll for fraud), a Consolidation merge after Round 1 (or Chaos mode), region bonuses, and the Onion Patch map; vs 4 CPU candidates, pass and play, or online with the Chair running the bots |
```

## What's new

Suggested commit line: `Add State of the Onion: Andy's vegetable election card game, vs bots, pass and play or online`
Then run `node game-shelf/tools/whats-new.mjs` and commit `updates.js`.

## Notes

- Room prefix: `so` (free in games.js as of Dec 12, 2026). Rooms are `so-room-<CODE>`; the save is `arcade:save:so`.
- Results: `arcade:result` with `game: 'state-of-the-onion'`, `mode` `bots` / `pass` / `online`, `rounds: 5`; every
  member of the winning coalition gets `won: true`; `place` is their coalition's place; `score` is personal votes.
- Hands are hidden by the screens only (the kit has no private state); see README.md, "Hidden hands".
- Two rules decisions for Andy are listed in README.md ("Term Limits Scare" and "Cold Snap" now apply).
