import { existsSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { DemoReport } from "../demoReport";
import { DemoNarrator } from "../narrator";
import { createSplashHelpers } from "./splash";
import { demoClick, demoSelect, demoType, installDemoCursor } from "./uiMotion";

export { demoClick, demoSelect, demoType, installDemoCursor };

const PROJECT_NAME = "Stereo Arcade";
const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");

export const DEMO_ROOT = path.join(REPO_ROOT, "demo");
export const SERIES_DIR = path.join(DEMO_ROOT, "series");
const TOKENS_CSS_PATH: string | undefined = undefined;

const splash = createSplashHelpers({
  brandLabel: "Stereo Arcade · Autostereogram Games",
  repoUrl: "https://games.cognotik.com/games/stereo-arcade/index.html",
  installCmd: "npx serve games/stereo-arcade",
  tokensCssPath: TOKENS_CSS_PATH,
});

export const { showIntroSplash, showOutroSplash } = splash;

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

interface LocalServer {
  url: string;
  stop: () => Promise<void>;
}

async function startStereoArcadeServer(): Promise<LocalServer> {
  const server = http.createServer((req, res) => {
    const rawUrl = req.url ?? "/";
    const pathname = decodeURIComponent(rawUrl.split("?")[0] || "/");
    const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const filePath = path.resolve(REPO_ROOT, rel);

    if (!filePath.startsWith(REPO_ROOT)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    res.end(readFileSync(filePath));
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") {
    throw new Error("Failed to bind local Stereo Arcade server");
  }
  const url = `http://127.0.0.1:${addr.port}/`;
  return {
    url,
    stop: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

export interface EpisodeContext {
  slug: string;
  title: string;
  appUrl: string;
  demo: DemoReport;
  narrator: DemoNarrator;
  stopAll: (passed: boolean, rawVideoPath?: string) => Promise<void>;
}

export async function setupEpisode(options: {
  slug: string;
  title: string;
  narrationLines: readonly string[];
}): Promise<EpisodeContext> {
  const episodeDir = path.join(SERIES_DIR, options.slug);
  const demo = new DemoReport({
    demoDir: episodeDir,
    demoRoot: DEMO_ROOT,
    title: options.title,
    projectName: PROJECT_NAME,
    tokensCssPath: TOKENS_CSS_PATH,
  });
  const narrator = new DemoNarrator();

  demo.init();
  await narrator.prerender(options.narrationLines);

  if (process.env.DEMO_THEME?.trim()) {
    demo.setTheme(process.env.DEMO_THEME.trim());
  } else {
    demo.setTheme("dark");
  }

  const server = await startStereoArcadeServer();

  return {
    slug: options.slug,
    title: options.title,
    appUrl: server.url,
    demo,
    narrator,
    stopAll: async (passed: boolean, rawVideoPath?: string) => {
      try {
        if (passed && narrator.enabled && rawVideoPath) {
          const composed = narrator.composeVideo(
            rawVideoPath,
            demo.demoDir,
            "video",
          );
          demo.setVideo({
            videoRelPath: path.basename(composed.videoPath),
            srtRelPath: path.basename(composed.srtPath),
            vttRelPath: path.basename(composed.vttPath),
            ttsProvider: composed.provider,
            durationSec: composed.durationSec,
            cueCount: composed.cueCount,
          });
        }
      } finally {
        narrator.cleanup();
        demo.write();
        await server.stop();
      }
    },
  };
}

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
  if (!paced) {
    await page.mouse.move(x, y);
    return;
  }
  await page.evaluate(
    ([cx, cy]) => {
      (window as any).__demoCursorMove?.(cx, cy);
    },
    [x, y],
  );
  await page.mouse.move(x, y, { steps: 12 });
  await page.waitForTimeout(postDelayMs);
}

/** Smoothly moves to a canvas point, ripples, and clicks. */
export async function demoClickCanvas(
  page: Page,
  x: number,
  y: number,
  paced: boolean,
  postDelayMs = 450,
): Promise<void> {
  if (!paced) {
    await page.mouse.move(x, y);
    await page.mouse.click(x, y);
    return;
  }
  await page.evaluate(
    ([cx, cy]) => {
      (window as any).__demoCursorMove?.(cx, cy);
    },
    [x, y],
  );
  await page.mouse.move(x, y, { steps: 12 });
  await page.waitForTimeout(260);
  await page.evaluate(
    ([cx, cy]) => {
      (window as any).__demoCursorClick?.(cx, cy);
    },
    [x, y],
  );
  await page.mouse.click(x, y);
  await page.waitForTimeout(postDelayMs);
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

/** Presses a keyboard shortcut with optional demo pacing. */
export async function demoPressKey(
  page: Page,
  key: string,
  paced: boolean,
  postDelayMs = 420,
): Promise<void> {
  await page.keyboard.press(key);
  if (paced) await page.waitForTimeout(postDelayMs);
}

/** Moves the demo cursor to a range slider and sets its value with a live input event. */
export async function demoSetRange(
  page: Page,
  slider: Locator,
  value: number,
  paced: boolean,
  postDelayMs = 380,
): Promise<void> {
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  if (box && paced) {
    const cx = Math.round(box.x + box.width * 0.5);
    const cy = Math.round(box.y + box.height * 0.5);
    await page.evaluate(
      ([x, y]) => {
        (window as any).__demoCursorMove?.(x, y);
      },
      [cx, cy],
    );
    await page.waitForTimeout(260);
  }
  await slider.evaluate((el, val) => {
    const input = el as HTMLInputElement;
    input.value = String(val);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
  if (box && paced) {
    const cx = Math.round(box.x + box.width * 0.5);
    const cy = Math.round(box.y + box.height * 0.5);
    await page.evaluate(
      ([x, y]) => {
        (window as any).__demoCursorClick?.(x, y);
      },
      [cx, cy],
    );
    await page.waitForTimeout(postDelayMs);
  }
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
