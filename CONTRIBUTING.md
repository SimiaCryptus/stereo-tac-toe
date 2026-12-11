# Contributing to Stereo Arcade

Welcome! Whether you are a first-time contributor, a student curious about Magic Eye autostereograms, or a player with an idea for a new hidden-3D mini-game, you are warmly invited to participate.

## Non-Coders Are Welcome Too

You don't need to write code to help improve Stereo Arcade! Opening a GitHub Issue to report a bug, suggest a new mini-game or procedural texture, or share viewing-comfort feedback is just as valuable as submitting a pull request.

## Local Development Workflow

1. **Fork** the repository on GitHub and clone your fork locally:
   ```bash
   git clone https://github.com/<your-username>/stereo-tac-toe.git
   cd stereo-tac-toe
   ```
2. **Run setup** (checks Node.js 20+ and installs dev dependencies):
   ```bash
   ./setup
   ```
3. **Create a branch** for your change:
   ```bash
   git checkout -b my-tweak
   ```
4. **Play and experiment locally**:
   ```bash
   ./serve
   ```
   Open `http://localhost:8080` to test your changes live.
5. **Run the full quality gate** before committing:
   ```bash
   ./check
   ```
   This checks formatting, linting, ThemeCAD palette constraints, unit tests, and the standalone production build.
6. **Commit, push, and open a Pull Request** against `main`.

## Documentation Guidelines

- **`COGNOTIK.md`** is shown to everyday players in the Cognotik Games arcade. Keep it warm, plain-spoken, and completely free of technical or build jargon whenever you document new features.
- **`README.md`** is for developers and forkers on GitHub. Update it if you add new scripts, directories, or configuration options.
