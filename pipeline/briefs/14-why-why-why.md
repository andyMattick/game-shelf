# Brief 14: why, why, why

Who: the **builder** of any game with more than one resource, more than one rival, or cards and events (stage 6c in
`README.md`). Andy, Dec 22, 2026, on CryoNation: "I look at cards that have events, but I don't get a clear tie in to my
resources or standing in the game if I choose a card over another? If I choose to affect 1 player over another?" and "I
want it to feel like I'm explaining the game to a 5 year old who can't stop asking why, why, why until I understand it
myself (turn off tutorial)."

Brief 06 tells a player **what to do next**. This one tells them **what is happening, what will happen, and why it
matters to them**, at the moment they choose. The reference is `games-src/cryonation-grid/tell.js` (the words, no screen
code) and the Why? sheet in its `ui.js`.

## First, ask if the game needs it
Play three turns on a phone. For each choice, write down what the screen says it does to **your** things and to **your
place in the game**. If you can always answer from the screen, stop: a small game doesn't need this.

## Build these
1. **Every choice says what it does to you, in numbers, before you pick it.** "You: +2 food, 5 → 7 points, 2nd → 1st",
   not "gain a green cube". Put the options side by side so they can be compared. Say "Nothing changes for you" when so.
2. **Choosing a player says what it does to each of them, and to you.** "Oduya loses 3 food and drops to 2nd. You lead."
3. **A Why? where a person would ask one:** on a choice, and on news that is a surprise. Not on plain facts ("6 rounds
   left", "$43 came in"). Each tap gives one short answer, and the last answer is how you win. **The next button is the
   question itself, never the bare word "Why?"**: "You stash $150." → *Why stash it?* → "It stays yours, even if you are
   caught." If you can't write the question a person would ask after that answer, the chain is wrong: change the answer,
   or go straight to how you win. Two good steps beat five padded ones; five is the most.
4. **A short recap when a round starts:** what changed for you and the cause, then what is coming. A Why? on the surprises.
5. **Your points and place are always on screen.**
6. **Name the big things and draw them.** If the rules talk about a volcano, the player sees a volcano with its name.
7. **No tutorial that starts by itself** once this is in. The game explains itself as it goes; the tour stays in the menu.

## Rules for the words
- One idea a sentence, everyday words, 15 words or fewer. If a 5 year old would ask "what's that?", say it another way.
- Real numbers from the engine, worked out by running the choice on a copy of the game. Never typed in by hand.
- Never tell a player what their seat can't see: no rival's secret goal, hand or hidden play, and no dice still to come.
  Say "might" with the odds when it is a chance.
- **Read every chain aloud, as the child.** Print them all (`T.steps`) with their questions and read them. Andy, Dec 22,
  2026: "does why always make sense?" It didn't: the tests passed, and some answers still didn't follow from the last one.
- An answer has to answer its question. "What if I lose it?" is "Then your cities go 6 → 5", not "It is a ★ city".
- Say a line that sounds like code in full: "points even out" → what goes up, what goes down, and what is left.
- Never name a wrong cause. If the engine can't say why, say what changed and stop.
- Fewer words, better ones. A new line replaces an old one; it doesn't join it.

## Tests: `tests/regress-tell-me.js` (red first, brief 13)
- Over whole bot games, every Why? ladder ends at how you win in 5 steps or fewer, repeats no line and no question, has a
  question of its own on every step (kept on the link between two answers), and has no line over the limit.
- Plain facts have no Why?. Name them in the test.
- These can't tell if a chain makes sense. Only reading it can.
- What a choice says it will do is what happens when it is played (for the parts that aren't chance).
- No leak: shuffle what the seat can't see, and the words must not change.
- Every recap cause is checked against the engine's own events.
- On a phone (393x672) in a browser: the numbers and the Why? are on screen, uncut and tappable, for each kind of choice.

## Gate
The tests above pass, and a fresh player (brief 07) can say, for three choices in a row, what each option would have done
to them and why they picked the one they did.

## Which games want it next (looked at on a phone, Dec 22, 2026)
| Game | Why |
|---|---|
| **State of the Onion** | The most like CryoNation: five States, six cards, long card text, and nothing says "this card wins you 5 votes". No source folder yet: bring one in first. |
| **Iron Fronts** | Done, Dec 22. The most rules. It gave battle odds, but not what a city or a purchase did for winning the war. |
| **Legions of Rome** | Two ways to win and many systems. Its advice says what to do; few choices say how your place changes. |
| **End of Track** | Route, land and payday choices play out rounds later: show each route's effect on cash and place. |
| **Outlaw Trail** | Job tags are good; the missing part is what a job does to the stash goal and the Marshal's distance. |
| **Chicken Math** | Markets and contracts: say what a bird is worth now, later, and why nobody wants it. |

Later, if a player gets lost: Last Fleet, Last Stand, Dead Reckoning, Pinwheel. Not needed: Jesse James, Treasure Chase
and Patriots' Road, whose choices already say what they do, and the short family games (Midnight Manor, Rust Runners,
Iron Veil, Strata Strike). The rest weren't played far enough to judge.
