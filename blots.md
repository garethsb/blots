# Blots: game design and specification

## 1. Introduction

Around 1992, my school friend Martin Bright wrote a game called Blots for the Acorn Archimedes. It was a two-player puzzle game: two blots, one blue and one red, had to work together to get out of each screen, digging through earth, pushing boulders and setting off bombs. A group of us designed screens for it, and we played it a lot.

This project pays homage to Blots, as a game for the web browser. This specification is based on my best recollection of the game, helped by the screenshots in a [review of the PC version](https://sparcie.wordpress.com/2013/01/16/blots-for-dos/). Where I am unsure of a detail, such as the exact size of the board or how long an animation takes, the specification says so, and the game uses a placeholder value, marked *to be confirmed*, until it can be checked.

## 2. The game

Two players play together at one keyboard, each controlling one blot. Each level is a board of cells, filled with earth, walls, boulders and bombs. The aim is to get both blots off the board, by moving them off its edge, before the time runs out.

The two players have to cooperate: most levels need both blots, working together, to open a way out.

## 3. The board

The board is a grid of cells, 20 across and 15 down (*to be confirmed*). Each cell holds one thing: empty space, an element (§4), or a blot.

There is no exit cell. A blot gets out by moving off the edge of the board from any cell on the edge. Most levels are walled in, so the way out has to be made, usually by blowing a hole in the wall.

## 4. Elements

| Element | Moves | Falls | Destroyed by explosions | Notes |
|---|---|---|---|---|
| Empty | — | — | — | Space to move through |
| Earth | No | No | Yes | A blot digs it away by moving into it |
| Brick | No | No | Yes | A wall that blots cannot dig |
| Metal | No | No | No | A wall that nothing destroys |
| Boulder | Pushed | Yes | Yes | Crushes a blot it falls on |
| Bomb | Pushed | Yes | Yes, and it explodes | Explodes when it lands after a fall, or when a boulder lands on it |
| Blue and red blots | By the players | No | Yes, and they die | |

Round things move; square things do not.

## 5. Moving and pushing

A blot moves one cell at a time, up, down, left or right. Each move slides smoothly from one cell to the next, taking the same time. Holding a direction key keeps moving, one cell after another. A blot shows a short walking animation in the direction it moves, and a standing animation when it is still.

A blot can move into an empty cell, or into earth, which it digs away. It cannot move into brick, metal or the other blot.

A blot can push a boulder or bomb into an empty cell beyond it. It cannot push two in a row. Pushing works sideways, and also upwards: a blot under a boulder can lift it into an empty cell above. It cannot lift a stack of two.

## 6. Gravity

A boulder or bomb falls when the cell beneath it is empty, at a steady speed, the same as a blot moves. It does not roll off other things, and once it is falling it cannot be caught.

A blot can hold up a boulder or bomb by standing under it. If the blot walks away, the object falls into the cell the blot has left.

A falling boulder crushes a blot it lands on, unless the cell beneath the blot is empty, in which case the boulder pushes the blot down with it. A falling boulder sets off a bomb it lands on. A falling bomb explodes when it lands, whatever it lands on.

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

An explosion destroys everything in the 3 × 3 cells around the bomb, except metal. It sets off any other bomb in that area, so bombs can explode in a chain. It also destroys anything moving through the area, and kills any blot there, including one in the middle of a move.

While explosions are shown, the whole game freezes, timer included, for a short time for each bomb (*to be confirmed*), so a chain of bombs makes a dramatic pause. Each explosion is shown small and then large.

## 9. Getting out, and the end of a level

A blot on the edge of the board that moves outwards gets out: it plays an escape animation where it stands, then disappears. The other blot carries on until it too has got out.

Each level has a time limit in seconds, counting down from when it starts. The level is over when both blots have gone, whether they got out, died or ran out of time. It is solved only if both got out. If one blot dies, the other carries on, but the level is lost.

Each blot can blow itself up where it stands, with the same blast as a bomb, to give up a level that has become impossible.

## 10. Controls

| | Blue blot | Red blot |
|---|---|---|
| Move | Arrow keys | W A S D |
| Self-destruct | Backspace (*to be confirmed*) | Tab (*to be confirmed*) |

Keys are matched by their position on the keyboard, so W A S D are in the same place whatever the keyboard layout.

## 11. The engine

The engine runs the game one frame at a time, at a fixed number of frames per second (*to be confirmed*). It is deterministic: given the same level and the same keys pressed on the same frames, it always gives the same result. It uses whole numbers only, with positions measured in steps across a cell.

Each frame runs in the same order:

1. Moving things move one step, and anything that reaches its cell stops there, landing if it was falling.
2. Gravity starts any unsupported boulder or bomb falling.
3. Each player's keys start a move, a push or a self-destruct, Blue first.
4. The timer counts down.

Because the engine does not depend on a browser, it can also run in Node.js, for example on a server for online play. It can save its whole state and restore it, and a level attempt can be recorded as the list of moments when each player's keys changed, and replayed exactly.

## 12. Themes

The game's look comes from a theme: a folder in `themes/` with a `theme.json` and a sprite sheet, `sprites.png`, of 16 × 16 pictures, 16 across and 5 rows down:

| Row | Pictures |
|---|---|
| 0 | Blue blot: standing, walking left, right, up and down, two pictures each |
| 1 | Red blot, the same |
| 2 | Blue blot escaping, 16 steps |
| 3 | Red blot escaping, 16 steps |
| 4 | Bomb (two pictures), boulder, brick, metal, earth, small explosion, large explosion |

Pictures are opaque, on black. The only theme so far is a proof of concept, **Cats**: brown tabby cats in blue and red collars, who leave through a cat flap. The boulders are balls of yarn, the bombs are mice, earth is carpet, brick is cardboard boxes, metal is radiators, and explosions are puffs of fur.

## 13. Levels

Levels come in collections: a folder in `levels/` with a `levels.json` file, which gives the collection's name and its levels. Each level has a name, a time limit in seconds and a map of 15 rows of 20 characters:

| Character | Element |
|---|---|
| `.` | Empty |
| `:` | Earth |
| `=` | Brick |
| `#` | Metal |
| `o` | Boulder |
| `*` | Bomb |
| `B` | Blue blot |
| `R` | Red blot |

A level can leave out one of the blots, in which case only one blot needs to get out.

## 14. To be confirmed

These values are placeholders, in `src/engine/rules.ts` and `src/web/keyboard.ts`:

| Value | Placeholder |
|---|---|
| Board size | 20 × 15 cells |
| Frames per second | 60 |
| Time to move one cell | 8 frames |
| Freeze for each explosion | 6 frames, plus 3 at the end of a chain |
| Small explosion | 3 frames, before the large one |
| Walking and standing animations | 4 frames per picture |
| Escape animation | 16 pictures, 4 frames each |
| Most things moving at once | 64 |
| Self-destruct keys | Backspace for Blue, Tab for Red |

## 15. Still to come

- A title screen, and screens between levels.
- Lives, scores and a high-score table.
- A full collection of levels, with a key for each level, so that players can go straight to it.
- More themes.
- A level editor, and a way to share levels.
- Online play, and touch controls for phones and tablets.
