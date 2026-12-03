import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoClickCell,
  demoHoverCanvas,
  demoPressKey,
  getBoardCellPoint,
  installDemoCursor,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForCanvasReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Welcome to Stereo Arcade. At first glance this looks like colored static, but a full tic-tac-toe board is floating inside the autostereogram.",
  hover:
    "As you sweep the mouse across the canvas, only the local depth ripple shifts so your fused Magic Eye view stays rock steady.",
  peekDepth:
    "Press D at any time to peek behind the curtain. The grayscale depth map reveals the exact height field driving the stereogram.",
  playDepth:
    "The grid sits at mid-depth, played X and O marks rise closer, and your cursor hovers highest of all. Let's play a few moves.",
  backToStereo:
    "Press D again to return to the live stereogram. Every mark you placed is now sculpted directly into the repeating noise ribbon.",
  winGame:
    "Let's finish the diagonal for X and check the depth map. Even the winning strike-through line is rendered in the same depth buffer.",
  reset:
    "Click New Game or press R to clear the board and start a fresh match.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "01-magic-eye-basics",
    title: "Episode 1 — Magic Eye Basics & Depth Map",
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

test("Episode 1: Stereo Tic-Tac-Toe, depth map peek, and winning match", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 1",
    title: "Magic Eye Basics & Depth Map",
    subtitle:
      "Play tic-tac-toe hidden inside an autostereogram and peek at the live grayscale depth buffer.",
    commands: ["Stereogram", "Depth Peek (D)", "Play & Win", "Reset (R)"],
  });

  await page.goto(appUrl);
  await waitForCanvasReady(page);
  await expect(page.locator("#status")).toContainText("X to move");

  await narrator.say(page, NARRATION.intro);
  await demo.capture(
    page,
    "initial-stereogram",
    "Initial autostereogram view hiding the 3x3 tic-tac-toe board.",
  );

  await narrator.speakDuring(page, NARRATION.hover, async () => {
    const c1 = await getBoardCellPoint(page, 0, 0);
    const c2 = await getBoardCellPoint(page, 1, 1);
    const c3 = await getBoardCellPoint(page, 2, 2);
    await demoHoverCanvas(page, c1.x, c1.y, paced, 350);
    await demoHoverCanvas(page, c2.x, c2.y, paced, 350);
    await demoHoverCanvas(page, c3.x, c3.y, paced, 350);
  });

  await narrator.speakDuring(page, NARRATION.peekDepth, async () => {
    await demoPressKey(page, "d", paced, 500);
  });
  await expect(page.locator("#diagnostics")).toBeChecked();
  await demo.capture(
    page,
    "depth-map-empty",
    "Pressing D reveals the raw grayscale depth map of the empty grid and cursor.",
  );

  await narrator.speakDuring(page, NARRATION.playDepth, async () => {
    await demoClickCell(page, 1, 1, paced, 500); // X center
    await demoClickCell(page, 0, 1, paced, 500); // O top-mid
    await demoClickCell(page, 0, 0, paced, 500); // X top-left
    await demoClickCell(page, 1, 0, paced, 500); // O mid-left
  });
  await expect(page.locator("#status")).toContainText("X to move");
  await demo.capture(
    page,
    "depth-map-midgame",
    "Mid-game depth map showing distinct elevation layers for the grid, X/O marks, and cursor.",
  );

  await narrator.speakDuring(page, NARRATION.backToStereo, async () => {
    await demoPressKey(page, "d", paced, 500);
  });
  await expect(page.locator("#diagnostics")).not.toBeChecked();
  await demo.capture(
    page,
    "stereogram-midgame",
    "Back in autostereogram view with four marks encoded in the noise field.",
  );

  await narrator.speakDuring(page, NARRATION.winGame, async () => {
    await demoClickCell(page, 2, 2, paced, 550); // X bottom-right wins diagonal
    await demoPressKey(page, "d", paced, 550);
  });
  await expect(page.locator("#status")).toContainText("X wins");
  await demo.capture(
    page,
    "depth-map-victory",
    "X wins along the main diagonal with the victory line rendered in the depth buffer.",
  );

  await narrator.speakDuring(page, NARRATION.reset, async () => {
    await demoClick(page, page.locator("#reset"), paced, 450);
  });
  await expect(page.locator("#status")).toContainText("X to move");
  await demo.capture(
    page,
    "board-reset",
    "Board cleared and ready for a fresh game.",
  );

  await showOutroSplash(page, narrator);
});
