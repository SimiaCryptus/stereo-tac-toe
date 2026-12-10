# Stereo Arcade — Multiplayer Design

> **Pattern:** Turn-Based Shared Board (`turnMode`) + Communal Board (`claimKey`) + Seeded Race  
> **Players:** 2 (Tic-Tac-Toe Duel) · 2–4 (Communal Word Hunt & Seeded Puzzle Races)  
> **Server Primitives Used:** Monotonic `seq`, ring-buffer `?since=seq` replay, atomic `claimKey` (Word Search), `turnMode` (Tic-Tac-Toe)  
> **Hosting / Origin:** `games.cognotik.com/games/stereo-arcade/` (same-origin `/api/mp/*` & `/ws/mp/*`)

---

## 1. Concept & Player Experience

Stereo Arcade turns a Magic Eye autostereogram into a shared hidden playground. Friends open an invite link, relax their eyes until the 3D board pops out of the static, and compete across four of Stereo Arcade's puzzle/board modes—without ever breaking visual fusion:

- **Turn-Based Tic-Tac-Toe:** Two players stare into the same floating 3×3 grid, trading X and O marks as each opponent's move rises cleanly out of the noise.
- **Communal Word Search:** 2–4 players scan the same floating letter grid simultaneously, racing to spot and claim hidden words before anyone else strikes them through.
- **Seeded Maze, Outlier & Memory Races:** 2–4 players tackle the exact same seeded 3D labyrinth, 10-round shape-outlier sprint, or 9-shape memory board in parallel while compact rival progress badges tick in the top status strip.

**Explicitly NOT synced:**

- **Personal stereogram & appearance settings:** `EYE_SEPARATION_PX`, `PATTERN_WIDTH`, `AUTO_PATTERN_WIDTH`, `MU`, `NOISE_MODE`, `NOISE_DENSITY`, `NOISE_CONTRAST`, `NOISE_SEED`, `NOISE_TEXTURE*`, `DEPTH_*`, `ANIMATE`, canvas resolution, and visual theme remain strictly local—every player's eyes and monitor DPI need independent tuning to fuse the stereogram comfortably.
- **Live cursor / hover positions:** Not broadcast (prevents 60 Hz traffic and avoids distracting depth ripples on opponents' stereograms).
- **Pong (`pong`), 1P Tic-Tac-Toe (`tictactoe1`), and 0P Auto-Play (`tictactoe0`):** Excluded. Pong requires 60 Hz real-time paddle/ball physics sync, which is out of scope for the parallel event-driven relay; 1P/0P Tic-Tac-Toe are solo/trainer modes.

---

## 2. Codebase Readiness Audit

| Area                  | Current State in `games/stereo-arcade/`                                                                                                                                                                                                                                                                                                                                                    | Multiplayer Readiness & Gaps                                                                                                                                                       |
| :-------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Entry & Origin**    | `entry.json` (`id: "stereo-arcade"`), `index.html` loads `/js/game-bar.js` and `src/main.js` (vanilla ES modules, no build step). No `<meta http-equiv="Content-Security-Policy">` tag yet.                                                                                                                                                                                                | Same-origin `/api/mp/*` and `/ws/mp/*` work out of the box and remain compatible if `connect-src 'self'` CSP is added later.                                                       |
| **Mode Architecture** | `src/modes/index.js` registers 8 `Mode` subclasses (`src/modes/mode.js`): `tictactoe`, `tictactoe1`, `tictactoe0`, `memory`, `outlier`, `maze`, `pong`, `wordsearch`. Modes are DOM-free; `src/main.js` owns the `requestAnimationFrame` loop (`frame()`), `setMode(id)`, and `#status` rendering via `mode.statusText()`.                                                                 | Clean separation. `TicTacToeMode` wraps pure `Game` (`src/game.js`: `board[9]`, `turn`, `winner`, `move(cell)`), already structured for 2P hot-seat—trivial to gate by local seat. |
| **RNG & Seeding**     | **Primary technical gap:** `src/stereogram.js` has a deterministic `makeRng(seed)` (`mulberry32`, lines 35–44) used _only_ for the visual noise ribbon. All gameplay randomness is unseeded `Math.random()`: `randInt()` & `shuffle()` in `src/modes/mode.js` (used by `wordsearch.js`, `maze.js`, `memory.js`, `outlier.js`), plus a direct `Math.random()` in `src/modes/outlier.js:41`. | Must extract `makeRng(seed)` to a shared `src/rng.js` and accept an optional `rng` in `Mode.reset(rng)`, `randInt(n, rng)`, `shuffle(arr, rng)`, and `OutlierMode._newRound()`.    |
| **URL Settings**      | `src/main.js` routes modes via `location.hash` (`#tictactoe`, `#wordsearch`, etc.) via `history.replaceState(null, '', '#' + M.id)`. `src/color/themeSync.js` reads `?theme=`. Mode knobs in `src/config.js` (`WORDSEARCH_SIZE`, `MAZE_SIZE`, `OUTLIER_DIFFICULTY`, `MEMORY_REVEAL_SEC`) are not read from URL query params.                                                               | Add query-param support (`?mode=`, `?size=`, `?diff=`, `?reveal=`) while preserving `?room=` on hash updates.                                                                      |
| **UI & Game Bar**     | `styles.css` already reserves top-left clearance (`.topbar { padding-left: max(0px, var(--cognotik-safe-left, 0px)); }`) and uses all 14 ThemeCAD tokens (`tokens.css`: `--color-canvas`, `--color-surface-1`, `--color-brand`, `--color-accent`, `--color-success`, `--color-danger`, etc.).                                                                                              | Minimal HUD additions fit naturally in `.topbar` / a thin rival strip above `#game` without obscuring `<cognotik-game-bar>` or the canvas.                                         |

---

## 3. Multiplayer Modes & Rules

| Mode ID       | Label                  | Sub-Game(s)                 | Players | Server Primitives       | Start / Win / Scoring Rules                                                                                                                                                                                                                                                                                                                                                                                |
| :------------ | :--------------------- | :-------------------------- | :-----: | :---------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ttt-duel`    | **Tic-Tac-Toe Duel**   | `tictactoe`                 |    2    | `turnMode: true`, `seq` | Seat 0 = `X`, Seat 1 = `O`. Host starts the match; server enforces active seat on `turn:move`. First to 3-in-a-row wins the round (draw on 9 filled cells). Players may click **Rematch** (`match:rematch`), alternating who starts as `X`.                                                                                                                                                                |
| `word-hunt`   | **Communal Word Hunt** | `wordsearch`                |   2–4   | `claimKey`, `seq`       | All players generate the identical `N×N` grid from `room.seed` + `WORDSEARCH_SIZE`. Finding a word sends `word:claim` with `claimKey: "word:<WORD>"`. First valid claim awards +1 point to `senderId` and raises the found stripe for everyone; duplicate claims get `409` and show `"Already claimed!"`. Ends when all words are claimed; highest word count wins (tiebreak: earliest final claim `seq`). |
| `puzzle-race` | **Seeded Puzzle Race** | `maze`, `outlier`, `memory` |   2–4   | `seq`                   | Parallel sprint on the same `room.seed`: **Maze** (`MAZE_SIZE`, first to reach exit ring wins; tiebreak fewer `moves`, then fewer `hits`), **Outlier** (fixed 10-round sprint at `OUTLIER_DIFFICULTY`; highest `score/10` wins, tiebreak lowest `elapsedMs`), **Memory** (9-shape round at `MEMORY_REVEAL_SEC`; highest `correct/9` wins, tiebreak lowest `elapsedMs`).                                    |

**Depth-View (`D`) Fairness:** In `word-hunt` and `puzzle-race`, room settings include `allowDepthPeek: false` by default, which disables the `#diagnostics` checkbox and `D` shortcut while a match is live (always re-enabled in solo play or after a round finishes).

---

## 4. Room Settings, Determinism & URL Format

### `getSettings()` Schema

```js
{
  subMode: 'wordsearch',   // 'tictactoe' | 'wordsearch' | 'maze' | 'outlier' | 'memory'
  size: 6,                 // WORDSEARCH_SIZE (5..10) or MAZE_SIZE (4..25)
  difficulty: 2,           // OUTLIER_DIFFICULTY (1..5)
  revealSec: 5,            // MEMORY_REVEAL_SEC (1..20)
  rounds: 10,              // Fixed sprint length for Outlier race
  allowDepthPeek: false,   // Lock/unlock 'D' depth-map diagnostics during live match
}
```

### Deterministic Seeding (`room.seed`)

1. Extract `makeRng(seed)` (`mulberry32`) from `src/stereogram.js` into `src/rng.js` and derive a per-round sub-seed `mixSeed(room.seed, roundIndex)` so rematches produce fresh boards deterministically without creating a new room.
2. **Word Search:** Seeded `shuffle(WORD_BANK)` + seeded `_tryPlace()` + seeded filler letters guarantee identical `this.grid` and `this.words` for every client.
3. **Maze:** Seeded recursive backtracker + seeded hazard `shuffle(candidates)` guarantee identical `this.open` walls and `this.hazards`.
4. **Outlier & Memory:** Seeded `SHAPES` selection, `sign` flip, and `this.queue` shuffle guarantee identical prompts in identical order.
5. **Single-player fallback:** When `rng` is omitted, `randInt` / `shuffle` default to `Math.random`, keeping single-player behavior unchanged.

### Example Share URL

```text
https://games.cognotik.com/games/stereo-arcade/?mode=wordsearch&size=7&room=k4x9m2-7p2q8r
```

When `?room=` is present, `applyRoomConfig({ settings, seed, mode })` is authoritative and overrides any local query/hash defaults.

---

## 5. Event Bus Protocol

| `type`          | Direction          | `claimKey` / `turnMode`           | Payload JSON                                                                   | Rate / Frequency         |
| :-------------- | :----------------- | :-------------------------------- | :----------------------------------------------------------------------------- | :----------------------- |
| `match:start`   | Host → Room        | —                                 | `{ roundIndex: 0, startAtMs: 1765396520000 }`                                  | Once per round           |
| `turn:move`     | Active Seat → Room | `turnMode: true`, `endTurn: true` | `{ roundIndex: 0, cell: 4 }`                                                   | ~0.2–1/sec (Tic-Tac-Toe) |
| `word:claim`    | Any → Room         | `claimKey: "r0:word:DEPTH"`       | `{ roundIndex: 0, word: "DEPTH", cells: [1,7,13,19,25] }`                      | ≤1/sec (3–6 total/round) |
| `race:progress` | Any → Room         | —                                 | `{ roundIndex: 0, done: 4, total: 10, score: 3, moves: 12, hits: 0 }`          | Throttled ≤1 Hz          |
| `stage:clear`   | Any → Room         | `claimKey: "r0:finish:<uid>"`     | `{ roundIndex: 0, elapsedMs: 18420, score: 9, total: 10, moves: 19, hits: 1 }` | Once per player/round    |
| `match:rematch` | Host → Room        | —                                 | `{ roundIndex: 1, swapSeats: true }`                                           | Once between rounds      |

**Reconnect & Replay (`?since=seq`):**
Because all four modes are deterministic from `(room.seed, settings, roundIndex)` and each round emits <50 events (well under the 500-event ring buffer), a reconnecting client replays all events from `seq = 0` via `/ws/mp/rooms/:roomId?since=0` (or `?since=<lastSeq>` on brief drop):

- **Tic-Tac-Toe:** Replays `turn:move` events in `seq` order directly into `mode.game.move(cell)`.
- **Word Search:** Replays `word:claim` events into `mode.found` + `claimedBy` map.
- **Puzzle Races:** Replays `race:progress` and `stage:clear` to rebuild the live leaderboard; local player's own in-progress position is restored from `sessionStorage` if same-tab reload, or starts from the seeded board.

---

## 6. Client Integration Plan

### Files to Add / Modify (Implementation Phase)

1. **Add `src/rng.js`:** Export `makeRng(seed)` (moved from `src/stereogram.js`) and `mixSeed(seed, roundIndex)`.
2. **Modify `src/modes/mode.js`, `wordsearch.js`, `maze.js`, `outlier.js`, `memory.js`:** Accept optional `rng` in `reset(rng)` and replace direct `Math.random()` in `outlier.js:41`. Add lightweight hooks: `WordSearchMode.applyRemoteClaim(word, senderId)`, `OutlierMode.maxRounds` (optional sprint cap), and `onLocalAction` callbacks so modes remain DOM-free.
3. **Modify `src/modes/tictactoe.js`:** Add optional `localSide` (`'X' | 'O' | null`) guard in `onClick` so players can only click on their own turn when in a room, plus `applyRemoteMove(cell)`.
4. **Add `src/multiplayer.js`:** Thin adapter (~80 lines) calling `window.CognotikMultiplayer.registerGame(...)`, managing room state, `allowDepthPeek` lock, and the compact rival scoreboard strip.
5. **Modify `src/main.js` & `styles.css`:** Parse `?mode=` + mode settings alongside `#hash`, preserve `location.search` in `history.replaceState`, wire `src/multiplayer.js` only when `window.CognotikMultiplayer` is present, and style `#mp-strip`.

### Adapter Sketch (`src/multiplayer.js`)

```js
export function initMultiplayer({ getMode, setMode, getSubModeId, markDirty, setDepthLocked }) {
  const mp = window.CognotikMultiplayer;
  if (!mp) return null;

  let room = null;
  let myUid = null;
  let roundIndex = 0;

  mp.registerGame({
    gameId: 'stereo-arcade',
    modes: [
      { id: 'ttt-duel', label: 'Tic-Tac-Toe Duel', minPlayers: 2, maxPlayers: 2, turnMode: true },
      { id: 'word-hunt', label: 'Communal Word Hunt', minPlayers: 2, maxPlayers: 4 },
      { id: 'puzzle-race', label: 'Seeded Puzzle Race', minPlayers: 2, maxPlayers: 4 },
    ],
    getSettings: () => ({
      subMode: resolveMultiplayerSubMode(getSubModeId()),
      size: getSubModeId() === 'maze' ? CONFIG.MAZE_SIZE : CONFIG.WORDSEARCH_SIZE,
      difficulty: CONFIG.OUTLIER_DIFFICULTY,
      revealSec: CONFIG.MEMORY_REVEAL_SEC,
      rounds: 10,
      allowDepthPeek: false,
    }),
    applyRoomConfig: ({ mode, settings, seed, selfId, players }) => {
      room = { mode, settings, seed };
      myUid = selfId;
      roundIndex = 0;
      applyGameplayConfig(settings);
      setDepthLocked(!settings.allowDepthPeek);
      setMode(settings.subMode, { rng: mixSeed(seed, roundIndex), multiplayer: true });
      assignSeatIfTicTacToe(getMode(), players, myUid, roundIndex);
      markDirty();
    },
    onEvent: (ev) => {
      const m = getMode();
      if (ev.type === 'turn:move') {
        m.applyRemoteMove?.(ev.payload.cell);
      } else if (ev.type === 'word:claim') {
        m.applyRemoteClaim?.(ev.payload.word, ev.senderId);
      } else if (ev.type === 'race:progress' || ev.type === 'stage:clear') {
        updateRivalStrip(ev.senderId, ev.type, ev.payload);
      } else if (ev.type === 'match:rematch') {
        roundIndex = ev.payload.roundIndex;
        m.reset(mixSeed(room.seed, roundIndex));
      }
      markDirty();
    },
    onPresence: (players) => renderRivalStrip(players),
  });
}
```

### Minimal HUD / UI Additions

- **Zero interference with `<cognotik-game-bar>`:** All lobby controls (Sign-In, Host, Copy Invite Link, Roster) live inside `<cognotik-game-bar>`. `.topbar` retains `padding-left: max(0px, var(--cognotik-safe-left, 0px))`.
- **Compact `#mp-strip`:** A single-row flex bar rendered directly between `.topbar` and `<canvas id="game">` (hidden in single-player), styled with `--color-surface-1`, `--color-border`, `--color-brand`, and `--color-success` tokens. Shows each player's name badge, seat/role (`X`/`O`), live score/progress, and a **Rematch** button for the host when a round ends.
- **Mode lock during room:** `#mode` select and `#reset` are disabled for non-hosts during an active room so clients cannot drift out of sync; Appearance menu stays 100% unlocked at all times.

---

## 7. Edge Cases & Verification

### Edge Cases

- **Simultaneous word claims (`word-hunt`):** Two players click the same word within the same 50 ms. Client does **not** optimistically score; it waits for the server broadcast. Server accepts the first `claimKey: "r0:word:<WORD>"` and rejects the second with `409`; the losing client flashes `"Already claimed"` in `mode.message` without corrupting `this.found`.
- **Out-of-turn Tic-Tac-Toe clicks (`ttt-duel`):** Client-side `localSide` blocks clicks when it is not the player's turn; server-side `turnMode: true` is the authoritative backstop.
- **Disconnect / Tab refresh:** Reconnects with `?since=lastSeq` and replays missed events into the seeded mode. If a player in `ttt-duel` disconnects for >30s, `#mp-strip` marks them offline; no automatic forfeit is enforced by the stateless server—players can wait or start a new room.
- **Host leaving:** Active round continues uninterrupted (server broadcasts events regardless of host presence). For `match:rematch`, the next connected player in seat order is promoted as acting host in the SDK's `onPresence` payload.
- **Single-player offline isolation:** If `window.CognotikMultiplayer` is absent or `?room=` is not set, `src/multiplayer.js` is a complete no-op; no network requests are made, `#mp-strip` stays hidden, `D` depth-view stays unlocked, and all 8 modes (including Pong) work 100% offline.

### 2-Player Playwright E2E Test Plan

Run against the local Rust server (`cargo run`) + static site server inside `games/stereo-arcade/e2e/` using two isolated `BrowserContext` instances (Player A & Player B with mock/dev auth cookies):

1. **Offline single-player regression:** Open `/games/stereo-arcade/#pong` with network offline; verify zero `/api/mp/` or `/ws/mp/` calls and normal Pong/Wordsearch/Tic-Tac-Toe play.
2. **Tic-Tac-Toe `turnMode` duel:** Player A hosts `ttt-duel`, copies `?room=` URL; Player B joins. Verify Player B cannot click on X's turn (rejected locally & by server). Play a winning line for X; assert both canvases' `#status` report `"X wins"` and board states match.
3. **Communal Word Search `claimKey` race:** Player A hosts `word-hunt` (`size=6`); Player B joins. Enable depth-peek or read seeded `window.__stereoDebug` grid in test harness; assert identical `grid` & `words` on both tabs. Fire simultaneous `word:claim` for the same word from A and B; assert exactly one player gets the point and both tabs mark the word found.
4. **Reconnect replay:** Close/reload Player B's page mid-match on `word-hunt` (or `ttt-duel`) at the same `?room=` URL; assert `?since=0` replay restores all prior moves/claims identically.
5. **Maze seeded race:** Host `puzzle-race` (`subMode: 'maze', size: 5`); assert identical wall bitmasks (`open`) and `hazards` on both tabs; drive Player A to exit ring and verify `stage:clear` updates Player B's `#mp-strip` with A's finish time and move count.
