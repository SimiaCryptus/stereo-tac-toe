# Stereo Arcade

[![CI](https://github.com/Simiacryptus/stereo-tac-toe/actions/workflows/ci.yml/badge.svg)](https://github.com/Simiacryptus/stereo-tac-toe/actions/workflows/ci.yml)
[![Play on GitHub Pages](https://img.shields.io/badge/Play-GitHub%20Pages-brightgreen)](https://Simiacryptus.github.io/stereo-tac-toe/)
[![Cognotik Games](https://img.shields.io/badge/Arcade-Cognotik%20Games-blue)](https://games.cognotik.com/games/stereo-arcade/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)

> **Play eight classic arcade and puzzle games—Tic-Tac-Toe, Pong, Maze, Memory, Spot the Outlier, and Word Search—hidden live inside a Magic Eye–style 3D autostereogram.**

![Stereo Arcade screenshot](demo/series/01-magic-eye-basics/screenshots/04-stereogram-midgame.webp)

## Play Online

- **Play this repo (GitHub Pages):** https://Simiacryptus.github.io/stereo-tac-toe/
- **Play in the arcade:** https://games.cognotik.com/games/stereo-arcade/
- **Player guide & game overview:** See [`COGNOTIK.md`](COGNOTIK.md).

## Quick Start (Local Development)

Requires **Node.js 20+** ([download here](https://nodejs.org/)).

```bash
git clone https://github.com/Simiacryptus/stereo-tac-toe.git
cd stereo-tac-toe
./setup
./serve
```

Open **http://localhost:8080** in your browser.
_(On Windows PowerShell/CMD, run `npm run setup` and `npm run serve`.)_

## Fork & Make It Yours

This repo is designed to be forked, customized, and self-hosted for free on GitHub Pages:

1. Click **Fork** at the top right of this repository.
2. In your fork, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push any change to `main` — your live playable version will automatically deploy to `https://<your-username>.github.io/stereo-tac-toe/`!

### Easy First Tweaks (5-Minute Experiments)

- **Tune stereogram depth & defaults:** Adjust `EYE_SEPARATION_PX`, `MU`, `NOISE_TEXTURE`, or mode defaults like `PONG_SPEED` and `MAZE_SIZE` in `src/config.js`.
- **Add a procedural noise texture:** Create a new `(x, y) => 0..1` sampler in `src/textures.js` and add it to the `TEXTURES` list.
- **Create a new hidden-3D mini-game:** Extend the `Mode` base class in `src/modes/mode.js`, draw depth shapes using `src/depthMap.js`, and register it in `src/modes/index.js`.
- **Change the color themes:** Edit `theme.themecad.js` and run `npm run solve:theme` to regenerate `tokens.css` and `themes.js`.

## Project Map

```text
├── index.html          # Main entry page, menus, and canvas shell
├── styles.css          # Layout and UI controls styling
├── src/
│   ├── config.js       # Live stereogram & game-mode defaults
│   ├── stereogram.js   # Center-out SIRDS autostereogram renderer
│   ├── depthMap.js     # Float32Array depth buffer & software rasterizer
│   ├── textures.js     # 12 procedural noise-field texture generators
│   ├── game.js / ai.js # Pure Tic-Tac-Toe state machine & AI
│   ├── modes/          # 8 playable mini-games (Pong, Maze, Memory, etc.)
│   ├── classicRenderer.js # Classic 2D visible fallback renderer
│   ├── color/          # ThemeCAD theme synchronization
│   └── main.js         # Entrypoint wiring canvas, controls, and URL hash
├── tests/              # Fast unit tests (run with ./test)
├── e2e/                # Playwright browser tests & narrated demo scripts
├── theme.themecad.js   # ThemeCAD perceptual color palette definitions
├── COGNOTIK.md         # Player-facing arcade description
├── scripts/build.mjs   # Zero-dependency static build script
├── setup / serve / build / test / check  # Standard lifecycle scripts
└── .github/workflows/  # CI validation & GitHub Pages auto-deploy
```

## Scripts

| Command   | Windows / npm   | What it does                                            |
| :-------- | :-------------- | :------------------------------------------------------ |
| `./setup` | `npm run setup` | Checks Node version and installs dev dependencies       |
| `./serve` | `npm run serve` | Starts local dev server at `http://localhost:8080`      |
| `./test`  | `npm test`      | Runs fast unit tests (`./test --coverage` for coverage) |
| `./build` | `npm run build` | Builds standalone static bundle in `dist/`              |
| `./check` | `npm run check` | Runs format, lint, theme checks, tests, and build       |

## Contributing & License

Ideas, bug reports, new hidden-3D mini-games, and pull requests are all welcome! See [`CONTRIBUTING.md`](CONTRIBUTING.md) for a beginner-friendly walkthrough.

Licensed under the [Apache License 2.0](LICENSE).
