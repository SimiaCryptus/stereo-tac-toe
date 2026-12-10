// Separate personal-best tracking for Signature (3D Stereo) vs Classic (2D) modes.
// Stored cleanly in localStorage under distinct buckets so Classic 2D scores
// never pollute Signature 3D stereogram records.

const STORAGE_KEY = 'stereo-arcade:bests:v1';

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { signature: {}, classic: {} };
    const parsed = JSON.parse(raw);
    return {
      signature: parsed && typeof parsed.signature === 'object' ? parsed.signature : {},
      classic: parsed && typeof parsed.classic === 'object' ? parsed.classic : {},
    };
  } catch {
    return { signature: {}, classic: {} };
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
}

function bucketName(isClassic) {
  return isClassic ? 'classic' : 'signature';
}

export function getBest(modeId, isClassic) {
  const store = readStore();
  return store[bucketName(isClassic)][modeId] ?? null;
}

export function recordResult(modeId, isClassic, mode) {
  if (!mode) return false;
  const store = readStore();
  const bucket = store[bucketName(isClassic)];
  const prev = bucket[modeId];
  let updated = false;

  if (modeId === 'pong' && mode.over && mode.winner === 'You') {
    const wins = (prev?.wins || 0) + 1;
    const margin = Math.max(prev?.bestMargin || 0, mode.scoreR - mode.scoreL);
    bucket[modeId] = { wins, bestMargin: margin };
    updated = true;
  } else if (modeId === 'maze' && mode.solved) {
    if (!prev || mode.moves < prev.bestMoves) {
      bucket[modeId] = { bestMoves: mode.moves, solved: (prev?.solved || 0) + 1 };
      updated = true;
    } else {
      bucket[modeId] = { ...prev, solved: (prev.solved || 0) + 1 };
      updated = false;
    }
  } else if (modeId === 'memory' && mode.phase === 'done') {
    if (!prev || mode.correct > prev.bestScore) {
      bucket[modeId] = { bestScore: mode.correct };
      updated = true;
    }
  } else if (modeId === 'outlier' && mode.score > 0) {
    if (!prev || mode.score > prev.bestScore) {
      bucket[modeId] = { bestScore: mode.score };
      updated = true;
    }
  } else if (modeId === 'wordsearch' && mode._done && mode._done()) {
    const clears = (prev?.clears || 0) + 1;
    bucket[modeId] = { clears };
    updated = true;
  } else if (modeId === 'tictactoe1' && mode.game?.winner) {
    const me = mode.ai === 'X' ? 'O' : 'X';
    if (mode.game.winner === me) {
      bucket[modeId] = { wins: (prev?.wins || 0) + 1 };
      updated = true;
    }
  }

  writeStore(store);
  return updated;
}

export function formatBest(modeId, isClassic) {
  const rec = getBest(modeId, isClassic);
  const label = isClassic ? 'Classic' : '3D Stereo';
  if (!rec) return `${label} Best: —`;
  if (modeId === 'pong') return `${label} Best: ${rec.wins} win${rec.wins === 1 ? '' : 's'}`;
  if (modeId === 'maze') return `${label} Best: ${rec.bestMoves} moves`;
  if (modeId === 'memory') return `${label} Best: ${rec.bestScore}/9`;
  if (modeId === 'outlier') return `${label} Best: ${rec.bestScore} found`;
  if (modeId === 'wordsearch') return `${label} Best: ${rec.clears} cleared`;
  if (modeId === 'tictactoe1') return `${label} Best: ${rec.wins} win${rec.wins === 1 ? '' : 's'}`;
  return `${label} Best: —`;
}
