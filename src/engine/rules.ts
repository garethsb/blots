/** The numbers that define the game, as in the original Archimedes game. */

/** The board, in cells. */
export const W = 20;
export const H = 15;

/** Positions across one cell. Objects move between cells in steps of `MOVE_SPEED` positions. */
export const CELL = 16;

/** Positions moved per frame, so a move from one cell to the next takes `CELL / MOVE_SPEED` frames. */
export const MOVE_SPEED = 2;

export const FRAMES_PER_MOVE = CELL / MOVE_SPEED;

/** Frames per second. */
export const FRAMES_PER_SECOND = 50;

/** The most objects that can be moving at once, including the two blots. */
export const MAX_MOVERS = 256;

/** Frames the game freezes for each explosion. */
export const EXPLOSION_FRAMES = 4;

/** Extra frames of freeze at the end of a chain of explosions. */
export const EXPLOSION_END_FRAMES = 2;

/** Frames each explosion is shown small before it is shown large. */
export const EXPLOSION_SMALL_FRAMES = 2;

/** Pictures in an animation, such as a blot's walk or a bomb's fuse, shown in turn. */
export const ANIMATION_PICTURES = 2;

/** Frames each picture of an animation is shown for. */
export const ANIMATION_FRAMES = 2;

/** Pictures in a blot's escape animation. */
export const ESCAPE_STEPS = 16;

/** Frames each picture of the escape animation is shown for. */
export const ESCAPE_STEP_FRAMES = 2;

/** The animation counter counts frames round this cycle, which is as long as the escape animation. */
export const ANIMATION_CYCLE = ESCAPE_STEPS * ESCAPE_STEP_FRAMES;
