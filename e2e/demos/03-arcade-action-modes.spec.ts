import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoHoverCanvas,
  demoPressKey,
  demoSelectMode,
  demoSetRange,
  getCanvasPoint,
  installDemoCursor,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForCanvasReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  pongIntro:
    "Stereo Arcade goes well beyond board games. Switch to Pong to see a continuous real-time rally encoded in depth.",
  pongDepth:
    "In Depth view, the center net, left and right paddles, and moving ball each float on their own elevation plane.",
  pongPlay:
    "Glide the mouse up and down to track the ball with the right paddle, then toggle back to the stereogram mid-rally.",
  mazeIntro:
    "Next up is Maze. Arrow keys steer a raised disc from the top-left corner to the exit ring in the bottom-right.",
  mazeMove:
    "Avoid the X-shaped hazards tucked into side passages—touching one sends you right back to the start. Let's navigate a few turns.",
  mazeSize:
    "You can also resize the labyrinth from the Game menu. Raise Maze size to ten and click New Game for a denser puzzle.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "03-arcade-action-modes",
    title: "Episode 3 — Stereo Pong & Depth Maze",
    narrationLines: Object.values(NARRATION),
  });
});

test.beforeEach(({}, testInfo) => {
  ep?.demo.startSection(testInfo.title);
});

test.afterEach(async ({ page }, testInfo) => {
  const video = page.video();
  if (video) {
    rawVideoPath = await video.path();
  }
  passed = testInfo.status === "passed";
  ep?.demo.endSection(passed ? "passed" : "failed", testInfo.duration);
});

test.afterAll(async () => {
  await ep?.stopAll(passed, rawVideoPath);
});

test("Episode 3: Stereo Pong rally and Depth Maze navigation", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 3",
    title: "Stereo Pong & Depth Maze",
    subtitle:
      "Real-time paddle rallies and procedurally generated labyrinths rendered in a live depth field.",
    commands: ["Pong", "Mouse / ↑↓", "Maze", "Arrow Keys"],
  });

  await page.goto(appUrl);
  await waitForCanvasReady(page);

  await narrator.speakDuring(page, NARRATION.pongIntro, async () => {
    await demoSelectMode(page, "pong", paced, false);
  });
  await expect(page.locator("#mode")).toHaveValue("pong");
  await expect(page.locator("#status")).toContainText("Computer");

  await narrator.speakDuring(page, NARRATION.pongDepth, async () => {
    await demoPressKey(page, "d", paced, 500);
    await page.waitForTimeout(paced ? 900 : 150);
  });
  await demo.capture(
    page,
    "pong-depth-rally",
    "Stereo Pong depth view showing the net, paddles, and ball at distinct depths.",
  );

  await narrator.speakDuring(page, NARRATION.pongPlay, async () => {
    const pTop = await getCanvasPoint(page, 0.88, 0.25);
    const pBot = await getCanvasPoint(page, 0.88, 0.72);
    const pMid = await getCanvasPoint(page, 0.88, 0.5);
    await demoHoverCanvas(page, pTop.x, pTop.y, paced, 400);
    await demoHoverCanvas(page, pBot.x, pBot.y, paced, 400);
    await demoHoverCanvas(page, pMid.x, pMid.y, paced, 300);
    await demoPressKey(page, "d", paced, 500);
  });
  await demo.capture(
    page,
    "pong-stereogram",
    "Live Pong rally inside the autostereogram.",
  );

  await narrator.speakDuring(page, NARRATION.mazeIntro, async () => {
    await demoSelectMode(page, "maze", paced, false);
    await demoPressKey(page, "d", paced, 450);
  });
  await expect(page.locator("#mode")).toHaveValue("maze");
  await expect(page.locator("#status")).toContainText("Moves");
  await demo.capture(
    page,
    "maze-depth-initial",
    "6x6 procedural Maze in depth view with start disc, X hazards, and exit ring.",
  );

  await narrator.speakDuring(page, NARRATION.mazeMove, async () => {
    const keys = [
      "ArrowRight",
      "ArrowDown",
      "ArrowRight",
      "ArrowDown",
      "ArrowLeft",
      "ArrowDown",
    ];
    for (const k of keys) {
      await demoPressKey(page, k, paced, 260);
    }
  });
  await demo.capture(
    page,
    "maze-depth-progress",
    "Maze after steering the raised disc through open corridors.",
  );

  await narrator.speakDuring(page, NARRATION.mazeSize, async () => {
    await demoClick(page, page.locator("#game-btn"), paced, 300);
    const sizeSlider = page.locator("#game-settings input[type='range']").first();
    await demoSetRange(page, sizeSlider, 10, paced, 350);
    await demoClick(page, page.locator("#game-btn"), paced, 250);
    await demoClick(page, page.locator("#reset"), paced, 450);
  });
  await demo.capture(
    page,
    "maze-resized-10x10",
    "Fresh 10x10 Maze generated after raising Maze size and clicking New Game.",
  );

  await showOutroSplash(page, narrator);
});
