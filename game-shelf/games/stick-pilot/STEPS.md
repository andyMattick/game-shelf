# The 15 steps (pipeline/STEPS.md): The Front, biplanes, and Watch. 2026-12-24
The older parts of Stick Pilot were made before this list. These lines are about what changed.

1. Questions: done 2026-12-24, Andy got a plan with four picks and answered "Make sure stick man has AA guns". Everybody flies at the same time.
2. Design: done 2026-12-24, every rule and number in BIPLANES.md
3. Build: done 2026-12-24, alone against bots (eight days), online for two to six, pause, saved days and medals, phone and computer
4. Balance: done 2026-12-24, 1,000 battles between bots: Larks 509, Crows 454, 37 draws. Found: a squadron with guns only lost 10 to 49 against bombs, so guns only now means two guns; no load earns more than 59% of the points against another. Ground guns and crashes in the air were toned down first
5. Looks: done 2026-12-24, somebody who didn't build it judged 16 pictures (computer 6, phone 7 of 10). Fixed: "You" over your own plane, a big flag on every target, larger planes, fewer messages at once, trees off the guns, readable dials on a phone
6. Explains itself: done 2026-12-24, one line always says the next thing to do, the button for it lights up, and the line is tested for what it says in each spot
7. Less waiting: done 2026-12-24, nobody waits for anybody; 85% of a battle is flying, numbers in README under "Waiting"
8. Why, why, why: done 2026-12-24, each load says what it earns, every score says who did it, and the end of a battle says what the winners won it with
9. Fresh eyes: done 2026-12-24, two people who had never seen it each played a whole battle from the screen alone (29 to 18 and 50 to 16). 17 "I got lost" written down. Both would play the second day
10. Fix: done 2026-12-24, a failing check first for the rules and the buttons: photos lost when choosing the next load, left and right swapped on the way home, the nose pushed when the view changed under a held button, "look down now" too late or past the targets, no word about ground guns on the way home, a burst balloon that filled the sky for 30 seconds. For next time: the quiet minute out and back is still long, and Left stands above Right
11. Every test: done 2026-12-24, all of tests/ on the finished version. pipeline/checks/run-all.mjs (not on the shelf yet) still says no to two older things: no standard engine API (this is a flying game, not turns), and no no-peek test (nothing is hidden in it)
12. Ship: done 2026-12-24, version 16, and version 17 (cars on the road) the same day; the live files were compared with the tested ones byte for byte
13. Andy plays: next
14. Weekly report: next
15. Unity-ready: done 2026-12-24, aces-rules.js has no page, clock or network in it; the same seed gives the same battle, and one saved in the middle goes on exactly the same (both tested)

## Again for a change: cars on the road (2026-12-24)
Andy: "And the dull stretch in stick". Steps 4 to 12 again, for what changed.

4. Balance: 750 battles between bots on the finished rules: Larks 377, Crows 348, 25 draws. The beginner's curve is where it was: 96, 71, 75, 50, 46, 35, 42, 33 days won in a hundred. BIPLANES.md, "Why cars"
5. Looks: somebody who didn't build it gave phone 7, computer 5, phone sideways 6. The computer mark was for the yellow line lying on your own plane. Fixed, and tested on all three: the line sits on the side you fly to, cars stand in front of everything with a name tag, one row at the top on a phone held sideways
6. Explains itself: "Their car on the road! Nose down, shoot, pull up", only when you are low enough to see it and nobody is in front of you; then "Pull up now!"
7. Less waiting: 31% of the flying had nothing in reach, now 8%
8. Why, why, why: the points list on the front page has cars; the end says what they earned
9. Fresh eyes: a first-time player, one whole battle from the screen alone, won 49 to 22. The cars were "the best part of the trip". Still dull: climbing, because above 400 feet the ground left the picture
10. Fix, a failing check first: the camera pulls back as you climb, so the road stays in view; "Too slow: nose down" just above your own field, which made them crash with nine points aboard; no warning of ground guns with photos aboard; "engine on" when it was on already; "engine off to stop" on takeoff; a car call when no car could be seen. Also: a bomber you shot down now burns and dives; "look down" pressed a moment early still counts
11. Every test: all of tests/ on the finished version

## Again for a new battle: They Came for the Cows (2026-12-26)
Andy: aliens come down on the cities, "blowing up buildings, taking people, cows, etc. and we are fighting back with our planes". All steps again.

1. Questions: done 2026-12-26, Andy answered five: same side, a clock on the beam with a narrow window for a plane, cities build planes at a set time into a pool for everyone, eight minutes, harder maps
2. Design: done 2026-12-26, every rule, number and reason in COWS.md, with a list of what changed while building
3. Build: done 2026-12-26, four maps, alone with bots or online for two to six, phone and computer. The flight rules are the ones of The Front
4. Balance: done 2026-12-26, 1,000 battles a map between bots with one careful beginner: The Farm 61, The Coast 41, The Mountains 31, The Big City 20 won in a hundred. Six beginners: 66, 53, 30, 27. A team with one trick loses. The table is in COWS.md
5. Looks: done 2026-12-26, somebody who didn't build it marked phone 7, computer 7, sideways 5; after the fixes a second one gave 8, 9 and 7
6. Explains itself: done 2026-12-26, one line always says the next thing to do, tested in every state the bots reach on all four maps
7. Less waiting: done 2026-12-26, everybody plays at once. Without a plane: 5 seconds with spares, 40 at the most without (bots, 200 battles a map; before the fix the worst was 328)
8. Why, why, why: done 2026-12-26, five questions on the page of maps, each ending in how you win; the last page says what took the cities and what to do about it
9. Fresh eyes: done 2026-12-26, two first-time players, eight battles, four won. The first found the ground gun dull and the friends too polite; the second had fun and would ship it. Most of the flying was done by a script pressing the buttons: how hard it is for a person's thumbs is for Andy to find out
10. Fix: done 2026-12-26, a failing check first for the rules and the words. Waits, friends, a reason to jump, end pictures; then: advice that matches what took the cities, "too slow" says how to get in, "get out" says why, no blink of empty sky when the panel changes height
11. Every test: done 2026-12-26, all of tests/ on the finished version
12. Ship: done 2026-12-26, version 18; the live files are compared with the tested ones
13. Andy plays: next
14. Weekly report: next
15. Unity-ready: dropped by Andy, 2026-12-25: "Ignore the unity check for all."
