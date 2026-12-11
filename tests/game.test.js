import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Game, WIN_LINES } from '../src/game.js';
import { chooseMove } from '../src/ai.js';

describe('Game (Tic-Tac-Toe state machine)', () => {
  it('initializes with an empty board and X to move', () => {
    const g = new Game();
    assert.equal(g.board.length, 9);
    assert.ok(g.board.every((c) => c === null));
    assert.equal(g.turn, 'X');
    assert.equal(g.winner, null);
    assert.equal(g.statusText(), 'X to move');
  });

  it('alternates turns and rejects invalid or occupied moves', () => {
    const g = new Game();
    assert.equal(g.move(-1), false);
    assert.equal(g.move(9), false);
    assert.equal(g.move(null), false);
    assert.equal(g.move(0), true);
    assert.equal(g.board[0], 'X');
    assert.equal(g.turn, 'O');
    assert.equal(g.move(0), false);
    assert.equal(g.move(4), true);
    assert.equal(g.board[4], 'O');
    assert.equal(g.turn, 'X');
  });

  it('detects all 8 winning lines and freezes further moves', () => {
    assert.equal(WIN_LINES.length, 8);
    const g = new Game();
    g.move(0); // X
    g.move(3); // O
    g.move(1); // X
    g.move(4); // O
    g.move(2); // X wins top row
    assert.equal(g.winner, 'X');
    assert.deepEqual(g.winLine, [0, 1, 2]);
    assert.equal(g.statusText(), 'X wins');
    assert.equal(g.move(5), false);
  });

  it('detects a draw when the board is full without a winner', () => {
    const g = new Game();
    // X O X / X O O / O X X
    for (const cell of [0, 1, 2, 4, 3, 5, 7, 6, 8]) {
      assert.equal(g.move(cell), true);
    }
    assert.equal(g.winner, 'draw');
    assert.equal(g.winLine, null);
    assert.equal(g.statusText(), 'Draw');
  });

  it('resets state cleanly', () => {
    const g = new Game();
    g.setCursor(4);
    g.move(4);
    g.reset();
    assert.equal(g.cursor, null);
    assert.equal(g.board[4], null);
    assert.equal(g.turn, 'X');
  });
});

describe('chooseMove (AI)', () => {
  it('returns null when no empty cells remain', () => {
    const full = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];
    assert.equal(chooseMove(full, 'X'), null);
  });

  it('returns the sole remaining cell', () => {
    const board = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', null];
    assert.equal(chooseMove(board, 'X'), 8);
  });

  it('always selects an empty in-bounds cell', () => {
    const board = ['X', null, null, null, 'O', null, null, null, null];
    for (let i = 0; i < 20; i++) {
      const m = chooseMove(board, 'X');
      assert.ok(Number.isInteger(m) && m >= 0 && m <= 8);
      assert.equal(board[m], null);
    }
  });
});
