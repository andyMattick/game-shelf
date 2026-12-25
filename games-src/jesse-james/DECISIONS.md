# Chasing Jesse James: judgement calls

Places where Andy's notes left a choice, or where a rule needed a number, and what the game does. Older calls are in
the README under each dated section (marked *choice*); this file starts with the Dec 21 balance fix.

## Gang v Gang, Dec 21, 2026 (weekly report of Dec 20: the one-gang game fell to gang 17%)

| Call | Why |
|---|---|
| Jobs keep Andy's Dec 20 crews: banks and trains 3, stagecoaches 2, store tills, saloons and ranch payrolls 1. `tests/traps.js` was changed to check these, not the jobs. | Andy, Dec 20: "Banks and trains should take 3, stagecoaches should take 2", plus the one-rider quick-cash jobs ("easier and more common to find single robbery locations"). The test still checked the Dec 19 rule ("most robberies are 1-2 people"), which Dec 20 replaced on purpose. It now checks each job's crew against its kind (`JOBS`), and that one-rider jobs are still the most common. |
| The getaway fund stays, at $300 a rider for rival gangs (`MONEY.fund`, unchanged), and **$100 a rider for one gang of six** (`MONEY.fundOne`), scaled to the chase's length: $600 for the full chase, $420 ($70 a rider) for the short chase (`fundPer`). | $300 a rider was tuned on rival gangs (two gangs of three, $900 each; the law wins 45-48%). The one gang has six riders, so it needed $1,800 before anyone could leave: the stash averaged about $1,500, so most games ended with nobody able to buy a fare (gang 17%, short chase 6.5%). Andy's rule (a gang-wide target first, then fares biggest stakes first) is kept; only the number changes for that mode. Between $50 and $150 a rider the one-gang result barely moves (36-40% with the old bot), so the lowest round number that still makes the gang save first was picked. |
| The one-gang bot pays witnesses only with a lawman one trail away, 30% of the time (was: two trails, 60%). Rival gangs keep the Dec 20 habit. | The bot spent about $250 a game silencing witnesses, which the posse bots never read, so the sims charged the gang for nothing and starved its fund. A human posse does read witnesses; this only stops the bot wasting money. Rival gangs were tuned with the old habit (both gangs pay alike), so they keep it. |
| The one-gang Jesse heads for the border once his stash is $200 (`GANG_STASH` 2, was 7, i.e. $700). | The Dec 19 number was bags (7) carried into dollars. Since Dec 20 Jesse only has a fare once the fund is full, so waiting for $700 on top kept him on the map with a ticket in his pocket. Rival gangs use their own `RIVAL_STASH`, unchanged. |
| `orderFlow` (gang-help.js) gives a bribe, a hand-over of money and a horse their own line instead of reading `legs`. | Dec 20 added bribe records to the gang's beats; anything reading every record as a ride crashed (`tests/gang-explain.js`). The game's own screens already skipped them, so a player could not hit it today, but the help function no longer depends on its callers being careful. |

**Not reached: the short chase for one gang.** It is 21-27% for the gang (400-game runs on several seeds), up from
6.5% but under the 30% aimed for. It was already 19% before the getaway fund, and no fund amount (even none) lifts it
past about 27%. Fewer posse horse tickets in the short chase (4 instead of 7) reached 29%, but that is a rule change
for that mode, not a fund tuning, so it was left for Andy.

- **One-gang mode stays hidden** (Andy, Dec 21, 2026: "Leave it hidden"). Setup offers rival gangs only. The one-gang mode is kept for old saves and the tests, so the weekly report should read its numbers as background, not as a problem players see.

## Gang v Gang explains itself, Dec 22, 2026 (`tell.js`)

| Call | Why |
|---|---|
| Every choice says what it does to you, and has a **Why?** that ends at how you win. Rules, odds and bots are unchanged. | Played as a first-time player on a phone: rides said how safe they were, but not what a stop did to the stash, the fund or the way out. Neither side saw how it stood on its own turn. |
| The posse is told "could be here", "nobody can be here" and "best guess", never a percentage. | The old numbers were wrong where it matters: over 60 bot games, stops a lawman could reach that showed about 76% held a rider 10% of the time. Careful riders keep out of reach. "Nobody" was never wrong. |
| A job says its posted pay and how often jobs pay it, not what this one will pay. A way out never names its place before it is bought. | Those are drawn when they happen, so telling them would leak what is to come. |
| The Gang v Gang tour no longer starts by itself, and the pop-up notes are off in that mode. Both sides' tours are in the ☰ menu. Classic is as it was. | They covered the choices, which now say the same things where you make them. |
| The words are made from the seat's own view each time and kept nowhere, and an open Why? closes when a curtain goes up. | On one device the next player must not read the last one's. |
| The next button in a Why? is the question itself ("What if one lands on me?"), 5 steps at most, and rounds left has none. | Andy, Dec 22: "does why always make sense?" Read aloud, some answers didn't follow from the one before. |

**Found, not changed:**
- One device with *three* people (both gangs and the posse) stops at the first curtain. After "We're the gang: show us",
  the second curtain never comes and nobody can move. `curtain()` calls `refresh()`, but only `onState()` raises the rival one.
- On one device, the card after your robbery opens on top of the curtain and is still there for the next player. It
  shows the stop you robbed and what your riders carry.
- `ui.js` has two functions named `bribeRow`; the Gang v Gang one replaces the classic one, so the hidden classic chase
  crashes on Jesse's own turn.

## Vs bots: Jesse's gang's last order is shown, Dec 24, 2026

Riding both gangs against bots, the screen turned to the Younger gang the moment Jesse's gang gave its last order of the
round. That order was never shown: no ride on the map, no ticket note, no robbery card (what the job paid). The screen
now turns when the order has played (`S.vgHold` in `ui.js`). Rules and bots are unchanged. Found by `tests/ux.js` once
it was brought up to date with rival gangs.

## Buttons that didn't explain themselves, and a band with only back trails, Dec 25, 2026

Found by `tests/tips.js` once it was brought up to date with Gang v Gang (it still played the classic chase, which setup
no longer offers). Rules, balance and bots are unchanged.

- **Watch** (Online tab) had no explanation. It now says: "Type a room code and look on without playing, even in the
  middle of a chase. You see what the posse sees: nobody's secrets."
- **Why?**, the **Share money** buttons ("Jesse → Frank") and the two buttons on a phone's report ribbon (**All
  reports**, **✕**) had none either; each has one now. The ribbon's two buttons were 34 px tall on a phone; they are 40,
  like every other button.
- **Only back trails left.** When lawmen stand on every stop a band could ride to, nothing on the map is lit and Best
  rides is empty, but the hint said "tap a lit stop or a ride in Best rides", the line under the map said "pick a band,
  then tap a lit stop", and the 💡 line said "Ride away: 0 rides are safe". Now the hint says "lawmen block every open
  trail, so nothing is lit. Tap ⬛ Back trail to light this band's secret trails", the line under the map says "no open
  trail for this band. Tap Back trail", the 💡 line names the back trail to take, and the Back trail button is ringed in
  gold and scrolled into view. *Choice*: the game does not switch Back trail on by itself (it spends a back trail from
  every rider in the band, so the player taps it). `GH.onlyBack` in `gang-help.js`; `needHi` in `index.html`.
- Not changed: the hidden classic chase has the same hint in the same spot (old saves only).

## Double ride dead end, How to play, and "rival" on your own gang, Dec 25, 2026

Found by `tests/learn-shots.js` (F01, F04) once it was brought up to date. The rules engine, balance and bots are unchanged.

- **Double ride never leads into a dead end.** With Double ride on, a first ride is lit and listed only if a second ride
  exists after it (`gangLegsNow` in `ui.js`). Before, a walk to a stop with no station was offered, and then nothing was
  lit, Best rides was empty and the dock said "pick the second ride: any ride but on foot"; only Undo worked. When some
  first rides are left out the hint says "A first ride with no second ride after it is not lit"; when none is left it
  says "no double ride from <stop>… Tap Double ride to turn it off"; and if a robbery on the first ride closes every
  second ride (recognized: no train or stagecoach), it says "no second ride from <stop>. Tap Undo first ride".
- **The second ride shows everything it may be**, back trails too, on the map and in Best rides, whatever the Back trail
  button says. Before, a walk-then-back-trail needed Back trail switched on between the two rides, and a back trail first
  with the button still on lit nothing for the walk.
- **The note says what the rules allow.** It said "on foot + horse, either order", but a walk leaves the horses behind
  (Andy's Dec 18 rule B), so walk-then-horse cannot be ridden. The note, the button's tip and How to play now say "a horse
  ride goes first: a walk leaves the horse behind". *For Andy*: if walk-then-horse should be allowed, that is a rule
  change in the engine (the horse would have to come along on a walk inside a double ride); it was not made.
- **How to play** had an internal note in it ("Andy, Dec 18") and still described the classic chase and one gang of six.
  It now describes the game setup offers: two rival gangs of three, five lawmen, each gang seeing only its own riders,
  the fund for a gang of three, the gangs taking turns at show-yourself rounds, and who wins (the law if neither leader
  gets away; otherwise the gang with more money away).
- **Riding both gangs against bots**, the strip called your other gang's riders "rival · whereabouts secret". The
  screen shows one gang at a time on purpose (each gang plays for itself; `tests/rival-noleak.js` checks it), so only the
  words changed: "your other gang · shown on its move". *For Andy*: showing both gangs at once to a player who rides
  both is a bigger change (the map, the cards and the no-leak test), not made.
