# Brief 12: the first-attempt bar ("I expect more from my crack team")

Who: **every builder, on every task**, from a new game to a one-line fix, and the **lead** before anything ships.
Read it with `LESSONS.md` before you start. Andy, Dec 10–11, 2026: "I expect much better in first attempts", and after
the Lanternmoor kingdom map ("5 squares on an island"): "make sure future builders don't have to do it twice."

The rule: **nothing reaches Andy that a careful first-time player would call confusing, cluttered or cheap.** Passing
tests is the floor, not the bar. A second round costs Andy his evening; doing it right once is the job.

## Before you report (builder)

1. **Play it on a phone as a stranger would.** 390x664 portrait **and** 844x390 landscape, with touch emulation
   (`hasTouch`, `isMobile`). Do the thing you changed from the start, the way a new player would find it, with no
   test shortcuts. Then do the next thing a player would do after it.
2. **Look at every screenshot yourself, then fix and look again.** Don't describe what the code should show; open the
   picture and judge what it does show. Do at least **two rounds** on anything visual.
3. **Run the screen checklist** on each screenshot (all of these came back from Andy once):
   - Nothing covers the player, the target, a unit or a label: buttons, toasts, banners, cards. (Lanternmoor riding;
     Last Stand zoom buttons over an alien stack.)
   - **One message at a time.** Banners and toasts queue; never two texts drawn on top of each other. (Lanternmoor.)
   - **No keyboard letters on touch screens** ("Press E", "J", "⇧Q"): show the touch icon. (Lanternmoor.)
   - **The player always knows where to go next:** after every step, the next target, its arrow and its distance
     appear at once, on the screen and the minimap. (Lanternmoor: "I can't see where to go".)
   - Every tap target is **44 px or more**, and every tap does something visible. A first tap that silently waits for
     a second (tap-twice settings) counts as broken. (Pinwheel booking: "wasn't sure if it was going through".)
   - Nothing important is cut off ("Ride to the ta…"), wraps badly or hides behind the top bar.
   - Text reads at phone size: about 14 px or more on maps and cards, dark on light or light on dark, never grey on grey.
   - No big empty bands. A screen with 30% empty space is a layout bug.
4. **Controls must feel like the thing they control.** Reused systems keep their old feel unless you change it on
   purpose: a reskinned car is not a horse (Lanternmoor riding "is really weird": point-to-go, stop on release, no drift).
   Phone sound starts on the first tap and survives the iPhone silent switch.
5. **Variety is part of quality.** Anything the game generates (offers, quests, names, events) must not repeat back to
   back. Add a test that draws 50 in a row. (Pinwheel: "5-6 in a row for the same thing ... be more original".)
6. **Report honestly**, with screenshot paths, including what still looks weak. Never call placeholder art finished.

## Showpiece screens get art direction, not placeholders

Some screens are what a player remembers: the title screen, the cover, a world or kingdom map, a boss, a victory screen,
a shop front. For these, "it works" is not done.
- Before building, write three lines of art direction: what it should look like (a real-world reference, e.g. "the
  hand-drawn map inside a fantasy novel"), its signature details, and what would make it look cheap.
- Draw in code, rich and specific: texture, inked outlines, real shapes (coastlines, terrain symbols, illustrated
  buildings), labels in the game's lettering, a frame, small story details. **Flat boxes and plain fills are a fail.**
- Compare your screenshot side by side with the reference you named. If a stranger would say "placeholder", it is.

## Before it ships (lead)

- The lead looks at the builder's screenshots **as a first-time player**, against the checklist above, before every
  deploy. Function is not approval: the lead signed off the 5-square map because the zoom worked. Don't.
- **Showpiece screens also get a fresh reviewer** (a new agent that hasn't seen the build) who answers in one line:
  "Would this look at home in a finished game a family paid for?" Anything but yes goes back to the builder.
- If Andy corrects something, add it to `LESSONS.md` and, where a script could catch it, to the checklist above or a
  check, so the next builder never repeats it.
