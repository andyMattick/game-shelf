# A Very Unconventional Thief

Sam Mattick's game: a first-person night in someone else's house, with a list of ten things to take before he comes home at midnight.

The first commit in this folder is Sam's game exactly as he made it. Everything after that is listed below.

## Andy's Dec 20 layers (approved list)

- **Break-in.** The night starts in the yard and the house is locked. One window (seeded) is unlatched; the others rattle when you try them. The front door lock can be picked (hold E, 5 s, progress is kept if you stop). One night in four the front door was never locked.
- **More floors, varied houses.** Every house now has a roof. Each night's house has a cellar, an attic, or both (a third each, chosen by the seed). The cellar trapdoor in the laundry is padlocked and the key, on a red tag, is hidden somewhere on the ground floor. The attic ladder pulls down from the hall ceiling; it is loud, and he notices it hanging there. Each extra floor holds one thing from the list and one hiding place (the coal bin, the steamer trunk).
- **Lockpick.** Also opens the one inside door he sometimes keeps locked (3.5 s).
- **Oiled hinges.** R oils the door you are looking at (three squirts per night); an oiled door opens and closes almost silently.
- **The dog.** A crate in one of five rooms (seeded). It sleeps until you come close (closer if you crouch, much further if you run) or shine the light in its eyes, then barks. He hears the barking when he is home; the neighbours do when he is not.
- **The neighbours.** A flashlight in a front or side window, or moving about the yard, gets noticed. Each sighting lights a window across the road. Three and they call the police: a siren comes up the road and the night ends 45 s later if you are still there.
- **He follows you between floors.** The owner has a walking grid for each floor and uses the trapdoor and the ladder, both when chasing you and when searching.
- **Ways out.** The front door, the window you came in by, or walking away from the house.

## Files

`js/floors.js` builds the roof, cellar, attic and dog crate (loaded after `house.js`). `js/layers.js` holds the break-in, tools, dog, neighbours and police (loaded after `game.js`). Colliders carry a floor level (`lvl`: 0 ground, -1 cellar, 1 attic); the other files have small hooks for that.

## Shelf basics (Dec 20)

- Title without "(Copy)", and "A game by Sam Mattick" on the title screen and the shelf card.
- The debug menu ("ghoul") is gone; the spider form stays in the code, switched off. `DBG` is left as plain switches for automated checks.
- three.js r128 is served from `vendor/three.min.js` instead of a CDN. Fonts still come from Google Fonts, like other shelf games, and fall back to Georgia.
- `config.js` loads first; a "← The shelf" link shows when it runs under `/games/`; each night's result goes to the score pad (`arcade:result`, the thief against the owner).
- On a touch-only device the title screen says it needs a keyboard and mouse.

## Not done

- Touch controls for phones and tablets.
- Pause, save and come back (`save.js`): a night is about ten minutes and real-time, so there is no mid-night save yet.
- The house rules' 1,000 bot games and two-tab online test do not apply (one player, no bots, no online play).
