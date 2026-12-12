// 11-level difficulty calibration for Stereo Arcade.
// Anchored at `grade-10` (Grade 10 / Normal), which matches DEFAULTS in config.js.
// Calibrates downward to `grade-3` (US ages 8-9) and upward to `insane`.

import { describeDifficulty, interpolateDifficulty, pickDifficultyTier } from './difficultySync.js';

function roundTo(val, step) {
  return Math.round(val / step) * step;
}

const OUTLIER_TIER = Object.freeze({
  'grade-3': 1,
  'grade-4': 1,
  'grade-5': 1,
  'grade-6': 1,
  'grade-7': 2,
  'grade-8': 2,
  'grade-9': 2,
  'grade-10': 2,
  hard: 3,
  'very-hard': 4,
  insane: 5,
});

const WORDSEARCH_TIER = Object.freeze({
  'grade-3': { size: 4, allowDiagonals: false, minWordLen: 3, maxWordLen: 4, wordCount: 2 },
  'grade-4': { size: 4, allowDiagonals: false, minWordLen: 3, maxWordLen: 4, wordCount: 3 },
  'grade-5': { size: 5, allowDiagonals: false, minWordLen: 3, maxWordLen: 4, wordCount: 3 },
  'grade-6': { size: 5, allowDiagonals: true, minWordLen: 3, maxWordLen: 5, wordCount: 3 },
  'grade-7': { size: 5, allowDiagonals: true, minWordLen: 3, maxWordLen: 5, wordCount: 3 },
  'grade-8': { size: 5, allowDiagonals: true, minWordLen: 3, maxWordLen: 5, wordCount: 3 },
  'grade-9': { size: 5, allowDiagonals: true, minWordLen: 3, maxWordLen: 5, wordCount: 3 },
  'grade-10': { size: 5, allowDiagonals: true, minWordLen: 3, maxWordLen: 5, wordCount: 3 },
  hard: { size: 7, allowDiagonals: true, minWordLen: 4, maxWordLen: 7, wordCount: 5 },
  'very-hard': { size: 8, allowDiagonals: true, minWordLen: 4, maxWordLen: 8, wordCount: 6 },
  insane: { size: 10, allowDiagonals: true, minWordLen: 5, maxWordLen: 10, wordCount: 7 },
});

const TTT_OPTIMAL_TIER = Object.freeze({
  'grade-3': 0.0,
  'grade-4': 0.0,
  'grade-5': 0.0,
  'grade-6': 0.0,
  'grade-7': 0.0,
  'grade-8': 0.0,
  'grade-9': 0.0,
  'grade-10': 0.0,
  hard: 0.35,
  'very-hard': 0.75,
  insane: 1.0,
});

const TTT_BLOCK_CHALLENGE = Object.freeze({
  hard: 0.95,
  'very-hard': 1.0,
  insane: 1.0,
});

/**
 * Return the full calibrated parameter bundle for any canonical difficulty ID or rank.
 */
export function getDifficultyConfig(levelOrId) {
  const info = describeDifficulty(levelOrId);
  const id = info.id;

  const memoryRevealSec = Number(roundTo(interpolateDifficulty(12, 5, 2, id), 0.5).toFixed(1));
  const outlierDifficulty = pickDifficultyTier(OUTLIER_TIER, id);

  const mazeSize = Math.round(interpolateDifficulty(4, 6, 12, id));
  const mazeHazardDensity = Number(interpolateDifficulty(0.0, 0.08, 0.22, id).toFixed(3));

  const pongSpeed = Math.round(roundTo(interpolateDifficulty(130, 220, 380, id), 10));
  const pongAiSpeedFactor = Number(interpolateDifficulty(0.45, 0.75, 1.05, id).toFixed(3));
  const pongPaddleScale = Number(interpolateDifficulty(1.35, 1.0, 0.75, id).toFixed(3));
  const pongSpeedRamp = Number(interpolateDifficulty(1.03, 1.06, 1.1, id).toFixed(3));

  const ws = pickDifficultyTier(WORDSEARCH_TIER, id);

  const tttWinProb =
    info.rank > 10 ? 1.0 : Number(interpolateDifficulty(0.45, 0.95, 1.0, id).toFixed(3));
  const tttBlockProb =
    info.rank > 10
      ? pickDifficultyTier(TTT_BLOCK_CHALLENGE, id)
      : Number(interpolateDifficulty(0.25, 0.8, 1.0, id).toFixed(3));
  const tttOptimalProb = pickDifficultyTier(TTT_OPTIMAL_TIER, id);

  const autoMoveSec = Number(roundTo(interpolateDifficulty(2.2, 1.2, 0.5, id), 0.1).toFixed(1));

  return {
    id: info.id,
    label: info.label,
    shortLabel: info.shortLabel,
    rank: info.rank,
    tier: info.tier,

    memoryRevealSec,
    outlierDifficulty,
    mazeSize,
    mazeHazardDensity,
    pongSpeed,
    pongAiSpeedFactor,
    pongPaddleScale,
    pongSpeedRamp,
    wordSearchSize: ws.size,
    wordSearchAllowDiagonals: ws.allowDiagonals,
    wordSearchMinWordLen: ws.minWordLen,
    wordSearchMaxWordLen: ws.maxWordLen,
    wordSearchWordCount: ws.wordCount,
    tttWinProb,
    tttBlockProb,
    tttOptimalProb,
    autoMoveSec,
  };
}

/**
 * Apply calibrated difficulty parameters to the live mutable CONFIG object.
 */
export function applyDifficultyToConfig(config, levelOrId) {
  const cfg = getDifficultyConfig(levelOrId);
  config.DIFFICULTY = cfg.id;
  config.MEMORY_REVEAL_SEC = cfg.memoryRevealSec;
  config.OUTLIER_DIFFICULTY = cfg.outlierDifficulty;
  config.MAZE_SIZE = cfg.mazeSize;
  config.MAZE_HAZARD_DENSITY = cfg.mazeHazardDensity;
  config.PONG_SPEED = cfg.pongSpeed;
  config.PONG_AI_SPEED_FACTOR = cfg.pongAiSpeedFactor;
  config.PONG_PADDLE_SCALE = cfg.pongPaddleScale;
  config.PONG_SPEED_RAMP = cfg.pongSpeedRamp;
  config.WORDSEARCH_SIZE = cfg.wordSearchSize;
  config.WORDSEARCH_ALLOW_DIAGONALS = cfg.wordSearchAllowDiagonals;
  config.WORDSEARCH_MIN_WORD_LEN = cfg.wordSearchMinWordLen;
  config.WORDSEARCH_MAX_WORD_LEN = cfg.wordSearchMaxWordLen;
  config.WORDSEARCH_WORD_COUNT = cfg.wordSearchWordCount;
  config.TTT_WIN_PROB = cfg.tttWinProb;
  config.TTT_BLOCK_PROB = cfg.tttBlockProb;
  config.TTT_OPTIMAL_PROB = cfg.tttOptimalProb;
  config.AUTO_MOVE_SEC = cfg.autoMoveSec;
  return cfg;
}
