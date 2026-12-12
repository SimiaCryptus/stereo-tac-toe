// Lightweight tic-tac-toe AI: take a win, block a loss, otherwise pick a
// random cell with a mild preference for the center and corners. Supports
// difficulty-calibrated win/block probabilities and optional minimax play
// for challenge tiers. Default options preserve the original imperfect AI
// so 0-player games stay varied.

import { WIN_LINES } from './game.js';

// Return the empty cell completing a two-in-a-row for `p`, or null.
function lineMove(board, p) {
  for (const [a, b, c] of WIN_LINES) {
    const cells = [a, b, c];
    const mine = cells.filter((i) => board[i] === p).length;
    const empty = cells.filter((i) => board[i] === null);
    if (mine === 2 && empty.length === 1) return empty[0];
  }
  return null;
}

function checkWinner(board) {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return board.every((cell) => cell !== null) ? 'draw' : null;
}

function minimax(board, turn, aiPlayer, depth) {
  const w = checkWinner(board);
  if (w === aiPlayer) return 10 - depth;
  if (w === 'draw') return 0;
  if (w !== null) return depth - 10;

  const isMax = turn === aiPlayer;
  const next = turn === 'X' ? 'O' : 'X';
  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== null) continue;
    board[i] = turn;
    const score = minimax(board, next, aiPlayer, depth + 1);
    board[i] = null;
    if (isMax ? score > best : score < best) best = score;
  }
  return best;
}

function optimalMove(board, player) {
  const copy = board.slice();
  const next = player === 'X' ? 'O' : 'X';
  let bestScore = -Infinity;
  const bestMoves = [];
  for (let i = 0; i < copy.length; i++) {
    if (copy[i] !== null) continue;
    copy[i] = player;
    const score = minimax(copy, next, player, 0);
    copy[i] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMoves.length = 0;
      bestMoves.push(i);
    } else if (score === bestScore) {
      bestMoves.push(i);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

export function chooseMove(
  board,
  player,
  { winProb = 0.95, blockProb = 0.8, optimalProb = 0 } = {}
) {
  const empty = [];
  for (let i = 0; i < board.length; i++) if (board[i] === null) empty.push(i);
  if (empty.length === 0) return null;
  if (empty.length === 1) return empty[0];

  if (optimalProb > 0 && Math.random() < optimalProb) {
    return optimalMove(board, player);
  }

  const other = player === 'X' ? 'O' : 'X';

  const win = lineMove(board, player);
  if (win !== null && Math.random() < winProb) return win;

  const block = lineMove(board, other);
  if (block !== null && Math.random() < blockProb) return block;

  // Weighted random: center 3x, corners 2x, edges 1x.
  const weighted = [];
  for (const c of empty) {
    const wgt = c === 4 ? 3 : c % 2 === 0 ? 2 : 1;
    for (let k = 0; k < wgt; k++) weighted.push(c);
  }
  return weighted[Math.floor(Math.random() * weighted.length)];
}
