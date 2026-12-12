import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DIFFICULTY_LEVELS, DEFAULT_DIFFICULTY } from '../src/difficultySync.js';
import { getDifficultyConfig, applyDifficultyToConfig } from '../src/difficultyConfig.js';
import { CONFIG, DEFAULTS, resetConfig } from '../src/config.js';
import { chooseMove } from '../src/ai.js';
import { MazeMode } from '../src/modes/maze.js';
import { WordSearchMode } from '../src/modes/wordsearch.js';

describe('difficultyConfig (11-level calibration)', () => {
  it('produces valid, non-NaN configs for all 11 levels', () => {
    assert.equal(DIFFICULTY_LEVELS.length, 11);
    for (const lvl of DIFFICULTY_LEVELS) {
      const cfg = getDifficultyConfig(lvl.id);
      assert.equal(cfg.id, lvl.id);
      assert.equal(cfg.rank, lvl.rank);
      for (const [k, v] of Object.entries(cfg)) {
        assert.notEqual(v, undefined, `${lvl.id}.${k} should not be undefined`);
        if (typeof v === 'number') {
          assert.ok(Number.isFinite(v), `${lvl.id}.${k} should be finite, got ${v}`);
        }
      }
    }
  });

  it('anchors grade-10 (Normal) to the original DEFAULTS baseline', () => {
    const normal = getDifficultyConfig(DEFAULT_DIFFICULTY);
    assert.equal(normal.id, 'grade-10');
    assert.equal(normal.memoryRevealSec, DEFAULTS.MEMORY_REVEAL_SEC);
    assert.equal(normal.outlierDifficulty, DEFAULTS.OUTLIER_DIFFICULTY);
    assert.equal(normal.mazeSize, DEFAULTS.MAZE_SIZE);
    assert.equal(normal.mazeHazardDensity, DEFAULTS.MAZE_HAZARD_DENSITY);
    assert.equal(normal.pongSpeed, DEFAULTS.PONG_SPEED);
    assert.equal(normal.pongAiSpeedFactor, DEFAULTS.PONG_AI_SPEED_FACTOR);
    assert.equal(normal.pongPaddleScale, DEFAULTS.PONG_PADDLE_SCALE);
    assert.equal(normal.pongSpeedRamp, DEFAULTS.PONG_SPEED_RAMP);
    assert.equal(normal.wordSearchSize, DEFAULTS.WORDSEARCH_SIZE);
    assert.equal(normal.wordSearchAllowDiagonals, DEFAULTS.WORDSEARCH_ALLOW_DIAGONALS);
    assert.equal(normal.wordSearchWordCount, DEFAULTS.WORDSEARCH_WORD_COUNT);
    assert.equal(normal.tttWinProb, DEFAULTS.TTT_WIN_PROB);
    assert.equal(normal.tttBlockProb, DEFAULTS.TTT_BLOCK_PROB);
    assert.equal(normal.tttOptimalProb, DEFAULTS.TTT_OPTIMAL_PROB);
    assert.equal(normal.autoMoveSec, DEFAULTS.AUTO_MOVE_SEC);
  });

  it('scales every parameter monotonically across all 11 levels', () => {
    const configs = DIFFICULTY_LEVELS.map((l) => getDifficultyConfig(l.id));
    for (let i = 1; i < configs.length; i++) {
      const prev = configs[i - 1];
      const cur = configs[i];
      // Harder = lower reveal time, smaller paddle, faster auto-move
      assert.ok(cur.memoryRevealSec <= prev.memoryRevealSec, `memoryRevealSec ${cur.id}`);
      assert.ok(cur.pongPaddleScale <= prev.pongPaddleScale, `pongPaddleScale ${cur.id}`);
      assert.ok(cur.autoMoveSec <= prev.autoMoveSec, `autoMoveSec ${cur.id}`);
      // Harder = higher or equal subtlety, maze size, hazards, speeds, word search, AI
      assert.ok(cur.outlierDifficulty >= prev.outlierDifficulty, `outlierDifficulty ${cur.id}`);
      assert.ok(cur.mazeSize >= prev.mazeSize, `mazeSize ${cur.id}`);
      assert.ok(cur.mazeHazardDensity >= prev.mazeHazardDensity, `mazeHazardDensity ${cur.id}`);
      assert.ok(cur.pongSpeed >= prev.pongSpeed, `pongSpeed ${cur.id}`);
      assert.ok(cur.pongAiSpeedFactor >= prev.pongAiSpeedFactor, `pongAiSpeedFactor ${cur.id}`);
      assert.ok(cur.pongSpeedRamp >= prev.pongSpeedRamp, `pongSpeedRamp ${cur.id}`);
      assert.ok(cur.wordSearchSize >= prev.wordSearchSize, `wordSearchSize ${cur.id}`);
      assert.ok(
        cur.wordSearchWordCount >= prev.wordSearchWordCount,
        `wordSearchWordCount ${cur.id}`
      );
      assert.ok(cur.tttWinProb >= prev.tttWinProb, `tttWinProb ${cur.id}`);
      assert.ok(cur.tttBlockProb >= prev.tttBlockProb, `tttBlockProb ${cur.id}`);
      assert.ok(cur.tttOptimalProb >= prev.tttOptimalProb, `tttOptimalProb ${cur.id}`);
    }
  });

  it('generates valid Maze and WordSearch boards across grade-3, grade-10, and insane', () => {
    for (const id of ['grade-3', 'grade-10', 'insane']) {
      applyDifficultyToConfig(CONFIG, id);
      const maze = new MazeMode();
      assert.equal(maze.n, CONFIG.MAZE_SIZE);
      if (id === 'grade-3') {
        const hazardCount = maze.hazards.reduce((a, b) => a + b, 0);
        assert.equal(hazardCount, 0, 'grade-3 maze should have zero hazards');
      }

      const ws = new WordSearchMode();
      assert.equal(ws.n, CONFIG.WORDSEARCH_SIZE);
      assert.ok(ws.words.length >= 2, `${id} word search should place words`);
    }
    resetConfig();
  });

  it('plays optimally with minimax when optimalProb is 1', () => {
    // O must block X at cell 2 (X at 0, 1)
    const board = ['X', 'X', null, null, 'O', null, null, null, null];
    for (let i = 0; i < 10; i++) {
      assert.equal(chooseMove(board, 'O', { optimalProb: 1 }), 2);
    }
  });
});
