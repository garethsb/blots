/**
 * The numbers that define the game. Those marked "to be confirmed" are placeholders, from
 * memory of the original game, until they can be checked.
 */

/** The board, in cells: to be confirmed. */
export const W = 20;
export const H = 15;

/** Positions across one cell. Objects move between cells in steps of `MOVE_SPEED` positions. */
export const CELL = 16;

/** Positions moved per frame, so a move from one cell to the next takes `CELL / MOVE_SPEED` frames: to be confirmed. */
export const MOVE_SPEED = 2;

export const FRAMES_PER_MOVE = CELL / MOVE_SPEED;

/** Frames per second: to be confirmed. */
export const FRAMES_PER_SECOND = 60;

/** The most objects that can be moving at once, including the two blots: to be confirmed. */
export const MAX_MOVERS = 64;

/** Frames the game freezes for each explosion: to be confirmed. */
export const EXPLOSION_FRAMES = 6;

/** Extra frames of freeze at the end of a chain of explosions: to be confirmed. */
export const EXPLOSION_END_FRAMES = 3;

/** Frames each explosion is shown small before it is shown large: to be confirmed. */
export const EXPLOSION_SMALL_FRAMES = 3;

/** Pictures in an animation, such as a blot's walk or a bomb's fuse, shown in turn. */
export const ANIMATION_PICTURES = 2;

/** Frames each picture of an animation is shown for: to be confirmed. */
export const ANIMATION_FRAMES = 4;

/** Pictures in a blot's escape animation. */
export const ESCAPE_STEPS = 16;

/** Frames each picture of the escape animation is shown for: to be confirmed. */
export const ESCAPE_STEP_FRAMES = 4;

/** The animation counter counts frames round this cycle, which is as long as the escape animation. */
export const ANIMATION_CYCLE = ESCAPE_STEPS * ESCAPE_STEP_FRAMES;
