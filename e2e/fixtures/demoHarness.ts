import path from "node:path";
import type { Page } from "@playwright/test";
import {
  createDemoHarness,
  demoClick,
  demoClickPoint,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
} from "@cognotik/e2e-demo-kit";

export {
  demoClick,
  demoClickPoint,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
};

const E2E_ROOT = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(E2E_ROOT, "..");

export const harness = createDemoHarness({
  projectName: "Stereo Arcade",
  brandLabel: "Stereo Arcade · Autostereogram Games",
  repoRoot: REPO_ROOT,
  repoUrl: "https://games.cognotik.com/games/stereo-arcade/index.html",
  installCmd: "npx serve games/stereo-arcade",
  defaultTheme: "dark",
});

export const {
  DEMO_ROOT,
  SERIES_DIR,
  setupEpisode,
  defineEpisode,
  showIntroSplash,
  showOutroSplash,
  buildSeriesIndex,
} = harness;

// --- Game-specific helpers ---

/** Wait until the canvas is sized and the first frame has rendered. */
export async function waitForCanvasReady(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const canvas = document.getElementById("game") as HTMLCanvasElement | null;
    const status = document.getElementById("status");
    return Boolean(
      canvas &&
        canvas.width > 100 &&
        canvas.height > 100 &&
        status &&
        status.textContent &&
        status.textContent.trim().length > 0,
    );
  });
  const welcomeOverlay = page.locator("#welcome-overlay:not([hidden])");
  if (await welcomeOverlay.isVisible().catch(() => false)) {
    await page.keyboard.press("Escape");
    await welcomeOverlay.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
  }
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Computes client viewport coordinates for a cell (row 0..2, col 0..2) on the
 * 3x3 tic-tac-toe board, matching boardGeometry() in src/config.js.
 */
export async function getBoardCellPoint(
  page: Page,
  row: number,
  col: number,
  gridMargin = 80,
): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ({ r, c, margin }) => {
      const canvas = document.getElementById("game") as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      const w = canvas.width;
      const h = canvas.height;
      const boardSize = Math.min(w, h) - margin * 2;
      const originX = (w - boardSize) / 2;
      const originY = (h - boardSize) / 2;
      const cellSize = boardSize / 3;
      const cx = originX + (c + 0.5) * cellSize;
      const cy = originY + (r + 0.5) * cellSize;
      return {
        x: Math.round(rect.left + (cx / w) * rect.width),
        y: Math.round(rect.top + (cy / h) * rect.height),
      };
    },
    { r: row, c: col, margin: gridMargin },
  );
}

/** Computes client viewport coordinates for normalized (0..1, 0..1) canvas position. */
export async function getCanvasPoint(
  page: Page,
  nx: number,
  ny: number,
): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ({ fx, fy }) => {
      const canvas = document.getElementById("game") as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.round(rect.left + fx * rect.width),
        y: Math.round(rect.top + fy * rect.height),
      };
    },
    { fx: nx, fy: ny },
  );
}

/** Smoothly moves the demo cursor and mouse to a canvas point. */
export async function demoHoverCanvas(
  page: Page,
  x: number,
  y: number,
  paced: boolean,
  postDelayMs = 300,
): Promise<void> {
  await demoHoverPoint(page, x, y, paced, postDelayMs);
}

/** Smoothly moves to a canvas point, ripples, and clicks. */
export async function demoClickCanvas(
  page: Page,
  x: number,
  y: number,
  paced: boolean,
  postDelayMs = 450,
): Promise<void> {
  await demoClickPoint(page, x, y, paced, { postPauseMs: postDelayMs });
}

/** Moves to and clicks a 3x3 board cell. */
export async function demoClickCell(
  page: Page,
  row: number,
  col: number,
  paced: boolean,
  postDelayMs = 450,
): Promise<void> {
  const pt = await getBoardCellPoint(page, row, col);
  await demoClickCanvas(page, pt.x, pt.y, paced, postDelayMs);
}

/** Opens the Game menu, selects a mode, and optionally closes the menu. */
export async function demoSelectMode(
  page: Page,
  modeId: string,
  paced: boolean,
  keepMenuOpen = false,
): Promise<void> {
  const panel = page.locator("#game-panel");
  if (await panel.isHidden()) {
    await demoClick(page, page.locator("#game-btn"), paced, 320);
  }
  await demoSelect(page, page.locator("#mode"), modeId, paced, 420);
  if (!keepMenuOpen) {
    await demoClick(page, page.locator("#game-btn"), paced, 300);
  }
}
