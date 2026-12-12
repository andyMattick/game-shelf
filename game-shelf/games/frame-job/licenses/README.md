# Licences and credits

| What | Where it is | Licence |
|---|---|---|
| React and React DOM 19 (with their scheduler) | bundled into `ui.js` | MIT, Meta Platforms, Inc. (`react-MIT.txt`, `react-dom-MIT.txt`) |
| Tailwind CSS v4 base styles | compiled into `ui.css` | MIT, Tailwind Labs (`tailwindcss-MIT.txt`) |
| Game Shelf kit: `net.js`, `save.js`, `lobby.js` | copied unchanged | Andy Mattick's own |
| The game: rules, bots, screens, sounds | `engine.js`, `bots.js`, `help.js`, `data.js`, `src/` | Andy Mattick's own (ported from his Google AI Studio build) |

**No outside libraries are left from the original build:** `lucide-react` icons were replaced by our own small SVG icons
(`src/icons.tsx`), `canvas-confetti` by a 20-line canvas burst (`src/confetti.ts`), and `motion` was listed but never
used. Nothing is loaded from a CDN, no fonts are downloaded (system serif and sans fonts only), and the game makes no
network calls except the shelf's own online rooms.

**Pictures.** Every artwork, the museum hall on the title screen and the cover are drawn in code. No photographs are
used: the original build hot-linked Wikimedia images, and some of those works (and most photographs of sculptures)
are not public domain, so all of them were replaced by our own drawings in the spirit of each piece. The original's
Wikipedia text excerpts (CC BY-SA) were dropped too; the facts shown (title, artist, year, medium, where it hangs, a
fun fact) are Andy's own text from the original game.
