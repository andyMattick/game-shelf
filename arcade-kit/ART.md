# Pictures for games: the shared art hook (`art.js`)

Every shelf game draws its pieces, maps and cards in code. `art.js` lets a game use a **picture** for any piece, card,
portrait or texture **that has a file**, and keep its code-drawn version for everything else. No file means no change.
A file that is missing or fails to load counts as no file: the game never shows a broken image.

Andy asked for it on Dec 3, 2026: he makes pictures in Adobe Firefly from prompts the agents write, names each one by
its art id (the order id), and sends them in. They go in the game's `art/` folder and get one line in its manifest.

## Where files go

```
games-src/<game>/
  art.js               copied from arcade-kit/art.js (never edited in the game)
  art/
    manifest.json      the list of pictures that have a file
    plane-falcons.png  the pictures themselves
```

`manifest.json` maps each art id to its file name in `art/`:

```json
{
  "plane-falcons": "plane-falcons.png",
  "plane-ravens": "plane-ravens.png"
}
```

- `{}` means no pictures: the game looks exactly as it does without the hook. Every game that carries `art.js` ships
  at least `{}` (with no manifest at all the browser logs one 404 on every load).
- Art ids are lower case letters, digits and dashes (`plane-falcons`, `card-roll-out`, `portrait-jesse`). The game's
  README lists the ids it understands.
- Files are `.png`, `.jpg`, `.webp` or `.svg`, inside `art/` (sub-folders are fine: `"cards/roll-out.png"`).
- Only listed files are fetched. A picture sitting in the folder but not listed is ignored, so add the line when the
  picture is ready.
- **Never commit placeholder or test pictures** into a game's `art/` folder. Tests make their own pictures in memory.

## Sizes and transparency

- **Pieces seen from above** (planes, ships, tokens): a transparent PNG, square, 256 or 512 pixels, the piece filling
  most of the square, centred, and pointing the way the game's code-drawn piece points (Sky Aces: nose to the right).
  The game rotates and scales it; it should not have a shadow of its own (the game adds one).
- **Cards and portraits:** a PNG or JPG at the card's shape (for example 512 x 720 for a tall card). Transparent
  corners if the card is rounded.
- **Textures for the 3D view** (ground, table, cloth): a square that is a power of two (512, 1024 or 2048) if it should
  repeat; other sizes work but are stretched, not tiled.
- Keep each file under about 500 KB. Phones load them on every visit.

## Turn it off: `?noart=1`

Add `?noart=1` to the game's address (for example `.../games/sky-aces/index.html?noart=1`) and the game ignores every
picture and fetches nothing from `art/`. Use it to compare the two looks, and to take screenshots of the code-drawn look.

## The API (for the agent wiring a game)

`art.js` is plain browser JavaScript like the rest of the kit (no build step). It sets `window.Art`:

| Call | What it gives |
|---|---|
| `Art.ready` | A promise that resolves once the manifest and its pictures have loaded or failed, or after 2 seconds, whichever is first. It never rejects. Nothing has to wait for it: play starts as usual. |
| `Art.has(id)` | `true` when that picture is loaded |
| `Art.img(id)` | The loaded `HTMLImageElement` (for `drawImage` on a 2D canvas), or `null` |
| `Art.url(id)` | Its URL for CSS backgrounds and `<img>`, or `null` |
| `Art.texture(gl, id, opts)` | A WebGL texture, made once per context and cached, or `null`. `opts`: `premultiply` (default `false`), `flipY` (default `false`), `repeat` (default `false`). Power-of-two pictures get mipmaps; other sizes are clamped with no mipmaps. It restores the bound texture and the unpack settings. |
| `Art.changed(fn)` | `fn()` runs each time a picture becomes ready, so the game can redraw anything it already drew in code (HUD icons, a setup screen). A picture that arrives after the 2 seconds still counts. |
| `Art.ids()` | The ids that are ready |
| `Art.off` | `true` with `?noart=1` |

The pattern everywhere is the same: ask for the picture, and if the answer is `null`, draw what the code drew before.

```js
const im = window.Art && Art.img('plane-' + squadron);
if (im) ctx.drawImage(im, -32, -32, 64, 64); else drawPlaneInCode(ctx, ...);
```

**WebGL blending.** The shelf's 3D views make their context with `premultipliedAlpha: false` and blend with
`gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)`, so the default (`premultiply: false`) is right for them. A game
that blends with `gl.ONE, gl.ONE_MINUS_SRC_ALPHA` asks for `{ premultiply: true }`. Pictures are top row first; pass
`{ flipY: true }` if the game's texture coordinates start at the bottom.

## How a game opts in

1. Copy `arcade-kit/art.js` into the game folder and load it in `index.html` before the renderer and `ui.js`:
   `<script src="art.js"></script>`.
2. Add `art/manifest.json` with `{}`.
3. Where the game draws a piece, card or texture that could have a picture, ask `Art.img` / `Art.url` /
   `Art.texture` for its id and keep the code-drawn version when the answer is `null`. If something is drawn once
   (an icon cached as a data URL, a setup screen), redraw it in `Art.changed`. List the game's art ids in its README.
4. Test it: a browser test that serves made-up pictures from memory (Playwright's `page.route`) and checks they are
   drawn, and that with `{}` the game draws exactly what `?noart=1` draws. `games-src/sky-aces/tests/art.js` is the
   model. Then rebuild the game on the shelf with `tools/add-game.sh` as usual (it copies `art.js` and `art/` along with
   the rest of the folder).

The pipeline's **kit** check (`pipeline/checks/run-all.mjs`) checks a game that carries `art.js`: it is loaded,
`art/manifest.json` exists, and every listed file is there. It warns when the game's copy differs from the kit's.

## Games that use it

| Game | Art ids | Used for |
|---|---|---|
| Sky Aces | `plane-falcons`, `plane-kestrels`, `plane-ravens`, `plane-hornets` (top-down biplane, nose right, transparent PNG) | The flat map's planes (turned to their facing, scaled, with a shadow cut from the picture), the HUD and side-pick plane icons, the title screen's planes. The 3D view keeps its 3D plane meshes. |

The other games get `art.js` when each one is opted in.

## Tests

- `node arcade-kit/tests/art-test.js`: the kit in a real browser (no manifest, empty, a listed file that 404s, files
  that load, textures, bad entries skipped, `?noart=1`, a slow picture and the 2 second limit).
- `node games-src/sky-aces/tests/art.js`: the Sky Aces pilot.
