# Blots: game design and specification

## 1. Introduction

Around 1992, my school friend Martin Bright wrote a game called Blots for the Acorn Archimedes. It was a two-player puzzle game: two blots, one blue and one red, had to work together to get out of each screen, digging through earth, pushing boulders and setting off bombs. A group of us designed screens for it, and we played it a lot.

This project pays homage to Blots, as a game for the web browser. This specification began as my best recollection of the game, helped by the screenshots in a [review of the PC version](https://sparcie.wordpress.com/2013/01/16/blots-for-dos/). Since then, I have been able to check the details against the original, so the numbers here are the original game's, and its graphics, screens and levels are included.

## 2. The game

Two players play together at one keyboard, each controlling one blot. Each level is a board of cells, filled with earth, walls, boulders and bombs. The aim is to get both blots off the board, by moving them off its edge, before the time runs out.

The two players have to cooperate: most levels need both blots, working together, to open a way out.

## 3. The board

The board is a grid of cells, 20 across and 15 down. Each cell holds one thing: empty space, an element (§4), or a blot.

There is no exit cell. A blot gets out by moving off the edge of the board from any cell on the edge. Most levels are walled in, so the way out has to be made, usually by blowing a hole in the wall.

## 4. Elements

Besides empty space, each element has four properties:

- **Explosive**: an explosion next to it sets it off.
- **Explodable**: an explosion destroys it, whether its own or a neighbour's.
- **Diggable**: a blot can move into it, digging it away.
- **Falls**: it falls whenever the cell beneath it is empty.

Two more follow from these. An element is **pushable** if it falls and cannot be dug, and it **explodes on impact**, when it lands or something lands on it, if it is explosive and cannot be dug.

| Element | Explosive | Explodable | Diggable | Falls | Pushable | Explodes on impact |
|---|---|---|---|---|---|---|
| Metal | No | No | No | No | No | No |
| Steel ball | No | No | No | Yes | Yes | No |
| Clay | No | No | Yes | No | No | No |
| Brick | No | Yes | No | No | No | No |
| Boulder | No | Yes | No | Yes | Yes | No |
| Earth | No | Yes | Yes | No | No | No |
| Sand | No | Yes | Yes | Yes | No | No |
| Square EMP | Yes | No | No | No | No | Yes |
| Round EMP | Yes | No | No | Yes | Yes | Yes |
| Dynamite | Yes | Yes | No | No | No | Yes |
| Bomb | Yes | Yes | No | Yes | Yes | Yes |
| Gunpowder | Yes | Yes | Yes | Yes | No | No |

The original game has only metal, brick, boulders, earth and bombs; the rest are extra elements for new levels. Blots themselves are moved by the players, and die in an explosion.

An EMP is explosive but not explodable: it goes off with the same blast as a bomb, but survives it, so it can go off again later. Gunpowder goes off only when an explosion next to it sets it off.

Round things move; square things do not.

## 5. Moving and pushing

A blot moves one cell at a time, up, down, left or right. Each move slides smoothly from one cell to the next, taking 8 frames. Holding a direction key keeps moving, one cell after another. A blot shows a short walking animation in the direction it moves, and a standing animation when it is still, changing picture every 2 frames.

A blot can move into an empty cell, or into anything diggable, such as earth, which it digs away. It cannot move into anything else, such as brick, metal or the other blot.

A blot can push anything pushable, such as a boulder or bomb, into an empty cell beyond it. It cannot push two in a row. Pushing works sideways, and also upwards: a blot under a boulder can lift it into an empty cell above. It cannot lift a stack of two.

## 6. Gravity

Anything that falls, such as a boulder or bomb, falls when the cell beneath it is empty, at a steady speed, the same as a blot moves. It does not roll off other things, and once it is falling it cannot be caught.

A blot can hold up a boulder or bomb by standing under it. If the blot walks away, the object falls into the cell the blot has left.

A falling boulder crushes a blot it lands on, unless the cell beneath the blot is empty, in which case the boulder pushes the blot down with it. A falling boulder sets off a bomb it lands on. A falling bomb explodes when it lands, whatever it lands on.

In general, anything that explodes on impact goes off when it lands, whatever it lands on; a round EMP survives this, and goes off each time it lands. Anything else that falls, including sand and gunpowder, lands as a boulder does: it sets off anything beneath it that explodes on impact, and otherwise crushes a blot beneath it or pushes it down.

## 7. Working together

The move that makes Blots a two-player game is the cooperative push: one blot holds a boulder (or bomb) up while the other pushes it sideways, and the first blot steps sideways underneath it, so that it never falls.

```
B o .        . B o
. R .   →    . . R
: : :        : : :
```

(`B` and `R` are the blots, `o` a boulder, `:` earth and `.` empty.)

Neither move works alone. If Red steps away without Blue pushing, the boulder falls into the cell Red has left. If Blue pushes without Red moving, the boulder falls from its new cell. This works because anything moving keeps hold of both the cell it is leaving and the cell it is entering until its move is complete, so the two moves only need to overlap: the second must start before the first has finished.

## 8. Explosions

An explosion destroys everything explodable in the 3 × 3 cells around the bomb, so in the original game everything except metal. It sets off anything explosive in that area, such as another bomb, so bombs can explode in a chain. It also destroys anything explodable moving through the area, sets off anything explosive moving through it, and kills any blot there, including one in the middle of a move. Anything moving that is not explodable keeps hold of both its cells (§7), so nothing else can move into its path.

An EMP goes off at most once a frame, so two EMPs side by side set each other off once, not forever.

A chain goes off one explosion at a time. Each explosion sets off the explosives lying around it in turn, column by column from the top left, and follows each to the end of its own chain before the next; then it sets off anything explosive moving through it.

While explosions are shown, the whole game freezes, timer included: 4 frames for each explosion, plus 2 for each one that sets off nothing lying around it, such as the last in a chain, so a chain of bombs makes a dramatic pause. Each explosion is shown small for 2 frames and then large, until the whole chain has finished. What it destroys stays on screen until it has been shown for 4 frames, and a bomb waiting its turn in a chain stays until its own explosion starts, so the chain can be seen spreading.

## 9. Getting out, and the end of a level

A blot on the edge of the board that moves outwards gets out: it plays an escape animation of 16 pictures, 2 frames each, where it stands, then disappears. The other blot carries on until it too has got out.

Each level has a time limit in seconds, counting down from when it starts. The level is over when both blots have gone, whether they got out, died or ran out of time. It is solved only if both got out. If one blot dies, the other carries on, but the level is lost.

Each blot can blow itself up where it stands, with the same blast as a bomb, to give up a level that has become impossible.

## 10. Controls

| | Blue blot | Red blot |
|---|---|---|
| Move | Arrow keys | W A S D |
| Self-destruct | Backspace and `\` together | Tab and `` ` `` together |

Keys are matched by their position on the keyboard, so W A S D are in the same place whatever the keyboard layout. The self-destruct keys are the ones beside Backspace and above Tab, as on the Archimedes keyboard; the title screen names them as they are labelled on the player's keyboard, where the browser can tell.

Escape goes back to the title screen.

## 11. The engine

The engine runs the game one frame at a time, at 50 frames per second. It is deterministic: given the same level and the same keys pressed on the same frames, it always gives the same result. It uses whole numbers only, with positions measured in 16 steps across a cell, moving 2 steps a frame. Up to 256 things can be moving at once, including the two blots.

Each frame runs in the same order:

1. Moving things move one step, and anything that reaches its cell stops there, landing if it was falling.
2. Gravity starts anything unsupported that falls, such as a boulder or bomb, falling.
3. Each player's keys start a move, a push or a self-destruct, Blue first.
4. The timer counts down.

Because the engine does not depend on a browser, it can also run in Node.js, for example on a server for online play. It can save its whole state and restore it, and a level attempt can be recorded as the list of moments when each player's keys changed, and replayed exactly.

## 12. Playing a game

The screen is the board, with a status bar beneath it showing the time left, the level's name and the score.

**The title screen.** Boulders drop onto a field of earth to spell BLOTS, and bombs drop among them and explode; the two blots walk round beneath a metal shelf; and a scroll text runs along the bottom, with the credits and instructions. From here:

- H shows the high-score table.
- K asks for a level's key, and starts a game at that level.
- E opens the level editor (§15).
- Any other key starts a game at the first level.

**Before each level**, a screen shows the level's number, name, time limit and key, with the score and lives so far, until a key is pressed.

**Scoring.** A game starts with 5 lives and no score. Solving a level adds the time left to the score and moves on to the next level. Failing it costs a life, and the level must be played again. Every 1000 points earns an extra life.

**The end of the game.** The game is over when the last life is lost, or after the last level, which shows a congratulations picture. A score good enough for the table of 10 high scores asks for the player's name; the table starts with the original's scores for AttoSoft, and is kept by the browser. Unless the last level was solved, the game then offers to continue, starting again with 5 lives and no score, from the level that was being played.

## 13. Themes

The game's look comes from a theme: a folder in `themes/` with a `theme.json`, which names the theme's files:

| File | Contents |
|---|---|
| `sprites` | The sprite sheet, below |
| `font` | 96 characters from space, 8 × 16 pixels each, 16 to a row, on a transparent background |
| `congrats` | The congratulations picture, 320 × 256 pixels |
| `scrolltext` | The title screen's scroll text |

A theme can name another theme that it `extends`, and takes any of these files that it does not have from that theme.

The sprite sheet has 16 × 16 pictures, 16 across and 6 rows down:

| Row | Pictures |
|---|---|
| 0 | Blue blot: standing, walking left, right, up and down, two pictures each |
| 1 | Red blot, the same |
| 2 | Blue blot escaping, 16 steps |
| 3 | Red blot escaping, 16 steps |
| 4 | Bomb (two pictures), boulder, brick, metal, earth, small explosion, large explosion, panel, empty |
| 5 | The extra elements (§4): steel ball, round EMP (two pictures), square EMP (two), clay, sand and falling sand, gunpowder (two) and falling gunpowder, dynamite (two) |

A sheet can stop after row 4, the rows of the original game's pictures. The extra elements are then shown as their map characters (§14), in the theme's font.

Animated elements alternate between their two pictures as a blot's animations do. Falling sand alternates between sand and falling sand, and falling gunpowder between gunpowder and falling gunpowder.

The empty picture is the board's background, repeated under everything on it, in line with the cells, on black. The other pictures are drawn over what is beneath them, which shows through their transparent pixels: the background, or an element under an explosion. A moving object's square is drawn back to the background first, so what it is leaving or entering does not show through it. The panel is the background for text, repeated across the screen; each of its rows must be a single colour, so that text can scroll across it.

There are three themes:

- **Original**, the default: the original game's graphics, by Martin Bright, as they were: opaque, on black.
- **Cats**: brown tabby cats in blue and red collars, who leave through a cat flap. The boulders are balls of yarn, the bombs are mice, earth is carpet, brick is cardboard boxes, metal is radiators, explosions are puffs of fur, and text sits on a wooden shelf. It takes its font, congratulations picture and scroll text from the original theme.
- **Extended**: the original graphics, with pictures in the same style for the extra elements. The boulder is brown, like the brick and earth, so that it can be told apart from the steel ball. Round things fall, square things do not, and dotted things can be dug. Sand and gunpowder are looser dots than earth and clay, and shift a pixel from side to side as they fall. Its pictures have transparent backgrounds, and a pixel of the escapes that the original leaves bright as the blot darkens darkens with it. It takes everything else from the original theme.

## 14. Levels

Levels come in collections: a folder in `levels/` with a `levels.json` file, which gives the collection's name and its levels. Each level has a name, a time limit of 1 to 999 seconds, a map of 15 rows of 20 characters and, optionally, a key of eight capital letters, which must be different for each level in the collection:

| Character | Element |
|---|---|
| `.` | Empty |
| `:` | Earth |
| `=` | Brick |
| `#` | Metal |
| `o` | Boulder |
| `*` | Bomb |
| `@` | Steel ball |
| `;` | Clay |
| `,` | Sand |
| `%` | Gunpowder |
| `!` | Dynamite |
| `E` | Square EMP |
| `e` | Round EMP |
| `B` | Blue blot |
| `R` | Red blot |

Each blot starts in at most one place. A level can leave out one of the blots, in which case only one blot needs to get out, but it must have at least one.

There are two collections:

- **Original**, the default: the original game's 100 levels, designed by the Blots contributors.
- **Sample**: one level, "Meow, purr, hiss, yowl", which can only be solved by carrying a bomb across a chasm with the cooperative push (§7).

Each collection has its own high-score table.

## 15. The level editor

The editor works on your own collection of levels, which the browser keeps. It starts with a new level: metal round the edge, earth inside, and the two blots side by side in the middle. It shows one level at a time, with eight things to draw with below it: empty space, the original game's elements and the blots, or, on a second page, empty space and the extra elements, each in the place of the original element it is most like. It opens on the last of your levels, and levels are added after the one being edited, so they go at the end unless you have moved to another level, whether they are new, copied, from a file, or from a link (§16). Each of your levels has a key, made up of random letters when the level is added, unless it brings a key that none of your other levels has.

- Clicking or dragging on the board draws the chosen element, and the right button draws empty space. Drawing a blot moves it, since each blot starts in one place.
- 1 to 8, or clicking below the board, chooses what to draw, and Tab changes page.
- Left and Right go to the previous or next level, and with Shift they move the level earlier or later in the collection.
- N adds a new level after this one, D adds a copy of it with a new key, and X removes it.
- R renames the level, L sets its time limit, and K changes its key. Names are up to 30 characters, in the font's printable ASCII.
- U undoes the last change, as far back as when the page was opened, and Y redoes a change that was undone, until another change is made.
- T tries the level, once, and says whether it was solved.
- S copies a link to the level (§16), or puts it in the address bar if the browser does not allow copying.
- E saves your levels as a `levels.json` file, in the same form as the collections in `levels/`. I adds the levels from such a file after the current level.
- P plays your levels as a game, with `?levels=local`.
- H lists these keys, and Escape goes back to the title screen.

Every change is saved as it is made. A level can be saved while it cannot yet be played, but it cannot be tried or shared, and a game of your levels leaves it out.

## 16. Links

The page's address chooses the theme and the levels, and can start at a level:

- `?theme=cats` uses the cats theme instead of the original, and `?theme=extended` the extended theme.
- `?levels=sample` plays the sample collection instead of the original, and `?levels=local` plays your levels from the editor.
- `#key=PREENING` starts a game at the level with that key. While a game is being played, the address shows the current level's key, so it can be shared, as in "try this one!"
- `#level=…` offers a single level, shared from the editor, to try and to add to your levels. If one of your levels already has the same name, time limit and map, it offers to edit that one instead.

A shared level is written in bytes, then in base64url without padding:

| Bytes | Contents |
|---|---|
| 1 | The format's version: 1 |
| 2 | The time limit in seconds, low byte first |
| 1 | The length of the name, in bytes |
| As given | The name, in UTF-8 |
| 300 | The map, row by row from the top, each cell the character code of its map character |

A shared level has no key, since keys belong to collections.

## 17. Still to come

- Online play, and touch controls for phones and tablets.
- More themes.
