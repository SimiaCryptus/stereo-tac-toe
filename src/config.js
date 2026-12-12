// Tunable constants for the whole game. These are now LIVE (mutable) so the
// control panel can tweak them at runtime. `boardGeometry()` recomputes from
// current values each call.

// Default values, used to (re)initialize the live CONFIG object.
export const DEFAULTS = Object.freeze({
  WIDTH: 640,
  HEIGHT: 480,

  // Autostereogram tuning.
  // 'sirds'  = Classic SIRDS (Thimbleby/Inglis/Witten 1994): independent random
  //            dots per equivalence class, no repeating ribbon aliasing.
  // 'ribbon' = Textured repeating-ribbon autostereogram with optional drift/pulse.
  STEREO_MODE: 'sirds', // 'sirds' | 'ribbon'
  GUIDE_DOTS: true, // two alignment dots spaced by background separation
  EYE_SEPARATION_PX: 280,
  PATTERN_WIDTH: 140,
  // Max horizontal shift a near depth introduces. Smaller = subtler.
  MU: 0.36, // depth of field factor (fraction of eye separation)

  // Noise / pattern tuning.
  NOISE_MODE: 'bw', // 'bw' | 'grayscale' | 'rgb' | 'theme'
  NOISE_DENSITY: 0.5, // for 'bw': fraction of white dots
  NOISE_CONTRAST: 1.0, // 0..1 scales dot brightness spread around mid
  NOISE_SEED: 1, // reseed to regenerate the dot field / ribbon
  // Procedural texture applied on top of the base noise in 'ribbon' mode (see src/textures.js).
  NOISE_TEXTURE: 'none',
  NOISE_TEXTURE_SCALE: 10, // feature size (px) for textures
  NOISE_TEXTURE_STRENGTH: 0.45, // 0..1 blend of texture over base noise
  // When true (in 'ribbon' mode), PATTERN_WIDTH is derived from eye separation & depth.
  AUTO_PATTERN_WIDTH: true,
  // Animation. ANIMATE gates every time-based change to the dot field / ribbon.
  ANIMATE: false,
  NOISE_REGEN_HZ: 12, // times per second the base noise is regenerated (0 = never)
  TEXTURE_DRIFT_X: -18, // texture scroll speed in px/s
  TEXTURE_DRIFT_Y: -22,
  TEXTURE_PULSE_HZ: 0, // oscillate texture strength (0 = steady)

  // Named depth levels (0 = far background, 1 = near foreground).
  // Well-separated planes so grid, marks, and active cursor/player/ball
  // resolve at unmistakable stereo disparities.
  DEPTH_BACKGROUND: 0.0,
  DEPTH_GRID: 0.35,
  DEPTH_MARK: 0.65,
  DEPTH_CURSOR: 0.9,
  DEPTH_CONTRAST: 1.0, // multiplies all non-background depths

  // Board layout metrics (in pixels, within the canvas).
  GRID_MARGIN: 32, // margin around the 3x3 board
  CELL_GAP: 8, // gap between cells (drawn as grid lines)
  LINE_THICKNESS: 34, // grid line thickness in px
  MARK_THICKNESS: 40, // stroke thickness for X / O
  MARK_INSET: 28, // inset of a mark from its cell edge
  // Game-mode tuning (anchored at Grade 10 / Normal).
  DIFFICULTY: 'grade-10',
  MEMORY_REVEAL_SEC: 5, // how long memory shapes stay visible
  OUTLIER_DIFFICULTY: 2, // 1 (obvious) .. 5 (subtle)
  MAZE_SIZE: 4, // maze cells per side (applied on New Game)
  MAZE_HAZARD_DENSITY: 0.08, // fraction of off-path cells with X hazards
  PONG_SPEED: 180, // initial ball speed, px/s
  PONG_AI_SPEED_FACTOR: 0.75, // AI paddle speed relative to ball speed
  PONG_PADDLE_SCALE: 1.0, // player paddle height multiplier
  PONG_SPEED_RAMP: 1.06, // rally speed multiplier per paddle hit
  WORDSEARCH_SIZE: 4, // word-search letters per side (applied on New Game)
  WORDSEARCH_ALLOW_DIAGONALS: true, // allow diagonal word placements
  WORDSEARCH_MIN_WORD_LEN: 3, // minimum hidden word length
  WORDSEARCH_MAX_WORD_LEN: 4, // maximum hidden word length
  WORDSEARCH_WORD_COUNT: 3, // target number of hidden words
  TTT_WIN_PROB: 0.95, // 1-player AI chance to take an immediate win
  TTT_BLOCK_PROB: 0.8, // 1-player AI chance to block an immediate threat
  TTT_OPTIMAL_PROB: 0.0, // 1-player AI chance to use full minimax
  AUTO_MOVE_SEC: 1.2, // seconds between moves in 0-player tic-tac-toe
  SOLO_AI_SIDE: 'O', // side the computer plays in 1-player tic-tac-toe
});

// Live, mutable config. Start as a shallow copy of DEFAULTS.
export const CONFIG = { ...DEFAULTS };

// DEPTH_LEVELS is a computed accessor so depth contrast applies live.
Object.defineProperty(CONFIG, 'DEPTH_LEVELS', {
  enumerable: true,
  get() {
    const k = CONFIG.DEPTH_CONTRAST;
    const clamp = (v) => Math.max(0, Math.min(1, v));
    return {
      BACKGROUND: CONFIG.DEPTH_BACKGROUND,
      GRID: clamp(CONFIG.DEPTH_GRID * k),
      MARK: clamp(CONFIG.DEPTH_MARK * k),
      CURSOR: clamp(CONFIG.DEPTH_CURSOR * k),
    };
  },
});

// Reset the live CONFIG back to defaults (in place, preserving identity).
export function resetConfig() {
  for (const key of Object.keys(DEFAULTS)) {
    CONFIG[key] = DEFAULTS[key];
  }
}

// Derived board geometry helper, computed from current CONFIG each call.
export function boardGeometry() {
  const { WIDTH, HEIGHT, GRID_MARGIN } = CONFIG;
  const boardSize = Math.min(WIDTH, HEIGHT) - GRID_MARGIN * 2;
  const originX = (WIDTH - boardSize) / 2;
  const originY = (HEIGHT - boardSize) / 2;
  const cellSize = boardSize / 3;
  return { boardSize, originX, originY, cellSize };
}
// The maximum separation is produced at the background depth (z = 0).
// With separation(z) = (1 - mu*z) * E / (2 - mu*z), z=0 gives E/2.
// A ribbon that matches this background separation tiles cleanly so the
// far field looks like a stable repeating pattern.
export function backgroundSeparation() {
  return Math.round(CONFIG.EYE_SEPARATION_PX / 2);
}
// Auto ribbon width: use the background separation so unconstrained
// anchors line up with the stereo period. Clamped to a sane range.
export function effectivePatternWidth() {
  if (!CONFIG.AUTO_PATTERN_WIDTH) return CONFIG.PATTERN_WIDTH;
  const sep = backgroundSeparation();
  return Math.max(24, Math.min(240, sep));
}
