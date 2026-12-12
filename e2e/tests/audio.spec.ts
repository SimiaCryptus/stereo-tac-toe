import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

const DIST_DIR = path.resolve(import.meta.dirname, "../../dist");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".tartlet": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

function startStaticServer(rootDir: string): Promise<{ server: http.Server; url: string }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
      const rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
      const filePath = path.resolve(rootDir, rel);
      if (!filePath.startsWith(rootDir)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end("Not Found");
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
        res.end(data);
      });
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        reject(new Error("Unexpected server address"));
        return;
      }
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function attachAudioErrorTrackers(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const failedResponses: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    const text = msg.text();
    if (msg.type() === "error") {
      consoleErrors.push(text);
    } else if (msg.type() === "warning" && text.includes("Tartlet worker unavailable")) {
      consoleErrors.push(text);
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      failedResponses.push(`${res.status()} ${res.url()}`);
    }
  });
  return { pageErrors, consoleErrors, failedResponses };
}

let server: http.Server;
let baseUrl: string;

test.beforeAll(async () => {
  const started = await startStaticServer(DIST_DIR);
  server = started.server;
  baseUrl = started.url;
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("Tartlet soundtrack loads cleanly, Synth drawer and Mute toggle work", async ({ page }) => {
  const { pageErrors, consoleErrors, failedResponses } = attachAudioErrorTrackers(page);
  await page.goto(baseUrl);

  // User gesture unlocks Web Audio and starts soundtrack
  await page.locator("#welcome-play").click();

  // Open Synth drawer and verify <tartlet-player>
  await page.locator("#btn-audio-drawer").click();
  await expect(page.locator("#audio-drawer")).toBeVisible();
  await expect(page.locator("#soundtrack-player")).toBeVisible();

  await page.waitForFunction(() => {
    const p = document.getElementById("soundtrack-player") as unknown as {
      source?: string;
    } | null;
    return Boolean(p && p.source && p.source.includes("setcpm"));
  });

  const diagErrors = await page.evaluate(() => {
    const p = document.getElementById("soundtrack-player") as unknown as {
      diagnostics?: Array<{ severity: string }>;
    };
    return (p.diagnostics || []).filter((d) => d.severity === "error");
  });
  expect(diagErrors).toEqual([]);

  // Toggle Mute off and back on
  await page.locator("#btn-mute").click();
  await expect(page.locator("#btn-mute")).toHaveText("Sound: Off");
  await page.locator("#btn-mute").click();
  await expect(page.locator("#btn-mute")).toHaveText("Sound: On");

  // Close Synth drawer
  await page.locator("#btn-audio-drawer").click();
  await expect(page.locator("#audio-drawer")).toBeHidden();

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});

test("AudioManager batches steady-state params and SfxEngine handles bursts cleanly", async ({
  page,
}) => {
  const { pageErrors, consoleErrors, failedResponses } = attachAudioErrorTrackers(page);
  await page.goto(baseUrl);
  await page.locator("#welcome-play").click();

  await page.waitForFunction(() => {
    const p = document.getElementById("soundtrack-player") as unknown as {
      playing?: boolean;
    } | null;
    return Boolean(p && p.playing);
  });

  const report = await page.evaluate(() => {
    const win = window as unknown as {
      __game: {
        audio: {
          paramFlushCount: number;
          update: (dt: number, state: Record<string, unknown>) => void;
          getLastParams: () => Record<string, number> | null;
          sfx: {
            playMove: (opts: { xNorm: number; step: number }) => void;
            playPaddleHit: (opts: { yNorm: number; speedMul: number; isPlayer: boolean }) => void;
            playWallBounce: (opts: { xNorm: number }) => void;
            playCorrect: (opts: { streak: number; xNorm: number }) => void;
            playWrong: (opts: { xNorm: number }) => void;
            playVictory: () => void;
            playGameOver: () => void;
            playDraw: () => void;
          };
        };
      };
    };
    const { audio } = win.__game;
    const before = audio.paramFlushCount;
    for (let i = 0; i < 12; i++) {
      audio.update(0.016, { combo: 0, danger: 0, slowMo: false, stereo3D: true });
    }
    const steadyFlushes = audio.paramFlushCount - before;

    // Escalate telemetry and verify params respond
    for (let i = 0; i < 8; i++) {
      audio.update(0.05, { combo: 8, danger: 0.85, slowMo: false, stereo3D: true });
    }
    const highParams = audio.getLastParams();

    // Smoke-test rapid SFX bursts & stingers (voice cap + cooldowns must not throw)
    for (let i = 0; i < 16; i++) {
      audio.sfx.playMove({ xNorm: i / 15, step: i });
      audio.sfx.playPaddleHit({ yNorm: i / 15, speedMul: 1 + i * 0.05, isPlayer: i % 2 === 0 });
      audio.sfx.playWallBounce({ xNorm: i / 15 });
    }
    audio.sfx.playCorrect({ streak: 3, xNorm: 0.6 });
    audio.sfx.playWrong({ xNorm: 0.4 });
    audio.sfx.playVictory();
    audio.sfx.playDraw();
    audio.sfx.playGameOver();

    return { steadyFlushes, highParams };
  });

  expect(report.steadyFlushes).toBeLessThanOrEqual(2);
  expect(report.highParams).not.toBeNull();
  expect(report.highParams!.cutoff).toBeGreaterThan(2000);
  expect(report.highParams!.tension).toBeGreaterThan(0.5);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});
