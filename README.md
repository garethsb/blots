# Blots

A two-player cooperative puzzle game for the web browser, in homage to **Blots**, written by Martin Bright for the Acorn Archimedes around 1992. There is a [review of the PC version, with screenshots](https://sparcie.wordpress.com/2013/01/16/blots-for-dos/), on the sparcie blog.

Two blots, one controlled by each player at the same keyboard, have to work together to get off the board before the time runs out, digging through earth, pushing boulders and setting off bombs. There are 100 levels, from the original game. The design is in [`blots.md`](blots.md).

## Running the game

You need [Node.js](https://nodejs.org/) and npm.

```
npm install
npm run dev
```

Then open the address it prints, normally <http://localhost:5173/>. Add `?theme=cats` to the address to play with cats instead of blots, and `?levels=sample` to play the sample level instead of the original 100. Use `&` to choose both: `?theme=cats&levels=sample`.

## Controls

| | Blue blot | Red blot |
|---|---|---|
| Move | Arrow keys | W A S D |
| Self-destruct | Backspace and `\` together | Tab and `` ` `` together |

Get both blots off the edge of the board before the time runs out. On the title screen, press H for the high scores, K to type a level's key, or any other key to start. Escape goes back to the title screen.

Each level has a key, shown before the level starts. While you play, the address ends with the level's key, such as `#key=PREENING`, so you can send a friend a link to the level you are stuck on.

## Tests

```
npm test
npm run typecheck
```

GitHub Actions runs the type checks, the tests and the build for every push and pull request.

To save pictures of the themes and the screens, set `BLOTS_SNAPSHOTS` to a folder when running the tests, for example `BLOTS_SNAPSHOTS=snapshots npm test`.

## Building

```
npm run build
npm run preview
```

`npm run build` type-checks the code and writes a static site to `dist/`, including the themes and levels.

## Project layout

| Path | Contents |
|---|---|
| `src/engine/` | The game engine: the rules, the simulation, level collections and input logs. It has no dependency on a browser, and Node.js can run it directly, without building. |
| `src/web/` | The web page: the screens, drawing, themes, the keyboard and high scores |
| `themes/` | The graphics, one folder for each theme |
| `levels/` | The levels, one folder for each collection |
| `tools/` | Tools that draw the cats theme and export the original game's files |
| `test/` | Tests |
| `blots.md` | The design and specification |

## Credits

Blots was written by Martin Bright in 1992. Its levels were designed by the [Blots contributors](levels/original/CONTRIBUTORS.md).

This version is by Gareth Sylvester-Bradley, with the help of Martin Bright.

## Licences

The code is copyright (c) 2026 Gareth Sylvester-Bradley, and is licensed under the [Apache License, Version 2.0](LICENSE).

The graphics and the levels are not code, and are licensed separately, as described in the `LICENSE.md` file in each folder:

| Folder | Copyright | Licence |
|---|---|---|
| `themes/original/` | Martin Bright | [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/) |
| `themes/cats/` | Gareth Sylvester-Bradley | [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/) |
| `levels/original/` | The Blots contributors | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| `levels/sample/` | Gareth Sylvester-Bradley | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
