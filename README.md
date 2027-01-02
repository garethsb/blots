# Blots

A two-player cooperative puzzle game for the web browser, in homage to **Blots**, written by Martin Bright for the Acorn Archimedes around 1992. There is a [review of the PC version, with screenshots](https://sparcie.wordpress.com/2013/01/16/blots-for-dos/), on the sparcie blog.

Two blots, one controlled by each player at the same keyboard, have to work together to get off the board before the time runs out, digging through earth, pushing boulders and setting off bombs. There are 100 levels, from the original game. The design is in [`blots.md`](blots.md).

**Play it at <https://garethsb.github.io/blots/>.** Add `?theme=cats` to the address to play with cats instead of blots, and `?levels=sample` to play the sample level instead of the original 100. Use `&` to choose both: `?theme=cats&levels=sample`.

<img src="screenshots/original-level1.gif" alt="Level 1, A simple starter, being solved by both blots" width="50%">

## Running the game locally

You need [Node.js](https://nodejs.org/) and npm.

```
npm install
npm run dev
```

Then open the address it prints, normally <http://localhost:5173/>.

## Controls

| | Blue blot | Red blot |
|---|---|---|
| Move | Arrow keys | W A S D |
| Self-destruct | Backspace and `\` together | Tab and `` ` `` together |

Get both blots off the edge of the board before the time runs out. On the title screen, press H for the high scores, K to type a level's key, E for the level editor, or any other key to start. Escape goes back to the title screen.

Each level has a key, shown before the level starts. While you play, the address ends with the level's key, such as `#key=PREENING`, so you can send a friend a link to the level you are stuck on.

## Making levels

Press E on the title screen to open the level editor. Draw with the mouse, choosing what to draw from the row below the board, and Tab for a second row of extra elements: steel balls, clay, sand, gunpowder, dynamite and EMPs. Press H in the editor for its keys. Your levels are kept by your browser; add `?levels=local` to the address to play them as a game.

Press S to share a link to the level you are editing, which opens it for your friend to try or add to their own levels. Press E to save all your levels as a `levels.json` file, and I to add the levels from one.

## Tests

```
npm test
npm run typecheck
```

GitHub Actions runs the type checks, the tests and the build for every push and pull request, and publishes each push to `main` on GitHub Pages.

To save pictures of the themes and the screens, set `BLOTS_SNAPSHOTS` to a folder when running the tests, for example `BLOTS_SNAPSHOTS=snapshots npm test`. To save an animated GIF of each solved level, such as `screenshots/original-level1.gif`, set `BLOTS_VIDEOS` in the same way.

## Building

```
npm run build
npm run preview
```

`npm run build` type-checks the code and writes a static site to `dist/`, including the themes and levels.

## Project layout

| Path | Contents |
|---|---|
| [`src/engine/`](src/engine/) | The game engine: the rules, the simulation, level collections, links to levels and input logs. It has no dependency on a browser, and Node.js can run it directly, without building. |
| [`src/web/`](src/web/) | The web page: the screens, the level editor, drawing, themes, the keyboard and high scores |
| [`themes/`](themes/) | The graphics, one folder for each theme |
| [`levels/`](levels/) | The levels, one folder for each collection |
| [`tools/`](tools/) | Tools that draw the cats and extended themes and export the original game's files |
| [`test/`](test/) | Tests |
| [`screenshots/`](screenshots/) | Pictures for this README |
| [`blots.md`](blots.md) | The design and specification |

## Credits

Blots was written by Martin Bright in 1992. Its levels were designed by the [Blots contributors](levels/original/CONTRIBUTORS.md).

This version is by Gareth Sylvester-Bradley, with the help of Martin Bright.

## Licences

The code is copyright (c) 2026 Gareth Sylvester-Bradley, and is licensed under the [Apache License, Version 2.0](LICENSE).

The graphics and the levels are not code, and are licensed separately, as described in the `LICENSE.md` file in each folder:

| Folder | Copyright | Licence |
|---|---|---|
| [`themes/original/`](themes/original/) | Martin Bright | [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/) |
| [`themes/cats/`](themes/cats/) | Gareth Sylvester-Bradley | [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/) |
| [`themes/extended/`](themes/extended/) | Martin Bright and Gareth Sylvester-Bradley | [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/) |
| [`levels/original/`](levels/original/) | The Blots contributors | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| [`levels/sample/`](levels/sample/) | Gareth Sylvester-Bradley | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |

The screenshots in [`screenshots/`](screenshots/) show graphics from [`themes/`](themes/) and levels from [`levels/`](levels/), and are covered by those folders' licences.
