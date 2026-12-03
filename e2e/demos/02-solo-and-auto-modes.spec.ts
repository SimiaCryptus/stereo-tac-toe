import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoClickCell,
  demoPressKey,
  demoSelectMode,
  demoSetRange,
  installDemoCursor,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForCanvasReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  openMenu:
    "Open the Game menu to switch modes. Each mode comes with a short description and its own dedicated settings.",
  soloIntro:
    "In 1-player Tic-Tac-Toe, you face a computer opponent on the hidden board. Let's toggle Depth view so we can watch the AI respond.",
  soloPlay:
    "Place X in the center cell, and moments later the computer drops O into a corner. Take another cell and the AI immediately blocks or counters.",
  autoIntro:
    "For hands-free fusion practice, switch to 0-player Tic-Tac-Toe. Two computer players trade moves at a steady pace.",
  autoSpeed:
    "Let's dial the move delay down to half a second and close the menu so we can watch marks rise out of the noise.",
  autoWatch:
    "Peek at the depth map to follow the live tally, then press Space to pause the match whenever you want to hold a frame.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "02-solo-and-auto-modes",
    title: "Episode 2 — Solo AI & Zero-Player Fusion Trainer",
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

test("Episode 2: 1-player AI opponent and 0-player auto-play trainer", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 2",
    title: "Solo AI & Fusion Trainer",
    subtitle:
      "Challenge the built-in AI or sit back and practice fusing eyes with 0-player auto-play.",
    commands: ["Game Menu", "1-Player AI", "0-Player Auto", "Space Pause"],
  });

  await page.goto(appUrl);
  await waitForCanvasReady(page);

  await narrator.speakDuring(page, NARRATION.openMenu, async () => {
    await demoSelectMode(page, "tictactoe1", paced, true);
  });
  await expect(page.locator("#mode")).toHaveValue("tictactoe1");
  await demo.capture(
    page,
    "game-menu-solo",
    "Game menu showing 1-player Tic-Tac-Toe and its Computer plays setting.",
  );

  await narrator.speakDuring(page, NARRATION.soloIntro, async () => {
    await demoClick(page, page.locator("#game-btn"), paced, 300);
    await demoPressKey(page, "d", paced, 450);
  });
  await expect(page.locator("#status")).toContainText("Your move");

  await narrator.speakDuring(page, NARRATION.soloPlay, async () => {
    await demoClickCell(page, 1, 1, paced, 400);
    await expect(page.locator("#status")).toContainText("Your move", {
      timeout: 5000,
    });
    if (paced) await page.waitForTimeout(450);
    await demoClickCell(page, 0, 1, paced, 400);
    await expect(page.locator("#status")).toContainText("Your move", {
      timeout: 5000,
    });
  });
  await demo.capture(
    page,
    "solo-ai-depth",
    "1-player Tic-Tac-Toe depth view after trading moves with the computer AI.",
  );

  await narrator.speakDuring(page, NARRATION.autoIntro, async () => {
    await demoPressKey(page, "d", paced, 300);
    await demoSelectMode(page, "tictactoe0", paced, true);
  });
  await expect(page.locator("#mode")).toHaveValue("tictactoe0");
  await demo.capture(
    page,
    "game-menu-auto",
    "0-player Tic-Tac-Toe selected with its Move delay slider.",
  );

  await narrator.speakDuring(page, NARRATION.autoSpeed, async () => {
    const delaySlider = page.locator("#game-settings input[type='range']").first();
    await demoSetRange(page, delaySlider, 0.5, paced, 350);
    await demoClick(page, page.locator("#game-btn"), paced, 350);
  });
  await demo.capture(
    page,
    "auto-play-stereogram",
    "0-player auto-play running inside the live stereogram.",
  );

  await narrator.speakDuring(page, NARRATION.autoWatch, async () => {
    await demoPressKey(page, "d", paced, 400);
    await page.waitForTimeout(paced ? 1400 : 650);
    await demoPressKey(page, "Space", paced, 450);
  });
  await expect(page.locator("#status")).toContainText("Paused");
  await demo.capture(
    page,
    "auto-play-paused",
    "0-player depth view paused via Space with live tally in the status bar.",
  );

  await showOutroSplash(page, narrator);
});
